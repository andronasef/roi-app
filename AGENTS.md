# Agent Instructions — روعي (Ro'i)

## Mandatory Rules

1. **Homepage Editor Integration (Every New Feature)**
   - Whenever any new user-facing feature, tool, or widget is added (Phase 5+), it **must** be registered and exposed in the **Homepage Editor** (`أدواتك` customizable home layout), allowing the user to show/hide, reorder, resize, and place it freely on the Homepage.
   - Do not ship a new top-level tool without wiring its entry into the Homepage Editor registry.

2. **Smooth Tabs (Any Tab-Like UI)**
   - Any tabbed / segmented view must use the shared `app/components/TabPager.tsx`: sliding underline indicator + horizontally sliding pages (tap or swipe, RTL-aware). Never ship instant/static tab switching with conditional rendering.

3. **Push Transition (Every Screen)**
   - Every screen must open and close with the shared push/pop transition (`SCREEN_OPTIONS` in `app/constants/navigation.ts`, applied by the root `Stack`). Any nested `_layout.tsx` Stack must reuse it too.
   - Navigate forward only with `router.push` / `<Link href>`. Don't use `router.replace` or `<Redirect>` for normal navigation (it skips the transition); `replace` is only for the no-history fallback in `BackButton`.
   - Never ship a full-screen view as a conditional render or a custom overlay in place of a route.
