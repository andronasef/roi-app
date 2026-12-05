import { personalize, type PersonalizeProfile } from '@roi/shared';

import { dailyPrayerPicks, type PrayerWithStats } from '../intercession/models';
import type { BlessingRow, NameOfGodRow } from '../leyaana/catalog';
import { stripMarkdownForCopy } from '../leyaana/copy';
import type { HomeToolId } from '../profile/repository';

/** Display-ready content of one Home content tile. */
export interface HomePeek {
  heading?: string;
  lines: string[];
}

export type HomePeeks = Partial<Record<HomeToolId, HomePeek>>;

export interface HomePeekInput {
  blessing: BlessingRow | null;
  name: NameOfGodRow | null;
  prayers: readonly PrayerWithStats[];
}

const EMPTY_ARTICLE = 'لسه مفيش محتوى النهارده';
const EMPTY_PRAYERS = 'لسه مفيش طلبات في تشفع';

/** Personalise first (name token), then strip Markdown, then flatten to one line. */
function articlePeek(
  row: { title: string; text: string; textFemale: string | null } | null,
  profile: PersonalizeProfile,
): HomePeek {
  if (!row) return { lines: [EMPTY_ARTICLE] };
  const body = stripMarkdownForCopy(personalize(row, profile))
    .replace(/\s+/g, ' ')
    .trim();
  return { heading: row.title, lines: [body] };
}

/**
 * The تشفع widget's picks (pinned first, then up to 5 random), unprayed first, prayed-today
 * last with a check mark. Shows every pick; the tile clips to its height.
 */
function prayersPeek(
  prayers: readonly PrayerWithStats[],
  todayKey: string,
): HomePeek {
  const picks = dailyPrayerPicks(prayers, todayKey);
  if (picks.length === 0) return { lines: [EMPTY_PRAYERS] };
  const prayed = (p: PrayerWithStats) => p.lastPrayedLocalDate === todayKey;
  const line = (p: PrayerWithStats) => {
    const person = p.personName?.trim();
    const text = person ? `${person}: ${p.body}` : p.body;
    return prayed(p) ? `✓ ${text}` : text;
  };
  return {
    lines: [
      ...picks.filter((p) => !prayed(p)),
      ...picks.filter(prayed),
    ].map(line),
  };
}

/** Pure: everything the content tiles show, built from already-loaded rows. */
export function buildHomePeeks(
  input: HomePeekInput,
  profile: PersonalizeProfile,
  todayKey: string,
): HomePeeks {
  return {
    dailyBlessing: articlePeek(input.blessing, profile),
    dailyName: articlePeek(input.name, profile),
    prayToday: prayersPeek(input.prayers, todayKey),
  };
}
