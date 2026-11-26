import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import type { SyncDatabase } from '../db/events';
import { runDriveSync } from './drive-sync';

export const DRIVE_SYNC_TASK = 'roi-drive-daily-sync';

/** Minimum interval in MINUTES (expo-background-task); the OS decides the real timing. */
const DAILY_INTERVAL_MINUTES = 24 * 60;

// Must be defined at module scope so the task is known on headless launches.
// Best-effort (SYNC-06): auth/network failures are swallowed; foreground sync is the safety net.
TaskManager.defineTask(DRIVE_SYNC_TASK, async () => {
  try {
    const { db } = await import('../db/client');
    // `runDriveSync` returns `needs_restore_preview` instead of writing on an uninitialized
    // device, so a headless run can never overwrite a remote backup.
    await runDriveSync(db as unknown as SyncDatabase);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Register the daily best-effort Drive sync. Safe to call on every launch. */
export async function registerDailyDriveSyncTask(): Promise<void> {
  try {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) {
      return;
    }
    await BackgroundTask.registerTaskAsync(DRIVE_SYNC_TASK, {
      minimumInterval: DAILY_INTERVAL_MINUTES,
    });
  } catch {
    // Best-effort; ignore registration failures.
  }
}

/** Remove the daily Drive sync (e.g. when the user disconnects Google). */
export async function unregisterDailyDriveSyncTask(): Promise<void> {
  try {
    await BackgroundTask.unregisterTaskAsync(DRIVE_SYNC_TASK);
  } catch {
    // Not registered; nothing to do.
  }
}
