import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ATTENTION_PRIORITY,
  ATTENTION_RETRY_MS,
  LONG_BACKGROUND_MS,
  UPDATE_CHECK_START_CAP_MS,
  UPDATE_WAIT_MS,
  beginUpdateCheck,
  claimAttention,
  getAttentionSnapshot,
  isTourShowing,
  noteAppState,
  onAttentionSessionStart,
  registerAttentionProbe,
  resetAttentionForTests,
  setTourShowing,
  settleUpdateCheck,
  startAttentionSession,
  subscribeAttention,
} from '../coordinator';

const T0 = 1_800_000_000_000;
const session = () => getAttentionSnapshot().sessionId;

beforeEach(() => {
  resetAttentionForTests(T0);
});

describe('priority order', () => {
  it('is update > What’s New > Home intro > tip > share', () => {
    expect(ATTENTION_PRIORITY).toEqual(['appUpdate', 'whatsNew', 'homeIntro', 'tip', 'share']);
  });

  it('a pending higher prompt makes lower ones wait (render/effect order cannot win)', () => {
    let whatsNewPending = true;
    registerAttentionProbe('whatsNew', () => whatsNewPending);
    // Home intro renders before Index's focus effect pushes What's New.
    expect(claimAttention('homeIntro', T0)).toEqual({
      status: 'wait',
      retryInMs: ATTENTION_RETRY_MS,
    });
    expect(claimAttention('whatsNew', T0)).toEqual({ status: 'granted' });
    whatsNewPending = false; // marked seen before the push
    expect(claimAttention('homeIntro', T0)).toEqual({ status: 'denied', owner: 'whatsNew' });
  });

  it('a tip rolled for this session beats the share prompt', () => {
    settleUpdateCheck(session());
    let tipPending = true;
    registerAttentionProbe('tip', () => tipPending);
    expect(claimAttention('share', T0).status).toBe('wait');
    expect(claimAttention('tip', T0).status).toBe('granted');
    tipPending = false; // handled
    expect(claimAttention('share', T0)).toEqual({ status: 'denied', owner: 'tip' });
  });

  it('the Home intro probe keeps tips and share away while the intro is due', () => {
    settleUpdateCheck(session());
    registerAttentionProbe('homeIntro', () => true);
    expect(claimAttention('tip', T0).status).toBe('wait');
    expect(claimAttention('share', T0).status).toBe('wait');
    expect(claimAttention('homeIntro', T0).status).toBe('granted');
  });

  it('a throwing probe counts as not pending', () => {
    settleUpdateCheck(session());
    registerAttentionProbe('whatsNew', () => {
      throw new Error('storage gone');
    });
    expect(claimAttention('tip', T0).status).toBe('granted');
  });
});

