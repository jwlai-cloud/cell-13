# Design Document

## Overview

Spec 4, "Mansion", repaints Cell 13 toward its concept art and makes the first minutes impossible to get lost in. The hotel becomes a crooked Victorian mansion at night, built in code, furnished with CC0 models, lit by warm amber lights and seen from slightly below. Rooms that hold a value glow with a cyan neon outline, references draw a cyan light path that the ghost rides, and a loop draws a ring of chasing hot-pink arrows. The ledger becomes parchment in a gold frame on red velvet. Level 1 becomes a three-step tutorial, the player can build every formula by clicking rooms and big buttons, one plain line always says what to do next, a wrong answer is explained by the ghost, hints grow with the level, and each level awards up to three stars. The concept art becomes the title backdrop.

The pipeline keeps its shape:

`Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`

Two side inputs are added, both outside the evaluator: the Model_Library (static assets the Hotel places) and the Guide (pure play-help logic that reads evaluated state and Draft text and never changes a Cell, objective or diagnostic).

Design goals, in priority order:

1. **Nothing breaks**: the evaluator, the objective checker, every objective, initial Cell and Stored_Solution stay unchanged. Every Spec 1 to 3 test that this spec does not intentionally change keeps passing.
2. **Always playable**: tasks are ordered so that after each one the game runs, all five Levels and the Sandbox are solvable, and `npm test` passes. A missing model never blocks play.
3. **Look like the art**: night palette, irregular silhouette, wine rooms behind arches, brass and amber, the three signature effects, parchment ledger.
4. **Never lost**: one instruction line, clickable rooms, buttons for every symbol a level needs, a live preview, gentle failure lines, a hint ladder and a tutorial.
5. **Small, testable parts**: new logic is pure (`src/guide/`, `src/scene/preview.ts`, the shell layout, the camera framing, the model manifest); Three.js, WebGL, GLTF loading and the DOM stay at the edges and are tested with fakes.

### Reuse map

| Existing module | How Spec 4 reuses it |
|---|---|
| `src/evaluator/*`, `src/level/objectives.ts` | Unchanged. |
| `src/level/schema.ts`, `validate.ts` | Optional `guide` field with exact field paths. `schemaVersion` stays `1`. |
| `src/level/goals.ts` | Unchanged; the Guide reads its `nextTargetCell` result from the Snapshot. |
| `src/scene/deriveSceneState.ts` | Gains an empty `guide` block (`say`, `coachCell`, `preview`) that the wiring fills. Still the only input to the Hotel besides static geometry and models. |
| `src/state/gameState.ts`, `flow.ts`, `debugQuery.ts` | Guide state (tutorial, attempt, hints, stars), Draft preview, click events, injected clock. Flow and debug query unchanged. |
| `src/ui/hotel/Hotel.ts` | Same composition root. Facade becomes the Mansion; new parts plug in with the `createXPart` + `tick` + `dispose` shape. New API: `onSlotClick`, `onSlotDrag`, `slotScreenRect`, `setModels`. |
| `src/ui/hotel/parts/facade.ts` | Becomes the Mansion root: same `FacadePart` fields (`bounds`, `signPosition`, `chimneyTops`, `eave`, `windowSpots`, `setHaunt`, `tick`) plus `frameBox`, `railY`, `bayFront`, `dormer`, `lanternSpots`, `stairSteps`. |
| `parts/room.ts`, `props.ts` | Arch opening, wine wallpaper, curtains, point light, Neon_Outline. Primitive props stay as the model fallback. |
| `parts/corridor.ts` | Becomes the Light_Path (same place in the flow, same `curve` for the ride). |
| `parts/guest.ts` | `moveAlong` gains a ride pose; `runLoop` rides the Loop_Ring curve. |
| `parts/thirteenth.ts`, `finale.ts` | The room moves into the central Dormer; the unfold becomes shutters opening. Timeline unchanged. |
| `parts/backdrop.ts`, `fog.ts`, `lightning.ts`, `eyes.ts`, `shadow.ts` | Night palette, clouds, Far_Castles; fog colour and place. Haunt behaviour unchanged. |
| `hover.ts` | Becomes a pointer helper that also reports click and drag. |
| `src/ui/ledger/*`, `src/ui/cards/*`, `src/ui/layout/Layout.ts` | Parchment, Gold_Frame and Velvet CSS; Instruction_Line replaces the margin note; Formula_Buttons; cards restyled with Stars; Layout gains a full-frame `overlaySlot`. |
| `src/auditor/uiCopy.ts`, `rules.ts`, `idleTimer.ts` | New copy as data (instructions, failure lines, tutorial lines, star copy, loading line). Cycle and Easter egg notes unchanged. Idle timer now pulses Hint. |
| `src/audio/*` | Unchanged. Existing effects (`pop`, `sparkle`, `nudge`) are reused; no new sound type. |
| `tests/` layout, fake canvas, fake `AudioContext`, property conventions | Reused. A fake GLTF load function is added. |

### Decisions

| Topic | Finding | Decision |
|---|---|---|
| Scope rule | The brief bans changes to "game logic, levels or tests of logic", but its play section allows "UI code and level text, not the evaluator", and asks for per-level buttons and a Level 5 hint ladder. | Evaluator, objectives, `initialCells` and `storedSolution` stay frozen. Levels gain one optional `guide` field (interface and copy only). Play help lives in a new pure `src/guide/` folder. Logged in the Dev_Log. |
| Where play-help logic lives | `src/level/` is pure but owns level semantics; `src/ui/ledger/` may not value-import `src/level/`. | New `src/guide/` folder, pure, with only `import type` from `src/level/` and `src/evaluator/`. The Ledger, the cards and the wiring may value-import it. The import-boundary test covers it. |
| Text kind of a commit | Failure lines need to know whether the Player typed a number, a reference or a SUM. `src/guide/` may not parse. | The wiring (`src/state/guideState.ts`) classifies with the existing parser and passes a `CommitKind` to the pure functions. |
| Draft ownership | The Draft lives in the Ledger model; `onBlur` cancels the edit. A click on the canvas or a button would blur the input. | Formula_Buttons and the Hotel canvas call `preventDefault()` on `mousedown` so focus stays in the Formula_Bar (the Ledger cells already do this). The Ledger owns insertion; the Hotel only reports Cell addresses. |
| Drag that is not a straight line | The evaluator accepts only one-row or one-column ranges. | `dragRange` snaps to the longer direction from the press Cell and orders the ends top or left first. Equal lengths prefer the row. |
| Live preview | Rendering may not evaluate. | `src/scene/preview.ts` (pure, may import the evaluator) evaluates a copy of the Cells with the Draft and returns the would-be value, lit flag and new corridors. The wiring calls it on each Draft change and puts it in `scene.guide.preview`. Nothing else in the Snapshot changes. |
| Instruction line vs. Auditor notes | The brief moves the Auditor's dry remarks to the Complete_Card, but the cycle note (Spec 3) and the Easter egg note are important feedback. | The Instruction_Line shows, by priority: Tutorial line, cycle note (haunt ink), Easter egg note, open hint, then the mode instruction. `notes.solved` moves to the Complete_Card body. `notes.opening` is the `nudge` instruction of Level 4 and stays in Level files. |
| Failure feedback vs. counting | The brief: "A wrong answer never just does nothing", and "after two wrong tries the Hint button pulses". Breaking the Level 4 loop with `0` is progress (the loop goal ticks) but still deserves a word. | Every unsolved, calm commit gets a Failure_Line. Only a Wrong_Try (no more objectives met than before) counts toward the hint pulse and the auto-hint. |
| Idle timer | Spec 1 opens the hint after 20 s idle. The new Stars rule "no hint" would punish a slow reader. | The idle timer plays the nudge bell and pulses the Hint_Button. Only a press or the third Wrong_Try opens a hint. Logged as an intentional change. |
| Model packs | Both are CC0 by the brief, but the licence must be read from the clone. File names in the packs could not be fetched while writing this design. | Task 1 reads `LICENSE.txt` first, then fills the Model_Manifest with the real file names. The role list below is fixed; the file column says which file kind is expected. |
| Model loading and Start | Models must be ready before Start. `title=0` skips the card. | A loader with an injected load function fills the Model_Library and reports progress. The Start button is disabled with a loading line until done. With `title=0` the game starts at once and the Hotel places models when they arrive. |
| Model look | KayKit models share one colour atlas texture per pack. Replacing colours would erase the atlas detail. | Convert each material to `MeshToonMaterial` with the same `map`, then multiply its colour by a per-role tint toward the Palette (wine, dark wood, brass). Dim toward unlit teal while the Room is unlit. |
| Point lights | Each extra light costs every fragment, and changing the light count recompiles shaders. | Lights are created on `loadLevel` and only their intensity changes. At most 12 point lights: one per Room in a 3 by 3 Level (at most 9) and 3 Lantern lights. The Sandbox (36 Slots) uses emissive glow only. |
| Bloom only on sources | The Spec 2 bloom threshold is 0.98 so faces stay crisp. | Keep the threshold. Light sources (windows, lanterns, candles, neon, path, ring) use `toneMapped: false` materials with colour above 1, so only they cross it. Strength 0.4 (was 0.3), at most 0.45. |
| Camera from below | Rooms must stay 140 px wide and the yard must not cover rooms. | Frame the room grid, the Mansard and the central Dormer (not the whole Shell). Camera 10 degrees to the side and 5 degrees below the grid centre. The building stands on a 1.0-unit stone plinth, and the Yard sits in front, below the room line; a projection test checks no overlap. |
| Drift | A moving camera can break hover and the coach ring. | Hover and click raycast every frame from the live camera. `slotScreenRect` is read every frame by the Coach_Mark layer. Drift is at most 2 by 1 degrees with a 24 s period. |
| Thirteenth_Room | In Spec 3 it pops up above the roof and needs head room above the Sign. | It lives behind the shutters of the large central Dormer. The Finale timeline is unchanged; `unfold` swings the shutters and lights the Dormer gold. No extra head room. |
| Sign | The art has no sign; the steering says the Sign is the only title in the playing view. | Keep the Sign as a dark wood and brass plaque with amber letters on the Mansard front, under the central Dormer. |
| Branch_Frame | Branches "in the corners of the frame" must stay in the corners at every Drift angle. | Branches are children of the camera, so they stay fixed on screen. |
| Ledger fit | Instruction line, goal bar, formula bar, up to three rows of buttons, grid, footer and controls must fit 720 px. | Drop the "The Ledger" heading (the art has none, the Sign is the title). Digits form a 5-wide keypad of two rows; operators form one row. Controls stay in one row of brass buttons with the volume slider. The browser check measures overflow. |
| Title backdrop | The art is 2.8 MB PNG and wider than 16:9. | `sips` (built into macOS) writes `public/concept-art.jpg` at 1600 px wide, JPEG quality 70; fall back to quality 55 if over 600 KB. Shown with `object-fit: cover` over the full frame with a navy scrim. |
| Steering | `product.md` says "no image, model or audio files" and `visual-design.md` retires the concept art's mood. | Both are updated in the same commit as this spec: the CC0 models and the title backdrop are the only non-code art, and the art direction now follows the concept art. |

