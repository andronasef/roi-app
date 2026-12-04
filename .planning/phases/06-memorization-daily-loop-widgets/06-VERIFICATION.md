---
phase: 06-memorization-daily-loop-widgets
verified: 2026-11-26T11:36:00Z
status: human_needed
score: 8/8 must-haves verified
covered_files:
  - ".planning/phases/06-memorization-daily-loop-widgets/06-01-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-01-SUMMARY.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-02-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-02-SUMMARY.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-03-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-03-SUMMARY.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-04-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-04-SUMMARY.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-05-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-05-SUMMARY.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-06-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-06-SUMMARY.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-07-PLAN.md"
  - ".planning/phases/06-memorization-daily-loop-widgets/06-07-SUMMARY.md"
  - "app/app.json"
  - "app/app/memorize/index.tsx"
  - "app/app/memorize/playlist.tsx"
  - "app/app/memorize/practice.tsx"
  - "app/constants/app.ts"
  - "app/drizzle/meta/_journal.json"
  - "app/drizzle/migrations.js"
  - "app/features/db/__tests__/migrate.test.ts"
  - "app/features/db/schema.ts"
  - "app/features/gratitude/repository.ts"
  - "app/features/home/HomeScreen.tsx"
  - "app/features/home/HomeTile.tsx"
  - "app/features/home/registry.ts"
  - "app/features/intercession/IntercessionScreen.tsx"
  - "app/features/intercession/repository.ts"
  - "app/features/leyaana/LeyaanaScreen.tsx"
  - "app/features/memorize/AddVerseDialog.tsx"
  - "app/features/memorize/AudioPlaylistScreen.tsx"
  - "app/features/memorize/MemorizeScreen.tsx"
  - "app/features/memorize/PracticeFlowScreen.tsx"
  - "app/features/memorize/__tests__/models.test.ts"
  - "app/features/memorize/__tests__/repository.test.ts"
  - "app/features/memorize/audio.ts"
  - "app/features/memorize/models.ts"
  - "app/features/memorize/repository.ts"
  - "app/features/notifications/ReminderPromptCard.tsx"
  - "app/features/notifications/__tests__/scheduler.test.ts"
  - "app/features/notifications/scheduler.ts"
  - "app/features/profile/repository.ts"
  - "app/features/profile/ui-copy.ts"
  - "app/features/settings/SettingsScreen.tsx"
  - "app/features/settings/tool-reminders.ts"
  - "app/features/widgets/__tests__/widgets.test.ts"
  - "app/features/widgets/android/GratitudeWidget.tsx"
  - "app/features/widgets/android/IntercessionWidget.tsx"
  - "app/features/widgets/android/LeyaanaWidget.tsx"
  - "app/features/widgets/android/MemorizeWidget.tsx"
  - "app/features/widgets/android/task-handler.tsx"
  - "app/features/widgets/ios/GratitudeWidget.tsx"
  - "app/features/widgets/ios/IntercessionWidget.tsx"
  - "app/features/widgets/ios/LeyaanaWidget.tsx"
  - "app/features/widgets/ios/MemorizeWidget.tsx"
  - "app/features/widgets/snapshot.ts"
  - "app/features/widgets/update.ios.ts"
  - "app/features/widgets/update.ts"
  - "app/package.json"
  - "app/services/storage.ts"
covered_digest: "v4:sha256:105147d09f93b60dc92c6a858528842e2c676de8413be5203cf6fa4680f6f00e"
behavior_unverified: 0
overrides_applied: 0
deferred:
  - truth: "By default widgets show only counts and neutral copy; names and prayer text appear only after the user opts in (WDG-05)"
    addressed_in: "Future update (post-v1)"
    evidence: "06-CONTEXT.md D-10 explicitly defers WDG-05 privacy-hide mode so v1 widgets display real content directly."
