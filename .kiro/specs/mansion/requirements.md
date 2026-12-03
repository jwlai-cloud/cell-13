# Requirements Document

## Introduction

Spec 4, "Mansion", of Cell 13: The Hotel That Calculates. Two problems came out of the Haunting build. First, the game does not look like its concept art. The art (`docs/reference/cell-13.png`) shows a crooked Victorian mansion at night: wine-red rooms behind arched openings, brass balconies, a slate mansard roof full of amber dormers, a cyan neon outline around a room, a cyan path of light that a ghost rides, a hot-pink ring of arrows for a loop, and a parchment ledger in a gold frame on red velvet. The game shows a flat dark box with nine equal pastel squares under a candy-purple sky, a yellow selection box, a thin ribbon and a beige ledger. Second, a play-tester said: "I don't know how to play at all."

This spec closes both gaps. It repaints the game toward the art: a night palette, a procedurally built mansion shell, real CC0 furniture and Halloween models, warm light, a camera that looks up at the house, the three signature effects, and a parchment ledger. It also makes the first minutes impossible to get lost in: a guided first level, clicking rooms to build formulas, big formula buttons, one instruction line, a live preview, gentle failure messages, a hint ladder and stars. The concept art becomes the title backdrop.

Source material: the local brief `handovers/14-Repaint-Brief.md` (not committed to the Repository). This spec is self-contained; every section of the brief is covered here. Where the brief and the Spec 3 steering docs disagree, this spec and the updated `product.md` and `visual-design.md` win.

How this spec reads the brief's scope rule. The brief says "do not change game logic, levels or tests of logic", and its play section says it "may change UI code and level text, not the evaluator". This spec therefore keeps the evaluator, the objective checker, every objective, every initial Cell and every Stored_Solution unchanged. The Level format gains one optional, copy-and-interface-only field (`guide`). New play logic (tutorial steps, reference insertion, instructions, failure lines, hints, stars) lives in new pure modules and changes no Cell value, objective result or diagnostic.

Design principle for this spec: **look like the art, and never leave the player lost.** Every room is readable at a glance, every action answers back, and the next step is always written in one plain line.

Out of scope: new formula features (no `+`, `-`, `IF`), new error types, new Levels, saved progress or saved stars, undo, mobile layout work, new npm dependencies, new sound types, and any audio file.

## Glossary

Terms defined in Specs 1 to 3 (Game, Ledger, Hotel, Slot, Empty_Slot, Cell, Grid, Evaluator, Evaluation_Result, Level, Level_Schema, Stored_Solution, Room, Guest, Cute_Ghost, Trait, Glide, Speech_Bubble, Wish, Goal_Bar, Goal_Item, Goal_Label, Target_Cell, Start_Cell, Formula_Bar, Hint_Button, Restart_Button, Title_Card, Complete_Card, End_Card, Sandbox, Phase, Night_Auditor, Auditor_Note, Live_Region, Audio_Engine, Browser_Checker, Dev_Log, Palette, Juice, Reduced motion, Steering_Docs, Cycle, Cycle_Member, Haunted_State, Calm_State, Loop_Rooms, Haunt_Sky, Red_Eyes, Sleepy_Eyes, Shadow_Figure, Storm, Ground_Fog, Far_Lightning, Moon_Bat, Thirteenth_Room, Finale, Formula_Answer, Nudge) keep their meaning. Additions:

- **Concept_Art**: `docs/reference/cell-13.png`, the three-panel AI-generated painting made by the author. It stays out of the Repository; a resized copy becomes the Title_Backdrop.
- **Mansion**: the Hotel's new outer body, built in code around the room grid.
- **Shell**: every part of the Mansion that is not a Room: Bay_Tiers, Balcony_Rails, Mansard, Dormers, Turrets, Chimneys, the Side_Tower and the Staircase.
- **Bay_Tier**: the rounded, forward-bulging front of one floor, like one tier of a stacked cake.
- **Balcony_Rail**: the brass rail that runs along the front edge of a Bay_Tier.
- **Mansard**: the steep slate roof with rows of fish-scale shingles.
- **Dormer**: a small roofed window in the Mansard with an amber arched window. The central Dormer hides the Thirteenth_Room.
- **Turret**: a pointed, cone-capped roof tower with a finial.
- **Side_Tower**: the round tower on one side of the Mansion with tall arched amber windows and a conical cap.
- **Staircase**: the outside curved staircase with a brass balustrade on the other side of the Mansion, from the ground to floor 2.
- **Arch_Opening**: the front opening of a Room, with a rounded arch top.
- **Model_Pack**: one of the two CC0 model packs by Kay Lousberg: KayKit Halloween Bits 1.0 and KayKit Furniture Bits 1.0.
- **Model_Role**: a named use of one model file, for example `bed` or `lanternHanging`.
- **Model_Manifest**: the fixed table from Model_Role to vendored model file.
- **Model_Library**: the loaded models, keyed by Model_Role, plus the list of roles that failed to load.
- **Room_Set**: the fixed furniture arrangement of one Room (for example the bedroom set).
- **Yard**: the ground in front of and beside the Mansion: the iron fence and gate, dead trees, graves, the crypt and the jack-o'-lanterns on the steps.
- **Lantern**: a wrought-iron bracket lantern or standing lantern on the facade that glows amber.
- **Branch_Frame**: the bare, twisted tree branches drawn in code in the top corners of the Hotel panel.
- **Far_Castles**: the crooked tower silhouettes on the horizon with a few amber windows.
- **Moon_Rim_Light**: the cool blue light from behind the Mansion that outlines the roof.
- **Drift**: the slow idle movement of the camera, a few degrees.
- **Neon_Outline**: the glowing cyan rounded outline around the Arch_Opening of a Room that holds a value.
- **Light_Path**: the thick glowing cyan path from a source Room to a target Room that a reference draws, with a soft trail. It replaces the Ribbon.
- **Loop_Ring**: the closed ring of hot-pink arrows that joins the Loop_Rooms in the Haunted_State.
- **Parchment**: the Ledger's aged-paper sheet, drawn with CSS gradients only.
- **Gold_Frame**: the ornate gold border around the Parchment, drawn with CSS only.
- **Velvet**: the dark red velvet background of the Ledger panel, drawn with CSS gradients only.
- **Draft**: the text in the Formula_Bar that has not been committed yet.
- **Reference_Insert**: putting a Cell name into the Draft at the cursor by clicking a Room or a Cell.
- **Range_Drag**: pressing on one Room and releasing on another to insert a one-row or one-column range such as `A1:C1`.
- **Formula_Buttons**: the row of big buttons under the Formula_Bar: digits `0` to `9`, `=`, `SUM(`, `)`, `⌫` and `Enter ↵`.
- **Instruction_Line**: the single large line at the top of the Ledger that says the next action in plain words.
- **Live_Preview**: the faint view of what a Draft would do (a ghost outline of a Light_Path, the value on the door plate), shown before Enter.
- **Guidance_Mode**: how much a Level tells the Player: `steps` (exact next action), `nudge` (the goal and one Nudge) or `goal` (the goal only).
- **Tutorial**: the three-step hand-held start of Level 1.
- **Coach_Mark**: one Tutorial step on screen: the rest of the screen dimmed, a glowing ring and an animated Pointing_Hand on one thing, and one short line in the ghost's Speech_Bubble.
- **Pointing_Hand**: the cartoon hand, drawn in code, that points at the ringed thing.
- **Skip_Link**: the always-visible "Skip tutorial" control.
- **Wrong_Try**: a commit after which the Level is not solved and no more objectives are met than before the commit.
- **Failure_Line**: the one line a Guest says after a Wrong_Try, naming what happened and what to do instead.
- **Hint_Ladder**: what the Hint_Button shows on its first and later presses in a Level.
- **Stars**: up to three per solved Level: one for solving it, one for solving it with no hint shown, one for solving it in under 60 seconds.
- **Level_Clock**: the seconds from the start of a Level attempt to the moment it is solved.
- **Title_Backdrop**: the resized copy of the Concept_Art behind the Title_Card.

