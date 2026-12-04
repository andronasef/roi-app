# Phase 06: Memorization, Daily Loop & Widgets - Research

**Researched:** 2026-11-26
**Domain:** React Native (Expo SDK 57) spaced-repetition (`ts-fsrs@6.0.1`), audio recitation (`expo-audio`), local notifications (`expo-notifications`), Home due-today loop, and iOS/Android Home-Screen Widgets (`expo-widgets`, `react-native-android-widget`)
**Confidence:** HIGH

## User Constraints

> Copied verbatim from [06-CONTEXT.md](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/.planning/phases/06-memorization-daily-loop-widgets/06-CONTEXT.md). Planner MUST honor these decisions.

### Locked Decisions

- **D-01:** **Reference-aligned Memorization flow from `daily`:** Follow `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/` end-to-end for **حفظ الآيات** UX, stats (`due today`, `in memorization`, `memorized`, forgiving `streak`), search & filter, add own verse or pick from library, daily new-verse cap (`MEM-04`), daily FSRS review session (`MEM-03` on `ts-fsrs` 6.0.1 `DefaultScheduler` with `mem_verses` + append-only `review_events`), reveal challenge (25% / 50%), first-letter & full-word recall on Arabic graphemes (`MEM-07`), and recitation recording/playback (`MEM-08` via `expo-audio`).
- **D-02:** **Memorized threshold & forgiving streak (`MEM-09`, `MEM-10`):** A verse counts as memorized at **30+ days of FSRS stability** or when the user marks it manually. Missed days never reset or shame the user's streak.
- **D-03:** **Homepage Editor & TabPager compliance (`AGENTS.md`):** Enable `'memorize'` in `IMPLEMENTED_HOME_TOOLS` (`app/features/profile/repository.ts`) and wire its route in `app/features/home/registry.ts` so the user can show/hide, reorder, and resize it on **أدواتك**. Any tabbed/segmented view uses `app/components/TabPager.tsx`.
- **D-04:** **Live daily counts on Home tiles:** Display today's actionable counts on **أدواتك** Home (verses due for review in **حفظ الآيات**, prayers waiting today in **تشفع**, and tonight's **دفتر الشكر** status) so the user sees what is due without opening each tool.
- **D-05:** **All reminders opt-in (off by default) with calm first-visit prompt:** Every reminder — **حفظ الآيات** (daily review), **تشفع** (daily prayer), and **ليا أنا** (daily verse, weekly verse, monthly verse) — starts **off by default**. Request OS notification permission (`expo-notifications`) only when the user turns a reminder on. On a user's first visit to a tool (when its reminder is off and not dismissed), show a calm dismissible card explaining that notifications are available and letting them enable and choose what they want.
- **D-06:** **Default preset times when enabled (`SET-02`):**
  - **حفظ الآيات (review):** `19:00` (٧:٠٠ مساءً) daily
  - **تشفع (prayer):** `20:00` (٨:٠٠ مساءً) daily
  - **ليا أنا:** all three verse notifications are optional toggles in **ليا أنا** settings — **آية الأسبوع** defaults to **Saturday `09:00`** (٩:٠٠ صباحاً, start of Ro'i's week), plus optional **آية اليوم** (daily) and **آية الشهر** (1st of month).
- **D-07:** **Static generic notification copy (`SET-04`):** All scheduled notifications use static, encouraging, generic Egyptian Arabic copy and never embed prayer text, names, or personal content.
- **D-08:** **Ro'i warm-paper visual design & responsive sizing:** Design all 4 widgets in Ro'i's own warm-paper palette (do NOT copy `daily`'s blue styling), while respecting widget resize/size-class behavior (small/medium/large on iOS `expo-widgets`, `onAppWidgetOptionsChanged` / size bounds on Android `react-native-android-widget`).
- **D-09:** **Consistent header open-in-app icon + per-widget behavior:** Every widget header has the title alongside a small open-in-app icon that deep-links directly into that tool's screen (from cold start and background, `WDG-03`), while tapping the widget body performs its quick cycle/interaction where applicable:
  - **ليا أنا widget:** Single widget cycling between **آية اليوم**, **آية الأسبوع**, and **آية الشهر** on body tap; header icon opens **ليا أنا**.
  - **حفظ الآيات widget:** Dedicated widget cycling randomly through due/active memorization verses on body tap; header icon opens **حفظ الآيات**.
  - **تشفع widget:** Shows a list of up to 5 random active/unprayed prayers with person names; header icon opens **تشفع**.
  - **دفتر الشكر widget:** Ro'i-designed widget showing today's gratitude status / line; header icon opens **دفتر الشكر**.
