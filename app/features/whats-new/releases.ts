import type { ComponentType } from 'react';

import {
  getOnboardingCompleted,
  getWhatsNewSeen,
  setWhatsNewSeen,
} from '../../services/storage';
import { HomeToolsMockup } from './mockups';

export interface Slide {
  id: string;
  title: string;
  /** One or two short lines, neutral between male and female readers. */
  body: string;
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
    version: '0.1.0',
    slides: [
      {
        id: 'home-tools',
        title: 'أدوات جديدة للرئيسية',
        body: 'بركة اليوم، واسم الله اليوم، وهصلي لمين النهارده. وترتيبها بإيدك من زرار التعديل في الرئيسية.',
        Mockup: HomeToolsMockup,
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
