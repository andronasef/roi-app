/* eslint-disable react-hooks/immutability -- reanimated shared values */
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import {
  Dimensions,
  InteractionManager,
  I18nManager,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Text } from './ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../constants/theme';

export interface TabPagerProps {
  tabs: readonly { id: string; label: string }[];
  activeIndex: number;
  onChange: (index: number) => void;
  /** One element per tab; each page gets its own vertical ScrollView. */
  pages: ReactNode[];
  /** Optional handle on the tab strip (used as a SpotlightTour target). */
  tabBarRef?: RefObject<View | null>;
  /** Wrap each page in a vertical ScrollView (default true). Set false when a page manages its own scroll (e.g. pinned header + list). */
  pageScrollable?: boolean;
  /** Hide the tab strip and underline (pages + swipe only, e.g. a slide show). `tabs` still sets keys, count and labels. */
  hideTabBar?: boolean;
  /**
   * Optional refs to each page's vertical ScrollView, by page index (only when
   * `pageScrollable`). Lets a screen scroll a page itself, e.g. to bring a
   * deep-linked card into view (ليا أنا opened from a widget).
   */
  pageScrollRefs?: readonly (RefObject<ScrollView | null> | undefined)[];
}

// Transforms are not mirrored by RN in RTL, so flip the sign ourselves.
const SGN = I18nManager.isRTL ? -1 : 1;
const DURATION = 260;

/**
 * Tab bar with a sliding indicator + pages that slide horizontally (tap or swipe).
 * progress is the fractional active index.
 */
export function TabPager({
  tabs,
  activeIndex,
  onChange,
  pages,
  tabBarRef,
  pageScrollable = true,
  hideTabBar = false,
  pageScrollRefs,
}: TabPagerProps) {
  // Start from the window width (the pager is full width) so pages render on the
  // first frame; onLayout corrects it if it differs. Starting at 0 rendered empty
  // pages first and the content popped in a frame later (layout shift).
  const [width, setWidth] = useState(() => Dimensions.get('window').width);
  const progress = useSharedValue(activeIndex);
  const startIndex = useSharedValue(activeIndex);
  const last = tabs.length - 1;
  // Only the open tab renders on first paint; the others mount once the screen
  // transition has finished, so opening a heavy screen isn't blocked by hidden tabs.
  const [allMounted, setAllMounted] = useState(false);
  useEffect(() => {
    // Wait a beat after the transition so the open tab paints first.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const task = InteractionManager.runAfterInteractions(() => {
      timer = setTimeout(() => setAllMounted(true), 300);
    });
    return () => {
      task.cancel();
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    progress.value = withTiming(activeIndex, {
      duration: DURATION,
      reduceMotion: ReduceMotion.System,
    });
  }, [activeIndex, progress]);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onStart(() => {
      startIndex.value = progress.value;
    })
    .onUpdate((e) => {
      if (width === 0) return;
      const next = startIndex.value - e.translationX / (width * SGN);
      progress.value = Math.max(0, Math.min(last, next));
    })
    .onEnd((e) => {
      if (width === 0) return;
      const projected = progress.value - (e.velocityX * 0.15) / (width * SGN);
      const target = Math.max(0, Math.min(last, Math.round(projected)));
      progress.value = withTiming(target, {
        duration: DURATION,
        reduceMotion: ReduceMotion.System,
      });
      runOnJS(onChange)(target);
    });

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * (width / tabs.length) * SGN }],
  }));

  return (
    <View
      className="flex-1"
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {hideTabBar ? null : (
        <View
          ref={tabBarRef}
          collapsable={false}
          accessibilityRole="tablist"
          className="flex-row border-b border-border bg-card"
        >
          {tabs.map((tab, i) => {
            const isActive = activeIndex === i;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onChange(i)}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                className="min-h-[44px] flex-1 items-center justify-center px-1"
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                  className={`text-center text-sm ${
                    isActive
                      ? 'font-bold text-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
          {width > 0 ? (
            <Animated.View
              pointerEvents="none"
              className="absolute bottom-0 h-0.5 bg-accent"
              style={[{ start: 0, width: width / tabs.length }, indicatorStyle]}
            />
          ) : null}
        </View>
      )}

      <GestureDetector gesture={pan}>
        <View className="flex-1 overflow-hidden bg-background">
          {width > 0
            ? pages.map((page, i) => (
                <PagePanel
                  key={tabs[i].id}
                  index={i}
                  width={width}
                  progress={progress}
                  active={i === activeIndex}
                  scrollable={pageScrollable}
                  scrollRef={pageScrollRefs?.[i]}
                >
                  {allMounted || i === activeIndex ? page : null}
                </PagePanel>
              ))
            : null}
        </View>
      </GestureDetector>
    </View>
  );
}

function PagePanel({
  index,
  width,
  progress,
  active,
  scrollable,
  scrollRef,
  children,
}: {
  index: number;
  width: number;
  progress: { value: number };
  active: boolean;
  scrollable: boolean;
  scrollRef?: RefObject<ScrollView | null>;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (index - progress.value) * width * SGN }],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', top: 0, bottom: 0, start: 0, width },
        style,
      ]}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      {scrollable ? (
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="gap-4 px-6 py-6"
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1">{children}</View>
      )}
    </Animated.View>
  );
}
