---
phase: 07-drive-backup-teaching-layers-store-release
plan: 03
subsystem: sync-backup
tags:
  - google-drive
  - appdata
  - backup
  - zip
  - background-task
  - restore-preview
dependency-graph:
  requires:
    - 07-02
  provides:
    - listAppDataFiles / downloadAppDataBytes / uploadAppDataFile
    - inspectRemoteDriveBackup / runDriveSync / restoreFromDriveBackup
    - exportZipBackup / pickAndPreviewZipBackup / applyZipBackupImport
    - registerDailyDriveSyncTask
    - RestorePreviewDialog
  affects:
    - settings (AccountSettings wiring in a later plan)
tech-stack:
  added: []
  patterns:
    - "Hand-rolled fetch Drive REST v3 client scoped to spaces=appDataFolder with one 401 refresh retry"
    - "pull -> mergeBackupSnapshots -> push with drive_initial_sync_done empty-device guard"
    - "Dependency-injected stores (auth, voice files, sync state, telemetry) so sync logic is unit-testable"
    - "Pure zip build/parse helpers with strict entry-name allow-list (path traversal rejected before any disk write)"
key-files:
  created:
    - app/features/sync/drive-client.ts
    - app/features/sync/drive-sync.ts
    - app/features/sync/background-sync.ts
    - app/features/sync/zip-backup.ts
    - app/features/sync/RestorePreviewDialog.tsx
    - app/features/sync/__tests__/drive-sync.test.ts
    - app/features/sync/__tests__/zip-backup.test.ts
  modified: []
decisions:
  - "Drive backup is a single gzipped snapshot (roi-backup.json.gz) plus one <recordingId>.m4a per recording (D-01)"
  - "A fresh device that finds a remote backup returns needs_restore_preview and never pushes (SYNC-03 / T-07-03)"
  - "Zip layout is flat: backup.json + <filename>.m4a; any other entry name rejects the whole archive"
  - "Background task swallows all auth/network failures; foreground sync remains the guaranteed path"
metrics:
  tasks: 3
  tests_added: 7
  completed: 2026-11-26
status: complete
actuals:
  tokens: 36000
  tasks: 3
  commits: 3
plan_head_before: 8f476e5e06afe029217510f96e193a497200db32
plan_head_after: de5c6912286db368d759097f668a532a5c687673
commits: 3
---

# Phase 7 Plan 03: Drive Sync, .zip Backup and Restore Preview Summary

Private Drive `drive.appdata` backup (pull, LWW merge, push, separate `.m4a` files), offline `.zip` export/import with strict validation, a best-effort daily background task, and a shared Restore Preview dialog.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Drive appDataFolder client and pull -> merge -> push sync engine (tracer) | b9bdfc9 |
| 2 | .zip export/import and daily background sync | 666f154 |
| 3 | RestorePreviewDialog | de5c691 |

Task 1 started as an uncommitted partial from an interrupted run. It was reviewed against the plan and kept. The only fix was one failing test (it read `Authorization` from a plain object, but the client sends a `Headers` instance).

## Verification

- `bun run test` (repo root): 63 files, 408 tests pass, including `drive-sync`, `zip-backup` and `guards`.
- `bun run typecheck`: clean (root, admin, app).
- Note: scripts live in the root `package.json`, not `app/`.

## Deviations from Plan

**1. [Rule 1 - Bug] Background task interval unit**
- **Found during:** Task 2
- **Issue:** The plan says `minimumInterval: 86400` (seconds). `expo-background-task` takes MINUTES, so 86400 would be about 60 days.
- **Fix:** `DAILY_INTERVAL_MINUTES = 24 * 60` (1440).
- **Files:** `app/features/sync/background-sync.ts`
- **Commit:** 666f154

**2. [Rule 1 - Bug] Test header assertion**
- **Found during:** Task 1 review of the partial run
- **Fix:** read the header via `new Headers(...).get('Authorization')`.
- **Commit:** b9bdfc9

**3. Dialog copy is gender-neutral**
- The plan suggested `uiCopy(key, profile.gender)`. Every string in the Restore Preview contract is gender-neutral, so no `uiCopy` key was added (it would be dead indirection). Source label ("من جوجل درايف" / "من ملف .zip") is prefixed to the subtitle line.

**4. Small export**
- `defaultVoiceStore` in `drive-sync.ts` is now exported so `zip-backup.ts` reuses the same `memorize_voices/` access instead of duplicating it.

## Threat model

- T-07-03: guard returns `needs_restore_preview` before any push when a remote backup exists and `drive_initial_sync_done` is false (tested).
- T-07-04: `backupSnapshotV1Schema.safeParse` plus `/^[a-zA-Z0-9_-]+\.m4a$/` allow-list on every entry, and only audio referenced by the merged snapshot is written (tested for `../`, nested paths, wrong extension).
- T-07-05: requests are only to `googleapis.com` with `spaces=appDataFolder` or `parents:['appDataFolder']`. Tokens and content are never logged.
- No new threat surface flags.

## Known Stubs

None in this plan's files. Note for follow-up plans (not stubs): nothing calls these APIs yet. `registerDailyDriveSyncTask`, foreground `runDriveSync`, the Settings buttons, and `RestorePreviewDialog` still need wiring (the `background-sync.ts` module must be imported at app root so `TaskManager.defineTask` runs at module scope). The plan's `files_modified` did not include UI wiring; the UI-SPEC assigns it to `AccountSettings`.

## Not covered by unit tests

`exportZipBackup`, `pickAndPreviewZipBackup`, `background-sync.ts` and `defaultVoiceStore` touch native modules (file system, sharing, document picker, task manager) and are covered by typecheck only. They need a device check, and the iOS/Android background-auth spike remains open (see STACK notes).

## Self-Check: PASSED

- Files exist: drive-client.ts, drive-sync.ts, background-sync.ts, zip-backup.ts, RestorePreviewDialog.tsx, both test files.
- Commits b9bdfc9, 666f154 and de5c691 are on `main`.
