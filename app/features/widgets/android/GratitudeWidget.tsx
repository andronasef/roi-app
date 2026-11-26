import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { FONT_FAMILIES } from '../../../constants/theme';
import type { GratitudeWidgetSnapshot } from '../snapshot';

export interface GratitudeWidgetProps extends GratitudeWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  widgetInfo?: WidgetInfo;
}

const GRATITUDE_URI = `${SCHEME}://gratitude?from=widget`;

export function GratitudeWidget({
  colorScheme = 'light',
  widgetInfo,
  ...snapshot
}: GratitudeWidgetProps) {
  const isDark = colorScheme === 'dark';
  const bg = isDark ? '#1D1A16' : '#FAF5EB';
  const cardBg = isDark ? '#28241F' : '#F3ECDD';
  const fg = isDark ? '#ECE5D4' : '#2C2721';
  const mutedFg = isDark ? '#A69E90' : '#6B6358';
  const accent = isDark ? '#C2B26B' : '#8B7B3C';

  const height = widgetInfo?.height ?? 160;
  const maxLines = height >= 220 ? 7 : height >= 140 ? 4 : 3;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: GRATITUDE_URI }}
      accessibilityLabel="دفتر الشكر"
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
        clickActionData={{ uri: GRATITUDE_URI }}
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
            text={snapshot.statusLabel}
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
          text="دفتر الشكر"
          style={{
            fontFamily: FONT_FAMILIES.ui.regular,
            fontSize: 14,
            fontWeight: 'bold',
            color: fg,
            textAlign: 'right',
          }}
        />
      </FlexWidget>

      {snapshot.line ? (
        <FlexWidget
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text={snapshot.line}
            maxLines={maxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: FONT_FAMILIES.ui.regular,
              fontSize: height >= 140 ? 16 : 14,
              color: fg,
              textAlign: 'right',
            }}
          />
        </FlexWidget>
      ) : (
        <FlexWidget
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

export function renderGratitudeWidget(
  snapshot: GratitudeWidgetSnapshot,
  options?: { widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  return {
    light: (
      <GratitudeWidget
        {...snapshot}
        colorScheme="light"
        widgetInfo={options?.widgetInfo}
      />
    ),
    dark: (
      <GratitudeWidget
        {...snapshot}
        colorScheme="dark"
        widgetInfo={options?.widgetInfo}
      />
    ),
  };
}
