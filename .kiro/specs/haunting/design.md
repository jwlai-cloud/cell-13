# Design Document

## Overview

Spec 3, "Haunting", gives the cosy Charm hotel a scary-fun contrast and a real ending. A circular reference now haunts the hotel: the lamps go out, the sky turns deep red-black, red eyes open in the windows, a huge shadow figure rises behind the roof, lightning flashes and the ghosts in the loop spin in fear. Fix the loop and the hotel sighs and relaxes. Two new levels use the haunting and the SUM formula in real puzzles: Level 4 "The Loop" opens already haunted, and Level 5 "Cell 13" asks for exactly 13 through a formula and ends with a hidden thirteenth room on the roof. Ghosts stop reading out the answer. The idle hotel gets far lightning, a bat across the moon, sleepy eyes and ground fog. It reuses the Spec 1 and 2 pipeline unchanged in shape:

`Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`

Design goals, in priority order:

1. **Nothing breaks**: the evaluator stays pure and safe, the one-way data flow and import boundary stay, every Spec 1 and Spec 2 test that this spec does not intentionally change keeps passing.
2. **Always playable**: the work is ordered so that after every task the game runs, all five levels and the sandbox are solvable, and `npm test` passes.
3. **A scare you can fix**: the haunting is a pure function of the evaluation. It never changes a value, an objective or a diagnostic. It ends the moment the cycle is gone.
4. **A puzzle, not a lecture**: wishes, openings and hints in levels 4 and 5 never name the formula. Levels 1 to 3 show the formula only on Hint.
5. **Gentle by default, safe when scary**: the calm state keeps every Spec 2 ban. The haunted state is one named exception, with a luminance floor, no gore, a smooth flash of at least 0.2 s, and reduced-motion end states.
6. **Small, testable parts**: new logic is pure (cycle members, haunted derivation, start cell, objective kinds, haunt timing curves, haunted score); WebAudio and Three.js stay at the edges and are tested with fakes.

### Reuse map

| Existing module | How Spec 3 reuses it |
|---|---|
| `src/evaluator/evaluate.ts`, `graph.ts` | `analyseGraph` already returns `cycleMembers`. `evaluate` copies it, in Grid order, into the Evaluation_Result. No grammar change. |
| `src/evaluator/types.ts` | `Evaluation_Result` gains `cycleMembers: CellAddress[]`. |
| `src/level/schema.ts`, `validate.ts`, `objectives.ts`, `goals.ts` | Three new objective kinds, optional `finale`, `startCell` helper, target and wish rules. `schemaVersion` stays `1`; every new field is optional or a new kind, so existing Level files stay valid. |
| `src/scene/deriveSceneState.ts` | Gains `haunted` and `finale`. Still the only input to the Hotel. |
| `src/state/gameState.ts`, `flow.ts`, `debugQuery.ts` | Start cell, solved hook held while haunted, `forceHaunted`, finale phase shortcut, `level=4`, `level=5`, `haunted`. |
| `src/audio/score.ts`, `music.ts`, `engine.ts`, `pitch.ts` | Haunted variation of the Waltz, `setHaunted`, two new Effect_Sounds. All gain caps stay. |
| `src/ui/hotel/Hotel.ts`, `parts/backdrop.ts`, `room.ts`, `guest.ts`, `lightning.ts`, `celebration.ts`, `roof.ts`, `facade.ts` | Reworked in place for haunt tinting, flicker, fear, far lightning and the finale. New parts plug into `Hotel.ts` with the same `createXPart(...)` + `update/tick/dispose` shape. |
| `src/ui/ledger/*`, `src/ui/cards/endCard.ts`, `src/auditor/rules.ts`, `uiCopy.ts` | `data-haunted` ink, focus on level start, new End_Card text, new copy as data. |
| `tests/` layout, fake canvas, fake `AudioContext`, property conventions | Reused. The fake `AudioContext` gains a buffer, a buffer source and a biquad filter. |

### Decisions

| Topic | Finding | Decision |
|---|---|---|
| Where the cycle list comes from | `analyseGraph` already computes `cycleMembers` (Cells on a cycle) and `cycleAffected` (also Cells that read one). `evaluate` uses them only for diagnostics. | Add `cycleMembers` (Grid order) to `Evaluation_Result`. The scene reads it and never re-analyses a graph. Rooms that only read the loop are not Loop_Rooms; they are dark because their value is 0. |
| Haunted trigger | The brief says "any cell holds a cycle". | `haunted.active = cycleMembers.length > 0`. Works in every Level and the Sandbox. |
| Lamps vs values | In the haunted state every lamp goes out, even for a Room with a positive value outside the loop. | The Hotel overrides lamps from `haunted.active`. Cell values, `lit` and objectives are untouched. Music layers use `lit` only while calm, so the music thins with the lamps. |
| Solved while haunted | Level 5 could be solved while the player also has a loop elsewhere. | The solved hook (and so the Finale and the cards) waits until the haunted state is off. A test covers this. |
| Finale and cards | Spec 2 shows a Complete_Card, then the End_Card after the last Level. The brief wants "Cell 13 is open. You built the hotel." as the end card. | A Level with `finale` goes `playing -> end` after the Finale and skips the Complete_Card. Other Levels are unchanged. |
| New objective kinds | The brief asks for one new kind ("cell equals value through a formula"). Level 4's two goals ("Break the loop", "Light all three rooms on floor 2") need to be single Goal_Items, and `roomLit` names one Room. | Three kinds: `cellEqualsViaFormula` (asked for), plus `noCycle` and `roomsLit` so Level 4 stays plain JSON with exactly two Goal_Items. |
| "Through a formula" | A plain `13` in C3 has the same value as `=SUM(B1:B2)`. | `cellEqualsViaFormula` needs the Cell to depend on at least one other Cell (`result.dependencies`). A reference `=A3` to a Cell the Player typed 13 into also counts; the Easter egg note still reacts to the typed `13`. |
| Level 5 numbers | No `+` or `-` exists, so answers must come from references and SUM. | A1 4, B1 7, C1 9, A2 2, B2 6, C2 4. Column B (7 + 6) and column C (9 + 4) both total 13. See "Level 5 data". |
| Sleepy eyes vs ghost eyes | Spec 2 ghosts are always visible and drowsy in unlit Rooms, and already look toward the selected Room. A second pair of eyes in the same window would double up. | Sleepy_Eyes appear only in unlit Slots with no visible Guest (Empty_Slots, and Rooms without a Guest). In the haunted state every unlit window gets Red_Eyes, and Guests of Loop_Rooms leave the windows to spin. |
| Spec 2 shooting star | The brief asks for far lightning and a bat across the moon every 20 to 40 s. | `lightning.ts` keeps its timer and its `forceFlash` option. Each event is now a faint horizon flash plus a Moon_Bat. The shooting star and the warm Hotel brightening are removed. |
| Near-black rule | The calm-state ban on near-black large areas stays. The brief asks for a "deep red-black" sky and a shadow taller than the hotel. | `visual-design.md` names the Haunt_Sky and the Shadow_Figure as the only exceptions. Rooms, ghosts and the Ledger keep the 0.03 luminance floor. |
| Haunted waltz tempo | The Waltz schedules bars from a fixed start so loops never drift. A tempo change must not break that. | The scheduler keeps `nextBarTime` and adds `barSeconds(variation)` for each bar it schedules. The variation changes only at a bar line, so there is no gap or overlap. |
| Thunder without files | No audio files are allowed. | A 1.4 s mono noise buffer is filled by a fixed linear congruential generator inside `engine.ts`, played through a low-pass filter and a gain envelope, and stopped on a schedule. |
| Hint rule | The brief: the formula appears only after Hint, only in levels 1 to 3. | Copy rules are data rules, checked by one data test over all Level files. The idle 20 s timer is the same as pressing Hint and keeps its meaning. |
| Start cell | Level 2 starts with B2 selected, which is not the target. | `startCell(level, report)` returns the first target cell, or B2. `GameState` selects it on every Level load and restart. The Ledger focuses the Formula_Bar when the level start tick changes. |
| Steering | The mood rules say "never scary". | `product.md` and `visual-design.md` are updated in the same commit as this spec. |

