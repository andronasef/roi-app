---
phase: quick-261204-qig
plan: 01
type: execute
wave: 1
depends_on: ["261204-qi8", "261204-qi9", "261204-qia", "261204-qib", "261204-qid", "261204-qie", "261204-qif"]
files_modified:
  - app/services/storage.ts
  - app/constants/app.ts
  - app/components/TabPager.tsx
  - app/features/whats-new/releases.ts
  - app/features/whats-new/mockups.tsx
  - app/features/whats-new/WhatsNewScreen.tsx
  - app/features/whats-new/ChangelogScreen.tsx
  - app/features/whats-new/__tests__/whats-new.test.ts
  - app/app/whats-new.tsx
  - app/app/settings/changelog.tsx
  - app/app/index.tsx
  - app/features/settings/SettingsScreen.tsx
autonomous: true
must_haves:
  truths:
    - "A user who already finished onboarding sees «إيه الجديد» once when Home is focused after a new release; it opens as a pushed route with the shared transition."
    - "After skipped releases, the popup shows only the newest release's slides."
    - "The screen is a swipeable slider, one slide per new feature: a static mockup, a short title and 1-2 lines of copy, with page dots; «التالي» on every slide but the last, «تمام» on the last."
    - "Paging and dots follow RTL: the first slide is on the right and swiping toward the left moves forward."
    - "Once shown, it does not come back for that release, even after relaunch, however it was closed."
    - "A fresh install never sees it, neither during nor right after onboarding."
    - "When the popup opens by itself, the share prompt from 261204-qie is suppressed for the rest of that session, so the two never stack."
    - "Settings has one «سجل التحديثات» row that opens a pushed Changelog page listing every release newest-first with its slide titles and bodies; tapping a release opens that release's slides in the same slider."
    - "Viewing an older release from the Changelog does not mark the newest release as seen and does not re-trigger the popup."
    - "Adding a release means adding one entry at the top of RELEASES; no screen code changes."
    - "A widget or deep-link launch into another screen is not interrupted; the popup waits for Home focus."
    - "Every slide describes a feature that is really in the app."
  artifacts:
    - app/features/whats-new/releases.ts
    - app/features/whats-new/mockups.tsx
    - app/features/whats-new/WhatsNewScreen.tsx
    - app/features/whats-new/ChangelogScreen.tsx
    - app/app/whats-new.tsx
    - app/app/settings/changelog.tsx
    - app/features/whats-new/__tests__/whats-new.test.ts
  key_links:
    - from: app/app/index.tsx
      to: app/features/whats-new/releases.ts
      via: "isWhatsNewPending on Home focus; markWhatsNewSeen when onboarding completes"
    - from: app/app/index.tsx
      to: app/app/whats-new.tsx
      via: "router.push(ROUTES.whatsNew)"
    - from: app/app/index.tsx
      to: app/features/share-prompt/rule.ts
      via: "markPromptedThisSession() immediately before the auto push"
    - from: app/features/whats-new/WhatsNewScreen.tsx
      to: app/components/TabPager.tsx
      via: "TabPager with hideTabBar, one page per slide"
    - from: app/features/whats-new/WhatsNewScreen.tsx
      to: app/features/whats-new/releases.ts
      via: "findRelease(version param) for the slides; markWhatsNewSeen on mount when the newest release is shown"
    - from: app/features/whats-new/releases.ts
      to: app/features/whats-new/mockups.tsx
      via: "each slide's Mockup component"
    - from: app/features/whats-new/ChangelogScreen.tsx
      to: app/app/whats-new.tsx
      via: "Link to ROUTES.whatsNew with the release version as a param"
    - from: app/features/settings/SettingsScreen.tsx
      to: app/app/settings/changelog.tsx
      via: "SettingsRow href ROUTES.settingsChangelog"
---

<objective>
Add the Arabic RTL «إيه الجديد» slider as a real pushed route, shown once per release, with a «سجل التحديثات» page in Settings for older releases.

