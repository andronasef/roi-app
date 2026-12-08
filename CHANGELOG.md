# Changelog

All notable changes to روعي (Ro'i). Versions match `app/app.json` `expo.version`.

## [Unreleased]

### Added
- **خطة القراية (Reading Plan)**, a new tool for reading the Bible over a chosen time:
  - Pick the whole Bible, the Old or New Testament, or any books, then the number of days and a start date. Chapters are spread evenly by verse count.
  - «النهارده» shows today's chapters to tick off (one by one or all at once), anything left from earlier days (worded gently, never "late"), and tomorrow. «المحاولات» lists every attempt: show, edit (read marks are kept), stop/resume, start again, delete.
  - Full day-by-day schedule, and an optional chapter reader (Van Dyck in Arabic, KJV in English, fetched on demand).
  - Opt-in daily reminder at a chosen time (Settings › خطة القراية).
  - Home tile with today's reading and progress (added from the Home editor), plus iOS and Android home-screen widgets.
  - Plans and read marks are included in Google Drive sync, the .zip backup and the restore preview.
  - Announced in What's New (1.1.0).
- **English language** for the whole app, next to Arabic:
  - Pick it in Settings › المظهر والقراءة › اللغة, or on the first onboarding screen. The app restarts in the chosen language.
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

### Changed
- **New tools no longer appear on Home by themselves.** After an update, a new tool starts hidden; What's New announces it, and the Home editor (تعديل الأدوات) lists it with a «جديد» badge so you add it if you want. New installs still start with every tool on Home.
- Public content API: `GET /snapshots/:type?lang=en` and `contentDelta(sinceVersion, lang)` return content in that language. Without `lang` they return Arabic exactly as before, so older app versions keep working.

### Fixed
- «ابحث في الكتاب المقدس» in the add-personal-item dialog (ليا أنا) did nothing: on Android the search opened behind the dialog. It now opens on top of it.
- **Widgets open the exact item they show**, not the tool's main screen:
  - حفظ الآيات: the verse on the widget opens its practice screen.
  - ليا أنا: the verse, name or blessing on the widget opens its tab; the weekly or monthly verse scrolls to its card.
  - تشفع: each prayer row opens that prayer (Android, and medium/large widgets on iOS; the small iOS widget opens the list).
  - On large iOS widgets, the extra cards open their own items too.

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
