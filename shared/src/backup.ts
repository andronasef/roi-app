import { z } from 'zod';
import { mergeRecords } from './merge';
import { syncRowSchema } from './schemas';

/**
 * 2 = adds reading plans. Bumped so a 1.0.x app (which strips unknown tables and
 * would re-upload the merged file without them) refuses the newer backup instead
 * of erasing reading plans. Version 1 files are still read.
 */
export const BACKUP_SCHEMA_VERSION = 2 as const;

/** Safe portable `.m4a` filename pattern (no path separators or traversal). */
export const SAFE_RECORDING_FILENAME_RE = /^[a-zA-Z0-9_-]+\.m4a$/;

const epochMsSchema = z.number().int().nonnegative();

export const portableRecordingSchema = z.object({
  id: z.string().min(1).max(128),
  filename: z.string().regex(SAFE_RECORDING_FILENAME_RE),
  durationSec: z.number().nonnegative(),
  recordedAt: epochMsSchema,
});

export type PortableRecording = z.infer<typeof portableRecordingSchema>;

export const backupSettingRowSchema = syncRowSchema.extend({
  value: z.string(),
});

export const backupIntercessionPersonRowSchema = syncRowSchema.extend({
  name: z.string(),
  note: z.string().nullable(),
});

export const backupPrayerRowSchema = syncRowSchema.extend({
  body: z.string(),
  personId: z.string().nullable(),
  personName: z.string().nullable(),
  sinceLocalDate: z.string().nullable(),
  pinnedAt: epochMsSchema.nullable(),
  answeredAt: epochMsSchema.nullable(),
  outcome: z.string().nullable(),
});

export const backupPrayerEventRowSchema = syncRowSchema.extend({
  prayerId: z.string(),
  prayedAt: epochMsSchema,
  localDate: z.string(),
  note: z.string().nullable(),
});

export const backupMemVerseRowSchema = syncRowSchema.extend({
  verseId: z.string(),
  fsrs: z.string().nullable(),
  fsrsModel: z.string().nullable(),
  ref: z.string().nullable(),
  text: z.string().nullable(),
  textFemale: z.string().nullable(),
  category: z.string().nullable(),
  source: z.enum(['library', 'custom']),
  manualMemorized: z.boolean(),
  recordings: z.array(portableRecordingSchema),
});

export const backupReviewEventRowSchema = syncRowSchema.extend({
  memVerseId: z.string(),
  rating: z.number().int(),
  reviewedAt: epochMsSchema,
  localDate: z.string(),
});

export const backupGratitudeLineRowSchema = syncRowSchema.extend({
  localDate: z.string(),
  body: z.string(),
});

export const backupVerseAssignmentRowSchema = syncRowSchema.extend({
  periodType: z.enum(['daily', 'weekly', 'monthly']),
  periodKey: z.string(),
  verseId: z.string(),
  ref: z.string(),
  text: z.string(),
  textFemale: z.string().nullable(),
  assignedAt: epochMsSchema,
});

export const backupFavoriteRowSchema = syncRowSchema.extend({
  itemKind: z.enum(['verse', 'name_of_god', 'blessing']),
  itemSource: z.enum(['public', 'personal']),
  itemId: z.string(),
});

export const backupPersonalItemRowSchema = syncRowSchema.extend({
  kind: z.enum(['verse', 'name_of_god', 'blessing']),
  title: z.string(),
  text: z.string(),
  verseRef: z.string().nullable(),
});

export const backupReadingPlanRowSchema = syncRowSchema.extend({
  booksJson: z.string(),
  days: z.number().int(),
  startDate: z.string(),
  failedAt: epochMsSchema.nullable(),
});

export const backupReadingMarkRowSchema = syncRowSchema.extend({
  planId: z.string(),
  book: z.number().int(),
  chapter: z.number().int(),
  readAt: epochMsSchema,
});

