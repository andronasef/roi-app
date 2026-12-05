---
phase: quick-261204-qic
plan: 01
subsystem: home
tags: [home, homepage-editor, new-tool-badges, mmkv]
status: complete
commits: 2
plan_head_before: 76c535d
plan_head_after: 008dae2
provides:
  - "getNewHomeTools(ids) / setHomeToolsSeen(ids) in app/services/storage.ts"
key-files:
  modified:
    - app/services/storage.ts
    - app/features/home/HomeScreen.tsx
    - app/features/home/HomeEditor.tsx
    - app/features/onboarding/OnboardingFlow.tsx
    - app/locales/ar.json
    - app/features/home/__tests__/home.test.ts
---

# Phase quick-261204-qic Plan 01: New-tool indicators Summary

Home now flags tools the user has not seen yet: a dot on the edit (pencil) button, then a notice and «جديد» badges inside the Homepage Editor, cleared once the editor is closed.

## What changed

- `storage.ts`: `STORAGE_KEYS.HOME_TOOLS_SEEN` (`pref.home_tools_seen`), `getNewHomeTools`, `setHomeToolsSeen`. Falls back to a frozen six-id baseline (dailyVerse, weeklyVerse, leyaana, memorize, intercession, gratitude), so upgrading users see dailyBlessing, dailyName and prayToday as new, and any later tool added to `IMPLEMENTED_HOME_TOOLS` is flagged with no extra step.
- `OnboardingFlow.completeOnboarding` marks all current tools seen (fresh install and restore show nothing new).
- `HomeScreen`: `newTools` state; dot on the pencil button (label extended with the new titles); `stopEditing` (save, cancel, Android back) marks seen and clears state. `newTools` passed to `HomeEditor`.
- `HomeEditor`: accent notice card above the hint, local `NewBadge`, badge at top end of grid tiles, badge beside the title in the add sheet, `جديد` appended to the a11y labels.
- `ar.json`: `homeNewBadge`, `homeNewToolsNotice`.

## Deviations from Plan

None. The `newTools` prop was wired into `HomeEditor` in Task 2 (not Task 1) so each commit typechecks. The tracer gate re-ran tests and typecheck after Task 1 (green) before Task 2.

## Verification

- `bun run test app/features/home app/features/onboarding`: 4 files, 22 tests pass.
- `tsc -p app/tsconfig.json`: exit 0.
- Full `bun run test`: 454 pass, 2 fail, both pre-existing (guards physical-direction test, profile gender phrasing).
- ESLint on the four source files: 1 error + 1 warning, both the pre-existing ones in `HomeScreen.tsx`.

## Human checks

On one already-onboarded dev device:
1. Home shows the dot on the pencil button; the editor shows the notice and «جديد» on the three new tiles (dailyBlessing, dailyName, prayToday), including at 1x1, and in the add sheet after hiding one with «-».
2. After إلغاء (or حفظ, or Android back) the dot, notice and badges are gone, also after relaunch.
3. Fresh install or restore through onboarding: nothing marked new.
4. Badge placement does not overlap the hide/resize controls in RTL.

## Known Stubs

None.

## Self-Check: PASSED

Commits d94d45f and 008dae2 exist; modified files exist.
