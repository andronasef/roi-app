# Phase 7: Drive Backup, Teaching Layers & Store Release - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-26
**Phase:** 7-Drive Backup, Teaching Layers & Store Release
**Areas discussed:** Drive backup, restore & export, Teaching layers & (?) help, Biometric app lock, Privacy policy & store release

---

## Drive backup, restore & export

### 1. Remote file layout in `drive.appdata`

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Single shared snapshot (roi-backup.json) | Pull, merge via mergeRecords(), and push one canonical JSON file; simpler and fast to restore | |
| Per-device files | Each device writes its own file in drive.appdata and merges across all device files on sync | |
| You decide | Pick the layout that best fits our LWW merge and drive.appdata limits | ✓ |

**User's choice:** You decide
**Notes:** Deferred exact layout to Claude's Discretion.

### 2. Audio recordings sync

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Separate audio files in drive.appdata | Store each AAC recording as its own file in drive.appdata and reference it by ID in the JSON snapshot so sync stays fast | ✓ |
| Metadata only | Sync database records to Drive and keep audio recordings device-local | |
| You decide | Pick the best approach for reliability and Drive quota | |

**User's choice:** (Recommended) Separate audio files in drive.appdata
**Notes:** User emphasized: *"the records should be small and compressed!"*

### 3. New-device restore UX

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Preview modal with counts + safe merge | Show backup date and item counts (verses, prayers, gratitude, recordings) with a button to merge into the device so nothing new is lost | ✓ |
| Automatic silent merge | Pull and merge immediately after sign-in without a preview step | |
| Preview with Merge vs Replace choice | Show counts and let the user pick either merge or overwrite local data | |

**User's choice:** (Recommended) Preview modal with counts + safe merge

### 4. Manual data export format (`SET-06`)

| Option | Description | Selected |
|--------|-------------|----------|
| Single JSON backup file (re-importable) | Exports all user tables via the OS share sheet and can also be imported back in Settings | |
| ZIP archive (JSON + audio recordings) | Bundles the re-importable JSON data plus any local recitation audio files into one .zip | ✓ |
| Human-readable Arabic text summary | Readable prayers, gratitude, and verses document (not re-importable) | |
| You decide | Pick the best export format and whether to include import | |

**User's choice:** ZIP archive (JSON + audio recordings)

---

## Teaching layers & (?) help

### 1. Coach marks presentation (`HELP-01`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Custom RTL spotlight + anchored tooltip | Built with Reanimated + measureInWindow in our warm-paper theme; highlights real buttons/tabs with Next/Skip and zero third-party RTL bugs | ✓ |
| Guided 3–4 step bottom sheet | Stepper cards explaining each part without screen-coordinate spotlights | |
| You decide | Pick the most reliable RTL approach across iOS and Android | |

**User's choice:** (Recommended) Custom RTL spotlight + anchored tooltip

### 2. Coach marks trigger & replayability

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Auto-start on first visit + Replay in (?) help | Shows the one-line purpose and 3–4 coach marks once on first visit with a Skip button, plus a Replay Tour button inside the tool's (?) help page | ✓ |
| Opt-in banner first | Shows the one-line purpose as a card with a Start Tour button instead of auto-launching the spotlight | |
| You decide | Pick the least intrusive first-run flow | |

**User's choice:** (Recommended) Auto-start on first visit + Replay in (?) help

### 3. Teaching empty states (`HELP-02`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Warm icon + teaching explanation + single CTA | Explains what the section is for in warm Egyptian Arabic and gives one direct button to take the first action | ✓ |
| Minimal one-line prompt + CTA | Short single line with an action button | |
| You decide | Craft teaching empty states per tool matching our calm warm-paper tone | |

**User's choice:** (Recommended) Warm icon + teaching explanation + single CTA

### 4. Permanent `(?)` help page (`HELP-03`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Parameterized /help/[tool] screen | Purpose summary, FAQ shortcut chips + collapsible accordions, Replay Tour button, and support/WhatsApp footer | ✓ |
| Simple Q&A list | Plain scrollable FAQ list without shortcut chips or replay button | |
| You decide | Design the shared help screen structure | |

