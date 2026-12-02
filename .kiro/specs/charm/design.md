# Design Document

## Overview

Spec 2, "Charm", turns the Spec 1 build into a cosy-spooky cartoon: a bright front-on dollhouse hotel with cute ghosts, juicy feedback, a looping music-box waltz, a title card, a goal checklist, a real text input, and one new level, Level 3 "The Long Table", which adds `=SUM(A1:C1)`. It reuses the Spec 1 pipeline unchanged in shape:

`Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`

Design goals, in priority order:

1. **Nothing breaks**: the evaluator stays pure and safe, the one-way data flow and import boundary stay, every Spec 1 test that this spec does not intentionally change keeps passing.
2. **Always playable**: the work is ordered in six sections. After the last task of each section the game runs, all levels are solvable and `npm test` passes.
3. **Clear to a new player**: title card, goal checklist, pulsing target cell, ghost wishes, hint and restart.
4. **Charming**: saturated palette, toon shading with outlines, cute ghosts, every action answers back.
5. **Gentle sound**: a quiet waltz that grows as rooms light, short cute effects, no drone.
6. **Small, testable parts**: new logic is pure functions (goal list, target cell, slot mapping, camera fit, score, SUM); WebAudio and Three.js stay at the edges and are tested with fakes.

### Reuse map

| Existing module (Spec 1) | How Spec 2 reuses it |
|---|---|
| `src/evaluator/tokenizer.ts`, `parser.ts`, `printer.ts`, `graph.ts`, `evaluate.ts`, `types.ts` | Extended for `SUM`: three new token kinds, one new `Expr` variant, a range helper, edges for every Cell in a range. Same pure, bounded, never-throw rules. |
| `src/level/schema.ts`, `validate.ts`, `objectives.ts` | Optional new fields (`label`, `wish`, `span`), one new objective kind (`roomSumsRooms`), a position-consistency rule. `schemaVersion` stays `1`; every new field is optional so Spec 1 level files stay valid. |
| `src/scene/deriveSceneState.ts` | Adds seats, selected room, invalid-edit tick and wishes. Still the only input to the Hotel. |
| `src/audio/pitch.ts` | Unchanged. Room value still maps to pitch; music layers and chimes call it. |
| `src/audio/engine.ts` | Keeps the fake-friendly `AudioContextLike` and `blip` helper; gains `playSfx`, music start/stop, volume. It stays the only module that constructs an `AudioContext`. |
| `src/state/gameState.ts`, `debugQuery.ts` | Adds `goals`, `targetCell`, `phase`; `restart()`; `startSandbox()`; debug `title` parameter and `level=3`. |
| `src/ui/hotel/Hotel.ts` and `parts/` | `room.ts`, `guest.ts`, `corridor.ts`, `sign.ts`, `facade.ts`, `backdrop.ts`, `lightning.ts` are reworked in place; new parts plug into `Hotel.ts` with the same `createXPart(...)` + `update/dispose` shape. |
| `src/ui/ledger/*`, `controls.ts`, `Layout.ts` | The grid, notes, live region and controls stay. The Formula_Bar, goal bar and buttons are added; the edit path changes. |
| `tests/` layout, fake canvas, fake `AudioContext`, property conventions | Reused. New tests mirror source paths. |

### Decisions

| Topic | Finding | Decision |
|---|---|---|
| Toon shading | Three's `MeshToonMaterial` takes a `gradientMap`; a small `DataTexture` with `NearestFilter` gives hard bands ([Three.js docs: MeshToonMaterial](https://threejs.org/docs/#api/en/materials/MeshToonMaterial)). | One shared 4-step gradient texture built in code (`toon.ts`). No file loaded. |
| Outlines | An inverted hull (a back-face copy of the mesh, slightly scaled, flat dark colour) is the cheapest outline and needs no post-processing pass. | `createOutline(mesh, thickness)` adds a `BackSide` `MeshBasicMaterial` child in aubergine. Used on the building shell, props and ghosts. |
| Bloom vs toon | Strong bloom washes toon bands. | Keep `UnrealBloomPass` at strength 0.3, radius 0.4, threshold 0.85. Light vignette only. Grain removed, blur bands removed (a front-on building that fills 85% of the panel would be blurred at the roof sign and axis labels). |
| Music timing | WebAudio's clock is far more precise than `setTimeout`; the standard pattern is a short look-ahead timer that schedules notes slightly ahead on the audio clock ([web.dev: A tale of two clocks](https://web.dev/articles/audio-scheduling)). | `music.ts` runs a 50 ms timer that schedules notes up to 0.2 s ahead. Timer and clock are injected, so tests use a fake. |
| Bounded sound | Every started oscillator must be stopped, or a drone remains. | The scheduler keeps a live-node set; each note stops itself and removes itself on end; `stop()` stops, disconnects and clears the set. A test asserts the set is empty. |
| Where WebAudio lives | `tech.md` says only `engine.ts` touches WebAudio. | `engine.ts` still alone creates the `AudioContext`. `music.ts` receives an `AudioContextLike` as an argument and never names the global, so the rule holds in spirit and in the static test. |
| Sandbox size vs "rooms at least 140 px" | A 6 by 6 grid cannot fit 140 px slots in 896 by 612. | Requirement 8.4 sets a 100 px minimum for the Sandbox; 3 by 3 Levels keep 140 px (the slots come out near 245 px). |
| Position rule | The brief says each room matches its cell by position. | The validator requires `position` to equal the position implied by `cell`. The Hotel places rooms from the cell, so the rule is a consistency check only. |
| Widened dining room | The brief says the dining room "grows wider" and seats one ghost per summed cell. | Optional `span` on a Room gives the number of Slots it covers when it holds a SUM. The covered Slots must be free. The Room is its normal width until its Cell holds a SUM, then it eases to `span` Slots wide. |
| Cards vs "no modal dialogs" | Spec 1 forbade a title screen and modals. The brief adds a title card and level-complete card. | Cards are inline, `role="region"`, not `role="dialog"`, never trap focus, and the hotel keeps animating behind them. `product.md` is updated to say so. |
| Auto-advance | Spec 1 advanced to the next Level 1.8 s after solving. | Replaced by the Complete_Card and the Next_Room_Button (Enter also works). |
| Lightning | Spec 1 used a flash and a silhouette in a window. That reads as scary. | Replaced by a soft shooting star and a brief warm brightening. The `flash` debug parameter keeps its name. |
| Idle hint sound | Spec 1 used square knocks and a sawtooth creak. | Replaced by a soft two-note bell nudge. |
| Ledger look | The brief changes the hotel, not the ledger paper. | The ledger stays aged paper but its frame and the letterbox use a Palette colour, and fonts get larger. |

## Architecture

### High-level module map

