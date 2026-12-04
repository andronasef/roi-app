import { usePathname } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { ROUTES } from '../../constants/app';
import { getOnboardingCompleted } from '../../services/storage';
import { track } from '../../services/telemetry';
import { db } from '../db/client';
import type { SyncDatabase } from '../db/events';
import {
  getSharePromptSession,
  isWhatsNewPath,
  markPromptedThisSession,
  markWhatsNewShown,
  SHARE_PROMPT_HOST_DELAY_MS,
  shouldSharePromptFor,
} from './rule';
import { SharePromptCard } from './SharePromptCard';
import { countMeaningfulActions, readPromptState, recordCompleted, recordShown } from './state';

/**
 * Root-level owner of the automatic share prompt. Mounted only while the app lock is open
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
    const timer = setTimeout(() => {
      if (AppState.currentState !== 'active' || !getOnboardingCompleted()) return;
      const actions = countMeaningfulActions(db as unknown as SyncDatabase);
      if (
        !shouldSharePromptFor({
          actions,
          state: readPromptState(),
          session: getSharePromptSession(),
        })
      ) {
        return;
      }
      markPromptedThisSession();
      recordShown(actions);
      track('share_prompt_shown');
      setOpen(true);
    }, SHARE_PROMPT_HOST_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pathname]);

  const onShared = useCallback(() => recordCompleted(), []);

  return <SharePromptCard open={open} onOpenChange={setOpen} mode="auto" onShared={onShared} />;
}
