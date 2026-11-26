# Phase 07: Drive Backup, Teaching Layers & Store Release - Research

**Researched:** 2026-11-26
**Domain:** Expo SDK 57 React Native (Google Drive `drive.appdata` REST v3 sync, `.zip` export/import, Reanimated RTL spotlight coach marks, `expo-local-authentication` biometric lock, App Store & Google Play privacy/release)
**Confidence:** HIGH (stack, in-repo contracts, and APIs verified; store review / 14-day Play closed testing are operational runbooks)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** **Compact/compressed Drive snapshot + separate AAC audio files (`SYNC-02`..`SYNC-04`):** — **Reversibility:** costly — defines the Drive `drive.appdata` file schema and sync serialization contract across devices. Store user table records (`settings`, `intercession_people`, `prayers`, `prayer_events`, `mem_verses`, `review_events`, `gratitude_lines`, `verse_assignments`, `favorites`, `personal_items`) in a compact/compressed backup file in `drive.appdata` (exact single-file vs per-device layout at Claude's discretion), and store user recitation AAC recordings (`mem_verses.recordingsJson`) as separate small, compressed files in `drive.appdata` referenced by ID so JSON sync stays fast.
- **D-02:** **App-open pull → merge → push & best-effort daily background sync (`SYNC-03`, `SYNC-04`, `SYNC-06`, `SYNC-07`):** When Drive backup is connected, sync runs pull → `mergeRecords()` (LWW with tombstones + append-only event rows) → push on app open/foreground, plus best-effort roughly daily background sync. An empty device never overwrites an existing remote backup. Nothing personal is ever sent to Ro'i's own servers.
- **D-03:** **Restore preview modal with counts + safe merge (`SYNC-05`):** When a user signs into Google on a new device and an existing backup is found in `drive.appdata`, show a preview modal displaying the backup date and item counts (verses, prayers, gratitude lines, recordings) with a confirm action that merges via `mergeRecords()` so any items already created on the new device (e.g., Onboarding first win) are preserved.
- **D-04:** **Manual `.zip` export & offline `.zip` import in Settings (`SET-06`):** From Settings, the user can export a `.zip` archive containing the re-importable JSON backup of all user tables plus any local recitation audio files via the OS share sheet, and can also import a previously exported `.zip` file in Settings using the same preview + `mergeRecords()` flow.
- **D-05:** **Custom RTL spotlight coach marks (`HELP-01`):** Build a custom RTL-safe spotlight + anchored tooltip overlay using Reanimated and `measureInWindow` in Ro'i's warm-paper theme (no third-party tour library). Each of the 4 tools (**ليا أنا**, **حفظ الآيات**, **تشفع**, **دفتر الشكر**) auto-launches its one-line purpose + 3–4 coach marks once on the user's first visit (tracked per tool in MMKV) with a clear **«تخطي»** (Skip) button, and can be replayed anytime from that tool's `(?)` help page.
- **D-06:** **Teaching empty states (`HELP-02`):** Every empty state across all 4 tools uses a warm icon, a clear Egyptian Arabic explanation of what belongs there and why it helps, and a single primary CTA button.
- **D-07:** **Shared parameterized `/help/[tool]` screen (`HELP-03`):** Each tool's permanent `(?)` app-bar button navigates via `router.push` (shared push/pop transition per `AGENTS.md`) to a parameterized `/help/[tool]` screen containing: tool purpose summary, FAQ shortcut chips that scroll/expand collapsible FAQ accordions, a **«إعادة الجولة التعريفية»** (Replay Tour) button, and a support/WhatsApp footer.
- **D-08:** **Off by default with user-chosen lock timing in Settings:** Biometric App Lock starts **disabled (off)** by default. In Settings, the user chooses whether to turn it on and selects their preferred lock timing option (e.g., `فوراً` / `بعد دقيقة` / `بعد ٥ دقائق`).
- **D-09:** **Verify once on enable, biometric prompt only on return, deep-link preserved:**
  - When toggling lock ON in Settings, run an upfront `LocalAuthentication.authenticateAsync` check (with device passcode fallback). If the device has no biometric/PIN enrolled, keep the toggle OFF and show a friendly Egyptian Arabic notice.
  - Show the biometric prompt only when returning after the chosen timeout (no extra app-switcher blur/overlay).
  - When tapping a home-screen widget while locked, prompt authentication first and then continue to the widget's target tool screen.
- **D-10:** **External Privacy Policy URL + full SDK & store disclosure audit (`REL-02`, `REL-03`):** Configure the external Privacy Policy URL in `app/constants/app.ts` (`EXPO_PUBLIC_PRIVACY_POLICY_URL` override) and link it from Settings, audit all native SDKs (`PrivacyInfo.xcprivacy`, `NSFaceIDUsageDescription`, Firebase, Google Sign-In / `drive.appdata`, `api.biblesupersearch.com`), and produce a copy-pasteable App Store App Privacy & Google Play Data Safety answer sheet plus Privacy Policy text.
- **D-11:** **Release builds, Arabic store listing copy & submission runbook (`REL-03`..`REL-05`):** Produce production release builds, Arabic store listing copy and reviewer notes (explaining `drive.appdata` and non-login anonymous usage), a Google OAuth consent "In production" verification checklist, and a Google Play 12-tester / 14-day closed-testing runbook.

### Claude's Discretion
- Exact `drive.appdata` JSON file layout (single canonical compressed snapshot `roi-backup.json.gz` vs per-device files) and compression/chunking details, provided records stay small and compressed and `mergeRecords()` LWW + tombstone semantics hold.
- Exact lock-timing preset intervals in Settings (e.g., Immediate / 1 min / 5 min) and MMKV storage keys for lock/coach-mark flags.
- Exact `expo-local-authentication`, `expo-background-task` / `expo-task-manager`, and zip library choices (subject to the project's package legitimacy gate).

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SYNC-01 | After the first win, the app offers Google sign-in and a Drive permission with a plain explanation; the user can skip and re-offer it from Settings | Already partially wired in `OnboardingFlow.tsx` (`signInWithGoogleDriveScope()`) and `AccountSettings.tsx` (`requestGoogleDriveScopeUpgrade()`). Phase 7 wires post-sign-in remote backup check → `RestorePreviewDialog` (if backup exists) or initial push. |
| SYNC-02 | Data and recordings are saved only to the user's hidden `drive.appdata` folder | Drive REST v3 `spaces=appDataFolder` + `parents: ['appDataFolder']` using `DRIVE_APPDATA_SCOPE` (`https://www.googleapis.com/auth/drive.appdata`). |
| SYNC-03 | Sync runs pull, merge, push on app open; an empty device never overwrites a backup | `AppState` foreground listener + post-connect trigger; empty-device guard checks local syncable row count (`== 0` user records) before pushing, ensuring pull/restore runs first. |
| SYNC-04 | Merge is per-record last-write-wins with tombstones; counters merge from event rows | `mergeRecords()` in `shared/src/merge.ts` handles LWW + tombstone tie-breaks + 24h clock clamping across all 10 user tables (`settings`, `intercession_people`, `prayers`, `prayer_events`, `mem_verses`, `review_events`, `gratitude_lines`, `verse_assignments`, `favorites`, `personal_items`). |
| SYNC-05 | User can restore everything on a new device after signing in, with a preview first | `RestorePreviewDialog` displays backup date and 4 Arabic-Indic counts (`آيات`, `صلوات`, `سطور شكر`, `تسجيلات صوتية`) before running `mergeRecords()` + downloading missing `.m4a` recordings. |
| SYNC-06 | Background sync runs roughly daily as a best-effort bonus | `expo-task-manager` (`defineTask` at module scope) + `expo-background-task` (`registerTaskAsync` with `minimumInterval: 86400` seconds), using `getGoogleAccountStatus()` / `GoogleSignin.getTokens()`. |
| SYNC-07 | Nothing personal is ever sent to our servers | All Drive calls go directly from device to `https://www.googleapis.com/{drive,upload/drive}/v3/files`; backend receives only anonymous public-content requests and optional user-initiated suggestions; `offlineAccess` / `serverAuthCode` remain forbidden by `guards.test.ts`. |
| SET-05 | User can turn on a biometric app lock | `expo-local-authentication` (`hasHardwareAsync`, `isEnrolledAsync`, `authenticateAsync` with `disableDeviceFallback: false`) + MMKV lock enabled/timing flags + `AppLockGate` in `app/app/_layout.tsx`. |
| SET-06 | User can export all their data manually as a file | `fflate` (`zipSync` / `unzipSync`) + `expo-file-system` + `expo-sharing` (`Sharing.shareAsync`) for `.zip` export; `expo-document-picker` (`getDocumentAsync`) + `RestorePreviewDialog` + `mergeRecords()` for offline `.zip` import. |
| HELP-01 | Each tool shows a one-line purpose and 3–4 coach marks once | Custom `SpotlightTour` using `measureInWindow` + Reanimated + `useSafeAreaInsets` + MMKV `tour_seen_<tool>` flags across all 4 tools. |
| HELP-02 | Each tool has teaching empty states | Shared `TeachingEmptyState` component matching `07-UI-SPEC.md` Copywriting Contract across all 4 tools. |
| HELP-03 | Each tool has a permanent (?) button opening a detailed help page with FAQ shortcuts | `ToolHelpButton` in all 4 tool app bars pushing `/help/[tool]` (`ToolHelpScreen`) via `router.push`. |
| REL-02 | A privacy policy and store privacy disclosures are published, matching each SDK's real data use (including `api.biblesupersearch.com`) | `PRIVACY_POLICY_URL` in `app/constants/app.ts`, Settings link, `PrivacyInfo.xcprivacy` audit, and App Store App Privacy + Google Play Data Safety answer sheet. |
| REL-03 | The app passes App Review and Google Play review (review notes, privacy manifests, Play 12-tester / 14-day rule) | `NSFaceIDUsageDescription`, `PrivacyInfo.xcprivacy` verification, Arabic store listing + English/Arabic reviewer notes, and 12-tester / 14-day Play closed-testing runbook. |
| REL-04 | The Google OAuth consent screen is "In production" and verified on a store-installed build | Verification checklist for Google Cloud Console OAuth Consent Screen ("In production", `drive.appdata` non-sensitive scope, Privacy Policy URL, SHA-1 release keystore fingerprint). |
| REL-05 | The app ships on both stores | Android release `.aab` (`bun run build:android:aab` + `key.jks`) and iOS Archive (`xcodebuild` / Xcode 27.0) release build & submission runbook. |
</phase_requirements>

## Project Constraints (from CLAUDE.md & AGENTS.md)

- **Forced RTL & Arabic-only (`AGENTS.md`, `app/__tests__/guards.test.ts`):** Never use physical-direction Tailwind classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `border-l-`, `border-r-`) or `tracking-*` classes. Never pass `allowFontScaling={false}`. Use `toArabicDigits()` and `formatArabicDate()` from `@roi/shared` for all numbers/dates.
- **Navigation (`AGENTS.md` Rule 3):** Every new screen (`/help/[tool]`, `/settings/security`) must be a real `expo-router` route pushed via `router.push` / `<Link href>` inheriting `SCREEN_OPTIONS` (`app/constants/navigation.ts`). Never ship full-screen conditional overlays in place of a route (exception: `AppLockGate` is a security gate in `_layout.tsx` and `SpotlightTour` is an in-screen coach-mark overlay).
- **Safe Area & Keyboard (`AGENTS.md` Rule 4):** All screens wrap with `app/components/SafeAreaView.tsx` (`edges={['top', 'bottom']}`). Dialogs reuse `app/components/ui/dialog.tsx`.
- **Theme & Guards (`app/__tests__/guards.test.ts`):**
  - `@react-native-firebase/*` imports are ONLY allowed in `app/services/telemetry.ts`.
  - No hard-coded hex colors in app screens/components outside `features/widgets/` and `ColorPickerDialog.tsx` (use theme tokens `bg-background`, `bg-card`, `text-foreground`, `text-accent`, etc.).
  - Never use `offlineAccess`, `serverAuthCode`, `setUserId`, or `setUserProperty`.
  - `shared/src` must stay free of `node:`, `expo-*`, and `react-native` imports.
  - All tests must run under real Node via `bun run test` / `npx vitest run` (never `bun test`).
- **Bun isolated linker & Expo SDK 57 (`app/package.json`):** Although `.claude/CLAUDE.md` originally planned SDK 58, the actual installed workspace in `app/package.json` is **Expo SDK 57** (`"expo": "~57.0.34"`, `"react-native": "0.86.3"`, `"react": "19.2.3"`). Always install Expo packages via `cd app && npx expo install <pkg>` so versions match `app/node_modules/expo/bundledNativeModules.json` (`~57.0.x`), never hand-pick `58.0.x`.

## Summary

Phase 7 closes out Ro'i v1 across four tracks: (1) encrypted-at-rest-by-Google **Drive `drive.appdata` sync + manual `.zip` export/import** (`SYNC-01`..`SYNC-07`, `SET-06`), (2) **per-tool teaching layers** (`HELP-01`..`HELP-03`), (3) **opt-in Biometric App Lock** (`SET-05`), and (4) **Privacy disclosures & Store release readiness** (`REL-02`..`REL-05`).

The codebase is already well-prepared for Phase 7: all 10 user tables in `app/features/db/schema.ts` already have `syncCols()` (`id`, `createdAt`, `updatedAt`, `deletedAt`) [VERIFIED: `app/features/db/schema.ts:8-13`], `shared/src/merge.ts` already implements deterministic `mergeRecords()` with LWW, tombstone tie-breaks, and 24-hour future-clock clamping [VERIFIED: `shared/src/merge.ts:31-44`], and `app/features/google/auth.ts` already implements `DRIVE_APPDATA_SCOPE`, `signInWithGoogleDriveScope()`, `requestGoogleDriveScopeUpgrade()`, and `getGoogleAccountStatus()` [VERIFIED: `app/features/google/auth.ts:14-287`]. Recitation audio files are already stored in app-private `Paths.document/memorize_voices/` as low-bitrate `.m4a` AAC clips (`32 kbps`, `22050 Hz` mono) [VERIFIED: `app/features/memorize/audio.ts:16-82`].

**Primary recommendation:** Use a single gzipped JSON snapshot (`roi-backup.json.gz`) plus individual `<recordingId>.m4a` files in `drive.appdata` (via a ~150-line `fetch` client + `fflate` `gzipSync`/`gunzipSync`), reuse the exact same snapshot schema inside `fflate` `zipSync`/`unzipSync` for `.zip` export/import, build `SpotlightTour` with `measureInWindow` + Reanimated, and gate `AppLockGate` in `app/app/_layout.tsx` with `expo-local-authentication`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Drive `drive.appdata` backup & sync | Mobile Client (`app/features/sync/`) | Google Drive REST v3 API | Privacy constraint (`SYNC-07`): zero personal data touches Ro'i's backend; device talks directly to Google Drive. |
| Record-level LWW merge & conflict resolution | Shared Pure TS (`shared/src/merge.ts`) | Mobile SQLite (`app/features/sync/`) | `mergeRecords()` is already pure TS in `@roi/shared`, unit-testable in Node/Vitest without SQLite or RN. |
| Manual `.zip` export & import | Mobile Client (`app/features/sync/`) | OS Share Sheet / Document Picker | `fflate` builds/parses `.zip` in memory from SQLite tables + `memorize_voices/*.m4a`; `expo-sharing` & `expo-document-picker` hand off to OS. |
| RTL Spotlight Coach Marks & `/help/[tool]` | Mobile UI (`app/features/help/`, `app/app/help/[tool].tsx`) | MMKV (`app/services/storage.ts`) | `measureInWindow` + Reanimated run on UI thread; per-tool `tour_seen_<tool>` flags persist in MMKV. |
| Biometric App Lock | Mobile Root (`app/features/security/`, `app/app/_layout.tsx`) | OS Keychain / Biometric Prompt | `LocalAuthentication` delegates to Face ID / Touch ID / Android BiometricPrompt + device PIN; `AppState` tracks background elapsed time. |
| Privacy Disclosures & Store Submission | App Config (`app/app.json`, `app/constants/app.ts`) & Docs | App Store Connect / Play Console / Google Cloud | Native `Info.plist`, `PrivacyInfo.xcprivacy`, OAuth consent, and store listing metadata are configured in repo and submitted in store consoles. |

## Standard Stack

### Core (New Packages for Phase 7)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `expo-local-authentication` [WARNING: flagged as suspicious — verify before using.] | `~57.0.3` (SDK 57 pinned) | Face ID / Touch ID / Android BiometricPrompt + passcode fallback | Official Expo module for `SET-05`; `bundledNativeModules.json` pins `~57.0.3` [VERIFIED: `app/node_modules/expo/bundledNativeModules.json`] |
| `expo-background-task` [WARNING: flagged as suspicious — verify before using.] | `~57.0.24` (SDK 57 pinned) | Best-effort daily background sync (`BGTaskScheduler` / `WorkManager`) | Official Expo SDK 57 replacement for deprecated `expo-background-fetch` [VERIFIED: `app/node_modules/expo/bundledNativeModules.json`] |
| `expo-task-manager` [WARNING: flagged as suspicious — verify before using.] | `~57.0.24` (SDK 57 pinned) | Global `defineTask` runner for `expo-background-task` | Required peer for `expo-background-task` [VERIFIED: `app/node_modules/expo/bundledNativeModules.json`] |
| `expo-sharing` [WARNING: flagged as suspicious — verify before using.] | `~57.0.27` (SDK 57 pinned) | Native OS share sheet for `.zip` file export (`SET-06`) | Standard Expo file-sharing API (`Share.share` on Android does not share local `file://` URIs reliably; `expo-sharing` handles `FileProvider` URIs) [VERIFIED: `app/node_modules/expo/bundledNativeModules.json`] |
| `expo-document-picker` [WARNING: flagged as suspicious — verify before using.] | `~57.0.3` (SDK 57 pinned) | Native OS file picker for `.zip` import (`SET-06`) | Standard Expo document picker returning readable local cache URI [VERIFIED: `app/node_modules/expo/bundledNativeModules.json`] |
| `fflate` | `0.8.3` | Pure-JS `.gz` (`gzipSync`/`gunzipSync`) & `.zip` (`zipSync`/`unzipSync`) compression | Zero-dependency pure TS/JS operating on `Uint8Array` (Hermes-native), 167M+ weekly npm downloads, no native linking needed [VERIFIED: npm registry] |

### Already Installed (Reused in Phase 7)

| Library | Version | Purpose |
|---------|---------|---------|
| `@react-native-google-signin/google-signin` | `17.0.0` | On-device Google Sign-In, `drive.appdata` scope, `getTokens()`, `clearCachedAccessToken()` [VERIFIED: `app/package.json:22`] |
| `expo-file-system` | `~57.0.7` | Modern `File`, `Directory`, `Paths` API (`bytes()`, `write(Uint8Array)`, `copy()`, `delete()`) [VERIFIED: `app/package.json:38`] |
| `react-native-mmkv` | `4.3.2` | Instant synchronous KV flags (`tour_seen_*`, `lock_enabled`, `lock_timeout_sec`, `drive_last_sync_at`) [VERIFIED: `app/package.json:58`] |
| `react-native-reanimated` | `4.5.1` | Smooth RTL spotlight overlay & tooltip transitions [VERIFIED: `app/package.json:60`] |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `fflate` (`0.8.3`) | `jszip` (`3.10.2`) | `jszip` is larger and older (Promise-heavy, slower on Hermes); `fflate` is smaller (~8 kB minzipped), supports both `.gz` (Drive) and `.zip` (manual export), and works directly with `Uint8Array` [CITED: npmjs.com/package/fflate]. |
| Single `roi-backup.json.gz` in `drive.appdata` | Per-device `data-<deviceId>.json.gz` | Both are valid (`CONTEXT.md` Claude's Discretion). A single canonical `roi-backup.json.gz` keeps `files.list` and restore preview fast (1 download instead of N), while pull → `mergeRecords()` → push before upload prevents blind overwrites on the client. |

**Installation (run inside `app/`):**
```bash
cd app && npx expo install expo-local-authentication expo-background-task expo-task-manager expo-sharing expo-document-picker && bun add fflate
```

## Package Legitimacy Audit

> Ran `gsd_run query package-legitimacy check --ecosystem npm` and `npm view <pkg> version time.modified scripts.postinstall` on 2026-11-26.

| Package | Registry | Age / Published | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----------------|-----------|-------------|---------|-------------|
| `expo-local-authentication` | npm | 2026-11-11 (SDK 58 release) | 3,174,414/wk | `github.com/expo/expo.git` | `SUS` (`too-new`) | Flagged — planner must add `checkpoint:human-verify` before install; `npx expo install` pins `~57.0.3` |
| `expo-background-task` | npm | 2026-11-11 (SDK 58 release) | 1,139,045/wk | `github.com/expo/expo.git` | `SUS` (`too-new`) | Flagged — planner must add `checkpoint:human-verify` before install; `npx expo install` pins `~57.0.24` |
| `expo-task-manager` | npm | 2026-11-11 (SDK 58 release) | 2,719,428/wk | `github.com/expo/expo.git` | `SUS` (`too-new`) | Flagged — planner must add `checkpoint:human-verify` before install; `npx expo install` pins `~57.0.24` |
| `expo-sharing` | npm | 2026-11-11 (SDK 58 release) | 6,109,727/wk | `github.com/expo/expo.git` | `SUS` (`too-new`) | Flagged — planner must add `checkpoint:human-verify` before install; `npx expo install` pins `~57.0.27` |
| `expo-document-picker` | npm | 2026-11-11 (SDK 58 release) | 5,847,928/wk | `github.com/expo/expo.git` | `SUS` (`too-new`) | Flagged — planner must add `checkpoint:human-verify` before install; `npx expo install` pins `~57.0.3` |
| `fflate` | npm | 2026-05-16 | 167,901,264/wk | `github.com/101arrowz/fflate.git` | `OK` | Approved (`0.8.3`, no `postinstall`) |
| `jszip` | npm | 2026-09-08 | 74,236,674/wk | `github.com/Stuk/jszip.git` | `OK` | Approved (not selected; `fflate` preferred) |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** `expo-local-authentication`, `expo-background-task`, `expo-task-manager`, `expo-sharing`, `expo-document-picker` (all 5 are official `expo/expo` monorepo packages flagged solely by the `too-new` heuristic because Expo published SDK 58 on 2026-11-11; all have `postinstall: null` and 1M–6M weekly downloads).

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Mobile App (app/)                               │
│                                                                         │
│  ┌──────────────┐   AppState active   ┌──────────────────────────────┐  │
│  │ _layout.tsx  │────────────────────▶│ AppLockGate (SET-05)         │  │
│  │              │                     │  LocalAuthentication + MMKV  │  │
│  └──────┬───────┘                     └──────────────┬───────────────┘  │
│         │ unlocked                                   │                  │
│         ▼                                            ▼                  │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ DriveSyncCoordinator (SYNC-01..07)                                │  │
│  │  • Foreground (AppState active) + Background (expo-background-task)│  │
│  │  • Pull roi-backup.json.gz ──▶ mergeRecords() ──▶ Push if changed │  │
│  │  • Empty device guard: never push before pull/restore             │  │
│  │  • Audio: upload/download missing <recordingId>.m4a               │  │
│  └──────────────┬────────────────────────────────────┬───────────────┘  │
│                 │ HTTPS Bearer accessToken           │                  │
│                 ▼                                    ▼                  │
│  ┌──────────────────────────────┐     ┌──────────────────────────────┐  │
│  │ Google Drive REST v3         │     │ Manual .zip Export / Import  │  │
│  │ (spaces=appDataFolder)       │     │ (fflate + expo-sharing +     │  │
│  │  • roi-backup.json.gz        │     │  expo-document-picker)       │  │
│  │  • rec_<id>.m4a              │     │  ──▶ RestorePreviewDialog    │  │
│  └──────────────────────────────┘     └──────────────────────────────┘  │
│                                                                         │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Teaching Layers (HELP-01..03)                                     │  │
│  │  • Tool screens ──▶ SpotlightTour (measureInWindow + Reanimated)  │  │
│  │  • Empty lists  ──▶ TeachingEmptyState (4 tools)                  │  │
│  │  • (?) AppBar   ──▶ router.push('/help/[tool]')                   │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure

```
shared/src/
└── backup.ts                 # Zod schema for BackupSnapshotV1 + count/merge helpers (pure TS)

app/
├── app/
│   ├── _layout.tsx           # Mount AppLockGate + foreground/background Drive sync
│   ├── help/
│   │   └── [tool].tsx        # Parameterized /help/[tool] route (HELP-03)
│   └── settings/
│       └── security.tsx      # /settings/security route (SET-05)
├── components/
│   └── TeachingEmptyState.tsx # Unified empty state card (HELP-02)
├── features/
│   ├── help/
│   │   ├── SpotlightTour.tsx # Custom RTL measureInWindow + Reanimated coach marks (HELP-01)
│   │   ├── ToolHelpButton.tsx# Permanent (?) button in tool app bars (HELP-03)
│   │   ├── ToolHelpScreen.tsx# Purpose summary, Replay Tour, FAQ chips + accordions, support footer
│   │   └── help-content.ts   # Per-tool coach-mark steps & FAQ copy (gender-aware)
│   ├── security/
│   │   ├── app-lock.ts       # MMKV lock state, timeout logic, LocalAuthentication wrapper
│   │   ├── AppLockGate.tsx   # Warm-paper lock screen preserving widget deep links
│   │   └── SecuritySettings.tsx # Toggle + upfront verify + timing chips
│   └── sync/
│       ├── drive-client.ts   # Hand-rolled Drive REST v3 appDataFolder fetch client + 401 retry
│       ├── backup-snapshot.ts# Export/merge all 10 SQLite tables + audio manifest
│       ├── drive-sync.ts     # Pull -> mergeRecords() -> push + empty-device guard + audio sync
│       ├── background-sync.ts# TaskManager.defineTask + BackgroundTask.registerTaskAsync
│       ├── zip-backup.ts     # fflate zipSync/unzipSync + expo-sharing + expo-document-picker
│       └── RestorePreviewDialog.tsx # Shared preview modal for Drive restore & .zip import
└── docs/ (or .planning/phases/07-*/)
    ├── PRIVACY-POLICY.md     # Arabic/English privacy policy text for external hosting
    ├── STORE-DISCLOSURES.md  # App Store App Privacy + Play Data Safety + OAuth prod checklist
    └── RELEASE-RUNBOOK.md    # Arabic store listing, reviewer notes, 12-tester/14-day Play runbook
```

### Pattern 1: Backup Snapshot Schema & `memorize_voices/` Audio Portability
**What:** `mem_verses.recordingsJson` stores `MemRecording[]` with `{ id, uri, durationSec, recordedAt }` where `uri` is a device-local `file://...` path inside `Paths.document/memorize_voices/` [VERIFIED: `app/features/memorize/models.ts:28-35`, `app/features/memorize/audio.ts:55-82`]. Absolute `Paths.document` paths differ across iOS/Android and across reinstalls!
**How to handle:**
- In `BackupSnapshotV1` (used for both `roi-backup.json.gz` on Drive and `backup.json` inside `.zip`), serialize all 10 user tables (`settings`, excluding `SPIKE_WIDGET` diagnostic key `spike_widget_count` [VERIFIED: `app/constants/app.ts:8-12`], `intercessionPeople`, `prayers`, `prayerEvents`, `memVerses`, `reviewEvents`, `gratitudeLines`, `verseAssignments`, `favorites`, `personalItems`).
- Normalize `recordingsJson` on export/import: store a portable `filename` (e.g., `basename(uri)` or `rec_${rec.id}.m4a`) alongside `id`, `durationSec`, `recordedAt`. When restoring/importing on a device, rewrite `uri` to `new File(ensureVoicesDirectory(), filename).uri` so playback works immediately on the new device.
- On Drive: upload each missing recording as `<recordingId>.m4a` in `appDataFolder` (`mimeType: 'audio/mp4'`) only if not already listed in `files.list?spaces=appDataFolder`. On restore, download missing `<recordingId>.m4a` files into `ensureVoicesDirectory()`.

### Pattern 2: Drive REST v3 Client (`drive.appdata`) + Token Refresh
**What:** Hand-rolled `fetch` wrapper (~120–150 lines) with 401 retry:
- `GET https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime,size)&pageSize=100`
- `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart` (new file with `parents: ['appDataFolder']`)
- `PATCH https://www.googleapis.com/upload/drive/v3/files/{fileId}?uploadType=media` (update existing `roi-backup.json.gz`)
- `GET https://www.googleapis.com/drive/v3/files/{fileId}?alt=media` (download bytes as `ArrayBuffer` → `new Uint8Array(buf)` → `gunzipSync`)
- On HTTP `401`: call `await GoogleSignin.clearCachedAccessToken(accessToken)` then `await GoogleSignin.getTokens()` once and retry [CITED: `react-native-google-signin` docs].
- **Empty-device guard (`SYNC-03`):** Before pushing on app open, count local user rows (excluding `SPIKE_WIDGET` and default `USER_PROFILE` / `HOME_TILES` if onboarding just ran, or more accurately: track `drive_initial_sync_done` in MMKV). If `roi-backup.json.gz` exists remotely and `drive_initial_sync_done` is false (fresh sign-in / new device), **never** silently overwrite — pull & present `RestorePreviewDialog` first (D-03).

### Pattern 3: Custom RTL Spotlight Coach Marks (`HELP-01`, D-05)
**What:** `SpotlightTour` renders inside a RN `<Modal transparent animationType="fade" statusBarTranslucent>` (or `Portal`) so it sits above headers and tab bars.
- Each coach-mark target attaches a `ref` (`View`). When `SpotlightTour` advances to step `i`, it calls `targetRef.current?.measureInWindow((x, y, width, height) => ...)`.
- `measureInWindow` returns physical screen coordinates `(x, y)` on both iOS and Android even when `I18nManager.isRTL` is `true` [ASSUMED — verify on Android RTL in Phase 7 backstop].
- Draw 4 dark scrim rectangles (`rgba(29, 26, 22, 0.65)` — or theme-derived scrim) around `[x - 4, y - 4, width + 8, height + 8]` plus a `2px` `border-accent` `rounded-2xl` highlight box over the cutout.
- Anchor the tooltip card (`bg-card border border-border rounded-2xl p-4`) below `y + height + 12` if there is room above `screenHeight - insets.bottom - 180`, otherwise above `y - 12`, clamped horizontally within `24px` screen margins.

### Pattern 4: Biometric App Lock (`SET-05`, D-08, D-09)
**What:**
- MMKV keys in `app/services/storage.ts`: `security.lock_enabled` (`boolean`, default `false`), `security.lock_timeout_sec` (`0 | 60 | 300`, default `0`), `security.last_background_at` (`number`).
- `AppLockGate` wraps `<Stack>` inside `ProfileProvider` in `app/app/_layout.tsx`.
- **Cold launch:** If `lock_enabled === true`, start `locked = true` and call `authenticateAsync` immediately.
- **Foreground return:** Track `AppState` changes. When transitioning to `background` (NOT `inactive` — see Pitfall 4!), record `last_background_at = Date.now()`. When transitioning back to `active`, if `lock_enabled` and `Date.now() - last_background_at >= lock_timeout_sec * 1000`, set `locked = true` and prompt `authenticateAsync`.
- **Deep-link preservation:** Because `AppLockGate` renders as an overlay/gate *around* or *above* `<Stack>` without calling `router.replace`, Expo Router processes incoming widget deep links (`roi://memorize`, etc.) into the `<Stack>` underneath, and the target screen is revealed immediately when `locked` becomes `false`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Gzip / Zip compression | Custom DEFLATE or base64 TAR | `fflate` (`gzipSync`, `gunzipSync`, `zipSync`, `unzipSync`) | Pure-JS RFC 1951/1952/ZIP compliant, handles binary `.m4a` + UTF-8 Arabic JSON cleanly via `Uint8Array` |
| LWW conflict resolution | Custom per-table merge loops | `mergeRecords()` from `@roi/shared` | Already tested for LWW, tombstone tie-breaks, and 24h future-clock clamping [VERIFIED: `shared/src/merge.ts:31-44`] |
| Biometric / PIN fallback UI | Custom PIN keypad | `expo-local-authentication` (`disableDeviceFallback: false`) | OS handles Face ID, Touch ID, BiometricPrompt, and device PIN/pattern securely |
| OS file share & file picker | Custom intent / `Share.share` for files | `expo-sharing` + `expo-document-picker` | Handles Android `FileProvider` content URIs and iOS `UIActivityViewController` / `UIDocumentPickerViewController` |

## Common Pitfalls

### Pitfall 1: Expo SDK 57 vs SDK 58 Version Mismatch
**What goes wrong:** Installing `58.0.x` packages from `.claude/CLAUDE.md` notes into `app/` (which is on `expo ~57.0.34` and `react-native 0.86.3`) breaks CocoaPods/Gradle native compilation.
**How to avoid:** Always run `cd app && npx expo install <pkg>` so Expo resolves `~57.0.x` from `app/node_modules/expo/bundledNativeModules.json`.

### Pitfall 2: `AppLockGate` Re-locking Itself on System Biometric Dialog (`inactive` vs `background`)
**What goes wrong:** On iOS, presenting Face ID / Touch ID triggers `AppState` `'active' -> 'inactive' -> 'active'`. If you record `last_background_at` on `'inactive'` and `lock_timeout_sec === 0` (`فوراً`), unlocking immediately re-locks in an infinite loop!
**How to avoid:** Only record `last_background_at` when `nextState === 'background'`, and guard `authenticateAsync` with an `isAuthenticatingRef` so `AppState` transitions while the system prompt is open are ignored.

### Pitfall 3: `GoogleSignin` Stale Access Token on Android & `drive.appdata` 401
**What goes wrong:** `GoogleSignin.getTokens()` can return a cached expired `accessToken` on Android, causing Drive REST calls to fail with HTTP `401`.
**How to avoid:** On `401`, call `await GoogleSignin.clearCachedAccessToken(accessToken)` then `await GoogleSignin.getTokens()` once and retry the Drive request.

### Pitfall 4: Headless Background Sync Auth Failure
**What goes wrong:** Inside `expo-background-task` when the device is locked, `signInSilently()` / `getTokens()` may fail on some Android/iOS OS states.
**How to avoid:** Treat background sync as strictly best-effort (`SYNC-06`): if `getTokens()` fails or returns no token in the background task, return `BackgroundTaskResult.Success` (or `Failed` without crashing/logging PII) and rely on app-open foreground sync (`SYNC-03`) as the guaranteed path.

### Pitfall 5: `PrivacyInfo.xcprivacy` & `NSFaceIDUsageDescription` App Store Rejection
**What goes wrong:** Adding `expo-local-authentication` without `NSFaceIDUsageDescription` causes iOS App Store rejection (`ITMS-90683`). Also, `app/ios/rway/PrivacyInfo.xcprivacy` must remain valid and not be overwritten or missing required reason APIs.
**How to avoid:** Add the `expo-local-authentication` config plugin with `"faceIDPermission": "يستخدم روعي بصمة الوجه لحماية بياناتك وخصوصيتك"` in `app/app.json`, and verify `NSFaceIDUsageDescription` + `PrivacyInfo.xcprivacy` in the generated Xcode project after `prebuild`.

### Pitfall 6: Google Play 12-Tester / 14-Day Continuity Reset
**What goes wrong:** For personal Play developer accounts created after Nov 13, 2023, testers must explicitly click the opt-in link and stay opted in continuously for 14 days (if count drops below 12, continuity breaks) [CITED: support.google.com].
**How to avoid:** Recruit 15–20 testers in the closed testing runbook so 1–3 dropouts never drop active count below 12, and instruct testers to open the app at least once.

## Code Examples

### Drive REST v3 Multipart Upload & Gzipped Snapshot (`fflate`)
```typescript
import { gzipSync, gunzipSync, strToU8, strFromU8 } from 'fflate';

export function compressBackupJson(json: string): Uint8Array {
  return gzipSync(strToU8(json), { level: 6 });
}

export function decompressBackupJson(bytes: Uint8Array): string {
  return strFromU8(gunzipSync(bytes));
}
```

### Biometric Enable Check (`expo-local-authentication`)
```typescript
import * as LocalAuthentication from 'expo-local-authentication';

export async function verifyBiometricOrPasscode(promptMessage: string): Promise<
  | { ok: true }
  | { ok: false; reason: 'not_enrolled' | 'cancelled' | 'failed' }
> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  if (!hasHardware && !isEnrolled) {
    return { ok: false, reason: 'not_enrolled' };
  }
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    fallbackLabel: 'استخدام رمز الموبايل',
    cancelLabel: 'إلغاء',
    disableDeviceFallback: false,
  });
  if (result.success) return { ok: true };
  return { ok: false, reason: result.error === 'user_cancel' ? 'cancelled' : 'failed' };
}
```

### Background Task Definition (`expo-task-manager` + `expo-background-task`)
```typescript
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

export const DRIVE_SYNC_TASK = 'roi-drive-daily-sync';

TaskManager.defineTask(DRIVE_SYNC_TASK, async () => {
  try {
    // Run silent pull -> mergeRecords() -> push if Google Drive is connected
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
```

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `measureInWindow` returns consistent physical screen coordinates on Android when `I18nManager.isRTL` is forced `true` | Architecture Patterns (Pattern 3) | Spotlight cutout could be horizontally mirrored on some Android OEMs; mitigated by `07-UI-SPEC.md` visual backstop check on Android device & iOS Simulator. |
| A2 | `expo-file-system` v57 `File.bytes()` and `File.write(Uint8Array)` work synchronously/async with `fflate` `Uint8Array` in Hermes | Standard Stack / Architecture Patterns | If `File` API method signature differs in `~57.0.7`, fallback is `FileSystem.readAsStringAsync(..., { encoding: 'base64' })` + base64↔Uint8Array helper. |

## Open Questions (RESOLVED)

1. **External Privacy Policy Hosting URL (`REL-02`, D-10)** — **RESOLVED:** `PRIVACY_POLICY_URL` in `app/constants/app.ts` defaults to `https://increasinglabs.com/app-privacy/roi/` with an `EXPO_PUBLIC_PRIVACY_POLICY_URL` environment override, and `07-08-PLAN.md` produces `PRIVACY-POLICY.md` plus the owner deployment step in `RELEASE-RUNBOOK.md` prior to store/OAuth submission.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vitest, TypeScript, Expo CLI | ✓ | v26.13.0 | — |
| Bun | Workspace package installs & scripts | ✓ | 1.4.2 | — |
| Xcode (`xcodebuild`) | iOS Release build / Archive (`REL-05`) | ✓ | Xcode 27.0 (27A266a) | — |
| Java `keytool` | Android keystore / SHA-1 fingerprint (`REL-04`/`REL-05`) | ✓ | OpenJDK 17 | — |
| Fastlane | Optional store metadata/upload | ✓ | installed | Manual App Store Connect / Play Console upload |
| EAS CLI (`eas`) | Optional cloud builds | ✗ | — | Local `xcodebuild` + `./gradlew bundleRelease` (already configured in `app/package.json` & `app/app.config.js`) |

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | On-device Google Sign-In (`@react-native-google-signin/google-signin`, no `offlineAccess`/`serverAuthCode`); `expo-local-authentication` with OS passcode fallback (`disableDeviceFallback: false`) |
| V3 Session Management | yes | Short-lived Google OAuth access tokens via `getTokens()`; `AppLockGate` background timestamp (`AppState` `'background'` only) in MMKV |
| V4 Access Control | yes | Least-privilege `https://www.googleapis.com/auth/drive.appdata` scope only (cannot read user's personal Drive files); `AppLockGate` blocks UI until authenticated |
| V5 Input Validation | yes | Zod schema validation on imported `.zip` `backup.json` and Drive `roi-backup.json.gz` before touching SQLite; sanitize audio filenames (`[^a-zA-Z0-9_.-]`) to prevent path traversal into `Paths.document` |
| V6 Cryptography | yes | TLS 1.2+ (`https://`) for all Drive REST calls; Google-managed encryption at rest in `drive.appdata`; no custom crypto |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Path traversal in `.zip` import audio filenames | Tampering | Strip directory components and reject any filename not matching `/^[a-zA-Z0-9_-]+\.m4a$/` before writing to `memorize_voices/` |
| Empty device overwriting remote Drive backup | Tampering / Data Loss | Pull-before-push + `drive_initial_sync_done` MMKV flag + `RestorePreviewDialog` confirmation on new device |
| Malformed/corrupted `.zip` or JSON crashing app | Denial of Service | Validate parsed JSON with `zod` (`BackupSnapshotSchema.safeParse`) inside `try/catch`; show Copywriting Contract error message and leave SQLite untouched |
| PII leak to Firebase Analytics / Crashlytics | Information Disclosure | Never log Google email, prayer text, verse text, or backup counts to `track()` / `reportError()`; `guards.test.ts` + `settings.test.ts` enforce closed event list |

## Sources

### Primary (HIGH confidence)
- In-repo files read this session: `app/package.json`, `app/app.json`, `app/app.config.js`, `app/constants/app.ts`, `app/constants/navigation.ts`, `app/features/google/auth.ts`, `app/features/db/schema.ts`, `app/features/memorize/audio.ts`, `app/features/memorize/models.ts`, `app/features/settings/AccountSettings.tsx`, `app/features/settings/SettingsScreen.tsx`, `app/features/leyaana/bible-search.ts`, `app/services/storage.ts`, `app/services/telemetry.ts`, `app/ios/rway/PrivacyInfo.xcprivacy`, `app/__tests__/guards.test.ts`, `shared/src/merge.ts`, `app/node_modules/expo/bundledNativeModules.json`
- Official Docs (via WebSearch):
  - `docs.expo.dev` — `expo-local-authentication` (`hasHardwareAsync`, `isEnrolledAsync`, `authenticateAsync`, `faceIDPermission` plugin)
  - `docs.expo.dev` — `expo-background-task` & `expo-task-manager` (`defineTask`, `registerTaskAsync`, `minimumInterval`)
  - `developers.google.com` — Google Drive REST API v3 `appDataFolder` (`spaces=appDataFolder`, `parents: ['appDataFolder']`, `uploadType=multipart`, `alt=media`)
  - `developer.apple.com` — `PrivacyInfo.xcprivacy` `NSPrivacyAccessedAPITypes` required reason APIs
  - `support.google.com` — Google Play Console closed testing 12 testers / 14 continuous days requirement

### Secondary (MEDIUM confidence)
- `fflate` (`0.8.3`) npm registry + documentation for `gzipSync`/`gunzipSync`/`zipSync`/`unzipSync` with `Uint8Array` on Hermes

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Expo SDK 57 exact pinned versions verified in `bundledNativeModules.json`; `fflate` verified on npm
- Architecture: HIGH — all 10 sync tables, `mergeRecords()`, `DRIVE_APPDATA_SCOPE`, and `memorize_voices/` already exist in repo
- Pitfalls: HIGH — SDK 57 vs 58 mismatch caught directly in `app/package.json`; iOS `AppState` `inactive` trap and Android 401 token cache documented

**Research date:** 2026-11-26
**Valid until:** 2026-12-26 (30 days for stable APIs; store policies subject to console updates)
