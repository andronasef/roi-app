---
phase: quick-261204-qid
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - app/features/intercession/models.ts
  - app/features/intercession/__tests__/intercession.test.ts
  - app/features/widgets/snapshot.ts
  - app/features/widgets/theme.ts
  - app/features/widgets/update.ios.ts
  - app/features/widgets/__tests__/widgets.test.ts
autonomous: true
requirements: [261204-qid]
estimate:
  tokens: 40000
  raw_tokens: 40000
  tasks: 2
  confidence: low
must_haves:
  truths:
    - "The existing تشفع home-screen widget lists every pinned active prayer first, then 5 random picks from the unpinned active prayers (fewer only if fewer unpinned exist)."
    - "The selection is the same for the whole local day, however many times the app pushes or Android re-renders; a new local day gives a new random 5, on iOS too without opening the app (up to 7 days ahead)."
    - "Tapping «صليت» never changes the selection; prayed items sink below unprayed ones and the widget badge counts only unprayed items of the selection."
    - "Adding a prayer during the day never displaces an existing random pick; it only fills a free slot."
    - "No new widget or Homepage tool is created; the تشفع screen's own progress count and list are unchanged."
    - "dailyPrayerPicks is a pure exported selector that qib's «هصلي لمين النهارده» tile calls directly."
  artifacts:
    - "app/features/intercession/models.ts exports dailyPrayerPicks"
    - "app/features/widgets/snapshot.ts exports buildIntercessionWidgetTimeline"
  key_links:
    - from: app/features/widgets/snapshot.ts
      to: app/features/intercession/models.ts
      via: "buildIntercessionWidgetSnapshot calls dailyPrayerPicks"
    - from: app/features/widgets/update.ios.ts
      to: app/features/widgets/snapshot.ts
      via: "IntercessionWidget.updateTimeline is fed by buildIntercessionWidgetTimeline"
---

<objective>
Change the existing تشفع home-screen widget so it shows ALL pinned requests first, then 5 random picks from the unpinned requests, the same set all day. Total shown = pins + 5 (fewer random picks only when fewer unpinned requests exist).

Owner decision (261204-qid): no new widget. "Widget" is the existing OS widget `IntercessionWidget` (iOS expo-widgets and Android react-native-android-widget). It currently takes 5 with `shuffleArray` (Math.random), so the set changes on every push; and when any prayer is pinned it shows only pinned ones. This replaces both behaviors. The Homepage tile «هصلي لمين النهارده» is 261204-qib's; it calls the selector exported here. No Homepage Editor registration belongs to this item because no tool is added.

Design (reversible, no schema, no stored state):
- Deterministic from the local date key using the existing `dailyPrayerRank` hash, so the same on every push, on Android headless renders, and on a restored device.
- Pinned = all active pinned prayers, no cap. The random group is chosen from unpinned prayers only, so pinning or unpinning is the only action that can change the random group mid-day (pinning a pick moves it up and the next-ranked unpinned prayer fills the gap). That is an explicit user action.
- Badge: the widget's "N النهاردة" count becomes the number of unprayed prayers in this selection, so it matches the rows shown. The تشفع screen header («فاضل N من M») keeps using `countedPrayers` and is not touched.

Output: pure selector, widget snapshot wired to it, taller Android widgets can show more rows, 7-day iOS timeline, tests.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/features/intercession/models.ts
@app/features/widgets/snapshot.ts
@app/features/widgets/theme.ts
@app/features/widgets/update.ios.ts

