import path from 'node:path';
import { localDateKey } from '@roi/shared';
import Database from 'better-sqlite3';
import { isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/telemetry', () => ({
  track: vi.fn(),
}));

import { track } from '../../../services/telemetry';
import type { Clock, SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  countedPrayers,
  DEFAULT_PERSON_LABEL,
  dailyPrayerPicks,
  dailyPrayerRank,
  filterPeople,
  filterPrayers,
  groupPrayersByPerson,
  sortPrayers,
  type PrayerWithStats,
} from '../models';
import {
  createPerson,
  createPrayer,
  deletePerson,
  deletePrayer,
  getDefaultIntercessionSort,
  listPeopleWithStats,
  listPrayerEvents,
  listPrayersWithStats,
  logBatchPrayed,
  logPrayerWithNote,
  markPrayerAnswered,
  reopenPrayer,
  setDefaultIntercessionSort,
  togglePinPrayer,
  updatePerson,
  updatePrayer,
} from '../repository';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');

function openTestDb(): { sqlite: Database.Database; db: SyncDatabase } {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: DRIZZLE_DIR });
  return { sqlite, db: db as unknown as SyncDatabase };
}

function createTestClock(initialMs = Date.UTC(2026, 10, 26, 10, 0, 0)): {
  clock: Clock;
  advanceMs: (deltaMs: number) => void;
} {
  let now = initialMs;
  let counter = 1;
  return {
    clock: {
      now: () => now,
      rand: (n: number) => {
        const bytes = new Uint8Array(n);
        bytes[n - 1] = counter++ & 0xff;
        return bytes;
      },
    },
    advanceMs: (deltaMs: number) => {
      now += deltaMs;
    },
  };
}

function makePrayer(
  overrides: Partial<PrayerWithStats> & { id: string; body: string },
): PrayerWithStats {
  return {
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
    personId: null,
    personName: null,
    sinceLocalDate: '2026-11-26',
    pinnedAt: null,
    answeredAt: null,
    outcome: null,
    prayedCount: 0,
    lastPrayedAt: null,
    lastPrayedLocalDate: null,
    ...overrides,
  };
}

