---
phase: 06-memorization-daily-loop-widgets
reviewed: 2026-11-26T00:00:00Z
depth: standard
files_reviewed: 11
files_reviewed_list:
  - AGENTS.md
  - app/app.json
  - app/app/(dev)/_layout.tsx
  - app/app/_layout.tsx
  - app/constants/navigation.ts
  - app/features/memorize/AddVerseDialog.tsx
  - app/features/settings/GratitudeSettings.tsx
  - app/features/settings/IntercessionSettings.tsx
  - app/features/settings/LeyaanaSettings.tsx
  - app/features/settings/MemorizeSettings.tsx
  - app/features/settings/SettingsLayout.tsx
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
  necessity: 1
status: issues_found
---

# Phase 6: Code Review Report (incremental, 21d7f93..HEAD)

**Reviewed:** 2026-11-26
**Depth:** standard
**Files Reviewed:** 11
**Status:** issues_found

## Summary

Incremental review of the changes since 21d7f93. The `SCREEN_OPTIONS` extraction into `app/constants/navigation.ts`, its reuse in the `(dev)` stack, the settings title and header changes, and the AGENTS.md rule all hold up. The only nested `<Stack>` in the app (`(dev)/_layout.tsx`) now reuses the shared options. `router.replace` is only used in `BackButton`, as the rule allows, plus one use in `PracticeFlowScreen.tsx:443`. That file is outside this diff, but it conflicts with the new rule 3 (see IN-03).

The main issues are in the `AddVerseDialog` rewrite. The FlatList was replaced by a plain mapped list with a "show more" button, and a copy-from-library search was added to the custom tab. The custom-tab preview shows the raw verse text, so users can see the unresolved name token. Copying also silently overwrites what the user has typed. The page-size state is never reset when the dialog reopens.

## Warnings

### WR-01: Custom-tab search preview shows raw text with the unresolved `{الاسم}` token and ignores gender

**File:** `app/features/memorize/AddVerseDialog.tsx:371-377`
**Issue:** The preview in `customMatches` renders `item.text` directly. The library tab (line 269) and the copy action (lines 351-356) both go through `personalize(...)`. For any verse containing the name token, the user sees a literal `{الاسم}` in the preview. For female users the male variant is shown, although tapping the row then copies the female, personalized text. The preview and the result disagree.
**Fix:** Personalize once and reuse it.
```tsx
<Scripture numberOfLines={1} style={COMPACT_VERSE} className="text-start">
  {personalize({ text: item.text, textFemale: item.textFemale }, profile)}
</Scripture>
```

### WR-02: Tapping a search result silently overwrites typed text and ref, and leaves a stale category

**File:** `app/features/memorize/AddVerseDialog.tsx:350-361`
**Issue:** `onPress` unconditionally replaces `customText` and `customRef`. If the user already typed a custom verse and then tapped a result (the result list sits above the fields), their input is lost with no undo. `customCategory` is not touched, so a category typed earlier stays attached to the copied verse, which is inconsistent with the other two fields being replaced.
**Fix:** Either only auto-fill when both fields are empty, or reset the category along with the others (`setCustomCategory('')`). Prefer to hide the search once `customText` or `customRef` is non-empty, or to ask for confirmation before overwriting.

### WR-03: `shown` is never reset when the dialog reopens, and the "starts from the top" comment is not true

**File:** `app/features/memorize/AddVerseDialog.tsx:116-136, 150-154`
**Issue:** The open/reset effect clears the query, `customSearch`, `addedIds` and the errors, but not `shown`. After the user taps "عرض المزيد" a few times, closes the dialog and reopens it, the list renders with the larger page size (the whole library mounted at once if they paged far enough). That defeats the pagination. Separately, `onLibraryQuery` resets `shown` but not the scroll position of the TabPager page's ScrollView, so the comment "new results start from the top" is wrong. Short result sets can leave the user scrolled past the end.
**Fix:** Add `setShown(PAGE_SIZE);` to the reset effect. Drop or reword the comment, or reset the scroll position if that behavior is wanted.

## Info

### IN-01: Redundant `android.permission.RECORD_AUDIO` in `app.json` (necessity)

**File:** `app/app.json:36-38`
**Issue:** `expo-audio`'s config plugin already adds `RECORD_AUDIO` unless `recordAudioAndroid: false` is passed. Evidence: `app/node_modules/expo-audio/plugin/build/withAudio.js`, where `recordAudioAndroid` defaults to `true` and the permission is added through `AndroidConfig.Permissions.withPermissions`. The `expo-audio` plugin is configured in the same file (lines 44-48) without that opt-out, so the manual entry duplicates it. If the permission prompt was missing, the cause was probably elsewhere, such as a stale prebuilt native project (a rebuild or `prebuild --clean` is needed).
**Category:** necessity
**Fix:** Remove the `permissions` array. If the prompt still doesn't appear after a clean prebuild, investigate the actual cause.

### IN-02: Settings title built inline instead of using a string constant

**File:** `app/features/settings/LeyaanaSettings.tsx:52`
**Issue:** `` `إعدادات ${ar.leyaanaTitle}` `` builds the prefix at the call site. The other three settings screens hardcode the full string, so the "إعدادات …" prefix is now repeated in four places with two different patterns.
**Fix:** Add `ar.leyaanaSettingsTitle` (and the matching entries for the other three) to the strings file, or accept a `toolTitle` prop on `SettingsPage` that applies the prefix once.

### IN-03: `router.replace` in `PracticeFlowScreen` conflicts with the new AGENTS.md rule 3 (outside diff)

**File:** `app/features/memorize/PracticeFlowScreen.tsx:443`
**Issue:** The new rule says `replace` is only for the no-history fallback in `BackButton`. This call skips the push transition. It is not part of this diff, so it may be a deliberate exit-after-session; if so, it deserves a comment or a rule exception.
**Fix:** Use `router.back()` if the practice screen was pushed from `/memorize`, or document the exception in AGENTS.md.

---

_Reviewed: 2026-11-26_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
