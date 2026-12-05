---
phase: quick-261204-qig
plan: 01
subsystem: whats-new
status: complete
tags: [whats-new, changelog, settings, tabpager, share-prompt]
requires: [261204-qi8, 261204-qi9, 261204-qia, 261204-qib, 261204-qid, 261204-qie, 261204-qif]
provides:
  - "RELEASES / LATEST_RELEASE / findRelease / isWhatsNewPending / markWhatsNewSeen (app/features/whats-new/releases.ts)"
  - "getWhatsNewSeen / setWhatsNewSeen (MMKV pref.whats_new_seen)"
  - "TabPager hideTabBar prop"
  - "routes /whats-new and /settings/changelog"
key-files:
  created:
    - app/features/whats-new/releases.ts
    - app/features/whats-new/mockups.tsx
    - app/features/whats-new/WhatsNewScreen.tsx
    - app/features/whats-new/ChangelogScreen.tsx
    - app/features/whats-new/__tests__/whats-new.test.ts
    - app/app/whats-new.tsx
    - app/app/settings/changelog.tsx
  modified:
    - app/services/storage.ts
    - app/constants/app.ts
    - app/components/TabPager.tsx
    - app/app/index.tsx
    - app/features/settings/SettingsScreen.tsx
decisions:
  - "Share suppression uses qie's dedicated markWhatsNewShown() (sets whatsNewThisSession), not markPromptedThisSession; qie's host also sets it for any /whats-new visit"
  - "Release is marked seen both right before the auto push and on screen mount, so a repeated focus event cannot stack two copies"
commits: 5
plan_head_before: c2355c9
plan_head_after: 215c24a5f2d54ea7d6f697971cd6ae1a2b1c073a
actuals:
  tasks: 3
  commits: 5
metrics:
  completed: 2026-12-05
---

# Quick 261204-qig: «إيه الجديد» slider + «سجل التحديثات» Summary

An RTL, swipeable «إيه الجديد» route (one slide per feature: static mockup, title, 1-2 lines) is pushed from Home once per release for already-onboarded users. A «سجل التحديثات» Settings page lists every release, newest first, and opens any of them in the same slider.

## How to announce the next release

1. Add one entry at the TOP of `RELEASES` in `app/features/whats-new/releases.ts`, with `version` set to the app version it ships in (`app.json` `expo.version`). The version must differ from the previous entry's, or the popup won't show.
2. For each slide, add a small no-props mockup in `app/features/whats-new/mockups.tsx` (wrap it in `MockupFrame`, use theme tokens only).
3. Add the new mockup export names to the `vi.mock('../mockups')` list in the test.

No screen code changes. The popup shows only `RELEASES[0]`. Older entries appear in the Changelog.

## What was built

- `TabPager` gained `hideTabBar?: boolean` (default false). The width-measuring `onLayout` moved from the tab strip to the root view, which has the same width. Default rendering is otherwise unchanged.
- `releases.ts` has 7 slides in release `0.1.0`: home-tools, verse-play, play-modes, gradual-hide, daily-five, share, themes. `findRelease` falls back to the newest release for any unknown or non-string param. `isWhatsNewPending` is true when onboarding is complete and the stored version differs from the newest.
- `WhatsNewScreen` uses SafeAreaView (top/bottom), a BackButton header, a `TabPager` with `hideTabBar`, page dots (labelled «الشريحة n من m»), and «التالي» / «تمام». «تمام» calls back(), falling back to push(home). On mount it marks the newest release seen, but only when the newest release is the one shown.
- `app/index.tsx` uses `useFocusEffect`. When a release is pending it calls `markWhatsNewSeen()`, then `markWhatsNewShown()`, then `router.push(ROUTES.whatsNew)`. Onboarding `onComplete` calls `markWhatsNewSeen()`, so fresh installs and Drive restores never see the popup.
- `ChangelogScreen` is built on `SettingsPage` and shows one card per release with all slide titles and bodies. Each card is a `Link` to `/whats-new?version=…`.
- Settings has one «سجل التحديثات» row (History icon) at the top of the support group.

## Share-prompt setter used

