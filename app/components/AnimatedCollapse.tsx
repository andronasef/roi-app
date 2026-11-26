import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export interface AnimatedCollapseProps {
  visible: boolean;
  children: ReactNode;
  /** Parent flex gap (px) to collapse alongside height so siblings don't snap on unmount. */
  collapseGap?: number;
}

const ENTER_DURATION_MS = 220;
const EXIT_DURATION_MS = 240;

/**
 * Smoothly expands and collapses inline cards, prompts, and banners by
 * animating height, opacity, subtle scale, and parent flex gap together.
 */
export function AnimatedCollapse({
  visible,
  children,
  collapseGap = 0,
}: AnimatedCollapseProps) {
  const [rendered, setRendered] = useState(visible);
  const reducedMotion = useReducedMotion();

  if (visible && !rendered) {
    setRendered(true);
  }

  const progress = useSharedValue(visible ? 1 : 0);
  const contentHeight = useSharedValue(0);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextHeight = event.nativeEvent.layout.height;
      if (nextHeight <= 0) {
        return;
      }
      if (contentHeight.get() === 0 || progress.get() === 1) {
        contentHeight.set(nextHeight);
      }
      if (visible && progress.get() === 0 && !reducedMotion) {
        progress.set(
          withTiming(1, {
            duration: ENTER_DURATION_MS,
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          }),
        );
      }
    },
    [contentHeight, progress, reducedMotion, visible],
  );

  useEffect(() => {
    if (visible) {
      if (reducedMotion) {
        progress.set(1);
        return;
      }
      if (contentHeight.get() > 0 && progress.get() < 1) {
        progress.set(
          withTiming(1, {
            duration: ENTER_DURATION_MS,
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          }),
        );
      }
      return;
    }

    if (!rendered) {
      return;
    }

    const duration =
      reducedMotion || contentHeight.get() === 0 ? 0 : EXIT_DURATION_MS;
    progress.set(
      withTiming(
        0,
        {
          duration,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        },
        (finished) => {
          if (finished) {
            runOnJS(setRendered)(false);
          }
        },
      ),
    );
  }, [visible, rendered, reducedMotion, progress, contentHeight]);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.get();
    if (p >= 1) {
      return {
        opacity: 1,
        marginBottom: 0,
        transform: [{ scale: 1 }],
      };
    }

    const h = contentHeight.get();
    const fade = Math.max(0, (p - 0.15) / 0.85);
    return {
      height: h > 0 ? h * p : undefined,
      marginBottom: -collapseGap * (1 - p),
      opacity: fade,
      overflow: 'hidden' as const,
      transform: [{ scale: 0.96 + 0.04 * p }],
    };
  });

  if (!rendered) {
    return null;
  }

  return (
    <Animated.View style={animatedStyle}>
      <View onLayout={handleLayout}>{children}</View>
    </Animated.View>
  );
}
