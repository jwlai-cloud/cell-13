# Requirements Document

## Introduction

Spec 2, "Charm", of Cell 13: The Hotel That Calculates. Player feedback on the Spec 1 build was: ugly, dark, muddy, no music, no mood, and "I don't know how to play". This spec fixes that. It changes the target mood from dread to **cosy-spooky cartoon**: a friendly haunted dollhouse, like a children's Halloween picture book. Cute, colourful, bouncy. Never gory, never dark and muddy.

The spec covers five areas: a title card, a goal bar and other onboarding cues, a real text input; a big bright dollhouse hotel with a toon look and cute ghosts; "juice" (every action answers back); background music and sound effects made in WebAudio; and one new level, Level 3 "The Long Table", which adds the `SUM` range formula. All game logic, tests and the one-way data flow from Spec 1 stay. No other formula feature is added.

Source material: the local brief `handovers/09-Spec-2-Charm-Brief.md` (not committed to the Repository). This spec is self-contained; every section of the brief is covered here. Where the brief and the Spec 1 steering docs disagree, this spec and the updated `product.md` and `visual-design.md` win.

Design principle for this spec: **a clear next step and a happy answer for every action.** Light, colour and a friendly surprise are the default. Nothing is dark, muddy, harsh or droning.

Out of scope: Levels 4 to 6, error architecture (`#REF!`, loops, pits), `IF`, undo, save and resume, the dawn ending and invoice card, new dependencies, downloaded models, images or audio files.

## Glossary

Terms defined in Spec 1 (Game, Ledger, Hotel, Cell, Grid, Evaluator, Evaluation_Result, Level, Level_Schema, Stored_Solution, Room, Guest, Corridor, Sign, Night_Auditor, Auditor_Note, Live_Region, Audio_Engine, Pentatonic_Scale, Browser_Checker, Dev_Log, Pages_Site, Player, Developer, Steering_Docs) keep their meaning. Changes and additions:

- **Dollhouse**: The Hotel drawn as a front-on cutaway house that always shows every Slot of the Level's Grid.
- **Slot**: One rectangular space in the Dollhouse for one Grid Cell, found by the Cell's column (letter) and floor (row number). A Slot holds a Room or is an Empty_Slot.
- **Empty_Slot**: A Slot whose Cell has no Room in the Level. It is furnished and unlit.
- **Axis_Labels**: Column letters along the bottom of the Dollhouse and floor numbers up its side.
- **Palette**: The fixed set of colours in `visual-design.md` and `src/ui/hotel/palette.ts`.
- **Toon_Look**: Flat or banded shading (`MeshToonMaterial` or flat colour), soft rounded shapes and a dark outline on the building and Guests.
- **Outline**: A dark aubergine edge drawn around the building and Guests (inverted hull or edge lines).
- **Prop**: A chunky furniture piece in a Room: bed, armchair, lamp, piano, bathtub, bookshelf, or table with candles.
- **Wallpaper**: The colour of a Room's back wall.
- **Roof_Dressing**: Crooked chimney, circling bats, the glowing Sign and twinkling Light_String.
- **Light_String**: A string of small bulbs on the facade that twinkle.
- **Cute_Ghost**: The Guest design: round sheet body, big blinking eyes, small smile, blush, floaty bob, large Trait.
- **Trait**: The Guest's one visible item: hat, suitcase or monocle.
- **Juice**: A short animated and audible answer to a Player action.
- **Sparkles**: A short burst of small star particles.
- **Confetti**: A burst of coloured paper particles.
- **Ribbon**: A glowing band of light that draws itself along a Corridor from the source Room to the target Room. It replaces the Corridor look of Spec 1 and still comes from a dependency edge.
- **Glide**: A Guest's travel along a Ribbon.
- **Speech_Bubble**: A bubble over a Guest stating what that Guest wants, for example "I can't see! Put a number in B2".
- **Wish**: The text of a Speech_Bubble, stored in the Level file.
- **Title_Card**: The card shown on load with the game name, one line, three captioned pictures and a Start button.
- **Start_Button**: The button on the Title_Card.
- **Goal_Bar**: The strip above the Ledger showing the level number and name and the Goal_Checklist.
- **Goal_Item**: One line of the Goal_Checklist with a tick box. It corresponds to one Level objective.
- **Goal_Checklist**: The list of Goal_Items.
- **Goal_Label**: The plain-words text of a Goal_Item, stored in the Level file.
- **Target_Cell**: The Cell the Player should type in next. It pulses until the Player types in it.
- **Formula_Bar**: A row above the grid showing the selected Cell's name and its text, holding a real text input.
- **Hint_Button**: A Ledger button that shows the Level's hint at once.
- **Restart_Button**: A Ledger button that resets the current Level's Cells to their initial text.
- **Complete_Card**: The card that slides in when a Level is solved, with a "Level complete" heading and a "Next room" button.
- **Next_Room_Button**: The button on the Complete_Card. Pressing Enter does the same.
- **End_Card**: The card shown after the last Level, with the text "You built the hotel" and a button to enter the Sandbox.
- **Sandbox**: A free-play Level on the full 6 by 6 Grid with no objectives.
- **Phase**: The Game's top-level state: `title`, `playing`, `complete`, `end` or `sandbox`.
- **Music_Engine**: The part of the Audio_Engine that plays the background tune.
- **Waltz**: The looping background tune: a slow music-box waltz in a minor key, 8 to 16 bars long.
- **Music_Layer**: One soft part (a bass note or a bell) that a lit Room adds to the Waltz.
- **Music_Scheduler**: The look-ahead scheduler that creates the Waltz's notes shortly before they play and removes them when they end.
- **Effect_Sound**: A short sound for one event: pop, whoosh, sparkle, bonk, fanfare or nudge.
- **Music_Button**: The visible on/off control for the Waltz.
- **Volume_Slider**: The visible control for overall volume.
- **SUM**: The formula `=SUM(<range>)`.
- **Range**: Two Cell addresses joined by `:` that lie in one row or one column, for example `A1:C1`.
- **Seat**: One place at the dining table, one per Cell in the SUM Range.
- **Dining_Room**: The Level 3 Room whose Cell holds the SUM.
- **Cosy_Spooky_Direction**: The visual and audio direction in `visual-design.md` after this spec.

