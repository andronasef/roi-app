---
phase: quick-261204-qic
plan: 01
type: execute
wave: 2
depends_on: ["261204-qib"]
files_modified:
  - app/services/storage.ts
  - app/features/home/HomeScreen.tsx
  - app/features/home/HomeEditor.tsx
  - app/features/onboarding/OnboardingFlow.tsx
  - app/locales/ar.json
  - app/features/home/__tests__/home.test.ts
autonomous: true
must_haves:
  truths:
    - "An existing user whose app gained a tool sees a dot on the Home edit (pencil) button."
    - "In the Homepage Editor a notice names the new tools, and each one carries «جديد» on its grid tile or its add-sheet row."
    - "After the editor is closed (حفظ, إلغاء, or Android back) the dot, notice and badges are gone, also after an app restart."
    - "A fresh install, or a restore that goes through onboarding, shows nothing as new."
    - "A tool added later (HOME_TOOL_IDS + IMPLEMENTED_HOME_TOOLS + HOME_REGISTRY) is flagged as new with no extra step."
  artifacts:
    - app/services/storage.ts
    - app/features/home/HomeEditor.tsx
  key_links:
    - from: app/features/home/HomeScreen.tsx
      to: app/services/storage.ts
      via: "getNewHomeTools on mount, setHomeToolsSeen in stopEditing"
    - from: app/features/home/HomeScreen.tsx
      to: app/features/home/HomeEditor.tsx
      via: "newTools prop"
    - from: app/features/onboarding/OnboardingFlow.tsx
      to: app/services/storage.ts
      via: "setHomeToolsSeen in completeOnboarding"
---

<objective>
Tell the user when the app gained a Home tool: a dot on the edit button, and a notice plus «جديد» badges in the Homepage Editor, until the editor has been opened and closed once.

Purpose: new tools (starting with the three from 261204-qib) get noticed.
Output: two storage helpers, small UI additions, one unit test.

The tools registry already exists: `HOME_REGISTRY` in `app/features/home/registry.ts`, typed `Record<HomeToolId, HomeItemDef>`. Do NOT create a second registry, a per-tool `isNew` or version field, a new module, or a new badge dependency. Only the "which ids has this user seen" state is missing.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/features/home/registry.ts
@app/features/home/HomeEditor.tsx
@app/features/home/HomeScreen.tsx
@app/services/storage.ts
@app/features/home/__tests__/home.test.ts

Facts established at planning time (2026-12-04), before 261204-qib landed. Re-read the files, since qib changes the tool list.
- `HOME_TOOL_IDS` and `IMPLEMENTED_HOME_TOOLS` live in `app/features/profile/repository.ts`. `normalizeHomeTiles` there already appends any id missing from a saved layout as a visible tile, so new tools appear on Home by themselves. Leave that behavior as it is (or as qib leaves it); the badges below cover both visible and hidden tiles.
- `app/app/index.tsx` mounts `HomeScreen` only after onboarding finishes, so a mount-time read sees what onboarding wrote.
- Uncommitted edits exist in `app/features/home/HomeScreen.tsx` (safe-area insets for the exit toast) and `app/features/home/__tests__/home.test.ts` (safe-area mock). Keep those hunks; never revert or overwrite those files wholesale. If this runs in a worktree that lacks them, edit only the lines this plan needs so the merge stays clean.
- Baseline: `bun run test app/features/home app/features/onboarding` passes (3 files, 14 tests) and `tsc -p app/tsconfig.json` exits 0. `app/features/profile/__tests__/profile.test.ts` has 1 failing gender-copy test that predates this item; do not fix it here.
- Lint baseline for the four source files in this plan: 1 error and 1 warning, both already in `HomeScreen.tsx` (set-state-in-effect on the daily-counts effect, unused `TILE_CARD`). Add no new ones.
- The project has no CHANGELOG.md, so none to update.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Seen-tools state, wired from onboarding to the edit-button dot</name>
  <files>app/services/storage.ts, app/features/home/HomeScreen.tsx, app/features/onboarding/OnboardingFlow.tsx, app/locales/ar.json, app/features/home/__tests__/home.test.ts</files>
  <behavior>
    With "shipped" meaning the six ids dailyVerse, weeklyVerse, leyaana, memorize, intercession, gratitude:
    - Nothing stored: getNewHomeTools(shipped plus "futureTool") returns only "futureTool".
    - After setHomeToolsSeen with that same list: the same call returns an empty array.
    - Then passing one more id, "later": returns only "later".
    - STORAGE_KEYS.HOME_TOOLS_SEEN equals "pref.home_tools_seen".
  </behavior>
  <action>
Write the failing test first: a new `it` in `home.test.ts` that calls `mmkvStore.clear()` and covers the cases above (the file already mocks MMKV). Then implement.

In `app/services/storage.ts`, next to the other "seen" flags (device-local MMKV, not synced SQLite):
- Add `HOME_TOOLS_SEEN: 'pref.home_tools_seen'` to `STORAGE_KEYS`.
- Add a module constant holding the comma-joined baseline of exactly the six "shipped" ids listed in behavior. It is frozen: do NOT derive it from `HOME_TOOL_IDS` and do NOT add the ids introduced by 261204-qib or any later tool, otherwise upgrading users are never told about them. Say this in a one-line comment on the constant.
- `getNewHomeTools<T extends string>(ids: Iterable<T>): T[]` returns the ids absent from the stored comma-separated string, falling back to the baseline when nothing is stored.
- `setHomeToolsSeen(ids: Iterable<string>): void` stores the ids comma-joined.
Keep storage.ts free of imports from `features/`; callers pass the ids.

