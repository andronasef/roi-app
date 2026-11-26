---
phase: 07-drive-backup-teaching-layers-store-release
plan: 02
subsystem: sync-foundation
tags: [backup, zod, sqlite, drizzle, expo-sdk-57, mmkv, fflate]
dependency-graph:
  requires:
    - 07-01 (Package Legitimacy Gate)
    - shared/src/merge.ts
    - app/features/db/schema.ts
  provides:
    - BackupSnapshotV1 Zod schema, countBackupItems, mergeBackupSnapshots
    - exportLocalBackupSnapshot, applyMergedBackupSnapshot, listLocalRecordingFiles, countLocalUserRecords
    - Phase 7 SDK 57 dependencies, native plugins, ROUTES, PRIVACY_POLICY_URL, telemetry events, MMKV keys
  affects:
    - 07-03 (Drive sync & .zip export/import)
    - 07-04 (Teaching layers)
    - 07-05 (Biometric App Lock)
tech-stack:
  added:
    - expo-local-authentication@57.0.3
    - expo-background-task@57.0.24
    - expo-task-manager@57.0.24
    - expo-sharing@57.0.27
    - expo-document-picker@57.0.3
    - fflate@0.8.3
  patterns:
    - Pure-TS BackupSnapshotV1 contract in @roi/shared with portable recording filenames
    - Transactional SQLite upsert via Drizzle onConflictDoUpdate + empty-device guard
key-files:
  created:
    - shared/src/backup.ts
    - shared/src/__tests__/backup.test.ts
    - app/features/sync/backup-snapshot.ts
    - app/features/sync/__tests__/backup-snapshot.test.ts
  modified:
    - app/package.json
    - app/app.json
    - app/constants/app.ts
    - app/constants/telemetry.ts
    - app/services/storage.ts
    - shared/src/index.ts
decisions:
  - Nested all 10 syncable tables under `tables` in `BackupSnapshotV1` with `version: 1` and `exportedAt` epoch ms
  - Enforced `/^[a-zA-Z0-9_-]+\.m4a$/` and `..` rejection in both `portableRecordingSchema` and `sanitizeRecordingFilename`
metrics:
  duration: 4m
  completed: "2026-11-26"
status: complete
commits: 3
plan_head_before: 10dd61df7b330d3d39e1f9115dbb14e3df6e3175
plan_head_after: 5286442b8e99ca0bbb39d3a88664de5779cf439f
actuals:
  tokens: 12895
  tasks: 3
  commits: 3
---

# Phase 7 Plan 02: Dependencies, Config & BackupSnapshotV1 Foundation Summary

Installed the approved Expo SDK 57 Phase 7 packages and `fflate`, configured native plugins/routes/MMKV keys, and implemented the shared `BackupSnapshotV1` contract plus transactional SQLite snapshot/merge layer.

## Tasks Completed

| Task | Name | Commit | Key Files |
|------|------|--------|-----------|
| 1 | Install approved Phase 7 packages and configure app.json, constants, telemetry, and MMKV keys | `5a1f828` | `app/package.json`, `app/app.json`, `app/constants/app.ts`, `app/constants/telemetry.ts`, `app/services/storage.ts` |
| 2 | Create `@roi/shared` `BackupSnapshotV1` schema, item counter, and `mergeBackupSnapshots` | `7fe18eb` | `shared/src/backup.ts`, `shared/src/index.ts`, `shared/src/__tests__/backup.test.ts` |
| 3 | Implement mobile SQLite backup-snapshot export and transactional merge | `5286442` | `app/features/sync/backup-snapshot.ts`, `app/features/sync/__tests__/backup-snapshot.test.ts` |

## Verification Results

- `bun run test -- shared/src/__tests__/backup.test.ts app/features/sync/__tests__/backup-snapshot.test.ts app/__tests__/guards.test.ts`: **3 test files passed, 18 tests passed** (`guards.test.ts`: 10/10, `backup.test.ts`: 4/4, `backup-snapshot.test.ts`: 4/4).
- `bun run typecheck`: **passed** (`tsc -p tsconfig.json && tsc -p admin/tsconfig.json && tsc -p app/tsconfig.json`).

## Deviations from Plan

None - plan executed as written. Note: `npx expo install` exited non-zero after installing the 5 Expo packages because `app.config.js` is dynamic and cannot be auto-edited by the CLI, so `app/app.json` was updated manually and `bun add fflate` was run separately.

## Known Stubs

None.

## Self-Check: PASSED

- Verified files exist: `shared/src/backup.ts`, `shared/src/__tests__/backup.test.ts`, `app/features/sync/backup-snapshot.ts`, `app/features/sync/__tests__/backup-snapshot.test.ts`.
- Verified commits in `HEAD`: `5a1f828`, `7fe18eb`, `5286442`.
