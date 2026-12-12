import { isRtlLanguage } from '@roi/shared';
import { getLocales } from 'expo-localization';
import { I18nManager } from 'react-native';

import { restartApp } from '../../modules/app-restart';
import {
  getOnboardingCompleted,
  getSavedAppLanguage,
  setAppLanguage,
} from '../../services/storage-core';
import { firstLaunchLanguage, setCurrentLanguage } from './language';

/**
 * Runs first (imported at the top of `index.ts`, before expo-router and the
 * Android widget handler), so every module that reads strings sees the right
 * language.
 *
 * Layout direction: the app used to force RTL through the expo-localization
 * plugin (`forcesRTL`), which re-forced RTL on every launch. Now the plugin has
 * no RTL options and the direction follows the app language here.
 * `I18nManager.forceRTL` is persisted natively and applies from the next start,
 * so when the running direction is wrong (first launch on a device whose locale
 * has the other direction, or right after a language change) restart once.
 * Installs that had `forcesRTL` keep the persisted RTL flag, so Arabic users do
 * not restart.
 *
 * First launch (no saved language): a fresh install follows the phone language
 * when it is a supported one, else Arabic, and the choice is saved so later
 * launches stay the same. Installs that already onboarded stay Arabic.
 */
let lang = getSavedAppLanguage();
if (lang === null) {
  lang = firstLaunchLanguage(
    getOnboardingCompleted(),
    getLocales().map((l) => l.languageCode),
  );
  setAppLanguage(lang);
}
setCurrentLanguage(lang);

const wantRtl = isRtlLanguage(lang);
I18nManager.allowRTL(wantRtl);
I18nManager.forceRTL(wantRtl);
// Swap left/right in styles only for RTL (matches the old forced-RTL setup).
I18nManager.swapLeftAndRightInRTL(true);

if (I18nManager.isRTL !== wantRtl) {
  // Still behind the native splash: the user does not see this restart.
  void restartApp('layout direction changed').catch(() => {
    // Headless (Android widget task) or unsupported: keep going; the next
    // normal launch picks up the persisted direction.
  });
}