## Architecture

### High-level module map

```mermaid
graph TD
    subgraph Core Logic - pure
        Eval[Evaluator + cycleMembers]
        Obj[Objective Checker + 3 new kinds]
        Goals[Goal list + target + wishes + startCell]
        Scene[deriveSceneState + haunted + finale]
        Score[Waltz score + haunted variation]
        HauntCurves[haunt.ts timing curves]
        Notes[Auditor note selector]
        Flow[Phase flow + finale shortcut]
    end

    subgraph Browser Layer - Ledger and Cards
        LedgerUI[Ledger + data-haunted ink + focus on level start]
        Cards[End card text]
    end

    subgraph Browser Layer - Audio
        Engine[engine.ts - thunder, uh-oh, haunted waltz]
        Music[music.ts - setHaunted at bar line]
    end

    subgraph Browser Layer - Hotel parts - Three.js
        HotelRoot[Hotel root]
        Sky[backdrop haunt tint]
        Eyes[eyes.ts sleepy and red]
        Shadow[shadow.ts figure and hat tip]
        Fog[fog.ts]
        Storm[lightning.ts far, moon bat, storm]
        RoomP[room.ts lamps out and flicker]
        GuestP[guest.ts fear, loop spin, fly up]
        Thirteen[thirteenth.ts]
        Celeb[celebration.ts big mode]
    end

    LevelJSON[Level JSON x5 + sandbox] --> GameState[Game State store]
    LedgerUI -- commit --> GameState
    GameState --> Eval --> EvalResult[Evaluation_Result]
    EvalResult --> Obj --> Goals
    EvalResult --> Scene --> SceneState
    Obj --> Flow --> Cards
    SceneState --> HotelRoot
    HotelRoot --> Sky
    HotelRoot --> Eyes
    HotelRoot --> Shadow
    HotelRoot --> Fog
    HotelRoot --> Storm
    HotelRoot --> RoomP
    HotelRoot --> GuestP
    HotelRoot --> Thirteen
    HotelRoot --> Celeb
    HauntCurves --> HotelRoot
    SceneState --> Engine
    Score --> Music --> Engine
    GameState --> LedgerUI
    EvalResult --> Notes --> LedgerUI
```

### Data flow per Player action (changes from Spec 2)

1. **Level start** (Start, Next room, Restart, load): `GameState` loads the Level, resets Cells, selects `startCell(level, report)`, bumps `levelStartTick`, shows the opening note. The Ledger sees the new tick and focuses the Formula_Bar (not while a card shows). A Level that starts with a cycle (Level 4) already has `haunted.active`, so the first render plays the haunt-in once.
2. **Commit**: unchanged up to `evaluate`. The result now carries `cycleMembers`. `deriveSceneState` adds `haunted` (active, loop rooms, start and end ticks) and `finale` (kind and active).
3. **Haunted on**: the Hotel eases the sky and lamps over 0.5 s, opens Red_Eyes, raises the Shadow_Figure over 1 s and runs the Storm. The Audio_Engine plays Thunder, then the Uh_Oh_Motif 0.3 s later, and tells the Music_Scheduler `setHaunted(true)`. The Ledger marks `data-haunted`. The Auditor writes the cycle note (existing rule order: Easter egg, invalid, cycle, level notes).
4. **Haunted off**: the Shadow_Figure sinks, eyes close, the sky returns, lamps return one by one with a pop, ghosts sigh. The Music_Scheduler returns to the calm Waltz at the next bar line.
5. **Solve**: when every objective is met and `haunted.active` is false, `onSolved` fires once. If the Level has `finale`, the Hotel plays the Finale and then the game moves to `end`. Otherwise the Hotel celebrates and the game moves to `complete` as in Spec 2. Nothing advances by itself.

### Phase flow change (`src/state/flow.ts`, pure)

```ts
type FlowEvent =
  | { type: 'start' }
  | { type: 'solved'; finale?: boolean }   // finale: playing -> end instead of playing -> complete
  | { type: 'next'; hasNextLevel: boolean }
  | { type: 'openSandbox' }
  | { type: 'restart' };
```

