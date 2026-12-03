# Implementation Plan: Haunting (Spec 3)

## Overview

Language: TypeScript (Vite, Vitest, fast-check, Three.js). The plan has four sections, each ending with a game that is playable and shippable:

1. Haunting logic and the two new levels (tasks 1 to 4)
2. The haunted hotel: look and sound (tasks 5 to 8)
3. The finale and the calm-state mood (tasks 9 and 10)
4. Screenshots, documentation and final checks (tasks 11 and 12)

There are 12 tasks. Each is small enough to finish in one short session, ends in one commit and leaves all tests green.

Rules that apply to every task below (not repeated in each one):

- **Commit**: when the task is done, run `npm test` and `npx tsc --noEmit`, then commit with a clear message. Never commit secrets (`.env`, tokens, keys), never add `.kiro` to `.gitignore`, and never commit anything under `handovers/` (Requirements 1.10, 1.11).
- **Dev_Log**: append a dated entry to `docs/kiro-development.md` for the prompts used, decisions made, bugs caught and surprises that actually occurred. Record only what happened (Requirement 15.10).
- **Changed earlier tests**: when a task intentionally changes a Spec 1 or Spec 2 behaviour, update the affected test in the same task and note it in the Dev_Log (Requirement 1.2).
- **Dependencies and assets**: add no dependency beyond Vite, TypeScript, Vitest, fast-check and Three.js, and load no image, model or audio file. Stop and ask the user before any exception (Requirements 1.5, 1.6).
- **Tests**: unit tests and property tests are required. No test task is optional. Tests live only under `tests/`, mirroring `src/`. Property tests run at least 100 iterations and name their design property number and the requirements they validate.
- **Import boundary**: keep `src/evaluator/`, `src/level/`, `src/audio/score.ts` and `src/ui/hotel/haunt.ts` pure; keep `src/ui/hotel/`, `src/ui/ledger/` and `src/ui/cards/` free of value imports from `src/evaluator/` and `src/level/` (Requirement 15.4).
- **Copy in data**: player-facing text goes in `levels/*.json`, `src/auditor/rules.ts` or `src/auditor/uiCopy.ts`, never in rendering code.
- **Reduced motion**: every animation added by a task checks the reduced-motion flag and shows the end state when it is on (Requirement 6).
- **Haunted safety**: no flash faster than three per second, every flash a smooth swell of at least 0.2 s, no sound above 0.12 gain, nothing sustained (Requirements 5.7, 6.4).
- **Playable after each task**: the game must still load and every Level that exists must still be solvable after every task.
- **Scope**: no `+`, `-`, `IF`, `#REF!` or other new formula features, no more than five Levels, no saved progress, no undo (Requirement 1.12).

## Tasks

### Section 1: Haunting logic and the two new levels

- [x] 1. Cycle members, haunted and finale scene state, debug query
  - Add `cycleMembers: CellAddress[]` (Grid order) to `Evaluation_Result` in `src/evaluator/types.ts` and fill it in `evaluate.ts` from the existing graph analysis; update every test that builds an `Evaluation_Result` by hand.
  - Add `haunted` (`active`, `loopRoomIds`, `startTick`, `endTick`) and `finale` (`kind`, `active`) to `SceneState` in `src/scene/deriveSceneState.ts`, with the extended `prev` and `flags` arguments from the design (including `forceHaunted`).
  - Add the `finale` flag to `solved` in `src/state/flow.ts` (`playing -> end` when set).
  - Extend `src/state/debugQuery.ts` with `level` 4 and 5 and `haunted`; unknown values fall back to the defaults.
  - Tests: `evaluate` unit tests for `cycleMembers`, `deriveSceneState` tests for the flags, ticks, loop rooms and the forced override, `flow` and `debugQuery` tests; property tests for Property 25 (haunted exactly when a cycle exists).
  - Commit.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.8, 2.9, 14.1, 14.2, 14.3, 14.6_

