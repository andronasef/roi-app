# Ro'i Store Disclosures (REL-02, REL-04)

Audited 2026-11-26 against `app/package.json`, `app/app.json`, the regenerated native projects, and the code paths that touch the network.
Answers below are conservative: where the shipped code collects nothing but an SDK could, the SDK is still declared.

## 1. Network egress inventory (what every answer is based on)

| # | Destination | Trigger | Data sent | Personal? |
|---|---|---|---|---|
| 1 | Ro'i backend (`EXPO_PUBLIC_API_BASE_URL`, https enforced in release, `app/constants/app.ts`) | content download / delta sync | last `contentVersion` only, plus normal request metadata (IP) | No |
| 2 | Ro'i backend `submitSuggestion` | user taps "suggest" | Google ID token (verified server side), suggestion title/text/ref. Backend stores `googleSub` + `email` + text (`backend/src/suggestions/suggestions.service.ts`) | Yes (email, Google ID, user text), user-initiated, optional |
| 3 | `www.googleapis.com` Drive v3, scope `drive.appdata` only (`app/features/google/auth.ts`, `sync/drive-client.ts`) | user connected Drive | gzipped backup + `.m4a` recordings into the user's own hidden app folder | Goes to user's own Google account, not to us |
| 4 | Google Sign-In (`@react-native-google-signin/google-signin` 17.0.0) | user taps connect | OAuth with Google; no `offlineAccess`, no `serverAuthCode` (asserted in `auth.test.ts`) | Google account |
| 5 | `api.biblesupersearch.com` (`features/leyaana/bible-search.ts`) | user searches while adding a personal verse | typed query only | Typed text, no identifier |
| 6 | Firebase Analytics + Crashlytics (`@react-native-firebase/*` 27.1.1) | only after `setTelemetryConsent(true)` | closed event list (`app/constants/telemetry.ts`), scrubbed error codes, Firebase installation ID | Off by default; no production switch ships today (spike screen only) |

Not present: ads, IDFA/GAID, ATT, attribution/advertising SDKs, location, contacts, photos, camera, background location, account system of our own.
`firebase.json`: auto-collection off for Analytics and Crashlytics, ad-ID collection off, ad personalization off, auto screen reporting off. `withoutAdIdSupport: true` for the iOS Analytics plugin.

## 2. iOS native audit (T-07-13)

Verified after `expo prebuild --platform ios` (regenerated this session):

- `NSFaceIDUsageDescription` present in `app/ios/rway/Info.plist`: "يستخدم روعي بصمة الوجه لحماية بياناتك وخصوصيتك" (specific, Arabic app).
- `NSMicrophoneUsageDescription` present and specific.
- `ITSAppUsesNonExemptEncryption = false` (HTTPS only; revisit if custom crypto is added).
- Tracking: no `NSUserTrackingUsageDescription`, no ATT call.
- **Finding fixed:** the generated app target had NO `PrivacyInfo.xcprivacy` (the path in the plan did not exist; Expo only emits it when `ios.privacyManifests` is set). Added `ios.privacyManifests` to `app/app.json`; prebuild now produces `app/ios/rway/PrivacyInfo.xcprivacy` (valid plist, in the Xcode project, 4 references):
  - `NSPrivacyTracking` = false, `NSPrivacyTrackingDomains` = [], `NSPrivacyCollectedDataTypes` = [] (SDK manifests from Firebase/Google cover their own collection)
  - FileTimestamp `C617.1`, `3B52.1`
  - UserDefaults `CA92.1`
  - SystemBootTime `35F9.1`
  - DiskSpace `E174.1`
  (DiskSpace is an addition to the three categories the plan listed; expo-file-system/ MMKV-style storage checks need it.)
- **Finding fixed:** `UIBackgroundModes` contained `audio` (added by `expo-audio` default `enableBackgroundPlayback: true`) although the app never plays audio in the background (only foreground recitation playback, `features/memorize/audio.ts`). That is a Guideline 2.5.4 rejection risk. Set `enableBackgroundPlayback: false`; remaining modes are `fetch` + `processing` (daily Drive sync via `expo-background-task`, legitimate).
- Required reason APIs in third-party pods ship their own manifests; run Xcode "Product > Archive > Generate Privacy Report" once to confirm the aggregate report has no warnings.
- `NSSupportsLiveActivities = true` comes from `expo-widgets`; no Live Activity is started. Harmless, but leave an eye on it if App Review asks.

## 3. Android native audit

Verified after `expo prebuild --platform android`:
- Permissions in the main manifest: `INTERNET`, `RECORD_AUDIO`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, `VIBRATE`, `MODIFY_AUDIO_SETTINGS`, `READ/WRITE_EXTERNAL_STORAGE` (maxSdk 32). Notifications permission is added by `expo-notifications` at merge.
- **Finding fixed:** `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_MEDIA_PLAYBACK` and the audio-controls service were declared (expo-audio default). With no background playback that would force a pointless Play Console foreground-service declaration. Removed by `enableBackgroundPlayback: false`.
- **Finding fixed:** `SYSTEM_ALERT_WINDOW` (dev overlay) removed from release via `android.blockedPermissions`.
- `allowBackup: false` (the app has its own Drive backup; avoids Android auto-backup copying private data).
- Play Console foreground-service declaration: none needed. Exact alarms: none. Background location: none.

## 4. App Store Connect > App Privacy answers

Privacy Policy URL: `https://increasinglabs.com/app-privacy/roi/`. "Do you or your third-party partners collect data from this app?" -> **Yes**.

