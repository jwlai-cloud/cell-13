# Design Document

## Overview

Spec 1, "Living cells", delivers the first playable slice of Cell 13: a static browser game in which a paper ledger (HTML) drives a fixed-camera Three.js hotel diorama. The Player edits Cells holding integers 0 to 999 or Direct_References (`=A1`). Two Levels ship: Level 1 "Lights On" and Level 2 "The Corridor".

Design goals, in priority order:

1. **Safety**: formulas are parsed by a hand-written tokenizer and parser into a typed expression tree. There is no `eval`, `Function`, `import()`, or any other dynamic code execution anywhere in the Evaluator.
2. **Determinism**: the same Grid contents always produce the same Evaluation_Result, regardless of evaluation order. Guests, traits and routes come from Level JSON; no random value chooses a gameplay outcome.
3. **One-way data flow**: `Ledger edit -> Evaluator -> Evaluation_Result -> derived Scene State -> renderers / Audio_Engine / Night_Auditor`. Rendering modules read evaluated and derived state and never parse or compute formulas (Requirement 10.8).
4. **Testability**: the tokenizer, parser, Pretty_Printer, dependency graph, Evaluator, Level validation, objective checks, and pitch mapping are pure TypeScript functions with no DOM or WebGL dependency, so they run under Vitest and fast-check without a browser.
5. **Dread, then relief**: darkness by default, light as the Player's power, movement at the edge of vision, every scare followed at once by a clear next step.

### Research summary and decisions

| Topic | Finding | Decision |
|---|---|---|
| Post-processing without a new dependency | Three.js ships `EffectComposer`, `UnrealBloomPass`, `ShaderPass` and `OutputPass` under `three/examples/jsm/postprocessing`, part of the `three` package itself, so using them adds no entry to `package.json`. | Build the bloom/vignette/grain pass with Three's own `examples/jsm` modules (Requirement 1.3). |
| Self-hosted OFL fonts | Google Fonts publishes OFL-licensed families with static `.woff2` files that can be vendored. Candidates: **JetBrains Mono** (monospace, OFL) for Cell text, **IM Fell English** (old-style serif, OFL) for headings, **Caveat** (handwriting, OFL) for Auditor_Notes. | Vendor the three `.woff2` files under `public/fonts/`, declare them with `@font-face` in CSS, and record licence and source URLs in `docs/asset-provenance.md` (Requirements 2.3, 6.4, 6.5, 8.6). |
| Minor pentatonic quantisation | A minor pentatonic scale is built from a root and the semitone offsets `[0, 3, 5, 7, 10]` repeated across octaves. Quantising a value to the "nearest scale pitch" is a pure, deterministic lookup using integer division, not rounding. | Map Cell value 0-999 to a monotonically increasing scale step via integer division (`step = floor(value * 20 / 1000)`), then to a scale degree and octave, then to a frequency via `root * 2^(semitone/12)`; the mapping is monotonic in value and every result lands on the scale (Requirement 15.8). |
| GitHub Pages from Actions | GitHub documents a standard `actions/deploy-pages` workflow using `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`, triggered on push to `main`, requiring `pages: write` and `id-token: write` permissions ([GitHub Docs: Deploying with a custom workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)). | Use this standard three-action workflow; it adds no npm dependency, only a GitHub Actions YAML file. |
| Vite base path for project pages | Vite's `base` config option sets the public base path; for a repo named `cell-13` served at `https://<user>.github.io/cell-13/`, `base` must be `/cell-13/` ([Vite docs: Building for Production](https://vitejs.dev/guide/build.html)). | Set `base: '/cell-13/'` in `vite.config.ts` (Requirement 5.6). |
| Reduced motion detection | The `prefers-reduced-motion` media feature is read via `window.matchMedia('(prefers-reduced-motion: reduce)').matches`. | Read this once at load to set the initial reduced-motion state, and let the in-game switch override it afterward (Requirement 16.10). |

### Design rule compliance

This design must satisfy eight structural rules in addition to the numbered Requirements. Each is stated here with where it is met in this document:

