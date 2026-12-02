---
inclusion: always
---

# Product: Cell 13, The Hotel That Calculates

## Pitch

A haunted hotel is run by its ledger: every formula you write builds the hotel, and every spreadsheet error becomes a haunting you can use. The hotel is a friendly, colourful dollhouse and the ghosts are cute.

Kiroween 2026 entry, Frankenstein category. Three stitched technologies: spreadsheet language, living architecture (Three.js dollhouse), generative sound (WebAudio).

## Who it is for

- Primary: people learning spreadsheets and the people who teach them. The game makes references, SUM, IF, dependency order and error types visible. Levels are plain JSON so a teacher can write one.
- Secondary: puzzle players who like rule-bending games, and anyone who likes a cosy Halloween picture book.

## Mood

Cosy-spooky cartoon: playful, colourful, cute, bouncy. Like a children's Halloween picture book. Never gory, never dark and muddy, never scary. No dread, no near-black scenes, no drone. The Night Auditor stays dry and tired, but he is a friendly ghost accountant, not a threat.

## How it plays

- The Game opens on a title card: "Cell 13", one line ("Write formulas. Build a haunted hotel."), three small captioned pictures and a Start button. Start also unlocks sound. The card is an inline card, not a modal dialog, and the hotel animates behind it.
- Then the Player is in Level 1 with Cell B2 selected and the Night Auditor's first note showing. The "CELL 13" roof Sign is the only title in the playing view.
- A goal bar above the ledger shows "Level N of M — Name" and a checklist of the level's goals in plain words with tick boxes. The target cell pulses until the Player types in it. A ghost's speech bubble says what it wants. Hint and Restart buttons are always there.
- The Player clicks a Cell in the paper Ledger (left 30%), types a number or formula into a real text box in the formula bar, and presses Enter. The Dollhouse Hotel (right 70%) answers at once with a bounce, a pop, sparkles, a ribbon of light or a cheer.
- Solving a level bursts confetti and bats, plays a short fanfare, and slides in a "Level complete" card with a "Next room" button. Nothing advances by itself.
- After the last level an end card says "You built the hotel" and opens a free-play sandbox on the full grid.
- Mouse and keyboard only. No camera control, no gestures. (An on-screen keyboard on a touch device can type into the formula bar.)
- Something moves in the Hotel within 2 seconds of load.
- The Night Auditor writes short red-ink margin notes (at most 120 characters). Every note ends with the next thing to try (see `auditor-voice.md`).

## Design principle

A happy answer and a clear next step. Light and colour are the default, every action answers back, and the Player always knows what to do next.

## Hard rules

- Static site only: no backend, no accounts, no API keys, no runtime AI calls.
- Formulas are never evaluated with `eval`, `Function` or any dynamic code execution.
- Guests, traits and routes come from Level JSON. No random value chooses a gameplay outcome. Cosmetic particles and timing may use randomness.
- Colour is never the only signal: every state also has a shape, text or sound cue.
- No modal dialog windows. The title, level-complete and end cards are inline cards.
- No near-black large areas, no film grain, no scary silhouettes, no sustained drone or hum, no harsh sound. Music peaks stay under 0.1 gain and every sound ends or loops cleanly.
- All pictures, textures, models, music and sounds are drawn or synthesised in code. No image, model or audio files.
- Stop and ask before adding any dependency beyond Vite, TypeScript, Vitest, fast-check and Three.js.
- Unit tests and property tests are required, never optional.
- Every prompt, decision, bug caught and surprise is logged truthfully with a date in `docs/kiro-development.md`.

## Roadmap (one spec per feature)

- Spec 1, Living cells (done): repo setup, evaluator (integers 0 to 999 and direct references like `=A1`), Level 1 "Lights On", Level 2 "The Corridor", Night Auditor notes, procedural sound, accessibility.
- Spec 2, Charm (current): the cosy-spooky dollhouse look (palette, toon shading, cute ghosts, juice), music and sound effects, the title card, goal bar, formula bar, hint and restart, level-complete and end cards with a sandbox, and Level 3 "The Long Table" with `SUM` over a row or column range.
- Spec 3, Errors as architecture: `#REF!` bricks a door (Level 4), a circular reference loops a corridor and traps a poltergeist (Level 5), all in the same friendly style.
- Spec 4, Guest puzzles: IF (Level 6, Checkout), undo, save and resume, dawn ending, invoice card.
- Spec 5, Finished hotel: full mood pass, `#DIV/0!` pit, `#VALUE!` furniture on the ceiling, richer sandbox, performance.

Do not build features from a later spec while working on an earlier one.

## Source of truth

`handovers/09` (the Charm brief, kept local and not committed) wins over `handovers/06`, which wins over `handovers/05`, which wins over `handovers/04`, which wins over `handovers/02`, but only for the Charm spec's mood, look, sound, onboarding and Level 3. The active spec in `.kiro/specs/` wins over all handovers for its own scope. Where the older handovers describe a dark, dread-first mood, the Cosy-spooky direction in `visual-design.md` wins.