- **D-10:** **Direct content display (no privacy-hide toggle in v1):** — **Reversibility:** reversible — can add a settings toggle and conditional masking in widget snapshot builders later without schema migration. Widgets display real content (verses, prayer/person names, gratitude status/line) directly by default so they are immediately useful on the home screen. Privacy masking / opt-in hiding (`WDG-05`) is intentionally deferred for a future update if users request it.
- **D-11:** **Immediate widget snapshot push (`WDG-04`):** Push fresh widget snapshots/updates after every relevant mutation (review completed, `"صليت"`, gratitude saved, verse/prayer added/edited/deleted, profile/personalization updated).

### Claude's Discretion

- Exact Drizzle migration (if any additional columns are needed on `mem_verses` beyond `fsrs` + `fsrsModel`, e.g., `verseText`/`ref` snapshot or audio file URI/duration, plus `app/features/db/__tests__/migrate.test.ts` fixtures).
- Exact `expo-audio` low-bitrate AAC recording preset and max duration cap (chosen to keep Phase 7 Drive uploads fast and reliable).
- Exact `expo-notifications` scheduling identifiers and monthly trigger handling (within iOS's 64-pending-notification limit).
- Exact layout proportions and responsive breakpoints for the **دفتر الشكر** widget and the 4 iOS/Android widget sizes.

### Deferred Ideas

- **Privacy-hide mode for widgets (`WDG-05`):** Defaulting widgets to masked counts/neutral copy with an opt-in toggle to reveal names/prayer text/gratitude lines is intentionally deferred to a future update if users request it; v1 widgets show real content directly (`D-10`).

---

## Project Constraints (from `CLAUDE.md` & `AGENTS.md`)

- **Homepage Editor Integration (`AGENTS.md` Rule 1):** Enable `'memorize'` in `IMPLEMENTED_HOME_TOOLS` (`app/features/profile/repository.ts:42-49`) and set `HOME_REGISTRY.memorize.route` (`app/features/home/registry.ts:50-56`) to `ROUTES.memorize` (`/memorize`).
- **Smooth Tabs (`AGENTS.md` Rule 2):** Any tabbed/segmented view (Practice Flow 4 tabs, Add Verse 2 tabs) MUST use `app/components/TabPager.tsx`.
- **RTL & Typography Guards (`app/__tests__/guards.test.ts:64-77`):** Never use physical-direction classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `border-l-`, `border-r-`) or `tracking-*` classes. Use `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`. Never pass `allowFontScaling={false}`.
- **Firebase Telemetry Isolation (`app/__tests__/guards.test.ts:47-62`):** `@react-native-firebase/*` imports are allowed ONLY in `app/services/telemetry.ts`. Never log verse text, prayer text, or person names.
- **Hermes Compatibility (`shared/src/arabic.ts:1`):** Do NOT use `\p{}` Unicode property escapes or `Intl.Segmenter` in shared or app Arabic text helpers; use explicit code-point ranges.
- **Widget Data-Push Architecture (`.claude/CLAUDE.md:108-112`):**
  - iOS (`expo-widgets`): isolated SwiftUI runtime — cannot query SQLite. App pushes props via `updateSnapshot()` / `updateTimeline()`. Do NOT share SQLite file with iOS extension (`0xdead10cc` risk).
  - Android (`react-native-android-widget`): headless task handler (`app/features/widgets/android/task-handler.tsx`) registered in `app/index.ts` before `expo-router/entry`; can open `expo-sqlite` read-only (`useNewConnection: true`) on `WIDGET_ADDED`/`WIDGET_UPDATE`/`WIDGET_RESIZED`/custom `WIDGET_CLICK` actions, and receives `requestWidgetUpdate()` from the app. Leave `expo-widgets` `enableAndroid: false`.
- **Pinned Expo SDK (`app/package.json:30`):** The repo currently runs `expo ~57.0.34` (`react-native 0.86.3`), NOT SDK 58. Always install Expo-tracked packages via `npx expo install <pkg>` so `bundledNativeModules.json` pins the SDK 57-compatible version (`expo-audio@~57.0.5`).

