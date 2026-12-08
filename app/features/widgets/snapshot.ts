import {
  localDateKey,
  monthKey,
  personalize,
  weekKey,
} from '@roi/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';

import { isRtlUi, localDigits } from '../../lib/i18n/language';
import type { SyncDatabase } from '../db/events';
import {
  prayerEvents,
  prayers,
  verseAssignments,
} from '../db/schema';
import { getGratitudeLineByDate } from '../gratitude/repository';
import { dailyPrayerPicks } from '../intercession/models';
import { pickDailyBlessing, pickDailyNameOfGod } from '../leyaana/catalog';
import { stripMarkdownForCopy } from '../leyaana/copy';
import { listDueMemVerses, listMemVerses } from '../memorize/repository';
import {
  intercessionPrayerLink,
  leyaanaItemLink,
  memorizeVerseLink,
  readingPlanLink,
} from './links';
import { describeToday, planTitle, readingLine } from '../reading-plan/models';
import { getCurrentPlan } from '../reading-plan/repository';
import { formatKey, readingStrings } from '../reading-plan/strings';
import { readUserProfile, type UserProfile } from '../profile/repository';
import { widgetLocale, widgetStrings } from './strings';

export type LeyaanaPeriodKey =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'name'
  | 'blessing';

export interface LeyaanaPeriodVerse {
  period: LeyaanaPeriodKey;
  label: string;
  text: string;
  ref: string;
  /** Deep link that opens this exact item in the app (see links.ts). */
  url: string;
}

/**
 * Every widget's labels travel in its snapshot, in the app language (strings.ts):
 * iOS layouts run in an isolated runtime and can't import anything.
 * `locale` feeds the iOS `environment('locale', …)`; `rtl` picks direction details
 * (e.g. which way the "open" arrow points), so layouts never test language codes.
 */
interface WidgetChrome {
  title: string;
  locale: string;
  /** Optional: snapshots stored before it existed count as RTL. */
  rtl?: boolean;
}

export interface LeyaanaWidgetSnapshot extends WidgetChrome {
  daily: LeyaanaPeriodVerse | null;
  weekly: LeyaanaPeriodVerse | null;
  monthly: LeyaanaPeriodVerse | null;
  name: LeyaanaPeriodVerse | null;
  blessing: LeyaanaPeriodVerse | null;
  emptyText: string;
  /** Android first-run hint: short (compact widget) and full. */
  tapHintShort: string;
  tapHint: string;
}

export interface MemorizeWidgetVerse {
  id: string;
  ref: string;
  text: string;
  isDue: boolean;
  /** Deep link that opens this exact verse in the app (see links.ts). */
  url: string;
}

export interface MemorizeWidgetSnapshot extends WidgetChrome {
  dueCount: number;
  /** Display digits in the app language (Arabic-Indic only in Arabic). */
  dueCountArabic: string;
  dueLabel: string;
  verses: MemorizeWidgetVerse[];
  emptyText: string;
  tapHint: string;
}

export interface IntercessionWidgetPrayer {
  id: string;
  personName: string;
  body: string;
  /** Deep link that opens this exact prayer in the app (see links.ts). */
  url: string;
}

export interface IntercessionWidgetSnapshot extends WidgetChrome {
  prayers: IntercessionWidgetPrayer[];
  remainingCount: number;
  /** Display digits in the app language (Arabic-Indic only in Arabic). */
  remainingCountArabic: string;
  /** «٥ النهاردة» / «تم ✓». */
  badgeLabel: string;
  emptyText: string;
}

export interface GratitudeWidgetSnapshot extends WidgetChrome {
  writtenToday: boolean;
  statusLabel: string;
  line: string | null;
  emptyText: string;
}

export interface ReadingPlanWidgetSnapshot extends WidgetChrome {
  hasPlan: boolean;
  /** «العهد الجديد في ٣ شهور». */
  planTitle: string;
  /** «٣ إصحاح النهارده» / «خلصت النهارده ✓» / «بتبدأ …». */
  badgeLabel: string;
  /** True when nothing is left for today (done today, rest day, or finished). */
  doneToday: boolean;
  /** Today's chapters «يوحنا ٣–٤، مزامير ١», or a short status line. */
  line: string;
  /** «٢٤٠ من ١١٨٩ إصحاح». */
  progressLabel: string;
  /** 0..1 */
  progress: number;
  emptyText: string;
  /** Deep link to the tool (see links.ts). */
  url: string;
}

