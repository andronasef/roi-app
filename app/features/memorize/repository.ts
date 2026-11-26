import {
  cleanText,
  hasMeaningfulText,
  localDateKey,
  matches,
  uuidv7,
} from '@roi/shared';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import type { Grade } from 'ts-fsrs';
import { z } from 'zod';

import { SETTINGS_KEYS } from '../../constants/app';
import {
  logReview,
  softDelete,
  type Clock,
  type SyncDatabase,
} from '../db/events';
import { memVerses, reviewEvents, settings } from '../db/schema';
import { pushAllWidgets } from '../widgets/update';
import {
  computeForgivingStreak,
  customVerseInputSchema,
  DEFAULT_MEMORIZE_SETTINGS,
  EMPTY_TEXT_ERROR,
  FSRS_MODEL_NAME,
  getMemorizeScheduler,
  isVerseMemorized,
  memRecordingSchema,
  memorizeSettingsSchema,
  parseFsrsCard,
  parseRecordings,
  type CustomVerseInput,
  type MemorizeCard,
  type MemRecording,
  type MemorizeFilter,
  type MemorizeSettings,
} from './models';

export type MemVerseRow = typeof memVerses.$inferSelect;

export interface MemVerseItem extends MemVerseRow {
  card: MemorizeCard;
  recordings: MemRecording[];
  memorized: boolean;
}

export interface LibraryVerseSnapshot {
  id: string;
  ref: string;
  text: string;
  textFemale?: string | null;
  category?: string | null;
}

export interface MemorizeStats {
  dueToday: number;
  inMemorization: number;
  memorized: number;
  streakDays: number;
}

function endOfLocalDay(now: Date): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );
}

async function hydrateMemVerse(
  row: MemVerseRow,
  now: Date,
): Promise<MemVerseItem> {
  const card = await parseFsrsCard(row.fsrs, row.id, now);
  const recordings = parseRecordings(row.recordingsJson);
  const memorized = isVerseMemorized(card, row.manualMemorized);
  return {
    ...row,
    card,
    recordings,
    memorized,
  };
}

/** List all live (non-tombstoned) memorized verses. */
export async function listMemVerses(
  db: SyncDatabase,
  now = new Date(),
): Promise<MemVerseItem[]> {
  const rows = db
    .select()
    .from(memVerses)
    .where(isNull(memVerses.deletedAt))
    .orderBy(desc(memVerses.createdAt))
    .all();

  return Promise.all(rows.map((row) => hydrateMemVerse(row, now)));
}

/** Get a single live memorized verse by ID, or null if missing/tombstoned. */
export async function getMemVerseById(
  db: SyncDatabase,
  id: string,
  now = new Date(),
): Promise<MemVerseItem | null> {
  const rows = db
    .select()
    .from(memVerses)
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .all();

  const row = rows[0];
  if (!row) {
    return null;
  }
  return hydrateMemVerse(row, now);
}

/**
 * Add a library verse to memorization, snapshotting ref/text/textFemale/category
 * so it survives public content edits. Idempotent for duplicate live library verseId.
 */
export async function addLibraryMemVerse(
  db: SyncDatabase,
  clock: Clock,
  verse: LibraryVerseSnapshot,
): Promise<MemVerseItem> {
  if (!hasMeaningfulText(verse.ref) || !hasMeaningfulText(verse.text)) {
    throw new Error(EMPTY_TEXT_ERROR);
  }
  const nowMs = clock.now();
  const now = new Date(nowMs);

  const existing = db
    .select()
    .from(memVerses)
    .where(
      and(
        eq(memVerses.verseId, verse.id),
        eq(memVerses.source, 'library'),
        isNull(memVerses.deletedAt),
      ),
    )
    .all()[0];

  if (existing) {
    return hydrateMemVerse(existing, now);
  }

  const scheduler = await getMemorizeScheduler();
  const id = uuidv7(nowMs, clock.rand);
  const card = scheduler.newCard({ cardId: id, now });

  const newRow: typeof memVerses.$inferInsert = {
    id,
    createdAt: nowMs,
    updatedAt: nowMs,
    deletedAt: null,
    verseId: verse.id,
    fsrs: JSON.stringify(card),
    fsrsModel: FSRS_MODEL_NAME,
    ref: verse.ref,
    text: verse.text,
    textFemale: verse.textFemale ?? null,
    category: verse.category ?? null,
    source: 'library',
    manualMemorized: false,
    recordingsJson: null,
  };

  db.insert(memVerses).values(newRow).run();

  const inserted = await getMemVerseById(db, id, now);
  if (!inserted) {
    throw new Error(`Failed to read inserted mem_verse ${id}`);
  }
  void pushAllWidgets(db).catch(() => {});
  return inserted;
}

