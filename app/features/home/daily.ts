import { personalize, type PersonalizeProfile } from '@roi/shared';

import { dailyPrayerPicks, type PrayerWithStats } from '../intercession/models';
import type { BlessingRow, NameOfGodRow } from '../leyaana/catalog';
import { stripMarkdownForCopy } from '../leyaana/copy';
import type { HomeToolId } from '../profile/repository';
import { describeToday, planTitle, readingLine } from '../reading-plan/models';
import type { PlanWithProgress } from '../reading-plan/repository';
import { formatKey, readingStrings } from '../reading-plan/strings';
import { S } from './strings';

/** Display-ready content of one Home content tile. */
export interface HomePeek {
  heading?: string;
  lines: string[];
  /** Thin progress bar under the text (خطة القراية): 0..1 and its label. */
  progress?: { value: number; label: string };
}

export type HomePeeks = Partial<Record<HomeToolId, HomePeek>>;

export interface HomePeekInput {
  blessing: BlessingRow | null;
  name: NameOfGodRow | null;
  prayers: readonly PrayerWithStats[];
  /** The current reading plan (getCurrentPlan); null/undefined shows the plain tool card. */
  readingPlan?: PlanWithProgress | null;
}

const EMPTY_ARTICLE = S.emptyArticle;
const EMPTY_PRAYERS = S.emptyPrayers;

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
 * The تشفع widget's picks (pinned first, then up to 5 random) in a stable order, prayed-today
 * ones marked in place: moving them last pushed them out of the clipped tile, hiding the check.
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
  return { lines: picks.map(line) };
}

/**
 * Today's reading of the current plan, gently worded (no "late"): the plan title on top,
 * one line for today, and the overall progress. Undefined (icon card) without a plan.
 */
function readingPlanPeek(current: PlanWithProgress | null | undefined): HomePeek | undefined {
  if (!current || current.info.state === 'failed') return undefined;
  const R = readingStrings();
  const { plan, info, readKeys } = current;
  const today = describeToday(info, readKeys);
  const line = readingLine(today.chapters);
  const text = (() => {
    switch (today.kind) {
      case 'done':
        return R.homeDone;
      case 'soon':
        return R.homeStarts(formatKey(plan.startDate));
      case 'over':
        return R.homeOver(today.unread);
      case 'rest':
        return info.behind > 0 ? R.homeOver(info.behind) : R.homeNoReading;
      case 'todayDone':
        return R.homeTodayDone;
      default:
        return R.homeToday(line);
    }
  })();
  return {
    heading: planTitle(plan),
    lines: [text],
    progress: { value: info.progress, label: R.progress(info.read, info.total) },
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
    readingPlan: readingPlanPeek(input.readingPlan),
  };
}
