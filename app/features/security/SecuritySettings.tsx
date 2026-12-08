import { Lock } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { SettingsGroup, SettingsPage, SettingsRow } from '../settings/SettingsLayout';
import {
  getLockSettings,
  LOCK_TIMEOUT_OPTIONS,
  type LockSettings,
  type LockTimeoutSec,
  setLockEnabled,
  setLockTimeoutSec,
  verifyBiometricOrPasscode,
} from './app-lock';
import { LOCK_STRINGS as S } from './strings';

/** Settings sub-page for opt-in biometric / passcode app lock and lock timing. */
export function SecuritySettings() {
  const { profile } = useProfile();
  const [settings, setSettings] = useState<LockSettings>(() =>
    getLockSettings(),
  );
  const [notEnrolledError, setNotEnrolledError] = useState(false);
  const togglingRef = useRef(false);

  const handleToggle = useCallback(async (nextEnabled: boolean) => {
    if (togglingRef.current) return;
    if (!nextEnabled) {
      setLockEnabled(false);
      setNotEnrolledError(false);
      setSettings((prev) => ({ ...prev, enabled: false }));
      return;
    }

    togglingRef.current = true;
    try {
      const result = await verifyBiometricOrPasscode(S.unlockPrompt);
      if (result.ok) {
        setLockEnabled(true);
        setNotEnrolledError(false);
        setSettings((prev) => ({ ...prev, enabled: true }));
      } else {
        setLockEnabled(false);
        setNotEnrolledError(result.reason === 'not_enrolled');
        setSettings((prev) => ({ ...prev, enabled: false }));
      }
    } finally {
      togglingRef.current = false;
    }
  }, []);

  const handleSelectTimeout = useCallback((timeoutSec: LockTimeoutSec) => {
    setLockTimeoutSec(timeoutSec);
    setSettings((prev) => ({ ...prev, timeoutSec }));
  }, []);

  return (
    <SettingsPage title={S.settingsTitle}>
      <View className="gap-2">
        <SettingsGroup>
          <SettingsRow
            icon={Lock}
            label={S.enableLock}
            onPress={() => void handleToggle(!settings.enabled)}
            trailing={
              <ThemedSwitch
                value={settings.enabled}
                onValueChange={(next) => void handleToggle(next)}
                accessibilityLabel={S.enableLock}
              />
            }
          />
        </SettingsGroup>
        {notEnrolledError ? (
          <Text className="px-1 text-start text-sm text-destructive">
            {uiCopy('biometricNotEnrolledError', profile.gender)}
          </Text>
        ) : null}
      </View>

      <View className="gap-2">
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="px-1 text-start text-sm font-bold text-muted-foreground"
        >
          {S.timeoutHeading}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {LOCK_TIMEOUT_OPTIONS.map((option) => {
            const active = settings.timeoutSec === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => handleSelectTimeout(option.value)}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: active }}
                className={
                  active
                    ? 'min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2'
                    : 'min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2'
                }
              >
                <Text
                  className={
                    active
                      ? 'text-sm font-bold text-primary-foreground'
                      : 'text-sm text-foreground'
                  }
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SettingsPage>
  );
}
