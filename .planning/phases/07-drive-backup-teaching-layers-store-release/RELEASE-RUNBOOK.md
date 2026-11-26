# Ro'i Release Runbook (REL-03, REL-04, REL-05)

Bundle ID / package: `com.increasinglabs.roi`. Version in `app/app.json`: `0.1.0`. Support: https://forms.gle/DGKYCQwtfdtGcnTH6

## 0. Owner order of operations

1. Publish `PRIVACY-POLICY.md` to `https://increasinglabs.com/app-privacy/roi/` (Arabic + English, public, no login).
2. Google Cloud OAuth consent screen to "In production" + client SHA-1s (STORE-DISCLOSURES.md section 6).
3. Set the production API URL and build both binaries (section 2).
4. Tag the version, then re-run the `app-store-review` scan (iOS release rule in AGENTS.md); fix anything blocking.
5. iOS: upload to TestFlight, test on a real device, submit for review (section 4).
6. Android: create the Closed testing track, recruit testers, run 14 days, then apply for production (section 5).
7. Confirm both listings are live (REL-05) and the store-installed Google Sign-In + Drive flow works (REL-04).

## 1. Pre-release findings from the `app-store-review` scan (run 2026-11-26, before tagging)

Fixed in this plan:
- Missing `PrivacyInfo.xcprivacy` in the app target -> `ios.privacyManifests` added (5.1.1 / ITMS-91053 risk).
- `UIBackgroundModes: audio` with no background playback (2.5.4) -> `enableBackgroundPlayback: false`.
- Android media-playback foreground service + `SYSTEM_ALERT_WINDOW` removed from release.

Open items for the owner (not blockers unless noted):
- **Blocking before submission, support link:** `SUPPORT_URLS.whatsapp = 'https://wa.me/increasinglabs'` (`app/constants/app.ts`). `wa.me` needs a phone number (`https://wa.me/<countrycode><number>`), so this link is broken. A broken support link can fail 1.5 / 2.1. Put the real number in, or point it at the support form.
- Rate/share links `https://promote.increasinglabs.com/l/roi`: confirm the redirect resolves to both store listings once live.
- **No in-app analytics switch.** Telemetry consent exists only in the dev spike screen; production collects nothing from Firebase. Policy and disclosures are written to be true either way. Decide: ship as-is (simplest) or add a Settings switch (`toggleTelemetryConsent`) before release.
- 4.8 Login Services: Google Sign-In is optional and only links Drive backup/suggestions, it is not the app's primary account (no accounts exist), so Sign in with Apple should not be required. Say so in review notes (section 3).
- 5.1.1(v) account deletion: no Ro'i account is created, so no in-app deletion is required. Suggestions (stored with Google ID + email) are removed on request via the support form; the privacy policy says so.
- Hard-coded OAuth client IDs in the bundle are public identifiers, not secrets. No API secrets are bundled.
- Android Play: `READ/WRITE_EXTERNAL_STORAGE` (maxSdk 32) come from libraries; no action unless Play flags them.

## 2. Build commands

Common: the release bundle throws if `EXPO_PUBLIC_API_BASE_URL` is missing or not `https://` (`app/constants/app.ts`). It is read from `app/.env.local` (gitignored). Set the production URL there before building. Bump `android.versionCode` and `ios.buildNumber` in `app/app.json` for every upload (stores reject duplicates; both are currently unset/1).

Clean gate (T-07-SC): `bun run test && bun run typecheck && cd app && bun run lint` (all green on 2026-11-26).

