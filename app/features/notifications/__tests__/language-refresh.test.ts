import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  kv: new Map<string, string>(),
  ids: new Map<string, string | null>(),
  granted: true,
  sync: {
    gratitude: vi.fn(async () => ({ ok: true })),
    memorize: vi.fn(async () => ({ ok: true })),
    intercession: vi.fn(async () => ({ ok: true })),
    leyaana: vi.fn(async () => ({ ok: true })),
    readingPlan: vi.fn(async () => ({ ok: true })),
  },
}));

vi.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => ({ granted: mocks.granted }),
}));
vi.mock('../../../services/storage', () => ({
  storage: {
    getString: (k: string) => mocks.kv.get(k),
    set: (k: string, v: string) => mocks.kv.set(k, v),
  },
  getGratitudeNotificationId: () => mocks.ids.get('gratitude') ?? null,
  getNotificationId: (k: string) => mocks.ids.get(k) ?? null,
}));
vi.mock('../../gratitude/repository', () => ({
  getGratitudeReminderSettings: () => ({ enabled: true, hour: 21, minute: 0 }),
}));
vi.mock('../../memorize/repository', () => ({
  getMemorizeSettings: () => ({ reminderEnabled: true, reminderHour: 19, reminderMinute: 30 }),
}));
vi.mock('../../settings/tool-reminders', () => ({
  getIntercessionReminderSettings: () => ({ enabled: false, hour: 20, minute: 0 }),
  getLeyaanaReminderSettings: () => ({ weeklyEnabled: true, dailyEnabled: false, monthlyEnabled: false }),
  getReadingPlanReminderSettings: () => ({ enabled: true, hour: 8, minute: 0 }),
}));
vi.mock('../scheduler', () => ({
  syncGratitudeReminderSchedule: mocks.sync.gratitude,
  syncMemorizeReminderSchedule: mocks.sync.memorize,
  syncIntercessionReminderSchedule: mocks.sync.intercession,
  syncLeyaanaReminderSchedules: mocks.sync.leyaana,
  syncReadingPlanReminderSchedule: mocks.sync.readingPlan,
}));

import { setCurrentLanguage } from '../../../lib/i18n/language';
import { refreshRemindersForLanguage } from '../language-refresh';

const db = {} as never;
const syncCalls = () => Object.values(mocks.sync).reduce((n, f) => n + f.mock.calls.length, 0);

describe('refreshRemindersForLanguage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.kv.clear();
    mocks.ids.clear();
    mocks.granted = true;
    setCurrentLanguage('ar');
  });

  it('does nothing for Arabic reminders scheduled before the marker existed', async () => {
    mocks.ids.set('gratitude', 'g1');
    await refreshRemindersForLanguage(db);
    expect(syncCalls()).toBe(0);
  });

  it('reschedules every tool from saved settings after switching to English', async () => {
    mocks.ids.set('memorize', 'm1');
    setCurrentLanguage('en');
    await refreshRemindersForLanguage(db);
    expect(mocks.sync.gratitude).toHaveBeenCalledWith({ enabled: true, hour: 21, minute: 0 });
    expect(mocks.sync.memorize).toHaveBeenCalledWith({ enabled: true, hour: 19, minute: 30 });
    expect(mocks.sync.intercession).toHaveBeenCalledTimes(1);
    expect(mocks.sync.leyaana).toHaveBeenCalledTimes(1);
    expect(mocks.sync.readingPlan).toHaveBeenCalledWith({ enabled: true, hour: 8, minute: 0 });
    expect(mocks.kv.get('notif.language')).toBe('en');

    vi.clearAllMocks();
    await refreshRemindersForLanguage(db);
    expect(syncCalls()).toBe(0);
  });

  it('only records the language when nothing is scheduled', async () => {
    setCurrentLanguage('en');
    await refreshRemindersForLanguage(db);
    expect(syncCalls()).toBe(0);
    expect(mocks.kv.get('notif.language')).toBe('en');
  });

  it('never asks for permission; retries on a later start when not granted', async () => {
    mocks.ids.set('gratitude', 'g1');
    mocks.granted = false;
    setCurrentLanguage('en');
    await refreshRemindersForLanguage(db);
    expect(syncCalls()).toBe(0);
    expect(mocks.kv.get('notif.language')).toBeUndefined();
  });
});
