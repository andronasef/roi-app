import { useFocusEffect, useRouter } from 'expo-router';
import {
  BookOpenCheck,
  CalendarDays,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton } from '../../components/BackButton';
import { SafeAreaView } from '../../components/SafeAreaView';
import { TabPager } from '../../components/TabPager';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { ROUTES } from '../../constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { db, deviceClock } from '../db/client';
import { ToolEmptyState } from '../help/ToolEmptyState';
import { ToolHelpButton } from '../help/ToolHelpButton';
import { ToolTour } from '../help/ToolTour';
import { ReminderPromptCard } from '../notifications/ReminderPromptCard';
import {
  syncReadingPlanReminderSchedule,
  type DailyToolReminderSettings,
} from '../notifications/scheduler';
import {
  getReadingPlanReminderSettings,
  setReadingPlanReminderSettings,
} from '../settings/tool-reminders';
import { ChapterGroups } from './ChapterGroups';
import {
  describeToday,
  pickCurrentPlan,
  planTitle,
  sortPlans,
  statusLine,
  type PlanInfo,
  type ReadingPlan,
} from './models';
import {
  deletePlan,
  getPreferredPlanId,
  listPlansWithProgress,
  setChaptersRead,
  setCurrentPlan,
  setPlanStopped,
  type PlanWithProgress,
} from './repository';
import { chapterKey, type ChapterRef } from './schedule';
import { S, formatKey } from './strings';

const TABS = [
  { id: 'today', label: S.tabToday },
  { id: 'plans', label: S.tabPlans },
] as const;

type TabId = (typeof TABS)[number]['id'];

function load() {
  const now = new Date(deviceClock.now());
  return {
    items: listPlansWithProgress(db, now),
    preferredId: getPreferredPlanId(db),
  };
}

/** «اليوم ٣ من ٣٠ · ١ ديسمبر – ٣٠ ديسمبر», or when it starts / that its days are over. */
function whenLine(plan: ReadingPlan, info: PlanInfo): string {
  const range = S.dateRange(formatKey(plan.startDate), formatKey(info.endDate));
  if (info.state === 'soon') return S.startsOn(formatKey(plan.startDate));
  if (info.state === 'active' && info.today === null) return `${S.periodOver} · ${range}`;
  if (info.state === 'active') return `${S.dayOf(info.dayIndex + 1, plan.days)} · ${range}`;
  return range;
}

function ProgressBar({ value }: { value: number }) {
  return (
    <View className="h-2 flex-row overflow-hidden rounded-full bg-muted">
      <View
        className="rounded-full bg-accent"
        style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }}
      />
    </View>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="flex-1 text-start text-base font-bold text-foreground"
        >
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/**
 * خطة القراية: «النهارده» (today's chapters of the current attempt, anything left from
 * earlier days, tomorrow) and «المحاولات» (every attempt with its menu).
 */
