import { formatArabicDate, personalize, toArabicDigits } from '@roi/shared';
import { useFocusEffect } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Headphones,
  Pause,
  Play,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { BackButton } from '@/components/BackButton';
import { SafeAreaView } from '@/components/SafeAreaView';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/constants/theme';
import { db, deviceClock } from '@/features/db/client';
import { useProfile } from '@/features/profile/context';
import { Scripture } from '@/features/scripture/scripture';
import { useMemorizePlayer } from './audio';
import { memRecordingSchema, type MemRecording } from './models';
import { isSafeVoiceUri } from './PracticeFlowScreen';
import { listMemVerses, type MemVerseItem } from './repository';

interface PlaylistTrack {
  key: string;
  verse: MemVerseItem;
  recording: MemRecording;
}

function formatDurationArabic(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return toArabicDigits(`${mm}:${ss}`);
}

export function AudioPlaylistScreen() {
  const { profile } = useProfile();
  const [verses, setVerses] = useState<MemVerseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [continuous, setContinuous] = useState(false);

  const player = useMemorizePlayer();

  const loadVerses = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listMemVerses(db, new Date(deviceClock.now()));
      setVerses(items);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadVerses();
    }, [loadVerses]),
  );

  const tracks = useMemo<PlaylistTrack[]>(() => {
    const result: PlaylistTrack[] = [];
    for (const verse of verses) {
      for (const rec of verse.recordings) {
        const parsed = memRecordingSchema.safeParse(rec);
        if (parsed.success && isSafeVoiceUri(parsed.data.uri)) {
          result.push({
            key: `${verse.id}_${parsed.data.id}`,
            verse,
            recording: parsed.data,
          });
        }
      }
    }
    return result;
  }, [verses]);

  const activeTrack =
    activeIndex !== null && activeIndex >= 0 && activeIndex < tracks.length
      ? tracks[activeIndex]
      : null;

  const playTrackAt = useCallback(
    async (index: number, keepContinuous = true) => {
      const target = tracks[index];
      if (!target || !isSafeVoiceUri(target.recording.uri)) {
        return;
      }
      setActiveIndex(index);
      setContinuous(keepContinuous);
      await player.playUri(target.recording.uri);
    },
    [player, tracks],
  );

  const prevDidFinishRef = useRef(false);

  // Auto-advance to the next track when playback finishes in continuous mode.
  useEffect(() => {
    const justFinished = player.didJustFinish && !prevDidFinishRef.current;
    prevDidFinishRef.current = player.didJustFinish;
    if (!justFinished || activeIndex === null) {
      return;
    }
    const timer = setTimeout(() => {
      if (continuous && activeIndex + 1 < tracks.length) {
        void playTrackAt(activeIndex + 1, true);
      } else {
        setContinuous(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [activeIndex, continuous, playTrackAt, player.didJustFinish, tracks.length]);

  const handlePlayAll = useCallback(() => {
    if (tracks.length === 0) {
      return;
    }
    void playTrackAt(0, true);
  }, [playTrackAt, tracks.length]);

  const handleTogglePlayPause = useCallback(() => {
    if (activeTrack === null) {
      handlePlayAll();
      return;
    }
    player.togglePlayPause();
  }, [activeTrack, handlePlayAll, player]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    const prevIdx =
      activeIndex === null ? 0 : Math.max(0, activeIndex - 1);
    void playTrackAt(prevIdx, continuous);
  }, [activeIndex, continuous, playTrackAt, tracks.length]);

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    const nextIdx =
      activeIndex === null ? 0 : Math.min(tracks.length - 1, activeIndex + 1);
    void playTrackAt(nextIdx, continuous);
  }, [activeIndex, continuous, playTrackAt, tracks.length]);

  const totalSec =
    player.durationSec > 0
      ? player.durationSec
      : (activeTrack?.recording.durationSec ?? 0);
  const progressPct =
    totalSec > 0
      ? Math.min(100, Math.round((player.currentTimeSec / totalSec) * 100))
      : 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between gap-2 px-6 py-4">
        <BackButton fallback="/memorize" label="رجوع لحفظ الآيات" />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="text-xl font-bold text-foreground"
        >
          قائمة التسجيلات الصوتية
        </Text>
        <View className="min-h-[44px] min-w-[44px]" />
      </View>

      {!loading && tracks.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6 py-12">
          <View className="w-full items-center gap-3 rounded-2xl border border-border bg-card p-6">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Icon as={Headphones} size={24} className="text-accent" />
            </View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-center text-xl font-bold text-foreground"
            >
              مفيش تسجيلات صوتية لسه
            </Text>
            <Text className="text-center text-base text-muted-foreground">
              {profile.gender === 'female'
                ? 'سجّلي صوتك وإنتي بتسمّعي أي آية من شاشة التدريب وهتلاقيها متجمعة هنا'
                : 'سجّل صوتك وإنت بتسمّع أي آية من شاشة التدريب وهتلاقيها متجمعة هنا'}
            </Text>
          </View>
        </View>
      ) : (
        <View className="flex-1">
          {tracks.length > 0 ? (
            <View className="px-6 pb-3">
              <Pressable
                onPress={handlePlayAll}
                accessibilityRole="button"
                accessibilityLabel="تشغيل الكل"
                className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
              >
                <Icon as={Play} size={18} className="text-primary-foreground" />
                <Text numberOfLines={1} ellipsizeMode="clip" className="text-base font-bold text-primary-foreground">
                  تشغيل الكل
                </Text>
              </Pressable>
            </View>
          ) : null}

          <FlatList
            data={tracks}
            keyExtractor={(item) => item.key}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}
            ItemSeparatorComponent={() => <View className="h-3" />}
            renderItem={({ item, index }) => {
              const isSelected = activeIndex === index;
              const isPlayingThis = isSelected && player.isPlaying;
              const verseText = personalize(
                { text: item.verse.text ?? '', textFemale: item.verse.textFemale },
                profile,
              );
              return (
                <Pressable
                  onPress={() => void playTrackAt(index, true)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.verse.ref} — ${formatDurationArabic(item.recording.durationSec)}`}
                  className={`gap-2 rounded-2xl border p-4 ${
                    isSelected
                      ? 'border-accent bg-card'
                      : 'border-border bg-card'
                  }`}
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-sm font-bold text-foreground">
                      {item.verse.ref}
                    </Text>
                    <View className="flex-row items-center gap-2">
                      <Text className="text-sm text-muted-foreground">
                        {formatDurationArabic(item.recording.durationSec)}
                      </Text>
                      <Icon
                        as={isPlayingThis ? Pause : Play}
                        size={16}
                        className={
                          isSelected ? 'text-accent' : 'text-muted-foreground'
                        }
                      />
                    </View>
                  </View>
                  <Scripture numberOfLines={2}>{verseText}</Scripture>
                  <Text className="text-sm text-muted-foreground">
                    {formatArabicDate(new Date(item.recording.recordedAt))}
                  </Text>
                </Pressable>
              );
            }}
          />

          {activeTrack ? (
            <View className="gap-3 border-t border-border bg-card px-6 py-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 text-sm font-bold text-foreground">
                  {activeTrack.verse.ref}
                </Text>
                <Text className="text-sm text-muted-foreground">
                  {`${formatDurationArabic(player.currentTimeSec)} / ${formatDurationArabic(totalSec)}`}
                </Text>
              </View>

              <View className="h-1.5 overflow-hidden rounded-full bg-muted">
                <View
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${progressPct}%` }}
                />
              </View>

              <View className="flex-row items-center justify-center gap-4">
                <Pressable
                  onPress={handlePrev}
                  disabled={activeIndex === 0}
                  accessibilityRole="button"
                  accessibilityLabel="السابق"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-background"
                >
                  <Icon
                    as={ChevronRight}
                    size={20}
                    className={
                      activeIndex === 0
                        ? 'text-muted-foreground'
                        : 'text-foreground'
                    }
                  />
                </Pressable>

                <Pressable
                  onPress={handleTogglePlayPause}
                  accessibilityRole="button"
                  accessibilityLabel={
                    player.isPlaying ? 'إيقاف مؤقت' : 'اسمع التسجيل'
                  }
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-primary px-4"
                >
                  <Icon
                    as={player.isPlaying ? Pause : Play}
                    size={20}
                    className="text-primary-foreground"
                  />
                </Pressable>

                <Pressable
                  onPress={handleNext}
                  disabled={activeIndex === tracks.length - 1}
                  accessibilityRole="button"
                  accessibilityLabel="التالي"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-background"
                >
                  <Icon
                    as={ChevronLeft}
                    size={20}
                    className={
                      activeIndex === tracks.length - 1
                        ? 'text-muted-foreground'
                        : 'text-foreground'
                    }
                  />
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      )}
    </SafeAreaView>
  );
}
