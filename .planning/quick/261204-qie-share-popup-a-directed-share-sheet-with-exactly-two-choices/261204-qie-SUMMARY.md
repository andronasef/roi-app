---
phase: quick
plan: 261204-qie
subsystem: share-prompt
status: complete
tags: [share, prompt, settings, analytics]
completed: 2026-12-05
commits: 3
plan_head_before: 44ab3be
plan_head_after: e9dd1175b7a19c1e7064d22c87074bd336834e47
key-files:
  created:
    - app/features/share-prompt/rule.ts
    - app/features/share-prompt/state.ts
    - app/features/share-prompt/share.ts
    - app/features/share-prompt/SharePromptCard.tsx
    - app/features/share-prompt/SharePromptHost.tsx
    - app/features/share-prompt/__tests__/share-prompt.test.ts
    - app/app/(dev)/share-prompt.tsx
  modified:
    - app/app/_layout.tsx
    - app/features/security/AppLockGate.tsx
    - app/services/storage.ts
    - app/constants/telemetry.ts
    - app/features/settings/SettingsScreen.tsx
    - app/features/settings/support.ts
    - app/features/settings/__tests__/settings.test.ts
    - app/features/profile/ui-copy.ts
    - app/locales/ar.json
    - app/app.json
---

# Quick 261204-qie: Directed share card Summary

Directed share card (title, body, WhatsApp story / social / friends-message buttons, plus بعدين and لا شكراً when automatic) shown by a root-level host after 15 meaningful actions and on demand from the Settings share row, in the owner's final male/female copy with the platform store link.

## What was built

- `rule.ts`: pure `shouldSharePromptFor` (15 first, +10 after بعدين, +30 after a plain close, never after completed/no-thanks, blocked by three session flags), session flags, dev force-show (no-op unless `DEV_TOOLS_ENABLED`).
- `state.ts`: `countMeaningfulActions(db)` (live prayer events + review events + gratitude lines, derived from the DB, no new instrumentation), prompt-state read/record helpers over device-local MMKV keys (not Drive-synced).
- `share.ts`: `getStoreLink` (reuses `resolvePlatformStoreUrl`), `buildShareText`, `buildStoryShare`, `buildSocialShare` (iOS adds the `url` item), `buildWhatsAppShareUrl` (`https://wa.me/?text=`), `runShare` (story/social via the OS sheet, message via `openSupportUrl`). `ponytail:` comment on the story call names the ceiling (no public WhatsApp Status deep link).
- `SharePromptCard.tsx`: built on the shared `ui/dialog`; hides while the OS sheet is up and reappears if the user backs out; thank-you phase closes itself after 1.8 s; manual mode omits بعدين/لا شكراً.
- `SharePromptHost.tsx`: mounted through a new `unlockedOverlay` slot on `AppLockGate` (never mounted while locked); evaluates on Home after 1.2 s; sets the What's-new session flag itself by observing the `/whats-new` pathname.
- `support.ts`: `requestAppReview` marks the store-review session flag; iOS `resolvePlatformStoreUrl` returns `ios.appStoreUrl` (App Store id6839772282) before the rate-link fallback; `buildShareMessage` removed.
- Settings share row opens the card in manual mode (only a successful share writes state: completed).
- Four payload-free allowlisted events: `share_prompt_shown|shared|later|no_thanks`.
- Dev route `roi://share-prompt`: readout, force-show, arm host, reset state.

## Session-suppression API (for sibling 261204-qig)

All exported from `app/features/share-prompt/rule.ts`:

- `markWhatsNewShown(): void` sets the What's-new session flag (`whatsNewThisSession`).
- `markStoreReviewPrompted(): void`, `markPromptedThisSession(): void`.
- `getSharePromptSession(): SharePromptSession`, `resetSharePromptSession(): void`, `isWhatsNewPath(pathname)`, `WHATS_NEW_PATHNAME = '/whats-new'`.

qig needs no call: `SharePromptHost` already calls `markWhatsNewShown()` whenever the pathname is `/whats-new`. If qig shows What's new without that route, call `markWhatsNewShown()` from `features/share-prompt/rule` (leaf module, safe to import anywhere).

## Verification

- `bun run test`: 440 passed, 3 failed. The 3 failures are the pre-existing ones (2 in `app/__tests__/guards.test.ts`: SpotlightTour physical-direction class and GoogleLogoIcon hex colours; 1 in `profile.test.ts`: `onboarding3Helper`). No new failures. The share-prompt and settings suites (25 tests together) pass.
- `bunx tsc -p app/tsconfig.json --noEmit`: exit 0.
- ESLint `--max-warnings 0` on all new/changed source files (share-prompt, SettingsScreen.tsx, support.ts, dev route): clean. The test files keep the repo's existing `import/first` warnings from `vi.mock` ordering (not linted per the plan).

## Deviations from Plan

None of substance. Notes:

- The counter is synchronous (better-sqlite3 / expo-sqlite sync drivers), so the host does not `await` it.
- The plan's ledger step (per-plan HEAD file in the git dir) was skipped because the worktree sandbox refused the compound git command; `plan_head_before` is the known base `44ab3be`, `commits` is the 3 task commits.
- `SharePromptCard` takes optional `onLater` / `onNoThanks` props (host persists the choice and closes the card), so the X-close path is the only one that reaches `recordClosed`.

## Known Stubs

None.

## Human checks

On ONE dev build (`npx expo run:ios` or `run:android` from `app/`, single target, no clean):

1. Open `roi://share-prompt`, "Show card now": RTL card inside safe areas with title, body, three buttons, بعدين, لا شكراً, nothing else. Switch profile gender in Settings and reopen: title/body/buttons/thank-you switch to the female forms; بعدين / لا شكراً unchanged.
2. Story button: card hides, OS sheet fully visible and tappable (iOS especially), message ends with the store link (App Store URL on iOS); check whether WhatsApp offers «حالتي»; back out of the sheet and the card returns; share through WhatsApp/Facebook, thank-you shows then closes by itself.
3. Social button: same sheet; on iOS Facebook receives the link.
4. Message button: WhatsApp contact picker opens with the message (wa.me web page if WhatsApp is absent).
5. "Reset prompt state", then "Arm host", go Home: card appears about 1.2 s after Home settles and not again in the same session.
6. بعدين and لا شكراً close the card and it does not return this session.
7. Settings share row: same card in manual mode, no بعدين/لا شكراً; closing changes nothing; a successful share there also stops the auto prompt.
8. With app lock on, background then foreground: the lock screen is never covered by the card.
9. Once qig lands: open What's new then return to Home; the card does not appear in that session.

## Self-Check: PASSED

- All created files exist; commits a7f91e0, e549eab, e9dd117 are on the branch.
