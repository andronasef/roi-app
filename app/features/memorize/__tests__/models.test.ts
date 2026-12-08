import { Rating } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';

import {
  autoAdvanceIndex,
  buildRevealIndices,
  computeForgivingStreak,
  customVerseInputSchema,
  evaluateTypingInput,
  getMemorizeScheduler,
  isVerseMemorized,
  latestRecording,
  memorizeSettingsSchema,
  onlyWhenFinished,
  parseFsrsCard,
  parsePlaybackMode,
  parseRecordings,
  previewRatings,
  tokenizeVerseWords,
} from '../models';

describe('memorize models', () => {
  it('previewRatings iterates scheduler.preview and returns scheduledDays for all 4 Rating grades', async () => {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const scheduler = await getMemorizeScheduler();
    const card = scheduler.newCard({ cardId: 'verse-1', now });

    const previews = await previewRatings(card, now);

    expect(typeof previews[Rating.Again]).toBe('number');
    expect(typeof previews[Rating.Hard]).toBe('number');
    expect(typeof previews[Rating.Good]).toBe('number');
    expect(typeof previews[Rating.Easy]).toBe('number');
    expect(previews[Rating.Easy]).toBeGreaterThan(previews[Rating.Good]);
    expect(previews[Rating.Good]).toBeGreaterThanOrEqual(previews[Rating.Hard]);
  });

  it('parseFsrsCard revives dates and falls back safely on malformed JSON', async () => {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const scheduler = await getMemorizeScheduler();
    const fresh = scheduler.newCard({ cardId: 'verse-1', now });
    const serialized = JSON.stringify(fresh);

    const revived = await parseFsrsCard(serialized, 'verse-1', now);
    expect(revived.dueAt).toBeInstanceOf(Date);
    expect(revived.dueAt.toISOString()).toBe(fresh.dueAt.toISOString());

    const fallback = await parseFsrsCard('{bad-json', 'verse-1', now);
    expect(fallback.reps).toBe(0);
    expect(fallback.dueAt).toBeInstanceOf(Date);

    expect(parseRecordings('not-json')).toEqual([]);
  });

  it('isVerseMemorized returns true at >= 30 days FSRS stability or manual override', () => {
    expect(isVerseMemorized({ stability: 29.9 }, false)).toBe(false);
    expect(isVerseMemorized({ stability: 30 }, false)).toBe(true);
    expect(isVerseMemorized({ stability: 45 }, false)).toBe(true);
    expect(isVerseMemorized({ stability: 0 }, true)).toBe(true);
  });

  it('computeForgivingStreak counts active review days without resetting on missed days', () => {
    expect(computeForgivingStreak([], '2026-11-26')).toBe(0);
    expect(
      computeForgivingStreak(
        ['2026-11-20', '2026-11-24', '2026-11-24', '2026-11-25'],
        '2026-11-26',
      ),
    ).toBe(3);
  });

  it('validates memorizeSettingsSchema and customVerseInputSchema bounds', () => {
    expect(memorizeSettingsSchema.parse({}).dailyNewCap).toBe(5);
    expect(() => memorizeSettingsSchema.parse({ dailyNewCap: 0 })).toThrow();
    expect(() => memorizeSettingsSchema.parse({ dailyNewCap: 21 })).toThrow();
    expect(() =>
      customVerseInputSchema.parse({ text: '   ', ref: 'مزمور ٢٣: ١' }),
    ).toThrow();
  });

  it('builds reveal masks for 0%, 25%, 50%, 100%', () => {
    const words = tokenizeVerseWords('الرَّبُّ رَاعِيَّ فَلَا يُعْوِزُنِي شَيْءٌ');
    expect(words).toHaveLength(5);
    expect(buildRevealIndices(5, 0).size).toBe(0);
    expect(buildRevealIndices(5, 25, 42).size).toBe(1);
    expect(buildRevealIndices(5, 50, 42).size).toBe(3);
    expect(buildRevealIndices(5, 100).size).toBe(5);
  });

  it('evaluateTypingInput handles tashkeel Arabic firstLetter and fullWord recall and skips punctuation', () => {
    const words = tokenizeVerseWords('الرَّبُّ ، رَاعِيَّ !');

    // First word: "الرَّبُّ" -> normalized "الرب" -> first letter "ا" (matches أ/إ/ا)
    const step1 = evaluateTypingInput(words, 0, 'أ', 'firstLetter');
    expect(step1.matched).toBe(true);
    // Should auto-skip "،" at index 1 and land on "رَاعِيَّ" at index 2
    expect(step1.nextIndex).toBe(2);
    expect(step1.completed).toBe(false);

    // Wrong letter does not advance
    const wrong = evaluateTypingInput(words, 2, 'ب', 'firstLetter');
    expect(wrong.matched).toBe(false);
    expect(wrong.nextIndex).toBe(2);

    // Full word recall on "رَاعِيَّ" -> normalized "راعي" (matches without tashkeel)
    const step2 = evaluateTypingInput(words, 2, 'راعي', 'fullWord');
    expect(step2.matched).toBe(true);
    // Should auto-skip "!" at index 3 and complete
    expect(step2.completed).toBe(true);
    expect(step2.nextIndex).toBe(4);
  });

  it('evaluateTypingInput handles English verses: case, accents, punctuation and smart quotes', () => {
    const words = tokenizeVerseWords('“The LORD’s café, — Amen.”');
    expect(words).toEqual(['“The', 'LORD’s', 'café,', '—', 'Amen.”']);

    // First letter is case-insensitive and ignores the opening quote.
    const step1 = evaluateTypingInput(words, 0, 'T', 'firstLetter');
    expect(step1.matched).toBe(true);
    expect(step1.nextIndex).toBe(1);
    expect(evaluateTypingInput(words, 1, 'x', 'firstLetter').matched).toBe(false);

    // Whole word ignores case and straight/curly apostrophes.
    expect(evaluateTypingInput(words, 1, "lord's", 'fullWord').nextIndex).toBe(2);
    expect(evaluateTypingInput(words, 1, 'lords', 'fullWord').matched).toBe(true);
    expect(evaluateTypingInput(words, 1, 'lord', 'fullWord').matched).toBe(false);

    // Accents are optional, and the punctuation-only "—" is skipped.
    const step3 = evaluateTypingInput(words, 2, 'cafe', 'fullWord');
    expect(step3.matched).toBe(true);
    expect(step3.nextIndex).toBe(4);

    const step4 = evaluateTypingInput(words, 4, 'a', 'firstLetter');
    expect(step4.completed).toBe(true);
  });

  describe('latestRecording', () => {
    const rec = (id: string, recordedAt: number) => ({
      id,
      uri: `file:///memorize_voices/${id}.m4a`,
      durationSec: 5,
      recordedAt,
    });

    it('returns null for no recordings', () => {
      expect(latestRecording([])).toBeNull();
    });

    it('returns the highest recordedAt regardless of array order', () => {
      expect(latestRecording([rec('a', 30), rec('b', 10), rec('c', 20)])?.id).toBe('a');
    });

    it('returns the later element on equal recordedAt', () => {
      expect(latestRecording([rec('a', 10), rec('b', 10)])?.id).toBe('b');
    });
  });

  describe('autoAdvanceIndex', () => {
    it('normal plays in order and stops after the last row', () => {
      expect(autoAdvanceIndex('normal', 0, 3)).toBe(1);
      expect(autoAdvanceIndex('normal', 2, 3)).toBeNull();
    });

    it('repeatOne replays the same row', () => {
      expect(autoAdvanceIndex('repeatOne', 1, 3)).toBe(1);
      expect(autoAdvanceIndex('repeatOne', 2, 3)).toBe(2);
    });

    it('repeatAll wraps from the last row to the first', () => {
      expect(autoAdvanceIndex('repeatAll', 0, 3)).toBe(1);
      expect(autoAdvanceIndex('repeatAll', 2, 3)).toBe(0);
      expect(autoAdvanceIndex('repeatAll', 0, 1)).toBe(0);
    });

    it('stops in every mode when the row is no longer in the list', () => {
      for (const mode of ['normal', 'repeatOne', 'repeatAll'] as const) {
        expect(autoAdvanceIndex(mode, 3, 3)).toBeNull();
        expect(autoAdvanceIndex(mode, 0, 0)).toBeNull();
      }
    });
  });

  describe('parsePlaybackMode', () => {
    it('keeps the three known modes', () => {
      expect(parsePlaybackMode('repeatOne')).toBe('repeatOne');
      expect(parsePlaybackMode('repeatAll')).toBe('repeatAll');
      expect(parsePlaybackMode('normal')).toBe('normal');
    });

    it('falls back to normal for missing or unknown values', () => {
      for (const value of [undefined, '', 'loop', 1]) {
        expect(parsePlaybackMode(value)).toBe('normal');
      }
    });
  });

  describe('onlyWhenFinished', () => {
    it('fires on didJustFinish only, never on a pause (including a lock-screen Stop: paused at 0)', () => {
      const calls: number[] = [];
      const handle = onlyWhenFinished(() => calls.push(1));
      handle({ playing: false, currentTime: 0, didJustFinish: false });
      handle({ playing: false, currentTime: 2.5 });
      expect(calls).toHaveLength(0);
      handle({ playing: false, currentTime: 3, didJustFinish: true });
      expect(calls).toHaveLength(1);
    });
  });
});
