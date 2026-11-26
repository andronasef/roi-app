---
phase: 06-memorization-daily-loop-widgets
plan: 04
subsystem: memorize-home-reminders
tags: [memorize, home-editor, tabpager, reminders, arabic-ui]
requires:
  - 06-02
  - 06-03
provides:
  - "'memorize' enabled in IMPLEMENTED_HOME_TOOLS and HOME_REGISTRY"
  - "Live due-today counts on Home tiles (memorize, intercession, gratitude)"
  - "MemorizeScreen (/memorize) with stats, search/filters, AddVerseDialog (2-tab TabPager), settings, and manual memorized toggle"
  - "Calm first-visit ReminderPromptCard wired into MemorizeScreen, IntercessionScreen, and LeyaanaScreen"
affects:
  - app/constants/app.ts
  - app/features/profile/repository.ts
  - app/features/profile/ui-copy.ts
  - app/features/home/registry.ts
  - app/features/home/HomeTile.tsx
  - app/features/home/HomeScreen.tsx
  - app/features/memorize/AddVerseDialog.tsx
  - app/features/memorize/MemorizeScreen.tsx
  - app/features/memorize/PracticeFlowScreen.tsx
  - app/app/memorize/index.tsx
  - app/features/intercession/IntercessionScreen.tsx
  - app/features/leyaana/LeyaanaScreen.tsx
tech-stack:
  added: []
  patterns:
    - "HomeDailyCounts computed on mount and useFocusEffect and rendered as Arabic-Indic status pills (2x1+) or 8px accent dot (1x1)"
    - "2-tab TabPager inside DialogContent with explicit height container for smooth RTL-aware horizontal paging"
key-files:
  created:
    - app/features/memorize/AddVerseDialog.tsx
    - app/features/memorize/MemorizeScreen.tsx
    - app/app/memorize/index.tsx
  modified:
    - app/constants/app.ts
    - app/features/profile/repository.ts
    - app/features/profile/ui-copy.ts
    - app/features/home/registry.ts
    - app/features/home/HomeTile.tsx
    - app/features/home/HomeScreen.tsx
    - app/features/memorize/PracticeFlowScreen.tsx
    - app/features/intercession/IntercessionScreen.tsx
    - app/features/leyaana/LeyaanaScreen.tsx
decisions:
  - "Used React Native FlatList instead of @shopify/flash-list because @shopify/flash-list is not installed in app/package.json"
  - "Co-located MemorizeScreen and AddVerseDialog with explicit TabPager height inside DialogContent to prevent ScrollView collapse"
status: complete
commits: 7
plan_head_before: a0bbe9e08b46f464d46f198aa5744055cb37f89f
plan_head_after: 0d5e514bcb58577e12de8d7d78b2f0388b0eacfd
completed: 2026-11-26
---

# Phase 06 Plan 04: Home Daily Loop, Memorize Screen & Calm Reminder Prompts Summary

**Enabled `'memorize'` in the Homepage Editor with live due-today counts across all Home tiles, built `MemorizeScreen` (`/memorize`) and the 2-tab `AddVerseDialog`, and wired calm first-visit `ReminderPromptCard` prompts across Memorize, Intercession, and Leyaana.**

## Performance

- **Tasks:** 3/3 completed
- **Verification:** `bun run test -- --project @roi/app app/features/home/__tests__/ app/__tests__/guards.test.ts` (19/19 passed), `bun run typecheck` (passed), `cd app && bun run lint` (passed with 0 warnings)

## Accomplishments

1. **Homepage Editor & Live Due-Today Counts (`06fbd13`):**
   - Added `ROUTES.memorize`, `ROUTES.memorizePractice`, and `ROUTES.memorizePlaylist` in `app/constants/app.ts`.
   - Enabled `'memorize'` in `IMPLEMENTED_HOME_TOOLS` (`app/features/profile/repository.ts`) and wired `HOME_REGISTRY.memorize.route` to `ROUTES.memorize` (`app/features/home/registry.ts`).
   - Updated `HomeScreen.tsx` to query live daily counts (`memorizeDueCount`, `intercessionDueCount`, `gratitudeDoneToday`) on mount and `useFocusEffect`, and updated `HomeTileBody` (`HomeTile.tsx`) to render Arabic-Indic status pills on `2x1+` tiles and an `8px` `bg-accent` dot on `1x1` tiles when action is due.

2. **`AddVerseDialog` & `MemorizeScreen` (`/memorize`) (`c4626ca`):**
   - Created `AddVerseDialog.tsx` using `Dialog` and `TabPager` (`من مكتبة روعي` | `آية خاصة`) with Arabic `matches()` search over public `verses` + `personal_items`, inline validation (`customVerseInputSchema`) for custom verses, and edit mode support.
   - Created `MemorizeScreen.tsx` with header (`BackButton`, `Headphones` -> `/memorize/playlist`, `Settings` gear dialog with daily reminder toggle, `ArabicTimePickerModal` defaulting to `١٩:٠٠`, and `dailyNewCap` `1..20` stepper), `ReminderPromptCard`, 2x2 stats grid (including forgiving streak), `"ابدأ المراجعة ({N})"` / `"راجع أي آية"` CTA, search + 5 filter chips (`الكل`, `مستحقة`, `قيد الحفظ`, `اتحفظت`, `بصوت`), verse cards with stability & `Mic` badge, overflow menu (`تدرّب على الآية`, `علّمها اتحفظت` / `رجّعها للحفظ`, `تعديل`, `حذف` with `حذف الآية` confirmation), and teaching empty states.
   - Wired `app/app/memorize/index.tsx` to render `MemorizeScreen`.

3. **Calm First-Visit Reminder Prompts (`0d5e514`):**
   - Mounted `ReminderPromptCard` in `IntercessionScreen.tsx` (enables daily `20:00` via `syncIntercessionReminderSchedule`) and `LeyaanaScreen.tsx` (enables Saturday `09:00` weekly verse reminder via `syncLeyaanaReminderSchedules`), with inline OS permission-denied guidance.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Replaced `@shopify/flash-list` with React Native `FlatList`**
- **Found during:** Task 2
- **Issue:** `@shopify/flash-list` is not declared in `app/package.json` and fails Metro/typecheck resolution.
- **Fix:** Used `FlatList` from `react-native` in `AddVerseDialog.tsx` and `MemorizeScreen.tsx` (matching `AudioPlaylistScreen.tsx`).
- **Files modified:** `app/features/memorize/AddVerseDialog.tsx`, `app/features/memorize/MemorizeScreen.tsx`
- **Commit:** `c4626ca`

**2. [Rule 1 - Bug] Fixed `currentVerse.text` nullability type error in `PracticeFlowScreen.tsx`**
- **Found during:** Task 1 `bun run typecheck`
- **Issue:** `PracticeFlowScreen.tsx:263` passed `currentVerse.text` (`string | null`) to `personalize()` expecting `string`.
- **Fix:** Coalesced `currentVerse.text ?? ''`.
- **Files modified:** `app/features/memorize/PracticeFlowScreen.tsx`
- **Commit:** `c4626ca`

## Self-Check: PASSED

- Created files verified on disk (`AddVerseDialog.tsx`, `MemorizeScreen.tsx`, `app/app/memorize/index.tsx`).
- Task commits verified in git history (`06fbd13`, `c4626ca`, `0d5e514`).
- Tests (`19/19`), `bun run typecheck`, and `cd app && bun run lint` all exited 0 after final edits.