All other transitions are as in Spec 2. `GameState.completeLevel()` passes `finale: level.finale !== undefined`.

## Components and Interfaces

Only new or changed components are described.

### A. Evaluator (pure, `src/evaluator/`)

```ts
type Evaluation_Result = {
  values: Map<CellAddress, number>;
  dependencies: Map<CellAddress, CellAddress[]>;
  diagnostics: Diagnostic[];
  /** Cells that sit on a cycle, in Grid order. Empty when there is no cycle. */
  cycleMembers: CellAddress[];
};
```

`evaluate` builds `cycleMembers` by filtering the Grid-order address list with the `cycleMembers` set from `analyseGraph`. Nothing else in the evaluator changes. The bounds (36 Cells, 64 characters, 36 resolutions) are unchanged, and the no-dynamic-code static test still covers the folder. Existing tests that build an `Evaluation_Result` by hand gain the new field.

### B. Level schema, validator, objectives, goals (pure, `src/level/`)

```ts
type Objective =
  | ... existing
  | { kind: 'noCycle'; label?: string }
  | { kind: 'roomsLit'; roomIds: string[]; label?: string }
  | { kind: 'cellEqualsViaFormula'; cell: CellAddress; value: number; label?: string };

type LevelSchema = ... & { finale?: 'thirteenthRoom' };
```

**Checker** (`checkObjectives`):

| Kind | Met when |
|---|---|
| `noCycle` | `result.cycleMembers.length === 0` |
| `roomsLit` | every named Room's Cell has value above 0 |
| `cellEqualsViaFormula` | `values.get(cell) === value`, `cell` is not in a cycle diagnostic, and `dependencies.get(cell).length >= 1` |

**Validator field paths:** `objectives[i].roomIds` (non-empty array), `objectives[i].roomIds[j]` (names a Room), `objectives[i].cell` (inside the Grid), `objectives[i].value` (integer 0 to 999), `finale` (only `"thirteenthRoom"`). `label` keeps its 80-character rule.

**Goals:**

```ts
function nextTargetCell(level, report, touched): CellAddress | null
// roomsLit -> Cell of the first unlit named Room; cellEqualsViaFormula -> its cell; noCycle -> null
function startCell(level: LevelSchema, report: ObjectiveReport): CellAddress
// nextTargetCell(level, report, new Set()) ?? 'B2' (or 'A1' when B2 is outside the Grid)
function guestWishes(level, report): ...
// roomsLit -> every Guest in a named Room; noCycle and cellEqualsViaFormula -> none; other kinds unchanged
```

`buildGoalList` takes defaults for the new kinds from `uiCopy.ts` (`GOAL_DEFAULTS.noCycle`, `roomsLit`, `cellEqualsViaFormula`). `src/level/` stays pure.

### C. Scene state (pure, `src/scene/deriveSceneState.ts`)

```ts
type HauntedSceneState = {
  active: boolean;
  /** Rooms whose Cell is a Cycle_Member, in Grid order (every Room under the debug override). */
  loopRoomIds: string[];
  /** Rise by one when the state turns on or off. */
  startTick: number;
  endTick: number;
};
type FinaleSceneState = { kind: 'thirteenthRoom' | null; active: boolean };

type SceneState = ... & { haunted: HauntedSceneState; finale: FinaleSceneState };
```

`deriveSceneState(level, result, objectives, prevFlickerTick, justCommittedEasterEgg, selection, prev, flags)` extends its last two arguments:

```ts
prev:  { invalidTick: number; haunted: { active: boolean; startTick: number; endTick: number } }
flags: { invalidCell: CellAddress | null; forceHaunted: boolean }
```

Derivation:

- `active = flags.forceHaunted || result.cycleMembers.length > 0`.
- `loopRoomIds` = Rooms whose Cell is in `result.cycleMembers`, in `result.cycleMembers` order; under `forceHaunted` with no real cycle, every Room in Level order.
- `startTick = prev.startTick + (active && !prev.active ? 1 : 0)`; `endTick = prev.endTick + (!active && prev.active ? 1 : 0)`. The first snapshot of a Level uses `prev.active = false`, so a Level that opens haunted gets `startTick = 1`.
- `finale = { kind: level.finale ?? null, active: level.finale !== undefined && objectives.allMet && !active }`.
- `levelComplete` stays `objectives.allMet`. The haunted hold lives in `GameState` (below), not here, so the scene stays a plain mirror of the evaluation.

Rooms, corridors, guests, seats and wishes are derived as in Spec 2. A self-edge (`=B2` in B2) still yields a corridor entry with `fromRoomId === toRoomId`; the Hotel skips drawing a Ribbon for it.

### D. Game state and flow (`src/state/`)

- `Snapshot` gains `levelStartTick: number` (rises on every Level load, restart and sandbox load).
- `resetTo` selects `startCell(level, report)` instead of `START_SELECTION`; `startPlaying` does the same. `START_SELECTION` stays only as the fallback value that `startCell` uses.
- `commit` fires `onSolved` only when `objectives.allMet && !scene.haunted.active && !solvedFired`. A Level that starts solved (debug `solved=1`) still does not fire it.
- `createGameState` options gain `forceHaunted: boolean`. The flag is passed to `deriveSceneState` until the first `commit`, then cleared.
- `completeLevel()` sends `{ type: 'solved', finale: level.finale !== undefined }`.
- `debugQuery`: `level: 1 | 2 | 3 | 4 | 5`, `haunted: boolean`. Defaults: level 1, solved false, flash false, title true, haunted false.

### E. Ledger and cards (browser layer)

- `Ledger.render(snapshot)` sets `data-haunted` on its root from `scene.haunted.active`. CSS gives the margin note `#c4161c` ink with a heavier stroke while `data-haunted` is present. The colour constant and the announcements live in `src/auditor/uiCopy.ts` and the CSS string.
- When `levelStartTick` changes and the phase is `playing` or `sandbox`, the Ledger selects the snapshot's selection and focuses the Formula_Bar. It does nothing in `title`, `complete` or `end`.
- `endCard.ts` reads `END_CARD.title = 'Cell 13 is open. You built the hotel.'` from `uiCopy.ts`. The Spec 2 line "Every room is lit and every guest is home." stays as the second line.
- Live_Region: "The hotel is haunted" is not announced; the cycle note is. On the end tick the Ledger announces `HAUNT_ENDED_ANNOUNCEMENT` ("The hotel is calm again").

