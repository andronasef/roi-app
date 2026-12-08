import { localDigits, pick } from '../../lib/i18n/language';

/** Onboarding UI strings (see lib/i18n/language.ts). */
export const S = pick({
  ar: {
    appName: 'روعي',
    stepOf: (step: number, total: number) =>
      `الخطوة ${localDigits(step)} من ${localDigits(total)}`,
    backToStep: (step: number) => `ارجع للخطوة ${localDigits(step)}`,
    startJourney: 'ابدأ الرحلة',
    nameLabel: 'الاسم',
    genderLabel: 'النوع',
    male: 'ولد',
    female: 'بنت',
    continueWithGoogle: 'استمر باستخدام جوجل',
    continueWithoutSignIn: 'استمر بدون تسجيل',
    googleDialogTitle: 'ربط حساب جوجل',
    closeDialog: 'إغلاق النافذة',
    proceedWithGoogle: 'متابعة مع جوجل',
    tools: {
      leyaana: { title: 'ليا أنا', summary: 'آيات باسمك مخصوصة ليك' },
      memorize: {
        title: 'حفظ الآيات',
        summary: 'راجع آياتك المحفوظة في وقتها من غير ما تنسى',
      },
      intercession: {
        title: 'تشفع',
        summary: 'افتكر الناس اللي بتصلي لأجلهم كل يوم',
      },
      gratitude: {
        title: 'دفتر الشكر',
        summary: 'افتكر تشكر ربنا كل يوم على كل حاجة في حياتك',
      },
    },
    exampleVerse: {
      ref: 'تك ٣٩: ٢',
      text: 'وَكَانَ الرَّبُّ مَعَ {الاسم} فَكَانَ رَجُلًا نَاجِحًا، وَكَانَ فِي بَيْتِ سَيِّدِهِ الْمِصْرِيِّ.',
      textFemale:
        'وَكَانَ الرَّبُّ مَعَ {الاسم} فَكَانَتْ امْرَأَةً نَاجِحَةً، وَكَانَتْ فِي بَيْتِ سَيِّدِهَا الْمِصْرِيِّ.',
    },
    memorizeExampleVerse: '«تَوَكَّلْ عَلَى الرَّبِّ بِكُلِّ قَلْبِكَ»',
    memorizeExampleDue: '• مراجعة اليوم',
    memorizeExampleReviewed: '• تمت مراجعتها ٤ مرات خلال الأسبوع',
    intercessionExample: '«صلاة لأجل شفاء وسلام لماما»',
    gratitudeExample: '«أشكرك يا رب على سلامة البيت واليوم الهادي»',
  },
  en: {
    appName: "Ro'i",
    stepOf: (step, total) => `Step ${step} of ${total}`,
    backToStep: (step) => `Back to step ${step}`,
    startJourney: 'Start the journey',
    nameLabel: 'Name',
    genderLabel: 'Gender',
    male: 'Male',
    female: 'Female',
    continueWithGoogle: 'Continue with Google',
    continueWithoutSignIn: 'Continue without signing in',
    googleDialogTitle: 'Connect your Google account',
    closeDialog: 'Close',
    proceedWithGoogle: 'Continue with Google',
    tools: {
      leyaana: { title: 'For Me', summary: 'Verses with your name, just for you' },
      memorize: {
        title: 'Memorize',
        summary: 'Review the verses you memorize right on time, without forgetting',
      },
      intercession: {
        title: 'Intercession',
        summary: 'Remember the people you pray for, every day',
      },
      gratitude: {
        title: 'Gratitude Journal',
        summary: 'Remember to thank God every day for everything in your life',
      },
    },
    exampleVerse: {
      ref: 'Genesis 39:2',
      text: 'The LORD was with {الاسم}, and he was a prosperous man; and he was in the house of his master the Egyptian.',
      textFemale:
        'The LORD was with {الاسم}, and she was a prosperous woman; and she was in the house of her master the Egyptian.',
    },
    memorizeExampleVerse: '“Trust in the LORD with all your heart”',
    memorizeExampleDue: '• Review today',
    memorizeExampleReviewed: '• Reviewed 4 times this week',
    intercessionExample: '“Praying for healing and peace for Mom”',
    gratitudeExample: '“Thank You, Lord, for a safe home and a calm day”',
  },
});
