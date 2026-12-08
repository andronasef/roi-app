/**
 * Attention coordinator: «مفيش حاجة تتعرض مع حاجة تانية».
 *
 * RULE: at most ONE self-appearing prompt per app session. A prompt that loses
 * waits for a later session; it is never stacked on top of another one.
 *
 * Priority (highest first), see ATTENTION_PRIORITY:
 *   1. appUpdate  - store update dialog / Play overlay (features/app-update)
 *   2. whatsNew   - «إيه الجديد» pushed on Home focus (app/app/index.tsx)
 *   3. homeIntro  - Home intro card, stays every session until dismissed (onboarding)
 *   4. tip        - Home tips card «نصايح» (features/tips), ~30% of sessions
 *   5. share      - automatic share prompt (features/share-prompt)
 *
 * Things the user opens themselves (settings, help, the manual share card, a
 * replayed tour) are NOT limited and never go through here.
 *
 * Session = one JS run (cold start), plus a return to the foreground after at
 * least LONG_BACKGROUND_MS in the background (`noteAppState`, wired in the root
 * layout). A new session forgets the owner, so the losers get their turn.
 *
 * How a prompt asks (`claimAttention(kind)`):
 *   - 'granted': the session is now this kind's (idempotent: asking again stays granted).
 *     Claim only when the prompt is really about to show.
 *   - 'denied':  another kind already owns this session. Try again next session.
 *   - 'wait':    a higher-priority prompt may still come this session; retry in `retryInMs`.
 *
 * Why 'wait' exists (the async update check): the update check resolves after
 * a network round trip, while the Home cards decide at once. So:
 *   - tip and share (low priority, nothing lost by waiting) WAIT until this
 *     session's update check has finished, or UPDATE_WAIT_MS after it started.
 *     A tip already on screen is therefore never joined by the update prompt:
 *     if the update answer comes later than that, the session is taken and the
 *     update prompt is deferred to the next session.
 *   - whatsNew and homeIntro do NOT wait (they come right after an update /
 *     install, when the store has nothing newer anyway). In the rare overlap,
 *     the update prompt defers to the next session. Exception: a Play update
 *     marked IMMEDIATE (priority >= 4) is forced and always starts.
 *   - higher kinds that decide synchronously elsewhere register a "probe"
 *     (`registerAttentionProbe`): while a probe says "pending", lower kinds
 *     wait, so render/effect order can't let a lower prompt win
 *     (e.g. the Home intro renders before Index's focus effect pushes What's New).
 *
 * Dev tools (`devForceAttention`): starts a fresh session already owned by one
 * kind, so QA can force-show any prompt; the prompt's own `wanted` still decides.
 *
 * Also here: tool-screen tours (`setTourShowing`), so a tool's reminder prompt
 * card stays hidden while that screen's first-run tour is up.
 *
 * Leaf module: no react-native, MMKV or drizzle imports (unit-testable).
 * Any NEW self-appearing card/popup must get a kind here and claim before showing.
 */

export const ATTENTION_PRIORITY = [
  'appUpdate',
  'whatsNew',
  'homeIntro',
  'tip',
  'share',
] as const;

export type AttentionKind = (typeof ATTENTION_PRIORITY)[number];

/** Background time after which coming back starts a new session. */
export const LONG_BACKGROUND_MS = 30 * 60 * 1000;
/** Longest a waiting prompt waits for the store update check once it started. */
export const UPDATE_WAIT_MS = 4000;
/**
 * If the update check never starts (its host is not mounted, e.g. behind the
 * app lock), waiting prompts stop waiting this long after the session started.
 */
export const UPDATE_CHECK_START_CAP_MS = 30_000;
/** Re-check interval for a prompt waiting on a probe or the update check. */
export const ATTENTION_RETRY_MS = 1000;

/** Kinds that wait for this session's update check before they may claim. */
const WAITS_FOR_UPDATE_CHECK: ReadonlySet<AttentionKind> = new Set(['tip', 'share']);

export interface AttentionSnapshot {
  readonly sessionId: number;
  readonly owner: AttentionKind | null;
  readonly updateSettled: boolean;
  /** Tool ids whose first-run tour is showing (or about to). */
  readonly tours: ReadonlySet<string>;
}

export type ClaimResult =
  | { status: 'granted' }
  | { status: 'denied'; owner: AttentionKind }
  | { status: 'wait'; retryInMs: number };

let snapshot: AttentionSnapshot = {
  sessionId: 1,
  owner: null,
  updateSettled: false,
  tours: new Set(),
};
let sessionStartedAt = Date.now();
let updateCheckStartedAt: number | null = null;
let backgroundAt: number | null = null;

const probes = new Map<AttentionKind, () => boolean>();
const listeners = new Set<() => void>();
const sessionStartListeners = new Set<() => void>();

function notify(): void {
  for (const l of [...listeners]) l();
}

function update(partial: Partial<AttentionSnapshot>, deferNotify = false): void {
  snapshot = { ...snapshot, ...partial };
  // A claim made while React renders must not re-render other subscribers
  // synchronously ("Cannot update a component while rendering another").
  if (deferNotify) queueMicrotask(notify);
  else notify();
}

export function getAttentionSnapshot(): AttentionSnapshot {
  return snapshot;
}

