import type { BackupItemCounts } from '@roi/shared';
import { useCallback, useRef, useState, type ReactElement } from 'react';

import { db } from '../db/client';
import type { SyncDatabase } from '../db/events';
import { useProfile } from '../profile/context';
import type { Gender } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { restoreFromDriveBackup, type DriveBackupPreview } from './drive-sync';
import { RestorePreviewDialog } from './RestorePreviewDialog';
import { applyZipBackupImport, type ParsedZipBackup } from './zip-backup';

interface Pending {
  source: 'drive' | 'zip';
  exportedAt: number;
  counts: BackupItemCounts;
  run: () => Promise<unknown>;
}

const EMPTY_COUNTS: BackupItemCounts = {
  verses: 0,
  prayers: 0,
  gratitudeLines: 0,
  recordings: 0,
  readingPlans: 0,
};

/**
 * Shared Restore Preview flow for Drive restore (SYNC-05) and `.zip` import (SET-06):
 * `openDrive` / `openZip` show the preview, confirming runs the non-destructive merge.
 * `onClose` fires after a successful restore or when the dialog is dismissed.
 */
export function useRestorePreview(
  gender: Gender,
  onClose?: () => void,
): {
  openDrive: (preview: DriveBackupPreview) => void;
  openZip: (parsed: ParsedZipBackup) => void;
  dialog: ReactElement;
} {
  const [pending, setPending] = useState<Pending | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lockRef = useRef(false);
  const { refreshProfile } = useProfile();

  const open = useCallback((next: Pending) => {
    setError(null);
    setPending(next);
  }, []);

  const openDrive = useCallback(
    (preview: DriveBackupPreview) =>
      open({
        source: 'drive',
        exportedAt: preview.exportedAt,
        counts: preview.counts,
        run: () =>
          restoreFromDriveBackup(db as unknown as SyncDatabase, preview),
      }),
    [open],
  );

  const openZip = useCallback(
    (parsed: ParsedZipBackup) =>
      open({
        source: 'zip',
        exportedAt: parsed.exportedAt,
        counts: parsed.counts,
        run: () => applyZipBackupImport(db as unknown as SyncDatabase, parsed),
      }),
    [open],
  );

  const confirm = useCallback(async () => {
    if (!pending || lockRef.current) {
      return;
    }
    lockRef.current = true;
    setIsRestoring(true);
    setError(null);
    try {
      await pending.run();
      // A restore can overwrite profile/tiles/settings rows and recordings: refresh what's cached.
      refreshProfile();
      void import('../widgets/update')
        .then((w) => w.pushAllWidgets(db as unknown as SyncDatabase))
        .catch(() => {});
      setPending(null);
      onClose?.();
    } catch {
      setError(
        uiCopy(
          pending.source === 'drive' ? 'driveSyncError' : 'zipInvalidError',
          gender,
        ),
      );
    } finally {
      lockRef.current = false;
      setIsRestoring(false);
    }
  }, [gender, onClose, pending, refreshProfile]);

  const dialog = (
    <RestorePreviewDialog
      open={pending !== null}
      onOpenChange={(next) => {
        if (!next) {
          setPending(null);
          setError(null);
          onClose?.();
        }
      }}
      source={pending?.source ?? 'drive'}
      exportedAt={pending?.exportedAt ?? 0}
      counts={pending?.counts ?? EMPTY_COUNTS}
      isRestoring={isRestoring}
      error={error}
      onConfirm={() => void confirm()}
    />
  );

  return { openDrive, openZip, dialog };
}