/** Add a user-authored custom verse to memorization (MEM-02, T-06-01). */
export async function addCustomMemVerse(
  db: SyncDatabase,
  clock: Clock,
  input: CustomVerseInput,
): Promise<MemVerseItem> {
  const parsed = customVerseInputSchema.parse(input);
  const nowMs = clock.now();
  const now = new Date(nowMs);
  const scheduler = await getMemorizeScheduler();
  const id = uuidv7(nowMs, clock.rand);
  const card = scheduler.newCard({ cardId: id, now });

  const normalizedCategory = cleanText(parsed.category) || null;

  db.insert(memVerses)
    .values({
      id,
      createdAt: nowMs,
      updatedAt: nowMs,
      deletedAt: null,
      verseId: id,
      fsrs: JSON.stringify(card),
      fsrsModel: FSRS_MODEL_NAME,
      ref: parsed.ref,
      text: parsed.text,
      textFemale: null,
      category: normalizedCategory,
      source: 'custom',
      manualMemorized: false,
      recordingsJson: null,
    })
    .run();

  const inserted = await getMemVerseById(db, id, now);
  if (!inserted) {
    throw new Error(`Failed to read inserted custom mem_verse ${id}`);
  }
  void pushAllWidgets(db).catch(() => {});
  return inserted;
}

/** Update a user-authored custom verse's text, ref, or category. */
export async function updateCustomMemVerse(
  db: SyncDatabase,
  clock: Clock,
  id: string,
  input: CustomVerseInput,
): Promise<MemVerseItem | null> {
  const parsed = customVerseInputSchema.parse(input);
  const nowMs = clock.now();
  const normalizedCategory = cleanText(parsed.category) || null;

  db.update(memVerses)
    .set({
      ref: parsed.ref,
      text: parsed.text,
      category: normalizedCategory,
      updatedAt: nowMs,
    })
    .where(
      and(
        eq(memVerses.id, id),
        eq(memVerses.source, 'custom'),
        isNull(memVerses.deletedAt),
      ),
    )
    .run();

  const updated = await getMemVerseById(db, id, new Date(nowMs));
  if (updated) {
    void pushAllWidgets(db).catch(() => {});
  }
  return updated;
}

/** Tombstone a memorized verse using softDelete(). */
export function deleteMemVerse(
  db: SyncDatabase,
  clock: Clock,
  id: string,
): void {
  softDelete(db, clock, memVerses, id);
  void pushAllWidgets(db).catch(() => {});
}

/** Toggle manual memorized override for a verse (MEM-09). */
export async function toggleManualMemorized(
  db: SyncDatabase,
  clock: Clock,
  id: string,
): Promise<MemVerseItem | null> {
  const nowMs = clock.now();
  const existing = db
    .select()
    .from(memVerses)
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .all()[0];

  if (!existing) {
    return null;
  }

  db.update(memVerses)
    .set({
      manualMemorized: !existing.manualMemorized,
      updatedAt: nowMs,
    })
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .run();

  const updated = await getMemVerseById(db, id, new Date(nowMs));
  void pushAllWidgets(db).catch(() => {});
  return updated;
}

/**
 * Apply an FSRS-7 review rating to a memorized verse and append a review_events row
 * inside a single SQLite transaction (MEM-03).
 */