human_verification:
  - test: "On iOS Simulator/device and Android emulator/device, open حفظ الآيات (/memorize), add a library verse and a custom verse, run a daily FSRS review session, test 25%/50% reveal and first-letter/full-word Arabic recall, and record/play back a voice recitation in تسجيل صوتي and /memorize/playlist."
    expected: "Stats update, multi-line tashkeel verses wrap cleanly without clipping (06-UI-SPEC.md backstop), microphone permission prompts only on Record, and audio clips record/play/delete cleanly."
    why_human: "Expo Audio native recording/playback, multi-line Amiri tashkeel wrapping, and interactive TabPager swipe UX require a running native build."
  - test: "In حفظ الآيات, تشفع, and ليا أنا, verify the calm first-visit ReminderPromptCard appears when reminders are off; enable a reminder and set times in Settings (19:00 review, 20:00 prayer, Sat 09:00 weekly verse); observe scheduled notifications."
    expected: "OS notification permission is requested only when toggling a reminder on, and notifications fire at the configured times with static generic Egyptian Arabic copy."
    why_human: "OS notification permission prompts and wall-clock trigger delivery require a real device or native simulator."
  - test: "Add all 4 Ro'i widgets (LeyaanaWidget, MemorizeWidget, IntercessionWidget, GratitudeWidget) on both iOS and Android home screens, resize them, tap body to cycle (ليا أنا / حفظ الآيات), tap the header open-in-app icon from cold start and background, and perform a mutation (review, صليت, or gratitude save)."
    expected: "All 4 widgets render warm-paper RTL Arabic content across sizes, deep-link directly to the matching tool screen from cold start and background, and refresh automatically after mutations."
    why_human: "WidgetKit (iOS) and AppWidget (Android) launcher rendering, cold-start deep links, and background snapshot updates require native builds on device/emulator."
---

# Phase 06: Memorization, Daily Loop & Widgets Verification Report

**Phase Goal:** As a forgetful believer, I want to run a daily verse-review session, see what is due today on Home, and add a home-screen widget per tool, so that the app remembers for me without guilt and is present in my day without opening it.
**Verified:** 2026-11-26T11:36:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth (ROADMAP Success Criteria) | Status | Evidence |
| --- | --- | --- | --- |
| 1 | In حفظ الآيات the user sees stats (due today, in memorization, memorized, streak), adds their own verse or picks one from the library, sets a daily new-verse cap, and searches and filters their verses. | ✓ VERIFIED | `app/features/memorize/MemorizeScreen.tsx`, `AddVerseDialog.tsx` (2-tab `TabPager`), `models.ts`, `repository.ts`; `models.test.ts` (7 tests) & `repository.test.ts` (5 tests) pass. |
| 2 | The user runs a daily review session, rating each card with four buttons; a verse counts as memorized at 30 days or more of stability or when the user marks it manually, and a missed day never shames the streak. | ✓ VERIFIED | `PracticeFlowScreen.tsx` (4 FSRS buttons), `models.ts` (`DefaultScheduler`, `MEMORIZED_STABILITY_DAYS = 30`, `isVerseMemorized`, `computeForgivingStreak`), `repository.ts` (`reviewVerse`, `toggleManualMemorized`); unit tests pass. |
| 3 | The user practices with the reveal challenge (25% / 50%) and first-letter or full-word recall with a progress bar on Arabic letters, and records and plays back their own recitation. | ✓ VERIFIED | `PracticeFlowScreen.tsx` (`TabPager` 4 tabs), `AudioPlaylistScreen.tsx`, `audio.ts` (`expo-audio@~57.0.5`), `models.ts` (`buildRevealIndices`, `evaluateTypingInput`, `tokenizeVerseWords`); unit tests pass. |
| 4 | Home shows today's counts (verses to review, prayers waiting, tonight's gratitude) so the user sees what is due without opening each tool. | ✓ VERIFIED | `HomeScreen.tsx` (`loadSyncDailyCounts`, `listDueMemVerses`, `countedPrayers`, `getGratitudeLineByDate`), `HomeTile.tsx` (`resolveToolStatus`, 1×1 dot, 2×1+ pill), `profile/repository.ts` (`IMPLEMENTED_HOME_TOOLS` includes `'memorize'`), `home/registry.ts`; `home.test.ts` (4 tests) passes. |
| 5 | Reminders for review, prayer, gratitude and the weekly verse fire at the times the user set in each tool's settings, with generic text by default. | ✓ VERIFIED | `scheduler.ts` (`REMINDER_COPY` static generic copy, `ensureReminderPermissions` only on opt-in), `ReminderPromptCard.tsx` in all 3 tools, `MemorizeSettings.tsx` / `IntercessionSettings.tsx` / `LeyaanaSettings.tsx` in `SettingsScreen.tsx`; `scheduler.test.ts` (11 tests) passes. |
| 6 | On iOS and Android the user adds a widget for each of the four tools and sees real content in each. | ✓ VERIFIED | `app/app.json` registers all 4 widgets in `expo-widgets` and `react-native-android-widget`; `snapshot.ts`, `ios/*.tsx`, `android/*.tsx`, `task-handler.tsx`; `widgets.test.ts` (7 tests) passes. |
| 7 | Tapping any widget opens the right screen in the app, from a cold start and from the background. | ✓ VERIFIED | `ios/*.tsx` use `widgetURL('roi://<tool>?from=widget')`; `android/*.tsx` use `clickAction="OPEN_URI"` with `roi://<tool>?from=widget`. |
| 8 | After the user taps "صليت", finishes a review or saves a gratitude line, the matching widget shows the new state without a manual refresh. | ✓ VERIFIED | `pushAllWidgets(db)` wired in `memorize/repository.ts` (6 sites), `intercession/repository.ts` (7 sites), `gratitude/repository.ts` (2 sites), `profile/repository.ts` (1 site); `update.ts` & `update.ios.ts` parity verified in `widgets.test.ts`. |
| 9 | By default widgets show only counts and neutral copy; names and prayer text appear only after the user opts in (`WDG-05`). | ⏸️ DEFERRED | Explicitly deferred per `06-CONTEXT.md` D-10 (`WDG-05` deferred to a future update; v1 widgets display real content directly). |

