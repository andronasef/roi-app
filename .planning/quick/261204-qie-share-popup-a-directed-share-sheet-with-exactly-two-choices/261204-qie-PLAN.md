---
phase: quick
plan: 261204-qie
type: execute
wave: 1
depends_on: []
files_modified:
  - app/features/share-prompt/rule.ts
  - app/features/share-prompt/state.ts
  - app/features/share-prompt/share.ts
  - app/features/share-prompt/SharePromptCard.tsx
  - app/features/share-prompt/SharePromptHost.tsx
  - app/features/share-prompt/__tests__/share-prompt.test.ts
  - app/app/(dev)/share-prompt.tsx
  - app/app/_layout.tsx
  - app/features/security/AppLockGate.tsx
  - app/services/storage.ts
  - app/constants/telemetry.ts
  - app/features/settings/SettingsScreen.tsx
  - app/features/settings/support.ts
  - app/features/settings/__tests__/settings.test.ts
  - app/features/profile/ui-copy.ts
  - app/locales/ar.json
  - app/app.json
autonomous: true
must_haves:
  truths:
    - "After a first threshold of meaningful actions (finished verse review, prayed, saved gratitude line) a share card opens by itself on Home, from a root-level host, at most once per app session"
    - "The decision lives in one pure, unit-tested function (shouldSharePromptFor): بعدين re-arms after +10 more actions, closing with X re-arms after +30, لا شكراً never again, a completed share never again"
    - "The card never auto-opens in a session where the store-review request was made, in a session where the What's new screen was shown, or while the app lock screen is up"
    - "The card is title + body + three share buttons (WhatsApp story, social media, message to friends), then بعدين and لا شكراً; no photo, name, signature or developer note"
    - "All three channels send the same owner-written message with the sharer's own store link (App Store on iOS, Play Store on Android via resolvePlatformStoreUrl)"
    - "If the user backs out of the OS share sheet the card comes back open; on a successful share the state is marked completed and a short thank-you shows"
    - "The Settings share row opens the same card in manual mode at any time: no counter reads or writes, no بعدين/لا شكراً, only a successful share changes persisted state (completed)"
    - "All copy is the owner's final text, nothing is a placeholder: the title, body, three button labels and the thank-you have male and female versions in ui-copy.ts (read through the profile gender like other gendered copy); the shared message and the بعدين / لا شكراً / open-failed strings are neutral in ar.json"
    - "The iOS store link is the App Store URL https://apps.apple.com/app/id6839772282, set as ios.appStoreUrl in app.json so StoreReview.storeUrl() and resolvePlatformStoreUrl return it; Android keeps the Play Store URL"
    - "Analytics are four generic allowlisted events with no payload (shown, shared, later, no_thanks); the shared message and the prompt state contain no personal data"
    - "A dev-only route (deep link roi://share-prompt) force-shows the card, arms the real host for the next Home visit, and resets prompt state"
  artifacts:
    - app/features/share-prompt/rule.ts
    - app/features/share-prompt/state.ts
    - app/features/share-prompt/share.ts
    - app/features/share-prompt/SharePromptCard.tsx
    - app/features/share-prompt/SharePromptHost.tsx
    - app/features/share-prompt/__tests__/share-prompt.test.ts
    - app/app/(dev)/share-prompt.tsx
  key_links:
    - from: app/app/_layout.tsx
      to: app/features/security/AppLockGate.tsx
      via: "root layout passes SharePromptHost to AppLockGate's unlocked-only slot, so the host is never mounted while locked"
    - from: app/features/share-prompt/SharePromptHost.tsx
      to: app/features/share-prompt/rule.ts
      via: "usePathname() is Home, then countMeaningfulActions(db) + readPromptState() into shouldSharePromptFor(); a /whats-new pathname sets the whats-new session flag"
    - from: app/features/settings/SettingsScreen.tsx
      to: app/features/share-prompt/SharePromptCard.tsx
      via: "share row sets state; card rendered via SettingsPage overlays with mode manual"
    - from: app/features/settings/support.ts
      to: app/features/share-prompt/rule.ts
      via: "requestAppReview calls markStoreReviewPrompted() so the auto prompt skips that session"
    - from: app/features/share-prompt/share.ts
      to: app/features/settings/support.ts
      via: "getStoreLink() calls resolvePlatformStoreUrl() for the {storeLink} token"
---

<objective>
Replace the generic app share with a directed share card, shown two ways: automatically after the user has done enough meaningful things in the app, and on demand from the Settings share row. The pattern is ported from Soundboard Maker's share prompt (counter thresholds, بعدين vs closed re-arm gaps, no-thanks, completed, one prompt per session, never next to the rating prompt, root-level listener). Ro'i has no ads or rewards, so the reward logic is dropped. The owner dropped the developer-note part: no photo, name or signature.

Purpose: ask at a good moment, in the owner's words, and send the user to the channel they prefer.
Output: a `features/share-prompt` module (rule, state, share builders, card, host), host mounted at the root, Settings row rewired, four allowlisted analytics events, the final copy in ar.json, a dev route, tests.

