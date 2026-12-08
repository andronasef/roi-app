import path from 'node:path';
import { mergeBackupSnapshots } from '@roi/shared';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROUTES } from '../../../constants/app';
import { setCurrentLanguage } from '../../../lib/i18n/language';
import {
  claimAttention,
  getAttentionSnapshot,
  registerAttentionProbe,
  resetAttentionForTests,
  settleUpdateCheck,
  startAttentionSession,
} from '../../attention/coordinator';
import type { Clock, SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  applyMergedBackupSnapshot,
  exportLocalBackupSnapshot,
} from '../../sync/backup-snapshot';
import {
  markTipHandled,
  readHandledTipIds,
  readTipsEnabled,
  saveTipsEnabled,
  tipDoneKey,
} from '../repository';
import {
  TIP_GRACE_MS,
  TIP_SESSION_CHANCE,
  decideSessionTip,
  isPastTipGrace,
  nextTip,
} from '../rule';
import {
  getSessionTipId,
  isSessionTipPending,
  markSessionTipHandled,
  resetSessionTipForTests,
} from '../session';
import { TIPS } from '../tips';

const DRIZZLE_DIR = path.resolve(__dirname, '../../../drizzle');
const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function openTestDb(): SyncDatabase {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: DRIZZLE_DIR });
  return db as unknown as SyncDatabase;
}

function clockAt(startMs: number): Clock {
  let t = startMs;
  return {
    now: () => (t += 1000),
    rand: (n: number) => new Uint8Array(n),
  };
}

const ids = TIPS.map((t) => t.id);

const baseInput = {
  tips: TIPS,
  handled: new Set<string>(),
  enabled: true,
  onboardingCompletedAt: null as number | null,
  now: NOW,
  random: () => 0,
};

