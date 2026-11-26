import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { FONT_FAMILIES } from '../../../constants/theme';
import type { MemorizeWidgetSnapshot } from '../snapshot';

export interface MemorizeWidgetProps extends MemorizeWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  selectedVerseId?: string;
  widgetInfo?: WidgetInfo;
}

const MEMORIZE_URI = `${SCHEME}://memorize?from=widget`;

export function MemorizeWidget({
  colorScheme = 'light',
  selectedVerseId,
  widgetInfo,
  ...snapshot
}: MemorizeWidgetProps) {
  const isDark = colorScheme === 'dark';
  const bg = isDark ? '#1D1A16' : '#FAF5EB';
  const cardBg = isDark ? '#28241F' : '#F3ECDD';
  const fg = isDark ? '#ECE5D4' : '#2C2721';
  const mutedFg = isDark ? '#A69E90' : '#6B6358';
  const accent = isDark ? '#C2B26B' : '#8B7B3C';

  const verse =
    (selectedVerseId
      ? snapshot.verses.find((item) => item.id === selectedVerseId)
      : undefined) ??
    snapshot.verses[0] ??
    null;

  const height = widgetInfo?.height ?? 160;
  const maxLines = height >= 220 ? 7 : height >= 140 ? 4 : 3;

  return (
    <FlexWidget
      accessibilityLabel="حفظ الآيات"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: bg,
        borderRadius: 16,
        padding: 14,
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: MEMORIZE_URI }}
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <TextWidget
            text="↗"
            style={{
              fontFamily: FONT_FAMILIES.ui.regular,
              fontSize: 13,
              color: accent,
              marginRight: 6,
            }}
          />
          <TextWidget
            text={snapshot.dueLabel}
            style={{
              fontFamily: FONT_FAMILIES.ui.regular,
              fontSize: 11,
              fontWeight: 'bold',
              color: accent,
              backgroundColor: cardBg,
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          />
        </FlexWidget>
        <TextWidget
          text="حفظ الآيات"
          style={{
            fontFamily: FONT_FAMILIES.ui.regular,
            fontSize: 14,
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
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text={verse.text}
            maxLines={maxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: FONT_FAMILIES.scripture.amiri.regular,
              fontSize: height >= 140 ? 16 : 14,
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
                fontSize: 12,
                color: mutedFg,
                textAlign: 'right',
              }}
            />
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
              fontSize: 14,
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
  options?: { selectedVerseId?: string; widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  return {
    light: (
      <MemorizeWidget
        {...snapshot}
        colorScheme="light"
        selectedVerseId={options?.selectedVerseId}
        widgetInfo={options?.widgetInfo}
      />
    ),
    dark: (
      <MemorizeWidget
        {...snapshot}
        colorScheme="dark"
        selectedVerseId={options?.selectedVerseId}
        widgetInfo={options?.widgetInfo}
      />
    ),
  };
}
