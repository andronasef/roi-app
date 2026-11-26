---
phase: 06-memorization-daily-loop-widgets
plan: 06
subsystem: widgets
tags: [expo-widgets, swiftui, ios-widgets, snapshot, deep-linking, rtl]
requires:
  - phase: 06-04
    provides: Memorization repository, Home enablement, and due-today counts
  - phase: 06-05
    provides: Practice flow, audio playlist, and per-tool settings
provides:
  - Shared read-only Drizzle snapshot builders in app/features/widgets/snapshot.ts
  - 4 warm-paper RTL iOS expo-widgets (LeyaanaWidget, MemorizeWidget, IntercessionWidget, GratitudeWidget)
  - iOS pushAllWidgets(db) in app/features/widgets/update.ios.ts
  - App plugin registration for all 4 widgets in app/app.json (iOS & Android)
affects: [06-07, android-widgets, mutation-widget-push]
tech-stack:
  added: []
  patterns:
    - "Read-only Drizzle snapshot builders returning plain JSON props for WidgetKit (T-06-09)"
    - "Warm-paper RTL SwiftUI widgets with environment('locale', 'ar') and widgetURL('roi://<tool>?from=widget')"
key-files:
  created:
    - app/features/widgets/snapshot.ts
    - app/features/widgets/ios/LeyaanaWidget.tsx
    - app/features/widgets/ios/MemorizeWidget.tsx
    - app/features/widgets/ios/IntercessionWidget.tsx
    - app/features/widgets/ios/GratitudeWidget.tsx
  modified:
    - app/features/widgets/update.ios.ts
    - app/app.json
key-decisions:
  - "snapshot.ts is strictly read-only so both iOS pushAllWidgets and Android headless task handlers can reuse it safely"
  - "Replaced RoiSpike widget entries in app/app.json with the 4 production widgets while keeping pushSpikeWidget export in update.ios.ts for SpikeScreen compatibility"
requirements-completed: [WDG-01, WDG-02, WDG-03, WDG-04]
status: complete
commits: 2
plan_head_before: ef4e70067da5ec2d704701f0d5236f212a537795
plan_head_after: bc10494dc732ab5a3010cb9a49d9ad440afd49b2
completed: 2026-11-26
---

# Phase 06 Plan 06: Shared Widget Snapshots & iOS Widgets Summary

**Shared read-only Drizzle snapshot builders (`snapshot.ts`), 4 warm-paper RTL iOS `expo-widgets` (`LeyaanaWidget`, `MemorizeWidget`, `IntercessionWidget`, `GratitudeWidget`), iOS `pushAllWidgets(db)` in `update.ios.ts`, and `app/app.json` widget registration for iOS and Android.**

## Performance

- **Duration:** ~3 min
- **Tasks:** 2
- **Files created:** 5
- **Files modified:** 2

## Accomplishments

- Created `app/features/widgets/snapshot.ts` exporting `buildWidgetSnapshots(db, now)` and per-tool snapshot builders (`buildLeyaanaWidgetSnapshot`, `buildMemorizeWidgetSnapshot`, `buildIntercessionWidgetSnapshot`, `buildGratitudeWidgetSnapshot`) with direct-content display (`D-10`, no privacy masking in v1) and Egyptian Arabic empty-state copy.
- Created 4 SwiftUI iOS widgets in `app/features/widgets/ios/` (`LeyaanaWidget.tsx`, `MemorizeWidget.tsx`, `IntercessionWidget.tsx`, `GratitudeWidget.tsx`) using Ro'i's warm-paper light/dark palette (`#FAF5EB`/`#1D1A16`, `#F3ECDD`/`#28241F`, `#8B7B3C`/`#C2B26B`, `#2C2721`/`#ECE5D4`), forced RTL (`environment('locale', 'ar')`), responsive sizing across `systemSmall`/`systemMedium`/`systemLarge`, header open-in-app icon (`arrow.up.left.square`), and `widgetURL('roi://<tool>?from=widget')`.
- Implemented `pushAllWidgets(db)` in `app/features/widgets/update.ios.ts` calling `updateSnapshot` on all 4 `expo-widgets` instances while preserving `pushSpikeWidget(count)`.
- Registered all 4 widgets in `app/app.json` under both `expo-widgets` (`supportedFamilies: ["systemSmall", "systemMedium", "systemLarge"]`, `enableAndroid: false`) and `react-native-android-widget` (`resizeMode: "horizontal|vertical"`).

## Task Commits

1. **Task 1: Build shared widget snapshot builders and 4 iOS expo-widgets** — `6e542a9` (feat)
2. **Task 2: Implement iOS pushAllWidgets(db) and register all 4 widgets in app.json** — `bc10494` (feat)

## Decisions Made

- Kept `snapshot.ts` strictly read-only (no DB writes during snapshot generation) so it is safe for both iOS `pushAllWidgets(db)` and Android's headless SQLite task handler in Plan `06-07`.
- Replaced `RoiSpike` in `app/app.json` with the 4 production widgets while preserving `pushSpikeWidget` in `update.ios.ts` so `SpikeScreen` and `widgets.test.ts` continue to pass.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None.

## Verification

- `bun run test -- --project @roi/app app/features/widgets/__tests__/widgets.test.ts app/__tests__/guards.test.ts` — 14/14 tests passed (`widgets.test.ts`: 4/4, `guards.test.ts`: 10/10).
- `bun run typecheck` — passed with 0 errors across `tsconfig.json`, `admin/tsconfig.json`, and `app/tsconfig.json`.

## Self-Check: PASSED

- All 5 created files and 2 modified files verified on disk.
- Commits `6e542a9` and `bc10494` verified in git history (`HEAD`).
