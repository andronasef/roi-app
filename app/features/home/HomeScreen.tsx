import { localDateKey } from '@roi/shared';
import { type Href, Link, useFocusEffect, useRouter } from 'expo-router';
import { Pencil, Settings } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutDown,
  ReduceMotion,
} from 'react-native-reanimated';
import { SafeAreaView } from '@/components/SafeAreaView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedCollapse } from '../../components/AnimatedCollapse';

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
import { DEV_TOOLS_ENABLED, ROUTES } from '../../constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import L from '../../locales';
import {
  getHomeIntroDismissed,
  getNewHomeTools,
  setHomeIntroDismissed,
  setHomeToolsSeen,
} from '../../services/storage';
import { useAttention } from '../attention/useAttention';
import { db, deviceClock } from '../db/client';
import { getGratitudeLineByDate } from '../gratitude/repository';
import { countedPrayers } from '../intercession/models';
import { listPrayersWithStats } from '../intercession/repository';
import {
  getOrAssignPeriodVerse,
  type VerseAssignmentRow,
} from '../leyaana/assignments';
import { pickDailyBlessing, pickDailyNameOfGod } from '../leyaana/catalog';
import { listDueMemVerses } from '../memorize/repository';
import { useProfile } from '../profile/context';
import {
  IMPLEMENTED_HOME_TOOLS,
  getVisibleHomeTools,
  hasGrid,
  readOrCreateVerseSeed,
  type HomeTileConfig,
} from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { getCurrentPlan } from '../reading-plan/repository';
import { useContentVersion } from '../sync/ContentGate';
import { TipCard } from '../tips/TipCard';
import type { TipDef } from '../tips/tips';
import { useHomeTip } from '../tips/useHomeTip';
import { buildHomePeeks } from './daily';
import { gridMetrics, GRID_GAP, rectStyle, rows } from './grid';
import { fitTiles, HomeEditor } from './HomeEditor';
import { HomeTileBody, TILE_CARD, type HomeDailyCounts } from './HomeTile';
import { HOME_REGISTRY } from './registry';
import { S } from './strings';

function loadVerses() {
  return {
    dailyVerse: loadVerse('daily'),
    weeklyVerse: loadVerse('weekly'),
  };
}

function loadVerse(period: 'daily' | 'weekly'): VerseAssignmentRow | null {
  const seed = readOrCreateVerseSeed(db, deviceClock);
  return getOrAssignPeriodVerse(db, deviceClock, period, new Date(), seed);
}

function loadSyncDailyCounts(
  now = new Date(deviceClock.now()),
): Pick<HomeDailyCounts, 'intercessionDueCount' | 'gratitudeDoneToday'> {
  const todayKey = localDateKey(now);
  const activePrayers = listPrayersWithStats(db).filter(
    (prayer) => prayer.answeredAt === null,
  );
  const intercessionDueCount = countedPrayers(activePrayers).filter(
    (prayer) => prayer.lastPrayedLocalDate !== todayKey,
  ).length;
  const gratitudeDoneToday = Boolean(getGratitudeLineByDate(db, todayKey));
  return { intercessionDueCount, gratitudeDoneToday };
}

/**
 * Personalized أدواتك Home screen (HOME-03, HOME-05, D-05..D-07):
 * - Gender-aware personalized greeting and settings gear
 * - One-time dismissible MMKV intro card, then the «نصايح» tips card; both are
 *   self-appearing prompts, so they go through the attention coordinator
 *   (features/attention): at most one prompt per session, intro first
 * - Compact weekly verse peek synced on focus and silent 6h delta updates
 * - أدواتك grid (Phase 4 renders ليا أنا only) with inline تعديل الأدوات edit mode
 */
