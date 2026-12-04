---
phase: quick-261204-qib
plan: 01
type: execute
wave: 2
depends_on: ["261204-qid"]
files_modified:
  - app/features/profile/repository.ts
  - app/features/profile/__tests__/profile.test.ts
  - app/features/home/registry.ts
  - app/features/home/daily.ts
  - app/features/home/HomeTile.tsx
  - app/features/home/HomeScreen.tsx
  - app/features/home/HomeEditor.tsx
  - app/features/home/__tests__/daily.test.ts
  - app/features/home/__tests__/home.test.ts
  - app/features/leyaana/LeyaanaScreen.tsx
autonomous: true
requirements: [261204-qib]
must_haves:
  truths:
    - "Home shows three new tiles: بركة اليوم, اسم الله اليوم and هصلي لمين النهارده, each with today's real content."
    - "Each of the three can be hidden, re-added, moved and resized in the Homepage Editor like any other tile."
    - "The blessing and name tiles open ليا أنا on their own tab and show the same item that tab shows today; the prayer tile opens تشفع."
    - "هصلي لمين النهارده lists the same daily picks as the تشفع widget (qid's selector), unprayed first."
    - "A user with a saved layout keeps every existing tile where it was; new tiles appear below it."
  artifacts:
    - "app/features/home/daily.ts exports buildHomePeeks (pure, display-ready tile content)"
    - "app/features/home/registry.ts has entries dailyBlessing, dailyName, prayToday"
  key_links:
    - from: app/features/home/HomeScreen.tsx
      to: app/features/home/daily.ts
      via: "memoised buildHomePeeks result passed to HomeTileBody and HomeEditor"
    - from: app/features/home/daily.ts
      to: app/features/intercession/models.ts
      via: "dailyPrayerPicks"
    - from: app/features/home/registry.ts
      to: app/features/leyaana/LeyaanaScreen.tsx
      via: "tab route param (names or blessings)"
---

<objective>
Add three in-app Homepage tiles (بركة اليوم, اسم الله اليوم, هصلي لمين النهارده), each registered in the Homepage Editor (أدواتك).

Decisions (planner discretion):
- "Tools/widgets" means in-app Home tiles. Native OS widgets are not touched.
- Content comes from existing pickers (`pickDailyBlessing`, `pickDailyNameOfGod`) and from qid's `dailyPrayerPicks`. No new selection logic, setting, table or package. That is why this item depends on 261204-qid.
- The three are content tiles: minimum 2x2, like verse tiles. Default 4x2; the prayer tile defaults to 4x3 so all 5 picks fit.
- Visible by default. On an existing saved layout they are appended below it.
- No "new" indicator here: that is 261204-qic, which should run after this item.

Output: one pure content builder, three registry entries, one new tile kind, tests.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/features/profile/repository.ts
@app/features/home/registry.ts
@app/features/home/HomeTile.tsx
@app/features/home/HomeScreen.tsx
@app/features/home/HomeEditor.tsx
@.planning/quick/261204-qid-intercession-widget-each-day-pick-5-random-requests-from-the/261204-qid-SUMMARY.md

Existing APIs to reuse:
- `features/leyaana/catalog.ts`: `pickDailyBlessing(db, now)` returns `BlessingRow | null`; `pickDailyNameOfGod(db, now)` returns `NameOfGodRow | null`.
- `features/leyaana/copy.ts`: `stripMarkdownForCopy(md)`. `@roi/shared`: `personalize({ text, textFemale }, profile)`, `localDateKey(date)`.
- `features/intercession/repository.ts`: `listPrayersWithStats(db)`.
- `features/intercession/models.ts` (added by qid): `dailyPrayerPicks(list, todayKey, count = 5)`, pure, drops answered and deleted rows, stable for the day.
- `features/home/grid.ts`: `rows(layout)` returns the occupied row count.

Uncommitted edits at planning time: `app/features/home/HomeScreen.tsx`, `app/features/home/__tests__/home.test.ts` and `app/features/leyaana/LeyaanaScreen.tsx`. Build on top of the on-disk versions and do not revert those changes. If running in a worktree that lacks them (HomeScreen has no `useSafeAreaInsets`), report it before editing. The other files in files_modified were clean.

