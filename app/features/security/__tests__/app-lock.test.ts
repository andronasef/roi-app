import { beforeEach, describe, expect, it, vi } from 'vitest';

const mmkvStore = new Map<string, string | number | boolean>();

vi.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (key: string) => {
      const value = mmkvStore.get(key);
      return typeof value === 'string' ? value : undefined;
    },
    getNumber: (key: string) => {
      const value = mmkvStore.get(key);
      return typeof value === 'number' ? value : undefined;
    },
    getBoolean: (key: string) => {
      const value = mmkvStore.get(key);
      return typeof value === 'boolean' ? value : undefined;
    },
    set: (key: string, value: string | number | boolean) => {
      mmkvStore.set(key, value);
    },
    remove: (key: string) => {
      mmkvStore.delete(key);
    },
  }),
}));

const mockHasHardwareAsync = vi.fn<() => Promise<boolean>>();
const mockIsEnrolledAsync = vi.fn<() => Promise<boolean>>();
const mockAuthenticateAsync = vi.fn<
  (options: {
    promptMessage?: string;
    fallbackLabel?: string;
    cancelLabel?: string;
    disableDeviceFallback?: boolean;
  }) => Promise<{ success: boolean; error?: string }>
>();

vi.mock('expo-local-authentication', () => ({
  hasHardwareAsync: () => mockHasHardwareAsync(),
  isEnrolledAsync: () => mockIsEnrolledAsync(),
  authenticateAsync: (options: {
    promptMessage?: string;
    fallbackLabel?: string;
    cancelLabel?: string;
    disableDeviceFallback?: boolean;
  }) => mockAuthenticateAsync(options),
}));

import {
  getLastBackgroundTimestamp,
  getLockSettings,
  LOCK_TIMEOUT_OPTIONS,
  recordBackgroundTimestamp,
  setLockEnabled,
  setLockTimeoutSec,
  shouldLockOnForeground,
  verifyBiometricOrPasscode,
} from '../app-lock';

describe('app-lock', () => {
  beforeEach(() => {
    mmkvStore.clear();
    vi.clearAllMocks();
  });

  it('defaults getLockSettings() to { enabled: false, timeoutSec: 0 }', () => {
    expect(getLockSettings()).toEqual({ enabled: false, timeoutSec: 0 });
    expect(LOCK_TIMEOUT_OPTIONS).toEqual([
      { value: 0, label: 'فوراً' },
      { value: 60, label: 'بعد دقيقة' },
      { value: 300, label: 'بعد ٥ دقائق' },
    ]);
  });

  it('persists lock enabled, timeoutSec, and background timestamp in MMKV', () => {
    setLockEnabled(true);
    setLockTimeoutSec(60);
    recordBackgroundTimestamp(123_456);

    expect(getLockSettings()).toEqual({ enabled: true, timeoutSec: 60 });
    expect(getLastBackgroundTimestamp()).toBe(123_456);

    setLockTimeoutSec(300);
    expect(getLockSettings()).toEqual({ enabled: true, timeoutSec: 300 });
  });

  it('evaluates shouldLockOnForeground across disabled, 0s, 60s, and 300s timeouts', () => {
    const base = 1_000_000;

    expect(shouldLockOnForeground(false, 0, base, base + 999_999)).toBe(false);
    expect(shouldLockOnForeground(false, 60, base, base + 999_999)).toBe(false);

    expect(shouldLockOnForeground(true, 0, base, base)).toBe(true);
    expect(shouldLockOnForeground(true, 0, base, base + 1)).toBe(true);

    expect(shouldLockOnForeground(true, 60, base, base + 59_999)).toBe(false);
    expect(shouldLockOnForeground(true, 60, base, base + 60_000)).toBe(true);

    expect(shouldLockOnForeground(true, 300, base, base + 299_999)).toBe(false);
    expect(shouldLockOnForeground(true, 300, base, base + 300_000)).toBe(true);
  });

  it('returns not_enrolled when hasHardwareAsync and isEnrolledAsync are both false', async () => {
    mockHasHardwareAsync.mockResolvedValue(false);
    mockIsEnrolledAsync.mockResolvedValue(false);

    const res = await verifyBiometricOrPasscode('افتح قفل روعي');

    expect(res).toEqual({ ok: false, reason: 'not_enrolled' });
    expect(mockAuthenticateAsync).not.toHaveBeenCalled();
  });

  it('calls LocalAuthentication.authenticateAsync with Arabic labels and device fallback enabled', async () => {
    mockHasHardwareAsync.mockResolvedValue(true);
    mockIsEnrolledAsync.mockResolvedValue(true);
    mockAuthenticateAsync.mockResolvedValue({ success: true });

    const res = await verifyBiometricOrPasscode('افتح قفل روعي');

    expect(res).toEqual({ ok: true });
    expect(mockAuthenticateAsync).toHaveBeenCalledWith({
      promptMessage: 'افتح قفل روعي',
      fallbackLabel: 'استخدام رمز الموبايل',
      cancelLabel: 'إلغاء',
      disableDeviceFallback: false,
    });
  });

  it('returns cancelled or failed when authenticateAsync does not succeed', async () => {
    mockHasHardwareAsync.mockResolvedValue(true);
    mockIsEnrolledAsync.mockResolvedValue(true);

    mockAuthenticateAsync.mockResolvedValueOnce({
      success: false,
      error: 'user_cancel',
    });
    expect(await verifyBiometricOrPasscode('افتح قفل روعي')).toEqual({
      ok: false,
      reason: 'cancelled',
    });

    mockAuthenticateAsync.mockResolvedValueOnce({
      success: false,
      error: 'authentication_failed',
    });
    expect(await verifyBiometricOrPasscode('افتح قفل روعي')).toEqual({
      ok: false,
      reason: 'failed',
    });
  });
});
