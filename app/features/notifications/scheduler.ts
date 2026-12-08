import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { pick } from '../../lib/i18n/language';
import {
  getGratitudeNotificationId,
  getNotificationId,
  setGratitudeNotificationId,
  setNotificationId,
  type NotificationIdKey,
} from '../../services/storage';
import type { GratitudeReminderSettings } from '../gratitude/models';

export const GRATITUDE_CHANNEL_ID = 'daily-reminders';

/**
 * Static generic copy only: never embeds gratitude, verse, or prayer/person text (D-07, SET-04, T-06-03).
 * In the app language at scheduling time; after a language change
 * `refreshRemindersForLanguage` (language-refresh.ts) reschedules them.
 */
export const REMINDER_COPY = pick({
  ar: {
    title: 'روعي',
    gratitudeBody: 'لحظة هدوء قبل ما تنام — تحب تكتب سطر شكر النهاردة؟',
    memorizeBody: 'وقت هادي لمراجعة آياتك في روعي',
    intercessionBody: 'لحظة صلاة هادية — افتكر اللي بتصلي عشانهم',
    leyaanaBody: 'آيتك الجديدة في ليا أنا مستنياك',
    readingPlanBody: 'وقت هادي لقراية النهارده من خطتك',
  },
  en: {
    title: "Ro'i",
    gratitudeBody: 'A quiet moment before you sleep. Would you like to write a line of thanks today?',
    memorizeBody: "A quiet moment to review your verses in Ro'i",
    intercessionBody: 'A quiet moment of prayer. Remember the people you pray for',
    leyaanaBody: 'Your new verse is waiting for you in For Me',
    readingPlanBody: "A quiet moment for today's reading from your plan",
  },
});

/** Android notification channel name (shown in the system notification settings). */
const REMINDER_CHANNEL_NAME = pick({ ar: 'التذكيرات اليومية', en: 'Daily reminders' });

// Expo SDK 58 shows foreground notifications by default; make it explicit (Pitfall 5).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Ask for OS notification permission (only ever called after the user opts in). */
export async function ensureReminderPermissions(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function ensureAndroidReminderChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(GRATITUDE_CHANNEL_ID, {
      name: REMINDER_CHANNEL_NAME,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

async function cancelNotificationByKey(
  key: NotificationIdKey,
  explicitId?: string | null,
): Promise<void> {
  const target =
    explicitId ??
    (key === 'gratitude' ? getGratitudeNotificationId() : getNotificationId(key));
  if (target) {
    await Notifications.cancelScheduledNotificationAsync(target).catch(
      () => undefined,
    );
  }
  if (key === 'gratitude') {
    setGratitudeNotificationId(null);
  } else {
    setNotificationId(key, null);
  }
}

/** Cancel the scheduled gratitude reminder (given id or the one stored in MMKV). */
export async function cancelGratitudeReminder(
  id?: string | null,
): Promise<void> {
  await cancelNotificationByKey('gratitude', id);
}

/** Schedule the repeating daily reminder, replacing any previous one. Returns the new id. */
export async function scheduleDailyGratitudeReminder(
  hour: number,
  minute: number,
  previousId?: string | null,
): Promise<string> {
  if (previousId) {
    await Notifications.cancelScheduledNotificationAsync(previousId).catch(
      () => undefined,
    );
  }
  await ensureAndroidReminderChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: REMINDER_COPY.title, body: REMINDER_COPY.gratitudeBody },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: GRATITUDE_CHANNEL_ID,
    },
  });
}

export type NotificationSyncResult =
  | { ok: true }
  | { ok: false; reason: 'permission_denied' };

export type GratitudeSyncResult = NotificationSyncResult;

/**
 * Make the OS schedule match the settings. Disabled: cancel only (never asks for permission).
 * Enabled: request permission, then replace the previous schedule.
 */
export async function syncGratitudeReminderSchedule(
  next: GratitudeReminderSettings,
): Promise<GratitudeSyncResult> {
  if (!next.enabled) {
    await cancelGratitudeReminder();
    return { ok: true };
  }
  if (!(await ensureReminderPermissions())) {
    await cancelGratitudeReminder();
    return { ok: false, reason: 'permission_denied' };
  }
  const id = await scheduleDailyGratitudeReminder(
    next.hour,
    next.minute,
    getGratitudeNotificationId(),
  );
  setGratitudeNotificationId(id);
  return { ok: true };
}

export interface DailyToolReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