How it works:
- `RELEASES` (newest first) holds `{ version, slides: [{ id, title, body, Mockup }] }`. The auto popup shows only the newest release, even after skipped releases. Older entries stay available in the Changelog.
- One MMKV string remembers the last release version seen. Fresh installs are marked as seen when onboarding finishes.
- Paging reuses the existing `TabPager` engine (Reanimated + gesture, already RTL-correct) through a new `hideTabBar` prop. No carousel library, no new dependency.
- Mockups are static components built from the app's own `Text`, `Icon`, lucide icons and theme tokens. No screenshot images.
- The Changelog is a Settings sub-page on the shared `SettingsPage` shell (safe area top and bottom, BackButton, push transition). Each release card opens `/whats-new?version=…` in the same slider.
- Share collision: when the popup opens by itself, qig calls qie's session setter so the share prompt stays quiet until the next cold start. Order is safe because qig depends on qie.

Owner decisions applied: no Home tile (a notice, not a tool; Settings entry covers AGENTS.md rule 1); skipped-release question resolved as newest-only plus Changelog; one Settings row («سجل التحديثات»), which replaces the earlier plan for a separate reopen row; first release covers this batch's features.

Purpose: existing users learn what changed, one feature at a time, without being nagged, and can always look back.
Output: routes `/whats-new` and `/settings/changelog`, folder `app/features/whats-new/`, a `TabPager` option, one Settings row, one test file.

Not planned (not asked): remote-driven notes, skip button, telemetry, showing missed slides in the popup.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/components/TabPager.tsx
@app/components/BackButton.tsx
@app/components/SafeAreaView.tsx
@app/app/index.tsx
@app/app/gratitude.tsx
@app/app/settings/appearance.tsx
@app/services/storage.ts
@app/constants/app.ts
@app/features/home/registry.ts
@app/features/home/HomeTile.tsx
@app/features/settings/SettingsScreen.tsx
@app/features/settings/SettingsLayout.tsx
@app/features/onboarding/OnboardingFlow.tsx

At planning time none of the files in files_modified had uncommitted changes. Sibling items in this batch run first (depends_on) and may have edited `constants/app.ts`, `services/storage.ts`, `SettingsScreen.tsx` or `HomeTile.tsx`: read the current file and add to it. The slides describe what those siblings built, so read their SUMMARY files in `.planning/quick/261204-{id}-*/` and their UI before writing copy or mockups.

Share-prompt session flag: 261204-qie plans `app/features/share-prompt/rule.ts` (a leaf module with no react-native or MMKV) with module-level session flags and a setter `markPromptedThisSession()` that makes `shouldSharePromptFor` false for the rest of the session. Read the landed `rule.ts` first and use whatever its exported setter is actually called. If no such setter exists, stop and report; do not invent state in qig.

No CHANGELOG.md exists, so none to update. No new packages, no native rebuild. Run every command from the repo root.

Guard tests (app/__tests__/guards.test.ts) reject hex colours and physical-direction classes (ml, mr, pl, pr, left, right, text-left, text-right, tracking). New screens and mockups must use theme tokens and start/end classes only.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Slider pipeline end to end with the first slide (pager option, data, screen, route, Home trigger, share suppression)</name>
  <files>app/services/storage.ts, app/constants/app.ts, app/components/TabPager.tsx, app/features/whats-new/releases.ts, app/features/whats-new/mockups.tsx, app/features/whats-new/WhatsNewScreen.tsx, app/app/whats-new.tsx, app/app/index.tsx</files>
  <action>
Eight files, each a few lines, all on one path; keep them together.

storage.ts: add STORAGE_KEYS.WHATS_NEW_SEEN = 'pref.whats_new_seen', `getWhatsNewSeen(): string | null` and `setWhatsNewSeen(version: string): void`, in the style of the neighbouring accessors.

constants/app.ts: add `whatsNew: '/whats-new'` to ROUTES.

