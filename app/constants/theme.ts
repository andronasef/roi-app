import { isLatinUi } from '../lib/i18n/language';

export const THEME_OPTIONS = ['system', 'light', 'dark'] as const;

export type ThemePreference = (typeof THEME_OPTIONS)[number];

export const THEME_DEFAULT: ThemePreference = 'system';

export const FONT_FAMILIES = {
  ui: {
    regular: 'IBMPlexSansArabic-Regular',
    medium: 'IBMPlexSansArabic-Medium',
    bold: 'IBMPlexSansArabic-Bold',
  },
  scripture: {
    amiri: {
      regular: 'Amiri-Regular',
      bold: 'Amiri-Bold',
    },
    scheherazade: {
      regular: 'ScheherazadeNew-Regular',
      bold: 'ScheherazadeNew-Bold',
    },
    plex: {
      regular: 'IBMPlexSansArabic-Regular',
      bold: 'IBMPlexSansArabic-Bold',
    },
    notoNaskh: {
      regular: 'NotoNaskhArabic-Regular',
      bold: 'NotoNaskhArabic-Bold',
    },
    cairo: {
      regular: 'Cairo-Regular',
      bold: 'Cairo-Bold',
    },
    tajawal: {
      regular: 'Tajawal-Regular',
      bold: 'Tajawal-Bold',
    },
    almarai: {
      regular: 'Almarai-Regular',
      bold: 'Almarai-Bold',
    },
    markazi: {
      regular: 'MarkaziText-Regular',
      bold: 'MarkaziText-Bold',
    },
  },
} as const;

/**
 * Latin counterparts of FONT_FAMILIES (same keys), used when the UI language is
 * written in Latin script: the Latin glyphs inside the Arabic fonts look poor.
 * Each Arabic choice maps to a Latin font of a similar feel (sans ↔ sans, naskh ↔ serif).
 */
export const LATIN_FONT_FAMILIES = {
  ui: {
    regular: 'IBMPlexSans-Regular',
    medium: 'IBMPlexSans-Medium',
    bold: 'IBMPlexSans-Bold',
  },
  scripture: {
    amiri: { regular: 'Lora-Regular', bold: 'Lora-Bold' },
    scheherazade: { regular: 'EBGaramond-Regular', bold: 'EBGaramond-Bold' },
    plex: { regular: 'IBMPlexSans-Regular', bold: 'IBMPlexSans-Bold' },
    notoNaskh: { regular: 'NotoSerif-Regular', bold: 'NotoSerif-Bold' },
    cairo: { regular: 'Inter-Regular', bold: 'Inter-Bold' },
    tajawal: { regular: 'Poppins-Regular', bold: 'Poppins-Bold' },
    almarai: { regular: 'Nunito-Regular', bold: 'Nunito-Bold' },
    markazi: { regular: 'Merriweather-Regular', bold: 'Merriweather-Bold' },
  },
} as const satisfies Record<keyof typeof FONT_FAMILIES, unknown>;

/** Font set for the current UI language's script (language is fixed per JS run). */
export function appFonts(): {
  ui: (typeof FONT_FAMILIES)['ui'] | (typeof LATIN_FONT_FAMILIES)['ui'];
  scripture: Record<ScriptureFontCandidate, { regular: string; bold: string }>;
} {
  return isLatinUi() ? LATIN_FONT_FAMILIES : FONT_FAMILIES;
}

export type ScriptureFontCandidate = keyof typeof FONT_FAMILIES.scripture;

export const SCRIPTURE_FONT_OPTIONS = [
  'plex',
  'amiri',
  'scheherazade',
  'notoNaskh',
  'cairo',
  'tajawal',
  'almarai',
  'markazi',
] as const;

export const SCRIPTURE_FONT_DEFAULT: ScriptureFontCandidate = 'plex';

export const SCRIPTURE_SIZES = [18, 20, 23, 27, 32] as const;

export const SCRIPTURE_STEP_DEFAULT = 1;

export const SCRIPTURE_LINE_HEIGHT = 1.8;

export const SCRIPTURE_SLIDER_INVERTED = false;

export const MAX_FONT_SIZE_MULTIPLIER = 1.3;

export const MIN_TOUCH = 44;
