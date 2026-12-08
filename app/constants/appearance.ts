// One seed colour derives the whole theme (Material 3 tone ladder in OKLCH, like
// Flutter's ColorScheme.fromSeed). Values are HSL triples ("h s% l%") that override
// the CSS vars in global.css via NativeWind `vars()`. The default-seed result is BASE
// and must equal :root / .dark:root in global.css (guarded by a test).
import { pick } from '../lib/i18n/language';

type Vars = Record<string, string>;

export type HexColor = `#${string}`;

/** A seed choice. The first entry is the default and keeps its label. */
export const ACCENTS = [
  { id: 'default', label: pick({ ar: 'كهرماني', en: 'Amber' }), seed: '30 72% 61%' },
  { id: 'blue', label: pick({ ar: 'أزرق', en: 'Blue' }), seed: '217 70% 45%' },
  { id: 'green', label: pick({ ar: 'أخضر', en: 'Green' }), seed: '152 55% 32%' },
  { id: 'rose', label: pick({ ar: 'وردي', en: 'Rose' }), seed: '340 65% 45%' },
  { id: 'purple', label: pick({ ar: 'بنفسجي', en: 'Purple' }), seed: '265 50% 48%' },
] as const;
export const CUSTOM_ACCENT = 'custom' as const;
export type AccentId = (typeof ACCENTS)[number]['id'] | typeof CUSTOM_ACCENT;
export const ACCENT_DEFAULT: AccentId = 'default';
export const CUSTOM_ACCENT_DEFAULT = '200 60% 45%';

export type Hsl = { h: number; s: number; l: number };

export function parseHsl(triple: string): Hsl {
  const [h = 0, s = 0, l = 0] = triple.match(/[\d.]+/g)?.map(Number) ?? [];
  return { h, s, l };
}