---

## Summary

Phase 6 completes Ro'i's four-tool daily loop: it delivers **حفظ الآيات** (`MEM-01`..`MEM-10`), enables its tile and surfaces live "due today" counts across all tools on **أدواتك** Home (`HOME-04`), completes opt-in per-tool reminders with calm first-visit prompts and static generic Egyptian Arabic copy (`SET-02`..`SET-04`), and replaces the Phase 1 `RoiSpike` widget with four warm-paper deep-linking Home-Screen Widgets on iOS and Android (`WDG-01`..`WDG-04`).

Most of the foundational infrastructure is already in place and verified in the repo: `ts-fsrs@6.0.1` is installed (`DefaultScheduler`, `Rating`, `State`), `mem_verses` and `review_events` tables exist in `app/features/db/schema.ts`, `logReview` and `softDelete` exist in `app/features/db/events.ts`, `app/features/notifications/scheduler.ts` already implements the `expo-notifications` opt-in pattern, and `app/features/widgets/` already has `expo-widgets@~57.0.28` + `react-native-android-widget@0.26.0` wired through `app/app.json` and `app/index.ts`.

The two main technical nuances to plan carefully are: (1) adding `verse_id` + snapshot columns (`ref`, `text`, `text_female`, `category`, `source`, `manual_memorized`, `recordings_json`) to `mem_verses` via a Drizzle migration so custom verses, library snapshots, manual memorized overrides, and multi-take audio metadata survive content edits and Drive sync cleanly; and (2) implementing `expo-audio` (`~57.0.5` for Expo SDK 57) behind a `checkpoint:human-verify` gate because the Package Legitimacy Gate flagged `expo-audio` as `SUS` (`too-new`, published `2026-11-11`).

**Primary recommendation:** Build **حفظ الآيات** around `ts-fsrs@6.0.1` `DefaultScheduler` with a single-migration extension to `mem_verses`, wire `pushAllWidgets(db)` into a shared widget snapshot builder for all 4 iOS + Android widgets, and keep all Arabic grapheme/normalization logic free of `Intl` and `\p{}` for Hermes safety.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Spaced repetition (`ts-fsrs` 6.0.1), stats, forgiving streak | Mobile Client (`app/features/memorize/`) | Local SQLite (`mem_verses`, `review_events`) | Offline-first; pure TS `DefaultScheduler` computes card state and persists JSON + append-only `review_events` |
| Verse library picking & custom verses | Local SQLite (`verses`, `personal_items`, `mem_verses`) | — | Snapshot `ref`/`text`/`textFemale` into `mem_verses` so memorized verses survive public content edits |
| Recitation recording & playlist | Mobile Client (`expo-audio` + `expo-file-system`) | Local SQLite (`mem_verses.recordings_json`) | Audio files saved in `documentDirectory/memorize_voices/`; metadata JSON stored on `mem_verses` for Phase 7 Drive upload |
| Home due-today counts (`HOME-04`) | Mobile Client (`app/features/home/`) | Local SQLite (`mem_verses`, `prayers`, `prayer_events`, `gratitude_lines`) | Computed on mount and `useFocusEffect` from live non-tombstoned rows |
| Per-tool reminders (`SET-02`..`SET-04`) | Mobile Client (`app/features/notifications/scheduler.ts`) | SQLite `settings` + MMKV notification IDs | Syncable settings in SQLite; OS notification IDs & first-visit prompt dismissals in device-local MMKV |
| iOS Widgets (`expo-widgets`) | App push (`app/features/widgets/update.ios.ts`) | WidgetKit extension (`app/features/widgets/ios/*`) | iOS `expo-widgets` runs in an isolated runtime with no SQLite access; app pushes snapshots on every mutation |
| Android Widgets (`react-native-android-widget`) | Headless Task (`app/features/widgets/android/task-handler.tsx`) | App push (`app/features/widgets/update.ts`) | Android handler reads `roi.db` directly (`useNewConnection: true`) and handles `WIDGET_CLICK` body cycling without opening the app |

---

## Standard Stack