## Architecture

### High-level module map

```mermaid
graph TD
    subgraph Core Logic - pure
        Eval[Evaluator - unchanged]
        Obj[Objectives - unchanged]
        Scene[deriveSceneState + guide block]
        Preview[scene/preview.ts]
        Guide[src/guide: draftEdit, tutorial, instruction, failure, hints, stars]
        ShellLayout[shell/layout.ts]
        Framing[camera framing]
        Manifest[models/manifest.ts]
    end

    subgraph Wiring
        GameState[gameState + guideState + injected clock]
        Main[main.ts]
    end

    subgraph Browser Layer - Ledger and Cards
        LedgerUI[Ledger: parchment, instruction line, buttons, insert]
        Coach[Coach_Mark overlay]
        Cards[Title backdrop, cards with stars]
    end

    subgraph Browser Layer - Hotel - Three.js
        HotelRoot[Hotel root]
        Mansion[Mansion shell: tiers, mansard, dormers, turrets, tower, stairs]
        Rooms[Rooms: arches, wallpaper, lights, neon outline]
        Models[Model_Library: GLTFLoader, place, tint]
        Yard[Yard, lanterns, branches]
        Path[Light_Path]
        Ring[Loop_Ring]
        Sky[Night sky, clouds, far castles]
        Pointer[pointer: hover, click, drag]
    end

    LevelJSON[Level JSON + guide] --> GameState
    LedgerUI -- commit, draft, click --> GameState
    GameState --> Eval --> Obj
    Eval --> Scene
    GameState --> Preview
    GameState --> Guide
    LedgerUI --> Guide
    Scene --> HotelRoot
    Preview --> Scene
    Manifest --> Models --> HotelRoot
    ShellLayout --> Mansion
    Framing --> HotelRoot
    HotelRoot --> Mansion
    HotelRoot --> Rooms
    HotelRoot --> Yard
    HotelRoot --> Path
    HotelRoot --> Ring
    HotelRoot --> Sky
    Pointer -- cell address --> LedgerUI
    GameState --> LedgerUI
    GameState --> Coach
    GameState --> Cards
```

### Data flow per Player action (changes from Spec 3)

1. **Page load**: `main.ts` starts `loadModelLibrary(MODEL_MANIFEST, gltfLoad)`. The Title_Card shows over the Title_Backdrop with Start disabled and the loading line. Each finished file updates the line. When all roles have loaded or failed, Start enables and `hotel.setModels(library)` places the models.
2. **Level start** (Start, Next room, Restart, load): as in Spec 3, plus `guideState.startAttempt(level, now())`: the clock starts, hints and Wrong_Tries reset, and for Level 1 (first time in the page load, unsolved) the Tutorial starts at step 1.
3. **Click in the Hotel**: the pointer helper reports a Cell address. The Ledger decides: with an `=` Draft it inserts the address at the cursor; otherwise it calls `game.clickCell(address)`, which selects the Cell and sends a `click` event to the Tutorial.
4. **Drag in the Hotel**: with an `=` Draft the Ledger inserts `dragRange(from, to, grid)`; otherwise it acts as a click on the press Cell.
5. **Draft change** (typing, a Formula_Button, an insert): the Ledger redraws its Instruction_Line from `instructionFor(...)` and calls `game.setDraft(address, text)`. The store runs `previewScene(...)`, steps the Tutorial and notifies the renderers. No Cell, objective, note, tick or touched Cell changes.
6. **Commit**: unchanged up to `deriveSceneState`. Then `guideState.onCommit(...)` decides the Failure_Line, the Wrong_Try count, the hint pulse and the auto-hint, and steps the Tutorial. The Draft preview clears.
7. **Hint press**: `guideState.onHint()` picks the text from the Hint_Ladder and marks the attempt as hinted. The Instruction_Line shows it with a lamp mark until the next commit.
8. **Solve**: when the solved hook fires, `guideState.onSolved(now())` computes the Stars and keeps the best per Level. The Complete_Card shows the Stars and `notes.solved`; the End_Card shows the Level 5 Stars and the total.

## Components and Interfaces

Only new or changed components are described.

### A. Level schema: the `guide` field (`src/level/schema.ts`, `validate.ts`)

```ts
type GuideButton = 'digits' | '=' | 'SUM(' | ')';
type GuidanceMode = 'steps' | 'nudge' | 'goal';
type LevelGuide = {
  mode: GuidanceMode;
  buttons?: GuideButton[];      // distinct; default: every button
  tutorial?: boolean;           // default false
  answer?: string;              // at most 120 characters; shown on the second Hint press in `goal` mode
};
type LevelSchema = ... & { guide?: LevelGuide };
```

Validator field paths: `guide` (an object), `guide.mode`, `guide.buttons` (an array), `guide.buttons[j]` (a known, distinct value), `guide.tutorial` (a boolean), `guide.answer` (a string of 1 to 120 characters). A Level without `guide` behaves as `{ mode: 'goal' }` with every button (the Sandbox). The round-trip property generator gains the field.

Level files (only the `guide` field is added; nothing else in a Level file changes):

| Level | `guide` |
|---|---|
| 1 "Lights On" | `{ "mode": "steps", "buttons": ["digits"], "tutorial": true }` |
| 2 "The Corridor" | `{ "mode": "steps", "buttons": ["="] }` |
| 3 "The Long Table" | `{ "mode": "steps", "buttons": ["=", "SUM(", ")"] }` |
| 4 "The Loop" | `{ "mode": "nudge", "buttons": ["digits", "="] }` |
| 5 "Cell 13" | `{ "mode": "goal", "buttons": ["=", "SUM(", ")"], "answer": "Try =SUM(B1:B2) in C3. Seven and six make 13. Then press Enter." }` (63 characters) |
| Sandbox | none (goal mode, every button) |

The Level data test changes from Spec 3: a Formula_Answer (text of the form `=` followed by a letter) is allowed only in `notes.hint` of Levels 1 to 3 and in `guide.answer`.

### B. Guide (pure, `src/guide/`)

No value import of `three`, `src/ui/`, `src/audio/`, `src/evaluator/` or `src/level/`; no `window.` or `document.`. Player-facing templates arrive as arguments from `src/auditor/uiCopy.ts`.

**`draftEdit.ts`**

```ts
type DraftEdit = { draft: string; cursor: number };
const MAX_DRAFT = 64;
insertAt(draft, selStart, selEnd, text): DraftEdit | null      // null when the result would exceed 64
backspaceAt(draft, selStart, selEnd): DraftEdit                 // deletes the selection, else the char before the cursor
isFormulaDraft(draft): boolean                                  // draft.trimStart().startsWith('=')
dragRange(from, to, grid): string                               // 'A1:C1'; one row or one column, top or left first
buttonText(button: 'digit' | '=' | 'SUM(' | ')', digit?): string
visibleButtons(guide | undefined): FormulaButton[]              // digits 0-9, '=', 'SUM(', ')', then always '⌫' and 'Enter ↵'
```

`dragRange` rules: same Cell gives `A1` (a single reference); otherwise, when the Cells share neither a row nor a column, snap the release Cell to the longer of the two distances from the press Cell (ties prefer the row) and clamp it to the Grid; then write the Cell with the lower column letter or lower row number first (`A1:C1`, `B1:B2`), as the Ledger reads it.

