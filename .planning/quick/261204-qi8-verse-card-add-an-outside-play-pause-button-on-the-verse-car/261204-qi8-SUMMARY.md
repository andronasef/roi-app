---
phase: quick-261204-qi8
plan: 01
subsystem: memorize
tags: [memorize, audio, verse-card]
status: complete
commits: 2
plan_head_before: 994f9b00907c9731ad9f4c8a1ca5a424c3c55c20
plan_head_after: 0a76d482c8dd29ed0489fcdb3227fa582d2c0496
key-files:
  modified:
    - app/features/memorize/models.ts
    - app/features/memorize/__tests__/models.test.ts
    - app/features/memorize/MemorizeScreen.tsx
actuals:
  tasks: 2
  commits: 2
---

# Quick 261204-qi8: Verse card play/pause button

Each memorize-list verse card now shows a play/pause button (only when a safe recording exists) that plays the verse's newest recording via one shared `useMemorizePlayer`.

## What changed

- `latestRecording()` in `models.ts`: highest `recordedAt`, ties to the later element, no mutation. 3 new tests (red first, then green).
- `MemorizeScreen.tsx`: single screen-level player, `activeRecordingId` state keyed on recording id, press handler with pause / resume / (re)play-from-start branches, button before the overflow button in the card header (44pt, `bg-primary`, Play/Pause icon, Arabic label with verse ref). Recordings are filtered with `isSafeVoiceUri` before picking the latest (T-qi8-01).
- Audio stops on screen blur/unmount (`useFocusEffect` cleanup, try/catch) and when the verse being deleted owns the active recording (T-qi8-02).

## Verification

- `bun run test app/features/memorize`: 15 passed (baseline 12).
- Full `bun run test`: 3 failed, all pre-existing (2 in `app/__tests__/guards.test.ts`, 1 in `app/features/profile/__tests__/profile.test.ts`); no new failures.
- `tsc -p app/tsconfig.json --noEmit`: clean. eslint on touched files (`--max-warnings 0`, `react-hooks/set-state-in-effect` off per plan): clean.

## Deviations from Plan

- Worktree was created from an older base (44396f9); fast-forwarded to main @ 994f9b0 before starting so the plan files exist. No code deviation.
- Otherwise: none, plan executed as written.

## Human checks

On one device/simulator (Debug, single platform), memorize list:
1. A verse with no recording has no play button; record one in practice, go back, the button appears.
2. Play, pause, resume; let it finish, tap again and it replays from the start.
3. Record a second clip for the same verse: the card plays the newer one.
4. Start card A then card B: only B plays and only B shows Pause.
5. While playing, tap the card body (and the headphones icon on another run): audio stops. Back to Home while playing: audio stops, no error.
6. Delete the playing verse: audio stops.
7. Play button never opens the practice screen; header row lays out correctly in RTL, light and dark.

## Known Stubs

None.

## Self-Check: PASSED
