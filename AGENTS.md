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

4. **Safe Area & Keyboard (Every Screen, Gate, `<Modal>`, Dialog, and Floating Overlay)**
   - **Every screen and full-screen gate/fallback** (even without `TextInput`, including dev routes): wrap with `app/components/SafeAreaView.tsx` (`edges={['top', 'bottom']}`). When it contains a `TextInput`, also wrap the content in `KeyboardAvoidingView` (`className="flex-1"`, `behavior={Platform.OS === 'ios' ? 'padding' : undefined}`).
   - **Every `<Modal>`** (full-screen or bottom-sheet): wrap the `<Modal>`'s children in `<SafeAreaProvider>` + `<SafeAreaView>` from `react-native-safe-area-context` (`edges={['top', 'bottom']}` for full-screen, `edges={['bottom']}` for bottom sheets). A `<Modal>` creates its own native view hierarchy outside the root provider, so without a local `<SafeAreaProvider>` the native `SafeAreaView` receives zero insets on iOS Fabric. If the modal has a `TextInput`, also wrap with `KeyboardAvoidingView` (`className="flex-1"`, `behavior="padding"`).
   - **Floating / `absolute` overlays & toasts**: position using `useSafeAreaInsets()` (e.g. `style={{ bottom: insets.bottom + 16 }}`) instead of hardcoded `bottom-6`, because `position: 'absolute'` ignores parent `SafeAreaView` padding.
   - **Dialogs**: reuse `app/components/ui/dialog.tsx` (which wraps `DialogOverlay` with safe-area padding + `KeyboardAvoidingView` and caps `DialogContent` height using `useSafeAreaInsets`).
   - **Scrollable lists/containers with inputs** (`ScrollView`, `FlatList`): always set `keyboardShouldPersistTaps="handled"` so tapping buttons or list items while the keyboard is open works on the first tap.

5. **Native Builds (One Fast Build Path Only)**
   - **iOS**: build and run only with `npx expo run:ios` (from `app/`). Never use `xcodebuild -derivedDataPath ...`: it creates a separate DerivedData cache, so every switch between the two rebuilds everything from scratch.
   - **Android**: build and run only with `npx expo run:android` (from `app/`). Don't call `./gradlew assembleDebug`/`installDebug` directly for dev builds, and never pass `--all-arch`: Expo builds only the connected device's ABI, while plain Gradle builds all 4 ABIs in `gradle.properties` (`reactNativeArchitectures`).
   - **Test builds = only what you need**: one target device, Debug, its single architecture (simulator/emulator ABI, e.g. `arm64-v8a` or `x86_64`). Never build all architectures, Release, or both platforms unless the task needs it. If you must call Gradle directly, pass `-PreactNativeArchitectures=<one abi>`.
   - The first build is slow; after that, builds are incremental and only recompile what changed. Don't `clean`, delete `ios/build`/`android/app/build`, or re-run `prebuild --clean` unless a build is actually broken.

6. **Reuse Shared Components & Read Their Comments First**
   - Before building any new UI pattern (collapsible/dismissible cards or banners, tabs, safe-area wrappers, back buttons, switches, dialogs, empty states, etc.), always check `app/components/` (and `app/components/ui/`) first and reuse the existing shared component instead of reimplementing it.
   - Read the component's JSDoc/comments and prop docs first (for example `AnimatedCollapse.tsx` for height + opacity + `collapseGap` animations, `TabPager.tsx`, `SafeAreaView.tsx`, `BackButton.tsx`, `ThemedSwitch.tsx`, `TeachingEmptyState.tsx`, `ui/dialog.tsx`) so you understand its behavior, edge cases, and why it is built that way instead of repeating past mistakes.

7. **What's New Entries**
   - Every slide in `app/features/whats-new/releases.ts` needs a `where` tap path (e.g. `'الإعدادات › المظهر والقراءة'`) so users know where the change lives.

8. **Every User-Facing String in Both Languages (Arabic + English)**
   - Never hard-code Arabic (or English) UI text in a component. Put it in a `pick({ ar, en })` dictionary (`app/lib/i18n/language.ts`), usually a `strings.ts` next to the feature, or in `app/locales/ar.json` + `en.json` (same keys) for shared strings. TypeScript forces `en` to match `ar`.
   - Display numbers with `localDigits()` and dates with `formatLocalDate()`, not `toArabicDigits` / `formatArabicDate`.
   - iOS widget layouts can't import: their text comes through the snapshot props (`features/widgets/snapshot.ts`).
   - Public content (verses, names of God, blessings) is not translated in the app: the backend serves it in the user's language (`?lang=` / `contentDelta(lang:)`), edited per language in the dashboard or through the API key (`backend/docs/API.md`).
   - Never branch on a language code (`lang === 'ar' ? … : …`) for direction, digits, dates, month names or the Bible version: read `LANGUAGE_META` (`shared/src/languages.ts`) or the helpers built on it (`isRtlUi`, `localDigits`, `localDecimal`, `formatLocalDate`, `localeTag`, `bibleModuleFor`).
   - `app/__tests__/i18n-guard.test.ts` fails on Arabic text outside a dictionary's `ar` side and on hard-coded JSX text / text props. Data files go in its `ALLOWED_FILES` with a reason.

## Adding a language

TypeScript is the checklist: once the code is in `SUPPORTED_LANGUAGES`, every place still missing it is a compile error.