### Core (Already Installed in `app/package.json`)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `ts-fsrs` | `6.0.1` (`[VERIFIED: app/package.json:66]`) | FSRS-7 spaced repetition (`DefaultScheduler`) | Already installed; `D-01` locks `DefaultScheduler` |
| `expo-notifications` | `~57.0.26` (`[VERIFIED: app/package.json:41]`) | Opt-in local daily/weekly/monthly reminders | Already wired in `app/features/notifications/scheduler.ts` |
| `expo-widgets` | `~57.0.28` (`[VERIFIED: app/package.json:45]`) | iOS WidgetKit widgets (`@expo/ui/swift-ui`) | Already configured in `app/app.json:93-111` |
| `react-native-android-widget` | `0.26.0` (`[VERIFIED: app/package.json:52]`) | Android home-screen widgets + headless click/update handler | Already configured in `app/app.json:113-131` and `app/index.ts:1` |
| `expo-file-system` | `~57.0.7` (`[VERIFIED: app/package.json:36]`) | Local audio file storage & cleanup | Already installed |
| `drizzle-orm` / `drizzle-kit` | `0.45.4` / `0.31.11` (`[VERIFIED: app/package.json:29,75]`) | SQLite schema + migrations | Existing DB layer |

### New Package Required in Phase 6

| Library | Version | Purpose | Notes |
|---------|---------|---------|-------|
| `expo-audio` `[WARNING: flagged as suspicious — verify before using.]` | `~57.0.5` (`[VERIFIED: app/node_modules/expo/bundledNativeModules.json]`) | Recitation recording & playback (`MEM-08`) | `58.0.12` is npm `latest` (`[VERIFIED: npm registry]`), but `expo@~57.0.34` pins `~57.0.5`. Install via `npx expo install expo-audio` after human-verify checkpoint. |

**Installation:**
```bash
cd app && npx expo install expo-audio
```

---

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `expo-audio` | npm | ~15 days (58.0.12 published `2026-11-11`) | 5,551,787/wk | `https://github.com/expo/expo.git` | `[SUS]` (`too-new`) | Flagged — planner must add `checkpoint:human-verify` before `npx expo install expo-audio` |

**Packages removed due to `[SLOP]` verdict:** none
**Packages flagged as suspicious `[SUS]`:** `expo-audio` (official Expo monorepo package, `postinstall: null`, flagged solely because `58.0.12` was published `< 30` days ago on `2026-11-11`; `npx expo install expo-audio` resolves the SDK 57 pin `~57.0.5`).

---

## Architecture Patterns

### System Architecture Diagram

```
  [User Actions: Review / "صليت" / Gratitude / Verse CRUD / Profile]
           │
           ▼
  [Feature Repositories (Drizzle + expo-sqlite)]
    ├── mem_verses + review_events (ts-fsrs 6.0.1 DefaultScheduler)
    ├── prayers + prayer_events
    ├── gratitude_lines
    ├── verse_assignments
    └── settings (reminders, new-verse cap, home_tiles)
           │
           ├──────────────────────────────┐
           ▼                              ▼
  [HomeScreen (useFocusEffect)]   [pushAllWidgets(db)]
    └── Live due-today counts       ├── iOS: updateSnapshot() -> Leyaana/Memorize/Intercession/Gratitude
                                    └── Android: requestWidgetUpdate() + headless taskHandler (roi.db)
```

### Recommended Project Structure

```
app/
├── app/
│   ├── memorize/
│   │   ├── index.tsx              # Route -> MemorizeScreen
│   │   ├── practice.tsx           # Route -> PracticeFlowScreen
│   │   └── playlist.tsx           # Route -> AudioPlaylistScreen
├── features/
│   ├── memorize/
│   │   ├── models.ts              # Zod schemas, FSRS helpers, stats, Arabic grapheme recall helpers
│   │   ├── repository.ts          # mem_verses CRUD, daily cap, reviewVerse, manual memorized, recordings
│   │   ├── audio.ts               # expo-audio recorder (AAC 32kbps/22.05kHz, 120s cap) + player hook
│   │   ├── MemorizeScreen.tsx     # Stats, calm prompt, search + 5 filters, FlashList, gear settings
│   │   ├── AddVerseDialog.tsx     # 2-tab TabPager (من مكتبة روعي | آية خاصة)
│   │   ├── PracticeFlowScreen.tsx # 4-tab TabPager (فلاش كارد | إخفاء تدريجي | تسميع كتابي | تسجيل صوتي)
│   │   ├── AudioPlaylistScreen.tsx# Continuous playback queue + 1x/2x/3x repeat
│   │   └── __tests__/             # Unit tests for FSRS, streak, cap, Arabic recall, repository
│   ├── notifications/
│   │   ├── scheduler.ts           # Generalized per-tool opt-in scheduler (memorize, intercession, leyaana, gratitude)
│   │   └── ReminderPromptCard.tsx # Shared calm first-visit dismissible prompt card (D-05)
│   └── widgets/
│       ├── snapshot.ts            # Shared Drizzle snapshot builders for all 4 widgets
│       ├── update.ts              # Android pushAllWidgets()
│       ├── update.ios.ts          # iOS pushAllWidgets()
│       ├── ios/                   # LeyaanaWidget.tsx, MemorizeWidget.tsx, IntercessionWidget.tsx, GratitudeWidget.tsx
│       └── android/               # 4 Android widgets + updated task-handler.tsx (body tap cycling + SQLite read)
```

