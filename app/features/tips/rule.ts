/**
 * Home tips: which tip (if any) shows this session. Pure functions, no
 * react-native / MMKV / drizzle, so tests can inject everything.
 *
 * A session shows a tip only when ALL of these hold:
 *   1. «اعرض نصايح» is on (synced setting, on by default);
 *   2. there is a next tip: the first tip in TIPS order the user hasn't handled
 *      («فهمت» or «وريني»), so tips come one after another and never repeat;
 *   3. at least TIP_GRACE_MS passed since onboarding completed (users from
 *      before the timestamp existed count as past it);
 *   4. the session's dice roll is under TIP_SESSION_CHANCE (~30% of sessions).
 * The roll happens once per session (see session.ts), never per Home focus, so
 * the card doesn't flicker while navigating. Whether it then actually appears
 * is up to the attention coordinator (one self-appearing prompt per session).
 */

export const TIP_SESSION_CHANCE = 0.3;
export const TIP_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

export interface TipLike {
  id: string;
}

/** First tip (in registry order) not handled yet, or null when all are done. */
export function nextTip<T extends TipLike>(
  tips: readonly T[],
  handled: ReadonlySet<string>,
): T | null {
  return tips.find((t) => !handled.has(t.id)) ?? null;
}

/** True once the 2-day quiet period after onboarding is over. */
export function isPastTipGrace(onboardingCompletedAt: number | null, now: number): boolean {
  if (onboardingCompletedAt === null) return true;
  return now - onboardingCompletedAt >= TIP_GRACE_MS;
}

export interface SessionTipInput<T extends TipLike> {
  tips: readonly T[];
  handled: ReadonlySet<string>;
  enabled: boolean;
  onboardingCompletedAt: number | null;
  now: number;
  /** Uniform [0, 1); injectable for tests. Only called when the tip is otherwise eligible. */
  random: () => number;
}

/** The tip id this session would show, or null. */
export function decideSessionTip<T extends TipLike>(input: SessionTipInput<T>): string | null {
  if (!input.enabled) return null;
  const tip = nextTip(input.tips, input.handled);
  if (!tip) return null;
  if (!isPastTipGrace(input.onboardingCompletedAt, input.now)) return null;
  return input.random() < TIP_SESSION_CHANCE ? tip.id : null;
}
