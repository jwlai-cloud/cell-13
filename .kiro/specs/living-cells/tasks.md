# Implementation Plan: Living Cells (Spec 1)

## Overview

Language: TypeScript (Vite, Vitest, fast-check, Three.js). Order of work follows the user rules: setup, public repo and Pages, pure logic with tests, the first-room visual anchor, then the rest of the game, then final browser verification and a stop for review.

Rules that apply to every sub-task below (not repeated in each one):

- **Commit**: when the sub-task is done, commit its changes to the Repository with a clear message. Never commit secrets (`.env`, tokens, keys). Never add `.kiro` to `.gitignore`.
- **Dev_Log**: append dated entries to `docs/kiro-development.md` for prompts used, decisions made, bugs caught and surprises, recording only what actually happened (Requirements 1.8, 6.2, 6.3). Before `docs/kiro-development.md` exists (sub-task 1.8), keep notes and write them in as soon as the file is created.
- **Dependencies**: stop and ask the user before adding any dependency outside Vite, TypeScript, Vitest, fast-check, Three.js and their type packages (Requirement 1.4).
- **Tests**: unit tests and property tests are required. No test sub-task is optional.
- **Scope**: do not start later specs (no SUM/IF/undo/save/ending/invoice, no Level 3 or later) (Requirements 18.1 to 18.3).

## Tasks

