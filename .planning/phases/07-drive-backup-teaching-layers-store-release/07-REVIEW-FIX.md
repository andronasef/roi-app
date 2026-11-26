---
phase: 07-drive-backup-teaching-layers-store-release
fixed_at: 2026-11-26T16:05:00+02:00
review_path: .planning/phases/07-drive-backup-teaching-layers-store-release/07-REVIEW.md
iteration: 1
findings_in_scope: 11
fixed: 10
skipped: 1
status: partial
---

# Phase 7: Code Review Fix Report

**Fixed at:** 2026-11-26
**Source review:** `.planning/phases/07-drive-backup-teaching-layers-store-release/07-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 11 (CR-01, WR-01..WR-10)
- Fixed: 10 (WR-07 only partly, see below)
- Skipped: 1 (WR-09, already addressed in the code)

Edits were made in the main checkout, not an isolated worktree. The orchestrator asked for this because the tree holds unrelated uncommitted work and a worktree has no `node_modules` for the tests. Every commit staged only the files named in it. None of the user's pre-existing uncommitted files was committed or reverted.

## Fixed Issues

### CR-01: Restore from Drive overwrites the remote backup using a stale preview snapshot
**Files modified:** `app/features/sync/drive-sync.ts`, `app/features/sync/__tests__/drive-sync.test.ts`
**Commit:** 2b43f0a
**Applied fix:** `restoreFromDriveBackup` now lists Drive and re-downloads the current remote backup at confirm time, then merges and PATCHes that file. The preview is only a fallback if the file has vanished. The restore test mock sequence now includes the extra download.
**Status:** fixed: requires human verification (merge/consistency logic)

### WR-01: Independent sync locks allow concurrent `runDriveSync`
**Files modified:** `app/features/sync/drive-sync.ts`
**Commit:** 6454094
**Applied fix:** `runDriveSync` is now a module-level single-flight wrapper around `doRunDriveSync`, so the foreground effect, Settings, onboarding and the background task share one run. A `findBackupFile` helper picks the newest same-named backup by `modifiedTime`, so devices converge on one file. Merging all duplicates was not done.
**Status:** fixed: requires human verification (concurrency)

### WR-02: A single audio failure aborts the whole sync
**Files modified:** `app/features/sync/drive-sync.ts`
**Commit:** b9fe589
**Applied fix:** The per-recording loops in both `runDriveSync` and `restoreFromDriveBackup` are wrapped in try/catch. A bad recording is skipped and retried on the next sync, and the manifest is always uploaded. `defaultVoiceStore.write` now creates the file when it does not exist, and awaits `file.write`.

### WR-03: App lock re-locks on any `inactive` to `active` transition
**Files modified:** `app/features/security/AppLockGate.tsx`
**Commit:** 36ebc4f
**Applied fix:** A `wasBackgroundedRef` is set on `background` and consumed on `active`. The lock is evaluated only after a real background stay. The reviewer's suggestion to compare against the previous state `'background'` would miss the iOS sequence background, inactive, active, so a flag is used instead.
**Status:** fixed: requires human verification (AppState logic; needs on-device check)

### WR-04: App lock can permanently lock the user out; auth errors are unhandled
**Files modified:** `app/features/security/app-lock.ts`, `app/features/security/AppLockGate.tsx`
**Commit:** 60df90d
**Applied fix:** `verifyBiometricOrPasscode` maps `not_enrolled`, `passcode_not_set` and `not_available` to `reason: 'not_enrolled'`. It catches thrown errors and returns `failed`. `AppLockGate` auto-disables the lock and unlocks when verification reports `not_enrolled`.
**Status:** fixed: requires human verification

### WR-05: Lock does not hide content in the app switcher
**Files modified:** `app/features/security/AppLockGate.tsx`
**Commit:** 1660f8b
**Applied fix:** When the lock is enabled, a neutral full-screen cover is shown on any non-`active` AppState and removed on `active`. This is separate from `locked`, so WR-03 behaviour is kept. Children are wrapped in a view with `importantForAccessibility="no-hide-descendants"` and `accessibilityElementsHidden` while locked. `FLAG_SECURE` via `expo-screen-capture` was not added because it needs a new dependency.
**Status:** fixed: requires human verification (needs on-device check of the app-switcher snapshot)

### WR-06: Plaintext backup archives left in the cache directory
**Files modified:** `app/features/sync/zip-backup.ts`
**Commit:** 6697603
**Applied fix:** The exported zip is deleted in a `finally` after `shareAsync`. The picker's cached copy is deleted after its bytes are read. Both deletions are best-effort.

### WR-07: After restore or sync, profile, reminders and widgets are not refreshed
**Files modified:** `app/features/sync/useRestorePreview.tsx`, `app/features/settings/AccountSettings.tsx`
**Commit:** e3ad384
**Applied fix (partial):** After a successful restore, `refreshProfile()` runs and `pushAllWidgets(db)` is called. `AccountSettings` syncs its name and gender form state when the profile changes. **Not done:** rescheduling OS notifications for restored reminder settings. That needs a reader for every tool's reminder settings and a permission-prompt decision (it would prompt during restore). Left for a follow-up. Foreground syncs that apply remote changes were also not given a refresh.

### WR-08: Stale and contradictory privacy copy around Drive backup
**Files modified:** `app/features/profile/ui-copy.ts`, `app/features/help/help-content.ts`
**Commit:** 842321c
**Applied fix:** `onboarding3GoogleDialogBody` (male and female) no longer says the backup is coming "في التحديث الجاي". It now states that prayers, verses, gratitude lines and recordings are saved to the user's own hidden Drive app folder. The intercession privacy FAQ now mentions the Drive copy when backup is enabled. The existing key was reworded instead of adding a new key, because `profile.test.ts` enumerates the keys.

### WR-10: `drive_initial_sync_done` not reset when (re)connecting
**Files modified:** `app/features/settings/AccountSettings.tsx`, `app/features/onboarding/OnboardingFlow.tsx`
**Commit:** 9d0fb23
**Applied fix:** Both connect flows call `setDriveInitialSyncDone(false)` before inspecting the remote. The early `setDriveInitialSyncDone(true)` is removed, since `runDriveSync` sets it on success. If the remote backup appears between the inspect and the sync, `runDriveSync` returns `needs_restore_preview` and the preview dialog is opened.
**Status:** fixed: requires human verification

## Skipped Issues

### WR-09: SpotlightTour places the scrim and ring with physical `left`/`right` in a forced-RTL app

**File:** `app/features/help/SpotlightTour.tsx:156-201`
**Reason:** Already addressed in the current code, so no change was made. The scrim container sets `direction: 'ltr'` (line 164) with the comment that `measureInWindow()` returns physical x. This stops Yoga from swapping `left` and `right`. It is the fix from commit ef654e9 ("fix RTL spotlight coordinates"). It could not be verified on a device.
**Original issue:** Physical `left`/`right` positioning may be mirrored under `forcesRTL`.

## Verification

Run in the main checkout (not a worktree), using `bun`.

- `bun run typecheck` (root, admin, app): passes after every fix and at the end.
- `bun run test`: 408 passed, 1 failed (409 total). The one failure is `__tests__/guards.test.ts`, "forbids physical-direction utility classes ... in app source", which flags `app/features/help/SpotlightTour.tsx`. It failed the same way before any of my edits. It comes from the `left`/`right` style props that the existing WR-09 fix relies on, not from these changes. It is not in the fix scope.
- Targeted runs of `app/features/sync`, `app/features/security`, `app/features/help` and `app/features/profile` pass. The drive-sync restore test was updated for the new call order.
- Lint (`expo lint`) was not run. `bunx eslint` crashes on the plugin set.
- The AppState, lock, app-switcher and Drive concurrency behaviour (WR-03, WR-04, WR-05, CR-01, WR-01, WR-10) has no automated coverage and was not checked on a device.

## Notes for the orchestrator

- `app/app/_layout.tsx` became modified in the working tree during the run. I did not touch it. It is the user's change and was left unstaged.
- Not in scope (`fix_scope: critical_warning`): IN-01 to IN-07 remain open.
- IN-01 (the daily background task is registered for everyone and has no unregister path) and IN-02 (the zip total-size cap) are worth picking up next.

---

_Fixed: 2026-11-26_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