## Requirements

### Requirement 1: Continuity, Scope and Repository Rules

**User Story:** As a developer, I want Specs 1 to 3 kept intact while the game is repainted, so that the new look cannot break the game.

#### Acceptance Criteria

1. WHEN `npm test` runs after any task in this spec, THE Repository SHALL pass every Spec 1, 2 and 3 test that this spec does not intentionally change.
2. WHERE a task intentionally changes an earlier behaviour (the Palette, the camera, the Ribbon, the props, the yellow selection frame, the margin note, the idle hint, the Thirteenth_Room position, the card styles), THE Developer SHALL update the affected test in the same task and say so in the Dev_Log.
3. THE Game SHALL keep the one-way data flow `Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`, and THE Hotel SHALL read only `SceneState`, static Level geometry and the Model_Library.
4. THE Developer SHALL NOT change `src/evaluator/`, `src/level/objectives.ts`, any objective, any `initialCells` or any `storedSolution` in this spec.
5. THE Game SHALL add no npm dependency; `GLTFLoader` SHALL come from `three/examples/jsm`, which is part of the installed `three` package.
6. THE Game SHALL load no file other than the self-hosted fonts, the vendored Model_Pack files under `public/models/` and the Title_Backdrop; the Mansion Shell, the Guests, every effect, the sky, the Branch_Frame and every sound SHALL stay generated in code.
7. THE Game SHALL remain a static site with no backend, no accounts, no API keys and no runtime AI calls, and SHALL load nothing from an external URL at runtime.
8. THE Game SHALL NOT use `Math.random` to choose a gameplay outcome, a Room_Set, a Yard layout or a Star; cosmetic timing, particles and the Drift phase MAY use randomness.
9. THE Game SHALL keep every sound rule of Specs 1 to 3 (music under 0.1 gain, effects under 0.12, no drone, every sound ends) and SHALL add no new sound type.
10. THE Hotel SHALL keep at least 30 frames per second at 1280 by 720 in the Calm_State and the Haunted_State.
11. WHEN a task in this spec is completed, THE Developer SHALL commit the changes for that task, and THE Developer SHALL leave the five Levels and the Sandbox playable and `npm test` and `npx tsc --noEmit` green after every task.
12. THE Developer SHALL NOT commit anything under `handovers/` or `docs/reference/`.
13. THE task list SHALL have at most 10 top-level tasks, numbered from 1, each on one line formatted `- [ ] N. Title`, with no checkbox sub-tasks.

### Requirement 2: Night Palette and Sky

**User Story:** As a player, I want the colours of the concept art, so that the game feels like the picture that sold it.

#### Acceptance Criteria

1. THE Palette SHALL replace the candy purple, plum, pink and lime with the night palette in the design: a deep navy to dark teal sky, grey-blue clouds, a white-grey moon, dark wine-red walls, a slate roof, brass and gold trim, warm amber light, dark teal-blue unlit rooms and white ghosts.
2. THE sky SHALL be a vertical gradient from deep navy at the top to dark teal at the horizon, with soft grey-blue cloud bands drifting slowly and a white-grey moon with a soft halo in the upper right.
3. THE Hotel SHALL show Far_Castles on the horizon: at least three crooked tower silhouettes, each with a pointed roof, and at least four small amber windows among them.
4. WHILE a Room is lit, THE Room SHALL glow amber and gold, with wine-red wallpaper, dark wood and red velvet furniture.
5. WHILE a Room is unlit, THE Room SHALL show dark teal-blue tones, clearly dimmer than a lit Room, with a relative luminance of at least 0.03.
6. THE Guests SHALL stay white with a soft cyan-white glow.
7. EVERY colour that covers more than 5% of the Hotel panel in the Calm_State SHALL have a relative luminance of at least 0.03, except the night sky, which MAY go down to 0.012 at its top and SHALL be at least 0.06 at the horizon, and SHALL never be grey-black or pure black.
8. THE Haunted_State colours (Haunt_Sky, Shadow_Figure, Red_Eyes, haunt ink) SHALL stay as in Spec 3; WHEN the Haunted_State turns on, THE sky SHALL ease from the night palette to the Haunt_Sky.
9. THE Palette values SHALL live in `src/ui/hotel/palette.ts` and be listed in `visual-design.md`.

