---
phase: quick-261204-qib
plan: 01
subsystem: home
tags: [home, homepage-editor, tiles, leyaana, intercession]
status: complete
commits: 2
plan_head_before: e3ee4d1
plan_head_after: 3314c5e
provides:
  - "HomeToolId: dailyBlessing, dailyName, prayToday (persisted in the synced home_tiles setting)"
  - "buildHomePeeks(input, profile, todayKey) in app/features/home/daily.ts"
key-files:
  created:
    - app/features/home/daily.ts
    - app/features/home/__tests__/daily.test.ts
  modified:
    - app/features/profile/repository.ts
    - app/features/home/registry.ts
    - app/features/home/HomeTile.tsx
    - app/features/home/HomeScreen.tsx
    - app/features/home/HomeEditor.tsx
    - app/features/leyaana/LeyaanaScreen.tsx
    - app/features/home/__tests__/home.test.ts
    - app/features/profile/__tests__/profile.test.ts
---

# Phase quick-261204-qib Plan 01: Home content tiles Summary

Three new Home tiles (بركة اليوم, اسم الله اليوم, هصلي لمين النهارده) built from a pure `buildHomePeeks`, registered in the Homepage Editor, with saved layouts left untouched.

## What changed

- New tile kind `peek` (registry) rendered by `HomeTileBody`: accent title, optional bold heading, then lines clamped to the tile height.
- `daily.ts`: blessing and name use the existing pickers (personalise, strip Markdown, flatten to one line); prayers use `dailyPrayerPicks` (unprayed first, prayed-today last with a check mark). Empty states: «لسه مفيش محتوى النهارده», «لسه مفيش طلبات في تشفع».
- `repository.ts`: three ids added, content-tile rects (min 2x2; defaults 4x2, 4x2, 4x3). `normalizeHomeTiles` now places tools missing from a saved config at x 0 under the saved visible layout instead of at their default cell.
- `HomeScreen`: memoised peeks (refresh on return to Home and on `contentVersion`); Link href gets `params` when the registry entry has them.
- `HomeEditor`: `peeks` prop threaded to the tile body (memo comparator includes it); hidden-tools sheet is a `ScrollView` capped at 60% of window height.
- `LeyaanaScreen`: reads the `tab` search param against the `TABS` allow-list (fallback `verses`); `ToolTour` is skipped when a tab was requested.

## Deviations from Plan

- qid landed `dailyPrayerPicks` as "all pinned + up to 5 random", so the prayer tile can have more than 5 picks. No cap in `daily.ts`; the tile shows `h*2-1` lines (5 at the default 4x3, up to 7 at 4x4). Extra pins are clipped by tile height; the user can resize taller.
- Tasks were committed as planned; the tracer gate re-ran the tests/typecheck (green) before Task 2.
- No other deviations. No new dependency, migration, route or native change. No CHANGELOG.md exists.

## Verification

- `npx tsc --noEmit -p app/tsconfig.json`: clean.
- `npx vitest run` in `app`: 236 pass, 2 fail, both pre-existing and unrelated (guards: physical-direction classes in SpotlightTour.tsx; profile: gender phrasing `homeSubtitle`). Same two fail on main before this work.
- ESLint over `features/home`, `features/profile/repository.ts`, `features/leyaana/LeyaanaScreen.tsx`: 1 error + 7 warnings, same as baseline.
- `dailyPrayerPicks` selector gate (>= 2 occurrences in `daily.ts`): passes.

## Human checks

On one device with an existing saved layout:
1. Old tiles have not moved; the three new tiles are below them.
2. Each can be hidden (minus), re-added from the sheet (the sheet scrolls with many hidden tools), dragged and resized.
3. بركة اليوم and اسم الله اليوم open ليا أنا on البركات / أسماء الله respectively, showing the same item as the tile; the first-visit tour does not show then.
4. هصلي لمين النهارده lists the same picks as the تشفع widget; after «صليت» and returning Home the entry moves to the end with a check mark; tapping opens تشفع.
5. Check the three tiles in the app's other themes (qif seed-derived tokens) and with large font sizes.

## Notes for 261204-qic

The new tile ids are `dailyBlessing`, `dailyName`, `prayToday`.

## Known Stubs

None.

## Self-Check: PASSED

Commits 5e5db88 and 3314c5e exist; files above exist.
