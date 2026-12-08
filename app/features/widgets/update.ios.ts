import { TORTURE_FIXTURES, toArabicDigits } from '@roi/shared';

import type { SyncDatabase } from '../db/events';
import GratitudeWidget from './ios/GratitudeWidget';
import IntercessionWidget from './ios/IntercessionWidget';
import LeyaanaWidget from './ios/LeyaanaWidget';
import MemorizeWidget from './ios/MemorizeWidget';
import ReadingPlanWidget from './ios/ReadingPlanWidget';
import RoiSpike from './ios/RoiSpike';
import {
  buildIntercessionWidgetTimeline,
  buildReadingPlanWidgetTimeline,
  buildWidgetSnapshots,
} from './snapshot';
import { readWidgetAppearance, resolveWidgetPalette } from './theme';

const PS23_1 =
  TORTURE_FIXTURES.find((fixture) => fixture.id === 'ps23-1') ??
  TORTURE_FIXTURES[0];

/** Push a fresh verse and Arabic-Indic counter snapshot to the iOS RoiSpike widget. */
export async function pushSpikeWidget(count: number): Promise<void> {
  RoiSpike.updateSnapshot({
    verse: PS23_1.text,
    count: toArabicDigits(count),
  });
}

/** UserDefaults (plist) rejects null, so drop null keys; widget layouts read them as undefined. */
const dropNulls = <T extends object>(o: T): T =>
  JSON.parse(JSON.stringify(o, (_k, v) => (v === null ? undefined : v)));

/**
 * Push fresh direct-content snapshots to all 5 iOS Home-Screen Widgets (WDG-04, D-10, D-11).
 * Never opens roi.db from the WidgetKit extension (T-06-09).
 */
export async function pushAllWidgets(db: SyncDatabase): Promise<void> {
  const snapshots = await buildWidgetSnapshots(db);
  const appearance = readWidgetAppearance();
  const palettes = {
    lightPalette: resolveWidgetPalette(appearance, 'light'),
    darkPalette: resolveWidgetPalette(appearance, 'dark'),
  };
  LeyaanaWidget.updateSnapshot(dropNulls({ ...snapshots.leyaana, ...palettes }));
  MemorizeWidget.updateSnapshot(dropNulls({ ...snapshots.memorize, ...palettes }));
  IntercessionWidget.updateTimeline(
    buildIntercessionWidgetTimeline(db).map(({ date, props }) => ({
      date,
      props: dropNulls({ ...props, ...palettes }),
    })),
  );
  GratitudeWidget.updateSnapshot(dropNulls({ ...snapshots.gratitude, ...palettes }));
  // A timeline so "today" rolls over at midnight without the app running.
  ReadingPlanWidget.updateTimeline(
    buildReadingPlanWidgetTimeline(db).map(({ date, props }) => ({
      date,
      props: dropNulls({ ...props, ...palettes }),
    })),
  );
}