**User's choice:** (Recommended) Parameterized /help/[tool] screen

---

## Biometric app lock

### 1. Default state & lock timing (`SET-05`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Immediate lock on every background return | Matches ROADMAP SC7: locks whenever opened or returning from background (ignoring brief OS Face ID/system overlays) | |
| Short grace period (1 minute) | Only re-locks if the app was backgrounded for more than 60 seconds | |
| Configurable in Settings | Let the user pick Immediate / 1 min / 5 min | |

**User's choice:** Free-text clarification (user-controlled in Settings)
**Notes:** User clarified that the app should NOT be locked by default — it must be an opt-in setting in Settings where the user chooses whether to enable the lock and picks the lock timing options.

### 2. OS app-switcher preview

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Warm-paper lock overlay in app switcher + biometric prompt | Hides prayer/gratitude text in the OS app-switcher preview and prompts Face ID / fingerprint / passcode on return | |
| Biometric prompt only | No app-switcher overlay; just prompts authentication when returning after the chosen timeout | ✓ |
| You decide | Pick the cleanest privacy-safe lock screen behavior | |

**User's choice:** Biometric prompt only

### 3. Widget deep-links when locked

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Unlock first, then open the target tool | Preserves the widget deep-link destination while keeping the app protected | ✓ |
| Unlock to Home | Always open Home after unlocking, ignoring widget deep-links | |

**User's choice:** (Recommended) Unlock first, then open the target tool

### 4. Upfront verification when enabling lock

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Verify once before enabling + friendly notice if phone has no lock | Prevents accidentally locking out or enabling on a device with no PIN/biometric set | ✓ |
| Enable immediately without upfront check | Saves the setting right away | |

**User's choice:** (Recommended) Verify once before enabling + friendly notice if phone has no lock

---

## Privacy policy & store release

### 1. Privacy Policy hosting (`REL-02`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Serve on existing NestJS/Dokploy backend (/privacy) | Versioned in this repo, zero extra hosting needed, and linked from Settings | |
| External URL (already hosted / separate site) | Just configure the external URL in app constants | ✓ |
| You decide | Pick the simplest reliable hosting | |

**User's choice:** External URL (already hosted / separate site)

### 2. Store privacy disclosures (`REL-02`, `REL-03`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Full SDK audit + iOS/Android permissions + copy-paste store disclosure sheet | Configures PrivacyInfo.xcprivacy / NSFaceIDUsageDescription and prepares exact App Store & Play Console Data Safety answers | ✓ |
| Code permissions only | Just add PrivacyInfo.xcprivacy and NSFaceIDUsageDescription without the store-console answer sheet | |

**User's choice:** (Recommended) Full SDK audit + iOS/Android permissions + copy-paste store disclosure sheet

### 3. Store submission artifacts (`REL-03`..`REL-05`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Release builds + store listing copy + console runbook | Covers production release builds, Arabic store descriptions, reviewer notes, OAuth production checklist, and Play 12-tester steps | ✓ |
| Release builds only | Only handle code and binary release configuration | |

**User's choice:** (Recommended) Release builds + store listing copy + console runbook

### 4. Manual `.zip` import in Settings (`SET-06`)

| Option | Description | Selected |
|--------|-------------|----------|
| (Recommended) Also support importing the exported .zip in Settings | Gives users a full offline restore path using the same preview + mergeRecords() flow | ✓ |
| Export only | Restore is handled solely via Google Drive backup | |

**User's choice:** (Recommended) Also support importing the exported .zip in Settings

---

## Claude's Discretion

- Exact `drive.appdata` JSON file layout (single compressed snapshot vs per-device files), keeping records small and compressed.
- Exact lock-timing preset intervals and MMKV storage keys.
- Exact `expo-local-authentication`, `expo-background-task`, and zip library choices (subject to package legitimacy gate).

## Deferred Ideas

None — discussion stayed within phase scope.
