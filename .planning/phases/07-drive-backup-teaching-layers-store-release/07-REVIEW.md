---
phase: 07-drive-backup-teaching-layers-store-release
reviewed: 2026-11-26T00:00:00Z
depth: standard
files_reviewed: 42
files_reviewed_list:
  - app/app.json
  - app/app/_layout.tsx
  - app/app/help/[tool].tsx
  - app/app/settings/security.tsx
  - app/components/TabPager.tsx
  - app/components/TeachingEmptyState.tsx
  - app/constants/app.ts
  - app/constants/telemetry.ts
  - app/features/gratitude/GratitudeScreen.tsx
  - app/features/help/SpotlightTour.tsx
  - app/features/help/ToolEmptyState.tsx
  - app/features/help/ToolHelpButton.tsx
  - app/features/help/ToolHelpScreen.tsx
  - app/features/help/ToolTour.tsx
  - app/features/help/__tests__/help-content.test.ts
  - app/features/help/help-content.ts
  - app/features/intercession/IntercessionScreen.tsx
  - app/features/leyaana/LeyaanaScreen.tsx
  - app/features/memorize/MemorizeScreen.tsx
  - app/features/onboarding/OnboardingFlow.tsx
  - app/features/profile/ui-copy.ts
  - app/features/security/AppLockGate.tsx
  - app/features/security/SecuritySettings.tsx
  - app/features/security/__tests__/app-lock.test.ts
  - app/features/security/app-lock.ts
  - app/features/settings/AccountSettings.tsx
  - app/features/settings/SettingsScreen.tsx
  - app/features/sync/RestorePreviewDialog.tsx
  - app/features/sync/__tests__/backup-snapshot.test.ts
  - app/features/sync/__tests__/drive-sync.test.ts
  - app/features/sync/__tests__/zip-backup.test.ts
  - app/features/sync/background-sync.ts
  - app/features/sync/backup-snapshot.ts
  - app/features/sync/drive-client.ts
  - app/features/sync/drive-sync.ts
  - app/features/sync/useRestorePreview.tsx
  - app/features/sync/zip-backup.ts
  - app/package.json
  - app/services/storage.ts
  - shared/src/__tests__/backup.test.ts
  - shared/src/backup.ts
  - shared/src/index.ts
findings:
  critical: 1
  warning: 10
  info: 7
  total: 18
status: issues_found
---

# Phase 7: Code Review Report

**Reviewed:** 2026-11-26
**Depth:** standard
**Files Reviewed:** 42
**Status:** issues_found

## Summary

Reviewed the Drive backup engine (client, sync, snapshot, zip), restore preview flow, app lock, teaching layer (help content, spotlight tour, empty states) and the screen integrations. Where a file also carries unrelated uncommitted edits (`_layout.tsx`, `app.json`), I reviewed its current contents. I also read `shared/src/merge.ts`, `features/google/auth.ts` and `features/memorize/audio.ts` for context.

The merge core is sound. Path-traversal handling for recording filenames and zip entries is solid, and the DB apply runs in a single transaction. The weak points are concurrency and consistency around the single shared `roi-backup.json.gz` file, and gaps in the app-lock behavior. User-facing privacy copy is also stale or contradictory.

No Structural Findings (fallow) block was provided. The necessity pass was not run, so no `necessity:` count is emitted.

AGENTS.md rules check:
- Keyboard and safe area: the screens that were changed (Gratitude, Memorize, Intercession, Settings via `SettingsPage`) comply.
- Push transition: `help/[tool]` and `settings/security` sit under the root Stack, and navigation uses `router.push`.
- TabPager: no new tab-like UI bypasses it.
- Homepage Editor: not applicable, since no new top-level tool was added.

## Critical Issues

### CR-01: Restore from Drive overwrites the remote backup using a stale preview snapshot (data loss)

**File:** `app/features/sync/drive-sync.ts:284-329` (merge at 295, PATCH at 320-329)
**Issue:** `restoreFromDriveBackup` merges `preview.snapshot`, which was downloaded when the dialog opened. It then unconditionally PATCHes `preview.fileId` with that merged result. The user may leave the Restore Preview dialog open for minutes. During that window another device can upload newer rows (a new prayer, gratitude line or review event). Those rows are not in `preview.snapshot`, so the PATCH silently replaces the newer remote file with an older one. Rows that exist only on that other device are lost, and Drive offers no ETag precondition to catch this.

