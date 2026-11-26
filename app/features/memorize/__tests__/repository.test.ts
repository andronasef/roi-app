import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { Rating } from 'ts-fsrs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Clock, SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  addCustomMemVerse,
  addLibraryMemVerse,
  addRecordingToMemVerse,
  deleteMemVerse,
  filterMemVerses,
  getMemorizeSettings,
  getMemorizeStats,
  getMemVerseById,
  listDueMemVerses,
  listMemVerses,
  removeRecordingFromMemVerse,
  reviewVerse,
  saveMemorizeSettings,
  toggleManualMemorized,
  updateCustomMemVerse,
} from '../repository';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');

function createTestClock(initialMs: number): {
  clock: Clock;
  setNow: (ms: number) => void;
} {
  let currentMs = initialMs;
  let seq = 1;
  return {
    clock: {
      now: () => currentMs,
      rand: (n: number) => {
        const bytes = new Uint8Array(n);
        bytes[n - 1] = seq & 0xff;
        bytes[0] = (seq >> 8) & 0xff;
        seq += 1;
        return bytes;
      },
    },
    setNow: (ms: number) => {
      currentMs = ms;
    },
  };
}

describe('memorize repository', () => {
  let sqlite: Database.Database;
  let db: SyncDatabase;

  beforeEach(() => {
    sqlite = new Database(':memory:');
    db = drizzle(sqlite, { schema }) as unknown as SyncDatabase;
    migrate(drizzle(sqlite, { schema }), { migrationsFolder: DRIZZLE_DIR });
  });

  afterEach(() => {
    sqlite.close();
  });

  it('snapshots library verses, prevents duplicate live library verseId, and supports custom verses', async () => {
    const { clock } = createTestClock(
      new Date('2026-11-26T09:00:00.000Z').getTime(),
    );

    const lib1 = await addLibraryMemVerse(db, clock, {
      id: 'verse-ps23-1',
      ref: 'مزمور ٢٣: ١',
      text: 'الرَّبُّ رَاعِيَّ فَلَا يُعْوِزُنِي شَيْءٌ',
      textFemale: null,
      category: 'سلام',
    });
    const libDup = await addLibraryMemVerse(db, clock, {
      id: 'verse-ps23-1',
      ref: 'مزمور ٢٣: ١',
      text: 'تعديل لاحق',
    });

    expect(libDup.id).toBe(lib1.id);
    expect(libDup.text).toBe('الرَّبُّ رَاعِيَّ فَلَا يُعْوِزُنِي شَيْءٌ');
    expect(lib1.source).toBe('library');

    const custom = await addCustomMemVerse(db, clock, {
      ref: 'فيلبي ٤: ١٣',
      text: 'أَسْتَطِيعُ كُلَّ شَيْءٍ فِي الْمَسِيحِ الَّذِي يُقَوِّينِي',
      category: 'قوة',
    });
    expect(custom.source).toBe('custom');
    expect(custom.ref).toBe('فيلبي ٤: ١٣');

    const updated = await updateCustomMemVerse(db, clock, custom.id, {
      ref: 'فيلبي ٤: ١٣',
      text: 'أستطيع كل شيء في المسيح',
      category: null,
    });
    expect(updated?.text).toBe('أستطيع كل شيء في المسيح');

    const all = await listMemVerses(db);
    expect(all).toHaveLength(2);
  });

  it('reviewVerse updates FSRS-7 card and appends review_events inside a transaction', async () => {
    const { clock, setNow } = createTestClock(
      new Date('2026-11-26T09:00:00.000Z').getTime(),
    );
    const item = await addCustomMemVerse(db, clock, {
      ref: 'يوحنا ٣: ١٦',
      text: 'لأنه هكذا أحب الله العالم',
    });

    setNow(new Date('2026-11-26T10:00:00.000Z').getTime());
    const reviewed = await reviewVerse(db, clock, item.id, Rating.Good);

    expect(reviewed).not.toBeNull();
    expect(reviewed?.fsrsModel).toBe('FSRS-7');
    expect(reviewed?.card.reps).toBe(1);
    expect(reviewed?.card.stability).toBeGreaterThan(0);

    const events = db.select().from(schema.reviewEvents).all();
    expect(events).toHaveLength(1);
    expect(events[0]?.memVerseId).toBe(item.id);
    expect(events[0]?.rating).toBe(Rating.Good);
  });

  it('listDueMemVerses enforces dailyNewCap and counts stats with forgiving streak', async () => {
    const baseTime = new Date('2026-11-26T09:00:00.000Z').getTime();
    const { clock, setNow } = createTestClock(baseTime);

    saveMemorizeSettings(db, clock, {
      ...getMemorizeSettings(db),
      dailyNewCap: 2,
    });

    const v1 = await addCustomMemVerse(db, clock, { ref: 'آية ١', text: 'نص ١' });
    setNow(baseTime + 1000);
    const v2 = await addCustomMemVerse(db, clock, { ref: 'آية ٢', text: 'نص ٢' });
    setNow(baseTime + 2000);
    const v3 = await addCustomMemVerse(db, clock, { ref: 'آية ٣', text: 'نص ٣' });

    const now = new Date(baseTime + 3000);
    // Cap is 2, so only 2 of the 3 new verses are due today
    const dueBefore = await listDueMemVerses(db, now);
    expect(dueBefore).toHaveLength(2);
    expect(dueBefore.map((v) => v.id)).toEqual([v1.id, v2.id]);

    // Review v1 and v2 today (both are new cards started today)
    await reviewVerse(db, clock, v1.id, Rating.Good);
    await reviewVerse(db, clock, v2.id, Rating.Good);

    // Cap of 2 new cards is now exhausted for today, so v3 is excluded from due today
    const dueAfter = await listDueMemVerses(db, now);
    expect(dueAfter).toHaveLength(0);

    const stats = await getMemorizeStats(db, now);
    expect(stats.dueToday).toBe(0);
    expect(stats.inMemorization).toBe(3);
    expect(stats.memorized).toBe(0);
    expect(stats.streakDays).toBe(1);

    // Manual memorized toggle marks verse memorized (MEM-09)
    await toggleManualMemorized(db, clock, v3.id);
    const statsAfterToggle = await getMemorizeStats(db, now);
    expect(statsAfterToggle.memorized).toBe(1);
    expect(statsAfterToggle.inMemorization).toBe(2);
  });

  it('supports recordings, 5 filters, Arabic search, and softDelete tombstones', async () => {
    const baseTime = new Date('2026-11-26T09:00:00.000Z').getTime();
    const { clock } = createTestClock(baseTime);
    const now = new Date(baseTime);

    const v1 = await addCustomMemVerse(db, clock, {
      ref: 'مزمور ٢٣: ١',
      text: 'الرَّبُّ رَاعِيَّ فَلَا يُعْوِزُنِي شَيْءٌ',
    });
    const v2 = await addCustomMemVerse(db, clock, {
      ref: 'إشعياء ٤١: ١٠',
      text: 'لا تخف لأني معك',
    });

    await addRecordingToMemVerse(db, clock, v1.id, {
      id: 'rec-1',
      uri: 'file:///memorize_voices/rec-1.m4a',
      durationSec: 12.5,
      recordedAt: baseTime,
    });
    await toggleManualMemorized(db, clock, v2.id);

    const all = await listMemVerses(db, now);
    expect(filterMemVerses(all, '', 'all', now)).toHaveLength(2);
    expect(filterMemVerses(all, '', 'audio', now).map((i) => i.id)).toEqual([
      v1.id,
    ]);
    expect(filterMemVerses(all, '', 'memorized', now).map((i) => i.id)).toEqual([
      v2.id,
    ]);
    expect(filterMemVerses(all, '', 'learning', now).map((i) => i.id)).toEqual([
      v1.id,
    ]);
    expect(filterMemVerses(all, '', 'due', now).map((i) => i.id)).toEqual([
      v1.id,
    ]);
    expect(filterMemVerses(all, 'راعي', 'all', now).map((i) => i.id)).toEqual([
      v1.id,
    ]);

    const afterRemoveRec = await removeRecordingFromMemVerse(
      db,
      clock,
      v1.id,
      'rec-1',
    );
    expect(afterRemoveRec?.recordings).toEqual([]);

    deleteMemVerse(db, clock, v1.id);
    expect(await getMemVerseById(db, v1.id, now)).toBeNull();
    expect(await listMemVerses(db, now)).toHaveLength(1);
  });
});

