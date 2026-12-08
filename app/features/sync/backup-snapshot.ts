import {
  BACKUP_SCHEMA_VERSION,
  SAFE_RECORDING_FILENAME_RE,
  backupSnapshotV1Schema,
  type BackupSnapshotV1,
  type PortableRecording,
} from '@roi/shared';
import { and, count, isNull, notInArray } from 'drizzle-orm';

import { SETTINGS_KEYS } from '../../constants/app';
import type { SyncDatabase } from '../db/events';
import {
  favorites,
  gratitudeLines,
  intercessionPeople,
  memVerses,
  personalItems,
  prayerEvents,
  prayers,
  readingMarks,
  readingPlans,
  reviewEvents,
  settings,
  verseAssignments,
} from '../db/schema';
import type { MemRecording } from '../memorize/models';

const DEFAULT_DEVICE_SETTINGS_KEYS: readonly string[] = [
  SETTINGS_KEYS.SPIKE_WIDGET,
  SETTINGS_KEYS.USER_PROFILE,
  SETTINGS_KEYS.HOME_TILES,
  SETTINGS_KEYS.VERSE_SEED,
];

/**
 * Extract a safe portable `.m4a` filename from a device-local URI or filename.
 * Rejects any `..` traversal segments, backslashes, or non-conforming filenames.
 */
export function sanitizeRecordingFilename(uriOrFilename: string): string | null {
  if (!uriOrFilename || uriOrFilename.includes('..') || uriOrFilename.includes('\\')) {
    return null;
  }
  const basename = uriOrFilename.split('/').pop() ?? '';
  if (!SAFE_RECORDING_FILENAME_RE.test(basename)) {
    return null;
  }
  return basename;
}

function parsePortableRecordings(recordingsJson: string | null): PortableRecording[] {
  if (!recordingsJson) {
    return [];
  }
  let raw: unknown;
  try {
    raw = JSON.parse(recordingsJson);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) {
    return [];
  }

  const recordings: PortableRecording[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const rec = item as Partial<MemRecording> & { filename?: string };
    const rawPath =
      typeof rec.uri === 'string'
        ? rec.uri
        : typeof rec.filename === 'string'
          ? rec.filename
          : '';
    const filename = sanitizeRecordingFilename(rawPath);
    if (
      !filename ||
      typeof rec.id !== 'string' ||
      rec.id.length === 0 ||
      typeof rec.durationSec !== 'number' ||
      !Number.isFinite(rec.durationSec) ||
      rec.durationSec < 0 ||
      typeof rec.recordedAt !== 'number' ||
      !Number.isInteger(rec.recordedAt) ||
      rec.recordedAt < 0
    ) {
      continue;
    }
    recordings.push({
      id: rec.id,
      filename,
      durationSec: rec.durationSec,
      recordedAt: rec.recordedAt,
    });
  }
  return recordings;
}

/**
 * Export all 12 user tables from local SQLite into a portable `BackupSnapshotV1`.
 * Excludes the device-local `SPIKE_WIDGET` row and normalizes recording URIs to filenames.
 */
export async function exportLocalBackupSnapshot(
  db: SyncDatabase,
  now = Date.now(),
): Promise<BackupSnapshotV1> {
  const settingsRows = db
    .select()
    .from(settings)
    .all()
    .filter((row) => row.id !== SETTINGS_KEYS.SPIKE_WIDGET);

  const memVerseRows = db
    .select()
    .from(memVerses)
    .all()
    .map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
      verseId: row.verseId,
      fsrs: row.fsrs,
      fsrsModel: row.fsrsModel,
      ref: row.ref,
      text: row.text,
      textFemale: row.textFemale,
      category: row.category,
      source: row.source,
      manualMemorized: row.manualMemorized,
      recordings: parsePortableRecordings(row.recordingsJson),
    }));

  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: now,
    tables: {
      settings: settingsRows,
      intercessionPeople: db.select().from(intercessionPeople).all(),
      prayers: db.select().from(prayers).all(),
      prayerEvents: db.select().from(prayerEvents).all(),
      memVerses: memVerseRows,
      reviewEvents: db.select().from(reviewEvents).all(),
      gratitudeLines: db.select().from(gratitudeLines).all(),
      verseAssignments: db.select().from(verseAssignments).all(),
      favorites: db.select().from(favorites).all(),
      personalItems: db.select().from(personalItems).all(),
      readingPlans: db.select().from(readingPlans).all(),
      readingMarks: db.select().from(readingMarks).all(),
    },
  };
}

