import { hasMeaningfulText, normalizeArabic } from '@roi/shared';
import {
  DefaultScheduler,
  Rating,
  State,
  type Grade,
} from 'ts-fsrs';
import { z } from 'zod';

import { MEMORIZE_STRINGS } from './strings';

/** Stability threshold (days) at which a verse counts as memorized (D-02, MEM-09). */
export const MEMORIZED_STABILITY_DAYS = 30;

export const memorizeSettingsSchema = z.object({
  dailyNewCap: z.number().int().min(1).max(20).default(5),
  reminderEnabled: z.boolean().default(false),
  reminderHour: z.number().int().min(0).max(23).default(19),
  reminderMinute: z.number().int().min(0).max(59).default(0),
});

export type MemorizeSettings = z.infer<typeof memorizeSettingsSchema>;

export const DEFAULT_MEMORIZE_SETTINGS: MemorizeSettings =
  memorizeSettingsSchema.parse({});

/** Shown when a required verse field is blank / invisible-only / diacritics-only. */
export const EMPTY_TEXT_ERROR = MEMORIZE_STRINGS.emptyTextError;

export const memRecordingSchema = z.object({
  id: z.string().min(1),
  uri: z.string().min(1),
  durationSec: z.number().nonnegative(),
  recordedAt: z.number().int().nonnegative(),
});

export type MemRecording = z.infer<typeof memRecordingSchema>;

export const customVerseInputSchema = z.object({
  text: z.string().trim().max(2000).refine(hasMeaningfulText, EMPTY_TEXT_ERROR),
  ref: z.string().trim().max(200).refine(hasMeaningfulText, EMPTY_TEXT_ERROR),
  category: z.string().trim().max(100).nullable().optional(),
});

export type CustomVerseInput = z.infer<typeof customVerseInputSchema>;

export type MemorizeFilter = 'all' | 'due' | 'learning' | 'memorized' | 'audio';
export type RevealPercent = 0 | 25 | 50 | 100;
export type TypingRecallMode = 'firstLetter' | 'fullWord';

export const FSRS_MODEL_NAME = 'FSRS-7';

export const REVIEW_GRADES: readonly Grade[] = [
  Rating.Again,
  Rating.Hard,
  Rating.Good,
  Rating.Easy,
] as const;

let schedulerPromise: ReturnType<typeof DefaultScheduler<'FSRS-7'>> | null = null;

/** Singleton ts-fsrs 6.0.1 DefaultScheduler (FSRS-7). */
export function getMemorizeScheduler() {
  if (!schedulerPromise) {
    schedulerPromise = DefaultScheduler({});
  }
  return schedulerPromise;
}

/** Card type produced and consumed by ts-fsrs 6.0.1 DefaultScheduler (FSRS-7). */
export type MemorizeCard = ReturnType<
  Awaited<ReturnType<typeof getMemorizeScheduler>>['newCard']
>;

