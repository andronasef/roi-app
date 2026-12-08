import { personalize } from '@roi/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  BookOpen,
  Flame,
  Headphones,
  Mic,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Settings,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from '@/components/SafeAreaView';
import { BackButton } from '../../components/BackButton';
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
import { localDigits } from '../../lib/i18n/language';
import { db, deviceClock } from '../db/client';
import { ToolEmptyState } from '../help/ToolEmptyState';
import { ToolHelpButton } from '../help/ToolHelpButton';
import { ToolTour } from '../help/ToolTour';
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
import { deleteVoiceClip, useMemorizePlayer } from './audio';
import {
  latestRecording,
  type MemorizeFilter,
  type MemRecording,
} from './models';
import { isSafeVoiceUri } from './PracticeFlowScreen';
import { MEMORIZE_STRINGS as S } from './strings';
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
  { id: 'all', label: S.filterAll },
  { id: 'due', label: S.due },
  { id: 'learning', label: S.learning },
  { id: 'memorized', label: S.memorized },
  { id: 'audio', label: S.filterAudio },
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
  const [promptPermissionDenied, setPromptPermissionDenied] = useState(false);
  const [menuTarget, setMenuTarget] = useState<MemVerseItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemVerseItem | null>(null);
  // One shared player for every card (a player per row would allow overlapping audio).
  const player = useMemorizePlayer();
  // Keyed on the recording id so a newer clip made in practice plays instead of resuming the old one.
  const [activeRecordingId, setActiveRecordingId] = useState<string | null>(null);
  // `player` is a new object every render; only the callback is stable.
  const { pause: pausePlayer } = player;
  const tourRefs = {
    'memorize-add': useRef<View>(null),
    'memorize-review': useRef<View>(null),
    'memorize-playlist': useRef<View>(null),
  };
  const openAddVerse = () => {
    setEditingVerse(null);
    setAddOpen(true);
  };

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

  // The screen stays mounted under pushed screens, so stop card audio on blur/unmount.
  useFocusEffect(
    useCallback(
      () => () => {
        try {
          pausePlayer();
        } catch {
          // On unmount the hook may already have released the native player, which stops audio by itself.
        }
      },
      [pausePlayer],
    ),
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

  // The prompt card only turns the reminder on; the rest lives on the settings page.
  const handleEnableFromPrompt = useCallback(async () => {
    const next = { ...settings, reminderEnabled: true };
    const syncResult = await syncMemorizeReminderSchedule({
      enabled: true,
      hour: next.reminderHour,
      minute: next.reminderMinute,
    });
    if (!syncResult.ok) {
      setPromptPermissionDenied(true);
      return;
    }
    setPromptPermissionDenied(false);
    setSettings(setMemorizeToolSettings(db, deviceClock, next));
  }, [settings]);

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
    if (deleteTarget.recordings.some((r) => r.id === activeRecordingId)) {
      pausePlayer();
    }
    for (const rec of deleteTarget.recordings) {
      if (isSafeVoiceUri(rec.uri)) {
        deleteVoiceClip(rec.uri);
      }
    }
    deleteMemVerse(db, deviceClock, deleteTarget.id);
    setDeleteTarget(null);
    await reload();
  }, [deleteTarget, reload, activeRecordingId, pausePlayer]);

  const handleCardPlayPress = async (rec: MemRecording) => {
    if (rec.id === activeRecordingId && player.isPlaying) {
      player.pause();
    } else if (
      rec.id === activeRecordingId &&
      player.currentTimeSec < player.durationSec - 0.25
    ) {
      player.togglePlayPause();
    } else {
      // Also the finished-clip case: expo-audio leaves a finished player at the end, so replay from the start.
      setActiveRecordingId(rec.id);
      await player.playUri(rec.uri);
    }
  };

  const listHeader = (
    <View className="gap-4 pb-4">
      <ReminderPromptCard
        tool="memorize"
        enabled={settings.reminderEnabled}
        permissionDenied={promptPermissionDenied}
        onEnable={handleEnableFromPrompt}
      />

      {/* 2x2 Stats Grid */}
      <View ref={tourRefs['memorize-review']} collapsable={false} className="gap-2">
        <View className="flex-row gap-2">
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-3xl font-bold text-foreground"
            >
              {localDigits(stats.dueToday)}
            </Text>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              {S.dueToday}
            </Text>
          </View>
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-3xl font-bold text-foreground"
            >
              {localDigits(stats.inMemorization)}
            </Text>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              {S.learning}
            </Text>
          </View>
        </View>

        <View className="flex-row gap-2">
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-3xl font-bold text-accent"
            >
              {localDigits(stats.memorized)}
            </Text>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              {S.memorized}
            </Text>
          </View>
          <View className="flex-1 gap-1 rounded-2xl border border-border bg-card p-4">
            <View className="flex-row items-center gap-2">
              <Text
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-start text-3xl font-bold text-foreground"
              >
                {localDigits(stats.streakDays)}
              </Text>
              <Icon as={Flame} size={22} className="text-accent" />
            </View>
            <Text className="text-start text-sm font-bold text-muted-foreground">
              {S.streakDays}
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
                ? S.startReview(stats.dueToday)
                : S.reviewAny
            }
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-4 active:opacity-80"
          >
            <Text className="text-base font-bold text-primary-foreground">
              {stats.dueToday > 0
                ? S.startReview(stats.dueToday)
                : S.reviewAny}
            </Text>
          </Pressable>
        ) : null}

        {/* When empty, the teaching empty state below carries the single primary add CTA. */}
        {items.length > 0 ? (
          <View ref={tourRefs['memorize-add']} collapsable={false}>
            <Pressable
              onPress={openAddVerse}
              accessibilityRole="button"
              accessibilityLabel={S.addVerse}
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 active:opacity-80"
            >
              <Icon as={Plus} size={18} className="text-foreground" />
              <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">{S.addVerse}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Search & 5 Filter Chips */}
      {items.length > 0 ? (
        <View className="gap-2">
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={S.searchVersesPlaceholder}
            accessibilityLabel={S.searchVersesLabel}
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
            {S.title}
          </Text>
        </View>

        <View className="flex-row items-center gap-1">
          <ToolHelpButton tool="memorize" className="" />
          <Pressable
            ref={tourRefs['memorize-playlist']}
            collapsable={false}
            onPress={() => router.push(ROUTES.memorizePlaylist)}
            accessibilityRole="button"
            accessibilityLabel={S.playlistLabel}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={Headphones} size={20} className="text-foreground" />
          </Pressable>
          <Pressable
            onPress={() => router.push(ROUTES.settingsMemorize)}
            accessibilityRole="button"
            accessibilityLabel={S.settingsLabel}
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
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={listHeader}
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48 }}
        ItemSeparatorComponent={() => <View className="h-4" />}
        ListEmptyComponent={
          items.length === 0 ? (
            <View ref={tourRefs['memorize-add']} collapsable={false}>
              <ToolEmptyState
                tool="memorize"
                icon={BookOpen}
                onPress={openAddVerse}
              />
            </View>
          ) : (
            <View className="items-center gap-3 rounded-2xl border border-border bg-card p-6 py-8">
              <Text
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-center text-xl font-bold text-foreground"
              >
                {S.noMatchingVerses}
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
                accessibilityLabel={S.showAll}
                className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2"
              >
                <Text className="text-sm font-bold text-primary-foreground">
                  {S.showAll}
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
          const latest = latestRecording(
            item.recordings.filter((r) => isSafeVoiceUri(r.uri)),
          );
          const isCardPlaying = latest?.id === activeRecordingId && player.isPlaying;
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: ROUTES.memorizePractice,
                  params: { memVerseId: item.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={item.ref ?? S.verseFallbackLabel}
              className="gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1 flex-row flex-wrap items-center gap-2">
                  <Text className="text-start text-sm font-bold text-foreground">
                    {item.ref}
                  </Text>
                  {item.memorized ? (
                    <Text className="text-sm font-bold text-accent">
                      {S.memorizedCheck}
                    </Text>
                  ) : isDue ? (
                    <View className="rounded-lg bg-muted px-2 py-1">
                      <Text className="text-sm font-bold text-foreground">
                        {S.due}
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-sm text-muted-foreground">
                      {S.learning}
                    </Text>
                  )}
                  {item.recordings.length > 0 ? (
                    <Icon as={Mic} size={16} className="text-accent" />
                  ) : null}
                </View>

                {latest ? (
                  <Pressable
                    onPress={() => void handleCardPlayPress(latest)}
                    accessibilityRole="button"
                    accessibilityLabel={(isCardPlaying ? S.pauseRecordingOf : S.listenToRecordingOf)(item.ref || S.theVerse)}
                    className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-primary"
                  >
                    <Icon
                      as={isCardPlaying ? Pause : Play}
                      size={18}
                      className="text-primary-foreground"
                    />
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => setMenuTarget(item)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={S.optionsFor(item.ref ?? S.theVerse)}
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
                {S.stability(Math.round(item.card.stability))}
              </Text>
            </Pressable>
          );
        }}
      />
      </KeyboardAvoidingView>

      <ToolTour tool="memorize" targetRefs={tourRefs} />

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
              {menuTarget?.ref ?? S.verseOptions}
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
                    params: { memVerseId: target.id },
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel={S.practiceVerse}
                className="min-h-[44px] justify-center rounded-xl border border-border bg-card px-4 py-3"
              >
                <Text className="text-start text-base font-bold text-foreground">
                  {S.practiceVerse}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleToggleManualMemorized(menuTarget)}
                accessibilityRole="button"
                accessibilityLabel={
                  menuTarget.manualMemorized
                    ? S.unmarkMemorized
                    : S.markMemorized
                }
                className="min-h-[44px] justify-center rounded-xl border border-border bg-card px-4 py-3"
              >
                <Text className="text-start text-base font-bold text-foreground">
                  {menuTarget.manualMemorized
                    ? S.unmarkMemorized
                    : S.markMemorized}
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
                  accessibilityLabel={S.edit}
                  className="min-h-[44px] justify-center rounded-xl border border-border bg-card px-4 py-3"
                >
                  <Text className="text-start text-base font-bold text-foreground">
                    {S.edit}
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
                accessibilityLabel={S.delete}
                className="min-h-[44px] justify-center rounded-xl border border-destructive bg-destructive/15 px-4 py-3"
              >
                <Text className="text-start text-base font-bold text-destructive">
                  {S.delete}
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
            <DialogTitle className="text-start">{S.deleteVerseTitle}</DialogTitle>
            <DialogDescription className="text-start">
              {uiCopy('deleteMemVerseBody', profile.gender)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Pressable
              onPress={() => setDeleteTarget(null)}
              accessibilityRole="button"
              accessibilityLabel={S.cancelDelete}
              className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2"
            >
              <Text className="text-sm font-bold text-foreground">
                {S.cancelDelete}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleConfirmDelete()}
              accessibilityRole="button"
              accessibilityLabel={S.deleteVerseConfirm}
              className="min-h-[44px] items-center justify-center rounded-xl bg-destructive px-4 py-2"
            >
              <Text className="text-sm font-bold text-destructive-foreground">
                {S.deleteVerseConfirm}
              </Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SafeAreaView>
  );
}
