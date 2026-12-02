# Cell 13: The Hotel That Calculates

A haunted hotel is run by its ledger: every formula you write builds the hotel, and every spreadsheet error becomes a haunting you can use.

Cell 13 is a static browser puzzle game made for Kiroween 2026 (Frankenstein category). The left side of the screen is a paper ledger. The right side is a small 3D hotel. What you write in the ledger decides which rooms light up, which corridors exist, and where the guests go.

**Play online:** https://jwlai-cloud.github.io/cell-13/

## Run it locally

You need Node.js and npm.

```sh
npm install     # install dependencies
npm run dev     # start the dev server, then open the URL it prints
npm test        # run all unit and property tests once
```

The game is a static site. It has no backend, no accounts, no API keys and no runtime AI calls.

## How to play

1. The game opens straight into Level 1. There is no menu. Cell **B2** is already selected.
2. Click a cell, or move between cells with the arrow keys.
3. Type a value. Press **Enter** to commit it, or **Escape** to throw the edit away.
4. Watch the hotel. A room bound to a cell lights up when that cell holds a number above 0.
5. Read the red-ink notes from the Night Auditor in the ledger margin. Each note ends with the next thing to try.

Levels in this version:

- **Level 1, "Lights On"**: put a number in the room's cell and the room lights up.
- **Level 2, "The Corridor"**: point one room's cell at another with a reference such as `=A1`. A corridor grows between the two rooms and a guest walks along it.

Controls: mouse and keyboard only. The ledger has a **Mute** button and a **Reduced motion** switch, both reachable with Tab. Reduced motion is switched on automatically if your system asks for it.

## Debug query

For development and screenshots, the game reads optional URL parameters at load. They are not a level menu and the game never shows them.

| Parameter | Values | Effect |
|---|---|---|
| `level` | `1` or `2` | Start on that level. |
| `solved` | `0` or `1` | With `1`, apply the level's `storedSolution` before the first render. |
| `flash` | `0` or `1` | With `1`, force the lightning flash on the first frame. |

Unknown or invalid values fall back to the defaults (`level=1`, `solved=0`, `flash=0`). Example: `http://localhost:5173/cell-13/?level=2&solved=1`.

## Formula features

Supported in this version:

| Cell text | Meaning |
|---|---|
| empty | The cell is empty and has the value 0. |
| `0` to `999` | An integer written as one to three decimal digits. |
| `=A1` | A direct reference. The cell takes the value of the named cell. A reference to an empty cell gives 0. |

Anything else is rejected with a red-ink stamp on the cell that names the problem. That includes negative numbers, decimals, numbers above 999, and references to cells outside the grid. A chain of references that loops back on itself is marked as a cycle, and every cell in or depending on the loop gets the value 0.

Not yet supported (planned for later versions): arithmetic operators, functions such as `SUM` and `IF`, ranges, text values, undo, save and resume, and the ending.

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
| `guests` | `Array<Guest>` | The guests. Every guest and trait is fixed here; the game never picks them at random. |
| `guests[].id` | `string` | Guest identifier, unique within the level. |
| `guests[].roomId` | `string` | The room the guest starts in. Must name a room in `rooms`. |
| `guests[].trait` | `"hat" \| "suitcase" \| "monocle"` | The guest's one visible trait. |
| `objectives` | `Array<Objective>` | What the player must achieve. The level is complete when every objective is met. |
| `objectives[]` (`roomLit`) | `{ kind: "roomLit"; roomId: string }` | Met while the room's cell evaluates to a value above 0. |
| `objectives[]` (`guestReachesRoom`) | `{ kind: "guestReachesRoom"; guestId: string; sourceRoomId: string; targetRoomId: string }` | Met while the source room is lit and the target room's cell is a direct reference to the source room's cell. A plain number in the target cell does not count, even if it lights the room. |
| `storedSolution` | `Array<{ cell: CellAddress; text: string }>` | An ordered list of cell edits that solves the level. Tests check that it does. |
| `notes` | `{ opening: string; hint: string; solved: string }` | The Night Auditor's notes for this level. |
| `notes.opening` | `string` | Shown when the level starts. |
| `notes.hint` | `string` | Shown after 20 seconds with no edit. |
| `notes.solved` | `string` | Shown when the level is complete. |

`CellAddress` is a column letter followed by a row number, such as `"B2"`.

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
    "solved": "The porter has arrived. Nobody tipped him. Try the next page of the ledger."
  }
}
```

## Disclosure

Concept and visual direction were drafted with ChatGPT and Codex on 13 November 2026, inside the submission period. The design was reviewed and the rules were researched with Claude. Concept images were generated with OpenAI image tools and are reference only. All game code was written in Kiro.

## Licence

MIT. See [LICENSE](LICENSE).
