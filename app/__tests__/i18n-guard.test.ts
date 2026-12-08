/**
 * i18n guard (AGENTS.md rule 8): UI text lives in per-language dictionaries.
 *
 * TypeScript already forces every `pick({ ar, en, … })` dictionary and every
 * `locales/<code>.json` to cover all SUPPORTED_LANGUAGES. This test catches the
 * other way text slips through: written straight into code.
 *
 * - Arabic letters in a string/template literal or JSX text are allowed only
 *   inside a dictionary's `ar` property (any depth: `ar: { title: '…' }`).
 * - Latin letters in JSX text, or in a JSX text prop (accessibilityLabel,
 *   placeholder, …) given as a plain string, are flagged: that text would show
 *   in every language.
 *
 * Data, not UI copy, is exempt through ALLOWED_FILES (each with its reason).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const APP_ROOT = join(__dirname, '..');

const SKIP_DIRS = new Set([
  'node_modules',
  '__tests__',
  'ios',
  'android',
  'drizzle',
  'modules',
  '(dev)',
  'spike',
  'assets',
  '.expo',
]);

/** Files that carry data rather than UI copy. */
const ALLOWED_FILES = new Set([
  // Bible book names per language: a data table keyed by language.
  'features/reading-plan/books.ts',
  // Arabic-only text rules (normalization, punctuation sets, the {الاسم} token).
  'features/memorize/models.ts',
  // Telemetry sentinel used to prove prayer text never reaches analytics.
  'constants/telemetry.ts',
  // Sample name for dev fixtures.
  'constants/app.ts',
]);

const ARABIC = /[\u0600-\u06FF]/;
/** The personalization token stays Arabic in every language (see shared NAME_TOKEN). */
const NAME_TOKEN = /\{الاسم\}/g;
const LATIN_WORD = /[A-Za-z]{2,}/;
const TEXT_PROPS = new Set([
  'accessibilityLabel',
  'accessibilityHint',
  'placeholder',
  'title',
  'label',
  'message',
  'confirmLabel',
  'cancelLabel',
]);

function listSources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) listSources(path, out);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(path);
  }
  return out;
}

/** Arabic-side constants handed to `pick` by name: `AR_HELP_CONTENT`, `UI_COPY_AR`. */
const ARABIC_CONST = /^AR_|_AR$/;

/**
 * True when `node` sits on a dictionary's Arabic side: inside a property named `ar`,
 * or inside a constant named like `AR_…` / `…_AR` that is passed to `pick({ ar: … })`.
 */
function insideArabicEntry(node: ts.Node): boolean {
  for (let n: ts.Node | undefined = node.parent; n; n = n.parent) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && ARABIC_CONST.test(n.name.text)) {
      return true;
    }
    if (
      ts.isPropertyAssignment(n) &&
      (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) &&
      n.name.text === 'ar'
    ) {
      return true;
    }
  }
  return false;
}

/** Text of a string-ish node (template parts joined), or null. */
function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' ');
  }
  if (ts.isJsxText(node)) return node.text;
  return null;
}

function findViolations(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const rel = relative(APP_ROOT, file);
  const found: string[] = [];
  const where = (node: ts.Node) =>
    `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`;

  const visit = (node: ts.Node) => {
    const text = literalText(node);
    if (text !== null && !ts.isImportDeclaration(node.parent)) {
      if (ARABIC.test(text.replace(NAME_TOKEN, '')) && !insideArabicEntry(node)) {
        found.push(`${where(node)} Arabic text outside a dictionary: ${text.trim().slice(0, 40)}`);
      } else if (ts.isJsxText(node) && LATIN_WORD.test(text)) {
        found.push(`${where(node)} hard-coded JSX text: ${text.trim().slice(0, 40)}`);
      }
    }
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      TEXT_PROPS.has(node.name.text) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      LATIN_WORD.test(node.initializer.text)
    ) {
      found.push(`${where(node)} hard-coded ${node.name.text}: ${node.initializer.text.slice(0, 40)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe('i18n guard', () => {
  it('keeps every UI string in a per-language dictionary', () => {
    const violations = listSources(APP_ROOT)
      .filter((f) => !ALLOWED_FILES.has(relative(APP_ROOT, f)))
      .flatMap(findViolations);
    expect(violations).toEqual([]);
  });
});
