import { localDateKey, matches, normalizeArabic } from '@roi/shared';

import { currentLanguage } from '../../lib/i18n/language';
import type { intercessionPeople, prayerEvents, prayers } from '../db/schema';
import { INTERCESSION_STRINGS as S } from './strings';

export type PersonRow = typeof intercessionPeople.$inferSelect;
export type PrayerRow = typeof prayers.$inferSelect;
export type PrayerEventRow = typeof prayerEvents.$inferSelect;

export type PrayerSort =
  | 'random'
  | 'neglected'
  | 'oldest'
  | 'newest'
  | 'alphabetical';

export interface PrayerSortOption {
  readonly id: PrayerSort;
  readonly label: string;
}

export const PRAYER_SORTS: readonly PrayerSortOption[] = [
  { id: 'random', label: S.sortRandom },
  { id: 'neglected', label: S.sortNeglected },
  { id: 'oldest', label: S.sortOldest },
  { id: 'newest', label: S.sortNewest },
  { id: 'alphabetical', label: S.sortAlphabetical },
] as const;

/** Group label for prayers without a person (General). Display-only; never stored. */
export const DEFAULT_PERSON_LABEL = S.defaultPersonLabel;

export interface PrayerWithStats extends PrayerRow {
  prayedCount: number;
  lastPrayedAt: number | null;
  lastPrayedLocalDate: string | null;
}

export interface PersonGroup {
  personName: string;
  activeCount: number;
  answeredCount: number;
  prayers: PrayerWithStats[];
}

export interface PersonWithStats {
  /** Null only for legacy prayers that have a personName without a row in intercession_people. */
  id: string | null;
  name: string;
  note: string | null;
  createdAt: number;
  activeCount: number;
  answeredCount: number;
  lastPrayedAt: number | null;
}

/**
 * Return the prayers counted toward today's intercession goal (D-01):
 * pinned active prayers when at least one is pinned, otherwise all active prayers.
 */
export function countedPrayers(
  active: readonly PrayerWithStats[],
): PrayerWithStats[] {
  const pinned = active.filter((prayer) => prayer.pinnedAt !== null);
  return pinned.length > 0 ? pinned : [...active];
}

/**
 * Deterministic daily FNV-1a 32-bit rank for stable `random` sort order per local day (D-02).
 */