### Requirement 3: The Mansion Shell

**User Story:** As a player, I want an irregular, crooked Victorian mansion around the rooms, so that the hotel looks like the art and not like a box.

#### Acceptance Criteria

1. THE Mansion SHALL be built procedurally with Three.js geometry (for example `LatheGeometry`, `ExtrudeGeometry`, `CylinderGeometry`, `TubeGeometry` and bent boxes); THE Shell SHALL use no model file.
2. THE 3 by 3 room grid SHALL stay readable: Rooms in straight columns and floors, so each Room matches its Ledger Cell by position, with the column letters and floor numbers still shown.
3. THE outline of the Mansion against the sky SHALL be irregular: no straight top edge and no plain rectangle; a check in the design SHALL measure the top edge and find at least five separate peaks.
4. EACH floor SHALL have a Bay_Tier that bulges forward as a rounded front with a Balcony_Rail in brass; the bottom Bay_Tier SHALL be the widest and the top the narrowest, and each Bay_Tier SHALL lean by 0.5 to 2 degrees in a direction that differs from the tier below.
5. THE Mansion SHALL have a steep slate Mansard with fish-scale shingle rows, at least five Dormers of at least two different sizes with amber arched windows, two or three Turrets with finials, and at least two crooked Chimneys.
6. THE Mansion SHALL have a round Side_Tower on one side with tall arched amber windows over two floors and a conical cap.
7. THE Mansion SHALL have a Staircase on the other side: an outside curved staircase with a brass balustrade sweeping from the ground to floor 2.
8. EVERY Room SHALL have an Arch_Opening with a rounded arch top instead of a square opening, and the arch SHALL widen with a Room that widens (Level 3).
9. THE "CELL 13" Sign SHALL stay the only title in the playing view, restyled as a dark wood and brass plaque with amber letters on the front of the Mansard.
10. THE Thirteenth_Room SHALL sit behind the shutters of the central Dormer; WHEN the Finale runs, THE shutters SHALL open over 1.2 seconds and the Dormer SHALL light gold with the brass "13" plate, keeping every Spec 3 Finale rule.
11. THE Shell SHALL cast no new shadows; at most one light in the scene SHALL cast shadows.
12. AFTER the Shell is built, THE Developer SHALL take a screenshot, compare it with the Concept_Art, list the differences and iterate at least three times before the next task, and SHALL log each round in the Dev_Log.

### Requirement 4: Light and Camera

**User Story:** As a player, I want warm light in the rooms and a camera that looks up at the house, so that the mansion towers over me.

#### Acceptance Criteria

1. WHILE a Room is lit and the Haunted_State is off, THE Room SHALL be lit by a warm amber point light inside it; EVERY Lantern SHALL also have a warm amber point light.
2. THE Hotel SHALL create every point light when a Level loads and SHALL only change its intensity afterwards, so that the number of lights in the scene stays constant while a Level is played; in a Level with more than nine Slots (the Sandbox), Rooms SHALL use emissive glow only.
3. THE Hotel SHALL light the roof with a cool blue Moon_Rim_Light from behind the Mansion that casts no shadow.
4. THE bloom SHALL be gentle (strength at most 0.45) and SHALL affect only light sources: windows, Lanterns, candles, the Neon_Outline, the Light_Path and the Loop_Ring; walls, Guests, the moon disc and Speech_Bubbles SHALL stay below the bloom threshold.
5. THE camera SHALL show a slight three-quarter view from below: between 6 and 14 degrees to one side and between 3 and 8 degrees below the centre of the room grid, looking up.
6. WHILE reduced motion is off, THE camera SHALL Drift slowly by at most 2 degrees sideways and 1 degree up and down, with a period of at least 20 seconds; WHILE reduced motion is on, THE camera SHALL NOT Drift.
7. AT every Drift angle, at 1280 by 720, ALL nine Rooms SHALL be fully inside the Hotel panel and EACH Room SHALL be at least 140 pixels wide; in the 6 by 6 Sandbox each Room SHALL be at least 100 pixels wide.
8. THE camera framing SHALL include the room grid, the Mansard and the central Dormer; Turret tips, Chimney tops, the Side_Tower cap and the Staircase MAY be cropped by the panel edge.
9. Hover and the new click SHALL keep mapping the pointer to the right Slot at every Drift angle and during the Storm shake.

### Requirement 5: Model Packs: Fetch, Licence and Credits

**User Story:** As the owner, I want the approved CC0 models vendored cleanly and credited, so that the game is legal and honest about its assets.

#### Acceptance Criteria

1. THE Developer SHALL fetch `https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0` and `https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0` with `git clone --depth 1` into a temporary folder outside the Repository (for example under `/tmp`).
2. THE Developer SHALL read each pack's `LICENSE.txt` and confirm it says CC0 before copying anything from that pack; IF a licence is not CC0, THEN THE Developer SHALL NOT use that pack, SHALL report it to the user and SHALL log it in the Dev_Log, and the Model_Roles of that pack SHALL use the fallback of Requirement 6.5.
3. THE Developer SHALL copy only the `.gltf`, `.bin` and texture files that a Model_Role in the Model_Manifest uses into `public/models/halloween/` and `public/models/furniture/`.
4. THE total size of `public/models/` SHALL be under 8 MB.
5. THE Developer SHALL NOT copy Godot `addons` metadata (`.import`, `.tscn`, `.tres`, `.gd`, `plugin.cfg` or similar) and SHALL NOT run any script from either repository.
6. THE Repository SHALL contain `public/models/CREDITS.md` naming both packs, the author (Kay Lousberg, KayKit), the licence (CC0 1.0), the source URLs, the date and the list of files used.
7. THE README SHALL have a line crediting both packs, and THE Developer SHALL add rows for both packs to `docs/asset-provenance.md` and update the asset provenance note in `docs/kiro-development.md`.
8. A static test SHALL check that every Model_Manifest file exists, that only `.gltf`, `.bin`, `.png`, `.jpg` and `CREDITS.md` files are under `public/models/`, that the total is under 8 MB, and that `CREDITS.md` names CC0 and both packs.
9. THE temporary clone folder SHALL be deleted after the copy, and its path SHALL be outside the Repository so it is never committed.

