---
phase: 06-memorization-daily-loop-widgets
reviewed: 2026-11-26T09:35:00Z
depth: standard
files_reviewed: 37
files_reviewed_list:
  - app/constants/app.ts
  - app/features/db/schema.ts
  - app/features/memorize/models.ts
  - app/features/memorize/repository.ts
  - app/features/memorize/audio.ts
  - app/features/memorize/AddVerseDialog.tsx
  - app/features/memorize/MemorizeScreen.tsx
  - app/features/memorize/PracticeFlowScreen.tsx
  - app/features/memorize/AudioPlaylistScreen.tsx
  - app/app/memorize/index.tsx
  - app/app/memorize/practice.tsx
  - app/app/memorize/playlist.tsx
  - app/features/notifications/ReminderPromptCard.tsx
  - app/features/notifications/scheduler.ts
  - app/features/settings/tool-reminders.ts
  - app/features/settings/SettingsScreen.tsx
  - app/services/storage.ts
  - app/features/profile/ui-copy.ts
  - app/features/profile/repository.ts
  - app/features/home/registry.ts
  - app/features/home/HomeTile.tsx
  - app/features/home/HomeScreen.tsx
  - app/features/intercession/IntercessionScreen.tsx
  - app/features/leyaana/LeyaanaScreen.tsx
  - app/features/widgets/snapshot.ts
  - app/features/widgets/update.ios.ts
  - app/features/widgets/update.ts
  - app/features/widgets/ios/LeyaanaWidget.tsx
  - app/features/widgets/ios/MemorizeWidget.tsx
  - app/features/widgets/ios/IntercessionWidget.tsx
  - app/features/widgets/ios/GratitudeWidget.tsx
  - app/features/widgets/android/LeyaanaWidget.tsx
  - app/features/widgets/android/MemorizeWidget.tsx
  - app/features/widgets/android/IntercessionWidget.tsx
  - app/features/widgets/android/GratitudeWidget.tsx
  - app/features/widgets/android/task-handler.tsx
  - app/app.json
findings:
  critical: 2
  warning: 5
  info: 3
  total: 10
status: fixed_critical_and_warning
fixed_at: 2026-11-26T09:33:00Z
---

# Phase 06: Code Review Report

**Reviewed:** 2026-11-26T09:35:00Z
**Fixed:** 2026-11-26T09:33:00Z (CR-01, CR-02, WR-01..WR-05)
**Depth:** standard
**Files Reviewed:** 37
**Status:** fixed_critical_and_warning (Info items IN-01..IN-03 remain open)

## Summary

Reviewed all 37 source and configuration files created or modified across Phase 06 (`06-01` through `06-07`), covering the **حفظ الآيات** FSRS-7 domain engine and SQLite repository, `expo-audio` recitation recording/playback, opt-in per-tool reminders and settings, Homepage Editor integration with live due-today counts, and iOS/Android home-screen widgets.

Note: `references/necessity-review.md` was not present in the installed `gsd-core` package, so `necessity:` classification is omitted from frontmatter.

Two **Critical** bugs were found:
1. A route parameter mismatch (`verseId` vs `memVerseId`) between `MemorizeScreen` and `PracticeFlowScreen` breaks single-verse practice from verse cards and the overflow menu.
2. An effect dependency loop on `activeIndex` + `player.didJustFinish` in `AudioPlaylistScreen` causes continuous playback to cascade through all remaining tracks when a track finishes.

Five **Warning** issues (an auto-stop race in `useMemorizeRecorder`, missing async error handling in `AddVerseDialog` and `PracticeFlowScreen`, orphaned voice files on verse deletion, pinned-prayer count divergence in `buildIntercessionWidgetSnapshot`, and duplicated `MemorizeSettings` schemas) and three **Info** items were also identified.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Route parameter mismatch (`verseId` vs `memVerseId`) breaks single-verse practice

**File:** `app/features/memorize/MemorizeScreen.tsx:483-487`, `app/features/memorize/MemorizeScreen.tsx:661-664`, `app/features/memorize/PracticeFlowScreen.tsx:159-166`
**Issue:** `MemorizeScreen` navigates to `ROUTES.memorizePractice` with `params: { verseId: item.id }` (on verse card press at line 486 and overflow menu `"تدرّب على الآية"` at line 663). However, `PracticeFlowScreen` reads `useLocalSearchParams<{ memVerseId?: string; initialTab?: string }>()` and checks `params.memVerseId`. Because `params.memVerseId` is always `undefined`, tapping any verse card or `"تدرّب على الآية"` ignores the selected verse and loads the daily due queue instead (or shows `"خلصت مراجعة النهاردة ✓"` when no verses are due today).
**Fix:**
```tsx
// In app/features/memorize/MemorizeScreen.tsx (lines 486 and 663):
router.push({
  pathname: ROUTES.memorizePractice,
  params: { memVerseId: item.id },
});
```

