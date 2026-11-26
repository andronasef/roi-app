---
phase: 07-drive-backup-teaching-layers-store-release
plan: 05
subsystem: help-teaching-layers
tags:
  - help
  - spotlight-tour
  - empty-state
  - rtl
  - a11y
dependency-graph:
  requires:
    - 07-02
  provides:
    - TOOL_HELP_CONTENT
    - SpotlightTour
    - TeachingEmptyState
    - ToolHelpButton
    - ToolHelpScreen
    - /help/[tool]
  affects:
    - leyaana
    - memorize
    - intercession
    - gratitude
tech-stack:
  added: []
  patterns:
    - "Custom RTL-safe spotlight coach marks via measureInWindow + Reanimated (ReduceMotion.System)"
    - "Parameterized Expo Router /help/[tool] route with whitelist validation (resolveToolId)"
    - "Gender-aware Egyptian Arabic help & empty-state registry"
key-files:
  created:
    - app/features/help/help-content.ts
    - app/features/help/ToolHelpButton.tsx
    - app/features/help/ToolHelpScreen.tsx
    - app/app/help/[tool].tsx
    - app/features/help/SpotlightTour.tsx
    - app/components/TeachingEmptyState.tsx
    - app/features/help/__tests__/help-content.test.ts
  modified: []
decisions:
  - "Replay Tour clears tour_seen_<tool> in MMKV and navigates with ?replayTour=1 so both focus-based and param-based tool triggers work."
  - "SpotlightTour falls back to a centered tooltip card when a target ref is unavailable or measures 0x0."
metrics:
  tasks: 3
  commits: 3
  completed_date: "2026-11-26"
status: complete
---

# Phase 7 Plan 05: Teaching Layers (`SpotlightTour`, `TeachingEmptyState`, `/help/[tool]`) Summary

Built the reusable Teaching Layers system for all four tools (`leyaana`, `memorize`, `intercession`, `gratitude`) with gender-aware Egyptian Arabic copy, an RTL-safe `measureInWindow` + Reanimated spotlight overlay, a unified `TeachingEmptyState` component, and a parameterized `/help/[tool]` screen with FAQ shortcut chips and collapsible accordions.

## Completed Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Create `TOOL_HELP_CONTENT` registry, `ToolHelpButton`, `ToolHelpScreen`, and `/help/[tool]` route | `7845d64` | `app/features/help/help-content.ts`, `app/features/help/ToolHelpButton.tsx`, `app/features/help/ToolHelpScreen.tsx`, `app/app/help/[tool].tsx`, `app/features/help/__tests__/help-content.test.ts` |
| 2 | Build custom RTL `SpotlightTour` coach-mark overlay | `4c7ea53` | `app/features/help/SpotlightTour.tsx` |
| 3 | Build unified `TeachingEmptyState` component | `8f476e5` | `app/components/TeachingEmptyState.tsx` |

## Verification Results

- `bun run test -- app/__tests__/guards.test.ts app/features/help/__tests__/help-content.test.ts`: **13 passed** (2 test files: `help-content.test.ts` 3/3, `guards.test.ts` 10/10).
- `bun run typecheck`: Passed on Task 1 (`7845d64`). On final run after Tasks 2–3, `tsc` reported 0 errors in all Plan 07-05 files and 2 pre-existing/parallel-plan errors in `app/features/sync/drive-sync.ts` (`Cannot find name 'track'`).

## Deviations from Plan

None — plan executed as written.

## Self-Check: PASSED

- All 7 created files exist on disk.
- All 3 task commits (`7845d64`, `4c7ea53`, `8f476e5`) exist in git history.