/** useSyncExternalStore-compatible subscription. */
export function subscribeAttention(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Runs on every NEW session (not the first one), e.g. to reset per-session flags. */
export function onAttentionSessionStart(listener: () => void): () => void {
  sessionStartListeners.add(listener);
  return () => {
    sessionStartListeners.delete(listener);
  };
}

/**
 * A higher-priority kind that decides elsewhere says whether it may still show
 * this session. Registering again replaces the previous probe.
 */
export function registerAttentionProbe(kind: AttentionKind, probe: () => boolean): void {
  probes.set(kind, probe);
}

function probePending(kind: AttentionKind): boolean {
  try {
    return probes.get(kind)?.() ?? false;
  } catch {
    return false;
  }
}

/** ms a waiting kind must still wait for the update check (0 = done waiting). */
function updateWaitRemaining(now: number): number {
  if (snapshot.updateSettled) return 0;
  if (updateCheckStartedAt !== null) {
    return Math.max(0, updateCheckStartedAt + UPDATE_WAIT_MS - now);
  }
  return Math.max(0, sessionStartedAt + UPDATE_CHECK_START_CAP_MS - now);
}

/**
 * Ask to show `kind` now. See the module comment for the three answers.
 * `duringRender`: the claim happens inside a React render (useAttention's first
 * render); subscribers are then told on the next microtask.
 */
export function claimAttention(
  kind: AttentionKind,
  now: number = Date.now(),
  duringRender = false,
): ClaimResult {
  if (snapshot.owner === kind) return { status: 'granted' };
  if (snapshot.owner !== null) return { status: 'denied', owner: snapshot.owner };

  const rank = ATTENTION_PRIORITY.indexOf(kind);
  for (const higher of ATTENTION_PRIORITY.slice(0, rank)) {
    if (higher === 'appUpdate') {
      if (!WAITS_FOR_UPDATE_CHECK.has(kind)) continue;
      const remaining = updateWaitRemaining(now);
      if (remaining > 0) {
        return { status: 'wait', retryInMs: Math.min(remaining, ATTENTION_RETRY_MS) };
      }
      continue;
    }
    if (probePending(higher)) {
      return { status: 'wait', retryInMs: ATTENTION_RETRY_MS };
    }
  }

  update({ owner: kind }, duringRender);
  return { status: 'granted' };
}

/** The store update check of session `sessionId` started (starts the UPDATE_WAIT_MS clock). */
export function beginUpdateCheck(sessionId: number, now: number = Date.now()): void {
  if (sessionId !== snapshot.sessionId || updateCheckStartedAt !== null) return;
  updateCheckStartedAt = now;
}

/** The update check of session `sessionId` finished (or is skipped). Stale sessions are ignored. */
export function settleUpdateCheck(sessionId: number): void {
  if (sessionId !== snapshot.sessionId || snapshot.updateSettled) return;
  update({ updateSettled: true });
}

/** Start a new session: the owner is forgotten and the update check runs again. */
export function startAttentionSession(now: number = Date.now()): void {
  sessionStartedAt = now;
  updateCheckStartedAt = null;
  update({ sessionId: snapshot.sessionId + 1, owner: null, updateSettled: false });
  for (const l of [...sessionStartListeners]) l();
}

let devForcedKind: AttentionKind | null = null;

/**
 * Dev tools only: start a fresh session owned by `kind`, skipping the priority
 * and update-check rules. Every other kind is denied for the session.
 */
export function devForceAttention(kind: AttentionKind): void {
  startAttentionSession();
  devForcedKind = kind;
  update({ owner: kind, updateSettled: true });
}

/** True once for the kind a dev-tools button forced, for prompts that must also skip their own check. */
export function consumeDevForcedAttention(kind: AttentionKind): boolean {
  if (devForcedKind !== kind) return false;
  devForcedKind = null;
  return true;
}

/**
 * Feed AppState changes here (root layout). Going to the background remembers
 * the time; coming back after LONG_BACKGROUND_MS starts a new session.
 * 'inactive' (iOS control centre, app switcher) is ignored.
 */
export function noteAppState(state: string, now: number = Date.now()): void {
  if (state === 'background') {
    backgroundAt ??= now;
    return;
  }
  if (state !== 'active') return;
  const since = backgroundAt;
  backgroundAt = null;
  if (since !== null && now - since >= LONG_BACKGROUND_MS) {
    startAttentionSession(now);
  }
}

/** A tool screen's first-run tour started/ended (hides that tool's reminder prompt card). */
export function setTourShowing(tool: string, showing: boolean): void {
  if (snapshot.tours.has(tool) === showing) return;
  const tours = new Set(snapshot.tours);
  if (showing) tours.add(tool);
  else tours.delete(tool);
  update({ tours });
}

export function isTourShowing(tool: string): boolean {
  return snapshot.tours.has(tool);
}

/** Tests only: back to a fresh first session. */
export function resetAttentionForTests(now: number = Date.now()): void {
  snapshot = { sessionId: 1, owner: null, updateSettled: false, tours: new Set() };
  sessionStartedAt = now;
  updateCheckStartedAt = null;
  backgroundAt = null;
  devForcedKind = null;
  probes.clear();
}
