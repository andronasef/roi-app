---
phase: quick-261204-qif
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - app/constants/appearance.ts
  - app/global.css
  - app/services/storage.ts
  - app/hooks/use-appearance.ts
  - app/features/widgets/theme.ts
  - app/features/widgets/ios/GratitudeWidget.tsx
  - app/features/widgets/ios/IntercessionWidget.tsx
  - app/features/widgets/ios/LeyaanaWidget.tsx
  - app/features/widgets/ios/MemorizeWidget.tsx
  - app/features/widgets/__tests__/widgets.test.ts
  - app/__tests__/guards.test.ts
  - app/app/_layout.tsx
  - app/app.config.js
  - app/features/settings/options.ts
  - app/features/settings/ColorPickerDialog.tsx
  - app/features/settings/AppearanceSettings.tsx
  - app/features/settings/SettingsScreen.tsx
  - app/locales/ar.json
  - app/components/ThemedSwitch.tsx
  - app/components/ui/dialog.tsx
  - app/features/home/HomeEditor.tsx
autonomous: true
must_haves:
  truths:
    - "The user picks one seed colour (amber by default, four curated seeds, or any custom colour) and every theme token is derived from it, for light and for dark."
    - "For any seed, including pure yellow, greys and near-black, body text is at least 7:1, accent, muted and destructive text at least 4.5:1, and input outlines at least 3:1, in both modes; a unit test sweeps over 1000+ seeds."
    - "The default amber seed keeps its look, but its light-mode button and text colour is a darker tone of the same hue so it passes AA."
    - "The old surface presets (بسيط، شبابي، دافئ) no longer exist; an existing user's stored preset is folded into the seed once, with no stored value left invalid."
    - "Home-screen widgets (Android and iOS) use the same derived colours as the app."
    - "The appearance section keeps the day/night mode choice (فاتح / غامق / حسب الجهاز) right next to the colour choices; حسب الجهاز follows the device, فاتح and غامق apply immediately, and a forced theme is already applied when the first app screen renders after a cold start."
    - "The seed swatches and the picker preview always show the derived scheme of the currently active mode, and change the moment the mode choice changes."
    - "In dark mode no light surface flashes behind screen transitions, the Android window and splash background are dark when the system is dark, dialogs and the Homepage Editor sheet are lighter than the page, and a switch that is off is clearly visible."
  artifacts:
    - path: app/constants/appearance.ts
      provides: "deriveScheme (seed to 19 tokens per mode), contrastRatio, hslToHex, ACCENTS as seeds, BASE derived from the default seed"
    - path: app/global.css
      provides: "Default-seed light and dark CSS variables, equal to BASE"
    - path: app/__tests__/guards.test.ts
      provides: "Contrast sweep over seeds, seed-follows-hue check, launch-colour and iOS-fallback drift check"
    - path: app/services/storage.ts
      provides: "getAccent with one-time migration of the legacy preset into the seed"
    - path: app/app.config.js
      provides: "Light and night Android window and splash background colours"
  key_links:
    - from: app/constants/appearance.ts
      to: app/global.css
      via: "existing test asserts BASE (derived from the default seed) equals the :root and .dark:root blocks"
    - from: app/features/widgets/theme.ts
      to: app/constants/appearance.ts
      via: "resolveWidgetPalette calls appearanceVars; hslToHex is re-exported"
    - from: app/services/storage.ts
      to: app/constants/appearance.ts
      via: "getAccent validates against ACCENTS ids and folds the legacy preset into the seed id"
    - from: app/app/_layout.tsx
      to: app/hooks/use-appearance.ts
      via: "colors feed the navigation ThemeProvider"
    - from: app/app.config.js
      to: app/constants/appearance.ts
      via: "launch background hex equals the derived default-seed background, asserted by a guard test"
---

<objective>
Rebuild theming the way Flutter's `ColorScheme.fromSeed` and Material 3 do it: the user picks ONE seed colour and the whole theme (primary, on-primary, background, card, muted, border, input, ring, destructive, for light and dark) is derived from it, with a guaranteed AA contrast for any seed. Close the theme-mode gaps found in the audit at the same time.

Purpose: the owner does not like the current themes («مش عجباني ال themes»). Today the accent only changes `--primary`, the surface tints live in a separate preset setting, accent text is 2.11:1 on the light page, input outlines are 1.4:1, and light surfaces leak into dark mode.

Output: a pure `deriveScheme(seed, isDark)` function, the seed picker and settings wired to it, widgets following the same colours, a contrast test that locks the guarantee, and corrected light/dark/system behaviour.

Owner decisions (resolved, not open questions): the light-mode amber button is the darker #8A5000; the picker's lightness slider is removed; the accent group heading is «لون التطبيق»; the appearance section keeps the day/night mode choice (فاتح / غامق / حسب الجهاز) right next to the colour choices, reusing `useThemePreference`.

Working tree note: `app/app/_layout.tsx`, `app/app.config.js` and `app/hooks/use-appearance.ts` currently have uncommitted edits (migration-error SafeAreaView, Android dev variant, accent state). This plan edits all three. Edit the on-disk versions and keep those edits. If execution runs in a worktree created from HEAD, the edits will be missing there; stop and ask the owner before touching these three files. `app/hooks/use-theme-preference.ts` is also uncommitted but is not edited here.

