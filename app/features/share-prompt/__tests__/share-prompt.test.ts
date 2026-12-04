import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  Share: {
    sharedAction: 'sharedAction',
    dismissedAction: 'dismissedAction',
    share: vi.fn(async () => ({ action: 'sharedAction' })),
  },
}));

vi.mock('expo-linking', () => ({
  canOpenURL: vi.fn(async () => true),
  openURL: vi.fn(async () => true),
}));

vi.mock('expo-store-review', () => ({
  isAvailableAsync: vi.fn(async () => true),
  requestReview: vi.fn(async () => undefined),
  storeUrl: vi.fn(() => null),
}));

vi.mock('../../../services/storage', () => {
  const initial = { completed: false, noThanks: false, later: false, lastShownAt: 0 };
  let state = { ...initial };
  return {
    getSharePromptState: () => ({ ...state }),
    setSharePromptState: (partial: Partial<typeof initial>) => {
      state = { ...state, ...partial };
    },
    resetSharePromptState: () => {
      state = { ...initial };
    },
  };
});

import { SUPPORT_URLS } from '../../../constants/app';
import ar from '../../../locales/ar.json';
import * as schema from '../../db/schema';
import { UI_COPY, uiCopy, type UiCopyKey } from '../../profile/ui-copy';
import {
  isWhatsNewPath,
  SHARE_PROMPT_CLOSED_AFTER,
  SHARE_PROMPT_FIRST_AFTER,
  SHARE_PROMPT_LATER_AFTER,
  shouldSharePromptFor,
  type SharePromptSession,
  type SharePromptState,
} from '../rule';
import { buildShareText, buildStoryShare, getStoreLink } from '../share';
import { countMeaningfulActions, readPromptState } from '../state';

const MIGRATIONS_FOLDER = path.resolve(__dirname, '../../../drizzle');
const IOS_STORE_URL = 'https://apps.apple.com/app/id6839772282';

const CLEAN_SESSION: SharePromptSession = {
  promptedThisSession: false,
  storeReviewThisSession: false,
  whatsNewThisSession: false,
};
const FRESH: SharePromptState = {
  completed: false,
  noThanks: false,
  later: false,
  lastShownAt: 0,
};

function openMigratedMemoryDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { sqlite, db };
}

const rule = (
  actions: number,
  state: Partial<SharePromptState> = {},
  session: Partial<SharePromptSession> = {},
) =>
  shouldSharePromptFor({
    actions,
    state: { ...FRESH, ...state },
    session: { ...CLEAN_SESSION, ...session },
  });

describe('shouldSharePromptFor', () => {
  it('fires first at the threshold with clean state and session', () => {
    expect(rule(SHARE_PROMPT_FIRST_AFTER - 1)).toBe(false);
    expect(rule(SHARE_PROMPT_FIRST_AFTER)).toBe(true);
  });

  it('never fires after completed or no-thanks', () => {
    expect(rule(500, { completed: true })).toBe(false);
    expect(rule(500, { noThanks: true })).toBe(false);
  });

  it('is blocked by each session flag', () => {
    for (const flag of [
      'promptedThisSession',
      'storeReviewThisSession',
      'whatsNewThisSession',
    ] as const) {
      expect(rule(500, {}, { [flag]: true })).toBe(false);
    }
  });

  it('re-arms +10 after بعدين and +30 after a plain close', () => {
    const L = 20;
    expect(SHARE_PROMPT_LATER_AFTER).toBe(10);
    expect(SHARE_PROMPT_CLOSED_AFTER).toBe(30);
    expect(rule(L + 9, { lastShownAt: L, later: true })).toBe(false);
    expect(rule(L + 10, { lastShownAt: L, later: true })).toBe(true);
    expect(rule(L + 29, { lastShownAt: L, later: false })).toBe(false);
    expect(rule(L + 30, { lastShownAt: L, later: false })).toBe(true);
  });
});

describe('isWhatsNewPath', () => {
  it("matches only the What's new route", () => {
    expect(isWhatsNewPath('/whats-new')).toBe(true);
    expect(isWhatsNewPath('/')).toBe(false);
    expect(isWhatsNewPath('/settings')).toBe(false);
  });
});

describe('countMeaningfulActions', () => {
  it('counts live prayer events, reviews and gratitude lines only', () => {
    const { sqlite, db } = openMigratedMemoryDb();
    try {
      const base = { createdAt: 1, updatedAt: 1 };
      db.insert(schema.prayerEvents)
        .values([
          { ...base, id: 'p1', prayerId: 'x', prayedAt: 1, localDate: '2026-01-01' },
          { ...base, id: 'p2', prayerId: 'x', prayedAt: 2, localDate: '2026-01-01', deletedAt: 5 },
        ])
        .run();
      db.insert(schema.reviewEvents)
        .values([
          { ...base, id: 'r1', memVerseId: 'v', rating: 3, reviewedAt: 1, localDate: '2026-01-01' },
          { ...base, id: 'r2', memVerseId: 'v', rating: 3, reviewedAt: 2, localDate: '2026-01-01' },
        ])
        .run();
      db.insert(schema.gratitudeLines)
        .values([
          { ...base, id: 'g1', localDate: '2026-01-01', body: 'a' },
          { ...base, id: 'g2', localDate: '2026-01-02', body: 'b', deletedAt: 9 },
        ])
        .run();
      expect(countMeaningfulActions(db)).toBe(1 + 2 + 1);
    } finally {
      sqlite.close();
    }
  });

  it('is 0 on an empty database', () => {
    const { sqlite, db } = openMigratedMemoryDb();
    try {
      expect(countMeaningfulActions(db)).toBe(0);
    } finally {
      sqlite.close();
    }
  });
});

describe('share builders', () => {
  const link = 'https://example.com/app?x=1';

  it('buildShareText replaces the token exactly once', () => {
    const text = buildShareText(link);
    expect(text).toBe(ar.shareText.replace('{storeLink}', link));
    expect(text.split(link)).toHaveLength(2);
    expect(text).not.toMatch(/[{}]/);
  });

  it('buildStoryShare is the message only', () => {
    expect(buildStoryShare(link)).toEqual({ message: buildShareText(link) });
  });

  it('getStoreLink picks the platform store, the adapter URL, or the rate fallback', () => {
    const none = { storeUrl: () => null };
    expect(getStoreLink('android', none)).toContain('play.google.com');
    expect(getStoreLink('ios', none)).toBe(IOS_STORE_URL);
    expect(getStoreLink('ios', { storeUrl: () => 'https://own.example/x' })).toBe(
      'https://own.example/x',
    );
    expect(getStoreLink('web', none)).toBe(SUPPORT_URLS.rate);
  });
});

describe('copy', () => {
  it('has distinct male and female forms for the six gendered keys', () => {
    const keys: UiCopyKey[] = [
      'shareTitle',
      'shareBody',
      'shareStoryCta',
      'shareSocialCta',
      'shareMessageCta',
      'shareThanks',
    ];
    for (const key of keys) {
      expect(UI_COPY[key]).toBeDefined();
      const male = uiCopy(key, 'male');
      const female = uiCopy(key, 'female');
      expect(male).not.toBe('');
      expect(female).not.toBe('');
      expect(male).not.toBe(female);
    }
  });

  it('keeps the four neutral strings in ar.json', () => {
    for (const key of ['shareText', 'shareLaterCta', 'shareNoThanksCta', 'shareOpenFailed']) {
      expect((ar as Record<string, string>)[key]).toBeTruthy();
    }
  });
});

describe('persisted prompt state', () => {
  it('reads the default state', () => {
    expect(readPromptState()).toEqual(FRESH);
  });
});
