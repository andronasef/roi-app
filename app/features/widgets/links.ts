import { ROUTES, SCHEME } from '../../constants/app';
import type { LeyaanaPeriodKey } from './snapshot';

/**
 * Deep links for widget taps. Each one opens the exact item the widget shows
 * (not just the tool's main screen).
 *
 * The URLs are built here and put in the snapshot (`url` on each item) because
 * iOS widget layouts run in an isolated runtime and cannot import anything:
 * they can only read props. Android widgets read the same field.
 */
function deepLink(route: string, params: Record<string, string>): string {
  const query = Object.entries({ ...params, from: 'widget' })
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  // ROUTES start with '/', the scheme already ends with '://'.
  return `${SCHEME}://${route.replace(/^\//, '')}?${query}`;
}

/** حفظ الآيات: practise this exact verse. */
export function memorizeVerseLink(memVerseId: string): string {
  return deepLink(ROUTES.memorizePractice, { memVerseId });
}

/** تشفع: this prayer's detail screen. */
export function intercessionPrayerLink(prayerId: string): string {
  return deepLink(ROUTES.intercessionPrayer, { id: prayerId });
}

/**
 * ليا أنا: the tab that holds this item. Names and blessings tabs open on
 * today's name/blessing (the same daily pick the widget shows). For the weekly
 * and monthly verse, `focus` scrolls the verses tab to that card.
 */
export function leyaanaItemLink(period: LeyaanaPeriodKey): string {
  switch (period) {
    case 'name':
      return deepLink(ROUTES.leyaana, { tab: 'names' });
    case 'blessing':
      return deepLink(ROUTES.leyaana, { tab: 'blessings' });
    default:
      return deepLink(ROUTES.leyaana, { tab: 'verses', focus: period });
  }
}

/** خطة القراية: the tool's «النهارده» tab (today's chapters). */
export function readingPlanLink(): string {
  return deepLink(ROUTES.readingPlan, {});
}
