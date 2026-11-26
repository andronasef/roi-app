import { toArabicDigits } from '@roi/shared';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import {
  Bell,
  BookOpen,
  Clock,
  ExternalLink,
  Heart,
  HelpCircle,
  MessageCircle,
  Minus,
  Palette,
  Plus,
  Share2,
  UserRound,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { ROUTES, SUPPORT_URLS } from '../../constants/app';
import { PRESETS } from '../../constants/appearance';
import { useAppearance } from '../../hooks/use-appearance';
import { useThemePreference } from '../../hooks/use-theme-preference';
import ar from '../../locales/ar.json';
import { db, deviceClock } from '../db/client';
import { getGoogleAccountStatus } from '../google/auth';
import {
  ArabicTimePickerModal,
  formatArabicTime12h,
} from '../gratitude/ArabicPickers';
import { getGratitudeReminderSettings } from '../gratitude/repository';
import { HOME_REGISTRY } from '../home/registry';
import { PRAYER_SORTS } from '../intercession/models';
import { getDefaultIntercessionSort } from '../intercession/repository';
import {
  syncIntercessionReminderSchedule,
  syncLeyaanaReminderSchedules,
  syncMemorizeReminderSchedule,
  type DailyToolReminderSettings,
} from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { useScriptureSize } from '../scripture/scripture';
import { FONT_UI, THEME_OPTIONS_UI } from './options';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import {
  buildShareMessage,
  formatAppVersionLabel,
  openSupportUrl,
} from './support';
import {
  getIntercessionReminderSettings,
  getLeyaanaReminderSettings,
  getMemorizeToolSettings,
  setIntercessionReminderSettings,
  setLeyaanaReminderSettings,
  setMemorizeToolSettings,
  type MemorizeToolSettings,
  type StoredLeyaanaReminderSettings,
} from './tool-reminders';

type ActiveTimePicker = 'memorize' | 'intercession' | null;

function readToolSummaries() {
  const reminder = getGratitudeReminderSettings(db);
  const sort = getDefaultIntercessionSort(db);
  return {
    sort: PRAYER_SORTS.find((o) => o.id === sort)?.label,
    reminder: reminder.enabled
      ? formatArabicTime12h(reminder.hour, reminder.minute)
      : ar.settingsReminderOff,
  };
}

/**
 * Settings list (SET-01..SET-04): grouped rows, per-tool opt-in reminders &
 * daily new-verse cap, support actions, and app version footer.
 */
export function SettingsScreen() {
  const { theme } = useThemePreference();
  const { preset } = useAppearance();
  const { fontCandidate } = useScriptureSize();
  const { profile, refreshProfile } = useProfile();

  const [tools, setTools] = useState(readToolSummaries);
  const [memorize, setMemorize] = useState<MemorizeToolSettings>(() =>
    getMemorizeToolSettings(db),
  );
  const [intercessionReminder, setIntercessionReminder] =
    useState<DailyToolReminderSettings>(() =>
      getIntercessionReminderSettings(db),
    );
  const [leyaanaReminder, setLeyaanaReminder] =
    useState<StoredLeyaanaReminderSettings>(() =>
      getLeyaanaReminderSettings(db),
    );
  const [activeTimePicker, setActiveTimePicker] =
    useState<ActiveTimePicker>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const [googleConnected, setGoogleConnected] = useState(false);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const [isRunningSupportAction, setIsRunningSupportAction] = useState(false);
  const supportActionLockRef = useRef(false);

  // Summaries change on the sub-pages; re-read them whenever the list is shown.
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      setTools(readToolSummaries());
      setMemorize(getMemorizeToolSettings(db));
      setIntercessionReminder(getIntercessionReminderSettings(db));
      setLeyaanaReminder(getLeyaanaReminderSettings(db));
      let active = true;
      void getGoogleAccountStatus().then((status) => {
        if (active) {
          setGoogleConnected(status.signedIn && status.hasDriveScope);
        }
      });
      return () => {
        active = false;
      };
    }, [refreshProfile]),
  );

  const applyMemorize = useCallback(async (next: MemorizeToolSettings) => {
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
    setMemorize(setMemorizeToolSettings(db, deviceClock, next));
  }, []);

  const stepMemorizeCap = useCallback(
    (delta: number) => {
      const clamped = Math.max(1, Math.min(20, memorize.dailyNewCap + delta));
      if (clamped === memorize.dailyNewCap) {
        return;
      }
      setMemorize(
        setMemorizeToolSettings(db, deviceClock, {
          ...memorize,
          dailyNewCap: clamped,
        }),
      );
    },
    [memorize],
  );

  const applyIntercessionReminder = useCallback(
    async (next: DailyToolReminderSettings) => {
      const result = await syncIntercessionReminderSchedule(next);
      if (!result.ok) {
        setPermissionDenied(true);
        next = { ...next, enabled: false };
      } else {
        setPermissionDenied(false);
      }
      setIntercessionReminder(
        setIntercessionReminderSettings(db, deviceClock, next),
      );
    },
    [],
  );

  const applyLeyaanaReminder = useCallback(
    async (next: StoredLeyaanaReminderSettings) => {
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
      setLeyaanaReminder(setLeyaanaReminderSettings(db, deviceClock, next));
    },
    [],
  );

  // url null = share sheet; otherwise open the external link.
  const runSupportAction = useCallback(async (url: string | null) => {
    if (supportActionLockRef.current) {
      return;
    }
    supportActionLockRef.current = true;
    setIsRunningSupportAction(true);
    setSupportNotice(null);

    try {
      if (url === null) {
        await Share.share({ message: buildShareMessage(SUPPORT_URLS.share) });
      } else if (!(await openSupportUrl(url)).ok) {
        setSupportNotice('تعذر فتح الرابط دلوقتي — تأكد من الاتصال وحاول تاني');
      }
    } catch {
      setSupportNotice('تعذر فتح نافذة المشاركة دلوقتي — جرّب تاني بعد شوية');
    } finally {
      supportActionLockRef.current = false;
      setIsRunningSupportAction(false);
    }
  }, []);

  const appVersionLabel = formatAppVersionLabel(
    Constants.expoConfig?.version ?? '0.1.0',
  );

  const accountValue = [
    profile.name.trim(),
    googleConnected ? ar.settingsGoogleConnected : null,
  ]
    .filter(Boolean)
    .join(' • ');
  const themeLabel = THEME_OPTIONS_UI.find((o) => o.value === theme)?.label;
  const fontLabel = FONT_UI.find((o) => o.value === fontCandidate)?.label;

  const supportRows = [
    {
      id: 'share',
      label: uiCopy('settingsShareCta', profile.gender),
      icon: Share2,
      url: null,
    },
    {
      id: 'rate',
      label: uiCopy('settingsRateCta', profile.gender),
      icon: Heart,
      url: SUPPORT_URLS.rate,
    },
    {
      id: 'help',
      label: uiCopy('settingsHelpCta', profile.gender),
      icon: HelpCircle,
      url: SUPPORT_URLS.support,
    },
    {
      id: 'whatsapp',
      label: ar.settingsWhatsapp,
      icon: MessageCircle,
      url: SUPPORT_URLS.whatsapp,
    },
  ] as const;

  const pickerHour =
    activeTimePicker === 'memorize'
      ? memorize.reminderHour
      : intercessionReminder.hour;
  const pickerMinute =
    activeTimePicker === 'memorize'
      ? memorize.reminderMinute
      : intercessionReminder.minute;
  const pickerTitle =
    activeTimePicker === 'memorize' ? 'ميعاد المراجعة' : 'ميعاد صلاة تشفع';

  return (
    <SettingsPage
      title={ar.settingsTitle}
      isRoot
      overlays={
        <ArabicTimePickerModal
          open={activeTimePicker !== null}
          onOpenChange={(open) => {
            if (!open) {
              setActiveTimePicker(null);
            }
          }}
          hour={pickerHour}
          minute={pickerMinute}
          title={pickerTitle}
          onConfirm={(hour, minute) => {
            if (activeTimePicker === 'memorize') {
              void applyMemorize({
                ...memorize,
                reminderHour: hour,
                reminderMinute: minute,
              });
            } else if (activeTimePicker === 'intercession') {
              void applyIntercessionReminder({
                ...intercessionReminder,
                hour,
                minute,
              });
            }
          }}
        />
      }
    >
      <SettingsGroup title={ar.settingsGeneralSection}>
        <SettingsRow
          icon={UserRound}
          label={ar.settingsAccountSection}
          value={accountValue || undefined}
          href={ROUTES.settingsAccount}
        />
        <SettingsRow
          icon={Palette}
          label={ar.settingsAppearanceSection}
          value={[themeLabel, PRESETS[preset].label, fontLabel]
            .filter(Boolean)
            .join(' • ')}
          href={ROUTES.settingsAppearance}
        />
      </SettingsGroup>

      <SettingsGroup title={ar.settingsToolsSection}>
        <SettingsRow
          icon={HOME_REGISTRY.intercession.icon}
          label={HOME_REGISTRY.intercession.title}
          value={tools.sort}
          href={ROUTES.settingsIntercession}
        />
        <SettingsRow
          icon={HOME_REGISTRY.gratitude.icon}
          label={HOME_REGISTRY.gratitude.title}
          value={tools.reminder}
          href={ROUTES.settingsGratitude}
        />
      </SettingsGroup>

      <SettingsGroup title="حفظ الآيات">
        <SettingsRow
          icon={Bell}
          label="تذكير مراجعة الآيات"
          onPress={() =>
            void applyMemorize({
              ...memorize,
              reminderEnabled: !memorize.reminderEnabled,
            })
          }
          trailing={
            <ThemedSwitch
              value={memorize.reminderEnabled}
              onValueChange={(enabled) =>
                void applyMemorize({ ...memorize, reminderEnabled: enabled })
              }
              accessibilityRole="switch"
              accessibilityLabel="تذكير مراجعة الآيات"
              accessibilityState={{ checked: memorize.reminderEnabled }}
            />
          }
        />
        <SettingsRow
          icon={Clock}
          label="ميعاد المراجعة"
          value={formatArabicTime12h(
            memorize.reminderHour,
            memorize.reminderMinute,
          )}
          onPress={() => setActiveTimePicker('memorize')}
        />
        <View className="min-h-[52px] flex-row items-center gap-3 px-4 py-3">
          <View className="h-8 w-8 items-center justify-center rounded-lg bg-muted">
            <Icon as={BookOpen} size={18} className="text-accent" />
          </View>
          <Text className="flex-1 text-start text-base text-foreground">
            حد الآيات الجديدة يومياً
          </Text>
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إنقاص حد الآيات الجديدة يومياً"
              accessibilityState={{ disabled: memorize.dailyNewCap <= 1 }}
              disabled={memorize.dailyNewCap <= 1}
              onPress={() => stepMemorizeCap(-1)}
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-background active:opacity-80 disabled:opacity-40"
            >
              <Icon as={Minus} size={16} className="text-foreground" />
            </Pressable>
            <Text className="min-w-[28px] text-center text-base font-bold text-foreground">
              {toArabicDigits(memorize.dailyNewCap)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="زيادة حد الآيات الجديدة يومياً"
              accessibilityState={{ disabled: memorize.dailyNewCap >= 20 }}
              disabled={memorize.dailyNewCap >= 20}
              onPress={() => stepMemorizeCap(1)}
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-background active:opacity-80 disabled:opacity-40"
            >
              <Icon as={Plus} size={16} className="text-foreground" />
            </Pressable>
          </View>
        </View>
      </SettingsGroup>

      <SettingsGroup title="تشفع">
        <SettingsRow
          icon={Bell}
          label="تذكير تشفع اليومي"
          onPress={() =>
            void applyIntercessionReminder({
              ...intercessionReminder,
              enabled: !intercessionReminder.enabled,
            })
          }
          trailing={
            <ThemedSwitch
              value={intercessionReminder.enabled}
              onValueChange={(enabled) =>
                void applyIntercessionReminder({
                  ...intercessionReminder,
                  enabled,
                })
              }
              accessibilityRole="switch"
              accessibilityLabel="تذكير تشفع اليومي"
              accessibilityState={{ checked: intercessionReminder.enabled }}
            />
          }
        />
        <SettingsRow
          icon={Clock}
          label="ميعاد صلاة تشفع"
          value={formatArabicTime12h(
            intercessionReminder.hour,
            intercessionReminder.minute,
          )}
          onPress={() => setActiveTimePicker('intercession')}
        />
      </SettingsGroup>

      <SettingsGroup title="ليا أنا">
        <SettingsRow
          icon={Bell}
          label="إشعار آية الأسبوع (السبت)"
          value={
            leyaanaReminder.weeklyEnabled
              ? formatArabicTime12h(
                  leyaanaReminder.weeklyHour,
                  leyaanaReminder.weeklyMinute,
                )
              : undefined
          }
          onPress={() =>
            void applyLeyaanaReminder({
              ...leyaanaReminder,
              weeklyEnabled: !leyaanaReminder.weeklyEnabled,
            })
          }
          trailing={
            <ThemedSwitch
              value={leyaanaReminder.weeklyEnabled}
              onValueChange={(weeklyEnabled) =>
                void applyLeyaanaReminder({ ...leyaanaReminder, weeklyEnabled })
              }
              accessibilityRole="switch"
              accessibilityLabel="إشعار آية الأسبوع (السبت)"
              accessibilityState={{ checked: leyaanaReminder.weeklyEnabled }}
            />
          }
        />
        <SettingsRow
          icon={Bell}
          label="إشعار آية اليوم"
          onPress={() =>
            void applyLeyaanaReminder({
              ...leyaanaReminder,
              dailyEnabled: !leyaanaReminder.dailyEnabled,
            })
          }
          trailing={
            <ThemedSwitch
              value={leyaanaReminder.dailyEnabled}
              onValueChange={(dailyEnabled) =>
                void applyLeyaanaReminder({ ...leyaanaReminder, dailyEnabled })
              }
              accessibilityRole="switch"
              accessibilityLabel="إشعار آية اليوم"
              accessibilityState={{ checked: leyaanaReminder.dailyEnabled }}
            />
          }
        />
        <SettingsRow
          icon={Bell}
          label="إشعار آية الشهر"
          onPress={() =>
            void applyLeyaanaReminder({
              ...leyaanaReminder,
              monthlyEnabled: !leyaanaReminder.monthlyEnabled,
            })
          }
          trailing={
            <ThemedSwitch
              value={leyaanaReminder.monthlyEnabled}
              onValueChange={(monthlyEnabled) =>
                void applyLeyaanaReminder({
                  ...leyaanaReminder,
                  monthlyEnabled,
                })
              }
              accessibilityRole="switch"
              accessibilityLabel="إشعار آية الشهر"
              accessibilityState={{ checked: leyaanaReminder.monthlyEnabled }}
            />
          }
        />
      </SettingsGroup>

      {permissionDenied ? (
        <Text className="text-start text-sm text-destructive">
          {uiCopy('notificationDeniedError', profile.gender)}
        </Text>
      ) : null}

      <SettingsGroup title={ar.settingsSupportSection}>
        {supportRows.map((row) => (
          <SettingsRow
            key={row.id}
            icon={row.icon}
            label={row.label}
            onPress={() => void runSupportAction(row.url)}
            disabled={isRunningSupportAction}
            trailing={
              <Icon
                as={ExternalLink}
                size={16}
                className="text-muted-foreground"
              />
            }
          />
        ))}
      </SettingsGroup>

      {supportNotice ? (
        <Text className="text-start text-sm text-destructive">
          {supportNotice}
        </Text>
      ) : null}

      <Text className="pt-2 text-center text-sm text-muted-foreground">
        {appVersionLabel}
      </Text>
    </SettingsPage>
  );
}
