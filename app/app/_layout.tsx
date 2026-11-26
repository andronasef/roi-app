import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { colorScheme, vars } from 'nativewind';
import { useEffect } from 'react';
import { I18nManager, Platform, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import migrations from '@/drizzle/migrations';
import { useAppearance } from '@/hooks/use-appearance';
import { ERROR_CODES } from '@/constants/telemetry';
import { db } from '@/features/db/client';
import { ProfileProvider } from '@/features/profile/context';
import { ScriptureSizeProvider } from '@/features/scripture/scripture';
import { ContentGate } from '@/features/sync/ContentGate';
import ar from '@/locales/ar.json';
import { getThemePreference } from '@/services/storage';
import { installGlobalErrorScrubber, reportError } from '@/services/telemetry';

installGlobalErrorScrubber();

// One push/pop transition for every screen, both ways, a bit slower than the default
// (350ms) so it feels calm. Android picks the start side itself because it doesn't
// mirror the slide for RTL; iOS uses `simple_push`, the push-style slide that honours
// `animationDuration`. Android ignores `animationDuration`: its timing and easing
// (450ms open / 380ms close, emphasized curve) live in patches/react-native-screens*.
const SCREEN_OPTIONS = {
  headerShown: false,
  animationDuration: 500,
  animation:
    Platform.OS === 'android'
      ? I18nManager.isRTL
        ? 'ios_from_left'
        : 'ios_from_right'
      : 'simple_push',
} as const;

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const { vars: themeVars } = useAppearance();

  useEffect(() => {
    colorScheme.set(getThemePreference());
  }, []);

  useEffect(() => {
    if (error) {
      reportError(ERROR_CODES.E_MIGRATION);
    }
  }, [error]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text className="text-center text-base text-foreground">
          {ar.migrationError}
        </Text>
      </View>
    );
  }

  if (!success) {
    return <View className="flex-1 bg-background" />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* vars() only takes effect on NativeWind-interop'd components (RN View), not on GestureHandlerRootView. */}
      <View style={[{ flex: 1 }, vars(themeVars)]}>
        <ScriptureSizeProvider>
          <ContentGate>
            <ProfileProvider>
              <Stack screenOptions={SCREEN_OPTIONS} />
            </ProfileProvider>
          </ContentGate>
          <PortalHost />
        </ScriptureSizeProvider>
      </View>
    </GestureHandlerRootView>
  );
}