- [x] 2. New objective kinds, schema, goals and start cell
  - Add `noCycle`, `roomsLit` and `cellEqualsViaFormula` to `src/level/schema.ts` and the optional `finale` field; validate them in `src/level/validate.ts` with the exact field paths from the design.
  - Add the three checks to `src/level/objectives.ts` (`cellEqualsViaFormula` needs the value, no cycle and at least one dependency).
  - In `src/level/goals.ts` handle the new kinds in `nextTargetCell` and `guestWishes`, and add the pure `startCell`; add the default Goal_Item sentences to `src/auditor/uiCopy.ts` and fill `{value}` in `buildGoalList`.
  - Tests: validator, objective and goals unit tests (met, unmet, plain 13 does not count, `=A3` chain counts); property tests for Property 27 (a plain number never meets `cellEqualsViaFormula`) and Property 31 (start cell); extend the level round-trip generator with the new kinds and `finale`.
  - Commit.
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 12.2, 12.6, 15.1_

- [ ] 3. Game state: start cell, focus on level start, solved hold, haunted ink
  - In `src/state/gameState.ts` select `startCell(...)` on every Level load, restart, Next and Start; add `levelStartTick` to `Snapshot`; pass `forceHaunted` to `deriveSceneState` until the first commit; fire `onSolved` only while `scene.haunted.active` is false; send `finale` with the `solved` flow event.
  - In `src/ui/ledger/Ledger.ts` focus the Formula_Bar when `levelStartTick` changes (not while the phase is `title`, `complete` or `end`) and set `data-haunted` from the scene; add the haunted note ink (`HAUNT_INK` from `uiCopy.ts`) and the "The hotel is calm again" announcement.
  - Change the global cycle note in `src/auditor/rules.ts` to the design text and keep it at most 120 characters.
  - Wire `forceHaunted` and the debug `haunted` flag in `src/main.ts`.
  - Tests: game-state tests (Level 2 starts on B1, solved hook held while haunted, forced haunting ends at the first commit), Ledger tests (focus, `data-haunted`, announcements), auditor tests; property test for Property 29 (solved waits for the haunting to end).
  - Commit.
  - _Requirements: 2.6, 2.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 12.1, 12.2, 12.4, 12.5, 12.7, 15.1_

- [ ] 4. Levels 4 and 5, five-level wiring and no free answers
  - Create `levels/level-4.json` and `levels/level-5.json` exactly as in the design (the loop in A2, B2 and C2; the numbers 4, 7, 9, 2, 6, 4; `finale`; labels, wishes and notes; Stored_Solutions `C2 = 5` and `C3 = =SUM(B1:B2)`).
  - Rewrite the Level 2 and Level 3 opening notes and Wishes as in the design; keep their hints.
  - Load the new Levels in `src/main.ts` after Level 3 so `levelCount` is 5 and the Goal_Bar reads "Level N of 5"; make `?level=4` and `?level=5` work, with `solved=1` applying the Stored_Solution.
  - Tests: `tests/unit/level/levels.test.ts` (five Levels validate, lengths, no `=` followed by a letter in any Wish, opening, label or in the hints of Levels 4 and 5, hints of Levels 1 to 3 hold the answer), `tests/unit/level/level5.test.ts` (the range table, at least two answers, no initial 13), property tests for Property 26 (breaking the loop) and Property 28 (Level 5 answers); the Stored_Solution property test covers both new Levels.
  - Commit.
  - _Requirements: 8.1, 8.2, 8.3, 8.5, 8.6, 8.7, 8.8, 8.9, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.8, 9.9, 9.10, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 14.4, 14.5_

### Section 2: The haunted hotel, look and sound

- [ ] 5. Haunt curves, haunted sky, lamps out and red eyes
  - Create `src/ui/hotel/haunt.ts` (pure): the timing constants and `hauntMix`, `figureRise`, `lampReturnDelay`, `stormFlash`, `loopFlicker`, `loopPose` from the design.
  - Add the haunted Palette entries to `src/ui/hotel/palette.ts`. In `parts/backdrop.ts` add `setHaunt(k)`; in `parts/room.ts` add `setHaunted(k, flicker)` that forces lamps off; dim the Light_String and Sign in `facade.ts` and `roof.ts` with `k`.
  - Create `parts/eyes.ts` (one pair per Slot, `sleepy`, `red` and `off` modes, blink 2 to 5 s). In `Hotel.ts` ease `hauntK` over 0.5 s from `haunted.active`, open Red_Eyes in every unlit window, and show the end state at once under reduced motion.
  - Tests: `tests/unit/ui/hotel/haunt.test.ts`, eyes and room part tests, `Hotel.test.ts` diff cases for haunt on and off, palette tests (Room and Guest colours at or above 0.03, haunt ink contrast at least 4.5).
  - Commit.
  - _Requirements: 3.1, 3.2, 3.8, 3.9, 3.11, 6.1, 6.2, 6.3, 6.5, 15.1_