## Requirements

### Requirement 1: Continuity, Scope and Repository Rules

**User Story:** As a developer, I want Spec 1's logic, tests and data flow kept intact, so that the charm work cannot break the game.

#### Acceptance Criteria

1. WHEN `npm test` runs after any task in this spec, THE Repository SHALL pass every Spec 1 test that this spec does not intentionally change.
2. WHERE a task intentionally changes a Spec 1 behaviour (the Ledger edit path, the Corridor look, the Lightning part, the grain pass, the idle-hint sounds), THE Developer SHALL update the affected test in the same task and say so in the Dev_Log.
3. THE Game SHALL keep the one-way data flow `Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`.
4. THE Hotel SHALL read only `SceneState` and static Level geometry, and SHALL NOT parse or compute formulas.
5. THE Game SHALL add no runtime or development dependency beyond Vite, TypeScript, Three.js, Vitest, fast-check and their type packages.
6. THE Game SHALL load no image, model or audio file; every picture, texture and sound SHALL be drawn or synthesised in code.
7. THE Game SHALL remain a static site with no backend, no accounts, no API keys and no runtime AI calls.
8. THE Game SHALL use no `Math.random` to choose a gameplay outcome; cosmetic particles and timing MAY use randomness.
9. WHEN a task in this spec is completed, THE Developer SHALL commit the changes for that task to the Repository.
10. THE Developer SHALL leave the three levels and the Sandbox playable and the Game shippable after the last task of each of the six task sections.
11. THE Developer SHALL NOT commit `handovers/09-Spec-2-Charm-Brief.md`.
12. THE Developer SHALL NOT start Levels 4 to 6, error architecture, `IF`, undo, save and resume or the dawn ending in this spec.

### Requirement 2: Title Card and Start

**User Story:** As a new player, I want a short welcome that tells me what the game is and how to play, so that I know what to do before I touch anything.

#### Acceptance Criteria

1. WHEN the Game loads with the debug parameter `title` absent or set to `1`, THE Game SHALL show the Title_Card and SHALL set the Phase to `title`.
2. THE Title_Card SHALL show the game name "Cell 13", the line "Write formulas. Build a haunted hotel.", three small pictures with the captions "1. Click a cell.", "2. Type a number or a formula." and "3. Press Enter and watch the hotel.", and a Start_Button.
3. THE Title_Card pictures SHALL be drawn in code (inline SVG or canvas) and SHALL NOT load an image file.
4. WHILE the Phase is `title`, THE Game SHALL keep the Ledger and the Hotel from taking Player input, and THE Hotel SHALL keep animating behind the Title_Card.
5. WHEN the Player activates the Start_Button by click, Enter or Space, THE Game SHALL hide the Title_Card, set the Phase to `playing`, select Cell B2 and focus the Formula_Bar.
6. WHEN the Player activates the Start_Button, THE Audio_Engine SHALL start from that gesture.
7. THE Title_Card SHALL move keyboard focus to the Start_Button when it appears.
8. WHEN the debug parameter `title` is `0`, THE Game SHALL skip the Title_Card and start with the Phase set to `playing`.
9. THE Title_Card SHALL be an inline card with an accessible name, and SHALL NOT be a modal dialog window.
10. THE Title_Card text SHALL be at least 16 pixels tall at 1280 by 720, and the Start_Button SHALL be at least 44 by 44 pixels.
11. THE Title_Card copy SHALL live in a data module, not in rendering code.

### Requirement 3: Goal Bar and Checklist

**User Story:** As a player, I want to see the level name and a checklist of what to achieve, so that I always know when I am done.

#### Acceptance Criteria