### F. Hotel (browser layer, `src/ui/hotel/`)

**Pure timing curves** (`haunt.ts`, no Three.js, unit tested):

```ts
SKY_SECONDS = 0.5; FIGURE_SECONDS = 1; LAMP_RETURN_STEP = 0.15
STORM_FLASH_TIMES = [0.1, 0.5, 0.9]; FLASH_SWELL_SECONDS = 0.25
SHAKE_SECONDS = 0.25; SHAKE_AMPLITUDE = 0.05   // world units, a few pixels
FLICKER_HZ = 3                                  // at most 4 changes per second
EYES_BLINK_MIN_SECONDS = 2; EYES_BLINK_MAX_SECONDS = 5
hauntMix(elapsed, direction): number            // 0..1, smooth, 0.5 s
figureRise(elapsed, direction): number          // 0..1, smooth, 1 s
lampReturnDelay(slotIndex): number              // slotIndex * 0.15
stormFlash(elapsed): number                     // 0..1, three smooth swells, never a hard step
loopFlicker(timeSec, index): number             // 0.4..0.9
loopPose(elapsed, points): { x; y; spin }       // ghost moves through the loop points, 1.6 s per leg, one full spin per leg
```

**New parts**, each `createXPart(parent, ...)` returning an object with `update`/`tick` and `dispose()`:

| Part | Responsibility |
|---|---|
| `parts/eyes.ts` | One pair per Slot. `setMode('off' \| 'sleepy' \| 'red')`, `lookToward(x, y)`, `tick(dt)`. Sleepy: half-closed cream eyes. Red: `#ff3b30`, open, blink every 2 to 5 s. Under reduced motion: open, steady. |
| `parts/shadow.ts` | The Shadow_Figure: a tall hat, a long body and two white eyes, built from primitives, behind the roof at `z` behind the building. `rise()`, `sink()`, `tipHat()`, `tick(dt)`. Height above the roof at least the Hotel's height. Covers at most 40% of the panel. |
| `parts/fog.ts` | A few soft translucent shapes that drift along the base. Max opacity 0.25 calm, 0.35 haunted (tinted red). Placed below the floor line and behind the labels so it never covers them. |
| `parts/thirteenth.ts` | The Thirteenth_Room above the roof: gold walls, warm light, a brass plate "13" (canvas texture). `unfold(t)` over 1.2 s, `open()` for an instant end state, `guestAnchor(i)`. |

**Changed parts:**

- `backdrop.ts`: `setHaunt(k)` mixes the sky gradient (and star brightness, moon tint) from the Palette colours to the Haunt_Sky by `k`.
- `room.ts`: `setHaunted(k, flicker)` forces the lamp off by `k` and flickers the wall light for Loop_Rooms; `popLamp()` per lamp is reused for the staggered return.
- `facade.ts`, `roof.ts`: the Light_String and sign dim with `k` and come back with the lamps. The sign stays readable.
- `guest.ts`: `setMood('calm' | 'drowsy' | 'frightened')`. Frightened: wide eyes, a small round mouth, a sweat drop (a small blue-white teardrop sprite). `runLoop(points)` / `stopLoop()` use `loopPose`. `flyTo(target, seconds)` for the Finale, with squash and stretch. `sigh()` is a short droop and rise.
- `lightning.ts`: the Spec 2 shooting star and warm brightening are replaced by Far_Lightning (a faint horizon flash, at most 0.15 sky brightening, 0.25 to 0.6 s) and a Moon_Bat crossing the moon in 2 s. The 20 to 40 s timer and `forceFlash` stay. New `storm()` runs `stormFlash` (three swells) and the camera shake request. Nothing runs under reduced motion.
- `celebration.ts`: `big` mode with more waves and wider spread (still within the 200-particle pool, 4 s).
- `Hotel.ts`: the orchestrator. It keeps a `hauntK` eased by `hauntMix` toward `haunted.active`. On `startTick` it starts the Storm, the figure rise and the eyes; on `endTick` it starts the sink, closes the eyes and schedules lamp returns. It applies the camera shake as `shakeOffset` for 0.25 s on each storm flash. On `finale.active` turning true it runs the Finale: unfold, guests fly, `tipHat`, `celebrate({ big: true })`, then calls `cb`. On the first render with `finale.active` already true (debug `solved=1`) it shows the open Thirteenth_Room and no animation.

**Reduced motion:** every part above takes the flag. Under it the Hotel shows end states: Haunt_Sky, open steady Red_Eyes, the figure up, lamps off, Frightened_Faces, dimmed Loop_Rooms with no flicker, no shake, no flash, no spin (ghosts stay in their Rooms with the Frightened_Face), and the open Thirteenth_Room with ghosts placed at once.

**Frame budget:** one extra instanced mesh for eyes, one plane for fog and one group for the figure. No new lights, no new shadow casters, no new post-processing pass.

### G. Audio (`src/audio/`)

**`score.ts` (pure).** Adds a variation argument, with calm as the default so Spec 2 tests keep passing:

```ts
type Variation = 'calm' | 'haunted';
const HAUNTED_BPM = 54;
const HAUNTED_OCTAVE = 0.5;                 // frequency multiplier
melodyNotes(variation = 'calm'): NoteEvent[]            // haunted: same 12 bars, hz * 0.5
secondsPerBeat(variation): number                       // 60 / bpm
barSeconds(variation): number
noteSeconds(note, variation = 'calm'): number           // min(beats * secondsPerBeat, MAX_NOTE_SECONDS)
layerNotesForBar(bar, litValues, variation = 'calm')    // unchanged shape
```

At 54 BPM a two-beat note would last 2.22 s, so `noteSeconds` caps at `MAX_NOTE_SECONDS` (2). The gain budget `MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK` is unchanged at 0.0875.

