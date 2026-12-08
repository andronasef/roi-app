import { Bell, Clock } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Text } from '../../components/ui/text';
import { db, deviceClock } from '../db/client';
import {
  ArabicTimePickerModal,
  formatArabicTime12h,
} from '../gratitude/ArabicPickers';
import {
  syncReadingPlanReminderSchedule,
  type DailyToolReminderSettings,
} from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { S as R } from '../reading-plan/strings';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import { AddWidgetRow } from './WidgetsScreen';
import {
  getReadingPlanReminderSettings,
  setReadingPlanReminderSettings,
} from './tool-reminders';

/** خطة القراية: the daily reading reminder (opt-in, user-chosen time). */
export function ReadingPlanSettings() {
  const { profile } = useProfile();
  const [reminder, setReminder] = useState<DailyToolReminderSettings>(() =>
    getReadingPlanReminderSettings(db),
  );
  const [timeOpen, setTimeOpen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const applyReminder = useCallback(async (next: DailyToolReminderSettings) => {
    const result = await syncReadingPlanReminderSchedule(next);
    if (!result.ok) {
      setPermissionDenied(true);
      next = { ...next, enabled: false };
    } else {
      setPermissionDenied(false);
    }
    setReminder(setReadingPlanReminderSettings(db, deviceClock, next));
  }, []);

  const toggle = (enabled: boolean) => void applyReminder({ ...reminder, enabled });

  return (
    <SettingsPage
      title={R.settingsTitle}
      overlays={
        <ArabicTimePickerModal
          open={timeOpen}
          onOpenChange={setTimeOpen}
          hour={reminder.hour}
          minute={reminder.minute}
          title={R.reminderTime}
          onConfirm={(hour, minute) =>
            void applyReminder({ ...reminder, hour, minute })
          }
        />
      }
    >
      <SettingsGroup>
        <SettingsRow
          icon={Bell}
          label={R.reminder}
          onPress={() => toggle(!reminder.enabled)}
          trailing={
            <ThemedSwitch
              value={reminder.enabled}
              onValueChange={toggle}
              accessibilityRole="switch"
              accessibilityLabel={R.reminder}
              accessibilityState={{ checked: reminder.enabled }}
            />
          }
        />
        <SettingsRow
          icon={Clock}
          label={R.reminderTime}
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
        <AddWidgetRow tool="readingPlan" />
      </SettingsGroup>
    </SettingsPage>
  );
}
