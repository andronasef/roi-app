import { type AppLanguage, isRtlLanguage } from '@roi/shared';
import { I18nManager } from 'react-native';

import { restartApp } from '../../modules/app-restart';
import { setAppLanguage } from '../../services/storage';
import { currentLanguage } from './language';

/**
 * Switch the app language: save it, set the layout direction, and restart the
 * app (a full process restart on Android, see `restartApp`) so every string, date and digit (and RTL/LTR) uses the new language.
 * Public content is re-downloaded in the new language by ContentGate after the
 * restart (see `getContentLanguage`); until then the old content stays usable
 * offline.
 */
export async function changeAppLanguage(lang: AppLanguage): Promise<void> {
  if (lang === currentLanguage()) return;
  setAppLanguage(lang);
  const rtl = isRtlLanguage(lang);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  await restartApp('app language changed');
}
