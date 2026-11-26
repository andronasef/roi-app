import { TORTURE_FIXTURES, toArabicDigits } from '@roi/shared';

import type { SyncDatabase } from '../db/events';
import GratitudeWidget from './ios/GratitudeWidget';
import IntercessionWidget from './ios/IntercessionWidget';
import LeyaanaWidget from './ios/LeyaanaWidget';
import MemorizeWidget from './ios/MemorizeWidget';
import RoiSpike from './ios/RoiSpike';
import { buildWidgetSnapshots } from './snapshot';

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

/**
 * Push fresh direct-content snapshots to all 4 iOS Home-Screen Widgets (WDG-04, D-10, D-11).
 * Never opens roi.db from the WidgetKit extension (T-06-09).
 */
export async function pushAllWidgets(db: SyncDatabase): Promise<void> {
  const snapshots = await buildWidgetSnapshots(db);
  LeyaanaWidget.updateSnapshot(snapshots.leyaana);
  MemorizeWidget.updateSnapshot(snapshots.memorize);
  IntercessionWidget.updateSnapshot(snapshots.intercession);
  GratitudeWidget.updateSnapshot(snapshots.gratitude);
}