In `OnboardingFlow.tsx`, inside `completeOnboarding`, right after `setOnboardingCompleted(true)`, call `setHomeToolsSeen(IMPLEMENTED_HOME_TOOLS)` (value import from `../profile/repository`). This covers fresh installs and the restore path, which also ends in `completeOnboarding`. An upgrading user never re-runs it, so they fall back to the baseline.

In `ar.json` add `homeNewBadge` = "جديد" and `homeNewToolsNotice` = "أدوات جديدة:".

In `HomeScreen.tsx`:
- State `newTools` / `setNewTools`, lazily initialised with `getNewHomeTools(IMPLEMENTED_HOME_TOOLS)`.
- In `stopEditing`, for both save and cancel, call `setHomeToolsSeen(IMPLEMENTED_HOME_TOOLS)` and `setNewTools([])`. Android hardware back already goes through `stopEditing`. Do not mark seen when editing starts, or the badges would vanish before being read.
- On the pencil button, when `newTools` is not empty, render an accent dot (same look as the due dot in `HomeTile.tsx`: `absolute h-2 w-2 rounded-full bg-accent`, top 8, end 8) and extend its `accessibilityLabel` with `ar.homeNewToolsNotice` and the new tools' titles from `HOME_REGISTRY`. Keep `ar.homeEditAction` as the start of the label (an existing test reads it).

Extend the existing source-wiring test: HomeScreen source contains `getNewHomeTools` and `setHomeToolsSeen`; OnboardingFlow source contains `setHomeToolsSeen`.

No banner or popup on Home itself: the version-keyed announcement screen belongs to 261204-qig.
  </action>
  <verify>
    <automated>cd "$(git rev-parse --show-toplevel)" && bun run test app/features/home app/features/onboarding && ./node_modules/.bin/tsc -p app/tsconfig.json</automated>
  </verify>
  <done>Tests and typecheck pass; an existing install with an unseen tool shows the dot, and closing the editor removes it for good.</done>
</task>

<task type="auto">
  <name>Task 2: Notice and «جديد» badges inside the Homepage Editor</name>
  <files>app/features/home/HomeEditor.tsx, app/features/home/HomeScreen.tsx, app/features/home/__tests__/home.test.ts</files>
  <action>
Add a `newTools: readonly HomeToolId[]` prop to `HomeEditor` and pass HomeScreen's `newTools` into it. The editor only displays it; marking seen stays in `stopEditing` (Task 1), so badges last for the whole editing session.

In `HomeEditor.tsx`:
- Above the existing `ar.homeEditorHint` text, when `newTools` is not empty, a bordered accent card (`rounded-2xl border border-accent bg-accent/10 p-3`, `text-start` bold text) reading `ar.homeNewToolsNotice` followed by the new tools' `HOME_REGISTRY` titles joined with the Arabic comma.
- One small local `NewBadge` component (there is no shared badge in `app/components/ui`): a `rounded-full bg-accent px-2 py-0.5` View with `pointerEvents="none"` holding `ar.homeNewBadge` in `text-xs font-bold text-accent-foreground`.
- Grid tiles: pass `isNew` to `EditableTile`; when true, place the badge absolutely at the top end corner (top -8, end -6), clear of the hide and resize controls on the start side, and append `ar.homeNewBadge` to the tile's `accessibilityLabel`.
- Add sheet: for new hidden tools, show the badge beside the title and append `ar.homeNewBadge` to the row's `accessibilityLabel`.
Use logical start/end positioning only (RTL). Do not change the `Body` memo comparison, gestures, or layout math. The sheet's existing safe-area wrapping stays as is.

In `home.test.ts`, add to the source-wiring test that HomeEditor source contains `ar.homeNewBadge`.
  </action>
  <verify>
    <automated>cd "$(git rev-parse --show-toplevel)" && bun run test app/features/home app/features/onboarding && ./node_modules/.bin/tsc -p app/tsconfig.json</automated>
    <human-check>On one already-onboarded dev device after 261204-qib: Home shows the dot; the editor shows the notice and «جديد» on the three new tiles (also in the add sheet after hiding one with «−»), including at 1×1 size; after إلغاء nothing is marked, also after relaunch.</human-check>
  </verify>
  <done>Notice and badges render for exactly the unseen tools, in the grid and the add sheet; lint of the four source files shows no problems beyond the 1 error and 1 warning baseline.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| device storage to UI | A locally stored string of tool ids is read back; no network, no user input, no personal content |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qic-01 | Tampering | MMKV `pref.home_tools_seen` | low | accept | The value is only used for set membership against known ids; a corrupt value can at worst show or hide a badge |
| T-qic-02 | Information disclosure | seen-tools state | low | accept | Holds static tool ids only; not synced, not logged, not sent to telemetry |
| T-qic-SC | Tampering | npm/pip/cargo installs | high | mitigate | No packages are installed by this plan; adding one is out of scope |
</threat_model>

<verification>
- `bun run test app/features/home app/features/onboarding` passes.
- `tsc -p app/tsconfig.json` exits 0.
</verification>

<success_criteria>
All five must_haves truths hold, with no new registry, module or dependency.
</success_criteria>

<output>
Create `.planning/quick/261204-qic-tools-registry-a-registry-of-tools-so-when-a-new-tool-is-add/261204-qic-SUMMARY.md` when done
</output>
