import type { ScriptureFontCandidate, ThemePreference } from '../../constants/theme';
import ar from '../../locales/ar.json';

export const THEME_OPTIONS_UI: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: ar.themeSystem },
  { value: 'light', label: ar.themeLight },
  { value: 'dark', label: ar.themeDark },
] as const;

export const FONT_UI: readonly { value: ScriptureFontCandidate; label: string }[] = [
  { value: 'plex', label: ar.fontPlex },
  { value: 'amiri', label: ar.fontAmiri },
  { value: 'scheherazade', label: ar.fontScheherazade },
  { value: 'notoNaskh', label: ar.fontNotoNaskh },
  { value: 'cairo', label: ar.fontCairo },
  { value: 'tajawal', label: ar.fontTajawal },
  { value: 'almarai', label: ar.fontAlmarai },
  { value: 'markazi', label: ar.fontMarkazi },
];