1. WHILE a numbered Level is active, THE Goal_Bar SHALL show the text "Level N of M — Name", where N is the Level's 1-based number, M is the number of numbered Levels and Name is the Level's `name`.
2. THE Goal_Bar SHALL show one Goal_Item per Level objective, in objective order, each with a tick box and plain words.
3. WHERE an objective has a `label` in the Level file, THE Goal_Item SHALL show that label; OTHERWISE THE Goal_Item SHALL show a default sentence for the objective kind from a data module.
4. THE Goal_Item state SHALL come from the objective checker's result for the current Evaluation_Result, so a Goal_Item is ticked exactly when its objective is met.
5. WHEN a Goal_Item changes from unmet to met, THE Goal_Bar SHALL tick its box with a small animation of at most 0.5 seconds, and THE Live_Region SHALL announce the label followed by "done".
6. WHEN a Goal_Item changes from met to unmet, THE Goal_Bar SHALL untick it without animation.
7. THE tick SHALL be shown as a glyph (a checked box mark), not by colour alone.
8. THE Goal_Bar SHALL be at least 44 pixels tall and its text at least 16 pixels tall at 1280 by 720, and SHALL fit inside the Ledger's 384-pixel width without clipping.
9. WHILE the Phase is `sandbox`, THE Goal_Bar SHALL show "Free play" and no Goal_Items.
10. WHEN all Goal_Items are ticked, THE Goal_Bar SHALL report the Level as complete to the Game flow exactly once for that Level.
11. THE objective-to-checklist logic SHALL be a pure function that reads the Level and the objective report and no rendering state.

### Requirement 4: Guidance Cues

**User Story:** As a player, I want clear pointers to the next thing to do, so that I am never stuck.

#### Acceptance Criteria

1. WHEN a Level starts or restarts, THE Ledger SHALL pulse the Target_Cell softly.
2. THE Target_Cell SHALL be the Cell of the Room named by the first unmet objective: the Room for `roomLit`, the target Room for `guestReachesRoom`, and the Dining_Room for `roomSumsRooms`.
3. WHEN the Player first types in the Target_Cell, or commits to it, THE Ledger SHALL stop the pulse for that Level.
4. WHEN all objectives are met, THE Ledger SHALL show no Target_Cell.
5. WHERE a Guest's objective is unmet and the Guest has a `wish` in the Level file, THE Hotel SHALL show a Speech_Bubble over that Guest with the Wish text.
6. WHEN the Guest's objective becomes met, THE Hotel SHALL remove its Speech_Bubble.
7. THE Ledger SHALL show a Hint_Button and a Restart_Button as real buttons with accessible names.
8. WHEN the Player activates the Hint_Button, THE Game SHALL show the Level's `hint` note at once and THE Guest named by the first unmet objective SHALL wave.
9. WHEN the Player activates the Restart_Button, THE Game SHALL reset every Cell of the current Level to its `initialCells` text (empty where not listed), select Cell B2, show the Level's opening note and pulse the Target_Cell, without a confirmation dialog.
10. THE Night_Auditor notes SHALL stay, each at most 120 characters, each still ending with the next thing to try, and each shown at least 20 pixels tall at 1280 by 720.
11. THE Wish and Goal_Label texts SHALL live in the Level files or a data module, not in rendering code.

### Requirement 5: Formula Bar and Real Text Input

**User Story:** As a player, I want a spreadsheet-style formula bar with a real text box, so that typing, pasting and mobile keyboards just work.

#### Acceptance Criteria

1. THE Ledger SHALL show a Formula_Bar above the grid with the selected Cell's address and its text.
2. THE Formula_Bar SHALL contain a real HTML text input with an accessible name that includes the selected Cell's address, `maxlength` of 64, autocomplete and spellcheck off, and automatic capitalisation off.
3. WHEN the Player selects a Cell by click or arrow key, THE Formula_Bar SHALL show that Cell's address and committed text.
4. WHEN the Player clicks a Cell, THE Ledger SHALL move focus to the Formula_Bar input.
5. WHEN the Player types printable characters while a Cell has focus, THE Ledger SHALL move focus to the Formula_Bar input and insert the characters there.
6. WHILE the Player edits, THE selected Cell SHALL mirror the draft text live.
7. WHEN the Player pastes text into the Formula_Bar, THE Ledger SHALL accept it truncated to 64 characters and SHALL NOT execute or interpret it as anything except Cell text.
8. WHEN the Player presses Enter in the Formula_Bar, THE Ledger SHALL commit the text to the selected Cell and trigger one evaluation of the Grid.
9. WHEN the Player presses Escape in the Formula_Bar, THE Ledger SHALL discard the draft and restore the committed text.
10. WHEN the Player presses an arrow key with focus on the grid and no draft in progress, THE Ledger SHALL move the selection by one Cell within the Grid.
11. THE Ledger SHALL continue to show invalid input as a red-ink stamp on the Cell and SHALL show no pop-up.
12. THE Ledger SHALL keep the Spec 1 selection indicator and keyboard focus indicator, visibly different from each other and not colour-only.
13. THE Formula_Bar input SHALL be at least 36 pixels tall and its text at least 16 pixels, so that touch keyboards do not zoom the page.

### Requirement 6: Level Complete Card, End Card and Sandbox

**User Story:** As a player, I want a clear moment when I finish a level and a place to keep playing after the last one, so that the game feels finished.

#### Acceptance Criteria