export function ReadingPlanScreen() {
  const router = useRouter();
  const [{ items, preferredId }, setData] = useState(load);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [menuTarget, setMenuTarget] = useState<PlanWithProgress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlanWithProgress | null>(null);
  const [reminder, setReminder] = useState<DailyToolReminderSettings>(() =>
    getReadingPlanReminderSettings(db),
  );
  const [reminderPermissionDenied, setReminderPermissionDenied] = useState(false);
  const tourRefs = {
    'reading-new': useRef<View>(null),
    'reading-today': useRef<View>(null),
    'reading-plans': useRef<View>(null),
  };

  const reload = useCallback(() => {
    setData(load());
    setReminder(getReadingPlanReminderSettings(db));
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const current = useMemo(() => pickCurrentPlan(items, preferredId), [items, preferredId]);
  const sorted = useMemo(() => sortPlans(items), [items]);
  const switchable = useMemo(
    () => sorted.filter((x) => x.info.state === 'active' || x.info.state === 'soon'),
    [sorted],
  );

  const openNew = useCallback(() => router.push(ROUTES.readingPlanEdit), [router]);

  const openReader = useCallback(
    (planId: string, x: ChapterRef) =>
      router.push({
        pathname: ROUTES.readingPlanChapter,
        params: { plan: planId, b: String(x.b), c: String(x.c) },
      }),
    [router],
  );

  const toggle = useCallback(
    (planId: string, chapters: readonly ChapterRef[], read: boolean) => {
      setChaptersRead(db, deviceClock, planId, chapters, read);
      reload();
    },
    [reload],
  );

  const handleEnableReminder = useCallback(async () => {
    const next: DailyToolReminderSettings = { ...reminder, enabled: true };
    const res = await syncReadingPlanReminderSchedule(next);
    if (!res.ok) {
      setReminderPermissionDenied(true);
      return;
    }
    setReminderPermissionDenied(false);
    setReminder(setReadingPlanReminderSettings(db, deviceClock, next));
  }, [reminder]);

  const showPlan = useCallback(
    (id: string) => {
      setCurrentPlan(db, deviceClock, id);
      reload();
      setActiveTab('today');
    },
    [reload],
  );

  const todayPage = (() => {
    if (items.length === 0) {
      return (
        <View ref={tourRefs['reading-today']} collapsable={false}>
          <ToolEmptyState tool="readingPlan" icon={BookOpenCheck} onPress={openNew} />
        </View>
      );
    }
    if (!current) {
      return (
        <View
          ref={tourRefs['reading-today']}
          collapsable={false}
          className="items-center gap-3 rounded-2xl border border-border bg-card p-6"
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-center text-xl font-bold text-foreground"
          >
            {S.noActiveHeading}
          </Text>
          <Text className="text-center text-base text-muted-foreground">{S.noActiveBody}</Text>
          <Pressable
            onPress={openNew}
            accessibilityRole="button"
            accessibilityLabel={S.newPlan}
            className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
          >
            <Text className="text-sm font-bold text-primary-foreground">{S.newPlan}</Text>
            <Icon as={Plus} size={18} className="text-primary-foreground" />
          </Pressable>
        </View>
      );
    }

    const { plan, info, readKeys } = current;
    const today = describeToday(info, readKeys);
    const unreadToday = today.chapters.filter((x) => !readKeys.has(chapterKey(x)));
    const markAllButton =
      today.chapters.length > 0 ? (
        <Pressable
          onPress={() =>
            toggle(plan.id, unreadToday.length ? unreadToday : today.chapters, unreadToday.length > 0)
          }
          accessibilityRole="button"
          accessibilityLabel={unreadToday.length ? S.markAll : S.unmarkAll}
          className="min-h-[44px] items-center justify-center rounded-xl px-3"
        >
          <Text className="text-sm font-bold text-accent">
            {unreadToday.length ? S.markAll : S.unmarkAll}
          </Text>
        </Pressable>
      ) : null;

    return (
      <View className="gap-4">
        <ReminderPromptCard
          tool="readingPlan"
          enabled={reminder.enabled}
          permissionDenied={reminderPermissionDenied}
          onEnable={handleEnableReminder}
        />

        {switchable.length > 1 ? (
          <View className="flex-row flex-wrap gap-2">
            {switchable.map((x) => {
              const on = x.plan.id === plan.id;
              const title = planTitle(x.plan);
              return (
                <Pressable
                  key={x.plan.id}
                  onPress={() => showPlan(x.plan.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={S.switchPlanA11y(title)}
                  className={`min-h-[40px] items-center justify-center rounded-full border px-4 ${
                    on ? 'border-primary bg-primary' : 'border-border bg-card'
                  }`}
                >
                  <Text
                    numberOfLines={1}
                    className={`text-sm font-bold ${on ? 'text-primary-foreground' : 'text-foreground'}`}
                  >
                    {title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View className="gap-3 rounded-2xl border border-border bg-card p-4">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1 gap-1">
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-start text-lg font-bold text-foreground"
              >
                {planTitle(plan)}
              </Text>
              <Text className="text-start text-sm text-muted-foreground">
                {whenLine(plan, info)}
              </Text>
            </View>
            <Pressable
              onPress={() => setMenuTarget(current)}
              accessibilityRole="button"
              accessibilityLabel={S.planOptions}
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
            >
              <Icon as={MoreVertical} size={20} className="text-foreground" />
            </Pressable>
          </View>
          <ProgressBar value={info.progress} />
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-start text-sm text-muted-foreground">
              {S.progress(info.read, info.total)}
            </Text>
            {info.state === 'active' ? (
              <Text className="text-start text-sm font-bold text-accent">{statusLine(info)}</Text>
            ) : null}
          </View>
        </View>

        <View ref={tourRefs['reading-today']} collapsable={false} className="gap-4">
          {today.kind === 'done' ? (
            <Section title={S.statusDone}>
              <Text className="text-start text-base text-foreground">{S.planDone}</Text>
            </Section>
          ) : today.kind === 'rest' ? (
            <Section title={S.todaySection}>
              <Text className="text-start text-base text-muted-foreground">
                {info.missed.length ? S.noReadingTodayMissed : S.noReadingToday}
              </Text>
            </Section>
          ) : today.kind === 'over' ? (
            <Section title={S.missedSection}>
              <Text className="text-start text-sm text-muted-foreground">{S.periodOver}</Text>
              <ChapterGroups
                chapters={info.missed}
                readKeys={readKeys}
                onToggle={(x, read) => toggle(plan.id, [x], read)}
                onRead={(x) => openReader(plan.id, x)}
              />
            </Section>
          ) : (
            <Section
              title={today.kind === 'soon' ? S.firstDaySection : S.todaySection}
              action={markAllButton}
            >
              {today.kind === 'soon' ? (
                <Text className="text-start text-sm text-muted-foreground">
                  {S.startsOn(formatKey(plan.startDate))}
                </Text>
              ) : today.kind === 'todayDone' ? (
                <Text className="text-start text-sm font-bold text-accent">{S.todayDone}</Text>
              ) : null}
              <ChapterGroups
                chapters={today.chapters}
                readKeys={readKeys}
                onToggle={(x, read) => toggle(plan.id, [x], read)}
                onRead={(x) => openReader(plan.id, x)}
              />
            </Section>
          )}

          {today.kind !== 'over' && today.kind !== 'done' && info.missed.length > 0 ? (
            <Section title={S.missedSection}>
              <ChapterGroups
                chapters={info.missed}
                readKeys={readKeys}
                onToggle={(x, read) => toggle(plan.id, [x], read)}
                onRead={(x) => openReader(plan.id, x)}
              />
            </Section>
          ) : null}

          {today.kind !== 'done' && info.tomorrow && info.tomorrow.length > 0 ? (
            <Section title={S.tomorrowSection}>
              <ChapterGroups
                dense
                chapters={info.tomorrow}
                readKeys={readKeys}
                onToggle={(x, read) => toggle(plan.id, [x], read)}
              />
            </Section>
          ) : null}
        </View>

        <Pressable
          onPress={() =>
            router.push({ pathname: ROUTES.readingPlanSchedule, params: { plan: plan.id } })
          }
          accessibilityRole="button"
          accessibilityLabel={S.menuSchedule}
          className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3"
        >
          <Icon as={CalendarDays} size={18} className="text-accent" />
          <Text className="text-sm font-bold text-foreground">{S.menuSchedule}</Text>
        </Pressable>
      </View>
    );
  })();

  const plansPage = (
    <View className="gap-4">
      <Pressable
        onPress={openNew}
        accessibilityRole="button"
        accessibilityLabel={S.newPlan}
        className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
      >
        <Text className="text-sm font-bold text-primary-foreground">{S.newPlan}</Text>
        <Icon as={Plus} size={18} className="text-primary-foreground" />
      </Pressable>
      {sorted.length === 0 ? (
        <Text className="text-center text-base text-muted-foreground">{S.lede}</Text>
      ) : (
        sorted.map((x) => {
          const isCurrent = current?.plan.id === x.plan.id;
          const title = planTitle(x.plan);
          return (
            <View
              key={x.plan.id}
              className={`flex-row items-start gap-2 rounded-2xl border bg-card p-4 ${
                isCurrent ? 'border-primary' : 'border-border'
              }`}
            >
              <Pressable
                onPress={() => (x.info.state === 'failed' ? setMenuTarget(x) : showPlan(x.plan.id))}
                accessibilityRole="button"
                accessibilityLabel={`${title}${S.listSep}${S.tags[x.info.state]}`}
                className="flex-1 gap-2"
              >
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="text-start text-base font-bold text-foreground">{title}</Text>
                  <View className="rounded-lg bg-muted px-2 py-0.5">
                    <Text
                      className={`text-xs font-bold ${
                        x.info.state === 'failed' ? 'text-muted-foreground' : 'text-accent'
                      }`}
                    >
                      {S.tags[x.info.state]}
                    </Text>
                  </View>
                </View>
                <Text className="text-start text-sm text-muted-foreground">
                  {whenLine(x.plan, x.info)}
                </Text>
                <ProgressBar value={x.info.progress} />
                <Text className="text-start text-xs text-muted-foreground">
                  {S.progress(x.info.read, x.info.total)}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setMenuTarget(x)}
                accessibilityRole="button"
                accessibilityLabel={S.planOptions}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
              >
                <Icon as={MoreVertical} size={20} className="text-foreground" />
              </Pressable>
            </View>
          );
        })
      )}
    </View>
  );

  const menuPlan = menuTarget?.plan ?? null;
  const menuStopped = menuTarget?.info.state === 'failed';
  const menuItems = menuPlan
    ? ([
        {
          key: 'schedule',
          label: S.menuSchedule,
          icon: CalendarDays,
          run: () =>
            router.push({ pathname: ROUTES.readingPlanSchedule, params: { plan: menuPlan.id } }),
        },
        {
          key: 'edit',
          label: S.menuEdit,
          icon: Pencil,
          run: () => router.push({ pathname: ROUTES.readingPlanEdit, params: { id: menuPlan.id } }),
        },
        {
          key: 'stop',
          label: menuStopped ? S.menuResume : S.menuStop,
          icon: menuStopped ? Play : Pause,
          run: () => {
            setPlanStopped(db, deviceClock, menuPlan.id, !menuStopped);
            reload();
          },
        },
        {
          key: 'again',
          label: S.menuAgain,
          icon: RotateCcw,
          run: () =>
            router.push({ pathname: ROUTES.readingPlanEdit, params: { copy: menuPlan.id } }),
        },
        {
          key: 'delete',
          label: S.menuDelete,
          icon: Trash2,
          danger: true,
          run: () => setDeleteTarget(menuTarget),
        },
      ] as const)
    : [];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
        <View className="flex-1 flex-row items-center gap-1">
          <BackButton className="" />
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="flex-1 text-start text-xl font-bold text-foreground"
          >
            {S.title}
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Pressable
            ref={tourRefs['reading-new']}
            collapsable={false}
            onPress={openNew}
            accessibilityRole="button"
            accessibilityLabel={S.newPlan}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={Plus} size={22} className="text-accent" />
          </Pressable>
          <ToolHelpButton tool="readingPlan" className="" />
          <Pressable
            onPress={() => router.push(ROUTES.settingsReadingPlan)}
            accessibilityRole="button"
            accessibilityLabel={S.settingsA11y}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={Settings} size={20} className="text-foreground" />
          </Pressable>
        </View>
      </View>

      <TabPager
        tabs={TABS}
        tabBarRef={tourRefs['reading-plans']}
        activeIndex={TABS.findIndex((t) => t.id === activeTab)}
        onChange={(i) => setActiveTab(TABS[i]!.id)}
        pages={[
          <View key="today">{todayPage}</View>,
          <View key="plans">{plansPage}</View>,
        ]}
      />

      <ToolTour tool="readingPlan" targetRefs={tourRefs} />

      <Dialog
        open={menuTarget !== null}
        onOpenChange={(open) => {
          if (!open) setMenuTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
              {menuPlan ? planTitle(menuPlan) : S.planOptions}
            </DialogTitle>
            {menuStopped ? <DialogDescription>{S.stoppedNote}</DialogDescription> : null}
          </DialogHeader>
          <View className="gap-2">
            {menuItems.map((item) => {
              const danger = 'danger' in item && item.danger;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    setMenuTarget(null);
                    item.run();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
                >
                  <Icon
                    as={item.icon}
                    size={18}
                    className={danger ? 'text-destructive' : 'text-accent'}
                  />
                  <Text
                    className={`text-start text-base font-bold ${
                      danger ? 'text-destructive' : 'text-foreground'
                    }`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
              {S.deleteTitle}
            </DialogTitle>
            <DialogDescription>{S.deleteBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Pressable
              onPress={() => setDeleteTarget(null)}
              accessibilityRole="button"
              accessibilityLabel={S.keepPlan}
              className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
            >
              <Text className="text-sm font-bold text-foreground">{S.keepPlan}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (deleteTarget) deletePlan(db, deviceClock, deleteTarget.plan.id);
                setDeleteTarget(null);
                reload();
              }}
              accessibilityRole="button"
              accessibilityLabel={S.deleteConfirm}
              className="min-h-[44px] items-center justify-center rounded-xl bg-destructive px-6 py-2"
            >
              <Text className="text-sm font-bold text-destructive-foreground">
                {S.deleteConfirm}
              </Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SafeAreaView>
  );
}
