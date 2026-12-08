import { pick } from "../../lib/i18n/language";
import type { Gender } from "./repository";

export interface GenderedCopy {
  readonly male: string;
  readonly female: string;
}

/**
 * Gender-aware Egyptian Arabic UI copy dictionary covering Onboarding, Home,
 * ليا أنا, and Settings (PERS-04, D-03, 04-UI-SPEC.md Copywriting Contract).
 */
const UI_COPY_AR = {
  onboarding1Tagline: {
    male: "كلمتك وهويتك وصلاتك في مكان واحد",
    female: "كلمتك وهويتك وصلاتك في مكان واحد",
  },
  onboarding1Cta: {
    male: "ابدأ الرحلة",
    female: "ابدئي الرحلة",
  },
  onboarding2Heading: {
    male: "نحب نناديك بإيه؟",
    female: "نحب نناديكي بإيه؟",
  },
  onboarding2Subtext: {
    male: "عشان الآيات والكلام جوه روعي يكون مكتوب ليك بالاسم",
    female: "عشان الآيات والكلام جوه روعي يكون مكتوب ليكي بالاسم",
  },
  onboarding2NamePlaceholder: {
    male: "اكتب اسمك هنا",
    female: "اكتبي اسمك هنا",
  },
  onboarding2Cta: {
    male: "احفظ اسمي وكمّل",
    female: "احفظي اسمي وكمّلي",
  },
  onboarding2MissingError: {
    male: "اكتب اسمك واختار ولد أو بنت عشان روعي يكلمك بطريقتك",
    female: "اكتبي اسمك واختاري ولد أو بنت عشان روعي يكلمك بطريقتك",
  },
  onboarding3HeadingPrefix: {
    male: "أهلاً بيك، يا ",
    female: "أهلاً بيكي، يا ",
  },
  onboarding3Helper: {
    male: "دي لمحة سريعة من يومك جوه روعي",
    female: "دي لمحة سريعة من يومك جوه روعي",
  },
  onboarding3GoogleDialogBody: {
    male: "حساب جوجل هيسمح لك تبعت اقتراحات لكل الناس، وهيحفظ نسخة احتياطية من صلواتك وآياتك وسطور الشكر وتسجيلاتك في مجلد التطبيق المخفي على جوجل درايف الخاص بيك — من غير ما نشوف أي حاجة من بياناتك",
    female:
      "حساب جوجل هيسمح لك تبعتي اقتراحات لكل الناس، وهيحفظ نسخة احتياطية من صلواتك وآياتك وسطور الشكر وتسجيلاتك في مجلد التطبيق المخفي على جوجل درايف الخاص بيكي — من غير ما نشوف أي حاجة من بياناتك",
  },
  onboardingGoogleError: {
    male: "تعذر ربط حساب جوجل دلوقتي — تقدر تكمل من غير تسجيل وتربطه بعدين من الإعدادات",
    female:
      "تعذر ربط حساب جوجل دلوقتي — تقدري تكمّلي من غير تسجيل وتربطيه بعدين من الإعدادات",
  },
  homeGreetingPrefix: {
    male: "أهلاً بيك يا ",
    female: "أهلاً بيكي يا ",
  },
  homeGreetingNeutral: {
    male: "أهلاً بيك في روعي",
    female: "أهلاً بيكي في روعي",
  },
  homeSubtitle: {
    male: "روعي فاكرلك يومك",
    female: "روعي فاكرلك يومك",
  },
  homeIntroHeading: {
    male: "أهلاً بيك في أدواتك",
    female: "أهلاً بيكي في أدواتك",
  },
  homeIntroBody: {
    male: "دي أدوات بسيطة بتساعدك تنمو في علاقتك مع ربنا يوم بيوم.\n\nادخل على أي أداة واستكشفها براحتك. ولو حابب ترتب أدواتك أو تكبّرها أو تخفي اللي مش محتاجه، دوس على أيقونة التعديل اللي فوق.\n\nولو احتجت أي مساعدة، كلمنا من «المساعدة والتواصل» في الإعدادات.",
    female:
      "دي أدوات بسيطة بتساعدك تنمي في علاقتك مع ربنا يوم بيوم.\n\nادخلي على أي أداة واستكشفيها براحتك. ولو حابة ترتبي أدواتك أو تكبّريها أو تخفي اللي مش محتاجاه، دوسي على أيقونة التعديل اللي فوق.\n\nولو احتجتي أي مساعدة، كلمينا من «المساعدة والتواصل» في الإعدادات.",
  },
  homeIntroDismiss: {
    male: "فهمت، كمّل",
    female: "فهمت، كمّلي",
  },
  leyaanaLongPressHint: {
    male: "اضغط مطولاً للنسخ",
    female: "اضغطي مطولاً للنسخ",
  },
  leyaanaCopyQuestion: {
    male: "الآية دي ليك ولا هتبعتها لحد؟",
    female: "الآية دي ليكي ولا هتبعتيها لحد؟",
  },
  leyaanaEmptyFavoritesBody: {
    male: "دوس على النجمة ⭐ في أي آية أو اسم من أسماء الله أو بركة عشان تلاقيها هنا بسهولة",
    female:
      "دوسي على النجمة ⭐ في أي آية أو اسم من أسماء الله أو بركة عشان تلاقيها هنا بسهولة",
  },
  leyaanaEmptyHistoryBody: {
    male: "كل آية أسبوعية أو شهرية بتوصلك هتتحفظ هنا تلقائي عشان ترجع لها في أي وقت",
    female:
      "كل آية أسبوعية أو شهرية بتوصلك هتتحفظ هنا تلقائي عشان ترجعي لها في أي وقت",
  },
  leyaanaEmptySearchBody: {
    male: "جرّب كلمة تانية أو امسح البحث عشان تشوف كل العناصر",
    female: "جرّبي كلمة تانية أو امسحي البحث عشان تشوفي كل العناصر",
  },
  leyaanaEmptyPersonalBody: {
    male: "تقدر تضيف آية أو اسم من أسماء الله أو بركة خاصة بيك من زر أضف عنصر",
    female:
      "تقدري تضيفي آية أو اسم من أسماء الله أو بركة خاصة بيكي من زر أضف عنصر",
  },
  leyaanaPersonalFormEmptyError: {
    male: "اكتب العنوان والنص الأول عشان نقدر نحفظ العنصر",
    female: "اكتبي العنوان والنص الأول عشان نقدر نحفظ العنصر",
  },
  leyaanaDeleteConfirmBody: {
    male: "متأكد إنك عايز تحذف العنصر ده؟ تقدر ترجع تضيفه تاني في أي وقت.",
    female:
      "متأكدة إنك عايزة تحذفي العنصر ده؟ تقدري ترجعي تضيفيه تاني في أي وقت.",
  },
  leyaanaSuggestOfflineError: {
    male: "محتاجين إنترنت عشان نبعت اقتراحك — أول ما الإنترنت يرجع جرّب تبعت الاقتراح تاني",
    female:
      "محتاجين إنترنت عشان نبعت اقتراحك — أول ما الإنترنت يرجع جرّبي تبعتي الاقتراح تاني",
  },
  leyaanaSuggestSubmitError: {
    male: "ما قدرناش نبعت الاقتراح دلوقتي — تأكد من الإنترنت واضغط اقترح للكل تاني",
    female:
      "ما قدرناش نبعت الاقتراح دلوقتي — اتأكدي من الإنترنت واضغطي اقترح للكل تاني",
  },
  settingsEditPrompt: {
    male: "عدّل اسمك أو النوع عشان روعي يظبط كلامه ليك",
    female: "عدّلي اسمك أو النوع عشان روعي يظبط كلامه ليكي",
  },
  settingsGoogleConnectHint: {
    male: "اربط حساب جوجل عشان تقدر تبعت اقتراحات للكل وتجهّز النسخة الاحتياطية",
    female:
      "اربطي حساب جوجل عشان تقدري تبعتي اقتراحات للكل وتجهّزي النسخة الاحتياطية",
  },
  settingsShareCta: {
    male: "شارك التطبيق",
    female: "شاركي التطبيق",
  },
  settingsRateCta: {
    male: "قيّم التطبيق",
    female: "قيّمي التطبيق",
  },
  settingsHelpCta: {
    male: "اطلب مساعدة",
    female: "اطلبي مساعدة",
  },
  settingsFeedbackCta: {
    male: "بلّغ عن مشكلة أو اطلب ميزة جديدة",
    female: "بلّغي عن مشكلة أو اطلبي ميزة جديدة",
  },
  intercessionEmptyBody: {
    male: "أضف أول صلاة أو شخص بتصلي عشانه من زر أضف صلاة فوق عشان روعي يفتكر معاك",
    female:
      "أضيفي أول صلاة أو شخص بتصلي عشانه من زر أضف صلاة فوق عشان روعي يفتكر معاكي",
  },
  intercessionSearchEmptyBody: {
    male: "جرّب كلمة تانية أو امسح البحث عشان تشوف كل الصلوات",
    female: "جرّبي كلمة تانية أو امسحي البحث عشان تشوفي كل الصلوات",
  },
  answeredEmptyBody: {
    male: "لما ربنا يستجيب صلاة وتعلم عليها اتستجابت، هتفضل محفوظة هنا تشجعك",
    female:
      "لما ربنا يستجيب صلاة وتعلمي عليها اتستجابت، هتفضل محفوظة هنا تشجعك",
  },
  deletePrayerBody: {
    male: "متأكد إنك عايز تحذف الصلاة دي؟ مش هتظهر تاني في القائمة.",
    female: "متأكدة إنك عايزة تحذفي الصلاة دي؟ مش هتظهر تاني في القائمة.",
  },
  clearGratitudeBody: {
    male: "لو مسحت الكلام كله، اليوم ده هيتشال من الدفتر. متأكد؟",
    female: "لو مسحتي الكلام كله، اليوم ده هيتشال من الدفتر. متأكدة؟",
  },
  notificationDeniedError: {
    male: "الإشعارات مقفولة من إعدادات الموبايل — افتحها من الإعدادات عشان نقدر نبعتلك التذكير",
    female:
      "الإشعارات مقفولة من إعدادات الموبايل — افتحيها من الإعدادات عشان نقدر نبعتلك التذكير",
  },
  reminderPromptHeading: {
    male: "تذكير هادي لو حابب",
    female: "تذكير هادي لو حابة",
  },
  reminderPromptBody: {
    male: "تقدر تفعّل إشعار يومي هادي يفكّرك في الميعاد اللي تختاره من غير أي إزعاج.",
    female:
      "تقدري تفعّلي إشعار يومي هادي يفكّرك في الميعاد اللي تختاريه من غير أي إزعاج.",
  },
  memorizeEmptyBody: {
    male: "اختار آية من مكتبة روعي أو ضيف آية خاصة من زر أضف آية فوق عشان تبدأ رحلة الحفظ",
    female:
      "اختاري آية من مكتبة روعي أو ضيفي آية خاصة من زر أضف آية فوق عشان تبدأي رحلة الحفظ",
  },
  memorizeSearchEmptyBody: {
    male: "جرّب كلمة تانية أو اختار فلتر الكل عشان تشوف كل آياتك",
    female: "جرّبي كلمة تانية أو اختاري فلتر الكل عشان تشوفي كل آياتك",
  },
  deleteMemVerseBody: {
    male: "متأكد إنك عايز تحذف الآية دي من الحفظ؟ سجل المراجعة والتسجيلات هيتشالوا كمان.",
    female:
      "متأكدة إنك عايزة تحذفي الآية دي من الحفظ؟ سجل المراجعة والتسجيلات هيتشالوا كمان.",
  },
  appLockBody: {
    male: "افتح التطبيق بالبصمة أو رمز الموبايل عشان تكمل",
    female: "افتح التطبيق بالبصمة أو رمز الموبايل عشان تكملي",
  },
  biometricNotEnrolledError: {
    male: "مفيش بصمة أو رقم سري متفعل على الموبايل — فعّله من إعدادات الموبايل الأول عشان تقدر تشغل القفل.",
    female:
      "مفيش بصمة أو رقم سري متفعل على الموبايل — فعّله من إعدادات الموبايل الأول عشان تقدري تشغلي القفل.",
  },
  drivePrivacyNote: {
    male: "نسختك محفوظة في مجلد التطبيق المخفي على جوجل درايف الخاص بيك، ومفيش أي حاجة بتتبعت لسيرفراتنا.",
    female:
      "نسختك محفوظة في مجلد التطبيق المخفي على جوجل درايف الخاص بيكي، ومفيش أي حاجة بتتبعت لسيرفراتنا.",
  },
  driveRemoteEmpty: {
    male: "مفيش نسخة احتياطية على جوجل درايف لسه — اعمل مزامنة الأول عشان تحفظ بياناتك.",
    female:
      "مفيش نسخة احتياطية على جوجل درايف لسه — اعملي مزامنة الأول عشان تحفظي بياناتك.",
  },
  driveSyncError: {
    male: "تعذر الاتصال بجوجل درايف دلوقتي — بياناتك محفوظة على موبايلك وتقدر تجرب المزامنة تاني لما الإنترنت يرجع.",
    female:
      "تعذر الاتصال بجوجل درايف دلوقتي — بياناتك محفوظة على موبايلك وتقدري تجربي المزامنة تاني لما الإنترنت يرجع.",
  },
  zipInvalidError: {
    male: "الملف ده مش نسخة احتياطية صالحة لروعي — تأكد إنك اخترت ملف .zip متصدر من التطبيق.",
    female:
      "الملف ده مش نسخة احتياطية صالحة لروعي — تأكدي إنك اخترتي ملف .zip متصدر من التطبيق.",
  },
  shareTitle: {
    male: "متوقفش البركة عندك",
    female: "متوقفيش البركة عندك",
  },
  shareBody: {
    male: "زي ما التطبيق ده كان سبب بركة كبيرة ليك، عاوزينك كمان تبارك غيرك إنه يعرفه هو كمان. فبنطلب منك إنك تشاركه مع اللي حواليك بالطريقة اللي تحبها.",
    female:
      "زي ما التطبيق ده كان سبب بركة كبيرة ليكي، عاوزينك كمان تباركي غيرك إنه يعرفه هو كمان. فبنطلب منك إنك تشاركيه مع اللي حواليكي بالطريقة اللي تحبيها.",
  },
  shareStoryCta: {
    male: "شاركه ستوري واتساب",
    female: "شاركيه ستوري واتساب",
  },
  shareSocialCta: {
    male: "شاركه على السوشيال ميديا",
    female: "شاركيه على السوشيال ميديا",
  },
  shareMessageCta: {
    male: "شاركه في رسالة لأصحابك",
    female: "شاركيه في رسالة لأصحابك",
  },
  shareThanks: {
    male: "شكراً إنك شاركته 🤍",
    female: "شكراً إنك شاركتيه 🤍",
  },
} satisfies Record<string, GenderedCopy>;