/**
 * Validate and apply a merged `BackupSnapshotV1` to local SQLite inside a single transaction.
 * Rewrites portable recording filenames to device-local URIs via `resolveVoiceUri`.
 */
export async function applyMergedBackupSnapshot(
  db: SyncDatabase,
  snapshot: BackupSnapshotV1,
  resolveVoiceUri: (filename: string) => string,
): Promise<void> {
  const parsed = backupSnapshotV1Schema.safeParse(snapshot);
  if (!parsed.success) {
    throw new Error(`Invalid backup snapshot: ${parsed.error.message}`);
  }
  const data = parsed.data;

  db.transaction((tx) => {
    for (const row of data.tables.settings) {
      if (row.id === SETTINGS_KEYS.SPIKE_WIDGET) {
        continue;
      }
      tx.insert(settings)
        .values(row)
        .onConflictDoUpdate({
          target: settings.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            value: row.value,
          },
        })
        .run();
    }

    for (const row of data.tables.intercessionPeople) {
      tx.insert(intercessionPeople)
        .values(row)
        .onConflictDoUpdate({
          target: intercessionPeople.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            name: row.name,
            note: row.note,
          },
        })
        .run();
    }

    for (const row of data.tables.prayers) {
      tx.insert(prayers)
        .values(row)
        .onConflictDoUpdate({
          target: prayers.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            body: row.body,
            personId: row.personId,
            personName: row.personName,
            sinceLocalDate: row.sinceLocalDate,
            pinnedAt: row.pinnedAt,
            answeredAt: row.answeredAt,
            outcome: row.outcome,
          },
        })
        .run();
    }

    for (const row of data.tables.prayerEvents) {
      tx.insert(prayerEvents)
        .values(row)
        .onConflictDoUpdate({
          target: prayerEvents.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            prayerId: row.prayerId,
            prayedAt: row.prayedAt,
            localDate: row.localDate,
            note: row.note,
          },
        })
        .run();
    }

    for (const row of data.tables.memVerses) {
      const localRecordings: MemRecording[] = row.recordings.map((rec) => {
        const safeFilename = sanitizeRecordingFilename(rec.filename);
        if (!safeFilename) {
          throw new Error(`Unsafe recording filename: ${rec.filename}`);
        }
        return {
          id: rec.id,
          uri: resolveVoiceUri(safeFilename),
          durationSec: rec.durationSec,
          recordedAt: rec.recordedAt,
        };
      });
      const recordingsJson =
        localRecordings.length > 0 ? JSON.stringify(localRecordings) : null;

      tx.insert(memVerses)
        .values({
          id: row.id,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          deletedAt: row.deletedAt,
          verseId: row.verseId,
          fsrs: row.fsrs,
          fsrsModel: row.fsrsModel,
          ref: row.ref,
          text: row.text,
          textFemale: row.textFemale,
          category: row.category,
          source: row.source,
          manualMemorized: row.manualMemorized,
          recordingsJson,
        })
        .onConflictDoUpdate({
          target: memVerses.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            verseId: row.verseId,
            fsrs: row.fsrs,
            fsrsModel: row.fsrsModel,
            ref: row.ref,
            text: row.text,
            textFemale: row.textFemale,
            category: row.category,
            source: row.source,
            manualMemorized: row.manualMemorized,
            recordingsJson,
          },
        })
        .run();
    }

    for (const row of data.tables.reviewEvents) {
      tx.insert(reviewEvents)
        .values(row)
        .onConflictDoUpdate({
          target: reviewEvents.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            memVerseId: row.memVerseId,
            rating: row.rating,
            reviewedAt: row.reviewedAt,
            localDate: row.localDate,
          },
        })
        .run();
    }

    for (const row of data.tables.gratitudeLines) {
      tx.insert(gratitudeLines)
        .values(row)
        .onConflictDoUpdate({
          target: gratitudeLines.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            localDate: row.localDate,
            body: row.body,
          },
        })
        .run();
    }

    for (const row of data.tables.verseAssignments) {
      tx.insert(verseAssignments)
        .values(row)
        .onConflictDoUpdate({
          target: verseAssignments.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            periodType: row.periodType,
            periodKey: row.periodKey,
            verseId: row.verseId,
            ref: row.ref,
            text: row.text,
            textFemale: row.textFemale,
            assignedAt: row.assignedAt,
          },
        })
        .run();
    }

    for (const row of data.tables.favorites) {
      tx.insert(favorites)
        .values(row)
        .onConflictDoUpdate({
          target: favorites.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            itemKind: row.itemKind,
            itemSource: row.itemSource,
            itemId: row.itemId,
          },
        })
        .run();
    }

    for (const row of data.tables.personalItems) {
      tx.insert(personalItems)
        .values(row)
        .onConflictDoUpdate({
          target: personalItems.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            kind: row.kind,
            title: row.title,
            text: row.text,
            verseRef: row.verseRef,
          },
        })
        .run();
    }

    for (const row of data.tables.readingPlans) {
      tx.insert(readingPlans)
        .values(row)
        .onConflictDoUpdate({
          target: readingPlans.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            booksJson: row.booksJson,
            days: row.days,
            startDate: row.startDate,
            failedAt: row.failedAt,
          },
        })
        .run();
    }

    for (const row of data.tables.readingMarks) {
      tx.insert(readingMarks)
        .values(row)
        .onConflictDoUpdate({
          target: readingMarks.id,
          set: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            deletedAt: row.deletedAt,
            planId: row.planId,
            book: row.book,
            chapter: row.chapter,
            readAt: row.readAt,
          },
        })
        .run();
    }
  });
}

