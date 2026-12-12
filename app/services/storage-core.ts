import { type AppLanguage, isAppLanguage } from '@roi/shared';
import { createMMKV } from 'react-native-mmkv';

/**
 * The MMKV instance, its keys, and the reads `lib/i18n/boot.ts` needs before
 * the app language is set. Keep this file free of UI imports: anything that
 * calls `pick()` and is loaded from here builds its strings before the
 * language is known and stays Arabic. Everything else lives in `storage.ts`.
 */
export const storage = createMMKV({ id: 'roi-preferences' });

export const STORAGE_KEYS = {
  THEME: 'pref.theme',
  SCRIPTURE_STEP: 'pref.scripture_step',
  SCRIPTURE_FONT: 'pref.scripture_font',
  LAST_BOOT: 'diag.last_boot',
  TELEMETRY_CONSENT: 'pref.telemetry_consent',
  ONBOARDING_COMPLETED: 'pref.onboarding_completed',
  /** ms timestamp of onboarding completion (missing on installs from before it existed). */
  ONBOARDING_COMPLETED_AT: 'pref.onboarding_completed_at',
  HOME_INTRO_DISMISSED: 'pref.home_intro_dismissed_v2',
  HOME_TOOLS_SEEN: 'pref.home_tools_seen',
  /** Legacy surface preset; read and removed only by the getAccent migration. */
  THEME_PRESET: 'pref.theme_preset',
  ACCENT: 'pref.accent',
  ACCENT_CUSTOM: 'pref.accent_custom',
  SUGGEST_EXPLAINER_SEEN: 'pref.suggest_explainer_seen',
  GRATITUDE_NOTIFICATION_ID: 'notif.gratitude_id',
  MEMORIZE_NOTIFICATION_ID: 'notif.memorize_id',
  INTERCESSION_NOTIFICATION_ID: 'notif.intercession_id',
  LEYAANA_WEEKLY_NOTIFICATION_ID: 'notif.leyaana_weekly_id',
  LEYAANA_DAILY_NOTIFICATION_ID: 'notif.leyaana_daily_id',
  LEYAANA_MONTHLY_NOTIFICATION_ID: 'notif.leyaana_monthly_id',
  READING_PLAN_NOTIFICATION_ID: 'notif.reading_plan_id',
  PROMPT_DISMISSED_MEMORIZE: 'pref.prompt_dismissed.memorize',
  PROMPT_DISMISSED_INTERCESSION: 'pref.prompt_dismissed.intercession',
  PROMPT_DISMISSED_LEYAANA: 'pref.prompt_dismissed.leyaana',
  PROMPT_DISMISSED_GRATITUDE: 'pref.prompt_dismissed.gratitude',
  PROMPT_DISMISSED_READING_PLAN: 'pref.prompt_dismissed.reading_plan',
  WIDGET_LEYAANA_TAP_HINT_SEEN: 'widget.leyaana_tap_hint_seen',
  WIDGET_MEMORIZE_TAP_HINT_SEEN: 'widget.memorize_tap_hint_seen',
  TOUR_SEEN_LEYAANA: 'help.tour_seen.leyaana',
  TOUR_SEEN_MEMORIZE: 'help.tour_seen.memorize',
  TOUR_SEEN_INTERCESSION: 'help.tour_seen.intercession',
  TOUR_SEEN_GRATITUDE: 'help.tour_seen.gratitude',
  TOUR_SEEN_READING_PLAN: 'help.tour_seen.reading_plan',
  LOCK_ENABLED: 'security.lock_enabled',
  LOCK_TIMEOUT_SEC: 'security.lock_timeout_sec',
  LAST_BACKGROUND_AT: 'security.last_background_at',
  DRIVE_INITIAL_SYNC_DONE: 'sync.drive_initial_sync_done',
  DRIVE_LAST_SYNC_AT: 'sync.drive_last_sync_at',
  SHARE_PROMPT_COMPLETED: 'pref.share_prompt_completed',
  SHARE_PROMPT_LATER: 'pref.share_prompt_later',
  SHARE_PROMPT_LAST_SHOWN_AT: 'pref.share_prompt_last_shown_at',
  PLAYBACK_MODE: 'pref.playback_mode',
  WHATS_NEW_SEEN: 'pref.whats_new_seen',
  APP_LANGUAGE: 'pref.app_language',
  CONTENT_LANGUAGE: 'sync.content_language',
} as const;

export function getOnboardingCompleted(): boolean {
  return storage.getBoolean(STORAGE_KEYS.ONBOARDING_COMPLETED) ?? false;
}

/**
 * UI + content language chosen by the user (device-local), or null when never
 * saved (first launch: `lib/i18n/boot.ts` resolves it from the phone language
 * and saves it). Read once at startup; changing it goes through
 * `changeAppLanguage`, which restarts the app.
 */
export function getSavedAppLanguage(): AppLanguage | null {
  const v = storage.getString(STORAGE_KEYS.APP_LANGUAGE);
  return isAppLanguage(v) ? v : null;
}

export function setAppLanguage(lang: AppLanguage): void {
  storage.set(STORAGE_KEYS.APP_LANGUAGE, lang);
}
