import type { ScriptureFontCandidate, ThemePreference } from '../../constants/theme';
import L from '../../locales';

export const THEME_OPTIONS_UI: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: L.themeSystem },
  { value: 'light', label: L.themeLight },
  { value: 'dark', label: L.themeDark },
] as const;

export const FONT_UI: readonly { value: ScriptureFontCandidate; label: string }[] = [
  { value: 'plex', label: L.fontPlex },
  { value: 'amiri', label: L.fontAmiri },
  { value: 'scheherazade', label: L.fontScheherazade },
  { value: 'notoNaskh', label: L.fontNotoNaskh },
  { value: 'cairo', label: L.fontCairo },
  { value: 'tajawal', label: L.fontTajawal },
  { value: 'almarai', label: L.fontAlmarai },
  { value: 'markazi', label: L.fontMarkazi },
];