### Requirement 6: Model Loading and Tinting

**User Story:** As a player, I want the models ready before I start, so that the hotel never pops in half-furnished.

#### Acceptance Criteria

1. THE Game SHALL load the Model_Pack files with `GLTFLoader` from `three/examples/jsm/loaders/GLTFLoader.js`, from URLs under the Vite base (`/cell-13/models/...`).
2. THE Game SHALL start loading the Model_Library as soon as the page loads, and THE Title_Card's Start button SHALL stay disabled, with a small loading line ("Setting the tables… 12 of 24"), until every Model_Role has loaded or failed.
3. WHEN the debug query skips the Title_Card (`title=0`), THE Game SHALL start at once and THE Hotel SHALL place the models when the Model_Library is ready.
4. THE Model_Library loader SHALL never throw or reject; a file that fails to load SHALL be listed in `missing`, and the Game SHALL go on.
5. IF a Model_Role is missing, THEN THE Hotel SHALL use the Spec 2 primitive prop for a furniture role, and SHALL leave a Yard or Lantern role out; the Game SHALL stay playable.
6. THE Hotel SHALL tint model materials toward the Palette where a model's colour clashes (wine, dark wood, brass, red velvet), SHALL convert them to the toon look, and SHALL dim them toward the unlit teal-blue while their Room is unlit.
7. EACH placed model SHALL be a clone that shares geometry and textures with the loaded original; THE Hotel SHALL dispose clones and their own materials when a Level unloads.
8. THE loader SHALL take its load function as an argument, so that unit tests can run without a network and without WebGL.

### Requirement 7: Furnished Rooms

**User Story:** As a player, I want rooms full of real furniture, so that each room looks like a little stage from the art.

#### Acceptance Criteria

1. EVERY Room and Empty_Slot SHALL hold one Room_Set chosen by a fixed function of its Slot index: a bedroom (a bed with a canopy, a table lamp, a framed picture, a rug), a library (a bookshelf wall with books, an armchair, a table lamp), a dining room (a long table with chairs and triple candles) or a parlour (a couch or armchair, framed pictures, a cabinet).
2. THE furniture SHALL come from the Model_Library; the canopy posts and drapes, the curtains at the sides of each Arch_Opening and the wallpaper SHALL be generated in code.
3. THE Level 3 dining Room SHALL show the dining Room_Set and SHALL widen to three Slots with one chair per Seat, as in Spec 2.
4. THE furniture SHALL stand on the Room floor and keep clear of the Guest's standing place and the door plate, so that every Guest and Cell name stays fully visible.
5. THE furniture SHALL be scaled from its bounding box to fit the Room (a bed at most 45% of the Room width, a bookshelf at most 85% of the Room height).
6. WHILE a Room is lit, its lamps and candles SHALL glow amber; WHILE it is unlit or the Haunted_State is on, they SHALL be dark.
7. THE Room_Set choice SHALL be a pure function with a unit test, and the same Slot SHALL always get the same Room_Set.

### Requirement 8: Yard and Facade Dressing

**User Story:** As a player, I want a spooky yard and glowing lanterns, so that the mansion sits in a real place.

#### Acceptance Criteria

1. THE Mansion SHALL have at least four Lanterns: hanging Lanterns on wrought-iron brackets on the facade and standing Lanterns by the entrance, each glowing amber.
2. THE Staircase steps SHALL hold at least two jack-o'-lanterns that glow amber.
3. THE Yard SHALL have a broken iron fence with a gate in front of the Mansion, at least two dead trees, at least two graves and one crypt, placed by fixed positions, not at random.
4. THE Hotel SHALL draw a Branch_Frame of bare, twisted branches in the top-left and top-right corners of the panel with `TubeGeometry`.
5. THE Ground_Fog SHALL roll slowly along the ground in front of the Yard and around its base, grey-blue in the Calm_State, at most 0.3 opacity, tinted red as in Spec 3 in the Haunted_State.
6. WHEN the Haunted_State turns on, skull candles SHALL appear on the Staircase steps and the window sills of the Loop_Rooms; WHEN it turns off they SHALL go.
7. NO Yard model, Lantern, Branch_Frame branch or fog shape SHALL cover any part of a Room's Arch_Opening, a door plate, an Axis_Label or the Sign at any Drift angle; a test SHALL check it by projecting their bounding boxes.
8. THE Yard SHALL use no randomness for placement, and its parts SHALL follow the `createXPart` + `tick` + `dispose` shape.

### Requirement 9: Signature Effect 1, Cyan Neon Room Outline

**User Story:** As a player, I want rooms with a value to glow with a cyan outline, so that I can see at once which cells hold something.

#### Acceptance Criteria

1. WHILE a Room's Cell holds a value above 0, THE Room SHALL show a Neon_Outline: a glowing cyan rounded line that follows its Arch_Opening.
2. WHILE a Slot is selected, THE Slot SHALL show a brighter, thicker Neon_Outline with a slow soft pulse, whether it holds a value or not, and whether it is a Room or an Empty_Slot.
3. THE Neon_Outline SHALL replace the yellow selection frame of Spec 2.
4. THE selected outline SHALL differ from the valued outline by thickness and pulse as well as brightness, so the selection is not shown by colour alone.
5. WHILE the Haunted_State is on, THE Neon_Outlines of Loop_Rooms SHALL turn off and the Loop_Ring SHALL show instead; the selected outline SHALL stay.
6. WHILE reduced motion is on, THE selected outline SHALL NOT pulse.
7. THE Neon_Outline SHALL widen with a Room that widens.

