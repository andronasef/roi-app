# Phase 7: Drive Backup, Teaching Layers & Store Release - Context

**Gathered:** 2026-11-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Deliver opt-in Google Drive backup, merge, and restore inside the user's hidden `drive.appdata` folder (`SYNC-01`..`SYNC-07`) plus manual `.zip` export/import in Settings (`SET-06`), per-tool teaching layers (one-line purpose + 3–4 RTL coach marks, teaching empty states, and permanent `(?)` help page with FAQ shortcuts, `HELP-01`..`HELP-03`), opt-in biometric app lock (`SET-05`), and App Store / Google Play privacy disclosures, OAuth production readiness, and store release (`REL-02`..`REL-05`).

New capabilities belonging to v2 — iCloud or additional cloud sync providers, share-as-image cards, gamified challenges, or non-Arabic localization — remain out of scope.

</domain>

<decisions>
## Implementation Decisions

### Google Drive Backup, Merge, Restore & Manual Export (`SYNC-01`..`SYNC-07`, `SET-06`)
- **D-01:** **Compact/compressed Drive snapshot + separate AAC audio files (`SYNC-02`..`SYNC-04`):** — **Reversibility:** costly — defines the Drive `drive.appdata` file schema and sync serialization contract across devices. Store user table records (`settings`, `intercession_people`, `prayers`, `prayer_events`, `mem_verses`, `review_events`, `gratitude_lines`, `verse_assignments`, `favorites`, `personal_items`) in a compact/compressed backup file in `drive.appdata` (exact single-file vs per-device layout at Claude's discretion), and store user recitation AAC recordings (`mem_verses.recordingsJson`) as separate small, compressed files in `drive.appdata` referenced by ID so JSON sync stays fast.
- **D-02:** **App-open pull → merge → push & best-effort daily background sync (`SYNC-03`, `SYNC-04`, `SYNC-06`, `SYNC-07`):** When Drive backup is connected, sync runs pull → `mergeRecords()` (LWW with tombstones + append-only event rows) → push on app open/foreground, plus best-effort roughly daily background sync. An empty device never overwrites an existing remote backup. Nothing personal is ever sent to Ro'i's own servers.
- **D-03:** **Restore preview modal with counts + safe merge (`SYNC-05`):** When a user signs into Google on a new device and an existing backup is found in `drive.appdata`, show a preview modal displaying the backup date and item counts (verses, prayers, gratitude lines, recordings) with a confirm action that merges via `mergeRecords()` so any items already created on the new device (e.g., Onboarding first win) are preserved.
- **D-04:** **Manual `.zip` export & offline `.zip` import in Settings (`SET-06`):** From Settings, the user can export a `.zip` archive containing the re-importable JSON backup of all user tables plus any local recitation audio files via the OS share sheet, and can also import a previously exported `.zip` file in Settings using the same preview + `mergeRecords()` flow.

### Teaching Layers & `(?)` Help (`HELP-01`..`HELP-03`)
- **D-05:** **Custom RTL spotlight coach marks (`HELP-01`):** Build a custom RTL-safe spotlight + anchored tooltip overlay using Reanimated and `measureInWindow` in Ro'i's warm-paper theme (no third-party tour library). Each of the 4 tools (**ليا أنا**, **حفظ الآيات**, **تشفع**, **دفتر الشكر**) auto-launches its one-line purpose + 3–4 coach marks once on the user's first visit (tracked per tool in MMKV) with a clear **«تخطي»** (Skip) button, and can be replayed anytime from that tool's `(?)` help page.
- **D-06:** **Teaching empty states (`HELP-02`):** Every empty state across all 4 tools uses a warm icon, a clear Egyptian Arabic explanation of what belongs there and why it helps, and a single primary CTA button.
- **D-07:** **Shared parameterized `/help/[tool]` screen (`HELP-03`):** Each tool's permanent `(?)` app-bar button navigates via `router.push` (shared push/pop transition per `AGENTS.md`) to a parameterized `/help/[tool]` screen containing: tool purpose summary, FAQ shortcut chips that scroll/expand collapsible FAQ accordions, a **«إعادة الجولة التعريفية»** (Replay Tour) button, and a support/WhatsApp footer.

### Biometric App Lock (`SET-05`)
- **D-08:** **Off by default with user-chosen lock timing in Settings:** Biometric App Lock starts **disabled (off)** by default. In Settings, the user chooses whether to turn it on and selects their preferred lock timing option (e.g., `فوراً` / `بعد دقيقة` / `بعد ٥ دقائق`).
- **D-09:** **Verify once on enable, biometric prompt only on return, deep-link preserved:**
  - When toggling lock ON in Settings, run an upfront `LocalAuthentication.authenticateAsync` check (with device passcode fallback). If the device has no biometric/PIN enrolled, keep the toggle OFF and show a friendly Egyptian Arabic notice.
  - Show the biometric prompt only when returning after the chosen timeout (no extra app-switcher blur/overlay).
  - When tapping a home-screen widget while locked, prompt authentication first and then continue to the widget's target tool screen.

### Privacy Policy, Disclosures & Store Release (`REL-02`..`REL-05`)
- **D-10:** **External Privacy Policy URL + full SDK & store disclosure audit (`REL-02`, `REL-03`):** Configure the external Privacy Policy URL in `app/constants/app.ts` (`EXPO_PUBLIC_PRIVACY_POLICY_URL` override) and link it from Settings, audit all native SDKs (`PrivacyInfo.xcprivacy`, `NSFaceIDUsageDescription`, Firebase, Google Sign-In / `drive.appdata`, `api.biblesupersearch.com`), and produce a copy-pasteable App Store App Privacy & Google Play Data Safety answer sheet plus Privacy Policy text.
- **D-11:** **Release builds, Arabic store listing copy & submission runbook (`REL-03`..`REL-05`):** Produce production release builds, Arabic store listing copy and reviewer notes (explaining `drive.appdata` and non-login anonymous usage), a Google OAuth consent "In production" verification checklist, and a Google Play 12-tester / 14-day closed-testing runbook.

### Claude's Discretion
- Exact `drive.appdata` JSON file layout (single canonical compressed snapshot `roi-backup.json.gz` vs per-device files) and compression/chunking details, provided records stay small and compressed and `mergeRecords()` LWW + tombstone semantics hold.
- Exact lock-timing preset intervals in Settings (e.g., Immediate / 1 min / 5 min) and MMKV storage keys for lock/coach-mark flags.
- Exact `expo-local-authentication`, `expo-background-task` / `expo-task-manager`, and zip library choices (subject to the project's package legitimacy gate).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project & Requirements
- `.planning/PROJECT.md` — vision, 4-tool scope, Egyptian Arabic tone, privacy rules
- `.planning/REQUIREMENTS.md` — `SYNC-01`..`SYNC-07`, `SET-05`, `SET-06`, `HELP-01`..`HELP-03`, `REL-02`..`REL-05`
- `.planning/ROADMAP.md` — Phase 7 goal, success criteria, and Play 12-tester / 14-day note
- `.planning/STATE.md` — owner decisions & open Drive/release blockers
- `AGENTS.md` — mandatory Homepage Editor integration, `TabPager.tsx`, and push/pop transition rules
- `.claude/CLAUDE.md` — pinned mobile dependencies, RTL rules, accessibility & UI guidelines

### Shared & Mobile Code Contracts
- `shared/src/merge.ts` — `SyncRow`, `mergeRecords()` per-record LWW + tombstone + future-clock clamping
- `app/features/db/schema.ts` — all syncable user tables (`settings`, `intercessionPeople`, `prayers`, `prayerEvents`, `memVerses`, `reviewEvents`, `gratitudeLines`, `verseAssignments`, `favorites`, `personalItems`)
- `app/features/google/auth.ts` — `DRIVE_APPDATA_SCOPE`, `signInWithGoogleDriveScope()`, `requestGoogleDriveScopeUpgrade()`, `getGoogleAccountStatus()`
- `app/features/settings/AccountSettings.tsx` & `app/features/settings/SettingsScreen.tsx` — existing Google connect UI and Settings hub
- `app/constants/app.ts` & `app/services/storage.ts` — app constants and MMKV device-local storage

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`@roi/shared` (`shared/src/merge.ts`):** `mergeRecords()` already implements per-record LWW with tombstone tie-breaks and 24h future-clock clamping.
- **Google Sign-In (`app/features/google/auth.ts`):** `DRIVE_APPDATA_SCOPE`, `signInWithGoogleDriveScope()`, `requestGoogleDriveScopeUpgrade()`, and token resolution are already implemented.
- **Database schema (`app/features/db/schema.ts`):** Every user-data and append-only event table already carries `syncCols()` (`id`, `createdAt`, `updatedAt`, `deletedAt`).
- **Settings (`app/features/settings/`):** Grouped-card Settings layout (`SettingsLayout.tsx`, `AccountSettings.tsx`, `support.ts`) is already in place.

### Established Patterns
- **Bun isolated linker:** Any new native/JS dependencies (`expo-local-authentication`, zip/background-sync packages) must be declared in `app/package.json` and pass the package legitimacy gate.
- **Navigation (`AGENTS.md`):** Help pages (`/help/[tool]`) must be real `expo-router` routes pushed via `router.push`, never conditional overlays.
- **Accessibility & RTL (`app/eslint.config.js`):** All new UI (coach marks, lock screen, restore modal, help pages) must satisfy `eslint-plugin-react-native-a11y` and forced-RTL logical styling.

### Integration Points
- **`app/features/settings/SettingsScreen.tsx` & `AccountSettings.tsx`:** Wire Drive sync status/manual sync/restore, `.zip` export/import, Biometric App Lock toggle + timing selector, and Privacy Policy link.
- **`app/app/_layout.tsx`:** Mount the Biometric App Lock gate (respecting widget deep-link destinations) and app-open Drive sync trigger.
- **4 Tool Screens (`leyaana`, `memorize`, `intercession`, `gratitude`):** Add `(?)` app-bar button → `/help/[tool]`, first-run RTL spotlight coach marks, and teaching empty states.

</code_context>

<specifics>
## Specific Ideas

- Drive records and audio recordings should stay small and compressed.
- Biometric App Lock must be **off by default** in Settings so the user chooses both whether to lock the app and the lock timing options.
- Privacy policy is hosted externally (URL configured in app constants).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 7-Drive Backup, Teaching Layers & Store Release*
*Context gathered: 2026-11-26*
