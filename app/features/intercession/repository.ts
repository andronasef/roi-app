import { cleanText, hasMeaningfulText, localDateKey, normalizeArabic, uuidv7 } from '@roi/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { SETTINGS_KEYS } from '../../constants/app';
import { currentLanguage } from '../../lib/i18n/language';
import { track } from '../../services/telemetry';
import {
  logPrayed,
  softDelete,
  type Clock,
  type SyncDatabase,
} from '../db/events';
import { intercessionPeople, prayerEvents, prayers, settings } from '../db/schema';
import { pushAllWidgets } from '../widgets/update';
import {
  normalizePersonKey,
  type PersonRow,
  type PersonWithStats,
  type PrayerEventRow,
  type PrayerRow,
  type PrayerSort,
  type PrayerWithStats,
} from './models';

export const prayerSortSchema = z.enum([
  'random',
  'neglected',
  'oldest',
  'newest',
  'alphabetical',
]);

export const createPersonInputSchema = z.object({
  name: z.string().trim().max(200).refine(hasMeaningfulText, 'name is empty'),
  note: z.string().trim().max(1000).nullable().optional(),
});

export const updatePersonInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().max(200).refine(hasMeaningfulText, 'name is empty'),
  note: z.string().trim().max(1000).nullable().optional(),
});

