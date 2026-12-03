# Implementation Plan: Mansion (Spec 4)

## Overview

Language: TypeScript (Vite, Vitest, fast-check, Three.js). The plan has four sections, each ending with a game that is playable and shippable:

1. Assets and the house (tasks 1 to 4): the CC0 models, the Mansion shell and camera, the night palette and lighting, then furniture and the yard.
2. The three signature effects (task 5).
3. The ledger and guided play (tasks 6 to 9): the parchment ledger, then clicking rooms, buttons, the instruction line and the preview, then the tutorial, gentle failure, hints and stars, then the title backdrop.
4. Screenshots, checks and documentation (task 10).

There are 10 tasks. Each ends in one commit and leaves all tests green. The guided-play work is split in two (tasks 7 and 8) because the Tutorial needs the Formula_Buttons, the Enter button and the room click from task 7 to exist first.

Rules that apply to every task below (not repeated in each one):

- **Commit**: when the task is done, run `npm test` and `npx tsc --noEmit`, then commit with a clear message. Never commit secrets (`.env`, tokens, keys), never add `.kiro` to `.gitignore`, and never commit anything under `handovers/` or `docs/reference/` (Requirements 1.11, 1.12).
- **Shell commands**: run one command per shell call.
- **Dev_Log**: append a dated entry to `docs/kiro-development.md` for the prompts used, decisions made, bugs caught and surprises that actually occurred. Record only what happened (Requirement 21.9).
- **Changed earlier tests**: when a task intentionally changes a Spec 1, 2 or 3 behaviour, update the affected test in the same task and note it in the Dev_Log (Requirement 1.2).
- **Frozen logic**: do not change `src/evaluator/`, `src/level/objectives.ts`, any objective, any `initialCells` or any `storedSolution` (Requirement 1.4).
- **Dependencies and assets**: add no npm dependency. The only files loaded besides fonts are the vendored models under `public/models/` and the title backdrop. Stop and ask the user before any exception (Requirements 1.5, 1.6).
- **Tests**: unit tests and property tests are required. No test task is optional. Tests live only under `tests/`, mirroring `src/`. Property tests run at least 100 iterations and name their design property number and the requirements they validate.
- **Import boundary**: keep `src/evaluator/`, `src/level/`, `src/guide/`, `src/audio/score.ts`, `src/ui/hotel/haunt.ts` and `src/ui/hotel/parts/shell/layout.ts` pure; keep `src/ui/hotel/`, `src/ui/ledger/`, `src/ui/guide/` and `src/ui/cards/` free of value imports from `src/evaluator/` and `src/level/` (Requirement 21.3).
- **Copy in data**: player-facing text goes in `levels/*.json`, `src/auditor/rules.ts` or `src/auditor/uiCopy.ts`, never in rendering code.
- **Reduced motion**: every animation added by a task checks the reduced-motion flag and shows the end state when it is on (Requirement 20).
- **Sound and frame rate**: no new sound type, every Spec 1 to 3 sound cap stays, and the Hotel keeps at least 30 fps at 1280 by 720 (Requirements 1.9, 1.10).
- **Playable after each task**: the game must still load and every Level and the Sandbox must still be solvable after every task.
- **Visual check**: after each visual task, take a Browser_Checker screenshot at 1280 by 720 (iteration shots go to `.tmp-shots/`, which is ignored), compare it with `docs/reference/cell-13.png` and `visual-design.md`, and fix what does not match. Click "Mute" before any other interaction on a page you interact with, and close the page when done.
- **Scope**: no new formula features, error types or Levels, no saved progress, no undo.

## Tasks

### Section 1: Assets and the house

