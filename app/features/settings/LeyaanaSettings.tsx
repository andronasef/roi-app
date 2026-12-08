import { Bell, Clock } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Text } from '../../components/ui/text';
import L from '../../locales';
import { db, deviceClock } from '../db/client';
import {
  ArabicTimePickerModal,
  formatArabicTime12h,
} from '../gratitude/ArabicPickers';
import { syncLeyaanaReminderSchedules } from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import { AddWidgetRow } from './WidgetsScreen';
import {
  getLeyaanaReminderSettings,
  setLeyaanaReminderSettings,
  type StoredLeyaanaReminderSettings,
} from './tool-reminders';
import { S } from './strings';

type ReminderPeriod = 'weekly' | 'daily' | 'monthly';

interface LeyaanaReminderRowConfig {
  id: ReminderPeriod;
  enabledKey: 'weeklyEnabled' | 'dailyEnabled' | 'monthlyEnabled';
  hourKey: 'weeklyHour' | 'dailyHour' | 'monthlyHour';
  minuteKey: 'weeklyMinute' | 'dailyMinute' | 'monthlyMinute';
  label: string;
  timeLabel: string;
}

const REMINDER_ROWS: readonly LeyaanaReminderRowConfig[] = [
  {
    id: 'weekly',
    enabledKey: 'weeklyEnabled',
    hourKey: 'weeklyHour',
    minuteKey: 'weeklyMinute',
    label: S.weeklyReminder,
    timeLabel: S.weeklyReminderTime,
  },
  {
    id: 'daily',
    enabledKey: 'dailyEnabled',
    hourKey: 'dailyHour',
    minuteKey: 'dailyMinute',
    label: S.dailyReminder,
    timeLabel: S.dailyReminderTime,
  },
  {
    id: 'monthly',
    enabledKey: 'monthlyEnabled',
    hourKey: 'monthlyHour',
    minuteKey: 'monthlyMinute',
    label: S.monthlyReminder,
    timeLabel: S.monthlyReminderTime,
  },
];

/** ليا أنا: weekly / daily / monthly verse notifications with configurable times. */
export function LeyaanaSettings() {
  const { profile } = useProfile();
  const [settings, setSettings] = useState<StoredLeyaanaReminderSettings>(() =>
    getLeyaanaReminderSettings(db),
  );
  const [editingPeriod, setEditingPeriod] = useState<ReminderPeriod | null>(
    null,
  );
  const [permissionDenied, setPermissionDenied] = useState(false);

  const apply = useCallback(async (next: StoredLeyaanaReminderSettings) => {
    const result = await syncLeyaanaReminderSchedules(next);
    if (!result.ok) {
      setPermissionDenied(true);
      next = {
        ...next,
        weeklyEnabled: false,
        dailyEnabled: false,
        monthlyEnabled: false,
      };
    } else {
      setPermissionDenied(false);
    }
    setSettings(setLeyaanaReminderSettings(db, deviceClock, next));
  }, []);

  const activeConfig =
    REMINDER_ROWS.find((row) => row.id === editingPeriod) ?? null;

  return (
    <SettingsPage
      title={S.leyaanaSettingsTitle(L.leyaanaTitle)}
      overlays={
        <ArabicTimePickerModal
          open={activeConfig !== null}
          onOpenChange={(open) => {
            if (!open) {
              setEditingPeriod(null);
            }
          }}
          hour={activeConfig ? settings[activeConfig.hourKey] : 9}
          minute={activeConfig ? settings[activeConfig.minuteKey] : 0}
          title={activeConfig?.timeLabel}
          onConfirm={(hour, minute) => {
            if (!activeConfig) {
              return;
            }
            void apply({
              ...settings,
              [activeConfig.hourKey]: hour,
              [activeConfig.minuteKey]: minute,
            });
          }}
        />
      }
    >
      {REMINDER_ROWS.map((row) => {
        const enabled = settings[row.enabledKey];
        const toggle = (value: boolean) =>
          void apply({ ...settings, [row.enabledKey]: value });
        return (
          <SettingsGroup key={row.id}>
            <SettingsRow
              icon={Bell}
              label={row.label}
              onPress={() => toggle(!enabled)}
              trailing={
                <ThemedSwitch
                  value={enabled}
                  onValueChange={toggle}
                  accessibilityRole="switch"
                  accessibilityLabel={row.label}
                  accessibilityState={{ checked: enabled }}
                />
              }
            />
            <SettingsRow
              icon={Clock}
              label={row.timeLabel}
              value={formatArabicTime12h(
                settings[row.hourKey],
                settings[row.minuteKey],
              )}
              onPress={() => setEditingPeriod(row.id)}
            />
          </SettingsGroup>
        );
      })}
      {permissionDenied ? (
        <Text className="text-start text-sm text-destructive">
          {uiCopy('notificationDeniedError', profile.gender)}
        </Text>
      ) : null}
      <SettingsGroup>
        <AddWidgetRow tool="leyaana" />
      </SettingsGroup>
    </SettingsPage>
  );
}
