import { useColorScheme } from 'nativewind';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  appearanceVars,
  CUSTOM_ACCENT,
  resolveColors,
  type AccentId,
} from '@/constants/appearance';
import {
  getAccent,
  getAccentCustom,
  storage,
  STORAGE_KEYS,
} from '@/services/storage';

export function useAppearance() {
  const [accent, setAccentState] = useState<AccentId>(getAccent);
  const [custom, setCustomState] = useState<string>(getAccentCustom);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    const sub = storage.addOnValueChangedListener((key) => {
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
    () => appearanceVars(accent, isDark, custom),
    [accent, isDark, custom],
  );
  const colors = useMemo(
    () => resolveColors(accent, isDark, custom),
    [accent, isDark, custom],
  );

  return {
    accent,
    custom,
    isDark,
    setAccent,
    setCustomAccent,
    vars,
    colors,
  } as const;
}