export function HomeScreen() {
  const { profile, tiles, setLayout, refreshProfile } = useProfile();
  const contentVersion = useContentVersion();
  const [verses, setVerses] = useState<{
    dailyVerse: VerseAssignmentRow | null;
    weeklyVerse: VerseAssignmentRow | null;
  }>(() => loadVerses());
  const [dailyCounts, setDailyCounts] = useState<HomeDailyCounts>(() => ({
    memorizeDueCount: 0,
    ...loadSyncDailyCounts(),
  }));
  // Bumped on coming back to Home so the content tiles re-read today's content.
  const [peekTick, setPeekTick] = useState(0);
  const [introDismissed, setIntroDismissed] = useState<boolean>(() =>
    getHomeIntroDismissed(),
  );
  // Onboarding card: every session until dismissed, unless a higher prompt
  // (update, What's New) owns this session; then it waits for the next one.
  const introAllowed = useAttention('homeIntro', !introDismissed);
  const router = useRouter();
  // Tools added since the user last closed the editor (dot + «جديد» badges).
  const [newTools, setNewTools] = useState(() =>
    getNewHomeTools(IMPLEMENTED_HOME_TOOLS),
  );
  // Edit mode works on a draft; «حفظ» persists it, «إلغاء» drops it.
  const [draft, setDraft] = useState<HomeTileConfig[] | null>(null);
  const isEditing = draft !== null;
  // Draft at edit start, to tell whether back should ask «تحفظ؟» or just leave.
  const draftStartRef = useRef('');
  const [leavePromptOpen, setLeavePromptOpen] = useState(false);
  // Start at the real width (screen minus px-6 gutters) so the grid paints on the
  // first frame; onLayout corrects it. Starting at 0 made the grid pop in.
  const [width, setWidth] = useState(() => Dimensions.get('window').width - 48);
  const [editError, setEditError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [exitPromptVisible, setExitPromptVisible] = useState(false);
  const lastBackPressRef = useRef(0);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshDailyCounts = useCallback(async () => {
    const now = new Date(deviceClock.now());
    const syncCounts = loadSyncDailyCounts(now);
    setDailyCounts((prev) => ({ ...prev, ...syncCounts }));
    try {
      const dueVerses = await listDueMemVerses(db, now);
      setDailyCounts({
        memorizeDueCount: dueVerses.length,
        ...syncCounts,
      });
    } catch {
      // Keep sync counts if async FSRS scheduler fails.
    }
  }, []);

  useEffect(() => {
    void refreshDailyCounts();
  }, [refreshDailyCounts]);

  // Refresh on coming back, not on the first focus: state is already loaded on
  // mount, and reloading it right away re-rendered the whole grid on app open.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) {
        refreshProfile();
        setIntroDismissed(getHomeIntroDismissed());
        setVerses(loadVerses());
        setPeekTick((n) => n + 1);
        void refreshDailyCounts();
      }
      focusedOnce.current = true;
    }, [refreshDailyCounts, refreshProfile]),
  );

  const seenVersion = useRef(contentVersion);
  useEffect(() => {
    if (seenVersion.current === contentVersion) return;
    seenVersion.current = contentVersion;
    setVerses(loadVerses());
  }, [contentVersion]);

  const handleDismissIntro = useCallback(() => {
    setHomeIntroDismissed(true);
    setIntroDismissed(true);
  }, []);

  const { tip, handle: handleTip } = useHomeTip(peekTick);

  const startEditing = () => {
    const start = tiles.filter((tile) => IMPLEMENTED_HOME_TOOLS.has(tile.id));
    draftStartRef.current = JSON.stringify(start);
    setDraft(start);
    setEditError(null);
  };
  const stopEditing = useCallback(
    (save: boolean) => {
      if (save && draft) {
        // Keep tools that aren't editable yet exactly as they were.
        const edited = new Map(draft.map((t) => [t.id, t]));
        setLayout(tiles.map((t) => edited.get(t.id) ?? t));
      }
      setHomeToolsSeen(IMPLEMENTED_HOME_TOOLS);
      setNewTools([]);
      setDraft(null);
      setLeavePromptOpen(false);
      setDragging(false);
      setEditError(null);
    },
    [draft, setLayout, tiles],
  );

  // «وريني»: counts as handled (it never comes back), then opens the place.
  const showTip = (t: TipDef) => {
    handleTip(t);
    if (t.target?.kind === 'homeEdit') startEditing();
    else if (t.target?.kind === 'route') router.push(t.target.href as Href);
  };

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (isEditing) {
          if (JSON.stringify(draft) === draftStartRef.current) stopEditing(false);
          else setLeavePromptOpen(true);
          return true;
        }
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          if (exitTimerRef.current) {
            clearTimeout(exitTimerRef.current);
            exitTimerRef.current = null;
          }
          setExitPromptVisible(false);
          BackHandler.exitApp();
          return true;
        }
        lastBackPressRef.current = now;
        setExitPromptVisible(true);
        if (exitTimerRef.current) {
          clearTimeout(exitTimerRef.current);
        }
        exitTimerRef.current = setTimeout(() => {
          setExitPromptVisible(false);
          exitTimerRef.current = null;
        }, 2000);
        return true;
      });

      return () => {
        sub.remove();
        lastBackPressRef.current = 0;
        if (exitTimerRef.current) {
          clearTimeout(exitTimerRef.current);
          exitTimerRef.current = null;
        }
        setExitPromptVisible(false);
      };
    }, [draft, isEditing, stopEditing]),
  );

  const peeks = useMemo(() => {
    const now = new Date(deviceClock.now());
    return buildHomePeeks(
      {
        blessing: pickDailyBlessing(db, now),
        name: pickDailyNameOfGod(db, now),
        prayers: listPrayersWithStats(db),
        readingPlan: getCurrentPlan(db, now),
      },
      profile,
      localDateKey(now),
    );
    // peekTick / contentVersion are refresh triggers, not inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, peekTick, contentVersion]);

  const insets = useSafeAreaInsets();
  const greetingText = profile.name.trim()
    ? `${uiCopy('homeGreetingPrefix', profile.gender)}${profile.name.trim()}`
    : uiCopy('homeGreetingNeutral', profile.gender);

  const { cols, step } = gridMetrics(width);
  const visibleTools = fitTiles(
    getVisibleHomeTools(tiles).filter(hasGrid),
    cols,
  ).filter(hasGrid);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <ScrollView
        scrollEnabled={!dragging}
        className="flex-1 bg-background"
        contentContainerClassName="gap-6 px-6 py-6"
      >
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-xl font-bold text-foreground"
            >
              {greetingText}
            </Text>
            <Text className="text-start text-sm text-muted-foreground">
              {uiCopy('homeSubtitle', profile.gender)}
            </Text>
          </View>

          {isEditing ? (
            <>
              <Pressable
                onPress={() => stopEditing(false)}
                accessibilityRole="button"
                accessibilityLabel={L.cancel}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card px-3"
              >
                <Text className="text-sm font-bold text-foreground">
                  {L.cancel}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => stopEditing(true)}
                accessibilityRole="button"
                accessibilityLabel={L.homeSaveOrder}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-primary px-4"
              >
                <Text className="text-sm font-bold text-primary-foreground">
                  {L.homeSave}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                onPress={startEditing}
                accessibilityRole="button"
                accessibilityLabel={
                  newTools.length
                    ? `${L.homeEditAction}${S.listSep}${L.homeNewToolsNotice} ${newTools
                        .map((id) => HOME_REGISTRY[id].title)
                        .join(S.listSep)}`
                    : L.homeEditAction
                }
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card"
              >
                <Icon as={Pencil} size={20} className="text-foreground" />
                {newTools.length ? (
                  <View
                    pointerEvents="none"
                    className="absolute h-2 w-2 rounded-full bg-accent"
                    style={{ top: 8, end: 8 }}
                  />
                ) : null}
              </Pressable>

              <Link href={ROUTES.settings} asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={S.openSettings}
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card"
                >
                  <Icon as={Settings} size={22} className="text-foreground" />
                </Pressable>
              </Link>
            </>
          )}
        </View>

        <AnimatedCollapse visible={!introDismissed && introAllowed} collapseGap={24}>
          <View className="gap-4 rounded-2xl border border-border bg-card p-4">
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-xl font-bold text-foreground"
            >
              {uiCopy('homeIntroHeading', profile.gender)}
            </Text>
            <Text className="text-start text-base text-muted-foreground">
              {uiCopy('homeIntroBody', profile.gender)}
            </Text>
            <Pressable
              onPress={handleDismissIntro}
              accessibilityRole="button"
              accessibilityLabel={uiCopy('homeIntroDismiss', profile.gender)}
              className="min-h-[44px] min-w-[44px] items-center justify-center self-start rounded-xl bg-primary px-4 py-2"
            >
              <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
                {uiCopy('homeIntroDismiss', profile.gender)}
              </Text>
            </Pressable>
          </View>
        </AnimatedCollapse>

        <TipCard
          tip={isEditing ? null : tip}
          gender={profile.gender}
          onGotIt={handleTip}
          onShowMe={showTip}
        />

        {draft ? (
          <View className="gap-3">
            {editError ? (
              <Text className="text-start text-sm text-destructive">
                {editError}
              </Text>
            ) : null}
            <HomeEditor
              tiles={draft}
              onChange={setDraft}
              verses={verses}
              peeks={peeks}
              newTools={newTools}
              profile={profile}
              onDragActive={setDragging}
              onError={setEditError}
            />
          </View>
        ) : (
          <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            style={{
              height: Math.max(0, rows(visibleTools) * step - GRID_GAP),
            }}
          >
            {width > 0 &&
              visibleTools.map((tile) => {
                const meta = HOME_REGISTRY[tile.id];
                return (
                  <Link
                    key={tile.id}
                    href={
                      meta.params
                        ? { pathname: meta.route, params: meta.params }
                        : meta.route
                    }
                    asChild
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={meta.title}
                      style={rectStyle(tile, step)}
                      className="overflow-hidden rounded-2xl border border-border bg-card"
                    >
                      <HomeTileBody
                        tile={tile}
                        verse={
                          tile.id === 'dailyVerse' || tile.id === 'weeklyVerse'
                            ? verses[tile.id]
                            : null
                        }
                        profile={profile}
                        dailyCounts={dailyCounts}
                        peek={peeks[tile.id]}
                      />
                    </Pressable>
                  </Link>
                );
              })}
          </View>
        )}

        {DEV_TOOLS_ENABLED ? (
          <View className="mt-2 flex-row flex-wrap justify-center gap-3">
            <Link href={ROUTES.torture} asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={L.tortureLink}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card px-5 py-2.5"
              >
                <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm text-foreground">
                  {L.tortureLink}
                </Text>
              </Pressable>
            </Link>
            <Link href={ROUTES.spike} asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={L.spikeLink}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-card px-5 py-2.5"
              >
                <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm text-foreground">{L.spikeLink}</Text>
              </Pressable>
            </Link>
          </View>
        ) : null}
      </ScrollView>
      <Dialog open={leavePromptOpen} onOpenChange={setLeavePromptOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-start">{S.leaveTitle}</DialogTitle>
            <DialogDescription className="text-start">
              {S.leaveBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Pressable
              onPress={() => stopEditing(false)}
              accessibilityRole="button"
              className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
            >
              <Text className="text-sm font-bold text-foreground">{S.discardChanges}</Text>
            </Pressable>
            <Pressable
              onPress={() => stopEditing(true)}
              accessibilityRole="button"
              className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-3"
            >
              <Text className="text-sm font-bold text-primary-foreground">{S.save}</Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {exitPromptVisible ? (
        <Animated.View
          entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)}
          exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)}
          pointerEvents="none"
          style={{ bottom: insets.bottom + 16 }}
          className="absolute self-center rounded-full bg-primary px-6 py-3 shadow-md"
        >
          <Text className="text-sm font-bold text-primary-foreground">
            {L.homeBackExitHint}
          </Text>
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}
