import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  let idCounter = 0;
  return {
    getPermissionsAsync: vi.fn(),
    requestPermissionsAsync: vi.fn(),
    cancelScheduledNotificationAsync: vi.fn(async () => undefined),
    scheduleNotificationAsync: vi.fn(async () => `new-id-${++idCounter}`),
    setNotificationChannelAsync: vi.fn(async () => undefined),
    setNotificationHandler: vi.fn(),
    resetIdCounter: () => {
      idCounter = 0;
    },
    storedIds: new Map<string, string | null>(),
  };
});

vi.mock('expo-notifications', () => ({
  getPermissionsAsync: mocks.getPermissionsAsync,
  requestPermissionsAsync: mocks.requestPermissionsAsync,
  cancelScheduledNotificationAsync: mocks.cancelScheduledNotificationAsync,
  scheduleNotificationAsync: mocks.scheduleNotificationAsync,
  setNotificationChannelAsync: mocks.setNotificationChannelAsync,
  setNotificationHandler: mocks.setNotificationHandler,
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: {
    DAILY: 'daily',
    WEEKLY: 'weekly',
    MONTHLY: 'monthly',
  },
}));

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

vi.mock('../../../services/storage', () => ({
  getGratitudeNotificationId: () => mocks.storedIds.get('gratitude') ?? null,
  setGratitudeNotificationId: (id: string | null) => {
    mocks.storedIds.set('gratitude', id);
  },
  getNotificationId: (key: string) => mocks.storedIds.get(key) ?? null,
  setNotificationId: (key: string, id: string | null) => {
    mocks.storedIds.set(key, id);
  },
}));

import {
  GRATITUDE_CHANNEL_ID,
  REMINDER_COPY,
  syncGratitudeReminderSchedule,
  syncIntercessionReminderSchedule,
  syncLeyaanaReminderSchedules,
  syncMemorizeReminderSchedule,
} from '../scheduler';

