---
inclusion: always
---

# Product: Cell 13, The Hotel That Calculates

## Pitch

A haunted hotel is run by its ledger: every formula you write builds the hotel, and every spreadsheet error becomes a haunting you can use. The hotel is a friendly, colourful dollhouse and the ghosts are cute, until a formula loops back on itself and the hotel shows its other face.

Kiroween 2026 entry, Frankenstein category. Three stitched technologies: spreadsheet language, living architecture (Three.js dollhouse), generative sound (WebAudio).

## Who it is for

- Primary: people learning spreadsheets and the people who teach them. The game makes references, SUM, dependency order and error types visible. Levels are plain JSON so a teacher can write one.
- Secondary: puzzle players who like rule-bending games, and anyone who likes a cosy Halloween picture book with a proper fright in it.

## Mood

Cosy-spooky cartoon with a scary-fun contrast. The calm state is playful, colourful, cute and bouncy, like a children's Halloween picture book: no dread, no near-black scenes, no drone. The haunted state is the fright: when a formula loops back on itself, the hotel goes dark red, red eyes open in the windows, a huge shadow of the Night Auditor rises behind the roof and lightning flashes. It is short, always fixable, and ends the moment the loop is gone. Never gory, no jump scares, no harsh sound. The Night Auditor stays dry and tired, a friendly ghost accountant, even as his shadow looms.

## How it plays

- The Game opens on a title card: "Cell 13", one line ("Write formulas. Build a haunted hotel."), three small captioned pictures and a Start button. Start also unlocks sound. The card is an inline card, not a modal dialog, and the hotel animates behind it.
- Then the Player is in Level 1 with its target cell selected, the cursor already in the formula bar and the Night Auditor's first note showing. The "CELL 13" roof Sign is the only title in the playing view.
- A goal bar above the ledger shows "Level N of 5 — Name" and a checklist of the level's goals in plain words with tick boxes. The target cell pulses until the Player types in it. A ghost's speech bubble says what it wants, never the formula. Hint and Restart buttons are always there; the exact formula appears only after Hint, and only in Levels 1 to 3.
- The Player clicks a Cell in the paper Ledger (left 30%), types a number or formula into a real text box in the formula bar, and presses Enter. The Dollhouse Hotel (right 70%) answers at once with a bounce, a pop, sparkles, a ribbon of light or a cheer.
- Five levels: 1 "Lights On" (a number lights a room), 2 "The Corridor" (a reference), 3 "The Long Table" (`SUM` over a range), 4 "The Loop" (opens haunted; break the circular reference with a plain number), 5 "Cell 13" (make C3 equal exactly 13 with a formula; several answers work).
- Solving a level bursts confetti and bats, plays a short fanfare, and slides in a "Level complete" card with a "Next room" button. Nothing advances by itself.
- Solving Level 5 unfolds a hidden thirteenth room on the roof, all ghosts fly up to it, the Auditor's shadow tips his hat, and an end card says "Cell 13 is open. You built the hotel." and opens a free-play sandbox on the full grid.
- Mouse and keyboard only. No camera control, no gestures. (An on-screen keyboard on a touch device can type into the formula bar.)
- Something moves in the Hotel within 2 seconds of load. In the calm state, far lightning and a bat across the moon come every 20 to 40 seconds.
- The Night Auditor writes short red-ink margin notes (at most 120 characters). Every note ends with the next thing to try (see `auditor-voice.md`). While the hotel is haunted his note turns alarm red.

## Design principle

A calm hotel, a scare you can fix, and a clear next step. Light and colour are the default, every action answers back, and the Player always knows what to do next. The ghosts say what they want, not how to get it.

## Hard rules

- Static site only: no backend, no accounts, no API keys, no runtime AI calls.
- Formulas are never evaluated with `eval`, `Function` or any dynamic code execution.
- Guests, traits, loops and routes come from Level JSON and the evaluator. No random value chooses a gameplay outcome. Cosmetic particles and timing may use randomness.
- Colour is never the only signal: every state also has a shape, text or sound cue.
- No modal dialog windows. The title, level-complete and end cards are inline cards.
- In the calm state: no near-black large areas, no film grain, no scary silhouettes, no sustained drone or hum, no harsh sound. The haunted state may use a deep red-black sky and a shadow figure (and nothing else dark), with no gore, no jump scares, no flash faster than three per second, every flash a smooth swell, and reduced-motion end states with no shake or flashes.
- Music peaks stay under 0.1 gain, effect sounds under 0.12, and every sound ends or loops cleanly.
- All pictures, textures, models, music and sounds are drawn or synthesised in code. No image, model or audio files.
- Stop and ask before adding any dependency beyond Vite, TypeScript, Vitest, fast-check and Three.js.
- Unit tests and property tests are required, never optional.
- Every prompt, decision, bug caught and surprise is logged truthfully with a date in `docs/kiro-development.md`.

## Roadmap (one spec per feature)

- Spec 1, Living cells (done): repo setup, evaluator (integers 0 to 999 and direct references like `=A1`), Level 1 "Lights On", Level 2 "The Corridor", Night Auditor notes, procedural sound, accessibility.
- Spec 2, Charm (done): the cosy-spooky dollhouse look (palette, toon shading, cute ghosts, juice), music and sound effects, the title card, goal bar, formula bar, hint and restart, level-complete and end cards with a sandbox, and Level 3 "The Long Table" with `SUM` over a row or column range.
- Spec 3, Haunting (current): circular references haunt the hotel (red sky, red eyes, the Auditor's shadow, lightning, frightened ghosts, thunder and a slower waltz), Level 4 "The Loop", Level 5 "Cell 13" with the hidden thirteenth room and the ending, ghosts and notes that no longer give the answer, and a moodier calm state (far lightning, a bat across the moon, sleepy eyes, ground fog).
- Spec 4, More errors and guest puzzles: `#REF!` bricks a door, `IF` (Checkout), undo, save and resume, invoice card.
- Spec 5, Finished hotel: full mood pass, `#DIV/0!` pit, `#VALUE!` furniture on the ceiling, richer sandbox, performance.

Do not build features from a later spec while working on an earlier one.

## Source of truth

`handovers/12` (the Haunting brief, kept local and not committed) wins over `handovers/09`, which wins over `handovers/06`, `05`, `04` and `02`, for the Haunting spec's haunted state, Levels 4 and 5, hint rules and calm-state mood. `handovers/09` still wins for Charm's look, sound, onboarding and Level 3. The active spec in `.kiro/specs/` wins over all handovers for its own scope. Where the older handovers describe a dark, dread-first mood, the Cosy-spooky direction with its haunted-state contrast in `visual-design.md` wins.
