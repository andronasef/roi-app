import { ROUTES } from '../../constants/app';
import { pick } from '../../lib/i18n/language';

/**
 * Home tips «نصايح»: the registry, in the order they are shown.
 *
 * HOW TO ADD A TIP
 * - Append it at the END with a NEW `id` (short, kebab-case, ≤ 40 chars).
 * - NEVER reuse, rename or delete an `id` that shipped: the user's "handled"
 *   mark is a synced settings row `tip.done.<id>` (Drive + .zip backup), so a
 *   renamed tip would show again to everyone who already closed it, and a
 *   reused id would hide a new tip from them. To retire a tip, delete its entry
 *   (old `tip.done.*` rows are then simply ignored), but never hand its id to
 *   another tip. To reword a tip a lot, give it a new id.
 * - Text: Egyptian Arabic + English in the same `pick` below (TypeScript
 *   checks `en` has the same keys). Arabic imperatives are gendered, so `body`
 *   is { male, female }; keep titles neutral.
 * - `target` (optional) adds «وريني»: a route opened with router.push, or
 *   'homeEdit' to open the Home editor in place. Tapping it also counts the tip
 *   as handled.
 */

export type TipTarget = { kind: 'route'; href: string } | { kind: 'homeEdit' };

export interface TipCopy {
  title: string;
  body: { male: string; female: string };
}

export interface TipDef extends TipCopy {
  id: string;
  target?: TipTarget;
}

const COPY = pick<Record<TipId, TipCopy>>({
  ar: {
    widget: {
      title: 'روعي على شاشة موبايلك',
      body: {
        male: 'ضيف ودجت روعي للشاشة الرئيسية في موبايلك، وهتشوف آيتك وصلواتك من غير ما تفتح التطبيق.',
        female:
          'ضيفي ودجت روعي للشاشة الرئيسية في موبايلك، وهتشوفي آيتك وصلواتك من غير ما تفتحي التطبيق.',
      },
    },
    'home-arrange': {
      title: 'رتّب الرئيسية على مزاجك',
      body: {
        male: 'من زرار القلم اللي فوق تقدر تحرّك الأدوات وتكبّرها أو تصغّرها وتخفي اللي مش محتاجه.',
        female:
          'من زرار القلم اللي فوق تقدري تحرّكي الأدوات وتكبّريها أو تصغّريها وتخفي اللي مش محتاجاه.',
      },
    },
    'home-add-tools': {
      title: 'الأدوات الجديدة مستنياك',
      body: {
        male: 'الأداة الجديدة مش بتظهر على الرئيسية لوحدها. ضيفها من القلم › «إضافة».',
        female: 'الأداة الجديدة مش بتظهر على الرئيسية لوحدها. ضيفيها من القلم › «إضافة».',
      },
    },
    reminders: {
      title: 'تذكير لكل أداة',
      body: {
        male: 'فعّل تذكير يومي لكل أداة في الميعاد اللي يناسبك، من الإعدادات › أدواتك.',
        female: 'فعّلي تذكير يومي لكل أداة في الميعاد اللي يناسبك، من الإعدادات › أدواتك.',
      },
    },
    'drive-sync': {
      title: 'بياناتك في أمان',
      body: {
        male: 'اربط جوجل درايف من الإعدادات › حسابك، ولو غيّرت موبايلك هتلاقي كل حاجة زي ما هي.',
        female: 'اربطي جوجل درايف من الإعدادات › حسابك، ولو غيّرتي موبايلك هتلاقي كل حاجة زي ما هي.',
      },
    },
    'memorize-recording': {
      title: 'الآية بصوتك',
      body: {
        male: 'في حفظ الآيات سجّل نفسك وإنت بتقول الآية، واسمعها في الخلفية وإنت بتعمل أي حاجة تانية.',
        female:
          'في حفظ الآيات سجّلي نفسك وإنتي بتقولي الآية، واسمعيها في الخلفية وإنتي بتعملي أي حاجة تانية.',
      },
    },
    'intercession-prayed': {
      title: 'صليت؟ علّم عليها',
      body: {
        male: 'في تشفع دوس «صليت» بعد ما تصلي، والصلاة اللي اتستجابت بتروح لصفحة «اتستجابت».',
        female: 'في تشفع دوسي «صليت» بعد ما تصلي، والصلاة اللي اتستجابت بتروح لصفحة «اتستجابت».',
      },
    },
    'leyaana-favorites': {
      title: 'مفضلتك في ليا أنا',
      body: {
        male: 'في ليا أنا دوس على النجمة عشان تحفظ الآيات والأسماء والبركات في المفضلة.',
        female: 'في ليا أنا دوسي على النجمة عشان تحفظي الآيات والأسماء والبركات في المفضلة.',
      },
    },
    appearance: {
      title: 'روعي بالشكل اللي تحبه',
      body: {
        male: 'غيّر لون التطبيق والخط وحجمه من الإعدادات › المظهر والقراءة.',
        female: 'غيّري لون التطبيق والخط وحجمه من الإعدادات › المظهر والقراءة.',
      },
    },
    'app-lock': {
      title: 'قفل التطبيق',
      body: {
        male: 'تقدر تقفل روعي بالبصمة أو بوشك أو بقفل الموبايل، عشان صلواتك تفضل ليك لوحدك.',
        female: 'تقدري تقفلي روعي بالبصمة أو بوشك أو بقفل الموبايل، عشان صلواتك تفضل ليكي لوحدك.',
      },
    },
    'reading-plan': {
      title: 'خطة قراية على قدّك',
      body: {
        male: 'في خطة القراية اختار الأسفار وعدد الأيام، وروعي يقسّم القراية عليهم.',
        female: 'في خطة القراية اختاري الأسفار وعدد الأيام، وروعي يقسّم القراية عليهم.',
      },
    },
  },
  en: {
    widget: {
      title: "Ro'i on your home screen",
      body: same(
        "Add a Ro'i widget to your phone's home screen to see your verse and prayers without opening the app.",
      ),
    },
    'home-arrange': {
      title: 'Arrange your Home',
      body: same('Tap the pencil at the top to drag, resize and hide your tools.'),
    },
    'home-add-tools': {
      title: 'New tools wait for you',
      body: same("New tools don't appear on Home by themselves. Add them from the pencil › «Add»."),
    },
    reminders: {
      title: 'A reminder for each tool',
      body: same('Turn on a daily reminder for each tool at a time that suits you, in Settings › Your tools.'),
    },
    'drive-sync': {
      title: 'Keep your data safe',
      body: same(
        'Connect Google Drive in Settings › Your account, and everything is still there if you change phones.',
      ),
    },
    'memorize-recording': {
      title: 'The verse in your own voice',
      body: same('In Memorize, record yourself reciting a verse and play it in the background.'),
    },
    'intercession-prayed': {
      title: 'Prayed? Mark it',
      body: same('In Intercession, tap «Prayed» after you pray. Answered prayers move to the «Answered» page.'),
    },
    'leyaana-favorites': {
      title: 'Your favorites in For Me',
      body: same('In For Me, tap the star to save verses, names and blessings to your favorites.'),
    },
    appearance: {
      title: "Make Ro'i yours",
      body: same('Change the app colour, font and text size in Settings › Appearance & reading.'),
    },
    'app-lock': {
      title: 'Lock the app',
      body: same("Lock Ro'i with your fingerprint, face or phone lock, so your prayers stay yours."),
    },
    'reading-plan': {
      title: 'A reading plan that fits you',
      body: same("In Reading Plan, pick the books and the number of days, and Ro'i splits the reading for you."),
    },
  },
});

