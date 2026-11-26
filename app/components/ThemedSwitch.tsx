import { Switch, type SwitchProps } from 'react-native';

import { useAppearance } from '../hooks/use-appearance';

/** RN Switch coloured from the active theme/accent (native default ignores CSS vars). */
export function ThemedSwitch(props: SwitchProps) {
  const { colors } = useAppearance();
  return (
    <Switch
      trackColor={{ false: colors.border, true: colors.accent }}
      ios_backgroundColor={colors.border}
      thumbColor={colors.card}
      {...props}
    />
  );
}