describe('intercession models', () => {
  it('countedPrayers returns only pinned prayers when >= 1 active prayer is pinned, otherwise all active', () => {
    const a = makePrayer({ id: 'a', body: 'صلاة أ', pinnedAt: null });
    const b = makePrayer({ id: 'b', body: 'صلاة ب', pinnedAt: null });
    expect(countedPrayers([a, b]).map((p) => p.id)).toEqual(['a', 'b']);

    const c = makePrayer({ id: 'c', body: 'صلاة ج', pinnedAt: 5000 });
    expect(countedPrayers([a, b, c]).map((p) => p.id)).toEqual(['c']);
  });

  it('sortPrayers sinks prayed-today items and keeps pinned prayers at top of unprayed group across all 5 modes', () => {
    const today = '2026-11-26';
    const prayedToday = makePrayer({
      id: 'p-today',
      body: 'ألف',
      createdAt: 100,
      pinnedAt: 900,
      lastPrayedAt: 5000,
      lastPrayedLocalDate: today,
    });
    const pinnedUnprayed = makePrayer({
      id: 'p-pinned',
      body: 'ياء',
      createdAt: 400,
      pinnedAt: 800,
      lastPrayedAt: 4000,
      lastPrayedLocalDate: '2026-11-25',
    });
    const neverPrayed = makePrayer({
      id: 'p-never',
      body: 'باء',
      createdAt: 300,
      lastPrayedAt: null,
      lastPrayedLocalDate: null,
    });
    const olderPrayed = makePrayer({
      id: 'p-older',
      body: 'تاء',
      createdAt: 200,
      lastPrayedAt: 2000,
      lastPrayedLocalDate: '2026-11-24',
    });

    const items = [prayedToday, pinnedUnprayed, neverPrayed, olderPrayed];

    // All modes keep pinnedUnprayed first and prayedToday last
    for (const mode of [
      'random',
      'neglected',
      'oldest',
      'newest',
      'alphabetical',
    ] as const) {
      const sorted = sortPrayers(items, mode, today);
      expect(sorted[0]?.id).toBe('p-pinned');
      expect(sorted[sorted.length - 1]?.id).toBe('p-today');
    }

    // Neglected: neverPrayed (null) before olderPrayed
    expect(
      sortPrayers(items, 'neglected', today).map((p) => p.id),
    ).toEqual(['p-pinned', 'p-never', 'p-older', 'p-today']);

    // Oldest: createdAt 200 before 300
    expect(sortPrayers(items, 'oldest', today).map((p) => p.id)).toEqual([
      'p-pinned',
      'p-older',
      'p-never',
      'p-today',
    ]);

    // Newest: createdAt 300 before 200
    expect(sortPrayers(items, 'newest', today).map((p) => p.id)).toEqual([
      'p-pinned',
      'p-never',
      'p-older',
      'p-today',
    ]);

    // Alphabetical: باء before تاء
    expect(
      sortPrayers(items, 'alphabetical', today).map((p) => p.id),
    ).toEqual(['p-pinned', 'p-never', 'p-older', 'p-today']);

    // Random: deterministic for same todayKey:id
    const r1 = sortPrayers(items, 'random', today).map((p) => p.id);
    const r2 = sortPrayers(items, 'random', today).map((p) => p.id);
    expect(r1).toEqual(r2);
    expect(dailyPrayerRank(today, 'p-never')).toBe(
      dailyPrayerRank(today, 'p-never'),
    );
  });

  it('filterPrayers matches diacritic-stripped Arabic across body and personName', () => {
    const items = [
      makePrayer({
        id: '1',
        body: 'شِفَاءُ مَرْيَمَ',
        personName: 'مَرْيَم',
      }),
      makePrayer({
        id: '2',
        body: 'سلامة العائلة',
        personName: 'إبراهيم',
      }),
    ];

    expect(filterPrayers(items, 'شفاء مريم').map((p) => p.id)).toEqual(['1']);
    expect(filterPrayers(items, 'ابراهيم').map((p) => p.id)).toEqual(['2']);
    expect(filterPrayers(items, '   ').map((p) => p.id)).toEqual(['1', '2']);
  });

  it('groupPrayersByPerson groups by normalized personName with عام fallback and alphabetical order', () => {
    const items = [
      makePrayer({ id: '1', body: 'أ', personName: 'يوسف' }),
      makePrayer({ id: '2', body: 'ب', personName: '  أحمد ' }),
      makePrayer({ id: '3', body: 'ج', personName: 'احمد', answeredAt: 9000 }),
      makePrayer({ id: '4', body: 'د', personName: null }),
    ];

    const groups = groupPrayersByPerson(items);
    expect(groups.map((g) => g.personName)).toEqual(['أحمد', 'عام', 'يوسف']);
    expect(groups[0]?.activeCount).toBe(1);
    expect(groups[0]?.answeredCount).toBe(1);
    expect(groups[1]?.activeCount).toBe(1);
    expect(groups[2]?.activeCount).toBe(1);
  });
});

