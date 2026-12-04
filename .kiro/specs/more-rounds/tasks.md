# Implementation Plan: More rounds (Spec 5)

Written after the build to document two brief-driven passes; every task below was already done when this file was written, so all are ticked.

## Overview

Language: TypeScript (Vite, Vitest, fast-check, Three.js). The work came from two local briefs, `handovers/18-More-Rounds-Brief.md` (tasks 1 to 6) and `handovers/19-Main-Menu-Button-Brief.md` (tasks 7 to 10), with fixes from the final review, `handovers/20-Final-Review-Fixes.md` (tasks 11 and 12). Each task names the commits that carried it out. The Dev_Log entries "More rounds, levels part only", "More rounds, ending, moments and check", "Menu button, confirm card and saved progress" and "Final review fixes" in `docs/kiro-development.md` record how each pass went.

Rules that applied to every task:

- **Commit**: `npm test` and `npx tsc --noEmit` passed before each commit. No secrets, nothing under `handovers/` or `docs/reference/`.
- **Frozen logic**: no change to the evaluator grammar.
- **Tests**: unit and property tests are required; tests live only under `tests/`; property tests run at least 100 iterations.
- **Import boundary**: `src/evaluator/`, `src/level/` and `src/state/progress.ts` stay pure.
- **Copy in data**: player-facing text in `levels/*.json` or `src/auditor/uiCopy.ts`.
- **Reduced motion**: every new animation shows its end state when reduced motion is on.

## Tasks

### Section 1: More rounds (handover 18)

- [x] 1. Renumber the Level files to the eight-level order
  - `git mv` The Long Table to `level-4.json`, The Loop to `level-5.json` and Cell 13 to `level-8.json`; update each `id`; rename `level5.test.ts` to `level8.test.ts`.
  - Commit `568e33f`.
  - _Requirements: 1.1, 1.2_

- [x] 2. Add Level 3 The Chain, Level 6 The Tower and Level 7 The Séance
  - Level files with `guide` blocks and Stored_Solutions; `reachedRoom` for the hop-by-hop walk; wishes for Guests in formula-goal Rooms.
  - Unit tests `level3.test.ts`, `level6.test.ts`, `level7.test.ts`; property tests `chain-hop-by-hop`, `tower-totals`, `seance-answers` (Properties 1 to 3).
  - Commit `f5dd84b`.
  - _Requirements: 1.5, 2.1 to 2.5, 3.1 to 3.4, 4.1 to 4.4_

- [x] 3. Debug query `level=1` to `8` and "Level N of 8"
  - `tests/unit/state/eightLevels.test.ts` opens every Level by URL and checks its name, its goal bar and its solved start.
  - Commit `5a7557c`.
  - _Requirements: 1.3, 1.4_

- [x] 4. Ending: Play again, the total out of 24, Free play on the title card
  - Flow event `playAgain`, `GameState.playAgain()`, `GuideState.resetStars()`; the End_Card has one Play again button; the Free play link sits under Start.
  - Commit `49e73b5`.
  - _Requirements: 5.1 to 5.4_

- [x] 5. Level moments
  - Optional `moment` field with validator paths; `guestBow`, `batsCircle`, `shadowTipHat` in `src/ui/hotel/moments.ts` and the Hotel's `celebrate`; none under reduced motion.
  - `moments.test.ts`, moment cases in `validate.test.ts`, property test `level-moments` (Property 4).
  - Commit `6ea543b`.
  - _Requirements: 6.1 to 6.6_

- [x] 6. README, screenshots and a mouse-only play of Levels 1 to 8
  - README lists eight levels, Free play, Play again and the `moment` field. Screenshots `rounds-level3-solved.png`, `rounds-level6-solved.png`, `rounds-level7-start.png`, `rounds-end-card.png`.
  - Commits `242667e`, `825949e`, `4fa3cd4`.
  - _Requirements: 1.1, 5.1_

### Section 2: Back to the main menu (handover 19)

- [x] 7. Saved progress
  - Pure `src/state/progress.ts` (parse, serialize, load, save; bad data and a throwing storage give no Progress); `onProgress` hook; no storage for a Debug_URL.
  - `tests/unit/state/progress.test.ts`.
  - Commit `ae84328`.
  - _Requirements: 7.5, 7.6, 7.8, 7.9_

- [x] 8. Menu button and Confirm_Card
  - Menu after Restart in the icon row; `src/ui/cards/confirmCard.ts` with Stay, Main menu, Escape, the Tab cycle, the inert desk and focus return; `GameState.goToMenu()`; flow event `menu`.
  - `tests/unit/ui/cards/menuConfirm.test.ts`, menu cases in `flow.test.ts`.
  - Commit `ae84328`.
  - _Requirements: 7.1 to 7.4_

- [x] 9. Continue and Start over on the Title_Card
  - `setProgress(n)`, `startAt(i)`, `startOver()`; the Title_Card is created on every load.
  - `tests/unit/state/menuProgress.test.ts`.
  - Commit `ae84328`.
  - _Requirements: 7.7, 7.8_

- [x] 10. Free play label and the late-celebration guard
  - The goal tag reads "Free play" and the ghost line "No goal here. Build anything you like."; `completeLevel()` does nothing unless the level is solved.
  - Commit `ae84328`.
  - _Requirements: 7.10, 8.3_

### Section 3: Guards from the final review (handover 20)

- [x] 11. Keep the End_Card and guard the storage read
  - `src/state/solvedFlow.ts` makes the desk inert from the solve to the card; `openStorage` guards the `localStorage` read; the Level 8 solved note points at Play again.
  - Behaviour tests with the real Hotel in `tests/unit/ui/hotel/levelFlow.test.ts`; `tests/unit/state/blockedStorage.test.ts`.
  - Commits `2a58739`, `62656cb`, `1158c04`.
  - _Requirements: 5.5, 7.6, 8.1, 8.2_

- [x] 12. Mark every Cell that can reach itself as a loop member
  - `analyseGraph` in `src/evaluator/graph.ts` checks self-reachability for each Cell; the grammar is unchanged.
  - Property test `loop-members-reach-themselves` (Property 5) against a transitive closure, with the missed case as a fixed regression; `tests/unit/scene/loopMembers.test.ts` checks the ring and the red glow input.
  - _Requirements: 9.1 to 9.4_

## Notes

- This file and its `requirements.md` and `design.md` were written after the code, from the briefs, the commits and the tests. They document the work; they did not drive it.
- Nothing under `.kiro/settings/` or `.kiro/hooks/` changed in these passes.
