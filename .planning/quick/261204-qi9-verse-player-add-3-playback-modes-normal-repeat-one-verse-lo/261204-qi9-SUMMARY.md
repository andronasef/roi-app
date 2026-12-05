---
phase: quick-261204-qi9
plan: 01
subsystem: memorize / audio playlist
status: complete
tags: [expo-audio, playback-modes, background-audio, lock-screen, mmkv]
requires: [261204-qi8]
provides:
  - PlaybackMode, autoAdvanceIndex, parsePlaybackMode, onlyWhenFinished (models.ts)
  - getPlaybackMode / setPlaybackMode (storage.ts, key pref.playback_mode)
  - useMemorizePlayer onFinish, stopLockScreen, playUri(uri, metadata?)
  - configureBackgroundPlaybackAudioMode
  - expo-audio 57.0.5 patch with Android lock-screen Stop button
affects: [app/features/memorize/AudioPlaylistScreen.tsx, app/app.json native config]
tech-stack:
  added: []
  patterns:
    - "Finish-event subscription (didJustFinish only) instead of render-derived edge detection"
    - "Lock-screen controls re-activated before every play/resume"
key-files:
  created:
    - patches/expo-audio@57.0.5.patch
  modified:
    - app/features/memorize/models.ts
    - app/features/memorize/__tests__/models.test.ts
    - app/services/storage.ts
    - app/features/memorize/audio.ts
    - app/features/memorize/AudioPlaylistScreen.tsx
    - app/app.json
    - package.json
decisions:
  - "Lock-screen controls are re-activated (setActiveForLockScreen) before every play and resume, replacing the plan's activate-once + updateLockScreenMetadata; required because the patched Android Stop deactivates controls natively without JS knowing"
  - "Auto-advance only runs on didJustFinish (onlyWhenFinished helper, unit-tested), so a lock-screen Stop (pause at 0) never restarts repeat modes"
  - "expo-audio patch registered in patchedDependencies but not applied in the worktree; orchestrator applies after merge"
metrics:
  duration: ~20min
  completed: 2026-12-05
actuals:
  tokens: 5950
  tasks: 3
  commits: 4
plan_head_before: 0dd27de54ef576c05225a10487e458d0e873f2a2
plan_head_after: 9632a25ee6a9f43176dbcef7ef2473fea93c4763
---

# Quick 261204-qi9: Verse player playback modes + background lock-screen playback Summary

Three-mode toggle (تشغيل عادي / تكرار الآية / تكرار الكل) on the playlist player bar, remembered in MMKV, driven by a didJustFinish-only event; the playlist now plays in the background with verse-reference + روعي lock-screen/notification controls, plus an expo-audio patch adding an Android Stop button.

## Tasks

| # | Task | Commit |
|---|------|--------|
| 1 (RED) | Failing tests: autoAdvanceIndex, parsePlaybackMode, onlyWhenFinished | 63b0abb |
| 1 (GREEN) | Mode toggle end to end (models, storage, onFinish, player bar) | dee41cd |
| 2 | Background playback + lock-screen controls, plugin flag true | 42dda98 |
| owner add. | expo-audio 57.0.5 Stop-button patch + patchedDependencies entry | 9632a25 |
| 3 | Device checkpoint: skipped per owner; see Human checks | n/a |

## Verification

- `vitest run` (app project): memorize tests 22/22 pass. Full app suite: 243 pass, 3 fail, all pre-existing or environmental: guards physical-direction (SpotlightTour.tsx), guards tailwind major 3 (the worktree has no `admin/node_modules`), profile gender phrasing.
- `tsc -p app/tsconfig.json --noEmit`: exit 0.
- eslint `--max-warnings 0` on AudioPlaylistScreen.tsx, models.ts, models.test.ts, storage.ts: clean. audio.ts: still 3 errors, all in useMemorizeRecorder (pre-existing); none added.
- `expo config --type introspect`: UIBackgroundModes = fetch, audio, processing. Android permissions include FOREGROUND_SERVICE and FOREGROUND_SERVICE_MEDIA_PLAYBACK. To run this, the gitignored Firebase config files were symlinked in temporarily and removed afterwards.
- Patch: `patch -p1 --dry-run` against installed expo-audio 57.0.5 applies cleanly to both Kotlin files.