- [x] 1. Repository setup
  - [x] 1.1 Initialise git and add the MIT licence
    - Run `git init`; create `LICENSE` (MIT) at the root.
    - Commit; start no Dev_Log entry yet (file not created until 1.8).
    - _Requirements: 1.1, 1.8_

  - [x] 1.2 Create the initial README
    - Write `README.md` with the one-sentence pitch, run steps (`npm install`, `npm run dev`, `npm test`), play instructions, the supported formula features (integers 0 to 999 and Direct_References) and the not-yet-supported ones, the Level_Schema reference (every field, its type, a complete example Level), and the disclosure paragraph from `handovers/04-Cell-13-Design-Upgrade.md` (ChatGPT, Codex, Claude and OpenAI image tools used; all game code written in Kiro).
    - Leave a placeholder line for the Pages_Site URL, filled in at sub-task 2.3.
    - Commit.
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 1.3 Create `.gitignore`
    - List `node_modules`, `dist` and `.env`. Add no pattern that matches `.kiro` or anything inside it. Verify with `git check-ignore -v .kiro/specs` that it is not ignored.
    - Commit.
    - _Requirements: 1.5, 1.6_

  - [x] 1.4 Scaffold the Vite, TypeScript, Vitest, fast-check and Three.js project
    - Before installing, state the exact dependency list to the user and confirm it contains only Vite, TypeScript, Vitest, fast-check, Three.js and their type packages. Ask for approval if anything else seems needed.
    - Create `package.json`, `tsconfig.json`, `vite.config.ts` (with `base: '/cell-13/'`), `index.html`, `src/main.ts` stub, and the `src/`, `tests/unit`, `tests/property`, `tests/static`, `tests/performance`, `levels/` directories per the design File Layout.
    - Make `npm run dev` serve the Game and `npm test` run `vitest --run` once. Add one trivial passing test to prove `npm test` works and exits non-zero on failure.
    - The Game is a static site: no backend, accounts, API keys or runtime AI calls.
    - Commit.
    - _Requirements: 1.2, 1.3, 1.4, 1.7, 5.6, 17.4_

  - [x] 1.5 Write the five steering documents
    - `.kiro/steering/product.md`, `tech.md`, `structure.md` with front matter `inclusion: always`.
    - `tech.md` states that formulas are never evaluated with `eval`, `Function` or any dynamic code, that rendering reads evaluated state and never computes formulas, and records the import-boundary and tests-live-in-`tests/` rules from the design.
    - `visual-design.md` with conditional inclusion (`inclusion: fileMatch` for rendering, style and UI files such as `src/ui/**`, `**/*.css`). Content from handover 05: scene, palette (midnight blue `#101923`, brass `#b58a51`, ghost cyan `#68d9cb`, loop magenta `#e25cac`, oxblood red, warm amber), ledger, ghost, motion and signature-shot rules; the dread-then-relief principle; near-black opening Room, Eyes, Sign, Lightning, value-scaled Room glow, Guest wall drift and Trail, idle-hint knocks and creak, Easter_Egg_Value flicker.
    - `auditor-voice.md` with conditional inclusion for player-facing copy files (`src/auditor/**`, `levels/**`), describing the Night_Auditor's dry, tired voice and the rule that every note ends with the next thing to try.
    - Commit.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 1.6 Configure the Browser_Checker
    - Create `.kiro/settings/mcp.json` configuring the chrome-devtools MCP server, launched via `npx` so that nothing is added to `package.json`, with no secrets. Verify it starts; if it fails to start, report to the user and log it.
    - Commit.
    - _Requirements: 19.1, 19.2, 19.5_

  - [x] 1.7 Create the two hooks
    - Look up the current Kiro hook file format, then write two files in `.kiro/hooks`: one that runs the Evaluator property tests when a file under `src/evaluator/` is saved, and one that runs the Stored_Solution check for every Level when a file under `levels/` is saved.
    - Point each hook at the test files created in section 3 (for example `tests/property` and `tests/property/stored-solution-solves-level.test.ts`); confirm the hook commands still resolve after section 3 and adjust if names differ.
    - Commit.
    - _Requirements: 4.1, 4.2, 4.3_

  - [x] 1.8 Create the Dev_Log and asset provenance files
    - Create `docs/kiro-development.md` with a dated first entry that includes the notes from earlier sub-tasks (prompts, decisions, surprises that actually occurred).
    - Create `docs/asset-provenance.md` with a table header for licence and source of each font and third-party asset (rows added at sub-task 5.1).
    - Commit.
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 2. Public repository and Pages deployment
  - [x] 2.1 Check the GitHub account and wait for approval
    - Run `gh auth status` and show the active account to the user. Stop and WAIT for the user's explicit yes. Do not create or push anything until the user approves.
    - _Requirements: 5.1_

  - [x] 2.2 Create the public repository and push
    - After approval only: create the public GitHub repository `cell-13`, set `origin`, push. Confirm the MIT licence is shown in the repository About section.
    - Commit any resulting changes; append a Dev_Log entry.
    - _Requirements: 5.2, 5.3_

  - [x] 2.3 Add the GitHub Pages workflow and confirm the live URL
    - Create `.github/workflows/deploy.yml` that runs `npm test` before the build, then builds with Vite (base `/cell-13/`) and deploys via `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`, with `pages: write` and `id-token: write` permissions, on push to `main`. If `npm test` fails, the workflow fails and nothing is deployed.
    - Push, wait for the workflow to finish, fetch the public URL and confirm it loads. Write the URL into `README.md`. If Pages needs enabling in repository settings, tell the user what to click.
    - Commit.
    - _Requirements: 5.4, 5.5, 5.6_

