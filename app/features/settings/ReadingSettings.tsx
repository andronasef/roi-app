/* eslint-disable react-hooks/immutability -- reanimated shared values */
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Dimensions, I18nManager, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { FONT_FAMILIES } from '../../constants/theme';
import L from '../../locales';
import {
  Scripture,
  ScriptureSizeSlider,
  useScriptureSize,
} from '../scripture/scripture';
import { FONT_UI } from './options';
import { S } from './strings';

const SCRIPTURE_PREVIEW_SAMPLE = S.scripturePreviewSample;
const FONT_SAMPLE = S.fontSample;

const PER_PAGE = 2;
const PAGES = Array.from(
  { length: Math.ceil(FONT_UI.length / PER_PAGE) },
  (_, i) => FONT_UI.slice(i * PER_PAGE, (i + 1) * PER_PAGE),
);
const LAST = PAGES.length - 1;
// Transforms are not mirrored by RN in RTL, so flip the sign ourselves (as TabPager).
const SGN = I18nManager.isRTL ? -1 : 1;
const DURATION = 260;
// Viewport ≈ window − page gutters (48) − card padding (32) − arrows and gaps (96);
// onLayout corrects it, this only avoids an empty first frame.
const WIDTH_ESTIMATE = Dimensions.get('window').width - 176;

/** App font picker: two fonts per page, swipe or use the arrows; dots show the count. */
function FontCarousel() {
  const { fontCandidate, setFontCandidate } = useScriptureSize();
  const [width, setWidth] = useState(WIDTH_ESTIMATE);
  const [page, setPage] = useState(() =>
    Math.floor(
      Math.max(
        0,
        FONT_UI.findIndex((o) => o.value === fontCandidate),
      ) / PER_PAGE,
    ),
  );
  const progress = useSharedValue(page);
  const startPage = useSharedValue(page);

  const goTo = (target: number) => {
    const next = Math.max(0, Math.min(LAST, target));
    setPage(next);
    progress.value = withTiming(next, {
      duration: DURATION,
      reduceMotion: ReduceMotion.System,
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onStart(() => {
      startPage.value = progress.value;
    })
    .onUpdate((e) => {
      const next = startPage.value - e.translationX / (width * SGN);
      progress.value = Math.max(0, Math.min(LAST, next));
    })
    .onEnd((e) => {
      const projected = progress.value - (e.velocityX * 0.15) / (width * SGN);
      const target = Math.max(0, Math.min(LAST, Math.round(projected)));
      progress.value = withTiming(target, {
        duration: DURATION,
        reduceMotion: ReduceMotion.System,
      });
      runOnJS(setPage)(target);
    });

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -progress.value * width * SGN }],
  }));

  const arrow = (target: number, icon: typeof ChevronLeft, label: string) => {
    const disabled = target < 0 || target > LAST;
    return (
      <Pressable
        onPress={() => goTo(target)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        hitSlop={6}
        className={`h-10 w-10 items-center justify-center rounded-full bg-muted ${
          disabled ? 'opacity-30' : ''
        }`}
      >
        <Icon as={icon} size={20} className="text-foreground" />
      </Pressable>
    );
  };

  return (
    <View className="gap-3">
      {/* The first child sits on the start side, so "previous" comes first. */}
      <View className="flex-row items-center gap-2">
        {arrow(page - 1, I18nManager.isRTL ? ChevronRight : ChevronLeft, L.fontPrev)}
        <GestureDetector gesture={pan}>
          <View
            className="flex-1 overflow-hidden"
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          >
            <Animated.View
              accessibilityRole="radiogroup"
              accessibilityLabel={L.fontLabel}
              className="flex-row"
              style={[{ width: width * PAGES.length }, trackStyle]}
            >
              {PAGES.map((options, i) => (
                <View key={i} className="flex-row gap-2" style={{ width }}>
                  {options.map((option) => {
                    const isSelected = fontCandidate === option.value;
                    const family = FONT_FAMILIES.scripture[option.value];
                    const tone = isSelected
                      ? 'text-primary-foreground'
                      : 'text-foreground';
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => setFontCandidate(option.value)}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        accessibilityState={{ checked: isSelected }}
                        className={`flex-1 items-center justify-center gap-1 rounded-xl border px-2 py-3 ${
                          isSelected
                            ? 'border-primary bg-primary'
                            : 'border-border bg-background'
                        }`}
                      >
                        <Text
                          numberOfLines={1}
                          className={`text-lg ${tone}`}
                          style={{ fontFamily: family.bold }}
                        >
                          {option.label}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className={`text-sm ${tone}`}
                          style={{ fontFamily: family.regular }}
                        >
                          {FONT_SAMPLE}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>
        {arrow(page + 1, I18nManager.isRTL ? ChevronLeft : ChevronRight, L.fontNext)}
      </View>

      <View className="flex-row justify-center gap-1.5" aria-hidden>
        {PAGES.map((_, i) => (
          <View
            key={i}
            className={`h-1.5 rounded-full ${
              i === page ? 'w-4 bg-accent' : 'w-1.5 bg-border'
            }`}
          />
        ))}
      </View>
    </View>
  );
}

/** App font and text size with a verse preview (part of the المظهر والقراءة page). */
export function ReadingSection() {
  return (
    <View className="gap-4 rounded-2xl border border-border bg-card p-4">
      <View className="rounded-xl border border-border bg-background p-4">
        <Scripture className="text-start">{SCRIPTURE_PREVIEW_SAMPLE}</Scripture>
      </View>

      <View className="gap-2">
        <Text className="text-start text-sm font-bold text-foreground">
          {L.fontLabel}
        </Text>
        <FontCarousel />
      </View>

      <View className="gap-2 border-t border-border pt-4">
        <Text className="text-start text-sm font-bold text-foreground">
          {L.scriptureSizeLabel}
        </Text>
        <ScriptureSizeSlider />
      </View>
    </View>
  );
}