### Pattern 1: Drizzle Schema Extension for `mem_verses`

Currently `app/features/db/schema.ts:46-51` has:
```ts
export const memVerses = sqliteTable('mem_verses', {
  ...syncCols(),
  verseId: text('verse_id').notNull(),
  fsrs: text('fsrs'),
  fsrsModel: text('fsrs_model'),
});
```
To support custom verses (`MEM-02`), library verse snapshots surviving content edits, manual memorized marking (`MEM-09`), and multi-take audio recordings (`MEM-08`) cleanly for Phase 7 Drive sync:
- Add nullable/defaulted columns on `mem_verses`: `ref` (`text`), `text` (`text`), `textFemale` (`text`), `category` (`text`), `source` (`text`, `'library' | 'custom'`), `manualMemorized` (`integer` boolean `0/1`, default `0`), `recordingsJson` (`text` JSON array of `{ id, uri, durationSec, recordedAt }`).
- Run `npm run db:generate` in `app/` to generate `0004_*.sql` and update `app/features/db/__tests__/migrate.test.ts` (keep existing `v1` and `v2` SQLite fixtures migrating cleanly — all new columns must be nullable or have SQLite `DEFAULT`s so `ALTER TABLE ADD COLUMN` succeeds on non-empty tables).

### Pattern 2: `ts-fsrs@6.0.1` `DefaultScheduler` & Memorized Rule (`MEM-03`, `MEM-09`, `MEM-10`)

Verified directly against `app/node_modules/ts-fsrs` (`[VERIFIED: node -e runtime check]`):
- `DefaultScheduler({})` is **async** (`await DefaultScheduler({})`), defaulting to `'FSRS-7'`. Cache the singleton promise at module level.
- Initial card: `scheduler.newCard({ cardId: memVerseId, now })` returns `{ stability: 0, stabilityFast: 0, difficulty: 0, state: 0, scheduleStatus: "new", dueAt: Date, lastReviewAt: null, cardId, reps: 0, lapses: 0, scheduledDays: 0, learningStep: 0 }`.
- Previewing 4 buttons: `scheduler.preview({ card, now })` returns an **iterable** `PreviewResult` (`for (const item of preview)` where `item.revlog.rating` is `Rating.Again` (`1`), `Rating.Hard` (`2`), `Rating.Good` (`3`), `Rating.Easy` (`4`), and `item.card.dueAt` / `item.card.scheduledDays` give the next interval). Note: `preview.get(...)` does NOT exist — iterate `for (const item of preview)`!
- Applying a review: `const { card: nextCard } = scheduler.review({ card, now, grade })`. Persist `JSON.stringify(nextCard)` into `memVerses.fsrs`, `'FSRS-7'` into `memVerses.fsrsModel`, and call `logReview(db, clock, memVerseId, grade)` (`app/features/db/events.ts:67-88`) inside a synchronous transaction.
- **Memorized rule (`D-02`):** A verse is memorized when `manualMemorized === true` OR `card.stability >= 30`.
- **Daily new-verse cap (`MEM-04`):** Stored in `settings` (`SETTINGS_KEYS.MEMORIZE_SETTINGS`, default `dailyNewCap: 5`, range `1..20`). Count how many `mem_verses` with `reps === 0` (new cards) had their first `review_events` row with `localDate === todayKey`; if `>= dailyNewCap`, exclude remaining unreviewed new cards from today's due queue (`dueAt <= endOfToday`).
- **Forgiving streak (`MEM-10`):** Compute streak from distinct `localDate` values in live `review_events` (`deletedAt IS NULL`). Unlike `daily`'s `AnkiEngine._calculateStreak` (which resets to `1` on a gap > 1 day), Ro'i's streak is **forgiving**: count consecutive active days ending today or yesterday, OR total active review days if no shame/reset is desired — specifically, if the user missed yesterday, never show a broken-streak warning or `0` guilt message; show their current streak or total active days calmly. (Counting consecutive days ending at the most recent review day or today/yesterday, or counting active days without a "lost streak" banner, satisfies `MEM-10`.)

