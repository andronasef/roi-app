import { formatArabicDate, personalize, toArabicDigits, uuidv7 } from '@roi/shared';
import { Paths } from 'expo-file-system';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Check,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from 'react-native';
import { Rating, type Grade } from 'ts-fsrs';

import { BackButton } from '@/components/BackButton';
import { SafeAreaView } from '@/components/SafeAreaView';
import { TabPager } from '@/components/TabPager';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/constants/theme';
import { db, deviceClock } from '@/features/db/client';
import { useProfile } from '@/features/profile/context';
import { Scripture } from '@/features/scripture/scripture';
import { useAppearance } from '@/hooks/use-appearance';
import { track } from '@/services/telemetry';
import {
  MEMORIZE_VOICES_DIR,
  saveRecordedClip,
  deleteVoiceClip,
  useMemorizePlayer,
  useMemorizeRecorder,
} from './audio';
import {
  buildRevealIndices,
  evaluateTypingInput,
  memRecordingSchema,
  previewRatings,
  tokenizeVerseWords,
  type MemRecording,
  type RevealPercent,
  type TypingRecallMode,
} from './models';
import {
  addRecordingToMemVerse,
  getMemVerseById,
  listDueMemVerses,
  removeRecordingFromMemVerse,
  reviewVerse,
  type MemVerseItem,
} from './repository';

const PRACTICE_TABS = [
  { id: 'flashcard', label: 'فلاش كارد' },
  { id: 'reveal', label: 'إخفاء تدريجي' },
  { id: 'typing', label: 'تسميع كتابي' },
  { id: 'audio', label: 'تسجيل صوتي' },
] as const;

const REVEAL_OPTIONS: readonly { percent: RevealPercent; label: string }[] = [
  { percent: 0, label: 'إظهار الكل' },
  { percent: 25, label: 'إخفاء ٢٥٪' },
  { percent: 50, label: 'إخفاء ٥٠٪' },
  { percent: 100, label: 'إخفاء الكل' },
];

const FSRS_BUTTONS: readonly {
  grade: Grade;
  label: string;
  containerClass: string;
  labelClass: string;
  previewClass: string;
}[] = [
  {
    grade: Rating.Again,
    label: 'نسيت / تاني',
    containerClass: 'bg-destructive/15 border border-destructive',
    labelClass: 'text-destructive font-bold text-sm',
    previewClass: 'text-destructive text-sm',
  },
  {
    grade: Rating.Hard,
    label: 'صعب',
    containerClass: 'bg-muted border border-border',
    labelClass: 'text-foreground font-bold text-sm',
    previewClass: 'text-muted-foreground text-sm',
  },
  {
    grade: Rating.Good,
    label: 'كويس',
    containerClass: 'bg-card border border-accent',
    labelClass: 'text-accent font-bold text-sm',
    previewClass: 'text-accent text-sm',
  },
  {
    grade: Rating.Easy,
    label: 'سهل جداً',
    containerClass: 'bg-primary',
    labelClass: 'text-primary-foreground font-bold text-sm',
    previewClass: 'text-primary-foreground text-sm',
  },
];

function formatDurationArabic(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return toArabicDigits(`${mm}:${ss}`);
}

function formatIntervalPreview(days: number): string {
  const rounded = Math.max(0, Math.round(days));
  if (rounded === 0) {
    return 'النهاردة';
  }
  if (rounded === 1) {
    return 'بعد يوم';
  }
  return `بعد ${toArabicDigits(rounded)} أيام`;
}

/**
 * Verify local recording URI stays inside app-private `memorize_voices/` (T-06-07).
 */
export function isSafeVoiceUri(uri: string): boolean {
  if (!uri || !uri.startsWith('file://')) {
    return false;
  }
  const voicesPrefix = `${Paths.document.uri}${MEMORIZE_VOICES_DIR}/`;
  return uri.startsWith(voicesPrefix) || uri.includes(`/${MEMORIZE_VOICES_DIR}/`);
}