Baselines at planning time (before qid): `features/home` 9/9 pass; `tsc` clean; full app suite 190 pass, 3 fail (guards: physical-direction classes in SpotlightTour.tsx, hex colours in GoogleLogoIcon.tsx; profile: gender phrasing). Those 3 are not this item's job. ESLint over `features/home`, `features/profile/repository.ts`, `features/leyaana/LeyaanaScreen.tsx`: 1 error, 7 warnings already.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: بركة اليوم end to end (id, upgrade placement, content, tile, editor, tap-through)</name>
  <files>app/features/profile/repository.ts, app/features/home/registry.ts, app/features/home/daily.ts, app/features/home/HomeTile.tsx, app/features/home/HomeScreen.tsx, app/features/home/HomeEditor.tsx, app/features/leyaana/LeyaanaScreen.tsx, app/features/home/__tests__/daily.test.ts, app/features/home/__tests__/home.test.ts, app/features/profile/__tests__/profile.test.ts</files>
  <reversibility rating="costly">The new tile id is persisted in the synced `home_tiles` setting. Removing or renaming it later, or reading it from an older build, fails the id enum and resets the layout to default.</reversibility>
  <behavior>
    - daily.test.ts: a blessing row gives heading equal to its title and one line with Markdown stripped, line breaks collapsed to spaces and the name token personalised; a female profile gets the female text; a null row gives no heading and the single line «لسه مفيش محتوى النهارده».
    - profile.test.ts, new test whose name contains "home tiles": store (insert the settings row directly) a custom six-tile grid layout that already occupies the rows where the new tile's default rect would be. After `readHomeTiles`, all six rects are unchanged and `dailyBlessing` is visible, at x 0, with y equal to the old bottom row.
    - Existing assertions in home.test.ts and profile.test.ts that list or count all tiles include `dailyBlessing` last. Rename the "all 6 canonical home tiles" test to drop the number.
  </behavior>
  <action>
    Write the failing tests first.

    repository.ts: append `dailyBlessing` to `HOME_TOOL_IDS` and `IMPLEMENTED_HOME_TOOLS`; give it size M in `DEFAULT_TILE_SIZE`. Rename `VERSE_TOOLS` to `CONTENT_TOOLS` and add the new id, so it gets the 2x2 minimum and the content-tile rects. In `normalizeHomeTiles`, a tool missing from the stored config must be placed under the saved layout instead of at its default cell (today the default cell can push the user's tiles down): start a running bottom at `rows` of the stored visible tiles that pass `hasGrid`, give each missing tool its default tile with x 0 and y equal to that bottom, then advance the bottom by its height. Import `rows` from the grid module.

    daily.ts (new, pure, type-only imports from catalog and profile so tests need no mocks): export interface `HomePeek` with optional `heading` and a `lines` string array, type `HomePeeks` (partial record by `HomeToolId`), and `buildHomePeeks(input, profile, todayKey)` where input holds `blessing` (row or null). Personalise first, then strip Markdown, then collapse whitespace. `todayKey` is used by Task 2.

    registry.ts: add kind `peek` and an optional `params` field typed as a tab of `names` or `blessings`. Entry `dailyBlessing`: title «بركة اليوم», subtitle «بركة جديدة كل يوم», icon `Gift`, route `ROUTES.leyaana`, params tab `blessings`, kind `peek`.

    HomeTile.tsx: accept an optional `peek` prop. For kind `peek`, mirror the verse branch layout (accent title label, `p-4`, `gap-1.5`), then the optional heading as a one-line bold foreground Text, then the first `h * 2 - 1` entries of `lines` as muted-or-foreground small Text. Each line is clamped to `h * 2 - 2` lines when there is a heading and to 1 line when there is not. Use theme token classes and logical `text-start` only (repo guard tests).

    HomeScreen.tsx: build peeks in a `useMemo` keyed on profile, a new refresh tick and `contentVersion`, reading `new Date(deviceClock.now())` once for both the picker and `localDateKey`. Bump the tick inside the existing not-first-focus callback. Pass `peek` by tile id to `HomeTileBody` and the whole map to `HomeEditor`. When the registry entry has `params`, the Link href is an object with `pathname` and `params`, otherwise the plain route. Keep Link push (AGENTS.md rule 3).

    HomeEditor.tsx: take a `peeks` prop, thread it through `EditableTile` to `Body`, and include `peek` identity in the `Body` memo comparator. The add sheet can now hold up to 8 hidden tools and overflow a small phone, so wrap its list of hidden tools in a `ScrollView` with max height 60 percent of the window and `gap-3` content.

    LeyaanaScreen.tsx: read the `tab` search param with `useLocalSearchParams`; initialise `activeTab` to the matching `TABS` id, falling back to `verses` for anything else (deep links are untrusted). Render `ToolTour` only when there is no `tab` param, because its first-visit spotlight points at the verses tab; it will still show on the next normal visit.
  </action>
  <verify>
    <automated>cd app && npx vitest run features/home && npx vitest run features/profile -t "home tiles" && npx vitest run __tests__/guards.test.ts -t "Homepage Editor registry" && npx tsc --noEmit -p tsconfig.json</automated>
  </verify>
  <done>بركة اليوم shows on Home, is editable in the Homepage Editor, opens the البركات tab; an existing layout is not moved; tests and typecheck pass.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: اسم الله اليوم and هصلي لمين النهارده</name>
  <files>app/features/profile/repository.ts, app/features/home/registry.ts, app/features/home/daily.ts, app/features/home/HomeScreen.tsx, app/features/home/__tests__/daily.test.ts, app/features/home/__tests__/home.test.ts, app/features/profile/__tests__/profile.test.ts</files>
  <precondition>`app/features/intercession/models.ts` exports `dailyPrayerPicks` (261204-qid is merged). If not, stop and report; do not write a second selector.</precondition>
  <behavior>
    - Name of God: same shaping as the blessing (title as heading, personalised stripped body; same empty line when null).
    - Prayers: with 7 active prayers, `prayToday.lines` has 5 entries matching `dailyPrayerPicks(prayers, todayKey)`, no heading; a line is "person: body", or just the body when there is no person name.
    - A pick whose `lastPrayedLocalDate` equals todayKey moves after the unprayed ones and is prefixed with «✓ »; the set of picks does not change.
    - No active prayers: single line «لسه مفيش طلبات في تشفع».
    - The upgrade test covers all three new ids: stacked below the old layout without overlap; existing tile-list assertions end with dailyBlessing, dailyName, prayToday.
  </behavior>
  <action>
    Extend the tests first.

    repository.ts: append `dailyName` then `prayToday` to the ids and the implemented set, add both to `CONTENT_TOOLS`; default size M for `dailyName`, L for `prayToday`.

    registry.ts: `dailyName` has title «اسم الله اليوم», subtitle «اسم من أسماء الله كل يوم», icon `Crown`, route `ROUTES.leyaana`, params tab `names`, kind `peek`. `prayToday` has title «هصلي لمين النهارده», subtitle «خمس طلبات لكل يوم», icon `HandHeart`, route `ROUTES.intercession`, kind `peek`.

    daily.ts: input gains `name` (row or null) and `prayers` (PrayerWithStats array). Take the prayer picks from `dailyPrayerPicks` in intercession models (not from the repository, which pulls in the widget updater), order unprayed first like the widget does, and format as in behavior.

    HomeScreen.tsx: pass `pickDailyNameOfGod` and `listPrayersWithStats` results into `buildHomePeeks`. Focus refresh from Task 1 already updates the tile after praying.

    Leave the existing تشفع tile and its count (`countedPrayers`) unchanged.
  </action>
  <verify>
    <automated>cd app && npx vitest run features/home features/intercession && npx vitest run features/profile -t "home tiles" && npx vitest run __tests__/guards.test.ts -t "Homepage Editor registry" && npx tsc --noEmit -p tsconfig.json</automated>
    <automated>cd app && test "$(grep -c dailyPrayerPicks features/home/daily.ts)" -ge 2</automated>
    <human-check>On one device with an existing layout: old tiles have not moved and the three new ones are below them. Each can be hidden, re-added from the sheet, dragged and resized. Blessing and name tiles open their own ليا أنا tab with the same item; the prayer tile lists up to 5 requests and shows «✓» after «صليت» and returning Home.</human-check>
  </verify>
  <done>All three tiles work and are registered in the Homepage Editor. The selector gate is [HEAD=file absent EXPECT>=2] (import plus call).</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| deep link -> ليا أنا screen | The `tab` route param is attacker-controllable via the app scheme |
| local prayer data -> Home screen | Prayer text and person names become visible on the first screen |

## STRIDE Threat Register

ASVS level 1, block on high.

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qib-01 | Tampering | `tab` param in LeyaanaScreen | low | mitigate | Allow-list against `TABS` ids; anything else falls back to `verses`. |
| T-qib-02 | Information disclosure | prayToday tile shows names and requests to onlookers | medium | accept | It is the requested feature; the tile can be hidden in the editor and the app lock still covers Home. No network, logging or telemetry added. |
| T-qib-03 | Tampering | stored `home_tiles` setting | low | accept | Existing zod parse with default fallback is unchanged. |
| T-qib-SC | Tampering | npm/pip/cargo installs | high | mitigate | No packages are installed; adding one requires the package-legitimacy gate first. |
</threat_model>

<verification>
- `bun run test --project @roi/app` from the repo root: no failures beyond the 3 pre-existing ones listed in context.
- `cd app && npx tsc --noEmit -p tsconfig.json` passes.
- `cd app && npx eslint features/home features/profile/repository.ts features/leyaana/LeyaanaScreen.tsx`: no more than the baseline 1 error, 7 warnings.
- No new dependency, migration, route or native change. No CHANGELOG.md exists, so none to update.
</verification>

<success_criteria>
The three tiles show today's content, are fully managed from أدواتك, open the right place, and do not disturb an existing layout.
</success_criteria>

<output>
Create `.planning/quick/261204-qib-home-tools-add-more-homepage-tools-widgets-today-s-blessing/261204-qib-SUMMARY.md` when done. Note for 261204-qic that the new ids are `dailyBlessing`, `dailyName`, `prayToday`.
</output>
