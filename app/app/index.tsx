import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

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
  // screen is never interrupted. The share prompt stays quiet for this session.
  useFocusEffect(
    useCallback(() => {
      if (!isWhatsNewPending()) return;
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
