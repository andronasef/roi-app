import {
  SAFE_RECORDING_FILENAME_RE,
  backupSnapshotV1Schema,
  countBackupItems,
  mergeBackupSnapshots,
  type BackupItemCounts,
  type BackupSnapshotV1,
} from '@roi/shared';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';

import type { AllowedEvent } from '../../constants/telemetry';
import type { SyncDatabase } from '../db/events';
import {
  applyMergedBackupSnapshot,
  exportLocalBackupSnapshot,
  listLocalRecordingFiles,
} from './backup-snapshot';
import {
  downloadAppDataBytes,
  listAppDataFiles,
  uploadAppDataFile,
  type DriveAppDataFile,
  type DriveAuthProvider,
} from './drive-client';

export const DRIVE_BACKUP_FILENAME = 'roi-backup.json.gz';

export interface DriveBackupPreview {
  source: 'drive';
  fileId: string;
  exportedAt: number;
  counts: BackupItemCounts;
  snapshot: BackupSnapshotV1;
}

export type DriveSyncResult =
  | { status: 'skipped_unauthenticated' }
  | { status: 'needs_restore_preview'; preview: DriveBackupPreview }
  | {
      status: 'synced';
      counts: BackupItemCounts;
      syncedAt: number;
      uploadedAudioCount: number;
      downloadedAudioCount: number;
    };

export interface DriveRestoreResult {
  counts: BackupItemCounts;
  syncedAt: number;
  downloadedAudioCount: number;
}

export interface VoiceFileStore {
  resolveUri: (filename: string) => string;
  exists: (filename: string) => Promise<boolean>;
  read: (filename: string) => Promise<Uint8Array>;
  write: (filename: string, bytes: Uint8Array) => Promise<void>;
}

export interface DriveSyncStateStore {
  getDriveInitialSyncDone: () => Promise<boolean> | boolean;
  setDriveInitialSyncDone: (done: boolean) => Promise<void> | void;
  setDriveLastSyncAt: (timestampMs: number | null) => Promise<void> | void;
}

export interface DriveSyncDeps {
  now?: () => number;
  fetchImpl?: typeof fetch;
  auth?: DriveAuthProvider;
  isDriveConnected?: () => Promise<boolean>;
  stateStore?: DriveSyncStateStore;
  voiceStore?: VoiceFileStore;
  trackEvent?: (name: AllowedEvent) => void;
}

export const defaultVoiceStore: VoiceFileStore = {
  resolveUri: (filename: string) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { File } = require('expo-file-system') as typeof import('expo-file-system');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ensureVoicesDirectory } = require('../memorize/audio') as typeof import('../memorize/audio');
    return new File(ensureVoicesDirectory(), filename).uri;
  },
  exists: async (filename: string) => {
    const { File } = await import('expo-file-system');
    const { ensureVoicesDirectory } = await import('../memorize/audio');
    return new File(ensureVoicesDirectory(), filename).exists;
  },
  read: async (filename: string) => {
    const { File } = await import('expo-file-system');
    const { ensureVoicesDirectory } = await import('../memorize/audio');
    return new File(ensureVoicesDirectory(), filename).bytes();
  },
  write: async (filename: string, bytes: Uint8Array) => {
    const { File } = await import('expo-file-system');
    const { ensureVoicesDirectory } = await import('../memorize/audio');
    const file = new File(ensureVoicesDirectory(), filename);
    if (!file.exists) {
      file.create();
    }
    await file.write(bytes);
  },
};

const defaultStateStore: DriveSyncStateStore = {
  getDriveInitialSyncDone: async () => {
    const { getDriveInitialSyncDone } = await import('../../services/storage');
    return getDriveInitialSyncDone();
  },
  setDriveInitialSyncDone: async (done: boolean) => {
    const { setDriveInitialSyncDone } = await import('../../services/storage');
    setDriveInitialSyncDone(done);
  },
  setDriveLastSyncAt: async (timestampMs: number | null) => {
    const { setDriveLastSyncAt } = await import('../../services/storage');
    setDriveLastSyncAt(timestampMs);
  },
};

async function defaultIsDriveConnected(): Promise<boolean> {
  const { getGoogleAccountStatus } = await import('../google/auth');
  const status = await getGoogleAccountStatus();
  return status.signedIn && status.hasDriveScope;
}

async function defaultTrackEvent(name: AllowedEvent): Promise<void> {
  const { track } = await import('../../services/telemetry');
  track(name);
}

