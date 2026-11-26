import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  environment,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  multilineTextAlignment,
  padding,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { LeyaanaWidgetSnapshot } from '../snapshot';

export type LeyaanaWidgetProps = LeyaanaWidgetSnapshot;

const LeyaanaWidgetLayout = (
  props: LeyaanaWidgetProps,
  env: WidgetEnvironment,
) => {
  'widget';

  const isDark = env.colorScheme === 'dark';
  const bg = isDark ? '#1D1A16' : '#FAF5EB';
  const cardBg = isDark ? '#28241F' : '#F3ECDD';
  const fg = isDark ? '#ECE5D4' : '#2C2721';
  const mutedFg = isDark ? '#A69E90' : '#6B6358';
  const accent = isDark ? '#C2B26B' : '#8B7B3C';

  const activeVerse = props.daily ?? props.weekly ?? props.monthly;
  const maxLines =
    env.widgetFamily === 'systemLarge'
      ? 7
      : env.widgetFamily === 'systemMedium'
        ? 4
        : 3;

  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[
        containerBackground(bg, 'widget'),
        widgetURL('roi://leyaana?from=widget'),
        environment('locale', 'ar'),
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
        padding({ all: 16 }),
      ]}
    >
      <HStack alignment="center" spacing={6}>
        <Text
          modifiers={[
            font({ size: 14, weight: 'bold' }),
            foregroundStyle(fg),
          ]}
        >
          ليا أنا
        </Text>
        <Spacer />
        {activeVerse ? (
          <Text
            modifiers={[
              font({ size: 11, weight: 'bold' }),
              foregroundStyle(accent),
              padding({ horizontal: 8, vertical: 3 }),
              background(cardBg, shapes.roundedRectangle({ cornerRadius: 8 })),
            ]}
          >
            {activeVerse.label}
          </Text>
        ) : null}
        <Image systemName="arrow.up.left.square" size={14} color={accent} />
      </HStack>

      {activeVerse ? (
        <VStack
          alignment="leading"
          spacing={6}
          modifiers={[
            frame({ maxWidth: Infinity, alignment: 'topLeading' }),
          ]}
        >
          <Text
            modifiers={[
              font({ size: env.widgetFamily === 'systemSmall' ? 14 : 16 }),
              foregroundStyle(fg),
              lineLimit(maxLines),
              multilineTextAlignment('leading'),
              frame({ maxWidth: Infinity, alignment: 'leading' }),
            ]}
          >
            {activeVerse.text}
          </Text>
          <Text
            modifiers={[
              font({ size: 12 }),
              foregroundStyle(mutedFg),
              lineLimit(1),
              multilineTextAlignment('leading'),
              frame({ maxWidth: Infinity, alignment: 'leading' }),
            ]}
          >
            {activeVerse.ref}
          </Text>
        </VStack>
      ) : (
        <Text
          modifiers={[
            font({ size: 14 }),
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

export default createWidget<LeyaanaWidgetProps>(
  'LeyaanaWidget',
  LeyaanaWidgetLayout,
);
