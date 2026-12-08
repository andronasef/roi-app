import { ROUTES } from '../../constants/app';
import { pick } from '../../lib/i18n/language';
import type { Gender } from '../profile/repository';

export const TOOL_IDS = [
  'leyaana',
  'memorize',
  'intercession',
  'gratitude',
  'readingPlan',
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export interface GenderedText {
  male: string;
  female: string;
}

export interface TourStep {
  targetKey: string;
  title: string;
  body: string | GenderedText;
}

export interface ToolFaqItem {
  id: string;
  chipLabel: string;
  question: string;
  answer: string | GenderedText;
}

export interface ToolEmptyStateCopy {
  heading: string | GenderedText;
  body: GenderedText;
  cta: string;
}

export interface ToolHelpContent {
  id: ToolId;
  title: string;
  route: string;
  purpose: GenderedText;
  steps: readonly TourStep[];
  emptyState: ToolEmptyStateCopy;
  faqs: readonly ToolFaqItem[];
}

export function isToolId(value: unknown): value is ToolId {
  return (
    typeof value === 'string' &&
    (TOOL_IDS as readonly string[]).includes(value)
  );
}

export function resolveToolId(value: unknown): ToolId {
  return isToolId(value) ? value : 'leyaana';
}

export function resolveGenderedText(
  text: string | GenderedText,
  gender: Gender,
): string {
  if (typeof text === 'string') {
    return text;
  }
  return gender === 'female' ? text.female : text.male;
}

const AR_HELP_CONTENT: Record<ToolId, ToolHelpContent> = {
  leyaana: {
    id: 'leyaana',
    title: 'ليا أنا',
    route: ROUTES.leyaana,
    purpose: {
      male: 'بطاقة يومية فيها آية من الكتاب، اسم من أسماء الله، وبركة روحية — تقدر تقراها، تحفظها بالنجمة، أو تسمعها في يومك.',
      female:
        'بطاقة يومية فيها آية من الكتاب، اسم من أسماء الله، وبركة روحية — تقدري تقريها، تحفظيها بالنجمة، أو تسمعيها في يومك.',
    },
    steps: [
      {
        targetKey: 'leyaana-card',
        title: 'البطاقة اليومية',
        body: {
          male: 'هنا بتلاقي آية النهاردة، تقدر تصلي بيها طول اليوم وتاخدها على حياتك.',
          female:
            'هنا بتلاقي آية النهاردة، تقدري تصلي بيها طول اليوم وتاخديها على حياتك.',
        },
      },
      {
        targetKey: 'leyaana-star',
        title: 'حفظ بالنجمة ⭐',
        body: {
          male: 'لو آية أو اسم لمس قلبك، دوس على النجمة عشان تلاقيه في المفضلة وقت ما تحب.',
          female:
            'لو آية أو اسم لمس قلبك، دوسي على النجمة عشان تلاقيه في المفضلة وقت ما تحبي.',
        },
      },
      {
        targetKey: 'leyaana-browse',
        title: 'تصفح المكتبة كلها',
        body: {
          male: 'من هنا تقدر تتصفح كل أسماء الله والبركات والآيات، أو تفتح المفضلة والسجل.',
          female:
            'من هنا تقدري تتصفحي كل أسماء الله والبركات والآيات، أو تفتحي المفضلة والسجل.',
        },
      },
    ],
    emptyState: {
      heading: 'مفيش عناصر هنا لسه',
      body: {
        male: 'أي آية أو اسم من أسماء الله أو بركة تحفظها بالنجمة ⭐ هتتجمع هنا عشان ترجع لها بسهولة.',
        female:
          'أي آية أو اسم من أسماء الله أو بركة تحفظيها بالنجمة ⭐ هتتجمع هنا عشان ترجعي لها بسهولة.',
      },
      cta: 'تصفح ليا أنا',
    },
    faqs: [
      {
        id: 'leyaana-daily-refresh',
        chipLabel: 'مواعيد التحديث',
        question: 'الآية والاسم بيتغيروا إمتى؟',
        answer: {
          male: 'آية النهاردة والبركة بيتجددوا كل يوم، وآية الأسبوع بتفضل معاك طول الأسبوع عشان تتأمل فيها براحتك.',
          female:
            'آية النهاردة والبركة بيتجددوا كل يوم، وآية الأسبوع بتفضل معاكي طول الأسبوع عشان تتأملي فيها براحتك.',
        },
      },
      {
        id: 'leyaana-favorites',
        chipLabel: 'المفضلة والسجل',
        question: 'فين بلاقي الحاجات اللي حفظتها؟',
        answer: {
          male: 'كل عنصر بتعلّمه بالنجمة بيتحفظ في تبويب المفضلة جوا صفحة السجل، وتقدر كمان تضيف عناصر خاصة بيك.',
          female:
            'كل عنصر بتعلّميه بالنجمة بيتحفظ في تبويب المفضلة جوا صفحة السجل، وتقدري كمان تضيفي عناصر خاصة بيكي.',
        },
      },
      {
        id: 'leyaana-widget',
        chipLabel: 'ودجت الشاشة',
        question: 'أقدر أشوف آية ليا أنا على شاشة الموبايل؟',
        answer: {
          male: 'أيوه، ضيف ودجت «ليا أنا» للشاشة الرئيسية في موبايلك وهيعرضلك الآية الحالية ويجددها تلقائياً.',
          female:
            'أيوه، ضيفي ودجت «ليا أنا» للشاشة الرئيسية في موبايلك وهيعرضلك الآية الحالية ويجددها تلقائياً.',
        },
      },
    ],
  },
  memorize: {
    id: 'memorize',
    title: 'حفظ الآيات',
    route: ROUTES.memorize,
    purpose: {
      male: 'مكان هادي تحفظ فيه آيات الكتاب المقدس وتراجعها يومياً بالمراجعة المتباعدة من غير ضغط أو عدادات توتر.',
      female:
        'مكان هادي تحفظي فيه آيات الكتاب المقدس وتراجعيها يومياً بالمراجعة المتباعدة من غير ضغط أو عدادات توتر.',
    },
    steps: [
      {
        targetKey: 'memorize-add',
        title: 'أضف آية للحفظ',
        body: {
          male: 'اختار من مكتبة روعي أو اكتب أي آية تحب تحفظها وسجّلها بصوتك لو حابب.',
          female:
            'اختاري من مكتبة روعي أو اكتبي أي آية تحبي تحفظيها وسجّليها بصوتك لو حابة.',
        },
      },
      {
        targetKey: 'memorize-review',
        title: 'مراجعة اليوم',
        body: {
          male: 'الآيات اللي جه ميعاد مراجعتها بتظهر هنا. ادخل تدريب بسيط وقيّم حفظك بعد كل آية.',
          female:
            'الآيات اللي جه ميعاد مراجعتها بتظهر هنا. ادخلي تدريب بسيط وقيّمي حفظك بعد كل آية.',
        },
      },
      {
        targetKey: 'memorize-playlist',
        title: 'قائمة الاستماع',
        body: {
          male: 'اسمع الآيات اللي سجلتها بصوتك ورا بعض وأنت في الطريق أو قبل النوم.',
          female:
            'اسمعي الآيات اللي سجلتيها بصوتك ورا بعض وأنتي في الطريق أو قبل النوم.',
        },
      },
    ],
    emptyState: {
      heading: 'ابدأ رحلة حفظ الآيات',
      body: {
        male: 'اختار آية من مكتبة روعي أو ضيف آية خاصة بيك عشان تراجعها يومياً من غير ضغط.',
        female:
          'اختاري آية من مكتبة روعي وضيفي آية خاصة بيكي عشان تراجعيها يومياً من غير ضغط.',
      },
      cta: 'أضف أول آية',
    },
    faqs: [
      {
        id: 'memorize-spaced',
        chipLabel: 'نظام المراجعة',
        question: 'يعني إيه مراجعة متباعدة؟',
        answer: {
          male: 'لما تراجع آية وتلاقيها سهلة، روعي بيبعّد ميعاد مراجعتها الجاية تلقائياً، ولو لسه صعبة بتظهرلك قريب تاني.',
          female:
            'لما تراجعي آية وتلاقيها سهلة، روعي بيبعّد ميعاد مراجعتها الجاية تلقائياً، ولو لسه صعبة بتظهرلك قريب تاني.',
        },
      },
      {
        id: 'memorize-audio',
        chipLabel: 'التسجيل الصوتي',
        question: 'التسجيلات الصوتية بتروح فين؟',
        answer: {
          male: 'بتتحفظ على موبايلك، ولو مفعّل النسخ الاحتياطي على جوجل درايف بتترفع في مجلد التطبيق المخفي الخاص بيك.',
          female:
            'بتتحفظ على موبايلك، ولو مفعّلة النسخ الاحتياطي على جوجل درايف بتترفع في مجلد التطبيق المخفي الخاص بيكي.',
        },
      },
      {
        id: 'memorize-daily-limit',
        chipLabel: 'عدد الآيات اليومي',
        question: 'أقدر أتحكم في عدد آيات المراجعة في اليوم؟',
        answer: {
          male: 'أكيد، من إعدادات «حفظ الآيات» تقدر تحدد الحد اليومي اللي يناسب وقتك.',
          female:
            'أكيد، من إعدادات «حفظ الآيات» تقدري تحددي الحد اليومي اللي يناسب وقتك.',
        },
      },
    ],
  },
  intercession: {
    id: 'intercession',
    title: 'تشفع',
    route: ROUTES.intercession,
    purpose: {
      male: 'دفتر صلاة شخصي تفتكر فيه الناس والمواضيع اللي بتصلي عشانها، وتتابع الصلوات المستجابة.',
      female:
        'دفتر صلاة شخصي تفتكري فيه الناس والمواضيع اللي بتصلي عشانها، وتتابعي الصلوات المستجابة.',
    },
    steps: [
      {
        targetKey: 'intercession-add',
        title: 'سجّل صلاة جديدة',
        body: {
          male: 'ضيف شخص أو موضوع صلاة، واكتب الطلبة اللي حابب ترفعها قدام ربنا.',
          female:
            'ضيفي شخص أو موضوع صلاة، واكتبي الطلبة اللي حابة ترفعيها قدام ربنا.',
        },
      },
      {
        targetKey: 'intercession-pray',
        title: 'صلّي وسجّل',
        body: {
          male: 'دوس «صلّيت» لما تصلي عشان الطلبة، وروعي هيرتبلك الصلوات حسب اللي بقالها كتير ما اتصلّاش عشانها.',
          female:
            'دوسي «صلّيت» لما تصلي عشان الطلبة، وروعي هيرتبلك الصلوات حسب اللي بقالها كتير ما اتصلّاش عشانها.',
        },
      },
      {
        targetKey: 'intercession-answered',
        title: 'الصلوات المستجابة',
        body: {
          male: 'لما ربنا يستجيب، علّم الصلاة كمستجابة عشان تفضل شهادة تشجعك قدام.',
          female:
            'لما ربنا يستجيب، علّمي الصلاة كمستجابة عشان تفضل شهادة تشجعك قدام.',
        },
      },
    ],
    emptyState: {
      heading: 'قائمة صلواتك فاضية لسه',
      body: {
        male: 'سجّل هنا الأشخاص والمواضيع اللي بتصلي عشانها، وروعي هيفكّرك بالصلوات اللي بقالها كتير.',
        female:
          'سجّلي هنا الأشخاص والمواضيع اللي بتصلي عشانها، وروعي هيفكّرك بالصلوات اللي بقالها كتير.',
      },
      cta: 'أضف أول صلاة',
    },
    faqs: [
      {
        id: 'intercession-privacy',
        chipLabel: 'الخصوصية',
        question: 'مين يقدر يشوف أسماء الناس وصلواتي؟',
        answer: {
          male: 'محدش غيرك. كل صلواتك على موبايلك، وعلى مجلد جوجل درايف الخاص بيك لو فعّلت النسخ الاحتياطي، وتقدر كمان تقفل التطبيق بالبصمة من الإعدادات.',
          female:
            'محدش غيرك. كل صلواتك على موبايلك، وعلى مجلد جوجل درايف الخاص بيكي لو فعّلتي النسخ الاحتياطي، وتقدري كمان تقفلي التطبيق بالبصمة من الإعدادات.',
        },
      },
      {
        id: 'intercession-sort',
        chipLabel: 'ترتيب الصلوات',
        question: 'الصلوات بتترتب على أساس إيه؟',
        answer: {
          male: 'تقدر ترتبها بالأقدم في الصلاة (اللي بقالها كتير) أو بالأحدث أو حسب الشخص.',
          female:
            'تقدري ترتبيها بالأقدم في الصلاة (اللي بقالها كتير) أو بالأحدث أو حسب الشخص.',
        },
      },
      {
        id: 'intercession-answered-faq',
        chipLabel: 'صلوات مستجابة',
        question: 'لو صلاة استجيبت بتروح فين؟',
        answer: {
          male: 'بتتنقل لصفحة «صلوات مستجابة» مع تاريخ الاستجابة وأي ملاحظة شكر تكتبها.',
          female:
            'بتتنقل لصفحة «صلوات مستجابة» مع تاريخ الاستجابة وأي ملاحظة شكر تكتبيها.',
        },
      },
    ],
  },
  gratitude: {
    id: 'gratitude',
    title: 'دفتر الشكر',
    route: ROUTES.gratitude,
    purpose: {
      male: 'مساحة بسيطة تكتب فيها كل يوم سطر شكر لربنا، ومع الوقت تقدر تفتكر بركاته وسط الأيام الصعبة.',
      female:
        'مساحة بسيطة تكتبي فيها كل يوم سطر شكر لربنا، ومع الوقت تقدري تفتكري بركاته وسط الأيام الصعبة.',
    },
    steps: [
      {
        targetKey: 'gratitude-input',
        title: 'سطر النهاردة',
        body: {
          male: 'اكتب حاجة واحدة شاكر ربنا عليها النهاردة — حتى لو تفصيلة صغيرة في يومك.',
          female:
            'اكتبي حاجة واحدة شاكرة ربنا عليها النهاردة — حتى لو تفصيلة صغيرة في يومك.',
        },
      },
      {
        targetKey: 'gratitude-timeline',
        title: 'رحلة الشكر',
        body: {
          male: 'كل سطورك بتتجمع هنا بالتاريخ عشان ترجع تقراها وتشوف أمانة ربنا معاك.',
          female:
            'كل سطورك بتتجمع هنا بالتاريخ عشان ترجعي تقريها وتشوفي أمانة ربنا معاكي.',
        },
      },
      {
        targetKey: 'gratitude-reminder',
        title: 'تذكير يومي لطيف',
        body: {
          male: 'تقدر تضبط ميعاد بالليل يفكّرك تكتب سطر الشكر قبل ما تنام.',
          female:
            'تقدري تضبطي ميعاد بالليل يفكّرك تكتبي سطر الشكر قبل ما تنامي.',
        },
      },
    ],
    emptyState: {
      heading: 'لسه مفيش سطور شكر',
      body: {
        male: 'اكتب سطر واحد كل يوم لحاجة شاكر ربنا عليها، ومع الوقت هتشوف رحلتك كلها هنا.',
        female:
          'اكتبي سطر واحد كل يوم لحاجة شاكرة ربنا عليها، ومع الوقت هتشوفي رحلتك كلها هنا.',
      },
      cta: 'اكتب شكر النهاردة',
    },
    faqs: [
      {
        id: 'gratitude-multiple',
        chipLabel: 'أكتر من سطر',
        question: 'أقدر أكتب أكتر من سطر شكر في نفس اليوم؟',
        answer: {
          male: 'طبعاً! تقدر تكتب أي عدد من سطور الشكر في أي يوم، وكلها هتتحفظ بتاريخها.',
          female:
            'طبعاً! تقدري تكتبي أي عدد من سطور الشكر في أي يوم، وكلها هتتحفظ بتاريخها.',
        },
      },
      {
        id: 'gratitude-edit',
        chipLabel: 'التعديل والحذف',
        question: 'ينفع أعدّل أو أمسح سطر بعد ما أكتبه؟',
        answer: {
          male: 'أيوه، اضغط على أي سطر شكر في القائمة عشان تعدّل كلامه أو تمسحه في أي وقت.',
          female:
            'أيوه، اضغطي على أي سطر شكر في القائمة عشان تعدّلي كلامه أو تمسحيه في أي وقت.',
        },
      },
      {
        id: 'gratitude-backup',
        chipLabel: 'النسخ الاحتياطي',
        question: 'سطور الشكر بتتحفظ لو غيرت الموبايل؟',
        answer: {
          male: 'لو فعّلت مزامنة جوجل درايف أو صدّرت ملف .zip من الإعدادات، كل سطور الشكر بتتنقل معاك بأمان.',
          female:
            'لو فعّلتي مزامنة جوجل درايف أو صدّرتي ملف .zip من الإعدادات، كل سطور الشكر بتتنقل معاكي بأمان.',
        },
      },
    ],
  },
  readingPlan: {
    id: 'readingPlan',
    title: 'خطة القراية',
    route: ROUTES.readingPlan,
    purpose: {
      male: 'اختار تقرا إيه: الكتاب كله، أو العهد القديم أو الجديد، أو أسفار معينة، وحدد عدد الأيام وتاريخ البداية. روعي بيقسّم الإصحاحات على الأيام بالتساوي، وكل يوم قراية النهارده بتبقى جاهزة: دوس على كل إصحاح لما تخلّصه، أو علّم الكل مرة واحدة. ولو فاتك يوم، اللي فاضل بيستنى بهدوء من غير لوم، وتقدر تعدّل الخطة أو توقفها في أي وقت، وتفعّل تذكير يومي من إعدادات خطة القراية.',
      female:
        'اختاري تقري إيه: الكتاب كله، أو العهد القديم أو الجديد، أو أسفار معينة، وحددي عدد الأيام وتاريخ البداية. روعي بيقسّم الإصحاحات على الأيام بالتساوي، وكل يوم قراية النهارده بتبقى جاهزة: دوسي على كل إصحاح لما تخلّصيه، أو علّمي الكل مرة واحدة. ولو فاتك يوم، اللي فاضل بيستنى بهدوء من غير لوم، وتقدري تعدّلي الخطة أو توقفيها في أي وقت، وتفعّلي تذكير يومي من إعدادات خطة القراية.',
    },
    steps: [
      {
        targetKey: 'reading-new',
        title: 'محاولة جديدة',
        body: {
          male: 'اختار الكتاب كله أو العهد القديم أو الجديد أو أسفار معينة، وحدد عدد الأيام وتاريخ البداية.',
          female:
            'اختاري الكتاب كله أو العهد القديم أو الجديد أو أسفار معينة، وحددي عدد الأيام وتاريخ البداية.',
        },
      },
      {
        targetKey: 'reading-today',
        title: 'قراية النهارده',
        body: {
          male: 'دوس على أي إصحاح لما تخلّصه، أو علّم الكل مرة واحدة. ولو فاتك يوم، هتلاقي اللي فاضل تحت بهدوء.',
          female:
            'دوسي على أي إصحاح لما تخلّصيه، أو علّمي الكل مرة واحدة. ولو فاتك يوم، هتلاقي اللي فاضل تحت بهدوء.',
        },
      },
      {
        targetKey: 'reading-plans',
        title: 'كل المحاولات',
        body: {
          male: 'في «المحاولات» تشوف كل خططك، تعدّلها، توقفها، أو تبدأها من جديد.',
          female:
            'في «المحاولات» تشوفي كل خططك، تعدّليها، توقفيها، أو تبدأيها من جديد.',
        },
      },
    ],
    emptyState: {
      heading: 'لسه مفيش خطة قراية',
      body: {
        male: 'اختار تقرا إيه وفي قد إيه، وروعي هيقسّم الإصحاحات ويجهّز لك قراية كل يوم من غير ما تحسب حاجة. ولو فاتك يوم، اللي فاضل بيستناك بهدوء من غير لوم.',
        female:
          'اختاري تقري إيه وفي قد إيه، وروعي هيقسّم الإصحاحات ويجهّز لك قراية كل يوم من غير ما تحسبي حاجة. ولو فاتك يوم، اللي فاضل بيستناكي بهدوء من غير لوم.',
      },
      cta: 'ابدأ محاولة جديدة',
    },
    faqs: [
      {
        id: 'reading-missed',
        chipLabel: 'لو فاتني يوم',
        question: 'إيه اللي بيحصل لو فاتني يوم؟',
        answer: {
          male: 'ولا حاجة. الإصحاحات اللي فاتت بتفضل في قسم «من الأيام اللي فاتت» لحد ما تقراها في الوقت اللي يناسبك.',
          female:
            'ولا حاجة. الإصحاحات اللي فاتت بتفضل في قسم «من الأيام اللي فاتت» لحد ما تقريها في الوقت اللي يناسبك.',
        },
      },
      {
        id: 'reading-edit',
        chipLabel: 'تعديل الخطة',
        question: 'لو غيّرت المدة أو الأسفار، هخسر اللي قريته؟',
        answer: {
          male: 'لأ. كل إصحاح قريته بيفضل متعلّم، والجدول بيتقسم من جديد على المدة الجديدة.',
          female:
            'لأ. كل إصحاح قريتيه بيفضل متعلّم، والجدول بيتقسم من جديد على المدة الجديدة.',
        },
      },
      {
        id: 'reading-stop',
        chipLabel: 'وقّف أو ابدأ من جديد',
        question: 'ينفع أوقف محاولة وأبدأ تاني؟',
        answer: {
          male: 'أيوه. من «المحاولات» تقدر توقف محاولة وترجعها بعدين، أو تبدأ محاولة جديدة بنفس الإعدادات.',
          female:
            'أيوه. من «المحاولات» تقدري توقفي محاولة وترجعيها بعدين، أو تبدأي محاولة جديدة بنفس الإعدادات.',
        },
      },
      {
        id: 'reading-split',
        chipLabel: 'تقسيم الإصحاحات',
        question: 'روعي بيقسّم الإصحاحات على الأيام إزاي؟',
        answer: {
          male: 'بالتساوي على الأيام اللي اخترتها، بحسب عدد الآيات، فكل يوم قرايته قريبة في الطول من التاني.',
          female:
            'بالتساوي على الأيام اللي اخترتيها، بحسب عدد الآيات، فكل يوم قرايته قريبة في الطول من التاني.',
        },
      },
      {
        id: 'reading-reminder',
        chipLabel: 'التذكير اليومي',
        question: 'ينفع يفكرني بالقراية كل يوم؟',
        answer: {
          male: 'أيوه. فعّل التذكير اليومي واختار الوقت اللي يناسبك من الإعدادات › خطة القراية.',
          female:
            'أيوه. فعّلي التذكير اليومي واختاري الوقت اللي يناسبك من الإعدادات › خطة القراية.',
        },
      },
      {
        id: 'reading-backup',
        chipLabel: 'النسخ الاحتياطي',
        question: 'تقدمي بيتحفظ لو غيرت الموبايل؟',
        answer: {
          male: 'لو فعّلت مزامنة جوجل درايف أو صدّرت ملف .zip من الإعدادات، خططك وكل إصحاح قريته بيتنقلوا معاك.',
          female:
            'لو فعّلتي مزامنة جوجل درايف أو صدّرتي ملف .zip من الإعدادات، خططك وكل إصحاح قريتيه بيتنقلوا معاكي.',
        },
      },
    ],
  },
};

/** English copy uses the same wording for both genders. */
function both(text: string): GenderedText {
  return { male: text, female: text };
}

const EN_HELP_CONTENT: Record<ToolId, ToolHelpContent> = {
  leyaana: {
    id: 'leyaana',
    title: 'For Me',
    route: ROUTES.leyaana,
    purpose: both(
      'A daily card with a verse from the Bible, a name of God, and a spiritual blessing. Read it, save it with the star, or carry it with you through your day.',
    ),
    steps: [
      {
        targetKey: 'leyaana-card',
        title: 'Your daily card',
        body: "Here you'll find today's verse. Pray with it through the day and take it into your life.",
      },
      {
        targetKey: 'leyaana-star',
        title: 'Save with the star ⭐',
        body: 'If a verse or a name touches your heart, tap the star to find it in Favorites whenever you like.',
      },
      {
        targetKey: 'leyaana-browse',
        title: 'Browse the whole library',
        body: 'From here you can browse all the Names of God, Blessings and verses, or open Favorites and your history.',
      },
    ],
    emptyState: {
      heading: 'Nothing here yet',
      body: both(
        'Any verse, name of God or blessing you save with the star ⭐ will gather here so you can come back to it easily.',
      ),
      cta: 'Browse For Me',
    },
    faqs: [
      {
        id: 'leyaana-daily-refresh',
        chipLabel: 'When it changes',
        question: 'When do the verse and the name change?',
        answer:
          "Today's verse and the blessing are new every day, and the Verse of the Week stays with you all week so you can reflect on it at your own pace.",
      },
      {
        id: 'leyaana-favorites',
        chipLabel: 'Favorites & history',
        question: 'Where do I find the things I saved?',
        answer:
          'Everything you mark with the star is saved in the Favorites tab inside your history page, and you can add your own items too.',
      },
      {
        id: 'leyaana-widget',
        chipLabel: 'Home screen widget',
        question: 'Can I see my For Me verse on my phone’s home screen?',
        answer:
          'Yes. Add the “For Me” widget to your home screen and it will show your current verse and refresh it on its own.',
      },
    ],
  },
  memorize: {
    id: 'memorize',
    title: 'Memorize',
    route: ROUTES.memorize,
    purpose: both(
      'A quiet place to memorize Bible verses and review them daily with spaced repetition, without pressure or stressful counters.',
    ),
    steps: [
      {
        targetKey: 'memorize-add',
        title: 'Add a verse to memorize',
        body: "Pick one from Ro'i's library or type any verse you'd like to learn, and record it in your own voice if you want.",
      },
      {
        targetKey: 'memorize-review',
        title: "Today's review",
        body: 'Verses that are due for review show up here. Do a short practice and rate how well you know each verse.',
      },
      {
        targetKey: 'memorize-playlist',
        title: 'Listening playlist',
        body: "Listen to the verses you recorded, one after another, on the go or before bed.",
      },
    ],
    emptyState: {
      heading: 'Start memorizing verses',
      body: both(
        "Pick a verse from Ro'i's library or add your own so you can review it daily, without pressure.",
      ),
      cta: 'Add your first verse',
    },
    faqs: [
      {
        id: 'memorize-spaced',
        chipLabel: 'How review works',
        question: 'What is spaced repetition?',
        answer:
          "When you review a verse and find it easy, Ro'i spaces out its next review automatically. If it's still hard, it comes back to you soon.",
      },
      {
        id: 'memorize-audio',
        chipLabel: 'Voice recordings',
        question: 'Where do my voice recordings go?',
        answer:
          "They're saved on your phone. If Google Drive backup is on, they're uploaded to the app's private hidden folder in your Drive.",
      },
      {
        id: 'memorize-daily-limit',
        chipLabel: 'Verses per day',
        question: 'Can I control how many verses I review each day?',
        answer: 'Of course. In the “Memorize” settings you can set a daily limit that fits your time.',
      },
    ],
  },
  intercession: {
    id: 'intercession',
    title: 'Intercession',
    route: ROUTES.intercession,
    purpose: both(
      'A personal prayer journal to remember the people and things you pray for, and to keep track of answered prayers.',
    ),
    steps: [
      {
        targetKey: 'intercession-add',
        title: 'Add a new prayer',
        body: 'Add a person or a prayer topic, and write the request you want to bring before God.',
      },
      {
        targetKey: 'intercession-pray',
        title: 'Pray and mark it',
        body: "Tap “Prayed” when you pray for a request, and Ro'i will put first the prayers you haven't prayed for in a while.",
      },
      {
        targetKey: 'intercession-answered',
        title: 'Answered prayers',
        body: 'When God answers, mark the prayer as answered so it stays as a testimony that encourages you going forward.',
      },
    ],
    emptyState: {
      heading: 'Your prayer list is empty for now',
      body: both(
        "Add the people and things you pray for here, and Ro'i will remind you of the prayers you haven't prayed for in a while.",
      ),
      cta: 'Add your first prayer',
    },
    faqs: [
      {
        id: 'intercession-privacy',
        chipLabel: 'Privacy',
        question: 'Who can see the names and my prayers?',
        answer:
          'Only you. All your prayers stay on your phone, and in your own Google Drive folder if you turn on backup. You can also lock the app with your fingerprint or face from Settings.',
      },
      {
        id: 'intercession-sort',
        chipLabel: 'Sorting prayers',
        question: 'How are prayers sorted?',
        answer:
          "You can sort them by longest since prayed (the ones you haven't prayed for in a while), by newest, or by person.",
      },
      {
        id: 'intercession-answered-faq',
        chipLabel: 'Answered prayers',
        question: 'Where does a prayer go once it’s answered?',
        answer:
          'It moves to the “Answered prayers” page, with the date it was answered and any thank-you note you write.',
      },
    ],
  },
  gratitude: {
    id: 'gratitude',
    title: 'Gratitude Journal',
    route: ROUTES.gratitude,
    purpose: both(
      "A simple space to write one line of thanks to God each day, so over time you can remember His blessings even in hard days.",
    ),
    steps: [
      {
        targetKey: 'gratitude-input',
        title: "Today's line",
        body: "Write one thing you're thankful to God for today, even a small detail of your day.",
      },
      {
        targetKey: 'gratitude-timeline',
        title: 'Your gratitude journey',
        body: "All your lines gather here by date, so you can read them again and see God's faithfulness to you.",
      },
      {
        targetKey: 'gratitude-reminder',
        title: 'A gentle daily reminder',
        body: 'You can set an evening time to remind you to write your line of thanks before you sleep.',
      },
    ],
    emptyState: {
      heading: 'No lines of thanks yet',
      body: both(
        "Write one line each day about something you're thankful to God for, and over time you'll see your whole journey here.",
      ),
      cta: "Write today's thanks",
    },
    faqs: [
      {
        id: 'gratitude-multiple',
        chipLabel: 'More than one line',
        question: 'Can I write more than one line of thanks on the same day?',
        answer: 'Of course! Write as many lines as you like on any day, and each one is saved with its date.',
      },
      {
        id: 'gratitude-edit',
        chipLabel: 'Edit & delete',
        question: 'Can I edit or delete a line after writing it?',
        answer: 'Yes. Tap any line in the list to edit its words or delete it at any time.',
      },
      {
        id: 'gratitude-backup',
        chipLabel: 'Backup',
        question: 'Are my lines of thanks kept if I change phones?',
        answer:
          'If you turn on Google Drive sync or export a .zip file from Settings, all your lines of thanks move with you safely.',
      },
    ],
  },
  readingPlan: {
    id: 'readingPlan',
    title: 'Reading Plan',
    route: ROUTES.readingPlan,
    purpose: both(
      "Choose what to read: the whole Bible, the Old or New Testament, or specific books, plus the number of days and a start date. Ro'i spreads the chapters evenly across the days, and each day's reading is ready: tap each chapter when you finish it, or mark them all at once. If you miss a day, what's left waits quietly with no guilt. You can edit or stop the plan anytime, and turn on a daily reminder in the Reading Plan settings.",
    ),
    steps: [
      {
        targetKey: 'reading-new',
        title: 'A new attempt',
        body: 'Pick the whole Bible, the Old or New Testament, or specific books, then set the number of days and the start date.',
      },
      {
        targetKey: 'reading-today',
        title: "Today's reading",
        body: "Tap a chapter when you finish it, or mark them all at once. If you miss a day, what's left waits quietly below.",
      },
      {
        targetKey: 'reading-plans',
        title: 'All attempts',
        body: 'In "Attempts" you see all your plans and can edit, stop, or start one again.',
      },
    ],
    emptyState: {
      heading: 'No reading plan yet',
      body: both(
        "Choose what to read and over how long, and Ro'i splits the chapters and prepares each day's reading, with no counting on your part. Miss a day, and what's left waits quietly, no guilt.",
      ),
      cta: 'Start a new attempt',
    },
    faqs: [
      {
        id: 'reading-missed',
        chipLabel: 'If I miss a day',
        question: 'What happens if I miss a day?',
        answer:
          'Nothing bad. The chapters you missed stay in "From earlier days" until you read them whenever it suits you.',
      },
      {
        id: 'reading-edit',
        chipLabel: 'Editing a plan',
        question: 'If I change the length or the books, do I lose what I read?',
        answer: 'No. Every chapter you read stays marked, and the schedule is spread again over the new length.',
      },
      {
        id: 'reading-stop',
        chipLabel: 'Stop or start again',
        question: 'Can I stop an attempt and start again?',
        answer:
          'Yes. From "Attempts" you can stop an attempt and resume it later, or start a new attempt with the same settings.',
      },
      {
        id: 'reading-split',
        chipLabel: 'How chapters are split',
        question: "How does Ro'i split the chapters across the days?",
        answer:
          'Evenly across the days you chose, by verse count, so every day is close in length to the others.',
      },
      {
        id: 'reading-reminder',
        chipLabel: 'Daily reminder',
        question: 'Can it remind me to read each day?',
        answer:
          'Yes. Turn on the daily reminder and pick a time in Settings › Reading Plan.',
      },
      {
        id: 'reading-backup',
        chipLabel: 'Backup',
        question: 'Is my progress kept if I change phones?',
        answer:
          'If you turn on Google Drive sync or export a .zip file from Settings, your plans and every chapter you read move with you.',
      },
    ],
  },
};

export const TOOL_HELP_CONTENT: Record<ToolId, ToolHelpContent> = pick({
  ar: AR_HELP_CONTENT,
  en: EN_HELP_CONTENT,
});