export interface AllWidgetSnapshots {
  leyaana: LeyaanaWidgetSnapshot;
  memorize: MemorizeWidgetSnapshot;
  intercession: IntercessionWidgetSnapshot;
  gratitude: GratitudeWidgetSnapshot;
  readingPlan: ReadingPlanWidgetSnapshot;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function readLeyaanaPeriodVerse(
  db: SyncDatabase,
  period: 'daily' | 'weekly' | 'monthly',
  periodKey: string,
  profile: UserProfile,
): LeyaanaPeriodVerse | null {
  const exact = db
    .select()
    .from(verseAssignments)
    .where(
      and(
        eq(verseAssignments.periodType, period),
        eq(verseAssignments.periodKey, periodKey),
        isNull(verseAssignments.deletedAt),
      ),
    )
    .get();

  const row =
    exact ??
    db
      .select()
      .from(verseAssignments)
      .where(
        and(
          eq(verseAssignments.periodType, period),
          isNull(verseAssignments.deletedAt),
        ),
      )
      .orderBy(desc(verseAssignments.assignedAt))
      .get();

  if (!row) {
    return null;
  }

  return {
    period,
    label: widgetStrings().periodLabels[period],
    text: personalize({ text: row.text, textFemale: row.textFemale }, profile),
    ref: row.ref,
    url: leyaanaItemLink(period),
  };
}

function articleVerse(
  period: 'name' | 'blessing',
  item: {
    title: string;
    text: string;
    textFemale: string | null;
    verseRef?: string | null;
  } | null,
  profile: UserProfile,
): LeyaanaPeriodVerse | null {
  if (!item) {
    return null;
  }
  const body = stripMarkdownForCopy(
    personalize({ text: item.text, textFemale: item.textFemale }, profile),
  );
  return {
    period,
    label: widgetStrings().periodLabels[period],
    text: body,
    ref: [item.title.trim(), item.verseRef?.trim()].filter(Boolean).join(' — '),
    url: leyaanaItemLink(period),
  };
}

export function buildLeyaanaWidgetSnapshot(
  db: SyncDatabase,
  now = new Date(),
  profile = readUserProfile(db),
): LeyaanaWidgetSnapshot {
  const S = widgetStrings();
  return {
    title: S.leyaanaTitle,
    locale: widgetLocale(),
    rtl: isRtlUi(),
    daily: readLeyaanaPeriodVerse(db, 'daily', localDateKey(now), profile),
    weekly: readLeyaanaPeriodVerse(db, 'weekly', weekKey(now, 6), profile),
    monthly: readLeyaanaPeriodVerse(db, 'monthly', monthKey(now), profile),
    name: articleVerse('name', pickDailyNameOfGod(db, now), profile),
    blessing: articleVerse('blessing', pickDailyBlessing(db, now), profile),
    emptyText: S.leyaanaEmpty,
    tapHintShort: S.leyaanaTapHintShort,
    tapHint: S.leyaanaTapHint,
  };
}

export async function buildMemorizeWidgetSnapshot(
  db: SyncDatabase,
  now = new Date(),
  profile = readUserProfile(db),
): Promise<MemorizeWidgetSnapshot> {
  const [allItems, dueItems] = await Promise.all([
    listMemVerses(db, now),
    listDueMemVerses(db, now),
  ]);

  const dueIds = new Set(dueItems.map((item) => item.id));
  const activePool = allItems.filter((item) => !item.memorized);
  const sourcePool =
    dueItems.length > 0
      ? dueItems
      : activePool.length > 0
        ? activePool
        : allItems;

  const verses: MemorizeWidgetVerse[] = shuffleArray(sourcePool).map((item) => ({
    id: item.id,
    ref: item.ref ?? '',
    text: personalize(
      { text: item.text ?? '', textFemale: item.textFemale },
      profile,
    ),
    isDue: dueIds.has(item.id),
    url: memorizeVerseLink(item.id),
  }));

  const dueCount = dueItems.length;
  const S = widgetStrings();

  return {
    title: S.memorizeTitle,
    locale: widgetLocale(),
    rtl: isRtlUi(),
    dueCount,
    dueCountArabic: localDigits(dueCount),
    dueLabel: dueCount > 0 ? S.memorizeDue(dueCount) : S.memorizeNoneDue,
    verses,
    emptyText: S.memorizeEmpty,
    tapHint: S.memorizeTapHint,
  };
}

export function buildIntercessionWidgetSnapshot(
  db: SyncDatabase,
  now = new Date(),
): IntercessionWidgetSnapshot {
  const todayKey = localDateKey(now);

  const activePrayers = db
    .select()
    .from(prayers)
    .where(and(isNull(prayers.deletedAt), isNull(prayers.answeredAt)))
    .all();

  const prayedTodayIds = new Set(
    db
      .select({ prayerId: prayerEvents.prayerId })
      .from(prayerEvents)
      .where(
        and(
          eq(prayerEvents.localDate, todayKey),
          isNull(prayerEvents.deletedAt),
        ),
      )
      .all()
      .map((row) => row.prayerId),
  );

  // Stable partition: unprayed picks first, prayed-today picks sink (selection itself never changes).
  const picks = dailyPrayerPicks(activePrayers, todayKey);
  const unprayed = picks.filter((prayer) => !prayedTodayIds.has(prayer.id));
  const prayed = picks.filter((prayer) => prayedTodayIds.has(prayer.id));

  const selected = [...unprayed, ...prayed].map((prayer) => ({
    id: prayer.id,
    personName: prayer.personName?.trim() ?? '',
    body: prayer.body,
    url: intercessionPrayerLink(prayer.id),
  }));

  const remainingCount = unprayed.length;
  const S = widgetStrings();

  return {
    title: S.intercessionTitle,
    locale: widgetLocale(),
    rtl: isRtlUi(),
    prayers: selected,
    remainingCount,
    remainingCountArabic: localDigits(remainingCount),
    badgeLabel:
      remainingCount > 0 ? S.intercessionRemaining(remainingCount) : S.intercessionDone,
    emptyText: S.intercessionEmpty,
  };
}

export interface IntercessionWidgetTimelineEntry {
  date: Date;
  props: IntercessionWidgetSnapshot;
}

/**
 * iOS widgets cannot read the DB, so pre-build one entry per day: the first is `now`, the rest
 * are local midnights, so the random picks roll over without opening the app.
 * ponytail: after `days` days without opening the app the widget holds the last day's picks;
 * raise `days` if that matters.
 */
export function buildIntercessionWidgetTimeline(
  db: SyncDatabase,
  now = new Date(),
  days = 7,
): IntercessionWidgetTimelineEntry[] {
  return Array.from({ length: days }, (_, i) => {
    // Calendar arithmetic (not +24h) so a DST change does not drift midnight.
    const date =
      i === 0
        ? now
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return { date, props: buildIntercessionWidgetSnapshot(db, date) };
  });
}

export function buildGratitudeWidgetSnapshot(
  db: SyncDatabase,
  now = new Date(),
): GratitudeWidgetSnapshot {
  const todayRow = getGratitudeLineByDate(db, localDateKey(now));
  const writtenToday = todayRow !== null;
  const S = widgetStrings();

  return {
    title: S.gratitudeTitle,
    locale: widgetLocale(),
    rtl: isRtlUi(),
    writtenToday,
    statusLabel: writtenToday ? S.gratitudeWritten : S.gratitudeToday,
    line: todayRow?.body ?? null,
    emptyText: S.gratitudeEmpty,
  };
}

/**
 * خطة القراية widget: today's chapters of the current plan and overall progress
 * (the same plan the tool's «النهارده» tab shows).
 */
export function buildReadingPlanWidgetSnapshot(
  db: SyncDatabase,
  now = new Date(),
): ReadingPlanWidgetSnapshot {
  const S = widgetStrings();
  const chrome = {
    title: S.readingPlanTitle,
    locale: widgetLocale(),
    rtl: isRtlUi(),
    emptyText: S.readingPlanEmpty,
    url: readingPlanLink(),
  };
  const current = getCurrentPlan(db, now);
  if (!current) {
    return {
      ...chrome,
      hasPlan: false,
      planTitle: '',
      badgeLabel: '',
      doneToday: false,
      line: '',
      progressLabel: '',
      progress: 0,
    };
  }
  const { plan, info, readKeys } = current;
  const today = describeToday(info, readKeys);
  const line = readingLine(today.chapters);
  const view = (() => {
    switch (today.kind) {
      case 'done':
        return { badge: S.readingPlanDone, line: S.readingPlanDoneLine, done: true };
      case 'soon':
        return { badge: S.readingPlanStarts(formatKey(plan.startDate)), line, done: false };
      case 'over':
        return { badge: S.readingPlanOver, line: line ? S.readingPlanLeft(line) : '', done: false };
      case 'rest':
        return { badge: S.readingPlanRest, line: '', done: true };
      case 'todayDone':
        return { badge: S.readingPlanTodayDone, line, done: true };
      default:
        return { badge: S.readingPlanToday(today.unread), line, done: false };
    }
  })();
  return {
    ...chrome,
    hasPlan: true,
    planTitle: planTitle(plan),
    badgeLabel: view.badge,
    doneToday: view.done,
    line: view.line,
    progressLabel: readingProgressLabel(info.read, info.total),
    progress: info.progress,
  };
}

function readingProgressLabel(read: number, total: number): string {
  // Same wording as the tool (reading-plan/strings.ts), resolved for this build's language.
  return readingStrings().progress(read, total);
}

/** iOS can't read the DB: one entry per day (today, then local midnights) so the chapters roll over. */
export function buildReadingPlanWidgetTimeline(
  db: SyncDatabase,
  now = new Date(),
  days = 7,
): { date: Date; props: ReadingPlanWidgetSnapshot }[] {
  return Array.from({ length: days }, (_, i) => {
    const date =
      i === 0 ? now : new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return { date, props: buildReadingPlanWidgetSnapshot(db, date) };
  });
}

/**
 * Build direct-content widget snapshots for all 5 Ro'i home-screen widgets (D-10).
 */
export async function buildWidgetSnapshots(
  db: SyncDatabase,
  now = new Date(),
): Promise<AllWidgetSnapshots> {
  const profile = readUserProfile(db);
  const memorize = await buildMemorizeWidgetSnapshot(db, now, profile);

  return {
    leyaana: buildLeyaanaWidgetSnapshot(db, now, profile),
    memorize,
    intercession: buildIntercessionWidgetSnapshot(db, now),
    gratitude: buildGratitudeWidgetSnapshot(db, now),
    readingPlan: buildReadingPlanWidgetSnapshot(db, now),
  };
}