**Score:** 8/8 active truths verified (1 explicitly deferred per `06-CONTEXT.md` D-10).

## Plan Artifact & Key-Link Checks

- `gsd-tools.cjs query verify.artifacts` and `verify.key-links` returned `valid` for `06-02-PLAN.md` through `06-07-PLAN.md`.
- `AGENTS.md` Rule 1 (Homepage Editor Integration): `'memorize'` is enabled in `IMPLEMENTED_HOME_TOOLS` (`app/features/profile/repository.ts`) and wired in `HOME_REGISTRY` (`app/features/home/registry.ts`).
- `AGENTS.md` Rule 2 (`TabPager`): Both `AddVerseDialog.tsx` (2 tabs) and `PracticeFlowScreen.tsx` (4 tabs) use `app/components/TabPager.tsx`.
- Anti-pattern scan: Zero `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` markers across all Phase 6 files.

## Automated Verification Run

- `cd app && bun run db:generate`: `No schema changes, nothing to migrate` (exit 0).
- `bun run test -- --project @roi/app --project @roi/shared`: 32 test files, 235 tests passed (exit 0).
- `bun run typecheck`: `tsc -p tsconfig.json && tsc -p admin/tsconfig.json && tsc -p app/tsconfig.json` passed (exit 0).
- `cd app && bun run lint`: `expo lint --max-warnings 0` passed (exit 0).

## Human Verification Required

1. **Memorization UI, Tashkeel Long-Text & Audio (`MEM-01`..`MEM-10`, `06-UI-SPEC.md` backstop):** Exercise `/memorize`, `AddVerseDialog`, `PracticeFlowScreen` (4-tab `TabPager`, 25%/50% reveal, Arabic recall, `expo-audio` mic recording), and `/memorize/playlist` on iOS and Android builds.
2. **Opt-In Local Notifications (`SET-02`..`SET-04`):** Confirm `ReminderPromptCard` appears only when off and not dismissed, OS permission prompts only on opt-in, and scheduled notifications fire with generic Egyptian Arabic copy.
3. **Home-Screen Widgets (`WDG-01`..`WDG-04`):** Add all 4 widgets on iOS and Android home screens, test resizing and tap-to-cycle, verify `roi://<tool>` deep links from cold start and background, and confirm automatic snapshot updates after mutations.
