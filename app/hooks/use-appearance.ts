import { useColorScheme } from 'nativewind';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  appearanceVars,
  CUSTOM_ACCENT,
  resolveColors,
  type AccentId,
  type PresetId,
} from '@/constants/appearance';
import {
  getAccent,
  getAccentCustom,
  getThemePreset,
  storage,
  STORAGE_KEYS,
} from '@/services/storage';

export function useAppearance() {
  const [preset, setPresetState] = useState<PresetId>(getThemePreset);
  const [accent, setAccentState] = useState<AccentId>(getAccent);
  const [custom, setCustomState] = useState<string>(getAccentCustom);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    const sub = storage.addOnValueChangedListener((key) => {
      if (key === STORAGE_KEYS.THEME_PRESET) setPresetState(getThemePreset());
      if (key === STORAGE_KEYS.ACCENT) setAccentState(getAccent());
      if (key === STORAGE_KEYS.ACCENT_CUSTOM) setCustomState(getAccentCustom());
    });
    return () => sub.remove();
  }, []);

  const refreshWidgets = useCallback(() => {
    void Promise.all([
      import('@/features/db/client'),
      import('@/features/widgets/update'),
    ])
      .then(([client, widgets]) => widgets.pushAllWidgets(client.db))
      .catch(() => {});
  }, []);

  const setPreset = useCallback(
    (p: PresetId) => {
      storage.set(STORAGE_KEYS.THEME_PRESET, p);
      refreshWidgets();
    },
    [refreshWidgets],
  );
  const setAccent = useCallback(
    (a: AccentId) => {
      storage.set(STORAGE_KEYS.ACCENT, a);
      refreshWidgets();
    },
    [refreshWidgets],
  );
  /** Save an HSL triple as the custom accent and select it. */
  const setCustomAccent = useCallback(
    (triple: string) => {
      storage.set(STORAGE_KEYS.ACCENT_CUSTOM, triple);
      storage.set(STORAGE_KEYS.ACCENT, CUSTOM_ACCENT);
      refreshWidgets();
    },
    [refreshWidgets],
  );

  const vars = useMemo(
    () => appearanceVars(preset, accent, isDark, custom),
    [preset, accent, isDark, custom],
  );
  const colors = useMemo(
    () => resolveColors(preset, accent, isDark, custom),
    [preset, accent, isDark, custom],
  );

  return {
    preset,
    accent,
    custom,
    isDark,
    setPreset,
    setAccent,
    setCustomAccent,
    vars,
    colors,
  } as const;
}