1. WHEN a Level's objectives are all met and every Guest has settled, THE Game SHALL set the Phase to `complete` and slide in the Complete_Card.
2. THE Complete_Card SHALL show the heading "Level complete", the Level's `solved` note and a Next_Room_Button, and SHALL NOT be a modal dialog window.
3. WHEN the Complete_Card appears, THE Game SHALL move keyboard focus to the Next_Room_Button.
4. WHEN the Player activates the Next_Room_Button by click or presses Enter, THE Game SHALL load the next Level and set the Phase to `playing`.
5. THE Game SHALL NOT advance to the next Level by itself without Player input.
6. WHILE the Phase is `complete`, THE Ledger SHALL not accept edits.
7. WHEN the Player completes the last numbered Level and activates the Next_Room_Button, THE Game SHALL set the Phase to `end` and show the End_Card.
8. THE End_Card SHALL show the text "You built the hotel" and a button labelled "Play in the sandbox".
9. WHEN the Player activates the sandbox button, THE Game SHALL load the Sandbox Level, set the Phase to `sandbox`, select Cell B2 and show the Hotel and Ledger ready for input.
10. THE Sandbox Level SHALL be a valid Level on a 6 by 6 Grid with a Room for every Cell, no objectives and no Stored_Solution requirement beyond an empty list.
11. THE Sandbox SHALL accept every formula the Evaluator supports, including SUM.
12. WHILE the Phase is `sandbox`, THE Ledger SHALL show the Hint_Button disabled and the Restart_Button enabled.
13. THE Complete_Card and End_Card copy SHALL live in a data module or the Level file, not in rendering code.

### Requirement 7: Dollhouse Layout

**User Story:** As a player, I want the hotel to look like the grid, so that I can see that B2 is column B, floor 2.

#### Acceptance Criteria

1. THE Hotel SHALL draw a front-on cutaway Dollhouse with one Slot for every Cell of the Level's Grid, so a 3 by 3 Level shows 3 columns by 3 floors.
2. THE Dollhouse SHALL place the Slot for a Cell at column index equal to the Cell's column letter (A is 0) and floor index equal to the Cell's row number minus 1, with floor 0 at the bottom.
3. WHERE a Room is bound to a Cell, THE Slot SHALL hold that Room; OTHERWISE THE Slot SHALL be an Empty_Slot.
4. THE Empty_Slot SHALL be furnished with Props, unlit, and labelled with its Cell address in a muted tone.
5. THE Dollhouse SHALL draw Axis_Labels: column letters along the bottom and floor numbers up the side, drawn from canvas textures with a self-hosted font.
6. THE Level validator SHALL fail with the field path `rooms[i].position` for any Room whose `position` differs from the position implied by its `cell` (column index and row minus 1).
7. WHERE a Room has `span` greater than 1 (a widened Room), THE Level validator SHALL fail with the field path `rooms[i].span` if the extra Slots it covers on its floor hold another Room or fall outside the Grid.
8. THE Dollhouse SHALL keep every Room visible at once; no Room SHALL be hidden behind another.
9. THE Cell address of each Room SHALL be painted on the Room's floor (as in Spec 1) in a high-contrast colour.

### Requirement 8: Camera and Size

**User Story:** As a player, I want the hotel big and readable, so that I can see what each room is doing.

#### Acceptance Criteria

1. THE Hotel camera SHALL be fixed, front-on, with a downward tilt of at most 10 degrees, and SHALL NOT be controllable by the Player.
2. THE Hotel SHALL fit the whole Dollhouse so that the larger of its height share and its width share of the Hotel panel is between 80% and 90%.
3. WHEN the Grid is 3 columns by 3 floors at 1280 by 720, THE projected width of each Slot SHALL be at least 140 pixels.
4. WHEN the Grid is the 6 by 6 Sandbox at 1280 by 720, THE projected width of each Slot SHALL be at least 100 pixels.
5. THE camera fit SHALL be a pure function of the Dollhouse bounding box, the panel aspect ratio and the field of view, testable without WebGL.
6. WHEN the window is not 16:9, THE Game SHALL keep the Spec 1 uniform scale and letterbox behaviour.

### Requirement 9: Palette and Toon Look

**User Story:** As a player, I want a colourful, friendly picture-book look, so that the game feels cheerful.

#### Acceptance Criteria

1. THE Hotel SHALL draw the night sky as a gradient from deep violet to indigo with stars and a large cream moon.
2. THE Hotel SHALL colour the walls plum and teal, the trim gold, lit Rooms warm orange and pink, Guests mint-white with a cyan glow, and accents candy pink and lime, using the values in `visual-design.md`.
3. THE Hotel SHALL draw an unlit Room dusky blue-violet and clearly visible.
4. THE Hotel SHALL draw no large near-black area; every colour used for a surface larger than 5% of the Hotel panel SHALL have a relative luminance of at least 0.03.
5. THE Hotel SHALL use `MeshToonMaterial` with a banded gradient or flat-colour materials for the building and Guests.
6. THE Hotel SHALL use soft, rounded shapes, with bevelled or rounded boxes for Rooms and the building.
7. THE Hotel SHALL draw a dark aubergine Outline on the building and on Guests.
8. THE Hotel SHALL NOT draw film grain.
9. THE Hotel SHALL keep bloom gentle (strength at most 0.4 and a threshold of at least 0.8) and the vignette light (at most 25% darkening at the corners).
10. THE Hotel SHALL NOT use fog dense enough to hide any Room, and SHALL NOT draw the Spec 1 blur bands over the Dollhouse.
11. THE Ledger frame and letterbox background SHALL use a colour from the Palette and not near-black.
12. THE Palette SHALL be defined in one module (`src/ui/hotel/palette.ts`) and SHALL be the only source of colours for Hotel parts.
13. THE Game SHALL still signal every state by a shape, text or sound as well as colour.

### Requirement 10: Rooms with Wallpaper and Props

**User Story:** As a player, I want each room to look like a little place of its own, so that the hotel feels lived in.