export function dailyPrayerRank(todayKey: string, prayerId: string): number {
  const input = `${todayKey}:${prayerId}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

interface PickableRow {
  id: string;
  createdAt: number;
  pinnedAt: number | null;
  answeredAt: number | null;
  deletedAt: number | null;
}

/**
 * Daily widget / tile selection: every pinned active prayer first (pinnedAt asc, then id),
 * then up to `randomCount` unpinned active prayers. Pure and deterministic per `todayKey`.
 * Tell the two groups apart by `pinnedAt`.
 *
 * Stability rules (the picks must not move during the day):
 * - Prayed state is ignored, so logging a prayer never changes the selection.
 * - Prayers created before `todayKey` are ranked by `dailyPrayerRank`; prayers created on
 *   or after it are appended by createdAt, so adding one only fills a free slot and never
 *   bumps an existing pick.
 * - Only pin/unpin (explicit user action), answering or deleting can change the picks.
 */
export function dailyPrayerPicks<T extends PickableRow>(
  list: readonly T[],
  todayKey: string,
  randomCount = 5,
): T[] {
  const active = list.filter((p) => p.answeredAt === null && p.deletedAt === null);
  const byId = (a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  const pinned = active
    .filter((p) => p.pinnedAt !== null)
    .sort((a, b) => a.pinnedAt! - b.pinnedAt! || byId(a, b));

  const isOld = (p: T) => localDateKey(new Date(p.createdAt)) < todayKey;
  const unpinned = active.filter((p) => p.pinnedAt === null);
  const old = unpinned
    .filter(isOld)
    .sort(
      (a, b) =>
        dailyPrayerRank(todayKey, a.id) - dailyPrayerRank(todayKey, b.id) ||
        byId(a, b),
    );
  const fresh = unpinned
    .filter((p) => !isOld(p))
    .sort((a, b) => a.createdAt - b.createdAt || byId(a, b));

  return [...pinned, ...old.concat(fresh).slice(0, randomCount)];
}

function compareByMode(
  a: PrayerWithStats,
  b: PrayerWithStats,
  sort: PrayerSort,
  todayKey: string,
): number {
  switch (sort) {
    case 'random': {
      const rankDiff =
        dailyPrayerRank(todayKey, a.id) - dailyPrayerRank(todayKey, b.id);
      return rankDiff !== 0 ? rankDiff : a.createdAt - b.createdAt;
    }
    case 'neglected': {
      if (a.lastPrayedAt === null && b.lastPrayedAt !== null) {
        return -1;
      }
      if (a.lastPrayedAt !== null && b.lastPrayedAt === null) {
        return 1;
      }
      const lastDiff = (a.lastPrayedAt ?? 0) - (b.lastPrayedAt ?? 0);
      return lastDiff !== 0 ? lastDiff : a.createdAt - b.createdAt;
    }
    case 'oldest':
      return a.createdAt - b.createdAt;
    case 'newest':
      return b.createdAt - a.createdAt;
    case 'alphabetical': {
      const cmp = normalizeArabic(a.body).localeCompare(
        normalizeArabic(b.body),
        currentLanguage(),
      );
      return cmp !== 0 ? cmp : a.createdAt - b.createdAt;
    }
  }
}

/**
 * Sort active prayers with prayed-today sinking and pinned priority in the unprayed group (D-02).
 */
export function sortPrayers(
  active: readonly PrayerWithStats[],
  sort: PrayerSort,
  todayKey: string,
): PrayerWithStats[] {
  return [...active].sort((a, b) => {
    const aPrayedToday = a.lastPrayedLocalDate === todayKey;
    const bPrayedToday = b.lastPrayedLocalDate === todayKey;
    if (aPrayedToday !== bPrayedToday) {
      return aPrayedToday ? 1 : -1;
    }

    if (!aPrayedToday && !bPrayedToday) {
      const aPinned = a.pinnedAt !== null;
      const bPinned = b.pinnedAt !== null;
      if (aPinned !== bPinned) {
        return aPinned ? -1 : 1;
      }
    }

    return compareByMode(a, b, sort, todayKey);
  });
}

/**
 * Filter prayers by diacritic-insensitive Arabic query across body and personName (D-05).
 */
export function filterPrayers(
  list: readonly PrayerWithStats[],
  query: string,
): PrayerWithStats[] {
  if (normalizeArabic(query) === '') {
    return [...list];
  }
  return list.filter(
    (prayer) =>
      matches(prayer.body, query) || matches(prayer.personName ?? '', query),
  );
}

/**
 * Filter people by diacritic-insensitive Arabic query across name and note.
 */
export function filterPeople(
  list: readonly PersonWithStats[],
  query: string,
): PersonWithStats[] {
  if (normalizeArabic(query) === '') {
    return [...list];
  }
  return list.filter(
    (person) =>
      matches(person.name, query) || matches(person.note ?? '', query),
  );
}

/**
 * Resolve normalized grouping key for a person's name, falling back to 'عام'.
 */
export function normalizePersonKey(personName: string | null | undefined): string {
  const trimmed = personName?.trim() ?? '';
  if (!trimmed) {
    return normalizeArabic(DEFAULT_PERSON_LABEL);
  }
  return normalizeArabic(trimmed);
}

/**
 * Group prayers by normalized personName (falling back to 'عام'), sorted alphabetically (INT-03).
 */
export function groupPrayersByPerson(
  list: readonly PrayerWithStats[],
): PersonGroup[] {
  const buckets = new Map<string, PersonGroup>();

  for (const prayer of list) {
    const trimmed = prayer.personName?.trim() ?? '';
    const displayName = trimmed.length > 0 ? trimmed : DEFAULT_PERSON_LABEL;
    const key = normalizePersonKey(displayName);
    const existing = buckets.get(key);
    const isAnswered = prayer.answeredAt !== null;

    if (existing) {
      existing.prayers.push(prayer);
      if (isAnswered) {
        existing.answeredCount += 1;
      } else {
        existing.activeCount += 1;
      }
    } else {
      buckets.set(key, {
        personName: displayName,
        activeCount: isAnswered ? 0 : 1,
        answeredCount: isAnswered ? 1 : 0,
        prayers: [prayer],
      });
    }
  }

  return Array.from(buckets.values()).sort((a, b) =>
    normalizeArabic(a.personName).localeCompare(
      normalizeArabic(b.personName),
      currentLanguage(),
    ),
  );
}
