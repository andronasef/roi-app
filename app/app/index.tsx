import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { claimAttention } from '@/features/attention/coordinator';
import { HomeScreen } from '@/features/home/HomeScreen';
import { OnboardingFlow } from '@/features/onboarding/OnboardingFlow';
import { markWhatsNewShown } from '@/features/share-prompt/rule';
import { isWhatsNewPending, markWhatsNewSeen } from '@/features/whats-new/releases';
import { ROUTES } from '@/constants/app';
import { getOnboardingCompleted } from '@/services/storage';

export default function IndexRoute() {
  const router = useRouter();
  const [onboardingDone, setOnboardingDone] = useState<boolean>(() =>
    getOnboardingCompleted(),
  );

  // On Home focus (not mount), so a widget/notification deep link into another
  // screen is never interrupted. What's New is a self-appearing prompt: it only
  // shows if it gets this session from the attention coordinator (an update
  // prompt already on screen keeps it for the next session); the Home intro,
  // tips and share prompt then stay quiet for this session.
  useFocusEffect(
    useCallback(() => {
      if (!isWhatsNewPending()) return;
      if (claimAttention('whatsNew').status !== 'granted') return;
      // Marked before the push too, so a repeated focus event can't stack a second copy.
      markWhatsNewSeen();
      markWhatsNewShown();
      router.push(ROUTES.whatsNew);
    }, [router]),
  );

  if (!onboardingDone) {
    return (
      <OnboardingFlow
        onComplete={() => {
          // Fresh installs never see the release they installed.
          markWhatsNewSeen();
          setOnboardingDone(true);
        }}
      />
    );
  }

  return <HomeScreen />;
}