#### Acceptance Criteria

1. THE Hotel SHALL give each Slot its own Wallpaper colour from the Palette, chosen by a fixed function of the Slot index.
2. THE Hotel SHALL place two or three Props in each Slot, chosen by a fixed function of the Slot index from bed, armchair, lamp, piano, bathtub, bookshelf and table with candles.
3. THE Hotel SHALL build every Prop from primitive shapes (boxes, cylinders, spheres, cones) with the Toon_Look and an Outline, and SHALL load no model file.
4. WHEN a Room is lit, THE Room SHALL show its lamp glowing in warm orange and pink and its Wallpaper brightened.
5. WHEN a Room is unlit, THE Room SHALL show its Props in dusky tones, still clearly visible.
6. THE light intensity of a lit Room SHALL rise monotonically with the Cell value, and the intensity at 999 SHALL be at least 1.5 times the intensity at 1.
7. WHERE a Room is widened by `span`, THE Room SHALL draw its Wallpaper, floor and Props across the full widened width.
8. THE choice of Wallpaper and Props SHALL be deterministic: the same Slot index SHALL always give the same result.

### Requirement 11: Roof, Facade and Sky Decoration

**User Story:** As a player, I want a charming roof and sky, so that the picture feels like a storybook cover.

#### Acceptance Criteria

1. THE Hotel SHALL draw a roof with a crooked chimney that puffs small smoke clouds.
2. THE Hotel SHALL draw at least three bats that circle the moon.
3. THE Hotel SHALL draw the Sign "CELL 13" glowing on the roof, as the only title in the playing view.
4. THE Hotel SHALL draw a Light_String of at least 12 small bulbs along the facade, each twinkling on its own cycle.
5. THE Hotel SHALL start at least one visible animation (bats, bulbs, smoke or Guest bobbing) within 2 seconds of load when reduced motion is off.
6. THE Hotel SHALL replace the Spec 1 Lightning flash and silhouette with a soft shooting star and a brief warm brightening every 20 to 40 seconds.
7. WHEN the debug parameter `flash` is `1`, THE Hotel SHALL show the shooting star and brightening on the first frame.
8. THE Hotel SHALL draw no silhouette, no eyes in the dark and no flicker that could read as scary.
9. WHEN the Player commits the Easter_Egg_Value 13 to any Cell, THE Hotel SHALL blink all its lights for 1 second, THE Night_Auditor note SHALL contain the exact text "We do not say that number here." and the next thing to try, and THE Game SHALL keep accepting input and evaluate 13 as an ordinary number.

### Requirement 12: Cute Ghosts

**User Story:** As a player, I want friendly ghosts with faces, so that I care what happens to them.

#### Acceptance Criteria

1. THE Hotel SHALL draw each Guest as a Cute_Ghost: a round sheet body with a rounded wavy hem, mint-white and opaque, with a cyan glow.
2. THE Cute_Ghost SHALL have two big eyes, a small smile and pink blush marks, drawn with an Outline.
3. WHEN reduced motion is off, THE Cute_Ghost SHALL blink every 2 to 5 seconds and bob gently at all times.
4. THE Cute_Ghost's pupils SHALL look toward the Room of the selected Cell.
5. WHEN a Cute_Ghost moves, THE Cute_Ghost SHALL squash and stretch in the direction of travel.
6. THE Cute_Ghost's Trait (hat, suitcase or monocle) SHALL be drawn at least 30% of the ghost's body height, so it reads at 1280 by 720.
7. THE Hotel SHALL show every Guest at all times, including in an unlit Room, drowsy with half-closed eyes until its Room is lit.
8. WHEN a Guest's Room becomes lit, THE Cute_Ghost SHALL open its eyes and be already standing in the Room with its Trait.
9. THE Guest's Trait, home Room and route SHALL come from the Level file; no random value SHALL choose them.
10. THE Hotel SHALL draw no Kiro ghost logo or other brand mark.

### Requirement 13: Value and Error Feedback

**User Story:** As a player, I want every number I type to get a happy answer, and every mistake a gentle one.

#### Acceptance Criteria

1. WHEN the Player commits a valid value to a Room-bound Cell, THE matching Room SHALL bounce within 0.2 seconds.
2. WHEN a Room changes from unlit to lit, THE Room's lamp SHALL pop on with a burst of Sparkles and THE Room's Guest SHALL cheer (a jump and a spin).
3. WHEN a lit Room's value changes, THE Room's glow SHALL ease to the new brightness within 0.4 seconds.
4. WHEN the Player commits invalid text to a Cell, THE Ledger SHALL shake that Cell for at most 0.4 seconds and THE Guest of the matching Room (or the first Guest if the Cell has no Room) SHALL shrug.
5. WHEN the Player commits invalid text, THE Audio_Engine SHALL play the bonk Effect_Sound.
6. THE invalid-input answer SHALL include the red-ink stamp text from Spec 1, so the shake is never the only signal.
7. WHEN reduced motion is on, THE Hotel and Ledger SHALL show the end state of each answer with no bounce, jump, spin, shake or Sparkles.
8. THE Hotel SHALL know that an edit was invalid only through `SceneState`, never through raw Cell text.

### Requirement 14: Ribbon and Glide

**User Story:** As a player, I want to see a reference connect two rooms, so that I understand what `=A1` does.

