import { localDateKey, uuidv7 } from '@roi/shared';
import { and, eq, isNull } from 'drizzle-orm';

import { SETTINGS_KEYS } from '../../constants/app';
import { track } from '../../services/telemetry';
import { softDelete, type Clock, type SyncDatabase } from '../db/events';
import { readingMarkId, readingMarks, readingPlans, settings } from '../db/schema';
import { pushAllWidgets } from '../widgets/update';
import { BOOKS } from './books';
import {
  MAX_DAYS,
  MIN_DAYS,
  pickCurrentPlan,
  planInfo,
  type PlanInfo,
  type ReadingPlan,
} from './models';
import { chapterKey, type ChapterRef } from './schedule';

export interface PlanWithProgress {
  plan: ReadingPlan;
  /** `b:c` keys of read chapters. */
  readKeys: Set<string>;
  info: PlanInfo;
}

export interface PlanInput {
  books: readonly number[];
  days: number;
  startDate: string;
}

type PlanRow = typeof readingPlans.$inferSelect;

function safeTrack(name: Parameters<typeof track>[0]): void {
  try {
    track(name);
  } catch {
    // Best-effort telemetry; never pass book or chapter content.
  }
}

function refreshWidgets(db: SyncDatabase): void {
  void pushAllWidgets(db).catch(() => {});
}

function parseBooks(json: string): number[] {
  try {
    const raw: unknown = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    return [
      ...new Set(
        raw.filter(
          (b): b is number => Number.isInteger(b) && b >= 0 && b < BOOKS.length,
        ),
      ),
    ].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

function toPlan(row: PlanRow): ReadingPlan {
  return {
    id: row.id,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    books: parseBooks(row.booksJson),
    days: Math.max(MIN_DAYS, Math.min(MAX_DAYS, Math.round(row.days))),
    startDate: row.startDate,
    failedAt: row.failedAt,
  };
}

/** Validate and normalize a plan form; throws on invalid input (the form checks first). */
export function normalizePlanInput(input: PlanInput): PlanInput {
  const books = [...new Set(input.books)]
    .filter((b) => Number.isInteger(b) && b >= 0 && b < BOOKS.length)
    .sort((a, b) => a - b);
  const days = Math.round(input.days);
  if (books.length === 0) throw new Error('Pick at least one book');
  if (!(days >= MIN_DAYS && days <= MAX_DAYS)) throw new Error('Days out of range');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) throw new Error('Bad start date');
  return { books, days, startDate: input.startDate };
}

/** Live (non-deleted) plans, oldest first. */
export function listPlans(db: SyncDatabase): ReadingPlan[] {
  return db
    .select()
    .from(readingPlans)
    .where(isNull(readingPlans.deletedAt))
    .all()
    .map(toPlan)
    .filter((p) => p.books.length > 0)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function getPlan(db: SyncDatabase, id: string): ReadingPlan | null {
  const row = db
    .select()
    .from(readingPlans)
    .where(and(eq(readingPlans.id, id), isNull(readingPlans.deletedAt)))
    .get();
  return row ? toPlan(row) : null;
}

/** `b:c` keys of live read marks per plan id (one query for all plans). */
function readKeysByPlan(db: SyncDatabase): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const m of db
    .select({ planId: readingMarks.planId, book: readingMarks.book, chapter: readingMarks.chapter })
    .from(readingMarks)
    .where(isNull(readingMarks.deletedAt))
    .all()) {
    let set = out.get(m.planId);
    if (!set) out.set(m.planId, (set = new Set()));
    set.add(chapterKey({ b: m.book, c: m.chapter }));
  }
  return out;
}

/** Every live plan with its read marks and derived info for `now`. */
export function listPlansWithProgress(
  db: SyncDatabase,
  now = new Date(),
): PlanWithProgress[] {
  const todayKey = localDateKey(now);
  const marks = readKeysByPlan(db);
  return listPlans(db).map((plan) => {
    const readKeys = marks.get(plan.id) ?? new Set<string>();
    return { plan, readKeys, info: planInfo(plan, readKeys, todayKey) };
  });
}

export function getPlanWithProgress(
  db: SyncDatabase,
  id: string,
  now = new Date(),
): PlanWithProgress | null {
  return listPlansWithProgress(db, now).find((x) => x.plan.id === id) ?? null;
}

/** The plan picked by the user on the «النهارده» tab (synced setting), if any. */
export function getPreferredPlanId(db: SyncDatabase): string | null {
  const row = db
    .select({ value: settings.value })
    .from(settings)
    .where(
      and(eq(settings.id, SETTINGS_KEYS.READING_PLAN_CURRENT), isNull(settings.deletedAt)),
    )
    .get();
  return row?.value || null;
}

