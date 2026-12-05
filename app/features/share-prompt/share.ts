import { Platform, Share } from 'react-native';

import ar from '../../locales/ar.json';
import {
  openSupportUrl,
  resolvePlatformStoreUrl,
  type AppReviewPlatform,
  type StoreReviewAdapter,
} from '../settings/support';

export type ShareChannel = 'story' | 'social' | 'message';
export type ShareResult = 'shared' | 'dismissed' | 'failed';

export interface SharePayload {
  message: string;
  url?: string;
}

/** The sharer's own store link: App Store on iOS, Play Store on Android. */
export function getStoreLink(
  os: string = Platform.OS,
  storeReview?: Pick<StoreReviewAdapter, 'storeUrl'>,
): string {
  const platform: AppReviewPlatform =
    os === 'ios' ? 'ios' : os === 'android' ? 'android' : 'other';
  return resolvePlatformStoreUrl(platform, storeReview);
}

/** The owner's fixed message; only the store link is substituted. */
export function buildShareText(storeLink: string): string {
  return ar.shareText.replace('{storeLink}', storeLink);
}

export function buildStoryShare(storeLink: string): SharePayload {
  return { message: buildShareText(storeLink) };
}

/** iOS also passes the link as the url item so Facebook (which keeps only the link) gets it. */
export function buildSocialShare(os: string, storeLink: string): SharePayload {
  const message = buildShareText(storeLink);
  return os === 'ios' ? { message, url: storeLink } : { message };
}

/** WhatsApp's documented click-to-chat link without a number (contact picker). https only. */
export function buildWhatsAppShareUrl(storeLink: string): string {
  return `https://wa.me/?text=${encodeURIComponent(buildShareText(storeLink))}`;
}

/**
 * Android's Share.share resolves sharedAction as soon as the chooser opens and never
 * reports a back-out, so it can't prove a share: treat it as dismissed (the card comes
 * back and nothing is recorded). iOS reports the real outcome.
 */
export async function runSheet(
  payload: SharePayload,
  os: string = Platform.OS,
): Promise<ShareResult> {
  try {
    const result = await Share.share(payload);
    if (os === 'android') return 'dismissed';
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch {
    return 'failed';
  }
}

export async function runShare(channel: ShareChannel): Promise<ShareResult> {
  const link = getStoreLink();
  // ponytail: WhatsApp has no public deep link that posts a Status; the OS sheet is the closest
  // no-dependency route (user taps WhatsApp then «حالتي»). A real Status/Stories composer needs
  // a native dependency (react-native-share + Facebook App ID): add only if the owner approves it.
  if (channel === 'story') return runSheet(buildStoryShare(link));
  if (channel === 'social') return runSheet(buildSocialShare(Platform.OS, link));
  // Optimistic: there is no way to observe a sent message, opening WhatsApp counts as done.
  const opened = await openSupportUrl(buildWhatsAppShareUrl(link));
  return opened.ok ? 'shared' : 'failed';
}