export type BackupSettingRow = z.infer<typeof backupSettingRowSchema>;
export type BackupIntercessionPersonRow = z.infer<typeof backupIntercessionPersonRowSchema>;
export type BackupPrayerRow = z.infer<typeof backupPrayerRowSchema>;
export type BackupPrayerEventRow = z.infer<typeof backupPrayerEventRowSchema>;
export type BackupMemVerseRow = z.infer<typeof backupMemVerseRowSchema>;
export type BackupReviewEventRow = z.infer<typeof backupReviewEventRowSchema>;
export type BackupGratitudeLineRow = z.infer<typeof backupGratitudeLineRowSchema>;
export type BackupVerseAssignmentRow = z.infer<typeof backupVerseAssignmentRowSchema>;
export type BackupFavoriteRow = z.infer<typeof backupFavoriteRowSchema>;
export type BackupPersonalItemRow = z.infer<typeof backupPersonalItemRowSchema>;
export type BackupReadingPlanRow = z.infer<typeof backupReadingPlanRowSchema>;
export type BackupReadingMarkRow = z.infer<typeof backupReadingMarkRowSchema>;

export const backupSnapshotV1Schema = z.object({
  version: z.union([z.literal(1), z.literal(BACKUP_SCHEMA_VERSION)]),
  exportedAt: epochMsSchema,
  tables: z.object({
    settings: z.array(backupSettingRowSchema),
    intercessionPeople: z.array(backupIntercessionPersonRowSchema),
    prayers: z.array(backupPrayerRowSchema),
    prayerEvents: z.array(backupPrayerEventRowSchema),
    memVerses: z.array(backupMemVerseRowSchema),
    reviewEvents: z.array(backupReviewEventRowSchema),
    gratitudeLines: z.array(backupGratitudeLineRowSchema),
    verseAssignments: z.array(backupVerseAssignmentRowSchema),
    favorites: z.array(backupFavoriteRowSchema),
    personalItems: z.array(backupPersonalItemRowSchema),
    // Added with the reading plan (app 1.1.0). Optional on input so backups made
    // by older app versions (without these tables) still parse.
    readingPlans: z.array(backupReadingPlanRowSchema).default([]),
    readingMarks: z.array(backupReadingMarkRowSchema).default([]),
  }),
});

export type BackupSnapshotV1 = z.infer<typeof backupSnapshotV1Schema>;

export interface BackupItemCounts {
  verses: number;
  prayers: number;
  gratitudeLines: number;
  recordings: number;
  readingPlans: number;
}

/** Count live (non-tombstoned) user items and unique live recitation recordings in a snapshot. */
export function countBackupItems(snapshot: BackupSnapshotV1): BackupItemCounts {
  const liveVerses = snapshot.tables.memVerses.filter((row) => row.deletedAt === null);
  const recordingIds = new Set<string>();
  for (const verse of liveVerses) {
    for (const rec of verse.recordings) {
      recordingIds.add(rec.id);
    }
  }

  return {
    verses: liveVerses.length,
    prayers: snapshot.tables.prayers.filter((row) => row.deletedAt === null).length,
    gratitudeLines: snapshot.tables.gratitudeLines.filter((row) => row.deletedAt === null).length,
    recordings: recordingIds.size,
    readingPlans: snapshot.tables.readingPlans.filter((row) => row.deletedAt === null).length,
  };
}

/** Merge two BackupSnapshotV1 payloads using per-record LWW + tombstone tie-breaks across all 12 user tables. */
export function mergeBackupSnapshots(
  local: BackupSnapshotV1,
  remote: BackupSnapshotV1,
  now: number,
): BackupSnapshotV1 {
  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: now,
    tables: {
      settings: mergeRecords(local.tables.settings, remote.tables.settings, now),
      intercessionPeople: mergeRecords(
        local.tables.intercessionPeople,
        remote.tables.intercessionPeople,
        now,
      ),
      prayers: mergeRecords(local.tables.prayers, remote.tables.prayers, now),
      prayerEvents: mergeRecords(local.tables.prayerEvents, remote.tables.prayerEvents, now),
      memVerses: mergeRecords(local.tables.memVerses, remote.tables.memVerses, now),
      reviewEvents: mergeRecords(local.tables.reviewEvents, remote.tables.reviewEvents, now),
      gratitudeLines: mergeRecords(
        local.tables.gratitudeLines,
        remote.tables.gratitudeLines,
        now,
      ),
      verseAssignments: mergeRecords(
        local.tables.verseAssignments,
        remote.tables.verseAssignments,
        now,
      ),
      favorites: mergeRecords(local.tables.favorites, remote.tables.favorites, now),
      personalItems: mergeRecords(local.tables.personalItems, remote.tables.personalItems, now),
      readingPlans: mergeRecords(local.tables.readingPlans, remote.tables.readingPlans, now),
      readingMarks: mergeRecords(local.tables.readingMarks, remote.tables.readingMarks, now),
    },
  };
}
