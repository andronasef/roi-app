import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { appFonts } from '../../../constants/theme';
import { isRtlUi } from '../../../lib/i18n/language';
import type { ReadingPlanWidgetSnapshot } from '../snapshot';
import {
  computeWidgetMetrics,
  readWidgetAppearance,
  resolveWidgetPalette,
  type WidgetAppearance,
} from '../theme';

export interface ReadingPlanWidgetProps extends ReadingPlanWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  widgetInfo?: WidgetInfo;
  appearance?: WidgetAppearance;
}

// Fallback only: the snapshot carries the deep link built in links.ts.
const READING_PLAN_URI = `${SCHEME}://reading-plan?from=widget`;

export function ReadingPlanWidget({
  colorScheme = 'light',
  widgetInfo,
  appearance,
  ...snapshot
}: ReadingPlanWidgetProps) {
  const resolvedAppearance = appearance ?? readWidgetAppearance();
  const { bg, cardBg, fg, mutedFg, accent, border } = resolveWidgetPalette(
    resolvedAppearance,
    colorScheme,
  );
  const m = computeWidgetMetrics(widgetInfo);
  const uri = snapshot.url || READING_PLAN_URI;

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
  const badge = snapshot.hasPlan ? (
    <TextWidget
      text={snapshot.badgeLabel}
      maxLines={1}
      truncate="END"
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
  ) : null;

  // Progress bar: two weighted cells (filled / rest). Widgets don't mirror rows,
  // so the filled part goes first on the reading side.
  const filled = Math.round(Math.max(0, Math.min(1, snapshot.progress)) * 1000);
  const fill = filled > 0 ? (
    <FlexWidget style={{ flex: filled, height: 6, backgroundColor: accent, borderRadius: 3 }} />
  ) : null;
  const rest = filled < 1000 ? (
    <FlexWidget style={{ flex: 1000 - filled, height: 6 }} />
  ) : null;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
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
        clickActionData={{ uri }}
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
          {m.compact ? null : badge}
          {rtl ? null : arrow}
        </FlexWidget>
        {rtl ? titleText : null}
      </FlexWidget>

      {snapshot.hasPlan ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri }}
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
            <TextWidget
              text={m.compact ? snapshot.badgeLabel : snapshot.planTitle}
              maxLines={1}
              truncate="END"
              style={{
                width: 'match_parent',
                fontFamily: appFonts().ui.regular,
                fontSize: m.refFontSize,
                color: m.compact ? accent : mutedFg,
                textAlign,
              }}
            />
            {snapshot.line ? (
              <TextWidget
                text={snapshot.line}
                maxLines={Math.max(1, m.maxLines - 2)}
                truncate="END"
                style={{
                  width: 'match_parent',
                  marginTop: 4,
                  fontFamily: appFonts().ui.regular,
                  fontSize: m.prayerFontSize + 1,
                  fontWeight: 'bold',
                  color: snapshot.doneToday ? mutedFg : fg,
                  textAlign,
                }}
              />
            ) : null}
          </FlexWidget>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
            <FlexWidget
              style={{
                width: 'match_parent',
                height: 6,
                flexDirection: 'row',
                backgroundColor: border,
                borderRadius: 3,
              }}
            >
              {rtl ? rest : fill}
              {rtl ? fill : rest}
            </FlexWidget>
            <TextWidget
              text={snapshot.progressLabel}
              maxLines={1}
              style={{
                width: 'match_parent',
                marginTop: 4,
                fontFamily: appFonts().ui.regular,
                fontSize: m.hintFontSize,
                color: mutedFg,
                textAlign,
              }}
            />
          </FlexWidget>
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

export function renderReadingPlanWidget(
  snapshot: ReadingPlanWidgetSnapshot,
  options?: { widgetInfo?: WidgetInfo },
): WidgetRepresentation {
  const appearance = readWidgetAppearance();
  return {
    light: (
      <ReadingPlanWidget
        {...snapshot}
        colorScheme="light"
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
      />
    ),
    dark: (
      <ReadingPlanWidget
        {...snapshot}
        colorScheme="dark"
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
      />
    ),
  };
}