`runDriveSync` has the same read-modify-write race, but over a much narrower window.

**Fix:** At confirm time, re-download the current remote file and merge that instead of the preview. Use the preview only for display and for `fileId`.
```ts
export async function restoreFromDriveBackup(db, preview, deps) {
  const now = deps?.now?.() ?? Date.now();
  // ...
  const files = await listAppDataFiles(deps?.auth, deps?.fetchImpl);
  const remoteFile = files.find((f) => f.name === DRIVE_BACKUP_FILENAME);
  const remoteSnapshot = remoteFile
    ? decompressBackupSnapshot(await downloadAppDataBytes(remoteFile.id, deps?.auth, deps?.fetchImpl))
    : preview.snapshot;
  const localSnapshot = await exportLocalBackupSnapshot(db, now);
  const mergedSnapshot = mergeBackupSnapshots(localSnapshot, remoteSnapshot, now);
  // ... upload with existingFileId: remoteFile?.id ?? preview.fileId
}
```

## Warnings

### WR-01: Independent sync locks allow concurrent `runDriveSync`, creating duplicate backup files and lost updates

**File:** `app/app/_layout.tsx:41,57-80`; `app/features/settings/AccountSettings.tsx:68,159,186`; `app/features/sync/background-sync.ts:19`; `app/features/sync/drive-sync.ts:200-201,256-265`
**Issue:** Four callers invoke `runDriveSync` with unrelated guards. These are the `DriveSyncEffects` `runningRef`, the Settings `driveLockRef`, the connect-flow call, and the headless background task (no guard).
- The connect flow sets `drive_initial_sync_done = true` and then runs a sync. A foreground `AppState` event, which the Google sign-in sheet or activity return triggers, can start `DriveSyncEffects.sync()` in parallel.
- Two runs that both see no remote file each POST a new `roi-backup.json.gz`. Drive allows same-name files, so duplicates are created.
- After that, `files.find(...)` picks whichever duplicate Drive lists first. Different devices and runs then converge on different files and keep overwriting each other.

**Fix:**
- Put a module-level in-flight promise in `drive-sync.ts` so every caller shares one run:
```ts
let inflight: Promise<DriveSyncResult> | null = null;
export function runDriveSync(db, deps) {
  return (inflight ??= doRunDriveSync(db, deps).finally(() => { inflight = null; }));
}
```
- Also pick deterministically among duplicates, for example the newest `modifiedTime`, and merge them all.

### WR-02: A single audio failure aborts the whole sync, so the backup JSON is never uploaded

**File:** `app/features/sync/drive-sync.ts:228-265`
**Issue:** The per-recording loop (upload and download) has no try/catch, and the manifest upload comes after it. Any one failure aborts the run before the manifest upload, so that run backs up no text data (prayers, gratitude, reviews). Failures include a missing local file whose `read` throws, a `voiceStore.write` error, a 5xx on one `.m4a`, or an oversized upload.

`defaultVoiceStore.write` calls `file.write()` without `file.create()` first. `zip-backup.ts:159-160` does call `create()`, so the two call sites are inconsistent. The tests only use a memory voice store, so the real path is untested. If `write` throws for a not-yet-existing file, every restore on a new device that has recordings fails permanently.

**Fix:** Wrap each recording in try/catch, count failures, and always upload the manifest. Create the file in `defaultVoiceStore.write`:
```ts
const file = new File(ensureVoicesDirectory(), filename);
if (!file.exists) file.create();
await file.write(bytes);
```

### WR-03: App lock re-locks during normal use on any `inactive` to `active` transition (stale background timestamp)

**File:** `app/features/security/AppLockGate.tsx:49-70`; `app/features/security/app-lock.ts:45-54`
**Issue:** The `active` handler runs `shouldLockOnForeground(..., getLastBackgroundTimestamp(), now)` on every transition to `active`, not only after a real `background` stay.
- On iOS, pulling down the notification shade or Control Center, an incoming-call banner, or permission dialogs cause `inactive` then `active`.
- With `timeoutSec = 0` this always locks.
- With 60 or 300 it locks as soon as the app has been foregrounded longer than the timeout, because `LAST_BACKGROUND_AT` is never cleared or updated while the app is active. A user who has been active for 10 minutes locks themselves out when the notification shade is pulled.
- On Android, the document picker (zip import), the share sheet (zip export) and Google sign-in all background the host activity. The user is forced to re-authenticate in the middle of those flows, and the awaiting JS promises continue behind the lock.

