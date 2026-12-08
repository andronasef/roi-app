import { useEffect, useState, useSyncExternalStore } from 'react';

import { getTourSeen, type TourToolKey } from '../../services/storage';
import {
  claimAttention,
  getAttentionSnapshot,
  isTourShowing,
  subscribeAttention,
  type AttentionKind,
  type AttentionSnapshot,
} from './coordinator';

/** Current coordinator state (session id, owner, tours); re-renders on change. */
export function useAttentionSnapshot(): AttentionSnapshot {
  return useSyncExternalStore(subscribeAttention, getAttentionSnapshot, getAttentionSnapshot);
}

/**
 * Whether the self-appearing prompt `kind` may show now. Pass `wanted` = "it
 * would show if nothing else were on screen"; the hook claims the session for
 * it (retrying while the answer is 'wait') and returns true only once this
 * session is `kind`'s. After the prompt is dismissed the session stays claimed,
 * so nothing else appears until the next session.
 */
export function useAttention(kind: AttentionKind, wanted: boolean): boolean {
  const snap = useAttentionSnapshot();
  // First claim during the first render (idempotent, so StrictMode's double
  // call is harmless): a card that is free to show (e.g. the Home intro) is
  // there on the first frame instead of popping in one frame later.
  useState(() => {
    if (wanted && snap.owner === null) claimAttention(kind, Date.now(), true);
    return null;
  });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!wanted || snap.owner !== null) return undefined;
    const result = claimAttention(kind);
    if (result.status !== 'wait') return undefined;
    const timer = setTimeout(() => setRetryTick((n) => n + 1), result.retryInMs);
    return () => clearTimeout(timer);
  }, [kind, wanted, snap, retryTick]);

  return wanted && getAttentionSnapshot().owner === kind;
}

/**
 * True while `tool`'s first-run tour is showing or still due (not seen yet), so
 * the tool's reminder prompt card waits until the tour ends or a later visit.
 */
export function useTourBlocksPrompts(tool: TourToolKey): boolean {
  useAttentionSnapshot();
  return isTourShowing(tool) || !getTourSeen(tool);
}