describe('tips registry', () => {
  it('has the 11 tips in the agreed order with unique, row-safe ids', () => {
    expect(ids).toEqual([
      'widget',
      'home-arrange',
      'home-add-tools',
      'reminders',
      'drive-sync',
      'memorize-recording',
      'intercession-prayed',
      'leyaana-favorites',
      'appearance',
      'app-lock',
      'reading-plan',
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    // Synced row ids are capped at 64 chars (shared syncRowSchema).
    for (const id of ids) expect(tipDoneKey(id).length).toBeLessThanOrEqual(64);
  });

  it('points «وريني» at real places (no target for the widget tip)', () => {
    const target = (id: string) => TIPS.find((t) => t.id === id)?.target;
    expect(target('widget')).toBeUndefined();
    expect(target('home-arrange')).toEqual({ kind: 'homeEdit' });
    expect(target('home-add-tools')).toEqual({ kind: 'homeEdit' });
    expect(target('reminders')).toEqual({ kind: 'route', href: ROUTES.settings });
    expect(target('drive-sync')).toEqual({ kind: 'route', href: ROUTES.settingsAccount });
    expect(target('memorize-recording')).toEqual({ kind: 'route', href: ROUTES.memorize });
    expect(target('intercession-prayed')).toEqual({ kind: 'route', href: ROUTES.intercession });
    expect(target('leyaana-favorites')).toEqual({ kind: 'route', href: ROUTES.leyaana });
    expect(target('appearance')).toEqual({ kind: 'route', href: ROUTES.settingsAppearance });
    expect(target('app-lock')).toEqual({ kind: 'route', href: ROUTES.settingsSecurity });
    expect(target('reading-plan')).toEqual({ kind: 'route', href: ROUTES.readingPlan });
  });

  it('has Arabic and English text for every tip', async () => {
    for (const tip of TIPS) {
      expect(tip.title.length).toBeGreaterThan(0);
      expect(tip.body.male.length).toBeGreaterThan(0);
      expect(tip.body.female.length).toBeGreaterThan(0);
    }
    vi.resetModules();
    const lang = await import('../../../lib/i18n/language');
    lang.setCurrentLanguage('en');
    try {
      const { TIPS: EN } = await import('../tips');
      expect(EN.map((t) => t.id)).toEqual(ids);
      for (const tip of EN) {
        expect(tip.title).not.toMatch(/[؀-ۿ]/);
        expect(tip.body.male).not.toMatch(/[؀-ۿ]/);
      }
    } finally {
      lang.setCurrentLanguage('ar');
      setCurrentLanguage('ar');
    }
  });
});

describe('next tip', () => {
  it('follows the registry order', () => {
    expect(nextTip(TIPS, new Set())?.id).toBe('widget');
  });

  it('skips handled tips, wherever they are', () => {
    expect(nextTip(TIPS, new Set(['widget']))?.id).toBe('home-arrange');
    expect(nextTip(TIPS, new Set(['widget', 'home-arrange', 'reminders']))?.id).toBe(
      'home-add-tools',
    );
  });

  it('is null once every tip is handled', () => {
    expect(nextTip(TIPS, new Set(ids))).toBeNull();
    expect(decideSessionTip({ ...baseInput, handled: new Set(ids) })).toBeNull();
  });
});

describe('session decision', () => {
  it('shows in ~30% of sessions (injected random)', () => {
    expect(TIP_SESSION_CHANCE).toBe(0.3);
    expect(decideSessionTip({ ...baseInput, random: () => 0.29 })).toBe('widget');
    expect(decideSessionTip({ ...baseInput, random: () => 0.3 })).toBeNull();
    expect(decideSessionTip({ ...baseInput, random: () => 0.95 })).toBeNull();
  });

  it('never shows in the first 2 days after onboarding', () => {
    expect(TIP_GRACE_MS).toBe(2 * DAY);
    const justOnboarded = { ...baseInput, onboardingCompletedAt: NOW - DAY };
    expect(decideSessionTip(justOnboarded)).toBeNull();
    expect(decideSessionTip({ ...justOnboarded, onboardingCompletedAt: NOW - 2 * DAY })).toBe(
      'widget',
    );
  });

  it('treats users without an onboarding timestamp as past the 2 days', () => {
    expect(isPastTipGrace(null, NOW)).toBe(true);
    expect(isPastTipGrace(NOW - 2 * DAY + 1, NOW)).toBe(false);
  });

  it('respects the «اعرض نصايح» switch', () => {
    expect(decideSessionTip({ ...baseInput, enabled: false })).toBeNull();
  });

  it('does not roll the dice when the tip could not show anyway', () => {
    const random = vi.fn(() => 0);
    decideSessionTip({ ...baseInput, enabled: false, random });
    decideSessionTip({ ...baseInput, onboardingCompletedAt: NOW, random });
    expect(random).not.toHaveBeenCalled();
  });
});

describe('once per session', () => {
  beforeEach(() => {
    resetAttentionForTests(NOW);
    resetSessionTipForTests();
  });

  it('decides once per session, not per Home focus, and again next session', () => {
    const decide = vi.fn(() => 'widget');
    const first = getAttentionSnapshot().sessionId;
    expect(getSessionTipId(decide, first)).toBe('widget');
    expect(getSessionTipId(decide, first)).toBe('widget');
    expect(decide).toHaveBeenCalledTimes(1);
    expect(getSessionTipId(decide, first + 1)).toBe('widget');
    expect(decide).toHaveBeenCalledTimes(2);
  });

  it('a handled tip stays away for the rest of the session', () => {
    const sessionId = getAttentionSnapshot().sessionId;
    getSessionTipId(() => 'widget', sessionId);
    expect(isSessionTipPending(sessionId)).toBe(true);
    markSessionTipHandled();
    expect(getSessionTipId(() => 'home-arrange', sessionId)).toBeNull();
    expect(isSessionTipPending(sessionId)).toBe(false);
  });

  it('never in the same session as What’s New', () => {
    registerAttentionProbe('tip', () => isSessionTipPending());
    getSessionTipId(() => 'widget');
    expect(claimAttention('whatsNew', NOW).status).toBe('granted');
    settleUpdateCheck(getAttentionSnapshot().sessionId);
    expect(claimAttention('tip', NOW)).toEqual({ status: 'denied', owner: 'whatsNew' });

    startAttentionSession(NOW + 1);
    settleUpdateCheck(getAttentionSnapshot().sessionId);
    getSessionTipId(() => 'widget');
    expect(claimAttention('tip', NOW + 1).status).toBe('granted');
  });
});

describe('storage and sync', () => {
  it('stores each handled tip as its own settings row', async () => {
    const db = openTestDb();
    expect(readHandledTipIds(db)).toEqual(new Set());
    markTipHandled(db, clockAt(NOW), 'widget');
    markTipHandled(db, clockAt(NOW), 'widget');
    markTipHandled(db, clockAt(NOW), 'reminders');
    expect(readHandledTipIds(db)).toEqual(new Set(['widget', 'reminders']));
    const rows = db.select().from(schema.settings).all().map((r) => r.id);
    expect(rows).toEqual(expect.arrayContaining(['tip.done.widget', 'tip.done.reminders']));
  });

  it('the switch is on by default and can be turned off', () => {
    const db = openTestDb();
    expect(readTipsEnabled(db)).toBe(true);
    saveTipsEnabled(db, clockAt(NOW), false);
    expect(readTipsEnabled(db)).toBe(false);
    saveTipsEnabled(db, clockAt(NOW + DAY), true);
    expect(readTipsEnabled(db)).toBe(true);
  });

  it('handled tips and the switch survive backup export -> restore on a new device', async () => {
    const oldPhone = openTestDb();
    markTipHandled(oldPhone, clockAt(NOW), 'widget');
    markTipHandled(oldPhone, clockAt(NOW), 'home-arrange');
    saveTipsEnabled(oldPhone, clockAt(NOW), false);

    const snapshot = await exportLocalBackupSnapshot(oldPhone, NOW + 5000);
    const newPhone = openTestDb();
    await applyMergedBackupSnapshot(newPhone, snapshot, (f) => `file:///voices/${f}`);

    expect(readHandledTipIds(newPhone)).toEqual(new Set(['widget', 'home-arrange']));
    expect(readTipsEnabled(newPhone)).toBe(false);
    expect(nextTip(TIPS, readHandledTipIds(newPhone))?.id).toBe('home-add-tools');
  });

  it('two offline devices keep both handled tips after a merge (per-row LWW)', async () => {
    const phone = openTestDb();
    const tablet = openTestDb();
    markTipHandled(phone, clockAt(NOW), 'widget');
    saveTipsEnabled(phone, clockAt(NOW), false);
    markTipHandled(tablet, clockAt(NOW + DAY), 'home-arrange');
    saveTipsEnabled(tablet, clockAt(NOW + DAY), true); // later write wins

    const merged = mergeBackupSnapshots(
      await exportLocalBackupSnapshot(phone, NOW + 2 * DAY),
      await exportLocalBackupSnapshot(tablet, NOW + 2 * DAY),
      NOW + 2 * DAY,
    );
    await applyMergedBackupSnapshot(phone, merged, (f) => f);
    await applyMergedBackupSnapshot(tablet, merged, (f) => f);

    for (const db of [phone, tablet]) {
      expect(readHandledTipIds(db)).toEqual(new Set(['widget', 'home-arrange']));
      expect(readTipsEnabled(db)).toBe(true);
    }
  });
});