Notes:
- None of the six files in files_modified had uncommitted changes at planning time. `app/features/intercession/IntercessionDialogs.tsx`, `app/app.json` and Home files do have uncommitted edits; do not touch or commit them.
- `localDateKey` comes from `@roi/shared` (local time, YYYY-MM-DD).
- The two native layouts (`features/widgets/ios/IntercessionWidget.tsx`, `features/widgets/android/IntercessionWidget.tsx`) keep the same prop shape and need no edit. They clip to what fits (iOS: small 2, medium 3, large 6 rows; Android: by height). Rows are ordered unprayed first so the remaining prayers stay visible on small sizes.
- Android already rolls over by itself: `updatePeriodMillis` 1800000 re-runs the headless task handler, which rebuilds from the DB.
- The Home screen tool-tile count (`loadSyncDailyCounts` in HomeScreen.tsx) is not the widget badge and is not touched here; qib decides what its tile shows.
- No new dependency, migration, setting, or CHANGELOG.md (none exists in the project).
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Pinned-plus-5 selector wired into the widget snapshot and Android row ceiling</name>
  <files>app/features/intercession/models.ts, app/features/intercession/__tests__/intercession.test.ts, app/features/widgets/snapshot.ts, app/features/widgets/theme.ts, app/features/widgets/__tests__/widgets.test.ts</files>
  <behavior>
    Selector (intercession.test.ts, reuse the existing makePrayer helper):
    - 20 unpinned active prayers: returns 5; same ids on a second call and when the input array is reversed.
    - Across 7 consecutive date keys the union of picked ids is larger than 5.
    - 3 pinned plus 20 unpinned: returns 8, the 3 pinned first (ordered by pinnedAt ascending, then id), then 5 unpinned; the 5 unpinned equal the picks from the same list without the pinned ones.
    - 9 pinned plus 2 unpinned: returns all 11 (no cap on pins; fewer random picks only because only 2 exist).
    - Empty input returns an empty array; fewer than 5 unpinned returns all of them.
    - Answered and soft-deleted rows are never returned, pinned or not.
    - Changing lastPrayedLocalDate on a pick leaves the returned ids and order unchanged.
    - With 5 or more older unpinned prayers, adding one created on todayKey leaves the picks unchanged; with 3 older unpinned ones, two added today fill slots 4 and 5 in createdAt order and a third added today is not returned.
    - Pinning one of the random picks moves it into the pinned group and the other 4 random picks stay, with the next-ranked unpinned prayer joining.
    Snapshot (widgets.test.ts):
    - The existing 6-unpinned-prayer case now expects 5 prayers, remainingCount 5 and the matching Arabic digit.
    - 2 pinned plus 8 unpinned: 7 prayers, the first two are the pinned ones, remainingCount 7.
    - After inserting a prayerEvents row for one pick with today's localDate: same id set, that id is last, remainingCount 6.
    - Two builds on the same day give identical id arrays.
    Metrics (widgets.test.ts): computeWidgetMetrics({ width: 320, height: 480 }).maxVisiblePrayers is greater than 5, and the existing small-not-above-large assertion still holds.
  </behavior>
  <action>
    Write the failing tests first, then implement.

    In models.ts export `dailyPrayerPicks(list, todayKey, randomCount = 5)`, generic over rows that carry id, createdAt, pinnedAt, answeredAt and deletedAt so it accepts raw prayer rows and PrayerWithStats, returning the same row type as a flat array: all pinned rows first, then up to `randomCount` unpinned rows. It must stay pure: no database, no clock read, no randomness, no mutation of the input. Drop rows with non-null answeredAt or deletedAt first. Pinned group order: pinnedAt ascending, then id. Unpinned group order: rows created before todayKey (compare `localDateKey` of createdAt with todayKey) first, by the existing `dailyPrayerRank(todayKey, id)`; then rows created on or after todayKey by createdAt ascending (append-only, so an addition never bumps a pick), final tie-break by id; take the first `randomCount`. Add a doc comment stating these stability rules and that consumers tell the groups apart by `pinnedAt`, since qib's tile relies on them.

    In snapshot.ts make `buildIntercessionWidgetSnapshot` take its list from `dailyPrayerPicks` applied to the rows it already queries, and remove the inline pinned/counted/pool logic and its shuffle use there (shuffleArray stays for the memorize snapshot). Output order is a stable partition of the selector's order: picks not yet prayed today first, then picks already prayed today. `remainingCount` and its Arabic form are the number of unprayed picks in the whole selection (pinned and random). Keep the snapshot shape and emptyText unchanged. Import the selector from models only, never from the intercession repository, which imports the widget updater and would create a cycle.

    In theme.ts, in computeWidgetMetrics, raise the ceiling on `maxVisiblePrayers` from 5 to 10 so a tall Android widget can show pins plus the 5 random picks; the height-derived row count still decides the real number.
  </action>
  <verify>
    <automated>cd /Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app && npx vitest run features/intercession features/widgets</automated>
  </verify>
  <done>Tests pass (baseline at planning time: 2 files, 20 tests, all green); the widget snapshot is deterministic per day and contains all pinned prayers plus 5 unpinned ones.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: iOS timeline so the picks roll over at midnight</name>
  <files>app/features/widgets/snapshot.ts, app/features/widgets/update.ios.ts, app/features/widgets/__tests__/widgets.test.ts</files>
  <behavior>
    - `buildIntercessionWidgetTimeline(db, now)` returns 7 entries; the first is dated `now`, each later one is local midnight of the following day.
    - Each entry's props equal `buildIntercessionWidgetSnapshot(db, entry.date)`.
    - A future-day entry has no prayed marks: remainingCount equals the number of selected prayers even if one was prayed today.
    - The pinned prayers appear in every entry; the random group may differ between days.
  </behavior>
  <action>
    iOS widgets cannot read the database, so the current single `updateSnapshot` would leave yesterday's picks on screen until the app is opened.

    In snapshot.ts export `buildIntercessionWidgetTimeline(db, now = new Date(), days = 7)` returning `{ date, props }` entries as described. Build future dates from year, month and day plus offset (not by adding 24h of milliseconds, which drifts across Egypt's DST change). Mark the 7-day horizon with a `ponytail:` comment: after 7 days without opening the app the widget holds the last day's picks; raise `days` if that matters.

    In update.ios.ts replace only the `IntercessionWidget.updateSnapshot` call with `IntercessionWidget.updateTimeline`, mapping each entry's props through the existing `dropNulls` with the same palettes merged in. Leave the other three widgets and update.ts (Android) as they are.
  </action>
  <verify>
    <automated>cd /Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app && npx vitest run features/intercession features/widgets && npx tsc --noEmit -p tsconfig.json</automated>
    <automated>cd /Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app && grep -v '^ *[/*]' features/widgets/update.ios.ts | grep -q 'IntercessionWidget.updateTimeline' [HEAD=0 EXPECT>=1]</automated>
    <human-check>On iOS and Android with 2 pinned and more than 5 unpinned prayers: the تشفع widget shows the 2 pinned first, then 5 others, and keeps the same names after reopening the app several times; after «صليت» the badge drops by one, the set stays and that row moves down; after moving the device date to tomorrow (iOS: without opening the app) the 5 random ones change and the pinned ones stay. A tall Android widget shows more than 5 rows.</human-check>
  </verify>
  <done>Tests and typecheck pass (typecheck is clean at planning time); iOS receives a 7-day timeline.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| app database -> OS widget storage / home screen | Prayer text and person names are visible on the home screen; iOS copies them into App Group defaults |

## STRIDE Threat Register

ASVS level 1, block on high.

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qid-01 | Information disclosure | iOS timeline stores 7 days of selections (all pinned plus 5 random per day) in App Group defaults | low | accept | Local to the device and the app's container; showing real content is the existing phase 6 D-10 decision. Size grows with the user's pin count, which is small. No network, logging or telemetry added. |
| T-qid-02 | Information disclosure | A future timeline entry can still show a prayer deleted or answered since the last push | low | accept | Every intercession mutation already calls pushAllWidgets, which replaces the whole timeline. |
| T-qid-03 | Denial of service | 7 snapshot builds per iOS push | low | accept | Local SQLite reads over a personal-size list; push is already fire-and-forget. |
| T-qid-SC | Tampering | npm/pip/cargo installs | high | mitigate | No packages are installed by this plan; adding one requires the package-legitimacy gate first. |
</threat_model>

<verification>
- `cd app && npx vitest run features/intercession features/widgets` passes.
- `cd app && npx tsc --noEmit -p tsconfig.json` passes.
- No new dependency, migration, setting, native widget layout edit, or Homepage Editor entry.
- The تشفع screen's list and its «فاضل N من M» count are unchanged (`countedPrayers` untouched).
</verification>

<success_criteria>
The تشفع widget shows all pinned requests, then the same 5 random unpinned requests all day, a fresh random 5 the next day on both platforms, with a badge that counts only the unprayed rows of that selection; `dailyPrayerPicks` is ready for 261204-qib.
</success_criteria>

<output>
Create `.planning/quick/261204-qid-intercession-widget-each-day-pick-5-random-requests-from-the/261204-qid-SUMMARY.md` when done. Record the selector signature for 261204-qib: `dailyPrayerPicks(list, todayKey, randomCount = 5)` in `app/features/intercession/models.ts`, returning pinned rows first then the random unpinned picks.
</output>