describe('intercession repository', () => {
  it('creates a prayer, logs صليت with optional note, and increments prayedCount from live prayer_events', () => {
    const { sqlite, db } = openTestDb();
    try {
      vi.mocked(track).mockClear();
      const { clock, advanceMs } = createTestClock();
      const todayKey = localDateKey(new Date(clock.now()));

      const created = createPrayer(db, clock, {
        body: 'صلّي عشان شفاء ماما',
        personName: 'ماما',
      });

      const initialList = listPrayersWithStats(db);
      expect(initialList).toHaveLength(1);
      expect(initialList[0]?.prayedCount).toBe(0);
      expect(initialList[0]?.lastPrayedLocalDate).toBeNull();

      advanceMs(5_000);
      logPrayerWithNote(db, clock, created.id, 'ملاحظة سريعة');

      const afterPrayed = listPrayersWithStats(db);
      expect(afterPrayed[0]?.prayedCount).toBe(1);
      expect(afterPrayed[0]?.lastPrayedLocalDate).toBe(todayKey);

      const events = listPrayerEvents(db, created.id);
      expect(events).toHaveLength(1);
      expect(events[0]?.note).toBe('ملاحظة سريعة');

      expect(track).toHaveBeenCalledTimes(1);
      expect(track).toHaveBeenCalledWith('prayer_logged');
    } finally {
      sqlite.close();
    }
  });

  it('supports updatePrayer, togglePinPrayer, logBatchPrayed, markPrayerAnswered, reopenPrayer, and soft-delete tombstones', () => {
    const { sqlite, db } = openTestDb();
    try {
      const { clock, advanceMs } = createTestClock();

      const p1 = createPrayer(db, clock, {
        body: 'صلاة ١',
        personName: 'باسم',
        sinceLocalDate: '2026-11-20',
      });
      advanceMs(1000);
      const p2 = createPrayer(db, clock, {
        body: 'صلاة ٢',
        personName: 'باسم',
      });

      // Update & pin
      advanceMs(1000);
      const updated = updatePrayer(db, clock, {
        id: p1.id,
        body: 'صلاة ١ معدلة',
        personName: 'باسم',
        sinceLocalDate: '2026-11-19',
      });
      expect(updated?.body).toBe('صلاة ١ معدلة');
      expect(updated?.sinceLocalDate).toBe('2026-11-19');

      const pinned = togglePinPrayer(db, clock, p1.id);
      expect(pinned?.pinnedAt).not.toBeNull();
      const unpinned = togglePinPrayer(db, clock, p1.id);
      expect(unpinned?.pinnedAt).toBeNull();

      // Batch pray
      advanceMs(1000);
      const batchIds = logBatchPrayed(db, clock, [p1.id, p2.id], 'صلاة جماعية');
      expect(batchIds).toHaveLength(2);
      const statsAfterBatch = listPrayersWithStats(db);
      expect(statsAfterBatch.every((p) => p.prayedCount === 1)).toBe(true);

      // Mark answered & reopen
      advanceMs(1000);
      const answered = markPrayerAnswered(db, clock, p1.id, 'تم الشفاء');
      expect(answered?.answeredAt).not.toBeNull();
      expect(answered?.outcome).toBe('تم الشفاء');

      advanceMs(1000);
      const reopened = reopenPrayer(db, clock, p1.id);
      expect(reopened?.answeredAt).toBeNull();
      expect(reopened?.outcome).toBeNull();

      // Soft-delete cascades tombstones to prayerEvents
      advanceMs(1000);
      deletePrayer(db, clock, p1.id);

      const live = listPrayersWithStats(db);
      expect(live.map((p) => p.id)).toEqual([p2.id]);
      expect(listPrayerEvents(db, p1.id)).toEqual([]);

      const allEvents = db
        .select()
        .from(schema.prayerEvents)
        .where(isNull(schema.prayerEvents.deletedAt))
        .all();
      expect(allEvents).toHaveLength(1);
      expect(allEvents[0]?.prayerId).toBe(p2.id);
    } finally {
      sqlite.close();
    }
  });

  it('persists default intercession sort in SQLite settings', () => {
    const { sqlite, db } = openTestDb();
    try {
      const { clock } = createTestClock();
      expect(getDefaultIntercessionSort(db)).toBe('random');

      setDefaultIntercessionSort(db, clock, 'neglected');
      expect(getDefaultIntercessionSort(db)).toBe('neglected');

      setDefaultIntercessionSort(db, clock, 'alphabetical');
      expect(getDefaultIntercessionSort(db)).toBe('alphabetical');
    } finally {
      sqlite.close();
    }
  });
});

describe('intercession empty-text guard', () => {
  it('rejects blank prayer bodies and stores optional fields trimmed or null', () => {
    const { sqlite, db } = openTestDb();
    const { clock } = createTestClock();
    for (const blank of ['', '   ', '\u200B\u200F', 'ً ّ', ' \n\uFEFF ']) {
      expect(() => createPrayer(db, clock, { body: blank })).toThrow();
    }
    const created = createPrayer(db, clock, { body: ' صلاة ', personName: ' \u200B ' });
    expect(created.body).toBe('صلاة');
    expect(created.personName).toBeNull();
    expect(() => updatePrayer(db, clock, { id: created.id, body: '\u200B ً' })).toThrow();
    expect(updatePrayer(db, clock, { id: created.id, body: 'تاني', personName: ' مينا ' })?.personName).toBe('مينا');
    expect(listPrayersWithStats(db)).toHaveLength(1);
    sqlite.close();
  });
});