Batch note: `storage.ts` (also qic, qig), `SettingsScreen.tsx` (also qie), `HomeEditor.tsx` (also qib, qic), `ar.json` (also qic, qie) and `widgets.test.ts` (also qid) overlap with siblings only in unrelated lines, so there is no logical dependency; the coordinator's file partitioning orders them. qig depends on this item. Task 1 touches nine files because removing the preset model is one type-level change that must land together to compile.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/constants/appearance.ts
@app/global.css
@app/hooks/use-appearance.ts
@app/features/widgets/theme.ts
@app/__tests__/guards.test.ts
@app/app/_layout.tsx
@app/app.config.js
@.planning/quick/261204-qif-themes-the-owner-dislikes-the-current-themes-research-platfo/261204-qif-derive-reference.mjs

The reference file above is a working, verified implementation of the derivation (1090 seeds x 2 modes x 25 pairs, 0 failures; run it with node to see the sweep). Port it to TypeScript in `appearance.ts` keeping the same operation order, so the integer rounding matches the tables in this plan. The vitest sweep added in Task 1 is the authority, not the reference file.

Stack on disk: Expo SDK 57, expo-router 57, NativeWind 4.2.7 (darkMode class, HSL-triple CSS vars overridden at runtime with `vars()`), preferences in MMKV. `expo-system-ui`, `expo-splash-screen` and `expo-navigation-bar` are not installed and this plan does not add them (and no other package).
</context>

<research>
Official guidance (fetched while planning) and how this plan applies it.

| Source | Guidance used | Applied as |
|--------|---------------|------------|
| https://developer.apple.com/design/human-interface-guidelines/dark-mode | Look right in light, dark and auto; dimmer backgrounds with brighter foregrounds; base vs elevated surfaces (sheets, popovers are brighter); at least 4.5:1, aim for 7:1 | Elevated `popover` step for dialogs and sheets; body text 7:1 or more |
| https://developer.apple.com/design/human-interface-guidelines/color | Consistent meaning per colour; avoid low contrast; apply accent sparingly; layered backgrounds | Seed drives one accent family; neutral surfaces carry only a faint tint of it |
| https://developer.android.com/design/ui/mobile/guides/styles/color | Role tokens, no hard-coded hex; a light and a dark scheme from one source colour; static scheme is valid (dynamic colour optional) | Role tokens kept, values derived from a seed |
| https://developer.android.com/design/ui/mobile/guides/styles/themes | Follow the system preference, in-app control is fine; dark surfaces are dark neutral greys, not saturated browns or pure black | Three modes kept; neutral chroma is about 0.012 (barely tinted) |
| https://raw.githubusercontent.com/material-components/material-components-android/master/docs/theming/Color.md | Primary tone about 40 in light and 80 in dark; surface 98/6, container 94/12, high 92/17; outline vs outline-variant | The tone table below follows these values; `input` is the outline, `border` the outline-variant |
| https://developer.android.com/develop/ui/views/theming/darktheme | Light / Dark / System default, system recommended; launch screens must not hard-code white; check widgets in both | Default stays حسب الجهاز; night launch colours; widgets updated |
| https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | 4.5:1 text, 3:1 large text | Enforced by test for every seed |
| https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html | 3:1 for control boundaries and states; decorative borders exempt | `input` at 3:1 or more; `border` stays soft |
| https://bottosson.github.io/posts/oklab/ | OKLab and OKLCH definition and matrices | Colour space for the derivation |

Note for the owner: Apple's Dark Mode page advises against an app-specific appearance setting, while Android accepts one. This plan keeps the setting (users already have it, and حسب الجهاز is the default).
</research>

<audit>
Current state (ratios computed from the on-disk tokens).

| Problem | Current value |
|---------|---------------|
| Accent used as text (`text-accent`, 83 uses) on light page / card | #E39C54: 2.11 / 1.95 (fails 4.5) |
| Input outline (`input` equals `border`), light / dark | 1.38 / 1.64 (fails 3) |
| Dark destructive text on page / card, and its on-colour | 4.24 / 3.77 / 3.26 (fails 4.5) |
| Accent and presets are two settings | The accent changes only `--primary`, `--accent`, `--ring`; the three presets tint surfaces only and never change text colour; "warm" is nearly identical to "simple" |
| `onColor` | lightness heuristic; gives some light hues (yellow) white text |
| Custom accent | no readability guard |
| Dialogs and the Homepage Editor sheet | `bg-background`, no elevation in dark |
| Switch | off track uses the faint `border`; thumb uses `card` |
| Cold start | saved mode applied in an effect, after the first frame |
| Navigation | no `ThemeProvider`, so the default light theme sits behind transitions in dark |
| Android launch | white splash and window background, no night colours |
| Labels | the mode choice reads تلقائي / فاتح / داكن in settings but «نظام» for the system mode in the library view; the owner wants فاتح / غامق / حسب الجهاز everywhere |
</audit>

<derivation>
## Decisions