### Requirement 10: Signature Effect 2, Cyan Light Path

**User Story:** As a player, I want a reference to draw a glowing path that the ghost rides, so that "=A1" visibly connects two rooms.

#### Acceptance Criteria

1. WHEN a dependency edge appears between two Room-bound Cells, THE Hotel SHALL draw a Light_Path from the source Room to the target Room: a thick glowing cyan tube with a soft trail of fading light moving along it.
2. THE Light_Path SHALL draw itself over 0.6 seconds from the source end, and SHALL replace the Spec 2 Ribbon in the same place in the data flow (one per edge in `SceneState.corridors`).
3. THE Light_Path SHALL leave each Room through its Arch_Opening and run in front of the facade, along the Balcony_Rails for Rooms on one floor and in a curve outside the Bay_Tiers for Rooms on different floors, so it never passes through a wall or a Guest's face.
4. WHEN a Guest moves along an edge, THE Guest SHALL ride the Light_Path (seated on it, with squash and stretch) instead of the Spec 2 Glide path.
5. THE Light_Path SHALL show the direction of the reference by its draw direction and by its moving trail, so the direction is not shown by colour alone.
6. A self-edge (for example `=B2` in B2) SHALL draw no Light_Path.
7. WHILE reduced motion is on, THE Light_Path SHALL appear finished, with no moving trail, and the Guest SHALL move at once.

### Requirement 11: Signature Effect 3, Pink Loop

**User Story:** As a player, I want a loop in my formulas to look like a loop, so that I understand a circular reference.

#### Acceptance Criteria

1. WHILE the Haunted_State is on, THE Hotel SHALL join the Loop_Rooms with a Loop_Ring: a closed ring of hot-pink arrows passing in front of each Loop_Room in cycle order.
2. THE arrows SHALL chase each other around the Loop_Ring at a steady speed of about one lap every 3 seconds, with no flashing.
3. THE Guests of the Loop_Rooms SHALL ride the Loop_Ring with Frightened_Faces, replacing the Spec 3 room-to-room loop path.
4. WHEN only one Loop_Room exists, THE Loop_Ring SHALL be a small ring in front of that Room.
5. WHEN the Haunted_State turns off, THE Loop_Ring SHALL fade out over 0.5 seconds and the Guests SHALL return to their Rooms and sigh, as in Spec 3.
6. WHILE reduced motion is on, THE Loop_Ring SHALL show with still arrows and the Guests SHALL stay in their Rooms with Frightened_Faces.
7. WHILE the Haunted_State is on, THE Ledger SHALL show every Cycle_Member Cell with a red glow as well as its LOOP stamp, so the loop is shown by text and shape as well as colour.
8. THE Loop_Ring SHALL be drawn behind the Guests and SHALL NOT cover any door plate.

### Requirement 12: The Ledger Look

**User Story:** As a player, I want the ledger to look like the parchment in the art and still be easy to read and use, so that it feels part of the same world.

#### Acceptance Criteria

1. THE Ledger panel SHALL show Velvet (dark red velvet with soft folds, CSS gradients only) behind a Parchment sheet (aged paper, CSS gradients only) inside an ornate Gold_Frame (CSS borders, gradients and pseudo-elements only); no image file SHALL be used.
2. THE plain numbers in Cells SHALL use the handwritten face (Caveat) at least 26 pixels; formula text SHALL stay in the monospace face at least 16 pixels; column letters and row numbers SHALL use IM Fell English.
3. THE selected Cell SHALL glow cyan (a cyan border and outer glow) and keep the thick outline and corner square of Spec 2, so selection is not shown by colour alone.
4. WHILE the Haunted_State is on, EVERY Cycle_Member Cell SHALL glow red and keep its LOOP stamp.
5. ALL text in the Ledger SHALL have a contrast ratio of at least 4.5:1 against what is behind it, including text on the Velvet, the Parchment and a glowing Cell; a unit test SHALL check the colour pairs.
6. THE Ledger SHALL keep every accessibility feature of Specs 1 to 3: keyboard navigation, the Formula_Bar as a real text input, the Live_Region, the visibly different selection, focus and hover indicators, the 44 by 44 pixel button minimum, and reduced motion.
7. THE Ledger SHALL fit in its 384 by 720 pixel column at 1280 by 720 with nothing cut off, for the 3 by 3 Levels and the 6 by 6 Sandbox.
8. THE Ledger controls (Mute, Music, Volume, Reduced motion) SHALL stay visible and reachable with Tab, restyled in brass on the Velvet.

### Requirement 13: Click the Hotel to Play

**User Story:** As a player who has never used a spreadsheet, I want to build formulas by clicking the rooms, so that I can play with the mouse alone.

#### Acceptance Criteria