```mermaid
graph TD
    subgraph Core Logic - pure
        Tok[Tokenizer + SUM tokens]
        Parse[Parser + SUM]
        PP[Pretty_Printer]
        Range[Range helper]
        Dep[Dependency Graph]
        Eval[Evaluator]
        LevelVal[Level Validator]
        Obj[Objective Checker]
        Goals[Goal list + target cell + wishes]
        Slots[Slot mapping + camera fit]
        Flow[Phase flow]
        Pitch[Pitch Mapper]
        Score[Waltz score]
        Scene[Scene State Derivation]
        Notes[Auditor Note Selector]
    end

    subgraph Browser Layer - Ledger and Cards
        LedgerUI[Ledger + Formula_Bar + Goal_Bar + buttons]
        Cards[Title / Complete / End cards]
        Controls[Music, Volume, Mute, Reduced motion]
        A11y[Live_Region]
    end

    subgraph Browser Layer - Audio
        Engine[engine.ts - only AudioContext creator]
        Music[music.ts - Music_Scheduler]
        Sfx[Effect_Sounds]
    end

    subgraph Browser Layer - Hotel parts - Three.js
        HotelRoot[Hotel root]
        PartRoom[Room + Props + Wallpaper]
        PartRibbon[Ribbon]
        PartGuest[Cute_Ghost + Speech_Bubble]
        PartRoof[Roof_Dressing + Sign + Light_String]
        PartSky[Backdrop + shooting star]
        PartJuice[Particles + tweens]
        PartAxes[Axis_Labels]
    end

    LevelJSON[Level JSON x3 + sandbox] --> LevelVal --> GameState[Game State store]
    LedgerUI -- commit --> GameState
    GameState --> Tok --> Parse --> Range --> Dep --> Eval
    Eval --> EvalResult[Evaluation_Result]
    EvalResult --> Obj --> Goals
    EvalResult --> Scene
    Goals --> Snapshot
    Obj --> Flow --> Cards
    Scene --> SceneState
    EvalResult --> Pitch --> Engine
    Score --> Music --> Engine
    Engine --> Sfx
    SceneState --> HotelRoot
    HotelRoot --> PartRoom
    HotelRoot --> PartRibbon
    HotelRoot --> PartGuest
    HotelRoot --> PartRoof
    HotelRoot --> PartSky
    HotelRoot --> PartJuice
    HotelRoot --> PartAxes
    Snapshot --> LedgerUI
    Snapshot --> Controls
    EvalResult --> Notes --> LedgerUI
    Parse -. uses .-> PP
```

### Data flow per Player action (changes from Spec 1)

1. **Start**: the Title_Card shows (`phase = title`). Start (click, Enter or Space) hides it, sets `phase = playing`, selects B2, focuses the Formula_Bar and starts the Audio_Engine from that gesture.
2. **Edit**: click a Cell -> selection updates -> the Formula_Bar shows the address and text and takes focus. Typing a printable key while a Cell has focus moves focus to the Formula_Bar. The Formula_Bar input emits draft text; the selected Cell mirrors it. The first draft in the Target_Cell calls `game.touch(address)`.
3. **Commit** (Enter in the Formula_Bar): the Ledger commits to `GameState`, which runs the Spec 1 pipeline once and then derives:
   - `objectives = checkObjectives(level, result)` (now with `roomSumsRooms`).
   - `goals = buildGoalList(level, levelNumber, levelCount, objectives, labels)`.
   - `targetCell = nextTargetCell(level, objectives, touched)`.
   - `scene = deriveSceneState(level, result, objectives, ...)` with seats, wishes, selected room and invalid-edit info.
4. **Renderers** each take what they need from the `Snapshot`: the Ledger draws grid, goals, target pulse, note and shake; the Hotel diffs `SceneState` and plays juice; the Audio_Engine plays pop, bonk, whoosh and updates the music layers; the Auditor writes the note.
5. **Solve**: when `objectives.allMet` first becomes true, `onSolved` fires. The Hotel finishes any glide (`whenGuestsSettled`), plays the celebration and the fanfare; then `flow` moves to `complete` and the Complete_Card slides in. Nothing advances on its own. `Next room` (click or Enter) loads the next Level or, after the last, the End_Card; the End_Card's button loads the Sandbox.
6. **Hotel hover** -> `onSlotHover(address | null)` callback -> `ledger.setHoverCell(address)`. The callback carries a Cell address taken from static Level geometry, not Cell text.

### Phase flow (`src/state/flow.ts`, pure)

```mermaid
stateDiagram-v2
    [*] --> title
    title --> playing: start
    playing --> complete: solved
    complete --> playing: next (more levels)
    complete --> end: next (last level)
    end --> sandbox: openSandbox
    playing --> playing: restart
    sandbox --> sandbox: restart
```

```ts
type Phase = 'title' | 'playing' | 'complete' | 'end' | 'sandbox';
type FlowEvent =
  | { type: 'start' }
  | { type: 'solved' }
  | { type: 'next'; hasNextLevel: boolean }
  | { type: 'openSandbox' }
  | { type: 'restart' };
function nextPhase(phase: Phase, event: FlowEvent): Phase; // unchanged phase for events that do not apply
```

`debugQuery.title === false` starts in `playing`. `solved` fires once per Level; `restart` clears that guard.

## Components and Interfaces

Only new or changed components are described. Unchanged Spec 1 components (parser error rules, note selector, idle timer, layout scaling) are not repeated.

### A. Evaluator changes (pure, `src/evaluator/`)

**Tokenizer.** Three new token kinds, `lparen`, `rparen`, `colon`. `startsToken` includes `(`, `)` and `:`. `SUM` stays an `identifier` token (letters then optional digits). Any other character still starts an `invalid` run. The 64-character slice and the "always ends with eof" rule stay.

```ts
type Token = ... | { kind: 'lparen' } | { kind: 'rparen' } | { kind: 'colon' };
```

**Types.**

```ts
type Expr = ... | { type: 'sum'; from: CellAddress; to: CellAddress }; // normalised: from <= to, one row or one column
```

**Range helper (`src/evaluator/range.ts`).**

```ts
function normaliseRange(a: CellAddress, b: CellAddress): { from: CellAddress; to: CellAddress } | null; // null if not one row or one column
function rangeCells(from: CellAddress, to: CellAddress): CellAddress[]; // row range left to right, column range top to bottom
```

Pure. `rangeCells` returns at most 6 Cells in a 6 by 6 Grid.

**Grammar.** `sum := "=" ident("SUM", case-insensitive) "(" ident ":" ident ")" eof`. The parser checks the token pattern `equals, identifier, lparen, identifier, colon, identifier, rparen, eof`. For anything that starts with `=` and an identifier followed by `(`:

| Text | Result |
|---|---|
| `=SUM(A1:C1)`, `=sum(c1:a1)` | `sum` expression `A1:C1` |
| `=SUM(A1:B2)` | parse diagnostic "SUM takes one row or one column such as A1:C1" |
| `=SUM(A1:G1)`, `=SUM(A1:A9)` | range diagnostic naming the Cell outside the Grid |
| `=SUM(A1)`, `=SUM()`, `=SUM(A1:C1` | parse diagnostic "write SUM like =SUM(A1:C1)" |
| `=AVG(A1:C1)` | parse diagnostic "AVG is not a function this hotel knows yet; try SUM" |

Reference parsing reuses `parseReference` for each end of the range, so the existing grid checks and messages apply.

