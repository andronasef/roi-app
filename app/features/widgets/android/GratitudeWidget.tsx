import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { appFonts } from '../../../constants/theme';
import { isRtlUi } from '../../../lib/i18n/language';
import type { GratitudeWidgetSnapshot } from '../snapshot';
import {
  computeWidgetMetrics,
  readWidgetAppearance,
  resolveWidgetPalette,
  type WidgetAppearance,
} from '../theme';

export interface GratitudeWidgetProps extends GratitudeWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  widgetInfo?: WidgetInfo;
  appearance?: WidgetAppearance;
}

const GRATITUDE_URI = `${SCHEME}://gratitude?from=widget`;

export function GratitudeWidget({
  colorScheme = 'light',
  widgetInfo,
  appearance,
  ...snapshot
}: GratitudeWidgetProps) {
  const resolvedAppearance = appearance ?? readWidgetAppearance();
  const { bg, cardBg, fg, mutedFg, accent } = resolveWidgetPalette(
    resolvedAppearance,
    colorScheme,
  );
  const m = computeWidgetMetrics(widgetInfo);

  const rtl = isRtlUi();
  const textAlign = rtl ? 'right' : 'left';
  const titleText = (
    <TextWidget
      text={snapshot.title}
      style={{
        fontFamily: appFonts().ui.regular,
        fontSize: m.titleFontSize,
        fontWeight: 'bold',
        color: fg,
        textAlign,
      }}
    />
  );
  const arrow = !m.compact ? (
    <TextWidget
      text="↗"
      style={{
        fontFamily: appFonts().ui.regular,
        fontSize: m.titleFontSize - 1,
        color: accent,
        ...(rtl ? { marginRight: 6 } : { marginLeft: 6 }),
      }}
    />
  ) : null;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: GRATITUDE_URI }}
      accessibilityLabel={snapshot.title}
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
        clickActionData={{ uri: GRATITUDE_URI }}
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: m.compact ? 4 : 8,
        }}
      >
        {/* Widgets don't mirror rows: order the children for the language. */}
        {rtl ? null : titleText}
        {/* Fills the space beside the title and pins badge + arrow to the far edge. */}
        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: rtl ? 'flex-start' : 'flex-end',
          }}
        >
          {rtl ? arrow : null}
          <TextWidget
            text={snapshot.statusLabel}
            style={{
              fontFamily: appFonts().ui.regular,
              fontSize: m.badgeFontSize,
              fontWeight: 'bold',
              color: accent,
              backgroundColor: cardBg,
              borderRadius: 8,
              paddingHorizontal: m.compact ? 6 : 8,
              paddingVertical: m.compact ? 2 : 3,
            }}
          />
          {rtl ? null : arrow}
        </FlexWidget>
        {rtl ? titleText : null}
      </FlexWidget>

      {snapshot.line ? (
        <FlexWidget
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: m.expanded ? 'flex-start' : 'center',
            paddingTop: m.expanded ? 12 : 0,
          }}
        >
          <TextWidget
            text={snapshot.line}
            maxLines={m.maxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: appFonts().ui.regular,
              fontSize: m.verseFontSize,
              color: fg,
              textAlign,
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
              fontFamily: appFonts().ui.regular,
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

export function renderGratitudeWidget(
  snapshot: GratitudeWidgetSnapshot,
  options?: { widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  const appearance = readWidgetAppearance();
  return {
    light: (
      <GratitudeWidget
        {...snapshot}
        colorScheme="light"
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
      />
    ),
    dark: (
      <GratitudeWidget
        {...snapshot}
        colorScheme="dark"
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
      />
    ),
  };
}
