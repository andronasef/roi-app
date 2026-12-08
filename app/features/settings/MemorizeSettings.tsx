import { Bell, BookOpen, Clock, Minus, Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { db, deviceClock } from '../db/client';
import {
  ArabicTimePickerModal,
  formatArabicTime12h,
} from '../gratitude/ArabicPickers';
import { syncMemorizeReminderSchedule } from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import { AddWidgetRow } from './WidgetsScreen';
import {
  getMemorizeToolSettings,
  setMemorizeToolSettings,
  type MemorizeToolSettings,
} from './tool-reminders';
import { localDigits } from '../../lib/i18n/language';
import { S } from './strings';

const CAP_MIN = 1;
const CAP_MAX = 20;

/** حفظ الآيات: review reminder on/off + time, and the daily new-verse cap. */
export function MemorizeSettings() {
  const { profile } = useProfile();
  const [settings, setSettings] = useState<MemorizeToolSettings>(() =>
    getMemorizeToolSettings(db),
  );
  const [timeOpen, setTimeOpen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const apply = useCallback(async (next: MemorizeToolSettings) => {
    const result = await syncMemorizeReminderSchedule({
      enabled: next.reminderEnabled,
      hour: next.reminderHour,
      minute: next.reminderMinute,
    });
    if (!result.ok) {
      setPermissionDenied(true);
      next = { ...next, reminderEnabled: false };
    } else {
      setPermissionDenied(false);
    }
    setSettings(setMemorizeToolSettings(db, deviceClock, next));
  }, []);

  const toggle = (reminderEnabled: boolean) =>
    void apply({ ...settings, reminderEnabled });

  const stepCap = (delta: number) => {
    const dailyNewCap = Math.max(
      CAP_MIN,
      Math.min(CAP_MAX, settings.dailyNewCap + delta),
    );
    if (dailyNewCap !== settings.dailyNewCap) {
      setSettings(
        setMemorizeToolSettings(db, deviceClock, { ...settings, dailyNewCap }),
      );
    }
  };

  const stepButton = (delta: number, icon: typeof Plus, label: string) => {
    const disabled =
      delta < 0
        ? settings.dailyNewCap <= CAP_MIN
        : settings.dailyNewCap >= CAP_MAX;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => stepCap(delta)}
        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-background active:opacity-80 disabled:opacity-40"
      >
        <Icon as={icon} size={16} className="text-foreground" />
      </Pressable>
    );
  };

  return (
    <SettingsPage
      title={S.memorizeSettingsTitle}
      overlays={
        <ArabicTimePickerModal
          open={timeOpen}
          onOpenChange={setTimeOpen}
          hour={settings.reminderHour}
          minute={settings.reminderMinute}
          title={S.reviewTime}
          onConfirm={(reminderHour, reminderMinute) =>
            void apply({ ...settings, reminderHour, reminderMinute })
          }
        />
      }
    >
      <SettingsGroup>
        <SettingsRow
          icon={Bell}
          label={S.reviewReminder}
          onPress={() => toggle(!settings.reminderEnabled)}
          trailing={
            <ThemedSwitch
              value={settings.reminderEnabled}
              onValueChange={toggle}
              accessibilityRole="switch"
              accessibilityLabel={S.reviewReminder}
              accessibilityState={{ checked: settings.reminderEnabled }}
            />
          }
        />
        <SettingsRow
          icon={Clock}
          label={S.reviewTime}
          value={formatArabicTime12h(
            settings.reminderHour,
            settings.reminderMinute,
          )}
          onPress={() => setTimeOpen(true)}
        />
      </SettingsGroup>
      {permissionDenied ? (
        <Text className="text-start text-sm text-destructive">
          {uiCopy('notificationDeniedError', profile.gender)}
        </Text>
      ) : null}

      <SettingsGroup>
        <View className="min-h-[52px] flex-row items-center gap-3 px-4 py-3">
          <View className="h-8 w-8 items-center justify-center rounded-lg bg-muted">
            <Icon as={BookOpen} size={18} className="text-accent" />
          </View>
          <Text className="flex-1 text-start text-base text-foreground">
            {S.dailyNewCap}
          </Text>
          <View className="flex-row items-center gap-2">
            {stepButton(-1, Minus, S.decreaseDailyNewCap)}
            <Text className="min-w-[28px] text-center text-base font-bold text-foreground">
              {localDigits(settings.dailyNewCap)}
            </Text>
            {stepButton(1, Plus, S.increaseDailyNewCap)}
          </View>
        </View>
      </SettingsGroup>
      <SettingsGroup>
        <AddWidgetRow tool="memorize" />
      </SettingsGroup>
    </SettingsPage>
  );
}
