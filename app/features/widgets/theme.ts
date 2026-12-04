import {
  ACCENT_DEFAULT,
  appearanceVars,
  BASE,
  CUSTOM_ACCENT_DEFAULT,
  parseHsl,
  PRESET_DEFAULT,
  type AccentId,
  type PresetId,
} from '../../constants/appearance';
import {
  FONT_FAMILIES,
  SCRIPTURE_FONT_DEFAULT,
  THEME_DEFAULT,
  type ScriptureFontCandidate,
  type ThemePreference,
} from '../../constants/theme';
import {
  getAccent,
  getAccentCustom,
  getScriptureFont,
  getThemePreference,
  getThemePreset,
  storage,
  STORAGE_KEYS,
} from '../../services/storage';

export type HexColor = `#${string}`;

export interface WidgetPalette {
  bg: HexColor;
  cardBg: HexColor;
  fg: HexColor;
  mutedFg: HexColor;
  accent: HexColor;
  border: HexColor;
}

export interface WidgetAppearance {
  theme: ThemePreference;
  preset: PresetId;
  accent: AccentId;
  customAccent: string;
  scriptureFontFamily: string;
}

export interface WidgetMetrics {
  width: number;
  height: number;
  compact: boolean;
  expanded: boolean;
  padding: number;
  borderRadius: number;
  titleFontSize: number;
  badgeFontSize: number;
  verseFontSize: number;
  refFontSize: number;
  hintFontSize: number;
  maxLines: number;
  prayerFontSize: number;
  prayerMetaFontSize: number;
  prayerPaddingV: number;
  prayerGap: number;
  maxVisiblePrayers: number;
}

const DEFAULT_APPEARANCE: WidgetAppearance = {
  theme: THEME_DEFAULT,
  preset: PRESET_DEFAULT,
  accent: ACCENT_DEFAULT,
  customAccent: CUSTOM_ACCENT_DEFAULT,
  scriptureFontFamily: FONT_FAMILIES.scripture.amiri.regular,
};

function hslComponentToHex(c: number): string {
  return Math.round(Math.max(0, Math.min(255, c * 255)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/** Convert an HSL triple ("h s% l%") or "hsl(h, s%, l%)" string to #RRGGBB hex. */
export function hslToHex(hslValue: string): HexColor {
  const { h, s: sPct, l: lPct } = parseHsl(hslValue);
  const s = Math.max(0, Math.min(1, sPct / 100));
  const l = Math.max(0, Math.min(1, lPct / 100));
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${hslComponentToHex(f(0))}${hslComponentToHex(f(8))}${hslComponentToHex(f(4))}` as HexColor;
}

function resolveScriptureFontFamily(candidate?: string): string {
  if (candidate && candidate in FONT_FAMILIES.scripture) {
    return FONT_FAMILIES.scripture[candidate as ScriptureFontCandidate].regular;
  }
  return FONT_FAMILIES.scripture[SCRIPTURE_FONT_DEFAULT].regular;
}

/** Read current user appearance from MMKV, falling back safely in headless/test contexts. */
export function readWidgetAppearance(): WidgetAppearance {
  try {
    return {
      theme: getThemePreference(),
      preset: getThemePreset(),
      accent: getAccent(),
      customAccent: getAccentCustom(),
      scriptureFontFamily: resolveScriptureFontFamily(getScriptureFont()),
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

/** Resolve hex color palette for a widget given user appearance and system colorScheme. */
export function resolveWidgetPalette(
  appearance: Pick<WidgetAppearance, 'theme' | 'preset' | 'accent' | 'customAccent'>,
  colorScheme: 'light' | 'dark',
): WidgetPalette {
  const isDark =
    appearance.theme === 'dark'
      ? true
      : appearance.theme === 'light'
        ? false
        : colorScheme === 'dark';

  const vars = {
    ...BASE[isDark ? 'dark' : 'light'],
    ...appearanceVars(
      appearance.preset,
      appearance.accent,
      isDark,
      appearance.customAccent,
    ),
  };

  return {
    bg: hslToHex(vars['--background']!),
    cardBg: hslToHex(vars['--card']!),
    fg: hslToHex(vars['--foreground']!),
    mutedFg: hslToHex(vars['--muted-foreground']!),
    accent: hslToHex(vars['--accent']!),
    border: hslToHex(vars['--border']!),
  };
}

/** Compute responsive typography and layout metrics from Android WidgetInfo dimensions (dp). */
export function computeWidgetMetrics(widgetInfo?: {
  width?: number;
  height?: number;
}): WidgetMetrics {
  const width = widgetInfo?.width ?? 240;
  const height = widgetInfo?.height ?? 160;
  const compact = width < 175 || height < 120;
  const expanded = width >= 260 && height >= 200;

  const padding = compact ? 10 : expanded ? 18 : 14;
  const borderRadius = compact ? 14 : 16;
  const titleFontSize = compact ? 12 : expanded ? 16 : 14;
  const badgeFontSize = compact ? 10 : expanded ? 12 : 11;
  const refFontSize = compact ? 10 : expanded ? 13 : 12;
  const hintFontSize = compact ? 9 : 11;

  const areaScale = Math.sqrt((width / 220) * (height / 150));
  const rawVerseSize = Math.round(16 * areaScale);
  const maxVerseForWidth = width < 175 ? 14 : width < 230 ? 18 : 22;
  const verseFontSize = Math.max(12, Math.min(maxVerseForWidth, rawVerseSize));

  const reservedHeight = padding * 2 + 32 + 20;
  const availHeight = Math.max(36, height - reservedHeight);
  const maxLines = Math.max(
    2,
    Math.min(10, Math.floor(availHeight / (verseFontSize * 1.42))),
  );

  const prayerFontSize = compact ? 11 : expanded ? 15 : 13;
  const prayerMetaFontSize = compact ? 10 : expanded ? 13 : 12;
  const prayerPaddingV = compact ? 4 : expanded ? 8 : 6;
  const prayerGap = compact ? 4 : expanded ? 8 : 6;
  const prayerAvailHeight = Math.max(32, height - padding * 2 - 34);
  const rowHeight = prayerFontSize * 1.4 + prayerPaddingV * 2 + prayerGap;
  const maxVisiblePrayers = Math.max(
    1,
    Math.min(10, Math.floor(prayerAvailHeight / rowHeight)),
  );

  return {
    width,
    height,
    compact,
    expanded,
    padding,
    borderRadius,
    titleFontSize,
    badgeFontSize,
    verseFontSize,
    refFontSize,
    hintFontSize,
    maxLines,
    prayerFontSize,
    prayerMetaFontSize,
    prayerPaddingV,
    prayerGap,
    maxVisiblePrayers,
  };
}

export function readWidgetTapHintSeen(widget: 'leyaana' | 'memorize'): boolean {
  try {
    const key =
      widget === 'leyaana'
        ? STORAGE_KEYS.WIDGET_LEYAANA_TAP_HINT_SEEN
        : STORAGE_KEYS.WIDGET_MEMORIZE_TAP_HINT_SEEN;
    return storage.getBoolean(key) ?? false;
  } catch {
    return false;
  }
}

export function markWidgetTapHintSeen(widget: 'leyaana' | 'memorize'): void {
  try {
    const key =
      widget === 'leyaana'
        ? STORAGE_KEYS.WIDGET_LEYAANA_TAP_HINT_SEEN
        : STORAGE_KEYS.WIDGET_MEMORIZE_TAP_HINT_SEEN;
    storage.set(key, true);
  } catch {
    // Ignore in environments without MMKV.
  }
}