**`tutorial.ts`**

```ts
type TutorialStep = 1 | 2 | 3 | 'done';
type TutorialEvent =
  | { type: 'click'; cell: CellAddress }
  | { type: 'select'; cell: CellAddress }
  | { type: 'draft'; cell: CellAddress; text: string }
  | { type: 'commit'; cell: CellAddress; text: string }
  | { type: 'skip' };
const TUTORIAL_CELL = 'B2';
stepTutorial(step, event): TutorialStep
tutorialTargets(step): { hotelCell: CellAddress | null; ledger: Array<'cell' | 'formulaBar' | 'digits' | 'enter'> }
```

Transition table (`n` means "the text is a whole number from 1 to 999 with no `=`"):

| From | Event | To |
|---|---|---|
| 1 | `click B2` | 2 |
| 1 | `draft B2 n` | 3 (skip ahead) |
| 1, 2, 3 | `commit B2 n` | done |
| 2 | `draft B2 n` | 3 |
| 2, 3 | `select` other than B2 | 1 |
| 3 | `draft B2` not `n` | 2 |
| any | `skip` | done |
| done | any | done |

Anything else leaves the step unchanged.

**`instruction.ts`**

```ts
type InstructionInput = {
  mode: GuidanceMode;
  level: LevelSchema;            // type only
  objectives: ObjectiveReport;   // type only
  selection: CellAddress;
  draft: string | null;          // null while no edit is open; then the committed text of the selection is used
  committedText: string;
  tutorialLine: string | null;
  alert: string | null;          // cycle note while haunted, or the Easter egg note until the next commit
  hint: string | null;           // open hint until the next commit
  copy: InstructionCopy;         // templates from uiCopy
};
instructionFor(input): { text: string; kind: 'tutorial' | 'alert' | 'hint' | 'step' | 'nudge' | 'goal' | 'done' }
```

Priority: Tutorial line, alert, hint, then the mode. `nudge` gives `level.notes.opening`. `goal` gives the first unmet Goal_Label (or `copy.freePlay` when there are no objectives). `done` gives `copy.solved` ("Solved! Look at the hotel.").

`steps` mode picks the focus objective: the first unmet `guestReachesRoom` or `roomSumsRooms`; otherwise the first unmet objective. Then:

| Focus objective | Situation (checked in order) | Template id | Copy (filled) |
|---|---|---|---|
| `roomLit` (cell X) | selection is not X | `clickRoom` | "Click room X." |
| | text empty | `typeNumber` | "Type any number, or press a number button." |
| | text is a number above 0 | `pressEnter` | "Press Enter!" |
| | otherwise | `fixNumber` | "Use a plain number from 1 to 999, like 5." |
| `guestReachesRoom` (source S, target T) | selection is not T | `clickRoom` | "Click room T. The guest wants to go there." |
| | text does not start with `=` | `pressEquals` | "Press = to start a formula." |
| | text is `=` | `clickSource` | "Now click room S." |
| | text is `=S` | `pressEnter` | "Press Enter! T will follow S." |
| | otherwise | `fixReference` | "T should read =S. Press ⌫ and try again." |
| `roomSumsRooms` (room D, sources forming range R = F:L) | selection is not D | `clickRoom` | "Click room D, the dining room." |
| | text does not start with `=` | `pressEquals` | "Press = to start a formula." |
| | text is `=` | `pressSum` | "Press SUM( to add rooms up." |
| | text is `=SUM(` | `dragRange` | "Drag from room F to room L." |
| | text is `=SUM(R` | `pressClose` | "Press ) to close it." |
| | text is `=SUM(R)` | `pressEnter` | "Press Enter! Everyone sits down." |
| | otherwise | `fixSum` | "D should read =SUM(R). Press ⌫ and try again." |
| any other kind | | `goal` | the Goal_Label |

Text comparison ignores case and spaces. Every filled line is at most 80 characters (checked by a test over all Levels). The haunt ink colour applies when `kind === 'alert'` and the Hotel is haunted.

**`failure.ts`**

```ts
type CommitKind = 'empty' | 'number' | 'reference' | 'sum' | 'unreadable';
type FailureInput = {
  mode: GuidanceMode;
  level: LevelSchema;
  before: ObjectiveReport;
  after: ObjectiveReport;
  committed: { cell: CellAddress; kind: CommitKind; value: number; refs: CellAddress[] };
  haunted: boolean;
  easterEgg: boolean;
  copy: FailureCopy;
};
failureFor(input): { guestId: string; text: string } | null    // null when solved, haunted or Easter egg
isWrongTry(before, after): boolean                             // !after.allMet && metCount(after) <= metCount(before)
```

The speaker is the Guest of the focus objective's Room (the source Room for `guestReachesRoom`, a source Room for `roomSumsRooms`), or else the first Guest. Templates (`FAILURE_LINES` in `uiCopy.ts`):

| Focus objective | Committed kind | Line |
|---|---|---|
| `roomLit` | empty or value 0 | "Still dark in {cell}. Any number from 1 up lights my lamp." |
| `roomLit` | unreadable | "I can't read that. Type a plain number, like 5." |
| `guestReachesRoom` | number | "That lit my room, but I wanted to walk to {target}. Start with =." |
| `guestReachesRoom` | reference to another Cell | "That points at {ref}. I live in {source}. Point {target} at {source}." |
| `roomSumsRooms` | number | "A plain number won't seat us. Start with =, then press SUM(." |
| `roomSumsRooms` | reference | "One room is not a dinner. Use SUM( to add all three of us." |
| `roomSumsRooms` | sum over other Cells | "That table seats the wrong rooms. Drag from {first} to {last}." |
| `noCycle` / `roomsLit` | value 0 or empty | "The loop is broken, but 0 keeps us dark. Try a number above 0." |
| `cellEqualsViaFormula` | number | "Typing it doesn't count. Ask {cell} to work it out with =." |
| `cellEqualsViaFormula` | reference or sum | "{cell} came to {value}, not {target}. Look for other numbers." |
| any | unreadable | "I can't read that. Start again with = or a plain number." |
| any | anything else | "{cell} holds {value} now. That is not what I wanted yet." |

Lines for `nudge` and `goal` Levels contain no Formula_Answer (a test checks every template that those Levels can reach). Each filled line is at most 80 characters.

**`hints.ts`**

```ts
hintFor(mode, presses, notes, answer?): string
// steps and nudge: notes.hint on every press; goal: notes.hint on press 1, then answer ?? notes.hint
hintPulse(wrongTries, hintOpen, idlePulse): boolean      // wrongTries >= 2 or idlePulse, and no hint open
autoHint(wrongTriesAfter, autoHintUsed): boolean          // true once, when the count reaches 3
```

**`stars.ts`**

```ts
type StarResult = { stars: 1 | 2 | 3; solved: true; noHint: boolean; fast: boolean; seconds: number };
const FAST_SECONDS = 60;
starsFor(attempt: { startedAt: number; solvedAt: number; hintShown: boolean }): StarResult
bestStars(prev: StarResult | undefined, next: StarResult): StarResult     // more stars wins; ties keep the faster
totalStars(byLevel: ReadonlyMap<number, StarResult>, levelCount): { stars: number; max: number }
```

Times are milliseconds from the injected clock. `fast` is `solvedAt - startedAt < 60000`.

### C. Draft preview (pure, `src/scene/preview.ts`)

```ts
type PreviewSceneState = {
  cell: CellAddress;
  roomId: string | null;
  value: number | null;            // null when the Draft does not parse or is in a cycle
  lit: boolean;
  corridors: CorridorSceneState[]; // edges the Draft would add that are not in the current scene
};
previewScene(level, cellTexts, current: SceneState, cell, draft): PreviewSceneState | null
```

It copies `cellTexts`, sets the Draft, calls `evaluate`, and compares dependency edges with `current.corridors`. A Draft that does not parse, or that would create a Cycle, gives `value: null`, `lit: false` and no corridors, so the preview never shows a haunting. It returns null for an empty Draft or one equal to the committed text. `src/scene/` may import the evaluator (tech.md).

### D. Scene state additions (`src/scene/deriveSceneState.ts`)

```ts
type GuideSceneState = {
  /** A Failure_Line or Tutorial line in a Guest's Speech_Bubble. `tick` rises with each new line. */
  say: { guestId: string; text: string; tick: number } | null;
  /** The Slot the Coach_Mark rings in the Hotel, or null. */
  coachCell: CellAddress | null;
  preview: PreviewSceneState | null;
};
type SceneState = ... & { guide: GuideSceneState };
```

`deriveSceneState` returns `guide: { say: null, coachCell: null, preview: null }`. The store fills it. The Hotel still reads only `SceneState`.

### E. Game state and guide state (`src/state/`)

`createGameState` options gain `now?: () => number` (default `() => performance.now()` in `main.ts`; tests pass a fake). New store methods:

```ts
clickCell(address: CellAddress): void           // select + tutorial 'click'; works on the selected Cell too
setDraft(address: CellAddress, text: string | null): void   // preview + tutorial 'draft'; null clears
skipTutorial(): void
pulseHint(): void                               // the idle timer
// showHint() now uses the Hint_Ladder and marks the attempt as hinted
```