1. **Evaluator is a pure module with no DOM/Three.js imports, enforced by a static test.** The Evaluator and everything it depends on (`src/evaluator/*`, `src/level/*`) import only plain TypeScript/JSON — never `three`, never `document`/`window`. Enforced by the import-boundary static test in [Testing Strategy > Static tests](#static-tests-vitest-source-text-assertions), which parses `import` statements in `src/evaluator/` and fails on any **value** import of `three`, `src/ui/`, or any DOM global reference; `import type` specifiers are exempt (see design decision below). See also Components 1-7 and Requirement 10.8/17.6.
2. **Rendering only reads `Evaluation_Result` (as derived scene state); renderers never parse or compute formulas.** Hotel (Component 13) and the Audio_Engine (Component 10) consume only `SceneState` (Component 8) and `Evaluation_Result`, never `cellTexts`. Enforced by the same import-boundary static test extended to assert `src/ui/hotel/` and `src/ui/ledger/` never import from `src/evaluator/` directly. See [Data flow per Player action](#data-flow-per-player-action) step 3 and Component 8.
3. **Level JSON has a typed schema (TypeScript types) with a validator returning precise field-path errors.** See Component 6 (`src/level/schema.ts`, `src/level/validate.ts`): `LevelSchema` is a fully typed structure, and `validateLevel` is specified below to return a field **path** (e.g. `"rooms[1].cell"`), not just a field name, on the first failure.
4. **Audio engine is a separate module with a deterministic value-to-pitch function, pure and testable without WebAudio.** See Component 9 (`src/audio/pitch.ts`), which contains only `valueToFrequency` — no `AudioContext`, no side effects — kept separate from Component 10 (`src/audio/engine.ts`), which is the only module touching WebAudio.
5. **Scene built from small reusable parts (room, corridor, guest, sign, lightning), each its own module with a small interface.** See the new [Scene parts (reusable Hotel building blocks)](#scene-parts-reusable-hotel-building-blocks) subsection, which replaces the single monolithic Hotel description with five per-part modules. Guests are owned by the Hotel root, not by Room parts (see Component 13 and 13c).
6. **List of correctness properties tied to requirement IDs.** See [Correctness Properties](#correctness-properties): 11 properties, each with a **Validates: Requirements X.Y** line.
7. **Architecture diagram (mermaid) showing modules and data flow.** See [High-level module map](#high-level-module-map), updated to show the five scene-part modules individually.
8. **File layout tree.** See the new [File Layout](#file-layout) section.

### Design decision: sharing types across the import boundary

Design rule 1 requires the Evaluator and Level modules to import nothing from the Browser Layer, but the Ledger and Hotel need the *types* `Evaluation_Result`, `SceneState`, `CellAddress` and `Diagnostic` to type their own function parameters. Two options exist: allow `import type` specifiers through the boundary (TypeScript erases these at compile time, so no runtime dependency is introduced), or move the shared types into a dependency-free `src/types.ts` that both sides import. This design picks the first option — **`import type` from `src/evaluator/` and `src/level/` is allowed everywhere; `import` (value) specifiers from those paths are allowed only within `src/evaluator/`, `src/level/` and `src/scene/`.** The import-boundary static test (see [Static tests](#static-tests-vitest-source-text-assertions)) is written to parse and ignore `import type { ... } from '...'` statements, and only flags value-import specifiers naming `three` or `src/ui/` inside `src/evaluator/`/`src/level/`, and value-import specifiers naming `src/evaluator/` or `src/level/` inside `src/ui/`.

## Architecture

### High-level module map

```mermaid
graph TD
    subgraph Core Logic - pure, no DOM/WebGL
        Tok[Tokenizer]
        Parse[Parser]
        PP[Pretty_Printer]
        Dep[Dependency Graph Builder]
        Eval[Evaluator]
        LevelVal[Level Validator]
        Obj[Objective Checker]
        Pitch[Pitch Mapper]
        Scene[Scene State Derivation]
        Notes[Auditor Note Selector]
    end

    subgraph Browser Layer - Ledger and Audio
        LedgerUI[Ledger - HTML/DOM]
        Audio[Audio_Engine - WebAudio]
        A11y[Live_Region / focus / names]
    end

    subgraph Browser Layer - Hotel scene parts - Three.js
        HotelRoot[Hotel root - composes scene parts]
        PartRoom[Room part]
        PartCorridor[Corridor part]
        PartGuest[Guest part]
        PartSign[Sign part]
        PartLightning[Lightning part]
    end

    subgraph Data
        LevelJSON[Level JSON files]
    end

    LevelJSON --> LevelVal --> GameState[Game State store]
    LedgerUI -- commit text --> GameState
    GameState --> Tok --> Parse --> Dep --> Eval
    Eval --> EvalResult[Evaluation_Result]
    EvalResult --> Obj --> LevelComplete[Level complete flag]
    EvalResult --> Scene --> SceneState[Scene State]
    EvalResult --> Pitch --> Audio
    EvalResult --> Notes --> LedgerUI
    SceneState --> HotelRoot
    HotelRoot --> PartRoom
    HotelRoot --> PartCorridor
    HotelRoot --> PartGuest
    HotelRoot --> PartSign
    HotelRoot --> PartLightning
    EvalResult --> LedgerUI
    Parse -. uses .-> PP
    GameState --> A11y
```

### Data flow per Player action

1. Player clicks a Cell -> `GameState.selection` updates -> Ledger renders the selection indicator and updates focus (Requirement 8.1, 20.1).
2. Player types and presses Enter -> Ledger commits raw text to `GameState.cells[address].text` -> the **evaluation pipeline** runs once:
   - Tokenizer + Parser turn every Cell's text into an expression tree or a diagnostic (Requirement 9).
   - Dependency graph builder links Direct_References.
   - Evaluator walks the graph (cycle-safe, bounded) and produces one `Evaluation_Result` for the whole Grid, including `dependencies` (Requirement 10).
   - Objective checker reads the `Evaluation_Result` (specifically `dependencies`) plus the Level's Room/Guest wiring and returns whether the Level's objective is met (Requirement 11.8, 13.8-13.9).
   - Scene state derivation turns the `Evaluation_Result` (values **and** dependencies) and the Level's Room/Guest definitions into a plain description of what should be lit, which Corridors exist (one per dependency edge where both Cells have Rooms — independent of objectives), and where each Guest stands (Requirement 10.8 — this is the only module Hotel rendering reads from).
   - Pitch mapper turns each lit Room's Cell value into a frequency for the Audio_Engine.
   - Auditor note selector picks the next `Auditor_Note` from the Level's note data based on the diff between the previous and new `Evaluation_Result`.
   - Level progression check: if `objectives` now reports `complete: true` for the active Level, the Game plays the solved chord, lets the Hotel warm for a moment, then advances `GameState.levelIndex` and loads the next Level (see [Level progression](#level-progression) below).
3. Renderers (Ledger DOM diff, Three.js scene update, Audio_Engine, Live_Region) each subscribe to the slice of derived state they need and re-render; none of them re-parses or re-evaluates anything.

This pipeline runs synchronously inside one commit so Requirement 10.7's 16 ms budget covers only the Tokenizer-through-Evaluator path, measured by a Vitest benchmark isolated from rendering.

### Level progression {#level-progression}

`GameState` carries a `levelIndex: number` naming the active Level (0 for Level 1, 1 for Level 2; Requirement 18.2 bounds this to two Levels in this spec). On the commit where `checkObjectives(...).complete` first becomes `true`:

1. The Audio_Engine's `playChord()` fires immediately (Requirement 12.5, 13.6).
2. The Hotel plays a short "warming" transition on the current scene (a brief brightening on all lit Rooms) rather than cutting instantly, so the win reads as a reward, not an interruption. This transition is purely presentational: it does not block input, and it is driven by a `levelComplete: true` flag already present on `SceneState` (Requirement 12.5).
3. After the transition (a fixed, short duration, skippable instantly when reduced motion is enabled), `main.ts` increments `levelIndex`, loads the next Level's JSON through the same `LevelVal` validator used at boot, resets `cellTexts` to that Level's `initialCells`, and re-runs the evaluation pipeline once to produce the first `SceneState` for the new Level — with no menu, title screen or modal in between (Requirement 7.4, 12.5).
4. If `levelIndex` has no next Level (i.e. Level 2's objective was just met), the Game remains on Level 2's solved state; later specs own the ending screen (Requirement 18.3 scope boundary — no ending in this spec).

## Components and Interfaces

### 1. Tokenizer (`src/evaluator/tokenizer.ts`)

```ts
type Token =
  | { kind: 'number'; raw: string }
  | { kind: 'equals' }
  | { kind: 'identifier'; raw: string } // cell address candidate, e.g. "A1"
  | { kind: 'eof' }
  | { kind: 'invalid'; raw: string };

function tokenize(text: string): Token[];
```

- Pure function, no exceptions. Any character sequence it cannot classify becomes an `invalid` token, which the parser turns into a diagnostic rather than throwing (Requirement 9.10).
- Input is capped at 64 characters by the caller (Ledger) and by a defensive slice inside `tokenize` itself, so the function never does unbounded work (Requirement 9.10, 10.4).

### 2. Parser and expression tree (`src/evaluator/parser.ts`)

```ts
type Expr =
  | { type: 'empty' }
  | { type: 'literal'; value: number } // 0-999 integer
  | { type: 'reference'; address: CellAddress };

type ParseOutcome =
  | { ok: true; expr: Expr }
  | { ok: false; diagnostic: Diagnostic };

function parse(text: string, grid: GridShape): ParseOutcome;
```

- `parse` never throws for any input string (Requirement 9.10); unparsable or out-of-range input becomes `{ ok: false, diagnostic }`.
- Grammar in this spec: `empty | integer(0..999) | "=" CellAddress`. `CellAddress` must be within `grid` bounds (Requirement 9.2, 9.5).
- `grid: GridShape` (`{ columns: number; rows: number }`) is required so address validity depends only on the function's own arguments — a precondition for the round-trip and no-throw property tests.

### 3. Pretty_Printer (`src/evaluator/printer.ts`)

```ts
function print(expr: Expr): string; // "", "42", "=A1"
```

- Deterministic, total function over `Expr` (every variant has exactly one printed form). Paired with `parse`, this gives the round-trip property for Requirement 9.9.

### 4. Dependency graph (`src/evaluator/graph.ts`)

```ts
type DependencyGraph = Map<CellAddress, CellAddress[]>; // address -> addresses it reads

function buildGraph(exprs: Map<CellAddress, Expr>): DependencyGraph;
```

- A `reference` expression contributes exactly one edge; `literal` and `empty` contribute none. The graph has at most one outgoing edge per Cell in this spec (only Direct_References exist), which keeps cycle detection simple while staying correct once later specs add multi-argument formulas.

### 5. Evaluator (`src/evaluator/evaluate.ts`)

```ts
type Diagnostic = { address: CellAddress; reason: string; kind: 'parse' | 'range' | 'cycle' };

type Evaluation_Result = {
  values: Map<CellAddress, number>;
  dependencies: Map<CellAddress, CellAddress[]>;
  diagnostics: Diagnostic[];
};

function evaluate(cellTexts: Map<CellAddress, string>, grid: GridShape): Evaluation_Result;
```

- `dependencies` is the same graph produced by `buildGraph` (Component 4), carried through on the result. It is the single source of truth for "which Cell points at which Cell" consumed downstream by the Objective checker (Component 7) and Scene state derivation (Component 8) — neither of those needs its own copy of the expression tree or a separate "expression kind" field.

- Internally: parse every Cell (9), build the graph (4), detect cycles with an iterative depth-first traversal using a three-colour (unvisited/in-progress/done) marker so recursion depth is bounded by the Grid size (max 36) rather than by call-stack recursion, satisfying Requirement 10.4-10.5 without risking a stack overflow.
- Cells in a cycle, and every Cell that transitively depends on a cycle Cell, get a `kind: 'cycle'` diagnostic and a value of `0`; evaluation still returns rather than looping (Requirement 10.5).
- Non-cyclic Cells are evaluated in dependency order via a topological sort of the acyclic remainder; because the graph in this spec is a forest of single-parent chains, sorting is O(n). The sort is a pure function of Grid contents, so swapping the traversal order of ties (there are none, since each Cell has at most one dependency) cannot change the result — giving the confluence property (Requirement 10.6).
- An empty Cell or a reference to an empty Cell evaluates to `0` (Requirement 9.3, 10.3).
- `evaluate` contains no loop whose bound depends on anything other than the Grid's own size (≤ 36 Cells) and a fixed per-Cell resolution cap (≤ 36 hops), so it provably terminates (Requirement 10.4).

### 6. Level types and validator (`src/level/schema.ts`, `src/level/validate.ts`)

```ts
type LevelSchema = {
  schemaVersion: 1;
  id: string;                             // e.g. "level-1"
  name: string;                           // e.g. "Lights On"
  grid: { columns: number; rows: number };
  initialCells: Record<CellAddress, string>;
  rooms: Array<{ id: string; cell: CellAddress; position: { col: number; floor: number } }>;
  guests: Array<{ id: string; roomId: string; trait: 'hat' | 'suitcase' | 'monocle' }>;
  objectives: Array<
    | { kind: 'roomLit'; roomId: string }
    | { kind: 'guestReachesRoom'; guestId: string; sourceRoomId: string; targetRoomId: string }
  >;
  storedSolution: Array<{ cell: CellAddress; text: string }>;
  notes: { opening: string; hint: string; solved: string };
};

function validateLevel(data: unknown): { ok: true; level: LevelSchema } | { ok: false; fieldPath: string; reason: string };
```

- `id` and `name` identify the Level for Level progression (`GameState.levelIndex` maps to a Level `id`) and for any Dev_Log/debug-entry reference to "which Level is active" (Requirement 11.1).
- `rooms[].position` (`{ col, floor }`) is the Level's only statement of where a Room sits in the Hotel; `createRoomPart` (Component 13a) reads it once at Level load to place its box geometry, so Room layout is level data, not code.
- `notes` holds the three pieces of **Level-specific** Auditor copy: the opening note shown at Level start (Requirement 14.1), the 20-second idle hint (Requirement 14.6), and the note shown on Level completion. `src/auditor/rules.ts` (Component 11) keeps only the **global** notes that apply across every Level: invalid-input notes (Requirement 14.5), the cycle note, and the Easter_Egg_Value note (Requirement 14.9) — none of which vary by Level. This split satisfies Requirement 14.7 ("Auditor_Notes stored as data separate from rendering code") while keeping Level-flavoured copy inside the Level file it belongs to, per the review feedback.

- `validateLevel` checks the schema version, Grid bounds, that every `rooms[].cell` and `storedSolution[].cell` lies within `grid`, that every `objectives[].roomId`/`guestId` refers to a declared Room/Guest, and that `guests[].trait` is one of the three allowed values (Requirement 11.1-11.3, 11.7).
- On failure it returns the first invalid **field path** — a precise, indexed locator such as `"rooms[1].cell"`, `"guests[2].trait"`, `"objectives[0].roomId"`, or `"grid.columns"` — rather than just a bare field name, so the red-ink stamp and the Dev_Log can point at the exact offending array element (design rule 3). Validation runs top-down (schema version, then `grid`, then `initialCells`, then `rooms`, then `guests`, then `objectives`, then `storedSolution`) and returns on the first failure, which keeps `fieldPath` deterministic for a given invalid document.
- The Ledger renders `fieldPath` plus `reason` as a red-ink stamp (Requirement 11.3).
- `objectives` encodes both kinds from Requirement 11.8: `roomLit` (Room's Cell value > 0) and `guestReachesRoom`, which also carries the source/target Rooms needed to check Requirement 13.8's three-part condition.

### 7. Objective checker (`src/level/objectives.ts`)

```ts
function checkObjectives(level: LevelSchema, result: Evaluation_Result): { complete: boolean; met: Set<string> };
```

- `roomLit`: `result.values.get(room.cell) > 0`.
- `guestReachesRoom`: met only while **all three** hold — the source Room's Cell value is `> 0`; `result.dependencies.get(targetRoom.cell)` contains the source Room's Cell address (not merely "the target's value numerically equals the source's" — this is what makes Requirement 13.9 hold, since committing a plain number to the target Cell adds no entry to `dependencies` for that Cell, so a coincidentally-equal plain number never satisfies this check); and the target Room's evaluated value is therefore `> 0` through that dependency. This reuses `Evaluation_Result.dependencies` — the same graph the Evaluator already produces — so no separate `expressionKinds` field is needed, preserving the "logic reads evaluated state, nothing re-parses" rule with one less type.
- `complete` is true only when every objective in `level.objectives` is met.

### 8. Scene state derivation (`src/scene/deriveSceneState.ts`)

```ts
type RoomSceneState = {
  roomId: string;
  lit: boolean;
  value: number;
};

type CorridorSceneState = { fromRoomId: string; toRoomId: string };

type GuestSceneState = { guestId: string; roomId: string; trait: 'hat' | 'suitcase' | 'monocle' };

type SceneState = {
  rooms: RoomSceneState[];
  corridors: CorridorSceneState[];
  guests: GuestSceneState[];
  levelComplete: boolean;
  easterEggFlickerTick: number; // increments each time 13 is committed anywhere
};

function deriveSceneState(level: LevelSchema, result: Evaluation_Result, objectives: ReturnType<typeof checkObjectives>, prevFlickerTick: number, justCommittedEasterEgg: boolean): SceneState;
```

- This is the **only** input Hotel rendering (Three.js) consumes besides static Level geometry (`rooms[].position` from `LevelSchema`) and reduced-motion flags. It never sees raw Cell text (Requirement 10.8).
- **Corridors come from dependencies, not from objectives** — this is the core mechanic: every formula builds the Hotel. For every Cell address `a` with an outgoing dependency `b` in `result.dependencies.get(a)`, if both `a` and `b` are bound to a Room, `deriveSceneState` emits exactly one `CorridorSceneState { fromRoomId: roomOf(b), toRoomId: roomOf(a) }`. A Corridor exists whenever such a dependency edge exists and is absent otherwise, with no reference to `level.objectives` at all. This is what makes Requirement 13.4 ("replacing the reference with a number removes the Corridor") and Requirement 13.2 ("committing the reference grows the Corridor") fall out of dependency-graph membership alone, and it generalizes past this spec's single `guestReachesRoom` objective to any future Level that wires two Rooms together without an explicit "walk here" objective.
- `guests[]` states, for every Guest in the Level, which Room it currently occupies and its fixed trait. `deriveSceneState` is a pure function of its arguments (no hidden internal state): a Guest's `roomId` is its home Room (`level.guests[].roomId`) unless a `guestReachesRoom` objective naming that Guest has its dependency condition true (Component 7, re-derived from `result.dependencies` on every call), in which case `roomId` is reported as the target Room instead. The Hotel root (Component 13) diffs this against the previous frame's `guests[]` to decide when to start a walking animation for that Guest. Without this field the Level 2 walk (Requirement 13.3) has no data to animate from.

### 9. Pitch mapper (`src/audio/pitch.ts`)

```ts
const PENTATONIC_SEMITONES = [0, 3, 5, 7, 10] as const; // minor pentatonic

function valueToFrequency(value: number, rootHz: number): number;
```

- `valueToFrequency` is a total, deterministic, **monotonically non-decreasing** function of `value` for a fixed `rootHz`. It maps the value range 0-999 onto 20 rising steps via integer division — `step = Math.floor((value * 20) / 1000)` — then splits each step into a scale degree and octave: `degree = step % 5`, `octave = Math.floor(step / 5)`, `semitone = PENTATONIC_SEMITONES[degree] + 12 * octave`, `frequency = rootHz * 2 ** (semitone / 12)`. Because `step` is non-decreasing in `value` and `semitone` is non-decreasing in `step` (each step's semitone is strictly greater than or equal to the previous), `frequency` never decreases as `value` increases, and every returned `semitone` is always `PENTATONIC_SEMITONES[k] + 12 * octave` for some `k` and `octave`, i.e. always on the scale (Requirement 15.8). This replaces the earlier `value % 5` sketch, which repeated every 20 values and was not monotonic.

### 10. Audio_Engine (`src/audio/engine.ts`)

```ts
interface AudioEngine {
  start(): void; // called on first click/keypress if autoplay was blocked
  setMuted(muted: boolean): void;
  onEvaluationResult(result: Evaluation_Result, level: LevelSchema): void; // thud, per-room chime
  playChord(): void;
  playKnocksAndCreak(): void;
}
```

- Built entirely from WebAudio oscillator/gain nodes; no audio file is loaded (Requirement 15.1).
- `onEvaluationResult` diffs the previous and new per-Room lit state to decide which Rooms newly lit or changed value and plays one short chime for each (no sustained tone), and plays the thud once per commit (Requirement 15.3-15.4).
- No continuous tone: there is no drone and no sustained hum. Chimes are sine, peak gain at most 0.08, decaying to silence in about 1.2 s, then the oscillator is stopped and disconnected. Event sounds peak at 0.12 at most. Master gain is 0.5 when unmuted.
- First-gesture start: the `AudioContext` is not created until `start()`, which is wired to the first `pointerdown`/`keydown` listener at the app root. Before that, no sound is made (Requirement 15.2, 15.7).

### 11. Night Auditor note selector (`src/auditor/selectNote.ts`)

```ts
type AuditorNoteRule = {
  id: string;
  condition: (ctx: NoteContext) => boolean;
  text: string | ((ctx: NoteContext) => string);
};

type NoteContext = {
  level: LevelSchema;
  prevResult: Evaluation_Result | null;
  result: Evaluation_Result;
  justCommittedEasterEgg: boolean;
  committedAddress: CellAddress | null;
  idleMs: number;
};

const AUDITOR_RULES: AuditorNoteRule[]; // ordered; first matching rule wins

function selectNote(ctx: NoteContext): { id: string; text: string } | null;
```

- Rules are plain data (array of condition/text pairs), satisfying "Auditor_Notes stored as data separate from rendering code" (Requirement 14.7). Rendering only calls `selectNote` and writes the returned text; it contains no copy itself.
- `AUDITOR_RULES` in `rules.ts` holds only the **global** rules that are identical across every Level — invalid-input (Requirement 14.5), cycle diagnostics, and the Easter_Egg_Value rule (Requirement 14.9). The **Level-specific** opening note, idle hint, and solved note come from `ctx.level.notes.{opening,hint,solved}` (Component 6) instead of from `rules.ts`, so Level copy lives in the Level file that owns it. `selectNote` checks the global rules first (so, for example, the easter-egg rule can still fire regardless of which Level is active), then falls back to the Level's own `notes` for the opening/idle/solved cases.
- The easter-egg rule (`justCommittedEasterEgg`) is ordered before the generic invalid-input and hint rules so Requirement 14.9's exact text always wins when 13 is committed, even if the Cell also happens to complete an objective.
- The 20-second idle rule reads `ctx.level.notes.hint` and is driven by a host-supplied `idleMs` (reset on every commit), checked by the Browser Layer's timer, not by the pure module itself — keeping `selectNote` synchronous and testable without fake timers.

### 12. Ledger (Browser Layer, `src/ui/ledger/*`)

- Renders the Grid as an HTML `<table>`/grid of `<div role="gridcell">` elements (not `<canvas>`), so it is natively focusable, selectable and screen-reader-visible.
- Keyboard model: arrow keys move `GameState.selection` when no Cell is in edit mode (Requirement 8.5); typing a character while a Cell is selected enters edit mode and shows the typed text (Requirement 8.2); `Enter` commits and triggers one evaluation pass (Requirement 8.3); `Escape` discards and restores prior text (Requirement 8.4).
- Each Cell's `aria-label` is computed as `"{address}, empty" | "{address}, {number}" | "{address}, formula ={ref}, value {value}"`, with the diagnostic reason appended when present (Requirement 20.2-20.3).
- A single `<div aria-live="polite">` (the Live_Region) receives the full text of every new `Auditor_Note`, independent of the stroke animation, satisfying Requirement 20.4 even under reduced motion.
- Focus indicator (`:focus-visible` outline) is styled distinctly from the selection indicator (a filled highlight), satisfying Requirement 20.1's "distinct from the selection indicator, not colour-only" by also changing outline style/thickness, not just colour.

### Layout root (Browser Layer, `src/ui/layout/Layout.ts`)

- Owns the top-level 16:9 split described in Requirement 7.1 and 7.7: a fixed-aspect-ratio container holding the Ledger (left 30% width) and the Hotel (right 70% width) side by side, with the Ledger's `<table>` grid and the Hotel's `<canvas>` as its only two children.
- On window resize, `Layout` computes the largest 16:9 rectangle that fits the viewport, scales that rectangle uniformly (`transform: scale(...)`, never non-uniform `width`/`height` stretch) to fit, and centers it, filling the remaining viewport area on the sides or top/bottom with solid letterbox bars (Requirement 7.7). This is the one place uniform-scale-and-letterbox logic lives; the Ledger and Hotel components are built at a fixed logical 1280x720 and never need their own resize math.
- Also owns the two soft blur-band overlay strips (top and bottom of the Hotel's canvas area) used for the miniature-diorama look (Requirement 16 "visual quality anchor" / `visual-design.md`): two absolutely-positioned `<div>`s with `backdrop-filter: blur(...)` and a `mask-image` gradient fading from opaque at the outer edge to transparent toward the frame center. These are plain CSS overlays composited above the Three.js canvas — no additional `ShaderPass` or Three.js post-processing stage is needed for them, keeping the Hotel's render pipeline (Component 13) unchanged.

### Debug entry point

- The Game reads optional URL query parameters at boot — `?level={1|2}&solved={0|1}&flash={0|1}` — purely to let the Browser_Checker (and manual screenshot/video capture) reach any Level or Level-complete or Lightning-flash state without waiting for real play or the 20-40s Lightning interval.
- `level` jumps `GameState.levelIndex` straight to the named Level's initial state (bypassing Level 1 -> Level 2 progression); `solved=1` additionally applies that Level's `storedSolution` before first render, so the scene loads already in its solved `SceneState`; `flash=1` forces the Lightning part (Component 13e) to fire its flash on the very first frame instead of waiting for its normal interval.
- This entry point changes no gameplay logic — it only seeds `GameState` and the Lightning part's timer differently at boot — and is for development/QA use only; it is not advertised to Players and is not a Level-selection menu (so it does not conflict with Requirement 7.3/7.4's "no menu" rule, since it requires typing a URL, not an in-game control).

### 13. Hotel root (Browser Layer, `src/ui/hotel/Hotel.ts`, Three.js)

- One `PerspectiveCamera` fixed at a ~40° downward angle, never repositioned by input (Requirement 16.1).
- Reads only `SceneState` (component 8) plus static per-Level Room/Guest geometry loaded once from `LevelSchema`. It never touches `cellTexts` or calls into the Evaluator (Requirement 10.8).
- Post-processing chain via `three/examples/jsm/postprocessing`: `RenderPass` -> `UnrealBloomPass` (windows/Guests) -> a custom `ShaderPass` for vignette + grain -> `OutputPass`. Reduced motion disables the grain's per-frame animation (it renders a single static noise frame instead) and the bobbing/flicker tweens, per Requirement 16.9.
- `Hotel` owns the `THREE.Scene`, camera, renderer, post-processing chain and the render loop. On each `SceneState` change it diffs `rooms[]`/`corridors[]`/`guests[]` against its own tracked instances and creates/updates/disposes the scene-part instances below — it contains no bespoke room/corridor/guest/sign/lightning drawing code itself (that lives in the parts). This keeps `Hotel.ts` a thin composition root, per design rule 5.
- **Guest ownership**: `Hotel` keeps one `GuestPart` instance per `guestId` (created once from `level.guests`, never from Room parts) and calls `guestPart.update({ visible: true, trait, position: roomPositionOf(state.roomId) })` whenever that Guest's `SceneState.guests[].roomId` entry changes, looking up the new Room's world position from the same `rooms[].position` data each Room part was built from. A Room part (Component 13a) therefore never instantiates a Guest; it only shows or hides its own Eyes sub-mesh while unlit, which is unaffected by where Guests are.
- **Scene text**: the Room floor labels and the "CELL 13" Sign text (Component 13a, 13d) are drawn once per label onto an offscreen `<canvas>` using the self-hosted fonts (`ctx.font`, `ctx.fillText`), wrapped in a `THREE.CanvasTexture`, and applied to a plain `THREE.PlaneGeometry` (floor) or billboard quad (Sign). No `TextGeometry` and no typeface JSON font file is used anywhere in the Hotel, since that would require a separate font-to-JSON build step and bypass the self-hosted `.woff2` files already used by the Ledger (Requirement 6.5, 8.6).

### Scene parts (reusable Hotel building blocks)

Per design rule 5, the Hotel is assembled from five small, independent modules, each owning one visual concept and exposing a minimal interface driven only by plain data (never by `cellTexts` or the Evaluator). Each part is a factory that returns an object with an `update` method and a `dispose` method, so the Hotel root can manage a pool of part instances without knowing their internals. This shape is deliberately reusable: later specs (errors as architecture, finished hotel) are expected to add new parts (bricked door, loop corridor, pit) that follow the same `create/update/dispose` interface and plug into the same Hotel root without changing it.

#### 13a. Room part (`src/ui/hotel/parts/room.ts`)

```ts
interface RoomPart {
  update(state: RoomSceneState): void; // lit, value
  dispose(): void;
}
function createRoomPart(scene: THREE.Scene, roomId: string, position: Vector3): RoomPart;
```

- Owns the Room's box geometry, a `CanvasTexture`-based floor label (the Room's Cell name, per Requirement 12.1), point light (intensity scaled from `state.value` per Requirement 12.9), fog contribution, and the Eyes sub-mesh shown only while `!state.lit` (Requirement 12.7-12.8). Does **not** create or own a Guest part — Guest placement and visibility are owned by the Hotel root (Component 13), keyed by `guestId` from `SceneState.guests[]`, so that a Guest can be shown standing in a Room (Level 1, Requirement 12.3) or walking between Rooms (Level 2, Requirement 13.3) without the Room part knowing which case applies. `position` (passed in by the Hotel root from `LevelSchema.rooms[].position`) is this part's only source of where to place its geometry.

#### 13b. Corridor part (`src/ui/hotel/parts/corridor.ts`)

```ts
interface CorridorPart {
  grow(reducedMotion: boolean): void;   // play the 0.6s grow (or instant cut) once, on creation
  dispose(): void;                      // remove the passage; called when the corridor's dependency edge disappears
}
function createCorridorPart(scene: THREE.Scene, fromPos: Vector3, toPos: Vector3): CorridorPart;
```

- A Corridor's existence is now binary, matching `SceneState.corridors[]` (Component 8): the Hotel root creates one `CorridorPart` the moment a `{ fromRoomId, toRoomId }` entry first appears (calling `grow()` once for the 0.6 s grow-with-overshoot-and-dust, or an instant cut under reduced motion, per Requirement 13.2/13.7) and disposes it the moment that entry disappears from `corridors[]` (Requirement 13.4). The part itself holds no "active" flag — the Hotel root's diff of `SceneState.corridors[]` against its own tracked instances is what decides create-vs-dispose, not a boolean passed into `update`. The part knows nothing about Cells, references or dependencies — those are already resolved into the corridor's existence by Scene state derivation.

#### 13c. Guest part (`src/ui/hotel/parts/guest.ts`)

```ts
interface GuestPart {
  update(state: { visible: boolean; trait: 'hat' | 'suitcase' | 'monocle' | null; position: Vector3 }): void;
  dispose(): void;
}
function createGuestPart(scene: THREE.Scene): GuestPart;
```

- Owns the translucent sheet mesh, two Eyes dots, cyan rim light, bobbing tween, the trait attachment (hat/suitcase/monocle geometry keyed off `trait`), and the Trail (a short-lived fading afterimage spawned on each position change, fading within 1.5 s per Requirement 16.13). Every `GuestPart` instance is created and owned by the Hotel root (Component 13), one per `guestId`, whether that Guest is standing in a single Room all Level (Level 1) or walking between Rooms (Level 2) — the Room part (13a) never creates one itself, since both cases are just different `update({ position, ... })` call patterns on the same part.

#### 13d. Sign part (`src/ui/hotel/parts/sign.ts`)

```ts
interface SignPart {
  update(reducedMotion: boolean): void;
  dispose(): void;
}
function createSignPart(scene: THREE.Scene): SignPart;
```

- Owns the "CELL 13" roof geometry (a billboard quad textured with a `CanvasTexture` drawn from the self-hosted heading font, not `TextGeometry`) and its flicker tween; shows a steady, non-flickering sign when `reducedMotion` is true (Requirement 16.9, 16.11). Has no dependency on `SceneState` at all beyond the motion flag, since the Sign is always visible from load.

#### 13e. Lightning part (`src/ui/hotel/parts/lightning.ts`)

```ts
interface LightningPart {
  tick(deltaMs: number, reducedMotion: boolean): void; // drives its own 20-40s interval timer
  dispose(): void;
}
function createLightningPart(scene: THREE.Scene): LightningPart;
```

- Owns the ambient-light flash, the interval timer (re-rolled 20-40 s each time via `Math.random`, acceptable because Lightning timing is cosmetic and not part of any Stored_Solution, Level outcome, or tested property), and the silhouette reveal in an unlit window. Disabled entirely (never ticks a flash) when `reducedMotion` is true (Requirement 16.12, 16.9).

### 14. Reduced motion and Mute controls

- Both are real `<button>`/`<input type="checkbox">` elements in the Ledger's control strip, reachable by `Tab` and carrying `aria-label`s ("Mute sound", "Reduced motion") (Requirement 20.5).
- Initial reduced-motion state reads `window.matchMedia('(prefers-reduced-motion: reduce)').matches` once at load (Requirement 16.10); the switch can override it afterward for the session.

## Data Models

### Cell address

```ts
type CellAddress = string; // e.g. "A1", validated against GridShape at parse time
type GridShape = { columns: number; rows: number }; // max 6x6 per Requirement "Grid" glossary entry
```

### Game state (Browser Layer, not persisted in this spec)

```ts
type GameState = {
  levelIndex: number;                     // 0 = Level 1, 1 = Level 2 (Requirement 18.2); drives Level progression
  level: LevelSchema;
  cellTexts: Map<CellAddress, string>; // raw committed text per cell
  selection: CellAddress;
  editingText: string | null; // non-null while a cell is in edit mode
  reducedMotion: boolean;
  muted: boolean;
  lastResult: Evaluation_Result;
  lastSceneState: SceneState;
  idleMs: number;
};
```

- `levelIndex` is the field [Level progression](#level-progression) reads and increments on the commit where `checkObjectives(...).complete` becomes true; `level` is re-loaded (and `cellTexts` reset to the new Level's `initialCells`) whenever `levelIndex` changes. The optional debug entry (`?level=`) seeds this field directly at boot instead of starting it at `0`.

### Level JSON on disk

Matches `LevelSchema` above one-to-one (Requirement 11.1, 11.6), serialized with `JSON.stringify`/`JSON.parse` — both total, inverse functions over the plain-data shape, which is what makes the save/load round-trip property (Requirement 11.6) hold by construction as long as `LevelSchema` contains no non-JSON-safe values (it does not: only strings, numbers, and arrays/records of those).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Evaluation always terminates on a bounded Grid

For all Grids of at most 36 Cells and all per-Cell text of at most 64 characters, `evaluate` SHALL return an `Evaluation_Result` within a bounded number of steps, without throwing and without an unbounded loop.

**Validates: Requirements 10.4**

### Property 2: Parser never throws and always returns a result

For all strings of at most 64 characters, `parse` SHALL return either `{ ok: true, expr }` or `{ ok: false, diagnostic }`, and SHALL NOT throw an exception.

**Validates: Requirements 9.10**

### Property 3: Parse-print round trip

For all valid Cell texts (empty, an integer 0-999, or a Direct_Reference to an in-bounds address), parsing, printing, and parsing again SHALL produce an expression tree equivalent to the first parse.

**Validates: Requirements 9.9**

### Property 4: Level save/load round trip

For all valid `LevelSchema` values, serializing to JSON and parsing it back, then validating, SHALL produce a `LevelSchema` equal to the original.

**Validates: Requirements 11.6**

### Property 5: Evaluation is independent of Cell order

For all Grids, evaluating the Cells in any permutation of processing order SHALL produce an `Evaluation_Result` with the same values, dependencies and diagnostics as evaluating them in address order.

**Validates: Requirements 10.6**

### Property 6: Every Level's Stored_Solution solves that Level

For each shipped Level (Level 1 and Level 2), applying its `storedSolution` edits in order to its `initialCells` and evaluating the result SHALL satisfy every objective declared in that Level.

**Validates: Requirements 11.4**

### Property 7: Cycles are always caught and never hang

For all Grids containing a Direct_Reference cycle of any length up to the Grid size, `evaluate` SHALL mark every Cell in the cycle and every Cell depending on it with a `cycle` diagnostic, SHALL assign them the value 0, and SHALL return rather than recursing indefinitely.

**Validates: Requirements 10.5**

### Property 8: Empty and absent references resolve to zero

For all Grids and all Direct_References that point at a Cell whose text is empty, the referencing Cell's evaluated value SHALL be 0.

**Validates: Requirements 9.3, 10.3**

### Property 9: Out-of-range and malformed text always produces a diagnostic naming the Cell

For all Cell texts that are not empty, not an integer literal from 0 to 999, and not a Direct_Reference to an in-bounds Cell, `evaluate` SHALL mark that Cell with a diagnostic whose `address` equals the Cell and whose `reason` is non-empty.

**Validates: Requirements 9.4, 9.5**

### Property 10: Pitch mapping is monotonic and always on the scale

For all pairs of Cell values `v1 <= v2` in the range 0 to 999 and all fixed positive root frequencies, `valueToFrequency(v1, root) <= valueToFrequency(v2, root)` (frequency never decreases as value increases), and for every Cell value, the semitone offset implied by the returned frequency SHALL always equal `PENTATONIC_SEMITONES[k] + 12 * octave` for some scale-degree index `k` in `[0, 4]` and some non-negative integer `octave` (every frequency is on the scale).

**Validates: Requirements 15.8**

### Property 11: Target Room lighting via reference versus plain number

For all Levels with a `guestReachesRoom` objective, committing a plain integer to the target Room's Cell that numerically equals the source Room's value SHALL NOT satisfy that objective, while committing a Direct_Reference to the source Room's Cell, when the source Room is lit, SHALL satisfy it. (Checked via `result.dependencies.get(targetCell)`: a plain number produces no dependency entry for the target Cell, so the objective's dependency condition is false regardless of numeric equality; a Direct_Reference always produces one.)

**Validates: Requirements 13.8, 13.9**

### Property 12: A Corridor exists exactly for each Room-to-Room dependency edge

For all Grids and all Level Room wirings, `deriveSceneState`'s `corridors[]` SHALL contain exactly one entry `{ fromRoomId, toRoomId }` for every pair of Cells `(a, b)` such that `b` is in `result.dependencies.get(a)` and both `a` and `b` are bound to a Room, and SHALL contain no entry for any pair of Cells that does not satisfy this condition — independent of what `level.objectives` declares.

**Validates: Requirements 13.2, 13.4**

#### Property reflection

Reviewing the full candidate list before finalizing:

- A "Direct_Reference gives the referencing Cell the referenced Cell's value" property and "reference to empty Cell gives 0" (Property 8) were considered separately but the general case is subsumed by evaluating `evaluate` itself in Properties 1, 5 and 9 (any reference chain is exercised by the random Grid generator); only the empty-reference edge case (Property 8) adds unique value because it is a boundary the generator might under-sample, so it is kept as its own property per Requirement 10.3's explicit callout.
- A standalone "diagnostics name the right cell for out-of-grid references" property and "diagnostics name the right cell for malformed text" property were merged into Property 9, since both are the same shape of assertion (`diagnostic.address === cell`) differing only in which generator produces the invalid text.
- A "cycle diagnostic propagates transitively" property was folded into Property 7, since "every Cell depending on a cycle Cell" is already part of that property's statement rather than a separate one.
- Round-trip Properties 3 and 4 are kept distinct because they test different pure functions (`parse`/`print` vs. `JSON.stringify`/`validateLevel`) over different data shapes; neither subsumes the other.
- No property is written for Requirement 17.6 (the static `eval`/`Function(`/`import(` source scan) because it is not a universally-quantified behavioural property — it is checked once by a static source-text test, not a generator-driven test (see Testing Strategy).
- Property 12 (Corridor existence from dependency edges) was added after the review feedback replaced "Corridors come from objectives" with "Corridors come from dependencies." It is kept distinct from Property 11 (reference-vs-number target lighting): Property 12 is about Corridor *existence* for any Room-to-Room dependency edge in any Grid, while Property 11 is about whether a specific `guestReachesRoom` *objective* is met — a Corridor can exist (Property 12) without the fuller objective being satisfied (e.g. the source Room is unlit), so neither property subsumes the other.
- The old Property 10 draft ("same input gives same output") was dropped as written in the review feedback — determinism is true of any pure function and adds no verification value on its own — and replaced with the monotonicity-and-on-scale statement above, which is the property that actually distinguishes a correct pitch mapping from an incorrect one.

## Error Handling

- **Parse/range diagnostics** (Requirement 9.4-9.5): attached per-Cell inside `Evaluation_Result.diagnostics`; the Ledger renders them as a red-ink stamp on the Cell and includes the reason in that Cell's `aria-label` (Requirement 8.7, 20.3). No exception crosses the Evaluator boundary — `parse` and `evaluate` only return tagged union results.
- **Cycle diagnostics** (Requirement 10.5): identical shape to parse diagnostics (`kind: 'cycle'`), so the Ledger needs no special-case rendering path; the Auditor note selector has a dedicated rule that recognizes `kind: 'cycle'` and writes a note naming the Cell.
- **Invalid Level JSON** (Requirement 11.2-11.3): `validateLevel` never throws; `JSON.parse` failures are caught once at the file-load boundary and converted into the same `{ ok: false, field, reason }` shape so the Ledger always has one error-rendering path for "red-ink stamp naming the invalid field," whether the failure was a JSON syntax error or a schema violation.
- **Audio autoplay rejection** (Requirement 15.7): `AudioContext.resume()` promise rejection (when called before a user gesture) is caught and ignored; the engine retries `resume()` on the next click/keydown via the same `start()` entry point, so a rejected first attempt self-heals without a visible error.
- **Browser_Checker failure** (Requirement 19.5): handled procedurally by the Developer workflow, not in-game code — if the chrome-devtools MCP server fails to start or screenshot, the Developer reports it to the user and records it in the Dev_Log; no game-code error path is needed for this.
- **Defensive bounds**: every loop in the Evaluator is bounded by Grid size (≤ 36) or a fixed per-Cell hop cap (≤ 36), so no diagnostic path can be reached by an input that instead causes a hang — this is covered by Property 1 rather than handled as a runtime exception.

## Testing Strategy

**All tests live under `tests/`, mirroring `src/` by module path, never co-located next to source files.** This is a single, explicit choice (per review feedback "put all tests in one place") that applies to unit tests, static tests, and property tests alike: `src/evaluator/parser.ts` is tested by `tests/unit/evaluator/parser.test.ts`, the import-boundary check lives at `tests/static/import-boundary.test.ts`, and so on. The [File Layout](#file-layout) section below reflects this as the only test location in the tree.

### Unit tests (Vitest)

Focused on specific examples, edge cases and integration points, not exhaustive input coverage (property tests own that):

- Tokenizer: literal digit runs, `=` prefix, letters, mixed garbage, empty string.
- Parser: `""` -> empty; `"0"`, `"999"` -> literal; `"1000"`, `"-1"`, `"1.5"` -> diagnostic; `"=A1"` within Grid -> reference; `"=Z9"` outside a 6x6 Grid -> diagnostic.
- Dependency graph: a chain of three references, a self-reference, a two-Cell mutual cycle.
- Evaluator: reference-to-empty gives 0; reference-to-literal gives that literal; a 2-Cell cycle gets `kind: 'cycle'` on both Cells; a Cell that depends on a cycle Cell (but is not itself in it) also gets a cycle diagnostic.
- Level validation: a valid Level 1 fixture passes; a Level missing `schemaVersion` fails naming that field; a Room referencing an out-of-Grid Cell fails; an objective referencing an unknown `roomId` fails.
- Objective checker: `guestReachesRoom` is false when the target holds a plain number equal to the source's value (no dependency entry is created); true when it holds a reference (a dependency entry exists) and the source is lit; false again if the source becomes unlit.
- Audio pitch mapping: value 0 maps to the root frequency (step 0, degree 0, octave 0); value 50 maps to a higher step than value 0; values near 999 map to the highest step; the quantisation table only ever returns one of the five pentatonic offsets regardless of step.
- Scene derivation: a lit Room with no Guest assigned to it shows no entry for that Room in `guests[]`; a Corridor appears in `corridors[]` exactly when a dependency edge links two Rooms, independent of whether any objective names that pair; a Guest's `roomId` updates from its home Room to a target Room once that target's dependency condition is met.
- Integration-style component tests for Ledger keyboard handling (Enter commits, Escape discards, arrows move selection) and for the Hotel's reading of `SceneState` only (asserted by spying on the Evaluator module and checking it is never imported by the Hotel module — enforced additionally by the static test below).

### Static tests (Vitest, source-text assertions) {#static-tests-vitest-source-text-assertions}

- Requirement 17.6: a test reads every file under `src/evaluator/` as text and fails if it contains the substrings `eval(`, `Function(`, or `import(`.
- **Import-boundary test (design rules 1 and 2; type imports allowed — see [Design decision: sharing types across the import boundary](#design-decision-sharing-types-across-the-import-boundary)).** A single Vitest test, `tests/static/import-boundary.test.ts`, walks every `.ts` file under `src/evaluator/` and `src/level/` with a regex/AST scan of `import ... from '...'` statements, **first discarding any statement written as `import type { ... } from '...'`**, and fails if any remaining (value) import specifier is `three`, any path under `src/ui/`, or any path under `src/audio/` — enforcing that the Evaluator and Level modules stay pure and never pull in rendering/audio code at runtime (design rule 1), while still letting those modules' public types be imported elsewhere via `import type`. A second assertion in the same test walks `src/ui/hotel/` and `src/ui/ledger/`, applies the same `import type` exemption, and fails if any remaining value-import specifier is under `src/evaluator/` or `src/level/` directly — enforcing that renderers only ever receive `Evaluation_Result`/`SceneState` as function arguments from the pipeline, never by calling into the Evaluator themselves (design rule 2, Requirement 10.8). Because this test only inspects import specifiers as text, it needs no DOM, no `three`, and no bundler — it runs as a plain Vitest unit test.
- A further check specific to the `window`/`document` globals: the same test also fails if `src/evaluator/` or `src/level/` source text references `window.`, `document.` or `localStorage` directly, since a pure module should accept all its inputs as arguments rather than reaching into browser globals.

### Property-based tests (fast-check, ≥ 100 iterations each)

Each test tags its property per the required format: **Feature: living-cells, Property {number}: {property text}**. Implemented with fast-check generators for `GridShape` (1-6 columns, 1-6 rows), `CellAddress` (within a given `GridShape`), Cell text (mixing valid and invalid shapes), and full `LevelSchema` values.

| # | Property (design reference) | fast-check generator sketch | Requirement |
|---|---|---|---|
| 1 | Evaluation always terminates | random Grid (≤6x6) + random per-Cell text (≤64 chars, mixing literals/refs/garbage) | 10.4 |
| 2 | Parser never throws | arbitrary string of length 0-64 | 9.10 |
| 3 | Parse-print round trip | valid-Cell-text generator constrained to empty / 0-999 / in-bounds reference | 9.9 |
| 4 | Level save/load round trip | `LevelSchema` generator built from the component generators above | 11.6 |
| 5 | Order independence (confluence) | random Grid + a random permutation of its Cell addresses, compared pairwise | 10.6 |
| 6 | Stored_Solution solves its Level | not randomized — iterates the two shipped Level fixtures (still run as one fast-check test with a 2-element constant array, or a plain unit test; see note below) | 11.4 |
| 7 | Cycles always caught | random Grid with an injected reference cycle of length 1-6 among randomly chosen Cells | 10.5 |
| 8 | Empty reference resolves to zero | random Grid with at least one Cell left empty and another Cell referencing it | 9.3, 10.3 |
| 9 | Invalid text always diagnosed with the right address | random Grid + a generator for texts guaranteed invalid (out-of-range numbers, malformed refs, garbage) | 9.4, 9.5 |
| 10 | Pitch mapping monotonic and on-scale | a pair of integers `v1 <= v2` in 0-999 (e.g. via `fc.tuple` plus a sort, or two draws with `fc.integer` and taking min/max) + random positive root frequency | 15.8 |
| 11 | Reference vs. plain-number target lighting | random `guestReachesRoom`-shaped mini-Level + random source value | 13.8, 13.9 |
| 12 | Corridor exists exactly per Room-to-Room dependency edge | random Grid + random subset of Cells wired to Rooms + random reference/literal/garbage per-Cell text | 13.2, 13.4 |

Note on Property 6: since there are only two shipped Levels (Requirement 11.5), "for all Levels in the Repository" is a small finite check rather than a generator-driven one; it is still written as an automated regression test (one assertion per shipped Level file) and listed here because Requirement 17.2 names it explicitly, but it does not need 100 fast-check iterations — iterating it is a no-op beyond the two fixtures. This keeps the Testing Strategy honest about where PBT adds value versus where a direct check is the right tool (see "When PBT Is Appropriate" guidance).

### Regression seeds

Per Requirement 17.3, any fast-check failure's reported seed/counterexample is captured as a fixed example-based test alongside the property test it came from, so the exact failing input is re-checked on every future run even after the property itself is fixed.

### Performance test

- Requirement 10.7: a Vitest benchmark (`tests/performance/evaluate.bench.ts` or a plain timed unit test with an assertion, kept under `tests/` per the single-location rule above) constructs a full 6x6 (36-Cell) Grid with a chain of Direct_References and asserts `evaluate` completes in under 16 ms, isolated from any DOM/WebGL work.
- Requirement 16.7: not an automated test — a manual, recorded measurement. The Developer runs the Game at 1280x720 on their own machine in three states (initial dark Level 1, lit state, mid-Lightning-flash) and records the observed average FPS and a one-line machine description in `docs/kiro-development.md`.

### Visual/manual checks (not part of `npm test`)

- Requirement 16.8 and 18.4: after each visual task and at the end of the spec, the Developer uses the Browser_Checker (chrome-devtools MCP) to load the running Game at the debug URL appropriate to the state under review (see [Debug entry point](#debug-entry-point)), capture a screenshot, and compare it against `visual-design.md`, fixing listed mismatches before proceeding.

## File Layout

Design rule 8. This tree covers every directory this spec's Requirements name or imply; files not yet listed by name (e.g. individual unit test files beyond the first example) are added during implementation inside the directory shown.

```text
cell-13/
├── LICENSE                               # MIT (Requirement 1.1)
├── README.md                             # pitch, run/play steps, Level_Schema docs, disclosure (Requirement 2)
├── package.json                          # Vite, TypeScript, Vitest, fast-check, Three.js only (Requirement 1.2-1.3)
├── vite.config.ts                        # base: '/cell-13/' (Requirement 5.6)
├── tsconfig.json
├── .gitignore                            # node_modules, dist, .env; never .kiro (Requirement 1.5-1.6)
├── index.html
├── .github/
│   └── workflows/
│       └── deploy.yml                    # configure-pages / upload-pages-artifact / deploy-pages (Requirement 5.4)
├── .kiro/
│   ├── settings/
│   │   └── mcp.json                      # Browser_Checker (chrome-devtools MCP) config (Requirement 19.1-19.2)
│   ├── steering/
│   │   ├── product.md                    # always-included (Requirement 3.1)
│   │   ├── tech.md                       # always-included; states no eval/Function/dynamic code (Requirement 3.1, 3.4)
│   │   ├── structure.md                  # always-included (Requirement 3.1)
│   │   ├── visual-design.md              # conditional: rendering/style/UI files (Requirement 3.2, 3.5)
│   │   └── auditor-voice.md              # conditional: player-facing copy files (Requirement 3.3)
│   ├── hooks/
│   │   ├── <hook-that-runs-evaluator-property-tests-on-save> # watches src/evaluator/, runs its Vitest property tests (Requirement 4.1, 4.3); exact file name and format chosen at implementation time to match Kiro's current hook schema
│   │   └── <hook-that-checks-stored-solutions-on-save>        # watches levels/*.json, runs the Stored_Solution check for every Level (Requirement 4.2-4.3); exact file name and format chosen at implementation time
│   └── specs/
│       └── living-cells/
│           ├── requirements.md
│           ├── design.md
│           └── .config.kiro
├── public/
│   └── fonts/
│       ├── jetbrains-mono.woff2          # Cell text, monospace, OFL (Requirement 8.6, 6.5)
│       ├── im-fell-english.woff2         # headings, old-style serif, OFL (Requirement 8.6, 6.5)
│       └── caveat.woff2                  # Auditor_Notes, handwriting, OFL (Requirement 8.6, 6.5)
├── docs/
│   ├── kiro-development.md               # Dev_Log (Requirement 6.1-6.3, 16.7)
│   └── asset-provenance.md               # font/asset licence + source (Requirement 6.4)
├── levels/
│   ├── level-1.json                      # "Lights On", with storedSolution (Requirement 11.5, 12)
│   └── level-2.json                      # "The Corridor", with storedSolution (Requirement 11.5, 13)
├── src/
│   ├── main.ts                           # app bootstrap, wires GameState to Ledger/Hotel/Audio, reads debug query params
│   ├── state/
│   │   └── gameState.ts                  # GameState type and store, incl. levelIndex (Data Models)
│   ├── evaluator/                        # PURE — no DOM, no three (design rule 1); may be imported elsewhere only via `import type`
│   │   ├── tokenizer.ts                  # Component 1
│   │   ├── parser.ts                     # Component 2
│   │   ├── printer.ts                    # Component 3 (Pretty_Printer)
│   │   ├── graph.ts                      # Component 4 (dependency graph)
│   │   └── evaluate.ts                   # Component 5 (Evaluator, Evaluation_Result)
│   ├── level/                            # PURE — no DOM, no three (design rule 1)
│   │   ├── schema.ts                     # Component 6 (LevelSchema types: id, name, rooms[].position, notes, etc.)
│   │   ├── validate.ts                   # Component 6 (validateLevel, field-path errors)
│   │   └── objectives.ts                 # Component 7 (checkObjectives, using Evaluation_Result.dependencies)
│   ├── scene/
│   │   └── deriveSceneState.ts           # Component 8 (SceneState: rooms, corridors from dependencies, guests) — sole input to Hotel
│   ├── audio/
│   │   ├── pitch.ts                      # Component 9 — PURE, monotonic valueToFrequency (design rule 4)
│   │   └── engine.ts                     # Component 10 — WebAudio AudioEngine (design rule 4)
│   ├── auditor/
│   │   ├── selectNote.ts                 # Component 11 (selectNote)
│   │   └── rules.ts                      # AUDITOR_RULES — global notes only: invalid input, cycle, Easter_Egg_Value (Requirement 14.7)
│   └── ui/
│       ├── layout/
│       │   └── Layout.ts                 # 30/70 split, uniform scale + letterbox, blur-band overlays (Requirement 7.1, 7.7)
│       ├── ledger/                       # Component 12 — reads Evaluation_Result/SceneState only
│       │   ├── Ledger.ts
│       │   ├── cell.ts
│       │   └── liveRegion.ts
│       └── hotel/                        # Component 13 — reads SceneState only (design rule 2)
│           ├── Hotel.ts                  # composition root; owns Guest parts keyed by guestId (Component 13)
│           └── parts/                    # design rule 5 — small reusable scene-part modules
│               ├── room.ts               # Component 13a (CanvasTexture floor label)
│               ├── corridor.ts           # Component 13b
│               ├── guest.ts              # Component 13c
│               ├── sign.ts               # Component 13d (CanvasTexture "CELL 13" text)
│               └── lightning.ts          # Component 13e
└── tests/                                # the ONLY test location in the Repository — no test files are co-located under src/
    ├── unit/                             # mirrors src/ by path — see Testing Strategy > Unit tests
    │   ├── evaluator/
    │   ├── level/
    │   ├── scene/
    │   ├── audio/
    │   ├── auditor/
    │   └── ui/
    ├── property/                         # fast-check tests, one file per Correctness Property
    │   ├── evaluate-terminates.property.test.ts           # Property 1
    │   ├── parser-never-throws.property.test.ts            # Property 2
    │   ├── parse-print-roundtrip.property.test.ts          # Property 3
    │   ├── level-roundtrip.property.test.ts                # Property 4
    │   ├── evaluation-order-independent.property.test.ts   # Property 5
    │   ├── stored-solution-solves-level.test.ts             # Property 6 (fixture-driven, see note in Testing Strategy)
    │   ├── cycles-caught.property.test.ts                   # Property 7
    │   ├── empty-reference-is-zero.property.test.ts         # Property 8
    │   ├── invalid-text-diagnosed.property.test.ts          # Property 9
    │   ├── pitch-monotonic-on-scale.property.test.ts         # Property 10
    │   ├── reference-vs-number-lighting.property.test.ts    # Property 11
    │   └── corridor-from-dependency-edge.property.test.ts   # Property 12
    ├── static/
    │   ├── import-boundary.test.ts       # design rules 1, 2 — import-type-exempt boundary scan
    │   └── no-dynamic-code.test.ts       # Requirement 17.6 — eval(/Function(/import( source scan
    └── performance/
        └── evaluate.bench.ts             # Requirement 10.7 — 36-Cell Grid under 16ms
```
