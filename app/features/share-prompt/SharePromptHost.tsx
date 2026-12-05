import { usePathname } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { ROUTES } from '../../constants/app';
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
  recordNoThanks,
  recordShown,
} from './state';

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
        !consumeDevForceShow() &&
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

  const onShared = useCallback(() => {
    recordCompleted();
    track('share_prompt_shared');
  }, []);
  const onLater = useCallback(() => {
    recordLater();
    track('share_prompt_later');
    setOpen(false);
  }, []);
  const onNoThanks = useCallback(() => {
    recordNoThanks();
    track('share_prompt_no_thanks');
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
      onNoThanks={onNoThanks}
    />
  );
}
