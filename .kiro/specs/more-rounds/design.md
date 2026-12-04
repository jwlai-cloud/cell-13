# Design Document

Written after the build to document two brief-driven passes. It describes the code as it was built from `handovers/18-More-Rounds-Brief.md` and `handovers/19-Main-Menu-Button-Brief.md`, plus the handover 20 guards in Component G. It was not written before the code.

## Overview

The pass adds no new technology and changes no evaluator grammar. It adds three Level files, one optional Level field (`moment`), three flow events (`playAgain`, `menu`, and the existing `start` reused for Continue), a pure progress module, one card (the Confirm_Card) and one small wiring module for the time between "solved" and the card.

### Reuse map

| Need | Reused |
|---|---|
| The Chain's two hops | `guestReachesRoom` objectives (already require a direct dependency) |
| The Tower and The Séance goals | `cellEqualsViaFormula` and `noCycle` (from the Haunting spec) |
| The Séance opening haunted | the existing cycle detection and haunted state |
| Level moments | the celebration bats, the Guest part, the Shadow_Figure |
| Confirm_Card look | `parchmentCardCss` from `src/ui/cards/cardTheme.ts` |
| Menu button | the desk's icon row and its 48 px button style |

### Decisions

- No new objective kind. `guestReachesRoom` already needs the target cell to reference the source cell directly, so C1 `=A1` cannot meet "Then on to C1". What was missing was the walk: `deriveSceneState` gained `reachedRoom`, which follows met hops from the Guest's home one at a time.
- The Tower numbers were chosen so a tidy answer exists: A1 `2`, A2 `5`, A3 `1`, the cellar B1 `4`. B2 `=SUM(A1:A3)` is 8 and C3 `=SUM(B1:B2)` is 12 (`=SUM(B1:B3)` also works).
- `progress.ts` stays pure. The storage is passed in, so the import-boundary test still holds and tests use a fake.
- `completeLevel()` does nothing unless the current level is solved. A celebration still running when the Player goes to the menu or restarts therefore cannot complete another level.

## Architecture

### Phase flow (`src/state/flow.ts`, pure)

```
title -start-> playing -solved-> complete -next-> playing | end -playAgain-> playing
playing -solved(finale)-> end
title -openSandbox-> sandbox
playing | sandbox -menu-> title
```

### Data flow (unchanged shape)

`Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`. Progress flows out of the store through the `onProgress` hook to `saveProgress` in the wiring code.

## Components and Interfaces

### A. Levels (`levels/level-3.json`, `level-6.json`, `level-7.json`)

The renumbering moved The Long Table to `level-4.json`, The Loop to `level-5.json` and Cell 13 to `level-8.json` with `git mv`. Each new file has the full schema, a `guide` block and a Stored_Solution.

| Level | Start cells | Objectives | Guide | Moment |
|---|---|---|---|---|
| 3 The Chain | A1 `3` | `guestReachesRoom` lobby→annex, annex→suite | `steps`, `=` | `guestBow` porter |
| 6 The Tower | A1 `2`, A2 `5`, A3 `1`, B1 `4` | `cellEqualsViaFormula` B2 = 8, C3 = 12 | `goal`, `=` `SUM(` `)`, answer | `batsCircle` tower-1..3 |
| 7 The Séance | A1 `6`, B1 `=SUM(A1:C1)`, C1 `7` | `noCycle`, `cellEqualsViaFormula` B2 = 13 | `goal`, digits `=` `SUM(` `)`, answer | `shadowTipHat` |

### B. Level schema (`src/level/schema.ts`, `validate.ts`)

```ts
type LevelMoment =
  | { kind: 'guestBow'; guestId: string }
  | { kind: 'batsCircle'; roomIds: string[] }
  | { kind: 'shadowTipHat' };
```

`moment` is optional. The validator checks the kind and that `guestId` and `roomIds` name existing Guests and Rooms, with paths such as `moment.roomIds[1]`.

### C. Scene state (`src/scene/deriveSceneState.ts`)

`reachedRoom(level, guestId, objectives)` walks met `guestReachesRoom` hops from the Guest's home. `guestWishes` also gives a wish to a Guest who lives in a `cellEqualsViaFormula` target Room.

### D. Moments (`src/ui/hotel/moments.ts`, Hotel `celebrate`)

`MOMENT_SECONDS` is 1.8. `celebrate(cb)` starts the confetti and, unless reduced motion is on, the level's moment: `guestBow` calls the Guest part's `bow()`, `batsCircle` passes a circle round the listed rooms to the celebration part, `shadowTipHat` calls the Shadow_Figure's `curtainCall()`. The card callback runs when the celebration ends.

### E. Game state (`src/state/gameState.ts`)

New methods: `playAgain()` (from `end`: forget Stars, highest level 1, load Level 1), `goToMenu()` (from `playing` or `sandbox`: load Level 1 fresh behind the title), `startAt(i)` (Continue), `startOver()` and `getProgress()`. The `onProgress` hook fires only when the saved text changes. `GuideState` gained `resetStars()`, `restoreStars()` and `bestByLevel()`.