function parseValidatedRecordings(recordings: readonly MemRecording[]): MemRecording[] {
  const valid: MemRecording[] = [];
  for (const item of recordings) {
    const parsed = memRecordingSchema.safeParse(item);
    if (parsed.success && isSafeVoiceUri(parsed.data.uri)) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

export function PracticeFlowScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const { colors } = useAppearance();
  const params = useLocalSearchParams<{
    memVerseId?: string;
    initialTab?: string;
  }>();
  const targetMemVerseId =
    typeof params.memVerseId === 'string' && params.memVerseId.length > 0
      ? params.memVerseId
      : null;

  const initialTabIndex = useMemo(() => {
    const idx = PRACTICE_TABS.findIndex((t) => t.id === params.initialTab);
    return idx >= 0 ? idx : 0;
  }, [params.initialTab]);

  const [activeTab, setActiveTab] = useState(initialTabIndex);
  const [queue, setQueue] = useState<MemVerseItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  // Flashcard state
  const [revealed, setRevealed] = useState(false);
  const [ratingPreviews, setRatingPreviews] = useState<Record<Grade, number> | null>(
    null,
  );
  const [singleVerseRated, setSingleVerseRated] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);

  // Reveal challenge state
  const [revealPercent, setRevealPercent] = useState<RevealPercent | null>(null);
  const [revealSeed, setRevealSeed] = useState(1);
  const [tappedRevealed, setTappedRevealed] = useState<Set<number>>(() => new Set());

  // Typing recall state
  const [typingMode, setTypingMode] = useState<TypingRecallMode>('firstLetter');
  const [matchedWordIndex, setMatchedWordIndex] = useState(0);
  const [typingInput, setTypingInput] = useState('');

  // Audio recording & playback state
  const [micError, setMicError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemRecording | null>(null);

  const currentVerse = queue[currentIndex] ?? null;

  const resetPracticeForVerse = useCallback(() => {
    setRevealed(false);
    setSingleVerseRated(false);
    setTappedRevealed(new Set());
    setRevealPercent(null);
    setRevealSeed((prev) => prev + 1);
    setMatchedWordIndex(0);
    setTypingInput('');
    setMicError(null);
  }, []);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const now = new Date(deviceClock.now());
      if (targetMemVerseId) {
        const single = await getMemVerseById(db, targetMemVerseId, now);
        setQueue(single ? [single] : []);
        setCurrentIndex(0);
        setSessionCompleted(false);
      } else {
        const due = await listDueMemVerses(db, now);
        setQueue(due);
        setCurrentIndex(0);
        setSessionCompleted(due.length === 0);
      }
      resetPracticeForVerse();
    } finally {
      setLoading(false);
    }
  }, [resetPracticeForVerse, targetMemVerseId]);

  useFocusEffect(
    useCallback(() => {
      void loadQueue();
    }, [loadQueue]),
  );

  // Compute FSRS interval previews for the active card
  useEffect(() => {
    if (!currentVerse) {
      return;
    }
    let cancelled = false;
    void previewRatings(currentVerse.card, new Date(deviceClock.now())).then(
      (previews) => {
        if (!cancelled) {
          setRatingPreviews(previews);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [currentVerse]);

  const effectiveRatingPreviews = currentVerse ? ratingPreviews : null;

  const personalizedText = useMemo(() => {
    if (!currentVerse) {
      return '';
    }
    return personalize(
      { text: currentVerse.text ?? '', textFemale: currentVerse.textFemale },
      profile,
    );
  }, [currentVerse, profile]);

  const words = useMemo(() => tokenizeVerseWords(personalizedText), [personalizedText]);

  const hiddenIndices = useMemo(
    () => buildRevealIndices(words.length, revealPercent ?? 0, revealSeed),
    [words.length, revealPercent, revealSeed],
  );

  const safeRecordings = useMemo(
    () => (currentVerse ? parseValidatedRecordings(currentVerse.recordings) : []),
    [currentVerse],
  );

  const handleSavedClip = useCallback(
    async (uri: string | null, durationSec: number) => {
      if (!uri || !currentVerse) {
        return;
      }
      try {
        const nowMs = deviceClock.now();
        const savedUri = saveRecordedClip(uri, currentVerse.id, nowMs);
        const recording: MemRecording = {
          id: uuidv7(nowMs, deviceClock.rand),
          uri: savedUri,
          durationSec,
          recordedAt: nowMs,
        };
        const updated = await addRecordingToMemVerse(
          db,
          deviceClock,
          currentVerse.id,
          recording,
        );
        if (updated) {
          setQueue((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
        }
      } catch {
        setMicError('تعذر حفظ التسجيل — حاول مرة تانية');
      }
    },
    [currentVerse],
  );

  const recorder = useMemorizeRecorder((result) => {
    void handleSavedClip(result.uri, result.durationSec);
  });

  const player = useMemorizePlayer();

  const activePlayingId = player.didJustFinish ? null : playingId;

  const handleTogglePlayRecording = useCallback(
    async (rec: MemRecording) => {
      if (!isSafeVoiceUri(rec.uri)) {
        return;
      }
      if (activePlayingId === rec.id) {
        player.togglePlayPause();
        if (player.isPlaying) {
          setPlayingId(null);
        }
        return;
      }
      setPlayingId(rec.id);
      await player.playUri(rec.uri);
    },
    [activePlayingId, player],
  );

  const handleToggleRecord = useCallback(async () => {
    if (recorder.isRecording) {
      const stopped = await recorder.stopRecording();
      await handleSavedClip(stopped.uri, stopped.durationSec);
      return;
    }
    setMicError(null);
    const res = await recorder.startRecording();
    if (!res.ok) {
      setMicError(res.message);
    }
  }, [handleSavedClip, recorder]);

  const handleConfirmDeleteRecording = useCallback(async () => {
    if (!deleteTarget || !currentVerse) {
      setDeleteTarget(null);
      return;
    }
    if (playingId === deleteTarget.id) {
      player.pause();
      setPlayingId(null);
    }
    if (isSafeVoiceUri(deleteTarget.uri)) {
      deleteVoiceClip(deleteTarget.uri);
    }
    const updated = await removeRecordingFromMemVerse(
      db,
      deviceClock,
      currentVerse.id,
      deleteTarget.id,
    );
    if (updated) {
      setQueue((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
    }
    setDeleteTarget(null);
  }, [currentVerse, deleteTarget, player, playingId]);

  const handleRate = useCallback(
    async (grade: Grade) => {
      if (!currentVerse || submittingRating) {
        return;
      }
      setSubmittingRating(true);
      try {
        const updated = await reviewVerse(db, deviceClock, currentVerse.id, grade);
        if (targetMemVerseId) {
          if (updated) {
            setQueue([updated]);
          }
          setSingleVerseRated(true);
          return;
        }
        if (currentIndex + 1 < queue.length) {
          setCurrentIndex((prev) => prev + 1);
          resetPracticeForVerse();
        } else {
          track('review_session_completed');
          setSessionCompleted(true);
        }
      } finally {
        setSubmittingRating(false);
      }
    },
    [
      currentIndex,
      currentVerse,
      queue.length,
      resetPracticeForVerse,
      submittingRating,
      targetMemVerseId,
    ],
  );

  const handleTypingChange = useCallback(
    (nextText: string) => {
      setTypingInput(nextText);
      const evaluation = evaluateTypingInput(
        words,
        matchedWordIndex,
        nextText,
        typingMode,
      );
      if (evaluation.matched) {
        setMatchedWordIndex(evaluation.nextIndex);
        setTypingInput('');
      }
    },
    [matchedWordIndex, typingMode, words],
  );

  const handleSelectRevealPercent = useCallback((percent: RevealPercent) => {
    setRevealPercent(percent);
    setTappedRevealed(new Set());
    setRevealSeed((prev) => prev + 1);
  }, []);

  const handleReturnToMemorize = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/memorize');
    }
  }, [router]);

  const progressText =
    queue.length > 0
      ? `${toArabicDigits(Math.min(currentIndex + 1, queue.length))} من ${toArabicDigits(queue.length)}`
      : '';

  const typingCompleted = words.length > 0 && matchedWordIndex >= words.length;
  const typingProgressPct =
    words.length > 0 ? Math.min(100, Math.round((matchedWordIndex / words.length) * 100)) : 0;

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-row items-center justify-between px-6 py-4">
          <BackButton fallback="/memorize" label="رجوع لحفظ الآيات" />
        </View>
      </SafeAreaView>
    );
  }

  if (sessionCompleted || !currentVerse) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-row items-center justify-between px-6 py-4">
          <BackButton fallback="/memorize" label="رجوع لحفظ الآيات" />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-xl font-bold text-foreground"
          >
            المراجعة
          </Text>
          <View className="min-h-[44px] min-w-[44px]" />
        </View>

        <View className="flex-1 items-center justify-center px-6">
          <View className="w-full items-center gap-4 rounded-2xl border border-border bg-card p-6">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-accent/15">
              <Icon as={Check} size={24} className="text-accent" />
            </View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-center text-xl font-bold text-foreground"
            >
              {targetMemVerseId && !currentVerse
                ? 'الآية مش موجودة'
                : 'خلصت مراجعة النهاردة ✓'}
            </Text>
            <Pressable
              onPress={handleReturnToMemorize}
              accessibilityRole="button"
              accessibilityLabel="رجوع لحفظ الآيات"
              className="min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-6 py-4"
            >
              <Text numberOfLines={1} ellipsizeMode="clip" className="text-base font-bold text-primary-foreground">
                رجوع لحفظ الآيات
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const flashcardPage = (
    <View className="gap-4 pb-8">
      <View className="min-h-[220px] justify-center gap-4 rounded-2xl border border-border bg-card p-6">
        <Text className="text-center text-sm font-bold text-accent">
          {currentVerse.ref}
        </Text>
        {revealed ? (
          <Scripture className="text-center">{personalizedText}</Scripture>
        ) : (
          <Pressable
            onPress={() => setRevealed(true)}
            accessibilityRole="button"
            accessibilityLabel="أظهر الآية"
            className="min-h-[44px] items-center justify-center self-center rounded-xl bg-primary px-6 py-4"
          >
            <Text className="text-base font-bold text-primary-foreground">
              أظهر الآية
            </Text>
          </Pressable>
        )}
      </View>

      {revealed ? (
        <View className="gap-3">
          {singleVerseRated ? (
            <View className="items-center rounded-xl border border-accent/40 bg-card p-3">
              <Text className="text-sm font-bold text-accent">
                تم تسجيل المراجعة ✓
              </Text>
            </View>
          ) : null}

          <View className="flex-row gap-2">
            {FSRS_BUTTONS.map((btn) => {
              const previewDays = effectiveRatingPreviews?.[btn.grade] ?? 0;
              return (
                <Pressable
                  key={btn.grade}
                  disabled={submittingRating}
                  onPress={() => void handleRate(btn.grade)}
                  accessibilityRole="button"
                  accessibilityLabel={btn.label}
                  className={`min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl p-2 ${btn.containerClass}`}
                >
                  <Text className={`text-center ${btn.labelClass}`}>
                    {btn.label}
                  </Text>
                  <Text className={`text-center ${btn.previewClass}`}>
                    {formatIntervalPreview(previewDays)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );

  const revealPage = (
    <View className="gap-4 pb-8">
      <View className="flex-row flex-wrap gap-2">
        {REVEAL_OPTIONS.map((opt) => {
          const active = revealPercent === opt.percent;
          return (
            <Pressable
              key={opt.percent}
              onPress={() => handleSelectRevealPercent(opt.percent)}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              accessibilityState={{ selected: active }}
              className={`min-h-[44px] items-center justify-center rounded-xl px-4 py-2 ${
                active
                  ? 'bg-primary'
                  : 'border border-border bg-card'
              }`}
            >
              <Text
                className={`text-sm ${
                  active
                    ? 'font-bold text-primary-foreground'
                    : 'text-foreground'
                }`}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
        <Text className="text-sm font-bold text-accent">{currentVerse.ref}</Text>
        {revealPercent === null ? (
          <Text className="py-4 text-center text-base text-muted-foreground">
            الآية هتظهر بعد اختيار نسبة الإخفاء
          </Text>
        ) : (
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-3">
            {words.map((word, index) => {
              const isHidden =
                hiddenIndices.has(index) && !tappedRevealed.has(index);
              if (!isHidden) {
                return <Scripture key={`${index}-${word}`}>{word}</Scripture>;
              }
              const blankWidth = Math.max(44, Math.min(120, word.length * 11));
              return (
                <Pressable
                  key={`${index}-blank`}
                  onPress={() =>
                    setTappedRevealed((prev) => {
                      const next = new Set(prev);
                      next.add(index);
                      return next;
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="إظهار الكلمة"
                  style={{ minWidth: blankWidth }}
                  className="min-h-[44px] items-center justify-center rounded-lg border-b-2 border-border bg-muted px-2"
                >
                  <Text className="text-base text-muted-foreground">____</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );

  const typingPage = (
    <View className="gap-4 pb-8">
      <View className="flex-row gap-2">
        {(
          [
            { id: 'firstLetter', label: 'أول حرف' },
            { id: 'fullWord', label: 'كلمة كاملة' },
          ] as const
        ).map((mode) => {
          const active = typingMode === mode.id;
          return (
            <Pressable
              key={mode.id}
              onPress={() => {
                setTypingMode(mode.id);
                setMatchedWordIndex(0);
                setTypingInput('');
              }}
              accessibilityRole="button"
              accessibilityLabel={mode.label}
              accessibilityState={{ selected: active }}
              className={`min-h-[44px] flex-1 items-center justify-center rounded-xl px-4 py-2 ${
                active ? 'bg-primary' : 'border border-border bg-card'
              }`}
            >
              <Text
                className={`text-sm ${
                  active
                    ? 'font-bold text-primary-foreground'
                    : 'text-foreground'
                }`}
              >
                {mode.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-foreground">التقدم</Text>
          <Text className="text-sm text-muted-foreground">
            {`${toArabicDigits(Math.min(matchedWordIndex, words.length))} من ${toArabicDigits(words.length)}`}
          </Text>
        </View>
        <View className="h-2 overflow-hidden rounded-full bg-muted">
          <View
            className="h-full rounded-full bg-accent"
            style={{ width: `${typingProgressPct}%` }}
          />
        </View>
      </View>

      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
        <Text className="text-sm font-bold text-accent">{currentVerse.ref}</Text>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-2">
          {words.map((word, idx) => {
            if (idx < matchedWordIndex) {
              return <Scripture key={`${idx}-${word}`}>{word}</Scripture>;
            }
            return (
              <Text
                key={`${idx}-pending`}
                className="text-base text-muted-foreground"
              >
                ____
              </Text>
            );
          })}
        </View>
      </View>

      {typingCompleted ? (
        <View className="items-center gap-3 rounded-2xl border border-accent/40 bg-card p-4">
          <Text className="text-base font-bold text-accent">
            أحسنت! خلصت التسميع الكتابي ✓
          </Text>
          <Pressable
            onPress={() => {
              setMatchedWordIndex(0);
              setTypingInput('');
            }}
            accessibilityRole="button"
            accessibilityLabel="إعادة التسميع"
            className="min-h-[44px] flex-row items-center gap-2 rounded-xl border border-border bg-background px-4 py-2"
          >
            <Icon as={RotateCcw} size={18} className="text-foreground" />
            <Text className="text-sm font-bold text-foreground">
              إعادة التسميع
            </Text>
          </Pressable>
        </View>
      ) : (
        <TextInput
          value={typingInput}
          onChangeText={handleTypingChange}
          accessibilityLabel="حقل التسميع الكتابي"
          placeholder={
            typingMode === 'firstLetter'
              ? 'اكتب أول حرف من الكلمة...'
              : 'اكتب الكلمة...'
          }
          placeholderTextColor={colors.mutedForeground}
          autoCorrect={false}
          autoCapitalize="none"
          className="min-h-[44px] rounded-xl border border-input bg-card p-4 text-start text-base text-foreground"
        />
      )}
    </View>
  );

  const audioPage = (
    <View className="gap-4 pb-8">
      <View className="items-center gap-4 rounded-2xl border border-border bg-card p-6">
        <Text className="text-sm font-bold text-accent">{currentVerse.ref}</Text>
        <Scripture className="text-center">{personalizedText}</Scripture>

        <View className="flex-row items-center gap-2">
          {recorder.isRecording ? (
            <View className="h-3 w-3 rounded-full bg-destructive" />
          ) : null}
          <Text
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-xl font-bold text-foreground"
          >
            {formatDurationArabic(recorder.durationSec)}
          </Text>
        </View>

        <Pressable
          onPress={() => void handleToggleRecord()}
          accessibilityRole="button"
          accessibilityLabel={
            recorder.isRecording ? 'وقّف التسجيل' : 'ابدأ التسجيل'
          }
          className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-xl px-6 py-4 ${
            recorder.isRecording ? 'bg-destructive' : 'bg-primary'
          }`}
        >
          <Icon
            as={recorder.isRecording ? Square : Mic}
            size={20}
            className={
              recorder.isRecording
                ? 'text-destructive-foreground'
                : 'text-primary-foreground'
            }
          />
          <Text
            className={`text-base font-bold ${
              recorder.isRecording
                ? 'text-destructive-foreground'
                : 'text-primary-foreground'
            }`}
          >
            {recorder.isRecording ? 'وقّف التسجيل' : 'ابدأ التسجيل'}
          </Text>
        </Pressable>

        {micError ? (
          <Text className="text-center text-sm text-destructive">
            {micError}
          </Text>
        ) : null}
      </View>

      {safeRecordings.length > 0 ? (
        <View className="gap-3">
          <Text className="text-sm font-bold text-foreground">
            التسجيلات المحفوظة
          </Text>
          {safeRecordings.map((rec) => {
            const isPlayingThis = activePlayingId === rec.id && player.isPlaying;
            return (
              <View
                key={rec.id}
                className="flex-row items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4"
              >
                <Pressable
                  onPress={() => void handleTogglePlayRecording(rec)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isPlayingThis ? 'إيقاف مؤقت' : 'اسمع التسجيل'
                  }
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-primary"
                >
                  <Icon
                    as={isPlayingThis ? Pause : Play}
                    size={18}
                    className="text-primary-foreground"
                  />
                </Pressable>

                <View className="flex-1 gap-1">
                  <Text className="text-sm font-bold text-foreground">
                    {formatDurationArabic(rec.durationSec)}
                  </Text>
                  <Text className="text-sm text-muted-foreground">
                    {formatArabicDate(new Date(rec.recordedAt))}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setDeleteTarget(rec)}
                  accessibilityRole="button"
                  accessibilityLabel="حذف التسجيل"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-border bg-background"
                >
                  <Icon as={Trash2} size={18} className="text-destructive" />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between gap-2 px-6 py-4">
        <BackButton fallback="/memorize" label="رجوع لحفظ الآيات" />
        <View className="flex-1 items-center">
          <Text className="text-sm font-bold text-foreground">
            {currentVerse.ref}
          </Text>
          {progressText ? (
            <Text className="text-sm text-muted-foreground">{progressText}</Text>
          ) : null}
        </View>
        <View className="min-h-[44px] min-w-[44px]" />
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TabPager
          tabs={PRACTICE_TABS}
          activeIndex={activeTab}
          onChange={setActiveTab}
          pages={[flashcardPage, revealPage, typingPage, audioPage]}
        />
      </KeyboardAvoidingView>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>حذف التسجيل الصوتي</DialogTitle>
            <DialogDescription>
              {profile.gender === 'female'
                ? 'متأكدة إنك عايزة تحذفي التسجيل ده؟'
                : 'متأكد إنك عايز تحذف التسجيل ده؟'}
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
              onPress={() => void handleConfirmDeleteRecording()}
              accessibilityRole="button"
              accessibilityLabel="احذف التسجيل"
              className="min-h-[44px] items-center justify-center rounded-xl bg-destructive px-4 py-2"
            >
              <Text className="text-sm font-bold text-destructive-foreground">
                احذف التسجيل
              </Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SafeAreaView>
  );
}
