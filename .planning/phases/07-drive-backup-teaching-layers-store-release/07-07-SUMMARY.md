---
phase: 07-drive-backup-teaching-layers-store-release
plan: 07
subsystem: help-teaching-layers
tags:
  - help
  - spotlight-tour
  - empty-state
  - rtl
  - a11y
dependency-graph:
  requires:
    - 07-05
  provides:
    - ToolTour
    - ToolEmptyState
    - TabPager.tabBarRef
  affects:
    - leyaana
    - memorize
    - intercession
    - gratitude
tech-stack:
  added: []
  patterns:
    - "One <ToolTour tool targetRefs/> per tool screen: MMKV tour_seen flag or ?replayTour=1, both Skip and Finish mark seen"
    - "One <ToolEmptyState tool icon onPress/> reading gender-aware copy from TOOL_HELP_CONTENT"
key-files:
  created:
    - app/features/help/ToolTour.tsx
    - app/features/help/ToolEmptyState.tsx
  modified:
    - app/features/leyaana/LeyaanaScreen.tsx
    - app/features/memorize/MemorizeScreen.tsx
    - app/features/intercession/IntercessionScreen.tsx
    - app/features/gratitude/GratitudeScreen.tsx
    - app/components/TabPager.tsx
decisions:
  - "Two thin wrappers (ToolTour, ToolEmptyState) instead of repeating tour/empty-state wiring in four screens."
  - "When a tool has no data, the TeachingEmptyState CTA replaces the screen's own primary add button, so there is exactly one primary CTA (Memorize, Intercession prayers tab)."
  - "Leyaana step 3 (browse) spotlights the tab strip via a new optional TabPager tabBarRef, because the history link sits below the fold."
requirements-completed:
  - HELP-01
  - HELP-02
  - HELP-03
status: complete
plan_head_before: 6751aa8
plan_head_after: 249eb0e6d32a328290c362e24fe7fe47662e3e77
commits: 2
actuals:
  tokens: 9000
  tasks: 2
  commits: 2
metrics:
  tasks: 2
  completed_date: "2026-11-26"
---

# Phase 7 Plan 07: Tool Screen Teaching Integration Summary

All four tool screens (ليا أنا, حفظ الآيات, تشفع, دفتر الشكر) now show a permanent `(?)` button to `/help/[tool]`, auto-launch a one-time `SpotlightTour` (replayable via `?replayTour=1`), and use `TeachingEmptyState` with the Egyptian Arabic copy from `TOOL_HELP_CONTENT`.

## Completed Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Leyaana + Memorize wiring (plus shared `ToolTour`, `ToolEmptyState`, `TabPager.tabBarRef`) | `55dc402` | `LeyaanaScreen.tsx`, `MemorizeScreen.tsx`, `help/ToolTour.tsx`, `help/ToolEmptyState.tsx`, `components/TabPager.tsx` |
| 2 | Intercession + Gratitude wiring | `249eb0e` | `IntercessionScreen.tsx`, `GratitudeScreen.tsx` |

## Tour targets (all `collapsable={false}`)

| Tool | Targets |
| ---- | ------- |
| leyaana | daily verse card, its star button, TabPager tab strip |
| memorize | add button (or the empty state when empty), stats grid, playlist (headphones) button |
| intercession | add-prayer CTA (or empty state), first prayer's "صليت" button, answered-prayers header button |
| gratitude | today input card, timeline/empty-state wrapper, settings button (reminder lives there) |

A missing/zero-size target (for example the first prayer's button when there are no prayers) falls back to the centered tooltip card already built into `SpotlightTour`, and «تخطي» is always available (T-07-11).

## Verification

- `bun run typecheck`: passed (root, admin, app).
- `bun run test`: 63 files / 408 tests passed (includes `app/__tests__/guards.test.ts`).
- ESLint on touched files: no new errors. Two pre-existing `react-hooks/set-state-in-effect` errors remain (`SpotlightTour.tsx` from 07-05, `MemorizeScreen.tsx` mount `reload()` effect).
- Not verified on a device: visual spotlight placement and RTL tooltip clamping (UI-SPEC "long-text" backstop).

## Deviations from Plan

**1. [Rule 3 - Blocking] Added two shared wrappers and a TabPager prop beyond the 4 listed files**
- **Issue:** Wiring the tour and empty state inline would have duplicated ~30 lines across four screens; the Leyaana "browse" step target (history link) sits below three verse cards and would be off-screen.
- **Fix:** `ToolTour.tsx`, `ToolEmptyState.tsx`, and an optional backwards-compatible `tabBarRef` on `TabPager`.
- **Commit:** `55dc402`

**2. Single-CTA rule changed two existing add buttons**
- Memorize header "أضف آية" and Intercession prayers-tab "أضف صلاة" are hidden while the list is empty; the empty-state CTA (`أضف أول آية` / `أضف أول صلاة`) replaces them. They return as soon as an item exists.

**3. Mixed-work files committed as hunks**
- `MemorizeScreen`, `IntercessionScreen`, `GratitudeScreen` carry earlier uncommitted work (KeyboardAvoidingView, people model, etc.). Only this plan's hunks were committed, by staging a HEAD-based blob with just these edits; the working-tree files were left untouched. The working tree as a whole passes `tsc`; the earlier uncommitted work stays uncommitted.

## Open Items

- Leyaana personal-items empty state (`PersonalItemsSection` in `PersonalItemDialog.tsx`) and the intercession People tab / Memorize "no search matches" states were left as-is: they are section-level or filter-miss states with their own CTA, not covered by the UI-SPEC copy table, and `PersonalItemDialog.tsx` has uncommitted foreign changes.
- Intercession header now has 5 icon buttons; check on a narrow device.
- Spotlight does not auto-scroll targets into view; the chosen targets are near the top of each screen.
- Device check of the tour in forced RTL (iOS + Android) is still outstanding.

## Known Stubs

None.

## Self-Check: PASSED

- `ToolTour.tsx`, `ToolEmptyState.tsx` exist; commits `55dc402` and `249eb0e` are in history.