`markWhatsNewShown()` from `app/features/share-prompt/rule.ts`. qie exported it for exactly this purpose (`whatsNewThisSession` flag). qie's `SharePromptHost` also sets the flag whenever the pathname is `/whats-new`, so the share prompt stays quiet for the session after the slider opens, including when it was opened from the Changelog. This follows the locked owner decision.

## Slides dropped

None. All 7 features landed. Copy was matched to what shipped:
- verse-play: the play button sits in the verse card header, not outside the card.
- play-modes: the real control is one cycling button with its caption underneath, and background/lock-screen playback is mentioned. The mockup shows all three states with تكرار الآية highlighted.
- gradual-hide: no level is picked by default. The chips use the real labels «إخفاء ٢٥٪ / إخفاء ٥٠٪ / إخفاء الكل».
- daily-five: the widget shows the pinned requests plus 5 daily picks.
- share: there are three real channels (WhatsApp story, social media, message to friends), so the slide uses neutral noun labels instead of the gendered CTAs.
- themes: one app colour colours both light and dark modes, plus «حسب الجهاز».

## Deviations from Plan

1. **[Rule 1 - Bug] Double-push guard.** `markWhatsNewSeen()` is now also called right before the automatic push in `index.tsx`, not only on screen mount. This stops a repeated focus event (for example from dev StrictMode) from pushing two copies before the screen mounts. Commit 215c24a.
2. **Setter name.** The plan called it `markPromptedThisSession()`. I used qie's dedicated `markWhatsNewShown()`, as the plan told me to do if the landed setter had a different name.
3. **Test imports** are placed above the `vi.mock` calls (Vitest hoists the mocks), so the new test file triggers no `import/first` warnings.
4. **Device check skipped,** as the coordinator instructed. See below.
5. No CHANGELOG.md exists in the repo, so none was updated.

## Verification

- `npx tsc --noEmit -p app/tsconfig.json`: no errors.
- `npx eslint --max-warnings 0` on every touched or new file: no issues.
- `cd app && npx vitest run`: 258 passed, 3 failed. All 3 failures are pre-existing, environmental, or unchanged:
  - guards physical-direction: the only offender is still `SpotlightTour.tsx`.
  - guards tailwind major: the worktree has no `admin/node_modules`.
  - profile gender phrasing.
- The new `features/whats-new` suite (15 tests) passes. It covers the pending rule, `findRelease`, release data integrity, the slide list, and the Home wiring.
- The guards hex-colour test passes, so the new files add no hex colours and no physical-direction classes.

## Device checks for the coordinator

On one platform and one device, using a Debug build (`npx expo run:ios` or `npx expo run:android` from `app/`):

1. **Upgrade:** install over a build that has already finished onboarding, then open the app. The slider slides in over Home with RTL layout and clears the notch and home indicator. The first slide is on the right. Swiping toward the left moves forward and the dots follow. The button reads «التالي» until the last slide, then «تمام». Tapping «تمام» pops back to Home. After a relaunch, nothing appears.
2. **Share suppression:** in the same session, after returning Home, the qie share card does not open. After the next cold start, qie behaves as usual.
3. **Fresh install:** finish onboarding. Home appears without the slider, both then and after a relaunch.
4. **Changelog:** Settings › «سجل التحديثات» slides in with a back arrow and lists release ٠.١.٠ with all 7 titles and bodies. Tapping it opens the slider, and «تمام» returns to the Changelog. After a relaunch, there is no popup.
5. **Skipped release:** temporarily add a second test entry at the top of `RELEASES`, then remove it. The popup shows only the new entry, and the Changelog lists both, newest first.
6. **TabPager regression:** ليا أنا / تشفع / the memorize practice tabs still show the tab strip and sliding underline, and both tap and swipe still work.
7. **Android:** hardware back closes the slider and the Changelog. At the largest system font, a slide's page scrolls and nothing is clipped.
8. **Visual:** each mockup reads well in light and dark mode and with a couple of seed colours.
9. **Deep link:** a widget tap into another tool (for example the تشفع widget) on an upgraded install is not interrupted. The popup appears only after navigating back to Home.

## Known Stubs

None. The mockups use only sample text («مزمور ٢٣: ١», a sample verse line). They are intentionally static and contain no personal data.

## Self-Check: PASSED

- All created files exist.
- Commits d04e0c8, b7afb19, 84ebaad, 27ad50f and 215c24a are ancestors of HEAD.
