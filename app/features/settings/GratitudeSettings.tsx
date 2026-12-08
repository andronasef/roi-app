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
import type { GratitudeReminderSettings } from '../gratitude/models';
import {
  getGratitudeReminderSettings,
  setGratitudeReminderSettings,
} from '../gratitude/repository';
import { syncGratitudeReminderSchedule } from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import { AddWidgetRow } from './WidgetsScreen';
import { S } from './strings';

/** دفتر الشكر: nightly reminder on/off + time (D-11, D-12). */
export function GratitudeSettings() {
  const { profile } = useProfile();
  const [reminder, setReminder] = useState<GratitudeReminderSettings>(() =>
    getGratitudeReminderSettings(db),
  );
  const [timeOpen, setTimeOpen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const applyReminder = useCallback(async (next: GratitudeReminderSettings) => {
    const result = await syncGratitudeReminderSchedule(next);
    if (!result.ok) {
      // D-12: OS permission refused, keep the switch off and explain.
      setPermissionDenied(true);
      next = { ...next, enabled: false };
    } else {
      setPermissionDenied(false);
    }
    setReminder(setGratitudeReminderSettings(db, deviceClock, next));
  }, []);

  const toggle = (enabled: boolean) => void applyReminder({ ...reminder, enabled });

  return (
    <SettingsPage
      title={S.gratitudeSettingsTitle}
      overlays={
        <ArabicTimePickerModal
          open={timeOpen}
          onOpenChange={setTimeOpen}
          hour={reminder.hour}
          minute={reminder.minute}
          onConfirm={(hour, minute) =>
            void applyReminder({ ...reminder, hour, minute })
          }
        />
      }
    >
      <SettingsGroup>
        <SettingsRow
          icon={Bell}
          label={L.settingsGratitudeReminder}
          onPress={() => toggle(!reminder.enabled)}
          trailing={
            <ThemedSwitch
              value={reminder.enabled}
              onValueChange={toggle}
              accessibilityRole="switch"
              accessibilityLabel={L.settingsGratitudeReminder}
              accessibilityState={{ checked: reminder.enabled }}
            />
          }
        />
        <SettingsRow
          icon={Clock}
          label={L.settingsReminderTime}
          value={formatArabicTime12h(reminder.hour, reminder.minute)}
          onPress={() => setTimeOpen(true)}
        />
      </SettingsGroup>
      {permissionDenied ? (
        <Text className="text-start text-sm text-destructive">
          {uiCopy('notificationDeniedError', profile.gender)}
        </Text>
      ) : null}
      <SettingsGroup>
        <AddWidgetRow tool="gratitude" />
      </SettingsGroup>
    </SettingsPage>
  );
}