describe('one prompt per session', () => {
  it('the first granted kind owns the session; asking again stays granted', () => {
    expect(claimAttention('homeIntro', T0).status).toBe('granted');
    expect(claimAttention('homeIntro', T0).status).toBe('granted');
    settleUpdateCheck(session());
    expect(claimAttention('tip', T0)).toEqual({ status: 'denied', owner: 'homeIntro' });
    expect(claimAttention('share', T0)).toEqual({ status: 'denied', owner: 'homeIntro' });
    expect(claimAttention('whatsNew', T0)).toEqual({ status: 'denied', owner: 'homeIntro' });
    expect(claimAttention('appUpdate', T0)).toEqual({ status: 'denied', owner: 'homeIntro' });
  });

  it('What’s New owns its session: no tip, no share prompt', () => {
    expect(claimAttention('whatsNew', T0).status).toBe('granted');
    settleUpdateCheck(session());
    expect(claimAttention('tip', T0).status).toBe('denied');
    expect(claimAttention('share', T0).status).toBe('denied');
  });

  it('an update prompt on screen keeps What’s New for the next session', () => {
    expect(claimAttention('appUpdate', T0).status).toBe('granted');
    expect(claimAttention('whatsNew', T0)).toEqual({ status: 'denied', owner: 'appUpdate' });
    startAttentionSession(T0 + 1);
    expect(claimAttention('whatsNew', T0 + 1).status).toBe('granted');
  });

  it('notifies subscribers when the owner changes', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAttention(listener);
    claimAttention('homeIntro', T0);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    startAttentionSession(T0 + 1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a claim made during render tells subscribers on the next microtask', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAttention(listener);
    expect(claimAttention('homeIntro', T0, true).status).toBe('granted');
    expect(getAttentionSnapshot().owner).toBe('homeIntro');
    expect(listener).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

describe('waiting for the store update check (tip/share only)', () => {
  it('tip and share wait until the check settles; intro and What’s New never wait', () => {
    beginUpdateCheck(session(), T0);
    expect(claimAttention('tip', T0 + 100)).toEqual({
      status: 'wait',
      retryInMs: ATTENTION_RETRY_MS,
    });
    expect(claimAttention('share', T0 + 100).status).toBe('wait');
    settleUpdateCheck(session());
    expect(claimAttention('tip', T0 + 200).status).toBe('granted');
  });

  it('Home intro claims at once, even while the check is running', () => {
    beginUpdateCheck(session(), T0);
    expect(claimAttention('homeIntro', T0).status).toBe('granted');
  });

  it('stops waiting UPDATE_WAIT_MS after the check started; a late update defers', () => {
    beginUpdateCheck(session(), T0);
    expect(claimAttention('tip', T0 + UPDATE_WAIT_MS - 300)).toEqual({
      status: 'wait',
      retryInMs: 300,
    });
    expect(claimAttention('tip', T0 + UPDATE_WAIT_MS).status).toBe('granted');
    // The update answer arrives after the tip is on screen: next session.
    expect(claimAttention('appUpdate', T0 + UPDATE_WAIT_MS + 1)).toEqual({
      status: 'denied',
      owner: 'tip',
    });
  });

  it('an update found in time takes the session; the waiting tip is denied', () => {
    beginUpdateCheck(session(), T0);
    expect(claimAttention('tip', T0 + 10).status).toBe('wait');
    expect(claimAttention('appUpdate', T0 + 500).status).toBe('granted');
    settleUpdateCheck(session());
    expect(claimAttention('tip', T0 + 600)).toEqual({ status: 'denied', owner: 'appUpdate' });
  });

  it('if the check never starts, waiting ends UPDATE_CHECK_START_CAP_MS after session start', () => {
    expect(claimAttention('share', T0 + UPDATE_CHECK_START_CAP_MS - 1).status).toBe('wait');
    expect(claimAttention('share', T0 + UPDATE_CHECK_START_CAP_MS).status).toBe('granted');
  });

  it('ignores a settle from an older session', () => {
    const old = session();
    startAttentionSession(T0);
    settleUpdateCheck(old);
    expect(getAttentionSnapshot().updateSettled).toBe(false);
  });
});

describe('sessions (deferral to a later session)', () => {
  it('a long background starts a new session; a short one does not', () => {
    claimAttention('homeIntro', T0);
    const first = session();

    noteAppState('background', T0);
    noteAppState('active', T0 + LONG_BACKGROUND_MS - 1);
    expect(session()).toBe(first);
    expect(getAttentionSnapshot().owner).toBe('homeIntro');

    noteAppState('background', T0 + 10);
    noteAppState('inactive', T0 + 20);
    noteAppState('active', T0 + 10 + LONG_BACKGROUND_MS);
    expect(session()).toBe(first + 1);
    expect(getAttentionSnapshot().owner).toBeNull();
    expect(getAttentionSnapshot().updateSettled).toBe(false);
  });

  it('the lower prompt that lost gets its turn next session', () => {
    claimAttention('appUpdate', T0);
    settleUpdateCheck(session());
    expect(claimAttention('tip', T0).status).toBe('denied');
    startAttentionSession(T0 + 1);
    settleUpdateCheck(session());
    expect(claimAttention('tip', T0 + 1).status).toBe('granted');
  });

  it('runs session-start listeners on a new session', () => {
    const listener = vi.fn();
    const off = onAttentionSessionStart(listener);
    startAttentionSession(T0 + 1);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('tool tours', () => {
  it('tracks which tool tour is showing', () => {
    expect(isTourShowing('memorize')).toBe(false);
    setTourShowing('memorize', true);
    expect(isTourShowing('memorize')).toBe(true);
    expect(isTourShowing('gratitude')).toBe(false);
    setTourShowing('memorize', false);
    expect(isTourShowing('memorize')).toBe(false);
  });
});
