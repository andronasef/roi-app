import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-linking', () => ({
  canOpenURL: vi.fn(async () => true),
  openURL: vi.fn(async () => true),
}));

vi.mock('expo-store-review', () => ({
  isAvailableAsync: vi.fn(async () => true),
  requestReview: vi.fn(async () => undefined),
  storeUrl: vi.fn(() => null),
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

import { SUPPORT_URLS } from '../../../constants/app';
import ar from '../../../locales/ar.json';
import {
  buildShareMessage,
  formatAppVersionLabel,
  openSupportUrl,
  requestAppReview,
  validateSettingsProfile,
  type LinkingAdapter,
  type StoreReviewAdapter,
} from '../support';

describe('settings support helpers', () => {
  it('formats app version with Arabic-Indic digits', () => {
    expect(formatAppVersionLabel('0.1.0')).toBe('تطبيق روعي • الإصدار ٠.١.٠');
    expect(formatAppVersionLabel('12.3.4')).toBe('تطبيق روعي • الإصدار ١٢.٣.٤');
    expect(formatAppVersionLabel('   ')).toBe('تطبيق روعي • الإصدار ٠.١.٠');
  });

  it('allows only https URLs, checks canOpenURL, and handles failures without throwing', async () => {
    const okAdapter: LinkingAdapter = {
      canOpenURL: vi.fn(async () => true),
      openURL: vi.fn(async () => true),
    };

    const okResult = await openSupportUrl(SUPPORT_URLS.whatsapp, okAdapter);
    expect(okResult).toEqual({ ok: true });
    expect(okAdapter.canOpenURL).toHaveBeenCalledWith(SUPPORT_URLS.whatsapp);
    expect(okAdapter.openURL).toHaveBeenCalledWith(SUPPORT_URLS.whatsapp);

    for (const unsafeUrl of [
      '',
      'not-a-url',
      'http://example.com',
      'javascript:alert(1)',
      'tel:+201000000000',
      'file:///etc/passwd',
      'roi://spike',
    ]) {
      const spyAdapter: LinkingAdapter = {
        canOpenURL: vi.fn(async () => true),
        openURL: vi.fn(async () => true),
      };
      const res = await openSupportUrl(unsafeUrl, spyAdapter);
      expect(res.ok).toBe(false);
      expect(spyAdapter.canOpenURL).not.toHaveBeenCalled();
      expect(spyAdapter.openURL).not.toHaveBeenCalled();
    }

    const unsupportedAdapter: LinkingAdapter = {
      canOpenURL: vi.fn(async () => false),
      openURL: vi.fn(async () => true),
    };
    const unsupportedRes = await openSupportUrl(
      SUPPORT_URLS.rate,
      unsupportedAdapter,
    );
    expect(unsupportedRes.ok).toBe(false);
    expect(unsupportedAdapter.openURL).not.toHaveBeenCalled();

    const throwingAdapter: LinkingAdapter = {
      canOpenURL: vi.fn(async () => true),
      openURL: vi.fn(async () => {
        throw new Error('scheme unavailable');
      }),
    };
    await expect(
      openSupportUrl(SUPPORT_URLS.support, throwingAdapter),
    ).resolves.toEqual({ ok: false, reason: 'failed' });
  });

  it('builds a share message containing app name, tagline, and share URL', () => {
    const message = buildShareMessage(SUPPORT_URLS.share);
    expect(message).toContain(ar.appName);
    expect(message).toContain(ar.appTagline);
    expect(message).toContain(SUPPORT_URLS.share);
  });

  it('validates settings profile name and trims valid input cleanly', () => {
    const emptyMale = validateSettingsProfile('   ', 'male');
    expect(emptyMale.valid).toBe(false);
    if (!emptyMale.valid) {
      expect(emptyMale.error).toContain('اكتب اسمك');
    }

    const emptyFemale = validateSettingsProfile('', 'female');
    expect(emptyFemale.valid).toBe(false);
    if (!emptyFemale.valid) {
      expect(emptyFemale.error).toContain('اكتبي اسمك');
    }

    expect(validateSettingsProfile('\u200B ً', 'male').valid).toBe(false);

    expect(validateSettingsProfile('  مريم  ', 'female')).toEqual({
      valid: true,
      profile: { name: 'مريم', gender: 'female' },
    });
  });

  it('wires SettingsScreen grouped cards, /settings route, and keeps PII off telemetry', () => {
    const routePath = path.resolve(__dirname, '../../../app/settings/index.tsx');
    // The list and its per-section pages, checked as one surface.
    const screenSource = [
      'SettingsScreen',
      'AccountSettings',
      'AppearanceSettings',
      'ReadingSettings',
      'LeyaanaSettings',
      'MemorizeSettings',
      'IntercessionSettings',
      'GratitudeSettings',
    ]
      .map((name) => fs.readFileSync(path.resolve(__dirname, `../${name}.tsx`), 'utf8'))
      .join('\n');
    const routeSource = fs.readFileSync(routePath, 'utf8');

    expect(routeSource).toContain('SettingsScreen');

    expect(screenSource).toContain('useThemePreference');
    expect(screenSource).toContain('ScriptureSizeSlider');
    expect(screenSource).toContain('<Scripture');
    expect(screenSource).toContain('updateProfile');
    expect(screenSource).toContain('getGoogleAccountStatus');
    expect(screenSource).toContain('signInWithGoogleDriveScope');
    expect(screenSource).toContain('Share.share');
    expect(screenSource).toContain('openSupportUrl');
    expect(screenSource).toContain('requestAppReview');
    expect(screenSource).toContain('formatAppVersionLabel');
    expect(screenSource).toContain('SUPPORT_URLS.rate');
    expect(screenSource).toContain('SUPPORT_URLS.feedback');
    expect(screenSource).toContain('SUPPORT_URLS.whatsapp');

    // Privacy invariant (T-04-10): never pass user name, gender, or Google email to telemetry
    expect(screenSource).not.toMatch(/track\s*\([^)]*(name|gender|email)/i);
    expect(screenSource).not.toMatch(/reportError\s*\([^)]*(name|gender|email)/i);
  });

  it('triggers in-app store review on iOS and Android, and falls back to platform store URL when unavailable', async () => {
    const iosStoreReview: StoreReviewAdapter = {
      isAvailableAsync: vi.fn(async () => true),
      requestReview: vi.fn(async () => undefined),
      storeUrl: vi.fn(() => null),
    };
    const linkingSpy: LinkingAdapter = {
      canOpenURL: vi.fn(async () => true),
      openURL: vi.fn(async () => true),
    };

    const iosResult = await requestAppReview({
      platform: 'ios',
      storeReview: iosStoreReview,
      linkingAdapter: linkingSpy,
    });
    expect(iosResult).toEqual({ ok: true, method: 'in_app', platform: 'ios' });
    expect(iosStoreReview.requestReview).toHaveBeenCalledTimes(1);
    expect(linkingSpy.openURL).not.toHaveBeenCalled();

    const androidStoreReview: StoreReviewAdapter = {
      isAvailableAsync: vi.fn(async () => true),
      requestReview: vi.fn(async () => undefined),
      storeUrl: vi.fn(() => null),
    };
    const androidResult = await requestAppReview({
      platform: 'android',
      storeReview: androidStoreReview,
      linkingAdapter: linkingSpy,
    });
    expect(androidResult).toEqual({ ok: true, method: 'in_app', platform: 'android' });
    expect(androidStoreReview.requestReview).toHaveBeenCalledTimes(1);

    // Unavailable in-app review falls back to Android Play Store URL on Android
    const unavailableAndroid: StoreReviewAdapter = {
      isAvailableAsync: vi.fn(async () => false),
      requestReview: vi.fn(async () => undefined),
      storeUrl: vi.fn(() => null),
    };
    const androidFallback = await requestAppReview({
      platform: 'android',
      storeReview: unavailableAndroid,
      linkingAdapter: linkingSpy,
    });
    expect(androidFallback).toEqual({ ok: true, method: 'store_url', platform: 'android' });
    expect(linkingSpy.openURL).toHaveBeenLastCalledWith(
      'https://play.google.com/store/apps/details?id=com.increasinglabs.roi',
    );

    // Unavailable in-app review falls back to iOS App Store / rate URL on iOS
    const unavailableIos: StoreReviewAdapter = {
      isAvailableAsync: vi.fn(async () => false),
      requestReview: vi.fn(async () => undefined),
      storeUrl: vi.fn(() => 'https://apps.apple.com/app/id123456789'),
    };
    const iosFallback = await requestAppReview({
      platform: 'ios',
      storeReview: unavailableIos,
      linkingAdapter: linkingSpy,
    });
    expect(iosFallback).toEqual({ ok: true, method: 'store_url', platform: 'ios' });
    expect(linkingSpy.openURL).toHaveBeenLastCalledWith(
      'https://apps.apple.com/app/id123456789',
    );
  });
});
