import {
  localDateKey,
  monthKey,
  personalize,
  toArabicDigits,
  weekKey,
} from '@roi/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';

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
} from './links';
import { readUserProfile, type UserProfile } from '../profile/repository';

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

export interface LeyaanaWidgetSnapshot {
  daily: LeyaanaPeriodVerse | null;
  weekly: LeyaanaPeriodVerse | null;
  monthly: LeyaanaPeriodVerse | null;
  name: LeyaanaPeriodVerse | null;
  blessing: LeyaanaPeriodVerse | null;
  emptyText: string;
}

export interface MemorizeWidgetVerse {
  id: string;
  ref: string;
  text: string;
  isDue: boolean;
  /** Deep link that opens this exact verse in the app (see links.ts). */
  url: string;
}

export interface MemorizeWidgetSnapshot {
  dueCount: number;
  dueCountArabic: string;
  dueLabel: string;
  verses: MemorizeWidgetVerse[];
  emptyText: string;
}

export interface IntercessionWidgetPrayer {
  id: string;
  personName: string;
  body: string;
  /** Deep link that opens this exact prayer in the app (see links.ts). */
  url: string;
}

export interface IntercessionWidgetSnapshot {
  prayers: IntercessionWidgetPrayer[];
  remainingCount: number;
  remainingCountArabic: string;
  emptyText: string;
}

export interface GratitudeWidgetSnapshot {
  writtenToday: boolean;
  statusLabel: string;
  line: string | null;
  emptyText: string;
}

export interface AllWidgetSnapshots {
  leyaana: LeyaanaWidgetSnapshot;
  memorize: MemorizeWidgetSnapshot;
  intercession: IntercessionWidgetSnapshot;
  gratitude: GratitudeWidgetSnapshot;
}

const PERIOD_LABELS: Record<LeyaanaPeriodKey, string> = {
  name: 'اسم الله النهاردة',
  blessing: 'بركة النهاردة',
  daily: 'آية اليوم',
  weekly: 'آية الأسبوع',
  monthly: 'آية الشهر',
};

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
    label: PERIOD_LABELS[period],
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
    label: PERIOD_LABELS[period],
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
  return {
    daily: readLeyaanaPeriodVerse(db, 'daily', localDateKey(now), profile),
    weekly: readLeyaanaPeriodVerse(db, 'weekly', weekKey(now, 6), profile),
    monthly: readLeyaanaPeriodVerse(db, 'monthly', monthKey(now), profile),
    name: articleVerse('name', pickDailyNameOfGod(db, now), profile),
    blessing: articleVerse('blessing', pickDailyBlessing(db, now), profile),
    emptyText: 'افتح ليا أنا عشان تقرأ آيتك',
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
  const dueCountArabic = toArabicDigits(dueCount);

  return {
    dueCount,
    dueCountArabic,
    dueLabel:
      dueCount > 0 ? `${dueCountArabic} للمراجعة` : 'مفيش مراجعة النهاردة ✓',
    verses,
    emptyText: 'ضيف أول آية في حفظ الآيات',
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

  return {
    prayers: selected,
    remainingCount,
    remainingCountArabic: toArabicDigits(remainingCount),
    emptyText: 'أضف صلاة في تشفع عشان تظهر هنا',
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

  return {
    writtenToday,
    statusLabel: writtenToday ? 'اتكتب النهاردة ✓' : 'النهاردة',
    line: todayRow?.body ?? null,
    emptyText: 'اكتب سطر شكر النهاردة في روعي',
  };
}

/**
 * Build direct-content widget snapshots for all 4 Ro'i home-screen widgets (D-10).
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
  };
}