`Snapshot` gains:

```ts
guide: {
  mode: GuidanceMode;
  buttons: FormulaButton[];
  tutorialStep: TutorialStep | null;    // null when the Level has no tutorial or it is done
  hint: string | null;                  // open hint until the next commit
  hintPulse: boolean;
  alert: string | null;                 // cycle note while haunted; Easter egg note until the next commit
  wrongTries: number;
  lastStars: StarResult | null;         // the Stars of the Level just solved
  total: { stars: number; max: number };
};
```

`src/state/guideState.ts` holds the attempt (`startedAt`, `hintShown`, `wrongTries`, `autoHintUsed`, `hintPresses`), the Tutorial step and `tutorialDone` for the page load, the best Stars per Level index, the `say` tick and the current Draft. It classifies a commit with `parse` from the evaluator (`CommitKind`) and calls the pure `src/guide/` functions. `commit` in `gameState.ts` captures the objective report before and after and calls `guideState.onCommit`. The existing `note`, `selectNote` and the Auditor rules keep working; `note` is still in the Snapshot and still announced for the cycle and Easter egg cases.

Stars are not awarded in the Sandbox or when the Level started solved (`solvedFired` already true at load).

### F. Model packs (`public/models/`, `src/ui/hotel/models/`)

**Vendoring (task 1, shell only, one command per call):**

1. `git clone --depth 1 https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0 /tmp/cell13-kaykit/halloween`
2. `git clone --depth 1 https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0 /tmp/cell13-kaykit/furniture`
3. Read both `LICENSE.txt` files. Continue with a pack only if it says CC0. Record the first lines in the Dev_Log.
4. List each pack's glTF folder, pick one file per Model_Role, copy those `.gltf` files, the `.bin` files they reference and their texture files into `public/models/halloween/` and `public/models/furniture/`. No `addons`, `.import`, `.tscn`, `.tres`, `.gd` or `.cfg` files. No script is run.
5. Check the total size (`du -sh public/models`) is under 8 MB.
6. Delete `/tmp/cell13-kaykit`.

**Model_Manifest** (`manifest.ts`, pure data):

```ts
type ModelRole =
  | 'bed' | 'armchair' | 'couch' | 'tableLong' | 'chair' | 'bookshelf' | 'books' | 'rug'
  | 'pictureFrame' | 'lampTable' | 'cabinet' | 'candleTriple'
  | 'lanternHanging' | 'lanternStanding' | 'jackOLantern' | 'treeDead' | 'fence' | 'fenceBroken'
  | 'gate' | 'grave' | 'graveAlt' | 'crypt' | 'skullCandle';
type ModelEntry = { role: ModelRole; pack: 'furniture' | 'halloween'; file: string; tint: TintKind; fitHeight: number };
export const MODEL_MANIFEST: readonly ModelEntry[];
export const MODEL_BASE = 'models/';   // joined with import.meta.env.BASE_URL in main.ts, never in tests
```

`file` holds the real file name from the clone, for example `furniture/bed_double_A.gltf`. `tint` is one of `wine`, `woodDark`, `brass`, `velvet`, `stone`, `iron`, `none`. `fitHeight` is the world height the model is scaled to.

**Loader** (`library.ts`, no WebGL):

```ts
type LoadFn = (url: string) => Promise<THREE.Object3D>;
type ModelLibrary = { get(role): THREE.Object3D | null; readonly missing: readonly ModelRole[] };
loadModelLibrary(manifest, base, load: LoadFn, onProgress?: (done, total) => void): Promise<ModelLibrary>
```

It loads every entry in parallel, never rejects (`Promise.allSettled`), records failures in `missing` and logs one `console.warn` per failure. `gltf.ts` wraps `GLTFLoader` from `three/examples/jsm/loaders/GLTFLoader.js` as a `LoadFn` (returns `gltf.scene`). Unit tests pass a fake `LoadFn`.

**Placing** (`place.ts`):

```ts
placeModel(library, role, opts: { at: THREE.Vector3; rotY?: number; height?: number; tint?: TintKind }): PlacedModel | null
type PlacedModel = { object: THREE.Object3D; materials: THREE.MeshToonMaterial[]; setLit(k: number): void; dispose(): void };
toonize(source: THREE.Material, tint: TintKind): THREE.MeshToonMaterial   // same map, colour multiplied by the tint
```

`placeModel` clones with `object.clone(true)` (geometry and textures shared), replaces each mesh material with its toon copy, scales from the bounding box to `height`, and sets the feet at `at.y`. `setLit(k)` lerps the material colours between the unlit teal-blue tone and the tinted colour. `dispose` frees only the cloned materials. It returns null for a missing role; furniture callers then use `createProp` (Spec 2 primitive), Yard callers skip the item.

**Static test** (`tests/static/models.test.ts`): every manifest file and every `.bin` and image URI it references exist under `public/models/`; only `.gltf`, `.bin`, `.png`, `.jpg` and `CREDITS.md` exist there; the total is under 8 MB; `CREDITS.md` mentions "CC0", "Kay Lousberg", "KayKit Halloween Bits" and "KayKit Furniture Bits".

**Credits:** `public/models/CREDITS.md` lists both packs, the author, CC0 1.0, the source URLs, the date and the files. README and `docs/asset-provenance.md` get the same facts.

### G. The Mansion (`src/ui/hotel/parts/facade.ts` and `parts/shell/`)

**Pure layout** (`parts/shell/layout.ts`, no Three.js):

```ts
type MansionLayout = {
  plinthHeight: number;                                     // 1.0
  tiers: Array<{ floor: number; width: number; bulge: number; leanDeg: number }>;
  mansard: { baseY: number; height: number; width: number };
  dormers: Array<{ x: number; y: number; width: number; height: number; central: boolean }>;
  turrets: Array<{ x: number; baseY: number; height: number; radius: number }>;
  chimneys: Array<{ x: number; baseY: number; height: number; leanDeg: number }>;
  sideTower: { side: 'left'; x: number; radius: number; topY: number };
  staircase: { side: 'right'; fromY: 0; toFloor: 1; radius: number };
};
mansionLayout(columns: number, floors: number): MansionLayout
silhouetteTop(layout, samples: number): number[]     // the top edge height at evenly spaced x
countPeaks(heights: number[], minProminence: number): number
```

For a 3 by 3 grid: tier widths 10.4, 9.8, 9.2 (the grid is 9.0 wide), bulge 0.9, 0.75, 0.6, leans +1.2, -0.8, +1.5 degrees. Mansard 2.6 high. Five Dormers: the central one (2.6 wide, holds the Thirteenth_Room), two medium (1.4), two small (1.0). Three Turrets (two at the Mansard corners, one on the Side_Tower). Two Chimneys leaning 4 and -6 degrees. The Side_Tower is on the left with windows on floors 1 and 2; the Staircase curves up the right side to floor 2. The layout scales with the Grid for the Sandbox. Tests: at least five Dormers of at least two widths, two or three Turrets, tier widths strictly decreasing, each lean 0.5 to 2 degrees and of opposite sign to the tier below, and `countPeaks(silhouetteTop(...)) >= 5`.

**Shell parts** (each `createXPart(parent, layout, materials)` with `tick` and `dispose`):

| Part | Geometry |
|---|---|
| `shell/tiers.ts` | Each Bay_Tier: an `ExtrudeGeometry` of a rounded-front floor plan (a flat back, a circular-arc front of the given bulge) for the floor slab and cornice; the wall between floors is the same shape, open where the Rooms are. Balcony_Rails: a `TubeGeometry` top rail along the front arc and thin brass balusters (one `InstancedMesh`). The tier group rotates by `leanDeg` about its own base. |
| `shell/mansard.ts` | A steep four-sided roof from a bent box (vertices pulled in at the top), with a fish-scale shingle canvas texture (rows of half-discs, slate). Dormers: a small box with a gable or round cap, an amber arched window (emissive, bloom), and shutters on the central one. |
| `shell/towers.ts` | Side_Tower: a `CylinderGeometry` body, tall arched windows (an `ExtrudeGeometry` arch shape, emissive amber), a `ConeGeometry` cap and a finial (`LatheGeometry`). Turrets: the same, smaller. |
| `shell/staircase.ts` | Curved steps: one `InstancedMesh` of step boxes placed along a helix; the brass balustrade is a `TubeGeometry` along the outer edge with balusters. Exposes `stairSteps` (positions) for jack-o'-lanterns and skull candles. |
| `shell/chimneys.ts` | Crooked chimneys from bent boxes with a cap; their tops feed the existing smoke. |

The Mansion root (`facade.ts`) builds the layout and parts, keeps the old `FacadePart` fields (so `roof.ts`, `sign.ts`, `shadow.ts`, `fog.ts` and `lightning.ts` keep working) and adds:

```ts
readonly frameBox: THREE.Box3;            // room grid + Mansard + central Dormer, for the camera
readonly railY: (floor: number) => number;
readonly bayFront: (floor: number, x: number) => number;   // z of the bay front at x
readonly dormer: { centre: THREE.Vector3; width: number; height: number };
readonly lanternSpots: readonly { at: THREE.Vector3; kind: 'hanging' | 'standing' }[];
readonly stairSteps: readonly THREE.Vector3[];
```