**`music.ts`.** `MusicScheduler` gains `setHaunted(on)`. The scheduler keeps `nextBarTime` and the current bar index; it adds `barSeconds(variation)` for each bar it schedules, and reads the pending variation only when it starts a new bar. So the tempo and octave change only on a bar line, with no gap or overlap. `stop()` and `setEnabled(false)` behave as in Spec 2.

**`engine.ts`.**

- `AudioContextLike` gains `createBuffer`, `createBufferSource` and `createBiquadFilter` (typed minimally so the fake can implement them).
- `SfxName` gains `'thunder' | 'uhoh'`; `SFX_NAMES` is extended.
- `thunder`: a 1.4 s mono buffer filled by a fixed linear congruential generator, a low-pass filter at 320 Hz, gain 0.0001 to 0.1 over 0.08 s then exponential decay to 0.0001 by 1.3 s, source stopped at 1.4 s, nodes disconnected on end. Peak 0.1, under `EVENT_PEAK_CAP` 0.12.
- `uhoh`: two triangle bell notes, E5 (659.25 Hz) at 0 s and C5 (523.25 Hz) at 0.18 s, each 0.45 s, peak 0.08, ending in decay and a scheduled stop.
- `update(input)` compares `scene.haunted.startTick` with the last seen value: on a rise it plays `thunder` now and `uhoh` 0.3 s later (scheduled on the audio clock, so it still ends cleanly if the engine stops), and calls `music.setHaunted(true)`. On an `endTick` rise it calls `music.setHaunted(false)`.
- While `scene.haunted.active`, the lit values passed to the scheduler are `[]`.
- Nothing plays before the first gesture, while muted, and `setHaunted` only changes the variation (it does not start the music).

Import boundary: `score.ts` stays pure. Only `engine.ts` names `AudioContext`; the buffer, filter and source are made there.

### H. Copy and data (no copy in rendering code)

- `src/auditor/rules.ts`: `cycle` becomes `'{cell} waits on itself through the other cells. Change one cell in the loop, then press Enter.'` (94 characters).
- `src/auditor/uiCopy.ts`: `GOAL_DEFAULTS` gains `noCycle: 'Break the loop'`, `roomsLit: 'Light up the rooms'`, `cellEqualsViaFormula: 'Make {cell} equal {value} with a formula'`; `END_CARD.title` becomes `'Cell 13 is open. You built the hotel.'`; `HAUNT_INK = '#c4161c'`; `HAUNT_ENDED_ANNOUNCEMENT = 'The hotel is calm again'`. `buildGoalList` fills `{value}` as well as `{cell}`.
- Level notes, Wishes and Goal_Labels live in `levels/*.json`.

### I. Level 4 data (`levels/level-4.json`)

```json
{
  "schemaVersion": 1,
  "id": "level-4",
  "name": "The Loop",
  "grid": { "columns": 3, "rows": 3 },
  "initialCells": { "A2": "=C2", "B2": "=A2", "C2": "=B2" },
  "rooms": [
    { "id": "room-a2", "cell": "A2", "position": { "col": 0, "floor": 1 } },
    { "id": "room-b2", "cell": "B2", "position": { "col": 1, "floor": 1 } },
    { "id": "room-c2", "cell": "C2", "position": { "col": 2, "floor": 1 } }
  ],
  "guests": [
    { "id": "ghost-a", "roomId": "room-a2", "trait": "hat", "wish": "I am waiting for C2 to go first!" },
    { "id": "ghost-b", "roomId": "room-b2", "trait": "monocle", "wish": "I am waiting for A2. Is nobody moving?" },
    { "id": "ghost-c", "roomId": "room-c2", "trait": "suitcase", "wish": "B2 never starts, so neither do I." }
  ],
  "objectives": [
    { "kind": "noCycle", "label": "Break the loop" },
    { "kind": "roomsLit", "roomIds": ["room-a2", "room-b2", "room-c2"], "label": "Light all three rooms on floor 2" }
  ],
  "storedSolution": [{ "cell": "C2", "text": "5" }],
  "notes": {
    "opening": "Three rooms wait on each other and nobody goes first. Work out who should, then press Enter.",
    "hint": "A loop has no first step. Give one cell something that points nowhere, then press Enter.",
    "solved": "The loop is broken and the lamps are back. The ghosts are sighing. Click Next room."
  }
}
```

Why any plain number works: with `C2 = 5`, B2 reads A2 and A2 reads C2, so A2, B2 and C2 all read 5 and all light. The same holds for any number from 1 to 999 in any one of the three Cells. `0` or an empty Cell leaves them dark, so the second goal stays open. The Start_Cell is B2 (no Target_Cell for the first unmet objective `noCycle`).

### J. Level 5 data (`levels/level-5.json`)

Fixed numbers:

| | A | B | C |
|---|---|---|---|
| 3 | | | C3 (empty, the target) |
| 2 | 2 | 6 | 4 |
| 1 | 4 | 7 | 9 |

Every one-row or one-column Range outside C3, and its total (checked by a test):

| Range | Total | Range | Total |
|---|---|---|---|
| `A1:A2` | 6 | `B1:B2` | **13** |
| `A1:A3` | 6 | `B1:B3` | **13** (B3 is empty) |
| `A2:A3` | 2 | `B1:C1` | 16 |
| `A1:B1` | 11 | `B2:B3` | 6 |
| `A1:C1` | 20 | `B2:C2` | 10 |
| `A2:B2` | 8 | `C1:C2` | **13** |
| `A2:C2` | 12 | `A3:B3` | 0 |

So at least two answers that use only references and SUM exist: `=SUM(B1:B2)` (7 + 6) and `=SUM(C1:C2)` (9 + 4); `=SUM(B1:B3)` is a third spelling of the first. The decoys (`=SUM(A1:C1)` = 20, `=SUM(A2:C2)` = 12) are close enough to tempt. No Cell holds 13, so no single reference solves it. A chain through helper Cells (for example `B3 =SUM(B1:B2)`, then `C3 =B3`) also solves it, because the objective only needs a formula and the value.