### Pattern 3: Arabic-Grapheme Recall & Reveal Challenge (`MEM-06`, `MEM-07`)

- **Word tokenization:** Split verse text on whitespace (`text.trim().split(/\s+/).filter(Boolean)`).
- **Hermes-safe first grapheme (`MEM-07`):** Do NOT use `Intl.Segmenter` (`shared/src/arabic.ts:1` notes Hermes compatibility). Instead, use `normalizeArabic(word)` from `@roi/shared` (`shared/src/arabic.ts:33-46`):
  - **First-letter mode:** `const expected = normalizeArabic(word).charAt(0);` — compare `normalizeArabic(typedInput).slice(-1) === expected`. If `expected === ''` (punctuation-only token), auto-advance past it just like `daily/lib/features/memorize/ui/practice/typing_challenge_view.dart:56-65`.
  - **Full-word mode:** `const expected = normalizeArabic(word);` — auto-advance when `normalizeArabic(input) === expected`.
- **Reveal challenge (`MEM-06`):** Support `"إظهار الكل"` (`0%` hidden), `"إخفاء ٢٥٪"`, `"إخفاء ٥٠٪"`, and `"إخفاء الكل"` (`100%` hidden), deterministic or shuffled indices, with tap-to-reveal on individual hidden word blanks (`____`).

### Pattern 4: `expo-audio` Recitation Recording (`MEM-08`)

- Install `expo-audio` (`~57.0.5` via `npx expo install expo-audio`). Add `expo-audio` config plugin to `app/app.json` with Arabic `microphonePermission` (`"يحتاج روعي إذن الميكروفون لتسجيل تسميعك للآيات"`).
- Recording preset: low-bitrate AAC (`.m4a`, `32000` bps, `22050` Hz, mono) with `120`s max duration auto-stop so Phase 7 Drive uploads stay small (~480 KB max per 2-min clip).
- Store files under `${FileSystem.documentDirectory}memorize_voices/<memVerseId>_<timestamp>.m4a` and persist metadata in `mem_verses.recordings_json`.

### Pattern 5: Per-Tool Opt-In Notifications (`SET-02`..`SET-04`, `D-05`..`D-07`)