The whole building group is raised by `plinthHeight` (a stone plinth with front steps fills the gap), so `slotWorldCenter` stays unchanged and every Room keeps its relative position.

**Rooms** (`room.ts`): the front of each Slot gets an Arch_Opening: an `ExtrudeGeometry` frame (dark wood with a brass inner edge) whose hole is a rectangle with a semicircular top. `ROOM_WIDTH` stays 2.6. Wallpaper is a wine canvas texture with a faint damask pattern; curtains are two red velvet cloth shapes (bent planes) at the sides of the arch. Each Room part may own one point light (see H). The widened Level 3 Room rebuilds its arch for the new width.

**Sign** (`sign.ts`): a dark wood board with a brass rim and amber letters, on the Mansard front under the central Dormer.

**Thirteenth_Room** (`thirteenth.ts`): built inside the central Dormer. `unfold(t)` swings two shutters open over `UNFOLD_SECONDS` and fades in the gold light and the brass "13" plate; `open()` and `close()` as before; `guestAnchor` points at the Dormer's little balcony. `fitCamera` no longer adds head room.

### H. Palette, sky and light (`palette.ts`, `backdrop.ts`, `Hotel.ts`)

See "Palette" under Data Models for the values.

- `backdrop.ts`: the sky gradient uses `nightTop` to `nightHorizon`; three or four cloud bands (canvas texture planes, grey-blue, slow drift); the moon (white-grey disc with a halo sprite) in the upper right; Far_Castles: four or five crooked tower silhouettes from `ExtrudeGeometry` in `castle` colour on the horizon plane, with six small emissive amber windows. `setHaunt(k)` keeps easing the sky to the Haunt_Sky.
- Rooms: lit wallpaper `wineLit`, unlit pulled toward `unlitTeal` (`DUSK_MIX` stays, its target colour changes).
- Lights: an ambient `HemisphereLight` (sky navy, ground wine, low), the moon `DirectionalLight` (cool white, the one shadow caster), the Moon_Rim_Light (a second `DirectionalLight`, `rimBlue`, from behind and above, no shadow), one `PointLight` per Room in a 3 by 3 Level (`amber`, distance 3.2, decay 2, intensity eased with the lamp level and multiplied by `1 - hauntK`), and three Lantern point lights (the two by the entrance and one on the Side_Tower). Every other Lantern, candle, window and jack-o'-lantern glows by emissive colour only.

```ts
MAX_POINT_LIGHTS = 12; ROOM_LIGHT_INTENSITY = 6; LANTERN_LIGHT_INTENSITY = 3
BLOOM_STRENGTH = 0.4; BLOOM_THRESHOLD = 0.98; BLOOM_RADIUS = 0.5
```

### I. Camera and framing (`Hotel.ts`, `camera.ts`)

```ts
type CameraAngles = { azimuthDeg: number; elevationDeg: number };   // elevation below 0 looks up
BASE_ANGLES = { azimuthDeg: 10, elevationDeg: -5 }
DRIFT = { azimuthDeg: 2, elevationDeg: 1, periodSeconds: 24 }
cameraPositionFor(target, angles, distance): THREE.Vector3
fitCameraDistance(box, aspect, angles): number          // existing bisection, now with azimuth
driftAngles(timeSec, base = BASE_ANGLES): CameraAngles  // a smooth Lissajous within DRIFT
slotPixelWidth(box, aspect, panelPx, slotWorldWidth, angles): number
```

`cameraPositionFor` keeps its Spec 2 signature as an overload (`elevationDeg` number) so existing tests keep their meaning. The fit uses the worst case of the four extreme Drift angles, so the frame never needs to change while drifting. Hover, click and the coach ring raycast or project with the live camera every frame. The Storm shake adds its offset on top of the Drift.

The Branch_Frame is a child of the camera.

### J. Yard and dressing (`parts/yard.ts`, `parts/lanterns.ts`, `parts/branches.ts`)

- `yard.ts`: fixed positions relative to the Mansion layout. A broken iron fence (`fence`, `fenceBroken` models, with a gap) and a `gate` along a line in front of the plinth (z = bay front + 2.2, height at most 0.7); two `treeDead` at the far left and right; two graves (`grave`, `graveAlt`) and the `crypt` on the left behind the fence; two `jackOLantern` on the Staircase steps. Every item is a placed model; a missing role is skipped. `setHaunt(k)` shows `skullCandle` models on the Staircase steps and the sills of the Loop_Rooms while haunted.
- `lanterns.ts`: `lanternHanging` on wrought-iron brackets (a bent `TubeGeometry` arm) at the `lanternSpots`, `lanternStanding` by the gate. Each glass is emissive amber; three of them own the Lantern point lights. They dim with `hauntK`.
- `branches.ts`: two bare branch clusters drawn with `TubeGeometry` along fixed recursive curves (depth 3, no randomness), attached to the camera in the top-left and top-right corners, dark `castle` colour with a cool rim.
- `fog.ts`: grey-blue, opacity at most 0.3, two layers: one in front of the Yard at ground level, one around the plinth; tinted red at most 0.35 while haunted.

A unit test projects the bounding box of every Yard item, Lantern, branch and fog layer at the extreme Drift angles and checks that none overlaps any Arch_Opening box, door plate box, Axis_Label or the Sign.

### K. Signature effects (`parts/neon.ts`, `parts/corridor.ts`, `parts/loopRing.ts`)

**Neon_Outline** (`neon.ts`, owned by each Room part):

```ts
type NeonMode = 'off' | 'valued' | 'selected';
createNeonOutline(parent, arch: { width: number; height: number }): { setMode(m: NeonMode): void; setWidth(w): void; tick(t): void; dispose(): void }
NEON_VALUED = { radius: 0.035, brightness: 1.6 }; NEON_SELECTED = { radius: 0.06, brightness: 2.4, pulseHz: 0.8 }
```

A `TubeGeometry` along the arch path, `MeshBasicMaterial` with `toneMapped: false` and colour `neonCyan × brightness` so it blooms. `RoomPart.setHighlight(on)` now drives `selected`; a new `setValued(on)` drives `valued` from `value > 0`. Empty_Slots can be `selected` only. Loop_Rooms are `off` while haunted unless selected. The yellow frame and its material are removed. The Live_Preview uses a third, faint style (radius 0.03, brightness 0.8, dashed by a striped alpha texture).

**Light_Path** (`corridor.ts`, keeps the `CorridorPart` interface and `curve`):

```ts
lightPathCurve(from, to, frame: { railY(floor), bayFront(floor, x) }): THREE.CatmullRomCurve3
PATH_RADIUS = 0.12; TRAIL_SPRITES = 10; TRAIL_SECONDS = 1.6
```

