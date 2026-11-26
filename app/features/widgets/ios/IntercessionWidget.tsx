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

import type { IntercessionWidgetSnapshot } from '../snapshot';

export type IntercessionWidgetProps = IntercessionWidgetSnapshot;

const IntercessionWidgetLayout = (
  props: IntercessionWidgetProps,
  env: WidgetEnvironment,
) => {
  'widget';

  const isDark = env.colorScheme === 'dark';
  const bg = isDark ? '#1D1A16' : '#FAF5EB';
  const cardBg = isDark ? '#28241F' : '#F3ECDD';
  const fg = isDark ? '#ECE5D4' : '#2C2721';
  const mutedFg = isDark ? '#A69E90' : '#6B6358';
  const accent = isDark ? '#C2B26B' : '#8B7B3C';

  const maxVisible =
    env.widgetFamily === 'systemLarge'
      ? 5
      : env.widgetFamily === 'systemMedium'
        ? 3
        : 2;
  const visiblePrayers = props.prayers.slice(0, maxVisible);

  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[
        containerBackground(bg, 'widget'),
        widgetURL('roi://intercession?from=widget'),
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
          تشفع
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 11, weight: 'bold' }),
            foregroundStyle(accent),
            padding({ horizontal: 8, vertical: 3 }),
            background(cardBg, shapes.roundedRectangle({ cornerRadius: 8 })),
          ]}
        >
          {props.remainingCount > 0
            ? `${props.remainingCountArabic} النهاردة`
            : 'تم ✓'}
        </Text>
        <Image systemName="arrow.up.left.square" size={14} color={accent} />
      </HStack>

      {visiblePrayers.length > 0 ? (
        <VStack
          alignment="leading"
          spacing={6}
          modifiers={[
            frame({ maxWidth: Infinity, alignment: 'topLeading' }),
          ]}
        >
          {visiblePrayers.map((item) => (
            <HStack
              key={item.id}
              alignment="center"
              spacing={6}
              modifiers={[
                padding({ horizontal: 8, vertical: 6 }),
                background(cardBg, shapes.roundedRectangle({ cornerRadius: 10 })),
                frame({ maxWidth: Infinity, alignment: 'leading' }),
              ]}
            >
              {item.personName ? (
                <Text
                  modifiers={[
                    font({ size: 12, weight: 'bold' }),
                    foregroundStyle(accent),
                    lineLimit(1),
                  ]}
                >
                  {item.personName}
                </Text>
              ) : null}
              <Text
                modifiers={[
                  font({ size: 13 }),
                  foregroundStyle(fg),
                  lineLimit(1),
                  multilineTextAlignment('leading'),
                  frame({ maxWidth: Infinity, alignment: 'leading' }),
                ]}
              >
                {item.body}
              </Text>
            </HStack>
          ))}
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

export default createWidget<IntercessionWidgetProps>(
  'IntercessionWidget',
  IntercessionWidgetLayout,
);