export const createPrayerInputSchema = z.object({
  body: z.string().trim().max(2000).refine(hasMeaningfulText, 'body is empty'),
  personId: z.string().min(1).nullable().optional(),
  personName: z.string().trim().max(200).nullable().optional(),
  sinceLocalDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export const updatePrayerInputSchema = z.object({
  id: z.string().min(1),
  body: z.string().trim().max(2000).refine(hasMeaningfulText, 'body is empty'),
  personId: z.string().min(1).nullable().optional(),
  personName: z.string().trim().max(200).nullable().optional(),
  sinceLocalDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

const optionalTextSchema = z.string().trim().max(1000).nullable().optional();

export interface CreatePersonInput {
  name: string;
  note?: string | null;
}

export interface UpdatePersonInput {
  id: string;
  name: string;
  note?: string | null;
}

export interface CreatePrayerInput {
  body: string;
  personId?: string | null;
  personName?: string | null;
  sinceLocalDate?: string | null;
}

export interface UpdatePrayerInput {
  id: string;
  body: string;
  personId?: string | null;
  personName?: string | null;
  sinceLocalDate?: string | null;
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  return cleanText(value) || null;
}

/**
 * List all live (non-tombstoned) prayers enriched with prayedCount and lastPrayedAt
 * derived strictly from live prayer_events rows (FND-07).
 */
export function listPrayersWithStats(db: SyncDatabase): PrayerWithStats[] {
  const livePrayers = db
    .select()
    .from(prayers)
    .where(isNull(prayers.deletedAt))
    .all();

  const liveEvents = db
    .select({
      prayerId: prayerEvents.prayerId,
      prayedAt: prayerEvents.prayedAt,
      localDate: prayerEvents.localDate,
    })
    .from(prayerEvents)
    .where(isNull(prayerEvents.deletedAt))
    .all();

  const statsByPrayer = new Map<
    string,
    { count: number; lastPrayedAt: number | null; lastPrayedLocalDate: string | null }
  >();

  for (const event of liveEvents) {
    const existing = statsByPrayer.get(event.prayerId);
    if (!existing) {
      statsByPrayer.set(event.prayerId, {
        count: 1,
        lastPrayedAt: event.prayedAt,
        lastPrayedLocalDate: event.localDate,
      });
    } else {
      existing.count += 1;
      if (existing.lastPrayedAt === null || event.prayedAt >= existing.lastPrayedAt) {
        existing.lastPrayedAt = event.prayedAt;
        existing.lastPrayedLocalDate = event.localDate;
      }
    }
  }

  return livePrayers.map((prayer) => {
    const stats = statsByPrayer.get(prayer.id);
    return {
      ...prayer,
      prayedCount: stats?.count ?? 0,
      lastPrayedAt: stats?.lastPrayedAt ?? null,
      lastPrayedLocalDate: stats?.lastPrayedLocalDate ?? null,
    };
  });
}

/**
 * List live chronological prayer_events (newest first) for a single prayer.
 */
export function listPrayerEvents(
  db: SyncDatabase,
  prayerId: string,
): PrayerEventRow[] {
  return db
    .select()
    .from(prayerEvents)
    .where(
      and(
        eq(prayerEvents.prayerId, prayerId),
        isNull(prayerEvents.deletedAt),
      ),
    )
    .orderBy(desc(prayerEvents.prayedAt))
    .all();
}

function resolvePrayerPerson(
  db: SyncDatabase,
  personIdInput: string | null | undefined,
  personNameInput: string | null | undefined,
): { personId: string | null; personName: string | null } {
  if (personIdInput) {
    const person = db
      .select()
      .from(intercessionPeople)
      .where(
        and(
          eq(intercessionPeople.id, personIdInput),
          isNull(intercessionPeople.deletedAt),
        ),
      )
      .get();
    if (person) {
      return { personId: person.id, personName: person.name };
    }
  }

  const normalizedName = normalizeOptionalString(personNameInput);
  if (!normalizedName) {
    return { personId: null, personName: null };
  }

  const targetKey = normalizePersonKey(normalizedName);
  const livePeople = db
    .select()
    .from(intercessionPeople)
    .where(isNull(intercessionPeople.deletedAt))
    .all();
  const matched = livePeople.find((p) => normalizePersonKey(p.name) === targetKey);
  if (matched) {
    return { personId: matched.id, personName: matched.name };
  }

  return { personId: null, personName: normalizedName };
}

/**
 * List all live people from intercession_people (plus any legacy personName
 * groups from existing prayers) with activeCount, answeredCount, and lastPrayedAt.
 */
export function listPeopleWithStats(db: SyncDatabase): PersonWithStats[] {
  const livePeople = db
    .select()
    .from(intercessionPeople)
    .where(isNull(intercessionPeople.deletedAt))
    .all();

  const allPrayers = listPrayersWithStats(db);

  const byId = new Map<string, PersonWithStats>();
  const byKey = new Map<string, PersonWithStats>();

  for (const person of livePeople) {
    const entry: PersonWithStats = {
      id: person.id,
      name: person.name,
      note: person.note,
      createdAt: person.createdAt,
      activeCount: 0,
      answeredCount: 0,
      lastPrayedAt: null,
    };
    byId.set(person.id, entry);
    byKey.set(normalizePersonKey(person.name), entry);
  }

  for (const prayer of allPrayers) {
    const trimmedName = prayer.personName?.trim() ?? '';
    let target: PersonWithStats | undefined;
    if (prayer.personId) {
      target = byId.get(prayer.personId);
    }
    if (!target && trimmedName.length > 0) {
      const key = normalizePersonKey(trimmedName);
      target = byKey.get(key);
      if (!target) {
        target = {
          id: null,
          name: trimmedName,
          note: null,
          createdAt: prayer.createdAt,
          activeCount: 0,
          answeredCount: 0,
          lastPrayedAt: null,
        };
        byKey.set(key, target);
      }
    }
    if (!target) {
      continue;
    }

    if (prayer.answeredAt !== null) {
      target.answeredCount += 1;
    } else {
      target.activeCount += 1;
    }
    if (
      prayer.lastPrayedAt !== null &&
      (target.lastPrayedAt === null || prayer.lastPrayedAt > target.lastPrayedAt)
    ) {
      target.lastPrayedAt = prayer.lastPrayedAt;
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const cmp = normalizeArabic(a.name).localeCompare(
      normalizeArabic(b.name),
      currentLanguage(),
    );
    return cmp !== 0 ? cmp : a.createdAt - b.createdAt;
  });
}

/**
 * Create a new intercession person / subject validated with Zod.
 */
export function createPerson(
  db: SyncDatabase,
  clock: Clock,
  input: CreatePersonInput,
): PersonRow {
  const validated = createPersonInputSchema.parse(input);
  const now = clock.now();
  const id = uuidv7(now, clock.rand);
  const name = cleanText(validated.name);
  const note = normalizeOptionalString(validated.note);

  db.insert(intercessionPeople)
    .values({
      id,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      name,
      note,
    })
    .run();

  return db
    .select()
    .from(intercessionPeople)
    .where(eq(intercessionPeople.id, id))
    .get()!;
}

/**
 * Update an existing live person's name and optional note, propagating name
 * changes to their prayers.
 */
export function updatePerson(
  db: SyncDatabase,
  clock: Clock,
  input: UpdatePersonInput,
): PersonRow | null {
  const validated = updatePersonInputSchema.parse(input);
  const existing = db
    .select()
    .from(intercessionPeople)
    .where(
      and(
        eq(intercessionPeople.id, validated.id),
        isNull(intercessionPeople.deletedAt),
      ),
    )
    .get();
  if (!existing) {
    return null;
  }

  const now = clock.now();
  const name = cleanText(validated.name);
  const note = normalizeOptionalString(validated.note);
  const oldKey = normalizePersonKey(existing.name);

  db.transaction((tx) => {
    const syncTx = tx as unknown as SyncDatabase;
    syncTx
      .update(intercessionPeople)
      .set({ name, note, updatedAt: now })
      .where(
        and(
          eq(intercessionPeople.id, validated.id),
          isNull(intercessionPeople.deletedAt),
        ),
      )
      .run();

    const livePrayers = syncTx
      .select()
      .from(prayers)
      .where(isNull(prayers.deletedAt))
      .all();
    for (const prayer of livePrayers) {
      const matchesById = prayer.personId === existing.id;
      const matchesByLegacyName =
        prayer.personId === null &&
        prayer.personName !== null &&
        normalizePersonKey(prayer.personName) === oldKey;
      if (matchesById || matchesByLegacyName) {
        syncTx
          .update(prayers)
          .set({ personId: existing.id, personName: name, updatedAt: now })
          .where(and(eq(prayers.id, prayer.id), isNull(prayers.deletedAt)))
          .run();
      }
    }
  });

  void pushAllWidgets(db).catch(() => {});
  return (
    db
      .select()
      .from(intercessionPeople)
      .where(
        and(
          eq(intercessionPeople.id, validated.id),
          isNull(intercessionPeople.deletedAt),
        ),
      )
      .get() ?? null
  );
}

/**
 * Soft-delete a person and all of their live prayers and prayer_events.
 */
export function deletePerson(
  db: SyncDatabase,
  clock: Clock,
  personId: string,
): void {
  const existing = db
    .select()
    .from(intercessionPeople)
    .where(
      and(
        eq(intercessionPeople.id, personId),
        isNull(intercessionPeople.deletedAt),
      ),
    )
    .get();
  if (!existing) {
    return;
  }

  const oldKey = normalizePersonKey(existing.name);

  db.transaction((tx) => {
    const syncTx = tx as unknown as SyncDatabase;
    softDelete(syncTx, clock, intercessionPeople, personId);

    const livePrayers = syncTx
      .select()
      .from(prayers)
      .where(isNull(prayers.deletedAt))
      .all();
    for (const prayer of livePrayers) {
      const matchesById = prayer.personId === personId;
      const matchesByLegacyName =
        prayer.personId === null &&
        prayer.personName !== null &&
        normalizePersonKey(prayer.personName) === oldKey;
      if (matchesById || matchesByLegacyName) {
        softDelete(syncTx, clock, prayers, prayer.id);
        const liveEvents = syncTx
          .select({ id: prayerEvents.id })
          .from(prayerEvents)
          .where(
            and(
              eq(prayerEvents.prayerId, prayer.id),
              isNull(prayerEvents.deletedAt),
            ),
          )
          .all();
        for (const event of liveEvents) {
          softDelete(syncTx, clock, prayerEvents, event.id);
        }
      }
    }
  });

  void pushAllWidgets(db).catch(() => {});
}

/**
 * Create a new intercession prayer validated with Zod.
 */
export function createPrayer(
  db: SyncDatabase,
  clock: Clock,
  input: CreatePrayerInput,
): PrayerWithStats {
  const validated = createPrayerInputSchema.parse(input);
  const now = clock.now();
  const id = uuidv7(now, clock.rand);
  const { personId, personName } = resolvePrayerPerson(
    db,
    validated.personId,
    validated.personName,
  );
  const sinceLocalDate =
    validated.sinceLocalDate ?? localDateKey(new Date(now));

  db.insert(prayers)
    .values({
      id,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      body: validated.body,
      personId,
      personName,
      sinceLocalDate,
      pinnedAt: null,
      answeredAt: null,
      outcome: null,
    })
    .run();

  const row = db.select().from(prayers).where(eq(prayers.id, id)).get()!;
  void pushAllWidgets(db).catch(() => {});
  return {
    ...row,
    prayedCount: 0,
    lastPrayedAt: null,
    lastPrayedLocalDate: null,
  };
}

/**
 * Update an existing non-tombstoned prayer's body, personName, and sinceLocalDate.
 */
export function updatePrayer(
  db: SyncDatabase,
  clock: Clock,
  input: UpdatePrayerInput,
): PrayerRow | null {
  const validated = updatePrayerInputSchema.parse(input);
  const existing = db
    .select()
    .from(prayers)
    .where(and(eq(prayers.id, validated.id), isNull(prayers.deletedAt)))
    .get();
  if (!existing) {
    return null;
  }

  const now = clock.now();
  const { personId, personName } = resolvePrayerPerson(
    db,
    validated.personId,
    validated.personName,
  );
  const sinceLocalDate =
    validated.sinceLocalDate === undefined
      ? existing.sinceLocalDate
      : validated.sinceLocalDate;

  db.update(prayers)
    .set({
      body: validated.body,
      personId,
      personName,
      sinceLocalDate,
      updatedAt: now,
    })
    .where(and(eq(prayers.id, validated.id), isNull(prayers.deletedAt)))
    .run();

  const updated =
    db
      .select()
      .from(prayers)
      .where(and(eq(prayers.id, validated.id), isNull(prayers.deletedAt)))
      .get() ?? null;
  if (updated) {
    void pushAllWidgets(db).catch(() => {});
  }
  return updated;
}

/**
 * Toggle pinned state on a live prayer.
 */
export function togglePinPrayer(
  db: SyncDatabase,
  clock: Clock,
  prayerId: string,
): PrayerRow | null {
  const existing = db
    .select()
    .from(prayers)
    .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
    .get();
  if (!existing) {
    return null;
  }

  const now = clock.now();
  const nextPinnedAt = existing.pinnedAt === null ? now : null;
  db.update(prayers)
    .set({ pinnedAt: nextPinnedAt, updatedAt: now })
    .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
    .run();

  return (
    db
      .select()
      .from(prayers)
      .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
      .get() ?? null
  );
}

/**
 * Log a prayer event with an optional note and emit zero-parameter telemetry (T-05-03).
 */
export function logPrayerWithNote(
  db: SyncDatabase,
  clock: Clock,
  prayerId: string,
  note?: string | null,
): string {
  const validatedNote = optionalTextSchema.parse(note);
  const eventId = logPrayed(db, clock, prayerId, validatedNote);
  try {
    track('prayer_logged');
  } catch {
    // Telemetry is best-effort and may be uninitialized in unit tests.
  }
  void pushAllWidgets(db).catch(() => {});
  return eventId;
}

/**
 * Batch-log prayer events for multiple prayers (e.g. صليت لكلهم) in one transaction.
 */
export function logBatchPrayed(
  db: SyncDatabase,
  clock: Clock,
  prayerIds: readonly string[],
  note?: string | null,
): string[] {
  if (prayerIds.length === 0) {
    return [];
  }
  const validatedNote = optionalTextSchema.parse(note);
  const ids: string[] = [];
  db.transaction((tx) => {
    for (const prayerId of prayerIds) {
      ids.push(logPrayed(tx as unknown as SyncDatabase, clock, prayerId, validatedNote));
    }
  });
  try {
    track('prayer_logged');
  } catch {
    // Telemetry is best-effort and may be uninitialized in unit tests.
  }
  void pushAllWidgets(db).catch(() => {});
  return ids;
}

/**
 * Mark a prayer as answered (اتستجابت) with an optional outcome note (D-06).
 */
export function markPrayerAnswered(
  db: SyncDatabase,
  clock: Clock,
  prayerId: string,
  outcome?: string | null,
): PrayerRow | null {
  const validatedOutcome = normalizeOptionalString(
    optionalTextSchema.parse(outcome),
  );
  const existing = db
    .select()
    .from(prayers)
    .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
    .get();
  if (!existing) {
    return null;
  }

  const now = clock.now();
  db.update(prayers)
    .set({
      answeredAt: now,
      outcome: validatedOutcome,
      updatedAt: now,
    })
    .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
    .run();

  const updated =
    db
      .select()
      .from(prayers)
      .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
      .get() ?? null;
  if (updated) {
    void pushAllWidgets(db).catch(() => {});
  }
  return updated;
}

/**
 * Reopen an answered prayer (رجّعها) back to active status (D-06).
 */
export function reopenPrayer(
  db: SyncDatabase,
  clock: Clock,
  prayerId: string,
): PrayerRow | null {
  const existing = db
    .select()
    .from(prayers)
    .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
    .get();
  if (!existing) {
    return null;
  }

  const now = clock.now();
  db.update(prayers)
    .set({
      answeredAt: null,
      outcome: null,
      updatedAt: now,
    })
    .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
    .run();

  const updated =
    db
      .select()
      .from(prayers)
      .where(and(eq(prayers.id, prayerId), isNull(prayers.deletedAt)))
      .get() ?? null;
  if (updated) {
    void pushAllWidgets(db).catch(() => {});
  }
  return updated;
}

/**
 * Soft-delete a prayer and all of its live prayer_events (FND-06).
 */
export function deletePrayer(
  db: SyncDatabase,
  clock: Clock,
  prayerId: string,
): void {
  db.transaction((tx) => {
    const syncTx = tx as unknown as SyncDatabase;
    softDelete(syncTx, clock, prayers, prayerId);
    const liveEvents = syncTx
      .select({ id: prayerEvents.id })
      .from(prayerEvents)
      .where(
        and(
          eq(prayerEvents.prayerId, prayerId),
          isNull(prayerEvents.deletedAt),
        ),
      )
      .all();
    for (const event of liveEvents) {
      softDelete(syncTx, clock, prayerEvents, event.id);
    }
  });
  void pushAllWidgets(db).catch(() => {});
}

/**
 * Read the persisted default تشفع sort mode from SQLite settings, defaulting to 'random'.
 */
export function getDefaultIntercessionSort(db: SyncDatabase): PrayerSort {
  const row = db
    .select({ value: settings.value })
    .from(settings)
    .where(
      and(
        eq(settings.id, SETTINGS_KEYS.INTERCESSION_SORT),
        isNull(settings.deletedAt),
      ),
    )
    .get();

  if (!row) {
    return 'random';
  }
  const parsed = prayerSortSchema.safeParse(row.value);
  return parsed.success ? parsed.data : 'random';
}

/**
 * Persist the default تشفع sort mode into syncable SQLite settings (D-11).
 */
export function setDefaultIntercessionSort(
  db: SyncDatabase,
  clock: Clock,
  sort: PrayerSort,
): PrayerSort {
  const validated = prayerSortSchema.parse(sort);
  const now = clock.now();
  db.insert(settings)
    .values({
      id: SETTINGS_KEYS.INTERCESSION_SORT,
      value: validated,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    .onConflictDoUpdate({
      target: settings.id,
      set: {
        value: validated,
        updatedAt: now,
        deletedAt: null,
      },
    })
    .run();
  return validated;
}
