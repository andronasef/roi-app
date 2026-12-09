import path from 'node:path';
import { localDateKey } from '@roi/shared';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/telemetry', () => ({
  track: vi.fn(),
}));

const mmkvStore = new Map<string, string | number | boolean>();
vi.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (k: string) => {
      const v = mmkvStore.get(k);
      return typeof v === 'string' ? v : undefined;
    },
    getNumber: (k: string) => {
      const v = mmkvStore.get(k);
      return typeof v === 'number' ? v : undefined;
    },
    getBoolean: (k: string) => {
      const v = mmkvStore.get(k);
      return typeof v === 'boolean' ? v : undefined;
    },
    set: (k: string, v: string | number | boolean) => mmkvStore.set(k, v),
    remove: (k: string) => mmkvStore.delete(k),
  }),
}));

vi.mock('react-native-android-widget', () => ({
  FlexWidget: () => null,
  TextWidget: () => null,
  requestWidgetUpdate: vi.fn(async () => {}),
}));

import { setCurrentLanguage } from '../../../lib/i18n/language';
import { track } from '../../../services/telemetry';
import type { Clock, SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import { readingMarks, readingPlans } from '../../db/schema';
import { buildHomePeeks } from '../../home/daily';
import {
  buildReadingPlanWidgetSnapshot,
  buildReadingPlanWidgetTimeline,
} from '../../widgets/snapshot';
import { describeToday, pickCurrentPlan, statusLine } from '../models';
import {
  createPlan,
  deletePlan,
  getCurrentPlan,
  getPlanWithProgress,
  listPlans,
  listPlansWithProgress,
  normalizePlanInput,
  setChaptersRead,
  setCurrentPlan,
  setPlanStopped,
  updatePlan,
} from '../repository';
import { addDays } from '../schedule';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');
const JONAH = 31; // 4 chapters
const NOW = new Date(2026, 11, 8, 10, 0, 0);
const TODAY = localDateKey(NOW);

function openTestDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: DRIZZLE_DIR });
  return db as unknown as SyncDatabase;
}

function createClock(start = NOW.getTime()): Clock {
  let now = start;
  return {
    now: () => (now += 1_000),
    rand: (n) => new Uint8Array(n).map((_, i) => i + 1),
  };
}

/** Jonah over 4 days, started 2 days ago: today is day 3 (chapter 3). */
function jonahPlan(db: SyncDatabase, clock: Clock, startOffset = -2) {
  return createPlan(db, clock, { books: [JONAH], days: 4, startDate: addDays(TODAY, startOffset) });
}

const keys = (list: readonly { b: number; c: number }[] | null) =>
  (list ?? []).map((x) => `${x.b}:${x.c}`);

