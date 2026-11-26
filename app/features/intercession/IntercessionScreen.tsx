import { formatArabicDate, localDateKey, toArabicDigits } from '@roi/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowUpDown,
  CheckCircle2,
  HeartHandshake,
  MoreVertical,
  Pin,
  Plus,
  Search,
  Settings,
} from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
  ReduceMotion,
} from 'react-native-reanimated';

import { TabPager } from '../../components/TabPager';
import { SafeAreaView } from '@/components/SafeAreaView';

import { BackButton } from '../../components/BackButton';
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
  syncIntercessionReminderSchedule,
  type DailyToolReminderSettings,
} from '../notifications/scheduler';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import {
  getIntercessionReminderSettings,
  setIntercessionReminderSettings,
} from '../settings/tool-reminders';
import {
  DeletePersonDialog,
  DeletePrayerDialog,
  MarkAnsweredDialog,
  PersonFormDialog,
  PersonMenuDialog,
  PrayerFormDialog,
  PrayerMenuDialog,
  PrayerSortDialog,
  PrayNoteDialog,
  type PersonFormValues,
  type PrayerFormValues,
} from './IntercessionDialogs';
import {
  countedPrayers,
  DEFAULT_PERSON_LABEL,
  filterPeople,
  filterPrayers,
  sortPrayers,
  type PersonWithStats,
  type PrayerSort,
  type PrayerWithStats,
} from './models';
import {
  createPerson,
  createPrayer,
  deletePerson,
  deletePrayer,
  getDefaultIntercessionSort,
  listPeopleWithStats,
  listPrayersWithStats,
  logPrayerWithNote,
  markPrayerAnswered,
  togglePinPrayer,
  updatePerson,
  updatePrayer,
} from './repository';

type IntercessionTab = 'prayers' | 'people';

function formatSinceDate(
  sinceLocalDate: string | null,
  createdAt: number,
): string {
  if (sinceLocalDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sinceLocalDate);
    if (match) {
      return formatArabicDate(
        new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
      );
    }
  }
  return formatArabicDate(new Date(createdAt));
}

/**
 * Full 2-tab تشفع (Intercession) screen (INT-01..INT-06, D-01..D-06).
 */
const INTERCESSION_TABS = [
  { id: 'prayers', label: 'الصلوات' },
  { id: 'people', label: 'الأشخاص' },
] as const;

