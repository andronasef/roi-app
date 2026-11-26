# Agent Instructions — روعي (Ro'i)

## Mandatory Rules

1. **Homepage Editor Integration (Every New Feature)**
   - Whenever any new user-facing feature, tool, or widget is added (Phase 5+), it **must** be registered and exposed in the **Homepage Editor** (`أدواتك` customizable home layout), allowing the user to show/hide, reorder, resize, and place it freely on the Homepage.
   - Do not ship a new top-level tool without wiring its entry into the Homepage Editor registry.

2. **Smooth Tabs (Any Tab-Like UI)**
   - Any tabbed / segmented view must use the shared `app/components/TabPager.tsx`: sliding underline indicator + horizontally sliding pages (tap or swipe, RTL-aware). Never ship instant/static tab switching with conditional rendering.

3. **Post-Phase 7 (`S7`, formerly `S9` — final phase) Follow-Up Reminder**
   - Immediately upon completing **Phase 7 (`S7`, the final phase)**, read `.planning/POST-S9-NOTES.md` and present all queued product, UX, and bug-fix items to the user for review and prioritization.
