import { Lock } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';

import { SafeAreaView } from '../../components/SafeAreaView';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import {
  getLastBackgroundTimestamp,
  getLockSettings,
  recordBackgroundTimestamp,
  setLockEnabled,
  shouldLockOnForeground,
  verifyBiometricOrPasscode,
} from './app-lock';
import { LOCK_STRINGS as S } from './strings';

/**
 * Biometric / device-passcode lock gate wrapping the root navigator.
 *
 * Keeps children mounted underneath so Expo Router continues processing
 * incoming widget deep links while locked; reveals the target screen on unlock.
 */
export function AppLockGate({
  children,
  unlockedOverlay,
}: {
  children: ReactNode;
  /** Mounted only while the app is not locked (e.g. dialogs that must never draw over the lock screen). */
  unlockedOverlay?: ReactNode;
}) {
  const { profile } = useProfile();
  const [locked, setLocked] = useState(() => getLockSettings().enabled);
  // Neutral cover while the app is not active so the OS app-switcher snapshot shows no content.
  const [covered, setCovered] = useState(false);
  const isAuthenticatingRef = useRef(false);
  // Set on a real 'background' stay; iOS notification shade / call banners only go 'inactive'.
  const wasBackgroundedRef = useRef(false);

  const unlock = useCallback(async () => {
    if (isAuthenticatingRef.current) return;
    isAuthenticatingRef.current = true;
    try {
      const result = await verifyBiometricOrPasscode(S.unlockPrompt);
      if (result.ok) {
        setLocked(false);
      } else if (result.reason === 'not_enrolled') {
        // Device passcode/biometrics were removed: don't trap the user behind an unusable lock.
        setLockEnabled(false);
        setLocked(false);
      }
    } finally {
      isAuthenticatingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (getLockSettings().enabled) {
      void unlock();
    }
  }, [unlock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setCovered(false);
      } else if (getLockSettings().enabled) {
        setCovered(true);
      }
      if (isAuthenticatingRef.current) return;
      if (nextState === 'background') {
        wasBackgroundedRef.current = true;
        recordBackgroundTimestamp(Date.now());
        return;
      }
      if (nextState === 'active') {
        if (!wasBackgroundedRef.current) return;
        wasBackgroundedRef.current = false;
        const { enabled, timeoutSec } = getLockSettings();
        if (
          shouldLockOnForeground(
            enabled,
            timeoutSec,
            getLastBackgroundTimestamp(),
            Date.now(),
          )
        ) {
          setLocked(true);
          void unlock();
        }
      }
    });
    return () => subscription.remove();
  }, [unlock]);

  return (
    <View className="flex-1">
      <View
        className="flex-1"
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={locked}
      >
        {children}
      </View>
      {locked ? null : unlockedOverlay}
      {covered && !locked ? (
        <View className="absolute inset-0 z-50 bg-background" pointerEvents="none" />
      ) : null}
      {locked ? (
        <SafeAreaView
          edges={['top', 'bottom']}
          accessibilityViewIsModal
          className="absolute inset-0 z-50 flex-1 items-center justify-center bg-background px-6"
        >
          <View className="w-full max-w-sm items-center gap-8">
            <View className="h-16 w-16 items-center justify-center rounded-full border border-border bg-card">
              <Icon as={Lock} size={28} className="text-accent" />
            </View>
            <View className="items-center gap-2">
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-center text-3xl font-bold text-foreground"
              >
                {S.lockedTitle}
              </Text>
              <Text className="text-center text-base text-muted-foreground">
                {uiCopy('appLockBody', profile.gender)}
              </Text>
            </View>
            <Pressable
              onPress={() => void unlock()}
              accessibilityRole="button"
              accessibilityLabel={S.openApp}
              className="min-h-[44px] min-w-[200px] items-center justify-center rounded-xl bg-primary px-6 py-4 active:opacity-80"
            >
              <Text className="text-base font-bold text-primary-foreground">
                {S.openApp}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      ) : null}
    </View>
  );
}