describe('memorize empty-text guard', () => {
  it('rejects blank / invisible / diacritics-only ref or text on add and update', async () => {
    const sqlite = new Database(':memory:');
    const db = drizzle(sqlite, { schema }) as unknown as SyncDatabase;
    migrate(drizzle(sqlite, { schema }), { migrationsFolder: DRIZZLE_DIR });
    const { clock } = createTestClock(new Date('2026-11-26T09:00:00.000Z').getTime());
    const blanks = ['', '   ', '\u200B\u200F', 'ً ّ', ' \n\uFEFF '];

    for (const blank of blanks) {
      await expect(addCustomMemVerse(db, clock, { ref: 'يوحنا ٣: ١٦', text: blank })).rejects.toThrow();
      await expect(addCustomMemVerse(db, clock, { ref: blank, text: 'نص' })).rejects.toThrow();
      await expect(
        addLibraryMemVerse(db, clock, { id: 'v1', ref: blank, text: 'نص' }),
      ).rejects.toThrow();
    }
    expect(await listMemVerses(db)).toHaveLength(0);

    const item = await addCustomMemVerse(db, clock, { ref: ' مز ٢٣ ', text: ' الرب راعي ', category: ' \u200B ' });
    expect(item.ref).toBe('مز ٢٣');
    expect(item.text).toBe('الرب راعي');
    expect(item.category).toBeNull();
    await expect(
      updateCustomMemVerse(db, clock, item.id, { ref: 'مز ٢٣', text: '\u200B' }),
    ).rejects.toThrow();
    expect((await getMemVerseById(db, item.id))?.text).toBe('الرب راعي');
    sqlite.close();
  });
});
