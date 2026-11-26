import { personalize, toArabicDigits } from '@roi/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Flame,
  Headphones,
  Mic,
  Minus,
  MoreVertical,
  Plus,
  Settings,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';

import { SafeAreaView } from '@/components/SafeAreaView';
import { BackButton } from '../../components/BackButton';
import { ThemedSwitch } from '../../components/ThemedSwitch';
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
import {
  ArabicTimePickerModal,
  formatArabicTime12h,
} from '../gratitude/ArabicPickers';
import { ReminderPromptCard } from '../notifications/ReminderPromptCard';
import { syncMemorizeReminderSchedule } from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { Scripture } from '../scripture/scripture';
import {
  getMemorizeToolSettings,
  setMemorizeToolSettings,
  type MemorizeToolSettings,
} from '../settings/tool-reminders';
import { AddVerseDialog } from './AddVerseDialog';
import type { MemorizeFilter } from './models';
import {
  deleteMemVerse,
  filterMemVerses,
  getMemorizeStats,
  listDueMemVerses,
  listMemVerses,
  toggleManualMemorized,
  type MemorizeStats,
  type MemVerseItem,
} from './repository';

const FILTER_CHIPS: readonly { id: MemorizeFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'due', label: 'مستحقة' },
  { id: 'learning', label: 'قيد الحفظ' },
  { id: 'memorized', label: 'اتحفظت' },
  { id: 'audio', label: 'بصوت' },
];

const INITIAL_STATS: MemorizeStats = {
  dueToday: 0,
  inMemorization: 0,
  memorized: 0,
  streakDays: 0,
};