async function syncDailyToolReminder(
  key: 'memorize' | 'intercession' | 'reading_plan',
  body: string,
  next: DailyToolReminderSettings,
): Promise<NotificationSyncResult> {
  if (!next.enabled) {
    await cancelNotificationByKey(key);
    return { ok: true };
  }
  if (!(await ensureReminderPermissions())) {
    await cancelNotificationByKey(key);
    return { ok: false, reason: 'permission_denied' };
  }
  const previousId = getNotificationId(key);
  if (previousId) {
    await Notifications.cancelScheduledNotificationAsync(previousId).catch(
      () => undefined,
    );
  }
  await ensureAndroidReminderChannel();
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: REMINDER_COPY.title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: next.hour,
      minute: next.minute,
      channelId: GRATITUDE_CHANNEL_ID,
    },
  });
  setNotificationId(key, id);
  return { ok: true };
}

/** Sync daily **حفظ الآيات** review reminder (default 19:00, opt-in D-05/D-06). */
export async function syncMemorizeReminderSchedule(
  next: DailyToolReminderSettings,
): Promise<NotificationSyncResult> {
  return syncDailyToolReminder('memorize', REMINDER_COPY.memorizeBody, next);
}

/** Sync daily **تشفع** prayer reminder (default 20:00, opt-in D-05/D-06). */
export async function syncIntercessionReminderSchedule(
  next: DailyToolReminderSettings,
): Promise<NotificationSyncResult> {
  return syncDailyToolReminder(
    'intercession',
    REMINDER_COPY.intercessionBody,
    next,
  );
}

/**
 * Sync the daily **خطة القراية** reminder (default 08:00, opt-in). Static text: a
 * scheduled notification cannot know today's chapters.
 */
export async function syncReadingPlanReminderSchedule(
  next: DailyToolReminderSettings,
): Promise<NotificationSyncResult> {
  return syncDailyToolReminder(
    'reading_plan',
    REMINDER_COPY.readingPlanBody,
    next,
  );
}

export interface LeyaanaReminderSettings {
  weeklyEnabled: boolean;
  weeklyHour?: number;
  weeklyMinute?: number;
  dailyEnabled: boolean;
  dailyHour?: number;
  dailyMinute?: number;
  monthlyEnabled: boolean;
  monthlyHour?: number;
  monthlyMinute?: number;
}

/**
 * Sync **ليا أنا** weekly (Saturday 09:00 default), daily, and monthly (1st of month)
 * repeating notifications. All start OFF; permission is requested only when enabling at least one.
 */
export async function syncLeyaanaReminderSchedules(
  next: LeyaanaReminderSettings,
): Promise<NotificationSyncResult> {
  const anyEnabled =
    next.weeklyEnabled || next.dailyEnabled || next.monthlyEnabled;

  if (!anyEnabled) {
    await Promise.all([
      cancelNotificationByKey('leyaana_weekly'),
      cancelNotificationByKey('leyaana_daily'),
      cancelNotificationByKey('leyaana_monthly'),
    ]);
    return { ok: true };
  }

  if (!(await ensureReminderPermissions())) {
    await Promise.all([
      cancelNotificationByKey('leyaana_weekly'),
      cancelNotificationByKey('leyaana_daily'),
      cancelNotificationByKey('leyaana_monthly'),
    ]);
    return { ok: false, reason: 'permission_denied' };
  }

  await ensureAndroidReminderChannel();

  // 1. Weekly (Saturday = 7 in Expo 1=Sunday..7=Saturday, default 09:00)
  if (next.weeklyEnabled) {
    await cancelNotificationByKey('leyaana_weekly');
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: REMINDER_COPY.title,
        body: REMINDER_COPY.leyaanaBody,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 7,
        hour: next.weeklyHour ?? 9,
        minute: next.weeklyMinute ?? 0,
        channelId: GRATITUDE_CHANNEL_ID,
      },
    });
    setNotificationId('leyaana_weekly', id);
  } else {
    await cancelNotificationByKey('leyaana_weekly');
  }

  // 2. Daily (optional, default 09:00)
  if (next.dailyEnabled) {
    await cancelNotificationByKey('leyaana_daily');
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: REMINDER_COPY.title,
        body: REMINDER_COPY.leyaanaBody,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: next.dailyHour ?? 9,
        minute: next.dailyMinute ?? 0,
        channelId: GRATITUDE_CHANNEL_ID,
      },
    });
    setNotificationId('leyaana_daily', id);
  } else {
    await cancelNotificationByKey('leyaana_daily');
  }

  // 3. Monthly (1st of month, default 09:00)
  if (next.monthlyEnabled) {
    await cancelNotificationByKey('leyaana_monthly');
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: REMINDER_COPY.title,
        body: REMINDER_COPY.leyaanaBody,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day: 1,
        hour: next.monthlyHour ?? 9,
        minute: next.monthlyMinute ?? 0,
        channelId: GRATITUDE_CHANNEL_ID,
      },
    });
    setNotificationId('leyaana_monthly', id);
  } else {
    await cancelNotificationByKey('leyaana_monthly');
  }

  return { ok: true };
}
