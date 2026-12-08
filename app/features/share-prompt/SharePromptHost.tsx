import { usePathname } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { ROUTES } from '../../constants/app';
import { claimAttention } from '../attention/coordinator';
import { getOnboardingCompleted } from '../../services/storage';
import { track } from '../../services/telemetry';
import { db } from '../db/client';
import type { SyncDatabase } from '../db/events';
import {
  consumeDevForceShow,
  getSharePromptSession,
  isWhatsNewPath,
  markPromptedThisSession,
  markWhatsNewShown,
  SHARE_PROMPT_HOST_DELAY_MS,
  shouldSharePromptFor,
} from './rule';
import { SharePromptCard } from './SharePromptCard';
import {
  countMeaningfulActions,
  readPromptState,
  recordClosed,
  recordCompleted,
  recordLater,
  recordShown,
} from './state';

/**
 * Root-level owner of the automatic share prompt (lowest priority in the
 * attention coordinator: never in a session that showed another prompt). Mounted only while the app lock is open
 * (AppLockGate slot) and observes the pathname itself, so it also sees the What's new route.
 */
export function SharePromptHost() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isWhatsNewPath(pathname)) markWhatsNewShown();
  }, [pathname]);

  useEffect(() => {
    if (pathname !== ROUTES.home) return;
    // Cancelled on pathname change so leaving Home quickly never pops the card elsewhere.
    let timer: ReturnType<typeof setTimeout>;
    const evaluate = () => {
      if (AppState.currentState !== 'active' || !getOnboardingCompleted()) return;
      const actions = countMeaningfulActions(db as unknown as SyncDatabase);
      const forced = consumeDevForceShow();
      if (
        !forced &&
        !shouldSharePromptFor({
          actions,
          state: readPromptState(),
          session: getSharePromptSession(),
        })
      ) {
        return;
      }
      // Lowest-priority self-appearing prompt: only when nothing else owns this
      // session (features/attention). 'wait' = the update check or a tip may
      // still come; re-check while we stay on Home.
      if (!forced) {
        const claim = claimAttention('share');
        if (claim.status === 'wait') {
          timer = setTimeout(evaluate, claim.retryInMs);
          return;
        }
        if (claim.status !== 'granted') return;
      }
      markPromptedThisSession();
      recordShown(actions);
      track('share_prompt_shown');
      setOpen(true);
    };
    timer = setTimeout(evaluate, SHARE_PROMPT_HOST_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pathname]);

  const onShared = useCallback(() => {
    recordCompleted();
    track('share_prompt_shared');
  }, []);
  const onLater = useCallback(() => {
    recordLater();
    track('share_prompt_later');
    setOpen(false);
  }, []);
  // X, backdrop, Android back (and the thank-you timeout, where completed already wins).
  const onOpenChange = useCallback((next: boolean) => {
    if (!next) recordClosed();
    setOpen(next);
  }, []);

  return (
    <SharePromptCard
      open={open}
      onOpenChange={onOpenChange}
      mode="auto"
      onShared={onShared}
      onLater={onLater}
    />
  );
}