export type UiCopyKey = keyof typeof UI_COPY_AR;

/** Same keys as UI_COPY_AR; English uses the same text for both genders. */
const UI_COPY_EN: Record<UiCopyKey, GenderedCopy> = {
  onboarding1Tagline: same("Your Word, your identity, and your prayer in one place"),
  onboarding1Cta: same("Start the journey"),
  onboarding2Heading: same("What should we call you?"),
  onboarding2Subtext: same("So the verses and words inside Ro'i are written to you, by name"),
  onboarding2NamePlaceholder: same("Type your name here"),
  onboarding2Cta: same("Save my name and continue"),
  onboarding2MissingError: same("Type your name and choose Male or Female so Ro'i can speak to you your way"),
  onboarding3HeadingPrefix: same("Welcome, "),
  onboarding3Helper: same("Here's a quick look at your day in Ro'i"),
  onboarding3GoogleDialogBody: same(
    "A Google account lets you send suggestions for everyone, and saves a backup of your prayers, verses, gratitude lines, and recordings in the app's hidden folder on your own Google Drive — without us seeing any of your data",
  ),
  onboardingGoogleError: same(
    "Couldn't connect your Google account right now — you can continue without signing in and connect it later from Settings",
  ),
  homeGreetingPrefix: same("Welcome, "),
  homeGreetingNeutral: same("Welcome to Ro'i"),
  homeSubtitle: same("Ro'i remembers your day for you"),
  homeIntroHeading: same("Welcome to your tools"),
  homeIntroBody: same(
    "These are simple tools that help you grow in your relationship with God, day by day.\n\nOpen any tool and explore it at your own pace. If you'd like to rearrange your tools, resize them, or hide the ones you don't need, tap the edit icon at the top.\n\nIf you ever need help, reach us from «Help & contact» in Settings.",
  ),
  homeIntroDismiss: same("Got it, continue"),
  leyaanaLongPressHint: same("Long-press to copy"),
  leyaanaCopyQuestion: same("Is this verse for you, or are you sending it to someone?"),
  leyaanaEmptyFavoritesBody: same(
    "Tap the star ⭐ on any verse, name of God, or blessing to find it here easily",
  ),
  leyaanaEmptyHistoryBody: same(
    "Every weekly or monthly verse you receive is saved here automatically, so you can come back to it anytime",
  ),
  leyaanaEmptySearchBody: same("Try another word or clear the search to see everything"),
  leyaanaEmptyPersonalBody: same(
    "You can add your own verse, name of God, or blessing with the Add item button",
  ),
  leyaanaPersonalFormEmptyError: same("Write the title and the text first so we can save the item"),
  leyaanaDeleteConfirmBody: same(
    "Are you sure you want to delete this item? You can add it again anytime.",
  ),
  leyaanaSuggestOfflineError: same(
    "We need internet to send your suggestion — try sending it again once you're back online",
  ),
  leyaanaSuggestSubmitError: same(
    "We couldn't send the suggestion right now — check your internet and tap Suggest for everyone again",
  ),
  settingsEditPrompt: same("Edit your name or gender so Ro'i speaks to you the right way"),
  settingsGoogleConnectHint: same(
    "Connect your Google account to send suggestions for everyone and set up your backup",
  ),
  settingsShareCta: same("Share the app"),
  settingsRateCta: same("Rate the app"),
  settingsHelpCta: same("Ask for help"),
  settingsFeedbackCta: same("Report a problem or request a feature"),
  intercessionEmptyBody: same(
    "Add your first prayer or someone you're praying for with the Add prayer button above, so Ro'i can remember with you",
  ),
  intercessionSearchEmptyBody: same("Try another word or clear the search to see all prayers"),
  answeredEmptyBody: same(
    "When God answers a prayer and you mark it as answered, it stays here to encourage you",
  ),
  deletePrayerBody: same(
    "Are you sure you want to delete this prayer? It won't show in the list anymore.",
  ),
  clearGratitudeBody: same(
    "If you clear all the text, this day will be removed from the journal. Are you sure?",
  ),
  notificationDeniedError: same(
    "Notifications are turned off in your phone settings — turn them on in Settings so we can send you the reminder",
  ),
  reminderPromptHeading: same("A gentle reminder, if you'd like"),
  reminderPromptBody: same(
    "You can turn on a gentle daily notification that reminds you at the time you choose, without any noise.",
  ),
  memorizeEmptyBody: same(
    "Pick a verse from Ro'i's library or add your own with the Add verse button above to start memorizing",
  ),
  memorizeSearchEmptyBody: same(
    "Try another word or choose the All filter to see all your verses",
  ),
  deleteMemVerseBody: same(
    "Are you sure you want to remove this verse from Memorize? Its review history and recordings will be removed too.",
  ),
  appLockBody: same("Unlock the app with your fingerprint, face, or phone passcode to continue"),
  biometricNotEnrolledError: same(
    "No fingerprint, face, or passcode is set up on this phone — turn one on in your phone settings first to use the lock.",
  ),
  drivePrivacyNote: same(
    "Your backup is kept in the app's hidden folder on your own Google Drive, and nothing is sent to our servers.",
  ),
  driveRemoteEmpty: same(
    "There's no backup on Google Drive yet — sync first to save your data.",
  ),
  driveSyncError: same(
    "Couldn't reach Google Drive right now — your data is safe on your phone, and you can try syncing again when you're back online.",
  ),
  zipInvalidError: same(
    "This file isn't a valid Ro'i backup — make sure you picked a .zip file exported from the app.",
  ),
  shareTitle: same("Don't let the blessing stop with you"),
  shareBody: same(
    "Just as this app has been a blessing to you, we'd love for you to bless others by helping them find it too. Please share it with the people around you, in whatever way you like.",
  ),
  shareStoryCta: same("Share it as a WhatsApp story"),
  shareSocialCta: same("Share it on social media"),
  shareMessageCta: same("Share it in a message to your friends"),
  shareThanks: same("Thank you for sharing it 🤍"),
};

function same(text: string): GenderedCopy {
  return { male: text, female: text };
}

/** Gender-aware UI copy in the app language (fixed per run; see lib/i18n/language.ts). */
export const UI_COPY: Record<UiCopyKey, GenderedCopy> = pick<Record<UiCopyKey, GenderedCopy>>({
  ar: UI_COPY_AR,
  en: UI_COPY_EN,
});

/** Resolve a gender-aware UI string (Egyptian Arabic or English), defaulting safely to male/neutral. */
export function uiCopy(key: UiCopyKey, gender: Gender = "male"): string {
  const entry = UI_COPY[key];
  return gender === "female" ? entry.female : entry.male;
}