1. WHEN the Player clicks a Slot in the Hotel and the Draft does not start with `=`, THE Game SHALL select that Slot's Cell, as if the Cell were clicked in the Ledger.
2. WHEN the Player clicks a Slot in the Hotel and the Draft starts with `=`, THE Ledger SHALL insert that Slot's Cell name into the Draft at the cursor (replacing any selected text), SHALL place the cursor after it, and SHALL keep the Formula_Bar focused and the selection unchanged.
3. WHEN the Player presses on one Slot and releases on a different Slot while the Draft starts with `=`, THE Ledger SHALL insert a range from the first to the second Cell; IF the two Cells are not in one row or one column, THEN the range SHALL follow the longer direction from the first Cell (for example a press on A1 and release on C2 inserts `A1:C1`).
4. THE inserted range SHALL always be written with the Cell of the lower column letter or the lower row number first, as in the Ledger (a drag from C1 to A1 inserts `A1:C1`, a drag from B2 down to B1 in the Hotel inserts `B1:B2`).
5. WHEN the Player clicks a Cell in the Ledger while the Draft starts with `=`, THE Ledger SHALL insert the Cell name the same way instead of selecting the Cell.
6. A click in the Hotel SHALL NOT cancel the Draft: the Hotel canvas SHALL keep focus in the Formula_Bar while a Draft is open.
7. IF an insert would make the Draft longer than 64 characters, THEN THE Ledger SHALL NOT insert and the Guest of the clicked Room SHALL shrug.
8. THE insert and range logic SHALL be pure functions in `src/guide/` with unit tests.
9. THE Player SHALL be able to finish every Level with the mouse alone, using clicks on Rooms, Cells and the Formula_Buttons; the browser check SHALL prove it for all five Levels.
10. THE Hotel SHALL report clicks and drags as Cell addresses from static geometry only; it SHALL NOT read or change Cell text.

### Requirement 14: Formula Buttons

**User Story:** As a player, I want big friendly buttons for the parts of a formula, so that I never have to hunt for `=` or `(` on the keyboard.

#### Acceptance Criteria

1. THE Ledger SHALL show Formula_Buttons under the Formula_Bar: digits `0` to `9`, `=`, `SUM(`, `)`, `⌫` and `Enter ↵`, in at most two rows.
2. EACH Level SHALL show only the buttons it needs, from its `guide.buttons` list: Level 1 the digits, Level 2 `=`, Level 3 and Level 5 `=`, `SUM(` and `)`, Level 4 the digits and `=`; `⌫` and `Enter ↵` SHALL always show; the Sandbox SHALL show all buttons.
3. WHEN the Player presses a digit, `=`, `SUM(` or `)` button, THE Ledger SHALL insert its text into the Draft at the cursor, open an edit if none is open, and keep the Formula_Bar focused.
4. WHEN the Player presses `⌫`, THE Ledger SHALL delete the character before the cursor (or the selected text); WHEN the Player presses `Enter ↵`, THE Ledger SHALL commit exactly as the Enter key does.
5. THE `Enter ↵` button SHALL be large and green (white text, at least 4.5:1 contrast), and every Formula_Button SHALL be at least 44 by 44 pixels with an accessible name ("Insert 5", "Insert equals sign", "Delete one character", "Enter, commit the formula").
6. Typing on the keyboard SHALL still work exactly as before.
7. A button press SHALL NOT blur the Formula_Bar, so it SHALL NOT cancel the Draft.

### Requirement 15: One Instruction Line and Live Preview

**User Story:** As a player, I want one clear line that tells me what to do next and a preview of what my formula will do, so that I never have to read a paragraph.

#### Acceptance Criteria

1. THE Ledger SHALL show the Instruction_Line at the top of the Parchment, above the Formula_Bar, in a large face (at least 22 pixels, and 26 pixels for a line of at most 60 characters), at most three lines and at most 120 characters, saying the next action in plain words.
2. THE Instruction_Line SHALL replace the Night_Auditor's margin note paragraph; THE Night_Auditor's dry `notes.solved` remark SHALL show on the Complete_Card.
3. IN a Level with Guidance_Mode `steps`, THE Instruction_Line SHALL name the exact next action from the first unmet objective, the selection and the Draft, and SHALL update as the Player acts (for example "Click room B1.", then "Press = to start a formula.", then "Now click room A1.", then "Press Enter!").
4. IN a Level with Guidance_Mode `nudge`, THE Instruction_Line SHALL show the Level's opening Nudge; IN a Level with Guidance_Mode `goal`, it SHALL show the first unmet Goal_Label only.
5. WHILE the Haunted_State is on, THE Instruction_Line SHALL show the Spec 3 cycle note in the haunt ink; WHILE a hint is showing, it SHALL show the hint with a small lamp mark until the Player's next commit.
6. THE Instruction_Line SHALL be announced through the Live_Region when it changes because of a commit, a hint or the Tutorial, and SHALL NOT be announced on every keystroke.
7. WHILE the Player edits a Draft, THE target Room of the Draft's Cell SHALL show a Live_Preview: the value the Draft would give on the door plate in a faint style, a faint dashed outline of each Light_Path the Draft would create, and a faint Neon_Outline if the value would be above 0.
8. THE Live_Preview SHALL be computed by evaluating a copy of the Cells with the Draft in the wiring code; it SHALL NOT change any Cell, objective, note, tick, touched Cell or Star, and SHALL vanish on commit or cancel.
9. THE Live_Preview SHALL show nothing for a Draft that does not parse, and SHALL NOT make the Hotel haunted.
10. THE instruction templates SHALL live in `src/auditor/uiCopy.ts`, each at most 80 characters after filling.

### Requirement 16: Guided First Level

**User Story:** As a first-time player, I want Level 1 to hold my hand for three steps, so that I finish it in under 20 seconds without reading anything.

#### Acceptance Criteria

