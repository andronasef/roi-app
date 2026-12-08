import { getAttentionSnapshot } from '../attention/coordinator';

/**
 * The tip decision of the current attention session, made once (first Home
 * render of the session) and reused on every later Home focus. A new session
 * (cold start, or back after a long background) decides again. Leaf module.
 */
interface SessionTip {
  sessionId: number;
  tipId: string | null;
  /** Set once the tip was handled this session; the card then stays away until next session. */
  handled: boolean;
}

let current: SessionTip | null = null;

/**
 * This session's tip id, deciding with `decide(now)` the first time this
 * session asks. Safe to call during render: later calls return the cached
 * answer, so the clock and the dice are read once per session.
 */
export function getSessionTipId(
  decide: (now: number) => string | null,
  sessionId: number = getAttentionSnapshot().sessionId,
  now: () => number = Date.now,
): string | null {
  if (current?.sessionId !== sessionId) {
    current = { sessionId, tipId: decide(now()), handled: false };
  }
  return current.handled ? null : current.tipId;
}

/** The session's tip was handled («فهمت» / «وريني»): hide it for the rest of the session. */
export function markSessionTipHandled(): void {
  if (current) current.handled = true;
}

/** Dev tools: this session's tip is `tipId` (call right after `devForceAttention('tip')`). */
export function armDevTip(tipId: string): void {
  current = { sessionId: getAttentionSnapshot().sessionId, tipId, handled: false };
}

/** Coordinator probe: this session rolled a tip that hasn't been handled yet. */
export function isSessionTipPending(
  sessionId: number = getAttentionSnapshot().sessionId,
): boolean {
  return current?.sessionId === sessionId && !current.handled && current.tipId !== null;
}

/** Tests only. */
export function resetSessionTipForTests(): void {
  current = null;
}
