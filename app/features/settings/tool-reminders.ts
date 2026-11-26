import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { SETTINGS_KEYS } from '../../constants/app';
import type { Clock, SyncDatabase } from '../db/events';
import { settings } from '../db/schema';
import type {
  DailyToolReminderSettings,
  LeyaanaReminderSettings,
} from '../notifications/scheduler';

export const memorizeToolSettingsSchema = z.object({
  reminderEnabled: z.boolean(),
  reminderHour: z.number().int().min(0).max(23),
  reminderMinute: z.number().int().min(0).max(59),
  dailyNewCap: z.number().int().min(1).max(20),
});

export type MemorizeToolSettings = z.infer<typeof memorizeToolSettingsSchema>;

export const DEFAULT_MEMORIZE_TOOL_SETTINGS: MemorizeToolSettings = {
  reminderEnabled: false,
  reminderHour: 19,
  reminderMinute: 0,
  dailyNewCap: 5,
};

export const dailyToolReminderSchema = z.object({
  enabled: z.boolean(),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
});

export const DEFAULT_INTERCESSION_REMINDER: DailyToolReminderSettings = {
  enabled: false,
  hour: 20,
  minute: 0,
};

export const leyaanaReminderSchema = z.object({
  weeklyEnabled: z.boolean(),
  weeklyHour: z.number().int().min(0).max(23),
  weeklyMinute: z.number().int().min(0).max(59),
  dailyEnabled: z.boolean(),
  dailyHour: z.number().int().min(0).max(23),
  dailyMinute: z.number().int().min(0).max(59),
  monthlyEnabled: z.boolean(),
  monthlyHour: z.number().int().min(0).max(23),
  monthlyMinute: z.number().int().min(0).max(59),
});

export type StoredLeyaanaReminderSettings = z.infer<
  typeof leyaanaReminderSchema
>;

export const DEFAULT_LEYAANA_REMINDER: StoredLeyaanaReminderSettings = {
  weeklyEnabled: false,
  weeklyHour: 9,
  weeklyMinute: 0,
  dailyEnabled: false,
  dailyHour: 9,
  dailyMinute: 0,
  monthlyEnabled: false,
  monthlyHour: 9,
  monthlyMinute: 0,
};

function readSetting<T>(
  db: SyncDatabase,
  key: string,
  schema: z.ZodType<T>,
  fallback: T,
): T {
  const row = db
    .select({ value: settings.value })
    .from(settings)
    .where(and(eq(settings.id, key), isNull(settings.deletedAt)))
    .get();
  if (!row) {
    return { ...fallback };
  }
  try {
    const parsed = schema.safeParse(JSON.parse(row.value));
    if (parsed.success) {
      return parsed.data;
    }
  } catch {
    // Fall back to defaults on corrupt JSON.
  }
  return { ...fallback };
}

function writeSetting<T>(
  db: SyncDatabase,
  clock: Clock,
  key: string,
  schema: z.ZodType<T>,
  next: T,
): T {
  const validated = schema.parse(next);
  const value = JSON.stringify(validated);
  const now = clock.now();
  db.insert(settings)
    .values({
      id: key,
      value,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    .onConflictDoUpdate({
      target: settings.id,
      set: { value, updatedAt: now, deletedAt: null },
    })
    .run();
  return validated;
}

export function getMemorizeToolSettings(
  db: SyncDatabase,
): MemorizeToolSettings {
  return readSetting(
    db,
    SETTINGS_KEYS.MEMORIZE_SETTINGS,
    memorizeToolSettingsSchema,
    DEFAULT_MEMORIZE_TOOL_SETTINGS,
  );
}

export function setMemorizeToolSettings(
  db: SyncDatabase,
  clock: Clock,
  next: MemorizeToolSettings,
): MemorizeToolSettings {
  return writeSetting(
    db,
    clock,
    SETTINGS_KEYS.MEMORIZE_SETTINGS,
    memorizeToolSettingsSchema,
    next,
  );
}

export function getIntercessionReminderSettings(
  db: SyncDatabase,
): DailyToolReminderSettings {
  return readSetting(
    db,
    SETTINGS_KEYS.INTERCESSION_REMINDER,
    dailyToolReminderSchema,
    DEFAULT_INTERCESSION_REMINDER,
  );
}

export function setIntercessionReminderSettings(
  db: SyncDatabase,
  clock: Clock,
  next: DailyToolReminderSettings,
): DailyToolReminderSettings {
  return writeSetting(
    db,
    clock,
    SETTINGS_KEYS.INTERCESSION_REMINDER,
    dailyToolReminderSchema,
    next,
  );
}

export function getLeyaanaReminderSettings(
  db: SyncDatabase,
): StoredLeyaanaReminderSettings {
  return readSetting(
    db,
    SETTINGS_KEYS.LEYAANA_REMINDER,
    leyaanaReminderSchema,
    DEFAULT_LEYAANA_REMINDER,
  );
}

export function setLeyaanaReminderSettings(
  db: SyncDatabase,
  clock: Clock,
  next: LeyaanaReminderSettings,
): StoredLeyaanaReminderSettings {
  const normalized: StoredLeyaanaReminderSettings = {
    weeklyEnabled: next.weeklyEnabled,
    weeklyHour: next.weeklyHour ?? DEFAULT_LEYAANA_REMINDER.weeklyHour,
    weeklyMinute: next.weeklyMinute ?? DEFAULT_LEYAANA_REMINDER.weeklyMinute,
    dailyEnabled: next.dailyEnabled,
    dailyHour: next.dailyHour ?? DEFAULT_LEYAANA_REMINDER.dailyHour,
    dailyMinute: next.dailyMinute ?? DEFAULT_LEYAANA_REMINDER.dailyMinute,
    monthlyEnabled: next.monthlyEnabled,
    monthlyHour: next.monthlyHour ?? DEFAULT_LEYAANA_REMINDER.monthlyHour,
    monthlyMinute: next.monthlyMinute ?? DEFAULT_LEYAANA_REMINDER.monthlyMinute,
  };
  return writeSetting(
    db,
    clock,
    SETTINGS_KEYS.LEYAANA_REMINDER,
    leyaanaReminderSchema,
    normalized,
  );
}
