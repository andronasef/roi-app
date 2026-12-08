import { and, inArray, isNull, like } from 'drizzle-orm';

import type { Clock, SyncDatabase } from '../db/events';
import { settings } from '../db/schema';
import { upsertSettingValue } from '../profile/repository';

/**
 * Tips state lives in the synced `settings` table, so Google Drive sync and the
 * .zip backup carry it to other devices and restores.
 *
 * Each handled tip is its OWN row (`tip.done.<id>`), not one JSON list: rows
 * merge one by one with last-write-wins, so two offline devices that each close
 * a different tip both keep both marks. A single list row would let the later
 * device overwrite the other's.
 */
export const TIP_DONE_PREFIX = 'tip.done.';

export const tipDoneKey = (tipId: string): string => `${TIP_DONE_PREFIX}${tipId}`;

/** Ids of every tip the user handled on any synced device. */
export function readHandledTipIds(db: SyncDatabase): Set<string> {
  const rows = db
    .select({ id: settings.id })
    .from(settings)
    .where(and(like(settings.id, `${TIP_DONE_PREFIX}%`), isNull(settings.deletedAt)))
    .all();
  return new Set(rows.map((r) => r.id.slice(TIP_DONE_PREFIX.length)));
}

/** «فهمت» or «وريني»: this tip never shows again (here or on synced devices). */
export function markTipHandled(db: SyncDatabase, clock: Clock, tipId: string): void {
  upsertSettingValue(db, clock, tipDoneKey(tipId), '1');
}

/**
 * Un-handle tips (tombstone their `tip.done.<id>` rows) so they can show again:
 * the given ids, or every handled tip when none are passed. Dev tools only.
 * Tombstones (not deletes) so the change still merges across synced devices.
 */
export function clearHandledTips(
  db: SyncDatabase,
  clock: Clock,
  tipIds?: readonly string[],
): void {
  const now = clock.now();
  const where = tipIds
    ? inArray(settings.id, tipIds.map(tipDoneKey))
    : like(settings.id, `${TIP_DONE_PREFIX}%`);
  db.update(settings).set({ deletedAt: now, updatedAt: now }).where(and(where, isNull(settings.deletedAt))).run();
}
