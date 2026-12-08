import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  environment,
  fixedSize,
  font,
  foregroundStyle,
  frame,
  layoutPriority,
  lineLimit,
  multilineTextAlignment,
  padding,
  shapes,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { ReadingPlanWidgetSnapshot } from '../snapshot';
import type { WidgetPalette } from '../theme';

export type ReadingPlanWidgetProps = ReadingPlanWidgetSnapshot & {
  lightPalette?: WidgetPalette;
  darkPalette?: WidgetPalette;
};

const ReadingPlanWidgetLayout = (
  props: ReadingPlanWidgetProps,
  env: WidgetEnvironment,
) => {
  'widget';

  const isDark = env.colorScheme === 'dark';
  const palette = isDark ? props.darkPalette : props.lightPalette;
  const bg = palette?.bg ?? (isDark ? '#16120D' : '#FFF7F0');
  const cardBg = palette?.cardBg ?? (isDark ? '#1E1915' : '#FFFFFF');
  const fg = palette?.fg ?? (isDark ? '#E8E0D9' : '#1E1915');
  const mutedFg = palette?.mutedFg ?? (isDark ? '#D0C4B9' : '#4E443B');
  const accent = palette?.accent ?? (isDark ? '#FDB872' : '#8A5000');

  const isSmall = env.widgetFamily === 'systemSmall';
  const isLarge = env.widgetFamily === 'systemLarge';

  return (
    <VStack
      alignment="leading"
      spacing={isSmall ? 6 : 8}
      modifiers={[
        containerBackground(bg, 'widget'),
        // The snapshot carries the deep link (links.ts); the literal is the fallback.
        widgetURL(props.url ?? 'roi://reading-plan?from=widget'),
        environment('locale', props.locale ?? 'ar'),
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
        padding({ all: isSmall ? 12 : 16 }),
      ]}
    >
      <HStack alignment="center" spacing={4}>
        <Text
          modifiers={[
            font({ size: isSmall ? 13 : 14, weight: 'bold' }),
            foregroundStyle(fg),
            lineLimit(1),
            fixedSize({ horizontal: true, vertical: true }),
          ]}
        >
          {props.title ?? 'خطة القراية'}
        </Text>
        <Spacer />
        {props.hasPlan && !isSmall ? (
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold' }),
              foregroundStyle(accent),
              lineLimit(1),
              padding({ horizontal: 8, vertical: 3 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 8 })),
              fixedSize({ horizontal: true, vertical: true }),
            ]}
          >
            {props.badgeLabel}
          </Text>
        ) : null}
        {!isSmall ? (
          <Image
            systemName={
              props.locale === 'en' ? 'arrow.up.right.square' : 'arrow.up.left.square'
            }
            size={14}
            color={accent}
          />
        ) : null}
      </HStack>

      {props.hasPlan ? (
        <VStack
          alignment="leading"
          spacing={isSmall ? 4 : 6}
          modifiers={[
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
            layoutPriority(1),
          ]}
        >
          {isSmall ? (
            <Text
              modifiers={[
                font({ size: 10, weight: 'bold' }),
                foregroundStyle(accent),
                lineLimit(1),
              ]}
            >
              {props.badgeLabel}
            </Text>
          ) : (
            <Text
              modifiers={[
                font({ size: 12 }),
                foregroundStyle(mutedFg),
                lineLimit(1),
              ]}
            >
              {props.planTitle}
            </Text>
          )}
          {props.line ? (
            <Text
              modifiers={[
                font({ size: isLarge ? 19 : isSmall ? 14 : 16, weight: 'semibold' }),
                foregroundStyle(props.doneToday ? mutedFg : fg),
                lineLimit(isLarge ? 6 : isSmall ? 3 : 2),
                multilineTextAlignment('leading'),
                frame({ maxWidth: Infinity, alignment: 'topLeading' }),
              ]}
            >
              {props.line}
            </Text>
          ) : null}
          <Spacer />
          <ProgressView value={props.progress} modifiers={[tint(accent)]} />
          <Text
            modifiers={[
              font({ size: isSmall ? 10 : 11 }),
              foregroundStyle(mutedFg),
              lineLimit(1),
            ]}
          >
            {props.progressLabel}
          </Text>
        </VStack>
      ) : (
        <Text
          modifiers={[
            font({ size: isSmall ? 12 : 14 }),
            foregroundStyle(mutedFg),
            multilineTextAlignment('leading'),
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'center' }),
          ]}
        >
          {props.emptyText}
        </Text>
      )}
    </VStack>
  );
};

export default createWidget<ReadingPlanWidgetProps>(
  'ReadingPlanWidget',
  ReadingPlanWidgetLayout,
);
