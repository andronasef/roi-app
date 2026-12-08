import path from 'node:path';
import {
  BACKUP_SCHEMA_VERSION,
  type BackupSnapshotV1,
} from '@roi/shared';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { describe, expect, it } from 'vitest';

import { SETTINGS_KEYS } from '../../../constants/app';
import type { SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  applyMergedBackupSnapshot,
  countLocalUserRecords,
  exportLocalBackupSnapshot,
  listLocalRecordingFiles,
} from '../backup-snapshot';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');
const NOW = 1_795_552_000_000;

function openTestDb(): { sqlite: Database.Database; db: SyncDatabase } {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: DRIZZLE_DIR });
  return { sqlite, db: db as unknown as SyncDatabase };
}

describe('backup-snapshot', () => {
  it('exports all 10 user tables, excludes SPIKE_WIDGET, and normalizes recording URIs', async () => {
    const { sqlite, db } = openTestDb();
    try {
      await db.insert(schema.settings).values([
        {
          id: SETTINGS_KEYS.SPIKE_WIDGET,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          value: '42',
        },
        {
          id: SETTINGS_KEYS.USER_PROFILE,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          value: '{"name":"مريم","gender":"female"}',
        },
      ]);

      await db.insert(schema.memVerses).values({
        id: 'mv-1',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        verseId: 'v-1',
        fsrs: '{"stability":10}',
        fsrsModel: 'FSRS-7',
        ref: 'مزمور ٢٣: ١',
        text: 'الرب راعي',
        textFemale: null,
        category: 'ثقة',
        source: 'library',
        manualMemorized: false,
        recordingsJson: JSON.stringify([
          {
            id: 'rec-1',
            uri: 'file:///var/mobile/Containers/Data/Application/1234/Documents/memorize_voices/mv-1_1795551900000.m4a',
            durationSec: 14,
            recordedAt: NOW - 1000,
          },
          {
            id: 'rec-traversal',
            uri: 'file:///tmp/../../evil.m4a',
            durationSec: 3,
            recordedAt: NOW - 500,
          },
        ]),
      });

      await db.insert(schema.prayers).values({
        id: 'p-1',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        body: 'سلام',
        personId: null,
        personName: null,
        sinceLocalDate: '2026-11-26',
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      });

      const snapshot = await exportLocalBackupSnapshot(db, NOW);
      expect(snapshot.version).toBe(BACKUP_SCHEMA_VERSION);
      expect(snapshot.exportedAt).toBe(NOW);
      expect(snapshot.tables.settings.map((s) => s.id)).toEqual([
        SETTINGS_KEYS.USER_PROFILE,
      ]);
      expect(snapshot.tables.prayers).toHaveLength(1);
      expect(snapshot.tables.memVerses).toHaveLength(1);
      expect(snapshot.tables.memVerses[0]?.recordings).toEqual([
        {
          id: 'rec-1',
          filename: 'mv-1_1795551900000.m4a',
          durationSec: 14,
          recordedAt: NOW - 1000,
        },
      ]);

      expect(listLocalRecordingFiles(snapshot)).toEqual([
        { id: 'rec-1', filename: 'mv-1_1795551900000.m4a' },
      ]);
    } finally {
      sqlite.close();
    }
  });

  it('applies merged snapshot transactionally and rewrites portable filenames to device URIs', async () => {
    const { sqlite, db } = openTestDb();
    try {
      await db.insert(schema.prayers).values({
        id: 'p-1',
        createdAt: NOW - 1000,
        updatedAt: NOW - 500,
        deletedAt: null,
        body: 'قديمة',
        personId: null,
        personName: null,
        sinceLocalDate: null,
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      });

      const merged: BackupSnapshotV1 = {
        version: BACKUP_SCHEMA_VERSION,
        exportedAt: NOW,
        tables: {
          settings: [
            {
              id: SETTINGS_KEYS.USER_PROFILE,
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              value: '{"name":"يوسف","gender":"male"}',
            },
          ],
          intercessionPeople: [
            {
              id: 'person-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              name: 'أبانوب',
              note: null,
            },
          ],
          prayers: [
            {
              id: 'p-1',
              createdAt: NOW - 1000,
              updatedAt: NOW,
              deletedAt: null,
              body: 'محدثة',
              personId: 'person-1',
              personName: 'أبانوب',
              sinceLocalDate: '2026-11-26',
              pinnedAt: NOW,
              answeredAt: null,
              outcome: null,
            },
          ],
          prayerEvents: [
            {
              id: 'pe-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              prayerId: 'p-1',
              prayedAt: NOW,
              localDate: '2026-11-26',
              note: null,
            },
          ],
          memVerses: [
            {
              id: 'mv-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              verseId: 'v-1',
              fsrs: null,
              fsrsModel: 'FSRS-7',
              ref: 'يوحنا ٣: ١٦',
              text: 'هكذا أحب الله العالم',
              textFemale: null,
              category: null,
              source: 'library',
              manualMemorized: true,
              recordings: [
                {
                  id: 'rec-1',
                  filename: 'mv-1_1795551900000.m4a',
                  durationSec: 20,
                  recordedAt: NOW,
                },
              ],
            },
          ],
          reviewEvents: [
            {
              id: 're-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              memVerseId: 'mv-1',
              rating: 4,
              reviewedAt: NOW,
              localDate: '2026-11-26',
            },
          ],
          gratitudeLines: [
            {
              id: 'gratitude:2026-11-26',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              localDate: '2026-11-26',
              body: 'شكر',
            },
          ],
          verseAssignments: [
            {
              id: 'va-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              periodType: 'daily',
              periodKey: '2026-11-26',
              verseId: 'v-1',
              ref: 'يوحنا ٣: ١٦',
              text: 'هكذا أحب الله العالم',
              textFemale: null,
              assignedAt: NOW,
            },
          ],
          favorites: [
            {
              id: 'fav-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              itemKind: 'verse',
              itemSource: 'public',
              itemId: 'v-1',
            },
          ],
          personalItems: [
            {
              id: 'pi-1',
              createdAt: NOW,
              updatedAt: NOW,
              deletedAt: null,
              kind: 'verse',
              title: 'آيتي',
              text: 'الرب نوري وخلاصي',
              verseRef: 'مزمور ٢٧: ١',
            },
          ],
        },
      };

      await applyMergedBackupSnapshot(
        db,
        merged,
        (filename) => `file:///new-device/memorize_voices/${filename}`,
      );

      const prayers = await db.select().from(schema.prayers);
      expect(prayers).toHaveLength(1);
      expect(prayers[0]?.body).toBe('محدثة');

      const verses = await db.select().from(schema.memVerses);
      expect(verses).toHaveLength(1);
      expect(JSON.parse(verses[0]?.recordingsJson ?? '[]')).toEqual([
        {
          id: 'rec-1',
          uri: 'file:///new-device/memorize_voices/mv-1_1795551900000.m4a',
          durationSec: 20,
          recordedAt: NOW,
        },
      ]);

      expect(await db.select().from(schema.gratitudeLines)).toHaveLength(1);
      expect(await db.select().from(schema.personalItems)).toHaveLength(1);
    } finally {
      sqlite.close();
    }
  });

  it('rejects invalid snapshot payloads before touching SQLite', async () => {
    const { sqlite, db } = openTestDb();
    try {
      const invalid = {
        version: 99,
        exportedAt: NOW,
        tables: {},
      } as unknown as BackupSnapshotV1;

      await expect(
        applyMergedBackupSnapshot(db, invalid, (f) => `file:///voices/${f}`),
      ).rejects.toThrow();
    } finally {
      sqlite.close();
    }
  });

  it('countLocalUserRecords returns 0 on fresh device with default settings and >0 when user content exists', async () => {
    const { sqlite, db } = openTestDb();
    try {
      expect(await countLocalUserRecords(db)).toBe(0);

      await db.insert(schema.settings).values([
        {
          id: SETTINGS_KEYS.USER_PROFILE,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          value: '{}',
        },
        {
          id: SETTINGS_KEYS.HOME_TILES,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          value: '[]',
        },
        {
          id: SETTINGS_KEYS.VERSE_SEED,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          value: '1',
        },
        {
          id: SETTINGS_KEYS.SPIKE_WIDGET,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          value: '5',
        },
      ]);

      expect(await countLocalUserRecords(db)).toBe(0);

      await db.insert(schema.gratitudeLines).values({
        id: 'gratitude:2026-11-26',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        localDate: '2026-11-26',
        body: 'الحمد لله',
      });

      expect(await countLocalUserRecords(db)).toBe(1);
    } finally {
      sqlite.close();
    }
  });
  it('round-trips reading plans and read marks (tombstones included) through export and apply', async () => {
    const source = openTestDb();
    const target = openTestDb();
    try {
      expect(await countLocalUserRecords(source.db)).toBe(0);
      await source.db.insert(schema.readingPlans).values({
        id: 'plan-1',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        booksJson: '[42]',
        days: 30,
        startDate: '2026-12-01',
        failedAt: null,
      });
      await source.db.insert(schema.readingMarks).values([
        {
          id: schema.readingMarkId('plan-1', 42, 1),
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
          planId: 'plan-1',
          book: 42,
          chapter: 1,
          readAt: NOW,
        },
        {
          id: schema.readingMarkId('plan-1', 42, 2),
          createdAt: NOW,
          updatedAt: NOW + 1,
          deletedAt: NOW + 1,
          planId: 'plan-1',
          book: 42,
          chapter: 2,
          readAt: NOW,
        },
      ]);
      expect(await countLocalUserRecords(source.db)).toBeGreaterThan(0);

      const snapshot = await exportLocalBackupSnapshot(source.db, NOW + 10);
      expect(snapshot.tables.readingPlans.map((p) => p.id)).toEqual(['plan-1']);
      expect(snapshot.tables.readingMarks.map((m) => [m.chapter, m.deletedAt])).toEqual([
        [1, null],
        [2, NOW + 1],
      ]);

      await applyMergedBackupSnapshot(target.db, snapshot, (f) => `file:///voices/${f}`);
      expect(await target.db.select().from(schema.readingPlans)).toHaveLength(1);
      const marks = await target.db.select().from(schema.readingMarks);
      expect(marks.map((m) => [m.chapter, m.deletedAt]).sort()).toEqual([
        [1, null],
        [2, NOW + 1],
      ]);
    } finally {
      source.sqlite.close();
      target.sqlite.close();
    }
  });
});
