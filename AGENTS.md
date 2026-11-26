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

4. **Keyboard & Safe Area (Every Screen, Modal, and Dialog with `TextInput`)**
   - Every screen, `Modal`, or `Dialog` that contains a `TextInput` **must** handle both Safe Area and the on-screen keyboard:
     - **Screens**: wrap with `app/components/SafeAreaView.tsx` (`edges={['top', 'bottom']}`) and a `KeyboardAvoidingView` (`className="flex-1"`, `behavior={Platform.OS === 'ios' ? 'padding' : undefined}`).
     - **Full-screen `<Modal>`**: wrap with `SafeAreaView` from `react-native-safe-area-context` (`edges={['top', 'bottom']}`) and `KeyboardAvoidingView` (`className="flex-1"`, `behavior="padding"`).
     - **Dialogs**: reuse `app/components/ui/dialog.tsx` (which already wraps `DialogOverlay` in `KeyboardAvoidingView` and caps `DialogContent` height using `useSafeAreaInsets`).
     - **Scrollable lists/containers with inputs** (`ScrollView`, `FlatList`): always set `keyboardShouldPersistTaps="handled"` so tapping buttons or list items while the keyboard is open works on the first tap.

5. **Native Builds (One Fast Build Path Only)**
   - **iOS**: build and run only with `npx expo run:ios` (from `app/`). Never use `xcodebuild -derivedDataPath ...`: it creates a separate DerivedData cache, so every switch between the two rebuilds everything from scratch.
   - **Android**: build and run only with `npx expo run:android` (from `app/`). Don't call `./gradlew assembleDebug`/`installDebug` directly for dev builds, and never pass `--all-arch`: Expo builds only the connected device's ABI, while plain Gradle builds all 4 ABIs in `gradle.properties` (`reactNativeArchitectures`).
   - **Test builds = only what you need**: one target device, Debug, its single architecture (simulator/emulator ABI, e.g. `arm64-v8a` or `x86_64`). Never build all architectures, Release, or both platforms unless the task needs it. If you must call Gradle directly, pass `-PreactNativeArchitectures=<one abi>`.
   - The first build is slow; after that, builds are incremental and only recompile what changed. Don't `clean`, delete `ios/build`/`android/app/build`, or re-run `prebuild --clean` unless a build is actually broken.

6. **Reuse Shared Components & Read Their Comments First**
   - Before building any new UI pattern (collapsible/dismissible cards or banners, tabs, safe-area wrappers, back buttons, switches, dialogs, empty states, etc.), always check `app/components/` (and `app/components/ui/`) first and reuse the existing shared component instead of reimplementing it.
   - Read the component's JSDoc/comments and prop docs first (for example `AnimatedCollapse.tsx` for height + opacity + `collapseGap` animations, `TabPager.tsx`, `SafeAreaView.tsx`, `BackButton.tsx`, `ThemedSwitch.tsx`, `TeachingEmptyState.tsx`, `ui/dialog.tsx`) so you understand its behavior, edge cases, and why it is built that way instead of repeating past mistakes.