#### Acceptance Criteria

1. WHEN a Cell holds a reference or SUM to another Room-bound Cell, THE Hotel SHALL draw one Ribbon from each source Room to the target Room, one per dependency edge between Room-bound Cells.
2. THE Ribbon SHALL draw itself from the source Room to the target Room in 0.6 seconds, as a glowing band with a small sparkle at its tip.
3. WHEN the Ribbon has been drawn and the objective that uses it is met, THE Guest SHALL glide along the Ribbon to the target Room.
4. THE Glide SHALL take at most 1.5 seconds, play the whoosh Effect_Sound and squash and stretch the Guest along the path.
5. WHEN the dependency edge is removed, THE Hotel SHALL remove the Ribbon.
6. THE existence of a Ribbon SHALL depend only on dependency edges, never on objectives.
7. WHEN reduced motion is on, THE Hotel SHALL show the finished Ribbon and the Guest in the target Room with no drawing animation or Glide.
8. THE Ribbon SHALL have a distinct shape (a bright line with arrow chevrons pointing toward the target), so that it is not signalled by colour alone.

### Requirement 15: Solve Celebration

**User Story:** As a player, I want a big happy payoff when I solve a level, so that it feels good.

#### Acceptance Criteria

1. WHEN a Level is solved and every Guest has settled, THE Hotel SHALL burst Confetti and bats from the roof.
2. WHEN a Level is solved, THE Hotel SHALL pulse all lit windows in time with the fanfare Effect_Sound for at most 2 seconds.
3. WHEN a Level is solved, THE Audio_Engine SHALL play the fanfare and sparkle Effect_Sounds.
4. WHEN the celebration ends, THE Complete_Card SHALL slide in as defined in Requirement 6.
5. THE Confetti and bat counts SHALL be bounded (at most 200 particles at once) and every particle SHALL be removed within 4 seconds.
6. WHEN reduced motion is on, THE Hotel SHALL show a brief steady brightening and no Confetti, bats or pulsing, and THE Complete_Card SHALL appear without sliding.

### Requirement 16: Selection and Hover Highlight

**User Story:** As a player, I want the hotel and the ledger to point at each other, so that I can tell which room is which cell.

#### Acceptance Criteria

1. WHEN the Player selects a Cell, THE Hotel SHALL highlight the matching Slot with a bright outline.
2. WHERE the selected Cell has no Room, THE Hotel SHALL highlight its Empty_Slot.
3. WHEN the Player hovers a Slot with the pointer, THE Ledger SHALL highlight the matching Cell.
4. WHEN the pointer leaves the Slot, THE Ledger SHALL remove that highlight.
5. THE highlight SHALL be an outline or a frame shape, not a colour change alone.
6. THE Hotel SHALL receive the selected Room through `SceneState`, and SHALL report hover through a callback with a Room or Slot identity, never Cell text.
7. THE Ledger hover highlight SHALL differ visibly from the selection indicator and the focus indicator.

### Requirement 17: Background Music

**User Story:** As a player, I want a gentle tune that grows as I fill the hotel, so that the game has a mood.

#### Acceptance Criteria

1. THE Music_Engine SHALL play a looping Waltz generated in WebAudio from oscillators and gains, with no audio file.
2. THE Waltz SHALL be in 3/4 time at a slow tempo of 66 to 84 beats per minute, in a minor key, and 8 to 16 bars long, with soft sine or triangle notes with a gentle attack and release.
3. THE Waltz's combined output SHALL never exceed a peak gain of 0.1, set by the product of the music bus gain, the per-note peak and the maximum number of simultaneous notes.
4. THE Waltz SHALL contain no sustained drone or hum: no note SHALL last longer than 2 seconds, and no oscillator SHALL run without a scheduled stop.
5. WHEN a Room is lit, THE Music_Engine SHALL add one Music_Layer, a soft bass note or bell on the beat, pitched by `valueToFrequency` of the Room's value.
6. THE number of active Music_Layers SHALL equal the number of lit Rooms, up to a maximum of 8, and SHALL not decrease while the lit count rises.
7. WHEN a Room is unlit, THE Music_Engine SHALL remove its Music_Layer at the next bar line.
8. THE Music_Scheduler SHALL create each note at most 0.25 seconds before it plays, and each node SHALL be stopped and disconnected after its note ends.
9. WHEN the Music_Engine stops, THE Music_Scheduler SHALL stop and disconnect every node it created and leave none running.
10. THE Waltz SHALL loop without a click, gap or overlap at the loop point.
11. THE score (notes, bars, layers) SHALL be pure data and a pure function with no AudioContext, testable without WebAudio.
12. THE Music_Scheduler SHALL take its context, clock and timer as arguments, so a test can use a fake `AudioContext`.

### Requirement 18: Sound Effects and Audio Controls

**User Story:** As a player, I want cute sounds for what I do and simple controls for the sound, so that audio is fun and never a nuisance.

#### Acceptance Criteria

