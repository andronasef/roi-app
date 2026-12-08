import type { ComponentType } from 'react';

import { pick } from '../../lib/i18n/language';

import {
  getOnboardingCompleted,
  getWhatsNewSeen,
  setWhatsNewSeen,
} from '../../services/storage';
import {
  DailyFiveMockup,
  GradualHideMockup,
  HomeToolsMockup,
  PlayModesMockup,
  ReadingPlanMockup,
  ShareMockup,
  ThemesMockup,
  VersePlayMockup,
  WidgetsMockup,
} from './mockups';

export interface Slide {
  id: string;
  title: string;
  /** One or two short lines, neutral between male and female readers. */
  body: string;
  /** Where in the app the change lives, as a tap path («الرئيسية › …»). */
  where: string;
  /** Static, decorative picture of the feature (see mockups.tsx). */
  Mockup: ComponentType;
}

export interface Release {
  /** The app version (app.json expo.version) the release ships in. */
  version: string;
  slides: readonly Slide[];
}

/**
 * Newest first. To announce a release, add one entry at the TOP with the app
 * version it ships in (plus any new mockup in mockups.tsx). The «إيه الجديد»
 * popup only ever shows RELEASES[0]; older entries stay readable from
 * Settings › سجل التحديثات.
 */
export const RELEASES: readonly Release[] = [
  {
    version: '1.1.0',
    slides: [
      {
        id: 'reading-plan',
        ...pick({
          ar: {
            title: 'خطة القراية',
            body: 'خطة قراية للكتاب كله، أو العهد القديم أو الجديد، أو أسفار بعينها، على عدد الأيام وتاريخ البداية اللي يناسبوك. روعي بيقسّم الإصحاحات على الأيام بالتساوي، وكل يوم قراية النهارده بتبقى جاهزة: علامة على كل إصحاح، أو على الكل مرة واحدة. ولو فات يوم، اللي فاضل بيستنى بهدوء من غير لوم، والخطة تتعدل أو تتوقف في أي وقت، وفيه تذكير يومي من إعداداتها.',
            where: 'الرئيسية › زرار القلم (تعديل) › إضافة',
          },
          en: {
            title: 'Reading Plan',
            body: "A plan for the whole Bible, the Old or New Testament, or specific books, over the number of days and start date that suit you. Ro'i spreads the chapters evenly across the days, and each day's reading is ready: mark each chapter, or all at once. Miss a day and what's left waits quietly, no guilt. Edit or stop the plan anytime, and a daily reminder is in its settings.",
            where: 'Home › Pencil button (Edit) › Add',
          },
        }),
        Mockup: ReadingPlanMockup,
      },
      {
        id: 'widgets-page',
        ...pick({
          ar: {
            title: 'ويدجتات الصفحة الرئيسية في مكان واحد',
            body: 'كل الويدجتات في صفحة واحدة: لمسة واحدة بتضيفها على أندرويد، وخطوات واضحة على الآيفون. وفي إعدادات كل أداة زرار يضيف ويدجتها هي.',
            where: 'الإعدادات › ضيف ويدجتات للصفحة الرئيسية',
          },
          en: {
            title: 'Home screen widgets in one place',
            body: "All the widgets on one page: one tap adds one on Android, and iPhone gets clear steps. Each tool's settings also has a button for its own widget.",
            where: 'Settings › Add widgets to Home screen',
          },
        }),
        Mockup: WidgetsMockup,
      },
    ],
  },
  {
    version: '1.0.0',
    slides: [
      {
        id: 'home-tools',
        ...pick({
          ar: {
            title: 'أدوات جديدة للرئيسية',
            body: 'بركة اليوم، واسم الله اليوم، وهصلي لمين النهارده. وترتيبها بإيدك من زرار التعديل في الرئيسية.',
            where: 'الرئيسية › زرار القلم (تعديل) › إضافة',
          },
          en: {
            title: 'New tools for your Home',
            body: 'Blessing of the Day, Name of God of the Day, and Who to pray for today. Arrange them yourself with the edit button on Home.',
            where: 'Home › Pencil button (Edit) › Add',
          },
        }),
        Mockup: HomeToolsMockup,
      },
      {
        id: 'verse-play',
        ...pick({
          ar: {
            title: 'تشغيل تسجيلك من كارت الآية',
            body: 'في حفظ الآيات، زرار تشغيل على كارت الآية بيشغّل آخر تسجيل ليها، وبيظهر بس لما يكون للآية تسجيل.',
            where: 'حفظ الآيات › زرار التشغيل على كارت الآية',
          },
          en: {
            title: 'Play your recording from the verse card',
            body: 'In Memorize, a play button on the verse card plays its latest recording. It only shows when the verse has a recording.',
            where: 'Memorize › Play button on the verse card',
          },
        }),
        Mockup: VersePlayMockup,
      },
      {
        id: 'play-modes',
        ...pick({
          ar: {
            title: 'أوضاع تشغيل الآيات',
            body: 'تشغيل عادي، أو تكرار الآية، أو تكرار الكل، واسم الوضع مكتوب تحت الزرار. والتشغيل بيكمل والشاشة مقفولة.',
            where: 'حفظ الآيات › السماعات (قائمة التسجيلات) › زرار الوضع',
          },
          en: {
            title: 'Verse playback modes',
            body: 'Play once, repeat the verse, or repeat all, with the mode\'s name written under the button. Playback keeps going with the screen locked.',
            where: 'Memorize › Headphones (recordings list) › Mode button',
          },
        }),
        Mockup: PlayModesMockup,
      },
      {
        id: 'gradual-hide',
        ...pick({
          ar: {
            title: 'إخفاء تدريجي أوضح',
            body: 'الآية بتفضل مستخبية لحد اختيار نسبة الإخفاء، وبعدين بتظهر بيها.',
            where: 'حفظ الآيات › تدرّب على الآية › إخفاء تدريجي',
          },
          en: {
            title: 'Clearer gradual hiding',
            body: 'The verse stays hidden until you choose how much to hide, then it appears with that much hidden.',
            where: 'Memorize › Practice the verse › Gradual hide',
          },
        }),
        Mockup: GradualHideMockup,
      },
      {
        id: 'daily-five',
        ...pick({
          ar: {
            title: '٥ طلبات كل يوم',
            body: 'ويدجت تشفع بيعرض الطلبات المثبّتة و٥ طلبات تانية، ثابتين طول اليوم وبيتغيروا كل يوم جديد.',
            where: 'ويدجت تشفع على شاشة الموبايل، وأداة «هصلي لمين النهارده» في الرئيسية',
          },
          en: {
            title: '5 requests every day',
            body: 'The Intercession widget shows your pinned requests plus 5 others. They stay the same all day and change each new day.',
            where: 'The Intercession widget on your phone\'s home screen, and the “Who to pray for today” tool on Home',
          },
        }),
        Mockup: DailyFiveMockup,
      },
      {
        id: 'share',
        ...pick({
          ar: {
            title: 'مشاركة أقرب',
            body: 'من الإعدادات: ستوري واتساب، أو السوشيال ميديا، أو رسالة لأصحابك.',
            where: 'الإعدادات › شارك التطبيق',
          },
          en: {
            title: 'Easier sharing',
            body: 'From Settings: a WhatsApp status, social media, or a message to your friends.',
            where: 'Settings › Share the app',
          },
        }),
        Mockup: ShareMockup,
      },
      {
        id: 'themes',
        ...pick({
          ar: {
            title: 'شكل أهدى',
            body: 'لون التطبيق بيلوّن كل حاجة في الفاتح والغامق، و«حسب الجهاز» بيتبع وضع التليفون.',
            where: 'الإعدادات › المظهر والقراءة',
          },
          en: {
            title: 'A calmer look',
            body: 'The app color tints everything in light and dark, and “Match device” follows your phone\'s mode.',
            where: 'Settings › Appearance & reading',
          },
        }),
        Mockup: ThemesMockup,
      },
    ],
  },
];

export const LATEST_RELEASE = RELEASES[0];

/** Release for a route param; anything unknown falls back to the newest (never throws). */
export function findRelease(version: unknown): Release {
  return (
    (typeof version === 'string' &&
      RELEASES.find((r) => r.version === version)) ||
    LATEST_RELEASE
  );
}

/** True when an onboarded user has not seen the newest release yet. */
export function isWhatsNewPending(): boolean {
  return getOnboardingCompleted() && getWhatsNewSeen() !== LATEST_RELEASE.version;
}

export function markWhatsNewSeen(): void {
  setWhatsNewSeen(LATEST_RELEASE.version);
}
