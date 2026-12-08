import type { SyncDatabase } from '../db/events';

/** Push a fresh counter snapshot to the Android RoiSpike home-screen widget. */
export async function pushSpikeWidget(count: number): Promise<void> {
  const [{ createElement }, { requestWidgetUpdate }, { SpikeWidget }] =
    await Promise.all([
      import('react'),
      import('react-native-android-widget'),
      import('./android/SpikeWidget'),
    ]);
  await requestWidgetUpdate({
    widgetName: 'RoiSpike',
    renderWidget: () => createElement(SpikeWidget, { count }),
  });
}

/**
 * Push fresh direct-content snapshots to all 5 Android Home-Screen Widgets (WDG-04, D-10, D-11).
 */
export async function pushAllWidgets(db: SyncDatabase): Promise<void> {
  const [
    { buildWidgetSnapshots },
    { requestWidgetUpdate },
    { renderLeyaanaWidget },
    { renderMemorizeWidget },
    { renderIntercessionWidget },
    { renderGratitudeWidget },
    { renderReadingPlanWidget },
  ] = await Promise.all([
    import('./snapshot'),
    import('react-native-android-widget'),
    import('./android/LeyaanaWidget'),
    import('./android/MemorizeWidget'),
    import('./android/IntercessionWidget'),
    import('./android/GratitudeWidget'),
    import('./android/ReadingPlanWidget'),
  ]);
  const snapshots = await buildWidgetSnapshots(db);
  await Promise.all([
    requestWidgetUpdate({
      widgetName: 'LeyaanaWidget',
      renderWidget: (widgetInfo) =>
        renderLeyaanaWidget(snapshots.leyaana, { widgetInfo }),
    }),
    requestWidgetUpdate({
      widgetName: 'MemorizeWidget',
      renderWidget: (widgetInfo) =>
        renderMemorizeWidget(snapshots.memorize, { widgetInfo }),
    }),
    requestWidgetUpdate({
      widgetName: 'IntercessionWidget',
      renderWidget: (widgetInfo) =>
        renderIntercessionWidget(snapshots.intercession, { widgetInfo }),
    }),
    requestWidgetUpdate({
      widgetName: 'GratitudeWidget',
      renderWidget: (widgetInfo) =>
        renderGratitudeWidget(snapshots.gratitude, { widgetInfo }),
    }),
    requestWidgetUpdate({
      widgetName: 'ReadingPlanWidget',
      renderWidget: (widgetInfo) =>
        renderReadingPlanWidget(snapshots.readingPlan, { widgetInfo }),
    }),
  ]);
}
