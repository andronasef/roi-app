/**
 * Share-prompt decision rule. Leaf module: no react-native, MMKV or drizzle, so
 * settings/support.ts can import it safely.
 */

import { DEV_TOOLS_ENABLED } from '../../constants/app';
import { onAttentionSessionStart } from '../attention/coordinator';

export const SHARE_PROMPT_FIRST_AFTER = 15;
/** Extra actions before the card returns after بعدين. */
export const SHARE_PROMPT_LATER_AFTER = 10;
/** Extra actions before the card returns after it was closed with X/backdrop/back. */
export const SHARE_PROMPT_CLOSED_AFTER = 30;
export const SHARE_PROMPT_HOST_DELAY_MS = 1200;
export const SHARE_PROMPT_SHEET_DELAY_MS = 200;
export const SHARE_PROMPT_THANKS_MS = 1800;

export const WHATS_NEW_PATHNAME = '/whats-new';

export function isWhatsNewPath(pathname: string): boolean {
  return pathname === WHATS_NEW_PATHNAME;
}

export interface SharePromptState {
  completed: boolean;
  /** True when the last outcome was بعدين (short gap), false when it was a plain close. */
  later: boolean;
  /** Meaningful-action count when the card last opened; 0 = never shown. */
  lastShownAt: number;
}

export interface SharePromptSession {
  promptedThisSession: boolean;
  storeReviewThisSession: boolean;
  whatsNewThisSession: boolean;
}

export function shouldSharePromptFor(input: {
  actions: number;
  state: SharePromptState;
  session: SharePromptSession;
}): boolean {
  const { actions, state, session } = input;
  if (state.completed) return false;
  if (
    session.promptedThisSession ||
    session.storeReviewThisSession ||
    session.whatsNewThisSession
  ) {
    return false;
  }
  if (actions < SHARE_PROMPT_FIRST_AFTER) return false;
  if (state.lastShownAt <= 0) return true;
  const gap = state.later ? SHARE_PROMPT_LATER_AFTER : SHARE_PROMPT_CLOSED_AFTER;
  return actions - state.lastShownAt >= gap;
}

// Session flags live in module scope: reset on every cold start, and on every new
// attention session (back after a long background, features/attention/coordinator.ts).
// The coordinator also keeps the share prompt out of any session where another
// self-appearing prompt (update, What's New, Home intro, tip) showed.
const session: SharePromptSession = {
  promptedThisSession: false,
  storeReviewThisSession: false,
  whatsNewThisSession: false,
};

export const markPromptedThisSession = () => {
  session.promptedThisSession = true;
};
export const markStoreReviewPrompted = () => {
  session.storeReviewThisSession = true;
};
export const markWhatsNewShown = () => {
  session.whatsNewThisSession = true;
};
export const getSharePromptSession = (): SharePromptSession => ({ ...session });
export const resetSharePromptSession = () => {
  session.promptedThisSession = false;
  session.storeReviewThisSession = false;
  session.whatsNewThisSession = false;
};
onAttentionSessionStart(resetSharePromptSession);

// Dev-only: skip the decision once on the next Home evaluation. Second line of defense behind
// the (dev) layout redirect, so both no-op unless dev tools are enabled.
let devForceShow = false;
export const armDevForceShow = (enabled: boolean = DEV_TOOLS_ENABLED): void => {
  devForceShow = enabled;
};
export const consumeDevForceShow = (enabled: boolean = DEV_TOOLS_ENABLED): boolean => {
  const armed = enabled && devForceShow;
  devForceShow = false;
  return armed;
};
export const isDevForceShowArmed = (): boolean => devForceShow;