TabPager.tsx: add optional prop `hideTabBar?: boolean` (default false). When true, do not render the tab strip or its sliding underline. Move the width-measuring onLayout from the tab strip to the root View (same width), so measuring works with or without the strip. `tabs` stays required (keys, page count, a11y labels). Default behaviour, class names and the gesture/animation code must stay exactly as they are, because every tabbed screen shares this file.

releases.ts (relative imports only, so Vitest resolves them): export types `Slide` ({ id, title, body, Mockup: ComponentType }) and `Release` ({ version, slides }); export `RELEASES: readonly Release[]`, newest first, with a comment on how to add a release (new entry at the top, `version` = the app version it ships in; the popup shows only the newest, older entries feed the Changelog). First entry: version '0.1.0' (the current expo.version in app.json), starting with the slide below. Export `LATEST_RELEASE = RELEASES[0]`; `findRelease(version: unknown): Release`, which returns the release whose version equals the value when it is a string and otherwise (undefined, array, unknown string) falls back to LATEST_RELEASE, so a hand-made deep link can never break the screen; `isWhatsNewPending()` (true only when getOnboardingCompleted() is true and getWhatsNewSeen() differs from LATEST_RELEASE.version; plain string inequality); and `markWhatsNewSeen()` (stores LATEST_RELEASE.version).

First slide, id 'home-tools': title «أدوات جديدة للرئيسية»; body «بركة اليوم، واسم الله اليوم، وهصلي لمين النهارده. وترتيبها بإيدك من زرار التعديل في الرئيسية.» Copy everywhere in this plan is neutral between male and female readers (noun phrases, no imperatives, no «تقدر/تقدري»).

mockups.tsx: a `MockupFrame` wrapper (rounded-2xl border border-border bg-card p-4, fixed height about h-44, overflow hidden, centred content) that is decorative only: pointerEvents none, accessibilityElementsHidden and importantForAccessibility no-hide-descendants, because title and body carry the meaning. First mockup `HomeToolsMockup`: three small tile cards in a row using the same card look as TILE_CARD in HomeTile.tsx, each a lucide icon in an accent circle plus a short label (بركة اليوم, اسم الله اليوم, هصلي لمين النهارده); use HOME_REGISTRY icons and titles when the new tools are registered there. Built from the shared Text and Icon components.

WhatsNewScreen.tsx: read the optional `version` search param with useLocalSearchParams and pick the release with findRelease; never render the raw param. Shared SafeAreaView (edges top and bottom). Header like SettingsPage: BackButton (label 'رجوع') and the title «إيه الجديد» with accessibilityRole header and MAX_FONT_SIZE_MULTIPLIER. Body: `TabPager` with hideTabBar, tabs built from the slides (id and title), a numeric `index` state passed as activeIndex with onChange updating it, and one page per slide: `<Mockup />` above a centred bold title and a centred muted body, using text-center and theme tokens. Footer: page dots in a flex-row (it mirrors in RTL by itself, so the first dot is on the right), styled like the step dots in OnboardingFlow (active dot bg-accent and wider, others bg-border), with accessibilityLabel «الشريحة {n} من {total}» using toArabicDigits from @roi/shared; then a primary button at least 44px high that reads «التالي» and moves to the next index, or «تمام» on the last slide, which closes the screen with `router.canGoBack() ? router.back() : router.push(ROUTES.home)`. Closing goes back to whichever screen opened it (Home or Changelog). In a mount effect, call markWhatsNewSeen() only when the shown release is LATEST_RELEASE: marking on mount, not on a button press, counts every way of leaving and keeps Home from pushing again, and viewing an older release must not change the stored value. No TextInput, so no KeyboardAvoidingView.

app/app/whats-new.tsx: thin route rendering WhatsNewScreen, same shape as app/app/gratitude.tsx. The root Stack already applies SCREEN_OPTIONS, so the push transition needs no layout change. Never a Modal, overlay or conditional render.

