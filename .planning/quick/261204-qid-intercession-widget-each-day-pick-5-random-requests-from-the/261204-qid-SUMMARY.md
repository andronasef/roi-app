---
phase: quick-261204-qid
plan: 01
subsystem: widgets / intercession
tags: [widget, intercession, deterministic-selection, ios-timeline]
status: complete
commits: 2
plan_head_before: d293008190242a9d20e3251d241dc7f50ca97fcb
plan_head_after: 3c14325c705aff4afb34810431377c612fc457e5
provides:
  - "dailyPrayerPicks(list, todayKey, randomCount = 5) in app/features/intercession/models.ts"
  - "buildIntercessionWidgetTimeline(db, now, days = 7) in app/features/widgets/snapshot.ts"
key-files:
  modified:
    - app/features/intercession/models.ts
    - app/features/intercession/__tests__/intercession.test.ts
    - app/features/widgets/snapshot.ts
    - app/features/widgets/theme.ts
    - app/features/widgets/update.ios.ts
    - app/features/widgets/__tests__/widgets.test.ts
actuals:
  tasks: 2
  commits: 2
---

# Quick 261204-qid: Intercession widget, pinned plus 5 daily random picks

The existing تشفع widget now shows every pinned active prayer first, then 5 unpinned picks that stay the same all day and change the next local day. iOS gets a 7-day timeline so the picks roll over without opening the app. Android already re-renders from the DB.

## Selector signature (for 261204-qib)

```ts
// app/features/intercession/models.ts
export function dailyPrayerPicks<T extends {
  id: string; createdAt: number; pinnedAt: number | null;
  answeredAt: number | null; deletedAt: number | null;
}>(list: readonly T[], todayKey: string, randomCount = 5): T[]
```

Pure and deterministic. Returns pinned rows first (pinnedAt asc, then id), then up to `randomCount` unpinned rows. Tell the groups apart by `pinnedAt`. Accepts raw prayer rows and `PrayerWithStats`. Answered and deleted rows are dropped. Prayed state is ignored, so logging a prayer never changes the set. Prayers created before `todayKey` are ranked by `dailyPrayerRank`; ones created on or after it are appended by createdAt, so an addition only fills a free slot.

## Changes

- `models.ts`: `dailyPrayerPicks` plus doc comment with the stability rules.
- `snapshot.ts`: `buildIntercessionWidgetSnapshot` uses the selector. Output is a stable partition (unprayed picks first, prayed-today picks last). `remainingCount` is the number of unprayed picks in the selection. New `buildIntercessionWidgetTimeline` (7 entries, first at `now`, then local midnights via calendar arithmetic). `shuffleArray` is kept for the memorize snapshot.
- `theme.ts`: Android `maxVisiblePrayers` ceiling raised from 5 to 10.
- `update.ios.ts`: `IntercessionWidget.updateSnapshot` replaced with `updateTimeline`.
- Tests: 8 new selector tests, 3 new widget tests, the 6-prayer snapshot case updated (5 prayers, remaining 5), metrics assertion added.

## Verification

- `npx vitest run features/intercession features/widgets`: 2 files, 31 tests pass.
- `npx tsc --noEmit -p tsconfig.json`: clean.
- Full `npx vitest run`: 3 failures, all the known pre-existing ones (2 in `__tests__/guards.test.ts`, 1 in `features/profile/__tests__/profile.test.ts`). No new failures.
- ESLint on touched files: 0 errors (10 pre-existing import/first warnings in widgets.test.ts).

## Deviations from Plan

None. The plan was executed as written. Both tasks were committed as single commits each (tests and implementation together, not separate RED/GREEN commits).

## Human checks

On iOS and Android with 2 pinned and more than 5 unpinned prayers: the تشفع widget shows the 2 pinned first, then 5 others, and keeps the same names after reopening the app several times. After «صليت» the badge drops by one, the set stays and that row moves down. After moving the device date to tomorrow (iOS: without opening the app) the 5 random ones change and the pinned ones stay. A tall Android widget shows more than 5 rows.

## Known limits

- iOS holds the last timeline day's picks after 7 days without opening the app (`ponytail:` comment in `buildIntercessionWidgetTimeline`).
- iOS timeline stores 7 days of selections in App Group defaults (threat T-qid-01, accepted).

## Self-Check: PASSED

Both commits exist; the six files in files_modified are the only ones touched.
