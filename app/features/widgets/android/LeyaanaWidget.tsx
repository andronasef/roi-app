import { FlexWidget, TextWidget, type WidgetInfo, type WidgetRepresentation } from 'react-native-android-widget';

import { SCHEME } from '../../../constants/app';
import { appFonts } from '../../../constants/theme';
import { isRtlUi } from '../../../lib/i18n/language';
import type { LeyaanaPeriodKey, LeyaanaWidgetSnapshot } from '../snapshot';
import {
  computeWidgetMetrics,
  readWidgetAppearance,
  readWidgetTapHintSeen,
  resolveWidgetPalette,
  type WidgetAppearance,
} from '../theme';

export type LeyaanaPeriod = LeyaanaPeriodKey;

export interface LeyaanaWidgetProps extends LeyaanaWidgetSnapshot {
  colorScheme?: 'light' | 'dark';
  activePeriod?: LeyaanaPeriod;
  widgetInfo?: WidgetInfo;
  appearance?: WidgetAppearance;
  showTapHint?: boolean;
}

const LEYAANA_URI = `${SCHEME}://leyaana?from=widget`;

export function resolveLeyaanaActiveVerse(
  props: LeyaanaWidgetSnapshot,
  activePeriod?: LeyaanaPeriod,
) {
  if (activePeriod && props[activePeriod]) {
    return props[activePeriod];
  }
  return (
    props.daily ?? props.weekly ?? props.monthly ?? props.name ?? props.blessing
  );
}

export function LeyaanaWidget({
  colorScheme = 'light',
  activePeriod,
  widgetInfo,
  appearance,
  showTapHint = false,
  ...snapshot
}: LeyaanaWidgetProps) {
  const resolvedAppearance = appearance ?? readWidgetAppearance();
  const { bg, cardBg, fg, mutedFg, accent, border } = resolveWidgetPalette(
    resolvedAppearance,
    colorScheme,
  );
  const m = computeWidgetMetrics(widgetInfo);

  const activeVerse = resolveLeyaanaActiveVerse(snapshot, activePeriod);
  const availablePeriods = (['daily', 'weekly', 'monthly', 'name', 'blessing'] as const).filter(
    (p) => snapshot[p] !== null,
  ).length;
  const shouldShowHint = showTapHint && activeVerse !== null && availablePeriods > 1;
  // The ↗ header opens the item on screen right now (verse, name or blessing).
  const openUri = activeVerse?.url ?? LEYAANA_URI;
  const hintText = m.compact ? snapshot.tapHintShort : snapshot.tapHint;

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
        clickActionData={{ uri: openUri }}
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
          {activeVerse ? (
            <TextWidget
              text={activeVerse.label}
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
          ) : null}
          {rtl ? null : arrow}
        </FlexWidget>
        {rtl ? titleText : null}
      </FlexWidget>

      {activeVerse ? (
        <FlexWidget
          clickAction="CYCLE_LEYAANA"
          clickActionData={{ period: activeVerse.period }}
          style={{
            flex: 1,
            width: 'match_parent',
            flexDirection: 'column',
            justifyContent: m.expanded ? 'flex-start' : 'center',
            paddingTop: m.expanded ? 12 : 0,
          }}
        >
          <TextWidget
            text={activeVerse.text}
            maxLines={shouldShowHint ? Math.max(2, m.maxLines - 1) : m.maxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: resolvedAppearance.scriptureFontFamily,
              fontSize: m.verseFontSize,
              color: fg,
              textAlign,
              marginBottom: 4,
            }}
          />
          <TextWidget
            text={activeVerse.ref}
            maxLines={1}
            truncate="END"
            style={{
              width: 'match_parent',
              fontFamily: appFonts().ui.regular,
              fontSize: m.refFontSize,
              color: mutedFg,
              textAlign,
            }}
          />
          {shouldShowHint ? (
            <FlexWidget
              style={{
                width: 'match_parent',
                alignItems: rtl ? 'flex-end' : 'flex-start',
                marginTop: m.compact ? 4 : 6,
              }}
            >
              <TextWidget
                text={hintText}
                maxLines={1}
                truncate="END"
                style={{
                  fontFamily: appFonts().ui.regular,
                  fontSize: m.hintFontSize,
                  color: accent,
                  backgroundColor: cardBg,
                  borderColor: border,
                  borderWidth: 1,
                  borderRadius: 6,
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  textAlign,
                }}
              />
            </FlexWidget>
          ) : null}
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

export function renderLeyaanaWidget(
  snapshot: LeyaanaWidgetSnapshot,
  options?: {
    activePeriod?: LeyaanaPeriod;
    widgetInfo?: WidgetInfo;
    showTapHint?: boolean;
  },
): WidgetRepresentation {
  const appearance = readWidgetAppearance();
  const showTapHint =
    options?.showTapHint ?? !readWidgetTapHintSeen('leyaana');
  return {
    light: (
      <LeyaanaWidget
        {...snapshot}
        colorScheme="light"
        activePeriod={options?.activePeriod}
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
        showTapHint={showTapHint}
      />
    ),
    dark: (
      <LeyaanaWidget
        {...snapshot}
        colorScheme="dark"
        activePeriod={options?.activePeriod}
        widgetInfo={options?.widgetInfo}
        appearance={appearance}
        showTapHint={showTapHint}
      />
    ),
  };
}
