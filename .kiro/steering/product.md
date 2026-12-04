---
inclusion: always
---

# Product: Cell 13, The Hotel That Calculates

## Pitch

A haunted hotel is run from its reception desk: every formula you write builds the hotel, and every spreadsheet error becomes a haunting you can use. The hotel is a crooked Victorian mansion at night with warm rooms and cute ghosts, until a formula loops back on itself and the hotel shows its other face.

Kiroween 2026 entry, Frankenstein category. Three stitched technologies: spreadsheet language, living architecture (a Three.js mansion), generative sound (WebAudio).

## Who it is for

- Primary: people learning spreadsheets and the people who teach them. The game makes references, SUM, dependency order and error types visible. Levels are plain JSON so a teacher can write one.
- Secondary: puzzle players who like rule-bending games, and anyone who likes a cosy Halloween picture book with a proper fright in it.

## Mood

Cosy-spooky cartoon with a scary-fun contrast. The calm state is playful, colourful, cute and bouncy, like a children's Halloween picture book: no dread, no near-black scenes, no drone. The haunted state is the fright: when a formula loops back on itself, the hotel goes dark red, red eyes open in the windows, a huge shadow of the Night Auditor rises behind the roof and lightning flashes. It is short, always fixable, and ends the moment the loop is gone. Never gory, no jump scares, no harsh sound. The Night Auditor stays dry and tired, a friendly ghost accountant, even as his shadow looms.

## How it plays

- The Game opens on a title card over the title backdrop (the concept art): "Cell 13", one line ("Write formulas. Build a haunted hotel."), three small captioned pictures ("Click a room", "Press the brass keys", "Watch the hotel") and a Start button. Start also unlocks sound. A small **Free play** link under Start opens the sandbox. With saved progress past Level 1 the main button reads **Continue (Level N)** and a smaller **Start over** shows. The card is an inline card, not a modal dialog.
- Level 1 is guided by a tutorial (once per page load) with a Skip link. The "CELL 13" roof Sign is the only title in the playing view.
- The left side of the screen is the reception desk: a rack of brass room keys (one key per cell), a formula bar and brass Formula_Buttons. The right side is the Hotel. A goal bar above the key rack shows "Level N of 8" with the level name and a checklist of the level's goals in plain words with tick boxes. One instruction line always says the next thing to do. A ghost's speech bubble says what it wants, never the formula. Hint, Restart and Menu buttons are always there.
- The Player clicks a room in the Hotel or a key at the desk, builds the value with the Formula_Buttons or types it into the formula bar (clicking a room types its address, dragging types a range), and presses Enter. The Hotel answers at once with a bounce, a pop, sparkles, a ribbon of light or a cheer, and shows a faint preview while the Player types.
- Eight levels, in this order: 1 "Lights On" (a number lights a room), 2 "The Corridor" (a reference), 3 "The Chain" (two references in a row), 4 "The Long Table" (`SUM` over a range), 5 "The Loop" (opens haunted; break the circular reference), 6 "The Tower" (a `SUM` down a column, then a sum of sums), 7 "The Séance" (opens haunted; a `SUM` that counts its own room), 8 "Cell 13" (make C3 equal exactly 13 with a formula; several answers work).
- Hints: Levels 1 to 4 show the exact formula on the first Hint press. Levels 6 to 8 nudge first and show an answer on the second press. Level 5 only nudges.
- Solving a level bursts confetti and bats, plays a short fanfare and slides in a "Level complete" card with up to three Stars and a "Next room" button. Levels 3, 6 and 7 play a short moment of their own first. Nothing advances by itself.
- Solving Level 8 unfolds a hidden thirteenth room on the roof, all ghosts fly up to it, the Auditor's shadow tips his hat, and the end card says "Cell 13 is open. You built the hotel." with the Star total out of 24 and a **Play again** button that goes back to Level 1 with the Stars reset.
- The Menu button asks "Leave this room and go back to the main menu?" with Stay and Main menu. Stars and the highest level reached are saved in `localStorage`; the cells of an unfinished level are not.
- Mouse and keyboard only. No camera control, no gestures. (An on-screen keyboard on a touch device can type into the formula bar.)
- Something moves in the Hotel within 2 seconds of load. In the calm state, far lightning and a bat across the moon come every 20 to 40 seconds.
- The Night Auditor's voice (see `auditor-voice.md`) lives in the level notes and the instruction line. Every note ends with the next thing to try. While the hotel is haunted the line turns alarm red.

## Design principle

A calm hotel, a scare you can fix, and a clear next step. Light and colour are the default, every action answers back, and the Player always knows what to do next. The ghosts say what they want, not how to get it.

## Hard rules

- Static site only: no backend, no accounts, no API keys, no runtime AI calls.
- Formulas are never evaluated with `eval`, `Function` or any dynamic code execution.
- Guests, traits, loops and routes come from Level JSON and the evaluator. No random value chooses a gameplay outcome. Cosmetic particles and timing may use randomness.
- Colour is never the only signal: every state also has a shape, text or sound cue.
- No modal dialog windows. The title, level-complete, end and Menu confirm cards are inline cards.
- In the calm state: no near-black large areas, no film grain, no scary silhouettes, no sustained drone or hum, no harsh sound. The haunted state may use a deep red-black sky and a shadow figure (and nothing else dark), with no gore, no jump scares, no flash faster than three per second, every flash a smooth swell, and reduced-motion end states with no shake or flashes.
- Music peaks stay under 0.1 gain, effect sounds under 0.12, and every sound ends or loops cleanly.
- Music and sounds are synthesised in code; no audio files. Pictures and textures are drawn in code, with two credited exceptions that ship: the CC0 KayKit Furniture Bits and Halloween Bits models under `public/models/`, and the title backdrop `public/concept-art.jpg` (AI-generated concept art made by the author). Fonts are self-hosted OFL files.
- Stop and ask before adding any dependency beyond Vite, TypeScript, Vitest, fast-check and Three.js.
- Unit tests and property tests are required, never optional.
- Every prompt, decision, bug caught and surprise is logged truthfully with a date in `docs/kiro-development.md`.

## Specs (all done)

Each spec lives in `.kiro/specs/<name>/` with `requirements.md`, `design.md` and `tasks.md`.

- living-cells: repo setup, evaluator (integers 0 to 999 and direct references like `=A1`), Levels 1 and 2, Night Auditor notes, procedural sound, accessibility.
- charm: the cartoon look, music and sound effects, the title card, goal bar, formula bar, hint and restart, level-complete and end cards, and `SUM` over a row or column range with the Long Table level.
- haunting: circular references haunt the hotel (red sky, red eyes, the Auditor's shadow, lightning, frightened ghosts, thunder and a slower waltz), the Loop level, the Cell 13 level with the thirteenth room and the ending, and the calm-state mood.
- mansion: the Victorian mansion repaint with CC0 models, the reception desk, clicking rooms to build formulas, Formula_Buttons, the instruction line and preview, the Level 1 tutorial, gentle failure, the hint ladder, Stars and the title backdrop.
- more-rounds: Levels 3, 6 and 7 (eight levels in all), the Play again ending, level moments, the Menu button with its confirm card, saved progress with Continue and Start over, and the Free play link. Written after the build to document two brief-driven passes.

Later ideas, not planned in any spec: `#REF!` bricks a door, `IF`, undo, `#DIV/0!` and `#VALUE!` hauntings.

## Source of truth

The briefs in `handovers/` are kept local and not committed. For each spec, its folder in `.kiro/specs/` wins over the briefs for its own scope, and a later brief wins over an earlier one. This file and `visual-design.md` describe the game as shipped.
