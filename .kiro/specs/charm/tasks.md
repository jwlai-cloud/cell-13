# Implementation Plan: Charm (Spec 2)

## Overview

Language: TypeScript (Vite, Vitest, fast-check, Three.js). The plan has six sections, each ending with a game that is playable and shippable:

1. Onboarding, goal bar and real text input (tasks 1 to 6)
2. Dollhouse layout, camera, palette and toon look (tasks 7 to 12)
3. Ghosts and juice (tasks 13 to 18)
4. Music and sound (tasks 19 to 23)
5. Level 3 with SUM (tasks 24 to 28)
6. Screenshots and final checks (tasks 29 and 30)

There are 30 tasks. Each is small enough to finish in under 10 minutes and ends in one commit.

Rules that apply to every task below (not repeated in each one):

- **Commit**: when the task is done, run `npm test` and `npx tsc --noEmit`, then commit with a clear message. Never commit secrets (`.env`, tokens, keys), never add `.kiro` to `.gitignore`, and never commit `handovers/09-Spec-2-Charm-Brief.md` (Requirements 1.9, 1.11).
- **Dev_Log**: append a dated entry to `docs/kiro-development.md` for the prompts used, decisions made, bugs caught and surprises that actually occurred. Record only what happened (Requirement 22.9).
- **Changed Spec 1 tests**: when a task intentionally changes a Spec 1 behaviour, update the affected test in the same task and note it in the Dev_Log (Requirement 1.2).
- **Dependencies and assets**: add no dependency beyond Vite, TypeScript, Vitest, fast-check and Three.js, and load no image, model or audio file. Stop and ask the user before any exception (Requirements 1.5, 1.6).
- **Tests**: unit tests and property tests are required. No test task is optional. Tests live only under `tests/`, mirroring `src/`. Property tests run at least 100 iterations and name their design property number and the requirements they validate.
- **Import boundary**: keep `src/evaluator/`, `src/level/` and `src/audio/score.ts` pure; keep `src/ui/hotel/`, `src/ui/ledger/` and `src/ui/cards/` free of value imports from `src/evaluator/` and `src/level/` (Requirements 1.3, 1.4).
- **Copy in data**: player-facing text goes in `levels/*.json` or `src/auditor/uiCopy.ts`, never in rendering code.
- **Reduced motion**: every animation added by a task checks the reduced-motion flag and shows the end state when it is on (Requirement 21.1).
- **Playable after each task**: the game must still load and be solvable through Level 2 (and Level 3 once it exists) after every task.
- **Scope**: no Levels 4 to 6, `IF`, undo, save and resume, dawn ending or error architecture (Requirement 1.12).

## Tasks

### Section 1: Onboarding, goal bar and real text input

- [x] 1. Goal list, target cell and wish logic, plus optional level fields
  - Add optional `label` on objectives and `wish` on guests to `src/level/schema.ts`; validate them in `src/level/validate.ts` (string, at most 80 characters, field paths `objectives[i].label` and `guests[i].wish`).
  - Create `src/level/goals.ts` (pure): `buildGoalList`, `nextTargetCell`, `guestWishes`, per the design.
  - Create `src/auditor/uiCopy.ts` (data only) with default Goal_Item sentences per objective kind and the Title, card and button copy as exported constants.
  - Add `label` and `wish` to `levels/level-1.json` and `levels/level-2.json`.
  - Tests: `tests/unit/level/goals.test.ts`, `tests/unit/level/validate.test.ts` (new fields), property tests for Property 17 (goal list mirrors objectives) and Property 18 (target cell), extend `tests/property/level-roundtrip.property.test.ts` with the new optional fields.
  - Commit.
  - _Requirements: 3.2, 3.3, 3.4, 3.10, 3.11, 4.2, 4.5, 4.11, 22.1_

- [x] 2. Goal bar in the Ledger
  - Create `src/ui/ledger/goalBar.ts`: "Level N of M — Name" and one row per Goal_Item with a tick glyph; a 0.4 s tick animation on a newly done row (none under reduced motion); announce "<label>, done" through the Live_Region.
  - Add `goals`, `levelCount` and `phase` placeholders to `Snapshot` in `src/state/gameState.ts` (`phase` is `playing` for now); compute `goals` with `buildGoalList`; show "Free play" when the Level number is null.
  - Mount the bar above the grid in `Ledger.ts`; size it to at least 44 px tall with 16 px text.
  - Tests: `tests/unit/ui/goalBar.test.ts` (text, ticks, announce, untick without animation, reduced motion) and a `gameState` test that the snapshot carries the goal list.
  - Commit.
  - _Requirements: 3.1, 3.2, 3.5, 3.6, 3.7, 3.8, 3.9, 21.5_

