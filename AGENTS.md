# Agent Instructions — روعي (Ro'i)

## Mandatory Rules

1. **Homepage Editor Integration (Every New Feature)**
   - Whenever any new user-facing feature, tool, or widget is added (Phase 5+), it **must** be registered and exposed in the **Homepage Editor** (`أدواتك` customizable home layout), allowing the user to show/hide, reorder, resize, and place it freely on the Homepage.
   - Do not ship a new top-level tool without wiring its entry into the Homepage Editor registry.

2. **Smooth Tabs (Any Tab-Like UI)**
   - Any tabbed / segmented view must use the shared `app/components/TabPager.tsx`: sliding underline indicator + horizontally sliding pages (tap or swipe, RTL-aware). Never ship instant/static tab switching with conditional rendering.
