---
phase: 07-drive-backup-teaching-layers-store-release
plan: 06
subsystem: sync-backup-security-settings
tags:
  - google-drive
  - app-lock
  - zip-backup
  - restore-preview
  - settings
dependency-graph:
  requires:
    - 07-03
    - 07-04
  provides:
    - AppLockGate mounted at app root
    - foreground and daily background Drive sync wiring
    - Drive sync, restore and .zip backup UI in AccountSettings
    - post-sign-in remote backup preview (Settings and onboarding)
    - App Lock and Privacy Policy rows in SettingsScreen
  affects:
    - settings
    - onboarding
tech-stack:
  added: []
  patterns:
    - "useRestorePreview hook shared by AccountSettings and OnboardingFlow (Drive restore and .zip import use one dialog flow)"
    - "DriveSyncEffects: silent foreground runDriveSync gated on drive_initial_sync_done"
key-files:
  created:
    - app/features/sync/useRestorePreview.tsx
  modified:
    - app/app/_layout.tsx
    - app/features/settings/AccountSettings.tsx
    - app/features/settings/SettingsScreen.tsx
    - app/features/onboarding/OnboardingFlow.tsx
    - app/features/profile/ui-copy.ts
decisions:
  - "Foreground sync is skipped until drive_initial_sync_done, so an uninitialized device never overwrites a remote backup (SYNC-03)"
  - "A fresh Google connect always inspects the remote backup first; only when none exists is the flag set and the first push run (T-07-09)"
  - "Cancelling or finishing the onboarding restore preview completes onboarding; the flag stays unset on cancel, so manual sync later routes to the preview again"
metrics:
  tasks: 3
  completed: 2026-11-26
status: complete
actuals:
  tokens: 14000
  tasks: 3
  commits: 3
plan_head_before: f00ceb49775540016e74cbd8dd84781673fee933
plan_head_after: 6751aa8c23d6fe8dac4ab96b9639733f9537ff17
commits: 3
---

# Phase 7 Plan 06: Wire Drive Sync, App Lock, Backup UI and Settings Rows Summary

AppLockGate and Drive sync (foreground + daily background) are live at the app root. AccountSettings and onboarding can sync, restore from Drive and import/export `.zip` through a shared Restore Preview flow. Settings gains the App Lock and Privacy Policy rows.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Mount AppLockGate and foreground/background Drive sync in `_layout.tsx` | 60a36b9 |
| 2 | Drive sync, RestorePreviewDialog and .zip export/import in AccountSettings and OnboardingFlow | 5319358 |
| 3 | App Lock row and Privacy Policy link in SettingsScreen | 6751aa8 |

Note: `git rev-list` between `plan_head_before` and HEAD also shows a 07-07 commit (`55dc402`), made in parallel; `commits: 3` counts only this plan's.

## What changed

- `_layout.tsx`: `<AppLockGate>` wraps `<Stack>` inside `ProfileProvider` (Stack stays mounted, so widget deep links resolve and are revealed on unlock). A `DriveSyncEffects` component runs `runDriveSync` on mount and on each `AppState` `active`, only when `drive_initial_sync_done` is true, with a re-entrancy ref and swallowed errors. It also calls `registerDailyDriveSyncTask()`. Importing `background-sync` here also runs `TaskManager.defineTask` at module scope.
- `AccountSettings.tsx`: when connected, shows last sync (or "لسه ما اتعملتش مزامنة"), the privacy note, "مزامنة دلوقتي" (syncing and synced states), and "استعادة من جوجل درايف". `needs_restore_preview` from manual sync opens the preview. A separate `.zip` card (works without Google) has export and import. All actions have ref locks and inline `text-destructive` errors. After a fresh connect it inspects the remote backup and either opens the preview or sets the flag and pushes.
- `OnboardingFlow.tsx`: same post-connect inspection. If a backup exists, the preview opens and onboarding completes when it is closed.
- `useRestorePreview.tsx` (new): one hook owning pending preview, restoring and error state, for both Drive restore and `.zip` import.
- `ui-copy.ts`: four gendered keys from the Copywriting Contract (`drivePrivacyNote`, `driveRemoteEmpty`, `driveSyncError`, `zipInvalidError`).
- `SettingsScreen.tsx`: "قفل التطبيق بالبصمة" row (مفعّل/مقفول, refreshed on focus) to `/settings/security`; "سياسة الخصوصية" row opening `PRIVACY_POLICY_URL` through the existing `runSupportAction`.

## Verification

- `bun run typecheck`: clean (root, admin, app).
- `bun run test` (repo root): 407 of 408 passed on the last full run; `guards.test.ts` 10/10. The one failure was `backend/src/__tests__/hardening.test.ts` timing out at 5s under parallel load (a 07-07 executor was running); it passes alone (3/3). An earlier full run showed 2 failures that did not reproduce. This is not related to this plan.

## Deviations from Plan

**1. [Rule 3 - Blocking/duplication] New shared hook file**
- Plan listed four files. Drive restore and `.zip` import needed the same preview/confirm/error state in two screens, so `app/features/sync/useRestorePreview.tsx` was added instead of duplicating about 60 lines.
- Commit: 5319358

**2. [Rule 2 - Missing critical] Gendered copy keys**
- Plan did not list `ui-copy.ts`; the Copywriting Contract requires male/female variants (PERS-04), so four keys were added (same approach as 07-04).
- Commit: 5319358

**3. Formatting**
- Wrapping the connected branch of AccountSettings in a fragment re-indented the Google dialog block, which inflates that diff. No logic change there.

## Threat model

- T-07-09: both connect paths call `inspectRemoteDriveBackup()` and open the preview before any push; `setDriveInitialSyncDone(true)` is set only when no remote backup exists or after restore.
- T-07-10: `AppLockGate` sits above `<Stack>`; the Stack stays mounted so widget deep links are held behind the lock.
- T-07-SC: no dependencies added.

## Known Stubs

None.

## Open items

- Not unit-tested (UI wiring over native modules): foreground sync, `.zip` share/picker, background task, Drive restore UI. Needs a device check, including the background-auth spike from 07-03.
- Foreground sync on a device that signed in but never completed the first sync/restore does nothing until the user taps "مزامنة دلوقتي" (intentional per SYNC-03).
- Disconnecting Google is not a feature yet, so `unregisterDailyDriveSyncTask` remains unused.

## Self-Check: PASSED

- Files exist: `useRestorePreview.tsx`, `_layout.tsx`, `AccountSettings.tsx`, `SettingsScreen.tsx`, `OnboardingFlow.tsx`.
- Commits 60a36b9, 5319358, 6751aa8 are on `main`.