- [x] 3. Formula bar and real text input
  - Create `src/ui/ledger/formulaBar.ts` with a real `<input type="text">` (`maxlength=64`, autocomplete, spellcheck and autocapitalize off, `aria-label` naming the selected Cell, 36 px tall, 16 px text) and an address chip.
  - Change `Ledger.ts` and `cell.ts`: click selects and focuses the bar; a printable key on the grid focuses the bar and seeds the draft; the Cell mirrors the draft live; Enter commits; Escape reverts; arrows move the selection when no draft is in progress. Keep the red-ink stamp and the selection and focus indicators.
  - Add `touch(address)` to `GameState` (records that the Cell was typed in this Level) and call it from the first draft.
  - Update `tests/unit/ui/ledger.test.ts` and add tests for paste truncation to 64 characters and for focus moves.
  - Commit.
  - _Requirements: 1.2, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13_

- [x] 4. Title card and phase flow
  - Create `src/state/flow.ts` (pure `nextPhase`) and wire `phase` into `GameState` and `Snapshot`; add `startPlaying()`.
  - Create `src/ui/cards/titleCard.ts`: game name, the line "Write formulas. Build a haunted hotel.", three inline-SVG pictures drawn in code with the three captions, and a Start_Button of at least 44 by 44 px. Inline `role="region"`, never `role="dialog"`. Focus the button on show; set `inert` on the Ledger while it shows.
  - Add the `title` parameter to `src/state/debugQuery.ts` (default on; `title=0` skips it). In `src/main.ts` the Start gesture hides the card, selects B2, focuses the Formula_Bar and starts the Audio_Engine.
  - Tests: `tests/unit/state/flow.test.ts`, `tests/unit/ui/cards.test.ts` (title copy, focus, Start by click, Enter and Space, no dialog role), `tests/unit/state/debugQuery.test.ts` (`title`).
  - Commit.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 21.4_

