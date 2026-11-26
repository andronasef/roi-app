import { toArabicDigits } from '@roi/shared';
import { type RefObject, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/constants/theme';
import type { Gender } from '@/features/profile/repository';
import { resolveGenderedText, type TourStep } from './help-content';

interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpotlightTourProps {
  visible: boolean;
  steps: readonly TourStep[];
  targetRefs: Record<string, RefObject<View | null>>;
  gender: Gender;
  onClose: () => void;
}

const SCRIM_COLOR = 'rgba(29, 26, 22, 0.65)';
const SPOTLIGHT_PADDING = 4;
const TOOLTIP_GAP = 12;
const ESTIMATED_TOOLTIP_HEIGHT = 220;

export function SpotlightTour({
  visible,
  steps,
  targetRefs,
  gender,
  onClose,
}: SpotlightTourProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);

  useEffect(() => {
    if (!visible) {
      setStepIndex(0);
      setTargetRect(null);
    }
  }, [visible]);

  const currentStep = steps[stepIndex];

  useEffect(() => {
    if (!visible || !currentStep) {
      return;
    }

    let cancelled = false;
    const measure = () => {
      const ref = targetRefs[currentStep.targetKey]?.current;
      if (!ref || typeof ref.measureInWindow !== 'function') {
        if (!cancelled) {
          setTargetRect(null);
        }
        return;
      }

      ref.measureInWindow((x, y, width, height) => {
        if (cancelled) {
          return;
        }
        if (width > 0 && height > 0) {
          setTargetRect({ x, y, width, height });
        } else {
          setTargetRect(null);
        }
      });
    };

    const frameId = requestAnimationFrame(measure);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
    };
  }, [visible, currentStep, targetRefs]);

  if (!visible || !currentStep) {
    return null;
  }

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  const spotX = targetRect ? Math.max(0, targetRect.x - SPOTLIGHT_PADDING) : 0;
  const spotY = targetRect ? Math.max(0, targetRect.y - SPOTLIGHT_PADDING) : 0;
  const spotW = targetRect
    ? Math.min(windowWidth - spotX, targetRect.width + SPOTLIGHT_PADDING * 2)
    : 0;
  const spotH = targetRect
    ? Math.min(windowHeight - spotY, targetRect.height + SPOTLIGHT_PADDING * 2)
    : 0;

  const minTop = insets.top + 16;
  const maxTop = Math.max(
    minTop,
    windowHeight - insets.bottom - ESTIMATED_TOOLTIP_HEIGHT - 16,
  );

  let tooltipTop: number;
  if (!targetRect) {
    tooltipTop = Math.max(
      minTop,
      Math.min(maxTop, (windowHeight - ESTIMATED_TOOLTIP_HEIGHT) / 2),
    );
  } else {
    const spaceBelow =
      windowHeight - insets.bottom - (spotY + spotH + TOOLTIP_GAP) - 16;
    if (spaceBelow >= ESTIMATED_TOOLTIP_HEIGHT) {
      tooltipTop = spotY + spotH + TOOLTIP_GAP;
    } else {
      const above = spotY - TOOLTIP_GAP - ESTIMATED_TOOLTIP_HEIGHT;
      tooltipTop = Math.max(minTop, Math.min(maxTop, above));
    }
  }

  const handleNext = () => {
    if (isLast) {
      onClose();
      return;
    }
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  };

  const handlePrev = () => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1" pointerEvents="box-none">
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            // measureInWindow() returns physical left-to-right x; prevent Yoga RTL from swapping left/right.
            direction: 'ltr',
          }}
        >
          {targetRect ? (
            <>
              {/* Top scrim */}
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: windowWidth,
                  height: spotY,
                  backgroundColor: SCRIM_COLOR,
                }}
              />
              {/* Bottom scrim */}
              <View
                style={{
                  position: 'absolute',
                  top: spotY + spotH,
                  left: 0,
                  width: windowWidth,
                  height: Math.max(0, windowHeight - (spotY + spotH)),
                  backgroundColor: SCRIM_COLOR,
                }}
              />
              {/* Left scrim */}
              <View
                style={{
                  position: 'absolute',
                  top: spotY,
                  left: 0,
                  width: spotX,
                  height: spotH,
                  backgroundColor: SCRIM_COLOR,
                }}
              />
              {/* Right scrim */}
              <View
                style={{
                  position: 'absolute',
                  top: spotY,
                  left: spotX + spotW,
                  width: Math.max(0, windowWidth - (spotX + spotW)),
                  height: spotH,
                  backgroundColor: SCRIM_COLOR,
                }}
              />
              {/* Highlight ring */}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: spotY,
                  left: spotX,
                  width: spotW,
                  height: spotH,
                }}
                className="rounded-2xl border-2 border-accent"
              />
            </>
          ) : (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: windowWidth,
                height: windowHeight,
                backgroundColor: SCRIM_COLOR,
              }}
            />
          )}
        </View>

        {/* Anchored Tooltip Card */}
        <Animated.View
          key={currentStep.targetKey}
          entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)}
          style={{
            position: 'absolute',
            top: tooltipTop,
            left: 24,
            right: 24,
            alignItems: 'center',
          }}
        >
          <View className="w-full max-w-[320px] gap-3 rounded-2xl border border-border bg-card p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-sm font-bold text-accent">
                {`${toArabicDigits(stepIndex + 1)} من ${toArabicDigits(steps.length)}`}
              </Text>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="تخطي"
                className="min-h-[44px] items-center justify-center px-2"
              >
                <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-muted-foreground">
                  تخطي
                </Text>
              </Pressable>
            </View>

            <View className="gap-1">
              <Text
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="text-xl font-bold text-foreground"
              >
                {currentStep.title}
              </Text>
              <Text className="text-base leading-6 text-muted-foreground">
                {resolveGenderedText(currentStep.body, gender)}
              </Text>
            </View>

            <View className="flex-row items-center gap-2 pt-1">
              {!isFirst ? (
                <Pressable
                  onPress={handlePrev}
                  accessibilityRole="button"
                  accessibilityLabel="السابق"
                  className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-4 py-2"
                >
                  <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">
                    السابق
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={handleNext}
                accessibilityRole="button"
                accessibilityLabel={isLast ? 'تمام، فهمت' : 'التالي'}
                className="min-h-[44px] flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2"
              >
                <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
                  {isLast ? 'تمام، فهمت' : 'التالي'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
