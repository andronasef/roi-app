import { ArrowDownUp } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import ar from '../../locales/ar.json';
import { db, deviceClock } from '../db/client';
import { PrayerSortDialog } from '../intercession/IntercessionDialogs';
import { PRAYER_SORTS, type PrayerSort } from '../intercession/models';
import {
  getDefaultIntercessionSort,
  setDefaultIntercessionSort,
} from '../intercession/repository';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';

/** تشفع: default prayer sort (kept in sync with the in-tool gear sheet, D-11). */
export function IntercessionSettings() {
  const [defaultSort, setDefaultSort] = useState<PrayerSort>(() =>
    getDefaultIntercessionSort(db),
  );
  const [sortOpen, setSortOpen] = useState(false);

  const handleChangeSort = useCallback((sort: PrayerSort) => {
    setDefaultSort(setDefaultIntercessionSort(db, deviceClock, sort));
  }, []);

  return (
    <SettingsPage
      title="تشفع"
      overlays={
        <PrayerSortDialog
          open={sortOpen}
          onOpenChange={setSortOpen}
          selectedSort={defaultSort}
          onSelectSort={handleChangeSort}
        />
      }
    >
      <SettingsGroup>
        <SettingsRow
          icon={ArrowDownUp}
          label={ar.settingsIntercessionSort}
          value={PRAYER_SORTS.find((o) => o.id === defaultSort)?.label}
          onPress={() => setSortOpen(true)}
        />
      </SettingsGroup>
    </SettingsPage>
  );
}
