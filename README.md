# Cell 13: The Hotel That Calculates

A haunted hotel is run from its reception desk: every formula you write builds the hotel, and every spreadsheet error becomes a haunting you can use.

![Level 6, The Tower, solved: the rooms in column A are lit, the tower adds up to 8 and the roof reads 12](docs/screenshots/rounds-level6-solved.png)

![Level 7, The Séance, haunted at the start: red sky, red eyes in the windows and the pink loop ring](docs/screenshots/rounds-level7-start.png)

**Play online:** https://jwlai-cloud.github.io/cell-13/

**Demo video:** https://youtu.be/M9vxKE9K8MA

Cell 13 is a static browser puzzle game made for Kiroween 2026 (Frankenstein category). The left side of the screen is the hotel's reception desk: a rack of brass room keys, one key per cell, with a formula bar and brass buttons under it. The right side is a small 3D hotel. What you write at the desk decides which rooms light up, which corridors exist, and where the guests go.

## How Kiro was used

- **Specs**: 5 specs in `.kiro/specs/`, each with `requirements.md`, `design.md` and `tasks.md`: living-cells (59 tasks), charm (30), haunting (12), mansion (10) and more-rounds (12), 123 tasks in all. The more-rounds spec was written after the build to document two brief-driven passes; the other four were written before their code.
- **Steering**: 5 files in `.kiro/steering/` (product, tech, structure, visual design and the Night Auditor's voice).
- **Hooks**: 2 in `.kiro/hooks/`: the evaluator property tests run when an evaluator file is saved, and the stored-solution check runs when a level file is saved.
- **MCP**: the chrome-devtools MCP server, which Kiro used to play and screenshot every level in a real browser.
- **Property-based tests**: 43 fast-check files in `tests/property/`, written from the numbered correctness properties in the design documents. `npm test` runs 154 test files with 1460 tests.
- **Kiro IDE and Kiro CLI** were both used.
- **Vibe passes**: play-test notes were turned into fix passes (for example the handover 16 play-test fixes and the handover 19 Menu button), each logged with its prompt.
- The full record is in [docs/kiro-development.md](docs/kiro-development.md), and the source and licence of every asset is in [docs/asset-provenance.md](docs/asset-provenance.md).

## Run it locally

You need Node.js and npm.

```sh
npm install     # install dependencies
npm run dev     # start the dev server, then open the URL it prints
npm test        # run all unit and property tests once
npm run build   # type-check and build the static site into dist/
```

The game is a static site. It has no backend, no accounts, no API keys and no runtime AI calls.

## How to play

1. The game opens on the title card ("Cell 13", one line and a **Start** button) over the title backdrop. Start also unlocks sound. A small **Free play** link under Start opens the sandbox: the full 6 by 6 grid with no goals and no Stars.
2. Level 1 is guided. The screen dims except for room B2 and its key, a pointing hand shows where to click, and the ghost says each step: click my room, type a number, press Enter. A **Skip tutorial** link is always there. The tutorial runs once per page load.
3. Select a cell by clicking its room in the hotel, its brass key on the reception desk, or with the arrow keys.
4. Build the value with the brass formula buttons under the formula bar (each level shows only the buttons it needs: digits for Level 1, `=` for Levels 2 and 3, `=`, `SUM(` and `)` from Level 4) or type it into the formula bar. While a formula that starts with `=` is open, clicking a room types its address (for example `A1`), and dragging from one room to another types a range (for example `A1:C1`). Press **Enter** (the green button or the key) to commit, or **Escape** to throw the edit away. While you type, the hotel shows a faint preview of what Enter will do.
5. Watch the hotel. A room bound to a cell lights up when that cell holds a number above 0.
6. Read the instruction line above the key rack. It always says the next thing to do. A wrong try gets a short line from the guest in its speech bubble. **Hint** and **Restart** buttons are always there; the Hint button pulses after two wrong tries or after 20 seconds with no edit, and the hint opens by itself after three wrong tries.
7. When a level is solved, a "Level complete" card appears with up to three Stars: one for solving, one for solving without a hint and one for solving in under a minute. Missing Stars say why. Some levels end with a small moment of their own first: in Level 3 the porter drops his suitcase and bows, in Level 6 bats circle the tower, and in Level 7 the Night Auditor's shadow rises, tips his hat and sinks. Press **Next room** to move on.
8. Solving Level 8 opens the hidden thirteenth room and the end card: "Cell 13 is open. You built the hotel." with your Star total out of 24. **Play again** goes back to Level 1 with the Stars reset.

The goal bar above the key rack reads "Level N of 8" with the level name, and lists the goals with tick boxes.

Eight levels in this version:

- **Level 1, "Lights On"**: put a number in the room's cell and the room lights up.
- **Level 2, "The Corridor"**: point one room's cell at another with a reference such as `=A1`. A corridor grows between the two rooms and a guest walks along it.
- **Level 3, "The Chain"**: the porter in A1 sends his suitcase to B1 and then on to C1. Write `=A1` in B1 and `=B1` in C1; the porter walks two corridors, one after the other. `=A1` in C1 does not count for the second hop.
- **Level 4, "The Long Table"**: three ghosts hold 4, 7 and 9 in A1, B1 and C1. Write `=SUM(A1:C1)` in B2. The dining room widens across three slots and the ghosts sit down, one per seat. A plain number in B2 does not count, even if it equals the total.
- **Level 5, "The Loop"**: three rooms on floor 2 wait on each other in a circle, so the hotel opens haunted. Break the loop so all three rooms light. The notes nudge but do not give the answer.
- **Level 6, "The Tower"**: the tower in column A holds 2, 5 and 1 and the cellar in B1 holds 4. Add the tower up in B2 with a SUM down the column (8), then make C3 equal 12 with a formula, for example `=SUM(B1:B2)`.
- **Level 7, "The Séance"**: B1 holds `=SUM(A1:C1)`, a sum that counts its own room, so the hotel opens haunted. Break the loop (clear B1 or give it a plain number), then make B2 equal 13 with a formula. More than one answer works.
- **Level 8, "Cell 13"**: make C3 equal exactly 13 with a formula. Typing 13 does not count, and several formulas work. Solving it unfolds a thirteenth room on the roof, the ghosts fly up to it, and the end card shows your Stars.

### The haunting

When a formula loops back on itself (for example `A2` points at `C2`, `B2` at `A2` and `C2` at `B2`), the hotel is haunted. The sky turns red, red eyes open in the windows, lamps go out, the loop rooms flicker, the ghosts are frightened, a huge shadow of the Night Auditor rises behind the roof, lightning flashes and the music drops to a slow waltz. It always ends the moment the loop is broken, and the hotel returns to its calm state. In the calm state there is a far flash of lightning and a bat across the moon every 20 to 40 seconds. With reduced motion switched on there is no shake and no flash.

Controls: mouse and keyboard only (click a cell or use the arrow keys, type in the formula bar, **Enter** to commit, **Escape** to cancel). The reception desk has a **Mute** button, a music switch, a volume control and a **Reduced motion** switch, all reachable with Tab. Reduced motion is switched on automatically if your system asks for it.

Menu: the **Menu** button next to Restart asks "Leave this room and go back to the main menu?" with **Stay** (or Escape) and **Main menu**. Stars and the highest level reached are saved in this browser (`localStorage` key `cell13.progress`), so the title card then offers **Continue (Level N)** and a smaller **Start over**; the cells of an unfinished level are not kept, and a debug URL never saves.

## Debug query

For development and screenshots, the game reads optional URL parameters at load. They are not a level menu and the game never shows them.

| Parameter | Values | Effect |
|---|---|---|
| `level` | `1` to `8` | Start on that level. |
| `solved` | `0` or `1` | With `1`, apply the level's `storedSolution` before the first render. |
| `flash` | `0` or `1` | With `1`, force the lightning flash on the first frame. |
| `title` | `0` or `1` | With `0`, skip the title card and go straight to play. The default is `1`. |
| `haunted` | `0` or `1` | With `1`, force the haunted state until the first commit. |

Unknown or invalid values fall back to the defaults (`level=1`, `solved=0`, `flash=0`, `title=1`, `haunted=0`). Example: `http://localhost:5173/cell-13/?title=0&level=3&solved=1`.

## Formula features

Supported in this version:

| Cell text | Meaning |
|---|---|
| empty | The cell is empty and has the value 0. |
| `0` to `999` | An integer written as one to three decimal digits. |
| `=A1` | A direct reference. The cell takes the value of the named cell. A reference to an empty cell gives 0. |
| `=SUM(A1:C1)` | The total of a range of cells in one row or one column (case-insensitive). Empty cells count as 0 and the total stops at 999. |

Anything else is rejected with a red-ink stamp on the cell that names the problem. That includes negative numbers, decimals, numbers above 999, and references to cells outside the grid. A chain of references that loops back on itself is marked as a cycle, and every cell in or depending on the loop gets the value 0.

Not yet supported (planned for later versions): arithmetic operators, functions other than `SUM` such as `IF`, two-dimensional ranges, text values, undo. Saving is limited to Stars and the highest level reached: the **Menu** button goes back to the title card, which then offers **Continue (Level N)** and **Start over**; the cells of an unfinished level are not kept.

Formulas are parsed by a hand-written tokenizer and parser. They are never run with `eval`, `Function` or any other dynamic code execution.

## Level format

Each level is a JSON file in `levels/`. The game validates every level when it loads. If a level is invalid, the game rejects it and shows a red-ink stamp naming the exact field, for example `rooms[1].cell`.

### Fields

| Field | Type | Description |
|---|---|---|
| `schemaVersion` | `1` | Format version. Only `1` is supported. |
| `id` | `string` | Level identifier, for example `"level-1"`. |
| `name` | `string` | Level name shown to the player, for example `"Lights On"`. |
| `grid` | `{ columns: number; rows: number }` | Grid size. At most 6 columns and 6 rows. |
| `grid.columns` | `number` | Number of columns (1 to 6). Columns are lettered from `A`. |
| `grid.rows` | `number` | Number of rows (1 to 6). Rows are numbered from `1`. |
| `initialCells` | `Record<CellAddress, string>` | Cell text at the start of the level, keyed by address such as `"A1"`. Cells not listed start empty. |
| `rooms` | `Array<Room>` | The rooms in the hotel. |
| `rooms[].id` | `string` | Room identifier, unique within the level. |
| `rooms[].cell` | `CellAddress` | The cell this room is bound to. Must be inside the grid. |
| `rooms[].position` | `{ col: number; floor: number }` | Where the room sits in the hotel: column from the left and floor from the ground. |
| `rooms[].span` | `number` (optional) | An odd number of slots (1, 3, 5) the room covers once its cell holds a `SUM`. It is centred on the room's column. The covered slots must be inside the grid and free. Default 1. |
| `guests` | `Array<Guest>` | The guests. Every guest and trait is fixed here; the game never picks them at random. |
| `guests[].wish` | `string` (optional) | What the guest says in its speech bubble while its objective is unmet. At most 80 characters. |
| `guests[].id` | `string` | Guest identifier, unique within the level. |
| `guests[].roomId` | `string` | The room the guest starts in. Must name a room in `rooms`. |
| `guests[].trait` | `"hat" \| "suitcase" \| "monocle"` | The guest's one visible trait. |
| `objectives` | `Array<Objective>` | What the player must achieve. The level is complete when every objective is met. |
| `objectives[]` (`roomLit`) | `{ kind: "roomLit"; roomId: string }` | Met while the room's cell evaluates to a value above 0. |
| `objectives[]` (`guestReachesRoom`) | `{ kind: "guestReachesRoom"; guestId: string; sourceRoomId: string; targetRoomId: string }` | Met while the source room is lit and the target room's cell is a direct reference to the source room's cell. A plain number in the target cell does not count, even if it lights the room. |
| `objectives[]` (`roomSumsRooms`) | `{ kind: "roomSumsRooms"; roomId: string; sourceRoomIds: string[] }` | Met while every source room is lit, the dining room's cell depends on every source room's cell (for example `=SUM(A1:C1)`), and its value is above 0. A plain number in the dining room's cell does not count, even if it equals the total. |
| `objectives[].label` | `string` (optional) | Plain-words text for the goal checklist, at most 80 characters. Works on every objective kind. |
| `objectives[]` (`noCycle`) | `{ kind: "noCycle" }` | Met while no cell in the grid is part of a circular reference. |
| `objectives[]` (`roomsLit`) | `{ kind: "roomsLit"; roomIds: string[] }` | Met while every listed room's cell holds a number above 0. |
| `objectives[]` (`cellEqualsViaFormula`) | `{ kind: "cellEqualsViaFormula"; cell: CellAddress; value: number }` | Met while the cell evaluates to `value` and its text is a formula (starts with `=`). Typing the number itself does not count. |
| `finale` | `"thirteenthRoom"` (optional) | Played when the level is solved: the hidden thirteenth room unfolds on the roof, the ghosts fly up to it, and the end card follows with the Star total and **Play again**. |
| `moment` | `object` (optional) | The level's own short solve moment, under two seconds, played with the confetti. None under reduced motion. |
| `moment` (`guestBow`) | `{ kind: "guestBow"; guestId: string }` | The guest drops its trait and bows (Level 3). |
| `moment` (`batsCircle`) | `{ kind: "batsCircle"; roomIds: string[] }` | The celebration bats circle these rooms (Level 6, the tower). |
| `moment` (`shadowTipHat`) | `{ kind: "shadowTipHat" }` | The Night Auditor's shadow rises a little, tips his hat and sinks (Level 7). |
| `storedSolution` | `Array<{ cell: CellAddress; text: string }>` | An ordered list of cell edits that solves the level. Tests check that it does. |
| `notes` | `{ opening: string; hint: string; solved: string }` | The Night Auditor's notes for this level. |
| `notes.opening` | `string` | Shown when the level starts. |
| `notes.hint` | `string` | Shown when the player presses Hint. After 20 seconds with no edit the Hint button pulses; it no longer opens the hint by itself. |
| `notes.solved` | `string` | Shown on the Level complete card. |
| `guide` | `object` (optional) | How much the game guides this level. |
| `guide.mode` | `"steps" \| "nudge" \| "goal"` | `steps` spells out each step in the instruction line, `nudge` shows the opening note, `goal` shows the first unmet goal label. |
| `guide.buttons` | `Array<"digits" \| "=" \| "SUM(" \| ")">` | Which formula buttons to show. `⌫` and Enter are always shown. |
| `guide.tutorial` | `boolean` (optional) | Run the guided tutorial on this level (Level 1). |
| `guide.answer` | `string` (optional) | In `goal` mode, the second Hint press shows this text. |

Example (Level 8):

```json
"guide": {
  "mode": "goal",
  "buttons": ["=", "SUM(", ")"],
  "answer": "Try =SUM(B1:B2) in C3. Seven and six make 13. Then press Enter."
}
```

`CellAddress` is a column letter followed by a row number, such as `"B2"`.

### Level 5, Level 7 and Level 8 examples

Level 5 opens haunted because its starting cells loop. Its two objectives use `noCycle` and `roomsLit`:

```json
{
  "id": "level-5",
  "initialCells": { "A2": "=C2", "B2": "=A2", "C2": "=B2" },
  "objectives": [
    { "kind": "noCycle", "label": "Break the loop" },
    { "kind": "roomsLit", "roomIds": ["room-a2", "room-b2", "room-c2"], "label": "Light all three rooms on floor 2" }
  ]
}
```

Level 7 also opens haunted, and its `moment` lets the Auditor's shadow tip his hat when it is solved:

```json
{
  "id": "level-7",
  "initialCells": { "A1": "6", "B1": "=SUM(A1:C1)", "C1": "7" },
  "objectives": [
    { "kind": "noCycle", "label": "Break the loop" },
    { "kind": "cellEqualsViaFormula", "cell": "B2", "value": 13, "label": "Make B2 equal 13 with a formula" }
  ],
  "moment": { "kind": "shadowTipHat" }
}
```

Level 8 uses `cellEqualsViaFormula` and the `finale` field:

```json
{
  "id": "level-8",
  "finale": "thirteenthRoom",
  "objectives": [
    { "kind": "cellEqualsViaFormula", "cell": "C3", "value": 13, "label": "Make C3 equal 13 with a formula. Typing 13 does not count." }
  ]
}
```

All three are excerpts. A real level file also needs every field in the table above.

### Complete example

```json
{
  "schemaVersion": 1,
  "id": "level-example",
  "name": "The Corridor",
  "grid": { "columns": 3, "rows": 3 },
  "initialCells": {
    "A1": "7"
  },
  "rooms": [
    { "id": "lobby", "cell": "A1", "position": { "col": 0, "floor": 0 } },
    { "id": "annex", "cell": "B1", "position": { "col": 1, "floor": 0 } }
  ],
  "guests": [
    { "id": "porter", "roomId": "lobby", "trait": "suitcase" }
  ],
  "objectives": [
    { "kind": "roomLit", "roomId": "lobby" },
    {
      "kind": "guestReachesRoom",
      "guestId": "porter",
      "sourceRoomId": "lobby",
      "targetRoomId": "annex"
    }
  ],
  "storedSolution": [
    { "cell": "B1", "text": "=A1" }
  ],
  "notes": {
    "opening": "The annex is dark and the porter is restless. Try pointing B1 at A1.",
    "hint": "A number in B1 lights a lamp, not a corridor. Try typing =A1 into B1.",
    "solved": "The porter has arrived. Nobody tipped him. Click Next room."
  }
}
```

## Disclosure

Concept and visual direction were drafted with ChatGPT and Codex on 13 November 2026, inside the submission period. The design was reviewed and the rules were researched with Claude. Concept images were generated with OpenAI image tools. The title backdrop behind the title card (`public/concept-art.jpg`) is AI-generated concept art made by the author; the other concept images are reference only and are not shipped. Everything else in the game is generated in code, apart from the credited CC0 models below. All game code was written in Kiro.

Libraries: Three.js at runtime; Vite, TypeScript, Vitest and fast-check for the build and tests.

The 3D furniture and Halloween models under `public/models/` are from **KayKit Furniture Bits 1.0** and **KayKit Halloween Bits 1.0** by Kay Lousberg (KayKit, www.kaylousberg.com), licensed CC0 1.0. See [public/models/CREDITS.md](public/models/CREDITS.md) for the files used.

The fonts under `public/fonts/` are **Caveat** (The Caveat Project Authors), **IM Fell English** (Igino Marini) and **JetBrains Mono** (The JetBrains Mono Project Authors), all licensed under the SIL Open Font License 1.1. See [public/fonts/CREDITS.md](public/fonts/CREDITS.md).

## Licence

MIT. See [LICENSE](LICENSE).