export function compressBackupSnapshot(snapshot: BackupSnapshotV1): Uint8Array {
  return gzipSync(strToU8(JSON.stringify(snapshot)), { level: 6 });
}

export function decompressBackupSnapshot(bytes: Uint8Array): BackupSnapshotV1 {
  const json = strFromU8(gunzipSync(bytes));
  const raw: unknown = JSON.parse(json);
  const parsed = backupSnapshotV1Schema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid Drive backup snapshot: ${parsed.error.message}`);
  }
  return parsed.data;
}

// Drive allows same-name files; pick the newest so every device converges on one file.
function findBackupFile(files: DriveAppDataFile[]): DriveAppDataFile | undefined {
  return files
    .filter((f) => f.name === DRIVE_BACKUP_FILENAME)
    .sort((a, b) => (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? ''))[0];
}

function remoteAudioFileName(recordingId: string): string | null {
  const candidate = `${recordingId}.m4a`;
  return SAFE_RECORDING_FILENAME_RE.test(candidate) ? candidate : null;
}

async function downloadBackupPreviewFromFile(
  remoteFile: DriveAppDataFile,
  deps?: DriveSyncDeps,
): Promise<DriveBackupPreview> {
  const bytes = await downloadAppDataBytes(
    remoteFile.id,
    deps?.auth,
    deps?.fetchImpl,
  );
  const snapshot = decompressBackupSnapshot(bytes);
  return {
    source: 'drive',
    fileId: remoteFile.id,
    exportedAt: snapshot.exportedAt,
    counts: countBackupItems(snapshot),
    snapshot,
  };
}

/**
 * Inspect `roi-backup.json.gz` in the user's hidden `appDataFolder` without modifying local data.
 * Returns `null` when no remote backup exists yet.
 */
export async function inspectRemoteDriveBackup(
  deps?: DriveSyncDeps,
): Promise<DriveBackupPreview | null> {
  const files = await listAppDataFiles(deps?.auth, deps?.fetchImpl);
  const remoteFile = findBackupFile(files);
  if (!remoteFile) {
    return null;
  }
  return downloadBackupPreviewFromFile(remoteFile, deps);
}

/**
 * Run pull -> mergeBackupSnapshots() -> push on app open/foreground or manual sync.
 * Enforces the SYNC-03 empty/uninitialized device guard: if a remote backup exists and
 * `drive_initial_sync_done` is false, returns `needs_restore_preview` without overwriting remote.
 */
export function runDriveSync(
  db: SyncDatabase,
  deps?: DriveSyncDeps,
): Promise<DriveSyncResult> {
  // One run at a time across every caller (foreground, settings, background task): concurrent
  // runs would each POST a new backup file and overwrite each other's merge.
  inflight ??= doRunDriveSync(db, deps).finally(() => {
    inflight = null;
  });
  return inflight;
}

let inflight: Promise<DriveSyncResult> | null = null;

async function doRunDriveSync(
  db: SyncDatabase,
  deps?: DriveSyncDeps,
): Promise<DriveSyncResult> {
  const isConnected = deps?.isDriveConnected ?? defaultIsDriveConnected;
  if (!(await isConnected())) {
    return { status: 'skipped_unauthenticated' };
  }

  const now = deps?.now?.() ?? Date.now();
  const stateStore = deps?.stateStore ?? defaultStateStore;
  const voiceStore = deps?.voiceStore ?? defaultVoiceStore;
  const trackEvent = deps?.trackEvent ?? defaultTrackEvent;

  const files = await listAppDataFiles(deps?.auth, deps?.fetchImpl);
  const remoteFile = findBackupFile(files);

  if (remoteFile && !(await stateStore.getDriveInitialSyncDone())) {
    const preview = await downloadBackupPreviewFromFile(remoteFile, deps);
    return { status: 'needs_restore_preview', preview };
  }

  const localSnapshot = await exportLocalBackupSnapshot(db, now);
  let mergedSnapshot: BackupSnapshotV1;

  if (remoteFile) {
    const remoteBytes = await downloadAppDataBytes(
      remoteFile.id,
      deps?.auth,
      deps?.fetchImpl,
    );
    const remoteSnapshot = decompressBackupSnapshot(remoteBytes);
    mergedSnapshot = mergeBackupSnapshots(localSnapshot, remoteSnapshot, now);
    await applyMergedBackupSnapshot(db, mergedSnapshot, voiceStore.resolveUri);
  } else {
    mergedSnapshot = localSnapshot;
  }

  const remoteByName = new Map(files.map((file) => [file.name, file]));
  let uploadedAudioCount = 0;
  let downloadedAudioCount = 0;

  for (const rec of listLocalRecordingFiles(mergedSnapshot)) {
    const audioName = remoteAudioFileName(rec.id);
    if (!audioName) {
      continue;
    }
    // One bad recording must not stop the text backup; the next sync retries it.
    try {
      const remoteAudio = remoteByName.get(audioName);
      const hasLocal = await voiceStore.exists(rec.filename);

      if (!remoteAudio && hasLocal) {
        const bytes = await voiceStore.read(rec.filename);
        await uploadAppDataFile(
          { name: audioName, bytes, mimeType: 'audio/mp4' },
          deps?.auth,
          deps?.fetchImpl,
        );
        uploadedAudioCount += 1;
      } else if (remoteAudio && !hasLocal) {
        const bytes = await downloadAppDataBytes(
          remoteAudio.id,
          deps?.auth,
          deps?.fetchImpl,
        );
        await voiceStore.write(rec.filename, bytes);
        downloadedAudioCount += 1;
      }
    } catch {
      continue;
    }
  }

  const compressed = compressBackupSnapshot(mergedSnapshot);
  await uploadAppDataFile(
    {
      name: DRIVE_BACKUP_FILENAME,
      bytes: compressed,
      mimeType: 'application/gzip',
      existingFileId: remoteFile?.id,
    },
    deps?.auth,
    deps?.fetchImpl,
  );

  await stateStore.setDriveInitialSyncDone(true);
  await stateStore.setDriveLastSyncAt(now);
  await trackEvent('drive_sync_completed');

  return {
    status: 'synced',
    counts: countBackupItems(mergedSnapshot),
    syncedAt: now,
    uploadedAudioCount,
    downloadedAudioCount,
  };
}

/**
 * Merge a previewed remote Drive backup into local SQLite (preserving onboarding/local items),
 * download missing `.m4a` recitation files, and push the merged snapshot back to Drive.
 */
export async function restoreFromDriveBackup(
  db: SyncDatabase,
  preview: DriveBackupPreview,
  deps?: DriveSyncDeps,
): Promise<DriveRestoreResult> {
  const now = deps?.now?.() ?? Date.now();
  const stateStore = deps?.stateStore ?? defaultStateStore;
  const voiceStore = deps?.voiceStore ?? defaultVoiceStore;
  const trackEvent = deps?.trackEvent ?? defaultTrackEvent;

  // The preview may be minutes old; re-read the remote file so rows another device uploaded
  // meanwhile are merged instead of overwritten. The preview is only a fallback.
  const files = await listAppDataFiles(deps?.auth, deps?.fetchImpl);
  const remoteFile = findBackupFile(files);
  const remoteSnapshot = remoteFile
    ? decompressBackupSnapshot(
        await downloadAppDataBytes(remoteFile.id, deps?.auth, deps?.fetchImpl),
      )
    : preview.snapshot;

  const localSnapshot = await exportLocalBackupSnapshot(db, now);
  const mergedSnapshot = mergeBackupSnapshots(localSnapshot, remoteSnapshot, now);
  await applyMergedBackupSnapshot(db, mergedSnapshot, voiceStore.resolveUri);

  const remoteByName = new Map(files.map((file) => [file.name, file]));
  let downloadedAudioCount = 0;

  for (const rec of listLocalRecordingFiles(mergedSnapshot)) {
    const audioName = remoteAudioFileName(rec.id);
    if (!audioName) {
      continue;
    }
    try {
      const remoteAudio = remoteByName.get(audioName);
      if (remoteAudio && !(await voiceStore.exists(rec.filename))) {
        const bytes = await downloadAppDataBytes(
          remoteAudio.id,
          deps?.auth,
          deps?.fetchImpl,
        );
        await voiceStore.write(rec.filename, bytes);
        downloadedAudioCount += 1;
      }
    } catch {
      continue;
    }
  }

  const compressed = compressBackupSnapshot(mergedSnapshot);
  await uploadAppDataFile(
    {
      name: DRIVE_BACKUP_FILENAME,
      bytes: compressed,
      mimeType: 'application/gzip',
      existingFileId: remoteFile?.id ?? preview.fileId,
    },
    deps?.auth,
    deps?.fetchImpl,
  );

  await stateStore.setDriveInitialSyncDone(true);
  await stateStore.setDriveLastSyncAt(now);
  await trackEvent('drive_sync_completed');

  return {
    counts: countBackupItems(mergedSnapshot),
    syncedAt: now,
    downloadedAudioCount,
  };
}
