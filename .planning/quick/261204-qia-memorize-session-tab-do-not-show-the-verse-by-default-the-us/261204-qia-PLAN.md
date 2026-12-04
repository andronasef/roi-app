---
phase: quick-261204-qia
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - app/features/memorize/PracticeFlowScreen.tsx
autonomous: true
must_haves:
  truths:
    - "On the إخفاء تدريجي tab, a verse opens with no chip selected and none of its words or blanks on screen; only the reference and a short prompt show."
    - "Picking إخفاء ٢٥٪, إخفاء ٥٠٪ or إخفاء الكل shows the verse with that hiding applied."
    - "إظهار الكل is never preselected; it shows the full verse only when tapped."
    - "Every new verse in a review session, and every reload of the screen, starts hidden with no selection."
  artifacts:
    - path: app/features/memorize/PracticeFlowScreen.tsx
      provides: "Nullable reveal selection (null = nothing picked, verse not rendered)"
  key_links:
    - from: app/features/memorize/PracticeFlowScreen.tsx
      to: app/features/memorize/PracticeFlowScreen.tsx
      via: "resetPracticeForVerse clears the reveal selection; revealPage gates the word list on it"
---

<objective>
In the memorize practice screen, the "إخفاء تدريجي" tab must not show the verse until the user picks how much to hide. Then the verse appears with that hiding applied. No chip is selected by default, "إظهار الكل" included.

Purpose: the challenge is spoiled if the verse is on screen before the user chooses a difficulty.
Output: a small edit to one file. No new components, dependencies, strings files or schema changes.

Current behaviour on disk: the reveal state starts at 25, so the verse is visible immediately with the 25% chip selected, and the choice carries over to the next verse in the session.

Working tree: `app/features/memorize/PracticeFlowScreen.tsx` is clean (not among the uncommitted edits) at planning time.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/features/memorize/PracticeFlowScreen.tsx
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Hide the verse on the إخفاء تدريجي tab until a hide level is picked</name>
  <files>app/features/memorize/PracticeFlowScreen.tsx</files>
  <read_first>app/features/memorize/PracticeFlowScreen.tsx (reveal state, resetPracticeForVerse, hiddenIndices, revealPage); buildRevealIndices and RevealPercent in app/features/memorize/models.ts</read_first>
  <action>
All edits are in PracticeFlowScreen.tsx. Leave models.ts alone: RevealPercent keeps its four values and the "nothing picked" case is `null` in screen state only.

1. Type the `revealPercent` state as RevealPercent or null, starting at null (it currently starts at 25).
2. In `resetPracticeForVerse`, set the reveal selection back to null, next to the existing reset of the tapped words. This one function already covers both the session advancing to the next verse and the screen reloading on focus, so add no other reset.
3. In the `hiddenIndices` memo, pass `revealPercent ?? 0` to `buildRevealIndices` to satisfy its type.
4. In `revealPage`, keep the card and the `currentVerse.ref` line. Below the reference, when `revealPercent === null`, render one centered muted `Text` (classes in the style of the file: text-center, text-base, text-muted-foreground, some vertical padding) reading: الآية هتظهر بعد اختيار نسبة الإخفاء. The wording is gender-neutral on purpose, so no profile.gender branch is needed. Otherwise render the existing word list unchanged.

The null check must be a strict comparison with null, never a truthiness test: the value 0 is the "إظهار الكل" choice, and a falsy check would keep the verse hidden after tapping it.

Keep all four chips, their order and `handleSelectRevealPercent` as they are. With a null state no chip matches, so none renders as selected; "إظهار الكل" stays available as an explicit tap only. Switching between the practice tabs on the same verse keeps the user's choice. The flashcard, typing and audio tabs are out of scope.

There is no CHANGELOG.md in the repo, so do not create one.
  </action>
  <verify>
    <automated>F=app/features/memorize/PracticeFlowScreen.tsx; code() { grep -v '^[[:space:]]*//' "$F"; }; test "$(code | grep -cF 'useState<RevealPercent>(25)')" -eq 0 && test "$(code | grep -cF 'useState<RevealPercent | null>(')" -eq 1 && test "$(code | grep -cF 'setRevealPercent(null)')" -eq 1 && test "$(code | grep -cF 'revealPercent === null')" -ge 1 && test "$(code | grep -cF 'الآية هتظهر بعد اختيار نسبة الإخفاء')" -eq 1 && npx --no-install tsc -p app/tsconfig.json --noEmit && (cd app && npx --no-install eslint features/memorize/PracticeFlowScreen.tsx) && npx --no-install vitest run app/features/memorize</automated>
    <!-- Run from the repo root. Baselines for the five counts, in order: [HEAD=1 EXPECT==0] [HEAD=0 EXPECT==1] [HEAD=0 EXPECT==1] [HEAD=0 EXPECT>=1] [HEAD=0 EXPECT==1]. tsc, eslint exit 0 and 12 memorize tests pass at HEAD. -->
    <human-check>On one simulator or emulator, open a review session and go to إخفاء تدريجي: no chip highlighted, no verse words, prompt visible. Tap each of ٢٥٪, ٥٠٪, إخفاء الكل: verse appears with that hiding. Tap إظهار الكل: full verse. Then rate the card on فلاش كارد and return: the next verse is hidden again with no chip selected.</human-check>
  </verify>
  <done>Opening the tab shows no verse and no selected chip; each chip shows the verse with its hiding level; a new verse starts hidden again; typecheck, lint and memorize tests pass.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| none new | Local view state only; no new input, storage, network or permission |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qia-01 | Information disclosure | revealPage in PracticeFlowScreen.tsx | low | accept | Only changes when local verse text is rendered; nothing leaves the device and nothing is logged |
| T-qia-SC | Tampering | npm/pip/cargo installs | high | mitigate | No package installs in this plan; any install would require the package-legitimacy gate and a blocking human checkpoint |
</threat_model>

<verification>
The Task 1 automated command passes from the repo root, and the human check confirms the hidden-until-picked flow in RTL.
</verification>

<success_criteria>
The verse on the إخفاء تدريجي tab is never visible before an explicit chip tap, for the first verse and every following one.
</success_criteria>

<output>
Create `.planning/quick/261204-qia-memorize-session-tab-do-not-show-the-verse-by-default-the-us/261204-qia-SUMMARY.md` when done
</output>
