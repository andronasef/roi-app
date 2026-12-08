import { ArrowDownUp, Bell, Clock } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Text } from '../../components/ui/text';
import L from '../../locales';
import { db, deviceClock } from '../db/client';
import {
  ArabicTimePickerModal,
  formatArabicTime12h,
} from '../gratitude/ArabicPickers';
import { PrayerSortDialog } from '../intercession/IntercessionDialogs';
import { PRAYER_SORTS, type PrayerSort } from '../intercession/models';
import {
  getDefaultIntercessionSort,
  setDefaultIntercessionSort,
} from '../intercession/repository';
import {
  syncIntercessionReminderSchedule,
  type DailyToolReminderSettings,
} from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import { AddWidgetRow } from './WidgetsScreen';
import {
  getIntercessionReminderSettings,
  setIntercessionReminderSettings,
} from './tool-reminders';
import { S } from './strings';

/** تشفع: default prayer sort and the daily prayer reminder. */
export function IntercessionSettings() {
  const { profile } = useProfile();
  const [defaultSort, setDefaultSort] = useState<PrayerSort>(() =>
    getDefaultIntercessionSort(db),
  );
  const [reminder, setReminder] = useState<DailyToolReminderSettings>(() =>
    getIntercessionReminderSettings(db),
  );
  const [sortOpen, setSortOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const handleChangeSort = useCallback((sort: PrayerSort) => {
    setDefaultSort(setDefaultIntercessionSort(db, deviceClock, sort));
  }, []);

  const applyReminder = useCallback(async (next: DailyToolReminderSettings) => {
    const result = await syncIntercessionReminderSchedule(next);
    if (!result.ok) {
      setPermissionDenied(true);
      next = { ...next, enabled: false };
    } else {
      setPermissionDenied(false);
    }
    setReminder(setIntercessionReminderSettings(db, deviceClock, next));
  }, []);

  const toggle = (enabled: boolean) => void applyReminder({ ...reminder, enabled });

  return (
    <SettingsPage
      title={S.intercessionSettingsTitle}
      overlays={
        <>
          <PrayerSortDialog
            open={sortOpen}
            onOpenChange={setSortOpen}
            selectedSort={defaultSort}
            onSelectSort={handleChangeSort}
          />
          <ArabicTimePickerModal
            open={timeOpen}
            onOpenChange={setTimeOpen}
            hour={reminder.hour}
            minute={reminder.minute}
            title={S.intercessionPrayerTime}
            onConfirm={(hour, minute) =>
              void applyReminder({ ...reminder, hour, minute })
            }
          />
        </>
      }
    >
      <SettingsGroup>
        <SettingsRow
          icon={ArrowDownUp}
          label={L.settingsIntercessionSort}
          value={PRAYER_SORTS.find((o) => o.id === defaultSort)?.label}
          onPress={() => setSortOpen(true)}
        />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow
          icon={Bell}
          label={S.intercessionReminder}
          onPress={() => toggle(!reminder.enabled)}
          trailing={
            <ThemedSwitch
              value={reminder.enabled}
              onValueChange={toggle}
              accessibilityRole="switch"
              accessibilityLabel={S.intercessionReminder}
              accessibilityState={{ checked: reminder.enabled }}
            />
          }
        />
        <SettingsRow
          icon={Clock}
          label={S.intercessionPrayerTime}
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
        <AddWidgetRow tool="intercession" />
      </SettingsGroup>
    </SettingsPage>
  );
}