The card (auto mode), top to bottom: title, body, three buttons, بعدين, لا شكراً. Manual mode (Settings): title, body, three buttons.

Copy is FINAL, written by the owner, used verbatim. Ten keys in two places.

Gendered, in `app/features/profile/ui-copy.ts` (`UI_COPY`, read with `uiCopy(key, profile.gender)` and `useProfile()` exactly like `appLockBody` in `AppLockGate.tsx`), six keys, male / female:
- shareTitle: «متوقفش البركة عندك» / «متوقفيش البركة عندك»
- shareBody: «زي ما التطبيق ده كان سبب بركة كبيرة ليك، عاوزينك كمان تبارك غيرك إنه يعرفه هو كمان. فبنطلب منك إنك تشاركه مع اللي حواليك بالطريقة اللي تحبها.» / «زي ما التطبيق ده كان سبب بركة كبيرة ليكي، عاوزينك كمان تباركي غيرك إنه يعرفه هو كمان. فبنطلب منك إنك تشاركيه مع اللي حواليكي بالطريقة اللي تحبيها.»
- shareStoryCta: «شاركه ستوري واتساب» / «شاركيه ستوري واتساب»
- shareSocialCta: «شاركه على السوشيال ميديا» / «شاركيه على السوشيال ميديا»
- shareMessageCta: «شاركه في رسالة لأصحابك» / «شاركيه في رسالة لأصحابك»
- shareThanks: «شكراً إنك شاركته 🤍» / «شكراً إنك شاركتيه 🤍» (female form written by the planner)

Neutral, in `app/locales/ar.json`, four keys:
- shareText (the message, same for all three channels, first-person so it stays neutral; four lines joined by a newline, `{storeLink}` is a token replaced at runtime): «ده أبلكيشن حبيت أشاركك بيه.» / «ده أبلكيشن روعي، فكرته إنه كل يوم بيديك آيات باسمك.» / «فيه تقدر تحفظ آيات أو تكتب أسماء ناس تصلّيلهم.» / «أشجعك تحمّله: {storeLink}»
- shareLaterCta: «بعدين»
- shareNoThanksCta: «لا شكراً»
- shareOpenFailed: «مقدرناش نفتح التطبيق ده»
The last three and the female thank-you were written by the planner as short Egyptian Arabic at the coordinator's request (the owner may still tweak them). Existing keys reused unchanged: `settingsShareCta` (Settings row label), `close`.

Store link: `ios.appStoreUrl` = "https://apps.apple.com/app/id6839772282" is added to `app/app.json` (App Store id 6839772282, taken from App Store Connect), so iOS shares the App Store URL and Android keeps the Play Store URL.

Call-site audit (done at planning time):
- `app/features/settings/SettingsScreen.tsx` (the OS share call in `runSupportAction`, "شارك التطبيق" row) is the ONLY app-share call site. Task 3 replaces it.
- `app/features/sync/zip-backup.ts` (`Sharing.shareAsync`) exports the private backup file. It is NOT an app share: never touch it and never route it through this card.
- Verse long-press is a clipboard copy, not a share. Out of scope.
- Store review fires only from the Settings row (`requestAppReview` in `support.ts`, user-initiated). There is no automatic rating prompt today, so "never in the same session" is a session flag set inside `requestAppReview`; the explicit user tap is never blocked.

No new dependency and no native change. Not a new tool or widget, so no Homepage Editor registration; the dev route is a screen and follows the screen rules (SafeAreaView, push transition via the `(dev)` Stack).
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@app/components/ui/dialog.tsx
@app/features/settings/SettingsScreen.tsx
@app/features/settings/support.ts
@app/features/security/AppLockGate.tsx
@app/app/_layout.tsx
@app/features/db/schema.ts
@app/services/storage.ts
@app/constants/telemetry.ts

Git hygiene. The earlier uncommitted work is now committed (HEAD 994f9b0), so `app/app/_layout.tsx`, `app/app.json` and the rest start clean. Stage only your own files; never `git add -A`. Do not edit `app/features/home/HomeScreen.tsx`, `app/components/SafeAreaView.tsx`, `app/components/ui/text.tsx`, root `package.json` or `app/app.config.js`: the dev route is reached by the deep link `roi://share-prompt` (the `(dev)` group does not appear in the URL).