describe('reading plan repository', () => {
  beforeEach(() => {
    vi.mocked(track).mockClear();
    setCurrentLanguage('ar');
  });

  it('validates the form input', () => {
    expect(() => normalizePlanInput({ books: [], days: 7, startDate: TODAY })).toThrow();
    expect(() => normalizePlanInput({ books: [1], days: 0, startDate: TODAY })).toThrow();
    expect(() => normalizePlanInput({ books: [1], days: 7, startDate: '8/12/2026' })).toThrow();
    expect(normalizePlanInput({ books: [5, 1, 5, 99], days: 7.4, startDate: TODAY })).toEqual({
      books: [1, 5],
      days: 7,
      startDate: TODAY,
    });
  });

  it('creates a plan, makes it current, and tracks only a generic event', () => {
    const db = openTestDb();
    const id = jonahPlan(db, createClock());
    expect(getCurrentPlan(db, NOW)?.plan.id).toBe(id);
    expect(track).toHaveBeenCalledWith('reading_plan_created');
    for (const call of vi.mocked(track).mock.calls) expect(call).toHaveLength(1);
  });

  it('works out today, earlier days, tomorrow and how far behind, gently', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);

    let x = getPlanWithProgress(db, id, NOW)!;
    expect(x.info.state).toBe('active');
    expect(x.info.dayIndex).toBe(2);
    expect(keys(x.info.today)).toEqual([`${JONAH}:3`]);
    expect(keys(x.info.missed)).toEqual([`${JONAH}:1`, `${JONAH}:2`]);
    expect(keys(x.info.tomorrow)).toEqual([`${JONAH}:4`]);
    // Only the 2 earlier-day chapters, not today's.
    expect(x.info.behind).toBe(2);
    expect(statusLine(x.info)).toBe('فاضل ٢ إصحاح من الأيام اللي فاتت');
    expect(describeToday(x.info, x.readKeys).kind).toBe('today');

    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }, { b: JONAH, c: 3 }], true);
    x = getPlanWithProgress(db, id, NOW)!;
    expect(keys(x.info.missed)).toEqual([`${JONAH}:2`]);
    expect(x.info.behind).toBe(1);
    expect(x.info.read).toBe(2);
    expect(x.info.progress).toBe(0.5);
    expect(describeToday(x.info, x.readKeys).kind).toBe('todayDone');

    setChaptersRead(db, clock, id, [{ b: JONAH, c: 2 }, { b: JONAH, c: 4 }], true);
    x = getPlanWithProgress(db, id, NOW)!;
    expect(x.info.state).toBe('done');
    expect(describeToday(x.info, x.readKeys).kind).toBe('done');
  });

  it('is ahead when reading past today, and not started before the start date', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock, 0);
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }, { b: JONAH, c: 2 }], true);
    const x = getPlanWithProgress(db, id, NOW)!;
    expect(x.info.behind).toBe(-1);
    expect(statusLine(x.info)).toBe('سابق بـ ١ إصحاح');

    const soonId = createPlan(db, clock, { books: [JONAH], days: 4, startDate: addDays(TODAY, 3) });
    const soon = getPlanWithProgress(db, soonId, NOW)!;
    expect(soon.info.state).toBe('soon');
    expect(soon.info.today).toBeNull();
    expect(describeToday(soon.info, soon.readKeys)).toMatchObject({ kind: 'soon', unread: 1 });
  });

  it('after the last day, what is left shows as from earlier days', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock, -10);
    const x = getPlanWithProgress(db, id, NOW)!;
    expect(x.info.today).toBeNull();
    expect(x.info.tomorrow).toBeNull();
    expect(describeToday(x.info, x.readKeys)).toMatchObject({ kind: 'over', unread: 4 });
  });

  it('marks are one row per chapter: unmark tombstones, mark again revives', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }], true);
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }], false);
    expect(getPlanWithProgress(db, id, NOW)!.info.read).toBe(0);
    expect(db.select().from(readingMarks).all()[0]?.deletedAt).not.toBeNull();
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }], true);
    const rows = db.select().from(readingMarks).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: schema.readingMarkId(id, JONAH, 1), deletedAt: null });
    // Out-of-range chapters are ignored.
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 9 }], true);
    expect(db.select().from(readingMarks).all()).toHaveLength(1);
  });

  it('editing the days, start or books keeps every read mark', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 2 }], true);
    updatePlan(db, clock, id, { books: [JONAH, 30], days: 2, startDate: TODAY });
    const x = getPlanWithProgress(db, id, NOW)!;
    expect(x.plan.days).toBe(2);
    expect(x.plan.books).toEqual([30, JONAH]);
    expect(x.readKeys.has(`${JONAH}:2`)).toBe(true);
    expect(x.info.total).toBe(1 + 4); // Obadiah (1) + Jonah (4)
  });

  it('reports finishing exactly once and tracks completion without content', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    const all = [1, 2, 3, 4].map((c) => ({ b: JONAH, c }));
    expect(setChaptersRead(db, clock, id, all.slice(0, 3), true)).toBe(false);
    expect(setChaptersRead(db, clock, id, all.slice(3), true)).toBe(true);
    expect(setChaptersRead(db, clock, id, all.slice(3), true)).toBe(false);
    expect(track).toHaveBeenCalledWith('reading_plan_completed');
    expect(vi.mocked(track).mock.calls.filter(([e]) => e === 'reading_plan_completed')).toHaveLength(1);
  });

  it('stops and resumes an attempt; a stopped one is never current', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    setPlanStopped(db, clock, id, true);
    expect(getPlanWithProgress(db, id, NOW)!.info.state).toBe('failed');
    expect(getCurrentPlan(db, NOW)).toBeNull();
    setPlanStopped(db, clock, id, false);
    expect(getCurrentPlan(db, NOW)?.plan.id).toBe(id);
  });

  it('starting again is a new attempt with the same settings; the old one stays', () => {
    const db = openTestDb();
    const clock = createClock();
    const first = jonahPlan(db, clock);
    setChaptersRead(db, clock, first, [{ b: JONAH, c: 1 }], true);
    const again = createPlan(db, clock, { books: [JONAH], days: 4, startDate: TODAY });
    expect(getCurrentPlan(db, NOW)?.plan.id).toBe(again);
    expect(getPlanWithProgress(db, again, NOW)!.info.read).toBe(0);
    expect(getPlanWithProgress(db, first, NOW)!.info.read).toBe(1);
  });

  it('the user can pick which attempt is current', () => {
    const db = openTestDb();
    const clock = createClock();
    const a = jonahPlan(db, clock);
    const b = jonahPlan(db, clock);
    expect(getCurrentPlan(db, NOW)?.plan.id).toBe(b);
    setCurrentPlan(db, clock, a);
    expect(getCurrentPlan(db, NOW)?.plan.id).toBe(a);
    // A deleted pick falls back to the newest active attempt.
    deletePlan(db, clock, a);
    expect(getCurrentPlan(db, NOW)?.plan.id).toBe(b);
    expect(pickCurrentPlan(listPlansWithProgress(db, NOW), 'missing')?.plan.id).toBe(b);
  });

  it('delete is a soft delete of the plan and its marks (synced as tombstones)', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }], true);
    deletePlan(db, clock, id);
    expect(listPlans(db)).toHaveLength(0);
    expect(db.select().from(readingPlans).all()[0]?.deletedAt).not.toBeNull();
    expect(db.select().from(readingMarks).all()[0]?.deletedAt).not.toBeNull();
  });
});

