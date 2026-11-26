---
phase: 06-memorization-daily-loop-widgets
plan: 05
subsystem: ui
tags: [react-native, expo-router, expo-audio, ts-fsrs, tab-pager, arabic, rtl]
requires:
  - phase: 06-02
    provides: "Memorize SQLite repository (listDueMemVerses, reviewVerse, addRecordingToMemVerse, removeRecordingFromMemVerse) and FSRS-7 models"
  - phase: 06-03
    provides: "expo-audio hooks (useMemorizeRecorder, useMemorizePlayer, saveRecordedClip, deleteVoiceClip)"
provides:
  - "PracticeFlowScreen with 4-mode TabPager (فلاش كارد, إخفاء تدريجي, تسميع كتابي, تسجيل صوتي)"
  - "AudioPlaylistScreen for continuous recitation playback"
  - "Expo Router routes /memorize/practice and /memorize/playlist"
affects: [06-06, 06-07]
tech-stack:
  added: []
  patterns:
    - "TabPager 4-mode memorization practice flow with RTL-aware swipe and sliding indicator"
    - "Safe voice URI validation (file:// + memorize_voices/) before playback and deletion"
key-files:
  created:
    - app/features/memorize/PracticeFlowScreen.tsx
    - app/features/memorize/AudioPlaylistScreen.tsx
    - app/app/memorize/practice.tsx
    - app/app/memorize/playlist.tsx
  modified: []
key-decisions:
  - "Used FlatList from react-native instead of @shopify/flash-list in AudioPlaylistScreen since @shopify/flash-list is not installed in app/package.json"
  - "Used theme token colors.mutedForeground from useAppearance() for TextInput placeholderTextColor to satisfy static theme colour guards"
patterns-established:
  - "isSafeVoiceUri() validates local m4a recording URIs against Paths.document + memorize_voices/ before playback or file deletion"
requirements-completed: [MEM-03, MEM-06, MEM-07, MEM-08]
status: complete
duration: 5 min
completed: 2026-11-26
---

# Phase 06 Plan 05: Practice Flow & Audio Playlist Summary

**4-mode TabPager memorization practice flow (FSRS-7 flashcards, 25%/50% tap-to-reveal blanks, Arabic grapheme typing recall, and expo-audio voice recorder) plus continuous recitation audio playlist**

## Performance

- **Duration:** 5 min
- **Started:** 2026-11-26T09:06:22Z
- **Completed:** 2026-11-26T09:11:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Built `PracticeFlowScreen.tsx` and `/memorize/practice` supporting both the daily due FSRS review queue and single-verse practice (`memVerseId` param), with `BackButton`, Arabic-Indic progress counter, and completion summary (`"خلصت مراجعة النهاردة ✓"`).
- Implemented all 4 `TabPager` modes (`فلاش كارد` with 4 FSRS-7 rating buttons and `toArabicDigits()` interval previews; `إخفاء تدريجي` with `0%`/`25%`/`50%`/`100%` chips and tap-to-reveal warm-paper blanks; `تسميع كتابي` with `"أول حرف"` / `"كلمة كاملة"` modes, progress bar, and live `evaluateTypingInput()`; `تسجيل صوتي` with `expo-audio` recorder, elapsed timer, mic-denied inline message, playback, and `"حذف التسجيل الصوتي"` confirmation `Dialog`).
- Built `AudioPlaylistScreen.tsx` and `/memorize/playlist` listing saved verse recitations with `"تشغيل الكل"`, continuous auto-advancing playback bar, previous/next/play-pause controls, `bg-accent` progress track, and empty state (`"مفيش تسجيلات صوتية لسه"`).

## Task Commits

1. **Task 1: Build PracticeFlowScreen with 4-mode TabPager** - `5ba73b7` (feat)
2. **Task 2: Build AudioPlaylistScreen (/memorize/playlist)** - `a7212ff` (feat)

## Files Created/Modified

- `app/features/memorize/PracticeFlowScreen.tsx` - 4-mode `TabPager` review & practice screen
- `app/app/memorize/practice.tsx` - Expo Router route `/memorize/practice`
- `app/features/memorize/AudioPlaylistScreen.tsx` - Continuous recitation playback queue
- `app/app/memorize/playlist.tsx` - Expo Router route `/memorize/playlist`

## Decisions Made

- Used `FlatList` from `react-native` instead of `@shopify/flash-list` in `AudioPlaylistScreen.tsx` because `@shopify/flash-list` is not a dependency in `app/package.json`.
- Replaced hard-coded hex placeholder color with `colors.mutedForeground` from `useAppearance()` to comply with `app/__tests__/guards.test.ts`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Switched FlashList to FlatList in AudioPlaylistScreen**
- **Found during:** Task 2 verification (`tsc`)
- **Issue:** `@shopify/flash-list` is not installed in `app/package.json`, causing `TS2307: Cannot find module '@shopify/flash-list'`
- **Fix:** Replaced `FlashList` with `FlatList` from `react-native`
- **Files modified:** `app/features/memorize/AudioPlaylistScreen.tsx`
- **Commit:** `a7212ff`

**2. [Rule 1 - Bug] Replaced hard-coded hex placeholder color with theme token**
- **Found during:** Task 1 verification (`app/__tests__/guards.test.ts`)
- **Issue:** `placeholderTextColor="#7A7368"` failed the static `screens use theme tokens, not hard-coded hex colours` guard
- **Fix:** Used `colors.mutedForeground` from `useAppearance()`
- **Files modified:** `app/features/memorize/PracticeFlowScreen.tsx`
- **Commit:** `5ba73b7`

## Verification

- `bun run test -- --project @roi/app app/__tests__/guards.test.ts` — 10/10 passed
- `cd app && bunx eslint features/memorize/PracticeFlowScreen.tsx features/memorize/AudioPlaylistScreen.tsx app/memorize/practice.tsx app/memorize/playlist.tsx` — 0 errors, 0 warnings
- `bun run typecheck` — 0 errors in any `06-05` files (pre-existing/parallel `MemorizeScreen.tsx` from `06-04` had `@shopify/flash-list` TS error in the shared working tree)

## Self-Check: PASSED
