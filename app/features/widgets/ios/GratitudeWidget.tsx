import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { GratitudeWidgetSnapshot } from '../snapshot';
import type { WidgetPalette } from '../theme';

export type GratitudeWidgetProps = GratitudeWidgetSnapshot & {
  lightPalette?: WidgetPalette;
  darkPalette?: WidgetPalette;
};

const GratitudeWidgetLayout = (
  props: GratitudeWidgetProps,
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

  const maxLines = isLarge ? 10 : isSmall ? 5 : 4;
  const bodySize = isLarge ? 19 : isSmall ? 13 : 16;

  return (
    <VStack
      alignment="leading"
      spacing={isSmall ? 6 : 8}
      modifiers={[
        containerBackground(bg, 'widget'),
        widgetURL('roi://gratitude?from=widget'),
        // Snapshots stored before English support have no locale/title: Arabic.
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
          {props.title ?? 'دفتر الشكر'}
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ size: isSmall ? 10 : 11, weight: 'bold' }),
            foregroundStyle(accent),
            lineLimit(1),
            padding({
              horizontal: isSmall ? 6 : 8,
              vertical: isSmall ? 2 : 3,
            }),
            background(cardBg, shapes.roundedRectangle({ cornerRadius: 8 })),
            fixedSize({ horizontal: true, vertical: true }),
          ]}
        >
          {props.statusLabel}
        </Text>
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

      {props.line ? (
        isLarge ? (
          <VStack
            alignment="leading"
            spacing={8}
            modifiers={[
              padding({ all: 14 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 12 })),
              frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
              layoutPriority(1),
            ]}
          >
            <Text
              modifiers={[
                font({ size: bodySize }),
                foregroundStyle(fg),
                lineLimit(maxLines),
                multilineTextAlignment('leading'),
                frame({ maxWidth: Infinity, alignment: 'topLeading' }),
              ]}
            >
              {props.line}
            </Text>
          </VStack>
        ) : (
          <Text
            modifiers={[
              font({ size: bodySize }),
              foregroundStyle(fg),
              lineLimit(maxLines),
              multilineTextAlignment('leading'),
              frame({ maxWidth: Infinity, alignment: 'topLeading' }),
              layoutPriority(1),
            ]}
          >
            {props.line}
          </Text>
        )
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

export default createWidget<GratitudeWidgetProps>(
  'GratitudeWidget',
  GratitudeWidgetLayout,
);
