import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { appFonts } from '../../../constants/theme';
import { isRtlUi } from '../../../lib/i18n/language';
import type { IntercessionWidgetSnapshot } from '../snapshot';
import {
  computeWidgetMetrics,
  readWidgetAppearance,
  resolveWidgetPalette,
  type WidgetAppearance,
} from '../theme';

export interface IntercessionWidgetProps extends IntercessionWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  widgetInfo?: WidgetInfo;
  appearance?: WidgetAppearance;
}

const INTERCESSION_URI = `${SCHEME}://intercession?from=widget`;

export function IntercessionWidget({
  colorScheme = 'light',
  widgetInfo,
  appearance,
  ...snapshot
}: IntercessionWidgetProps) {
  const resolvedAppearance = appearance ?? readWidgetAppearance();
  const { bg, cardBg, fg, mutedFg, accent } = resolveWidgetPalette(
    resolvedAppearance,
    colorScheme,
  );
  const m = computeWidgetMetrics(widgetInfo);

  const visiblePrayers = snapshot.prayers.slice(0, m.maxVisiblePrayers);
  const { badgeLabel } = snapshot;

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
      clickActionData={{ uri: INTERCESSION_URI }}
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
        clickActionData={{ uri: INTERCESSION_URI }}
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
            text={badgeLabel}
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
            // Each row opens its own prayer; the rest of the widget opens the list.
            <FlexWidget
              key={item.id}
              clickAction="OPEN_URI"
              clickActionData={{ uri: item.url }}
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: rtl ? 'flex-end' : 'flex-start',
                backgroundColor: cardBg,
                borderRadius: 10,
                paddingHorizontal: m.compact ? 6 : 8,
                paddingVertical: m.prayerPaddingV,
                marginBottom: idx < visiblePrayers.length - 1 ? m.prayerGap : 0,
              }}
            >
              {/* Name sits at the start of the row (right in Arabic, left in English). */}
              {!rtl && item.personName ? (
                <TextWidget
                  text={item.personName}
                  maxLines={1}
                  truncate="END"
                  style={{
                    fontFamily: appFonts().ui.regular,
                    fontSize: m.prayerMetaFontSize,
                    fontWeight: 'bold',
                    color: accent,
                    ...(rtl ? { marginLeft: 6 } : { marginRight: 6 }),
                  }}
                />
              ) : null}
              <FlexWidget
                style={{
                  flex: 1,
                  alignItems: rtl ? 'flex-end' : 'flex-start',
                }}
              >
                <TextWidget
                  text={item.body}
                  maxLines={1}
                  truncate="END"
                  style={{
                    width: 'match_parent',
                    fontFamily: appFonts().ui.regular,
                    fontSize: m.prayerFontSize,
                    color: fg,
                    textAlign,
                  }}
                />
              </FlexWidget>
              {rtl && item.personName ? (
                <TextWidget
                  text={item.personName}
                  maxLines={1}
                  truncate="END"
                  style={{
                    fontFamily: appFonts().ui.regular,
                    fontSize: m.prayerMetaFontSize,
                    fontWeight: 'bold',
                    color: accent,
                    ...(rtl ? { marginLeft: 6 } : { marginRight: 6 }),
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

export function renderIntercessionWidget(
  snapshot: IntercessionWidgetSnapshot,
  options?: { widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  const appearance = readWidgetAppearance();
  return {
    light: (
      <IntercessionWidget
        {...snapshot}
        colorScheme="light"
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
      />
    ),
    dark: (
      <IntercessionWidget
        {...snapshot}
        colorScheme="dark"
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
      />
    ),
  };
}
