import { count, isNull } from 'drizzle-orm';

import {
  getSharePromptState,
  setSharePromptState,
} from '../../services/storage';
import type { SyncDatabase } from '../db/events';
import { gratitudeLines, prayerEvents, reviewEvents } from '../db/schema';
import type { SharePromptState } from './rule';

/** Live prayer events + review events + gratitude lines (tombstoned rows ignored). */
export function countMeaningfulActions(db: SyncDatabase): number {
  const live = (table: typeof prayerEvents | typeof reviewEvents | typeof gratitudeLines) =>
    db.select({ n: count() }).from(table).where(isNull(table.deletedAt)).get()?.n ?? 0;
  return live(prayerEvents) + live(reviewEvents) + live(gratitudeLines);
}

export const readPromptState = (): SharePromptState => getSharePromptState();

/** The card just opened at this action count; the outcome later picks the gap. */
export function recordShown(actions: number): void {
  setSharePromptState({ lastShownAt: actions, later: false });
}

export const recordCompleted = (): void => setSharePromptState({ completed: true });
export const recordLater = (): void => setSharePromptState({ later: true });
export const recordClosed = (): void => setSharePromptState({ later: false });
export const recordNoThanks = (): void => setSharePromptState({ noThanks: true });