- [x] 1. Vendor the CC0 model packs with a licence check, credits and a preloaded Model_Library
  - Clone both KayKit packs with `git clone --depth 1` into `/tmp/cell13-kaykit/`, read each `LICENSE.txt` and continue with a pack only if it says CC0; if not, do not use it, tell the user and log it.
  - Pick one file per Model_Role, copy only those `.gltf` files and the `.bin` and texture files they reference into `public/models/furniture/` and `public/models/halloween/` (no Godot `addons` or metadata, no script run), check the total is under 8 MB, then delete the temporary folder.
  - Write `public/models/CREDITS.md`, add the credit line to README, rows to `docs/asset-provenance.md` and the provenance note to `docs/kiro-development.md`.
  - Create `src/ui/hotel/models/manifest.ts` (roles, files, tints, fit heights), `library.ts` (`loadModelLibrary` with an injected load function, progress, `missing`, never rejects), `gltf.ts` (the `GLTFLoader` load function) and `place.ts` (`placeModel`, `toonize`, `setLit`, `dispose`).
  - In `src/main.ts` start loading at page load; add `setLoading(done, total)` to the Title_Card so Start stays disabled with the loading line until every role has loaded or failed; add `hotel.setModels(library)`, which only stores the library for now.
  - Tests: library and place unit tests with a fake load function, Title_Card loading tests, and `tests/static/models.test.ts` (files exist, allowed extensions only, under 8 MB, credits name CC0 and both packs).
  - Commit.
  - _Requirements: 1.5, 1.6, 1.7, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 6.1, 6.2, 6.3, 6.4, 6.6, 6.7, 6.8, 21.1_

- [x] 2. Build the Mansion shell, arched rooms and the camera from below
  - Create `src/ui/hotel/parts/shell/layout.ts` (pure `mansionLayout`, `silhouetteTop`, `countPeaks`) and the shell parts `tiers.ts`, `mansard.ts`, `towers.ts`, `staircase.ts` and `chimneys.ts` from the design (Bay_Tiers with brass Balcony_Rails and leans, the fish-scale Mansard with five Dormers, Turrets with finials, the Side_Tower, the curved Staircase, crooked Chimneys); add the wine, slate, woodDark and brass Palette entries they use.
  - Turn `parts/facade.ts` into the Mansion root: keep every `FacadePart` field and add `frameBox`, `railY`, `bayFront`, `dormer`, `lanternSpots` and `stairSteps`; raise the building on a 1.0-unit stone plinth with front steps.
  - Give every Room in `parts/room.ts` an Arch_Opening frame that widens with the Room; restyle `parts/sign.ts` as the wood and brass plaque on the Mansard; move `parts/thirteenth.ts` into the central Dormer with shutters that open on the existing Finale timeline, and drop the head room in `fitCamera`.
  - Create `src/ui/hotel/camera.ts` (`CameraAngles`, `cameraPositionFor` with azimuth, `fitCameraDistance` over the extreme Drift angles, `driftAngles`, `slotPixelWidth`); frame `frameBox` at 10 degrees to the side and 5 degrees below, Drift 2 by 1 degrees over 24 s (none under reduced motion), with the Storm shake on top; make hover raycast with the live camera.
  - Iterate at least three times: screenshot, compare with the Concept_Art, list differences, fix; log each round.
  - Tests: shell layout tests (dormers, turrets, chimneys, tier widths and leans, at least five silhouette peaks, Sandbox scaling), Mansion and room arch tests, thirteenth Dormer tests (Finale end states unchanged), camera tests, and Property 38 (every room on screen and at least 140 px at every Drift angle).
  - Commit.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 4.5, 4.6, 4.7, 4.8, 4.9, 20.1, 21.1, 21.2_

- [x] 3. Night palette, sky and warm lighting
  - Replace the candy colours in `src/ui/hotel/palette.ts` with the night palette from the design, update `LARGE_SURFACE_COLORS` and point `DUSK_MIX` at `unlitTeal`; restyle the letterbox and frame background.
  - In `parts/backdrop.ts` draw the navy-to-teal sky, slow grey-blue cloud bands, the white-grey moon with a halo and the Far_Castles with amber windows; keep `setHaunt` easing to the Haunt_Sky.
  - Rooms: wine wallpaper with a faint damask canvas texture and red velvet curtains while lit, dark teal-blue while unlit; ghosts white with a soft glow.
  - Lights in `Hotel.ts`: a hemisphere ambient, the moon light as the one shadow caster, the cool Moon_Rim_Light, one amber point light per Room in a 3 by 3 Level and three Lantern lights (at most 12, all created on `loadLevel`, only intensities change, off with `hauntK`); the Sandbox uses emissive only. Light sources use `toneMapped: false`; bloom strength 0.4 with the 0.98 threshold.
  - Tests: palette tests (new table, large-surface rule, sky rule), backdrop tests (castles, windows, clouds still under reduced motion), Hotel tests (point light count constant across commits and haunting, at most 12, none for Sandbox rooms, bloom constants), room lit and unlit colour tests.
  - Commit.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 4.1, 4.2, 4.3, 4.4, 20.1, 21.1_