### CR-02: `AudioPlaylistScreen` auto-advance `useEffect` cascades through the playlist

**File:** `app/features/memorize/AudioPlaylistScreen.tsx:101-114`
**Issue:** The auto-advance `useEffect` depends on `[activeIndex, continuous, playTrackAt, player.didJustFinish, tracks.length]`. When track `0` finishes, `player.didJustFinish` is `true`, so `playTrackAt(1, true)` is called. `playTrackAt` calls `setActiveIndex(1)` synchronously before `await player.playUri(...)` resets `player.didJustFinish`. Because `activeIndex` is in the dependency array, React re-runs the `useEffect` on the next render while `player.didJustFinish` is still `true`, scheduling another `setTimeout` that advances to index `2`, `3`, etc.
**Fix:**
```tsx
const prevDidFinishRef = useRef(false);

useEffect(() => {
  const justFinished = player.didJustFinish && !prevDidFinishRef.current;
  prevDidFinishRef.current = player.didJustFinish;
  if (!justFinished || activeIndex === null) {
    return;
  }
  const timer = setTimeout(() => {
    if (continuous && activeIndex + 1 < tracks.length) {
      void playTrackAt(activeIndex + 1, true);
    } else {
      setContinuous(false);
    }
  }, 0);
  return () => clearTimeout(timer);
}, [activeIndex, continuous, playTrackAt, player.didJustFinish, tracks.length]);
```

## Warnings

### WR-01: `useMemorizeRecorder` auto-stop race can invoke `onAutoStop` twice and move the same file twice

**File:** `app/features/memorize/audio.ts:137-158`
**Issue:** `stopRecording` includes `durationSec` and `state.durationMillis` in its `useCallback` dependencies and returns `{ uri: recorder.uri, durationSec }` even when `stoppingRef.current` is already `true`. When `durationSec >= MAX_RECORDING_DURATION_SEC`, any re-render while `recorder.stop()` is awaiting (and `state.isRecording` is still `true`) re-runs the `useEffect` and calls `stopRecording()` again, which resolves with a non-null `uri` and fires `onAutoStopRef.current?.(result)` a second time—causing `saveRecordedClip` (`source.move(dest)`) to run twice on the same temporary file.
**Fix:** Store `state.durationMillis` in a `useRef` so `stopRecording` has stable dependencies (`[recorder]`), and return `{ uri: null, durationSec: 0 }` when `stoppingRef.current` is already `true` so `handleSavedClip` no-ops on duplicate calls.

### WR-02: Missing error handling in `AddVerseDialog` and `PracticeFlowScreen` async save handlers

**File:** `app/features/memorize/AddVerseDialog.tsx:147-196`, `app/features/memorize/PracticeFlowScreen.tsx:283-309`
**Issue:** `handleAddLibraryVerse`, `handleSaveCustomVerse`, and `handleSavedClip` wrap async DB and file-move calls in `try { ... } finally { setSaving(false); }` (or no `try` at all in `handleSavedClip`) without a `catch` block. If `saveRecordedClip` or SQLite throws, it results in an unhandled promise rejection and no user-facing error state.
**Fix:** Add `catch` blocks that surface a calm Arabic error message (e.g., via `setCustomError` in `AddVerseDialog` and `setMicError` in `PracticeFlowScreen`).

### WR-03: Deleting a memorized verse leaves orphaned `.m4a` voice files on disk

**File:** `app/features/memorize/MemorizeScreen.tsx:225-232`
**Issue:** `handleConfirmDelete` calls `deleteMemVerse(db, deviceClock, deleteTarget.id)` without deleting the associated `.m4a` files in `deleteTarget.recordings`, even though `uiCopy('deleteMemVerseBody', ...)` informs the user that `"سجل المراجعة والتسجيلات هيتشالوا كمان"`.
**Fix:** Before or after `deleteMemVerse`, iterate over `deleteTarget.recordings` and call `deleteVoiceClip(rec.uri)` for each safe URI (`isSafeVoiceUri(rec.uri)`).

### WR-04: `buildIntercessionWidgetSnapshot` diverges from `countedPrayers` pinned-prayer logic

**File:** `app/features/widgets/snapshot.ts:198-232`
**Issue:** `HomeScreen.tsx:57-62` and `IntercessionScreen.tsx:155-160` compute `intercessionDueCount` / `remainingToday` using `countedPrayers(activePrayers)` (which filters to pinned prayers when any prayer is pinned). `buildIntercessionWidgetSnapshot` counts all `activePrayers` instead, so the widget's `remainingCount` badge disagrees with the Home tile and Intercession screen when prayers are pinned.
**Fix:** Apply the same pinned-first filter (`const pinned = activePrayers.filter((p) => p.pinnedAt !== null); const counted = pinned.length > 0 ? pinned : activePrayers;`) when computing `unprayedToday` and `remainingCount` in `buildIntercessionWidgetSnapshot`.