export function MemorizeScreen() {
  const router = useRouter();
  const { profile } = useProfile();

  const [items, setItems] = useState<MemVerseItem[]>([]);
  const [dueIds, setDueIds] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<MemorizeStats>(INITIAL_STATS);
  const [settings, setSettings] = useState<MemorizeToolSettings>(() =>
    getMemorizeToolSettings(db),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<MemorizeFilter>('all');

  const [addOpen, setAddOpen] = useState(false);
  const [editingVerse, setEditingVerse] = useState<MemVerseItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [promptPermissionDenied, setPromptPermissionDenied] = useState(false);
  const [settingsPermissionDenied, setSettingsPermissionDenied] =
    useState(false);
  const [menuTarget, setMenuTarget] = useState<MemVerseItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemVerseItem | null>(null);

  const reload = useCallback(async () => {
    const now = new Date(deviceClock.now());
    const [allItems, dueItems, nextStats] = await Promise.all([
      listMemVerses(db, now),
      listDueMemVerses(db, now),
      getMemorizeStats(db, now),
    ]);
    setItems(allItems);
    setDueIds(new Set(dueItems.map((item) => item.id)));
    setStats(nextStats);
    setSettings(getMemorizeToolSettings(db));
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const existingLibraryVerseIds = useMemo(
    () =>
      new Set(
        items
          .filter((item) => item.source === 'library')
          .map((item) => item.verseId),
      ),
    [items],
  );

  const filteredItems = useMemo(
    () =>
      filterMemVerses(
        items,
        searchQuery,
        activeFilter,
        new Date(deviceClock.now()),
      ),
    [items, searchQuery, activeFilter],
  );

  const applyReminderSettings = useCallback(
    async (
      next: MemorizeToolSettings,
      source: 'prompt' | 'settings',
    ): Promise<boolean> => {
      const syncResult = await syncMemorizeReminderSchedule({
        enabled: next.reminderEnabled,
        hour: next.reminderHour,
        minute: next.reminderMinute,
      });
      if (!syncResult.ok) {
        const reverted = { ...next, reminderEnabled: false };
        setMemorizeToolSettings(db, deviceClock, reverted);
        setSettings(reverted);
        if (source === 'prompt') {
          setPromptPermissionDenied(true);
        } else {
          setSettingsPermissionDenied(true);
        }
        return false;
      }
      const saved = setMemorizeToolSettings(db, deviceClock, next);
      setSettings(saved);
      if (source === 'prompt') {
        setPromptPermissionDenied(false);
      } else {
        setSettingsPermissionDenied(false);
      }
      return true;
    },
    [],
  );

  const handleEnableFromPrompt = useCallback(async () => {
    await applyReminderSettings(
      { ...settings, reminderEnabled: true },
      'prompt',
    );
  }, [applyReminderSettings, settings]);

  const handleToggleReminderInSettings = useCallback(
    async (enabled: boolean) => {
      await applyReminderSettings(
        { ...settings, reminderEnabled: enabled },
        'settings',
      );
    },
    [applyReminderSettings, settings],
  );

  const handleConfirmTime = useCallback(
    async (hour: number, minute: number) => {
      await applyReminderSettings(
        { ...settings, reminderHour: hour, reminderMinute: minute },
        'settings',
      );
    },
    [applyReminderSettings, settings],
  );

  const handleStepDailyCap = useCallback(
    (delta: number) => {
      const nextCap = Math.max(1, Math.min(20, settings.dailyNewCap + delta));
      if (nextCap === settings.dailyNewCap) {
        return;
      }
      const saved = setMemorizeToolSettings(db, deviceClock, {
        ...settings,
        dailyNewCap: nextCap,
      });
      setSettings(saved);
      void reload();
    },
    [reload, settings],
  );

  const handleToggleManualMemorized = useCallback(
    async (item: MemVerseItem) => {
      await toggleManualMemorized(db, deviceClock, item.id);
      setMenuTarget(null);
      await reload();
    },
    [reload],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) {
      return;
    }
    deleteMemVerse(db, deviceClock, deleteTarget.id);
    setDeleteTarget(null);
    await reload();
  }, [deleteTarget, reload]);

  const listHeader = (
    <View className="gap-4 pb-4">
      <ReminderPromptCard
        tool="memorize"
        enabled={settings.reminderEnabled}
        permissionDenied={promptPermissionDenied}
        onEnable={handleEnableFromPrompt}
      />

      {/* 2x2 Stats Grid */}
      <View className="gap-2">
        <View className="flex-row gap-2">
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-3xl font-bold text-foreground"
            >
              {toArabicDigits(stats.dueToday)}
            </Text>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              مستحقة النهاردة
            </Text>
          </View>
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-3xl font-bold text-foreground"
            >
              {toArabicDigits(stats.inMemorization)}
            </Text>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              قيد الحفظ
            </Text>
          </View>
        </View>

        <View className="flex-row gap-2">
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-3xl font-bold text-accent"
            >
              {toArabicDigits(stats.memorized)}
            </Text>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              اتحفظت
            </Text>
          </View>
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <View className="flex-row items-center gap-2">
              <Text
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-start text-3xl font-bold text-foreground"
              >
                {toArabicDigits(stats.streakDays)}
              </Text>
              <Icon as={Flame} size={22} className="text-accent" />
            </View>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              أيام متواصلة
            </Text>
          </View>
        </View>
      </View>

      {/* Primary Review CTA + Add Verse */}
      <View className="gap-2">
        {items.length > 0 ? (
          <Pressable
            onPress={() => router.push(ROUTES.memorizePractice)}
            accessibilityRole="button"
            accessibilityLabel={
              stats.dueToday > 0
                ? `ابدأ المراجعة (${toArabicDigits(stats.dueToday)})`
                : 'راجع أي آية'
            }
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-4 active:opacity-80"
          >
            <Text className="text-base font-bold text-primary-foreground">
              {stats.dueToday > 0
                ? `ابدأ المراجعة (${toArabicDigits(stats.dueToday)})`
                : 'راجع أي آية'}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => {
            setEditingVerse(null);
            setAddOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="أضف آية"
          className={`min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl px-4 py-3 active:opacity-80 ${
            items.length === 0
              ? 'bg-primary'
              : 'border border-border bg-card'
          }`}
        >
          <Icon
            as={Plus}
            size={18}
            className={
              items.length === 0 ? 'text-primary-foreground' : 'text-foreground'
            }
          />
          <Text
            className={`text-sm font-bold ${
              items.length === 0 ? 'text-primary-foreground' : 'text-foreground'
            }`}
          >
            أضف آية
          </Text>
        </Pressable>
      </View>

      {/* Search & 5 Filter Chips */}
      {items.length > 0 ? (
        <View className="gap-2">
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="ابحث في الآيات أو المراجع..."
            accessibilityLabel="ابحث في الآيات أو المراجع"
            className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2"
          >
            {FILTER_CHIPS.map((chip) => {
              const isActive = activeFilter === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  onPress={() => setActiveFilter(chip.id)}
                  accessibilityRole="button"
                  accessibilityLabel={chip.label}
                  accessibilityState={{ selected: isActive }}
                  className={`min-h-[44px] items-center justify-center rounded-xl px-4 py-2 ${
                    isActive ? 'bg-primary' : 'border border-border bg-card'
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      isActive ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {/* Top Header Bar */}
      <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
        <View className="flex-row items-center gap-1">
          <BackButton className="" />
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-start text-xl font-bold text-foreground"
          >
            حفظ الآيات
          </Text>
        </View>

        <View className="flex-row items-center gap-1">
          <Pressable
            onPress={() => router.push(ROUTES.memorizePlaylist)}
            accessibilityRole="button"
            accessibilityLabel="قائمة التسجيلات الصوتية"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={Headphones} size={20} className="text-foreground" />
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="إعدادات حفظ الآيات"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={Settings} size={20} className="text-foreground" />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48 }}
        ItemSeparatorComponent={() => <View className="h-4" />}
        ListEmptyComponent={
          items.length === 0 ? (
            <View className="items-center gap-2 rounded-2xl border border-border bg-card p-6 py-8">
              <Text
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-center text-xl font-bold text-foreground"
              >
                مفيش آيات في الحفظ لسه
              </Text>
              <Text className="text-center text-base text-muted-foreground">
                {uiCopy('memorizeEmptyBody', profile.gender)}
              </Text>
            </View>
          ) : (
            <View className="items-center gap-3 rounded-2xl border border-border bg-card p-6 py-8">
              <Text
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-center text-xl font-bold text-foreground"
              >
                مفيش آيات مطابقة
              </Text>
              <Text className="text-center text-base text-muted-foreground">
                {uiCopy('memorizeSearchEmptyBody', profile.gender)}
              </Text>
              <Pressable
                onPress={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
                accessibilityRole="button"
                accessibilityLabel="عرض الكل"
                className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2"
              >
                <Text className="text-sm font-bold text-primary-foreground">
                  عرض الكل
                </Text>
              </Pressable>
            </View>
          )
        }
        renderItem={({ item }) => {
          const isDue = dueIds.has(item.id);
          const rendered = personalize(
            { text: item.text ?? '', textFemale: item.textFemale },
            profile,
          );
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: ROUTES.memorizePractice,
                  params: { verseId: item.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={item.ref ?? 'آية للحفظ'}
              className="gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1 flex-row flex-wrap items-center gap-2">
                  <Text className="text-start text-sm font-bold text-foreground">
                    {item.ref}
                  </Text>
                  {item.memorized ? (
                    <Text className="text-sm font-bold text-accent">
                      اتحفظت ✓
                    </Text>
                  ) : isDue ? (
                    <View className="rounded-lg bg-muted px-2 py-1">
                      <Text className="text-sm font-bold text-foreground">
                        مستحقة
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-sm text-muted-foreground">
                      قيد الحفظ
                    </Text>
                  )}
                  {item.recordings.length > 0 ? (
                    <Icon as={Mic} size={16} className="text-accent" />
                  ) : null}
                </View>

                <Pressable
                  onPress={() => setMenuTarget(item)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`خيارات ${item.ref ?? 'الآية'}`}
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <Icon
                    as={MoreVertical}
                    size={18}
                    className="text-muted-foreground"
                  />
                </Pressable>
              </View>

              <Scripture numberOfLines={3} className="text-start">
                {rendered}
              </Scripture>

              <Text className="text-start text-sm text-muted-foreground">
                الثبات: {toArabicDigits(Math.round(item.card.stability))} يوم
              </Text>
            </Pressable>
          );
        }}
      />

      <AddVerseDialog
        open={addOpen}
        onOpenChange={(nextOpen) => {
          setAddOpen(nextOpen);
          if (!nextOpen) {
            setEditingVerse(null);
          }
        }}
        existingLibraryVerseIds={existingLibraryVerseIds}
        editingVerse={editingVerse}
        onSaved={() => void reload()}
      />

      {/* Memorize Settings Dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-start">إعدادات حفظ الآيات</DialogTitle>
          </DialogHeader>

          <View className="gap-4">
            <View className="flex-row items-center justify-between gap-4 rounded-xl border border-border bg-card p-3">
              <Text className="flex-1 text-start text-base font-bold text-foreground">
                تذكير مراجعة الآيات
              </Text>
              <ThemedSwitch
                value={settings.reminderEnabled}
                onValueChange={(val) =>
                  void handleToggleReminderInSettings(val)
                }
                accessibilityLabel="تذكير مراجعة الآيات"
              />
            </View>

            {settingsPermissionDenied ? (
              <Text className="text-start text-sm text-destructive">
                {uiCopy('notificationDeniedError', profile.gender)}
              </Text>
            ) : null}

            <Pressable
              onPress={() => setTimePickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="ميعاد المراجعة"
              className="min-h-[44px] flex-row items-center justify-between rounded-xl border border-border bg-card p-3"
            >
              <Text className="text-start text-base font-bold text-foreground">
                ميعاد المراجعة
              </Text>
              <Text className="text-sm font-bold text-accent">
                {formatArabicTime12h(
                  settings.reminderHour,
                  settings.reminderMinute,
                )}
              </Text>
            </Pressable>

            <View className="flex-row items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
              <Text className="flex-1 text-start text-base font-bold text-foreground">
                حد الآيات الجديدة يومياً
              </Text>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => handleStepDailyCap(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="تقليل حد الآيات الجديدة"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-muted"
                >
                  <Icon as={Minus} size={18} className="text-foreground" />
                </Pressable>
                <Text className="min-w-[28px] text-center text-base font-bold text-foreground">
                  {toArabicDigits(settings.dailyNewCap)}
                </Text>
                <Pressable
                  onPress={() => handleStepDailyCap(1)}
                  accessibilityRole="button"
                  accessibilityLabel="زيادة حد الآيات الجديدة"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-muted"
                >
                  <Icon as={Plus} size={18} className="text-foreground" />
                </Pressable>
              </View>
            </View>
          </View>
        </DialogContent>
      </Dialog>

      <ArabicTimePickerModal
        open={timePickerOpen}
        onOpenChange={setTimePickerOpen}
        hour={settings.reminderHour}
        minute={settings.reminderMinute}
        title="ميعاد المراجعة"
        onConfirm={(hour, minute) => void handleConfirmTime(hour, minute)}
      />

      {/* Verse Overflow Menu Dialog */}
      <Dialog
        open={menuTarget !== null}
        onOpenChange={(open) => {
          if (!open) setMenuTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-start">
              {menuTarget?.ref ?? 'خيارات الآية'}
            </DialogTitle>
          </DialogHeader>

          {menuTarget ? (
            <View className="gap-2">
              <Pressable
                onPress={() => {
                  const target = menuTarget;
                  setMenuTarget(null);
                  router.push({
                    pathname: ROUTES.memorizePractice,
                    params: { verseId: target.id },
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel="تدرّب على الآية"
                className="min-h-[44px] justify-center rounded-xl border border-border bg-card px-4 py-3"
              >
                <Text className="text-start text-base font-bold text-foreground">
                  تدرّب على الآية
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleToggleManualMemorized(menuTarget)}
                accessibilityRole="button"
                accessibilityLabel={
                  menuTarget.manualMemorized
                    ? 'رجّعها للحفظ'
                    : 'علّمها اتحفظت'
                }
                className="min-h-[44px] justify-center rounded-xl border border-border bg-card px-4 py-3"
              >
                <Text className="text-start text-base font-bold text-foreground">
                  {menuTarget.manualMemorized
                    ? 'رجّعها للحفظ'
                    : 'علّمها اتحفظت'}
                </Text>
              </Pressable>

              {menuTarget.source === 'custom' ? (
                <Pressable
                  onPress={() => {
                    const target = menuTarget;
                    setMenuTarget(null);
                    setEditingVerse(target);
                    setAddOpen(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="تعديل"
                  className="min-h-[44px] justify-center rounded-xl border border-border bg-card px-4 py-3"
                >
                  <Text className="text-start text-base font-bold text-foreground">
                    تعديل
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  const target = menuTarget;
                  setMenuTarget(null);
                  setDeleteTarget(target);
                }}
                accessibilityRole="button"
                accessibilityLabel="حذف"
                className="min-h-[44px] justify-center rounded-xl border border-destructive bg-destructive/15 px-4 py-3"
              >
                <Text className="text-start text-base font-bold text-destructive">
                  حذف
                </Text>
              </Pressable>
            </View>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete Verse Confirmation Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-start">حذف الآية</DialogTitle>
            <DialogDescription className="text-start">
              {uiCopy('deleteMemVerseBody', profile.gender)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Pressable
              onPress={() => setDeleteTarget(null)}
              accessibilityRole="button"
              accessibilityLabel="ارجع عن الحذف"
              className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2"
            >
              <Text className="text-sm font-bold text-foreground">
                ارجع عن الحذف
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleConfirmDelete()}
              accessibilityRole="button"
              accessibilityLabel="احذف الآية"
              className="min-h-[44px] items-center justify-center rounded-xl bg-destructive px-4 py-2"
            >
              <Text className="text-sm font-bold text-destructive-foreground">
                احذف الآية
              </Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SafeAreaView>
  );
}