**1. Derivation: OKLCH, pure function, no new dependency.** `deriveScheme(seed, isDark)` converts the seed HSL triple to sRGB then OKLCH (hue h, chroma C). Every role is a point (L, C, h) with L taken from a Material 3 tone, `toneL(t) = cbrt(t > 8 ? ((t + 16) / 116)^3 : t / 903.3)`, which maps M3's tone (CIE L*) exactly to OKLab lightness for greys. Chroma is reduced by 20-step bisection until the colour is inside sRGB, and the result is stored as a rounded HSL triple (`formatHsl`), the format every consumer already uses. `@material/material-color-utilities` is not used: it is pure JS and would run on Hermes, but exact HCT needs CAM16 plus tables and a new dependency for a result that differs from this only in the colourfulness curve; the tone ladder, which is what makes contrast predictable, is identical.

Chroma scale: `k = clamp(C / 0.1, 0, 1)`, so grey, near-black and near-white seeds give a neutral theme instead of noise. Role chroma: primary 0.12k, secondary 0.05k, neutral 0.012k, neutral-variant 0.02k. The error role uses a fixed hue 29 and chroma 0.19, independent of the seed (destructive keeps meaning red).

| Token | Role | Light tone | Dark tone |
|-------|------|-----------|-----------|
| background | neutral | 98 | 6 |
| foreground, card-foreground, popover-foreground, secondary-foreground | neutral | 10 | 90 |
| card | neutral | 100 | 10 |
| popover | neutral | 100 | 17 |
| muted | neutral | 94 | 12 |
| muted-foreground | neutral-variant | 30 | 80 |
| secondary | secondary | 90 | 30 |
| border | neutral-variant | 80 | 30 |
| input | neutral-variant | 50 | 60 |
| primary, accent, ring | primary | 40, then darker until AA | 80, then lighter until AA |
| primary-foreground, accent-foreground | primary | tone 100 or 20, whichever contrasts more with primary | same rule |
| destructive | error | 40, then darker until AA | 80, then lighter until AA |
| destructive-foreground | error | tone 100 or 20, whichever contrasts more | same rule |

**2. Contrast guarantee.** All neutral tones are fixed and independent of the seed (chroma is tiny), so their pairs always hold. The two seed-dependent tokens, primary and destructive, start at the M3 tone and move one tone at a time (toward 0 in light, toward 100 in dark, bounded by 0 and 100) until they reach 4.5:1 against all five surfaces (background, card, popover, muted, secondary). Contrast is measured on the final rounded triples through `hslToHex`, the same conversion widgets use. A vitest sweep covers 1090 seeds x 2 modes x 25 pairs, including pure yellow (`60 100% 50%`), near-black (`0 0% 3%`), pure black and white, and all fully saturated primaries; if a seed ever fails, tune the tone or chroma parameters, never the thresholds.

Worst case over the whole sweep (the reference run): foreground 10.90 to 14.06 (min 7), muted-foreground 7.74 to 9.02 (min 4.5), primary 4.70 to 5.96 (min 4.5), destructive 6.01 to 7.11 (min 4.5), input 3.73 to 4.36 (min 3).

**3. Presets are absorbed by the seed.** The preset concept was "tint the surfaces"; the seed now does that through the faint neutral chroma, so the preset setting, its settings group and its stored choice go away. Migration (one time, lazy, in `getAccent` so it also runs in headless widget reads): if the legacy stored preset exists, remove it, and when it was the cool-blue one and the stored accent is missing or the default, store the blue seed so that user keeps a cool theme. Every other legacy value just disappears (the warm and simple presets are the amber hue anyway); a user who picked a non-default accent keeps it. Stored custom seeds are untouched and keep working.

**4. Widgets follow the same colours.** `resolveWidgetPalette` already builds its hex palette from `appearanceVars`; it now gets the full derived scheme from the seed. The iOS widgets run in an isolated runtime and cannot import, so their hard-coded fallback hex values are replaced by the default-seed values and a test asserts they equal the derived values.

**5. Kept from the earlier theme-mode review.** Cold-start scheme applied at module scope; navigation `ThemeProvider` coloured from the derived scheme; Android window and splash night colours; dialogs and the Homepage Editor sheet on the elevated `popover` step; switch off-track visible; mode labels فاتح / غامق / حسب الجهاز consistent everywhere.

