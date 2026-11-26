# Phase 6: Memorization, Daily Loop & Widgets - Context

**Gathered:** 2026-11-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver the **حفظ الآيات** (Memorization) spaced-repetition tool end-to-end on mobile (`MEM-01`..`MEM-10`), enable the `'memorize'` tile on **أدواتك** Home (`HOME_REGISTRY` & `IMPLEMENTED_HOME_TOOLS`) and surface daily "due today" counts on Home (`HOME-04`), complete per-tool settings and generic local notifications for review, prayer, and **ليا أنا** verses (`SET-02`..`SET-04`), and ship one deep-linking home-screen widget per tool on iOS and Android (`WDG-01`..`WDG-04`).

New capabilities belonging to later phases — Google Drive backup/restore & manual export (`SYNC-*`, `SET-06`), coach marks/help (`HELP-*`), biometric app lock (`SET-05`), and store release (`REL-02`..`REL-05`) — remain out of scope for Phase 6.

</domain>

<decisions>
## Implementation Decisions

### Memorization (`حفظ الآيات`, `MEM-01`..`MEM-10`)
- **D-01:** **Reference-aligned Memorization flow from `daily`:** Follow `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/` end-to-end for **حفظ الآيات** UX, stats (`due today`, `in memorization`, `memorized`, forgiving `streak`), search & filter, add own verse or pick from library, daily new-verse cap (`MEM-04`), daily FSRS review session (`MEM-03` on `ts-fsrs` 6.0.1 `DefaultScheduler` with `mem_verses` + append-only `review_events`), reveal challenge (25% / 50%), first-letter & full-word recall on Arabic graphemes (`MEM-07`), and recitation recording/playback (`MEM-08` via `expo-audio`).
- **D-02:** **Memorized threshold & forgiving streak (`MEM-09`, `MEM-10`):** A verse counts as memorized at **30+ days of FSRS stability** or when the user marks it manually. Missed days never reset or shame the user's streak.
- **D-03:** **Homepage Editor & TabPager compliance (`AGENTS.md`):** Enable `'memorize'` in `IMPLEMENTED_HOME_TOOLS` (`app/features/profile/repository.ts`) and wire its route in `app/features/home/registry.ts` so the user can show/hide, reorder, and resize it on **أدواتك**. Any tabbed/segmented view uses `app/components/TabPager.tsx`.

### Home "Due Today" Counts (`HOME-04`)
- **D-04:** **Live daily counts on Home tiles:** Display today's actionable counts on **أدواتك** Home (verses due for review in **حفظ الآيات**, prayers waiting today in **تشفع**, and tonight's **دفتر الشكر** status) so the user sees what is due without opening each tool.

### Per-Tool Reminders & Notification Copy (`SET-02`..`SET-04`)
- **D-05:** **All reminders opt-in (off by default) with calm first-visit prompt:** Every reminder — **حفظ الآيات** (daily review), **تشفع** (daily prayer), and **ليا أنا** (daily verse, weekly verse, monthly verse) — starts **off by default**. Request OS notification permission (`expo-notifications`) only when the user turns a reminder on. On a user's first visit to a tool (when its reminder is off and not dismissed), show a calm dismissible card explaining that notifications are available and letting them enable and choose what they want.
- **D-06:** **Default preset times when enabled (`SET-02`):**
  - **حفظ الآيات (review):** `19:00` (٧:٠٠ مساءً) daily
  - **تشفع (prayer):** `20:00` (٨:٠٠ مساءً) daily
  - **ليا أنا:** all three verse notifications are optional toggles in **ليا أنا** settings — **آية الأسبوع** defaults to **Saturday `09:00`** (٩:٠٠ صباحاً, start of Ro'i's week), plus optional **آية اليوم** (daily) and **آية الشهر** (1st of month).
- **D-07:** **Static generic notification copy (`SET-04`):** All scheduled notifications use static, encouraging, generic Egyptian Arabic copy and never embed prayer text, names, or personal content.

### Home-Screen Widgets (`WDG-01`..`WDG-04`)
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project & Requirements
- `.planning/PROJECT.md` — vision, 4-tool scope, Egyptian Arabic tone, privacy rules
- `.planning/REQUIREMENTS.md` — `MEM-01`..`MEM-10`, `HOME-04`, `SET-02`..`SET-04`, `WDG-01`..`WDG-05` (with `WDG-05` privacy-hide deferred per `D-10`)
- `.planning/ROADMAP.md` — Phase 6 goal, success criteria, and Play 12-tester / 14-day clock note
- `.planning/STATE.md` — owner decisions (Saturday week start, Arabic-Indic digits, 30+ days memorized rule)
- `AGENTS.md` — mandatory Homepage Editor integration & `TabPager.tsx` smooth tabs rules
- `.claude/CLAUDE.md` — pinned mobile dependencies (`ts-fsrs@6.0.1`, `expo-widgets`, `react-native-android-widget`, `expo-notifications`, `expo-audio`), RTL rules, widget data-push architecture (§3)

