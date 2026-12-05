import type { ComponentType } from 'react';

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
  ShareMockup,
  ThemesMockup,
  VersePlayMockup,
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
    version: '1.0.0',
    slides: [
      {
        id: 'home-tools',
        title: 'أدوات جديدة للرئيسية',
        body: 'بركة اليوم، واسم الله اليوم، وهصلي لمين النهارده. وترتيبها بإيدك من زرار التعديل في الرئيسية.',
        where: 'الرئيسية › زرار القلم (تعديل) › إضافة',
        Mockup: HomeToolsMockup,
      },
      {
        id: 'verse-play',
        title: 'تشغيل تسجيلك من كارت الآية',
        body: 'في حفظ الآيات، زرار تشغيل على كارت الآية بيشغّل آخر تسجيل ليها، وبيظهر بس لما يكون للآية تسجيل.',
        where: 'حفظ الآيات › زرار التشغيل على كارت الآية',
        Mockup: VersePlayMockup,
      },
      {
        id: 'play-modes',
        title: 'أوضاع تشغيل الآيات',
        body: 'تشغيل عادي، أو تكرار الآية، أو تكرار الكل، واسم الوضع مكتوب تحت الزرار. والتشغيل بيكمل والشاشة مقفولة.',
        where: 'حفظ الآيات › السماعات (قائمة التسجيلات) › زرار الوضع',
        Mockup: PlayModesMockup,
      },
      {
        id: 'gradual-hide',
        title: 'إخفاء تدريجي أوضح',
        body: 'الآية بتفضل مستخبية لحد اختيار نسبة الإخفاء، وبعدين بتظهر بيها.',
        where: 'حفظ الآيات › تدرّب على الآية › إخفاء تدريجي',
        Mockup: GradualHideMockup,
      },
      {
        id: 'daily-five',
        title: '٥ طلبات كل يوم',
        body: 'ويدجت تشفع بيعرض الطلبات المثبّتة و٥ طلبات تانية، ثابتين طول اليوم وبيتغيروا كل يوم جديد.',
        where: 'ويدجت تشفع على شاشة الموبايل، وأداة «هصلي لمين النهارده» في الرئيسية',
        Mockup: DailyFiveMockup,
      },
      {
        id: 'share',
        title: 'مشاركة أقرب',
        body: 'من الإعدادات: ستوري واتساب، أو السوشيال ميديا، أو رسالة لأصحابك.',
        where: 'الإعدادات › شارك التطبيق',
        Mockup: ShareMockup,
      },
      {
        id: 'themes',
        title: 'شكل أهدى',
        body: 'لون التطبيق بيلوّن كل حاجة في الفاتح والغامق، و«حسب الجهاز» بيتبع وضع التليفون.',
        where: 'الإعدادات › المظهر والقراءة',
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