1. `shared/src/languages.ts`: add the code to `SUPPORTED_LANGUAGES` and an entry to `LANGUAGE_META` (native name, `rtl`/`ltr`, locale tag, digits, decimal separator, month names, biblesupersearch module for that Bible).
2. Run `npm run typecheck` from the repo root and fill every error:
   - each `pick({ ar, en, … })` dictionary in the app (`strings.ts` files, `help-content.ts`, `ui-copy.ts`, `whats-new/releases.ts`, widget strings);
   - `app/locales/<code>.json` (copy `en.json`, same keys) and its entry in `app/locales/index.ts`;
   - reading-plan book names (`features/reading-plan/books.ts`);
   - the dashboard dictionary (`admin/src/lib/i18n.ts`, `ADMIN_DICTIONARY`).
3. `app/app.json`: add the code to `ios.infoPlist.CFBundleLocalizations` and `locales` (iOS permission prompts, `app/locales/native/<code>.json`); needs a native rebuild.
4. Content: nothing to change in code. The backend serves `?lang=<code>` from each item's translations; add the translations in the dashboard or through the API key (`backend/docs/API.md`, `adminMissingTranslations` lists what is left). Until then that language falls back to Arabic per field.
5. `npx vitest run` (the i18n guard included) and test the layout direction on a device.

## Gotchas (learned the hard way)

- **Self-appearing prompts (one per session):** any new card/popup/dialog that appears on its own (not opened by the user) must go through the attention coordinator (`features/attention/coordinator.ts`: add a kind in priority order, `claimAttention`/`useAttention` before showing), so it never shows together with the update prompt, What's New, the Home intro, tips or the share prompt.
- **Android dev build target:** `npx expo run:android --device <AVD name>` (e.g. `Pixel_9`), not the adb serial (`emulator-5554` is rejected). With `--no-bundler`, run `adb reverse tcp:8081 tcp:8081` so the app reaches Metro.
- **Local Expo modules** live in `app/modules/<name>/` (autolinked via `expo-module.config.json`). Their `android/build/` is gitignored; never commit it. Import native helpers from `'expo'` (`requireOptionalNativeModule`), not `expo-modules-core` (not resolvable from app code).
- **Layout direction (RTL/LTR) follows the app language**, set in `app/lib/i18n/boot.ts` (first import in `app/index.ts`) with `I18nManager.forceRTL` + one restart when it differs. Don't re-add `forcesRTL`/`supportsRTL` to the `expo-localization` plugin: native would re-force RTL on every launch and English would never be LTR. Changing language goes through `changeAppLanguage` (restarts the app), so strings are plain module-level values.
- **Dark mode on cold start:** RN/NativeWind/AppCompat night mode is per-process only. The native splash follows the per-app mode set by `setAppNightMode` (`app/modules/app-night-mode`, Android 12+, no-op on iOS). Any new theme-switching path must call it too.
- **Android share sheet result is unreliable**: a dismissed chooser can report success. Never treat `Share.share` on Android as proof the user shared (`features/share-prompt/share.ts`).
- **Text inside resizable Home tiles**: reuse `useFitLines()` in `features/home/HomeTile.tsx` (measures box + line height, clamps `numberOfLines`) instead of fixed line counts. Minimum tile sizes are in `minTileSize` (`features/profile/repository.ts`).
- **Known failing tests**: none right now (`__tests__/guards.test.ts` and `features/profile/__tests__/profile.test.ts` were fixed in the multi-language work). Run app tests with `npx vitest run --project @roi/app`, never `bun test`.
- **Store update check** (`features/app-update/AppUpdatePrompt.tsx`, `expo-in-app-updates`): skipped in `__DEV__`. Android's Play overlay only appears for installs from Play (internal testing track works); Play Console update priority >= 4 forces an immediate update. iOS looks up `ios.infoPlist.AppStoreID` (6839772282) in the `AppStoreCountry` store (eg) set in `app.json`.
- **iOS Release archive vs Debug sim build (prebuilt flavors):** React core (`Pods/React-Core-prebuilt`) and Expo precompiled modules swap Debug/Release xcframeworks; after a Release archive the Debug build can link the wrong flavor (undefined `RCTPackagerConnection`, or a launch SIGSEGV in `Props::Props`). Fix: write the *opposite* flavor into the marker (`React-Core-prebuilt/.last_build_configuration`, each module's `artifacts/.last_build_configuration`, lowercase), then run `react-native/scripts/replace-rncore-version.js -c Debug -r <rn ver> -p .` from `ios/Pods` and expo-modules-autolinking `scripts/ios/replace-xcframework.js -c debug -m <Name> -x <Pods/Name>`.
- **iOS archive signing:** the team has no registered devices, so automatic signing can't make a Development profile and the archive fails. The Release configs of `rway` and `ExpoWidgetsTarget` in the (gitignored) pbxproj use manual signing: `Apple Distribution` + the App Store profiles `Roi AppStore 1.0.0` / `Roi Widget AppStore 1.0.0` (made with `asc profiles create`; Xcode-managed profiles are rejected under manual signing). `withIosReleaseSigning` in `app/app.config.js` writes this on every prebuild; when the profiles are renewed, update the names there and in `.github/workflows/ios-release.yml`, and the `IOS_PROFILE_*` secrets.
- **Releasing:** bump `version` / `ios.buildNumber` / `android.versionCode` in `app/app.json`, add `release-notes/<version>/ar.txt` (≤ 500 chars), commit, then push tag `v<version>`. The tag runs `.github/workflows/android-release.yml` (Play production) and `ios-release.yml` (App Store, submitted for review). The tag must match `app.json`'s version. Secrets live in the GitHub repo settings; `APP_ENV_LOCAL` is the content of `app/.env.local` (the release bundle throws without `EXPO_PUBLIC_API_BASE_URL`).
