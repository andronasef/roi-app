import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  type AppLanguage,
  DEFAULT_LANGUAGE,
  localizeContentItem,
  parseContentTranslations,
  SUPPORTED_LANGUAGES,
  blessingItemSchema,
  createSnapshotEnvelopeSchema,
  nameOfGodItemSchema,
  snapshotEnvelopeSchema,
  snapshotTypeSchema,
  verseItemSchema,
  type BlessingItem,
  type NameOfGodItem,
  type SnapshotEnvelope,
  type SnapshotType,
  type VerseItem,
} from '@roi/shared';
import { eq, isNull } from 'drizzle-orm';
import { CONTENT_META_SINGLETON_ID, type BackendDatabase } from '../db/client';
import { blessings, contentMeta, namesOfGod, verses } from '../db/schema';

export interface SnapshotArtifact {
  readonly type: SnapshotType;
  /** Language the items are in (`ar` = the original, backward-compatible file). */
  readonly lang: AppLanguage;
  readonly path: string;
  readonly buffer: Buffer;
  readonly etag: string;
  readonly contentVersion: number;
  readonly itemCount: number;
  readonly envelope: SnapshotEnvelope;
}

export interface RebuildSnapshotsResult {
  readonly contentVersion: number;
  readonly generatedAt: number;
  /** Arabic snapshots (unchanged file names and content, served when no `lang` is given). */
  readonly snapshots: Record<SnapshotType, SnapshotArtifact>;
  /** Every supported language's snapshots, Arabic included. */
  readonly byLanguage: Record<AppLanguage, Record<SnapshotType, SnapshotArtifact>>;
}

const versesEnvelopeSchema = createSnapshotEnvelopeSchema(verseItemSchema);
const namesEnvelopeSchema = createSnapshotEnvelopeSchema(nameOfGodItemSchema);
const blessingsEnvelopeSchema = createSnapshotEnvelopeSchema(blessingItemSchema);

/** `verses.json.gz` for Arabic (the shipped name), `verses.en.json.gz` for other languages. */
export function snapshotFileName(type: SnapshotType, lang: AppLanguage = DEFAULT_LANGUAGE): string {
  return lang === DEFAULT_LANGUAGE ? `${type}.json.gz` : `${type}.${lang}.json.gz`;
}

export function parseTagsJson(tagsJson: string | null): string[] | null {
  if (!tagsJson) {
    return null;
  }
  const parsed: unknown = JSON.parse(tagsJson);
  return Array.isArray(parsed) ? (parsed as string[]) : null;
}

export function compareContentOrder(
  a: { sortOrder: number | null; createdAt: number; id: string },
  b: { sortOrder: number | null; createdAt: number; id: string },
): number {
  const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
  const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  if (a.createdAt !== b.createdAt) {
    return a.createdAt - b.createdAt;
  }
  return a.id.localeCompare(b.id);
}