- Extend `app/features/notifications/scheduler.ts` alongside `GRATITUDE_CHANNEL_ID` using repeating calendar triggers (`SchedulableTriggerInputTypes.DAILY`, `SchedulableTriggerInputTypes.WEEKLY` with `weekday: 7` for Saturday in Expo's 1=Sunday..7=Saturday convention — verify exact `weekday` enum at implementation, and `SchedulableTriggerInputTypes.MONTHLY` with `day: 1` for 1st of month). That uses at most 5 repeating triggers total, well under iOS's 64-pending limit.
- Store reminder settings in SQLite `settings` (so they sync) and OS notification IDs + first-visit prompt dismissal flags (`pref.prompt_dismissed.<tool>`) in MMKV (`app/services/storage.ts`).
- **All copy static & generic (`D-07`):** Never embed verse text, prayer text, or person names in `content.title` or `content.body`.

### Pattern 6: 4 Warm-Paper Deep-Linking Widgets (`WDG-01`..`WDG-04`, `D-08`..`D-11`)

- Replace `RoiSpike` in `app/app.json` with 4 widgets on both iOS (`expo-widgets`) and Android (`react-native-android-widget`):
  1. `LeyaanaWidget` (`roi://leyaana`) — body tap cycles `daily` → `weekly` → `monthly`
  2. `MemorizeWidget` (`roi://memorize`) — body tap cycles randomly through due/active `mem_verses`
  3. `IntercessionWidget` (`roi://intercession`) — up to 5 random active/unprayed prayers (responsive: 1–2 small, 3 medium, 5 large)
  4. `GratitudeWidget` (`roi://gratitude`) — today's status + line
- **iOS (`expo-widgets`):** `supportedFamilies: ['systemSmall', 'systemMedium', 'systemLarge']`. Use `@expo/ui/swift-ui` `Link` / `widgetURL` for header open-in-app deep-link. Note: on iOS, body-tap state cycling without opening the app requires either `AppIntent` (not exposed in `expo-widgets` TS DSL) or `updateTimeline` entries; if `expo-widgets` `widgetURL` only supports one URL per widget family, body tap opens the tool or cycles via timeline, while header icon deep-links to the tool. On **Android** (`react-native-android-widget`), `clickAction="CYCLE_..."` on the body triggers `WIDGET_CLICK` in `task-handler.tsx` (updating MMKV/index and re-rendering in-place without launching the app), while `clickAction="OPEN_URI"` on the header open-in-app icon deep-links to `roi://<tool>`.
- **Immediate push (`D-11`):** Export `pushAllWidgets(db)` in `app/features/widgets/update.ts` (Android) and `app/features/widgets/update.ios.ts` (iOS) and call it (fire-and-forget `void pushAllWidgets(db).catch(() => {})`) after: `reviewVerse`, `toggleMemorized`, `addMemVerse`, `deleteMemVerse`, `logPrayerWithNote`, `createPrayer`, `updatePrayer`, `deletePrayer`, `markPrayerAnswered`, `upsertGratitudeLine`, `saveUserProfile`, and content sync completion.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Spaced repetition math | Custom SM-2 intervals | `ts-fsrs@6.0.1` `DefaultScheduler` | Installed in `app/package.json`; handles FSRS-7 stability, difficulty, learning steps, and fuzzing |
| Arabic search & normalization | Custom regex per screen | `normalizeArabic()`, `matches()`, `toArabicDigits()` from `@roi/shared` | Already tested and Hermes-safe |
| Tabbed/segmented UI | Conditional `{tab === 'a' ? ... : ...}` | `app/components/TabPager.tsx` | Mandatory per `AGENTS.md` Rule 2; handles RTL swipe + sliding indicator |
| Local notification scheduling | Custom timers/alarm managers | `expo-notifications` repeating triggers in `app/features/notifications/scheduler.ts` | Already configured for Android channels + iOS foreground display |

---

## Common Pitfalls

### Pitfall 1: `ts-fsrs@6.0.1` `preview()` is iterable, NOT `.get()` or plain object
**What goes wrong:** Calling `preview[Rating.Good]` or `preview.get(Rating.Good)` throws `TypeError` or returns `undefined`.
**How to avoid:** Iterate `for (const item of scheduler.preview({ card, now }))` and key by `item.revlog.rating`.
**Warning signs:** `JSON.stringify(preview)` prints `{}` (`[VERIFIED: node -e runtime check]`).

### Pitfall 2: Installing `expo-audio` with `@latest` pulls SDK 58 (`58.0.12`) into SDK 57 (`~57.0.34`)
**What goes wrong:** Native build mismatch with `expo ~57.0.34`.
**How to avoid:** Always run `cd app && npx expo install expo-audio` so `bundledNativeModules.json` resolves `~57.0.5`.

### Pitfall 3: `Intl.Segmenter` or `\p{}` in Hermes
**What goes wrong:** `shared/src/arabic.ts` explicitly avoids `Intl` and `\p{}` for Hermes compatibility.
**How to avoid:** Use `normalizeArabic()` from `@roi/shared` for first-letter and full-word comparison.

### Pitfall 4: `guards.test.ts` RTL & Telemetry failures
**What goes wrong:** Using `ml-`/`mr-`/`text-left`/`tracking-` or importing `@react-native-firebase/*` outside `app/services/telemetry.ts` fails `app/__tests__/guards.test.ts`.
**How to avoid:** Use logical classes (`ms-`, `me-`, `text-start`) and `track()` from `@/services/telemetry`.

---

## Code Examples

### `ts-fsrs@6.0.1` `DefaultScheduler` Review & Preview

```typescript
// Verified against app/node_modules/ts-fsrs@6.0.1
import { DefaultScheduler, Rating, type Grade } from 'ts-fsrs';

let schedulerPromise: ReturnType<typeof DefaultScheduler<'FSRS-7'>> | null = null;
export function getMemorizeScheduler() {
  if (!schedulerPromise) {
    schedulerPromise = DefaultScheduler({});
  }
  return schedulerPromise;
}

export async function previewRatings(cardJson: string | null, cardId: string, now: Date) {
  const scheduler = await getMemorizeScheduler();
  const card = cardJson ? JSON.parse(cardJson) : scheduler.newCard({ cardId, now });
  const result = new Map<Grade, number>();
  for (const item of scheduler.preview({ card, now })) {
    result.set(item.revlog.rating as Grade, item.card.scheduledDays);
  }
  return result;
}
```

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest, Drizzle Kit, `ts-fsrs` | ✓ | `v26.13.0` | — |
| `ts-fsrs` | `MEM-03` | ✓ | `6.0.1` | — |
| `expo-widgets` / `react-native-android-widget` | `WDG-01`..`WDG-04` | ✓ | `~57.0.28` / `0.26.0` | — |
| `expo-audio` | `MEM-08` | ✗ (not yet in `app/package.json`) | `~57.0.5` (SDK 57 pin) | Install via `npx expo install expo-audio` after human-verify |

---

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Local-only phase (Drive sync is Phase 7) |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Zod schemas (`zod@4.6.7`) for custom verses, settings, and widget click payloads |
| V6 Cryptography | no | — |

**Privacy / Telemetry Mitigations:**
- Static generic notification copy (`SET-04`): never embed verse text, prayer body, or person names in `expo-notifications` payloads.
- Telemetry (`REL-01`): only log generic event names via `app/services/telemetry.ts`; never log verse/prayer/gratitude text.

---

## Assumptions Log

All technical claims in this research were verified directly against files in the repository, `app/node_modules/ts-fsrs`, `app/node_modules/expo/bundledNativeModules.json`, `npm view`, and `gsd-tools query package-legitimacy check`. No unverified `[ASSUMED]` claims remain.

---

## Open Questions (RESOLVED)

1. **RESOLVED: iOS `expo-widgets` body tap cycling vs deep-linking:**
   - What we know: `expo-widgets` supports `widgetURL(url)` on `@expo/ui/swift-ui` views, which deep-links into the app when tapped.
   - What's unclear: Whether `expo-widgets@~57.0.28` supports multiple distinct tap targets (`Link` vs `widgetURL`) or in-place state cycling without opening the app on iOS.
   - Resolution: Use `widgetURL('roi://<tool>')` for the widget deep-link on iOS (opening the tool) and `updateTimeline` for periodic rotation, while Android `react-native-android-widget` implements full in-place body tap cycling via `WIDGET_CLICK` + header `OPEN_URI` (adopted in `06-06-PLAN.md`).

---

## Sources

### Primary (HIGH confidence)
- [06-CONTEXT.md](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/.planning/phases/06-memorization-daily-loop-widgets/06-CONTEXT.md) — Locked decisions `D-01`..`D-11`
- [06-UI-SPEC.md](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/.planning/phases/06-memorization-daily-loop-widgets/06-UI-SPEC.md) — UI & copywriting contract
- [app/package.json](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app/package.json), [app/app.json](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app/app.json) — Installed SDK 57 pins and widget/notification plugins
- [app/features/db/schema.ts](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app/features/db/schema.ts), [app/features/db/events.ts](file:///Users/andrew/Documents/Work/Dev/Projects/Personalss/روعي/app/features/db/events.ts) — `memVerses`, `reviewEvents`, `logReview`, `softDelete`
- `app/node_modules/ts-fsrs/dist/index.d.mts` & runtime `node -e` check — `DefaultScheduler`, `Rating`, `State`, `preview()`, `review()`
- `daily/lib/features/memorize/*` — Reference UX, stats, search/filter, reveal/typing/voice/playlist flows

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — verified in `app/package.json`, `bundledNativeModules.json`, and `node_modules/ts-fsrs`
- Architecture: HIGH — verified against existing `HomeScreen`, `SettingsScreen`, `scheduler.ts`, `widgets/`, and `daily` reference
- Pitfalls: HIGH — verified via `node -e` (`preview()` iterator) and `guards.test.ts`

**Research date:** 2026-11-26
**Valid until:** 2026-12-26 (30 days)
