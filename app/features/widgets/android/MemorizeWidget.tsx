import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { FONT_FAMILIES } from '../../../constants/theme';
import type { MemorizeWidgetSnapshot } from '../snapshot';
import {
  computeWidgetMetrics,
  readWidgetAppearance,
  readWidgetTapHintSeen,
  resolveWidgetPalette,
  type WidgetAppearance,
} from '../theme';

export interface MemorizeWidgetProps extends MemorizeWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  selectedVerseId?: string;
  widgetInfo?: WidgetInfo;
  appearance?: WidgetAppearance;
  showTapHint?: boolean;
}

const MEMORIZE_URI = `${SCHEME}://memorize?from=widget`;

export function MemorizeWidget({
  colorScheme = 'light',
  selectedVerseId,
  widgetInfo,
  appearance,
  showTapHint = false,
  ...snapshot
}: MemorizeWidgetProps) {
  const resolvedAppearance = appearance ?? readWidgetAppearance();
  const { bg, cardBg, fg, mutedFg, accent, border } = resolveWidgetPalette(
    resolvedAppearance,
    colorScheme,
  );
  const m = computeWidgetMetrics(widgetInfo);

  const verse =
    (selectedVerseId
      ? snapshot.verses.find((item) => item.id === selectedVerseId)
      : undefined) ??
    snapshot.verses[0] ??
    null;

  const shouldShowHint = showTapHint && verse !== null && snapshot.verses.length > 1;
  // The ↗ header opens the verse on screen right now, not the whole list.
  const openUri = verse?.url ?? MEMORIZE_URI;

  return (
    <FlexWidget
      accessibilityLabel="حفظ الآيات"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        backgroundColor: bg,
        borderRadius: m.borderRadius,
        padding: m.padding,
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: openUri }}
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: m.compact ? 4 : 8,
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          {!m.compact ? (
            <TextWidget
              text="↗"
              style={{
                fontFamily: FONT_FAMILIES.ui.regular,
                fontSize: m.titleFontSize - 1,
                color: accent,
                marginRight: 6,
              }}
            />
          ) : null}
          <TextWidget
            text={snapshot.dueLabel}
            style={{
              fontFamily: FONT_FAMILIES.ui.regular,
              fontSize: m.badgeFontSize,
              fontWeight: 'bold',
              color: accent,
              backgroundColor: cardBg,
              borderRadius: 8,
              paddingHorizontal: m.compact ? 6 : 8,
              paddingVertical: m.compact ? 2 : 3,
            }}
          />
        </FlexWidget>
        <TextWidget
          text="حفظ الآيات"
          style={{
            fontFamily: FONT_FAMILIES.ui.regular,
            fontSize: m.titleFontSize,
            fontWeight: 'bold',
            color: fg,
            textAlign: 'right',
          }}
        />
      </FlexWidget>

      {verse ? (
        <FlexWidget
          clickAction="CYCLE_MEMORIZE"
          clickActionData={{ verseId: verse.id }}
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: m.expanded ? 'flex-start' : 'center',
            paddingTop: m.expanded ? 12 : 0,
          }}
        >
          <TextWidget
            text={verse.text}
            maxLines={shouldShowHint ? Math.max(2, m.maxLines - 1) : m.maxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: resolvedAppearance.scriptureFontFamily,
              fontSize: m.verseFontSize,
              color: fg,
              textAlign: 'right',
              marginBottom: verse.ref ? 4 : 0,
            }}
          />
          {verse.ref ? (
            <TextWidget
              text={verse.ref}
              maxLines={1}
              truncate="END"
              style={{
                width: 'match_parent',
                fontFamily: FONT_FAMILIES.ui.regular,
                fontSize: m.refFontSize,
                color: mutedFg,
                textAlign: 'right',
              }}
            />
          ) : null}
          {shouldShowHint ? (
            <FlexWidget
              style={{
                width: 'match_parent',
                alignItems: 'flex-end',
                marginTop: m.compact ? 4 : 6,
              }}
            >
              <TextWidget
                text="دوس على الآية للتبديل"
                maxLines={1}
                truncate="END"
                style={{
                  fontFamily: FONT_FAMILIES.ui.regular,
                  fontSize: m.hintFontSize,
                  color: accent,
                  backgroundColor: cardBg,
                  borderColor: border,
                  borderWidth: 1,
                  borderRadius: 6,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  textAlign: 'right',
                }}
              />
            </FlexWidget>
          ) : null}
        </FlexWidget>
      ) : (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: MEMORIZE_URI }}
          style={{
            flex: 1,
            width: 'match_parent',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <TextWidget
            text={snapshot.emptyText}
            style={{
              width: 'match_parent',
              fontFamily: FONT_FAMILIES.ui.regular,
              fontSize: m.titleFontSize,
              color: mutedFg,
              textAlign: 'center',
            }}
          />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

export function renderMemorizeWidget(
  snapshot: MemorizeWidgetSnapshot,
  options?: {
    selectedVerseId?: string;
    widgetInfo?: WidgetInfo;
    showTapHint?: boolean;
  },
): WidgetRepresentation {
  const appearance = readWidgetAppearance();
  const showTapHint =
    options?.showTapHint ?? !readWidgetTapHintSeen('memorize');
  return {
    light: (
      <MemorizeWidget
        {...snapshot}
        colorScheme="light"
        selectedVerseId={options?.selectedVerseId}
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
        showTapHint={showTapHint}
      />
    ),
    dark: (
      <MemorizeWidget
        {...snapshot}
        colorScheme="dark"
        selectedVerseId={options?.selectedVerseId}
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
        showTapHint={showTapHint}
      />
    ),
  };
}
