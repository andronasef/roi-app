import { pick } from '../../lib/i18n/language';

/** App-lock strings (see lib/i18n/language.ts). */
export const LOCK_STRINGS = pick({
  ar: {
    timeoutNow: 'فوراً',
    timeoutOneMinute: 'بعد دقيقة',
    timeoutFiveMinutes: 'بعد ٥ دقائق',
    unlockPrompt: 'افتح قفل روعي',
    fallbackLabel: 'استخدام رمز الموبايل',
    cancelLabel: 'إلغاء',
    lockedTitle: 'روعي مقفول',
    openApp: 'افتح التطبيق',
    settingsTitle: 'قفل التطبيق بالبصمة',
    enableLock: 'تفعيل قفل التطبيق',
    timeoutHeading: 'وقت القفل بعد الخروج',
  },
  en: {
    timeoutNow: 'Immediately',
    timeoutOneMinute: 'After 1 minute',
    timeoutFiveMinutes: 'After 5 minutes',
    unlockPrompt: "Unlock Ro'i",
    fallbackLabel: 'Use phone passcode',
    cancelLabel: 'Cancel',
    lockedTitle: "Ro'i is locked",
    openApp: 'Open the app',
    settingsTitle: 'App lock',
    enableLock: 'Turn on app lock',
    timeoutHeading: 'Lock after leaving the app',
  },
});
