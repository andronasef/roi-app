import * as LocalAuthentication from 'expo-local-authentication';

import { storage, STORAGE_KEYS } from '../../services/storage';
import { LOCK_STRINGS as S } from './strings';

export type LockTimeoutSec = 0 | 60 | 300;

export const LOCK_TIMEOUT_OPTIONS: ReadonlyArray<{
  value: LockTimeoutSec;
  label: string;
}> = [
  { value: 0, label: S.timeoutNow },
  { value: 60, label: S.timeoutOneMinute },
  { value: 300, label: S.timeoutFiveMinutes },
];

export interface LockSettings {
  enabled: boolean;
  timeoutSec: LockTimeoutSec;
}

export function getLockSettings(): LockSettings {
  const enabled = storage.getBoolean(STORAGE_KEYS.LOCK_ENABLED) ?? false;
  const rawTimeout = storage.getNumber(STORAGE_KEYS.LOCK_TIMEOUT_SEC);
  const timeoutSec: LockTimeoutSec =
    rawTimeout === 60 || rawTimeout === 300 ? rawTimeout : 0;
  return { enabled, timeoutSec };
}

export function setLockEnabled(enabled: boolean): void {
  storage.set(STORAGE_KEYS.LOCK_ENABLED, enabled);
}

export function setLockTimeoutSec(timeoutSec: LockTimeoutSec): void {
  storage.set(STORAGE_KEYS.LOCK_TIMEOUT_SEC, timeoutSec);
}

export function recordBackgroundTimestamp(now = Date.now()): void {
  storage.set(STORAGE_KEYS.LAST_BACKGROUND_AT, now);
}

export function getLastBackgroundTimestamp(): number {
  return storage.getNumber(STORAGE_KEYS.LAST_BACKGROUND_AT) ?? 0;
}

export function shouldLockOnForeground(
  enabled: boolean,
  timeoutSec: LockTimeoutSec,
  lastBackgroundAt: number,
  now = Date.now(),
): boolean {
  if (!enabled) return false;
  if (timeoutSec === 0) return true;
  return now - lastBackgroundAt >= timeoutSec * 1000;
}

export type BiometricVerifyResult =
  | { ok: true }
  | { ok: false; reason: 'not_enrolled' | 'cancelled' | 'failed' };

const NOT_ENROLLED_ERRORS = new Set(['not_enrolled', 'passcode_not_set', 'not_available']);

export async function verifyBiometricOrPasscode(
  promptMessage: string,
): Promise<BiometricVerifyResult> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware && !isEnrolled) {
      return { ok: false, reason: 'not_enrolled' };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      fallbackLabel: S.fallbackLabel,
      cancelLabel: S.cancelLabel,
      disableDeviceFallback: false,
    });
    if (result.success) {
      return { ok: true };
    }
    if (result.error === 'user_cancel') {
      return { ok: false, reason: 'cancelled' };
    }
    return {
      ok: false,
      reason: NOT_ENROLLED_ERRORS.has(result.error) ? 'not_enrolled' : 'failed',
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