Sibling 261204-qig (What's new) already lists 261204-qie in its `depends_on`, so it runs after this plan; it also edits `SettingsScreen.tsx` and `storage.ts`, so keep your changes small and additive there. qig needs NO change from this plan: What's new is a pushed route at `/whats-new` (`app/app/whats-new.tsx`, pushed on Home focus), and the share host, mounted at the root, observes the pathname itself (see Task 1).

Baselines at planning time: `bun run test app/features/settings` passes (6 tests); `bunx tsc -p app/tsconfig.json --noEmit` exits 0. `app/features/profile/__tests__/profile.test.ts` already fails on `onboarding3Helper` (identical male/female text): pre-existing, leave it. `settings.test.ts` has 3 pre-existing `import/first` ESLint warnings: lint only source files. The repo has no CHANGELOG.md.

Facts established during planning that the tasks rely on:
- Meaningful-action counter: derive it from the DB, no new instrumentation. Count live rows (`deletedAt IS NULL`) in `prayerEvents` + `reviewEvents` + `gratitudeLines`. These are written by `logPrayerWithNote`/`logBatchPrayed`, `reviewVerse`, `upsertGratitudeLine`, so no call site needs editing. Gratitude is one row per day, so edits do not inflate it. Trade-off to accept: a restore or Drive merge on a new device brings historic rows and can fire the prompt early; deleting rows lowers the count.
- Test DB pattern: tests build an in-memory better-sqlite3 + drizzle DB and run `migrate` against `app/drizzle` (see `app/features/profile/__tests__/profile.test.ts`, local helper `openMigratedMemoryDb`). Mock native modules the way `app/features/notifications/__tests__/scheduler.test.ts` and `app/features/settings/__tests__/settings.test.ts` do (`vi.mock` for `react-native`, `expo-linking`, `expo-store-review`, `../../../services/storage`).
- Home is `ROUTES.home` ('/') and renders OnboardingFlow or HomeScreen; the host must also require `getOnboardingCompleted()`.
- On iOS the shared Dialog renders inside a `FullWindowOverlay`, which draws above natively presented sheets. So the card must be hidden (Dialog open=false) while the OS share sheet is up and re-shown when the user backs out.
- React Native's `Share` returns a dismissed action on iOS only; Android always reports shared. Known limitation, no reward is at stake.
- WhatsApp has NO public deep link that posts a Status/story directly. `whatsapp://send?text=` and `https://wa.me/?text=` both land on WhatsApp's chat picker. The only no-dependency route that reaches «حالتي / My status» is the OS share sheet, where WhatsApp itself offers it. That decides the channel mapping below.
- Channel mapping (the simplest route that is reliable and, where possible, distinct):
  - Story button: OS share sheet with the message. It is the closest no-dependency route to a WhatsApp Status (the user taps WhatsApp then «حالتي»). A direct `whatsapp://` open is NOT used: it cannot reach Status and would make this button identical to the message button. Leave a `ponytail:` comment at this call naming the ceiling: no public Status deep link; a real Status/Stories composer needs a native dependency (`react-native-share` plus a Facebook App ID), add only if the owner approves it.
  - Social button: OS share sheet with the same message; on iOS also pass the store link as the `url` item so Facebook (which drops prefilled text and keeps only the link) gets it. On Android this is the same call as the story button.
  - Message button: `https://wa.me/?text=` (WhatsApp's documented click-to-chat link without a number, shows the contact picker). https, so it passes the https-only `openSupportUrl` guard. Different from the social sheet, so no duplicate.
- Store link: `resolvePlatformStoreUrl(platform)` in `support.ts` prefers `StoreReview.storeUrl()`, which expo-store-review reads from `expo.ios.appStoreUrl` / `expo.android.playStoreUrl` in the app config (`app.config.js` receives `app.json` as `config` and returns it, so the new key reaches `Constants.expoConfig`; it is JS-only config, no native rebuild). Its Android fallback reads `android.playStoreUrl` from `app.json` directly; its iOS fallback is `SUPPORT_URLS.rate`. Mirror the Android pattern for iOS (read `ios.appStoreUrl` from `app.json` before the rate fallback) so the link is correct and unit-testable even when `storeUrl()` returns null. Existing settings tests do not depend on the iOS fallback (the iOS store-url test uses a fake adapter that returns its own URL).

Open items for the owner (none block execution; the default is what the plan builds):
1. Story and social are the same OS sheet on Android; on iOS they differ only by the extra `url` item. Truly separate WhatsApp-Status and Facebook-Stories composers need `react-native-share` plus a Facebook App ID (native dependency and prebuild). Default: no dependency.
2. Android cannot tell "shared" from "backed out of the sheet", so there a sheet close counts as shared (iOS is exact); the wa.me message channel is optimistic on both platforms (opening WhatsApp counts as done).
3. Facebook may still show only the link, not the prefilled text; that is Facebook's own policy.
4. The shared message is first-person and addressed to a friend whose gender is unknown, so it stays one neutral text (it uses masculine forms like «تقدر», «أشجعك تحمّله»); a gendered recipient variant is not possible.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Auto path end to end with the story channel (counter, rule, host at root, card, share sheet)</name>
  <files>app/features/share-prompt/rule.ts, app/features/share-prompt/state.ts, app/features/share-prompt/share.ts, app/features/share-prompt/SharePromptCard.tsx, app/features/share-prompt/SharePromptHost.tsx, app/features/share-prompt/__tests__/share-prompt.test.ts, app/app/_layout.tsx, app/features/security/AppLockGate.tsx, app/services/storage.ts, app/constants/telemetry.ts, app/features/profile/ui-copy.ts, app/locales/ar.json, app/app.json, app/features/settings/support.ts</files>
  <read_first>app/features/profile/ui-copy.ts (UI_COPY shape, uiCopy), app/features/profile/context.tsx (useProfile), app/app.json (ios block), app/components/ui/dialog.tsx, app/features/sync/RestorePreviewDialog.tsx (Dialog usage and button styling), app/features/security/AppLockGate.tsx, app/app/_layout.tsx, app/services/storage.ts (follow the getReminderPromptDismissed getter/setter pattern), app/constants/telemetry.ts, app/features/db/schema.ts, app/features/settings/support.ts (resolvePlatformStoreUrl), app/features/profile/__tests__/profile.test.ts (in-memory DB helper), app/features/settings/__tests__/settings.test.ts and app/features/notifications/__tests__/scheduler.test.ts (vi.mock patterns), app/features/memorize/PracticeFlowScreen.tsx (how track() is imported and called), app/constants/theme.ts (MIN_TOUCH)</read_first>
  <behavior>
    - shouldSharePromptFor, input {actions, state {completed, noThanks, later, lastShownAt}, session {promptedThisSession, storeReviewThisSession, whatsNewThisSession}}: false when completed; false when noThanks; false when actions < SHARE_PROMPT_FIRST_AFTER (15); false when any of the three session flags is true; true at actions == 15 with lastShownAt 0 and clean flags
    - after a show with later=true at lastShownAt=L: false at L+9, true at L+10 (SHARE_PROMPT_LATER_AFTER = 10); with later=false: false at L+29, true at L+30 (SHARE_PROMPT_CLOSED_AFTER = 30)
    - isWhatsNewPath('/whats-new') is true; isWhatsNewPath('/') and isWhatsNewPath('/settings') are false
    - countMeaningfulActions(db) on a migrated in-memory DB equals live prayer events + review events + gratitude lines, and ignores rows whose deletedAt is set
    - buildShareText(link) equals ar.shareText with the {storeLink} token replaced by link, contains link exactly once and no leftover brace; buildStoryShare(link) returns {message: that text} on every platform
    - getStoreLink('android', fakeAdapter whose storeUrl returns null) contains the Android package id (the Play Store URL); getStoreLink('ios', fake adapter returning null) equals https://apps.apple.com/app/id6839772282 (from app.json ios.appStoreUrl, not the rate-link fallback); when the adapter returns its own URL, that URL wins; an unknown OS falls back to SUPPORT_URLS.rate
    - for each of shareTitle, shareBody, shareStoryCta, shareSocialCta, shareMessageCta, shareThanks: UI_COPY has the key, uiCopy(key, 'male') and uiCopy(key, 'female') are both non-empty and different from each other; ar.json holds shareText, shareLaterCta, shareNoThanksCta, shareOpenFailed
  </behavior>
  <action>
Start with the failing tests above in the new `share-prompt.test.ts` (migrated in-memory DB helper copied from the profile test; `vi.mock` for `react-native` with Platform and Share, for `expo-linking` and `expo-store-review` as in the settings test, and for `../../../services/storage` with in-memory getters/setters for the prompt state). Then implement. This is the tracer: one real path from counter to the OS share sheet, production quality, nothing stubbed that would need an architectural change later.

Copy: add the six gendered keys to `UI_COPY` in `ui-copy.ts` (male and female objects, same style as the neighbouring entries) and the four neutral keys to `ar.json`, all with the owner's text verbatim from the objective, including the `{storeLink}` token and the newlines inside shareText. Do not reword, add punctuation, or add a hint line under the buttons. Keep `settingsShareCta` untouched.

Store link config: add `"appStoreUrl": "https://apps.apple.com/app/id6839772282"` to the `ios` block of `app/app.json` (one line; JS-only config, no native change, no `app.config.js` edit). In `support.ts`, mirror the Android branch of `resolvePlatformStoreUrl` for iOS: after the `storeReview.storeUrl()` check, return `appConfig.expo.ios.appStoreUrl`, falling back to `fallbackRateUrl` only when it is empty. The existing settings tests do not rely on the old iOS fallback.

`rule.ts` (leaf module, no react-native, no MMKV, no drizzle, so `support.ts` can import it safely): constants SHARE_PROMPT_FIRST_AFTER = 15, SHARE_PROMPT_LATER_AFTER = 10, SHARE_PROMPT_CLOSED_AFTER = 30, SHARE_PROMPT_HOST_DELAY_MS = 1200, SHARE_PROMPT_SHEET_DELAY_MS = 200, SHARE_PROMPT_THANKS_MS = 1800; WHATS_NEW_PATHNAME = '/whats-new' with the pure `isWhatsNewPath(pathname)`; the pure `shouldSharePromptFor` with the behavior above, porting Soundboard's logic and adding the three session guards; module-level session flags (reset on every cold start, which is exactly one app session) with `markPromptedThisSession`, `markStoreReviewPrompted`, `markWhatsNewShown` and read accessors.

`storage.ts`: four new STORAGE_KEYS entries (completed, noThanks, later, lastShownAt) under the existing `pref.` naming, plus `getSharePromptState`, `setSharePromptState(partial)` and `resetSharePromptState` following the file's existing getter/setter style. These are device-local MMKV prefs, deliberately NOT in the Drive-synced settings table (a share nag state should not travel between devices).

`state.ts`: `countMeaningfulActions(db: SyncDatabase)` using drizzle `count()` with `isNull(deletedAt)` over the three tables; `readPromptState()`; `recordShown(actions)` (writes lastShownAt = actions and clears later); `recordCompleted()`.

`share.ts`: `getStoreLink(os = Platform.OS, storeReview?)` mapping the OS to 'ios' | 'android' | 'other' and delegating to the existing `resolvePlatformStoreUrl` (reuse it, do not re-implement store URLs); `buildShareText(storeLink)` replacing the token in `ar.shareText`; `buildStoryShare(storeLink)`; `runShare('story')` which calls React Native's `Share` API with the story payload and maps the result to 'shared' | 'dismissed' | 'failed' (iOS dismissedAction is 'dismissed'; everything else 'shared'; a thrown error is 'failed'). Put the `ponytail:` comment from the context on the story call. No profile, DB or other user input reaches any builder.

`SharePromptCard.tsx`: props `open`, `onOpenChange`, `mode: 'auto' | 'manual'`, `onShared`. Built on `components/ui/dialog` (it already handles safe-area insets and keyboard; do not hand-roll an RN Modal, per AGENTS.md rules 4 and 6). Local phase state `note | sharing | thanks`; the Dialog's open prop is `open && phase !== 'sharing'`. The card reads the user's gender with `useProfile()` (it renders inside `ProfileProvider`; the AppLockGate slot, the Settings overlay and the dev screen all do) and resolves every gendered string with `uiCopy(key, profile.gender)`. Layout: DialogTitle `uiCopy('shareTitle', gender)` (`pe-6 text-start` so it clears the X), DialogDescription `uiCopy('shareBody', gender)` (`text-start`), then DialogFooter with `className="flex-col"` (the default column-reverse would flip the order) holding the story button (primary, min height MIN_TOUCH, accessibilityRole button, label `uiCopy('shareStoryCta', gender)`). No image, no name, no signature. Story press: set phase `sharing`, wait SHARE_PROMPT_SHEET_DELAY_MS for the exit animation, call `runShare('story')`, then: 'shared' calls `onShared()` and `onOpenChange(false)`; 'dismissed' sets phase back to `note` so the card reappears; 'failed' returns to `note` with a small inline `ar.shareOpenFailed` notice. Never auto-close on error. Task 2 adds the other two buttons, the later/no-thanks row and the thank-you phase.

`SharePromptHost.tsx` (renders the card in auto mode, owns the decision): `usePathname()`; an effect that calls `markWhatsNewShown()` whenever `isWhatsNewPath(pathname)` is true (the host sits at the root, so it sees the What's new route without any change to its screen); when the pathname equals `ROUTES.home`, after SHARE_PROMPT_HOST_DELAY_MS evaluate once (cancel the timer on pathname change or unmount, so quickly leaving Home, including into What's new, never pops the card elsewhere): require `AppState.currentState === 'active'` and `getOnboardingCompleted()`, then `shouldSharePromptFor({actions: await countMeaningfulActions(db), state: readPromptState(), session})`. On true: `markPromptedThisSession()`, `recordShown(actions)`, `track('share_prompt_shown')`, open the card. A false decision does not set the session flag, so a later Home visit in the same session (after more actions) re-evaluates. `onShared` calls `recordCompleted()`.

`AppLockGate.tsx`: add one optional prop that is rendered only while the app is not locked. The lock screen is a plain absolute View and an iOS FullWindowOverlay Dialog would draw above it, so the host must not be mounted while locked. No other change to the gate.

`_layout.tsx`: pass `SharePromptHost` through that prop on the existing `AppLockGate`. One line plus an import.

`constants/telemetry.ts`: add share_prompt_shown, share_prompt_shared, share_prompt_later, share_prompt_no_thanks to ALLOWED_EVENTS. Task 1 emits only `shown`; Task 2 emits the others. Events carry no payload, no counts, no text.

Do not add the social or message channel, بعدين, لا شكراً, or the thank-you phase here (Task 2), and do not touch Settings (Task 3).
  </action>
  <verify>
    <automated>bun run test app/features/share-prompt && bunx tsc -p app/tsconfig.json --noEmit && (cd app && bunx eslint features/share-prompt --max-warnings 0)</automated>
  </verify>
  <acceptance_criteria>
    - Share-prompt tests and the app type check pass
    - `grep -c "متوقفش البركة عندك" app/features/profile/ui-copy.ts` [HEAD=0 EXPECT==1]
    - `grep -c "متوقفيش البركة عندك" app/features/profile/ui-copy.ts` [HEAD=0 EXPECT==1]
    - `grep -c "storeLink" app/locales/ar.json` [HEAD=0 EXPECT==1]
    - `grep -c "apps.apple.com/app/id6839772282" app/app.json` [HEAD=0 EXPECT==1]
    - `grep -rn "SharePromptHost" app/app/_layout.tsx | wc -l` [HEAD=0 EXPECT>=2]
    - `git diff --stat -- app/features/home app/components package.json app/app.config.js` shows nothing from this task
  </acceptance_criteria>
  <done>With 15 live prayer/review/gratitude rows, opening Home shows the card once in the user's gender; the story button hides the card, opens the OS share sheet with the owner's message and the platform store link (App Store URL on iOS), and a backed-out sheet (iOS) brings the card back; a successful share marks completed and closes. Opening What's new, requesting a store review, or being locked suppresses the auto prompt for the session.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Social and message channels, بعدين and لا شكراً, thank-you, analytics, store-review exclusion</name>
  <files>app/features/share-prompt/share.ts, app/features/share-prompt/state.ts, app/features/share-prompt/SharePromptCard.tsx, app/features/share-prompt/SharePromptHost.tsx, app/features/settings/support.ts, app/features/share-prompt/__tests__/share-prompt.test.ts</files>
  <read_first>app/features/share-prompt/ (Task 1 output), app/features/settings/support.ts (openSupportUrl, requestAppReview), app/features/settings/__tests__/settings.test.ts (fake linking adapter pattern)</read_first>
  <behavior>
    - buildSocialShare('ios', link) returns {message: buildShareText(link), url: link}; buildSocialShare('android', link) returns only {message: buildShareText(link)}
    - buildWhatsAppShareUrl(link) parses to protocol https, host wa.me, path "/" (no phone number); its decoded text query parameter equals buildShareText(link)
    - openSupportUrl accepts that URL with a fake linking adapter (result ok)
    - state transitions after recordShown(L): recordLater() sets later=true so the +10 gap applies; recordClosed() sets later=false so the +30 gap applies; recordNoThanks() makes shouldSharePromptFor false at any action count; recordCompleted() makes it false at any action count
    - markStoreReviewPrompted() makes shouldSharePromptFor false for the rest of the session, and requestAppReview calls it before it touches expo-store-review
  </behavior>
  <action>
Write the failing tests above first, then implement.

`share.ts`: add `buildSocialShare(os, storeLink)` and `buildWhatsAppShareUrl(storeLink)` (`https://wa.me/?text=` plus `encodeURIComponent` of the share text). Use https, not the `whatsapp:` scheme: `openSupportUrl` rejects non-https and a custom scheme would need native query declarations. Extend `runShare` with 'social' (OS share sheet with the social payload, same result mapping as story) and 'message' (open the wa.me URL through `openSupportUrl`; return 'shared' when it opens, optimistic because there is no way to observe a sent message; 'failed' when it does not). The store link comes from `getStoreLink()` inside `runShare`. No user input reaches any builder.

`SharePromptCard.tsx`: under the story button add the social button (secondary, bordered, min height MIN_TOUCH, accessibilityRole button, label `uiCopy('shareSocialCta', gender)`) and the message button (same style, label `uiCopy('shareMessageCta', gender)`), all three using the same hide-then-run flow. In auto mode add a final footer row with two quiet text buttons: `ar.shareLaterCta` and `ar.shareNoThanksCta` (neutral strings). In manual mode render neither (the Settings row must not be able to silently switch the auto prompt off). Add the `thanks` phase: DialogTitle `uiCopy('shareThanks', gender)`, no description, shown for SHARE_PROMPT_THANKS_MS and then closed automatically (the X also closes it). After a 'shared' result the card moves to `thanks` instead of closing immediately, and `onShared` fires once on that transition. X, backdrop and Android back count as a close, not as a share.

`state.ts` + `SharePromptHost.tsx`: add `recordLater()`, `recordClosed()` (X, backdrop, Android back in auto mode) and `recordNoThanks()`; the host routes the card's callbacks to them. Call sequence per outcome: بعدين writes later=true and `track('share_prompt_later')`; لا شكراً writes noThanks=true and `track('share_prompt_no_thanks')`; close without a choice writes later=false; completed writes completed=true and `track('share_prompt_shared')`. Persisted `lastShownAt` was already set to the action count when the card opened, so each outcome only decides which gap applies.

`support.ts`: at the top of `requestAppReview`, call `markStoreReviewPrompted()` from `rule.ts` (set even if the native sheet then declines to show; the conservative direction is intended). An explicit store-review tap is never blocked by the share prompt.

No change to Settings in this task.
  </action>
  <verify>
    <automated>bun run test app/features/share-prompt app/features/settings && bunx tsc -p app/tsconfig.json --noEmit && (cd app && bunx eslint features/share-prompt features/settings/support.ts --max-warnings 0)</automated>
  </verify>
  <acceptance_criteria>
    - Share-prompt and settings tests pass; type check passes
    - `grep -rn "share_prompt_later\|share_prompt_no_thanks\|share_prompt_shared" app/features/share-prompt --include=*.tsx | wc -l` [HEAD=0 EXPECT>=3]
    - `grep -n "markStoreReviewPrompted" app/features/settings/support.ts | wc -l` [HEAD=0 EXPECT>=2]
  </acceptance_criteria>
  <done>The auto card offers the three channels plus بعدين and لا شكراً; each outcome persists the right state and emits only its payload-free event; a successful share shows the thank-you and never prompts again; requesting a store review in a session suppresses the auto prompt for that session.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Settings row opens the same card (manual) and dev force-show route</name>
  <files>app/features/settings/SettingsScreen.tsx, app/features/settings/support.ts, app/features/settings/__tests__/settings.test.ts, app/app/(dev)/share-prompt.tsx, app/features/share-prompt/rule.ts, app/features/share-prompt/SharePromptHost.tsx, app/features/share-prompt/__tests__/share-prompt.test.ts</files>
  <read_first>app/features/settings/SettingsScreen.tsx (runSupportAction, supportRows, SettingsPage overlays usage), app/features/settings/AccountSettings.tsx (overlays prop example), app/app/(dev)/_layout.tsx, app/app/(dev)/spike.tsx (dev screen shape), app/features/share-prompt/ (Tasks 1 and 2), app/features/settings/__tests__/settings.test.ts (the wiring test that reads source files)</read_first>
  <behavior>
    - the settings wiring test asserts SettingsScreen references SharePromptCard with mode manual and no longer calls the OS share API directly
    - the old generic message builder no longer exists in support.ts or its test
    - the dev-force flag in rule.ts is ignored when DEV_TOOLS_ENABLED is false
  </behavior>
  <action>
<!-- planner-discipline-allow: buildShareMessage -->
Write the failing tests above first, then implement.

`SettingsScreen.tsx`: add a boolean `shareOpen` state. The `share` action in `runSupportAction` now only sets it to true (remove its direct OS share call and the generic message builder usage; keep the action-lock and the notice machinery for the other rows). Pass the card to `SettingsPage` through its existing `overlays` prop: `SharePromptCard` with `mode="manual"`, controlled by `shareOpen`, `onShared` calling `recordCompleted()` and `track('share_prompt_shared')`. Manual mode never calls `countMeaningfulActions`, `recordShown`, `recordLater`, `recordClosed` or `recordNoThanks`, and never sets the session flag; its only persisted write is completed, after a successful share. The row stays always available; its label and icon are unchanged (`settingsShareCta`, `Share2`). Remove the now-unused `Share` import from react-native if nothing else uses it. Keep the edit small: sibling qig also edits this file afterwards.

`support.ts`: delete `buildShareMessage` (its replacement is the builders in `share-prompt/share.ts`).

`settings.test.ts`: remove the old builder test and import; update the wiring test as described in behavior; keep the other assertions (`openSupportUrl`, `requestAppReview`) and the fake adapter tests.

Dev force-show, only when DEV_TOOLS_ENABLED: in `rule.ts` add a session-level `armDevForceShow()` and `consumeDevForceShow()` that both no-op unless DEV_TOOLS_ENABLED (import the flag from `constants/app`; the `(dev)` layout already redirects Home when the flag is off, this is the second line of defense). In the host, when the flag is armed, skip the `shouldSharePromptFor` decision once on the next Home evaluation and show the card exactly as a normal auto show (including `recordShown`).

New route `app/app/(dev)/share-prompt.tsx` (deep link `roi://share-prompt`): a screen wrapped in `components/SafeAreaView` with `edges={['top', 'bottom']}` per AGENTS.md rule 4; the `(dev)` Stack already applies the shared push transition and is entered with `router.push`/deep link only. Content: a readout of the current action count, persisted prompt state, session flags and the `shouldSharePromptFor` result; a button "Show card now (auto mode)" that renders `SharePromptCard` in auto mode on this screen; a button "Arm host for next Home visit" (then go Home, the real root host path runs with its delay); a button "Reset prompt state" calling `resetSharePromptState()` and clearing the session flags. Plain English labels are fine (dev-only, never shipped to users). No reference from HomeScreen.tsx.

Do not touch zip-backup.ts, HomeScreen.tsx, package.json or app.config.js.
  </action>
  <verify>
    <automated>bun run test app/features/share-prompt app/features/settings && bunx tsc -p app/tsconfig.json --noEmit && (cd app && bunx eslint features/share-prompt features/settings/SettingsScreen.tsx features/settings/support.ts "app/(dev)/share-prompt.tsx" --max-warnings 0)</automated>
    <human-check>
      On ONE dev build (`npx expo run:ios` or `npx expo run:android` from app/, single target, no clean):
      1. Open `roi://share-prompt`. "Show card now": card renders RTL inside safe areas with the title, body, three buttons, بعدين and لا شكراً, and nothing else (no photo, no name). Switch the profile gender in Settings and reopen: title, body, the three buttons and the thank-you switch to the female forms (شاركيه, متوقفيش, ليكي), بعدين / لا شكراً stay the same.
      2. Story button: card disappears, OS share sheet fully visible and tappable (iOS especially), message text ends with the platform store link; on a real device with WhatsApp, check whether «حالتي» is offered; back out of the sheet and the card is back; share through WhatsApp or Facebook and the thank-you shows, then closes by itself.
      3. Social button: same sheet; on iOS Facebook receives the link.
      4. Message button: WhatsApp contact picker opens with the message (web wa.me page if WhatsApp is absent).
      5. "Reset prompt state", then "Arm host", go Home: card appears about 1.2 s after Home settles; it does not appear a second time in the same session.
      6. بعدين and لا شكراً: the card closes and does not return this session (the re-arm gaps are covered by the unit tests, not by hand).
      7. Settings, share row: same card in manual mode, no بعدين/لا شكراً, closing it changes nothing; a successful share there also stops the auto prompt.
      8. With app lock enabled, background and foreground: the lock screen is never covered by the card.
      9. Open What's new (once sibling qig has landed) and come back to Home: the card does not appear in that session.
    </human-check>
  </verify>
  <acceptance_criteria>
    - `grep -rn "buildShareMessage" app/features | wc -l` [HEAD=5 EXPECT==0]
    - `grep -n "Share.share" app/features/settings/SettingsScreen.tsx | wc -l` [HEAD=1 EXPECT==0]
    - Settings and share-prompt tests pass
  </acceptance_criteria>
  <done>The Settings share row opens the same card in manual mode without touching the counter; the old generic share and its builder are gone; the dev route can force-show, arm the real host and reset state.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| app -> other apps (share sheet, WhatsApp, Facebook) | Text leaves the device and may become public (status/post) |
| app -> wa.me | The message travels in a URL query to a third-party host |
| app -> analytics | Event names leave the device (consent-gated) |
| deep link -> dev route | Any app or link can open `roi://share-prompt` |
| root host -> lock screen | An overlay Dialog could draw above the app-lock cover on iOS |

## STRIDE Threat Register (ASVS L1, block on high)

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qie-01 | Information disclosure | buildShareText, buildStoryShare, buildSocialShare, buildWhatsAppShareUrl | high | mitigate | Builders take no profile or DB input; the text is the owner's fixed copy plus the store link from app config; tests assert exact equality |
| T-qie-02 | Information disclosure | zip backup export | high | mitigate | zip-backup.ts is untouched and never wired into the card |
| T-qie-03 | Tampering | share link in the wa.me query | low | mitigate | encodeURIComponent; openSupportUrl keeps its https-only guard |
| T-qie-04 | Information disclosure | wa.me sees the message text | low | accept | Generic public invite, sent only on an explicit tap |
| T-qie-05 | Information disclosure | four share_prompt_* analytics events | medium | mitigate | Names are in the ALLOWED_EVENTS allowlist; calls carry no payload (no action count, state, channel, or text); existing consent gate applies |
| T-qie-06 | Information disclosure | prompt state in MMKV (3 booleans + a count) | low | accept | Device-local pref, not in the Drive-synced settings table, no personal content |
| T-qie-07 | Elevation of privilege | dev route and force-show reachable by deep link in a release build | medium | mitigate | `(dev)` layout redirects Home unless DEV_TOOLS_ENABLED; `armDevForceShow` and `consumeDevForceShow` no-op unless DEV_TOOLS_ENABLED; unit test covers the flag |
| T-qie-08 | Information disclosure | card drawn over the app-lock screen (iOS FullWindowOverlay) | medium | mitigate | Host is mounted only through AppLockGate's unlocked-only slot; card holds no user data either way |
| T-qie-09 | Denial of service | prompt nagging the user | low | mitigate | One per session, persisted no-thanks/completed, +10/+30 gaps, store-review and What's new session exclusions, all in the pure rule with table tests |
| T-qie-SC | Tampering | npm/pip/cargo installs | high | mitigate | No installs in this plan; a native share dependency needs owner approval first (open item 1) |
</threat_model>

<verification>
- `bun run test app/features/share-prompt app/features/settings` and `bunx tsc -p app/tsconfig.json --noEmit` pass
- ESLint `--max-warnings 0` clean on the new share-prompt files, the dev route, SettingsScreen.tsx and support.ts
- app.json changes by exactly one line (`ios.appStoreUrl`); no change to package.json, app.config.js, zip-backup.ts, HomeScreen.tsx, SafeAreaView.tsx, text.tsx
</verification>

<success_criteria>
- The generic app share is gone; the Settings share row and an automatic root-level prompt both open the same gender-aware card (title, body, three channels; plus بعدين and لا شكراً when automatic)
- The prompt fires once at 15 meaningful actions, re-arms by the configured gaps, never after completed or no-thanks, never twice in a session, never in a store-review session or a What's new session, never over the lock screen
- Every channel carries the owner's message with the platform store link and no personal data; analytics are four payload-free events
</success_criteria>

<output>
Create `.planning/quick/261204-qie-share-popup-a-directed-share-sheet-with-exactly-two-choices/261204-qie-SUMMARY.md` when done
</output>