- [ ] 6. Loop rooms flicker, frightened ghosts and the calm return
  - In `parts/room.ts` flicker the wall light of every Room in `loopRoomIds` at no more than 4 changes per second.
  - In `parts/guest.ts` add `setMood('calm' | 'drowsy' | 'frightened')` (wide eyes, round mouth, sweat drop), `runLoop(points)` and `stopLoop()` using `loopPose`, and `sigh()`. Ghosts of Loop_Rooms run the loop (or spin in place when there is one Loop_Room); under reduced motion they keep the Frightened_Face in place.
  - In `Hotel.ts` handle `endTick`: close the Red_Eyes, return the sky, bring the lamps back one by one every 0.15 s in Slot order with a pop and Sparkles, and call `sigh()` on every Guest. Skip any Ribbon whose `fromRoomId` equals `toRoomId`.
  - Tests: guest part tests (mood, loop visits every Room, in-place spin for one Room, reduced motion), room flicker rate test, `Hotel.test.ts` cases for lamp return order and the self-edge Ribbon.
  - Commit.
  - _Requirements: 3.3, 3.4, 3.7, 3.11, 6.2, 6.3, 15.1_

- [ ] 7. Shadow figure, storm and shake
  - Create `parts/shadow.ts`: the Night Auditor's Shadow_Figure (tall hat, long body, two white eyes) built from primitives behind the roof, taller than the Hotel, at most 40% of the panel, with `rise()`, `sink()`, `tipHat()` and `tick(dt)`.
  - In `parts/lightning.ts` add `storm()`: three smooth flashes at 0.1, 0.5 and 0.9 s using `stormFlash`. In `Hotel.ts` run the Storm and a camera shake (`shakeOffset`, 0.25 s, amplitude 0.05) on each flash when `startTick` rises, raise the figure over 1 s, and sink it on `endTick`. Under reduced motion show the figure up at once, with no flash and no shake.
  - Tests: shadow part tests (height above the Hotel, area cap, rise and sink end states, hat tip), storm tests (three swells, none shorter than 0.2 s, never over 3 per second), `Hotel.test.ts` cases for the Storm, the shake and reduced motion.
  - Commit.
  - _Requirements: 3.5, 3.6, 3.9, 3.10, 3.12, 6.1, 6.3, 6.4, 8.4, 15.1_

- [ ] 8. Haunting sound
  - In `src/audio/score.ts` add the `haunted` variation (same 12 bars, one octave lower, 54 BPM, notes capped at 2 s) with `calm` as the default argument, so Spec 2 tests still pass. In `src/audio/music.ts` add `setHaunted(on)`, applied only at the next bar line with no gap or overlap.
  - In `src/audio/engine.ts` extend `AudioContextLike` with a buffer, a buffer source and a biquad filter; add `thunder` (1.4 s of noise from a fixed generator, low-pass, peak 0.1) and `uhoh` (E5 then C5, triangle, peak 0.08) to `SfxName` and `SFX_NAMES`. On a rise of `scene.haunted.startTick` play thunder, then the motif 0.3 s later, and call `setHaunted(true)`; on `endTick` call `setHaunted(false)`; pass no lit values to the music while haunted.
  - Tests: score and music tests for the variation, Property 30 (haunted sound stays within its caps), engine tests (new names exist, caps, scheduled stops, no `square` or `sawtooth`, silent when muted, no layers while haunted), static test that only `engine.ts` creates an `AudioContext`.
  - Commit.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 15.1, 15.3, 15.4_

### Section 3: The finale and the calm-state mood