describe('intercession people list and linking', () => {
  it('supports adding people with 0 prayers, linking prayers by personId, renaming, and cascading soft-delete', () => {
    const { sqlite, db } = openTestDb();
    try {
      const { clock, advanceMs } = createTestClock();

      // Add a person without any prayers yet
      const mark = createPerson(db, clock, { name: 'مارك', note: 'زميل' });
      advanceMs(1000);
      const sara = createPerson(db, clock, { name: 'سارة' });
      expect(listPeopleWithStats(db).map((p) => p.name)).toEqual([
        'سارة',
        'مارك',
      ]);
      expect(filterPeople(listPeopleWithStats(db), 'زميل').map((p) => p.id)).toEqual([
        mark.id,
      ]);

      // Add a prayer linked to مارك and a prayer without any person (عام)
      advanceMs(1000);
      const pMark = createPrayer(db, clock, {
        body: 'صلاة من أجل مارك',
        personId: mark.id,
      });
      const pGeneral = createPrayer(db, clock, { body: 'صلاة عامة' });
      expect(pMark.personId).toBe(mark.id);
      expect(pMark.personName).toBe('مارك');
      expect(pGeneral.personId).toBeNull();
      expect(pGeneral.personName).toBeNull();

      // Legacy prayer with personName only still shows up in listPeopleWithStats
      createPrayer(db, clock, { body: 'صلاة قديمة', personName: 'يوسف' });
      expect(listPeopleWithStats(db).map((p) => p.name)).toEqual([
        'سارة',
        'مارك',
        'يوسف',
      ]);

      // Renaming مارك updates linked prayers' personName
      advanceMs(1000);
      updatePerson(db, clock, { id: mark.id, name: 'مارك مينا', note: null });
      const updatedPrayer = listPrayersWithStats(db).find(
        (p) => p.id === pMark.id,
      );
      expect(updatedPrayer?.personName).toBe('مارك مينا');

      // Log prayer event then soft-delete person -> cascades to prayers and events
      advanceMs(1000);
      logPrayerWithNote(db, clock, pMark.id, 'ملاحظة');
      advanceMs(1000);
      deletePerson(db, clock, mark.id);

      expect(
        listPeopleWithStats(db).some((p) => p.id === mark.id),
      ).toBe(false);
      expect(
        listPrayersWithStats(db).some((p) => p.id === pMark.id),
      ).toBe(false);
      expect(listPrayerEvents(db, pMark.id)).toEqual([]);
      // Other prayers remain intact
      expect(listPrayersWithStats(db).map((p) => p.id)).toContain(pGeneral.id);
      expect(sara.id).toBeTruthy();
    } finally {
      sqlite.close();
    }
  });
});

