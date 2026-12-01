---
inclusion: always
---

# Product: Cell 13, The Hotel That Calculates

## Pitch

A haunted hotel is run by its ledger: every formula you write builds the hotel, and every spreadsheet error becomes a haunting you can use.

Kiroween 2026 entry, Frankenstein category. Three stitched technologies: spreadsheet language, living architecture (Three.js diorama), generative sound (WebAudio).

## Who it is for

- Primary: people learning spreadsheets and the people who teach them. The game makes references, SUM, IF, dependency order and error types visible. Levels are plain JSON so a teacher can write one.
- Secondary: puzzle players who like rule-bending games.

## How it plays

- The Player clicks a Cell in the paper Ledger (left 30%), types a number or formula, and presses Enter. The Hotel (right 70%) changes at once.
- Mouse and keyboard only. No camera control, no gestures.
- No menu, no title screen, no modal dialogs. The Game opens on Level 1 with Cell B2 selected, the Night Auditor's first note showing and the "CELL 13" roof Sign visible. The Sign is the only title.
- Something moves in the Hotel within 5 seconds of load.
- The Night Auditor, a dry, tired ghost accountant, writes red-ink margin notes. Every note ends with the next thing to try (see `auditor-voice.md`).

## Design principle

Dread, then relief. Darkness is the default, light is the Player's power, things move at the edge of vision, and every scare is followed at once by a clear next step.

## Hard rules

- Static site only: no backend, no accounts, no API keys, no runtime AI calls.
- Formulas are never evaluated with `eval`, `Function` or any dynamic code execution.
- Guests, traits and routes come from Level JSON. No random value chooses a gameplay outcome.
- Colour is never the only signal: every state also has a shape, text or sound cue.
- Stop and ask before adding any dependency beyond Vite, TypeScript, Vitest, fast-check and Three.js.
- Unit tests and property tests are required, never optional.
- Every prompt, decision, bug caught and surprise is logged truthfully with a date in `docs/kiro-development.md`.

## Roadmap (one spec per feature)

- Spec 1, Living cells (current): repo setup, evaluator (integers 0 to 999 and direct references like `=A1`), Level 1 "Lights On", Level 2 "The Corridor", Night Auditor notes, procedural sound, accessibility, one finished-looking room.
- Spec 2, Errors as architecture: `#REF!` bricks a door (Level 4), a circular reference loops a corridor and traps a poltergeist (Level 5).
- Spec 3, Guest puzzles: SUM (Level 3, The Long Table), IF (Level 6, Checkout), undo, save and resume, dawn ending, invoice card.
- Spec 4, Finished hotel: full mood pass, `#DIV/0!` pit, `#VALUE!` furniture on the ceiling, sandbox, performance.

Do not build features from a later spec while working on an earlier one.

## Source of truth

`handovers/06` wins over `handovers/05`, which wins over `handovers/04`, which wins over `handovers/02`. The active spec in `.kiro/specs/` wins over all handovers for its own scope.
