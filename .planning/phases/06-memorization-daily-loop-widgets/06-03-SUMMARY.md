---
phase: 06-memorization-daily-loop-widgets
plan: 03
subsystem: audio-notifications-settings
tags: [expo-audio, expo-notifications, mmkv, settings, rtl]
requires:
  - 06-01
provides:
  - "Low-bitrate AAC (32kbps/22.05kHz mono, 120s cap) expo-audio recorder and playback hooks in app/features/memorize/audio.ts"
  - "Generalized opt-in per-tool notification scheduler (memorize, intercession, leyaana, gratitude) with static generic Egyptian Arabic copy"
  - "Shared calm dismissible ReminderPromptCard and MMKV prompt dismissal flags"
  - "Per-tool reminder toggles/times and memorize daily new-verse cap (1-20) in SettingsScreen"
affects: [06-04, 06-05, 06-06, 06-07]
tech-stack:
  added: [expo-audio@~57.0.5]
  patterns: [opt-in-per-tool-notifications, static-generic-notification-copy, low-bitrate-aac-recording]
key-files:
  created:
    - app/features/memorize/audio.ts
    - app/features/notifications/ReminderPromptCard.tsx
    - app/features/settings/tool-reminders.ts
    - .planning/phases/06-memorization-daily-loop-widgets/06-03-SUMMARY.md
  modified:
    - app/package.json
    - bun.lock
    - app/app.json
    - app/services/storage.ts
    - app/features/profile/ui-copy.ts
    - app/features/notifications/scheduler.ts
    - app/features/notifications/__tests__/scheduler.test.ts
    - app/constants/app.ts
    - app/features/settings/SettingsScreen.tsx
key-decisions:
  - "Stored per-tool reminder preferences and memorize dailyNewCap in SQLite settings via app/features/settings/tool-reminders.ts with Zod validation while keeping OS notification IDs and first-visit prompt dismissal flags in MMKV"
  - "Used expo-file-system v57 Paths.document / Directory / File APIs for app-private memorize_voices/ storage"
patterns-established:
  - "All per-tool reminders start OFF, request OS permissions only on opt-in, and use static generic Egyptian Arabic constants in REMINDER_COPY"
requirements-completed: [MEM-04, MEM-08, SET-02, SET-03, SET-04]
status: complete
completed: 2026-11-26
---

# Phase 6 Plan 03: Recitation Audio Service, Opt-In Per-Tool Notifications & Settings Summary

**Installed `expo-audio@~57.0.5` with low-bitrate AAC recitation recording/playback, generalized opt-in per-tool local notifications with static generic Egyptian Arabic copy, and wired per-tool reminder & daily cap controls into `SettingsScreen.tsx`.**

## Accomplishments
- **Task 1 (`65a09bb`):** Installed `expo-audio@~57.0.5` via `npx expo install expo-audio`, added the Arabic `microphonePermission` plugin entry to `app/app.json`, and implemented `app/features/memorize/audio.ts` (`32 kbps`, `22.05 kHz` mono `.m4a`, `120s` auto-stop cap, app-private `memorize_voices/` storage, and Arabic permission-denied guidance).
- **Task 2 (`495be1a`):** Extended `app/services/storage.ts` with MMKV keys/helpers for per-tool notification IDs and `pref.prompt_dismissed.<tool>` flags; extended `app/features/notifications/scheduler.ts` with `syncMemorizeReminderSchedule`, `syncIntercessionReminderSchedule`, and `syncLeyaanaReminderSchedules` (`WEEKLY` Saturday `09:00`, `DAILY`, `MONTHLY` day `1`) using static generic `REMINDER_COPY`; created `app/features/notifications/ReminderPromptCard.tsx` with gender-aware copy in `app/features/profile/ui-copy.ts`; and verified 11/11 unit tests in `app/features/notifications/__tests__/scheduler.test.ts`.
- **Task 3 (`ba70adb`):** Added `INTERCESSION_REMINDER` and `LEYAANA_REMINDER` keys to `app/constants/app.ts`, created `app/features/settings/tool-reminders.ts` for SQLite-backed Zod-validated tool reminder & `dailyNewCap` settings, and wired **حفظ الآيات**, **تشفع**, and **ليا أنا** reminder toggles, `ArabicTimePickerModal` time pickers, and the `١`–`٢٠` daily new-verse cap stepper into `app/features/settings/SettingsScreen.tsx`.

## Verification
- `bun run test -- --project @roi/app app/features/notifications/__tests__/scheduler.test.ts app/__tests__/guards.test.ts` — 2 test files passed (21 tests: 11 scheduler tests + 10 static repository guard tests).
- `cd app && bun run lint` — passed with 0 warnings / 0 errors.
- `bun run typecheck` — 0 errors in any files modified by `06-03`; 1 pre-existing unrelated error in `app/app/(dev)/torture.tsx:41` (`FONT_LABELS` missing new `ScriptureFontCandidate` keys).

## Deviations from Plan
None - plan executed as written.

## Self-Check: PASSED
- Created files verified on disk (`app/features/memorize/audio.ts`, `app/features/notifications/ReminderPromptCard.tsx`, `app/features/settings/tool-reminders.ts`).
- Task commits verified on `main`: `65a09bb`, `495be1a`, `ba70adb`.