app/app/index.tsx: add a useFocusEffect (useCallback body) that, when isWhatsNewPending() is true, first calls the share-prompt session setter from `features/share-prompt/rule.ts` (qie's `markPromptedThisSession()`, see context) and then router.push(ROUTES.whatsNew). Setting the flag at push time, before the screen opens, guarantees it is in place when Home regains focus and qie's Home host re-evaluates. Only this automatic path sets it. Use focus, not a mount effect, so widget and notification deep links are not covered. In the OnboardingFlow onComplete handler call markWhatsNewSeen() before setOnboardingDone(true); every onboarding exit (including Drive restore) goes through it, so fresh installs are marked seen. Keep the getOnboardingCompleted, OnboardingFlow and HomeScreen references (an onboarding test asserts them). No replace or Redirect. AppLockGate keeps the navigator mounted under its lock screen, so no lock handling is needed.
  </action>
  <verify>
    <automated>node_modules/.bin/tsc -p app/tsconfig.json && bun run --cwd app lint && bun run test --project @roi/app features/onboarding features/home</automated>
  </verify>
  <done>Typecheck [HEAD=exit 0 EXPECT=exit 0], lint [HEAD=exit 0 EXPECT=exit 0] and the onboarding and home tests pass; `/whats-new` exists with one real slide, dots and a working Next/Done button; Home pushes it only when pending and suppresses qie's prompt for the session first; screens that use TabPager still render their tab strip.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: The remaining slides and mockups, matched to what landed, plus the rule test</name>
  <files>app/features/whats-new/mockups.tsx, app/features/whats-new/releases.ts, app/features/whats-new/__tests__/whats-new.test.ts</files>
  <behavior>
    - Onboarding not completed: not pending.
    - Fresh install (markWhatsNewSeen then setOnboardingCompleted(true)): not pending.
    - Upgrade (onboarding completed, nothing stored): pending.
    - After markWhatsNewSeen: not pending.
    - An older stored version such as '0.0.1': pending.
    - findRelease returns the matching release for a known version string, and LATEST_RELEASE for undefined, an array, an empty string or an unknown string.
    - RELEASES is non-empty, versions are unique, every release has at least one slide, slide ids are unique within a release, every slide has a title, a body and a Mockup function.
    - Wiring: the source of app/app/index.tsx contains the share-prompt session setter call and ROUTES.whatsNew (same source-reading style as the onboarding wiring test).
  </behavior>
  <action>
Write the test first. Mock react-native-mmkv with a Map-backed createMMKV as in app/features/home/__tests__/home.test.ts, clear the Map before each case, and mock '../mockups' so each of its exports is a no-op component (list the real export names). Import releases.ts and storage with relative paths.

Then add one slide and one exported mockup per remaining feature to releases.ts and mockups.tsx, in this order. Before writing each, read the sibling's SUMMARY and UI; correct labels, captions and wording to what shipped, and delete the slide of any feature that did not land (if none landed, stop and report). Slide copy is a title plus at most two short lines, in neutral Egyptian Arabic.

2. id 'verse-play', mockup `VersePlayMockup` (from qi8): title «تشغيل تسجيلك من كارت الآية»; body «زرار تشغيل بره الكارت بيشغّل آخر تسجيل للآية، وبيظهر بس لما يكون للآية تسجيل.» Mockup: a verse card row with two lines of sample text and, outside the card at the inline end, a round bg-primary button with a Play icon.
3. id 'play-modes', mockup `PlayModesMockup` (qi9): title «أوضاع تشغيل الآية»; body «عادي، أو تكرار الآية، أو تكرار الكل من الأول. واسم الوضع مكتوب تحت الزرار.» Mockup: the three mode icons (Play, Repeat1, Repeat) as chips with the middle one selected, and the mode's real caption under it.
4. id 'gradual-hide', mockup `GradualHideMockup` (qia): title «إخفاء تدريجي أوضح»; body «الأول نسبة الإخفاء: ٢٥٪ أو ٥٠٪ أو إخفاء الكل، وبعدين الآية تظهر بيها.» Mockup: three chips (٢٥٪، ٥٠٪، إخفاء الكل) with ٥٠٪ selected, and a verse line whose hidden words are rounded bg-muted bars.
5. id 'daily-five', mockup `DailyFiveMockup` (qid): title «٥ طلبات كل يوم»; body «بيتختار ٥ طلبات من قايمة تشفع لكل يوم، وبيفضلوا ثابتين لحد آخر اليوم.» Mockup: five rows, each a muted name bar and a circle.
6. id 'share', mockup `ShareMockup` (qie): title «مشاركة أقرب»; body «اختيارين بس: ستوري واتساب أو فيسبوك، أو رسالة شخصية.» Mockup: two option buttons with icons and the real option labels.
7. id 'themes', mockup `ThemesMockup` (qif): title «شكل أهدى»; body «ألوان الفاتح والداكن اتظبطت، والتطبيق بيتبع وضع التليفون.» Mockup: Sun and Moon icons and three swatches built from bg-primary, bg-accent and bg-muted. Adjust the body to what the themes item actually changed.

Every mockup sits inside MockupFrame, uses only Text, Icon, lucide icons and theme-token classes (no hex, no image assets), takes no props and has no handlers. Where a sibling exports a small presentational piece that fits (a play button, a chip), reuse it; otherwise draw the simple version here. No sibling-owned file is edited.
  </action>
  <verify>
    <automated>bun run test --project @roi/app features/whats-new features/onboarding features/home && node_modules/.bin/tsc -p app/tsconfig.json && bun run --cwd app lint</automated>
  </verify>
  <done>The rule, lookup, data-integrity and wiring tests pass; every slide matches a landed feature and has its mockup; typecheck and lint are clean.</done>
</task>

<task type="auto">
  <name>Task 3: Changelog page («سجل التحديثات») and its Settings row, full test run, device check</name>
  <files>app/features/whats-new/ChangelogScreen.tsx, app/app/settings/changelog.tsx, app/features/settings/SettingsScreen.tsx, app/constants/app.ts</files>
  <action>
constants/app.ts: add `settingsChangelog: '/settings/changelog'` to ROUTES next to the other settings routes.

ChangelogScreen.tsx: built on the shared `SettingsPage` shell from features/settings/SettingsLayout (title «سجل التحديثات», safe area top and bottom, BackButton with the settings fallback, push transition from the root Stack). Map over RELEASES in array order, which is newest first. Each release is one card (rounded-2xl border border-border bg-card p-4 with an active:bg-muted state, at least 44px high) wrapped in a Link with asChild to ROUTES.whatsNew with the release version as a param, with accessibilityRole button and a label naming the version. Card header row: «الإصدار {toArabicDigits(version)}» in bold plus a ChevronLeft icon in muted-foreground like SettingsRow; below it, each slide of the release as its title (bold, small) over its body (muted), start-aligned. Theme tokens and start/end classes only. Use the shared SettingsGroup spacing, not a new layout system.

app/app/settings/changelog.tsx: thin route rendering ChangelogScreen, same shape as app/app/settings/appearance.tsx. No settings layout file exists, so the root Stack applies the push transition.

SettingsScreen.tsx: add one SettingsRow labelled «سجل التحديثات» with `href={ROUTES.settingsChangelog}` (navigation, so push applies) and a lucide icon not already used on that screen, such as History, at the start of the support group's children, before the mapped support rows. Do not add a second «إيه الجديد» row. Leave the support action logic and any share-card wiring from 261204-qie untouched.

Then run the whole app test suite. Three tests failed before this plan (two in app/__tests__/guards.test.ts: SpotlightTour direction classes and GoogleLogoIcon hex colours; one gender-copy case in app/features/profile/__tests__/profile.test.ts). This plan must add no new failure and no new offender to those lists; do not fix them here.
  </action>
  <verify>
    <automated>bun run test --project @roi/app && node_modules/.bin/tsc -p app/tsconfig.json && bun run --cwd app lint</automated>
    <human-check>
One platform, one device, Debug build via `npx expo run:ios` or `npx expo run:android` from app/.
1. Install over a build that already finished onboarding, then open the app. The slider slides in over Home with the right-to-left layout, clear of the notch and home indicator. The first slide is on the right. Swipe toward the left: the next slide arrives, the dots follow, and the button reads «التالي» until the last slide, where it reads «تمام». Tap «تمام»: it returns to Home with the pop transition. Relaunch: nothing appears.
2. Same session as step 1, after returning to Home: the share card from qie does not open. After the next cold start, qie behaves as usual.
3. Clean install: finish onboarding. Home appears and the slider does not; relaunch, still not.
4. Settings, «سجل التحديثات»: the page slides in with a back arrow and lists the release newest-first with its slide titles and bodies. Tap the release: the slider opens on that release's slides; «تمام» returns to the Changelog. Relaunch: the popup still does not appear.
5. With a second test entry temporarily added at the top of RELEASES (then removed): the popup shows only the new entry, and the Changelog lists both, newest first.
6. Open a tabbed screen such as ليا أنا or تشفع: the tab strip and sliding underline still work as before.
7. Android: hardware back closes the slider and the Changelog; check one slide at the largest system font size and confirm the page scrolls.
    </human-check>
  </verify>
  <done>The Changelog lists every release newest-first and opens each release's slides; one Settings row reaches it; no new test failures beyond the pre-existing three; the device check passes for upgrade, share suppression, fresh install, Changelog, skipped release, tab regression and Android back.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| External deep link to app route | Any app can open `roi://whats-new?version=…` or `roi://settings/changelog` |
| Navigator under app lock | The auto-push can happen while the lock screen covers the navigator |

## STRIDE Threat Register

ASVS level 1, block on high.

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qig-01 | S (Spoofing) | deep links to `/whats-new` and `/settings/changelog` | low | accept | Static bundled content; the only input is the version param (see T-qig-06); writes only the seen key |
| T-qig-02 | I (Information disclosure) | auto-push while app is locked | low | accept | AppLockGate is unchanged and still covers the navigator; slides hold no personal data (mockups use sample text only) |
| T-qig-03 | D (Denial of service) | Home focus pushing in a loop | medium | mitigate | Screen stores the version on mount, before Home can regain focus; rule covered by tests |
| T-qig-04 | T (Tampering) | MMKV seen-version value | low | accept | Only compared for string equality, never parsed or rendered |
| T-qig-05 | T (Tampering) | shared TabPager change | low | mitigate | Additive prop with default off; tab-strip regression step in the device check |
| T-qig-06 | T (Tampering) | `version` route param | low | mitigate | Matched by equality against RELEASES in findRelease, unknown or non-string values fall back to the newest release, the raw value is never rendered or stored; covered by tests |
| T-qig-07 | D (Denial of service) | popup stacking on the share prompt | low | mitigate | Session setter from qie's rule module called before the auto push; wiring test and device step 2 |
| T-qig-SC | T (Tampering) | package installs | high | mitigate | No package is installed or changed by this plan; paging uses existing Reanimated and gesture-handler |
</threat_model>

<verification>
- Full app test run shows no failures beyond the pre-existing three; typecheck and lint pass.
- Device check passes for upgrade, share suppression, fresh install, Changelog, skipped release, tab regression and Android back.
</verification>

<success_criteria>
An existing user sees a swipeable, RTL «إيه الجديد» slider exactly once per release (newest only, never stacked on the share prompt), as a pushed route they can step through or dismiss; a new user never sees it for the release they installed; every release stays readable from «سجل التحديثات» in Settings.
</success_criteria>

<output>
Create `.planning/quick/261204-qig-what-s-new-an-in-app-screen-shown-once-after-each-important/261204-qig-SUMMARY.md` when done. Include: how to announce the next release (add one entry at the top of RELEASES in app/features/whats-new/releases.ts plus any new mockup in mockups.tsx), that TabPager gained the hideTabBar prop, the share-prompt setter name actually used, and which slides were dropped, if any.
</output>
