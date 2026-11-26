// Appearance presets + accents. Values are HSL triples ("h s% l%") that override
// the CSS vars in global.css via NativeWind `vars()`. `simple`/`default` = no override.
export const PRESET_IDS = ['simple', 'vibrant', 'warm'] as const;
export type PresetId = (typeof PRESET_IDS)[number];
export const PRESET_DEFAULT: PresetId = 'simple';

type Vars = Record<string, string>;

export const PRESETS: Record<
  PresetId,
  { label: string; light: Vars; dark: Vars }
> = {
  simple: { label: 'بسيط', light: {}, dark: {} },
  vibrant: {
    label: 'شبابي',
    light: {
      '--background': '210 40% 97%',
      '--card': '0 0% 100%',
      '--popover': '0 0% 100%',
      '--secondary': '210 40% 92%',
      '--muted': '210 35% 92%',
      '--border': '210 30% 85%',
      '--input': '210 30% 85%',
    },
    dark: {
      '--background': '230 30% 9%',
      '--card': '230 26% 14%',
      '--popover': '230 26% 14%',
      '--secondary': '230 22% 20%',
      '--muted': '230 22% 18%',
      '--border': '230 20% 26%',
      '--input': '230 20% 26%',
    },
  },
  warm: {
    label: 'دافئ',
    light: {
      '--background': '28 60% 95%',
      '--card': '30 55% 90%',
      '--popover': '28 60% 95%',
      '--secondary': '28 45% 85%',
      '--muted': '28 40% 87%',
      '--border': '28 35% 78%',
      '--input': '28 35% 78%',
    },
    dark: {
      '--background': '20 25% 10%',
      '--card': '20 22% 15%',
      '--popover': '20 22% 15%',
      '--secondary': '20 18% 20%',
      '--muted': '20 18% 18%',
      '--border': '20 16% 26%',
      '--input': '20 16% 26%',
    },
  },
};

export const ACCENTS = [
  { id: 'default', label: 'كهرماني', light: '30 72% 61%', dark: '30 72% 61%' },
  { id: 'blue', label: 'أزرق', light: '217 70% 45%', dark: '217 80% 68%' },
  { id: 'green', label: 'أخضر', light: '152 55% 32%', dark: '152 50% 55%' },
  { id: 'rose', label: 'وردي', light: '340 65% 45%', dark: '340 70% 68%' },
  { id: 'purple', label: 'بنفسجي', light: '265 50% 48%', dark: '265 60% 72%' },
] as const;
export const CUSTOM_ACCENT = 'custom' as const;
export type AccentId = (typeof ACCENTS)[number]['id'] | typeof CUSTOM_ACCENT;
export const ACCENT_DEFAULT: AccentId = 'default';
export const CUSTOM_ACCENT_DEFAULT = '200 60% 45%';

/** Same triples as `:root` / `.dark:root` in global.css (guarded by a test). */
export const BASE: { light: Vars; dark: Vars } = {
  light: {
    '--background': '43 58% 95%',
    '--foreground': '33 15% 15%',
    '--card': '42 46% 91%',
    '--card-foreground': '33 15% 15%',
    '--popover': '43 58% 95%',
    '--popover-foreground': '33 15% 15%',
    '--primary': '30 72% 61%',
    '--primary-foreground': '34 13% 10%',
    '--secondary': '40 32% 87%',
    '--secondary-foreground': '33 15% 15%',
    '--muted': '40 28% 88%',
    '--muted-foreground': '33 10% 38%',
    '--accent': '30 72% 61%',
    '--accent-foreground': '34 13% 10%',
    '--destructive': '4 65% 46%',
    '--destructive-foreground': '43 58% 95%',
    '--border': '38 24% 81%',
    '--input': '38 24% 81%',
    '--ring': '30 72% 61%',
  },
  dark: {
    '--background': '34 13% 10%',
    '--foreground': '42 39% 88%',
    '--card': '34 12% 14%',
    '--card-foreground': '42 39% 88%',
    '--popover': '34 12% 14%',
    '--popover-foreground': '42 39% 88%',
    '--primary': '30 72% 61%',
    '--primary-foreground': '34 13% 10%',
    '--secondary': '34 10% 19%',
    '--secondary-foreground': '42 39% 88%',
    '--muted': '34 10% 18%',
    '--muted-foreground': '38 16% 65%',
    '--accent': '30 72% 61%',
    '--accent-foreground': '34 13% 10%',
    '--destructive': '4 62% 56%',
    '--destructive-foreground': '42 39% 88%',
    '--border': '34 10% 24%',
    '--input': '34 10% 24%',
    '--ring': '30 72% 61%',
  },
};

export type Hsl = { h: number; s: number; l: number };

export function parseHsl(triple: string): Hsl {
  const [h = 0, s = 0, l = 0] = triple.match(/[\d.]+/g)?.map(Number) ?? [];
  return { h, s, l };
}

export const formatHsl = ({ h, s, l }: Hsl) =>
  `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;

/** Dark-mode variant of a user colour: lift lightness so it reads on dark bg. */
export function darkVariant(triple: string): string {
  const c = parseHsl(triple);
  return formatHsl({ ...c, l: Math.min(78, Math.max(55, c.l + 18)) });
}

export function accentOf(
  id: AccentId,
  custom: string = CUSTOM_ACCENT_DEFAULT,
): { light: string; dark: string } {
  if (id === CUSTOM_ACCENT) return { light: custom, dark: darkVariant(custom) };
  return ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
}

/** HSL triple -> RN color string. */
export const hslColor = (triple: string) =>
  `hsl(${triple.replace(/ /g, ', ')})`;

/** Foreground that stays readable on top of `triple`. */
const onColor = (triple: string, isDark: boolean) =>
  parseHsl(triple).l > 60 ? '34 13% 10%' : isDark ? '42 39% 88%' : '0 0% 100%';

export function appearanceVars(
  preset: PresetId,
  accent: AccentId,
  isDark: boolean,
  custom?: string,
): Vars {
  const out: Vars = { ...PRESETS[preset][isDark ? 'dark' : 'light'] };
  if (accent !== 'default') {
    const a = accentOf(accent, custom)[isDark ? 'dark' : 'light'];
    out['--accent'] = a;
    out['--accent-foreground'] = onColor(a, isDark);
    out['--ring'] = a;
    out['--primary'] = a;
    out['--primary-foreground'] = onColor(a, isDark);
  }
  return out;
}

/** Fully-resolved theme (base + preset + accent) as RN colour strings. */
export function resolveColors(
  preset: PresetId,
  accent: AccentId,
  isDark: boolean,
  custom?: string,
) {
  const v = {
    ...BASE[isDark ? 'dark' : 'light'],
    ...appearanceVars(preset, accent, isDark, custom),
  };
  const c = (k: string) => hslColor(v[k]!);
  return {
    background: c('--background'),
    foreground: c('--foreground'),
    card: c('--card'),
    muted: c('--muted'),
    mutedForeground: c('--muted-foreground'),
    border: c('--border'),
    primary: c('--primary'),
    primaryForeground: c('--primary-foreground'),
    accent: c('--accent'),
  };
}
export type ThemeColors = ReturnType<typeof resolveColors>;
