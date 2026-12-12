import { type AppLanguage, DEFAULT_LANGUAGE, isAppLanguage } from '@roi/shared';
import { storage, STORAGE_KEYS } from './storage-core';

import {
  ACCENT_DEFAULT,
  ACCENTS,
  CUSTOM_ACCENT,
  CUSTOM_ACCENT_DEFAULT,
  type AccentId,
} from '../constants/appearance';
import {
  THEME_DEFAULT,
  THEME_OPTIONS,
  type ThemePreference,
} from '../constants/theme';
import { parsePlaybackMode, type PlaybackMode } from '../features/memorize/models';

export {
  getOnboardingCompleted,
  getSavedAppLanguage,
  setAppLanguage,
  storage,
  STORAGE_KEYS,
} from './storage-core';

function isThemePreference(value: string | undefined): value is ThemePreference {
  return (
    value !== undefined &&
    (THEME_OPTIONS as readonly string[]).includes(value)
  );
}

export function getThemePreference(): ThemePreference {
  const stored = storage.getString(STORAGE_KEYS.THEME);
  return isThemePreference(stored) ? stored : THEME_DEFAULT;
}

export function setThemePreference(theme: ThemePreference): void {
  storage.set(STORAGE_KEYS.THEME, theme);
}

export function getScriptureStep(fallback = 2): number {
  const stored = storage.getNumber(STORAGE_KEYS.SCRIPTURE_STEP);
  if (stored === undefined || !Number.isInteger(stored) || stored < 0 || stored > 4) {
    return fallback;
  }
  return stored;
}

export function setScriptureStep(step: number): void {
  const clamped = Math.max(0, Math.min(4, Math.round(step)));
  storage.set(STORAGE_KEYS.SCRIPTURE_STEP, clamped);
}

export function getScriptureFont(): string | undefined {
  return storage.getString(STORAGE_KEYS.SCRIPTURE_FONT);
}

export function setScriptureFont(fontFamily: string): void {
  storage.set(STORAGE_KEYS.SCRIPTURE_FONT, fontFamily);
}

export function setOnboardingCompleted(completed: boolean): void {
  storage.set(STORAGE_KEYS.ONBOARDING_COMPLETED, completed);
}

/**
 * When onboarding finished on this device (ms), or null for installs that
 * onboarded before this was recorded: callers treat those as long past it
 * (e.g. Home tips' 2-day quiet period).
 */
export function getOnboardingCompletedAt(): number | null {
  const v = storage.getNumber(STORAGE_KEYS.ONBOARDING_COMPLETED_AT);
  return v !== undefined && Number.isFinite(v) ? v : null;
}

export function setOnboardingCompletedAt(timestampMs: number): void {
  storage.set(STORAGE_KEYS.ONBOARDING_COMPLETED_AT, timestampMs);
}

export function getSuggestExplainerSeen(): boolean {
  return storage.getBoolean(STORAGE_KEYS.SUGGEST_EXPLAINER_SEEN) ?? false;
}

export function setSuggestExplainerSeen(seen: boolean): void {
  storage.set(STORAGE_KEYS.SUGGEST_EXPLAINER_SEEN, seen);
}

export function getHomeIntroDismissed(): boolean {
  return storage.getBoolean(STORAGE_KEYS.HOME_INTRO_DISMISSED) ?? false;
}

export function setHomeIntroDismissed(dismissed: boolean): void {
  storage.set(STORAGE_KEYS.HOME_INTRO_DISMISSED, dismissed);
}

// Frozen: the tools that existed before "new tool" badges. Never derive it from
// HOME_TOOL_IDS, or users upgrading past a newer tool would not be told about it.
const HOME_TOOLS_BASELINE =
  'dailyVerse,weeklyVerse,leyaana,memorize,intercession,gratitude';

/** Ids of Home tools the user has not seen yet (device-local; not synced). */
export function getNewHomeTools<T extends string>(ids: Iterable<T>): T[] {
  const seen = new Set(
    (storage.getString(STORAGE_KEYS.HOME_TOOLS_SEEN) ?? HOME_TOOLS_BASELINE).split(','),
  );
  return [...ids].filter((id) => !seen.has(id));
}

export function setHomeToolsSeen(ids: Iterable<string>): void {
  storage.set(STORAGE_KEYS.HOME_TOOLS_SEEN, [...ids].join(','));
}

