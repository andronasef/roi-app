# Android device QA: quick-batch 261204-qi7

- Build: main @ 0dd27de, `npx expo run:android --device Pixel_9 --no-bundler` (Debug, single ABI, no clean). App: `com.increasinglabs.roi.dev`.
- Device: Pixel_9 emulator (emulator-5554, API 37). Driven through the T3 agent-device CLI only; adb was used for logs and the audio-state check.
- Env fix: prebuild rewrote the gitignored `app/android/gradle/wrapper/gradle-wrapper.properties` to 9.3.1, so I set it back to 9.4.1. No app code was changed.
- Seed data (through the UI): onboarding as أندرو / ولد; 8 prayers (صلاة رقم ١-٨) with ٥ and ٦ pinned; verses متى ١١: ٢٨ and مزمور ٢٣ (the second was deleted later); short mic recordings (the emulator mic works).
- Logs: no FATAL EXCEPTION, no ReactNativeJS errors, no red boxes. Metro showed only InteractionManager deprecation warnings.
- Screenshots: `.planning/quick-batches/261204-qi7/qa/`.

## Results

| item | check | pass/fail/blocked | note | screenshot path |
|---|---|---|---|---|
| qic | Fresh install after onboarding: no dot on the edit button | pass | Onboarding marks every tool as seen | qa/qic-01-fresh-home.png |
| qic | Upgrade (seen key removed): dot appears on the pencil | pass | Simulated by deleting `pref.home_tools_seen` and relaunching | qa/qic-02-home-dot.png |
| qic | Editor notice lists the new tools | pass | «أدوات جديدة: بركة اليوم، اسم الله اليوم، هصلي لمين النهارده» | qa/qic-03-editor-notice.png |
| qic | «جديد» badges on the 3 new tiles, no overlap with hide or resize (RTL) | pass | Badge sits top-left; hide is top-right, resize bottom-right | qa/qic-04-editor-badges.png |
| qic | «جديد» shown in the add sheet for a hidden new tool | pass | | qa/qic-05-add-sheet-badge.png |
| qic | Dot clears after leaving the editor and stays cleared after relaunch | pass | 0 badges after relaunch | qa/qic-06-after-cancel.png, qa/qic-07-editor-after-relaunch.png |
| qic | Badge at 1x1 tile size | not tested | | |
| qib | 3 new tiles render on Home | pass | | qa/qib-01-home-tiles-fresh.png |
| qib | هصلي لمين النهارده lists pinned prayers first, then the rest | pass | ٦ and ٥ (pinned), then ١، ٢، ٣ | qa/qib-02-praytoday-tile.png |
| qib | After «صليت», the prayer moves to the end | pass (note) | At the default 4x3 size, the prayed item (with its check mark) drops out of view | qa/qib-03-praytoday-after-prayed.png |
| qib | بركة اليوم tile opens ليا أنا on البركات with the same item and no tour | pass | | qa/qib-06-blessing-opens.png |
| qib | اسم الله اليوم tile opens ليا أنا on أسماء الله with the same item and no tour | pass | | qa/qib-07-name-opens.png |
| qib | Hide a tile and re-add it from the add sheet | pass | | qa/qic-05-add-sheet-badge.png |
| qib | Tiles in dark mode | pass | | qa/qib-05-tiles-dark.png |
| qib | Drag and resize; migration from an old saved layout | not tested | Only the fresh-install layout was checked | |
| qia | Gradual-hide tab starts with no chip selected and the verse hidden | pass | Shows «الآية هتظهر بعد اختيار نسبة الإخفاء» | qa/qia-01-initial-hidden.png |
| qia | ٢٥٪ / ٥٠٪ / إخفاء الكل / إظهار الكل | pass | | qa/qia-02-25.png, qa/qia-02-50.png, qa/qia-02-all.png, qa/qia-02-show.png |
| qia | Next verse after rating starts hidden again | pass | | qa/qia-03-next-verse-hidden.png |
| qi8 | No play button without a recording; button appears after recording | pass | | qa/qi8-01-list-no-recording.png, qa/qi8-02-play-button-appears.png |
| qi8 | Play, pause, resume; a finished clip replays from the start | pass | | qa/qi8-03-playing.png |
| qi8 | Plays the newest recording | pass | | |
| qi8 | Only one card plays at a time | pass | | qa/qi8-04-only-B-playing.png |
| qi8 | Audio stops on card tap, headphones, back to Home, and deleting the verse | pass | Checked with dumpsys audio | |
| qi8 | Play button doesn't open practice; RTL and dark mode | pass | | qa/qi8-05-card-dark.png |
| qid | Daily picks: pinned prayers first, then 5 others | pass (data side) | Checked through the prayToday tile, which uses the same `dailyPrayerPicks` | qa/qib-02-praytoday-tile.png |
| qid | Launcher widget: pinned first, badge drops after «صليت», tall widget shows more than 5 rows | blocked | Not placed on the launcher within the time box | |
| qie | Auto card copy (male): title, body, 3 buttons, بعدين, لا شكراً | pass (nit) | An almost invisible X close button from `ui/dialog.tsx` also shows | qa/qie-01-card-male.png |
| qie | Story and Social open the share sheet with the text and Play link | pass | The preview lines in the system sheet are LTR-aligned (OS chooser) | qa/qie-02-story-sheet.png, qa/qie-04-social-sheet.png |
| qie | Backing out of the share sheet brings the card back | **fail** | The card doesn't return, and the host records `completed: true`, so the auto prompt never shows again (state read through the debugger) | qa/qie-03-card-returns.png, qa/qie-05-dev-after-social-backout.png, qa/qie-07-home-after-backout.png |
| qie | Message button opens wa.me | pass | WhatsApp isn't installed, so Chrome opened wa.me | qa/qie-10-message-wame.png |
| qie | WhatsApp «حالتي» flow | blocked | WhatsApp isn't installed on the emulator | |
| qie | Armed host shows the card on Home after about 1.2s | pass | | qa/qie-06-host-card-home.png |
| qie | بعدين closes the card (`later: true`) and the card doesn't return this session | pass | | qa/qie-08-later-no-return.png |
| qie | لا شكراً closes the card | pass | | |
| qie | Settings «شارك التطبيق» opens manual mode with only the 3 channels | pass | | qa/qie-09-settings-manual.png |
| qie | Female copy | not tested | | |
| qif | Appearance screen: «لون التطبيق», حسب الجهاز / فاتح / غامق, 5 seeds plus custom | pass | | qa/qif-01-appearance-light.png, qa/qif-02-blue-light.png |
| qif | System mode follows a device dark/light flip without a restart | pass | | qa/qif-03-system-dark-blue.png |
| qif | Forced dark, kill and relaunch: the first frame is dark | **fail** | The first frame is the light cream background, then a warm dark screen, then the themed dark UI. May be partly the dev-client loader, so re-check on a release build | qa/qif-04-relaunch-dark-early.png, qa/qif-05-home-dark.png |
| qif | Home and Editor in dark with the blue seed | pass | | qa/qif-05-home-dark.png, qa/qif-06-editor-dark.png |
| qif | Custom picker: preview button matches the real button; dialog is lighter than the page | pass (nit) | The dialog X is almost invisible (same `ui/dialog.tsx` nit) | qa/qif-08-custom-picker-dark.png |
| qif | Hiding a tile in the editor | observation | Leaves an empty gap until save (free-placement grid; may be intended) | qa/qif-07-editor-hidden-gap-dark.png |
| qif | Extreme custom colours (bright yellow, near-black), widget colours, splash logo, push/pop flash | not tested | | |

