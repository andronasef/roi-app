---
phase: 07-drive-backup-teaching-layers-store-release
plan: 04
subsystem: security
tags: [biometric-lock, expo-local-authentication, mmkv, settings, rtl]

requires:
  - phase: 07-02
    provides: MMKV STORAGE_KEYS (LOCK_ENABLED, LOCK_TIMEOUT_SEC, LAST_BACKGROUND_AT)
provides:
  - Biometric / device-passcode lock engine (`app-lock.ts`)
  - `AppLockGate` overlay preserving Expo Router deep links (`AppLockGate.tsx`)
  - `SecuritySettings` screen and `/settings/security` route
affects: [07-06]

tech-stack:
  added: []
  patterns:
    - "AppState 'background'-only timestamping with isAuthenticatingRef guard to avoid iOS Face ID re-lock loops"
    - "Upfront LocalAuthentication.authenticateAsync check before enabling lock in Settings"

key-files:
  created:
    - app/features/security/app-lock.ts
    - app/features/security/AppLockGate.tsx
    - app/features/security/SecuritySettings.tsx
    - app/app/settings/security.tsx
    - app/features/security/__tests__/app-lock.test.ts
  modified:
    - app/features/profile/ui-copy.ts

key-decisions:
  - "Added `appLockBody` and `biometricNotEnrolledError` to `app/features/profile/ui-copy.ts` so male/female Egyptian Arabic copy resolves through the shared `uiCopy` helper."

requirements-completed: [SET-05]

duration: 2min
completed: 2026-11-26
---

# Phase 07 Plan 04: Biometric App Lock Summary

**Opt-in Face ID / Touch ID / device-passcode lock engine, `AppLockGate` deep-link-safe gate, and `/settings/security` screen with `فوراً` / `بعد دقيقة` / `بعد ٥ دقائق` timing presets.**

## Performance

- **Duration:** 2 min
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- Implemented `app/features/security/app-lock.ts` with MMKV persistence (`LOCK_ENABLED`, `LOCK_TIMEOUT_SEC`, `LAST_BACKGROUND_AT`), `LOCK_TIMEOUT_OPTIONS`, `shouldLockOnForeground`, and `verifyBiometricOrPasscode` using `expo-local-authentication` (`disableDeviceFallback: false`).
- Implemented `app/features/security/AppLockGate.tsx` rendering children underneath so incoming widget deep links continue resolving while locked, tracking strictly `AppState === 'background'` with an `isAuthenticatingRef` guard to prevent iOS Face ID `inactive -> active` re-lock loops.
- Implemented `app/features/security/SecuritySettings.tsx` and `app/app/settings/security.tsx` with a default-OFF `ThemedSwitch`, upfront biometric verification on enable, inline `text-destructive` notice when no biometric/PIN is enrolled, and 3 timing preset chips.

## Task Commits

1. **Task 1: Create app-lock MMKV/LocalAuthentication engine and AppLockGate** — `5518841` (feat)
2. **Task 2: Build SecuritySettings screen and /settings/security route** — `261fb34` (feat)

## Files Created/Modified

- `app/features/security/app-lock.ts` — Lock settings, timeout evaluation, and `verifyBiometricOrPasscode`.
- `app/features/security/AppLockGate.tsx` — Calm warm-paper lock overlay preserving child navigation/deep links.
- `app/features/security/SecuritySettings.tsx` — Settings sub-page for lock toggle and timing chips.
- `app/app/settings/security.tsx` — Expo Router `/settings/security` route.
- `app/features/security/__tests__/app-lock.test.ts` — 6 unit tests for defaults, MMKV persistence, timeout math, and `LocalAuthentication` behavior.
- `app/features/profile/ui-copy.ts` — Added `appLockBody` and `biometricNotEnrolledError` gendered copy entries.

## Decisions Made

- Added `appLockBody` and `biometricNotEnrolledError` to `UI_COPY` (`app/features/profile/ui-copy.ts`) rather than duplicating inline gender ternary logic in security components.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical Functionality] Added gender-aware lock copy keys to `ui-copy.ts`**
- **Found during:** Task 1 (`AppLockGate.tsx`) & Task 2 (`SecuritySettings.tsx`)
- **Issue:** Plan referenced `uiCopy(key, profile.gender)` for the lock gate body and not-enrolled error notice, which were not yet in `UI_COPY`.
- **Fix:** Added `appLockBody` and `biometricNotEnrolledError` to `app/features/profile/ui-copy.ts`.
- **Files modified:** `app/features/profile/ui-copy.ts`
- **Verification:** `app/features/profile/__tests__/profile.test.ts` (4/4 tests passed).
- **Committed in:** `5518841`

## Verification Results

- `bun run typecheck` — passed (`tsc -p tsconfig.json`, `admin/tsconfig.json`, `app/tsconfig.json`).
- `bun run test -- app/features/security/__tests__/app-lock.test.ts app/__tests__/guards.test.ts app/features/profile/__tests__/profile.test.ts` — 3 test files passed, 20 tests passed (`app-lock.test.ts`: 6/6, `guards.test.ts`: 10/10, `profile.test.ts`: 4/4).

## Next Phase Readiness

- `AppLockGate` and `/settings/security` are ready to be wired into `app/app/_layout.tsx` and `app/features/settings/SettingsScreen.tsx` in Plan `07-06`.

---
*Phase: 07-drive-backup-teaching-layers-store-release*
*Completed: 2026-11-26*