/** Public item (Arabic) from a `verses` row. */
export function verseRowToItem(row: typeof verses.$inferSelect): VerseItem {
  return {
    id: row.id,
    ref: row.ref,
    text: row.text,
    textFemale: row.textFemale,
    version: row.version,
    sortOrder: row.sortOrder,
    tags: parseTagsJson(row.tagsJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

/** Public item (Arabic) from a `names_of_god` row. */
export function nameOfGodRowToItem(row: typeof namesOfGod.$inferSelect): NameOfGodItem {
  return {
    id: row.id,
    title: row.title,
    text: row.text,
    version: row.version,
    sortOrder: row.sortOrder,
    tags: parseTagsJson(row.tagsJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

/** Public item (Arabic) from a `blessings` row. */
export function blessingRowToItem(row: typeof blessings.$inferSelect): BlessingItem {
  return {
    id: row.id,
    title: row.title,
    verseRef: row.verseRef,
    text: row.text,
    version: row.version,
    sortOrder: row.sortOrder,
    tags: parseTagsJson(row.tagsJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

/**
 * Return `item` in `lang` (per-field fallback to Arabic via `localizeContentItem`). If the
 * localized item would not pass the public item schema (a bad stored translation), the Arabic
 * item is served instead so one row can never break a snapshot rebuild or a delta.
 */
export function localizePublicItem<T extends VerseItem | NameOfGodItem | BlessingItem>(
  item: T,
  translationsJson: string | null,
  lang: AppLanguage,
  schema: { safeParse: (value: unknown) => { success: boolean } },
): T {
  if (lang === DEFAULT_LANGUAGE || !translationsJson) {
    return item;
  }
  const localized = localizeContentItem(item, parseContentTranslations(translationsJson), lang);
  return schema.safeParse(localized).success ? localized : item;
}

function computeEtag(contentVersion: number, buffer: Buffer): string {
  const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 16);
  return `"v${contentVersion}-${hash}"`;
}

function writeAtomicSnapshot(
  snapshotsDir: string,
  type: SnapshotType,
  lang: AppLanguage,
  envelope: SnapshotEnvelope,
): SnapshotArtifact {
  const validated = snapshotEnvelopeSchema.parse(envelope);
  const buffer = gzipSync(Buffer.from(JSON.stringify(validated), 'utf8'));
  const fileName = snapshotFileName(type, lang);
  const finalPath = join(snapshotsDir, fileName);
  const tmpPath = join(snapshotsDir, `${fileName}.tmp`);

  writeFileSync(tmpPath, buffer);
  renameSync(tmpPath, finalPath);

  return {
    type,
    lang,
    path: finalPath,
    buffer,
    etag: computeEtag(validated.contentVersion, buffer),
    contentVersion: validated.contentVersion,
    itemCount: validated.items.length,
    envelope: validated,
  };
}

/**
 * Rebuild all active `.json.gz` snapshots (`verses`, `names_of_god`, `blessings`) for every
 * supported language, atomically inside `<dataDir>/snapshots/`. Arabic keeps the original file
 * names (`verses.json.gz`); other languages get `verses.<lang>.json.gz` with items already
 * localized (no translations map in the payload). Excludes soft-deleted tombstones.
 */
export function rebuildAllSnapshots(
  db: BackendDatabase,
  dataDir: string,
  nowMs = Date.now(),
): RebuildSnapshotsResult {
  const metaRow = db
    .select()
    .from(contentMeta)
    .where(eq(contentMeta.id, CONTENT_META_SINGLETON_ID))
    .get();
  const contentVersion = metaRow?.contentVersion ?? 0;

  const snapshotsDir = join(dataDir, 'snapshots');
  mkdirSync(snapshotsDir, { recursive: true });

  const verseRows = db
    .select()
    .from(verses)
    .where(isNull(verses.deletedAt))
    .all()
    .sort(compareContentOrder)
    .map((row) => ({ item: verseItemSchema.parse(verseRowToItem(row)), tr: row.translationsJson }));

  const nameRows = db
    .select()
    .from(namesOfGod)
    .where(isNull(namesOfGod.deletedAt))
    .all()
    .sort(compareContentOrder)
    .map((row) => ({
      item: nameOfGodItemSchema.parse(nameOfGodRowToItem(row)),
      tr: row.translationsJson,
    }));

  const blessingRows = db
    .select()
    .from(blessings)
    .where(isNull(blessings.deletedAt))
    .all()
    .sort(compareContentOrder)
    .map((row) => ({
      item: blessingItemSchema.parse(blessingRowToItem(row)),
      tr: row.translationsJson,
    }));

  const buildForLanguage = (lang: AppLanguage): Record<SnapshotType, SnapshotArtifact> => {
    const versesEnvelope = versesEnvelopeSchema.parse({
      type: 'verses',
      contentVersion,
      generatedAt: nowMs,
      items: verseRows.map(({ item, tr }) => localizePublicItem(item, tr, lang, verseItemSchema)),
    }) as Extract<SnapshotEnvelope, { type: 'verses' }>;

    const namesEnvelope = namesEnvelopeSchema.parse({
      type: 'names_of_god',
      contentVersion,
      generatedAt: nowMs,
      items: nameRows.map(({ item, tr }) =>
        localizePublicItem(item, tr, lang, nameOfGodItemSchema),
      ),
    }) as Extract<SnapshotEnvelope, { type: 'names_of_god' }>;

    const blessingsEnvelope = blessingsEnvelopeSchema.parse({
      type: 'blessings',
      contentVersion,
      generatedAt: nowMs,
      items: blessingRows.map(({ item, tr }) =>
        localizePublicItem(item, tr, lang, blessingItemSchema),
      ),
    }) as Extract<SnapshotEnvelope, { type: 'blessings' }>;

    return {
      verses: writeAtomicSnapshot(snapshotsDir, 'verses', lang, versesEnvelope),
      names_of_god: writeAtomicSnapshot(snapshotsDir, 'names_of_god', lang, namesEnvelope),
      blessings: writeAtomicSnapshot(snapshotsDir, 'blessings', lang, blessingsEnvelope),
    };
  };

  const byLanguage = Object.fromEntries(
    SUPPORTED_LANGUAGES.map((lang) => [lang, buildForLanguage(lang)]),
  ) as Record<AppLanguage, Record<SnapshotType, SnapshotArtifact>>;

  return {
    contentVersion,
    generatedAt: nowMs,
    snapshots: byLanguage[DEFAULT_LANGUAGE],
    byLanguage,
  };
}

/**
 * Read and validate a pre-built snapshot from `<dataDir>/snapshots/` (`<type>.json.gz` for
 * Arabic, `<type>.<lang>.json.gz` otherwise). Returns `null` when the file does not exist.
 */
export function readSnapshotFromDisk(
  dataDir: string,
  type: SnapshotType,
  lang: AppLanguage = DEFAULT_LANGUAGE,
): SnapshotArtifact | null {
  const validType = snapshotTypeSchema.parse(type);
  const filePath = join(dataDir, 'snapshots', snapshotFileName(validType, lang));

  let buffer: Buffer;
  try {
    buffer = readFileSync(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }

  const parsedJson: unknown = JSON.parse(gunzipSync(buffer).toString('utf8'));
  const envelope = snapshotEnvelopeSchema.parse(parsedJson);
  if (envelope.type !== validType) {
    throw new Error(
      `Snapshot type mismatch at ${filePath}: expected ${validType}, got ${envelope.type}`,
    );
  }

  return {
    type: validType,
    lang,
    path: filePath,
    buffer,
    etag: computeEtag(envelope.contentVersion, buffer),
    contentVersion: envelope.contentVersion,
    itemCount: envelope.items.length,
    envelope,
  };
}
