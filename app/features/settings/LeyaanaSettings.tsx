import { Bell } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Text } from '../../components/ui/text';
import ar from '../../locales/ar.json';
import { db, deviceClock } from '../db/client';
import { formatArabicTime12h } from '../gratitude/ArabicPickers';
import { syncLeyaanaReminderSchedules } from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import {
  getLeyaanaReminderSettings,
  setLeyaanaReminderSettings,
  type StoredLeyaanaReminderSettings,
} from './tool-reminders';

type ToggleKey = 'weeklyEnabled' | 'dailyEnabled' | 'monthlyEnabled';

const ROWS: readonly { key: ToggleKey; label: string; time?: true }[] = [
  { key: 'weeklyEnabled', label: 'إشعار آية الأسبوع (السبت)', time: true },
  { key: 'dailyEnabled', label: 'إشعار آية اليوم' },
  { key: 'monthlyEnabled', label: 'إشعار آية الشهر' },
];

/** ليا أنا: weekly / daily / monthly verse notifications. */
export function LeyaanaSettings() {
  const { profile } = useProfile();
  const [settings, setSettings] = useState<StoredLeyaanaReminderSettings>(() =>
    getLeyaanaReminderSettings(db),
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

  return (
    <SettingsPage title={`إعدادات ${ar.leyaanaTitle}`}>
      <SettingsGroup>
        {ROWS.map(({ key, label, time }) => {
          const enabled = settings[key];
          const toggle = (value: boolean) =>
            void apply({ ...settings, [key]: value });
          return (
            <SettingsRow
              key={key}
              icon={Bell}
              label={label}
              value={
                time && enabled
                  ? formatArabicTime12h(
                      settings.weeklyHour,
                      settings.weeklyMinute,
                    )
                  : undefined
              }
              onPress={() => toggle(!enabled)}
              trailing={
                <ThemedSwitch
                  value={enabled}
                  onValueChange={toggle}
                  accessibilityRole="switch"
                  accessibilityLabel={label}
                  accessibilityState={{ checked: enabled }}
                />
              }
            />
          );
        })}
      </SettingsGroup>
      {permissionDenied ? (
        <Text className="text-start text-sm text-destructive">
          {uiCopy('notificationDeniedError', profile.gender)}
        </Text>
      ) : null}
    </SettingsPage>
  );
}