- [x] 3. Pure logic with unit and property tests
  - [x] 3.1 Shared types and tokenizer
    - Define `CellAddress`, `GridShape`, `Diagnostic`, `Expr` and `Evaluation_Result` types in `src/evaluator/`; implement `tokenize` in `src/evaluator/tokenizer.ts` (never throws, defensive 64-character slice, unclassifiable input becomes an `invalid` token).
    - Write `tests/unit/evaluator/tokenizer.test.ts`: digit runs, `=` prefix, letters, mixed garbage, empty string.
    - Commit.
    - _Requirements: 9.1, 9.4, 9.10, 17.1_

  - [x] 3.2 Parser and Pretty_Printer
    - Implement `parse(text, grid)` in `src/evaluator/parser.ts` (empty, literal 0 to 999, `=` plus in-grid address; diagnostics name the Cell and reason) and `print(expr)` in `src/evaluator/printer.ts`.
    - Write `tests/unit/evaluator/parser.test.ts` and `printer.test.ts`: `""`, `"0"`, `"999"`, `"1000"`, `"-1"`, `"1.5"`, `"=A1"`, `"=Z9"` on a 6x6 grid, print forms.
    - Commit.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 17.1_

  - [x] 3.3 Property test: parser never throws
    - `tests/property/parser-never-throws.property.test.ts`, at least 100 runs, any string up to 64 characters.
    - **Property 2: Parser never throws and always returns a result**
    - **Validates: Requirements 9.10, 17.2**
    - Commit.

  - [x] 3.4 Property test: parse-print round trip
    - `tests/property/parse-print-roundtrip.property.test.ts` over generated valid texts (empty, 0 to 999, in-bounds reference).
    - **Property 3: Parse-print round trip**
    - **Validates: Requirements 9.9, 17.2**
    - Commit.

  - [x] 3.5 Dependency graph and Evaluator
    - Implement `buildGraph` in `src/evaluator/graph.ts` and `evaluate` in `src/evaluator/evaluate.ts`: iterative three-colour cycle detection, cycle diagnostics on cycle Cells and their dependants (value 0), dependency-order evaluation, empty and reference-to-empty give 0, `dependencies` carried on the result, bounded by 36 Cells and 36 hops per Cell. No `eval`, `Function` or `import(`.
    - Write `tests/unit/evaluator/graph.test.ts` and `evaluate.test.ts`: three-reference chain, self-reference, two-Cell cycle, dependant of a cycle, reference to empty, reference to literal.
    - Commit.
    - _Requirements: 9.6, 9.7, 10.1, 10.2, 10.3, 10.4, 10.5, 17.1_

  - [x] 3.6 Property test: evaluation terminates
    - `tests/property/evaluate-terminates.property.test.ts`: random grids up to 6x6 with texts up to 64 characters.
    - **Property 1: Evaluation always terminates on a bounded Grid**
    - **Validates: Requirements 10.4, 17.2**
    - Commit.

  - [x] 3.7 Property test: order independence
    - `tests/property/evaluation-order-independent.property.test.ts`: random grid plus permutation of Cell insertion order; results equal.
    - **Property 5: Evaluation is independent of Cell order**
    - **Validates: Requirements 10.6, 17.2**
    - Commit.

  - [x] 3.8 Property test: cycles caught
    - `tests/property/cycles-caught.property.test.ts`: inject cycles of length 1 to 6; every cycle Cell and dependant gets a `cycle` diagnostic and value 0.
    - **Property 7: Cycles are always caught and never hang**
    - **Validates: Requirements 10.5**
    - Commit.

  - [x] 3.9 Property test: empty reference resolves to zero
    - `tests/property/empty-reference-is-zero.property.test.ts`.
    - **Property 8: Empty and absent references resolve to zero**
    - **Validates: Requirements 9.3, 10.3**
    - Commit.

  - [x] 3.10 Property test: invalid text diagnosed
    - `tests/property/invalid-text-diagnosed.property.test.ts`: out-of-range numbers, negatives, decimals, malformed and out-of-grid references; diagnostic address equals the Cell and reason is non-empty.
    - **Property 9: Out-of-range and malformed text always produces a diagnostic naming the Cell**
    - **Validates: Requirements 9.4, 9.5**
    - Commit.

  - [x] 3.11 Level schema and validator
    - Implement `LevelSchema` types in `src/level/schema.ts` and `validateLevel` in `src/level/validate.ts`: top-down validation (schema version, grid, initialCells, rooms, guests, objectives, storedSolution, notes), first failure returns a precise field path such as `rooms[1].cell`; supported objective kinds `roomLit` and `guestReachesRoom`; guest trait limited to hat, suitcase, monocle; no random values. A JSON syntax error converts to the same failure shape at the load boundary.
    - Write `tests/unit/level/validate.test.ts`: valid fixture passes; missing `schemaVersion`; unsupported version; Room Cell outside Grid; unknown `roomId` in an objective; bad trait; field paths are exact.
    - Commit.
    - _Requirements: 11.1, 11.2, 11.3, 11.7, 11.8, 17.1_

  - [x] 3.12 Property test: Level round trip
    - `tests/property/level-roundtrip.property.test.ts` with a `LevelSchema` generator: stringify, parse, validate gives an equal Level.
    - **Property 4: Level save/load round trip**
    - **Validates: Requirements 11.6, 17.2**
    - Commit.

  - [x] 3.13 Level 1 and Level 2 JSON files with Auditor copy
    - Create `levels/level-1.json` ("Lights On": Room B2, one Guest with a fixed trait, `roomLit` objective, stored solution, `notes.opening/hint/solved`) and `levels/level-2.json` ("The Corridor": lit Source_Room, unlit Target_Room, a fixed Guest and trait, `guestReachesRoom` objective, stored solution `=A1` style, notes). All Auditor notes end with the next thing to try, in the voice from `auditor-voice.md`.
    - Both must pass `validateLevel`. Add a unit test that loads both files.
    - Commit.
    - _Requirements: 11.5, 11.7, 12.1, 13.1, 13.10, 14.1, 14.3, 14.7_

  - [x] 3.14 Objective checker
    - Implement `checkObjectives` in `src/level/objectives.ts` (`roomLit`; `guestReachesRoom` only while the source is lit, `dependencies.get(target)` contains the source address, and the target value is greater than 0).
    - Write `tests/unit/level/objectives.test.ts`: plain number equal to source value does not meet it; reference with lit source does; source unlit makes it false again.
    - Commit.
    - _Requirements: 11.8, 13.8, 13.9, 17.1_

  - [x] 3.15 Property test: reference versus plain number
    - `tests/property/reference-vs-number-lighting.property.test.ts`.
    - **Property 11: Target Room lighting via reference versus plain number**
    - **Validates: Requirements 13.8, 13.9**
    - Commit.

  - [x] 3.16 Property test: Stored_Solution solves each Level
    - `tests/property/stored-solution-solves-level.test.ts`: for each file in `levels/`, apply `storedSolution` to `initialCells`, evaluate, assert all objectives met. Confirm hook from 1.7 runs this file.
    - **Property 6: Every Level's Stored_Solution solves that Level**
    - **Validates: Requirements 11.4, 17.2**
    - Commit.

  - [x] 3.17 Scene state derivation
    - Implement `deriveSceneState` in `src/scene/deriveSceneState.ts`: `rooms[]` (lit, value), `corridors[]` from dependency edges between Room-bound Cells only (independent of objectives), `guests[]` (home Room unless a `guestReachesRoom` dependency condition holds, then the target Room), `levelComplete`, `easterEggFlickerTick`. Pure function, no DOM.
    - Write `tests/unit/scene/deriveSceneState.test.ts`: Corridor appears exactly when an edge links two Rooms regardless of objectives; plain number removes it; Guest moves home to target; value 0 is unlit; Easter egg tick increments.
    - Commit.
    - _Requirements: 10.8, 12.4, 13.2, 13.3, 13.4, 13.10, 17.1_

  - [x] 3.18 Property test: Corridors from dependency edges
    - `tests/property/corridor-from-dependency-edge.property.test.ts`.
    - **Property 12: A Corridor exists exactly for each Room-to-Room dependency edge**
    - **Validates: Requirements 13.2, 13.4**
    - Commit.

  - [x] 3.19 Pitch mapper
    - Implement `valueToFrequency` and `PENTATONIC_SEMITONES` in `src/audio/pitch.ts` (pure, no WebAudio): `step = floor(value*20/1000)`, degree and octave split, `root * 2^(semitone/12)`.
    - Write `tests/unit/audio/pitch.test.ts`: value 0 gives the root; value 50 is higher than 0; 999 is the highest step; every result is on the scale; mapping identical on repeat calls.
    - Commit.
    - _Requirements: 15.4, 15.8, 17.1_

  - [x] 3.20 Property test: pitch monotonic and on scale
    - `tests/property/pitch-monotonic-on-scale.property.test.ts`.
    - **Property 10: Pitch mapping is monotonic and always on the scale**
    - **Validates: Requirements 15.8**
    - Commit.

  - [x] 3.21 Static tests
    - `tests/static/no-dynamic-code.test.ts`: fail if any file under `src/evaluator/` contains a call `eval(`, `Function(` or `import(`. Match calls only (the name followed by an opening parenthesis), so words such as "evaluate" or "evaluator" do not fail the test.
    - `tests/static/import-boundary.test.ts`: ignore `import type`; fail on value imports of `three`, `src/ui/` or `src/audio/` inside `src/evaluator/` and `src/level/`; fail on value imports from `src/evaluator/` or `src/level/` inside `src/ui/hotel/` and `src/ui/ledger/`; fail if `src/evaluator/` or `src/level/` reference `window.`, `document.` or `localStorage`. Temporarily introduce a violation to prove each assertion can fail, then remove it.
    - Commit.
    - _Requirements: 9.7, 10.8, 17.6_

  - [x] 3.22 Evaluator benchmark
    - `tests/performance/evaluate.bench.ts` (or a timed test): full 36-Cell grid with a reference chain evaluates in under 16 ms; included in `npm test` as a timed assertion so it runs in the normal run.
    - Commit.
    - _Requirements: 10.7_