export function IntercessionScreen() {
  const router = useRouter();
  const { profile } = useProfile();

  const [prayers, setPrayers] = useState<PrayerWithStats[]>(() =>
    listPrayersWithStats(db),
  );
  const [people, setPeople] = useState<PersonWithStats[]>(() =>
    listPeopleWithStats(db),
  );
  // The default sort is edited on the settings page; adopt it when it changes there.
  const defaultSortRef = useRef<PrayerSort>(getDefaultIntercessionSort(db));
  const [activeSort, setActiveSort] = useState<PrayerSort>(() =>
    getDefaultIntercessionSort(db),
  );
  const [activeTab, setActiveTab] = useState<IntercessionTab>('prayers');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Dialog states
  const [formOpen, setFormOpen] = useState(false);
  const [editingPrayer, setEditingPrayer] = useState<PrayerWithStats | null>(
    null,
  );
  const [prayNoteTarget, setPrayNoteTarget] = useState<PrayerWithStats | null>(
    null,
  );
  const [sortOpen, setSortOpen] = useState(false);
  const [menuTarget, setMenuTarget] = useState<PrayerWithStats | null>(null);
  const [answerTarget, setAnswerTarget] = useState<PrayerWithStats | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<PrayerWithStats | null>(
    null,
  );
  const [personFormOpen, setPersonFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<PersonWithStats | null>(
    null,
  );
  const [personMenuTarget, setPersonMenuTarget] =
    useState<PersonWithStats | null>(null);
  const [deletePersonTarget, setDeletePersonTarget] =
    useState<PersonWithStats | null>(null);
  const [reminder, setReminder] = useState<DailyToolReminderSettings>(() =>
    getIntercessionReminderSettings(db),
  );
  const [reminderPermissionDenied, setReminderPermissionDenied] =
    useState(false);
  const tourRefs = {
    'intercession-add': useRef<View>(null),
    'intercession-pray': useRef<View>(null),
    'intercession-answered': useRef<View>(null),
  };

  const reload = useCallback(() => {
    setPrayers(listPrayersWithStats(db));
    setPeople(listPeopleWithStats(db));
    const persistedDefault = getDefaultIntercessionSort(db);
    if (persistedDefault !== defaultSortRef.current) {
      defaultSortRef.current = persistedDefault;
      setActiveSort(persistedDefault);
    }
    setReminder(getIntercessionReminderSettings(db));
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const todayKey = localDateKey(new Date(deviceClock.now()));

  const activePrayers = useMemo(
    () => prayers.filter((prayer) => prayer.answeredAt === null),
    [prayers],
  );
  const answeredCount = useMemo(
    () => prayers.filter((prayer) => prayer.answeredAt !== null).length,
    [prayers],
  );

  const counted = useMemo(() => countedPrayers(activePrayers), [activePrayers]);
  const remainingToday = useMemo(
    () =>
      counted.filter((prayer) => prayer.lastPrayedLocalDate !== todayKey)
        .length,
    [counted, todayKey],
  );

  const displayedPrayers = useMemo(() => {
    const filtered = searchOpen
      ? filterPrayers(activePrayers, searchQuery)
      : activePrayers;
    return sortPrayers(filtered, activeSort, todayKey);
  }, [activePrayers, activeSort, searchOpen, searchQuery, todayKey]);

  const displayedPeople = useMemo(
    () => (searchOpen ? filterPeople(people, searchQuery) : people),
    [people, searchOpen, searchQuery],
  );

  const handleOpenCreate = useCallback(() => {
    setEditingPrayer(null);
    setFormOpen(true);
  }, []);

  const handleOpenCreatePerson = useCallback(() => {
    setEditingPerson(null);
    setPersonFormOpen(true);
  }, []);

  const handleQuickCreatePerson = useCallback(
    (name: string): PersonWithStats | null => {
      const created = createPerson(db, deviceClock, { name });
      reload();
      return {
        id: created.id,
        name: created.name,
        note: created.note,
        createdAt: created.createdAt,
        activeCount: 0,
        answeredCount: 0,
        lastPrayedAt: null,
      };
    },
    [reload],
  );

  const handleSavePerson = useCallback(
    (values: PersonFormValues) => {
      if (editingPerson && editingPerson.id) {
        updatePerson(db, deviceClock, {
          id: editingPerson.id,
          name: values.name,
          note: values.note,
        });
      } else {
        createPerson(db, deviceClock, {
          name: values.name,
          note: values.note,
        });
      }
      reload();
    },
    [editingPerson, reload],
  );

  const handleConfirmDeletePerson = useCallback(() => {
    if (!deletePersonTarget?.id) {
      return;
    }
    deletePerson(db, deviceClock, deletePersonTarget.id);
    setDeletePersonTarget(null);
    reload();
  }, [deletePersonTarget, reload]);

  const handleSaveForm = useCallback(
    (values: PrayerFormValues) => {
      if (editingPrayer) {
        updatePrayer(db, deviceClock, {
          id: editingPrayer.id,
          body: values.body,
          personId: values.personId,
          personName: values.personName,
          sinceLocalDate: values.sinceLocalDate,
        });
      } else {
        createPrayer(db, deviceClock, {
          body: values.body,
          personId: values.personId,
          personName: values.personName,
          sinceLocalDate: values.sinceLocalDate,
        });
      }
      reload();
    },
    [editingPrayer, reload],
  );

  const handleConfirmPrayNote = useCallback(
    (note: string | null) => {
      if (!prayNoteTarget) {
        return;
      }
      logPrayerWithNote(db, deviceClock, prayNoteTarget.id, note);
      setPrayNoteTarget(null);
      reload();
    },
    [prayNoteTarget, reload],
  );

  const handleTogglePin = useCallback(
    (prayer: PrayerWithStats) => {
      togglePinPrayer(db, deviceClock, prayer.id);
      reload();
    },
    [reload],
  );

  const handleConfirmAnswered = useCallback(
    (outcome: string | null) => {
      if (!answerTarget) {
        return;
      }
      markPrayerAnswered(db, deviceClock, answerTarget.id, outcome);
      setAnswerTarget(null);
      reload();
    },
    [answerTarget, reload],
  );

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTarget) {
      return;
    }
    deletePrayer(db, deviceClock, deleteTarget.id);
    setDeleteTarget(null);
    reload();
  }, [deleteTarget, reload]);

  const handleToggleSearch = useCallback(() => {
    setSearchOpen((prev) => {
      if (prev) {
        setSearchQuery('');
      }
      return !prev;
    });
  }, []);

  const handleEnableReminder = useCallback(async () => {
    const next: DailyToolReminderSettings = {
      ...reminder,
      enabled: true,
    };
    const res = await syncIntercessionReminderSchedule(next);
    if (!res.ok) {
      setReminderPermissionDenied(true);
      return;
    }
    setReminderPermissionDenied(false);
    setReminder(setIntercessionReminderSettings(db, deviceClock, next));
  }, [reminder]);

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
            تشفع
          </Text>
        </View>

        <View className="flex-row items-center gap-1">
          <Pressable
            onPress={handleToggleSearch}
            accessibilityRole="button"
            accessibilityLabel="ابحث في الصلوات"
            accessibilityState={{ expanded: searchOpen }}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon
              as={Search}
              size={20}
              className={searchOpen ? 'text-accent' : 'text-foreground'}
            />
          </Pressable>

          <Pressable
            onPress={() => setSortOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="ترتيب الصلوات"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={ArrowUpDown} size={20} className="text-foreground" />
          </Pressable>

          <Pressable
            ref={tourRefs['intercession-answered']}
            collapsable={false}
            onPress={() => router.push(ROUTES.intercessionAnswered)}
            accessibilityRole="button"
            accessibilityLabel="الصلوات المستجابة"
            className="min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-1 rounded-xl px-2"
          >
            <Icon as={CheckCircle2} size={20} className="text-accent" />
            {answeredCount > 0 ? (
              <Text className="text-sm font-bold text-accent">
                {toArabicDigits(answeredCount)}
              </Text>
            ) : null}
          </Pressable>

          <ToolHelpButton tool="intercession" className="" />

          <Pressable
            onPress={() => router.push(ROUTES.settingsIntercession)}
            accessibilityRole="button"
            accessibilityLabel="إعدادات تشفع"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={Settings} size={20} className="text-foreground" />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <TabPager
        tabs={INTERCESSION_TABS}
        activeIndex={INTERCESSION_TABS.findIndex((t) => t.id === activeTab)}
        onChange={(i) => setActiveTab(INTERCESSION_TABS[i].id)}
        pages={[
          <View key="prayers" className="gap-4">
            <ReminderPromptCard
              tool="intercession"
              enabled={reminder.enabled}
              permissionDenied={reminderPermissionDenied}
              onEnable={handleEnableReminder}
            />

            {/* Collapsible Search Bar */}
            {searchOpen ? (
              <Animated.View
                entering={FadeInDown.duration(180).reduceMotion(
                  ReduceMotion.System,
                )}
                exiting={FadeOutUp.duration(140).reduceMotion(
                  ReduceMotion.System,
                )}
              >
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="ابحث في الصلوات أو الأسماء..."
                  accessibilityLabel="ابحث في الصلوات أو الأسماء"
                  className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
                />
              </Animated.View>
            ) : null}

            {/* Primary CTA (the teaching empty state carries it when there are no prayers) */}
            {activePrayers.length > 0 ? (
              <View ref={tourRefs['intercession-add']} collapsable={false}>
                <Pressable
                  onPress={handleOpenCreate}
                  accessibilityRole="button"
                  accessibilityLabel="أضف صلاة"
                  className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    أضف صلاة
                  </Text>
                  <Icon
                    as={Plus}
                    size={18}
                    className="text-primary-foreground"
                  />
                </Pressable>
              </View>
            ) : null}

            {/* Daily Progress Header */}
            {counted.length > 0 ? (
              <View className="flex-row items-center justify-between rounded-2xl border border-border bg-card p-4">
                <Text className="text-start text-sm font-bold text-foreground">
                  صلوات النهاردة
                </Text>
                {remainingToday === 0 ? (
                  <Text className="text-start text-sm font-bold text-accent">
                    خلصت كل صلوات النهاردة ✓
                  </Text>
                ) : (
                  <Text className="text-start text-sm font-bold text-foreground">
                    فاضل {toArabicDigits(remainingToday)} من{' '}
                    {toArabicDigits(counted.length)}
                  </Text>
                )}
              </View>
            ) : null}

            {/* Active Prayers List or Empty States */}
            {activePrayers.length === 0 ? (
              <View ref={tourRefs['intercession-add']} collapsable={false}>
                <ToolEmptyState
                  tool="intercession"
                  icon={HeartHandshake}
                  onPress={handleOpenCreate}
                />
              </View>
            ) : displayedPrayers.length === 0 ? (
              <View className="items-center gap-2 rounded-2xl border border-border bg-card p-6 py-8">
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                  className="text-center text-xl font-bold text-foreground"
                >
                  مفيش نتائج مطابقة
                </Text>
                <Text className="text-center text-base text-muted-foreground">
                  {uiCopy('intercessionSearchEmptyBody', profile.gender)}
                </Text>
              </View>
            ) : (
              displayedPrayers.map((prayer, index) => {
                const isPinned = prayer.pinnedAt !== null;
                const isPrayedToday = prayer.lastPrayedLocalDate === todayKey;
                const personLabel =
                  prayer.personName?.trim() || DEFAULT_PERSON_LABEL;
                const sinceFormatted = formatSinceDate(
                  prayer.sinceLocalDate,
                  prayer.createdAt,
                );

                return (
                  <View
                    key={prayer.id}
                    className="gap-4 rounded-2xl border border-border bg-card p-4"
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="flex-1 flex-row flex-wrap items-center gap-2">
                        <View className="rounded-lg bg-muted px-2 py-1">
                          <Text className="text-sm font-bold text-foreground">
                            {personLabel}
                          </Text>
                        </View>
                        {isPinned ? (
                          <Icon as={Pin} size={16} className="text-accent" />
                        ) : null}
                        {isPrayedToday ? (
                          <View className="rounded-lg bg-muted px-2 py-1">
                            <Text className="text-sm text-muted-foreground">
                              اتصلى النهاردة ✓
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Pressable
                        onPress={() => setMenuTarget(prayer)}
                        accessibilityRole="button"
                        accessibilityLabel="خيارات الصلاة"
                        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                      >
                        <Icon
                          as={MoreVertical}
                          size={18}
                          className="text-muted-foreground"
                        />
                      </Pressable>
                    </View>

                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: ROUTES.intercessionPrayer,
                          params: { id: prayer.id },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="تفاصيل الصلاة"
                      className="min-h-[44px] justify-center"
                    >
                      <Text className="text-start text-base text-foreground">
                        {prayer.body}
                      </Text>
                    </Pressable>

                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="flex-1 text-start text-sm text-muted-foreground">
                        من {sinceFormatted} • اتصلت{' '}
                        {toArabicDigits(prayer.prayedCount)} مرة
                      </Text>
                      <Pressable
                        ref={index === 0 ? tourRefs['intercession-pray'] : undefined}
                        collapsable={false}
                        onPress={() => setPrayNoteTarget(prayer)}
                        accessibilityRole="button"
                        accessibilityLabel="صليت"
                        className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2"
                      >
                        <Text className="text-sm font-bold text-primary-foreground">
                          صليت
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </View>,
          <View key="people" className="gap-4">
            {/* Collapsible Search Bar */}
            {searchOpen ? (
              <Animated.View
                entering={FadeInDown.duration(180).reduceMotion(
                  ReduceMotion.System,
                )}
                exiting={FadeOutUp.duration(140).reduceMotion(
                  ReduceMotion.System,
                )}
              >
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="ابحث في الصلوات أو الأسماء..."
                  accessibilityLabel="ابحث في الصلوات أو الأسماء"
                  className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
                />
              </Animated.View>
            ) : null}

            {/* Primary CTA */}
            <Pressable
              onPress={handleOpenCreatePerson}
              accessibilityRole="button"
              accessibilityLabel="أضف شخص"
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
            >
              <Text className="text-sm font-bold text-primary-foreground">
                أضف شخص
              </Text>
              <Icon as={Plus} size={18} className="text-primary-foreground" />
            </Pressable>

            {displayedPeople.length === 0 ? (
              <View className="items-center gap-2 rounded-2xl border border-border bg-card p-6 py-8">
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                  className="text-center text-xl font-bold text-foreground"
                >
                  {searchOpen && searchQuery.trim()
                    ? 'مفيش نتائج مطابقة'
                    : 'مفيش أشخاص لسه'}
                </Text>
                <Text className="text-center text-base text-muted-foreground">
                  {searchOpen && searchQuery.trim()
                    ? uiCopy('intercessionSearchEmptyBody', profile.gender)
                    : 'اضغط "أضف شخص" عشان تضيف حد لقائمتك وتقدر تختاره في الصلوات'}
                </Text>
              </View>
            ) : (
              displayedPeople.map((person) => (
                <View
                  key={person.id ?? `legacy:${person.name}`}
                  className="flex-row items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4"
                >
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: ROUTES.intercessionPerson,
                        params: {
                          ...(person.id ? { id: person.id } : {}),
                          name: person.name,
                        },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${person.name} — ${toArabicDigits(person.activeCount)} صلوات`}
                    className="min-h-[44px] flex-1 justify-center gap-1"
                  >
                    <Text className="text-start text-base font-bold text-foreground">
                      {person.name}
                    </Text>
                    <Text className="text-start text-sm text-muted-foreground">
                      {toArabicDigits(person.activeCount)} صلوات شغالة
                      {person.lastPrayedAt !== null
                        ? ` • آخر مرة: ${formatArabicDate(new Date(person.lastPrayedAt))}`
                        : ' • لسه مفيش تسجيل'}
                    </Text>
                  </Pressable>

                  {person.id !== null ? (
                    <Pressable
                      onPress={() => setPersonMenuTarget(person)}
                      accessibilityRole="button"
                      accessibilityLabel={`خيارات ${person.name}`}
                      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                    >
                      <Icon
                        as={MoreVertical}
                        size={18}
                        className="text-muted-foreground"
                      />
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}
          </View>,
        ]}
      />
      </KeyboardAvoidingView>

      <ToolTour tool="intercession" targetRefs={tourRefs} />

      <PrayerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingPrayer={editingPrayer}
        people={people}
        onQuickCreatePerson={handleQuickCreatePerson}
        todayKey={todayKey}
        onSave={handleSaveForm}
      />

      <PersonFormDialog
        open={personFormOpen}
        onOpenChange={setPersonFormOpen}
        editingPerson={editingPerson}
        onSave={handleSavePerson}
      />

      <PersonMenuDialog
        open={personMenuTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPersonMenuTarget(null);
          }
        }}
        person={personMenuTarget}
        onEdit={(person) => {
          setEditingPerson(person);
          setPersonFormOpen(true);
        }}
        onDelete={(person) => setDeletePersonTarget(person)}
      />

      <DeletePersonDialog
        open={deletePersonTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeletePersonTarget(null);
          }
        }}
        personName={deletePersonTarget?.name ?? ''}
        onConfirm={handleConfirmDeletePerson}
      />

      <PrayNoteDialog
        open={prayNoteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPrayNoteTarget(null);
          }
        }}
        onConfirm={handleConfirmPrayNote}
      />

      <PrayerSortDialog
        open={sortOpen}
        onOpenChange={setSortOpen}
        selectedSort={activeSort}
        onSelectSort={setActiveSort}
      />

      <PrayerMenuDialog
        open={menuTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setMenuTarget(null);
          }
        }}
        prayer={menuTarget}
        onTogglePin={handleTogglePin}
        onEdit={(prayer) => {
          setEditingPrayer(prayer);
          setFormOpen(true);
        }}
        onMarkAnswered={(prayer) => setAnswerTarget(prayer)}
        onDelete={(prayer) => setDeleteTarget(prayer)}
      />

      <MarkAnsweredDialog
        open={answerTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAnswerTarget(null);
          }
        }}
        onConfirm={handleConfirmAnswered}
      />

      <DeletePrayerDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        gender={profile.gender}
        onConfirm={handleConfirmDelete}
      />
    </SafeAreaView>
  );
}