export async function reviewVerse(
  db: SyncDatabase,
  clock: Clock,
  id: string,
  grade: Grade,
): Promise<MemVerseItem | null> {
  const nowMs = clock.now();
  const now = new Date(nowMs);
  const existing = db
    .select()
    .from(memVerses)
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .all()[0];

  if (!existing) {
    return null;
  }

  const scheduler = await getMemorizeScheduler();
  const currentCard = await parseFsrsCard(existing.fsrs, id, now);
  const { card: nextCard } = scheduler.review({
    card: currentCard,
    now,
    grade,
  });

  db.transaction(() => {
    db.update(memVerses)
      .set({
        fsrs: JSON.stringify(nextCard),
        fsrsModel: FSRS_MODEL_NAME,
        updatedAt: nowMs,
      })
      .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
      .run();

    logReview(db, clock, id, grade);
  });

  const updated = await getMemVerseById(db, id, now);
  void pushAllWidgets(db).catch(() => {});
  return updated;
}

/** Attach a recitation recording metadata entry to a memorized verse (MEM-08). */
export async function addRecordingToMemVerse(
  db: SyncDatabase,
  clock: Clock,
  id: string,
  recording: MemRecording,
): Promise<MemVerseItem | null> {
  const validRecording = memRecordingSchema.parse(recording);
  const nowMs = clock.now();
  const existing = db
    .select()
    .from(memVerses)
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .all()[0];

  if (!existing) {
    return null;
  }

  const current = parseRecordings(existing.recordingsJson);
  const updated = [...current, validRecording];

  db.update(memVerses)
    .set({
      recordingsJson: JSON.stringify(updated),
      updatedAt: nowMs,
    })
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .run();

  return getMemVerseById(db, id, new Date(nowMs));
}

/** Remove a recitation recording metadata entry from a memorized verse (MEM-08). */
export async function removeRecordingFromMemVerse(
  db: SyncDatabase,
  clock: Clock,
  id: string,
  recordingId: string,
): Promise<MemVerseItem | null> {
  const nowMs = clock.now();
  const existing = db
    .select()
    .from(memVerses)
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .all()[0];

  if (!existing) {
    return null;
  }

  const filtered = parseRecordings(existing.recordingsJson).filter(
    (rec) => rec.id !== recordingId,
  );

  db.update(memVerses)
    .set({
      recordingsJson: filtered.length > 0 ? JSON.stringify(filtered) : null,
      updatedAt: nowMs,
    })
    .where(and(eq(memVerses.id, id), isNull(memVerses.deletedAt)))
    .run();

  return getMemVerseById(db, id, new Date(nowMs));
}

/** Read memorize settings from SQLite settings table with safe Zod defaults. */
export function getMemorizeSettings(db: SyncDatabase): MemorizeSettings {
  const row = db
    .select()
    .from(settings)
    .where(
      and(
        eq(settings.id, SETTINGS_KEYS.MEMORIZE_SETTINGS),
        isNull(settings.deletedAt),
      ),
    )
    .all()[0];

  if (!row) {
    return { ...DEFAULT_MEMORIZE_SETTINGS };
  }

  try {
    const parsed = memorizeSettingsSchema.safeParse(JSON.parse(row.value));
    return parsed.success ? parsed.data : { ...DEFAULT_MEMORIZE_SETTINGS };
  } catch {
    return { ...DEFAULT_MEMORIZE_SETTINGS };
  }
}

/** Validate and persist memorize settings in SQLite settings table (T-06-01). */
export function saveMemorizeSettings(
  db: SyncDatabase,
  clock: Clock,
  next: MemorizeSettings,
): MemorizeSettings {
  const validated = memorizeSettingsSchema.parse(next);
  const nowMs = clock.now();
  const value = JSON.stringify(validated);

  db.insert(settings)
    .values({
      id: SETTINGS_KEYS.MEMORIZE_SETTINGS,
      value,
      createdAt: nowMs,
      updatedAt: nowMs,
      deletedAt: null,
    })
    .onConflictDoUpdate({
      target: settings.id,
      set: {
        value,
        updatedAt: nowMs,
        deletedAt: null,
      },
    })
    .run();

  return validated;
}

/**
 * Count how many distinct mem_verses had their very first review event on todayKey.
 * Used to enforce dailyNewCap (MEM-04).
 */