| Data type (Apple) | Collected? | Linked to user | Used for tracking | Purposes | Notes |
|---|---|---|---|---|---|
| Contact Info > Email Address | Yes (only if user submits a suggestion) | Yes | No | App Functionality | Backend stores Google email with suggestion |
| User Content > Other User Content | Yes (suggestion text only) | Yes | No | App Functionality | Personal prayers/verses/gratitude stay on device or in the user's own Drive: not collected |
| Identifiers > User ID | Yes (Google account ID with suggestion) | Yes | No | App Functionality | |
| Search History | Yes (Bible search query sent to third party) | No | No | App Functionality | |
| Diagnostics > Crash Data | Yes (only if user opts in) | No | No | App Functionality / Analytics | Crashlytics, scrubbed codes |
| Usage Data > Product Interaction | Yes (only if user opts in) | No | No | Analytics | Closed generic event list |
| Identifiers > Device ID | Yes (only if user opts in) | No | No | Analytics | Firebase installation ID. IDFA is not collected |

Everything else (Health, Financial, Location, Contacts, Photos, Audio recordings, Browsing history, Purchases, Sensitive Info): **Not collected**. Recitation recordings and journal-style content never reach our servers; Drive backups go to the user's own Google account.
"Tracking": **No** (ATT not needed).
If you decide to drop the unshipped analytics opt-in entirely, delete the three telemetry rows; keep the rest.

Age rating questionnaire: no objectionable content, no user-to-user social features (suggestions are moderated one-way submissions, not a social feed), no web access beyond a policy link. Expect 4+.
Export compliance: "uses only standard encryption (HTTPS)", exempt; already `ITSAppUsesNonExemptEncryption=false`.
Review notes: see RELEASE-RUNBOOK.md section 3.

## 5. Google Play > Data safety answers

"Does your app collect or share any of the required user data types?" -> **Yes**.
Data encrypted in transit: **Yes** (HTTPS only). Users can request data deletion: **Yes** (contact form; policy explains). No account creation in the app, so no account-deletion URL is required; the Drive backup is removed from the user's own Google account.

| Category > Type | Collected | Shared | Optional | Purpose |
|---|---|---|---|---|
| Personal info > Email address | Yes | No | Yes (only on suggestion) | App functionality |
| Personal info > User IDs | Yes (Google account ID) | No | Yes | App functionality |
| App activity > Other user-generated content | Yes (suggestion text) | No | Yes | App functionality |
| App activity > In-app search history | Yes (Bible search query) | **Yes**, to Bible Super Search | Yes | App functionality |
| App info and performance > Crash logs | Yes | No | Yes (opt-in) | Analytics |
| App info and performance > Diagnostics | Yes | No | Yes (opt-in) | Analytics |
| App activity > App interactions | Yes | No | Yes (opt-in) | Analytics |
| Device or other IDs | Yes (Firebase installation ID) | No | Yes (opt-in) | Analytics |

Not collected: Location, Financial, Health, Messages, Photos/videos, Audio files, Files and docs, Contacts, Calendar, Web browsing.
Judgment calls (state in your own words if Play asks):
- Drive backup: data moves from the device to the user's own Drive at the user's request; declared as not collected by us.
- Bible search: Play allows excluding user-initiated transfers with a reasonable expectation, but we declare it as shared to match the privacy policy literally. If you prefer the exemption, remove that row.
- Ads: **No ads**. Target audience: 13+ / general. Content rating (IARC): religion-themed reference app, no violence/sex/gambling. Government/news/health/financial declarations: none.

## 6. Google Cloud OAuth consent screen "In production" checklist (REL-04)

Project owning client IDs `23662840492-...` (web `...h4j3v57k...`, iOS `...laqcbt3h...`, see `app/constants/app.ts`).

1. Google Auth Platform > Audience: **User type External**, **Publishing status: In production** (not Testing, otherwise refresh tokens/consent expire after 7 days). Because only non-sensitive scopes are requested, no Google verification review is required, but the branding fields must be filled.
2. Branding: app name "Ro'i / روعي", user-support email, app logo (120x120), **Application home page** and **Privacy policy link** = `https://increasinglabs.com/app-privacy/roi/` (must be live and public), authorized domain `increasinglabs.com` (verified in Search Console).
3. Data Access (scopes): only `openid`, `email`, `profile` and **`https://www.googleapis.com/auth/drive.appdata`** (listed as non-sensitive). Remove any other scope, especially `drive` / `drive.file`.
4. Clients:
   - Android OAuth client for package `com.increasinglabs.roi` with **two** SHA-1 entries: the upload keystore (`app/key.jks`, alias `key`: `keytool -list -v -keystore app/key.jks -alias key`, enter the store password at the prompt) and the **Play App Signing** SHA-1 from Play Console > Setup > App signing. Missing the Play signing SHA-1 is the classic "works locally, `DEVELOPER_ERROR` on the store build".
   - iOS client with bundle ID `com.increasinglabs.roi` (its reversed ID is already the `iosUrlScheme` in `app.json`).
   - Web client = `webClientId` (used only to obtain an ID token; no secret in the app).
5. Verify on a **store-installed build** (Play internal/closed test install, TestFlight build) on a Google account that is NOT a listed test user: sign in, accept only the "App data" Drive permission, run sync, reinstall, restore from preview. Also confirm the consent screen shows no "unverified app" warning.
6. Record the date and screenshots of the consent screen in the release notes.

## 7. Verification evidence (this plan)

- `bun run test`: 63 files, 408 tests passed. `bun run typecheck`: clean. `cd app && bun run lint` (`--max-warnings 0`): clean.
- Native projects regenerated with `expo prebuild` (iOS and Android) using the committed `app.json`.
- Android release bundle: see `RELEASE-RUNBOOK.md` section 2 for the result and artifact path.