export function setCurrentPlan(db: SyncDatabase, clock: Clock, id: string): void {
  if (getPreferredPlanId(db) === id) return;
  const now = clock.now();
  db.insert(settings)
    .values({
      id: SETTINGS_KEYS.READING_PLAN_CURRENT,
      value: id,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    .onConflictDoUpdate({
      target: settings.id,
      set: { value: id, updatedAt: now, deletedAt: null },
    })
    .run();
  refreshWidgets(db);
}

/** The plan Home, widgets and the «النهارده» tab show (see pickCurrentPlan). */
export function getCurrentPlan(db: SyncDatabase, now = new Date()): PlanWithProgress | null {
  return pickCurrentPlan(listPlansWithProgress(db, now), getPreferredPlanId(db));
}

/** Create a new attempt (also «ابدأها من جديد»: a new attempt with the same settings) and make it current. */
export function createPlan(db: SyncDatabase, clock: Clock, input: PlanInput): string {
  const { books, days, startDate } = normalizePlanInput(input);
  const now = clock.now();
  const id = uuidv7(now, clock.rand);
  db.insert(readingPlans)
    .values({
      id,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      booksJson: JSON.stringify(books),
      days,
      startDate,
      failedAt: null,
    })
    .run();
  setCurrentPlan(db, clock, id);
  safeTrack('reading_plan_created');
  refreshWidgets(db);
  return id;
}

/** Edit dates, days or books. Read marks are per chapter, so they all survive. */
export function updatePlan(
  db: SyncDatabase,
  clock: Clock,
  id: string,
  input: PlanInput,
): void {
  const { books, days, startDate } = normalizePlanInput(input);
  db.update(readingPlans)
    .set({ booksJson: JSON.stringify(books), days, startDate, updatedAt: clock.now() })
    .where(and(eq(readingPlans.id, id), isNull(readingPlans.deletedAt)))
    .run();
  setCurrentPlan(db, clock, id);
  refreshWidgets(db);
}

/** Stop («فشلت») or resume an attempt. Resuming makes it the current plan. */
export function setPlanStopped(
  db: SyncDatabase,
  clock: Clock,
  id: string,
  stopped: boolean,
): void {
  const now = clock.now();
  db.update(readingPlans)
    .set({ failedAt: stopped ? now : null, updatedAt: now })
    .where(and(eq(readingPlans.id, id), isNull(readingPlans.deletedAt)))
    .run();
  if (!stopped) setCurrentPlan(db, clock, id);
  refreshWidgets(db);
}

/** Soft-delete an attempt and tombstone its read marks (synced as deletions). */
export function deletePlan(db: SyncDatabase, clock: Clock, id: string): void {
  softDelete(db, clock, readingPlans, id);
  const now = clock.now();
  db.update(readingMarks)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(readingMarks.planId, id), isNull(readingMarks.deletedAt)))
    .run();
  refreshWidgets(db);
}

/**
 * Mark (or unmark) chapters of a plan as read. One row per chapter with a
 * deterministic id; unmarking tombstones it, marking again revives it.
 * Returns true when this call finished the whole plan.
 */
export function setChaptersRead(
  db: SyncDatabase,
  clock: Clock,
  planId: string,
  chapters: readonly ChapterRef[],
  read: boolean,
): boolean {
  const plan = getPlan(db, planId);
  if (!plan || chapters.length === 0) return false;
  const wasDone = getPlanWithProgress(db, planId, new Date(clock.now()))?.info.state === 'done';

  db.transaction((tx) => {
    const now = clock.now();
    for (const x of chapters) {
      if (!BOOKS[x.b] || x.c < 1 || x.c > BOOKS[x.b]!.v.length) continue;
      const id = readingMarkId(planId, x.b, x.c);
      if (read) {
        tx.insert(readingMarks)
          .values({
            id,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            planId,
            book: x.b,
            chapter: x.c,
            readAt: now,
          })
          .onConflictDoUpdate({
            target: readingMarks.id,
            set: { readAt: now, updatedAt: now, deletedAt: null },
          })
          .run();
      } else {
        tx.update(readingMarks)
          .set({ deletedAt: now, updatedAt: now })
          .where(and(eq(readingMarks.id, id), isNull(readingMarks.deletedAt)))
          .run();
      }
    }
  });

  const after = listPlansWithProgress(db, new Date(clock.now())).find(
    (x) => x.plan.id === planId,
  );
  const finished = read && !wasDone && after?.info.state === 'done';
  if (read) safeTrack('reading_marked');
  if (finished) safeTrack('reading_plan_completed');
  refreshWidgets(db);
  return finished;
}
