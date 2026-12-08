# Changelog

All notable changes to روعي (Ro'i). Versions match `app/app.json` `expo.version`.

## [Unreleased]

### Fixed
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