export const formatHsl = ({ h, s, l }: Hsl) =>
  `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;

/** HSL triple -> RN color string. */
export const hslColor = (triple: string) =>
  `hsl(${triple.replace(/ /g, ', ')})`;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** HSL -> gamma-encoded sRGB, each channel 0..1. */
function hslToRgb({ h, s, l }: Hsl): [number, number, number] {
  const sat = clamp(s / 100, 0, 1);
  const lig = clamp(l / 100, 0, 1);
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) =>
    lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

const hexBytes = (triple: string) =>
  hslToRgb(parseHsl(triple)).map((c) => Math.round(clamp(c, 0, 1) * 255));

/** Convert an HSL triple ("h s% l%") or "hsl(h, s%, l%)" string to #RRGGBB hex. */
export function hslToHex(hslValue: string): HexColor {
  return `#${hexBytes(hslValue)
    .map((c) => c.toString(16).padStart(2, '0').toUpperCase())
    .join('')}` as HexColor;
}

const toLin = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const toGam = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

const luminance = (triple: string) => {
  const [r = 0, g = 0, b = 0] = hexBytes(triple).map((c) => toLin(c / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio of two HSL triples, measured on their hex rounding. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

// --- OKLCH helpers (Bjorn Ottosson's OKLab) ---

function rgbToOklch(rgb: [number, number, number]) {
  const [r, g, b] = rgb.map(toLin) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, B), h: (Math.atan2(B, A) * 180) / Math.PI };
}

/** Linear sRGB; may be out of gamut. */
function oklchToRgb(L: number, C: number, h: number): number[] {
  const A = C * Math.cos((h * Math.PI) / 180);
  const B = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (v: number[]) => v.every((x) => x >= -1e-4 && x <= 1 + 1e-4);

function rgbToHsl([r, g, b]: number[]): Hsl {
  const mx = Math.max(r!, g!, b!);
  const mn = Math.min(r!, g!, b!);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  if (!d) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    mx === r ? ((g! - b!) / d) % 6 : mx === g ? (b! - r!) / d + 2 : (r! - g!) / d + 4;
  return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 };
}

/** M3 tone (CIE L*) -> OKLab lightness (exact for greys). */
const toneL = (t: number) =>
  Math.cbrt(t > 8 ? ((t + 16) / 116) ** 3 : t / 903.3);

/** Colour at tone `t` with chroma up to `c` (fitted into sRGB), as an HSL triple. */
function tone(h: number, c: number, t: number): string {
  const L = toneL(t);
  let lo = 0;
  let hi = c;
  if (!inGamut(oklchToRgb(L, hi, h))) {
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToRgb(L, mid, h))) lo = mid;
      else hi = mid;
    }
    hi = lo;
  }
  const rgb = oklchToRgb(L, hi, h).map((x) => toGam(clamp(x, 0, 1)));
  const hsl = rgbToHsl(rgb);
  // Hue is meaningless at the ends; keep the literals stable.
  if (Math.round(hsl.l) >= 100) return '0 0% 100%';
  if (Math.round(hsl.l) <= 0) return '0 0% 0%';
  return formatHsl(hsl);
}

/** Walk the tone one step at a time (bounded 0..100) until `ok` holds. */
function fit(
  h: number,
  c: number,
  t: number,
  step: number,
  ok: (v: string) => boolean,
): string {
  let v = tone(h, c, t);
  while (!ok(v) && t + step >= 0 && t + step <= 100) {
    t += step;
    v = tone(h, c, t);
  }
  return v;
}

const ERR = { h: 29, c: 0.19 };

/**
 * Derive all 19 theme tokens from one seed triple. Neutral tones are fixed, so
 * their contrast always holds; primary and destructive walk their tone until
 * they reach 4.5:1 on every surface. Tune tones/chroma here, never the test.
 */
export function deriveScheme(seed: string, isDark: boolean): Vars {
  const { C: sc, h } = rgbToOklch(hslToRgb(parseHsl(seed)));
  const k = clamp(sc / 0.1, 0, 1);
  const [pc, sec, n, nv] = [0.12 * k, 0.05 * k, 0.012 * k, 0.02 * k] as const;
  const T = isDark
    ? { bg: 6, fg: 90, card: 10, pop: 17, muted: 12, mfg: 80, sec: 30, sfg: 90, border: 30, input: 60, pri: 80, pfg: 20, err: 80, efg: 20 }
    : { bg: 98, fg: 10, card: 100, pop: 100, muted: 94, mfg: 30, sec: 90, sfg: 10, border: 80, input: 50, pri: 40, pfg: 100, err: 40, efg: 100 };
  const step = isDark ? 1 : -1;
  const background = tone(h, n, T.bg);
  const foreground = tone(h, n, T.fg);
  const card = tone(h, n, T.card);
  const popover = tone(h, n, T.pop);
  const muted = tone(h, n, T.muted);
  const secondary = tone(h, sec, T.sec);
  const surfaces = [background, card, popover, muted, secondary];
  const aa = (v: string) => surfaces.every((s) => contrastRatio(v, s) >= 4.5);
  const primary = fit(h, pc, T.pri, step, aa);
  const destructive = fit(ERR.h, ERR.c, T.err, step, aa);
  const onOf = (bg: string, hh: number, c: number) => {
    const a = tone(hh, c, 100);
    const b = tone(hh, c, 20);
    return contrastRatio(a, bg) >= contrastRatio(b, bg) ? a : b;
  };
  const primaryForeground = onOf(primary, h, pc);
  return {
    '--background': background,
    '--foreground': foreground,
    '--card': card,
    '--card-foreground': foreground,
    '--popover': popover,
    '--popover-foreground': foreground,
    '--primary': primary,
    '--primary-foreground': primaryForeground,
    '--secondary': secondary,
    '--secondary-foreground': tone(h, n, T.sfg),
    '--muted': muted,
    '--muted-foreground': tone(h, nv, T.mfg),
    '--accent': primary,
    '--accent-foreground': primaryForeground,
    '--destructive': destructive,
    '--destructive-foreground': onOf(destructive, ERR.h, ERR.c),
    '--border': tone(h, nv, T.border),
    '--input': tone(h, nv, T.input),
    '--ring': primary,
  };
}

/** Seed triple for an accent id (custom id returns the stored custom triple). */
export function seedOf(
  id: AccentId,
  custom: string = CUSTOM_ACCENT_DEFAULT,
): string {
  if (id === CUSTOM_ACCENT) return custom;
  return (ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]).seed;
}

/** Default-seed scheme; same triples as `:root` / `.dark:root` in global.css. */
export const BASE: { light: Vars; dark: Vars } = {
  light: deriveScheme(ACCENTS[0].seed, false),
  dark: deriveScheme(ACCENTS[0].seed, true),
};

export function appearanceVars(
  accent: AccentId,
  isDark: boolean,
  custom?: string,
): Vars {
  return deriveScheme(seedOf(accent, custom), isDark);
}

/** Fully-resolved theme as RN colour strings. */
export function resolveColors(
  accent: AccentId,
  isDark: boolean,
  custom?: string,
) {
  const v = appearanceVars(accent, isDark, custom);
  const c = (k: string) => hslColor(v[k]!);
  return {
    background: c('--background'),
    foreground: c('--foreground'),
    card: c('--card'),
    popover: c('--popover'),
    muted: c('--muted'),
    mutedForeground: c('--muted-foreground'),
    border: c('--border'),
    input: c('--input'),
    primary: c('--primary'),
    primaryForeground: c('--primary-foreground'),
    accent: c('--accent'),
    destructive: c('--destructive'),
  };
}
export type ThemeColors = ReturnType<typeof resolveColors>;