1. THE Audio_Engine SHALL play a pop when a Room lights, a whoosh when a Guest glides, a sparkle when a Level is solved, a bonk when input is invalid, a fanfare when a Level is solved and a soft nudge (a gentle bell pair) when the idle hint appears.
2. THE Audio_Engine SHALL NOT play the Spec 1 thud, square-wave knocks or sawtooth creak.
3. THE peak gain of every Effect_Sound SHALL be at most 0.12, and every Effect_Sound SHALL end with a decay to silence and a scheduled stop.
4. THE Audio_Engine SHALL produce no sound before the first click or key press, and SHALL create its context only from that gesture.
5. THE Game SHALL show a Music_Button, a Volume_Slider and the Mute_Button as real controls with accessible names.
6. WHEN the Player turns the Music_Button off, THE Music_Engine SHALL fade out within 0.5 seconds and stop all nodes; Effect_Sounds SHALL continue.
7. WHEN the Player sets the Volume_Slider, THE Audio_Engine SHALL set master gain proportionally from 0 to the Spec 1 master gain.
8. WHEN the Player activates the Mute_Button, THE Audio_Engine SHALL silence all sound, and WHEN unmuted SHALL restore the previous volume.
9. WHEN the browser blocks audio, THE Audio_Engine SHALL retry on the next gesture and SHALL NOT throw.
10. THE Audio_Engine SHALL end or loop every sound cleanly; no sound SHALL be harsh, clipped or left running.

### Requirement 19: SUM Evaluation

**User Story:** As a learner, I want a range sum, so that I can add a row or column in one formula.

#### Acceptance Criteria

1. WHEN Cell text is `=SUM(` followed by a Range, `)` and nothing else, THE Evaluator SHALL parse it as a SUM, with the function name accepted in upper or lower case and the Range normalised to top-to-bottom, left-to-right order.
2. THE Range SHALL join two Cell addresses in the same row or the same column, including a single-Cell Range such as `A1:A1`.
3. IF a Range spans more than one row and more than one column, THEN THE Evaluator SHALL mark the Cell with a parse diagnostic that names the Cell and says SUM takes one row or one column.
4. IF a Range names a Cell outside the Grid, THEN THE Evaluator SHALL mark the Cell with a range diagnostic that names the Cell and the reason.
5. IF the text after `=` is a function name other than SUM, a SUM without a Range, or a malformed SUM, THEN THE Evaluator SHALL mark the Cell with a parse diagnostic that names the Cell and the reason.
6. WHEN a SUM is evaluated, THE Evaluator SHALL give the Cell the sum of the evaluated values of every Cell in the Range, clamped to at most 999.
7. WHEN a Cell in the Range is empty, THE Evaluator SHALL count it as 0.
8. WHEN a Cell in the Range holds a Direct_Reference or another SUM, THE Evaluator SHALL use that Cell's evaluated value.
9. IF the Range includes the SUM's own Cell, or a chain of dependencies leads back to it, THEN THE Evaluator SHALL mark the Cell and every Cell that depends on it with a cycle diagnostic and give them the value 0.
10. THE dependency list of a SUM Cell SHALL contain every Cell of the Range, in Range order.
11. THE Pretty_Printer SHALL print a SUM as `=SUM(<from>:<to>)` with upper-case letters, and parsing then printing then parsing SHALL give an equivalent expression tree.
12. THE Tokenizer and Parser SHALL never throw for any string of at most 64 characters, including strings containing `(`, `)` and `:`.
13. THE Evaluator SHALL still terminate for every Grid of at most 36 Cells, with at most 36 reference resolutions per Cell, in under 16 milliseconds for a full Grid.
14. THE Evaluator SHALL contain no call to `eval`, `Function` or `import(`, and no regular-expression-driven code execution.
15. THE Evaluator SHALL stay a pure module with no DOM or Three.js imports.

### Requirement 20: Level 3 "The Long Table"

**User Story:** As a player, I want a level where I add three ghosts' numbers, so that I learn SUM by doing it.

#### Acceptance Criteria

1. THE Repository SHALL contain `levels/level-3.json` named "The Long Table" on a 3 by 3 Grid, passing the Level validator.
2. THE Level SHALL contain three Guest Rooms in row 1 (A1, B1, C1), each with a number in `initialCells` and one Guest with a distinct Trait, and a Dining_Room bound to B2 with `span` 3 and no Room on A2 or C2.
3. THE Level SHALL define an objective `roomLit` for the Dining_Room and an objective `roomSumsRooms` naming the Dining_Room and the three Guest Rooms.
4. THE `roomSumsRooms` objective SHALL be met only while every named source Room is lit, the Dining_Room's dependencies include the Cell of every named source Room, and the Dining_Room's value is above 0.
5. THE `roomSumsRooms` objective SHALL NOT be met by a plain number typed in the Dining_Room Cell, even if it equals the total.
6. THE Stored_Solution SHALL be `B2` set to `=SUM(A1:C1)` and SHALL solve the Level in the Stored_Solution test.
7. THE Level validator SHALL accept the objective kind `roomSumsRooms` with `roomId` and a non-empty `sourceRoomIds` array of Room ids, and SHALL fail with the exact field path for an unknown or missing id.
8. WHEN the Dining_Room's Cell holds a SUM, THE Dining_Room SHALL grow wider across its `span` Slots, with one Seat per Cell in the Range.
9. WHEN `roomSumsRooms` is met, THE three Guests SHALL glide along Ribbons and sit one per Seat, in Range order.
10. THE Level SHALL carry `label` for every objective, `wish` for each Guest, and `notes` of at most 120 characters each that end with the next thing to try.
11. THE debug parameter `level` SHALL accept `1`, `2` or `3`, and `solved=1` SHALL apply Level 3's Stored_Solution before the first render.
12. THE Level 3 `notes.hint` SHALL name SUM and the Range to try, for example `=SUM(A1:C1)`.
13. WHEN Level 3 is solved, THE Game SHALL show the Complete_Card, and its Next_Room_Button SHALL lead to the End_Card.
14. THE README SHALL document SUM, Level 3, the new Level fields (`label`, `wish`, `span`) and the new objective kind.