function countNewVersesStartedToday(
  db: SyncDatabase,
  todayKey: string,
): number {
  const events = db
    .select({
      memVerseId: reviewEvents.memVerseId,
      localDate: reviewEvents.localDate,
      reviewedAt: reviewEvents.reviewedAt,
    })
    .from(reviewEvents)
    .where(isNull(reviewEvents.deletedAt))
    .orderBy(asc(reviewEvents.reviewedAt))
    .all();

  const firstReviewDateByVerse = new Map<string, string>();
  for (const ev of events) {
    if (!firstReviewDateByVerse.has(ev.memVerseId)) {
      firstReviewDateByVerse.set(ev.memVerseId, ev.localDate);
    }
  }

  let countToday = 0;
  for (const firstDate of firstReviewDateByVerse.values()) {
    if (firstDate === todayKey) {
      countToday += 1;
    }
  }
  return countToday;
}

/**
 * List verses due for review today, enforcing dailyNewCap on unreviewed (reps === 0) cards (MEM-04).
 */
export async function listDueMemVerses(
  db: SyncDatabase,
  now = new Date(),
): Promise<MemVerseItem[]> {
  const items = await listMemVerses(db, now);
  const { dailyNewCap } = getMemorizeSettings(db);
  const todayKey = localDateKey(now);
  const newStartedToday = countNewVersesStartedToday(db, todayKey);
  const remainingNewQuota = Math.max(0, dailyNewCap - newStartedToday);
  const endToday = endOfLocalDay(now);

  const dueReviews: MemVerseItem[] = [];
  const dueNew: MemVerseItem[] = [];

  for (const item of items) {
    if (item.manualMemorized || item.card.dueAt > endToday) {
      continue;
    }
    if (item.card.reps === 0) {
      dueNew.push(item);
    } else {
      dueReviews.push(item);
    }
  }

  // Sort due reviews oldest-due first, and new cards oldest-added first for stable daily queue.
  dueReviews.sort((a, b) => a.card.dueAt.getTime() - b.card.dueAt.getTime());
  dueNew.sort((a, b) => a.createdAt - b.createdAt);

  return [...dueReviews, ...dueNew.slice(0, remainingNewQuota)];
}

/** Compute live memorization stats including forgiving streak (MEM-10). */
export async function getMemorizeStats(
  db: SyncDatabase,
  now = new Date(),
): Promise<MemorizeStats> {
  const [items, dueItems] = await Promise.all([
    listMemVerses(db, now),
    listDueMemVerses(db, now),
  ]);

  const memorizedCount = items.filter((item) => item.memorized).length;
  const inMemorizationCount = items.length - memorizedCount;

  const eventDates = db
    .select({ localDate: reviewEvents.localDate })
    .from(reviewEvents)
    .where(isNull(reviewEvents.deletedAt))
    .all()
    .map((row) => row.localDate);

  const streakDays = computeForgivingStreak(eventDates, localDateKey(now));

  return {
    dueToday: dueItems.length,
    inMemorization: inMemorizationCount,
    memorized: memorizedCount,
    streakDays,
  };
}

/**
 * Filter memorized verses by 5 filter chips and Arabic search query via @roi/shared matches() (MEM-05).
 */
export function filterMemVerses(
  items: readonly MemVerseItem[],
  query: string,
  filter: MemorizeFilter,
  now = new Date(),
): MemVerseItem[] {
  const endToday = endOfLocalDay(now);

  return items.filter((item) => {
    switch (filter) {
      case 'due':
        if (item.manualMemorized || item.card.dueAt > endToday) {
          return false;
        }
        break;
      case 'learning':
        if (item.memorized) {
          return false;
        }
        break;
      case 'memorized':
        if (!item.memorized) {
          return false;
        }
        break;
      case 'audio':
        if (item.recordings.length === 0) {
          return false;
        }
        break;
      case 'all':
        break;
    }

    const haystack = [item.ref, item.text, item.textFemale, item.category]
      .filter(Boolean)
      .join(' ');
    return matches(haystack, query);
  });
}

// Re-export z for consumers if needed
export { z };
