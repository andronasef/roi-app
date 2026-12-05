import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colorScheme, vars } from 'nativewind';
import { useEffect, useRef } from 'react';
import { AppState, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import migrations from '@/drizzle/migrations';
import { SafeAreaView } from '@/components/SafeAreaView';
import { useAppearance } from '@/hooks/use-appearance';
import { SCREEN_OPTIONS } from '@/constants/navigation';
import { ERROR_CODES } from '@/constants/telemetry';
import { db } from '@/features/db/client';
import type { SyncDatabase } from '@/features/db/events';
import { ProfileProvider } from '@/features/profile/context';
import { ScriptureSizeProvider } from '@/features/scripture/scripture';
import { AppLockGate } from '@/features/security/AppLockGate';
import { SharePromptHost } from '@/features/share-prompt/SharePromptHost';
import { ContentGate } from '@/features/sync/ContentGate';
import { registerDailyDriveSyncTask } from '@/features/sync/background-sync';
import { runDriveSync } from '@/features/sync/drive-sync';
import ar from '@/locales/ar.json';
import { getDriveInitialSyncDone, getThemePreference } from '@/services/storage';
import {
  getTelemetryConsent,
  installGlobalErrorScrubber,
  reportError,
  setTelemetryConsent,
} from '@/services/telemetry';

installGlobalErrorScrubber();
void setTelemetryConsent(getTelemetryConsent()).catch(() => {});
// Apply the saved light/dark/system choice before the first render (not in an effect).
colorScheme.set(getThemePreference());

/**
 * Silent pull -> merge -> push Drive sync on app open and every foreground (SYNC-03/SYNC-06).
 * Skips until the first sync/restore has run (`drive_initial_sync_done`), so an empty device
 * can never overwrite a remote backup. Failures are swallowed; local data is the source of truth.
 */
function DriveSyncEffects() {
  const runningRef = useRef(false);

  // Widgets only get data when the app pushes it: do it on open and every foreground,
  // otherwise a freshly placed iOS widget stays on its placeholder.
  useEffect(() => {
    const push = () =>
      void import('@/features/widgets/update')
        .then((w) => w.pushAllWidgets(db as unknown as SyncDatabase))
        .catch(() => {});
    push();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') push();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sync = async () => {
      if (runningRef.current || !getDriveInitialSyncDone()) {
        return;
      }
      runningRef.current = true;
      try {
        await runDriveSync(db as unknown as SyncDatabase);
      } catch {
        // Offline / auth failure: retried on the next foreground.
      } finally {
        runningRef.current = false;
      }
    };

    void sync();
    void registerDailyDriveSyncTask();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void sync();
      }
    });
    return () => subscription.remove();
  }, []);

  return null;
}

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const { vars: themeVars, isDark, colors } = useAppearance();
  // Navigation's default light theme otherwise shows behind transitions in dark mode.
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
    },
  };
  const statusBar = <StatusBar style={isDark ? 'light' : 'dark'} />;

  useEffect(() => {
    if (error) {
      reportError(ERROR_CODES.E_MIGRATION);
    }
  }, [error]);

  if (error) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        className="flex-1 items-center justify-center bg-background px-6"
      >
        {statusBar}
        <Text className="text-center text-base text-foreground">
          {ar.migrationError}
        </Text>
      </SafeAreaView>
    );
  }

  if (!success) {
    return (
      <View className="flex-1 bg-background">
        {statusBar}
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {statusBar}
      {/* vars() only takes effect on NativeWind-interop'd components (RN View), not on GestureHandlerRootView. */}
      <View style={[{ flex: 1 }, vars(themeVars)]}>
        <ScriptureSizeProvider>
          <ContentGate>
            <ProfileProvider>
              <AppLockGate unlockedOverlay={<SharePromptHost />}>
                <ThemeProvider value={navTheme}>
                  <Stack screenOptions={SCREEN_OPTIONS} />
                </ThemeProvider>
              </AppLockGate>
              <DriveSyncEffects />
            </ProfileProvider>
          </ContentGate>
          <PortalHost />
        </ScriptureSizeProvider>
      </View>
    </GestureHandlerRootView>
  );
}
