import { useCallback, useMemo, useState } from 'react';

import { getOnboardingCompletedAt } from '../../services/storage';
import { useAttention, useAttentionSnapshot } from '../attention/useAttention';
import { db, deviceClock } from '../db/client';
import { markTipHandled, readHandledTipIds, readTipsEnabled } from './repository';
import { decideSessionTip } from './rule';
import { getSessionTipId, markSessionTipHandled } from './session';
import { TIPS, type TipDef } from './tips';

/**
 * Home tips card state. `refreshKey` changes on every return to Home, so a
 * tip handled on another device (Drive sync) or the switch turned off in
 * Settings hides the card on the next visit.
 *
 * Flow: the session's tip is decided once (rule.ts + session.ts), then the
 * attention coordinator decides whether this session is the tip's (it waits
 * for the store update check, and loses to What's New / the Home intro).
 */
export function useHomeTip(refreshKey: number): {
  tip: TipDef | null;
  handle: (tip: TipDef) => void;
} {
  const { sessionId } = useAttentionSnapshot();
  const [localTick, setLocalTick] = useState(0);
  const { handled, enabled } = useMemo(
    () => ({ handled: readHandledTipIds(db), enabled: readTipsEnabled(db) }),
    // refreshKey / localTick are re-read triggers, not inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshKey, localTick],
  );

  const tipId = getSessionTipId(
    (now) =>
      decideSessionTip({
        tips: TIPS,
        handled,
        enabled,
        onboardingCompletedAt: getOnboardingCompletedAt(),
        now,
        random: Math.random,
      }),
    sessionId,
  );
  // Handled elsewhere (another device) since the roll: done for this session.
  if (tipId !== null && handled.has(tipId)) markSessionTipHandled();
  const candidate =
    tipId !== null && enabled && !handled.has(tipId)
      ? (TIPS.find((t) => t.id === tipId) ?? null)
      : null;

  const granted = useAttention('tip', candidate !== null);

  const handle = useCallback((t: TipDef) => {
    markTipHandled(db, deviceClock, t.id);
    markSessionTipHandled();
    setLocalTick((n) => n + 1);
  }, []);

  return { tip: granted ? candidate : null, handle };
}