### WR-05: Duplicated `MemorizeSettings` Zod schema and SQLite accessors

**File:** `app/features/settings/tool-reminders.ts:12-26,119-142`, `app/features/memorize/models.ts:13-23`, `app/features/memorize/repository.ts:417-470`
**Issue:** Both `memorize/{models,repository}.ts` and `settings/tool-reminders.ts` independently define identical Zod schemas and read/write helpers for `SETTINGS_KEYS.MEMORIZE_SETTINGS`. Updating one without the other risks silent schema drift or validation mismatch.
**Fix:** Consolidate onto a single schema and `getMemorizeSettings` / `saveMemorizeSettings` implementation (e.g., re-exporting from `memorize/repository.ts` in `tool-reminders.ts`).

## Info

### IN-01: Redundant `useEffect` + `useFocusEffect` double-calls `reload()` on mount

**File:** `app/features/memorize/MemorizeScreen.tsx:109-117`
**Issue:** Both `useEffect` and `useFocusEffect` invoke `reload()` on initial mount, running two sets of SQLite + FSRS queries simultaneously.
**Fix:** Remove the `useEffect` (matching `AudioPlaylistScreen` and `PracticeFlowScreen`) or guard with a `focusedOnce` ref as in `HomeScreen.tsx`.

### IN-02: `MemorizeScreen` settings dialog `dailyNewCap` stepper lacks `disabled` and `accessibilityState` at bounds

**File:** `app/features/memorize/MemorizeScreen.tsx:607-625`
**Issue:** Unlike `SettingsScreen.tsx:374-396`, the `-` and `+` buttons for `dailyNewCap` in `MemorizeScreen`'s settings dialog do not pass `disabled={settings.dailyNewCap <= 1}` / `>= 20` or `accessibilityState={{ disabled: ... }}`.
**Fix:** Add `disabled` and `accessibilityState` props matching `SettingsScreen.tsx`.

### IN-03: `updateCustomMemVerse` returns unmodified library row when given a library verse ID

**File:** `app/features/memorize/repository.ts:229-260`
**Issue:** `db.update(memVerses)...where(and(eq(memVerses.id, id), eq(memVerses.source, 'custom'), ...))` updates 0 rows for a `'library'` verse, yet `getMemVerseById(db, id, ...)` still returns the unmodified library row and triggers `pushAllWidgets(db)`.
**Fix:** Check `res.changes > 0` (or verify `source === 'custom'` first) and return `null` when no custom row was updated.

---

_Reviewed: 2026-11-26T09:35:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fix Notes (2026-11-26)

All Critical (`CR-01`, `CR-02`) and Warning (`WR-01`..`WR-05`) findings have been fixed and verified:

- **CR-01 (Fixed):** Updated `MemorizeScreen.tsx` navigation params from `verseId` to `memVerseId` on verse card press and overflow menu `"تدرّب على الآية"`.
- **CR-02 (Fixed):** Added `prevDidFinishRef` edge-triggering to `AudioPlaylistScreen.tsx`'s auto-advance `useEffect` so `player.didJustFinish` advances only once per finished track.
- **WR-01 (Fixed):** Stored `state.durationMillis` in `durationMillisRef` in `app/features/memorize/audio.ts`, stabilized `stopRecording` dependencies to `[recorder]`, returned `{ uri: null, durationSec: 0 }` when `stoppingRef.current` is already `true`, and guarded the auto-stop `useEffect` with `!stoppingRef.current`.
- **WR-02 (Fixed):** Added `catch` blocks with Arabic error feedback (`libraryError` / `customError` in `AddVerseDialog.tsx`, `micError` in `PracticeFlowScreen.tsx`).
- **WR-03 (Fixed):** Updated `handleConfirmDelete` in `MemorizeScreen.tsx` to delete each safe voice clip URI via `deleteVoiceClip` before deleting the verse record.
- **WR-04 (Fixed):** Scoped `buildIntercessionWidgetSnapshot` in `app/features/widgets/snapshot.ts` to pinned active prayers when any prayer is pinned, matching `countedPrayers`.
- **WR-05 (Fixed):** Consolidated `MemorizeToolSettings` / `memorizeToolSettingsSchema` / `DEFAULT_MEMORIZE_TOOL_SETTINGS` / `getMemorizeToolSettings` / `setMemorizeToolSettings` in `app/features/settings/tool-reminders.ts` onto `memorize/models.ts` and `memorize/repository.ts`.

Verification run after all fixes:
- `bun run test -- --project @roi/app --project @roi/shared`: 32 test files, 235 tests passed.
- `bun run typecheck`: passed (`tsc -p tsconfig.json && tsc -p admin/tsconfig.json && tsc -p app/tsconfig.json`).
- `cd app && bun run lint`: passed (`expo lint --max-warnings 0`).
