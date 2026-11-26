import { createElement } from 'react';
import { requestWidgetUpdate } from 'react-native-android-widget';

import type { SyncDatabase } from '../db/events';
import { renderGratitudeWidget } from './android/GratitudeWidget';
import { renderIntercessionWidget } from './android/IntercessionWidget';
import { renderLeyaanaWidget } from './android/LeyaanaWidget';
import { renderMemorizeWidget } from './android/MemorizeWidget';
import { SpikeWidget } from './android/SpikeWidget';
import { buildWidgetSnapshots } from './snapshot';

/** Push a fresh counter snapshot to the Android RoiSpike home-screen widget. */
export async function pushSpikeWidget(count: number): Promise<void> {
  await requestWidgetUpdate({
    widgetName: 'RoiSpike',
    renderWidget: () => createElement(SpikeWidget, { count }),
  });
}

/**
 * Push fresh direct-content snapshots to all 4 Android Home-Screen Widgets (WDG-04, D-10, D-11).
 */
export async function pushAllWidgets(db: SyncDatabase): Promise<void> {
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
  ]);
}