- [x] 4. Checkpoint - pure logic complete
  - Run `npm test`; ensure all tests pass, ask the user if questions arise. Append a Dev_Log entry. Record any fast-check failing seeds as regression cases.
  - _Requirements: 17.3, 17.4_

- [x] 5. Visual quality anchor: one finished-looking room
  - [x] 5.1 Vendor self-hosted fonts
    - After confirming no new npm dependency is needed, download JetBrains Mono, IM Fell English and Caveat `.woff2` files (SIL OFL) into `public/fonts/`, add `@font-face` rules, and record licence and source URL for each in `docs/asset-provenance.md`. No font or asset loads from a CDN or external URL.
    - Commit.
    - _Requirements: 6.4, 6.5, 8.6_

  - [x] 5.2 Hotel root, fixed camera and post-processing
    - Implement `src/ui/hotel/Hotel.ts`: `THREE.Scene`, one `PerspectiveCamera` fixed at about 40 degrees, no controls, render loop, and `EffectComposer` chain from `three/examples/jsm` (RenderPass, UnrealBloomPass, custom vignette and film-grain ShaderPass, OutputPass). At most one shadow-casting light. Palette from `visual-design.md`. Hotel reads only `SceneState`, never the Evaluator.
    - Commit.
    - _Requirements: 10.8, 16.1, 16.2, 16.3, 16.4_

  - [x] 5.3 Room part
    - Implement `src/ui/hotel/parts/room.ts` (`createRoomPart`): box geometry placed from `rooms[].position`, floor label drawn to a `CanvasTexture` with the self-hosted font (no `TextGeometry`), near-black cold unlit state, warm flickering amber light when lit, fog, bloom on windows. Light intensity monotonic in value with 999 at least 3 times 1.
    - Commit.
    - _Requirements: 12.1, 12.2, 12.9, 16.2, 16.3, 16.14_

  - [x] 5.4 Guest part with Eyes
    - Implement `src/ui/hotel/parts/guest.ts` (`createGuestPart`): slightly see-through sheet, two eye dots, soft cyan glow, bobbing, hat/suitcase/monocle traits, no brand mark. In the Room part add the blinking Eyes shown only while unlit (visible within 5 seconds of start, removed when lit). Hotel root owns one Guest part per `guestId`.
    - Commit.
    - _Requirements: 12.3, 12.7, 12.8, 16.5, 16.14_

  - [x] 5.5 Screenshot the first room and compare with `visual-design.md`
    - Add a temporary or permanent dev harness (the debug entry arrives in 7.3) that renders Level 1's Room dark and lit. Use chrome-devtools at 1280 by 720 to load the running Game and capture screenshots of both states. Compare against `visual-design.md` and `docs/reference/cell-13.png`, list mismatches, fix them, and re-capture until none remain. Log findings. If the Browser_Checker fails, report it to the user and log it.
    - Commit.
    - _Requirements: 16.2, 16.8, 19.3, 19.5_

