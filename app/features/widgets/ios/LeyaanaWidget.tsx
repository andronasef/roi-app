import { Button, HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  buttonStyle,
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

import type { LeyaanaPeriodKey, LeyaanaWidgetSnapshot } from '../snapshot';
import type { WidgetPalette } from '../theme';

export type LeyaanaWidgetProps = LeyaanaWidgetSnapshot & {
  activePeriod?: LeyaanaPeriodKey;
  lightPalette?: WidgetPalette;
  darkPalette?: WidgetPalette;
};

const LeyaanaWidgetLayout = (
  props: LeyaanaWidgetProps,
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

  const periods: ('daily' | 'weekly' | 'monthly' | 'name' | 'blessing')[] = [
    'daily',
    'weekly',
    'monthly',
    'name',
    'blessing',
  ];
  const availableItems = periods
    .map((p) => props[p])
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const currentIdx = props.activePeriod
    ? availableItems.findIndex((item) => item.period === props.activePeriod)
    : 0;
  const safeIdx = currentIdx >= 0 ? currentIdx : 0;
  const activeVerse = availableItems[safeIdx] ?? null;
  const nextPeriod =
    availableItems.length > 1
      ? availableItems[(safeIdx + 1) % availableItems.length]?.period
      : undefined;

  const isSmall = env.widgetFamily === 'systemSmall';
  const isLarge = env.widgetFamily === 'systemLarge';

  const maxLines = isLarge ? 5 : isSmall ? 4 : 4;
  const verseSize = isLarge ? 18 : isSmall ? 13 : 16;
  const otherItems = isLarge
    ? availableItems.filter((item) => item.period !== activeVerse?.period).slice(0, 3)
    : [];

  return (
    <VStack
      alignment="leading"
      spacing={isSmall ? 6 : 8}
      modifiers={[
        containerBackground(bg, 'widget'),
        // Tapping the widget opens the item on screen (verse, name or blessing);
        // the fallback is ليا أنا's main screen when there is nothing to show.
        widgetURL(activeVerse?.url ?? 'roi://leyaana?from=widget'),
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
          {props.title ?? 'ليا أنا'}
        </Text>
        <Spacer />
        {activeVerse ? (
          nextPeriod ? (
            <Button
              target="cycle-leyaana"
              onPress={() => ({ activePeriod: nextPeriod })}
              modifiers={[buttonStyle('plain')]}
            >
              <HStack
                alignment="center"
                spacing={4}
                modifiers={[
                  padding({
                    horizontal: isSmall ? 6 : 8,
                    vertical: isSmall ? 2 : 3,
                  }),
                  background(cardBg, shapes.roundedRectangle({ cornerRadius: 8 })),
                  fixedSize({ horizontal: true, vertical: true }),
                ]}
              >
                <Text
                  modifiers={[
                    font({ size: isSmall ? 10 : 11, weight: 'bold' }),
                    foregroundStyle(accent),
                    lineLimit(1),
                  ]}
                >
                  {activeVerse.label}
                </Text>
                <Image
                  systemName="arrow.triangle.2.circlepath"
                  size={isSmall ? 9 : 10}
                  color={accent}
                />
              </HStack>
            </Button>
          ) : (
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
              {activeVerse.label}
            </Text>
          )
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

      {activeVerse ? (
        <VStack
          alignment="leading"
          spacing={isSmall ? 4 : 6}
          modifiers={[
            frame({ maxWidth: Infinity, alignment: 'topLeading' }),
            layoutPriority(1),
          ]}
        >
          <Text
            modifiers={[
              font({ size: verseSize }),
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
              font({ size: isSmall ? 11 : 12 }),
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
            font({ size: isSmall ? 12 : 14 }),
            foregroundStyle(mutedFg),
            multilineTextAlignment('leading'),
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'center' }),
          ]}
        >
          {props.emptyText}
        </Text>
      )}

      {otherItems.length > 0 ? (
        <VStack
          alignment="leading"
          spacing={6}
          modifiers={[
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
            padding({ top: 4 }),
          ]}
        >
          {otherItems.map((item) => (
            // Large widget: each extra card opens its own item.
            <Link key={item.period} destination={item.url}>
              <VStack
                alignment="leading"
                spacing={2}
                modifiers={[
                  padding({ horizontal: 10, vertical: 7 }),
                  background(cardBg, shapes.roundedRectangle({ cornerRadius: 10 })),
                  frame({ maxWidth: Infinity, alignment: 'leading' }),
                ]}
              >
                <HStack alignment="center" spacing={6}>
                  <Text
                    modifiers={[
                      font({ size: 10, weight: 'bold' }),
                      foregroundStyle(accent),
                      lineLimit(1),
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Spacer />
                  <Text
                    modifiers={[
                      font({ size: 10 }),
                      foregroundStyle(mutedFg),
                      lineLimit(1),
                    ]}
                  >
                    {item.ref}
                  </Text>
                </HStack>
                <Text
                  modifiers={[
                    font({ size: 13 }),
                    foregroundStyle(fg),
                    lineLimit(2),
                    multilineTextAlignment('leading'),
                    frame({ maxWidth: Infinity, alignment: 'leading' }),
                  ]}
                >
                  {item.text}
                </Text>
              </VStack>
            </Link>
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<LeyaanaWidgetProps>(
  'LeyaanaWidget',
  LeyaanaWidgetLayout,
);
