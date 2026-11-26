import path from 'node:path';
import { BACKUP_SCHEMA_VERSION, type BackupSnapshotV1 } from '@roi/shared';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import type { SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  INVALID_ZIP_MESSAGE,
  applyZipBackupImport,
  buildZipArchiveBytes,
  parseZipBackupBytes,
} from '../zip-backup';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');
const NOW = 1_795_600_000_000;

function makeSnapshot(): BackupSnapshotV1 {
  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: NOW - 10_000,
    tables: {
      settings: [],
      intercessionPeople: [],
      prayers: [],
      prayerEvents: [],
      memVerses: [
        {
          id: 'mv-1',
          createdAt: NOW - 50_000,
          updatedAt: NOW - 50_000,
          deletedAt: null,
          verseId: 'v-1',
          fsrs: null,
          fsrsModel: null,
          ref: 'مزمور ٢٣: ١',
          text: 'الرب راعي',
          textFemale: null,
          category: 'ثقة',
          source: 'library',
          manualMemorized: false,
          recordings: [
            { id: 'rec-1', filename: 'mv-1_1.m4a', durationSec: 5, recordedAt: NOW - 50_000 },
          ],
        },
      ],
      reviewEvents: [],
      gratitudeLines: [],
      verseAssignments: [],
      favorites: [],
      personalItems: [],
    },
  };
}

function memoryVoiceStore() {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    resolveUri: (f: string) => `file:///mock/memorize_voices/${f}`,
    exists: async (f: string) => files.has(f),
    read: async (f: string) => files.get(f) as Uint8Array,
    write: async (f: string, b: Uint8Array) => {
      files.set(f, b);
    },
  };
}

describe('zip-backup', () => {
  it('round-trips backup.json + .m4a and rejects corrupt/invalid archives', () => {
    const audio = new Map([['mv-1_1.m4a', new Uint8Array([1, 2, 3])]]);
    const parsed = parseZipBackupBytes(buildZipArchiveBytes(makeSnapshot(), audio));
    expect(parsed.snapshot.tables.memVerses).toHaveLength(1);
    expect(parsed.counts.recordings).toBe(1);
    expect([...(parsed.audio.get('mv-1_1.m4a') ?? [])]).toEqual([1, 2, 3]);

    expect(() => parseZipBackupBytes(new Uint8Array([1, 2, 3, 4]))).toThrow(INVALID_ZIP_MESSAGE);
    expect(() => parseZipBackupBytes(zipSync({ 'backup.json': strToU8('{"nope":1}') }))).toThrow(
      INVALID_ZIP_MESSAGE,
    );
    expect(() => parseZipBackupBytes(zipSync({ 'other.txt': strToU8('x') }))).toThrow(
      INVALID_ZIP_MESSAGE,
    );
  });

  it('rejects path-traversal and non-m4a audio entries', () => {
    const json = strToU8(JSON.stringify(makeSnapshot()));
    for (const name of ['../evil.m4a', 'a/b.m4a', 'x.mp3', '..\\evil.m4a']) {
      expect(() => parseZipBackupBytes(zipSync({ 'backup.json': json, [name]: json }))).toThrow(
        INVALID_ZIP_MESSAGE,
      );
    }
  });

  it('applyZipBackupImport merges into SQLite and writes only referenced, sanitized audio', async () => {
    const sqlite = new Database(':memory:');
    const drizzleDb = drizzle(sqlite, { schema });
    migrate(drizzleDb, { migrationsFolder: DRIZZLE_DIR });
    const db = drizzleDb as unknown as SyncDatabase;
    try {
      await db.insert(schema.prayers).values({
        id: 'p-local',
        createdAt: NOW - 1_000,
        updatedAt: NOW - 1_000,
        deletedAt: null,
        body: 'صلاة محلية',
        personId: null,
        personName: null,
        sinceLocalDate: '2026-11-26',
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      });

      const audio = new Map([
        ['mv-1_1.m4a', new Uint8Array([7, 7])],
        ['unreferenced.m4a', new Uint8Array([9])],
      ]);
      const parsed = parseZipBackupBytes(buildZipArchiveBytes(makeSnapshot(), audio));
      const voiceStore = memoryVoiceStore();

      const result = await applyZipBackupImport(db, parsed, NOW, { voiceStore });

      expect(result.writtenAudioCount).toBe(1);
      expect([...voiceStore.files.keys()]).toEqual(['mv-1_1.m4a']);
      expect(db.select().from(schema.memVerses).all()).toHaveLength(1);
      expect(db.select().from(schema.prayers).all()).toHaveLength(1);
    } finally {
      sqlite.close();
    }
  });
});