- [~] 6. Checkpoint - first room approved
  - Ensure all tests pass, ask the user if questions arise. Show the user the first-room screenshots.

- [x] 7. Ledger, Levels 1 and 2, Auditor, sound and atmosphere
  - [x] 7.1 Layout root, letterbox and blur bands
    - Implement `src/ui/layout/Layout.ts`: 16:9 container with Ledger left 30% and Hotel right 70%, uniform `transform: scale` to fit, centred, letterbox bars, usable at 1280 by 720, no modals. Add top and bottom CSS blur-band overlays with `backdrop-filter` and gradient mask.
    - Commit.
    - _Requirements: 7.1, 7.2, 7.4, 7.7, 16.2_

  - [x] 7.2 Game state and evaluation pipeline wiring
    - Implement `src/state/gameState.ts` and `src/main.ts`: load Level 1 through `validateLevel`, hold `cellTexts`, selection, `levelIndex`, reduced-motion and mute flags; on commit run evaluate, objectives, scene state, then notify Ledger, Hotel, Audio and Auditor. Start with B2 selected, the first Auditor note visible and the Sign visible, with no menu or title screen.
    - Add a unit test for the pipeline using fake renderers.
    - Commit.
    - _Requirements: 7.3, 7.4, 7.6, 10.8, 11.2_

  - [x] 7.3 Debug query entry
    - Implement a query parser in `src/state/debugQuery.ts` that reads `?level={1|2}&solved={0|1}&flash={0|1}` at boot. Unknown or invalid values fall back to the defaults (level 1, solved 0, flash 0) without throwing.
    - When `level` is given, jump straight to that Level. When `solved=1`, apply that Level's Stored_Solution before the first render. When `flash=1`, force the Lightning flash on the first frame.
    - Document the query in `README.md`.
    - Write `tests/unit/state/debugQuery.test.ts` covering valid values, missing parameters and invalid values.
    - Commit.
    - _Requirements: 11.4, 16.8, 18.4, 19.3_

  - [x] 7.4 Ledger grid, editing and flash
    - Implement `src/ui/ledger/Ledger.ts` and `cell.ts`: HTML grid with the fonts, click selects with a visible indicator, typing enters edit mode, Enter commits and evaluates once, Escape discards, arrows move selection, input capped at 64 characters, changed Cell flashes, affected Cells flash in dependency order, red-ink stamps for diagnostics (no pop-ups).
    - Write `tests/unit/ui/ledger.test.ts` for Enter, Escape, arrows and the stamp.
    - Commit.
    - _Requirements: 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 12.6, 13.5, 17.1_

  - [x] 7.5 Ledger accessibility
    - Add visible focus indicator distinct from the selection indicator and not colour-only; `aria-label` per Cell ("B2, empty", "B2, 5", "B2, formula =A1, value 5") including diagnostic reasons; Live_Region (`aria-live="polite"`) in `src/ui/ledger/liveRegion.ts`.
    - Extend `tests/unit/ui/ledger.test.ts` for accessible names and the diagnostic text.
    - Commit.
    - _Requirements: 20.1, 20.2, 20.3, 20.4_

  - [x] 7.6 Level 1 "Lights On" behaviour
    - Wire Hotel to `SceneState`: commit 1 to 999 to B2 lights the Room amber within 0.2 s, reveals the standing Guest with its trait, removes Eyes; 0 or empty returns the Room to dark; objective met plays the solved chord hook, warms the Hotel briefly and advances to Level 2 with no menu. Implement Level loading and progression in `main.ts` (reset cells to the next Level's `initialCells`; Level 2 stays on its solved state, no ending). Show a red-ink stamp naming the field when a Level file is invalid.
    - Add unit tests for progression and invalid-Level stamp text.
    - Commit.
    - _Requirements: 11.2, 11.3, 12.1, 12.2, 12.3, 12.4, 12.5, 12.8, 12.9, 18.2, 18.3_

  - [x] 7.7 Corridor part and Level 2 "The Corridor"
    - Implement `src/ui/hotel/parts/corridor.ts`: grows over 0.6 s with a small overshoot and a dust puff; Hotel root creates a Corridor when a `corridors[]` entry appears and disposes it when it disappears. Level 2 starts with a lit Source_Room, an unlit Target_Room and no Corridor. Committing a plain number does not complete the Level.
    - Commit.
    - _Requirements: 13.1, 13.2, 13.4, 13.8, 13.9_

  - [x] 7.8 Guest walk, wall drift and Trail
    - In the Guest part and Hotel root: when `guests[].roomId` changes, walk the Guest along the Corridor, drift through the destination wall into the Room, spawn a faint Trail that fades within 1.5 s. Level 2 completes (chord, no ending) once the objective is met and the Guest has arrived.
    - Commit.
    - _Requirements: 13.3, 13.6, 13.10, 16.13_

  - [x] 7.9 Night Auditor
    - Implement `src/auditor/selectNote.ts` and `src/auditor/rules.ts` (global rules: Easter egg first, invalid input, cycle; then the Level's `notes`). Every note ends with the next thing to try. Ledger margin shows red-ink handwriting with a stroke animation of at most 1.5 s and the full text goes to the Live_Region. Idle timer: after 20 s with no edit, play three knocks and a creak, then write the hint. First note visible at load.
    - Write `tests/unit/auditor/selectNote.test.ts`: rule order, every note ends with a next step, the exact text "We do not say that number here." for 13.
    - Commit.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.9, 15.9, 20.4_

  - [x] 7.10 Audio engine
    - Implement `src/audio/engine.ts` with WebAudio only (no audio files): thud after each committed evaluation, a short chime per Room at `valueToFrequency` pitch when it lights or changes (no continuous tone), solved chord, three knocks and creak, Mute_Button, create and resume the context on the first pointerdown or keydown and retry if blocked.
    - Write a unit test with a fake `AudioContext` for mute, chime on lit change, and resume-on-gesture.
    - Commit.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.9_

  - [x] 7.11 Sign part
    - Implement `src/ui/hotel/parts/sign.ts`: "CELL 13" roof sign (canvas texture from the heading font), flickering from load, steady when reduced motion is on. At least one visible animation starts in the Hotel within 5 s of load.
    - Commit.
    - _Requirements: 7.5, 16.11_

  - [x] 7.12 Lightning part
    - Implement `src/ui/hotel/parts/lightning.ts`: whole-Hotel flash every 20 to 40 s revealing a silhouette in an unlit window; disabled under reduced motion.
    - Commit.
    - _Requirements: 16.12_

  - [x] 7.13 Easter egg
    - On committing 13 to any Cell: flicker every Hotel light for 1 s, play the Auditor note containing "We do not say that number here.", keep accepting input and evaluate 13 as an ordinary number. Under reduced motion, skip the flicker.
    - Add a unit test that 13 evaluates normally and input remains accepted.
    - Commit.
    - _Requirements: 12.10, 12.11, 14.9, 16.9_

  - [x] 7.14 Reduced motion and controls
    - Add the reduced-motion switch and Mute_Button (real keyboard-reachable controls with accessible names). Read `prefers-reduced-motion` at load. When on: disable bobbing, flicker (Sign and Easter egg), grain animation, Lightning, Eyes blinking and Trail (Eyes shown steadily); show Corridor change and Guest arrival without overshoot, dust or walking; show Auditor notes without the stroke animation (text still announced); skip the level-warm transition.
    - Add unit tests for the initial state from `matchMedia` and for the switch.
    - Commit.
    - _Requirements: 13.7, 14.8, 16.6, 16.9, 16.10, 20.5_

  - [x] 7.15 Non-colour signals and final visual pass
    - Confirm every state has both a colour and a non-colour signal (shape, text or sound). Use chrome-devtools at 1280 by 720 to capture the dark, lit, Level 2 corridor and Lightning states; compare each with `visual-design.md`; fix mismatches.
    - Commit.
    - _Requirements: 16.6, 16.8, 19.3_

- [x] 8. Checkpoint - game complete
  - Run `npm test`; ensure all tests pass, ask the user if questions arise.

- [ ] 9. Final verification and stop for review
  - Carried out later under charm task 30, haunting tasks 11 and 12 and mansion task 10; see the development log.
  - [x] 9.1 Play both Levels from their Stored_Solutions in the browser
    - With chrome-devtools at 1280 by 720, load the running Game, apply Level 1's Stored_Solution by typing in the Ledger, confirm advance to Level 2, apply Level 2's Stored_Solution, confirm completion. Capture screenshots of each Level start and solved state. Report any Browser_Checker failure and log it.
    - Commit screenshots under `docs/` if small.
    - _Requirements: 11.4, 18.4, 19.4, 19.5_

  - [~] 9.2 Record frame rates
    - Carried out later under charm task 30, haunting tasks 11 and 12 and mansion task 10; see the development log.
    - At 1280 by 720, measure average fps in the initial dark Level 1 state, the lit state and during a Lightning flash (use `?flash=1`). Record the three numbers and the machine description in `docs/kiro-development.md`. Fix or report if any is under 30.
    - Commit.
    - _Requirements: 16.7, 16.14_

  - [~] 9.3 Final documentation, deploy and stop
    - Carried out later under charm task 30, haunting tasks 11 and 12 and mansion task 10; see the development log.
    - Update `README.md` (Pages URL, supported and unsupported features, debug query). Push, confirm the Pages workflow succeeds and the live URL loads. Final Dev_Log entry. Run `npm test` one last time.
    - Then STOP and ask the user to review. Do not start another spec.
    - Commit.
    - _Requirements: 2.4, 5.5, 6.2, 18.4_

## Notes

- All tasks are required; there are no optional (`*`) sub-tasks, per the user's rules.
- Every sub-task ends with a commit and a dated Dev_Log append, as stated in the Overview.
- Property tests each reference the property number from the design and run at least 100 iterations.
- Tests live only under `tests/`, mirroring `src/`.
- Sub-task 2.1 and the stop in 9.3 are user gates: do not proceed without the user's reply.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["1.6"] },
    { "id": 6, "tasks": ["1.7"] },
    { "id": 7, "tasks": ["1.8"] },
    { "id": 8, "tasks": ["2.1"] },
    { "id": 9, "tasks": ["2.2"] },
    { "id": 10, "tasks": ["2.3"] },
    { "id": 11, "tasks": ["3.1"] },
    { "id": 12, "tasks": ["3.2"] },
    { "id": 13, "tasks": ["3.3"] },
    { "id": 14, "tasks": ["3.4"] },
    { "id": 15, "tasks": ["3.5"] },
    { "id": 16, "tasks": ["3.6"] },
    { "id": 17, "tasks": ["3.7"] },
    { "id": 18, "tasks": ["3.8"] },
    { "id": 19, "tasks": ["3.9"] },
    { "id": 20, "tasks": ["3.10"] },
    { "id": 21, "tasks": ["3.11"] },
    { "id": 22, "tasks": ["3.12"] },
    { "id": 23, "tasks": ["3.13"] },
    { "id": 24, "tasks": ["3.14"] },
    { "id": 25, "tasks": ["3.15"] },
    { "id": 26, "tasks": ["3.16"] },
    { "id": 27, "tasks": ["3.17"] },
    { "id": 28, "tasks": ["3.18"] },
    { "id": 29, "tasks": ["3.19"] },
    { "id": 30, "tasks": ["3.20"] },
    { "id": 31, "tasks": ["3.21"] },
    { "id": 32, "tasks": ["3.22"] },
    { "id": 33, "tasks": ["4"] },
    { "id": 34, "tasks": ["5.1"] },
    { "id": 35, "tasks": ["5.2"] },
    { "id": 36, "tasks": ["5.3"] },
    { "id": 37, "tasks": ["5.4"] },
    { "id": 38, "tasks": ["5.5"] },
    { "id": 39, "tasks": ["6"] },
    { "id": 40, "tasks": ["7.1"] },
    { "id": 41, "tasks": ["7.2"] },
    { "id": 42, "tasks": ["7.3"] },
    { "id": 43, "tasks": ["7.4"] },
    { "id": 44, "tasks": ["7.5"] },
    { "id": 45, "tasks": ["7.6"] },
    { "id": 46, "tasks": ["7.7"] },
    { "id": 47, "tasks": ["7.8"] },
    { "id": 48, "tasks": ["7.9"] },
    { "id": 49, "tasks": ["7.10"] },
    { "id": 50, "tasks": ["7.11"] },
    { "id": 51, "tasks": ["7.12"] },
    { "id": 52, "tasks": ["7.13"] },
    { "id": 53, "tasks": ["7.14"] },
    { "id": 54, "tasks": ["7.15"] },
    { "id": 55, "tasks": ["8"] },
    { "id": 56, "tasks": ["9.1"] },
    { "id": 57, "tasks": ["9.2"] },
    { "id": 58, "tasks": ["9.3"] }
  ]
}
```