**Fix:** Track the previous AppState and evaluate only on a `background` to `active` transition. Clear or refresh the timestamp on unlock:
```ts
const prev = useRef(AppState.currentState);
// in handler:
const cameFromBackground = prev.current === 'background';
prev.current = nextState;
if (nextState === 'active' && cameFromBackground && shouldLockOnForeground(...)) { ... }
```

### WR-04: App lock can permanently lock the user out, and authentication errors surface as unhandled rejections

**File:** `app/features/security/app-lock.ts:63-81`; `app/features/security/AppLockGate.tsx:30-47`; `app/features/security/SecuritySettings.tsx:46-49`
**Issue:**
- (a) `verifyBiometricOrPasscode` only returns `not_enrolled` when there is no hardware and no enrollment. On a device with hardware but no biometrics and no passcode, `authenticateAsync` returns `error: 'not_enrolled'` or `'passcode_not_set'`. This maps to `reason: 'failed'`, so `SecuritySettings` shows no explanation and the toggle silently flips back.
- (b) If the user removes the device passcode or biometrics after enabling the lock, every unlock fails and `AppLockGate` stays locked forever. There is no escape hatch short of reinstalling, which destroys all local data when Drive sync is not enabled.
- (c) `unlock()` has `try/finally` but no `catch`. If `hasHardwareAsync`/`authenticateAsync` rejects, it becomes an unhandled promise rejection (`void unlock()`).

**Fix:**
- Map `result.error` in `{'not_enrolled','passcode_not_set','not_available'}` to `reason: 'not_enrolled'`.
- In `AppLockGate`, if unlock returns `not_enrolled`, auto-disable the lock (`setLockEnabled(false); setLocked(false)`) so the user is not trapped.
- Add a `catch` that treats a throw as `failed`.

### WR-05: Lock does not hide content in the app switcher, and sensitive UI flashes on resume

**File:** `app/features/security/AppLockGate.tsx:52-68`
**Issue:** The overlay is only shown after the `active` event, via `setLocked(true)`. When the app moves to the background, the OS takes its snapshot of the unlocked screen, so prayers and names appear in the iOS and Android app switcher. On resume, React renders at least one frame of the underlying content before the state update commits.

For an app whose core claim is privacy of "the most sensitive kind" of data, the lock gives weaker protection than users will assume.

**Fix:**
- For `timeoutSec === 0`, set `locked` as soon as AppState becomes `inactive` or `background`.
- Alternatively, render a neutral privacy cover on every non-`active` state when the lock is enabled.
- Consider Android `FLAG_SECURE` via `expo-screen-capture`.
- Add `importantForAccessibility="no-hide-descendants"` and `accessibilityElementsHidden` on the children wrapper while locked. `accessibilityViewIsModal` is iOS-only, so TalkBack can still read the covered screens.

### WR-06: Plaintext backup archives are left in the cache directory

**File:** `app/features/sync/zip-backup.ts:152-165,182-185`
**Issue:**
- `exportZipBackup` writes the full archive (all prayers, names, gratitude lines and recordings, unencrypted) to `Paths.cache/roi-backup-<date>.zip`. It is only deleted if a later export on the same date happens.
- `pickAndPreviewZipBackup` uses `copyToCacheDirectory: true`, which creates another full copy that is never removed.
- Both files persist until the OS evicts the cache. This contradicts the app's stated privacy posture (no stray copies of personal data).

**Fix:** Delete the exported file after `shareAsync` resolves, in a `finally`. After reading the picked asset, delete `asset.uri` in a `finally`:
```ts
try { await Sharing.shareAsync(...); } finally { try { file.delete(); } catch {} }
```

### WR-07: After restore or sync, profile, reminders and widgets are not refreshed

**File:** `app/features/sync/useRestorePreview.tsx:79-83`; `app/features/settings/AccountSettings.tsx:74-76`; `app/features/onboarding/OnboardingFlow.tsx:219`
**Issue:** `applyMergedBackupSnapshot` can overwrite `USER_PROFILE`, `HOME_TILES`, `GRATITUDE_REMINDER`, `MEMORIZE_SETTINGS` and the other settings rows. After a successful restore, `onClose` only updates `lastSyncAt`.
- `ProfileProvider` state (name and gender used by all copy) is not refreshed, and `AccountSettings` keeps its local `nameInput` and `genderInput`. The user sees stale values until a refocus.
- OS-level notifications are not rescheduled. A restored `gratitude_reminder` shows as enabled in the UI, but nothing is scheduled on the new device, and notification permission may not have been granted.
- Widgets are not pushed. They only refresh on the next foreground event.

