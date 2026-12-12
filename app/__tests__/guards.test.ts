import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../..');
const APP_ROOT = path.join(REPO_ROOT, 'app');
const SHARED_SRC = path.join(REPO_ROOT, 'shared', 'src');

const APP_SOURCE_DIRS = [
  'app',
  'components',
  'constants',
  'features',
  'hooks',
  'lib',
  'services',
] as const;

function walkSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function collectAppSourceFiles(): string[] {
  return APP_SOURCE_DIRS.flatMap((dir) =>
    walkSourceFiles(path.join(APP_ROOT, dir)),
  );
}

describe('static repository guards', () => {
  it('allows @react-native-firebase imports only in app/services/telemetry.ts', () => {
    const telemetryFile = path.join(APP_ROOT, 'services', 'telemetry.ts');
    const offenders: string[] = [];

    for (const file of collectAppSourceFiles()) {
      if (file === telemetryFile) {
        continue;
      }
      const content = fs.readFileSync(file, 'utf8');
      if (/@react-native-firebase\//.test(content)) {
        offenders.push(path.relative(REPO_ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('forbids physical-direction utility classes and tracking-* classes in app source', () => {
    const forbiddenClassPattern =
      /(?:^|[\s'"`])(ml-|mr-|pl-|pr-|left-|right-|text-left\b|text-right\b|border-l-|border-r-|tracking-)/;
    const offenders: string[] = [];

    for (const file of collectAppSourceFiles()) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbiddenClassPattern.test(content)) {
        offenders.push(path.relative(REPO_ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('resolves tailwindcss major 3 from app/ and keeps admin/ isolated', () => {
    const appRequire = createRequire(path.join(APP_ROOT, 'package.json'));
    const appTwPkgPath = appRequire.resolve('tailwindcss/package.json');
    const appTwPkg = JSON.parse(fs.readFileSync(appTwPkgPath, 'utf8')) as {
      version: string;
    };
    const appMajor = Number(appTwPkg.version.split('.')[0]);
    expect(appMajor).toBe(3);

    const adminPkgPath = path.join(REPO_ROOT, 'admin', 'package.json');
    const adminPkg = JSON.parse(fs.readFileSync(adminPkgPath, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const declaredAdminTw =
      adminPkg.dependencies?.tailwindcss ??
      adminPkg.devDependencies?.tailwindcss;
    const adminRequire = createRequire(adminPkgPath);

    if (declaredAdminTw) {
      const expectedMajor = Number(
        declaredAdminTw.replace(/^[~^]/, '').split('.')[0],
      );
      const adminTwPkgPath = adminRequire.resolve('tailwindcss/package.json');
      const adminTwPkg = JSON.parse(
        fs.readFileSync(adminTwPkgPath, 'utf8'),
      ) as {
        version: string;
      };
      expect(Number(adminTwPkg.version.split('.')[0])).toBe(expectedMajor);
    } else {
      expect(() => adminRequire.resolve('tailwindcss/package.json')).toThrow();
    }
  });

  it('keeps shared/src free of node:, expo, and react-native imports', () => {
    const forbiddenImport =
      /(?:from\s+['"]|require\(\s*['"]|import\(\s*['"])(node:|expo(?:-|\b)|react-native(?:-|\/|\b))/;
    const offenders: string[] = [];

    for (const file of walkSourceFiles(SHARED_SRC)) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbiddenImport.test(content)) {
        offenders.push(path.relative(REPO_ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('keeps (dev) routes gated behind DEV_TOOLS_ENABLED', () => {
    const constantsApp = fs.readFileSync(
      path.join(APP_ROOT, 'constants', 'app.ts'),
      'utf8',
    );
    const devLayout = fs.readFileSync(
      path.join(APP_ROOT, 'app', '(dev)', '_layout.tsx'),
      'utf8',
    );

    expect(constantsApp).toContain("process.env.EXPO_PUBLIC_DEV_TOOLS === '1'");
    expect(devLayout).toContain('DEV_TOOLS_ENABLED');
    expect(devLayout).toContain('Redirect');
  });

  it('forbids offlineAccess, serverAuthCode, setUserId, setUserProperty, and allowFontScaling={false}', () => {
    const offenders: string[] = [];

    for (const file of collectAppSourceFiles()) {
      const content = fs.readFileSync(file, 'utf8');
      if (
        /\bofflineAccess\b/.test(content) ||
        /\bserverAuthCode\b/.test(content) ||
        /\bsetUserId\b/.test(content) ||
        /\bsetUserProperty\b/.test(content) ||
        /allowFontScaling\s*=\s*\{\s*false\s*\}/.test(content)
      ) {
        offenders.push(path.relative(REPO_ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('tracks no Firebase config files, .signing.env, or .jks files in git', () => {
    const stdout = execFileSync('git', ['ls-files'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    const trackedSecrets = stdout
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .filter((line) => {
        const base = path.basename(line);
        return (
          base === 'google-services.json' ||
          base === 'GoogleService-Info.plist' ||
          base === '.signing.env' ||
          base.endsWith('.jks')
        );
      });

    expect(trackedSecrets).toEqual([]);
  });

  it('registers every home tool in the Homepage Editor registry', () => {
    const registry = fs.readFileSync(
      path.join(APP_ROOT, 'features/home/registry.ts'),
      'utf8',
    );
    const repo = fs.readFileSync(
      path.join(APP_ROOT, 'features/profile/repository.ts'),
      'utf8',
    );
    const ids = /HOME_TOOL_IDS = \[([^\]]+)\]/
      .exec(repo)![1]!
      .split(',')
      .map((x) => x.trim().replace(/['"]/g, ''))
      .filter(Boolean);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(registry).toMatch(new RegExp(`\\b${id}\\s*:`));
  });
});

describe('theme colour guards', () => {
  it('BASE in constants/appearance.ts matches the :root / .dark:root triples in global.css', async () => {
    const { BASE } = await import('../constants/appearance');
    const css = fs.readFileSync(path.join(APP_ROOT, 'global.css'), 'utf8');
    const block = (selector: string) => {
      const body = css.split(selector)[1]!.split('}')[0]!;
      return Object.fromEntries(
        [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [
          m[1],
          m[2]!.trim(),
        ]),
      );
    };
    expect(BASE.light).toEqual(block(':root {'));
    expect(BASE.dark).toEqual(block('.dark:root {'));
  });

  it('screens use theme tokens, not hard-coded hex colours', () => {
    // Widgets run in a separate runtime; the colour picker shows raw colours by design.
    const allow = [
      path.join('features', 'widgets') + path.sep,
      path.join('features', 'settings', 'ColorPickerDialog.tsx'),
      // Official Google brand colours.
      path.join('components', 'GoogleLogoIcon.tsx'),
    ];
    const offenders = APP_SOURCE_DIRS.flatMap((d) =>
      walkSourceFiles(path.join(APP_ROOT, d)),
    )
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'))
      .filter(
        (f) => !allow.some((a) => path.relative(APP_ROOT, f).startsWith(a)),
      )
      .flatMap((f) =>
        [...fs.readFileSync(f, 'utf8').matchAll(/['"](#[0-9A-Fa-f]{3,8})['"]/g)]
          // Pure black is only used for shadows, which are theme-agnostic.
          .filter((m) => !/^#0{3}(0{3})?$/.test(m[1]!))
          .map((m) => `${path.relative(APP_ROOT, f)}: ${m[1]}`),
      );
    expect(offenders).toEqual([]);
  });

  it('every seed gives an AA-safe scheme in both modes', async () => {
    const { ACCENTS, CUSTOM_ACCENT_DEFAULT, contrastRatio, deriveScheme } =
      await import('../constants/appearance');
    const seeds: string[] = [];
    for (let h = 0; h < 360; h += 15)
      for (const s of [0, 10, 30, 60, 100])
        for (const l of [0, 3, 15, 35, 50, 65, 85, 97, 100])
          seeds.push(`${h} ${s}% ${l}%`);
    seeds.push(
      '60 100% 50%', '0 0% 0%', '0 0% 3%', '0 0% 100%', '120 100% 50%',
      '240 100% 50%', '180 100% 50%', '300 100% 50%', '55 100% 45%',
      ...ACCENTS.map((a) => a.seed),
      CUSTOM_ACCENT_DEFAULT,
    );
    const pairs: [string, string, number][] = [
      ...['--background', '--card', '--popover', '--muted'].map(
        (b) => ['--foreground', b, 7] as [string, string, number],
      ),
      ['--secondary-foreground', '--secondary', 4.5],
      ...['--background', '--card', '--popover', '--muted'].map(
        (b) => ['--muted-foreground', b, 4.5] as [string, string, number],
      ),
      ...['--background', '--card', '--popover', '--muted', '--secondary'].map(
        (b) => ['--primary', b, 4.5] as [string, string, number],
      ),
      ['--primary-foreground', '--primary', 4.5],
      ['--accent-foreground', '--accent', 4.5],
      ...['--background', '--card', '--popover', '--muted'].map(
        (b) => ['--destructive', b, 4.5] as [string, string, number],
      ),
      ['--destructive-foreground', '--destructive', 4.5],
      ...['--background', '--card', '--popover', '--muted'].map(
        (b) => ['--input', b, 3] as [string, string, number],
      ),
    ];
    expect(pairs).toHaveLength(25);
    expect(seeds.length).toBeGreaterThan(1000);
    const failures: string[] = [];
    for (const seed of seeds)
      for (const dark of [false, true]) {
        const v = deriveScheme(seed, dark);
        for (const [a, b, min] of pairs) {
          const r = contrastRatio(v[a]!, v[b]!);
          if (r < min)
            failures.push(`${seed} ${dark ? 'dark' : 'light'} ${a}/${b} ${r.toFixed(2)}<${min}`);
        }
      }
    expect(failures).toEqual([]);
  });

  it('the seed drives the surfaces', async () => {
    const { ACCENTS, deriveScheme, parseHsl } = await import(
      '../constants/appearance'
    );
    const blue = parseHsl(
      deriveScheme(ACCENTS.find((a) => a.id === 'blue')!.seed, false)['--background']!,
    );
    expect(blue.h).toBeGreaterThanOrEqual(200);
    expect(blue.h).toBeLessThanOrEqual(235);
    expect(parseHsl(deriveScheme('0 0% 3%', false)['--background']!).s).toBe(0);
  });

  it('launch colours and iOS widget fallbacks equal the derived default scheme', async () => {
    const { BASE, hslToHex } = await import('../constants/appearance');
    const hex = (mode: 'light' | 'dark', k: string) => hslToHex(BASE[mode][k]!);
    const cfg = fs.readFileSync(path.join(APP_ROOT, 'app.config.js'), 'utf8');
    expect(cfg).toContain(hex('light', '--background'));
    expect(cfg).toContain(hex('dark', '--background'));
    const keys = ['--background', '--card', '--foreground', '--muted-foreground', '--primary'];
    for (const name of ['Gratitude', 'Intercession', 'Leyaana', 'Memorize']) {
      const src = fs.readFileSync(
        path.join(APP_ROOT, 'features', 'widgets', 'ios', `${name}Widget.tsx`),
        'utf8',
      );
      for (const mode of ['light', 'dark'] as const)
        for (const k of keys) expect(src, `${name} ${mode} ${k}`).toContain(hex(mode, k));
    }
  });
});

describe('boot-time imports', () => {
  // boot.ts sets the language; anything it loads that calls pick() at module
  // level builds its strings first and stays Arabic (Memorize did in English).
  it('boot.ts and storage-core.ts import no UI modules', () => {
    for (const file of ['lib/i18n/boot.ts', 'services/storage-core.ts']) {
      const src = fs.readFileSync(path.join(APP_ROOT, file), 'utf8');
      const specs = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      expect(specs.filter((s) => /features\/|constants\/|services\/storage'/.test(s)), file).toEqual([]);
    }
  });
});
