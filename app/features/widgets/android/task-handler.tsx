import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { DB_NAME, SETTINGS_KEYS } from '../../../constants/app';
import type { SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import { buildWidgetSnapshots, type LeyaanaWidgetSnapshot } from '../snapshot';
import { markWidgetTapHintSeen } from '../theme';
import { renderGratitudeWidget } from './GratitudeWidget';
import { renderIntercessionWidget } from './IntercessionWidget';
import { type LeyaanaPeriod, renderLeyaanaWidget } from './LeyaanaWidget';
import { renderMemorizeWidget } from './MemorizeWidget';
import { renderReadingPlanWidget } from './ReadingPlanWidget';
import { SpikeWidget } from './SpikeWidget';

const KNOWN_WIDGET_NAMES = new Set([
  'RoiSpike',
  'LeyaanaWidget',
  'MemorizeWidget',
  'IntercessionWidget',
  'GratitudeWidget',
  'ReadingPlanWidget',
]);

const KNOWN_CLICK_ACTIONS = new Set(['CYCLE_LEYAANA', 'CYCLE_MEMORIZE']);

const LEYAANA_CYCLE_ORDER: readonly LeyaanaPeriod[] = [
  'daily',
  'weekly',
  'monthly',
  'name',
  'blessing',
];

function nextLeyaanaPeriod(
  snapshot: LeyaanaWidgetSnapshot,
  current?: unknown,
): LeyaanaPeriod | undefined {
  const available = LEYAANA_CYCLE_ORDER.filter((period) => snapshot[period] !== null);
  if (available.length === 0) {
    return undefined;
  }
  if (typeof current === 'string') {
    const idx = available.indexOf(current as LeyaanaPeriod);
    if (idx >= 0) {
      return available[(idx + 1) % available.length];
    }
  }
  return available[0];
}

function nextMemorizeVerseId(
  verses: readonly { id: string }[],
  current?: unknown,
): string | undefined {
  if (verses.length === 0) {
    return undefined;
  }
  const currentId = typeof current === 'string' ? current : '';
  const candidates =
    verses.length > 1 ? verses.filter((v) => v.id !== currentId) : verses;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  return pick?.id ?? verses[0]?.id;
}

async function readSpikeCount(sqlite: SQLiteDatabase): Promise<number> {
  try {
    const row = await sqlite.getFirstAsync<{ value: string }>(
      'SELECT value FROM settings WHERE id = ? AND deleted_at IS NULL',
      SETTINGS_KEYS.SPIKE_WIDGET,
    );
    if (!row) {
      return 0;
    }
    const parsed = Number.parseInt(row.value, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * Headless Android widget handler reading roi.db on render and body-tap cycle events (T-06-10).
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const { widgetInfo, widgetAction, clickAction, clickActionData, renderWidget } =
    props;

  if (!KNOWN_WIDGET_NAMES.has(widgetInfo.widgetName)) {
    return;
  }

  if (
    widgetAction === 'WIDGET_CLICK' &&
    (!clickAction || !KNOWN_CLICK_ACTIONS.has(clickAction))
  ) {
    return;
  }

  if (
    widgetAction !== 'WIDGET_ADDED' &&
    widgetAction !== 'WIDGET_UPDATE' &&
    widgetAction !== 'WIDGET_RESIZED' &&
    widgetAction !== 'WIDGET_CLICK'
  ) {
    return;
  }

  let sqlite: SQLiteDatabase | null = null;
  try {
    sqlite = openDatabaseSync(DB_NAME, { useNewConnection: true });

    if (widgetInfo.widgetName === 'RoiSpike') {
      const count = await readSpikeCount(sqlite);
      renderWidget(<SpikeWidget count={count} />);
      return;
    }

    const db = drizzle(sqlite, { schema }) as unknown as SyncDatabase;
    const snapshots = await buildWidgetSnapshots(db);

    switch (widgetInfo.widgetName) {
      case 'LeyaanaWidget': {
        const isCycleClick =
          widgetAction === 'WIDGET_CLICK' && clickAction === 'CYCLE_LEYAANA';
        if (isCycleClick) {
          markWidgetTapHintSeen('leyaana');
        }
        const activePeriod = isCycleClick
          ? nextLeyaanaPeriod(snapshots.leyaana, clickActionData?.period)
          : undefined;
        renderWidget(
          renderLeyaanaWidget(snapshots.leyaana, { activePeriod, widgetInfo }),
        );
        break;
      }
      case 'MemorizeWidget': {
        const isCycleClick =
          widgetAction === 'WIDGET_CLICK' && clickAction === 'CYCLE_MEMORIZE';
        if (isCycleClick) {
          markWidgetTapHintSeen('memorize');
        }
        const selectedVerseId = isCycleClick
          ? nextMemorizeVerseId(
              snapshots.memorize.verses,
              clickActionData?.verseId,
            )
          : undefined;
        renderWidget(
          renderMemorizeWidget(snapshots.memorize, {
            selectedVerseId,
            widgetInfo,
          }),
        );
        break;
      }
      case 'IntercessionWidget': {
        renderWidget(
          renderIntercessionWidget(snapshots.intercession, { widgetInfo }),
        );
        break;
      }
      case 'GratitudeWidget': {
        renderWidget(renderGratitudeWidget(snapshots.gratitude, { widgetInfo }));
        break;
      }
      case 'ReadingPlanWidget': {
        renderWidget(renderReadingPlanWidget(snapshots.readingPlan, { widgetInfo }));
        break;
      }
      default:
        break;
    }
  } catch {
    // Widget task handler must never throw uncaught in headless background execution.
  } finally {
    if (sqlite) {
      await sqlite.closeAsync().catch(() => {});
    }
  }
}
