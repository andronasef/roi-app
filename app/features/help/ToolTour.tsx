import { useLocalSearchParams } from 'expo-router';
import { type RefObject, useEffect, useState } from 'react';
import { InteractionManager, type View } from 'react-native';

import { useProfile } from '@/features/profile/context';
import { getTourSeen, setTourSeen } from '@/services/storage';
import { TOOL_HELP_CONTENT, type ToolId } from './help-content';
import { SpotlightTour } from './SpotlightTour';

interface ToolTourProps {
  tool: ToolId;
  /** Keyed by `TOOL_HELP_CONTENT[tool].steps[].targetKey`; attach with `collapsable={false}`. */
  targetRefs: Record<string, RefObject<View | null>>;
}

/**
 * First-visit coach marks for a tool screen (HELP-01, D-05). Opens once after
 * layout settles (MMKV `tour_seen_<tool>`), or on `?replayTour=1` from /help/[tool];
 * both «تخطي» and «تمام، فهمت» mark the tour as seen.
 */
export function ToolTour({ tool, targetRefs }: ToolTourProps) {
  const { profile } = useProfile();
  const { replayTour } = useLocalSearchParams<{ replayTour?: string }>();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (replayTour !== '1' && getTourSeen(tool)) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const task = InteractionManager.runAfterInteractions(() => {
      timer = setTimeout(() => setVisible(true), 400);
    });
    return () => {
      task.cancel();
      if (timer) clearTimeout(timer);
    };
  }, [tool, replayTour]);

  return (
    <SpotlightTour
      visible={visible}
      steps={TOOL_HELP_CONTENT[tool].steps}
      targetRefs={targetRefs}
      gender={profile.gender}
      onClose={() => {
        setTourSeen(tool, true);
        setVisible(false);
      }}
    />
  );
}
