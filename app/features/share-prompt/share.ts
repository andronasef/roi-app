import { Platform, Share } from 'react-native';

import ar from '../../locales/ar.json';
import {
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

async function runSheet(payload: SharePayload): Promise<ShareResult> {
  try {
    const result = await Share.share(payload);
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
  return 'failed';
}