const persistedCardSchema = z.object({
  stability: z.number(),
  stabilityFast: z.number().optional(),
  difficulty: z.number(),
  state: z.number().int(),
  scheduleStatus: z.enum(['new', 'learning', 'review', 'relearning']).optional(),
  dueAt: z.union([z.string(), z.number(), z.date()]),
  lastReviewAt: z.union([z.string(), z.number(), z.date()]).nullable().optional(),
  cardId: z.union([z.string(), z.number()]).optional(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  scheduledDays: z.number().nonnegative(),
  learningStep: z.number().int().nonnegative().optional(),
});

/**
 * Safely parse a serialized ts-fsrs Card JSON string, reviving Date fields
 * and falling back to a fresh newCard on null or malformed input (T-06-02).
 */
export async function parseFsrsCard(
  fsrsJson: string | null | undefined,
  memVerseId: string,
  now: Date,
): Promise<MemorizeCard> {
  const scheduler = await getMemorizeScheduler();
  if (!fsrsJson) {
    return scheduler.newCard({ cardId: memVerseId, now });
  }
  try {
    const raw: unknown = JSON.parse(fsrsJson);
    const parsed = persistedCardSchema.safeParse(raw);
    if (!parsed.success) {
      return scheduler.newCard({ cardId: memVerseId, now });
    }
    const data = parsed.data;
    const dueAt = new Date(data.dueAt);
    const lastReviewAt = data.lastReviewAt ? new Date(data.lastReviewAt) : null;
    if (
      Number.isNaN(dueAt.getTime()) ||
      (lastReviewAt !== null && Number.isNaN(lastReviewAt.getTime()))
    ) {
      return scheduler.newCard({ cardId: memVerseId, now });
    }
    return {
      ...scheduler.newCard({ cardId: memVerseId, now }),
      ...data,
      cardId: data.cardId ?? memVerseId,
      dueAt,
      lastReviewAt,
      state: data.state as State,
    } as MemorizeCard;
  } catch {
    return scheduler.newCard({ cardId: memVerseId, now });
  }
}

/** Safely parse recordings JSON array with [] fallback on malformed input (T-06-02). */
export function parseRecordings(
  recordingsJson: string | null | undefined,
): MemRecording[] {
  if (!recordingsJson) {
    return [];
  }
  try {
    const raw: unknown = JSON.parse(recordingsJson);
    const parsed = z.array(memRecordingSchema).safeParse(raw);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

/** Newest recording by `recordedAt` (array order is unreliable after restore/merge); ties go to the later element. */
export function latestRecording(
  recordings: readonly MemRecording[],
): MemRecording | null {
  return recordings.reduce<MemRecording | null>(
    (best, r) => (best === null || r.recordedAt >= best.recordedAt ? r : best),
    null,
  );
}

/** Playlist playback modes: play in order, loop the active row, loop the whole list. */
export const PLAYBACK_MODES = ['normal', 'repeatOne', 'repeatAll'] as const;
export type PlaybackMode = (typeof PLAYBACK_MODES)[number];

/** Row to play after row `current` finishes, or null to stop. */
export function autoAdvanceIndex(
  mode: PlaybackMode,
  current: number,
  count: number,
): number | null {
  if (current < 0 || current >= count) return null;
  if (mode === 'repeatOne') return current;
  if (current + 1 < count) return current + 1;
  return mode === 'repeatAll' ? 0 : null;
}

/** Stored mode string back to a mode; anything unknown is normal. */
export function parsePlaybackMode(value: unknown): PlaybackMode {
  return (PLAYBACK_MODES as readonly unknown[]).includes(value)
    ? (value as PlaybackMode)
    : 'normal';
}

/**
 * Wrap a listener so it runs only when a clip plays to its end. A pause
 * (including the Android lock-screen Stop, which pauses at 0) never advances.
 */
export function onlyWhenFinished(listener: () => void) {
  return (status: { didJustFinish?: boolean }) => {
    if (status.didJustFinish) listener();
  };
}

/**
 * Preview scheduledDays for all 4 Rating grades using ts-fsrs 6.0.1 iterable preview.
 */
export async function previewRatings(
  card: MemorizeCard,
  now: Date,
): Promise<Record<Grade, number>> {
  const scheduler = await getMemorizeScheduler();
  const result: Record<Grade, number> = {
    [Rating.Again]: 0,
    [Rating.Hard]: 0,
    [Rating.Good]: 0,
    [Rating.Easy]: 0,
  };
  for (const item of scheduler.preview({ card, now })) {
    const grade = item.revlog.rating as Grade;
    result[grade] = item.card.scheduledDays;
  }
  return result;
}

/**
 * A verse counts as memorized at >= 30 days FSRS stability or manual override (D-02, MEM-09).
 */
export function isVerseMemorized(
  card: Pick<MemorizeCard, 'stability'>,
  manualMemorized: boolean,
): boolean {
  return manualMemorized || card.stability >= MEMORIZED_STABILITY_DAYS;
}

/**
 * Forgiving streak: counts distinct active review days without resetting to 0
 * or shaming the user on missed days (D-02, MEM-10).
 */
export function computeForgivingStreak(
  distinctLocalDates: readonly string[],
  _todayKey?: string,
): number {
  const uniqueDays = new Set<string>();
  for (const dateKey of distinctLocalDates) {
    if (dateKey && dateKey.trim().length > 0) {
      uniqueDays.add(dateKey.trim());
    }
  }
  return uniqueDays.size;
}

/** Tokenize verse text into whitespace-delimited words. */
export function tokenizeVerseWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/** Deterministic PRNG (mulberry32) for reproducible reveal masks. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build the set of word indices to hide for 0%, 25%, 50%, or 100% reveal challenge (MEM-06).
 */
export function buildRevealIndices(
  wordCount: number,
  percent: RevealPercent,
  seed = 1,
): Set<number> {
  if (wordCount <= 0 || percent === 0) {
    return new Set();
  }
  if (percent === 100) {
    return new Set(Array.from({ length: wordCount }, (_, i) => i));
  }
  const targetCount = Math.max(1, Math.round((wordCount * percent) / 100));
  const indices = Array.from({ length: wordCount }, (_, i) => i);
  const rand = mulberry32(seed);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  return new Set(indices.slice(0, targetCount));
}

// Includes curly quotes/apostrophes (iOS smart punctuation, English Bible text: “Lord’s”).
const PUNCTUATION_STRIP = /[.,!?;:'"«»“”‘’‛‟ʼ()\[\]{}،؛؟\-–—…/\\|@#$%^&*_+=~`<>]/g;

// Accented Latin letters (Latin-1 Supplement + Extended-A/B). Arabic is never touched here.
const LATIN_ACCENTED = /[\u00C0-\u024F]/g;
const COMBINING_MARKS = /[\u0300-\u036F]/g;

/** é → e, Ñ → N, so English typing ignores accents the keyboard may not offer. */
function stripLatinAccents(text: string): string {
  return text.replace(LATIN_ACCENTED, (ch) =>
    typeof ch.normalize === 'function'
      ? ch.normalize('NFD').replace(COMBINING_MARKS, '')
      : ch,
  );
}

/**
 * Comparison form of a word for typing recall: Arabic is diacritic/variant
 * insensitive (normalizeArabic), Latin text is case-, accent- and
 * punctuation-insensitive ("Lord’s" === "lords").
 */
function normalizeForTyping(word: string): string {
  return stripLatinAccents(normalizeArabic(word))
    .replace(PUNCTUATION_STRIP, '')
    .trim();
}

/** Advance past any punctuation-only tokens (where normalizeForTyping(word) === ''). */
function skipPunctuationTokens(
  words: readonly string[],
  startIndex: number,
): number {
  let idx = Math.max(0, startIndex);
  while (idx < words.length && normalizeForTyping(words[idx]!) === '') {
    idx += 1;
  }
  return idx;
}

export interface TypingEvaluationResult {
  matched: boolean;
  nextIndex: number;
  completed: boolean;
  expected: string;
}

/**
 * Hermes-safe recall evaluation (Arabic or English verses) for 'firstLetter' and 'fullWord' modes (MEM-07).
 * Auto-skips punctuation-only tokens and uses normalizeArabic() without Intl.Segmenter or \p{}.
 */
export function evaluateTypingInput(
  words: readonly string[],
  currentIndex: number,
  input: string,
  mode: TypingRecallMode,
): TypingEvaluationResult {
  const activeIndex = skipPunctuationTokens(words, currentIndex);
  if (activeIndex >= words.length) {
    return {
      matched: true,
      nextIndex: words.length,
      completed: true,
      expected: '',
    };
  }

  const normalizedWord = normalizeForTyping(words[activeIndex]!);
  const normalizedInput = normalizeForTyping(input);

  const expected =
    mode === 'firstLetter' ? normalizedWord.charAt(0) : normalizedWord;
  const actual =
    mode === 'firstLetter' ? normalizedInput.slice(-1) : normalizedInput;

  if (actual.length > 0 && actual === expected) {
    const nextIndex = skipPunctuationTokens(words, activeIndex + 1);
    return {
      matched: true,
      nextIndex,
      completed: nextIndex >= words.length,
      expected,
    };
  }

  return {
    matched: false,
    nextIndex: activeIndex,
    completed: false,
    expected,
  };
}