describe('reading plan widget snapshot and Home peek', () => {
  beforeEach(() => setCurrentLanguage('ar'));

  it('shows the empty state without a plan', () => {
    const db = openTestDb();
    const snap = buildReadingPlanWidgetSnapshot(db, NOW);
    expect(snap).toMatchObject({
      hasPlan: false,
      title: 'خطة القراية',
      locale: 'ar',
      progress: 0,
      url: 'roi://reading-plan?from=widget',
    });
    expect(snap.emptyText.length).toBeGreaterThan(0);
    expect(buildHomePeeks({ blessing: null, name: null, prayers: [] }, { name: '', gender: 'male' }, TODAY).readingPlan).toBeUndefined();
  });

  it('shows today’s chapters and progress in Arabic', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 1 }], true);
    const snap = buildReadingPlanWidgetSnapshot(db, NOW);
    expect(snap.hasPlan).toBe(true);
    expect(snap.line).toBe('يونان ٣');
    expect(snap.doneToday).toBe(false);
    expect(snap.progress).toBe(0.25);
    expect(snap.progressLabel).toBe('١ من ٤ إصحاح');

    const peek = buildHomePeeks(
      { blessing: null, name: null, prayers: [], readingPlan: getCurrentPlan(db, NOW) },
      { name: '', gender: 'male' },
      TODAY,
    ).readingPlan!;
    expect(peek.lines).toEqual(['النهارده: يونان ٣']);
    expect(peek.progress).toEqual({ value: 0.25, label: '١ من ٤ إصحاح' });
    expect(peek.heading).toBeTruthy();
  });

  it('builds an English snapshot with no Arabic in it', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = createPlan(db, clock, { books: [JONAH], days: 4, startDate: TODAY });
    setChaptersRead(db, clock, id, [{ b: JONAH, c: 4 }], true);
    setCurrentLanguage('en');
    try {
      const snap = buildReadingPlanWidgetSnapshot(db, NOW);
      expect(snap.title).toBe('Reading Plan');
      expect(snap.locale).toBe('en');
      expect(snap.line).toBe('Jonah 1');
      expect(snap.progressLabel).toBe('1 of 4 chapters');
      expect(snap.badgeLabel).toMatch(/^[ -~✓]+$/);
      expect(JSON.stringify(snap)).not.toMatch(/[؀-ۿ]/);
      const peek = buildHomePeeks(
        { blessing: null, name: null, prayers: [], readingPlan: getCurrentPlan(db, NOW) },
        { name: '', gender: 'male' },
        TODAY,
      ).readingPlan!;
      expect(JSON.stringify(peek)).not.toMatch(/[؀-ۿ]/);
    } finally {
      setCurrentLanguage('ar');
    }
  });

  it('builds a 7-day iOS timeline whose chapters roll over each day', () => {
    const db = openTestDb();
    const clock = createClock();
    jonahPlan(db, clock, 0);
    const timeline = buildReadingPlanWidgetTimeline(db, NOW);
    expect(timeline).toHaveLength(7);
    expect(timeline.slice(0, 4).map((e) => e.props.line)).toEqual([
      'يونان ١',
      'يونان ٢',
      'يونان ٣',
      'يونان ٤',
    ]);
    expect(timeline[1]!.date.getHours()).toBe(0);
  });

  it('hides a stopped plan from Home (icon card instead)', () => {
    const db = openTestDb();
    const clock = createClock();
    const id = jonahPlan(db, clock);
    setPlanStopped(db, clock, id, true);
    const current = getCurrentPlan(db, NOW);
    expect(current).toBeNull();
    expect(buildReadingPlanWidgetSnapshot(db, NOW).hasPlan).toBe(false);
  });
});