```json
{
  "schemaVersion": 1,
  "id": "level-5",
  "name": "Cell 13",
  "grid": { "columns": 3, "rows": 3 },
  "initialCells": { "A1": "4", "B1": "7", "C1": "9", "A2": "2", "B2": "6", "C2": "4" },
  "finale": "thirteenthRoom",
  "rooms": [
    { "id": "room-a1", "cell": "A1", "position": { "col": 0, "floor": 0 } },
    { "id": "room-b1", "cell": "B1", "position": { "col": 1, "floor": 0 } },
    { "id": "room-c1", "cell": "C1", "position": { "col": 2, "floor": 0 } },
    { "id": "room-a2", "cell": "A2", "position": { "col": 0, "floor": 1 } },
    { "id": "room-b2", "cell": "B2", "position": { "col": 1, "floor": 1 } },
    { "id": "room-c2", "cell": "C2", "position": { "col": 2, "floor": 1 } },
    { "id": "room-c3", "cell": "C3", "position": { "col": 2, "floor": 2 } }
  ],
  "guests": [
    { "id": "ghost-a", "roomId": "room-a1", "trait": "hat", "wish": "Cell 13 must open. C3 has to say thirteen." },
    { "id": "ghost-b", "roomId": "room-b2", "trait": "monocle", "wish": "The door opens only for a real formula." },
    { "id": "ghost-c", "roomId": "room-c1", "trait": "suitcase", "wish": "Typing 13 is cheating, says the Auditor." }
  ],
  "objectives": [
    { "kind": "cellEqualsViaFormula", "cell": "C3", "value": 13, "label": "Make C3 equal 13 with a formula. Typing 13 does not count." }
  ],
  "storedSolution": [{ "cell": "C3", "text": "=SUM(B1:B2)" }],
  "notes": {
    "opening": "C3 must read exactly 13, and typing 13 will not do. Find 13 on this page, then press Enter.",
    "hint": "Some of these numbers already add up to 13. Find two side by side, then ask C3 to add them.",
    "solved": "C3 reads 13 and the thirteenth room is open. The ledger balances. Click Play in the sandbox."
  }
}
```

Six Rooms are lit at the start, so the hotel is bright and busy; the dark Room in C3 is the one that matters, and it is the Target_Cell and the Start_Cell. The Easter egg note ("We do not say that number here. Try another number in C3.") is the answer to a typed `13`.

### K. Existing Levels 1 to 3 (copy only)

| File | Field | New text |
|---|---|---|
| `level-2.json` | `notes.opening` | "A1 is lit and B1 is dark. The porter wants to visit B1. Make B1 follow A1, then press Enter." (92) |
| `level-2.json` | `guests[0].wish` | "I want to visit B1, not just light it." (38) |
| `level-3.json` | `notes.opening` | "Three ghosts, one long table in B2. Make B2 count all three rooms, then press Enter." (84) |
| `level-3.json` | `guests[0..2].wish` | "Dinner for all three of us, in B2!", "A table long enough for A1, B1 and C1.", "I will sit when B2 counts us all." |

Level 1 copy is unchanged (its wish and opening name no formula). The `hint` notes of Levels 1 to 3 keep the exact answer. Stored solutions, objectives and labels of Levels 1 to 3 are unchanged.

## Data Models

### Snapshot additions

`levelStartTick: number`. `scene.haunted` and `scene.finale` as in Component C. Nothing else changes.

### Haunt constants

`SKY_SECONDS 0.5`, `FIGURE_SECONDS 1`, `LAMP_RETURN_STEP 0.15`, `STORM_FLASH_TIMES [0.1, 0.5, 0.9]`, `FLASH_SWELL_SECONDS 0.25`, `SHAKE_SECONDS 0.25`, `FLICKER_HZ 3`, `THUNDER_SECONDS 1.4`, `THUNDER_PEAK 0.1`, `UHOH_PEAK 0.08`, `HAUNTED_BPM 54`, `HAUNTED_OCTAVE 0.5`.

### Palette additions (haunted state only)

| Name | Value | Use |
|---|---|---|
| Haunt sky top | `#24060f` | haunted sky gradient top (luminance about 0.005, allowed) |
| Haunt sky bottom | `#5a1020` | haunted sky gradient bottom |
| Shadow figure | `#12040a` | the Shadow_Figure body only (not a Room, not the Ledger) |
| Shadow eyes | `#ffffff` | the figure's two eyes |
| Red eyes | `#ff3b30` | Red_Eyes |
| Haunt ink | `#c4161c` | Auditor note while haunted (about 5:1 on the paper) |
| Brass | `#c9a24b` | the "13" plate |

### Audio constants

`MASTER_GAIN 0.5`, `EVENT_PEAK_CAP 0.12`, `NOTE_PEAK 0.05`, `MUSIC_BUS_GAIN 0.35`, `MAX_LAYERS 8`, `BPM 72`, `HAUNTED_BPM 54`, `BAR_COUNT 12`. All caps from Specs 1 and 2 stay.

## Correctness Properties

New properties continue the Spec 2 numbering (1 to 24). Each is a fast-check test with at least 100 runs, one file per property under `tests/property/`, tagged `Feature: haunting, Property N: ... Validates: Requirements X.Y`.

### Property 25: The haunted state exists exactly when there is a cycle

*For any* Grid of at most 6 by 6 and any Cell texts, `evaluate(...).cycleMembers` is non-empty exactly when at least one Cell has a `cycle` diagnostic that marks it as on the cycle itself; every Cycle_Member has the value 0; and `deriveSceneState` gives `haunted.active` equal to "`cycleMembers` is non-empty" (without the debug override) and `loopRoomIds` containing only Rooms whose Cell is a Cycle_Member.

**Validates: Requirements 2.1, 2.2, 2.3, 2.9**

### Property 26: Breaking the loop ends the haunting and changes nothing else

*For any* Level 4 style loop and any integer from 1 to 999 typed into any one of its three Cells, `haunted.active` is false, `noCycle` and `roomsLit` are both met, and all three Cells equal that integer. For 0 or an empty Cell, `noCycle` is met and `roomsLit` is not.

**Validates: Requirements 8.5, 8.6, 2.9**

### Property 27: A plain number never meets `cellEqualsViaFormula`

*For any* integer text typed into the target Cell, including the target value itself, `cellEqualsViaFormula` is not met. For any text that parses to a SUM or a reference, it is met exactly when the Cell's value equals the target value and the Cell is not in a cycle.