**Fix:** In the restore success path, call `refreshProfile()`, re-run the reminder scheduler sync functions, and call `pushAllWidgets(db)`. Do the same after a foreground sync that actually applied remote changes.

### WR-08: Stale and contradictory privacy copy around Drive backup

**File:** `app/features/profile/ui-copy.ts:49-53` (used at `app/features/settings/AccountSettings.tsx:293` and `app/features/onboarding/OnboardingFlow.tsx:618`); `app/features/help/help-content.ts:281-283`
**Issue:**
- `onboarding3GoogleDialogBody` still says the backup will be prepared "في التحديث الجاي" (in the next update). Drive sync now ships in this phase, and the Settings connect dialog reuses this string. Users are told it is not live while the app starts syncing prayers, gratitude and recordings to their Drive. This is a consent and disclosure accuracy problem for a store-release phase.
- The intercession FAQ says "محدش غيرك. كل صلواتك على موبايلك وبس". This contradicts `drivePrivacyNote` and the new Drive upload when the user enables sync.

**Fix:** Add a dedicated `driveConnectDialogBody` copy key stating what is uploaded (prayers, verses, gratitude lines and recordings) to the app's hidden Drive folder in the user's own account. Reword the FAQ to "على موبايلك، وعلى مجلد جوجل درايف الخاص بيك لو فعّلت النسخ الاحتياطي".

### WR-09: SpotlightTour places the scrim and ring with physical `left`/`right` in a forced-RTL app

**File:** `app/features/help/SpotlightTour.tsx:156-201,203-213`
**Issue:** The target rect comes from `measureInWindow`, which is in physical screen coordinates. The scrim cut-out is positioned with `left: spotX`, `left: spotX + spotW` and similar. `TabPager.tsx` shows the project already knows that RN mirrors layout under RTL (it uses `start` and flips transforms). Under `forcesRTL: true`, RN swaps `left` and `right` in style props by default (`I18nManager.doLeftAndRightSwapInRTL`). If so, the highlight ring and side scrims are mirrored horizontally, so a target near the left edge is highlighted on the right. Vertical-only positions are unaffected, and targets centered on screen mask the problem.

I could not run it; verify on-device.

**Fix:** Convert physical coordinates before applying them. For example, if `I18nManager.isRTL`, use `right: windowWidth - (spotX + spotW)` in place of `left: spotX`, or use `start`/`end` consistently. Alternatively, render the cut-out with a single full-window absolutely-positioned `View` using a border-width trick, to avoid directional props.

### WR-10: `drive_initial_sync_done` is not reset when (re)connecting, so the empty-device guard can be bypassed

**File:** `app/features/settings/AccountSettings.tsx:152-165`; `app/features/onboarding/OnboardingFlow.tsx:243-253`
**Issue:** The flag is global and never cleared. If the user signed in earlier (flag `true`), later loses the session (revoked token, signed out via the OS) and reconnects with a different Google account whose remote already contains a backup, the flow shows the preview. If the user dismisses it, the flag is still `true` from the previous account. `DriveSyncEffects` then silently merges local data into the new account's remote file on the next foreground, skipping the restore preview this phase set out to guarantee (T-07-09). The flag also stays `true` if the connect flow's `runDriveSync` fails after `setDriveInitialSyncDone(true)`, which is harmless only because the remote was just checked as empty.

**Fix:** Call `setDriveInitialSyncDone(false)` at the start of every connect flow (Settings and onboarding), and set it to `true` only after the inspect-then-sync or restore succeeds.

## Info

### IN-01: Dead code and a background task registered when it is not needed

**File:** `app/features/sync/backup-snapshot.ts:417-443`; `app/features/sync/background-sync.ts:27-47`; `app/features/profile/ui-copy.ts:92,151,187`
**Issue:**
- `countLocalUserRecords` has no production caller. The SYNC-03 guard is implemented with the flag instead.
- `unregisterDailyDriveSyncTask` is never called. There is no disconnect or sign-out UI in `AccountSettings`, so once connected the user cannot stop the daily task.
- `registerDailyDriveSyncTask` is invoked on every launch (`_layout.tsx:73`) even for users who never connected Drive. The OS wakes the app daily and runs `signInSilently`.
- `leyaanaEmptyFavoritesBody`, `intercessionEmptyBody` and `memorizeEmptyBody` are now unused, because the empty states use `TOOL_HELP_CONTENT`.

