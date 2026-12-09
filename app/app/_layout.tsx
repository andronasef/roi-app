import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { colorScheme, vars } from 'nativewind';
import { useEffect, useRef } from 'react';
import { AppState, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import migrations from '@/drizzle/migrations';
import { setAppNightMode } from '@/modules/app-night-mode';
import { SafeAreaView } from '@/components/SafeAreaView';
import { useAppearance } from '@/hooks/use-appearance';
import { SCREEN_OPTIONS } from '@/constants/navigation';
import { ERROR_CODES } from '@/constants/telemetry';
import { db } from '@/features/db/client';
import type { SyncDatabase } from '@/features/db/events';
import { ProfileProvider } from '@/features/profile/context';
import { ScriptureSizeProvider } from '@/features/scripture/scripture';
import { AppLockGate } from '@/features/security/AppLockGate';
import { AppUpdatePrompt } from '@/features/app-update/AppUpdatePrompt';
import { noteAppState } from '@/features/attention/coordinator';
import { registerDefaultAttentionProbes } from '@/features/attention/probes';
import { SharePromptHost } from '@/features/share-prompt/SharePromptHost';
import { ContentGate } from '@/features/sync/ContentGate';
import { registerDailyDriveSyncTask } from '@/features/sync/background-sync';
import { runDriveSync } from '@/features/sync/drive-sync';
import L from '@/locales';
import { getDriveInitialSyncDone, getThemePreference } from '@/services/storage';
import {
  getTelemetryConsent,
  installGlobalErrorScrubber,
  reportError,
  setTelemetryConsent,
} from '@/services/telemetry';

// Keep the native splash up until the database is ready, instead of an empty page.
void SplashScreen.preventAutoHideAsync().catch(() => {});
installGlobalErrorScrubber();
void setTelemetryConsent(getTelemetryConsent()).catch(() => {});
// Apply the saved light/dark/system choice before the first render (not in an effect).
colorScheme.set(getThemePreference());
setAppNightMode(getThemePreference());
// Before any screen renders: lets lower-priority self-appearing prompts wait for
// What's New / the Home intro / the session's tip (features/attention/coordinator.ts).
registerDefaultAttentionProbes();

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

/**
 * Attention sessions: coming back after a long background starts a new session,
 * so prompts that waited (one self-appearing prompt per session) get their turn.
 */
function AttentionSessionEffect() {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => noteAppState(state));
    return () => sub.remove();
  }, []);
  return null;
}

/**
 * Scheduled reminders keep the text of the language they were scheduled in;
 * after a language change, reschedule them once in the new language.
 */
function ReminderLanguageEffect() {
  useEffect(() => {
    void import('@/features/notifications/language-refresh')
      .then((m) => m.refreshRemindersForLanguage(db as unknown as SyncDatabase))
      .catch(() => {});
  }, []);
  return null;
}

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const { vars: themeVars, isDark, colors } = useAppearance();
  // Root window color behind every view (and on cold start before JS paints).
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);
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
    if (success || error) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [success, error]);

  useEffect(() => {
    if (error) {
      reportError(ERROR_CODES.E_MIGRATION);
    }
  }, [error]);

  // Gates sit inside the vars() View too, or bg-background falls back to the light
  // default and a forced-dark cold start flashes light.
  if (error) {
    return (
      <View style={[{ flex: 1 }, vars(themeVars)]}>
        <SafeAreaView
          edges={['top', 'bottom']}
          className="flex-1 items-center justify-center bg-background px-6"
        >
          {statusBar}
          <Text className="text-center text-base text-foreground">
            {L.migrationError}
          </Text>
        </SafeAreaView>
      </View>
    );
  }

  if (!success) {
    return (
      <View style={[{ flex: 1 }, vars(themeVars)]}>
        <View className="flex-1 bg-background">{statusBar}</View>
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
              <AppLockGate unlockedOverlay={
                  <>
                    <SharePromptHost />
                    <AppUpdatePrompt />
                  </>
                }>
                <ThemeProvider value={navTheme}>
                  <Stack screenOptions={SCREEN_OPTIONS} />
                </ThemeProvider>
              </AppLockGate>
              <DriveSyncEffects />
              <AttentionSessionEffect />
              <ReminderLanguageEffect />
            </ProfileProvider>
          </ContentGate>
          <PortalHost />
        </ScriptureSizeProvider>
      </View>
    </GestureHandlerRootView>
  );
}