function same(text: string) {
  return { male: text, female: text };
}

/** Shown in this order. Append only; see "HOW TO ADD A TIP" above. */
const TIP_ORDER = [
  // The widget FAQ lives inside ليا أنا's help page; there is no widget help page, so no «وريني».
  { id: 'widget' },
  { id: 'home-arrange', target: { kind: 'homeEdit' } },
  { id: 'home-add-tools', target: { kind: 'homeEdit' } },
  { id: 'reminders', target: { kind: 'route', href: ROUTES.settings } },
  { id: 'drive-sync', target: { kind: 'route', href: ROUTES.settingsAccount } },
  { id: 'memorize-recording', target: { kind: 'route', href: ROUTES.memorize } },
  { id: 'intercession-prayed', target: { kind: 'route', href: ROUTES.intercession } },
  { id: 'leyaana-favorites', target: { kind: 'route', href: ROUTES.leyaana } },
  { id: 'appearance', target: { kind: 'route', href: ROUTES.settingsAppearance } },
  { id: 'app-lock', target: { kind: 'route', href: ROUTES.settingsSecurity } },
  { id: 'reading-plan', target: { kind: 'route', href: ROUTES.readingPlan } },
] as const satisfies readonly { id: string; target?: TipTarget }[];

export type TipId = (typeof TIP_ORDER)[number]['id'];

export const TIPS: readonly TipDef[] = TIP_ORDER.map((t) => ({
  ...t,
  ...COPY[t.id],
}));