**Fix:** Register the task only after a successful connect and unregister on disconnect. Add a "disconnect Drive" action. Delete the unused exports and copy keys.

### IN-02: Zip import has a per-entry size cap but no total or entry-count cap; `File.write` is not awaited

**File:** `app/features/sync/zip-backup.ts:27,66,160`; `app/features/sync/drive-sync.ts:98`
**Issue:**
- `MAX_ENTRY_BYTES` limits one entry to 100 MB, but an archive with many such entries (or one huge `backup.json` parsed with `JSON.parse`) can exhaust memory.
- The project stack notes say `File.write()` becomes async in SDK 58. `file.write(...)` is not awaited here. On SDK 58 `shareAsync` could run before the archive is flushed, and `voiceStore.write` could resolve early.

**Fix:** Sum the `originalSize` values in the `filter` callback and reject above a cap (for example 300 MB total and a maximum entry count). `await file.write(...)` is harmless on SDK 57 and future-proof.

### IN-03: `tourRefs` objects are recreated on every render

**File:** `app/features/gratitude/GratitudeScreen.tsx:90`; `app/features/leyaana/LeyaanaScreen.tsx:423`; `app/features/memorize/MemorizeScreen.tsx:99`; `app/features/intercession/IntercessionScreen.tsx:156`; `app/features/help/SpotlightTour.tsx:62-94`
**Issue:** The object literal is rebuilt each render, so `targetRefs` changes identity. `SpotlightTour`'s measure effect (deps `[visible, currentStep, targetRefs]`) re-runs on every parent re-render while the tour is open.

Off-screen or inactive targets can produce a rectangle with negative `spotW`/`spotH` (`windowWidth - spotX`). Examples are the Leyaana card and star measured while another TabPager page is active, or a list header scrolled out of view.

**Fix:** Wrap in `useMemo(() => ({ ... }), [])` or define via a single stable `useRef`. Clamp `spotW` and `spotH` to at least 0 and fall back to the centered tooltip when the rect is off-screen.

### IN-04: Zip apply failures are reported as an invalid-zip error

**File:** `app/features/sync/useRestorePreview.tsx:83-89`
**Issue:** Any failure while applying a zip (a DB constraint error or a voice-file write error) shows `zipInvalidError`, "not a valid backup file". Errors are swallowed with no `reportError`, so a persistent apply bug is invisible.

**Fix:** Use a distinct apply-failure message and call `reportError` with a non-content error code.

### IN-05: Gratitude empty state shows a misleading CTA once today's line exists

**File:** `app/features/gratitude/GratitudeScreen.tsx:291-297`
**Issue:** `groups.length === 0` is also true for a user who has already written today's line but has no past days. The teaching empty state then says "لسه مفيش سطور شكر" with the CTA "اكتب شكر النهاردة". The previous copy about adding a past day was removed.

**Fix:** Show the teaching empty state only when there is no today text either. Otherwise keep a short "no past days yet" message.

### IN-06: `fflate` is the only caret-ranged dependency

**File:** `app/package.json:53`
**Issue:** Every other runtime dependency in `package.json` is pinned exactly or uses the Expo tilde convention, but `"fflate": "^0.8.3"` floats. This library parses untrusted zip and gzip input, so an unreviewed minor bump matters.

**Fix:** Pin to `0.8.3`.

### IN-07: Backup schema strips unknown fields

**File:** `shared/src/backup.ts:106-121`; `app/features/sync/drive-sync.ts:132-139`
**Issue:** `backupSnapshotV1Schema` uses non-passthrough `z.object`, so unknown columns and tables are dropped on parse. When a newer app version adds a column while keeping `version: 1`, an older device that syncs will re-upload the merged snapshot without that column, silently wiping it from Drive. A hard `version` literal also makes the sync path throw forever on a newer remote.

**Fix:** Decide the forward-compat policy now. Either bump `BACKUP_SCHEMA_VERSION` on any column change and refuse to upload over a higher remote version, or use `.passthrough()` and carry the unknown keys through the merge.

---

_Reviewed: 2026-11-26_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