describe('dailyPrayerPicks', () => {
  const today = '2026-11-26';
  const many = (n: number, extra: Partial<PrayerWithStats> = {}) =>
    Array.from({ length: n }, (_, i) =>
      makePrayer({ id: `u${String(i).padStart(2, '0')}`, body: `ب${i}`, createdAt: 1000 + i, ...extra }),
    );
  const ids = (l: readonly { id: string }[]) => l.map((p) => p.id);

  it('picks 5 unpinned, stable across calls and input order', () => {
    const list = many(20);
    const a = dailyPrayerPicks(list, today);
    expect(a).toHaveLength(5);
    expect(ids(dailyPrayerPicks(list, today))).toEqual(ids(a));
    expect(ids(dailyPrayerPicks([...list].reverse(), today))).toEqual(ids(a));
  });

  it('changes across days', () => {
    const list = many(20);
    const union = new Set<string>();
    for (let d = 20; d < 27; d += 1) {
      ids(dailyPrayerPicks(list, `2026-11-${d}`)).forEach((id) => union.add(id));
    }
    expect(union.size).toBeGreaterThan(5);
  });

  it('puts all pinned first (pinnedAt asc) then 5 unpinned picks', () => {
    const unpinned = many(20);
    const pinned = [
      makePrayer({ id: 'p3', body: 'x', pinnedAt: 30 }),
      makePrayer({ id: 'p1', body: 'x', pinnedAt: 10 }),
      makePrayer({ id: 'p2', body: 'x', pinnedAt: 20 }),
    ];
    const res = dailyPrayerPicks([...unpinned, ...pinned], today);
    expect(res).toHaveLength(8);
    expect(ids(res).slice(0, 3)).toEqual(['p1', 'p2', 'p3']);
    expect(ids(res).slice(3)).toEqual(ids(dailyPrayerPicks(unpinned, today)));
  });

  it('does not cap pins and returns all when fewer than 5 unpinned', () => {
    const pinned = many(9, { pinnedAt: 5 }).map((p) => ({ ...p, id: `pin${p.id}` }));
    expect(dailyPrayerPicks([...pinned, ...many(2)], today)).toHaveLength(11);
    expect(dailyPrayerPicks([], today)).toEqual([]);
    expect(dailyPrayerPicks(many(3), today)).toHaveLength(3);
  });

  it('never returns answered or deleted rows', () => {
    const list = [
      ...many(3),
      makePrayer({ id: 'ans', body: 'x', answeredAt: 5 }),
      makePrayer({ id: 'del', body: 'x', deletedAt: 5 }),
      makePrayer({ id: 'pans', body: 'x', pinnedAt: 5, answeredAt: 5 }),
      makePrayer({ id: 'pdel', body: 'x', pinnedAt: 5, deletedAt: 5 }),
    ];
    expect(ids(dailyPrayerPicks(list, today)).sort()).toEqual(['u00', 'u01', 'u02']);
  });

  it('ignores prayed state', () => {
    const list = many(10);
    const before = ids(dailyPrayerPicks(list, today));
    const after = dailyPrayerPicks(
      list.map((p) => (p.id === before[0] ? { ...p, lastPrayedLocalDate: today } : p)),
      today,
    );
    expect(ids(after)).toEqual(before);
  });

  it('additions today only fill free slots', () => {
    const todayMs = new Date(2026, 10, 26, 12).getTime();
    const added = (id: string, off: number) =>
      makePrayer({ id, body: 'x', createdAt: todayMs + off });

    const older = many(6);
    const base = ids(dailyPrayerPicks(older, today));
    expect(ids(dailyPrayerPicks([...older, added('new', 0)], today))).toEqual(base);

    const few = many(3);
    const res = dailyPrayerPicks([...few, added('n1', 1), added('n2', 2), added('n3', 3)], today);
    expect(ids(res).slice(3)).toEqual(['n1', 'n2']);
    expect(res).toHaveLength(5);
  });

  it('pinning a pick keeps the other 4 and pulls in the next-ranked', () => {
    const list = many(20);
    const picks = ids(dailyPrayerPicks(list, today));
    const pinnedPick = picks[0]!;
    const res = dailyPrayerPicks(
      list.map((p) => (p.id === pinnedPick ? { ...p, pinnedAt: 99 } : p)),
      today,
    );
    expect(res[0]!.id).toBe(pinnedPick);
    expect(res).toHaveLength(6);
    expect(ids(res).slice(1, 5)).toEqual(picks.slice(1));
  });
});

describe('intercession strings per language', () => {
  it('resolves English labels when the app language is English, Arabic otherwise', async () => {
    // Strings resolve once per module load, so load a fresh module graph in English.
    vi.resetModules();
    const lang = await import('../../../lib/i18n/language');
    try {
      lang.setCurrentLanguage('en');
      const en = await import('../models');
      const enStrings = await import('../strings');
      expect(en.DEFAULT_PERSON_LABEL).toBe('General');
      expect(en.PRAYER_SORTS.map((o) => o.label)).toContain('A to Z');
      expect(enStrings.INTERCESSION_STRINGS.prayedCount(1)).toBe('prayed once');
      expect(enStrings.INTERCESSION_STRINGS.prayedCount(3)).toBe('prayed 3 times');
      // English groups fall back to "General" and sort with an English collator.
      const groups = en.groupPrayersByPerson([
        makePrayer({ id: '1', body: 'a', personName: 'bob' }),
        makePrayer({ id: '2', body: 'b', personName: 'Alice' }),
        makePrayer({ id: '3', body: 'c', personName: null }),
      ]);
      expect(groups.map((g) => g.personName)).toEqual(['Alice', 'bob', 'General']);
    } finally {
      lang.setCurrentLanguage('ar');
      vi.resetModules();
    }
    const ar = await import('../strings');
    expect(DEFAULT_PERSON_LABEL).toBe('عام');
    expect(ar.INTERCESSION_STRINGS.prayedCount(3)).toBe('اتصلت ٣ مرة');
  });
});