### Android `.aab`
```
cd app
npx expo prebuild --platform android --no-install        # regenerates android/ from app.json
sed -i '' 's/gradle-9.3.1-bin.zip/gradle-9.4.1-bin.zip/' android/gradle/wrapper/gradle-wrapper.properties   # repo rule: Gradle 9.4.1 only
bun run build:android:aab                                 # = cd android && NODE_ENV=production ./gradlew bundleRelease
```
Artifact: `app/android/app/build/outputs/bundle/release/app-release.aab`.
Signing: `app/android/gradle.properties` holds `MYAPP_RELEASE_STORE_FILE=../../key.jks` (= `app/key.jks`), `MYAPP_RELEASE_STORE_PASSWORD`, `MYAPP_RELEASE_KEY_ALIAS=key`, `MYAPP_RELEASE_KEY_PASSWORD`. Both `key.jks` and `android/` are gitignored. Back the keystore up somewhere safe: it is the Play **upload key** (with Play App Signing enabled, Google holds the app signing key and a lost upload key can be reset, but do not rely on it). Do not use `expo prebuild --clean` without first saving that `gradle.properties`.
Result of the build run in this plan: see "Build result" at the bottom.

### iOS archive
```
cd app
npx expo prebuild --platform ios --no-install
cd ios && pod install                                     # prebuild wipes ios/, so Pods must be reinstalled (Xcode 27.0 / 27A266a here)
xcodebuild -workspace rway.xcworkspace -scheme rway -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/rway.xcarchive archive
```
Then upload: open the archive in Xcode Organizer > Distribute App > App Store Connect, or export with an `ExportOptions.plist` (`method = app-store-connect`) and send the IPA with Transporter. Signing: team and distribution certificate/profile for `com.increasinglabs.roi` and the widget extension target (`com.increasinglabs.roi.ExpoWidgetsTarget`, App Group `group.com.increasinglabs.roi`) must both exist in the developer account. In Organizer, run "Generate Privacy Report" on the archive.
Not done in this plan (needs the owner's Apple signing identities and several minutes of native compile): the actual iOS archive. `xcodebuild -version` = Xcode 27.0; prebuild + manifests verified.

## 3. Arabic store listing copy and reviewer notes

### iOS (App Store Connect), Arabic primary
- **Name (<=30):** `روعي – كلمتك وهويتك وصلاتك` (26)
- **Subtitle (<=30):** `آيات وصلاة وشكر في مكان واحد` (28)
- **Keywords (<=100, comma separated, no spaces):** `صلاة,آيات,حفظ الآيات,كتاب مقدس,شكر,تشفع,مزمور,مسيحي,تأمل,إنجيل,أسماء الله,بركات,ذكر` (83 chars)
- **Promotional text (<=170):** `روعي بيفتكر بدالك: آية المراجعة النهاردة، واللي محتاج صلاتك، وسطر شكر الليلة. من غير ذنب ومن غير بحث في الملاحظات.`
- **Description:**
```
كلمتك، وهويتك، وصلاتك… في مكان واحد، وحد بيرعاك وإنت جواه.

روعي رفيقك الروحي اللي بيفتكر بدالك. بتفتحه فيقولك إيه المستحق النهاردة: آيات للمراجعة، ناس تصلّي لأجلهم، وسطر شكر للّيلة.

ليا أنا
آية الأسبوع والشهر، أسماء الله، البركات، والمفضلة. هويتك في المسيح قدامك كل يوم، وبتقدر تضيف آياتك الخاصة.

حفظ الآيات
حفظ بالتكرار المتباعد: التطبيق بيحدد إمتى تراجع كل آية، وتقدر تسمّع آيتك وتسجّل صوتك وتسمعه تاني.

تشفع
اكتب مين محتاج صلاتك وإيه طلبته، واتابع الصلوات اللي اتجاوبت. مفيش حد بيتنسي.

دفتر الشكر
سطر شكر واحد كل يوم، وتتجمع مع الوقت شهادة على أمانة ربنا.

ومعاها
• ويدجت للشاشة الرئيسية لكل أداة
• تذكيرات هادية تضبطها بنفسك
• قفل بالبصمة أو الوجه (اختياري)
• نسخة احتياطية اختيارية على جوجل درايف في فولدر مخفي، أو ملف مضغوط تصدّره بنفسك

خصوصيتك الأول: بياناتك الشخصية بتفضل على موبايلك. مفيش إعلانات ومفيش تتبع. مفيش حساب تعمله عشان تبدأ.
```
- **Support URL:** the support form. **Privacy Policy URL:** `https://increasinglabs.com/app-privacy/roi/`. Marketing URL optional.
- **Rules to respect:** no "free"/pricing words in name, subtitle, keywords, screenshots (2.3.7); no mention of Android in iPhone assets; no placeholder content.
- **Screenshots (iPhone 6.9" 1320x2868 required; 6.5" optional; `supportsTablet: false` so no iPad set):** 1 Home with the day's due items; 2 ليا أنا verse of the week; 3 حفظ الآيات review card; 4 تشفع list; 5 دفتر الشكر; 6 widgets on the home screen; 7 Settings > backup/lock (privacy). Use the forced-RTL UI, real Arabic content, no personal data, no status-bar clutter.
- **Age rating:** 4+ expected. **Category:** Lifestyle (or Reference); secondary Books.
- **App Review notes (English):**
```
Ro'i is an offline-first Arabic (RTL) spiritual companion app. No account or login is needed to use any feature, so no demo account is provided.
- Personal data (verses, prayers, gratitude lines, recordings) is stored locally on the device only.
- "Connect Google" in Settings is OPTIONAL. It requests only the non-sensitive Google Drive scope drive.appdata so the user can back up and restore into a hidden app-private folder in their own Drive. Nothing goes through our servers. Google Sign-In is not a primary account system (the app has no accounts), so Sign in with Apple is not applicable under 4.8. The same Google sign-in is used to submit optional content suggestions to our moderated catalogue.
- Face ID is used only for the optional App Lock (Settings > Security), off by default.
- Microphone is used only to record the user's own verse recitations for memorization practice, stored locally.
- The Bible search in "Add personal verse" sends only the typed query to api.biblesupersearch.com. A privacy policy link is in Settings.
- Background modes: fetch/processing are used for a best-effort daily Drive backup when the user connected Drive.
- Analytics/crash reporting (Firebase) are disabled by default and collect no personal content. No ads, no tracking, no IAP.
To exercise the app: finish onboarding, open any of the four tools from Home, add an item (e.g., a gratitude line), open Settings > Account to see the optional backup.
```
- **App Review notes (Arabic, add below English):** `روعي تطبيق عربي (من اليمين لليسار) للصلاة والحفظ والشكر. مفيش حساب مطلوب لأي ميزة. الربط بجوجل اختياري وبيطلب بس نطاق drive.appdata لنسخة احتياطية في فولدر مخفي داخل درايف المستخدم، ولا بيعدّي على سيرفراتنا. بصمة الوجه للقفل الاختياري بس. الميكروفون لتسجيل تسميع المستخدم محليًا. بحث الكتاب المقدس بيبعت كلمة البحث بس لـ api.biblesupersearch.com. مفيش إعلانات ولا تتبع ولا مشتريات.`

### Google Play (Arabic primary)
- **Title (<=30):** `روعي – كلمتك وهويتك وصلاتك`
- **Short description (<=80):** `كلمتك وهويتك وصلاتك في مكان واحد، وروعي بيفتكر بدالك.` (53)
- **Full description (<=4000):** reuse the iOS description above.
- **Graphics:** 512x512 icon, 1024x500 feature graphic, 2-8 phone screenshots (same set), 16:9 or 9:16.
- **Forms:** Data safety (STORE-DISCLOSURES.md section 5); Content rating (IARC questionnaire: religious content, no violence/sex/drugs/gambling, user suggestions moderated); Ads: No; Target audience 13+/all adults; App access: all features available without login; Government/financial/health declarations: none; Foreground service declarations: none (removed); Privacy policy URL.
- **App content > App access / reviewer notes:** same text as iOS review notes. Mention that Google Sign-In is optional and test credentials are not needed for core features; if the Play reviewers test Google, they can use any Google account (the consent screen is In production).

## 4. iOS submission steps (REL-03, REL-05)

1. Create the app record in App Store Connect (`com.increasinglabs.roi`, primary language Arabic).
2. Fill App Privacy from STORE-DISCLOSURES.md section 4 and the privacy policy URL; age rating; pricing; availability.
3. Upload the archive, wait for processing, test via TestFlight on a real device: onboarding, widgets, App Lock, Drive connect/restore, notification permission, microphone recording, offline launch.
4. Attach build, listing copy, screenshots, review notes; export compliance = standard encryption only.
5. After tagging the release, run the `app-store-review` skill once more and fix blockers (AGENTS.md rule).
6. Submit. Rejection handling: reply in the Resolution Center, do not resubmit blindly.

## 5. Google Play closed testing: 12 testers / 14 continuous days (REL-03, REL-05)

Applies to personal developer accounts created after 2023-11-13 (verify in Play Console: Dashboard > "Test your app" shows the requirement). Organization accounts are exempt.

1. Play Console > Create app (package `com.increasinglabs.roi`), complete the Dashboard setup tasks (store listing, Data safety, content rating, target audience, privacy policy, app access).
2. Enrol in **Play App Signing**, upload `app-release.aab` to **Testing > Closed testing** (a new "Alpha" track is fine). Add the Play-signing SHA-1 to the Google OAuth Android client (STORE-DISCLOSURES.md section 6) before testers install, or Google Sign-In fails with `DEVELOPER_ERROR`.
3. Create a tester list (Google Group email or individual Gmail addresses) with **15-20 people** so 1-3 dropouts never take the count below 12.
4. Share the **opt-in link**. Every tester must open it, press "Become a tester", then install from Play (the "web link" is the only way). They must stay opted in and keep the app installed.
5. Clock: the 14 days count continuously while at least 12 testers are opted in. If the number dips below 12, the clock effectively pauses/resets, so keep a buffer and re-recruit immediately.
6. Ask testers to open the app on several different days and use at least one tool; give them a feedback channel (WhatsApp group). Ship at least one update during the 14 days if feedback warrants it (shows active testing).
7. Day 14+: Play Console > Dashboard > "Apply for production". Answer the questionnaire (how you recruited testers, what feedback you got, what you changed). Review usually takes up to ~7 days.
8. Once granted: Production > Create release, promote the same or a newer `.aab` (higher `versionCode`), roll out (start with a staged percentage if you want). 
9. REL-04 check on the Play-installed build with a Google account that is not a listed test user: Connect Google > Drive scope consent shows no "unverified" screen > backup works > reinstall > restore preview.
10. REL-05 done when the Play listing and App Store listing are both public and installable.

## 6. Final owner sign-off (checkpoint)

Reply "approved" when all are true:
- [ ] Privacy Policy is live at `https://increasinglabs.com/app-privacy/roi/`
- [ ] OAuth consent screen is "In production" and verified on a store-installed build
- [ ] iOS archive uploaded and submitted; Android `.aab` is in Play Closed testing with 12+ testers and the 14-day clock running (production release can follow after day 14)
- [ ] Both store listings confirmed (or note which is still in review so the phase can be closed with a tracked follow-up)
- [ ] `wa.me` support link fixed (section 1)

## Build result
Android (2026-11-26, Gradle 9.4.1, `bun run build:android:aab`): **BUILD SUCCESSFUL in 12m 57s**. Artifact `app/android/app/build/outputs/bundle/release/app-release.aab` (86.5 MB), signed with the upload key (`jarsigner -verify`: jar verified). Upload-key SHA-1 for the OAuth Android client: `07:97:59:92:06:86:1E:74:64:D0:17:21:5E:9C:3A:B8:AC:FA:97:05`. Add the Play App Signing SHA-1 separately once the app exists in Play Console.
iOS: `xcodebuild -version` = Xcode 27.0 (27A266a); prebuild output verified (Info.plist `NSFaceIDUsageDescription`, `PrivacyInfo.xcprivacy`, background modes `fetch`+`processing`). The archive itself is an owner step (signing identities). Note `ios/Pods` was cleared by the prebuild; run `cd app/ios && pod install` before archiving.

## Post-first-upload reminder (owner request)

After the FIRST `.aab` upload to Play (v1 tag): copy the Play App Signing SHA-1 (Play Console > Test and release > App integrity > App signing) and create a second Google OAuth Android client (package `com.increasinglabs.roi`, name `Roi Android - Play signing`). Otherwise store builds fail sign-in with `DEVELOPER_ERROR` (code 10).