- [x] 5. Level complete card, end card and sandbox
  - Create `src/ui/cards/completeCard.ts` ("Level complete", the Level's `solved` note, a Next_Room_Button focused on show, Enter works) and `src/ui/cards/endCard.ts` ("You built the hotel", a "Play in the sandbox" button). Slide in over 0.4 s (instant under reduced motion).
  - Remove the 1.8 s auto-advance timer from `src/main.ts`. After the Guests settle, move to `complete`; Next loads the next Level or, after the last, the End_Card; the sandbox button calls `startSandbox()`. The Ledger is `inert` while a card shows.
  - Create `levels/sandbox.json` (6 by 6, a Room for every Cell with cell-implied positions, four Guests, no objectives, empty `storedSolution`). Let the validator accept empty `objectives` only when `storedSolution` is also empty. Add `restart()` and `startSandbox()` to `GameState`; the sandbox is not counted in `levelCount`.
  - Tests: card behaviour in `tests/unit/ui/cards.test.ts`, `tests/unit/state/gameState.test.ts` (no auto-advance, sandbox load, last-level), `tests/unit/level/levels.test.ts` (sandbox validates).
  - Commit.
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.13, 21.4_

- [x] 6. Target pulse, Hint and Restart buttons, shorter and larger notes
  - Compute `targetCell` in `GameState` with `nextTargetCell` and the `touched` set; pulse that Cell in the Ledger (CSS animation, `data-target`), stop on first type or commit.
  - Add Hint_Button and Restart_Button to the Ledger footer (real buttons with accessible names). Hint shows the Level `hint` note at once; Restart calls `restart()` (reset Cells, select B2, opening note, pulse, no dialog). Disable Hint in the Sandbox.
  - Shorten every note in `levels/*.json` and `src/auditor/rules.ts` to at most 120 characters, each still ending with the next thing to try; raise the note font to at least 20 px.
  - Tests: a data test over all Levels and rules that every note is at most 120 characters and ends with an instruction; unit tests for pulse, hint and restart.
  - Commit.
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.7, 4.8, 4.9, 4.10, 6.12, 21.4_

### Section 2: Dollhouse layout, camera, palette and toon look

- [x] 7. Palette, sky and post-processing
  - Rewrite `src/ui/hotel/palette.ts` to the design's Palette table (remove midnight blue, loop magenta and oxblood from Hotel use; keep ink red for the Ledger).
  - Rework `backdrop.ts`: violet-to-indigo gradient plane, twinkling stars, a large cream moon. Rename `vignetteGrain.ts` to `vignette.ts` and remove the grain uniform; light vignette (at most 25% corner darkening); bloom strength 0.3, threshold 0.85; remove the CSS blur bands from `Layout.ts`; make the frame and letterbox background a Palette colour.
  - Tests: `tests/unit/ui/hotel/palette.test.ts` (luminance of every large-surface colour at least 0.03) and an update to `Hotel.test.ts` for the removed grain and blur bands.
  - Commit.
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13_

- [x] 8. Toon materials and outlines
  - Create `src/ui/hotel/toon.ts`: shared 4-step `DataTexture` gradient (`NearestFilter`), `toonMaterial(color, opts)`, `createOutline(mesh, thickness)` as a `BackSide` child in the Outline colour.
  - Switch the building shell, trim and facade parts to `MeshToonMaterial` with rounded shapes and an Outline. Keep at most one shadow-casting light.
  - Tests: `tests/unit/ui/hotel/toon.test.ts` (gradient texture, outline child with `BackSide`, material type).
  - Commit.
  - _Requirements: 9.5, 9.6, 9.7, 21.7_

- [x] 9. Slot mapping, position rule and dollhouse layout
  - Create `src/ui/hotel/slots.ts` (pure): `cellToSlot`, `slotToCell`, `allSlots`, `slotWorldCenter`, with `SLOT_WIDTH = 6` and `SLOT_HEIGHT = 5`.
  - Add the validator rule that `rooms[i].position` equals the cell-implied position (path `rooms[i].position`); fix any position that differs in `levels/level-1.json`, `level-2.json` and `sandbox.json`; update the level round-trip generator.
  - In `Hotel.ts`, build one Slot per Grid Cell: Room parts for Rooms, furnished unlit Empty_Slots otherwise (muted Cell address). Add `parts/axes.ts` with column letters along the bottom and floor numbers up the side (canvas textures, self-hosted font). Keep every Room visible; keep the Cell address painted on each floor.
  - Tests: Property 20 (Slot mapping is a bijection), `tests/unit/ui/hotel/slots.test.ts`, validator tests for the position rule, `Hotel.test.ts` (slot count equals Grid size).
  - Commit.
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.8, 7.9, 22.1_

- [x] 10. Fixed front-on camera and 85% fit
  - In `Hotel.ts` and `palette.ts` set `CAMERA_ELEVATION_DEG` to 8 and `FILL_HEIGHT` to 0.85 (width cap 0.9). Export a pure `slotPixelWidth(box, aspect, panelPx, slotWorldWidth)`.
  - Confirm the camera is fixed and has no Player control.
  - Tests: `tests/unit/ui/hotel/camera.test.ts`: the larger of the height and width share is between 0.8 and 0.9 for a 3 by 3 and a 6 by 6 Grid; projected Slot width is at least 140 px (3 by 3) and 100 px (6 by 6) on the 896 by 720 panel.
  - Commit.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 22.1_

- [x] 11. Room wallpaper, props and lit look
  - Create `src/ui/hotel/parts/props.ts`: `createProp(kind)` for bed, armchair, lamp, piano, bathtub, bookshelf and table with candles, built from primitives with `toonMaterial` and `createOutline`.
  - Rework `parts/room.ts`: a rounded-box shell, Wallpaper and two or three Props from fixed tables chosen by `variantForSlot(slotIndex)` (deterministic), dusky unlit look, lamp glow and brightened Wallpaper when lit (emissive only, no per-room point lights). Retune `glowIntensity` so it stays monotonic and `glow(999) >= 1.5 * glow(1)`.
  - Tests: `tests/unit/ui/hotel/parts/room.test.ts` (variant determinism, 2 to 3 props, monotonic glow and the 1.5 ratio, unlit colour above the luminance floor), a props test for all seven kinds.
  - Commit.
  - _Requirements: 9.3, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.8_

- [x] 12. Roof dressing, light string and shooting star
  - Create `parts/roof.ts` (extends `facade.ts`): crooked chimney with three smoke puffs, at least three bats circling the moon, a Light_String of at least 12 twinkling bulbs as an `InstancedMesh`. Rework `parts/sign.ts` into a gold-trimmed glowing "CELL 13" panel with a soft 4 s pulse (no flicker).
  - Rework `parts/lightning.ts` into a shooting star plus a 0.6 s warm brightening every 20 to 40 s; keep the `forceFlash` option so `?flash=1` works; remove the window silhouette. Keep the Easter egg 13 blink (1 s) and the fixed note text.
  - Start at least one animation within 2 s of load; stop all of it under reduced motion.
  - Tests: part tests for bulb count, bat count, sign pulse, shooting star timing and `forceFlash`; update the Spec 1 lightning and easter egg tests (record the change in the Dev_Log).
  - Commit.
  - _Requirements: 1.2, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 21.1_

### Section 3: Ghosts and juice

- [x] 13. Cute ghost body, face and traits
  - Add `selectedRoomId` and `selectedCell` to `SceneState` and `deriveSceneState` (`selection` argument); update its tests.
  - Rework `parts/guest.ts` into the Cute_Ghost: opaque mint body with a wavy hem and cyan glow, big eyes that blink every 2 to 5 s, small smile, pink blush, Outline, gentle bob, pupils that look toward the selected Room, and a Trait (hat, suitcase or monocle) at least 30% of the body height. Show every Guest in an unlit Room, drowsy with half-closed eyes, awake once lit. Remove the Spec 1 eyes-in-the-dark and see-through look; keep the Trail recoloured mint.
  - Tests: `tests/unit/ui/hotel/parts/guest.test.ts` (trait scale, blink interval range, pupil direction, drowsy versus awake, no random outcome from Level data).
  - Commit.
  - _Requirements: 1.2, 12.1, 12.2, 12.3, 12.4, 12.6, 12.7, 12.8, 12.9, 12.10, 21.1_

- [x] 14. Tween helpers and particle pool
  - Create `src/ui/hotel/tween.ts` (pure): `easeOutBack`, `easeOutCubic`, `springBounce`, `squashStretch`, `shakeOffset`.
  - Create `parts/particles.ts`: a fixed pool of 200 particles allocated at load, `emit('sparkle' | 'confetti', origin, count)`, `tick(dt)`, lifetime at most 4 s, no-op under reduced motion, never allocates after load.
  - Tests: Property 24 (squash and stretch preserves volume), tween endpoint tests (`shakeOffset(0)` and `(1)` are 0, `springBounce` settles), `tests/unit/ui/hotel/parts/particles.test.ts` (pool bound, lifetime, reduced motion).
  - Commit.
  - _Requirements: 13.7, 15.5, 21.1, 21.8_

- [x] 15. Value and invalid-input answers
  - Add `invalid: { tick, roomId }` to `SceneState`; `deriveSceneState` takes `flags.invalidCell` and `prev.invalidTick`; `GameState.commit` sets it when a commit leaves a parse or range diagnostic on the committed Cell.
  - In `Hotel.ts` diff the state: Room `bounce()` on a valid value, `popLamp()` with Sparkles and Guest `cheer()` (jump and spin) when a Room lights, glow easing in 0.4 s on a value change, Guest `shrug()` on an invalid tick (first Guest if the Cell has no Room). In the Ledger add the 0.4 s shake class on a Cell with a new diagnostic; keep the red-ink stamp.
  - Tests: `deriveSceneState` tests for the invalid tick, `Hotel.test.ts` diff-to-juice calls, Ledger shake test, reduced motion shows the end state.
  - Commit.
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.6, 13.7, 13.8_

- [x] 16. Ribbon and glide
  - Rework `parts/corridor.ts` into the Ribbon: a `CatmullRomCurve3` between Room edges with a gentle arc, a tube with a 0.6 s `drawRange` grow, cyan emissive material, chevron sprites pointing at the target and a tip sparkle. Keep `grow` and `remove` and the one-per-dependency-edge rule.
  - Add `moveAlong(curve, seconds)` and `squashStretch` to the Guest: Glide at most 1.5 s along the same curve; `settle` at the end. Under reduced motion show the finished Ribbon and the Guest in place.
  - Re-run Property 12 (Ribbon exists exactly for each Room-to-Room edge).
  - Tests: ribbon draw range at t = 0, 0.5 and 1; glide time cap; removal when the edge goes; chevrons present; reduced motion.
  - Commit.
  - _Requirements: 12.5, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8_

- [x] 17. Speech bubbles and selection highlight
  - Create `parts/speech.ts`: a canvas-texture sprite bubble with the Guest's `wish` (wrapped to two lines, Caveat font); show while `GuestSceneState.wish` is not null, hide otherwise. `deriveSceneState` fills `wish` from `guestWishes`.
  - Highlight the selected Slot (`setHighlight`, a bright outline frame; also for an Empty_Slot). Add `Hotel.onSlotHover(cb)` (raycast over Slot meshes, callback with a Cell address or `null`) and `Ledger.setHoverCell(address | null)` (dashed pink outline plus pin glyph, distinct from selection and focus). Wire in `main.ts`.
  - Tests: speech shown and hidden by state, hover callback payload is an address and never Cell text, Ledger hover attribute, highlight on an Empty_Slot.
  - Commit.
  - _Requirements: 4.5, 4.6, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7_

- [x] 18. Solve celebration
  - On `levelComplete` and after `whenGuestsSettled`: burst Confetti and bats from the roof (pooled, at most 200 particles, gone within 4 s) and pulse all lit windows for at most 2 s; then show the Complete_Card. Under reduced motion show a steady brightening only and no sliding.
  - Replace `warm()` with the celebration; keep `whenGuestsSettled`.
  - Tests: celebration emits at most 200 particles, ends within 4 s, reduced motion path, the card appears after the celebration.
  - Commit.
  - _Requirements: 15.1, 15.2, 15.4, 15.5, 15.6, 6.1_

### Section 4: Music and sound

- [ ] 19. Waltz score
  - Create `src/audio/score.ts` (pure): A natural minor, 3/4, 72 BPM, 12 bars; `melodyNotes()`, `layerNotesForBar(bar, litValues)` (bass and bell layers alternating, on rotating beats, pitched by `valueToFrequency`), `maxVoices()`; constants `NOTE_PEAK`, `MUSIC_BUS_GAIN`, `MAX_LAYERS`, `MAX_NOTE_SECONDS`.
  - Tests: `tests/unit/audio/score.test.ts` (12 bars, minor key notes, no note over 2 s, `MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK <= 0.1`), Property 22 (layers follow lit rooms), extend the import-boundary static test so `score.ts` has no `AudioContext`, `window.` or `document.`.
  - Commit.
  - _Requirements: 17.2, 17.3, 17.4, 17.5, 17.6, 17.11, 22.1, 22.5_

- [ ] 20. Music scheduler
  - Create `src/audio/music.ts`: `createMusicScheduler(deps)` with a 50 ms look-ahead timer that schedules notes up to 0.2 s ahead on the audio clock; sine or triangle notes with a 0.03 s attack and an exponential release, each stopped and disconnected at its end; a live-node set; bar times from a fixed start so the loop has no gap, overlap or drift; `setLitValues` applied at the next bar line; `setEnabled(false)` fades in 0.5 s then stops; `stop()` stops and disconnects every live node.
  - The module takes the context, clock and timer as arguments and never names the global `AudioContext`.
  - Tests: `tests/unit/audio/music.test.ts` with a fake context and timer; Property 21 (no node left after stop, no gain above the cap, no note over 2 s); static test that only `engine.ts` contains `new AudioContext`.
  - Commit.
  - _Requirements: 17.1, 17.2, 17.4, 17.7, 17.8, 17.9, 17.10, 17.12, 22.3, 22.5_

- [ ] 21. Music layers and engine wiring
  - Extend `src/audio/engine.ts`: create the music bus and start the scheduler inside `start()` (still only from a first click or key press, including the Start button); `update()` forwards the lit Room values to `setLitValues`; keep the per-room chime. Remove the evaluation thud.
  - Pass `window.setInterval` and `clearInterval` into `createAudioEngine` from `src/main.ts`. Add `setMusicEnabled` and `isMusicEnabled`.
  - Tests: update `tests/unit/audio/engine.test.ts` (no context and no sound before a gesture, music starts on the first `start()`, lit values reach the scheduler, thud removed).
  - Commit.
  - _Requirements: 1.2, 17.5, 17.6, 18.4_

- [ ] 22. Effect sounds
  - Add `playSfx(name)` to the engine for pop, whoosh, sparkle, bonk, fanfare and nudge with the recipes in the design, peaks at most 0.12, each ending in a decay and a scheduled stop. Replace `playChord` with fanfare plus sparkle, and `playKnocksAndCreak` with nudge (remove the square and sawtooth sounds).
  - Trigger: pop when a Room lights, whoosh at the start of a Glide, sparkle and fanfare on solve, bonk on invalid input, nudge on the idle hint. Wire in `main.ts` and the Hotel callbacks.
  - Tests: engine tests for every name (exists, cap, scheduled stop, no `square` or `sawtooth` oscillator type anywhere), wiring tests for pop and bonk.
  - Commit.
  - _Requirements: 1.2, 13.5, 14.4, 15.3, 18.1, 18.2, 18.3, 18.9, 18.10_

- [ ] 23. Music button, volume slider and mute
  - In `src/ui/ledger/controls.ts` add the Music_Button (`aria-pressed`) and the Volume_Slider (`range`, 0 to 100, default 60, accessible name) beside the Mute_Button and Reduced-motion switch. Add `musicOn` and `volume` to `Snapshot` and `GameState` (`setMusic`, `setVolume`).
  - In the engine, master gain is `muted ? 0 : MASTER_GAIN * volume`; turning music off fades the music within 0.5 s and stops its nodes while effects continue; unmuting restores the volume.
  - Tests: `tests/unit/ui/controls.test.ts` (new controls, keyboard reachable, names), engine tests for volume, mute and music off.
  - Commit.
  - _Requirements: 18.5, 18.6, 18.7, 18.8, 21.3, 21.4_

### Section 5: Level 3 with SUM

- [ ] 24. SUM tokens, range helper, parser and printer
  - Add `lparen`, `rparen` and `colon` tokens to `src/evaluator/tokenizer.ts`; add `{ type: 'sum'; from; to }` to `Expr`; create `src/evaluator/range.ts` (`normaliseRange`, `rangeCells`); parse `=SUM(<from>:<to>)` per the grammar table (case-insensitive, normalised order, row or column only, grid checks via the existing reference parser, the listed diagnostics); print `=SUM(A1:C1)` in `printer.ts`.
  - Tests: `tokenizer`, `range`, `parser` and `printer` unit tests covering every row of the grammar table; Property 16 (SUM round trip and no throw with `(`, `)` and `:`), extending the Property 3 generator.
  - Commit.
  - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.11, 19.12, 19.14, 19.15, 22.1_

- [ ] 25. SUM evaluation
  - Update `buildGraph` to add one edge per Cell in the range, in range order; update `evaluate.ts` to a switch on expression type (reference unchanged; sum is `Math.min(999, total)` with at most 36 resolutions per Cell). Cycles use the existing analysis.
  - Tests: `evaluate` and `graph` unit tests (total, clamp, nested SUM, empty cells, self-range cycle, dependency order); Properties 13, 14 and 15; add SUM Cells to the generators of Properties 1, 5, 7 and 9 and to the 36-Cell performance test (still under 16 ms); the no-dynamic-code static test still passes.
  - Commit.
  - _Requirements: 19.6, 19.7, 19.8, 19.9, 19.10, 19.13, 19.14, 22.1, 22.2, 22.4_

- [ ] 26. Level schema for SUM rooms and widened rooms
  - Add `span?: number` to `Room` and the objective kind `roomSumsRooms` (`roomId`, `sourceRoomIds`, optional `label`) to `src/level/schema.ts`; validate them with exact field paths (odd `span` from 1 to the column count, covered Slots in the Grid and free; non-empty `sourceRoomIds` naming Rooms); add the `roomSumsRooms` check to `src/level/objectives.ts`, `nextTargetCell` and `guestWishes`.
  - Tests: validator and objective unit tests (met, unmet, plain number does not meet it), Property 19, level round-trip with the new fields.
  - Commit.
  - _Requirements: 7.7, 20.3, 20.4, 20.5, 20.7, 22.1_

- [ ] 27. Level 3 data, wiring, debug query and README
  - Create `levels/level-3.json` as in the design (A1, B1, C1 with 4, 7 and 9; dining Room at B2 with `span` 3; three Guests with traits and wishes; the two objectives with labels; Stored_Solution `B2 = =SUM(A1:C1)`; notes of at most 120 characters ending with a next step). Load it in `main.ts` after Level 2 and make `levelCount` 3.
  - Let `debugQuery` accept `level=3`; confirm `?level=3&solved=1&title=0` applies the Stored_Solution; Level 2's solved note now leads to Level 3.
  - Update `README.md`: SUM, Level 3, `label`, `wish`, `span`, `roomSumsRooms`, the `title` parameter, the Title_Card and controls.
  - Tests: `tests/unit/level/levels.test.ts` (Level 3 validates; notes at most 120 characters), the Stored_Solution property test covers Level 3, debug query tests.
  - Commit.
  - _Requirements: 20.1, 20.2, 20.3, 20.6, 20.10, 20.11, 20.12, 20.13, 20.14, 22.10_

- [ ] 28. Dining room widens and seats the guests
  - In `deriveSceneState` set `seats` from the dining Cell's dependencies and `seat` for each Guest of a summed Room when `roomSumsRooms` is met; update its tests and Property 23 (seats are unique, in range and ordered like the dependency list).
  - In `parts/room.ts` add `setWidthSlots` (eased widen to `span` Slots, hiding the covered Empty_Slots) and `seatPosition(index)`; in `Hotel.ts` glide each Guest along its Ribbon to its Seat. Under reduced motion show the widened Room with seated Guests at once.
  - Tests: Room widen at t = 0 and 1, seat positions inside the widened Room, Hotel diff test for a Level 3 solve, Level 3 plays through to the Complete_Card and then the End_Card in a game-state test.
  - Commit.
  - _Requirements: 20.8, 20.9, 20.13, 22.1_

### Section 6: Screenshots and final checks

- [ ] 29. Screenshots and visual fixes
  - With the Browser_Checker at 1280 by 720, capture into `docs/screenshots/`: `charm-title.png`, `charm-level1-dark.png`, `charm-level1-lit.png`, `charm-level2-solved.png`, `charm-level3-solved.png`, `charm-level-complete-card.png` (use `?title=0&level=N&solved=1` to reach states).
  - For each, compare with `visual-design.md`, list mismatches (colour, near-black areas, room width of at least 140 px, label readability, ghost readability) and fix them before moving on. Log a failing Browser_Checker in the Dev_Log.
  - Commit the screenshots and fixes.
  - _Requirements: 9.4, 8.3, 22.6, 22.7_

- [ ] 30. Frame rates, documentation, deploy and stop
  - Measure average fps over 5 s at 1280 by 720 (a `requestAnimationFrame` counter through `evaluate_script`) in the title, dark Level 1, lit Level 1 and Level 3 solved states; record the four numbers and the machine description in `docs/kiro-development.md`; fix or report anything under 30.
  - Update `README.md` (controls, music, debug parameters, formulas), add the final Dev_Log entry, run `npm test` and `npx tsc --noEmit` one last time, push, confirm the Pages workflow succeeds and the live URL loads.
  - Then STOP and ask the user to review. Do not start another spec.
  - Commit.
  - _Requirements: 21.6, 22.8, 22.9, 22.10, 22.11_

## Notes

- All tasks are required; there are no optional sub-tasks.
- Every task ends with a commit and a dated Dev_Log append, as stated in the Overview.
- The steering updates (`visual-design.md`, `product.md`) are committed together with this spec, before task 1 (Requirement 23.6).
- Task 30 is a user gate: do not continue past it without the user's reply.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6"] },
    { "id": 6, "tasks": ["7"] },
    { "id": 7, "tasks": ["8"] },
    { "id": 8, "tasks": ["9"] },
    { "id": 9, "tasks": ["10"] },
    { "id": 10, "tasks": ["11"] },
    { "id": 11, "tasks": ["12"] },
    { "id": 12, "tasks": ["13"] },
    { "id": 13, "tasks": ["14"] },
    { "id": 14, "tasks": ["15"] },
    { "id": 15, "tasks": ["16"] },
    { "id": 16, "tasks": ["17"] },
    { "id": 17, "tasks": ["18"] },
    { "id": 18, "tasks": ["19"] },
    { "id": 19, "tasks": ["20"] },
    { "id": 20, "tasks": ["21"] },
    { "id": 21, "tasks": ["22"] },
    { "id": 22, "tasks": ["23"] },
    { "id": 23, "tasks": ["24"] },
    { "id": 24, "tasks": ["25"] },
    { "id": 25, "tasks": ["26"] },
    { "id": 26, "tasks": ["27"] },
    { "id": 27, "tasks": ["28"] },
    { "id": 28, "tasks": ["29"] },
    { "id": 29, "tasks": ["30"] }
  ]
}
```