### Requirement 21: Reduced Motion, Accessibility and Performance

**User Story:** As a player with motion sensitivity or a slower computer, I want the game to stay comfortable and smooth.

#### Acceptance Criteria

1. WHEN reduced motion is on, THE Game SHALL disable bobbing, blinking, twinkling, bat circling, smoke, shooting stars, Confetti, Sparkles, bounces, cheers, shrugs, shakes, Ribbon drawing, Glide, card sliding, tick animation and Auditor stroke animation, and SHALL show end states.
2. THE reduced-motion switch SHALL still start from `prefers-reduced-motion` and SHALL still be reachable with Tab.
3. THE Music_Engine and Effect_Sounds SHALL NOT be affected by reduced motion.
4. THE Title_Card, Goal_Bar, Formula_Bar, Hint_Button, Restart_Button, Complete_Card, End_Card, Music_Button and Volume_Slider SHALL be reachable and operable with keyboard only, each with a visible focus indicator and an accessible name.
5. THE Live_Region SHALL announce Auditor notes, Goal_Item completion, Level complete and the End_Card text.
6. THE Game SHALL run at an average of at least 30 frames per second at 1280 by 720 in the title, dark Level 1, lit Level 1 and Level 3 solved states, measured with the Browser_Checker.
7. THE Game SHALL use at most one shadow-casting light, no ambient occlusion and no volumetrics.
8. THE particle systems SHALL use fixed pools allocated at load, so no per-frame allocation grows with play time.
9. THE Game SHALL accept only mouse and keyboard input, plus the on-screen keyboard of a touch device for the Formula_Bar.

### Requirement 22: Verification, Tests and Documentation

**User Story:** As a developer, I want proof that the charm work is correct and looks right, so that the submission is credible.

#### Acceptance Criteria

1. THE Repository SHALL contain unit and property tests for SUM, the Goal_Checklist logic, the Target_Cell choice, the Music_Scheduler and the score, the camera fit, the Slot mapping, the Palette luminance and the Level 3 Stored_Solution.
2. THE SUM property tests SHALL check that SUM matches manual addition (with the clamp at 999), that empty Cells count as zero, and that a Range including its own Cell is a cycle.
3. THE Music_Scheduler tests SHALL check that no node is left running after stop and that no gain exceeds its cap, using a fake `AudioContext`.
4. EACH property test SHALL run at least 100 iterations and name its design property number and the requirements it validates.
5. THE import-boundary static test SHALL cover the new `src/ui/cards/` directory, the pure `src/audio/score.ts`, and the rule that only `src/audio/engine.ts` creates an `AudioContext`.
6. THE Developer SHALL capture, with the Browser_Checker at 1280 by 720, six screenshots into `docs/screenshots/`: title card, Level 1 before input, Level 1 lit, Level 2 solved, Level 3 solved and the Complete_Card.
7. EACH screenshot SHALL be colourful and readable at a glance, and the Developer SHALL compare it with `visual-design.md`, list mismatches and fix them.
8. THE Developer SHALL record the average frame rate in the states named in Requirement 21.6, with the machine description, in the Dev_Log.
9. THE Dev_Log SHALL receive a dated entry for each prompt used, decision made, bug caught and surprise that actually occurred.
10. THE README SHALL describe the Title_Card, the controls, the music controls, the debug parameters `level`, `solved`, `flash` and `title`, and the formulas supported (integers, references, SUM).
11. WHEN the last task is done, THE Developer SHALL push, confirm the Pages workflow succeeds and the live URL loads, and then stop for the user's review.

### Requirement 23: Steering Documents

**User Story:** As a developer, I want the steering docs to describe the new direction, so that later specs do not drift back to dread.

#### Acceptance Criteria

1. THE `visual-design.md` steering doc SHALL describe the Cosy_Spooky_Direction: playful, colourful, cute, with no dread, no near-black scenes and no drone, and SHALL keep its conditional inclusion front matter.
2. THE `visual-design.md` steering doc SHALL contain the Palette, the Dollhouse and camera rules, the Toon_Look, the Cute_Ghost, the Juice list, the music and sound rules, the onboarding rules and the reduced-motion rules from this spec.
3. THE `product.md` steering doc SHALL update the pitch mood, the design principle, the play description (Title_Card, Goal_Bar, Complete_Card, End_Card), the hard rules and the roadmap to match this spec, and SHALL keep its always-included front matter.
4. THE `product.md` roadmap SHALL list this spec as Spec 2 with SUM and Level 3 moved into it, and SHALL move error architecture, guest puzzles and the finished hotel to Specs 3, 4 and 5.
5. THE `tech.md`, `structure.md` and `auditor-voice.md` steering docs SHALL stay unchanged by this spec; where this spec adds a data module or a directory, the design SHALL state how it fits their rules.
6. THE steering updates SHALL be committed before the first code task of this spec starts.