### F. Progress (`src/state/progress.ts`, pure)

```ts
type Progress = { highestLevel: number; stars: ReadonlyMap<number, StarResult> };
openStorage(host): StorageLike | null      // guards the localStorage read itself (handover 20)
loadProgress(storage, levelCount): Progress | null
saveProgress(storage, progress): void
parseProgress(raw, levelCount): Progress | null
serializeProgress(progress): string        // {"v":1,"highestLevel":n,"stars":{...}}
```

Every field is validated on load. Bad data, a missing key, a throwing storage or a throwing `localStorage` getter give `null`. `saveProgress` never throws and removes the key for empty Progress. `main.ts` passes `null` as the storage for a Debug_URL (`hasDebugParams`).

### G. Cards and wiring

- `src/ui/cards/endCard.ts`: one Play again button; the Stars block shows the total out of 24.
- `src/ui/cards/titleCard.ts`: the Free play link; `setProgress(n)` switches Start to Continue (Level N) and shows Start over for n above 1. The card is created on every load, so Menu can show it again.
- `src/ui/cards/confirmCard.ts`: Stay and Main menu, Escape closes, Tab cycles, the desk is inert while open, focus returns to the Menu button.
- `src/ui/ledger/Ledger.ts`: the Menu button after Restart; an inert desk ignores room clicks and drags from the Hotel.
- `src/evaluator/graph.ts` (handover 20): `analyseGraph` keeps its depth-first walk for the order, and marks a Cell as a member when a breadth-first walk from its dependencies reaches it again. The back-edge rule missed C1 in A1 `=SUM(B1:C1)`, B1 `=A1`, C1 `=B1`, because the walk had already finished B1.
- `src/state/solvedFlow.ts` (handover 20): `runSolvedFlow` makes the desk inert at the solve, waits for the Guests to settle, plays the chord, runs the celebration and then `completeLevel`; if no card follows, it frees the desk.

## Correctness Properties

These are numbered within this spec ("Feature: rounds") in the test files.

### Property 1: The Chain counts each hop only through the room before it

*For any* texts in B1 and C1, the second goal is met only while C1 references B1 directly, and the porter stands in C1 exactly when both hops are met, in B1 when only the first is, and at home otherwise.

**Validates: Requirements 2.2, 2.3, 2.4**

### Property 2: The Tower goals are met exactly when the SUM totals are 8 and 12

*For any* one-direction range in the grid, B2 `=SUM(range)` meets the first goal exactly when it totals 8, and with the tower in B2, C3 `=SUM(range)` meets the second goal exactly when it totals 12. A range that includes its own cell is a cycle and meets nothing.

**Validates: Requirements 3.2, 3.3**

### Property 3: The Séance is solved exactly when the loop is gone and B2 totals 13

*For any* plain number or empty text in B1, B2 `=SUM` over row 1 solves the level exactly when the total is 13; while B1 still sums its own row, nothing in B2 solves it; and at least two different B2 formulas solve it.

**Validates: Requirements 4.2, 4.3**

### Property 4: Every Level moment stays in bounds and is over before two seconds

*For any* time, every moment pose (the bow lean, the shadow peek, the bat orbit) stays in range, and from `MOMENT_SECONDS` (1.8 s) on nothing moves: no lean, no shadow and no bats.

**Validates: Requirement 6.5**

### Property 5: Every Cell that can reach itself is a loop member, and no other Cell is

*For any* Grid of references and SUM ranges, `cycleMembers` is exactly the set of Cells that reach themselves, as found by a separate transitive closure; it is listed in Grid order, and every member is 0 with a cycle diagnostic.

**Validates: Requirements 9.1, 9.2**

## Error Handling

- An invalid `moment` rejects the level with a red-ink stamp naming the field.
- Storage errors never reach the player; the game runs with Progress in memory.
- `goToMenu`, `startAt`, `startOver` and `playAgain` return `{ ok: false }` in the wrong phase and change nothing.

## Testing Strategy

- Unit: `tests/unit/level/level3.test.ts`, `level6.test.ts`, `level7.test.ts`, `tests/unit/state/eightLevels.test.ts`, `menuProgress.test.ts`, `progress.test.ts`, `blockedStorage.test.ts`, `tests/unit/ui/cards/menuConfirm.test.ts`, `tests/unit/ui/hotel/moments.test.ts`, moment cases in `validate.test.ts`, menu cases in `flow.test.ts`.
- Behaviour with the real Hotel (WebGL, canvas and the frame clock faked): `tests/unit/ui/hotel/levelFlow.test.ts` (the Level 8 End_Card survives an edit during the Finale; Restart before the card shows no card).
- Property: `chain-hop-by-hop`, `tower-totals`, `seance-answers`, `level-moments`, `loop-members-reach-themselves`; the stored-solution property covers the new files through its glob.
- Browser: Levels 1 to 8 played with the mouse only; the Menu, Stay, Main menu, Continue, Start over and Free play paths.
