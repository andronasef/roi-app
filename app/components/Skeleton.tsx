import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/** Placeholder block with a slow shimmer (opacity pulse). Size it with `className`. */
export function Skeleton({ className = '', ...props }: ViewProps) {
  const pulse = useSharedValue(0.45);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, {
        duration: 900,
        easing: Easing.inOut(Easing.ease),
        reduceMotion: ReduceMotion.System,
      }),
      -1,
      true,
    );
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      {...props}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`rounded-2xl bg-muted ${className}`}
      style={[style, props.style]}
    />
  );
}
