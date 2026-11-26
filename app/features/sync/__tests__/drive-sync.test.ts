import path from 'node:path';
import {
  BACKUP_SCHEMA_VERSION,
  type BackupSnapshotV1,
} from '@roi/shared';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import { describe, expect, it, vi } from 'vitest';

import type { SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  downloadAppDataBytes,
  listAppDataFiles,
  uploadAppDataFile,
  type DriveAuthProvider,
} from '../drive-client';
import {
  inspectRemoteDriveBackup,
  restoreFromDriveBackup,
  runDriveSync,
  type DriveSyncDeps,
} from '../drive-sync';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');
const NOW = 1_795_600_000_000;

function openTestDb(): { sqlite: Database.Database; db: SyncDatabase } {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: DRIZZLE_DIR });
  return { sqlite, db: db as unknown as SyncDatabase };
}

function makeEmptySnapshot(exportedAt = NOW - 10_000): BackupSnapshotV1 {
  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt,
    tables: {
      settings: [],
      intercessionPeople: [],
      prayers: [],
      prayerEvents: [],
      memVerses: [],
      reviewEvents: [],
      gratitudeLines: [],
      verseAssignments: [],
      favorites: [],
      personalItems: [],
    },
  };
}

function makeMemoryVoiceStore(initial: Record<string, Uint8Array> = {}) {
  const files = new Map<string, Uint8Array>(Object.entries(initial));
  return {
    files,
    resolveUri: (filename: string) => `file:///mock/memorize_voices/${filename}`,
    exists: async (filename: string) => files.has(filename),
    read: async (filename: string) => {
      const data = files.get(filename);
      if (!data) throw new Error(`Missing voice file: ${filename}`);
      return data;
    },
    write: async (filename: string, bytes: Uint8Array) => {
      files.set(filename, bytes);
    },
  };
}

function makeMemoryStateStore(initialDone = false) {
  let initialSyncDone = initialDone;
  let lastSyncAt: number | null = null;
  return {
    getDriveInitialSyncDone: () => initialSyncDone,
    setDriveInitialSyncDone: (done: boolean) => {
      initialSyncDone = done;
    },
    setDriveLastSyncAt: (ts: number | null) => {
      lastSyncAt = ts;
    },
    getLastSyncAt: () => lastSyncAt,
  };
}

describe('drive-client', () => {
  it('queries spaces=appDataFolder, uploads multipart with appDataFolder parent, patches existing, and retries once on 401', async () => {
    let tokenCounter = 0;
    const auth: DriveAuthProvider = {
      getTokens: vi.fn(async () => ({
        accessToken: tokenCounter === 0 ? 'stale-token' : 'fresh-token',
      })),
      clearCachedAccessToken: vi.fn(async () => {
        tokenCounter += 1;
        return null;
      }),
    };

    const fetchMock = vi.fn<typeof fetch>();
    // 1st call: 401 on list
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 401 } }), { status: 401 }),
    );
    // 2nd call: retry succeeds
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          files: [{ id: 'f-1', name: 'roi-backup.json.gz', size: '120' }],
        }),
        { status: 200 },
      ),
    );
    // 3rd call: multipart POST new file
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'f-new', name: 'rec-1.m4a' }), {
        status: 200,
      }),
    );
    // 4th call: PATCH existing file
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'f-1', name: 'roi-backup.json.gz' }), {
        status: 200,
      }),
    );
    // 5th call: download bytes
    const sampleBytes = new Uint8Array([1, 2, 3, 4]);
    fetchMock.mockResolvedValueOnce(new Response(sampleBytes, { status: 200 }));

    const files = await listAppDataFiles(auth, fetchMock);
    expect(files).toHaveLength(1);
    expect(files[0]?.name).toBe('roi-backup.json.gz');
    expect(auth.clearCachedAccessToken).toHaveBeenCalledWith('stale-token');
    expect(auth.getTokens).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('spaces=appDataFolder');
    expect(
      new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('Authorization'),
    ).toBe('Bearer fresh-token');

    const created = await uploadAppDataFile(
      {
        name: 'rec-1.m4a',
        bytes: new Uint8Array([9, 8, 7]),
        mimeType: 'audio/mp4',
      },
      auth,
      fetchMock,
    );
    expect(created.id).toBe('f-new');
    const postUrl = String(fetchMock.mock.calls[2]?.[0]);
    const postInit = fetchMock.mock.calls[2]?.[1];
    expect(postUrl).toContain('uploadType=multipart');
    expect(postInit?.method).toBe('POST');
    const postBodyText = strFromU8(postInit?.body as Uint8Array);
    expect(postBodyText).toContain('"parents":["appDataFolder"]');

    const updated = await uploadAppDataFile(
      {
        name: 'roi-backup.json.gz',
        bytes: new Uint8Array([4, 5, 6]),
        mimeType: 'application/gzip',
        existingFileId: 'f-1',
      },
      auth,
      fetchMock,
    );
    expect(updated.id).toBe('f-1');
    expect(String(fetchMock.mock.calls[3]?.[0])).toContain('/f-1?uploadType=media');
    expect(fetchMock.mock.calls[3]?.[1]?.method).toBe('PATCH');

    const downloaded = await downloadAppDataBytes('f-1', auth, fetchMock);
    expect(Array.from(downloaded)).toEqual([1, 2, 3, 4]);
    expect(String(fetchMock.mock.calls[4]?.[0])).toContain('/f-1?alt=media');
  });
});

