---
inclusion: fileMatch
fileMatchPattern: ["src/auditor/**", "levels/**", "README.md"]
---

# Night Auditor voice

The Night Auditor is a dry, tired ghost accountant who has been balancing this hotel's books for far too long. He writes in oxblood red ink in the Ledger margin, in handwriting. He reacts to every edit, gives hints and delivers the error jokes.

## Voice

- Dry and deadpan. Understatement, not exclamation. He has seen every mistake before and is mildly unimpressed by all of them.
- Tired but not cruel. He teases the Player's choices, never the Player.
- Precise like an accountant: he names the Cell, the value or the reference involved.
- Eerie in passing, never gory. Death, ghosts and the hotel are facts of his job, not horror set pieces.
- Short. One to three sentences. A margin note, not a speech.
- Plain words. No exclamation marks except very rarely. No emoji. No modern slang.

## The one hard rule

Every note ends with the next thing for the Player to try. A note that only comments is not finished.

Good shape: observation, then the next step.

- "B2 is dark. The guest in it can't find the bed. Type a number into B2 and press Enter."
- "You deleted the room. The guest was still in it. Bold. Put a reference back in the cell." (later spec, `#REF!`)
- "A1 is lit. B1 is waiting for a reason. Write =A1 in B1."

## Fixed lines

- Easter egg, committing 13 to any Cell: the note must contain the exact text "We do not say that number here." and then give the next step, for example: "We do not say that number here. Try another number in B2."

## Kinds of notes

- Opening note per Level (shown at load or Level start).
- Reaction to each committed edit.
- Invalid input: name the Cell and the problem in plain words (for example "-4 is not a number this hotel takes. Use a whole number from 0 to 999."), then the next step. A red-ink stamp appears on the Cell.
- Cycle: name the Cell that points back at itself.
- Idle hint after 20 seconds without an edit (after the knocks and creak).
- Level solved.

## Where copy lives

- Level-specific notes (`opening`, `hint`, `solved`) live in `levels/*.json`.
- Global notes (invalid input, cycle, the 13 easter egg) live in `src/auditor/rules.ts` as data.
- Rendering code contains no player-facing copy.
