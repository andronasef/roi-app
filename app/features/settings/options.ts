import type { ScriptureFontCandidate, ThemePreference } from '../../constants/theme';
import ar from '../../locales/ar.json';

export const THEME_OPTIONS_UI: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'تلقائي' },
  { value: 'light', label: ar.themeLight },
  { value: 'dark', label: ar.themeDark },
] as const;

export const FONT_UI: readonly { value: ScriptureFontCandidate; label: string }[] = [
  { value: 'amiri', label: ar.fontAmiri },
  { value: 'scheherazade', label: ar.fontScheherazade },
];