**Validates: Requirements 7.3, 7.4, 7.5**

### Property 28: Level 5 has at least two reference-and-SUM answers

*For every* one-row or one-column Range in Level 5's Grid that does not contain C3, evaluating `=SUM(range)` in C3 on `initialCells` gives the total of the Range. At least two such Ranges total 13, no initial Cell equals 13, and every one of those formulas meets the Level 5 objective.

**Validates: Requirements 9.4, 9.5, 9.6**

### Property 29: The solved hook waits for the haunting to end

*For any* sequence of commits on a Level, `onSolved` fires at most once, never while `haunted.active` is true, and fires at the first snapshot in which every objective is met and `haunted.active` is false.

**Validates: Requirements 2.7, 9.11**

### Property 30: Haunted sound stays within its caps

*For any* sequence of `start`, `setLitValues`, `setHaunted`, `setEnabled` and `stop` calls with advancing fake time, after `stop()` the live node count is 0; no scheduled music gain exceeds `NOTE_PEAK`; no note lasts longer than `MAX_NOTE_SECONDS` in either variation; bar start times never overlap or leave a gap; and `thunder` and `uhoh` peak at or below 0.1 and 0.08 and end within 1.4 s and 0.7 s.

**Validates: Requirements 5.1, 5.2, 5.3, 5.6, 5.7**

### Property 31: Start cell is a valid, useful Cell

*For any* Level and objective report, `startCell` returns a Cell inside the Grid; it equals the Target_Cell when the first unmet objective has one, and otherwise B2.

**Validates: Requirements 12.1, 12.2, 12.3, 12.6**

### Property reflection

- Property 25 supports Property 9 (cycles are caught) from Spec 1 by adding the member list; it does not repeat the termination claim.
- Property 26 is the Level 4 counterpart of Property 11 (reference versus plain number) and Property 19 (Level 3): the level is solved by structure, not by a typed total.
- Property 27 and Property 28 cover both halves of Level 5: the objective rejects a typed number, and the numbers give at least two honest answers.
- Property 29 is a state-machine claim on `GameState`; the Spec 2 "solved fires once" unit test stays.
- Property 30 extends Property 21 to the new variation and the two new Effect_Sounds.
- Property 6 (stored solutions solve their Levels) now covers Levels 4 and 5 unchanged in form.
- The no-formula-in-copy rule (Requirement 11) is a data test over files, not a property.

## Error Handling

- **Invalid Level file**: the new kinds and `finale` are validated with exact field paths and rejected at load or on `advance()`, as in Spec 1. A bad `levels/level-4.json` or `level-5.json` shows a red-ink stamp; earlier Levels stay playable.
- **Cycle**: still a diagnostic, never a throw. The haunted state is derived from it and cleared when it goes.
- **A cycle in the Sandbox or any Level**: haunts the hotel; the sandbox has no objectives, so nothing is held.
- **Haunt while the solved condition holds**: the hook waits; the Finale or card follows the calm.
- **Thunder or motif blocked**: the engine retries on the next gesture; with no `AudioContext` the game is silent without error.
- **Missing `createBuffer` on an odd browser**: Thunder is skipped, the Uh_Oh_Motif still plays.
- **WebGL unavailable**: unchanged from Spec 1 behaviour.
- **Reduced motion** is read at load and by the switch; every new part checks it and shows the end state.
- **Particle pool exhausted**: `emit` drops the excess silently; the big Finale confetti stays within the pool.

## Testing Strategy

All tests live under `tests/`, mirroring `src/`. Unit and property tests are required. No mocks or fake data to force a pass; fakes only for browser APIs (`AudioContext`, canvas, timers).

### Unit tests (Vitest)

| Area | File | Checks |
|---|---|---|
| Evaluate | `tests/unit/evaluator/evaluate.test.ts` | `cycleMembers` for a self loop, a 2-cycle, the Level 4 loop, a Cell that only reads a loop (not a member), none for acyclic grids |
| Level | `tests/unit/level/validate.test.ts` | the three kinds and `finale` accepted; every new field path rejected |
| Objectives | `tests/unit/level/objectives.test.ts` | `noCycle`, `roomsLit`, `cellEqualsViaFormula` met and unmet; plain 13 not met; `=A3` chain met |
| Goals | `tests/unit/level/goals.test.ts` | defaults for the new kinds; `nextTargetCell`; `startCell` for each of the five Levels; wishes for `roomsLit` |
| Levels | `tests/unit/level/levels.test.ts` | five Levels and the sandbox validate; notes at most 120; Wishes and labels at most 80; no `=` followed by a letter in any Wish, opening, label, or in the hints of Levels 4 and 5; hints of Levels 1 to 3 hold the answer; each note ends with a next step |
| Level 5 | `tests/unit/level/level5.test.ts` | the range table above, at least two answers, no initial 13 |
| Scene | `tests/unit/scene/deriveSceneState.test.ts` | `haunted` flags and ticks, loop rooms in Grid order, forced override, `finale` state, held finale while haunted |
| Flow | `tests/unit/state/flow.test.ts` | `solved` with and without `finale` |
| Game state | `tests/unit/state/gameState.test.ts` | start cell on every load, restart and next (Level 2 starts on B1), solved hook held while haunted, Level 4 opens haunted, `forceHaunted` ends at first commit, Level 5 solve goes to `end` |
| Debug query | `tests/unit/state/debugQuery.test.ts` | `level=4`, `level=5`, `haunted=1`, invalid values fall back |
| Ledger | `tests/unit/ui/ledger.test.ts` | `data-haunted`, focus on level start tick, no focus in `title`, `complete`, `end` |
| Auditor | `tests/unit/auditor/rules.test.ts`, `selectNote.test.ts` | new cycle note text and length; rule order unchanged |
| Haunt curves | `tests/unit/ui/hotel/haunt.test.ts` | `hauntMix` endpoints and monotonic; `stormFlash` has three swells, each at least 0.2 s, never a step; flicker at most 4 changes per second; `loopPose` visits every point; `lampReturnDelay` |
| Parts | `tests/unit/ui/hotel/parts/*.test.ts` | eyes modes and blink range; shadow height and area; fog opacity caps; thirteenth plate and unfold; guest frightened mood and loop; far lightning and moon bat; big celebration pool bound |
| Hotel | `tests/unit/ui/hotel/Hotel.test.ts` | diff table on the fake canvas: haunt on and off, lamp return order, finale, no flash or shake under reduced motion, self-edge draws no Ribbon |
| Palette | `tests/unit/ui/hotel/palette.test.ts` | Rooms, ghosts and Ledger colours keep luminance at least 0.03; only the Haunt sky and Shadow figure are below it; haunt ink contrast at least 4.5 on the paper |
| Score | `tests/unit/audio/score.test.ts` | haunted variation: same bars, octave down, 54 BPM, no note over 2 s, gain budget |
| Music | `tests/unit/audio/music.test.ts` | `setHaunted` switches at a bar line, no gap or overlap, `stop()` leaves none |
| Engine | `tests/unit/audio/engine.test.ts` | `thunder` and `uhoh` exist, caps, scheduled stops, no square or sawtooth, play on a haunted tick only, silent when muted, layers empty while haunted |

