import * as Notifications from 'expo-notifications';

import { DEFAULT_LANGUAGE } from '@roi/shared';

import { currentLanguage } from '../../lib/i18n/language';
import {
  getGratitudeNotificationId,
  getNotificationId,
  storage,
} from '../../services/storage';
import type { SyncDatabase } from '../db/events';
import { getGratitudeReminderSettings } from '../gratitude/repository';
import { getMemorizeSettings } from '../memorize/repository';
import {
  getIntercessionReminderSettings,
  getLeyaanaReminderSettings,
  getReadingPlanReminderSettings,
} from '../settings/tool-reminders';
import {
  syncGratitudeReminderSchedule,
  syncIntercessionReminderSchedule,
  syncLeyaanaReminderSchedules,
  syncMemorizeReminderSchedule,
  syncReadingPlanReminderSchedule,
} from './scheduler';

/** Language the scheduled reminders' text is in. Missing = Arabic (scheduled before English existed). */
const REMINDERS_LANGUAGE_KEY = 'notif.language';

function hasScheduledReminders(): boolean {
  return (
    getGratitudeNotificationId() !== null ||
    (
      [
        'memorize',
        'intercession',
        'leyaana_weekly',
        'leyaana_daily',
        'leyaana_monthly',
        'reading_plan',
      ] as const
    ).some(
      (key) => getNotificationId(key) !== null,
    )
  );
}

/**
 * Local notifications keep the text they were scheduled with. After the app
 * language changes (which restarts the app), reschedule every enabled reminder
 * once so it speaks the new language. Called on app start after migrations.
 *
 * Never asks for permission: if it is not granted it does nothing and tries
 * again on the next start. Settings are read from SQLite, the same source the
 * settings screens use, so the times and on/off state stay the same.
 */
export async function refreshRemindersForLanguage(db: SyncDatabase): Promise<void> {
  const lang = currentLanguage();
  const scheduledIn = storage.getString(REMINDERS_LANGUAGE_KEY) ?? DEFAULT_LANGUAGE;
  if (scheduledIn === lang) return;

  if (!hasScheduledReminders()) {
    storage.set(REMINDERS_LANGUAGE_KEY, lang);
    return;
  }
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const memorize = getMemorizeSettings(db);
  await syncGratitudeReminderSchedule(getGratitudeReminderSettings(db));
  await syncMemorizeReminderSchedule({
    enabled: memorize.reminderEnabled,
    hour: memorize.reminderHour,
    minute: memorize.reminderMinute,
  });
  await syncIntercessionReminderSchedule(getIntercessionReminderSettings(db));
  await syncLeyaanaReminderSchedules(getLeyaanaReminderSettings(db));
  await syncReadingPlanReminderSchedule(getReadingPlanReminderSettings(db));
  storage.set(REMINDERS_LANGUAGE_KEY, lang);
}