export type NotificationIdKey =
  | 'gratitude'
  | 'memorize'
  | 'intercession'
  | 'leyaana_weekly'
  | 'leyaana_daily'
  | 'leyaana_monthly'
  | 'reading_plan';

const NOTIFICATION_ID_STORAGE_KEY: Record<NotificationIdKey, string> = {
  gratitude: STORAGE_KEYS.GRATITUDE_NOTIFICATION_ID,
  memorize: STORAGE_KEYS.MEMORIZE_NOTIFICATION_ID,
  intercession: STORAGE_KEYS.INTERCESSION_NOTIFICATION_ID,
  leyaana_weekly: STORAGE_KEYS.LEYAANA_WEEKLY_NOTIFICATION_ID,
  leyaana_daily: STORAGE_KEYS.LEYAANA_DAILY_NOTIFICATION_ID,
  leyaana_monthly: STORAGE_KEYS.LEYAANA_MONTHLY_NOTIFICATION_ID,
  reading_plan: STORAGE_KEYS.READING_PLAN_NOTIFICATION_ID,
};

export function getNotificationId(key: NotificationIdKey): string | null {
  return storage.getString(NOTIFICATION_ID_STORAGE_KEY[key]) ?? null;
}

export function setNotificationId(key: NotificationIdKey, id: string | null): void {
  const storageKey = NOTIFICATION_ID_STORAGE_KEY[key];
  if (id === null) {
    storage.remove(storageKey);
    return;
  }
  storage.set(storageKey, id);
}

export function getGratitudeNotificationId(): string | null {
  return getNotificationId('gratitude');
}

export function setGratitudeNotificationId(id: string | null): void {
  setNotificationId('gratitude', id);
}

export type ReminderToolKey =
  | 'memorize'
  | 'intercession'
  | 'leyaana'
  | 'gratitude'
  | 'readingPlan';

const PROMPT_DISMISSED_STORAGE_KEY: Record<ReminderToolKey, string> = {
  memorize: STORAGE_KEYS.PROMPT_DISMISSED_MEMORIZE,
  intercession: STORAGE_KEYS.PROMPT_DISMISSED_INTERCESSION,
  leyaana: STORAGE_KEYS.PROMPT_DISMISSED_LEYAANA,
  gratitude: STORAGE_KEYS.PROMPT_DISMISSED_GRATITUDE,
  readingPlan: STORAGE_KEYS.PROMPT_DISMISSED_READING_PLAN,
};

export function getReminderPromptDismissed(tool: ReminderToolKey): boolean {
  return storage.getBoolean(PROMPT_DISMISSED_STORAGE_KEY[tool]) ?? false;
}

export function setReminderPromptDismissed(
  tool: ReminderToolKey,
  dismissed: boolean,
): void {
  storage.set(PROMPT_DISMISSED_STORAGE_KEY[tool], dismissed);
}

/**
 * Selected seed id. One-time migration: the old surface preset is folded into
 * the seed (the cool-blue "vibrant" preset keeps a cool theme) and removed.
 */
export function getAccent(): AccentId {
  const legacy = storage.getString(STORAGE_KEYS.THEME_PRESET);
  if (legacy !== undefined) {
    storage.remove(STORAGE_KEYS.THEME_PRESET);
    const current = storage.getString(STORAGE_KEYS.ACCENT);
    if (legacy === 'vibrant' && (current === undefined || current === ACCENT_DEFAULT)) {
      storage.set(STORAGE_KEYS.ACCENT, 'blue');
    }
  }
  const v = storage.getString(STORAGE_KEYS.ACCENT);
  return v === CUSTOM_ACCENT || ACCENTS.some((a) => a.id === v)
    ? (v as AccentId)
    : ACCENT_DEFAULT;
}

/** User-picked accent as an HSL triple ("h s% l%"). */
export function getAccentCustom(): string {
  const v = storage.getString(STORAGE_KEYS.ACCENT_CUSTOM);
  return v && /^\d+ \d+% \d+%$/.test(v) ? v : CUSTOM_ACCENT_DEFAULT;
}

export type TourToolKey =
  | 'leyaana'
  | 'memorize'
  | 'intercession'
  | 'gratitude'
  | 'readingPlan';

