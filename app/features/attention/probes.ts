import { getHomeIntroDismissed, getOnboardingCompleted } from '../../services/storage';
import { isSessionTipPending } from '../tips/session';
import { isWhatsNewPending } from '../whats-new/releases';
import { registerAttentionProbe } from './coordinator';

/**
 * Tell the coordinator which higher-priority prompts may still come this
 * session, so lower ones wait instead of racing them (see coordinator.ts).
 * Called once at module scope of the root layout, before any screen renders.
 */
export function registerDefaultAttentionProbes(): void {
  // Pushed on the next Home focus (app/app/index.tsx).
  registerAttentionProbe('whatsNew', isWhatsNewPending);
  // Shown on Home every session until dismissed.
  registerAttentionProbe(
    'homeIntro',
    () => getOnboardingCompleted() && !getHomeIntroDismissed(),
  );
  // This session rolled a tip that is still waiting (e.g. for the update check).
  registerAttentionProbe('tip', isSessionTipPending);
}