## Bugs

1. **Backing out of the Android share sheet counts as shared** (qie, fail).
   - In `app/features/share-prompt/share.ts`, `runSheet` maps anything other than `Share.dismissedAction` to `'shared'`.
   - On Android, RN `Share.share` resolves `sharedAction` as soon as the chooser opens and never reports a dismissal.
   - `SharePromptCard` then moves to the thanks phase, which auto-closes behind the chooser, and `SharePromptHost.onShared` calls `recordCompleted()`. The card doesn't come back, and the auto prompt is suppressed for good.
   - Likely fix area: `share.ts` and `SharePromptCard.tsx`. Don't treat an Android `sharedAction` as completed, or only count it when the app went to the background.
2. **Forced dark: the first frame on a cold start is light** (qif, fail).
   - The native window or root background is light cream before JS applies the theme.
   - Prebuild warned: "userInterfaceStyle: Install expo-system-ui in your project to enable this feature."
   - Suspected files: `app/app.json` (expo-system-ui is missing, and the splash/background colour has no dark variant) and the root layout background.
   - Re-check on a release build, because the dev-client loader also shows here.
3. **Nit: the dialog close X is almost invisible** on the share card and the colour picker. Suspected file: `app/components/ui/dialog.tsx` (X icon colour).
4. **Nit: «صليت» on هصلي لمين النهارده.** At the default tile size, the prayed item moves to the end and out of view, so the user loses the check-mark feedback. Suspected file: the prayToday tile in `app/features/home/`.

## Pre-existing (not from this batch)

- تشفع «صلوات النهاردة» shows only pinned prayers when any are pinned (`app/features/intercession/models.ts`). The widget and tile show pinned plus 5, so the counts differ.
- The آية اليوم tile shows a raw `---` with both the male and female text (content or personalization).
- The "✓" glyph renders like ٧ in the Home tile status lines.