**Default seed.** The amber seed `30 72% 61%` (#E39C54) stays the default and keeps the label «كهرماني». Its derived light-mode primary is a darker tone of the same hue (#8A5000, 6.14:1 on the page), because #E39C54 as text is 2.11:1. Settings swatches show the derived primary of the current mode (what buttons will look like), so the amber swatch is darker in light mode.

**Seed choices.** The five existing choices stay (amber default, blue, green, rose, purple) plus custom; ids and labels unchanged, so stored values stay valid.
</derivation>

<palette>
## Derived palette preview (informational; the code is the authority)

Default amber seed `30 72% 61%`. The executor must copy global.css values from the evaluated BASE, not from this table; if a hue number differs by rounding, the existing BASE-equals-global.css test is what must pass.

| Token | Light | Dark |
|-------|-------|------|
| background | `28 100% 97%` #FFF7F0 | `28 25% 7%` #16120D |
| foreground (also card/popover/secondary-foreground) | `28 18% 10%` #1E1915 | `28 24% 88%` #E8E0D9 |
| card | `0 0% 100%` #FFFFFF | `28 18% 10%` #1E1915 |
| popover | `0 0% 100%` #FFFFFF | `28 13% 16%` #2E2823 |
| secondary | `28 88% 87%` #FBDCC1 | `29 37% 26%` #5B412A |
| muted | `28 39% 93%` #F4EDE6 | `28 16% 12%` #231E1A |
| muted-foreground | `28 14% 27%` #4E443B | `28 20% 77%` #D0C4B9 |
| border | `28 20% 77%` #D0C4B9 | `28 14% 27%` #4E443B |
| input | `28 9% 46%` #80756B | `28 10% 56%` #9A8E84 |
| primary (also accent, ring) | `35 100% 27%` #8A5000 | `30 97% 72%` #FDB872 |
| primary-foreground (also accent-foreground) | `0 0% 100%` #FFFFFF | `32 100% 14%` #472600 |
| destructive | `2 88% 37%` #B1110B | `8 100% 82%` #FFAFA3 |
| destructive-foreground | `0 0% 100%` #FFFFFF | `360 100% 19%` #610000 |

### WCAG contrast ratios for the default seed (light / dark)

| Pair | Min | Ratio |
|------|-----|-------|
| foreground on background | 7 | 16.44 / 14.29 |
| foreground on card | 7 | 17.43 / 13.36 |
| foreground on popover | 7 | 17.43 / 11.15 |
| foreground on muted | 7 | 15.02 / 12.65 |
| secondary-foreground on secondary | 4.5 | 13.37 / 7.20 |
| muted-foreground on background | 4.5 | 8.95 / 10.90 |
| muted-foreground on card | 4.5 | 9.49 / 10.19 |
| muted-foreground on popover | 4.5 | 9.49 / 8.50 |
| muted-foreground on muted | 4.5 | 8.18 / 9.65 |
| primary on background | 4.5 | 6.14 / 10.90 |
| primary on card | 4.5 | 6.51 / 10.19 |
| primary on popover | 4.5 | 6.51 / 8.50 |
| primary on muted | 4.5 | 5.61 / 9.65 |
| primary on secondary | 4.5 | 4.99 / 5.49 |
| primary-foreground on primary | 4.5 | 6.51 / 7.94 |
| destructive on background | 4.5 | 6.71 / 10.58 |
| destructive on card | 4.5 | 7.11 / 9.89 |
| destructive on popover | 4.5 | 7.11 / 8.25 |
| destructive on muted | 4.5 | 6.13 / 9.36 |
| destructive-foreground on destructive | 4.5 | 7.11 / 7.90 |
| input on background | 3 | 4.24 / 5.84 |
| input on card | 3 | 4.49 / 5.46 |
| input on popover | 3 | 4.49 / 4.55 |
| input on muted | 3 | 3.87 / 5.17 |

Card against page is 1.06 / 1.07 by design (decorative separation, backed by the border).

### Curated seeds and extremes (primary, light then dark, with its ratio on the page)

| Seed | Light primary | Dark primary |
|------|---------------|--------------|
| كهرماني `30 72% 61%` | #8A5000, 6.14 | #FDB872, 10.90 |
| أزرق `217 70% 45%` | #335EA3, 6.08 | #A8CAFF, 11.12 |
| أخضر `152 55% 32%` | #007045, 5.90 | #7CDEAA, 11.35 |
| وردي `340 65% 45%` | #943D53, 6.44 | #FFADBC, 10.60 |
| بنفسجي `265 50% 48%` | #694D99, 6.48 | #CEB8FF, 10.58 |
| custom pure yellow `60 100% 50%` | #616100 | #CCCE6F |
| custom near-black `0 0% 3%` (grey theme) | #5E5E5E | #C7C7C7 |

### Not included
Material You dynamic colour; exact HCT/CAM16; separate increased-contrast variants; Android `UiModeManager.setApplicationNightMode` (so the system splash before the app starts still follows the device even when a mode is forced); a native launch colour that follows the chosen seed (the Android window and splash colours are fixed at build time to the default seed's page colours, so a user with another seed may see a brief default-tinted frame); iOS launch storyboard (already uses the system background); re-shooting store screenshots and the widget preview images in `app/assets/widgets/`, which will show the old colours.
</palette>

<tasks>

<task type="tracer">
  <name>Task 1: Seed to derived scheme end to end (derivation, stored seed and migration, runtime vars, widgets, settings), locked by a contrast test</name>
  <files>app/__tests__/guards.test.ts, app/constants/appearance.ts, app/global.css, app/services/storage.ts, app/hooks/use-appearance.ts, app/features/widgets/theme.ts, app/features/widgets/__tests__/widgets.test.ts, app/features/settings/AppearanceSettings.tsx, app/features/settings/SettingsScreen.tsx</files>
  <action>
Write the checks first. In the existing "theme colour guards" block of guards.test.ts add two tests. (a) Contrast sweep: build the seed list from hue 0 to 345 in steps of 15, saturation 0, 10, 30, 60, 100 and lightness 0, 3, 15, 35, 50, 65, 85, 97, 100, plus "60 100% 50%", "0 0% 0%", "0 0% 3%", "0 0% 100%", "120 100% 50%", "240 100% 50%", "180 100% 50%", "300 100% 50%", "55 100% 45%", every ACCENTS seed and CUSTOM_ACCENT_DEFAULT. For each seed and both modes call deriveScheme, collect every failing pair into an array (seed, mode, pair, ratio) and expect the array to be empty. Pairs and minimums are the 25 rows of the contrast table in the palette section: foreground on background, card, popover, muted at 7; secondary-foreground on secondary, muted-foreground on background, card, popover, muted, primary on background, card, popover, muted, secondary, primary-foreground on primary, accent-foreground on accent, destructive on background, card, popover, muted, and destructive-foreground on destructive at 4.5; input on background, card, popover, muted at 3. (b) Seed drives the surfaces: the light background of the blue ACCENTS seed has a hue between 200 and 235, and the light background of "0 0% 3%" has 0% saturation. Run them and see them fail (deriveScheme and contrastRatio do not exist yet). In the hex-literal test of the same block add components/GoogleLogoIcon.tsx to the allow list (official Google brand colours; it already fails there before this plan).

Rewrite constants/appearance.ts around the seed, per the derivation section (port of the reference file). Export: hslToHex plus the HexColor type and the hex-channel helper, moved here from widgets/theme.ts (needed here for contrast and to avoid a circular import); contrastRatio(tripleA, tripleB) using WCAG relative luminance of the hslToHex result; deriveScheme(seed, isDark) returning the 19 role tokens as a record keyed like the CSS variables (--background and so on, including card-foreground, popover-foreground, accent, accent-foreground and ring mirroring the primary pair), where a result whose rounded lightness is 0 or 100 is returned as a pure black or white triple with hue 0 and saturation 0. ACCENTS entries become id, label and one seed triple (ids and labels unchanged; seeds amber "30 72% 61%", blue "217 70% 45%", green "152 55% 32%", rose "340 65% 45%", purple "265 50% 48%"). Keep CUSTOM_ACCENT, ACCENT_DEFAULT, CUSTOM_ACCENT_DEFAULT, parseHsl, formatHsl and hslColor. Add seedOf(accent, custom) returning the seed triple for an accent id (custom id returns the stored custom triple). appearanceVars(accent, isDark, custom) returns deriveScheme of that seed. BASE keeps its type and is computed at load as deriveScheme of the default seed for light and dark. resolveColors(accent, isDark, custom) returns background, foreground, card, popover, muted, mutedForeground, border, input, primary, primaryForeground, accent and destructive as hslColor strings. Remove the whole old surface-preset model (its id list, id type, default constant, labelled override table), the old accent light/dark pair helpers and the lightness-heuristic on-colour helper. Update the file's top comment to say one seed derives everything (M3 tones, OKLCH). Gamut-fit and tone-walk loops are bounded (20 bisection steps, tone 0 to 100).

global.css: set the :root and .dark:root blocks to the evaluated BASE values (print them from a throwaway vitest or node run; do not hand-type). No new tokens, so tailwind.config.js stays untouched.

storage.ts: delete the getter for the old preset and the imports that only it used; keep the STORAGE_KEYS entry for the legacy preset key (comment it as legacy, read only by the migration). In getAccent, before validating, read the legacy preset key; if present, remove it first, then if its value was the cool-blue one ("vibrant") and the stored accent is absent or the default id, store the blue seed id; any other legacy value is only removed. Then validate against ACCENTS ids or the custom id as today. The migration is idempotent and runs in headless widget reads too. getAccentCustom stays as is (a stored custom value is only ever used as a seed).

hooks/use-appearance.ts (keep its other edits): drop the preset state, its listener branch and its setter; return accent, custom, isDark, setAccent, setCustomAccent, vars (appearanceVars) and colors (resolveColors) with the new signatures.

features/widgets/theme.ts: import hslToHex from appearance.ts and re-export it (and keep exporting HexColor) so existing imports keep working; drop the preset field from WidgetAppearance, DEFAULT_APPEARANCE and readWidgetAppearance; resolveWidgetPalette takes theme, accent and customAccent and builds its palette from appearanceVars alone (no BASE merge); the palette keys map as before (bg from background, cardBg from card, fg from foreground, mutedFg from muted-foreground, accent from primary-or-accent, border from border).

widgets.test.ts: update the palette-resolution test to the new input shape (no preset) and to compare blue against the default seed; add a migration test using the file's MMKV mock and getAccent: legacy "vibrant" with no stored accent returns "blue", stores it and removes the legacy key; legacy "vibrant" with stored "rose" stays "rose"; legacy "warm" returns the default; a second call returns the same value.

AppearanceSettings.tsx: keep the existing mode radio group (فاتح / غامق / حسب الجهاز, driven by useThemePreference) as the first block of the appearance card and put the colour (seed) swatches right below it in the same card, so mode and colour sit together; delete only the preset radio group (and the imports and values only it used). The accent swatches fill with the derived primary of the active mode (deriveScheme of the seed with isDark from useAppearance, --primary), including the custom swatch from the stored custom seed; because isDark follows the active scheme, tapping a mode radio re-colours the swatches at once; selecting a swatch still calls setAccent and the custom swatch still opens ColorPickerDialog. SettingsScreen.tsx: remove the preset label from the appearance row summary (theme label and font label remain) and the hook call that fed it. The visible group heading copy is changed in Task 2.
  </action>
  <verify>
    <automated>npx --no-install tsc -p app/tsconfig.json --noEmit && (cd app && npx --no-install eslint constants/appearance.ts hooks/use-appearance.ts services/storage.ts features/widgets/theme.ts features/settings/AppearanceSettings.tsx features/settings/SettingsScreen.tsx) && npx --no-install vitest run app/__tests__/guards -t "theme colour guards" && npx --no-install vitest run app/features/widgets app/features/settings && test "$(grep -rlE 'getThemePreset|PRESET_IDS|PresetId|PRESET_DEFAULT|PRESETS' app --include='*.ts' --include='*.tsx' --exclude-dir=node_modules --exclude-dir=android --exclude-dir=ios | wc -l | tr -d ' ')" -eq 0</automated>
  </verify>
  <acceptance_criteria>
    - tsc and eslint on the listed files stay clean (both clean before this plan)
    - Failing tests in "theme colour guards" [HEAD=1 EXPECT==0], including the contrast sweep and the BASE-equals-global.css test (the one failure before this plan is the GoogleLogoIcon hex)
    - Source files still referencing the old surface-preset model [HEAD=6 EXPECT==0]
    - Widgets and settings tests all still pass and none are removed
    - Run guards only with the -t filter: its physical-direction test already fails on features/help/SpotlightTour.tsx, which is outside this plan
  </acceptance_criteria>
  <done>One seed drives the CSS vars, the React colours and both widget platforms; every seed in the sweep passes the contrast matrix; stored presets migrate once and no old preset setting remains.</done>
</task>

<task type="auto">
  <name>Task 2: Seed picker and surface roles (picker, labels, switch, dialog, sheet)</name>
  <files>app/features/settings/ColorPickerDialog.tsx, app/locales/ar.json, app/features/settings/options.ts, app/components/ThemedSwitch.tsx, app/components/ui/dialog.tsx, app/features/home/HomeEditor.tsx</files>
  <action>
ColorPickerDialog.tsx: the picked colour is now a seed, so lightness no longer affects the theme. Remove the lightness slider (keep hue and saturation) and hold lightness at 50 in the picker state, so the stored triple is always hue, saturation and 50%. The large preview circle and the slider thumbs keep showing the raw seed. The sample pill and the apply button show what the app will actually use: compute deriveScheme of the picked seed for the current mode (isDark from useAppearance) and use its --primary as background and its --primary-foreground as text colour (hslColor), replacing the lightness heuristic. onPick still stores the seed triple. Saturation 0 is allowed and gives a grey theme. Reuse the existing GradientSlider; no new component.

ar.json: the mode labels become فاتح (themeLight, unchanged), «غامق» (themeDark, was «داكن») and «حسب الجهاز» (themeSystem, was «نظام»), so settings and the library view, which share these keys, agree; change the accent group heading (accentLabel) from «اللون المميز» to «لون التطبيق» since the seed now colours the whole app; delete the locale key for the removed preset group heading (nothing uses it after Task 1). options.ts: the system option label uses ar.themeSystem instead of the hard-coded string, so the mode radio group reads فاتح / غامق / حسب الجهاز.

ThemedSwitch.tsx: off track and ios_backgroundColor use colors.input; thumbColor is colors.primaryForeground when the value is true, otherwise colors.card. Keep the props spread last.

dialog.tsx: DialogContent's surface class becomes bg-popover (elevated surface, per the dark-mode guidance). HomeEditor.tsx: only the bottom-sheet container (the one with rounded-t-3xl) becomes bg-popover; leave the small round button elsewhere in that file as it is.

No CHANGELOG.md exists in the repo, so none to update.
  </action>
  <verify>
    <automated>npx --no-install tsc -p app/tsconfig.json --noEmit && (cd app && npx --no-install eslint features/settings/ColorPickerDialog.tsx features/settings/options.ts components/ThemedSwitch.tsx components/ui/dialog.tsx features/home/HomeEditor.tsx) && npx --no-install vitest run app/__tests__/guards -t "theme colour guards" && npx --no-install vitest run app/features/settings app/features/home && test "$(grep -c 'colors.input' app/components/ThemedSwitch.tsx)" -ge 2 && test "$(grep -c 'bg-popover' app/components/ui/dialog.tsx)" -ge 1 && test "$(grep -c 'bg-popover' app/features/home/HomeEditor.tsx)" -ge 1 && test "$(grep -c 'deriveScheme' app/features/settings/ColorPickerDialog.tsx)" -ge 1 && test "$(grep -c 'GradientSlider' app/features/settings/ColorPickerDialog.tsx)" -le 3 && test "$(grep -c 'ar.themeSystem' app/features/settings/options.ts)" -ge 1 && test "$(grep -c '"themeSystem": "حسب الجهاز"' app/locales/ar.json)" -ge 1 && test "$(grep -c '"themeDark": "غامق"' app/locales/ar.json)" -ge 1 && test "$(grep -c '"presetLabel"' app/locales/ar.json)" -eq 0</automated>
  </verify>
  <acceptance_criteria>
    - colors.input lines in ThemedSwitch [HEAD=0 EXPECT>=2]
    - bg-popover lines in dialog.tsx [HEAD=0 EXPECT>=1]
    - bg-popover lines in HomeEditor.tsx [HEAD=0 EXPECT>=1]
    - deriveScheme lines in ColorPickerDialog [HEAD=0 EXPECT>=1]
    - GradientSlider lines in ColorPickerDialog (definition plus hue and saturation) [HEAD=4 EXPECT<=3]
    - ar.themeSystem lines in options.ts [HEAD=0 EXPECT>=1]
    - New system label lines in ar.json [HEAD=0 EXPECT>=1]
    - New dark label lines in ar.json [HEAD=0 EXPECT>=1]
    - Preset group heading key lines in ar.json [HEAD=1 EXPECT==0]
    - tsc and eslint stay clean, guards (filtered) and settings and home tests pass
  </acceptance_criteria>
  <done>The picker previews exactly what the app will show, the mode choice reads فاتح / غامق / حسب الجهاز beside the colour choices, dialogs and the sheet are elevated, and switches read clearly in both modes.</done>
</task>

<task type="auto">
  <name>Task 3: Theme modes and non-React surfaces (cold start, navigation, Android launch, iOS widget fallbacks)</name>
  <files>app/app/_layout.tsx, app/app.config.js, app/__tests__/guards.test.ts, app/features/widgets/ios/GratitudeWidget.tsx, app/features/widgets/ios/IntercessionWidget.tsx, app/features/widgets/ios/LeyaanaWidget.tsx, app/features/widgets/ios/MemorizeWidget.tsx, app/features/widgets/__tests__/widgets.test.ts</files>
  <action>
Write the drift check first. In guards.test.ts add one test to "theme colour guards": using hslToHex of BASE light and dark, expect app.config.js to contain the background hex of both modes, and expect each of the four iOS widget files (features/widgets/ios/GratitudeWidget.tsx, IntercessionWidget.tsx, LeyaanaWidget.tsx, MemorizeWidget.tsx) to contain the hex of background, card, foreground, muted-foreground and primary for both modes. Run it and see it fail on the current files.

iOS widgets (isolated runtime, they cannot import): in the four widget files replace the fallback colour pairs (bg, cardBg, fg, mutedFg, accent; dark then light) with the default-seed values from the palette preview: background #16120D and #FFF7F0, card #1E1915 and #FFFFFF, foreground #E8E0D9 and #1E1915, muted-foreground #D0C4B9 and #4E443B, primary #FDB872 and #8A5000 (use the evaluated BASE if rounding differs). Android widgets and the pushed iOS palettes already follow through resolveWidgetPalette. In widgets.test.ts update the iOS source assertion that expects the old light page hex to expect the new light page hex and also the new dark page hex.

_layout.tsx (keep the uncommitted edits): call colorScheme.set(getThemePreference()) once at module scope, next to the telemetry consent line and starting at column 0, and delete the effect that did it. Take colors from useAppearance, build a navigation theme from expo-router's DarkTheme or DefaultTheme (by isDark) with colors primary, background, card, text (foreground) and border overridden, and wrap only the Stack in expo-router's ThemeProvider. Keep screenOptions={SCREEN_OPTIONS} unchanged (AGENTS.md push transition rule).

app.config.js (keep the uncommitted edits): add a withAndroidThemeColors function next to the other local plugins and apply it in the exported function. Using expo/config-plugins withAndroidColors and withAndroidColorsNight with AndroidConfig.Colors.assignColorValue, set both window_background and splashscreen_background to the default-seed page hex: light #FFF7F0, night #16120D. Using withAndroidStyles with AndroidConfig.Styles.assignStylesValue (add true): item android:windowBackground = @color/window_background on style AppTheme (parent Theme.AppCompat.DayNight.NoActionBar), and item android:windowSplashScreenBackground = @color/splashscreen_background on style Theme.App.SplashScreen (parent AppTheme). Mods registered in app.config.js run after prebuild's default splash mod, so these values win; the introspect check proves it. If it still shows a white splashscreen_background, set the same two colours through the android splash backgroundColor and dark.backgroundColor config keys instead. Do not edit app/android by hand for colours. Use only the filtered introspect command from verify: the unfiltered output contains release signing values.
  </action>
  <verify>
    <automated>npx --no-install tsc -p app/tsconfig.json --noEmit && (cd app && npx --no-install eslint app/_layout.tsx) && npx --no-install vitest run app/__tests__/guards -t "theme colour guards" && npx --no-install vitest run app/features/widgets && test "$(grep -c '^colorScheme.set(getThemePreference());' app/app/_layout.tsx)" -ge 1 && test "$(grep -c 'ThemeProvider' app/app/_layout.tsx)" -ge 3 && test "$(grep -l '#FFF7F0' app/features/widgets/ios/*Widget.tsx | wc -l | tr -d ' ')" -eq 4 && test "$(grep -l '#FAF5EB' app/features/widgets/ios/*Widget.tsx | wc -l | tr -d ' ')" -eq 0 && (cd app && CI=1 npx --no-install expo config --type introspect --json 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{let a;try{a=JSON.parse(s)._internal.modResults.android}catch{console.error('introspect parse failed');process.exit(2)}const get=(x,n)=>(x.resources.color||[]).find(i=>i.\$.name===n)?._;const st=JSON.stringify(a.styles);const got=[get(a.colors,'window_background'),get(a.colors,'splashscreen_background'),get(a.colorsNight,'window_background'),get(a.colorsNight,'splashscreen_background'),st.includes('@color/window_background'),st.includes('android:windowSplashScreenBackground')];console.log(JSON.stringify(got));process.exit(JSON.stringify(got)===JSON.stringify(['#FFF7F0','#FFF7F0','#16120D','#16120D',true,true])?0:1)})")</automated>
    <human-check>From app/: run "npx expo prebuild --platform android" (no --clean), confirm android/gradle/wrapper/gradle-wrapper.properties points to gradle-9.4.1-bin.zip and set it if not (it read 9.3.1 at planning time), then "npx expo run:android" on one device or emulator. Use the session's device tools for screenshots. Check: (1) the Appearance screen shows the mode choice (فاتح / غامق / حسب الجهاز) with the colour swatches right below it, and حسب الجهاز follows the device light/dark switch without restart; (2) force غامق while the device is light, kill and relaunch: the first app screen is dark (the Android 12+ system splash still follows the device, expected); (3) return to حسب الجهاز and it follows the device again; (4) push and pop screens in dark with no light flash; (5) a dialog and the Homepage Editor sheet are lighter than the page, and inner cards on the sheet still read well; (6) switches are visible on and off in both modes; (7) in Settings pick each of the five seeds, then a custom bright yellow and a custom near-black: buttons, links, muted text and input outlines stay readable in light and dark, and the picker preview matches the real button; flipping the mode choice re-colours the swatches and the preview at once; (8) the amber default looks like the preview palette (darker amber buttons in light, soft amber in dark) and the amber swatch matches it; if the light secondary surface looks too loud, lower the secondary chroma in deriveScheme and keep the contrast test green; (9) a home-screen widget changes colour after the seed changes; (10) the splash logo looks right on the dark background.</human-check>
  </verify>
  <acceptance_criteria>
    - colorScheme.set lines at module scope [HEAD=0 EXPECT>=1]
    - ThemeProvider lines in _layout.tsx [HEAD=0 EXPECT>=3]
    - iOS widget files containing the new light page hex [HEAD=0 EXPECT==4]
    - iOS widget files still containing the old light page hex [HEAD=4 EXPECT==0]
    - Exit status of the introspect launch-colour check [HEAD=1 EXPECT==0]; before this plan it reports no night colours and a white splash. It writes no files
    - Failing tests in "theme colour guards" [HEAD=1 EXPECT==0], including the new launch-colour and iOS-fallback drift test
    - If rounding in the evaluated BASE differs from a hex quoted here, use the evaluated value in the widget files, app.config.js and the introspect expectation
  </acceptance_criteria>
  <done>All three modes behave correctly from cold start, no light surfaces leak into dark mode, launch and widget fallback colours cannot drift from the derived default scheme, and the Android night colours are real.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| build config to terminal and logs | `app.config.js` loads `.signing.env`; config introspection and prebuild carry signing values |
| MMKV preference to rendering | the stored seed, custom seed and legacy preset are read back into styles, widgets and the migration |

## STRIDE Threat Register

Threat IDs are unique within a phase; this plan numbers its own from 01.

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261204qif-01 | Information disclosure | `expo config --type introspect`, prebuild output | high | mitigate | Run only the filtered command in Task 3 (prints colour and style results; parse errors print a fixed string); never print or save the full JSON or `gradle.properties`; commit nothing under `app/android` |
| T-261204qif-02 | Tampering | stored seed, custom seed and legacy preset value | low | accept | Custom seed is regex-validated and only numbers are extracted; unknown preset or accent values fall back to the default; any seed yields an AA-safe scheme (tested over 1000+ seeds), so the worst case is an unexpected colour |
| T-261204qif-03 | Denial of service | gamut bisection and tone-walk loops in `deriveScheme` | low | mitigate | Bisection is a fixed 20 steps and the tone walk is bounded by tone 0 to 100, so every seed terminates; non-numeric input parses to zeros and exits at once |
| T-261204qif-SC | Tampering | npm/pip/cargo installs | high | mitigate | No packages are added or upgraded (no colour library; the derivation is a local pure function); if one seems necessary, stop and ask |
</threat_model>

<verification>
- Task 1, Task 2 and Task 3 automated commands pass from the repo root.
- Device pass from Task 3's human check, at end of phase.
- `git diff --stat` shows only files listed in `files_modified` (plus the pre-existing uncommitted edits).
</verification>

<success_criteria>
- One seed colour derives the whole theme in light and dark; the default amber stays the default and passes AA.
- The contrast sweep passes for every seed including pure yellow, greys and near-black, in both modes.
- The old presets are gone and existing users' settings migrated without a broken stored value.
- Widgets, Android launch colours and the app agree on the derived colours; modes behave as described on a real device or emulator.
</success_criteria>

<output>
Create `.planning/quick/261204-qif-themes-the-owner-dislikes-the-current-themes-research-platfo/261204-qif-SUMMARY.md` when done
</output>