describe('drive-sync', () => {
  it('returns needs_restore_preview on fresh device when remote backup exists and never overwrites it (SYNC-03, D-03)', async () => {
    const { sqlite, db } = openTestDb();
    try {
      const remoteSnapshot = makeEmptySnapshot(NOW - 60_000);
      remoteSnapshot.tables.prayers.push({
        id: 'p-remote',
        createdAt: NOW - 60_000,
        updatedAt: NOW - 60_000,
        deletedAt: null,
        body: 'صلاة من الجهاز القديم',
        personId: null,
        personName: null,
        sinceLocalDate: '2026-11-25',
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      });

      const remoteGz = gzipSync(strToU8(JSON.stringify(remoteSnapshot)));
      const fetchMock = vi.fn<typeof fetch>();
      // listAppDataFiles
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            files: [{ id: 'backup-1', name: 'roi-backup.json.gz' }],
          }),
          { status: 200 },
        ),
      );
      // downloadAppDataBytes
      fetchMock.mockResolvedValueOnce(new Response(remoteGz, { status: 200 }));

      const stateStore = makeMemoryStateStore(false);
      const deps: DriveSyncDeps = {
        now: () => NOW,
        fetchImpl: fetchMock,
        auth: {
          getTokens: async () => ({ accessToken: 'tok' }),
          clearCachedAccessToken: async () => null,
        },
        isDriveConnected: async () => true,
        stateStore,
        voiceStore: makeMemoryVoiceStore(),
        trackEvent: vi.fn(),
      };

      const result = await runDriveSync(db, deps);
      expect(result.status).toBe('needs_restore_preview');
      if (result.status === 'needs_restore_preview') {
        expect(result.preview.counts.prayers).toBe(1);
        expect(result.preview.fileId).toBe('backup-1');
      }
      // Must NOT have uploaded/overwritten remote backup or marked initial sync done
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(stateStore.getDriveInitialSyncDone()).toBe(false);
    } finally {
      sqlite.close();
    }
  });

  it('runs pull -> mergeBackupSnapshots -> apply -> audio upload -> push when initial sync is done', async () => {
    const { sqlite, db } = openTestDb();
    try {
      await db.insert(schema.memVerses).values({
        id: 'mv-local',
        createdAt: NOW - 5_000,
        updatedAt: NOW - 5_000,
        deletedAt: null,
        verseId: 'v-1',
        fsrs: null,
        fsrsModel: null,
        ref: 'يوحنا ٣: ١٦',
        text: 'لأنه هكذا أحب الله العالم',
        textFemale: null,
        category: 'محبة',
        source: 'library',
        manualMemorized: false,
        recordingsJson: JSON.stringify([
          {
            id: 'rec-local',
            uri: 'file:///local/memorize_voices/mv-local_1.m4a',
            durationSec: 12,
            recordedAt: NOW - 5_000,
          },
        ]),
      });

      const remoteSnapshot = makeEmptySnapshot(NOW - 10_000);
      remoteSnapshot.tables.gratitudeLines.push({
        id: 'g-remote',
        createdAt: NOW - 10_000,
        updatedAt: NOW - 10_000,
        deletedAt: null,
        localDate: '2026-11-26',
        body: 'نشكر ربنا على السلام',
      });
      const remoteGz = gzipSync(strToU8(JSON.stringify(remoteSnapshot)));

      const fetchMock = vi.fn<typeof fetch>();
      // 1. listAppDataFiles
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            files: [{ id: 'backup-1', name: 'roi-backup.json.gz' }],
          }),
          { status: 200 },
        ),
      );
      // 2. download roi-backup.json.gz
      fetchMock.mockResolvedValueOnce(new Response(remoteGz, { status: 200 }));
      // 3. upload missing rec-local.m4a
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'aud-1', name: 'rec-local.m4a' }), {
          status: 200,
        }),
      );
      // 4. PATCH roi-backup.json.gz
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 'backup-1', name: 'roi-backup.json.gz' }),
          { status: 200 },
        ),
      );

      const voiceStore = makeMemoryVoiceStore({
        'mv-local_1.m4a': new Uint8Array([0xaa, 0xbb, 0xcc]),
      });
      const stateStore = makeMemoryStateStore(true);
      const trackEvent = vi.fn();

      const result = await runDriveSync(db, {
        now: () => NOW,
        fetchImpl: fetchMock,
        auth: {
          getTokens: async () => ({ accessToken: 'tok' }),
          clearCachedAccessToken: async () => null,
        },
        isDriveConnected: async () => true,
        stateStore,
        voiceStore,
        trackEvent,
      });

      expect(result.status).toBe('synced');
      if (result.status === 'synced') {
        expect(result.counts.verses).toBe(1);
        expect(result.counts.gratitudeLines).toBe(1);
        expect(result.counts.recordings).toBe(1);
        expect(result.uploadedAudioCount).toBe(1);
        expect(result.downloadedAudioCount).toBe(0);
      }

      // Remote gratitude line merged into local SQLite
      const localGratitude = db.select().from(schema.gratitudeLines).all();
      expect(localGratitude).toHaveLength(1);
      expect(localGratitude[0]?.id).toBe('g-remote');

      // Verify pushed gzipped snapshot contains both local verse and remote gratitude
      const pushedBody = fetchMock.mock.calls[3]?.[1]?.body as Uint8Array;
      const pushedSnapshot = JSON.parse(
        strFromU8(gunzipSync(pushedBody)),
      ) as BackupSnapshotV1;
      expect(pushedSnapshot.tables.memVerses).toHaveLength(1);
      expect(pushedSnapshot.tables.gratitudeLines).toHaveLength(1);
      expect(stateStore.getLastSyncAt()).toBe(NOW);
      expect(trackEvent).toHaveBeenCalledWith('drive_sync_completed');
    } finally {
      sqlite.close();
    }
  });

  it('restoreFromDriveBackup merges remote snapshot with onboarding items and downloads missing .m4a files', async () => {
    const { sqlite, db } = openTestDb();
    try {
      // Local onboarding first-win prayer
      await db.insert(schema.prayers).values({
        id: 'p-onboarding',
        createdAt: NOW - 1_000,
        updatedAt: NOW - 1_000,
        deletedAt: null,
        body: 'أول صلاة في الترحيب',
        personId: null,
        personName: null,
        sinceLocalDate: '2026-11-26',
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      });

      const remoteSnapshot = makeEmptySnapshot(NOW - 50_000);
      remoteSnapshot.tables.memVerses.push({
        id: 'mv-remote',
        createdAt: NOW - 50_000,
        updatedAt: NOW - 50_000,
        deletedAt: null,
        verseId: 'v-2',
        fsrs: null,
        fsrsModel: null,
        ref: 'مزمور ٢٣: ١',
        text: 'الرب راعي',
        textFemale: null,
        category: 'ثقة',
        source: 'library',
        manualMemorized: true,
        recordings: [
          {
            id: 'rec-remote',
            filename: 'mv-remote_1.m4a',
            durationSec: 15,
            recordedAt: NOW - 50_000,
          },
        ],
      });
      const remoteGz = gzipSync(strToU8(JSON.stringify(remoteSnapshot)));

      const fetchMock = vi.fn<typeof fetch>();
      // 1. inspectRemoteDriveBackup -> list
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            files: [
              { id: 'backup-1', name: 'roi-backup.json.gz' },
              { id: 'aud-remote', name: 'rec-remote.m4a' },
            ],
          }),
          { status: 200 },
        ),
      );
      // 2. inspectRemoteDriveBackup -> download backup
      fetchMock.mockResolvedValueOnce(new Response(remoteGz, { status: 200 }));
      // 3. restoreFromDriveBackup -> list files
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            files: [
              { id: 'backup-1', name: 'roi-backup.json.gz' },
              { id: 'aud-remote', name: 'rec-remote.m4a' },
            ],
          }),
          { status: 200 },
        ),
      );
      // 4. restoreFromDriveBackup -> re-download the current remote backup (not the stale preview)
      fetchMock.mockResolvedValueOnce(new Response(remoteGz, { status: 200 }));
      // 5. restoreFromDriveBackup -> download rec-remote.m4a
      fetchMock.mockResolvedValueOnce(
        new Response(new Uint8Array([10, 20, 30]), { status: 200 }),
      );
      // 6. restoreFromDriveBackup -> PATCH merged roi-backup.json.gz
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 'backup-1', name: 'roi-backup.json.gz' }),
          { status: 200 },
        ),
      );

      const voiceStore = makeMemoryVoiceStore();
      const stateStore = makeMemoryStateStore(false);
      const deps: DriveSyncDeps = {
        now: () => NOW,
        fetchImpl: fetchMock,
        auth: {
          getTokens: async () => ({ accessToken: 'tok' }),
          clearCachedAccessToken: async () => null,
        },
        isDriveConnected: async () => true,
        stateStore,
        voiceStore,
        trackEvent: vi.fn(),
      };

      const preview = await inspectRemoteDriveBackup(deps);
      expect(preview).not.toBeNull();
      const restored = await restoreFromDriveBackup(db, preview!, deps);

      expect(restored.counts.prayers).toBe(1);
      expect(restored.counts.verses).toBe(1);
      expect(restored.counts.recordings).toBe(1);
      expect(restored.downloadedAudioCount).toBe(1);
      expect(Array.from(voiceStore.files.get('mv-remote_1.m4a') ?? [])).toEqual([
        10, 20, 30,
      ]);
      expect(db.select().from(schema.prayers).all()).toHaveLength(1);
      expect(db.select().from(schema.memVerses).all()).toHaveLength(1);
      expect(stateStore.getDriveInitialSyncDone()).toBe(true);
    } finally {
      sqlite.close();
    }
  });
});