## Deviations from Plan

1. **[Owner directive] Lock-screen activation on every play/resume.** The plan activated once and used `updateLockScreenMetadata` for later rows. Now `playUri(uri, metadata)` calls `setActiveForLockScreen(true, metadata)` before every play, and `togglePlayPause` does the same on resume using the last metadata, held in a ref. `updateLockScreenMetadata` is not used. The background audio mode is still configured only once per lock-screen session.
2. **[Owner directive] `onlyWhenFinished` helper in models.ts** with a unit test. It proves a pause at position 0 (what a native Stop looks like to JS) never triggers auto-advance. `onFinish` in audio.ts uses it.
3. **[Owner directive] Added patches/expo-audio@57.0.5.patch** and its `patchedDependencies` entry. Not applied to node_modules.
4. **[Owner directive] Task 3 (device checkpoint) skipped.** Its checks are listed below.
5. **[Rule 1] `verse.ref` is nullable.** The lock-screen title uses `ref ?? undefined`.

## Notes for the orchestrator

- The supplied patch ends with an empty `diff --git a/b/expo-audio.patch` new-file entry. `patch` ignores it. `bun` may create an empty `b/expo-audio.patch` inside the package. This is harmless but worth trimming if bun complains. Per instruction, the patch was copied unchanged.
- Native rebuild needed: the plugin flag and the patch both change native code. Run `npx expo prebuild` per platform (no `--clean`), then `npx expo run:ios` / `npx expo run:android`.
- Re-activating the controls on every play rebuilds the Android media session on each clip. The original plan avoided this to prevent notification churn. Watch Human check 6.

## Human checks

Run on a real iPhone and on Android after the rebuild, from قائمة التسجيلات الصوتية with at least two short recordings:

1. Start a row and lock the phone. Audio keeps playing. The lock screen (iOS) or media notification (Android) shows the verse reference as title and روعي as artist. Play and pause work from there, and the in-app icon matches when you return.
2. **Android: the notification and lock screen show a Stop button** (also in the overflow on Android 13+ and in the legacy notification on 12L and earlier).
3. **Tapping Stop pauses, rewinds to 0 and removes the notification.**
4. **Playing again from the app (row tap, play/pause button, prev/next) brings the notification back.**
5. **Repeat modes don't restart after Stop.** In تكرار الآية and تكرار الكل, tap Stop mid-clip. Playback stays stopped and nothing auto-advances.
6. تكرار الآية with the phone locked: the row repeats at least 5 times. On Android keep it running for more than 3 minutes. It must not stop, and the notification must not flicker badly or vanish between loops (the controls are re-activated on every clip).
7. تكرار الكل with the phone locked: playback wraps from the last row to the first, and the lock-screen title changes with each row.
8. تشغيل عادي with the phone locked: after the last row, playback stops and the lock-screen entry or notification disappears.
9. Leave the screen while playing: audio stops and the lock-screen entry or notification disappears.
10. Reopen the screen, then kill and relaunch the app: the last chosen mode and its caption are restored.
11. Tapping the mode toggle never starts, stops or restarts audio.
12. Android 13+: check whether the media controls still appear when notification permission is denied.
13. The practice screen and the verse-card play button still play normally and still pause when the app goes to the background.
14. iOS: if repeat stalls while locked, fall back to `player.loop` for repeatOne (marked with a ponytail comment in AudioPlaylistScreen.tsx).

## Threat Flags

None beyond the plan's threat model. Lock-screen metadata is limited to the verse reference and the app name (T-qi9-03).

## Self-Check: PASSED

- FOUND: patches/expo-audio@57.0.5.patch and all modified files
- FOUND commits: 63b0abb, dee41cd, 42dda98, 9632a25
