import {
  ACCENT_DEFAULT,
  appearanceVars,
  CUSTOM_ACCENT_DEFAULT,
  hslToHex,
  type AccentId,
  type HexColor,
} from '../../constants/appearance';
import {
  appFonts,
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
  storage,
  STORAGE_KEYS,
} from '../../services/storage';

export { hslToHex };
export type { HexColor };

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
  accent: ACCENT_DEFAULT,
  customAccent: CUSTOM_ACCENT_DEFAULT,
  scriptureFontFamily: FONT_FAMILIES.scripture.amiri.regular,
};

function resolveScriptureFontFamily(candidate?: string): string {
  const { scripture } = appFonts();
  if (candidate && candidate in scripture) {
    return scripture[candidate as ScriptureFontCandidate].regular;
  }
  return scripture[SCRIPTURE_FONT_DEFAULT].regular;
}

/** Read current user appearance from MMKV, falling back safely in headless/test contexts. */
export function readWidgetAppearance(): WidgetAppearance {
  try {
    return {
      theme: getThemePreference(),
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
  appearance: Pick<WidgetAppearance, 'theme' | 'accent' | 'customAccent'>,
  colorScheme: 'light' | 'dark',
): WidgetPalette {
  const isDark =
    appearance.theme === 'dark'
      ? true
      : appearance.theme === 'light'
        ? false
        : colorScheme === 'dark';

  const vars = appearanceVars(
    appearance.accent,
    isDark,
    appearance.customAccent,
  );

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