const TOUR_SEEN_STORAGE_KEY: Record<TourToolKey, string> = {
  leyaana: STORAGE_KEYS.TOUR_SEEN_LEYAANA,
  memorize: STORAGE_KEYS.TOUR_SEEN_MEMORIZE,
  intercession: STORAGE_KEYS.TOUR_SEEN_INTERCESSION,
  gratitude: STORAGE_KEYS.TOUR_SEEN_GRATITUDE,
  readingPlan: STORAGE_KEYS.TOUR_SEEN_READING_PLAN,
};

export function getTourSeen(tool: TourToolKey): boolean {
  return storage.getBoolean(TOUR_SEEN_STORAGE_KEY[tool]) ?? false;
}

export function setTourSeen(tool: TourToolKey, seen: boolean): void {
  storage.set(TOUR_SEEN_STORAGE_KEY[tool], seen);
}

export function getDriveInitialSyncDone(): boolean {
  return storage.getBoolean(STORAGE_KEYS.DRIVE_INITIAL_SYNC_DONE) ?? false;
}

export function setDriveInitialSyncDone(done: boolean): void {
  storage.set(STORAGE_KEYS.DRIVE_INITIAL_SYNC_DONE, done);
}

export function getDriveLastSyncAt(): number | null {
  const stored = storage.getNumber(STORAGE_KEYS.DRIVE_LAST_SYNC_AT);
  return stored !== undefined && Number.isFinite(stored) ? stored : null;
}

export function setDriveLastSyncAt(timestampMs: number | null): void {
  if (timestampMs === null) {
    storage.remove(STORAGE_KEYS.DRIVE_LAST_SYNC_AT);
    return;
  }
  storage.set(STORAGE_KEYS.DRIVE_LAST_SYNC_AT, timestampMs);
}

/** Device-local share-prompt state (deliberately not in the Drive-synced settings table). */
export interface SharePromptStored {
  completed: boolean;
  later: boolean;
  lastShownAt: number;
}

export function getSharePromptState(): SharePromptStored {
  return {
    completed: storage.getBoolean(STORAGE_KEYS.SHARE_PROMPT_COMPLETED) ?? false,
    later: storage.getBoolean(STORAGE_KEYS.SHARE_PROMPT_LATER) ?? false,
    lastShownAt: storage.getNumber(STORAGE_KEYS.SHARE_PROMPT_LAST_SHOWN_AT) ?? 0,
  };
}

export function setSharePromptState(partial: Partial<SharePromptStored>): void {
  if (partial.completed !== undefined) storage.set(STORAGE_KEYS.SHARE_PROMPT_COMPLETED, partial.completed);
  if (partial.later !== undefined) storage.set(STORAGE_KEYS.SHARE_PROMPT_LATER, partial.later);
  if (partial.lastShownAt !== undefined) storage.set(STORAGE_KEYS.SHARE_PROMPT_LAST_SHOWN_AT, partial.lastShownAt);
}

export function resetSharePromptState(): void {
  setSharePromptState({ completed: false, later: false, lastShownAt: 0 });
}

export function getPlaybackMode(): PlaybackMode {
  return parsePlaybackMode(storage.getString(STORAGE_KEYS.PLAYBACK_MODE));
}

export function setPlaybackMode(mode: PlaybackMode): void {
  storage.set(STORAGE_KEYS.PLAYBACK_MODE, mode);
}

/** Last release version whose «إيه الجديد» slides were shown (device-local). */
export function getWhatsNewSeen(): string | null {
  return storage.getString(STORAGE_KEYS.WHATS_NEW_SEEN) ?? null;
}

export function setWhatsNewSeen(version: string): void {
  storage.set(STORAGE_KEYS.WHATS_NEW_SEEN, version);
}

/**
 * Language of the public content (verses, names, blessings) stored in SQLite.
 * Arabic when never set (all content downloaded before multi-language was
 * Arabic). When it differs from the app language, ContentGate re-downloads
 * the library in the app language.
 */
export function getContentLanguage(): AppLanguage {
  const v = storage.getString(STORAGE_KEYS.CONTENT_LANGUAGE);
  return isAppLanguage(v) ? v : DEFAULT_LANGUAGE;
}

export function setContentLanguage(lang: AppLanguage): void {
  storage.set(STORAGE_KEYS.CONTENT_LANGUAGE, lang);
}
