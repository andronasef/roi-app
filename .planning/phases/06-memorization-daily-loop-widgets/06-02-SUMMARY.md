---
phase: 06-memorization-daily-loop-widgets
plan: 02
subsystem: database, memorize
tags: [drizzle, sqlite, ts-fsrs, fsrs-7, arabic, vitest]
requires:
  - phase: 06-01
    provides: Package legitimacy approval and phase 06 setup
provides:
  - Extended mem_verses Drizzle schema and 0004 SQLite migration
  - ts-fsrs 6.0.1 DefaultScheduler (FSRS-7) memorize domain engine
  - SQLite memorize repository with daily new-verse cap, forgiving streak, 5 filters, and recordings metadata
affects: [06-04, 06-05, 06-06, 06-07]
tech-stack:
  added: []
  patterns:
    - "DefaultScheduler({}) singleton with iterable scheduler.preview({ card, now })"
    - "Memorized threshold at >= 30 days FSRS stability or manualMemorized override"
    - "Hermes-safe Arabic grapheme recall using @roi/shared normalizeArabic() without Intl.Segmenter or \\p{}"
key-files:
  created:
    - app/drizzle/0004_woozy_rawhide_kid.sql
    - app/drizzle/meta/0004_snapshot.json
    - app/features/memorize/models.ts
    - app/features/memorize/repository.ts
    - app/features/memorize/__tests__/models.test.ts
    - app/features/memorize/__tests__/repository.test.ts
  modified:
    - app/features/db/schema.ts
    - app/drizzle/meta/_journal.json
    - app/drizzle/migrations.js
    - app/features/db/__tests__/migrate.test.ts
    - app/constants/app.ts
decisions:
  - "Added SETTINGS_KEYS.MEMORIZE_SETTINGS ('memorize_settings') to app/constants/app.ts for consistent settings key management"
  - "Defined MemorizeCard from DefaultScheduler newCard return type to match ts-fsrs 6.0.1 FSRS-7 fields (dueAt, scheduledDays, cardId)"
  - "Counted new cards started today via earliest review_events localDate === todayKey so dailyNewCap remains enforced after a new card's reps increments from 0 to 1"
metrics:
  duration: "~4 minutes"
  completed: "2026-11-26"
  tasks: 3
  commits: 6
  plan_head_before: 92721f74cd15ecb77249feb62077911423cf2e87
  plan_head_after: 8980af095a3425beae5176d3e830c2aa63335180
status: complete
---

# Phase 06 Plan 02: Memorization Schema, FSRS-7 Engine & Repository Summary

**Extended `mem_verses` with Drizzle migration `0004` and built the `حفظ الآيات` FSRS-7 domain engine and SQLite repository on `ts-fsrs@6.0.1` `DefaultScheduler`.**

## Tasks Completed

| Task | Name | Commit | Key Files |
|------|------|--------|-----------|
| 1 | Extend `mem_verses` schema, generate Drizzle 0004 migration, and verify fixture migrations | `85caae1` | `app/features/db/schema.ts`, `app/drizzle/0004_woozy_rawhide_kid.sql`, `app/features/db/__tests__/migrate.test.ts` |
| 2 | Build memorize domain engine (`ts-fsrs` 6.0.1, streak, cap, Arabic grapheme recall & reveal) | `fa35912` | `app/features/memorize/models.ts`, `app/features/memorize/__tests__/models.test.ts`, `app/constants/app.ts` |
| 3 | Build memorize SQLite repository (CRUD, daily new-verse cap, `reviewVerse`, filters, recordings) | `8980af0` | `app/features/memorize/repository.ts`, `app/features/memorize/__tests__/repository.test.ts` |

## Verification

- `cd app && bun run db:generate 2>&1 | grep -q 'No schema changes'` — passed
- `bun run test -- --project @roi/app app/features/db/__tests__/migrate.test.ts app/features/memorize/__tests__/models.test.ts app/features/memorize/__tests__/repository.test.ts app/__tests__/guards.test.ts` — 4 test files, 25 tests passed
- `bun run typecheck` — passed across `tsconfig.json`, `admin/tsconfig.json`, and `app/tsconfig.json`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Stripped Arabic/Latin punctuation in `evaluateTypingInput`**
- **Found during:** Task 2
- **Issue:** `normalizeArabic()` in `shared/src/arabic.ts` preserves punctuation characters like `،` and `!`, so punctuation-only tokens were not skipped in typing recall.
- **Fix:** Added a Hermes-safe punctuation-strip regex in `app/features/memorize/models.ts` (`normalizeForTyping`) used by `skipPunctuationTokens` and `evaluateTypingInput`.
- **Files modified:** `app/features/memorize/models.ts`
- **Commit:** `fa35912`

**2. [Rule 3 - Blocking] Used `DefaultScheduler` card type (`MemorizeCard`) instead of legacy `Card`**
- **Found during:** Task 3 (`typecheck`)
- **Issue:** `ts-fsrs@6.0.1` exports `Card` for the legacy FSRS-4/5/6 API (`due`, `scheduled_days`), whereas `DefaultScheduler({})` uses `dueAt`, `scheduledDays`, `cardId`, and `stabilityFast`.
- **Fix:** Defined `MemorizeCard` via `ReturnType<Awaited<ReturnType<typeof getMemorizeScheduler>>['newCard']>` in `models.ts` and updated `models.ts` and `repository.ts`.
- **Files modified:** `app/features/memorize/models.ts`, `app/features/memorize/repository.ts`
- **Commit:** `8980af0`

## Known Stubs

None.

## Self-Check: PASSED