**Graph.** `buildGraph` gives a `sum` expression one edge per Cell in `rangeCells(from, to)`, in range order. `analyseGraph` is unchanged; a SUM whose range contains its own Cell is a self-edge and is caught as a cycle by the existing back-edge rule.

**Evaluate.** The single-dependency shortcut (`deps[0]`) becomes a switch on the expression type:

```ts
case 'reference': value = computed.get(deps[0]) ?? 0
case 'sum':       value = Math.min(999, deps.slice(0, MAX_HOPS_PER_CELL).reduce((s, d) => s + (computed.get(d) ?? 0), 0))
```

Dependencies come earlier in `order`, so each is one lookup. Cycle-affected Cells stay 0 with a cycle diagnostic. `MAX_HOPS_PER_CELL` (36) is respected.

**Printer.** `printExpr` prints a sum as `=SUM(${from}:${to})`.

### B. Level schema, validator and objectives (pure, `src/level/`)

```ts
type Room = { id; cell; position; span?: number };            // span >= 1, default 1
type Guest = { id; roomId; trait; wish?: string };
type Objective =
  | { kind: 'roomLit'; roomId: string; label?: string }
  | { kind: 'guestReachesRoom'; guestId; sourceRoomId; targetRoomId; label?: string }
  | { kind: 'roomSumsRooms'; roomId: string; sourceRoomIds: string[]; label?: string };
```

Validator additions (each returns the exact field path):

