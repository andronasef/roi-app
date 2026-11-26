import {
  SAFE_RECORDING_FILENAME_RE,
  backupSnapshotV1Schema,
  countBackupItems,
  mergeBackupSnapshots,
  type BackupItemCounts,
  type BackupSnapshotV1,
} from '@roi/shared';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';

import type { AllowedEvent } from '../../constants/telemetry';
import type { SyncDatabase } from '../db/events';
import {
  applyMergedBackupSnapshot,
  exportLocalBackupSnapshot,
  listLocalRecordingFiles,
} from './backup-snapshot';
import { defaultVoiceStore, type VoiceFileStore } from './drive-sync';

export const ZIP_BACKUP_JSON_ENTRY = 'backup.json';

/** Copywriting Contract (07-UI-SPEC): invalid `.zip` import error. */
export const INVALID_ZIP_MESSAGE =
  'الملف ده مش نسخة احتياطية صالحة لروعي — تأكد إنك اخترت ملف .zip متصدر من التطبيق.';

/** Reject any single archive entry larger than this (zip-bomb guard). */
const MAX_ENTRY_BYTES = 100 * 1024 * 1024;

export interface ParsedZipBackup {
  source: 'zip';
  exportedAt: number;
  counts: BackupItemCounts;
  snapshot: BackupSnapshotV1;
  /** Safe `<name>.m4a` filename -> audio bytes. */
  audio: Map<string, Uint8Array>;
}

export interface ZipDeps {
  voiceStore?: VoiceFileStore;
  trackEvent?: (name: AllowedEvent) => void | Promise<void>;
}

/** Pack `backup.json` plus flat `<filename>.m4a` entries into a `.zip`. */
export function buildZipArchiveBytes(
  snapshot: BackupSnapshotV1,
  audio: ReadonlyMap<string, Uint8Array>,
): Uint8Array {
  const entries: Zippable = {
    [ZIP_BACKUP_JSON_ENTRY]: strToU8(JSON.stringify(snapshot)),
  };
  for (const [filename, bytes] of audio) {
    // AAC is already compressed: store, don't deflate.
    entries[filename] = [bytes, { level: 0 }];
  }
  return zipSync(entries, { level: 6 });
}

/**
 * Parse and validate an untrusted `.zip`. Throws on corrupt archives, an invalid `backup.json`,
 * or any entry other than `backup.json` / `<safe-name>.m4a` (path traversal, nested paths, ...).
 * Pure: never touches disk.
 */
export function parseZipBackupBytes(bytes: Uint8Array): ParsedZipBackup {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.originalSize <= MAX_ENTRY_BYTES });
  } catch {
    throw new Error(INVALID_ZIP_MESSAGE);
  }

  const audio = new Map<string, Uint8Array>();
  for (const [name, data] of Object.entries(files)) {
    if (name === ZIP_BACKUP_JSON_ENTRY) {
      continue;
    }
    if (!SAFE_RECORDING_FILENAME_RE.test(name)) {
      throw new Error(INVALID_ZIP_MESSAGE);
    }
    audio.set(name, data);
  }

  const json = files[ZIP_BACKUP_JSON_ENTRY];
  if (!json) {
    throw new Error(INVALID_ZIP_MESSAGE);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(json));
  } catch {
    throw new Error(INVALID_ZIP_MESSAGE);
  }
  const parsed = backupSnapshotV1Schema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(INVALID_ZIP_MESSAGE);
  }

  return {
    source: 'zip',
    exportedAt: parsed.data.exportedAt,
    counts: countBackupItems(parsed.data),
    snapshot: parsed.data,
    audio,
  };
}

/**
 * Merge a parsed `.zip` into local SQLite (non-destructive LWW merge) and copy its
 * recordings into `memorize_voices/`. Audio is written first so DB rows never point at
 * missing files; only recordings referenced by the merged snapshot are written.
 */
export async function applyZipBackupImport(
  db: SyncDatabase,
  parsed: ParsedZipBackup,
  now = Date.now(),
  deps?: ZipDeps,
): Promise<{ counts: BackupItemCounts; writtenAudioCount: number }> {
  const voiceStore = deps?.voiceStore ?? defaultVoiceStore;

  const local = await exportLocalBackupSnapshot(db, now);
  const merged = mergeBackupSnapshots(local, parsed.snapshot, now);

  let writtenAudioCount = 0;
  for (const rec of listLocalRecordingFiles(merged)) {
    const bytes = parsed.audio.get(rec.filename);
    if (!bytes || (await voiceStore.exists(rec.filename))) {
      continue;
    }
    await voiceStore.write(rec.filename, bytes);
    writtenAudioCount += 1;
  }

  await applyMergedBackupSnapshot(db, merged, voiceStore.resolveUri);
  return { counts: countBackupItems(merged), writtenAudioCount };
}

/** Build the `.zip` from local data, write it to the cache dir and open the OS share sheet. */
export async function exportZipBackup(
  db: SyncDatabase,
  now = Date.now(),
  deps?: ZipDeps,
): Promise<{ uri: string }> {
  const voiceStore = deps?.voiceStore ?? defaultVoiceStore;
  const snapshot = await exportLocalBackupSnapshot(db, now);

  const audio = new Map<string, Uint8Array>();
  for (const rec of listLocalRecordingFiles(snapshot)) {
    if (await voiceStore.exists(rec.filename)) {
      audio.set(rec.filename, await voiceStore.read(rec.filename));
    }
  }

  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');
  const date = new Date(now).toISOString().slice(0, 10);
  const file = new File(Paths.cache, `roi-backup-${date}.zip`);
  if (file.exists) {
    file.delete();
  }
  file.create();
  file.write(buildZipArchiveBytes(snapshot, audio));

  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/zip',
      UTI: 'public.zip-archive',
    });
  } finally {
    // Don't leave a plaintext copy of personal data in the cache directory.
    try {
      file.delete();
    } catch {
      // best-effort cleanup
    }
  }

  if (deps?.trackEvent) {
    await deps.trackEvent('zip_backup_exported');
  } else {
    const { track } = await import('../../services/telemetry');
    track('zip_backup_exported');
  }
  return { uri: file.uri };
}

/**
 * Open the OS document picker and parse the chosen archive.
 * Returns `null` if the user cancelled; throws `Error(INVALID_ZIP_MESSAGE)` on a bad file.
 */
export async function pickAndPreviewZipBackup(): Promise<ParsedZipBackup | null> {
  const DocumentPicker = await import('expo-document-picker');
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', '*/*'],
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) {
    return null;
  }

  let bytes: Uint8Array;
  try {
    const { File } = await import('expo-file-system');
    const picked = new File(asset.uri);
    try {
      bytes = await picked.bytes();
    } finally {
      // The picker copied the archive into the cache; remove it once read.
      try {
        picked.delete();
      } catch {
        // best-effort cleanup
      }
    }
  } catch {
    throw new Error(INVALID_ZIP_MESSAGE);
  }
  return parseZipBackupBytes(bytes);
}
