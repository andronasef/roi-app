import { pick } from '../../lib/i18n/language';

/** Home tips card + settings switch strings (tip texts live in tips.ts). */
export const S = pick({
  ar: {
    badge: 'نصيحة',
    gotIt: 'فهمت',
    showMe: 'وريني',
    settingLabel: 'اعرض نصايح',
  },
  en: {
    badge: 'Tip',
    gotIt: 'Got it',
    showMe: 'Show me',
    settingLabel: 'Show tips',
  },
});