The curve leaves the source Room through the bottom of its arch, steps out to the bay front, and then: for the same floor, runs along just above the Balcony_Rail to the target; for another floor, bends out in front of the Bay_Tiers (a quarter-loop like the art's staircase path) and comes in at the target's rail. It stays at least 0.35 in front of every Room's front plane, so it never crosses a Guest's face. A core tube (`neonCyan`, bloom) plus a wider soft tube (low opacity) draws over 0.6 s with `drawRange`; a trail of 10 additive sprites runs from source to target every 1.6 s. A `preview` flag draws only a faint dashed tube with no trail.

**Loop_Ring** (`loopRing.ts`):

```ts
loopRingCurve(points: THREE.Vector3[], frontZ: number): THREE.CatmullRomCurve3   // closed; a small circle for one point
createLoopRingPart(parent): { show(points): void; hide(): void; tick(dt): void; setReducedMotion(on): void; readonly curve; dispose(): void }
RING_ARROWS = 12; RING_LAP_SECONDS = 3; RING_FADE_SECONDS = 0.5
```

A closed curve through a point in front of each Loop_Room centre (in cycle order, pushed out to a ring that stays below the door plates), drawn as a thin `loopPink` tube with 12 arrow-head meshes that move along it, one lap every 3 s. Guests of Loop_Rooms ride the ring (`guest.runLoop` now takes the ring curve and a phase offset). Drawn at a `z` between the Room front and the Guests, with door plates in front of it.

### L. Ledger (`src/ui/ledger/`)

**Theme** (`theme.ts`): the colour constants below and a `LEDGER_CONTRAST_PAIRS` list that a unit test checks with `contrastRatio` (at least 4.5:1 each).

**Layout of the 384 by 720 column**, top to bottom: Velvet background; the Gold_Frame (12 px border built from two linear gradients and four corner flourishes as `::before`/`::after` radial gradients) around the Parchment (radial and linear gradients for aged edges and ruled lines); inside it the Instruction_Line, the Goal_Bar (level name and ticks), the Formula_Bar, the Formula_Buttons, the grid, the stamp line, then Hint and Restart; below the frame on the Velvet one row of brass controls. The "The Ledger" heading is removed.

| Element | Size |
|---|---|
| Instruction_Line | 26 px Caveat for at most 60 characters, else 22 px; up to 3 lines; a lamp mark when it is a hint |
| Goal_Bar | as Spec 2, 15 px |
| Formula_Bar | 44 px |
| Formula_Buttons | a 5-wide digit keypad (0 to 4, 5 to 9) and one row of `=`, `SUM(`, `)`, `⌫`, `Enter ↵`; each at least 44 by 44 |
| Grid | 3 by 3: header 26 px, cells 46 px; 6 by 6: cells 30 px |

**Cells**: a plain integer shows in Caveat 28 px (`.c13-num`); other text in JetBrains Mono 16 px. Selected: a cyan border, a cyan outer glow (`box-shadow`), the thick outline and the corner square. Cycle_Member while haunted: `data-cycle`, a red glow and the LOOP stamp. Hover and focus indicators keep their Spec 2 shapes.

**Instruction_Line** (`instruction.ts` in the Ledger): an `<p class="c13-instruction">` above the Goal_Bar. On each `render` and on each Draft change the Ledger calls `instructionFor(...)` with its Draft and the Snapshot. It announces the line through the Live_Region only when it changed because of a commit, a hint or a Tutorial step (tracked by the Snapshot fields that changed), never on a keystroke.

**Formula_Buttons** (`buttons.ts`): built from `snapshot.guide.buttons`. Each button calls `preventDefault()` on `mousedown`, then on `click` applies `insertAt` or `backspaceAt` to the input's value and selection, writes the result into the input, sets the cursor, and runs the same path as an `input` event. With no edit open, a symbol button starts a new Draft that holds only its text. `Enter ↵` runs the Enter path. Accessible names come from `uiCopy.ts`.

**Insert from the Hotel or the grid**: `Ledger.slotClicked(cell)` and `Ledger.slotDragged(from, to)` (called from `main.ts`). With an `=` Draft they insert at the cursor (`insertAt`; a null result makes the clicked Guest shrug through `game.shrug(cell)`, which reuses the Spec 2 shrug); otherwise they call `deps.clickCell(cell)`. A grid `mousedown` with an `=` Draft inserts the address instead of selecting.

**Tutorial overlay** (`src/ui/guide/coach.ts`): mounts in `layout.overlaySlot` (full frame, `pointer-events: none`). An SVG with a dimming rect (black at 45% opacity, so the rest is at most 55% bright) and a mask with one rounded hole per target; a glowing ring per target; an animated Pointing_Hand (SVG path) at the first target; the Skip_Link (`pointer-events: auto`, a real button). It reads target rectangles every animation frame from `hotel.slotScreenRect(cell)` and `ledger.anchorRect(name)`. No `role="dialog"`, no focus trap. Under reduced motion the hand and ring are still.

**Hint pulse**: `.c13-hint[data-pulse]` grows a lamp glyph and a ring around the button (shape and motion), with a steady ring under reduced motion.

### M. Hotel API and pointer (`Hotel.ts`, `hover.ts`)

```ts
type Hotel = ... & {
  onSlotClick(cb: (cell: string) => void): void;
  onSlotDrag(cb: (from: string, to: string) => void): void;
  /** Screen rectangle of a Slot's Arch_Opening in Hotel-panel pixels, or null. */
  slotScreenRect(cell: string): { x: number; y: number; width: number; height: number } | null;
  /** Place the loaded models (again on every loadLevel). */
  setModels(library: ModelLibrary): void;
};
```

`createSlotPointer(element, getCamera, getTargets, { hover, click, drag })` replaces `createSlotHover`: `pointerdown` records the press Slot, `pointerup` on the same Slot is a click, on another Slot is a drag; movement under 6 px is a click. The canvas calls `preventDefault()` on `mousedown`. `slotAddressFromHits` and `pickSlot` stay.

Speech_Bubble: `scene.guide.say` shows its text on that Guest for 6 s (by `tick`), then the Wish returns. `scene.guide.coachCell` adds a soft cyan ring sprite in front of that Slot. `scene.guide.preview` drives the faint Neon_Outline, the door plate preview value (a faded second line on the plate canvas) and dashed preview Light_Paths.

### N. Title backdrop and cards (`src/ui/cards/*`, `Layout.ts`)

- `public/concept-art.jpg`: made in task 9 with `sips -s format jpeg -s formatOptions 70 --resampleWidth 1600 docs/reference/cell-13.png --out public/concept-art.jpg`; if over 600 KB, repeat with quality 55.
- `Layout` gains `overlaySlot`: a full-frame layer above both columns.
- `titleBackdrop.ts`: an `<img>` with `object-fit: cover`, `alt=""` and `aria-hidden`, and a navy scrim (`rgba(15, 29, 56, 0.55)`), shown while the Phase is `title`. The Title_Card mounts in `overlaySlot`, centred on the frame. If the image fires `error`, the backdrop hides and the card shows over the live Hotel.
- Title_Card: Parchment and Gold_Frame style; adds `setLoading(done, total)` that disables Start and shows the loading line, and enables Start when `done === total`.
- Complete_Card: Parchment style; title "Level complete"; a row of three star shapes (SVG, filled gold or hollow), the text "{n} of 3 stars", one plain line per missing Star ("You used a hint." / "Took {seconds} s. Try under a minute."), `notes.solved`, and "Next room". Stars pop in one by one with a `sparkle` unless reduced motion is on.
- End_Card: the Spec 3 text, the Level 5 Stars and "{total} of {max} stars".

### O. Copy and data (`src/auditor/uiCopy.ts`)

New exports: `INSTRUCTION_COPY` (the steps templates above, `freePlay` "Free play. Light a room, or link two with =.", `solved` "Solved! Look at the hotel."), `FAILURE_LINES` (the table above), `TUTORIAL_LINES` (`['Click my room!', 'Type any number.', 'Press Enter!']`), `SKIP_TUTORIAL_LABEL` ("Skip tutorial"), `FORMULA_BUTTON_LABELS` (visible text and accessible names), `STAR_COPY`, `LOADING_LINE` ("Setting the tables… {done} of {total}"), `ENTER_LABEL` ("Enter ↵"). Level copy stays in `levels/*.json`; the only Level change is the `guide` field.

## Data Models

### Snapshot and SceneState additions

`Snapshot.guide` as in Component E. `SceneState.guide` as in Component D. Nothing else changes in either.

### Palette

Replaces the Spec 2 calm colours. Haunted colours from Spec 3 stay unchanged.

| Name | Value | Relative luminance | Use |
|---|---|---|---|
| `nightTop` | `#0f1d38` | 0.013 | sky top (the one calm area allowed under 0.03) |
| `nightHorizon` | `#1f4e5f` | 0.066 | sky at the horizon, frame and letterbox |
| `cloud` | `#5a6b84` | 0.144 | cloud bands |
| `moon` | `#e8ecf0` | 0.834 | moon disc |
| `castle` | `#1a2840` | 0.021 | Far_Castles and branches (thin shapes, under 5% of the panel) |
| `wine` | `#6e1a2c` | 0.042 | Mansion walls |
| `wineLit` | `#8e2a3a` | 0.077 | lit wallpaper |
| `velvet` | `#8c1c2e` | 0.066 | curtains, upholstery tint |
| `slate` | `#2e3444` | 0.035 | Mansard, turret caps |
| `woodDark` | `#5c3a24` | 0.054 | arch frames, furniture tint |
| `brass` | `#c9a24b` | 0.388 | rails, trim, the "13" plate |
| `gold` | `#e8c26a` | 0.568 | highlights, stars, Gold_Frame |
| `amber` | `#ffb347` | 0.540 | windows, lamps, Lanterns, point lights |
| `amberDeep` | `#e8892b` | 0.352 | candle flames, jack-o'-lanterns |
| `unlitTeal` | `#2f5a6e` | 0.090 | unlit rooms (target of `DUSK_MIX`) |
| `rimBlue` | `#8fb8ff` | | Moon_Rim_Light |
| `ghost` | `#f4fbff` | 0.955 | ghost body |
| `ghostGlow` | `#bff6ff` | | ghost glow |
| `neonCyan` | `#4ff3ff` | 0.730 | Neon_Outline, Light_Path, selected Cell glow |
| `loopPink` | `#ff3fa4` | 0.275 | Loop_Ring |
| `fog` | `#8fa3b8` | 0.355 | Ground_Fog |

Spec 3 haunted entries stay: `hauntSkyTop #24060f`, `hauntSkyBottom #5a1020`, `shadowFigure #12040a`, `shadowEyes #ffffff`, `redEyes #ff3b30`, `hauntInk #c4161c`, `brassPlate #c9a24b`.

`LARGE_SURFACE_COLORS` becomes `[nightHorizon, wine, wineLit, slate, unlitTeal]`, each at least 0.03. The palette test adds a sky rule: the sky top is at least 0.012 and the horizon at least 0.06.

### Ledger colours (`src/ui/ledger/theme.ts`)

| Name | Value | Use | Contrast checked |
|---|---|---|---|
| `velvetBg` | `#4a0e1a` | panel background | `parchment` text on it 13.3:1 |
| `velvetFold` | `#6a1626` | velvet highlights | |
| `parchment` | `#f2e4c0` | sheet | `ink` 13.3:1, `inkRed` 7.3:1, `hauntInk` 4.8:1 |
| `parchmentEdge` | `#c9ab72` | aged edges, header cells | `ink` 7.6:1 |
| `ink` | `#2a1a10` | numbers, text | |
| `inkRed` | `#8c1c13` | stamps | |
| `gold` | `#e8c26a` | Gold_Frame, control text on velvet | on `velvetBg` 9.0:1 |
| `cyanCell` | `#d6f8fb` | selected Cell fill | `ink` 14.9:1 |
| `redCell` | `#f8d0cc` | cycle Cell fill | `ink` 11.9:1 |
| `enterGreen` | `#237a34` | Enter button | white 5.4:1 |

### Guide constants

`FAST_SECONDS 60`, `PULSE_AFTER_WRONG 2`, `AUTO_HINT_AFTER_WRONG 3`, `SAY_SECONDS 6`, `MAX_DRAFT 64`, `TUTORIAL_CELL 'B2'`, `DRAG_CLICK_PX 6`, `COACH_DIM_OPACITY 0.45`.

### Render constants

`PLINTH_HEIGHT 1.0`, `BASE_ANGLES {10, -5}`, `DRIFT {2, 1, 24 s}`, `MAX_POINT_LIGHTS 12`, `BLOOM_STRENGTH 0.4`, `NEON_*`, `PATH_RADIUS 0.12`, `RING_LAP_SECONDS 3`, `MODEL_BUDGET_BYTES 8_000_000`, `BACKDROP_MAX_BYTES 600_000`.

## Correctness Properties

New properties continue the Spec 3 numbering (25 to 31). Each is a fast-check test with at least 100 runs, one file per property under `tests/property/`, tagged `Feature: mansion, Property N: ... Validates: Requirements X.Y`.

### Property 32: Inserting a reference puts exactly that text at the cursor

*For any* Draft of at most 64 characters, any selection `0 <= start <= end <= length` and any Cell address, `insertAt` returns `draft[0, start) + address + draft[end, length)` with the cursor at `start + address.length`, or null exactly when that text would be longer than 64 characters. `backspaceAt` removes the selection, or one character before a collapsed cursor, and never moves the cursor below 0.

**Validates: Requirements 13.2, 13.5, 13.7, 14.3, 14.4**

### Property 33: A dragged range is always a valid one-direction range

*For any* Grid of at most 6 by 6 and any two Cells in it, `dragRange` returns a single Cell when they are equal, and otherwise a range `X:Y` in one row or one column, inside the Grid, with X having the lower column letter or lower row number, that contains the press Cell; when the two Cells share a row or a column, the range spans exactly from one to the other. The evaluator parses `=SUM(` + range + `)` without a diagnostic.

**Validates: Requirements 13.3, 13.4**

### Property 34: Stars follow the three rules

*For any* attempt start and solve times and hint flag, `starsFor` gives `1 + (no hint ? 1 : 0) + (seconds < 60 ? 1 : 0)` stars; and for any sequence of results for one Level, `bestStars` never decreases the star count and `totalStars` never exceeds `3 × levelCount`.

**Validates: Requirements 18.1, 18.6**

### Property 35: The tutorial only finishes on a real commit or a skip

*For any* sequence of Tutorial events, the step is always one of 1, 2, 3 or done; it becomes done only on a `skip` or on a `commit` to B2 of a whole number from 1 to 999; once done it stays done; and a `select` of a Cell other than B2 in step 2 or 3 returns it to step 1.

**Validates: Requirements 16.5, 16.6, 16.8, 16.10**

### Property 36: The preview changes nothing and matches the commit

*For any* Level, Cell texts and Draft, `previewScene` leaves the Cell texts unchanged; when the Draft parses and creates no Cycle, its `value` equals the value that Cell gets after committing the Draft, and every preview corridor is a corridor of the committed scene that is not in the current scene; when the Draft does not parse or creates a Cycle, `value` is null and there are no preview corridors.

**Validates: Requirements 15.7, 15.8, 15.9**

### Property 37: Hints and failure lines respect the difficulty curve

*For any* Level, press count and commit input, `hintFor` in `nudge` mode and every `failureFor` line in `nudge` or `goal` mode contain no text of the form `=` followed by a letter; in `goal` mode the first press gives `notes.hint` and every later press gives `guide.answer`; every filled failure and instruction line is at most 80 characters; and the hint opens by itself at most once per attempt, exactly when the Wrong_Try count first reaches 3.

**Validates: Requirements 15.10, 17.2, 17.3, 17.4, 17.8, 17.9**

### Property 38: Every room stays on screen and large at every drift angle

*For any* Drift time and any 3 by 3 Level frame box, with the camera at `driftAngles(t)` and the fitted distance, all four corners of every Room's Arch_Opening project inside the 896 by 720 Hotel panel, and every Room is at least 140 pixels wide; for the 6 by 6 Sandbox, at least 100 pixels.

**Validates: Requirements 4.5, 4.6, 4.7**

### Property reflection

- Property 32 and 33 cover the whole mouse path for formulas; the evaluator's existing parse properties cover what the inserted text means.
- Property 34 is a pure rule; the gameState unit tests cover when the clock starts and stops.
- Property 35 is a state-machine claim on the pure reducer; the Ledger and overlay rendering are unit tests.
- Property 36 ties the preview to the real pipeline, so the preview can never show something the commit would not do.
- Property 37 replaces, for the new copy, the Spec 3 data test of Requirement 11; that data test is updated to the rule of Requirement 17.11.
- Property 38 extends the Spec 2 "rooms at least 140 px" check to the new camera.
- Properties 1 to 31 are unchanged; Property 6 (stored solutions) still covers all five Levels because no objective or Stored_Solution changes.

## Error Handling

- **A model file fails to load**: listed in `missing`, one `console.warn`, furniture falls back to the primitive prop, Yard and Lantern items are skipped. Start still enables.
- **Every model fails** (for example `public/models/` missing): the Mansion, rooms with primitive props, effects and play all work; the Dev_Log records it if it happens.
- **A pack is not CC0**: that pack is not vendored; its roles are missing by design; the user is told and the Dev_Log records it.
- **The Title_Backdrop fails**: the backdrop hides; the Title_Card shows over the live Hotel.
- **An insert would pass 64 characters**: nothing is inserted; the Guest shrugs.
- **A drag outside any Slot**: ignored; a press and release on no Slot does nothing.
- **A preview Draft that does not parse or loops**: no preview; nothing else changes.
- **An invalid `guide` field**: rejected with the exact field path, as every Level field.
- **WebGL unavailable**: unchanged from Spec 1.
- **Reduced motion**: read at load and from the switch; every new part shows its end state.

## Testing Strategy

All tests live under `tests/`, mirroring `src/`. Unit and property tests are required. No mocks or fake data to force a pass; fakes only for browser APIs (`AudioContext`, canvas, timers, the GLTF load function, the clock).

### Unit tests (Vitest)

| Area | File | Checks |
|---|---|---|
| Draft edit | `tests/unit/guide/draftEdit.test.ts` | insert at start, middle, end, over a selection; backspace; 64-character limit; `dragRange` examples (A1 to C1, C1 to A1, B1 to B2, A1 to C2 snaps to `A1:C1`, ties); `visibleButtons` per Level |
| Tutorial | `tests/unit/guide/tutorial.test.ts` | every row of the transition table; skip; targets per step |
| Instruction | `tests/unit/guide/instruction.test.ts` | every template in Levels 1 to 3; priority (tutorial, alert, hint, mode); `nudge` and `goal`; Sandbox free play; following the lines step by step solves Levels 1 to 3 (a scripted player that reads the template id) |
| Failure | `tests/unit/guide/failure.test.ts` | every row of the failure table; Wrong_Try vs. progress (Level 4 with `0`); speaker choice; none when solved, haunted or Easter egg |
| Hints | `tests/unit/guide/hints.test.ts` | ladder per mode; pulse after 2; auto-hint at 3, once |
| Stars | `tests/unit/guide/stars.test.ts` | 1, 2 and 3 stars; 59.9 s and 60 s; best and total |
| Level | `tests/unit/level/validate.test.ts`, `levels.test.ts` | `guide` accepted and every bad path rejected; the five Levels carry the `guide` of the table; the updated Formula_Answer rule |
| Preview | `tests/unit/scene/preview.test.ts` | Level 2 `=A1` preview value 7 and one corridor; unreadable Draft; cycle Draft; empty Draft |
| Game state | `tests/unit/state/guideState.test.ts` | clock start on Start, Next and Restart; Stars on solve with a fake clock; no Stars in the Sandbox or on a debug-solved start; tutorial once per page load; `clickCell` on the selected Cell; `setDraft` changes no Cell or tick; idle `pulseHint` does not count as a hint |
| Models | `tests/unit/ui/hotel/models/library.test.ts`, `place.test.ts` | progress counts; a failing load lands in `missing` and never rejects; clone shares geometry; tint multiplies; `setLit`; dispose frees only clones' materials; missing role returns null |
| Shell | `tests/unit/ui/hotel/parts/shell/layout.test.ts` | dormer, turret, chimney counts; tier widths and leans; at least five silhouette peaks; Sandbox scaling |
| Mansion | `tests/unit/ui/hotel/parts/facade.test.ts` | the `FacadePart` fields still exist; `frameBox` contains the grid and the central Dormer; one shadow caster |
| Rooms | `tests/unit/ui/hotel/parts/room.test.ts` | arch frame exists and widens; Room_Set by slot index is fixed; point light intensity follows lamp and haunt; Neon_Outline modes replace the frame |
| Effects | `tests/unit/ui/hotel/parts/neon.test.ts`, `corridor.test.ts`, `loopRing.test.ts` | selected thicker than valued; pulse off under reduced motion; Light_Path stays in front of room fronts, same-floor and cross-floor shapes, trail off under reduced motion, preview style; ring closed, one-room ring, arrow speed, fade out, still under reduced motion |
| Yard | `tests/unit/ui/hotel/parts/yard.test.ts` | fixed positions; skull candles only while haunted; the projection test that nothing covers a Room, plate, label or the Sign |
| Camera | `tests/unit/ui/hotel/camera.test.ts` | angles within limits; drift period; branches are camera children |
| Lights | `tests/unit/ui/hotel/Hotel.test.ts` | point light count constant across commits and haunting, at most 12; Sandbox uses none for rooms; bloom constants |
| Palette | `tests/unit/ui/hotel/palette.test.ts` | the new table, large-surface rule, sky rule |
| Pointer | `tests/unit/ui/hotel/hover.test.ts` | click vs. drag vs. small move; hover unchanged |
| Ledger | `tests/unit/ui/ledger.test.ts`, `buttons.test.ts`, `theme.test.ts` | instruction line replaces the margin note; announce only on commit, hint or step; buttons per Level, accessible names, no blur on press, symbol starts a new Draft; insert on grid click with an `=` Draft; cyan selected and red cycle attributes; contrast pairs at least 4.5:1 |
| Coach | `tests/unit/ui/guide/coach.test.ts` | dim opacity, holes per target, Skip_Link is a button, no `role="dialog"`, still under reduced motion |
| Cards | `tests/unit/ui/cards.test.ts` | Start disabled until loaded, loading line; star shapes with text; missing-star reasons; End_Card total; backdrop hides on error |
| Copy | `tests/unit/auditor/uiCopy.test.ts` | every new template within its length limit |

### Static tests

- `tests/static/import-boundary.test.ts`: adds `src/guide/` as pure (no value import of `three`, `src/ui/`, `src/audio/`, `src/evaluator/`, `src/level/`; no `window.`, `document.`), and `src/ui/hotel/parts/shell/layout.ts` as free of `three`. `src/ui/hotel/`, `src/ui/ledger/`, `src/ui/guide/` and `src/ui/cards/` make no value import from `src/evaluator/` or `src/level/`.
- `tests/static/models.test.ts`: the model files, extensions, budget and credits as in Component F.
- `tests/static/no-dynamic-code.test.ts` and the no-`role="dialog"` check stay.

### Property tests

Properties 32 to 38 above, one file each. Failing seeds are kept as fixed regression cases beside the test.

### Visual and manual checks (Browser_Checker, not part of `npm test`)

At 1280 by 720 with chrome-devtools. On every page that is interacted with, click "Mute" before any other interaction. Those pages use `?title=0`, because the Ledger (and its Mute button) is inert behind the Title_Card; Level 1 still opens unsolved, so the Tutorial runs. The title screenshot is taken on a fresh `?` page with no interaction at all, and sound never starts without a gesture. Then:

1. Shell iteration (task 2): at least three rounds of screenshot, compare with the Concept_Art, list differences, fix. Iteration shots go to `.tmp-shots/` (ignored by `.gitignore`).
2. Final screenshots (task 10) into `docs/screenshots/`: `mansion-title.png` (`?`), `mansion-level1-lit.png` (`?title=0&level=1&solved=1`), `mansion-level2-solved.png` (`?title=0&level=2&solved=1`, the cyan Light_Path), `mansion-level4-haunted.png` (`?title=0&level=4`, the pink Loop_Ring), `mansion-level5-solved.png` (`?title=0&level=5&solved=1`). For each, read it next to the Concept_Art, list the differences, fix the biggest one, and log it.
3. Mouse-only play of all five Levels on one `?title=0` page (Mute first), with a timer around the first play of Level 1 (target under 20 s, Tutorial on), using only clicks on Rooms, Cells, Formula_Buttons and card buttons.
4. Ledger overflow check through `evaluate_script`: the Ledger column's `scrollHeight <= clientHeight` for a 3 by 3 Level with three button rows and for the Sandbox.
5. Average fps over 5 s (a `requestAnimationFrame` counter) in the title view, Level 1 lit, Level 4 haunted and Level 5 solved; record with the machine description.
6. Close the page when done.

## File Layout

New or changed paths only.

```text
levels/level-1.json … level-5.json      # `guide` field only
public/
├── concept-art.jpg                     # NEW title backdrop (task 9)
└── models/
    ├── CREDITS.md                      # NEW
    ├── furniture/                      # NEW vendored .gltf, .bin, textures
    └── halloween/                      # NEW vendored .gltf, .bin, textures
src/
├── main.ts                             # model preload, pointer wiring, coach overlay, clock, idle pulse
├── guide/                              # NEW, pure
│   ├── draftEdit.ts, tutorial.ts, instruction.ts, failure.ts, hints.ts, stars.ts
├── level/schema.ts, validate.ts        # `guide`
├── scene/
│   ├── deriveSceneState.ts             # guide block
│   └── preview.ts                      # NEW, pure
├── state/
│   ├── gameState.ts                    # clickCell, setDraft, skipTutorial, pulseHint, guide snapshot, clock
│   └── guideState.ts                   # NEW wiring for the guide
├── auditor/uiCopy.ts, idleTimer.ts     # new copy; idle pulses Hint
└── ui/
    ├── layout/Layout.ts                # overlaySlot
    ├── guide/coach.ts                  # NEW Coach_Mark overlay
    ├── cards/titleCard.ts, titleBackdrop.ts (NEW), actionCard.ts, completeCard.ts, endCard.ts
    ├── ledger/Ledger.ts, cell.ts, formulaBar.ts, goalBar.ts, controls.ts, buttons.ts (NEW), theme.ts (NEW)
    └── hotel/
        ├── Hotel.ts, camera.ts (NEW), hover.ts, palette.ts, textures.ts
        ├── models/manifest.ts, library.ts, gltf.ts, place.ts      # NEW
        └── parts/
            ├── facade.ts               # the Mansion root
            ├── shell/layout.ts (pure), tiers.ts, mansard.ts, towers.ts, staircase.ts, chimneys.ts   # NEW
            ├── neon.ts, loopRing.ts, yard.ts, lanterns.ts, branches.ts                         # NEW
            └── room.ts, props.ts, corridor.ts, guest.ts, sign.ts, thirteenth.ts, backdrop.ts, fog.ts, speech.ts (changed)
tests/                                  # mirrors the above, plus tests/static/models.test.ts
docs/
├── asset-provenance.md                 # model packs and the title backdrop
└── screenshots/mansion-*.png
README.md
```

How the new files fit the steering rules: `src/guide/` and `shell/layout.ts` are pure and covered by the import-boundary test; `src/scene/preview.ts` is in `src/scene/`, which may import the evaluator; `src/state/guideState.ts` is wiring; all new Hotel parts follow the `createXPart` + `tick` + `dispose` shape; Guests stay owned by the Hotel root; player-facing copy stays in `levels/*.json`, `rules.ts` and `uiCopy.ts`; tests mirror source paths. `src/ui/guide/` is a new UI folder next to `ledger/` and `cards/`; `structure.md` lists the `ui/` subfolders by example and needs no change. `tech.md` already allows `three/examples/jsm` modules; `GLTFLoader` is one of them, and the steering updates note the model files.

## Assumptions and open points

- Both packs are expected to be CC0 (the owner approved them as such). If one is not, task 1 stops using it and reports; the game falls back as described.
- The model file names in the manifest are chosen in task 1 from the real clones; the role list is fixed here. If a pack has no file for a role (for example no `skullCandle`), the closest model is used and the choice is logged, or the role is dropped from the manifest and its use is skipped.
- The brief's "Type any number." accepts any number in the speech line, but the Tutorial only advances on a number from 1 to 999, because 0 does not light the room. A 0 gets the gentle Failure_Line.
- "Under 60 seconds" is measured from the start of the attempt, not from the first keystroke; a long read of the goal counts.
- Stars and the Tutorial flag live in memory for the page load. Saved progress stays out of scope.
- The Staircase is on the right and the Side_Tower on the left, as in the art's first panel; the Light_Path does not follow the Staircase (the art's panel 2 does), because the room-to-room paths must stay short and readable for all pairs. It bends out in front of the Bay_Tiers instead.
- The title view has no Mute button in reach (the Ledger is inert behind the card), so interactive browser checks use `?title=0` pages and mute first; the title screenshot needs no interaction and is silent because sound only starts after a gesture.
- Frame rates measured on a fast machine say nothing about slow ones; the point-light cap and the emissive-only Sandbox are the safety margin.
