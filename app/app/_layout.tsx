import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { colorScheme, vars } from 'nativewind';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import migrations from '@/drizzle/migrations';
import { useAppearance } from '@/hooks/use-appearance';
import { SCREEN_OPTIONS } from '@/constants/navigation';
import { ERROR_CODES } from '@/constants/telemetry';
import { db } from '@/features/db/client';
import { ProfileProvider } from '@/features/profile/context';
import { ScriptureSizeProvider } from '@/features/scripture/scripture';
import { ContentGate } from '@/features/sync/ContentGate';
import ar from '@/locales/ar.json';
import { getThemePreference } from '@/services/storage';
import { installGlobalErrorScrubber, reportError } from '@/services/telemetry';

installGlobalErrorScrubber();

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