| Rule | Path |
|---|---|
| `room.position` equals `{ col: columnIndex(cell), floor: row - 1 }` | `rooms[i].position` |
| `span`, if present, is an integer 1 to `grid.columns` | `rooms[i].span` |
| the extra Slots a span covers (same floor, centred on the Room's column, clipped never) must lie in the Grid and hold no other Room | `rooms[i].span` |
| `guest.wish`, if present, is a string of at most 80 characters | `guests[i].wish` |
| `objective.label`, if present, is a string of at most 80 characters | `objectives[i].label` |
| `roomSumsRooms.roomId` names a Room; `sourceRoomIds` is a non-empty array of Room ids | `objectives[i].roomId`, `objectives[i].sourceRoomIds[j]` |

A widened Room is centred on its own column and extends `(span - 1) / 2` Slots each side, so `span` must be odd (1, 3, 5); even values fail at `rooms[i].span`. Empty `objectives` is allowed only when `storedSolution` is also empty (the Sandbox); otherwise the Spec 1 rule stands.

**Objective checker.** Adds:

```ts
roomSumsRooms met = every source Room lit
                 && every source Room's Cell is in dependencies(room.cell)
                 && value(room.cell) > 0
```

A plain number in the dining Cell has no dependencies, so it never meets this, even when it equals the total. `guestReachesRoom` and `roomLit` are unchanged.

**Goal list (`src/level/goals.ts`).**

```ts
type GoalItem = { id: string; text: string; done: boolean };
type GoalList = { levelNumber: number | null; levelCount: number; levelName: string; items: GoalItem[]; allDone: boolean };

function buildGoalList(level, levelNumber: number | null, levelCount, report, defaults: GoalDefaults): GoalList;
function nextTargetCell(level, report, touched: ReadonlySet<CellAddress>): CellAddress | null;
function guestWishes(level, report): Array<{ guestId: string; wish: string }>;
```

- `buildGoalList` returns one item per objective in order, `text = objective.label ?? defaults[objective.kind](...)`, `done = status.met`. `allDone = items.every(done)` (and is `false` for an empty list: the Sandbox has nothing to complete).
- `nextTargetCell` takes the first unmet objective and returns the target Room's Cell (`roomLit` -> the Room; `guestReachesRoom` -> the target Room; `roomSumsRooms` -> the dining Room). It returns `null` when all are met, when the Cell is in `touched`, or when the Level has no objectives.
- `guestWishes` lists a Guest only while its objective is unmet: the Guest of a `roomLit` Room (by `roomId`), the named Guest of `guestReachesRoom`, and every Guest whose home Room is in `sourceRoomIds` for `roomSumsRooms`. A Guest without `wish` is omitted.
- `defaults` (global copy as data) lives in `src/auditor/uiCopy.ts` and is passed in, so `src/level/` stays pure and holds no copy.

### C. Scene state (pure, `src/scene/deriveSceneState.ts`)

```ts
type RoomSceneState   = { roomId; lit; value; seats: number };       // seats = number of summed Cells, 0 when the Cell is not a SUM
type GuestSceneState  = { guestId; roomId; trait; seat: number; wish: string | null };
type SceneState = {
  rooms; corridors; guests;
  levelComplete: boolean;
  easterEggFlickerTick: number;
  selectedRoomId: string | null;                         // Room bound to the selected Cell, or null (Empty_Slot)
  selectedCell: CellAddress;                             // for Empty_Slot highlight
  invalid: { tick: number; roomId: string | null };      // tick rises on each invalid commit
};
```

`deriveSceneState(level, result, objectives, selection, prev, flags)` where `prev = { flickerTick, invalidTick }` and `flags = { easterEgg: boolean; invalidCell: CellAddress | null }`. Rules:

- `seats` for a Room is `dependencies.length` when it is at least 2, else 0. A Room with seats is "expanded" (the Hotel widens it to its `span`).
- A Guest moves only while a met `guestReachesRoom` or `roomSumsRooms` objective names it. For `roomSumsRooms`, a Guest whose home Room Cell is in the dining Cell's dependencies moves to the dining Room with `seat` equal to its Cell's index in the dependency list. Every other Guest has `seat = 0`.
- `wish` comes from `guestWishes`, else `null`.
- Corridors are unchanged: one per dependency edge between Room-bound Cells. A SUM therefore gives one Ribbon per source Room.
- `invalid.roomId` is the Room bound to `invalidCell`, or `null`.

### D. Game state and flow (`src/state/`)

`Snapshot` gains `goals: GoalList`, `targetCell: CellAddress | null`, `phase: Phase`, `levelCount: number`. `GameState` gains:

```ts
touch(address): void;     // marks a Cell as typed in this Level; clears the pulse when it is the target
restart(): void;          // reset Cells to initialCells, select B2, opening note, clear touched, re-arm solved
startSandbox(): AdvanceResult;
startPlaying(): void;     // title -> playing
```

`levels` is `[level-1, level-2, level-3]`; `sandbox.json` is held separately and is not counted by `levelCount`. `advance()` returns `{ ok: false, reason: 'last-level' }` after Level 3, which the wiring turns into the End_Card. The 1.8 s auto-advance timer in `main.ts` is removed.

`debugQuery` adds `title: boolean` (default true; `0` sets false) and accepts `level=3`.

### E. Ledger (browser layer, `src/ui/ledger/`)

New and changed pieces:

- **`formulaBar.ts`**: a row `[address chip] [input]`. The input is `<input type="text" maxlength="64" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Formula for B2">`, 36 px tall, 16 px text. `onDraft(text)` mirrors into the Cell; Enter commits; Escape discards. A paste larger than 64 characters is truncated by `maxlength`. Draft text is Cell text only and goes through the same commit path.
- **`Ledger.ts`**: the grid cell is no longer the editing surface. A click selects and focuses the Formula_Bar. A `keydown` for a printable key on the grid focuses the Formula_Bar and seeds the draft with that character. Arrow keys move the selection when the grid has focus and no draft is in progress. The red-ink stamp, selection indicator and focus indicator stay.
- **`goalBar.ts`**: renders `GoalList` as `Level N of M — Name` plus a list of rows `[☐/☑] text`. A newly done row plays a 0.4 s tick animation (skipped under reduced motion) and `announce("<label>, done")` is called.
- **`buttons`**: Hint and Restart buttons in the ledger footer next to the Spec 1 controls.
- **Target pulse**: the Cell with `data-target="true"` pulses softly (CSS animation on outline and background); removed when `targetCell` becomes null.
- **Shake**: when a commit produces a new diagnostic for a Cell, the Cell gets a 0.4 s shake class. The stamp text remains.
- **Hover**: `setHoverCell(address | null)` toggles `data-hover` (a dashed pink outline plus a small pin glyph), distinct from selection (filled) and focus (thick outline).
- **Notes**: Caveat at 22 px minimum, margin note limited to two lines.

### F. Cards (browser layer, `src/ui/cards/`)

`titleCard.ts`, `completeCard.ts`, `endCard.ts` each export `createXCard(parent, copy, handlers)` returning `{ show(), hide(), dispose() }`. They take copy as an argument from `src/auditor/uiCopy.ts` or the Level file, and have no value import from `src/evaluator/` or `src/level/`. Markup is a `<section role="region" aria-label="…">`, never `role="dialog"`. The Title_Card pictures are three inline SVGs built in code (a cell with a cursor, a keyboard with a number and a formula, a lit window with a ghost). Each card focuses its button on show. The Complete_Card and End_Card slide in with a CSS transform over 0.4 s (instant under reduced motion). While a card is shown, the Ledger root gets the `inert` attribute.

### G. Hotel, layout and camera (`src/ui/hotel/`)

**Slot mapping (pure, `src/ui/hotel/slots.ts`).**

```ts
function cellToSlot(cell: CellAddress): { col: number; floor: number };
function slotToCell(slot: { col: number; floor: number }): CellAddress;
function allSlots(grid: GridShape): Array<{ cell: CellAddress; col: number; floor: number }>;
function slotWorldCenter(slot, grid): THREE.Vector3; // used by every part
```

`SLOT_WIDTH = 6`, `SLOT_HEIGHT = 5` (aspect 6:5), `FLOOR_GAP` and `WALL` constants. Row 1 is floor 0 at the bottom.

**Camera (`Hotel.ts`).** `CAMERA_ELEVATION_DEG` goes from 40 to 8 and `FILL_HEIGHT` from 0.7 to 0.85; `FILL_WIDTH_MAX` stays 0.9. `fitCameraDistance(box, aspect)` is reused as the pure fit function and gains an exported `slotPixelWidth(box, aspect, panelPx, slotWorldWidth)` helper so tests can check the 140 px and 100 px minimums for a 3 by 3 and a 6 by 6 Grid at the 896 by 720 logical panel.

For a 3 by 3 Level: height-limited fill gives about 612 px of height, so a Slot is about 204 px tall and about 245 px wide, and the building is about 735 px (82%) wide. For the 6 by 6 Sandbox: about 102 px tall and 122 px wide per Slot.

**Palette (`palette.ts`).**

| Name | Value | Use |
|---|---|---|
| Sky top (deep violet) | `#3b1e7a` | sky gradient top |
| Sky bottom (indigo) | `#2b3a9c` | sky gradient bottom |
| Moon cream | `#fff3c4` | moon, Sign backing |
| Wall plum | `#8a4a9e` | walls, Wallpaper set A |
| Wall teal | `#2fb5a8` | walls, Wallpaper set B |
| Trim gold | `#f2c14e` | trim, Sign, frames |
| Lit orange | `#ff9f43` | lit Room light |
| Lit pink | `#ff7eb6` | lit Room accent, blush |
| Unlit dusk | `#5b5aa6` | unlit Room wall |
| Ghost mint | `#e6fff5` | ghost body |
| Ghost cyan | `#5ff0ff` | ghost glow, Ribbon |
| Candy pink | `#ff5fa2` | accents, highlight |
| Lime | `#b6f24a` | accents, tick, Confetti |
| Outline | `#3b1d5a` | outline (thin only, never a large surface) |
| Paper | `#f6ecd2` | Ledger paper |
| Ink red | `#8c1c13` | Auditor ink and stamps |

A unit test computes relative luminance for every colour used for a large surface (sky top and bottom, walls, unlit dusk, frame background) and asserts at least 0.03. The Outline colour is exempt because it is thin. The Spec 1 colours (`midnightBlue`, `loopMagenta`, `oxbloodRed`) are removed or remapped; the Ledger frame background becomes sky bottom.

**Toon helpers (`toon.ts`).**

```ts
function createToonGradient(steps = 4): THREE.DataTexture;           // NearestFilter, shared
function toonMaterial(color: number, opts?: { emissive?: number; emissiveIntensity?: number }): THREE.MeshToonMaterial;
function createOutline(mesh: THREE.Mesh, thickness: number): THREE.Mesh; // BackSide child, Palette.outline
```

**Backdrop (`backdrop.ts`).** A full-panel canvas-texture gradient plane (violet to indigo), a twinkling `Points` set of stars (fixed count, per-star phase attribute), and a large flat cream moon with soft craters. The Spec 1 dark fog and vignette-grain pass is replaced by `vignette.ts` (light vignette only; `vignetteGrain.ts` is renamed and the grain uniform removed).

**Axis labels (`parts/axes.ts`).** Column letters under each column and floor numbers up the left side as canvas-texture planes using the self-hosted heading font, gold on a plum chip.

**Room part (`parts/room.ts`, `parts/props.ts`).**

```ts
type RoomPart = {
  update(state: RoomSceneState | null, motion: Motion): void; // null for an Empty_Slot
  setHighlight(on: boolean): void;
  setWidthSlots(slots: number): void;      // eased widen for a SUM Room
  seatPosition(index: number): THREE.Vector3;
  dispose(): void;
};
```

- A rounded-box shell with toon material, outline and gold trim. Wallpaper from `WALLPAPERS[slotIndex % WALLPAPERS.length]` (a fixed table of eight Palette-based colours). Two or three Props from `PROP_SETS[slotIndex % PROP_SETS.length]` (a fixed table). `variantForSlot` (existing) becomes `variantForSlot(slotIndex)` returning `{ wallpaper, props }`; it is deterministic.
- `props.ts` exports `createProp(kind)` for `bed | armchair | lamp | piano | bathtub | bookshelf | table`, each built from primitives with `toonMaterial` and `createOutline`.
- Unlit: wallpaper mixed toward Unlit dusk, lamp emissive off. Lit: lamp emissive orange/pink, wallpaper brightened; point-light-free (emissive only), so cost stays flat. `glowIntensity(value)` stays a pure monotonic function with `glow(999) >= 1.5 * glow(1)`; it is retuned from the Spec 1 curve.
- Empty_Slot: same shell and props with the Cell address muted.
- Juice hooks: `bounce()` (scale spring 0.2 s), `popLamp()` (lamp scale overshoot plus Sparkles burst).

**Cute_Ghost (`parts/guest.ts`).** Body: a lathe or sphere-cap plus a wavy-hem skirt (opaque, mint, emissive cyan edge), outline. Eyes: two white discs with dark pupils; blink by scaling eye Y every 2 to 5 s (cosmetic random); pupils offset toward the selected Room. Mouth: a small torus arc. Blush: two pink discs. Traits: hat (cone or top hat), suitcase (box with handle), monocle (torus on a stem), each at least 30% of body height. Idle bob (sine); `squashStretch(dir, t)` during moves; `cheer()` (jump and spin), `shrug()` (shoulder-less: a quick tilt and a small wobble with a "?" puff), `wave()` (tilt side to side). Drowsy when its Room is unlit: eyelids half closed; opens when lit. A `GuestPart` exposes `moveAlong(path: THREE.Curve<THREE.Vector3>, seconds)`, `settle(position)`, `isMoving()`. The Spec 1 Trail is kept and recoloured mint.

**Speech_Bubble (`parts/speech.ts`).** A canvas-texture sprite (rounded white bubble, tail, Caveat text, max 80 characters, wrapped to two lines) parented to the Guest. Shown while `GuestSceneState.wish` is not null; hidden otherwise. Under reduced motion it appears without the pop-in scale.

**Ribbon (`parts/corridor.ts`, reworked).** For each `CorridorSceneState`, a `CatmullRomCurve3` from the source Room's front edge to the target's (a gentle arc, since rooms may be diagonal in Level 3). A thin tube mesh drawn with a `drawRange` that grows over 0.6 s, a cyan emissive material, chevron sprites along the curve pointing at the target, and a sparkle at the tip. The Glide samples the same curve. `grow(corridor)` and `remove(corridor)` keep the Spec 1 interface shape. Under reduced motion the full tube appears at once.

**Roof_Dressing (`parts/roof.ts`, extends `facade.ts`, `sign.ts`).** Crooked chimney (a rotated box) with 3 smoke puffs recycled on a loop; 4 bats (flat toon shapes) on circular paths around the moon; the Sign as a gold-trimmed glowing panel with a soft 4-second brightness pulse (no flicker); `LightString` as a `InstancedMesh` of at least 12 bulbs along the roof edge and floor lines, each with its own phase for twinkle.

**Shooting star (`parts/lightning.ts`, reworked).** Keeps its file name and `forceFlash` option to keep the debug parameter. Every 20 to 40 s a star streaks across the sky and the Hotel brightens warmly for 0.6 s. No window silhouette. Off under reduced motion.

**Juice (`parts/particles.ts`, `tween.ts`).**

```ts
// tween.ts: pure
function easeOutBack(t: number): number;
function easeOutCubic(t: number): number;
function springBounce(t: number): number;       // 0..1 -> scale offset, settles at 0
function squashStretch(speed: number): { sx: number; sy: number }; // preserves volume: sx * sy ≈ 1
function shakeOffset(t: number): number;        // damped sine, 0 at t=0 and t=1
```

`particles.ts` creates a fixed pool (`MAX_PARTICLES = 200`) of `Points` or instanced quads allocated at load, with `emit(kind, origin, count)` for `sparkle` and `confetti`, and `tick(dt)`. Every particle has a lifetime of at most 4 s and returns to the pool. Cosmetic randomness only. Under reduced motion `emit` is a no-op.

**Hotel root (`Hotel.ts`).** Builds one Slot per Grid Cell from `allSlots(level.grid)`; a Room part for Slots with a Room, an Empty_Slot otherwise. `loadLevel` builds slots, axis labels, Ribbons registry and Guests. `update(state)` diffs against the previous `SceneState`:

| Diff | Juice |
|---|---|
| `room.value` changed (valid) | Room `bounce()` |
| `room.lit` false -> true | `popLamp()`, Sparkles, Guest `cheer()`, Guest eyes open |
| `room.lit` true -> value change | glow eases in 0.4 s |
| `invalid.tick` rose | Guest of `invalid.roomId` (or first Guest) `shrug()` |
| new corridor | Ribbon draws in 0.6 s |
| Guest `roomId` or `seat` changed | `moveAlong(ribbonCurve)` then `settle(seatPosition)` |
| `room.seats > 0` | `setWidthSlots(span)` eases open |
| `levelComplete` true | confetti and bats burst, window pulse, then `whenGuestsSettled` callbacks |
| `selectedRoomId` / `selectedCell` changed | `setHighlight` on old and new Slot; ghosts look toward it |

`onSlotHover(cb)` registers a pointer-move raycaster over Slot meshes (throttled to animation frames) that calls `cb(address | null)`. No Cell text is read.

### H. Audio (`src/audio/`)

**Score (`score.ts`, pure).** Key: A natural minor. 3/4 time, 72 beats per minute (0.833 s per beat, 2.5 s per bar), 12 bars (30 s loop). Data only:

```ts
type NoteEvent = { beat: number; hz: number; beats: number; peak: number; voice: 'melody' | 'bass' | 'bell' };
const BAR_COUNT = 12; const BEATS_PER_BAR = 3; const BPM = 72;
function melodyNotes(): NoteEvent[];                         // fixed 12-bar music-box melody, hz from the A minor pentatonic plus the 2nd and 6th for colour
function layerNotesForBar(bar: number, litValues: number[]): NoteEvent[]; // one soft note per lit Room, on beat 1, pitched by valueToFrequency
function maxVoices(): number;                                // worst-case simultaneous notes
```

Constants: `NOTE_PEAK = 0.05`, `MUSIC_BUS_GAIN = 0.35`, `MAX_LAYERS = 8`, `MAX_NOTE_SECONDS = 2`, and `MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK <= 0.1` (checked by a test). With at most 3 simultaneous melody notes (the melody is monophonic with occasional overlaps) and up to 8 layer notes spread on the beat, `maxVoices()` is bounded by construction at 6: layers are assigned to alternating beats (1, 2 and 3 in rotation) so no more than 3 layers sound at once, and the melody is capped at 3 voices. `layerNotesForBar` receives the lit values in Room order; layers `i = 0..7` alternate bass (octave down, triangle) and bell (sine), and are placed on beat `i mod 3`.

**Music_Scheduler (`music.ts`).**

```ts
type MusicDeps = {
  ctx: AudioContextLike; out: GainLike;                       // supplied by engine.ts
  now: () => number;                                          // ctx.currentTime
  setTimer: (cb: () => void, ms: number) => unknown;          // setInterval-like
  clearTimer: (h: unknown) => void;
};
type MusicScheduler = {
  start(): void;
  setLitValues(values: number[]): void;   // layers update at the next bar line
  setEnabled(on: boolean): void;          // false: 0.5 s fade then stop()
  stop(): void;                           // stop and disconnect every live node; idempotent
  liveNodeCount(): number;                // for tests
};
```

Every 50 ms the timer schedules every note whose start falls within the next 0.2 s, once. A note is an oscillator plus a gain with an attack of 0.03 s and an exponential release, `stop` scheduled at note end plus 0.05, and a live-set entry removed in `onended`. The loop index wraps modulo `BAR_COUNT` and bar times are computed from a fixed start time (`barStart = t0 + loop * barSeconds * BAR_COUNT + bar * barSeconds`), so the loop has no gap or overlap and no accumulated drift. `setLitValues` stores the values; the layer list is taken when a bar is scheduled, so a Room that goes dark loses its layer at the next bar line. `stop()` calls `stop()` and `disconnect()` on every node in the live set and clears it.

**Engine (`engine.ts`, changed).**

```ts
type SfxName = 'pop' | 'whoosh' | 'sparkle' | 'bonk' | 'fanfare' | 'nudge';
// AudioEngine adds:
playSfx(name: SfxName): void;
setVolume(v: number): void;          // 0..1 -> master gain MASTER_GAIN * v
setMusicEnabled(on: boolean): void;
isMusicEnabled(): boolean;
```

- `start()` (from a gesture) creates the context, master gain and music bus, then starts the Music_Scheduler with `window.setInterval` supplied by `main.ts` through `createAudioEngine(createContext, { setTimer, clearTimer })`.
- `update()` drops the Spec 1 evaluation thud, keeps the per-room chime (a soft sine at the room pitch) and adds `pop` on a Room newly lit; it forwards the lit values to `scheduler.setLitValues`.
- Effect_Sounds are built with the existing `blip` helper (peak capped at `EVENT_PEAK_CAP = 0.12`):

| Name | Recipe |
|---|---|
| pop | sine 520 -> 880 Hz in 0.09 s, then a quiet sine at the room pitch |
| whoosh | triangle 300 -> 900 Hz over 0.35 s, peak 0.05 |
| sparkle | six sines in a rising A minor pentatonic arpeggio, 60 ms apart, 0.25 s each |
| bonk | sine 330 -> 180 Hz over 0.18 s, peak 0.08 (soft, no square wave) |
| fanfare | four sines on the chord `CHORD_HZ`, staggered 0.12 s, 1.2 s decay, peak 0.05 |
| nudge | two sines (660 Hz then 880 Hz), 0.3 s apart, peak 0.05 |

- `playKnocksAndCreak` is replaced by `playSfx('nudge')`. `playChord` is replaced by `playSfx('fanfare')` plus `playSfx('sparkle')`. The wiring in `main.ts` and the `idle` hook change accordingly.
- Volume and Mute combine: master gain is `muted ? 0 : MASTER_GAIN * volume`.

**Controls (`controls.ts`).** Adds the Music_Button (toggle, `aria-pressed`) and the Volume_Slider (`<input type="range" min="0" max="100" value="60" aria-label="Volume">`) beside the Mute_Button and Reduced-motion switch.

### I. Copy and data (no copy in rendering code)

- `src/auditor/uiCopy.ts` (new, data only, next to `rules.ts`): Title_Card text and captions, Complete_Card and End_Card text, button labels, default Goal_Item sentences per objective kind, and the Hint and Restart labels. `structure.md` says global notes live in `rules.ts`; this file sits beside it and follows the same rule (data, no logic), so `structure.md` is unchanged.
- Level-specific copy (`label`, `wish`, `notes`) lives in `levels/*.json`.
- `levels/sandbox.json`: `id: "sandbox"`, `name: "Free play"`, a 6 by 6 Grid, 36 Rooms with positions implied by their cells, four Guests (traits spread across hat, suitcase, monocle) in A1, C1, E1 and B3, `objectives: []`, `storedSolution: []`, `notes` for opening, hint and solved.

### J. Level 3 data (`levels/level-3.json`)

```json
{
  "schemaVersion": 1,
  "id": "level-3",
  "name": "The Long Table",
  "grid": { "columns": 3, "rows": 3 },
  "initialCells": { "A1": "4", "B1": "7", "C1": "9" },
  "rooms": [
    { "id": "greta", "cell": "A1", "position": { "col": 0, "floor": 0 } },
    { "id": "otto",  "cell": "B1", "position": { "col": 1, "floor": 0 } },
    { "id": "pip",   "cell": "C1", "position": { "col": 2, "floor": 0 } },
    { "id": "dining", "cell": "B2", "position": { "col": 1, "floor": 1 }, "span": 3 }
  ],
  "guests": [
    { "id": "greta", "roomId": "greta", "trait": "hat",      "wish": "I brought 4. Add us up in B2!" },
    { "id": "otto",  "roomId": "otto",  "trait": "suitcase", "wish": "I brought 7. Who is counting?" },
    { "id": "pip",   "roomId": "pip",   "trait": "monocle",  "wish": "I brought 9. Seat us together!" }
  ],
  "objectives": [
    { "kind": "roomLit", "roomId": "dining", "label": "Light the dining room" },
    { "kind": "roomSumsRooms", "roomId": "dining", "sourceRoomIds": ["greta", "otto", "pip"], "label": "Seat all three guests with a SUM" }
  ],
  "storedSolution": [ { "cell": "B2", "text": "=SUM(A1:C1)" } ],
  "notes": {
    "opening": "Three guests, three numbers, one table. Type =SUM(A1:C1) in B2.",
    "hint": "SUM adds a row for you. Try =SUM(A1:C1) in B2, then press Enter.",
    "solved": "20 at the table, and not one of them tipped. Try the sandbox."
  }
}
```

The solved note names the next step ("Try the sandbox") consistently with the End_Card. Note lengths are checked by a test against 120 characters.

The Dining_Room starts as an ordinary Room at B2. When the Cell holds a SUM, `seats = 3`, the Room eases open to 3 Slots (covering A2 and C2), and the three Guests glide down their Ribbons (A1 -> B2, B1 -> B2, C1 -> B2) to Seats 0, 1 and 2.

### K. Existing levels

`levels/level-1.json` and `levels/level-2.json` gain `label` per objective and `wish` per Guest, and any `position` that differs from the cell-implied position is corrected. Notes are shortened to at most 120 characters and keep ending with the next thing to try. `notes.solved` of Level 2 loses "Try the next page of the ledger" in favour of "Try Level 3".

## Data Models

### Cell address and slot

Unchanged (`A1` to `F6`). `cellToSlot('B2') = { col: 1, floor: 1 }`; `slotToCell` is its inverse; both are total on in-Grid input.

### Level JSON

Spec 1 fields plus: `rooms[].span?`, `guests[].wish?`, `objectives[].label?`, objective kind `roomSumsRooms`. `schemaVersion` stays 1.

### Snapshot

```ts
type Snapshot = {
  level; levelIndex; levelCount; phase; selection;
  result; objectives; goals; targetCell; scene;
  note; reducedMotion; muted; musicOn; volume;
};
```

### Audio constants

`MASTER_GAIN 0.5`, `CHIME_PEAK 0.08`, `EVENT_PEAK_CAP 0.12`, `NOTE_PEAK 0.05`, `MUSIC_BUS_GAIN 0.35`, `MAX_LAYERS 8`, `BPM 72`, `BAR_COUNT 12`.

## Correctness Properties

New properties continue the Spec 1 numbering (1 to 12). Each is a fast-check test with at least 100 runs, one file per property under `tests/property/`.

### Property 13: SUM equals manual addition

*For any* Grid of at most 6 by 6, any Cell contents that are integers 0 to 999, and any valid single-row or single-column Range, evaluating `=SUM(range)` gives `min(999, sum of the Range's Cell values)`.

**Validates: Requirements 19.6, 19.8, 19.10**

### Property 14: Empty Cells count as zero in a SUM

*For any* Range and any subset of its Cells left empty, the SUM equals the SUM of the same Range with those Cells set to `0`.

**Validates: Requirements 19.7**

### Property 15: A Range including its own Cell is a cycle

*For any* Range and any Cell inside it holding a SUM over that Range, the Cell and every Cell that depends on it get a cycle diagnostic and the value 0, and evaluation terminates.

**Validates: Requirements 19.9, 19.13**

### Property 16: SUM parse-print round trip (extends Property 3)

*For any* valid SUM expression, `parse(print(expr))` yields an equivalent expression, and the printed text is `=SUM(<from>:<to>)` in upper case with `from` at or before `to`. For any string of at most 64 characters, including strings with `(`, `)` and `:`, `parse` never throws.

**Validates: Requirements 19.1, 19.11, 19.12**

### Property 17: The goal list mirrors the objectives

*For any* Level and Evaluation_Result, `buildGoalList` returns one item per objective in order, each item's `done` equals the objective's `met`, and `allDone` equals "every item is done and the list is non-empty".

**Validates: Requirements 3.2, 3.4, 3.10**

### Property 18: The target Cell is an unmet objective's Room Cell

*For any* Level, report and `touched` set, `nextTargetCell` returns either `null` or the Cell of a Room named by the first unmet objective; it returns `null` when all objectives are met or when that Cell is in `touched`.

**Validates: Requirements 4.2, 4.3, 4.4**

### Property 19: The roomSumsRooms objective needs a SUM, not a number

*For any* value typed into the dining Cell without a reference to every source Cell, `roomSumsRooms` is not met; it is met only when every source Room is lit, the dining Cell depends on every source Cell and its value is above 0.

**Validates: Requirements 20.4, 20.5**

### Property 20: The Slot mapping is a bijection

*For any* Grid of at most 6 by 6, `cellToSlot` is injective over the Grid's Cells, `slotToCell(cellToSlot(c)) = c`, and every slot index is within `0 .. columns-1` by `0 .. rows-1`.

**Validates: Requirements 7.1, 7.2**

### Property 21: Music never leaves a node running and never exceeds its gain cap

*For any* sequence of `start`, `setLitValues`, `setEnabled` and `stop` calls with advancing fake time, after `stop()` the live node count is 0; no scheduled gain value exceeds `NOTE_PEAK`; no note lasts longer than `MAX_NOTE_SECONDS`; and `MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK <= 0.1`.

**Validates: Requirements 17.3, 17.4, 17.8, 17.9**

### Property 22: Music layers follow the lit rooms

*For any* list of lit values, the number of layer notes in a bar is `min(length, MAX_LAYERS)`, adding a lit value never reduces it, and each layer's frequency equals `valueToFrequency` of its value (or one octave below for bass layers).

**Validates: Requirements 17.5, 17.6**

### Property 23: Seats are unique and in range

*For any* Level 3 style SceneState with a met `roomSumsRooms` objective, the Guests of the summed Rooms have distinct `seat` values, each less than the dining Room's `seats`, and ordered like the dining Cell's dependency list.

**Validates: Requirements 20.8, 20.9**

### Property 24: Squash and stretch preserves volume

*For any* speed from 0 to a maximum, `squashStretch(speed)` returns `sx * sy` within 0.02 of 1 and both factors positive.

**Validates: Requirements 12.5, 14.4**

### Property reflection

- Properties 13 and 14 overlap in generator but not in claim: 14 isolates the empty-cell rule that Property 8 covers for references; both stay because an implementation could satisfy one and break the other.
- Property 16 extends Property 3 rather than replacing it; the Spec 1 round-trip test keeps its generator and gains `sum` expressions.
- Property 19 is the Level 3 counterpart of Property 11 (reference versus plain number).
- Property 20 supports Property 12 (a Ribbon exists exactly for each Room-to-Room dependency edge) by guaranteeing every Ribbon end has a Slot. Property 12 is re-run with SUM Cells in its generator.
- Property 6 (stored solutions solve their Levels) now covers Level 3 and is unchanged in form.
- The existing Properties 1, 2, 5, 7 and 9 are rerun with the extended grammar and are not duplicated.

## Error Handling

- **Parse and range errors** for SUM follow Spec 1: a diagnostic naming the Cell and the reason, a red-ink stamp, and the new friendly answer (shake, shrug, bonk). They never throw.
- **Invalid Level file** (including the new rules) is rejected with the exact field path at load or on `advance()`, as in Spec 1. A bad `levels/level-3.json` is reported in the Ledger as a stamp; Levels 1 and 2 stay playable.
- **Audio blocked or unavailable**: the engine retries on the next gesture; a missing `AudioContext` leaves the game silent without error. Music and effects check for a null context.
- **WebGL unavailable**: unchanged from Spec 1 behaviour.
- **Hover raycast** returns `null` when nothing is under the pointer; unknown Slots are ignored.
- **Particle pool exhausted**: `emit` drops the excess particles silently; it never allocates.
- **Reduced motion** is read at load and by the switch; all juice checks it before animating and falls back to the end state.

## Testing Strategy

All tests live under `tests/`, mirroring `src/`. Unit and property tests are required. No mocks or fake data to force a pass; fakes only for browser APIs (`AudioContext`, canvas, timers).

### Unit tests (Vitest)

| Area | File | Checks |
|---|---|---|
| Tokenizer | `tests/unit/evaluator/tokenizer.test.ts` | `(`, `)`, `:` tokens; `SUM` as identifier; unchanged cases |
| Range | `tests/unit/evaluator/range.test.ts` | normalise, reversed ranges, two-dimensional rejected, `rangeCells` order |
| Parser | `tests/unit/evaluator/parser.test.ts` | every row of the SUM grammar table |
| Evaluate | `tests/unit/evaluator/evaluate.test.ts` | SUM total, clamp at 999, nested SUM, empty cells, self-range cycle |
| Printer | `tests/unit/evaluator/printer.test.ts` | `=SUM(A1:C1)` |
| Level | `tests/unit/level/validate.test.ts` | position rule, span rules, wish and label length, `roomSumsRooms` paths, sandbox with empty objectives |
| Objectives | `tests/unit/level/objectives.test.ts` | `roomSumsRooms` met and unmet cases |
| Goals | `tests/unit/level/goals.test.ts` | list, labels and defaults, target cell, wishes |
| Levels | `tests/unit/level/levels.test.ts` | all three levels and the sandbox validate; notes at most 120 characters; each note ends with a next step |
| Scene | `tests/unit/scene/deriveSceneState.test.ts` | seats, seat order, wish, selected room, invalid tick |
| Flow | `tests/unit/state/flow.test.ts` | every transition in the diagram; title skipped by debug query |
| Game state | `tests/unit/state/gameState.test.ts` | restart, touch, sandbox, goals in snapshot, no auto-advance |
| Debug query | `tests/unit/state/debugQuery.test.ts` | `level=3`, `title=0` |
| Ledger | `tests/unit/ui/ledger.test.ts` | click focuses Formula_Bar; printable key moves focus and seeds; paste truncated; Enter commits; Escape reverts; arrows; shake class on invalid |
| Goal bar | `tests/unit/ui/goalBar.test.ts` | text, ticks, announce on done, reduced motion |
| Cards | `tests/unit/ui/cards.test.ts` | title copy, focus on button, Start and Enter, complete card and Next, end card and sandbox button, no `role="dialog"` |
| Controls | `tests/unit/ui/controls.test.ts` | music button, slider, mute |
| Slots and camera | `tests/unit/ui/hotel/slots.test.ts`, `camera.test.ts` | mapping; fill between 80% and 90%; Slot width at least 140 px (3 by 3) and 100 px (6 by 6) |
| Palette | `tests/unit/ui/hotel/palette.test.ts` | luminance of large-surface colours at least 0.03; no near-black large colour |
| Toon | `tests/unit/ui/hotel/toon.test.ts` | gradient texture, outline is a `BackSide` child |
| Parts | `tests/unit/ui/hotel/parts/*.test.ts` | room variants deterministic, props count 2 to 3, ghost trait scale at least 30%, speech shown and hidden, ribbon draw range, particle pool bounded, tween functions |
| Hotel | `tests/unit/ui/hotel/Hotel.test.ts` | diff table triggers the right calls on a fake canvas |
| Score | `tests/unit/audio/score.test.ts` | 12 bars, 3/4, minor key notes, no note over 2 s, gain budget |
| Music | `tests/unit/audio/music.test.ts` | schedules ahead only, loops, `stop()` leaves none, disable fades |
| Engine | `tests/unit/audio/engine.test.ts` | Effect_Sounds exist and cap at 0.12; no square or sawtooth; volume and mute; no sound before gesture |

### Static tests

- `tests/static/no-dynamic-code.test.ts` keeps covering `src/evaluator/` (now with `range.ts`).
- `tests/static/import-boundary.test.ts` additions: `src/ui/cards/` makes no value import from `src/evaluator/` or `src/level/`; `src/audio/score.ts` has no `AudioContext`, `window.` or `document.`; `src/audio/music.ts` never names the global `AudioContext`; only `src/audio/engine.ts` contains `new AudioContext` or `webkitAudioContext`; `src/level/goals.ts` is pure (no `window.`, `document.`).
- A new static check forbids the strings `role="dialog"` and `aria-modal` under `src/ui/`.

### Property tests

One file per property in `tests/property/`, at least 100 runs each, tagged `Feature: charm, Property N: ... Validates: Requirements X.Y`. Properties 13 to 24 are above. Spec 1 properties 3 and 12 gain SUM in their generators. `tests/property/level-roundtrip.property.test.ts` gains the new optional fields. Failing seeds are kept as fixed regression cases beside the test.

### Performance test

`tests/performance/evaluate.perf.test.ts` gains a full 6 by 6 Grid whose Cells include SUMs and still completes in under 16 ms.

### Visual and manual checks (Browser_Checker, not part of `npm test`)

At 1280 by 720 with chrome-devtools, capture into `docs/screenshots/`: `charm-title.png`, `charm-level1-dark.png`, `charm-level1-lit.png`, `charm-level2-solved.png`, `charm-level3-solved.png`, `charm-level-complete-card.png`. For each: compare with `visual-design.md`, list mismatches, fix. Checklist per screenshot: colourful, no large near-black area, every room at least 140 px wide, axis labels readable, ghosts readable with traits. Measure average fps (via `requestAnimationFrame` counting over 5 seconds with `evaluate_script`) in the title, dark Level 1, lit Level 1 and Level 3 solved states and record them with the machine description in `docs/kiro-development.md`. Use `?level=3&solved=1&title=0` and `?level=2&solved=1&title=0` to reach states quickly.

## File Layout

New or changed paths only (all other Spec 1 paths are unchanged).

```text
levels/
├── level-1.json                 # labels, wishes, shorter notes, positions checked
├── level-2.json                 # same
├── level-3.json                 # NEW
└── sandbox.json                 # NEW
src/
├── main.ts                      # phase flow wiring, cards, no auto-advance, audio gesture from Start
├── state/
│   ├── flow.ts                  # NEW pure phase reducer
│   ├── gameState.ts             # goals, targetCell, phase, restart, touch, sandbox
│   └── debugQuery.ts            # level 3, title
├── evaluator/
│   ├── range.ts                 # NEW pure
│   └── tokenizer.ts, parser.ts, printer.ts, graph.ts, evaluate.ts, types.ts   # SUM
├── level/
│   ├── goals.ts                 # NEW pure
│   └── schema.ts, validate.ts, objectives.ts                                   # new fields and kind
├── scene/deriveSceneState.ts    # seats, wish, selection, invalid tick
├── audio/
│   ├── score.ts                 # NEW pure
│   ├── music.ts                 # NEW Music_Scheduler (context passed in)
│   └── engine.ts, pitch.ts      # sfx, volume, music; pitch unchanged
├── auditor/uiCopy.ts            # NEW data: title, card, goal defaults, button labels
└── ui/
    ├── cards/                   # NEW titleCard.ts, completeCard.ts, endCard.ts
    ├── ledger/                  # NEW formulaBar.ts, goalBar.ts; Ledger.ts, controls.ts, cell.ts changed
    ├── layout/Layout.ts         # frame colour, blur bands removed
    └── hotel/
        ├── Hotel.ts, palette.ts, vignette.ts (was vignetteGrain.ts), toon.ts, slots.ts, tween.ts, textures.ts
        └── parts/               # room.ts, props.ts, guest.ts, speech.ts, corridor.ts (Ribbon),
                                 # facade.ts, roof.ts, sign.ts, backdrop.ts, lightning.ts (shooting star),
                                 # particles.ts, axes.ts
tests/                           # mirrors the above
docs/screenshots/                # six charm-*.png files
```

## Assumptions and open points

- The brief's "level N of 3" counts only the three numbered Levels; the Sandbox is not numbered.
- The Sandbox accepts a smaller minimum slot width (100 px) than the 140 px of 3 by 3 Levels, because 36 slots cannot be 140 px wide in the panel.
- The Spec 1 Trail, bloom pass and Easter egg are kept (recoloured, gentler); the Spec 1 Eyes-in-the-dark, grain, blur bands, thud, knocks and creak are removed.
- The Level 3 numbers (4, 7, 9) and ghost names are chosen here and can change in the Level file without code changes.
- If a spec 1 test depends on a removed behaviour, the task that removes the behaviour updates the test and logs the change (Requirement 1.2).
