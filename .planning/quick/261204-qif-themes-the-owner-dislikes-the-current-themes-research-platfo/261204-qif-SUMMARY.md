---
phase: quick-261204-qif
plan: 01
status: complete
subsystem: theming
tags: [theme, oklch, material3, widgets, android-launch]
commits: 3
plan_head_before: 42019ca
plan_head_after: 4fe11a8df10b3d2b6442dc5667d3142db8bcb589
key-files:
  modified:
    - app/constants/appearance.ts
    - app/global.css
    - app/services/storage.ts
    - app/hooks/use-appearance.ts
    - app/features/widgets/theme.ts
    - app/features/widgets/ios/*Widget.tsx
    - app/features/settings/AppearanceSettings.tsx
    - app/features/settings/ColorPickerDialog.tsx
    - app/app/_layout.tsx
    - app/app.config.js
---

# Quick 261204-qif: seed-colour theme

One seed colour now derives every theme token (OKLCH + Material 3 tone ladder), for light and dark, with AA contrast guaranteed for any seed.

## What changed

- **Task 1** (75bffd9): `deriveScheme(seed, isDark)` ported from the reference file into `app/constants/appearance.ts`; `ACCENTS` are seeds; `BASE` is derived from the default seed and `global.css` regenerated from it (default light button is #8A5000). Surface presets removed; `getAccent` folds a legacy `pref.theme_preset` into the seed once ("vibrant" with no or default accent becomes blue) and removes the key. Widgets (`resolveWidgetPalette`) and the settings swatches use the derived scheme; `hslToHex` moved to `appearance.ts` and is re-exported from `widgets/theme.ts`. Mode radio group stays first in the appearance card, swatches below.
- **Task 2** (f383827): colour picker is hue + saturation only (lightness fixed at 50), its preview pill and apply button show the derived primary and on-primary of the active mode. Labels: فاتح / غامق / حسب الجهاز (`options.ts` now uses `ar.themeSystem`), heading «لون التطبيق»; removed `presetLabel` and `customColorLightness`. `ThemedSwitch` off-track uses `input`; dialog and Homepage Editor sheet use `bg-popover`.
- **Task 3** (4fe11a8): `colorScheme.set(getThemePreference())` at module scope; navigation `ThemeProvider` coloured from the derived scheme around the `Stack`; `app.config.js` adds `withAndroidThemeColors` (light #FFF7F0, night #16120D for window and splash backgrounds); iOS widget fallback hexes replaced by the default-seed values; drift test ties app.config.js and the four iOS widgets to `BASE`.

## Tests

- New guards (in "theme colour guards"): contrast sweep (1000+ seeds x 2 modes x 25 pairs, 0 failures), seed-drives-surfaces, launch-colour and iOS-fallback drift. Widgets test: palette resolution without preset, preset migration (4 cases), iOS source assertion updated.
- Full `vitest run`: 443 pass, 4 fail, all pre-existing and unrelated: 2 in `@roi/backend` (admin-auth, suggestions), `guards.test.ts` physical-direction (SpotlightTour.tsx), `profile.test.ts`. The GoogleLogoIcon hex failure in the "theme colour guards" hex test is fixed by the allow-list entry.
- `tsc -p app/tsconfig.json --noEmit` clean; eslint clean on all touched files except `app.config.js`, which has pre-existing `__dirname` no-undef errors (not in the plan's lint scope).
- Filtered `expo config --type introspect` check passes: `["#FFF7F0","#FFF7F0","#16120D","#16120D",true,true]`. It needed the gitignored `GoogleService-Info.plist` and `google-services.json` copied temporarily into the worktree `app/`; they were deleted afterwards and never committed.

## Deviations from Plan

None of substance. The plan's "uncommitted edits" note no longer applies (they are on main); edits were made on top of main as it is now (qid and qie changes kept). Tests for Task 1 were written in the same pass as the implementation rather than strictly red-first, but the sweep was run against the port.

## Known Stubs

None.

## Human checks

Device pass from Task 3 (no native build was run). From `app/`: `npx expo prebuild --platform android` (no --clean), confirm `android/gradle/wrapper/gradle-wrapper.properties` points to `gradle-9.4.1-bin.zip`, then `npx expo run:android`. Check: (1) the appearance screen shows فاتح / غامق / حسب الجهاز with the swatches right below, and حسب الجهاز follows the device without restart; (2) force غامق on a light device, kill and relaunch: first app screen is dark; (3) back to حسب الجهاز follows the device; (4) push/pop in dark shows no light flash; (5) a dialog and the Homepage Editor sheet are lighter than the page; (6) switches visible on and off in both modes; (7) each of the five seeds, a custom bright yellow and a custom near-black stay readable in both modes, the picker preview matches the real button, flipping the mode re-colours swatches and preview; (8) the amber default matches the preview palette (if the light secondary surface looks too loud, lower the secondary chroma in `deriveScheme` and keep the sweep green); (9) a home-screen widget changes colour after the seed changes; (10) the splash logo looks right on the dark background.

## Self-Check: PASSED

Commits 75bffd9, f383827, 4fe11a8 are ancestors of HEAD; modified files exist.
