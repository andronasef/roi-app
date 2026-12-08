import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setOnboardingCompleted, setWhatsNewSeen } from '../../../services/storage';
import {
  findRelease,
  isWhatsNewPending,
  LATEST_RELEASE,
  markWhatsNewSeen,
  RELEASES,
} from '../releases';

// vi.mock calls below are hoisted above these imports by Vitest.

const mmkvStore = new Map<string, string | number | boolean>();

vi.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (key: string) => {
      const value = mmkvStore.get(key);
      return typeof value === 'string' ? value : undefined;
    },
    getNumber: (key: string) => {
      const value = mmkvStore.get(key);
      return typeof value === 'number' ? value : undefined;
    },
    getBoolean: (key: string) => {
      const value = mmkvStore.get(key);
      return typeof value === 'boolean' ? value : undefined;
    },
    set: (key: string, value: string | number | boolean) => {
      mmkvStore.set(key, value);
    },
    remove: (key: string) => {
      mmkvStore.delete(key);
    },
  }),
}));

vi.mock('../mockups', () => ({
  HomeToolsMockup: () => null,
  VersePlayMockup: () => null,
  PlayModesMockup: () => null,
  ReadingPlanMockup: () => null,
  WidgetsMockup: () => null,
  GradualHideMockup: () => null,
  DailyFiveMockup: () => null,
  ShareMockup: () => null,
  ThemesMockup: () => null,
}));

beforeEach(() => mmkvStore.clear());

describe('isWhatsNewPending', () => {
  it('is false before onboarding is completed', () => {
    expect(isWhatsNewPending()).toBe(false);
  });

  it('is false for a fresh install (marked seen when onboarding completes)', () => {
    markWhatsNewSeen();
    setOnboardingCompleted(true);
    expect(isWhatsNewPending()).toBe(false);
  });

  it('is true for an upgrade with nothing stored', () => {
    setOnboardingCompleted(true);
    expect(isWhatsNewPending()).toBe(true);
  });

  it('is false after markWhatsNewSeen', () => {
    setOnboardingCompleted(true);
    markWhatsNewSeen();
    expect(isWhatsNewPending()).toBe(false);
  });

  it('is true when an older version is stored', () => {
    setOnboardingCompleted(true);
    setWhatsNewSeen('0.0.1');
    expect(isWhatsNewPending()).toBe(true);
  });
});

describe('findRelease', () => {
  it('returns the matching release for a known version', () => {
    for (const release of RELEASES) {
      expect(findRelease(release.version)).toBe(release);
    }
  });

  it.each([undefined, ['0.1.0'], '', '9.9.9', 42])(
    'falls back to the newest release for %j',
    (value) => {
      expect(findRelease(value)).toBe(LATEST_RELEASE);
    },
  );
});

describe('RELEASES data', () => {
  it('is non-empty, newest first, with unique versions', () => {
    expect(RELEASES.length).toBeGreaterThan(0);
    expect(LATEST_RELEASE).toBe(RELEASES[0]);
    const versions = RELEASES.map((r) => r.version);
    expect(new Set(versions).size).toBe(versions.length);
  });

  it('every release has complete slides with unique ids', () => {
    for (const release of RELEASES) {
      expect(release.slides.length).toBeGreaterThan(0);
      const ids = release.slides.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const slide of release.slides) {
        expect(slide.title.trim()).not.toBe('');
        expect(slide.body.trim()).not.toBe('');
        expect(typeof slide.Mockup).toBe('function');
      }
    }
  });

  it('the first release announces every feature of this batch', () => {
    expect(RELEASES[RELEASES.length - 1].slides.map((s) => s.id)).toEqual([
      'home-tools',
      'verse-play',
      'play-modes',
      'gradual-hide',
      'daily-five',
      'share',
      'themes',
    ]);
  });
});

describe('Home wiring', () => {
  it('pushes /whats-new on focus and silences the share prompt first', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../../../app/index.tsx'),
      'utf8',
    );
    expect(source).toContain('useFocusEffect');
    expect(source).toContain('markWhatsNewShown()');
    expect(source).toContain('ROUTES.whatsNew');
    expect(source.indexOf('markWhatsNewShown()')).toBeLessThan(
      source.indexOf('router.push(ROUTES.whatsNew)'),
    );
    expect(source).toContain('markWhatsNewSeen()');
  });
});
