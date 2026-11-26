import { I18nManager, Platform } from 'react-native';

// One push/pop transition for every screen, both ways, a bit slower than the default
// (350ms) so it feels calm. Android picks the start side itself because it doesn't
// mirror the slide for RTL; iOS uses `simple_push`, the push-style slide that honours
// `animationDuration`. Android ignores `animationDuration`: its timing and easing
// (450ms open / 380ms close, emphasized curve) live in patches/react-native-screens*.
export const SCREEN_OPTIONS = {
  headerShown: false,
  animationDuration: 500,
  animation:
    Platform.OS === 'android'
      ? I18nManager.isRTL
        ? 'ios_from_left'
        : 'ios_from_right'
      : 'simple_push',
} as const;