- [x] 4. Furnished rooms, the yard, lanterns and branches
  - Place the Room_Sets (bedroom, library, dining, parlour) from the Model_Library by a fixed function of the Slot index, scaled from their bounding boxes and kept clear of the Guest's place and the door plate; fall back to the Spec 2 primitive props for a missing role; tint toward wine, dark wood and brass; dim with `setLit`; keep the Level 3 dining Room with one chair per Seat; build the canopy drapes and curtains in code.
  - Create `parts/lanterns.ts` (hanging Lanterns on wrought-iron brackets, standing Lanterns by the gate, three owning the Lantern lights), `parts/yard.ts` (broken fence and gate, dead trees, graves, crypt, jack-o'-lanterns on the Staircase, skull candles while haunted) and `parts/branches.ts` (bare `TubeGeometry` branches as camera children in the top corners); move `parts/fog.ts` to grey-blue, at most 0.3 opacity, in front of the Yard and around the plinth.
  - Make `hotel.setModels(library)` place everything, and place again on every `loadLevel`; models that arrive after the first render (debug `title=0`) appear when ready.
  - Tests: Room_Set choice by slot index, fit and clearance, fallback props, yard fixed positions, skull candles only while haunted, fog opacity caps, and the projection test that no Yard item, Lantern, branch or fog layer covers a Room arch, door plate, Axis_Label or the Sign at the extreme Drift angles.
  - Commit.
  - _Requirements: 6.5, 6.6, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 21.1_

### Section 2: The three signature effects

- [x] 5. Cyan neon outline, cyan light path and the pink loop ring
  - Create `parts/neon.ts` and give each Room and Empty_Slot a Neon_Outline along its arch: `valued` while the value is above 0, `selected` thicker and brighter with a slow pulse (still under reduced motion); remove the yellow selection frame; widen it with the Room; turn Loop_Room outlines off while haunted unless selected.
  - Rework `parts/corridor.ts` into the Light_Path (`lightPathCurve` along the Balcony_Rail for one floor, bending out in front of the Bay_Tiers for two floors, always in front of the room fronts), a thick glowing core with a soft outer tube, a 0.6 s draw and a moving trail; give the Guest a ride pose in `parts/guest.ts`; no path for a self-edge; finished and still under reduced motion.
  - Create `parts/loopRing.ts`: a closed ring of hot-pink arrows through the Loop_Rooms (a small ring for one Room), one lap every 3 s, below the door plates, fading out over 0.5 s; Guests of Loop_Rooms ride it with Frightened_Faces; still arrows and Guests in place under reduced motion.
  - In the Ledger mark every Cycle_Member Cell with `data-cycle` while haunted (red glow, LOOP stamp kept); the cyan selected Cell comes with the full restyle in task 6.
  - Tests: neon modes, thickness and pulse; Light_Path shape cases, clearance from room fronts, trail and reduced motion; Loop_Ring closed, one-Room ring, arrow speed, fade, reduced motion; Guest ride and ring ride; Hotel diff tests for haunt on and off with the ring; Ledger `data-cycle`.
  - Commit.
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 20.2, 21.1_

### Section 3: The ledger and guided play

- [x] 6. Parchment ledger on red velvet
  - **Owner update (read first):** `handovers/15-Reception-Desk-Brief.md` replaces the spreadsheet look with a reception desk (key rack, guest book line with chips, brass keys). Where it differs from this task or the design, the brief wins.

  - Create `src/ui/ledger/theme.ts` with the Ledger colours and contrast pairs from the design, and restyle `Ledger.ts`, `cell.ts`, `formulaBar.ts`, `goalBar.ts` and `controls.ts`: Velvet background, Parchment sheet and ornate Gold_Frame in CSS only, plain numbers in Caveat 28 px, formulas in JetBrains Mono, headers in IM Fell English, the cyan selected Cell glow with the thick outline and corner square, the red cycle glow, brass controls in one row.
  - Remove the "The Ledger" heading and reserve the space for the Instruction_Line and the Formula_Buttons that task 7 adds; set the grid sizes of the design for 3 by 3 Levels and the Sandbox.
  - Keep every accessibility feature: keyboard navigation, the real input, the Live_Region, distinct selection, focus and hover indicators, 44 px controls, reduced motion.
  - Tests: theme contrast pairs at least 4.5:1, `.c13-num` on plain integers only, selected and cycle attributes, controls still reachable and named; check in the browser that the Ledger column does not overflow for Level 1 and the Sandbox.
  - Commit.
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 20.2, 20.3, 21.1_

- [x] 7. Click rooms to build formulas, formula buttons, one instruction line and the live preview
  - **Owner update (read first):** `handovers/15-Reception-Desk-Brief.md` replaces the spreadsheet look with a reception desk (key rack, guest book line with chips, brass keys). Where it differs from this task or the design, the brief wins.

  - Add the optional `guide` field to `src/level/schema.ts` and `validate.ts` with exact field paths, add the `guide` of the design table to `levels/level-1.json` to `level-5.json` (nothing else in a Level file changes), and update the Level data test to the Requirement 17.11 rule.
  - Create `src/guide/draftEdit.ts` (`insertAt`, `backspaceAt`, `isFormulaDraft`, `dragRange`, `visibleButtons`) and `src/guide/instruction.ts` (`instructionFor` with the priority and the `steps`, `nudge` and `goal` rules); add `INSTRUCTION_COPY` and the button labels to `uiCopy.ts`; add `src/guide/` to the import-boundary test.
  - Replace `hover.ts` with the pointer helper (hover, click, drag; `preventDefault` on canvas `mousedown`) and add `onSlotClick`, `onSlotDrag` and `slotScreenRect` to the Hotel; wire them in `main.ts` to `Ledger.slotClicked` and `Ledger.slotDragged`, which insert into an `=` Draft or else call `game.clickCell`; insert on a grid click with an `=` Draft; shrug when an insert would pass 64 characters.
  - Create `src/ui/ledger/buttons.ts` (digit keypad and operator row from `snapshot.guide.buttons`, always `⌫` and the green `Enter ↵`, no blur on press, accessible names) and the Instruction_Line in place of the margin note, announced only on a commit, hint or Tutorial change; show `notes.solved` on the Complete_Card body.
  - Create `src/scene/preview.ts` (`previewScene`), add the `guide` block to `SceneState`, add `clickCell` and `setDraft` to the store, and show the preview in the Hotel (faint outline, faded value on the door plate, dashed preview Light_Path); nothing else in the Snapshot changes.
  - Tests: draftEdit and instruction unit tests (including the scripted player that solves Levels 1 to 3 by following the lines), validator tests for `guide`, pointer click and drag tests, Ledger insert and button tests, preview unit tests; Property 32 (insert at the cursor), Property 33 (dragged ranges) and Property 36 (preview changes nothing and matches the commit).
  - Commit.
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.10, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9, 15.10, 17.10, 17.11, 20.3, 21.1, 21.2, 21.3_

- [x] 8. Guided first level, gentle failure, the hint ladder and stars
  - Create `src/guide/tutorial.ts` (`stepTutorial`, `tutorialTargets`), `failure.ts` (`failureFor`, `isWrongTry`), `hints.ts` (`hintFor`, `hintPulse`, `autoHint`) and `stars.ts` (`starsFor`, `bestStars`, `totalStars`); add `TUTORIAL_LINES`, `SKIP_TUTORIAL_LABEL`, `FAILURE_LINES` and `STAR_COPY` to `uiCopy.ts`.
  - Create `src/state/guideState.ts` and wire it in `gameState.ts` with an injected `now()`: attempt clock, Wrong_Tries, hint presses, auto-hint after three, the Tutorial once per page load for Level 1, `skipTutorial`, `pulseHint`, best Stars per Level, and `scene.guide.say` and `coachCell`; classify commits with the existing parser.
  - Create `src/ui/guide/coach.ts` in the new `layout.overlaySlot`: dim layer at 45% with holes, glowing rings and the animated Pointing_Hand on the Tutorial targets (read every frame from `hotel.slotScreenRect` and the Ledger anchors), the Skip_Link, no dialog role and no focus trap; the ghost says each step line.
  - Show Failure_Lines in the Guest's Speech_Bubble for 6 s and announce them; pulse the Hint_Button after two Wrong_Tries and on the idle timer (which no longer opens the hint); show the Hint_Ladder text in the Instruction_Line.
  - Show the Stars on the Complete_Card (star shapes, "n of 3 stars", missing-star reasons, `notes.solved`) and the Level 5 Stars and the total on the End_Card; no Stars in the Sandbox or on a debug-solved start.
  - Tests: tutorial, failure, hints and stars unit tests, guideState tests with a fake clock, coach overlay tests, card star tests, idle timer change; Property 34 (stars), Property 35 (tutorial) and Property 37 (hints and failure lines respect the difficulty curve).
  - Commit.
  - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.9, 16.10, 16.11, 16.12, 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 20.1, 20.2, 20.3, 20.4, 21.1, 21.2_

- [x] 9. Title backdrop and parchment cards
  - Make `public/concept-art.jpg` from `docs/reference/cell-13.png` with `sips` (at most 1600 px wide, under 600 KB; retry at a lower quality if needed); never commit the source file.
  - Create `src/ui/cards/titleBackdrop.ts`: the full-frame image with `object-fit: cover` and the navy scrim in `layout.overlaySlot` while the Phase is `title`, the Ledger inert behind it, and a fallback to the live Hotel if the image fails; mount the Title_Card centred on the frame.
  - Restyle the Title_Card, Complete_Card and End_Card as Parchment in a Gold_Frame with at least 4.5:1 text contrast, keeping their copy, inline `role="region"`, slide and reduced-motion rules and the loading line.
  - Update README (the title backdrop is AI-generated concept art made by the author; everything else is generated in code apart from the credited CC0 models), `docs/asset-provenance.md` and the provenance note in `docs/kiro-development.md`.
  - Tests: backdrop shows only in `title`, hides on image error, is `aria-hidden`; card style contrast pairs; no `role="dialog"`; a static test that `public/concept-art.jpg` exists, is under 600 KB and that no file under `docs/reference/` is tracked.
  - Commit.
  - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 20.4, 21.1_

### Section 4: Screenshots, checks and documentation

- [ ] 10. Screenshots against the concept art, visual fixes, frame rate, README, Dev_Log and push
  - With the Browser_Checker at 1280 by 720, capture `mansion-title.png` (`?`, no interaction), `mansion-level1-lit.png` (`?title=0&level=1&solved=1`), `mansion-level2-solved.png` (`?title=0&level=2&solved=1`), `mansion-level4-haunted.png` (`?title=0&level=4`) and `mansion-level5-solved.png` (`?title=0&level=5&solved=1`) into `docs/screenshots/`; click "Mute" before any other interaction on every page you interact with; put each next to the Concept_Art, list the differences, fix the biggest one, and log what was fixed.
  - On one `?title=0` page (Mute first), play all five Levels with the mouse only, time the first play of Level 1 (under 20 s with the Tutorial), and check that the Ledger column does not overflow; log the results and fix any failure.
  - Measure the average fps over 5 s in the title view, Level 1 lit, Level 4 haunted and Level 5 solved, and record the numbers with the machine description in `docs/kiro-development.md`; fix or report anything under 30. Close the page when done.
  - Update README: the guided first level, clicking rooms, the Formula_Buttons, the instruction line, the Stars, the `guide` Level field with an example, the changed idle hint, the model credits and the title backdrop disclosure.
  - Add the final Dev_Log entry, run `npm test` and `npx tsc --noEmit` one last time, commit, push to `main`, confirm the Pages workflow succeeds and the live URL loads.
  - Then STOP and ask the user to review. Do not start another spec.
  - _Requirements: 1.10, 13.9, 16.13, 21.4, 21.5, 21.6, 21.7, 21.8, 21.9, 21.10_

## Notes

- The steering updates (`product.md`, `visual-design.md`) are committed together with this spec, before task 1 (Requirement 22.6). Nothing under `.kiro/settings/` or `.kiro/hooks/` changes.
- Task 1 only stores the Model_Library; nothing is placed until task 4, so the game looks the same after task 1 apart from the loading line.
- After task 2 the Mansion still uses the Spec 2 room colours where task 3 has not repainted them yet; that is expected.
- If a task needs a decision the spec does not make, stop and ask the user instead of choosing a wider scope.
