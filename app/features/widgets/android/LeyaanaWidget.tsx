import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { FONT_FAMILIES } from '../../../constants/theme';
import type { LeyaanaWidgetSnapshot } from '../snapshot';

export type LeyaanaPeriod = 'daily' | 'weekly' | 'monthly';

export interface LeyaanaWidgetProps extends LeyaanaWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  activePeriod?: LeyaanaPeriod;
  widgetInfo?: WidgetInfo;
}

const LEYAANA_URI = `${SCHEME}://leyaana?from=widget`;

export function resolveLeyaanaActiveVerse(
  props: LeyaanaWidgetSnapshot,
  activePeriod?: LeyaanaPeriod,
) {
  if (activePeriod && props[activePeriod]) {
    return props[activePeriod];
  }
  return props.daily ?? props.weekly ?? props.monthly;
}

export function LeyaanaWidget({
  colorScheme = 'light',
  activePeriod,
  widgetInfo,
  ...snapshot
}: LeyaanaWidgetProps) {
  const isDark = colorScheme === 'dark';
  const bg = isDark ? '#1D1A16' : '#FAF5EB';
  const cardBg = isDark ? '#28241F' : '#F3ECDD';
  const fg = isDark ? '#ECE5D4' : '#2C2721';
  const mutedFg = isDark ? '#A69E90' : '#6B6358';
  const accent = isDark ? '#C2B26B' : '#8B7B3C';

  const activeVerse = resolveLeyaanaActiveVerse(snapshot, activePeriod);
  const height = widgetInfo?.height ?? 160;
  const maxLines = height >= 220 ? 7 : height >= 140 ? 4 : 3;

  return (
    <FlexWidget
      accessibilityLabel="ليا أنا"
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
        clickActionData={{ uri: LEYAANA_URI }}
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
          {activeVerse ? (
            <TextWidget
              text={activeVerse.label}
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
          ) : null}
        </FlexWidget>
        <TextWidget
          text="ليا أنا"
          style={{
            fontFamily: FONT_FAMILIES.ui.regular,
            fontSize: 14,
            fontWeight: 'bold',
            color: fg,
            textAlign: 'right',
          }}
        />
      </FlexWidget>

      {activeVerse ? (
        <FlexWidget
          clickAction="CYCLE_LEYAANA"
          clickActionData={{ period: activeVerse.period }}
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text={activeVerse.text}
            maxLines={maxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: FONT_FAMILIES.scripture.amiri.regular,
              fontSize: height >= 140 ? 16 : 14,
              color: fg,
              textAlign: 'right',
              marginBottom: 4,
            }}
          />
          <TextWidget
            text={activeVerse.ref}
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
        </FlexWidget>
      ) : (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: LEYAANA_URI }}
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

export function renderLeyaanaWidget(
  snapshot: LeyaanaWidgetSnapshot,
  options?: { activePeriod?: LeyaanaPeriod; widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  return {
    light: (
      <LeyaanaWidget
        {...snapshot}
        colorScheme="light"
        activePeriod={options?.activePeriod}
        widgetInfo={options?.widgetInfo}
      />
    ),
    dark: (
      <LeyaanaWidget
        {...snapshot}
        colorScheme="dark"
        activePeriod={options?.activePeriod}
        widgetInfo={options?.widgetInfo}
      />
    ),
  };
}
