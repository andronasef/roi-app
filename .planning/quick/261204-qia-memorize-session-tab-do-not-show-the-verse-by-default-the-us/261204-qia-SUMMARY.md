---
phase: quick-261204-qia
plan: 01
status: complete
commits: 1
plan_head_before: aa37c310c42be0521208e0a89032d0904d212464
plan_head_after: 66629a3
key-files:
  modified:
    - app/features/memorize/PracticeFlowScreen.tsx
---

# Quick 261204-qia: Hide verse on إخفاء تدريجي until a level is picked

`revealPercent` in `PracticeFlowScreen.tsx` is now `RevealPercent | null`, starting `null`. `resetPracticeForVerse` resets it, so each new verse and each reload starts hidden. While it is null, `revealPage` shows the reference plus the prompt "الآية هتظهر بعد اختيار نسبة الإخفاء" instead of the word list, and no chip is selected. The null check is strict, so إظهار الكل (0) shows the full verse.

## Commits
- 66629a3 feat(quick-261204-qia): hide verse on gradual-hide tab until a level is picked

## Verification
- tsc: pass. eslint on the file: pass.
- memorize tests: 15 pass.
- Full app suite: only the 3 known pre-existing failures (guards.test.ts x2, profile.test.ts x1).

## Deviations
None. The plan's single `&&` verify chain could not be run as one command in the worktree, so I ran its pieces separately.

## Human checks
On a simulator or emulator, open a review session and go to إخفاء تدريجي. Confirm no chip is highlighted, no verse words show, and the prompt is visible. Tap ٢٥٪, ٥٠٪ and إخفاء الكل and confirm the verse appears with that hiding. Tap إظهار الكل and confirm the full verse. Rate the card on فلاش كارد and return, and confirm the next verse is hidden again with no chip selected.
