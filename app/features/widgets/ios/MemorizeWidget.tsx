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

import type { MemorizeWidgetSnapshot } from '../snapshot';
import type { WidgetPalette } from '../theme';

export type MemorizeWidgetProps = MemorizeWidgetSnapshot & {
  activeIndex?: number;
  lightPalette?: WidgetPalette;
  darkPalette?: WidgetPalette;
};

const MemorizeWidgetLayout = (
  props: MemorizeWidgetProps,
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

  const verses = props.verses ?? [];
  const safeIdx =
    verses.length > 0 && typeof props.activeIndex === 'number'
      ? props.activeIndex % verses.length
      : 0;
  const verse = verses[safeIdx] ?? null;
  const nextIndex = verses.length > 1 ? (safeIdx + 1) % verses.length : null;

  const isSmall = env.widgetFamily === 'systemSmall';
  const isLarge = env.widgetFamily === 'systemLarge';

  const maxLines = isLarge ? 5 : 4;
  const verseSize = isLarge ? 18 : isSmall ? 13 : 16;
  const extraVerses = isLarge
    ? verses.filter((_, idx) => idx !== safeIdx).slice(0, 3)
    : [];

  return (
    <VStack
      alignment="leading"
      spacing={isSmall ? 6 : 8}
      modifiers={[
        containerBackground(bg, 'widget'),
        // Tapping the widget opens the verse on screen right now; the fallback is
        // حفظ الآيات's main screen when there is no verse yet.
        widgetURL(verse?.url ?? 'roi://memorize?from=widget'),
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
          {props.title ?? 'حفظ الآيات'}
        </Text>
        <Spacer />
        {nextIndex !== null ? (
          <Button
            target="cycle-memorize"
            onPress={() => ({ activeIndex: nextIndex })}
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
                {props.dueLabel}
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
            {props.dueLabel}
          </Text>
        )}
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

      {verse ? (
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
            {verse.text}
          </Text>
          {verse.ref ? (
            <Text
              modifiers={[
                font({ size: isSmall ? 11 : 12 }),
                foregroundStyle(mutedFg),
                lineLimit(1),
                multilineTextAlignment('leading'),
                frame({ maxWidth: Infinity, alignment: 'leading' }),
              ]}
            >
              {verse.ref}
            </Text>
          ) : null}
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

      {extraVerses.length > 0 ? (
        <VStack
          alignment="leading"
          spacing={6}
          modifiers={[
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
            padding({ top: 4 }),
          ]}
        >
          {extraVerses.map((v) => (
            // Large widget: each extra card opens its own verse.
            <Link key={v.id} destination={v.url}>
              <VStack
                alignment="leading"
                spacing={2}
                modifiers={[
                  padding({ horizontal: 10, vertical: 7 }),
                  background(cardBg, shapes.roundedRectangle({ cornerRadius: 10 })),
                  frame({ maxWidth: Infinity, alignment: 'leading' }),
                ]}
              >
                <Text
                  modifiers={[
                    font({ size: 13 }),
                    foregroundStyle(fg),
                    lineLimit(2),
                    multilineTextAlignment('leading'),
                    frame({ maxWidth: Infinity, alignment: 'leading' }),
                  ]}
                >
                  {v.text}
                </Text>
                {v.ref ? (
                  <Text
                    modifiers={[
                      font({ size: 10 }),
                      foregroundStyle(mutedFg),
                      lineLimit(1),
                    ]}
                  >
                    {v.ref}
                  </Text>
                ) : null}
              </VStack>
            </Link>
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<MemorizeWidgetProps>(
  'MemorizeWidget',
  MemorizeWidgetLayout,
);
