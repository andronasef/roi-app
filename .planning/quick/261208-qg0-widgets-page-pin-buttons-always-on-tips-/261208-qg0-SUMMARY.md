---
phase: quick-261208-qg0
plan: 01
subsystem: app (settings, tips, i18n, widgets, dev tools)
tags: [widgets, tips, i18n, reading-plan, dev-tools]
status: complete
requirements: [QG0-TIPS, QG0-LANG, QG0-READING-COPY, QG0-WIDGETS, QG0-DEVTOOLS]
key-files:
  created:
    - app/features/widgets/pin.ts
    - app/features/widgets/pin.ios.ts
    - app/features/settings/WidgetsScreen.tsx
    - app/app/settings/widgets.tsx
    - app/app/(dev)/tools.tsx
    - app/lib/i18n/__tests__/first-launch.test.ts
    - app/features/attention/__tests__/dev-force.test.ts
  modified:
    - app/features/tips/* (repository, rule, useHomeTip, strings, session, tips, tests)
    - app/lib/i18n/boot.ts, app/lib/i18n/language.ts, app/services/storage.ts
    - app/features/settings/* (SettingsScreen, strings, 5 tool settings pages)
    - app/features/whats-new/* (releases, mockups, strings, test mock)
    - app/features/help/help-content.ts
    - app/features/attention/coordinator.ts, app/features/app-update/AppUpdatePrompt.tsx
    - app/features/home/HomeScreen.tsx, app/constants/app.ts, CHANGELOG.md
decisions:
  - "Tips switch removed entirely; old synced tips_enabled rows are simply ignored."
  - "First-launch language resolved in boot.ts (saved language, else firstLaunchLanguage) and persisted; onboarded installs with no saved language stay Arabic."
  - "One shared dev bypass in the attention coordinator (devForceAttention / consumeDevForcedAttention) instead of a flag per prompt."
  - "Widgets page strings live in WidgetsScreen.tsx (same pattern as StoryScreen); only the Settings row label and dev tools label are in settings/strings.ts."
metrics:
  tasks: 3
  duration: "about 45 min"
actuals:
  tokens: 40000
  tasks: 3
  commits: 3
plan_head_before: 207221f5bde9466565d7dbb0fee1d7b2834c37e8
plan_head_after: 09c6026
completed: 2026-12-08
---

# Quick 261208-qg0: Widgets page, always-on tips, phone language, reading plan copy, dev tools

Settings now has a widgets page (Android pin prompt, how-to dialog otherwise) plus an add-widget row on each tool's settings page; tips are always on; fresh installs follow the phone language; reading-plan copy is fuller; and a dev-only Developer tools screen force-shows every self-appearing prompt.

## Commits

| Task | Commit | What |
| ---- | ------ | ---- |
| 1 | 138927e | Tips always on (switch removed, `clearHandledTips`), `firstLaunchLanguage` + boot wiring, reading plan copy (What's New, help purpose/empty state, 2 new FAQs, AR + EN) |
| 2 | d2414fe | `pinWidget` (Android/iOS split), `WidgetsScreen` + `AddWidgetRow` + `WidgetHowToDialog`, `/settings/widgets` route, Settings row, widget tip target, What's New `widgets-page` slide + `WidgetsMockup` |
| 3 | 09c6026 | `devForceAttention` / `consumeDevForcedAttention`, `armDevTip`, `/tools` dev screen, Settings dev row, Home re-reads intro flag on focus, CHANGELOG |

## Verification

- Full `bun run test`: 78 files / 589 tests pass (including `__tests__/guards.test.ts` and the profile test, which pass at HEAD).
- `tsc -p app/tsconfig.json --noEmit`: clean.
- `bun run --cwd app lint`: exit 0.
- Task verify gates: no references to the tips switch remain, `firstLaunchLanguage` is used in boot.ts code, `reading-reminder` FAQ in AR + EN, `AddWidgetRow` in all 5 tool settings, `pin.ios.ts` never imports the Android package, `requestPinWidget` in `pin.ts`, CHANGELOG phrases present.
- No native build run (per instructions). Nothing exercised on a device: the pin prompt, how-to dialog, dev tools buttons and first-launch language are verified by typecheck, lint and unit tests only.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Branch instead of committing on `main`**
- **Found during:** Task 1 commit
- **Issue:** HEAD was on `main`, which the commit guard treats as protected (`git.base-branch --is-protected` returned true); the config has no `allow_default_branch_commits`.
- **Fix:** created branch `quick/261208-qg0` from `main` (207221f) and committed the three tasks there. `main` was not touched. The orchestrator's docs commit and any merge go on/from this branch.

**2. [Rule 3 - Blocking] `WidgetsMockup` missing from the whats-new test's `vi.mock('../mockups')`**
- **Fix:** added `WidgetsMockup: () => null` to the mock in `app/features/whats-new/__tests__/whats-new.test.ts` (in commit d2414fe).

**3. [Minor] Test for "does not roll the dice"** now also covers a fully handled tip list (since `enabled` no longer exists); the grace case is kept.

## Known Stubs

None.

## Threat Flags

None. Dev tools stay gated by `DEV_TOOLS_ENABLED` (Settings row and `(dev)/_layout.tsx` redirect); `clearHandledTips` only touches `tip.done.%` rows; `firstLaunchLanguage` accepts only `isAppLanguage` codes.

## Notes for the orchestrator

- Branch `quick/261208-qg0` holds the 3 task commits; `.planning` docs are uncommitted for your docs commit.
- Native rebuild needed: `pin.ts` calls `requestPinWidget` (native method) and boot.ts now imports `expo-localization` earlier; an older dev build falls back to the how-to dialog.
- Arabic strings in the plan's Arabic copy were written by hand in Egyptian colloquial; worth a quick native-speaker read of the reading-plan What's New body (4 sentences) and the how-to dialog.

## Self-Check: PASSED

- Files exist: pin.ts, pin.ios.ts, WidgetsScreen.tsx, settings/widgets.tsx, (dev)/tools.tsx, first-launch.test.ts, dev-force.test.ts.
- Commits 138927e, d2414fe, 09c6026 are on `quick/261208-qg0`.
