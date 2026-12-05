import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
import { resetSharePromptState } from '../../../services/storage';
import ar from '../../../locales/ar.json';
import * as schema from '../../db/schema';
import { UI_COPY, uiCopy, type UiCopyKey } from '../../profile/ui-copy';
import { openSupportUrl, requestAppReview } from '../../settings/support';
import {
  armDevForceShow,
  consumeDevForceShow,
  getSharePromptSession,
  isWhatsNewPath,
  resetSharePromptSession,
  SHARE_PROMPT_CLOSED_AFTER,
  SHARE_PROMPT_FIRST_AFTER,
  SHARE_PROMPT_LATER_AFTER,
  shouldSharePromptFor,
  type SharePromptSession,
  type SharePromptState,
} from '../rule';
import {
  buildShareText,
  buildSocialShare,
  buildStoryShare,
  buildWhatsAppShareUrl,
  getStoreLink,
  runSheet,
} from '../share';
import {
  countMeaningfulActions,
  readPromptState,
  recordClosed,
  recordCompleted,
  recordLater,
  recordNoThanks,
  recordShown,
} from '../state';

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

describe('runSheet', () => {
  it("never counts Android's chooser as a share (it can't report a back-out)", async () => {
    expect(await runSheet({ message: 'x' }, 'android')).toBe('dismissed');
    expect(await runSheet({ message: 'x' }, 'ios')).toBe('shared');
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

describe('channels', () => {
  const link = 'https://apps.apple.com/app/id6839772282';

  it('social share adds the url item on iOS only', () => {
    expect(buildSocialShare('ios', link)).toEqual({
      message: buildShareText(link),
      url: link,
    });
    expect(buildSocialShare('android', link)).toEqual({ message: buildShareText(link) });
  });

  it('wa.me url has no phone number and carries the message', async () => {
    const url = buildWhatsAppShareUrl(link);
    const parsed = new URL(url);
    expect(parsed.protocol).toBe('https:');
    expect(parsed.host).toBe('wa.me');
    expect(parsed.pathname).toBe('/');
    expect(parsed.searchParams.get('text')).toBe(buildShareText(link));
    const adapter = { canOpenURL: vi.fn(async () => true), openURL: vi.fn(async () => true) };
    expect(await openSupportUrl(url, adapter)).toEqual({ ok: true });
    expect(adapter.openURL).toHaveBeenCalledWith(url);
  });
});

describe('prompt outcomes', () => {
  beforeEach(() => {
    resetSharePromptSession();
    resetSharePromptState();
  });

  const decide = () =>
    shouldSharePromptFor({
      actions: 1000,
      state: readPromptState(),
      session: getSharePromptSession(),
    });

  it('بعدين uses the +10 gap, a plain close the +30 gap', () => {
    recordShown(20);
    recordLater();
    expect(readPromptState()).toMatchObject({ later: true, lastShownAt: 20 });
    recordShown(40);
    recordClosed();
    expect(readPromptState()).toMatchObject({ later: false, lastShownAt: 40 });
  });

  it('no-thanks and completed stop it for good', () => {
    expect(decide()).toBe(true);
    recordNoThanks();
    expect(decide()).toBe(false);
  });

  it('completed stops it for good', () => {
    expect(decide()).toBe(true);
    recordCompleted();
    expect(decide()).toBe(false);
  });
});

describe('store review exclusion', () => {
  it('requestAppReview marks the session before touching the native sheet', async () => {
    resetSharePromptSession();
    let flagAtCall: boolean | undefined;
    await requestAppReview({
      platform: 'ios',
      storeReview: {
        isAvailableAsync: async () => {
          flagAtCall = getSharePromptSession().storeReviewThisSession;
          return true;
        },
        requestReview: async () => undefined,
      },
    });
    expect(flagAtCall).toBe(true);
    expect(
      shouldSharePromptFor({
        actions: 1000,
        state: FRESH,
        session: getSharePromptSession(),
      }),
    ).toBe(false);
  });
});

describe('dev force-show', () => {
  it('is ignored unless dev tools are enabled, and is consumed once', () => {
    armDevForceShow(false);
    expect(consumeDevForceShow(true)).toBe(false);
    armDevForceShow(true);
    expect(consumeDevForceShow(false)).toBe(false);
    armDevForceShow(true);
    expect(consumeDevForceShow(true)).toBe(true);
    expect(consumeDevForceShow(true)).toBe(false);
  });
});