### Shared & Mobile Code Contracts
- `app/features/db/schema.ts` — existing `memVerses`, `reviewEvents`, `verses`, `personalItems`, `settings`
- `app/features/notifications/scheduler.ts` — existing `expo-notifications` permission & daily reminder scheduler from Phase 5
- `app/features/widgets/update.ts` & `app/features/widgets/update.ios.ts` — existing Android/iOS widget snapshot push entry points
- `app/features/home/registry.ts` & `app/features/profile/repository.ts` — `HOME_REGISTRY`, `IMPLEMENTED_HOME_TOOLS`
- `app/features/settings/` — global Settings screen where per-tool settings & reminders also surface
- `app/components/TabPager.tsx` — mandatory shared RTL-aware smooth tab pager
- `shared/src/arabic.ts` — `normalizeArabic()`, `matches()`, `toArabicDigits()`, `formatArabicDate()`

### Owner Reference Implementations (External Repo — User-Specified)
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/ui/memorize_screen.dart` — main **حفظ الآيات** screen, stats, search/filter, review & practice flows
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/ui/add_verse_sheet.dart` — add own verse / pick from library sheet
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/ui/audio_playlist_screen.dart` — recitation playlist & playback UI
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/data/memorize_models.dart` — memorization models & states
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/data/memorize_db.dart` & `memorize_repository.dart` — repository operations & stats
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/data/audio_service.dart` — recording/playback service pattern
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/domain/anki_engine.dart` — SRS engine logic (adapted to `ts-fsrs` 6.0.1 in Ro'i)
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/leyaana/data/verse_surfaces.dart` & `android/app/src/main/kotlin/com/aio/aio/VerseWidgetProvider.kt` — tap-to-cycle categories, header open-in-app button, responsive sizing
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/data/widget_surfaces.dart` — memorization widget snapshot & due/active pool cycling
- `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/intercede/data/widget_bridge.dart` & `android/app/src/main/kotlin/com/aio/aio/IntercedeWidgetProvider.kt` — intercession widget list & resize handling

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`ts-fsrs@6.0.1` (`app/package.json`):** Already installed (FSRS-7 `DefaultScheduler`).
- **Database tables (`app/features/db/schema.ts`):** `memVerses` (`verseId`, `fsrs`, `fsrsModel`) and `reviewEvents` (`memVerseId`, `rating`, `reviewedAt`, `localDate`) are already defined and migrated.
- **Notifications (`app/features/notifications/scheduler.ts`):** `ensureReminderPermissions()`, Android channel setup, and `scheduleDailyGratitudeReminder()` pattern already exist.
- **Widgets (`app/features/widgets/`):** `expo-widgets` (`~57.0.28`) and `react-native-android-widget` (`0.26.0`) spike setup, `app.config.js` plugins, and `update.ts` / `update.ios.ts` already exist.

### Established Patterns
- **Bun isolated linker & package gate:** `expo-audio` is not yet in `app/package.json` — any new dependency requires the package legitimacy gate and `npx expo install` / `app/package.json` declaration.
- **iOS vs Android widget data:** iOS `expo-widgets` runs in an isolated runtime and requires props pushed via `updateSnapshot()` / `updateTimeline()`; Android `react-native-android-widget` can use `requestWidgetUpdate()` + headless task handler.
- **Homepage Editor (`AGENTS.md`):** Every Home tool must be registered in `HOME_REGISTRY` (`app/features/home/registry.ts`) and enabled in `IMPLEMENTED_HOME_TOOLS`.

### Integration Points
- **`app/features/home/HomeScreen.tsx` & `app/features/profile/repository.ts`:** Enable `'memorize'` tile and add live "due today" counts (`HOME-04`) to Home.
- **`app/features/settings/` & tool headers:** Surface per-tool reminder toggles/times and daily new-verse cap (`MEM-04`, `SET-02`).
- **Mutation call sites (Phase 4/5/6):** Wire widget snapshot refresh (`WDG-04`) into prayer `"صليت"`, review completion, gratitude save, and verse/profile updates.

</code_context>

<specifics>
## Specific Ideas

- Follow `/Users/andrew/Documents/Work/Dev/Projects/Personalss/daily/lib/features/memorize/` for **حفظ الآيات** features and flow.
- Widgets must use **Ro'i's own warm-paper design** (not `daily`'s blue design), with a small open-in-app icon next to the title in the header row, responsive resize handling, tap-to-cycle in **ليا أنا** (daily/weekly/monthly) and **حفظ الآيات** (random due/active verse), and 5 random prayers in **تشفع**.
- All reminders start **off (opt-in)**, with a calm first-visit prompt inside each tool informing the user that notifications are available.

</specifics>

<deferred>
## Deferred Ideas

- **Privacy-hide mode for widgets (`WDG-05`):** Defaulting widgets to masked counts/neutral copy with an opt-in toggle to reveal names/prayer text/gratitude lines is intentionally deferred to a future update if users request it; v1 widgets show real content directly (`D-10`).

</deferred>

---

*Phase: 6-Memorization, Daily Loop & Widgets*
*Context gathered: 2026-11-26*