describe('per-tool notification scheduler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resetIdCounter();
    mocks.storedIds.clear();
    mocks.getPermissionsAsync.mockResolvedValue({ granted: false });
    mocks.requestPermissionsAsync.mockResolvedValue({ granted: true });
  });

  describe('syncGratitudeReminderSchedule', () => {
    it('never requests permission when disabled, and cancels the stored id', async () => {
      mocks.storedIds.set('gratitude', 'old-id');
      const result = await syncGratitudeReminderSchedule({
        enabled: false,
        hour: 21,
        minute: 0,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.getPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-id');
      expect(mocks.storedIds.get('gratitude')).toBeNull();
    });

    it('requests permission, replaces the old id and schedules generic daily copy when enabled', async () => {
      mocks.storedIds.set('gratitude', 'old-id');
      const result = await syncGratitudeReminderSchedule({
        enabled: true,
        hour: 21,
        minute: 30,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.requestPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-id');
      expect(mocks.scheduleNotificationAsync).toHaveBeenCalledWith({
        content: {
          title: 'روعي',
          body: 'لحظة هدوء قبل ما تنام — تحب تكتب سطر شكر النهاردة؟',
        },
        trigger: {
          type: 'daily',
          hour: 21,
          minute: 30,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.storedIds.get('gratitude')).toBe('new-id-1');
    });

    it('reports permission_denied and schedules nothing when the OS refuses', async () => {
      mocks.requestPermissionsAsync.mockResolvedValue({ granted: false });
      const result = await syncGratitudeReminderSchedule({
        enabled: true,
        hour: 21,
        minute: 0,
      });

      expect(result).toEqual({ ok: false, reason: 'permission_denied' });
      expect(mocks.scheduleNotificationAsync).not.toHaveBeenCalled();
      expect(mocks.storedIds.get('gratitude')).toBeNull();
    });

    it('skips the prompt when permission is already granted', async () => {
      mocks.getPermissionsAsync.mockResolvedValue({ granted: true });
      await syncGratitudeReminderSchedule({ enabled: true, hour: 8, minute: 0 });
      expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    });
  });

  describe('syncMemorizeReminderSchedule', () => {
    it('cancels without requesting permissions when disabled', async () => {
      mocks.storedIds.set('memorize', 'mem-old');
      const result = await syncMemorizeReminderSchedule({
        enabled: false,
        hour: 19,
        minute: 0,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.getPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('mem-old');
      expect(mocks.storedIds.get('memorize')).toBeNull();
    });

    it('schedules daily 19:00 with static generic copy and persists MMKV id', async () => {
      const result = await syncMemorizeReminderSchedule({
        enabled: true,
        hour: 19,
        minute: 0,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.requestPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(mocks.scheduleNotificationAsync).toHaveBeenCalledWith({
        content: {
          title: 'روعي',
          body: 'وقت هادي لمراجعة آياتك في روعي',
        },
        trigger: {
          type: 'daily',
          hour: 19,
          minute: 0,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.storedIds.get('memorize')).toBe('new-id-1');
    });
  });

  describe('syncIntercessionReminderSchedule', () => {
    it('cancels without requesting permissions when disabled', async () => {
      mocks.storedIds.set('intercession', 'int-old');
      const result = await syncIntercessionReminderSchedule({
        enabled: false,
        hour: 20,
        minute: 0,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.getPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('int-old');
      expect(mocks.storedIds.get('intercession')).toBeNull();
    });

    it('schedules daily 20:00 with static generic copy and persists MMKV id', async () => {
      const result = await syncIntercessionReminderSchedule({
        enabled: true,
        hour: 20,
        minute: 0,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.scheduleNotificationAsync).toHaveBeenCalledWith({
        content: {
          title: 'روعي',
          body: 'لحظة صلاة هادية — افتكر اللي بتصلي عشانهم',
        },
        trigger: {
          type: 'daily',
          hour: 20,
          minute: 0,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.storedIds.get('intercession')).toBe('new-id-1');
    });
  });

  describe('syncLeyaanaReminderSchedules', () => {
    it('cancels all three without requesting permission when all are disabled', async () => {
      mocks.storedIds.set('leyaana_weekly', 'w-1');
      mocks.storedIds.set('leyaana_daily', 'd-1');
      mocks.storedIds.set('leyaana_monthly', 'm-1');

      const result = await syncLeyaanaReminderSchedules({
        weeklyEnabled: false,
        dailyEnabled: false,
        monthlyEnabled: false,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.getPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('w-1');
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('d-1');
      expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('m-1');
      expect(mocks.storedIds.get('leyaana_weekly')).toBeNull();
      expect(mocks.storedIds.get('leyaana_daily')).toBeNull();
      expect(mocks.storedIds.get('leyaana_monthly')).toBeNull();
    });

    it('schedules Saturday 09:00 weekly, daily, and 1st-of-month monthly triggers with generic copy', async () => {
      const result = await syncLeyaanaReminderSchedules({
        weeklyEnabled: true,
        dailyEnabled: true,
        monthlyEnabled: true,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.requestPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, {
        content: {
          title: 'روعي',
          body: 'آيتك الجديدة في ليا أنا مستنياك',
        },
        trigger: {
          type: 'weekly',
          weekday: 7,
          hour: 9,
          minute: 0,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(2, {
        content: {
          title: 'روعي',
          body: 'آيتك الجديدة في ليا أنا مستنياك',
        },
        trigger: {
          type: 'daily',
          hour: 9,
          minute: 0,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(3, {
        content: {
          title: 'روعي',
          body: 'آيتك الجديدة في ليا أنا مستنياك',
        },
        trigger: {
          type: 'monthly',
          day: 1,
          hour: 9,
          minute: 0,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.storedIds.get('leyaana_weekly')).toBe('new-id-1');
      expect(mocks.storedIds.get('leyaana_daily')).toBe('new-id-2');
      expect(mocks.storedIds.get('leyaana_monthly')).toBe('new-id-3');
    });

    it('uses custom hour and minute for weekly, daily, and monthly triggers', async () => {
      const result = await syncLeyaanaReminderSchedules({
        weeklyEnabled: true,
        weeklyHour: 18,
        weeklyMinute: 30,
        dailyEnabled: true,
        dailyHour: 7,
        dailyMinute: 15,
        monthlyEnabled: true,
        monthlyHour: 21,
        monthlyMinute: 45,
      });

      expect(result).toEqual({ ok: true });
      expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, {
        content: {
          title: 'روعي',
          body: 'آيتك الجديدة في ليا أنا مستنياك',
        },
        trigger: {
          type: 'weekly',
          weekday: 7,
          hour: 18,
          minute: 30,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(2, {
        content: {
          title: 'روعي',
          body: 'آيتك الجديدة في ليا أنا مستنياك',
        },
        trigger: {
          type: 'daily',
          hour: 7,
          minute: 15,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
      expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(3, {
        content: {
          title: 'روعي',
          body: 'آيتك الجديدة في ليا أنا مستنياك',
        },
        trigger: {
          type: 'monthly',
          day: 1,
          hour: 21,
          minute: 45,
          channelId: GRATITUDE_CHANNEL_ID,
        },
      });
    });
  });

  describe('static generic copy guarantee (SET-04, T-06-03)', () => {
    it('contains no interpolation tokens or dynamic placeholders', () => {
      for (const copy of Object.values(REMINDER_COPY)) {
        expect(copy).not.toMatch(/\{|\}|\$/);
      }
    });
  });
});
