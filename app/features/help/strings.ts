import { localDigits, pick } from '../../lib/i18n/language';

/** UI strings for the help screens and the spotlight tour (see lib/i18n/language.ts). */
export const HELP_STRINGS = pick({
  ar: {
    stepOf: (step: number, total: number) => `${localDigits(step)} من ${localDigits(total)}`,
    skip: 'تخطي',
    previous: 'السابق',
    next: 'التالي',
    done: 'تمام، فهمت',
    helpButtonLabel: 'مساعدة وشرح الأداة',
    back: 'رجوع',
    screenTitle: (toolTitle: string) => `مساعدة — ${toolTitle}`,
    replayTour: 'إعادة الجولة التعريفية',
    faqHeading: 'أسئلة متكررة',
    needMoreHelp: 'محتاج مساعدة زيادة؟',
    whatsapp: 'تواصل عبر واتساب',
    sendQuestion: 'ابعت استفسار',
  },
  en: {
    stepOf: (step, total) => `${localDigits(step)} of ${localDigits(total)}`,
    skip: 'Skip',
    previous: 'Back',
    next: 'Next',
    done: 'Got it',
    helpButtonLabel: 'Help and how this tool works',
    back: 'Back',
    screenTitle: (toolTitle) => `Help — ${toolTitle}`,
    replayTour: 'Replay the tour',
    faqHeading: 'Common questions',
    needMoreHelp: 'Need more help?',
    whatsapp: 'Message us on WhatsApp',
    sendQuestion: 'Send us a question',
  },
});
