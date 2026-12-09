import { describe, expect, it } from 'vitest';
import {
  BACKUP_SCHEMA_VERSION,
  backupSnapshotV1Schema,
  countBackupItems,
  mergeBackupSnapshots,
  type BackupSnapshotV1,
} from '../backup';

const NOW = 1_795_552_000_000;

function makeEmptySnapshot(exportedAt = NOW): BackupSnapshotV1 {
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
      readingPlans: [],
      readingMarks: [],
    },
  };
}

function plan(id: string, updatedAt: number, deletedAt: number | null = null) {
  return {
    id,
    createdAt: NOW - 1000,
    updatedAt,
    deletedAt,
    booksJson: '[42]',
    days: 30,
    startDate: '2026-12-01',
    failedAt: null,
  };
}

function mark(planId: string, chapter: number, updatedAt: number, deletedAt: number | null = null) {
  return {
    id: `read:${planId}:42:${chapter}`,
    createdAt: NOW - 1000,
    updatedAt,
    deletedAt,
    planId,
    book: 42,
    chapter,
    readAt: updatedAt,
  };
}

describe('backupSnapshotV1Schema', () => {
  it('accepts a valid snapshot containing all 12 user tables', () => {
    const valid: BackupSnapshotV1 = {
      version: BACKUP_SCHEMA_VERSION,
      exportedAt: NOW,
      tables: {
        settings: [
          {
            id: 'user_profile',
            createdAt: NOW - 1000,
            updatedAt: NOW - 500,
            deletedAt: null,
            value: '{"name":"مريم","gender":"female"}',
          },
        ],
        intercessionPeople: [
          {
            id: 'person-1',
            createdAt: NOW - 1000,
            updatedAt: NOW - 500,
            deletedAt: null,
            name: 'مارينا',
            note: 'صديقة',
          },
        ],
        prayers: [
          {
            id: 'prayer-1',
            createdAt: NOW - 1000,
            updatedAt: NOW - 500,
            deletedAt: null,
            body: 'سلام وشفاء',
            personId: 'person-1',
            personName: 'مارينا',
            sinceLocalDate: '2026-11-20',
            pinnedAt: null,
            answeredAt: null,
            outcome: null,
          },
        ],
        prayerEvents: [
          {
            id: 'pe-1',
            createdAt: NOW - 400,
            updatedAt: NOW - 400,
            deletedAt: null,
            prayerId: 'prayer-1',
            prayedAt: NOW - 400,
            localDate: '2026-11-20',
            note: null,
          },
        ],
        memVerses: [
          {
            id: 'mv-1',
            createdAt: NOW - 1000,
            updatedAt: NOW - 300,
            deletedAt: null,
            verseId: 'verse-1',
            fsrs: '{"stability":12}',
            fsrsModel: 'FSRS-7',
            ref: 'مزمور ٢٣: ١',
            text: 'الرب راعي فلا يعوزني شيء',
            textFemale: null,
            category: 'ثقة',
            source: 'library',
            manualMemorized: false,
            recordings: [
              {
                id: 'rec-1',
                filename: 'mv-1_1795551900000.m4a',
                durationSec: 12,
                recordedAt: NOW - 300,
              },
            ],
          },
        ],
        reviewEvents: [
          {
            id: 're-1',
            createdAt: NOW - 200,
            updatedAt: NOW - 200,
            deletedAt: null,
            memVerseId: 'mv-1',
            rating: 3,
            reviewedAt: NOW - 200,
            localDate: '2026-11-26',
          },
        ],
        gratitudeLines: [
          {
            id: 'gratitude:2026-11-26',
            createdAt: NOW - 100,
            updatedAt: NOW - 100,
            deletedAt: null,
            localDate: '2026-11-26',
            body: 'أشكر الله على نعمته',
          },
        ],
        verseAssignments: [
          {
            id: 'va-1',
            createdAt: NOW - 1000,
            updatedAt: NOW - 1000,
            deletedAt: null,
            periodType: 'daily',
            periodKey: '2026-11-26',
            verseId: 'verse-1',
            ref: 'مزمور ٢٣: ١',
            text: 'الرب راعي',
            textFemale: null,
            assignedAt: NOW - 1000,
          },
        ],
        favorites: [
          {
            id: 'fav-1',
            createdAt: NOW - 500,
            updatedAt: NOW - 500,
            deletedAt: null,
            itemKind: 'verse',
            itemSource: 'public',
            itemId: 'verse-1',
          },
        ],
        personalItems: [
          {
            id: 'pi-1',
            createdAt: NOW - 500,
            updatedAt: NOW - 500,
            deletedAt: null,
            kind: 'blessing',
            title: 'بركة صباحية',
            text: 'سلام الله يحفظ قلبك',
            verseRef: null,
          },
        ],
        readingPlans: [plan('plan-1', NOW - 500)],
        readingMarks: [mark('plan-1', 3, NOW - 400)],
      },
    };

    const parsed = backupSnapshotV1Schema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('parses a backup from before reading plans with empty plan tables', () => {
    const old = makeEmptySnapshot() as { tables: Record<string, unknown> };
    delete old.tables.readingPlans;
    delete old.tables.readingMarks;
    const parsed = backupSnapshotV1Schema.parse(old);
    expect(parsed.tables.readingPlans).toEqual([]);
    expect(parsed.tables.readingMarks).toEqual([]);
  });

  it('rejects malformed version, missing sync columns, or unsafe recording filenames', () => {
    // A newer, unknown version is refused (never merged and re-uploaded without its tables).
    const badVersion = { ...makeEmptySnapshot(), version: 3 };
    expect(backupSnapshotV1Schema.safeParse(badVersion).success).toBe(false);
    // Version 1 files (before reading plans) still load.
    expect(backupSnapshotV1Schema.safeParse({ ...makeEmptySnapshot(), version: 1 }).success).toBe(true);

    const missingSyncCol = makeEmptySnapshot();
    (missingSyncCol.tables.prayers as unknown[]).push({
      id: 'p-1',
      body: 'صلاة',
      // missing createdAt / updatedAt / deletedAt
    });
    expect(backupSnapshotV1Schema.safeParse(missingSyncCol).success).toBe(false);

    const badFilename = makeEmptySnapshot();
    badFilename.tables.memVerses.push({
      id: 'mv-bad',
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
      verseId: 'v-1',
      fsrs: null,
      fsrsModel: null,
      ref: null,
      text: null,
      textFemale: null,
      category: null,
      source: 'library',
      manualMemorized: false,
      recordings: [
        {
          id: 'rec-evil',
          filename: '../../evil.m4a',
          durationSec: 5,
          recordedAt: NOW,
        },
      ],
    });
    expect(backupSnapshotV1Schema.safeParse(badFilename).success).toBe(false);
  });
});

describe('countBackupItems', () => {
  it('counts only live (deletedAt === null) records and unique live recording IDs', () => {
    const snap = makeEmptySnapshot();
    snap.tables.memVerses = [
      {
        id: 'mv-live-1',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        verseId: 'v-1',
        fsrs: null,
        fsrsModel: null,
        ref: null,
        text: null,
        textFemale: null,
        category: null,
        source: 'library',
        manualMemorized: false,
        recordings: [
          { id: 'rec-1', filename: 'rec_1.m4a', durationSec: 10, recordedAt: NOW },
          { id: 'rec-2', filename: 'rec_2.m4a', durationSec: 15, recordedAt: NOW },
        ],
      },
      {
        id: 'mv-live-2',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        verseId: 'v-2',
        fsrs: null,
        fsrsModel: null,
        ref: null,
        text: null,
        textFemale: null,
        category: null,
        source: 'custom',
        manualMemorized: true,
        recordings: [
          // duplicate ID across verses shouldn't double-count
          { id: 'rec-2', filename: 'rec_2.m4a', durationSec: 15, recordedAt: NOW },
        ],
      },
      {
        id: 'mv-deleted',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: NOW,
        verseId: 'v-3',
        fsrs: null,
        fsrsModel: null,
        ref: null,
        text: null,
        textFemale: null,
        category: null,
        source: 'library',
        manualMemorized: false,
        recordings: [
          { id: 'rec-dead', filename: 'rec_dead.m4a', durationSec: 8, recordedAt: NOW },
        ],
      },
    ];
    snap.tables.prayers = [
      {
        id: 'p-live',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        body: 'صلاة',
        personId: null,
        personName: null,
        sinceLocalDate: null,
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      },
      {
        id: 'p-dead',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: NOW,
        body: 'محذوفة',
        personId: null,
        personName: null,
        sinceLocalDate: null,
        pinnedAt: null,
        answeredAt: null,
        outcome: null,
      },
    ];
    snap.tables.gratitudeLines = [
      {
        id: 'gratitude:2026-11-25',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        localDate: '2026-11-25',
        body: 'شكر ١',
      },
      {
        id: 'gratitude:2026-11-26',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
        localDate: '2026-11-26',
        body: 'شكر ٢',
      },
      {
        id: 'gratitude:2026-11-24',
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: NOW,
        localDate: '2026-11-24',
        body: 'محذوف',
      },
    ];

    snap.tables.readingPlans = [plan('plan-live', NOW), plan('plan-dead', NOW, NOW)];

    expect(countBackupItems(snap)).toEqual({
      verses: 2,
      prayers: 1,
      gratitudeLines: 2,
      recordings: 2,
      readingPlans: 1,
    });
  });
});

describe('mergeBackupSnapshots', () => {
  it('merges all 12 tables via LWW, preserves tombstones, and keeps append-only events', () => {
    const local = makeEmptySnapshot(NOW - 500);
    const remote = makeEmptySnapshot(NOW - 200);

    // LWW: remote prayer is newer
    local.tables.prayers.push({
      id: 'p-1',
      createdAt: NOW - 1000,
      updatedAt: NOW - 600,
      deletedAt: null,
      body: 'قديمة',
      personId: null,
      personName: null,
      sinceLocalDate: null,
      pinnedAt: null,
      answeredAt: null,
      outcome: null,
    });
    remote.tables.prayers.push({
      id: 'p-1',
      createdAt: NOW - 1000,
      updatedAt: NOW - 100,
      deletedAt: null,
      body: 'محدثة',
      personId: null,
      personName: null,
      sinceLocalDate: null,
      pinnedAt: null,
      answeredAt: null,
      outcome: null,
    });

    // Tombstone tie-break: same updatedAt, deleted wins
    local.tables.favorites.push({
      id: 'fav-1',
      createdAt: NOW - 1000,
      updatedAt: NOW - 300,
      deletedAt: null,
      itemKind: 'verse',
      itemSource: 'public',
      itemId: 'v-1',
    });
    remote.tables.favorites.push({
      id: 'fav-1',
      createdAt: NOW - 1000,
      updatedAt: NOW - 300,
      deletedAt: NOW - 300,
      itemKind: 'verse',
      itemSource: 'public',
      itemId: 'v-1',
    });

    // Append-only events from both devices preserved
    local.tables.prayerEvents.push({
      id: 'pe-local',
      createdAt: NOW - 400,
      updatedAt: NOW - 400,
      deletedAt: null,
      prayerId: 'p-1',
      prayedAt: NOW - 400,
      localDate: '2026-11-25',
      note: null,
    });
    remote.tables.prayerEvents.push({
      id: 'pe-remote',
      createdAt: NOW - 200,
      updatedAt: NOW - 200,
      deletedAt: null,
      prayerId: 'p-1',
      prayedAt: NOW - 200,
      localDate: '2026-11-26',
      note: null,
    });
    local.tables.reviewEvents.push({
      id: 're-local',
      createdAt: NOW - 400,
      updatedAt: NOW - 400,
      deletedAt: null,
      memVerseId: 'mv-1',
      rating: 3,
      reviewedAt: NOW - 400,
      localDate: '2026-11-25',
    });
    remote.tables.reviewEvents.push({
      id: 're-remote',
      createdAt: NOW - 200,
      updatedAt: NOW - 200,
      deletedAt: null,
      memVerseId: 'mv-1',
      rating: 4,
      reviewedAt: NOW - 200,
      localDate: '2026-11-26',
    });

    // Reading plan edited on one device, chapters marked on both; an unmark (tombstone) wins when newer
    local.tables.readingPlans.push(plan('plan-1', NOW - 600));
    remote.tables.readingPlans.push({ ...plan('plan-1', NOW - 100), days: 60 });
    local.tables.readingMarks.push(mark('plan-1', 1, NOW - 400), mark('plan-1', 2, NOW - 50, NOW - 50));
    remote.tables.readingMarks.push(mark('plan-1', 2, NOW - 300), mark('plan-1', 3, NOW - 200));

    const merged = mergeBackupSnapshots(local, remote, NOW);
    expect(merged.tables.readingPlans).toHaveLength(1);
    expect(merged.tables.readingPlans[0]?.days).toBe(60);
    const marks = Object.fromEntries(merged.tables.readingMarks.map((m) => [m.chapter, m.deletedAt]));
    expect(marks).toEqual({ 1: null, 2: NOW - 50, 3: null });
    expect(merged.version).toBe(BACKUP_SCHEMA_VERSION);
    expect(merged.exportedAt).toBe(NOW);
    expect(merged.tables.prayers).toHaveLength(1);
    expect(merged.tables.prayers[0]?.body).toBe('محدثة');
    expect(merged.tables.favorites).toHaveLength(1);
    expect(merged.tables.favorites[0]?.deletedAt).toBe(NOW - 300);
    expect(merged.tables.prayerEvents.map((e) => e.id)).toEqual(['pe-local', 'pe-remote']);
    expect(merged.tables.reviewEvents.map((e) => e.id)).toEqual(['re-local', 're-remote']);
  });
});