### Static tests

- `tests/static/no-dynamic-code.test.ts` keeps covering `src/evaluator/`.
- `tests/static/import-boundary.test.ts`: `src/ui/hotel/haunt.ts` is pure (no `three`, `window.`, `document.`); `src/ui/hotel/` and `src/ui/ledger/` still make no value import from `src/evaluator/` or `src/level/`; only `src/audio/engine.ts` contains `new AudioContext`.
- The no-`role="dialog"` check under `src/ui/` stays.

### Property tests

Properties 25 to 31 above, one file each. Failing seeds are kept as fixed regression cases beside the test.

### Performance test

`tests/performance/evaluate.perf.test.ts` gains a 6 by 6 Grid with a loop and still completes in under 16 ms.

### Visual and manual checks (Browser_Checker, not part of `npm test`)

At 1280 by 720 with chrome-devtools, click "Mute" before any other interaction, capture into `docs/screenshots/`: `haunting-haunted.png` (`?title=0&level=4`), `haunting-level4-start.png` (`?title=0&level=4` after the haunt settles, with the Ledger visible), `haunting-level5-solved.png` (`?title=0&level=5&solved=1`). For each: compare with `visual-design.md`, list mismatches, fix. Checklist: the haunted sky is deep red but rooms and ghosts are readable; Red_Eyes in every unlit window; the Shadow_Figure is taller than the hotel and behind it; no near-black area besides the sky and figure; the Thirteenth_Room shows a gold glow and a "13" plate; every room at least 140 px wide. Measure average fps over 5 seconds (a `requestAnimationFrame` counter through `evaluate_script`) in the calm title view, the haunted Level 4 start, the calm Level 5 and Level 5 solved, and record them with the machine description in `docs/kiro-development.md`. Close the page when done.

## File Layout

New or changed paths only.

```text
levels/
├── level-2.json                 # copy only
├── level-3.json                 # copy only
├── level-4.json                 # NEW
└── level-5.json                 # NEW
src/
├── main.ts                      # five levels, finale wiring, haunted debug flag, level-start focus
├── state/
│   ├── flow.ts                  # solved with finale
│   ├── gameState.ts             # startCell, levelStartTick, solved hold, forceHaunted
│   └── debugQuery.ts            # level 4 and 5, haunted
├── evaluator/
│   ├── evaluate.ts, types.ts    # cycleMembers
├── level/
│   ├── schema.ts, validate.ts, objectives.ts   # three kinds, finale
│   └── goals.ts                 # targets, wishes, startCell
├── scene/deriveSceneState.ts    # haunted, finale
├── audio/
│   ├── score.ts                 # haunted variation (pure)
│   ├── music.ts                 # setHaunted at the bar line
│   └── engine.ts                # thunder, uhoh, haunted wiring
├── auditor/rules.ts, uiCopy.ts  # cycle note, goal defaults, end card, haunt copy
└── ui/
    ├── cards/endCard.ts         # text from uiCopy
    ├── ledger/Ledger.ts         # data-haunted, focus on level start
    └── hotel/
        ├── Hotel.ts, haunt.ts (NEW pure)
        └── parts/               # eyes.ts, shadow.ts, fog.ts, thirteenth.ts (NEW)
                                 # backdrop.ts, room.ts, guest.ts, lightning.ts, celebration.ts,
                                 # facade.ts, roof.ts (changed)
tests/                           # mirrors the above
docs/screenshots/                # haunting-haunted.png, haunting-level4-start.png, haunting-level5-solved.png
```

How the new files fit the steering rules: `haunt.ts` and `score.ts` are pure and covered by the import-boundary test; all new parts follow the `createXPart` + `update/tick` + `dispose` shape from `structure.md`; Guests stay owned by the Hotel root; player-facing copy stays in `levels/*.json`, `rules.ts` and `uiCopy.ts`; `tech.md` and `structure.md` need no change.

## Assumptions and open points

- The brief's "level N of 5" counts the five numbered Levels; the Sandbox stays unnumbered.
- The brief lists one new objective kind; this design adds two more (`noCycle`, `roomsLit`) so Level 4 has exactly the two Goal_Items the brief names. If the user prefers one kind, Level 4 can use `roomLit` three times and show four Goal_Items.
- The Haunting applies in the Sandbox as well; with no objectives, nothing is held.
- Level 4 shows no pulse on any Cell, because "which cell to change" is the puzzle. B2 is selected and focused so the player can type at once.
- The Finale Levels skip the Complete_Card. If the user wants a card between the Finale and the End_Card, the `finale` flow shortcut is one line to remove.
- The Spec 2 shooting star and warm brightening are replaced by Far_Lightning and a Moon_Bat. The change is logged in the Dev_Log with the updated tests (Requirement 1.2).
- Self-edge Ribbons: Spec 2 may already skip them; task 6 checks and adds the skip and its test if not.
- The wishes in Level 4 describe the loop (who waits for whom). They name no formula and no winning Cell.
- The Level 5 numbers, trait choices and ghost wishes can change in the Level file without code changes, as long as the Level 5 test still finds two answers.