1. WHEN Level 1 starts unsolved in the `playing` phase for the first time in a page load, THE Game SHALL run the Tutorial in three steps, each a Coach_Mark.
2. Step 1 SHALL say "Click my room!" in the ghost's Speech_Bubble and SHALL ring room B2 in the Hotel and Cell B2 in the Ledger.
3. Step 2 SHALL say "Type any number." and SHALL ring the Formula_Bar and the digit buttons.
4. Step 3 SHALL say "Press Enter!" and SHALL ring the `Enter ↵` button.
5. EACH step SHALL advance only when the Player does its action: Step 1 when the Player clicks room B2 or Cell B2; Step 2 when the Draft in B2 holds a number above 0; Step 3 when the Player commits it; a Player who does a later step's action first SHALL skip ahead to it.
6. WHEN the Player moves the selection away from B2 during Step 2 or 3, THE Tutorial SHALL go back to Step 1; WHEN the Draft no longer holds a number above 0 during Step 3, it SHALL go back to Step 2.
7. EACH Coach_Mark SHALL dim the rest of the screen (to at most 55% brightness), draw a glowing ring around the target and an animated Pointing_Hand pointing at it; the dim layer SHALL NOT block clicks or keys anywhere.
8. A Skip_Link "Skip tutorial" SHALL be visible during every step, reachable with Tab, and SHALL end the Tutorial at once.
9. THE Tutorial SHALL be an inline overlay, not a modal dialog: no `role="dialog"`, no focus trap; each step's line SHALL be announced through the Live_Region.
10. THE Tutorial SHALL NOT start again after it ends or is skipped, including after Restart, during the same page load.
11. THE Tutorial step logic SHALL be a pure function in `src/guide/` with unit tests, and Level 1 SHALL mark it with `guide.tutorial: true`.
12. WHILE reduced motion is on, THE Pointing_Hand and the ring SHALL NOT move.
13. THE browser check SHALL time a first play of Level 1 with the mouse alone and SHALL find it under 20 seconds.

### Requirement 17: Gentle Failure, Hints and Difficulty

**User Story:** As a player, I want a wrong answer to tell me what went wrong, and hints that grow with the level, so that I am never stuck and never handed everything.

#### Acceptance Criteria

1. WHEN a commit leaves the Level unsolved and the Hotel calm, THE Guest of the first unmet objective's Room (or else the first Guest) SHALL say a Failure_Line in its Speech_Bubble for 6 seconds that names what happened and what to try, for example "That lit my room, but I wanted to walk to B1. Start with =."; the Failure_Line SHALL also be announced through the Live_Region. A commit that creates a Cycle gets the Spec 3 cycle note instead, and the Easter egg `13` gets the Easter egg note.
2. THE Failure_Line SHALL be chosen by a pure function from the first unmet objective, the committed text's kind (empty, number, reference, SUM, unreadable) and the evaluated values, and the templates SHALL live in `src/auditor/uiCopy.ts`, each at most 80 characters after filling.
3. THE Failure_Lines of Levels with Guidance_Mode `nudge` or `goal` SHALL NOT contain a Formula_Answer.
4. WHEN a Level has two Wrong_Tries and no hint is showing, THE Hint_Button SHALL pulse (a shape and motion change as well as colour); WHEN it has three, THE hint SHALL open by itself, once, as if the Hint_Button were pressed.
5. THE Wrong_Try count SHALL reset when a Level loads or restarts, and a commit that is the Easter egg `13` SHALL count as a Wrong_Try only if the Level is unsolved after it.
6. THE 20-second idle timer SHALL play the nudge bell and make the Hint_Button pulse; it SHALL NOT open the hint by itself (this changes the Spec 1 rule and is logged).
7. IN Levels 1 to 3 (Guidance_Mode `steps`), THE Instruction_Line SHALL tell the Player exactly what to do, and the Hint_Button SHALL show the Level's `notes.hint`, which holds the exact answer; this replaces Spec 3 Requirement 11 for Levels 1 to 3 where the two differ.
8. IN Level 4 (Guidance_Mode `nudge`), THE Game SHALL give the goal and one Nudge (the opening note); the Hint_Button SHALL show the `notes.hint` Nudge and SHALL never show a Formula_Answer.
9. IN Level 5 (Guidance_Mode `goal`), THE Game SHALL give only the goal; the first Hint_Button press SHALL show the `notes.hint` Nudge and the second and later presses SHALL show `guide.answer`, which names one working formula.
10. THE Level_Schema SHALL accept an optional `guide` object with `mode` (`"steps"`, `"nudge"` or `"goal"`), `buttons` (a list of distinct values from `"digits"`, `"="`, `"SUM("`, `")"`), `tutorial` (a boolean) and `answer` (a string of at most 120 characters); THE validator SHALL reject a bad value with the exact field path (`guide.mode`, `guide.buttons[j]`, `guide.tutorial`, `guide.answer`); a Level without `guide` SHALL behave as `{ mode: "goal" }` with every button.
11. `schemaVersion` SHALL stay `1`, every Spec 1 to 3 Level file SHALL still validate, and the Level data test SHALL allow a Formula_Answer only in `notes.hint` of Levels 1 to 3 and in `guide.answer`.

### Requirement 18: Stars

**User Story:** As a player, I want stars for a good solve, so that I have a reason to play cleanly and quickly.

#### Acceptance Criteria

1. WHEN a numbered Level is solved, THE Game SHALL award Stars: one for solving it, one more if no hint was shown in that attempt, and one more if the Level_Clock is under 60 seconds.
2. THE Level_Clock SHALL start when the Level attempt starts (Start, Next room, Restart or load in the `playing` phase) and SHALL stop when the solved hook fires; THE clock SHALL be injected so that tests can control it.
3. A hint SHALL count as shown when the Player presses the Hint_Button or the hint opens by itself after three Wrong_Tries; the idle pulse SHALL NOT count.
4. THE Complete_Card SHALL show the Stars as three star shapes, filled or hollow, with a text equivalent ("2 of 3 stars"), the reason for each missing Star in plain words, the Night_Auditor's `notes.solved` remark and the "Next room" button.
5. THE End_Card SHALL show the Stars of Level 5 and the total over the five Levels ("11 of 15 stars").
6. WHEN the Player restarts a Level, THE attempt SHALL start fresh (clock, hint and Wrong_Tries), and a later solve SHALL keep the best Stars for that Level.
7. THE Stars SHALL be held in memory only, SHALL NOT be saved, and SHALL NOT be awarded in the Sandbox or for a Level that started solved through the debug query.
8. THE Star rules SHALL be a pure function in `src/guide/` with unit tests.

### Requirement 19: Title Backdrop and Cards

**User Story:** As a player, I want the opening screen to show the painting the game is based on, so that the first impression matches the art.

#### Acceptance Criteria