/** Return unique `{ id, filename }` pairs for all live recitation recordings in a snapshot. */
export function listLocalRecordingFiles(
  snapshot: BackupSnapshotV1,
): { id: string; filename: string }[] {
  const seen = new Set<string>();
  const files: { id: string; filename: string }[] = [];

  for (const verse of snapshot.tables.memVerses) {
    if (verse.deletedAt !== null) {
      continue;
    }
    for (const rec of verse.recordings) {
      if (seen.has(rec.id)) {
        continue;
      }
      const safeFilename = sanitizeRecordingFilename(rec.filename);
      if (!safeFilename) {
        continue;
      }
      seen.add(rec.id);
      files.push({ id: rec.id, filename: safeFilename });
    }
  }

  return files;
}

/**
 * Count live user-authored records across all syncable tables (SYNC-03 empty-device guard).
 * Ignores default device bootstrap settings (`USER_PROFILE`, `HOME_TILES`, `VERSE_SEED`, `SPIKE_WIDGET`).
 */
export async function countLocalUserRecords(db: SyncDatabase): Promise<number> {
  const customSettingsCount =
    db
      .select({ value: count() })
      .from(settings)
      .where(
        and(
          isNull(settings.deletedAt),
          notInArray(settings.id, [...DEFAULT_DEVICE_SETTINGS_KEYS]),
        ),
      )
      .get()?.value ?? 0;

  const tableCounts = [
    db.select({ value: count() }).from(intercessionPeople).where(isNull(intercessionPeople.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(prayers).where(isNull(prayers.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(prayerEvents).where(isNull(prayerEvents.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(memVerses).where(isNull(memVerses.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(reviewEvents).where(isNull(reviewEvents.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(gratitudeLines).where(isNull(gratitudeLines.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(verseAssignments).where(isNull(verseAssignments.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(favorites).where(isNull(favorites.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(personalItems).where(isNull(personalItems.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(readingPlans).where(isNull(readingPlans.deletedAt)).get()?.value ?? 0,
    db.select({ value: count() }).from(readingMarks).where(isNull(readingMarks.deletedAt)).get()?.value ?? 0,
  ];

  return customSettingsCount + tableCounts.reduce((acc, n) => acc + n, 0);
}