- [ ] 9. Thirteenth room and finale
  - Create `parts/thirteenth.ts`: the Thirteenth_Room above the roof (gold walls, warm light, a brass plate "13" on a canvas texture) with `unfold(t)` over 1.2 s and an instant `open()`.
  - Add `guest.flyTo(target, seconds)` (at most 2 s, squash and stretch) and a `big` mode in `parts/celebration.ts` (more waves, within the 200-particle pool and 4 s). In `Hotel.ts`, when `finale.active` turns true, unfold the room, fly every Guest up, raise the figure to tip his hat once over 1 s and sink it, burst bats and big Confetti, play fanfare and sparkle, then call the celebrate callback. On a first render that is already solved (debug `solved=1`) show the open room at once.
  - Change `END_CARD.title` in `src/auditor/uiCopy.ts` to "Cell 13 is open. You built the hotel."; in `src/main.ts` let a Finale Level go to the End_Card and skip the Complete_Card.
  - Tests: thirteenth part tests (unfold end states, plate texture), Hotel finale diff tests (order, particle bound, reduced motion end state, no replay on a solved start), card test for the new text, game-state test that Level 5 solves into the `end` phase and the sandbox then loads without the room or the figure.
  - Commit.
  - _Requirements: 9.7, 9.11, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 14.4, 15.1_

- [ ] 10. Calm mood: far lightning, moon bat, sleepy eyes and ground fog
  - In `parts/lightning.ts` replace the shooting star and warm brightening with Far_Lightning (a faint horizon flash, at most 0.15 sky brightening, 0.25 to 0.6 s, no shake) and a Moon_Bat crossing the moon in 2 s, every 20 to 40 s; keep `forceFlash` so `?flash=1` still works. Update the Spec 2 lightning tests and log the change.
  - In `parts/eyes.ts` use `sleepy` mode in unlit Slots that hold no visible Guest, with pupils that follow the selected Cell; leave unlit Rooms with a Guest to the Guest's drowsy eyes.
  - Create `parts/fog.ts`: light drifting fog at the base (opacity at most 0.25, 0.35 tinted red while haunted), kept clear of Rooms, labels and the Sign.
  - Tests: far lightning timing and brightness cap, moon bat path, `forceFlash`, eyes dedupe (no pair in a Room with a Guest), fog opacity caps and placement, reduced-motion end states.
  - Commit.
  - _Requirements: 6.6, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.9, 15.1_

### Section 4: Screenshots, documentation and final checks

- [ ] 11. Screenshots, visual fixes and frame rates
  - With the Browser_Checker at 1280 by 720, click "Mute" before any other interaction, then capture into `docs/screenshots/`: `haunting-haunted.png`, `haunting-level4-start.png` and `haunting-level5-solved.png` (use `?title=0&level=4`, `?title=0&level=4&haunted=1` and `?title=0&level=5&solved=1`). Close the page when done.
  - For each, compare with `visual-design.md`, list mismatches (red sky readable, Red_Eyes in every unlit window, Shadow_Figure taller than the Hotel, Rooms and ghosts at or above the luminance floor, the Thirteenth_Room gold with the "13" plate, every room at least 140 px wide) and fix them before moving on. Log a failing Browser_Checker in the Dev_Log.
  - Measure average fps over 5 s at 1280 by 720 in the calm title view, the haunted Level 4 start, the calm Level 5 and Level 5 solved; record the four numbers and the machine description in `docs/kiro-development.md`; fix or report anything under 30.
  - Commit the screenshots and fixes.
  - _Requirements: 3.12, 13.8, 15.5, 15.6, 15.7, 15.8_

- [ ] 12. README, Dev_Log, final checks, push and stop
  - Update `README.md`: five levels (including "Level N of 5"), the haunting, the new objective kinds and the `finale` field with a Level 4 and a Level 5 example, the debug parameters `level` (1 to 5) and `haunted`, and the controls.
  - Add the final Dev_Log entry, run `npm test` and `npx tsc --noEmit` one last time, push to `main`, confirm the Pages workflow succeeds and the live URL loads.
  - Then STOP and ask the user to review. Do not start another spec.
  - Commit.
  - _Requirements: 14.5, 14.7, 15.9, 15.10, 15.11_

## Notes

- The steering updates (`product.md`, `visual-design.md`) are committed together with this spec, before task 1 (Requirement 16.6).
- Levels 1 to 3 keep their exact-answer hints. Levels 4 and 5 use nudges (Requirement 11).
- If a task needs a decision the spec does not make, stop and ask the user instead of choosing a wider scope.