1. THE Developer SHALL copy the Concept_Art to `public/concept-art.jpg` (or `.webp`), at most 1600 pixels wide and under 600 KB, using a tool already on the machine and no new npm dependency.
2. WHILE the Phase is `title`, THE Game SHALL show the Title_Backdrop across the whole 1280 by 720 frame, darkened by a navy scrim so that the Title_Card stays readable, with the Ledger hidden behind it and inert.
3. THE Title_Card SHALL be restyled as Parchment in a Gold_Frame; all its text SHALL have at least 4.5:1 contrast, and it SHALL keep its Spec 2 copy, pictures and Start button, plus the loading line of Requirement 6.2.
4. THE Complete_Card and End_Card SHALL use the same Parchment and Gold_Frame style, stay inline (`role="region"`), and keep their slide and reduced-motion rules.
5. IF the Title_Backdrop fails to load, THEN THE Title_Card SHALL show over the live Hotel as before.
6. THE README SHALL state that the title backdrop is AI-generated concept art made by the author and that everything else in the game is generated in code, apart from the credited CC0 models; THE README disclosure and `docs/asset-provenance.md` and the asset provenance note in `docs/kiro-development.md` SHALL say the same.

### Requirement 20: Reduced Motion and Accessibility

**User Story:** As a player who is sensitive to motion or uses a keyboard or screen reader, I want every new effect to stay safe and usable.

#### Acceptance Criteria

1. WHILE reduced motion is on, THE Game SHALL show the end state of every new animation: no camera Drift, no cloud or fog drift, no Neon_Outline pulse, no Light_Path trail, no moving Loop_Ring arrows, no Pointing_Hand motion, no star reveal animation, no shutter swing.
2. Colour SHALL never be the only signal: the Neon_Outline selection uses thickness and pulse, the Light_Path direction uses its draw and trail, the Loop_Ring uses arrows, the Ledger cycle Cells keep the LOOP stamp, the Stars have a text equivalent, and the hint pulse changes shape.
3. EVERY new control (Formula_Buttons, Skip_Link) SHALL be a real button reachable with Tab, with an accessible name and a visible focus indicator.
4. THE Game SHALL add no modal dialog; the Tutorial and the cards SHALL stay inline.
5. THE Haunted_State rules of Spec 3 SHALL stay: no flash faster than three per second, every flash a smooth swell, no shake under reduced motion.

### Requirement 21: Verification, Tests and Documentation

**User Story:** As a developer, I want proof that the repaint matches the art and that new players can play, so that the submission is credible.

#### Acceptance Criteria

1. THE Repository SHALL contain unit tests for the Tutorial step logic, the Reference_Insert and Range_Drag logic and the Star rules, as the brief asks, and also for the Instruction_Line, the Failure_Lines, the Hint_Ladder, the `guide` validation, the Model_Manifest and loader, the Room_Set choice, the camera framing and the Ledger colour contrast.
2. EACH property test SHALL run at least 100 iterations and name its design property number and the requirements it validates.
3. THE static tests SHALL still pass, and the import-boundary test SHALL also check that `src/guide/` is pure (no value import of `three`, `src/ui/`, `src/audio/`, `src/evaluator/` or `src/level/`, and no `window.` or `document.`).
4. THE Developer SHALL capture with the Browser_Checker at 1280 by 720 into `docs/screenshots/`: `mansion-title.png`, `mansion-level1-lit.png`, `mansion-level2-solved.png` (the cyan Light_Path), `mansion-level4-haunted.png` (the pink Loop_Ring) and `mansion-level5-solved.png`.
5. FOR each screenshot, THE Developer SHALL put it next to the Concept_Art, list the differences, fix the biggest one and record what was fixed in the Dev_Log.
6. IN the browser check, THE Developer SHALL click "Mute" before any other interaction, SHALL play all five Levels with the mouse only, and SHALL close the page when done.
7. THE Developer SHALL record the average frame rate over 5 seconds at 1280 by 720 in the title view, Level 1 lit, Level 4 haunted and Level 5 solved, with the machine description, in `docs/kiro-development.md`, and SHALL fix or report anything under 30.
8. THE README SHALL describe the guided first level, clicking rooms, the Formula_Buttons, the Stars, the new `guide` Level field, the changed idle hint and the model credits.
9. THE Dev_Log SHALL receive a dated entry for each prompt used, decision made, bug caught and surprise that actually occurred, including the licence check result.
10. WHEN the last task is done, THE Developer SHALL push, confirm the Pages workflow succeeds and the live URL loads, and then stop for the user's review.

### Requirement 22: Steering Documents

**User Story:** As a developer, I want the steering docs to describe the mansion look and guided play, so that later specs build on the art direction and not on the old candy look.

#### Acceptance Criteria

1. THE `visual-design.md` steering doc SHALL describe the night palette, the Mansion Shell, the models and their limits, the light and camera, the three signature effects, the Ledger look, the guided play, the Title_Backdrop and the updated reduced-motion list, and SHALL keep its conditional inclusion front matter.
2. THE `visual-design.md` steering doc SHALL keep the Spec 3 Haunted_State rules and every "banned always" rule, and SHALL state the updated luminance rule for the night sky.
3. THE `product.md` steering doc SHALL update the pitch, the mood, how it plays, the design principle, the hard rules (the CC0 models and the Title_Backdrop as the only non-code art) and the roadmap, and SHALL keep its always-included front matter.
4. THE `product.md` roadmap SHALL list this spec as Spec 4 "Mansion" and move the remaining error types, guest puzzles and the finished hotel to Specs 5 and 6.
5. THE `tech.md`, `structure.md` and `auditor-voice.md` steering docs SHALL stay unchanged by this spec; where this spec adds a module or directory, the design SHALL state how it fits their rules.
6. THE steering updates SHALL be committed together with this spec, before the first code task starts, and no file under `.kiro/settings/` or `.kiro/hooks/` SHALL change.
