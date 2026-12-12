# Changelog

All notable changes to روعي (Ro'i). Versions match `app/app.json` `expo.version`.

## [Unreleased]

## [1.1.1] - 2026-12-12

### Changed
- Release workflows also send `release-notes/<version>/en.txt`, when present, as the en-US "What's New" (App Store and Google Play).
- English app name is **Roi** everywhere in the UI (was "Ro'i").

### Fixed
- English UI: the Memorize screen's title, stats and buttons, and the accent colour names, showed in Arabic. `lib/i18n/boot.ts` now reads its prefs from `services/storage-core.ts`, which loads no UI strings before the language is set (guarded by a test).

## [1.1.0] - 2026-12-09

### Added
- **Latin fonts for English:** the English UI no longer uses the Latin letters inside the Arabic fonts. Each font choice has a Latin counterpart (Plex Sans Arabic → IBM Plex Sans, Amiri → Lora, Scheherazade → EB Garamond, Noto Naskh → Noto Serif, Cairo → Inter, Tajawal → Poppins, Almarai → Nunito, Markazi → Merriweather), also on Android widgets. The font set follows the language's script (`LANGUAGE_META.script`).
- **«قصة روعي»** (Settings › الدعم): why Ro'i exists, in the owner's own words (Arabic follows the reader's gender; English too).
- **Widgets page** (Settings › عام › «ضيف ويدجتات للصفحة الرئيسية» / "Add widgets to Home screen"): all 5 home-screen widgets with preview, title and description. On Android a tap opens the launcher's own pin prompt; on iPhone, and on launchers that can't pin, a dialog explains the steps. Each tool's settings page also ends with an add-widget row for that tool's widget. The widgets tip's «وريني» opens the page, and What's New 1.1.0 announces it.
- **Developer tools** screen (dev builds only: Settings › أدوات المطور / "Developer tools"): force-show What's New, the update dialog, the Home intro, any tip, the share prompt, each tool's tour and reminder card, reset all prompt state, restart onboarding, and open the other dev screens.
- **Home tips «نصايح»:** a card on Home (under the greeting, above the tools) with one short tip at a time: a title, one or two lines, «فهمت», and «وريني» for tips that point to a place (opens it and counts the tip as done).
  - 11 tips, in a fixed order: home-screen widgets, arranging Home, adding new tools from the Home editor, daily reminders, Google Drive, recording a verse in حفظ الآيات, «صليت» and answered prayers in تشفع, favorites in ليا أنا, colour/font/size, app lock, and خطة القراية.
  - «فهمت» hides a tip for good; the next time a tip appears it is the next one not handled yet. When all are handled, the card never shows.
  - Shows in about 30% of app sessions (decided once per session, so it never flickers while navigating), never in the first 2 days after onboarding, and never in a session with What's New or another prompt.
  - Handled tips sync through Google Drive and the .zip backup (one settings row per tip, so two devices never overwrite each other).
  - Tips are always on: there is no switch in Settings. «فهمت» is the way to stop a tip.
- **خطة القراية (Reading Plan)**, a new tool for reading the Bible over a chosen time:
  - Pick the whole Bible, the Old or New Testament, or any books, then the number of days and a start date. Chapters are spread evenly by verse count.
  - «النهارده» shows today's chapters to tick off (one by one or all at once), anything left from earlier days (worded gently, never "late"), and tomorrow. «المحاولات» lists every attempt: show, edit (read marks are kept), stop/resume, start again, delete.
  - Full day-by-day schedule, and an optional chapter reader (Van Dyck in Arabic, KJV in English, fetched on demand).
  - Opt-in daily reminder at a chosen time (Settings › خطة القراية).
  - Home tile with today's reading and progress (added from the Home editor), plus iOS and Android home-screen widgets.
  - Plans and read marks are included in Google Drive sync, the .zip backup and the restore preview.
  - Announced in What's New (1.1.0).
- **English language** for the whole app, next to Arabic:
  - On a fresh install the app starts in the phone language when it is English; otherwise Arabic. Change it any time in Settings › المظهر والقراءة › اللغة, or on the first onboarding screen. The app restarts in the chosen language.
  - The layout follows the language: right-to-left in Arabic, left-to-right in English, with arrows and icons pointing the right way.
  - Every screen, dialog, reminder, widget, the help pages and What's New are translated. Numbers and dates follow the language (Western digits, English month names, AM/PM in English).
  - Bible search uses the KJV in English.
  - Typing recall in English ignores letter case, accents and curly quotes.
- **Content in the user's language:** verses, names of God and blessings download in the app language. Changing the language re-downloads the library quietly in the background. Until that finishes, or for items not yet translated, the Arabic text stays.
- **Dashboard translations:**
  - The item editor has an English section for every verse, name and blessing.
  - The catalog shows which items are missing English, with a "Missing English only" filter.
  - Each translation change is versioned and recorded in the audit log, like Arabic edits.
- **Dashboard API keys:**
  - New API Keys page: create a key (shown once), see when it was last used, revoke it.
  - With a key, scripts can list items, list missing translations, and save translations in bulk (up to 200 per call) or edit items.
  - How-to and examples in `backend/docs/API.md`.
- **Release CI** (`.github/workflows/`): pushing a `v*` tag builds the signed Android AAB and publishes it to Google Play production, and builds the iOS IPA, uploads it and submits it for App Store review. Release notes come from `release-notes/<version>/ar.txt`. A manual run builds only and keeps the AAB/IPA as artifacts. `ci.yml` runs typecheck + tests on every push/PR.

### Changed
- **Tips are always on:** the «اعرض نصايح» switch is gone, and a saved "off" no longer hides tips.
- **First launch follows the phone language:** a fresh install starts in English if the phone's first supported language is English, otherwise in Arabic, and keeps that choice. Existing installs are unchanged (Arabic until changed in Settings).
- **Fuller reading plan copy:** What's New, the help page purpose and empty state (Arabic and English) now explain what to read, days and start date, the even split, today's reading, a missed day waiting without guilt, editing or stopping, and the daily reminder. Two new help FAQs: how chapters are split, and the daily reminder.
- **Ready for more languages:** direction, digits, dates, month names and the Bible version now come from one table per language (`LANGUAGE_META`). Adding a language there makes TypeScript list every app and dashboard dictionary that still needs its text, and a test fails on any UI text written outside a dictionary. The dashboard's language button cycles through all languages. Steps in AGENTS.md › Adding a language.
- **Only one pop-up per session («مفيش حاجة تتعرض مع حاجة تانية»):** the store update prompt, What's New, the Home intro card, the tips card and the share prompt never appear together. At most one of them shows per session (a cold start, or coming back after 30 minutes or more in the background), in this order of priority: update › What's New › Home intro › tip › share. The others wait for a later session. Things you open yourself are not limited.
  - Tips and the share prompt wait until the store update check has finished, so an update prompt never lands on top of them.
  - The store update check now runs again for each new session, not only on a cold start.
- On tool screens, the «فعّل التذكير» reminder card stays hidden while that screen's first-run tour is showing, and appears after the tour ends.
- **New tools no longer appear on Home by themselves.** After an update, a new tool starts hidden; What's New announces it, and the Home editor (تعديل الأدوات) lists it with a «جديد» badge so you add it if you want. New installs still start with every tool on Home.
- Public content API: `GET /snapshots/:type?lang=en` and `contentDelta(sinceVersion, lang)` return content in that language. Without `lang` they return Arabic exactly as before, so older app versions keep working.
- **iOS release signing** is applied by `app/app.config.js` (`withIosReleaseSigning`), so it survives `prebuild --clean`.
- **Translations:** English verses no longer count a missing female form (`textFemale`) as untranslated (dashboard status and `adminMissingTranslations`); set it only where the English wording differs. Per-language flag `LANGUAGE_META.femaleTextRequired`.

### Fixed
- **Android language switch (RTL ↔ LTR):** changing the language now cold-restarts the app process (new local module `modules/app-restart`) instead of a JS-only reload. Before, the native views kept the old direction, so push transitions ran the wrong way until the app was killed, and onboarding showed a black screen for a few seconds during the reload.
- **Backend deploy:** the Docker build no longer fails on the app's dependency patches; the mobile app is left out of the backend/admin install entirely.
- **Reading plan:** «فاضل … من الأيام اللي فاتت» no longer counts today's chapters as missed; "ahead" counts only chapters of later days.
- **Drive sync:** backups now carry schema version 2, so an older 1.0.x app stops instead of merging and re-uploading the backup without reading plans (version 1 backups still load).
- **Dashboard API keys:** a key stops working once the admin who created it is removed from `ADMIN_EMAILS`.
- Intercession sorting uses the locale tag, and the Home editor's tile size label uses local digits.
- iOS microphone and Face ID permission prompts follow the phone language (they were Arabic only).
- **Splash screen:** opening the app showed an empty page (dark in dark mode) while it loaded. It now shows the shepherd logo until the app is ready.
- «ابحث في الكتاب المقدس» in the add-personal-item dialog (ليا أنا) did nothing: on Android the search opened behind the dialog. It now opens on top of it.
- **Widgets open the exact item they show**, not the tool's main screen:
  - حفظ الآيات: the verse on the widget opens its practice screen.
  - ليا أنا: the verse, name or blessing on the widget opens its tab; the weekly or monthly verse scrolls to its card.
  - تشفع: each prayer row opens that prayer (Android, and medium/large widgets on iOS; the small iOS widget opens the list).
  - On large iOS widgets, the extra cards open their own items too.
- **Android widget header (RTL):** the item badge and the ↗ arrow sat in the middle of the header; they now sit at the far edge (left in Arabic, right in English) on all 5 widgets.
- **Production GraphQL input types:** the esbuild bundle renamed decorated classes (`SubmitSuggestionInput2`, `ContentTranslationInput2`…), so requests with typed variables (app suggestions, accepting suggestions, editing translations in the dashboard, bulk translation upsert) failed with "Unknown type". The build now keeps class names (`keepNames`) and checks it.

### Removed
- iOS local-network usage description left over from the dev launcher.

## [1.0.0] - 2026-12-05

### Added
- **Home tools:** بركة اليوم, اسم الله اليوم and هصلي لمين النهارده tiles, registered in the Homepage Editor. A dot on the edit button and badges in the editor flag new tools.
- **Verse playback:**
  - Play/pause the latest recording from the verse card.
  - Playlist modes: normal, repeat one, repeat all.
  - Background playback with lock-screen / media-notification controls.
- **Share card:**
  - Story, social and message channels, «بعدين», and a thank-you.
  - Shows automatically after enough meaningful actions; also opens from Settings › شارك التطبيق.
- **Themes:** the whole theme derives from one seed colour, with a live button preview and mode labels.
- **What's New:**
  - A slider shown once per release.
  - A changelog page in Settings.
  - Each change shows where it lives in the app.
- **Intercession widget:** pinned people plus 5 daily picks. On iOS a 7-day timeline rolls the picks over at midnight.
- **Store update check:** Google Play in-app updates on Android; App Store prompt on iOS.
- **Save prompt:** pressing back while editing Home with unsaved changes asks to save or discard.

### Changed
- Content tiles shrink to 2×1 and clamp their text to the tile size, with a smaller font in compact tiles.
- Gradual hide keeps the verse hidden until a level is picked.
- Widgets refresh on theme change; widget preview images added.

### Fixed
- Backing out of the Android share sheet no longer counts as a share.
- Forced dark mode no longer starts with a light splash on Android 12+.
- Dialog close (X) icon is visible.
- «صليت» keeps the prayed item in place with a ✓ instead of moving it out of view.
- Android lock-screen Stop button and repeat while locked.
- Safe-area insets on gates, modals and toasts; Android label clipping.

### Removed
- «لا شكراً» on the share card (only «بعدين» remains).
- Android `AD_ID` permission.

## [0.1.0] - 2026-11-26

First store release: ليا أنا, حفظ الآيات, تشفع, دفتر الشكر, home-screen widgets, Google Drive backup, app lock.
