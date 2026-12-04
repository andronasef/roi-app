import { cleanText, toArabicDigits } from '@roi/shared';
import * as Linking from 'expo-linking';
import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';

import appConfig from '../../app.json';
import { SUPPORT_URLS } from '../../constants/app';
import ar from '../../locales/ar.json';
import type { Gender, UserProfile } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { markStoreReviewPrompted } from '../share-prompt/rule';

export interface LinkingAdapter {
  canOpenURL?: (url: string) => Promise<boolean>;
  openURL: (url: string) => Promise<unknown>;
}

export interface StoreReviewAdapter {
  isAvailableAsync: () => Promise<boolean>;
  requestReview: () => Promise<void>;
  storeUrl?: () => string | null;
}

export type OpenSupportUrlResult =
  | { ok: true }
  | { ok: false; reason: 'invalid_url' | 'unsafe_scheme' | 'unsupported' | 'failed' };

export type AppReviewPlatform = 'ios' | 'android' | 'other';

export type RequestAppReviewResult =
  | { ok: true; method: 'in_app' | 'store_url'; platform: AppReviewPlatform }
  | Extract<OpenSupportUrlResult, { ok: false }>;

export type SettingsProfileValidationResult =
  | { valid: true; profile: UserProfile }
  | { valid: false; error: string };

/** Format the About footer string with Arabic-Indic digits (SET-01, D-14). */
export function formatAppVersionLabel(version: string): string {
  const normalized = version.trim() || '0.1.0';
  return `${ar.settingsAboutPrefix} ${toArabicDigits(normalized)}`;
}

/** Build the Egyptian Arabic Share.share message including Ro'i tagline and link. */
export function buildShareMessage(
  shareUrl: string = SUPPORT_URLS.share,
): string {
  const trimmedUrl = shareUrl.trim() || SUPPORT_URLS.share;
  return `${ar.appName} — ${ar.appTagline}\n${trimmedUrl}`;
}

/** Validate profile name and gender before persisting Settings changes. */
export function validateSettingsProfile(
  name: string,
  gender: Gender,
): SettingsProfileValidationResult {
  const trimmed = cleanText(name);
  const safeGender: Gender = gender === 'female' ? 'female' : 'male';
  if (trimmed.length === 0) {
    return {
      valid: false,
      error: uiCopy('onboarding2MissingError', safeGender),
    };
  }
  return {
    valid: true,
    profile: {
      name: trimmed,
      gender: safeGender,
    },
  };
}

/**
 * Safely open an external support/rate/WhatsApp URL restricted strictly to https://
 * (T-04-09), catching unsupported schemes or rejections without throwing.
 */
export async function openSupportUrl(
  url: string,
  linkingAdapter: LinkingAdapter = Linking,
): Promise<OpenSupportUrlResult> {
  const trimmed = url.trim();
  if (!trimmed) {
    return { ok: false, reason: 'invalid_url' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'invalid_url' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'unsafe_scheme' };
  }

  try {
    if (typeof linkingAdapter.canOpenURL === 'function') {
      const supported = await linkingAdapter.canOpenURL(trimmed);
      if (!supported) {
        return { ok: false, reason: 'unsupported' };
      }
    }
    await linkingAdapter.openURL(trimmed);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Resolve the store URL for the current device platform (`ios` vs `android`),
 * preferring `StoreReview.storeUrl()` when configured in `app.json`.
 */
export function resolvePlatformStoreUrl(
  platform: AppReviewPlatform,
  storeReview: Pick<StoreReviewAdapter, 'storeUrl'> = StoreReview,
  fallbackRateUrl: string = SUPPORT_URLS.rate,
): string {
  const nativeStoreUrl = storeReview.storeUrl?.()?.trim();
  if (nativeStoreUrl) {
    return nativeStoreUrl;
  }
  if (platform === 'android') {
    const androidPkg = appConfig.expo.android.package;
    return (
      appConfig.expo.android.playStoreUrl ||
      `https://play.google.com/store/apps/details?id=${androidPkg}`
    );
  }
  if (platform === 'ios') {
    return appConfig.expo.ios.appStoreUrl || fallbackRateUrl;
  }
  return fallbackRateUrl;
}

/**
 * Trigger the native in-app store rating prompt (`expo-store-review`) based on
 * the detected device platform (iOS App Store / Android Google Play), falling
 * back to opening the platform-specific store URL when in-app review is unavailable.
 */
export async function requestAppReview(options?: {
  platform?: string;
  storeReview?: StoreReviewAdapter;
  linkingAdapter?: LinkingAdapter;
  fallbackRateUrl?: string;
}): Promise<RequestAppReviewResult> {
  // The auto share prompt must never share a session with a store-review request.
  markStoreReviewPrompted();
  const rawPlatform = options?.platform ?? Platform.OS;
  const platform: AppReviewPlatform =
    rawPlatform === 'ios' ? 'ios' : rawPlatform === 'android' ? 'android' : 'other';
  const storeReview = options?.storeReview ?? StoreReview;
  const linkingAdapter = options?.linkingAdapter ?? Linking;
  const fallbackRateUrl = options?.fallbackRateUrl ?? SUPPORT_URLS.rate;

  if (platform === 'ios' || platform === 'android') {
    try {
      if (await storeReview.isAvailableAsync()) {
        await storeReview.requestReview();
        return { ok: true, method: 'in_app', platform };
      }
    } catch {
      // Fall through to opening the platform-specific store URL.
    }
  }

  const storeFallbackUrl = resolvePlatformStoreUrl(
    platform,
    storeReview,
    fallbackRateUrl,
  );
  const openResult = await openSupportUrl(storeFallbackUrl, linkingAdapter);
  if (openResult.ok) {
    return { ok: true, method: 'store_url', platform };
  }
  return openResult;
}
