import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { FONT_FAMILIES } from '../../../constants/theme';
import type { IntercessionWidgetSnapshot } from '../snapshot';

export interface IntercessionWidgetProps extends IntercessionWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  widgetInfo?: WidgetInfo;
}

const INTERCESSION_URI = `${SCHEME}://intercession?from=widget`;

export function IntercessionWidget({
  colorScheme = 'light',
  widgetInfo,
  ...snapshot
}: IntercessionWidgetProps) {
  const isDark = colorScheme === 'dark';
  const bg = isDark ? '#1D1A16' : '#FAF5EB';
  const cardBg = isDark ? '#28241F' : '#F3ECDD';
  const fg = isDark ? '#ECE5D4' : '#2C2721';
  const mutedFg = isDark ? '#A69E90' : '#6B6358';
  const accent = isDark ? '#C2B26B' : '#8B7B3C';

  const height = widgetInfo?.height ?? 160;
  const width = widgetInfo?.width ?? 240;
  const maxVisible = height >= 240 ? 5 : height >= 160 ? 3 : width >= 200 ? 2 : 1;
  const visiblePrayers = snapshot.prayers.slice(0, maxVisible);
  const badgeLabel =
    snapshot.remainingCount > 0 ? `${snapshot.remainingCountArabic} النهاردة` : 'تم ✓';

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: INTERCESSION_URI }}
      accessibilityLabel="تشفع"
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
        clickActionData={{ uri: INTERCESSION_URI }}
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
            text={badgeLabel}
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
          text="تشفع"
          style={{
            fontFamily: FONT_FAMILIES.ui.regular,
            fontSize: 14,
            fontWeight: 'bold',
            color: fg,
            textAlign: 'right',
          }}
        />
      </FlexWidget>

      {visiblePrayers.length > 0 ? (
        <FlexWidget
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: 'flex-start',
          }}
        >
          {visiblePrayers.map((item, idx) => (
            <FlexWidget
              key={item.id}
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'flex-end',
                backgroundColor: cardBg,
                borderRadius: 10,
                paddingHorizontal: 8,
                paddingVertical: 6,
                marginBottom: idx < visiblePrayers.length - 1 ? 6 : 0,
              }}
            >
              <FlexWidget
                style={{
                  flex: 1,
                  alignItems: 'flex-end',
                }}
              >
                <TextWidget
                  text={item.body}
                  maxLines={1}
                  truncate="END"
                  style={{
                    width: 'match_parent',
                    fontFamily: FONT_FAMILIES.ui.regular,
                    fontSize: 13,
                    color: fg,
                    textAlign: 'right',
                  }}
                />
              </FlexWidget>
              {item.personName ? (
                <TextWidget
                  text={item.personName}
                  maxLines={1}
                  truncate="END"
                  style={{
                    fontFamily: FONT_FAMILIES.ui.regular,
                    fontSize: 12,
                    fontWeight: 'bold',
                    color: accent,
                    marginLeft: 6,
                  }}
                />
              ) : null}
            </FlexWidget>
          ))}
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

export function renderIntercessionWidget(
  snapshot: IntercessionWidgetSnapshot,
  options?: { widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  return {
    light: (
      <IntercessionWidget
        {...snapshot}
        colorScheme="light"
        widgetInfo={options?.widgetInfo}
      />
    ),
    dark: (
      <IntercessionWidget
        {...snapshot}
        colorScheme="dark"
        widgetInfo={options?.widgetInfo}
      />
    ),
  };
}
