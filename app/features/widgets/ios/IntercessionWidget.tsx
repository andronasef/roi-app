import { HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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

import type { IntercessionWidgetSnapshot } from '../snapshot';
import type { WidgetPalette } from '../theme';

export type IntercessionWidgetProps = IntercessionWidgetSnapshot & {
  lightPalette?: WidgetPalette;
  darkPalette?: WidgetPalette;
};

const IntercessionWidgetLayout = (
  props: IntercessionWidgetProps,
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

  const maxVisible = isLarge ? 6 : isSmall ? 2 : 3;
  const visiblePrayers = (props.prayers ?? []).slice(0, maxVisible);

  return (
    <VStack
      alignment="leading"
      spacing={isSmall ? 6 : 8}
      modifiers={[
        containerBackground(bg, 'widget'),
        widgetURL('roi://intercession?from=widget'),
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
          {props.title ?? 'تشفع'}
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
          {props.badgeLabel ??
            (props.remainingCount > 0
              ? `${props.remainingCountArabic} النهاردة`
              : 'تم ✓')}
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

      {visiblePrayers.length > 0 ? (
        <VStack
          alignment="leading"
          spacing={isSmall ? 5 : 6}
          modifiers={[
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
            layoutPriority(1),
          ]}
        >
          {visiblePrayers.map((item) => (
            // Each row opens its own prayer (medium/large; the small widget only
            // supports the whole-widget link, which opens the list).
            <Link key={item.id} destination={item.url}>
              <HStack
                alignment="center"
                spacing={6}
                modifiers={[
                  padding({
                    horizontal: isSmall ? 7 : 10,
                    vertical: isLarge ? 8 : isSmall ? 5 : 6,
                  }),
                  background(cardBg, shapes.roundedRectangle({ cornerRadius: 10 })),
                  frame({ maxWidth: Infinity, alignment: 'leading' }),
                ]}
              >
                {item.personName ? (
                  <Text
                    modifiers={[
                      font({ size: isSmall ? 11 : 12, weight: 'bold' }),
                      foregroundStyle(accent),
                      lineLimit(1),
                      fixedSize({ horizontal: true, vertical: true }),
                    ]}
                  >
                    {item.personName}
                  </Text>
                ) : null}
                <Text
                  modifiers={[
                    font({ size: isLarge ? 14 : isSmall ? 11 : 13 }),
                    foregroundStyle(fg),
                    lineLimit(isLarge ? 2 : 1),
                    multilineTextAlignment('leading'),
                    frame({ maxWidth: Infinity, alignment: 'leading' }),
                  ]}
                >
                  {item.body}
                </Text>
              </HStack>
            </Link>
          ))}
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

export default createWidget<IntercessionWidgetProps>(
  'IntercessionWidget',
  IntercessionWidgetLayout,
);
