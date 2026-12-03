# Requirements Document

## Introduction

Spec 3, "Haunting", of Cell 13: The Hotel That Calculates. The play-test verdict on the Charm build was: it works and looks friendly, but it is over in 30 seconds, every ghost tells the player the exact answer, and nothing is scary. It is a Halloween game. It needs frights, a real puzzle and a payoff for the name "Cell 13".

This spec keeps the cosy cartoon look as the **calm state** and adds a **haunted state** as the contrast. The fright is the contrast: when a spreadsheet error (a circular reference) appears, the hotel goes dark red, red eyes open in the windows, a huge shadow figure rises behind the roof and lightning flashes. Fix the error and the hotel sighs and relaxes. The haunting is scary-fun, short, always fixable, and never gory.

The spec covers six areas: the haunted state; two new levels with real puzzles (Level 4 "The Loop", Level 5 "Cell 13"); the finale (a hidden thirteenth room, the Auditor's shadow tips his hat, the end card); no more free answers (ghost wishes, opening notes and hints stop showing formulas); a calmer-but-moodier idle hotel (far lightning, a bat across the moon, sleepy eyes, ground fog); and the debug query, screenshots and docs. All game logic, tests and the one-way data flow from Specs 1 and 2 stay. No new formula feature is added.

Source material: the local brief `handovers/12-Spec-3-Haunting-Brief.md` (not committed to the Repository). This spec is self-contained; every section of the brief is covered here. Where the brief and the Spec 2 steering docs disagree, this spec and the updated `product.md` and `visual-design.md` win.

Design principle for this spec: **a calm hotel, a scare you can fix, and a puzzle you have to think about.** The Player always has a next step, but the ghosts no longer read the answer out.

Out of scope: new operators (no `+`, `-`, `IF`), `#REF!` and the other error types, more than five levels, saved progress, undo, mobile layout work, new dependencies, and any audio or image files.

## Glossary

Terms defined in Specs 1 and 2 (Game, Ledger, Hotel, Dollhouse, Slot, Empty_Slot, Cell, Grid, Evaluator, Evaluation_Result, Level, Level_Schema, Stored_Solution, Room, Guest, Cute_Ghost, Trait, Ribbon, Glide, Speech_Bubble, Wish, Goal_Bar, Goal_Item, Goal_Label, Target_Cell, Formula_Bar, Hint_Button, Restart_Button, Complete_Card, End_Card, Sandbox, Phase, Night_Auditor, Auditor_Note, Live_Region, Audio_Engine, Music_Scheduler, Waltz, Effect_Sound, Browser_Checker, Dev_Log, Palette, Juice, Confetti, Sparkles, Reduced motion, Steering_Docs) keep their meaning. Additions:

- **Cycle**: A chain of references (or a SUM range containing its own Cell) that loops back on itself. The Evaluator marks every Cell in or depending on it with a `cycle` diagnostic and the value 0 (Spec 1).
- **Cycle_Member**: A Cell that sits on a Cycle itself, not one that only reads a Cell on a Cycle.
- **Haunting**: The Hotel's reaction to a Cycle.
- **Haunted_State**: The Scene_State flag `haunted.active`. It is true exactly while the Evaluation_Result has at least one Cycle_Member, or while the debug override is on.
- **Calm_State**: Every moment when the Haunted_State is off.
- **Loop_Rooms**: The Rooms whose Cell is a Cycle_Member, in Grid order. Under the debug override with no real Cycle, every Room.
- **Haunt_Sky**: The deep red-black sky of the Haunted_State.
- **Red_Eyes**: A pair of red eyes that opens in an unlit window of the Haunted_State and blinks.
- **Sleepy_Eyes**: A pair of half-closed cream eyes in an unlit window of the Calm_State that follows the selected Cell.
- **Shadow_Figure**: The huge shadow of the Night Auditor (tall hat, two white eyes) that rises behind the roof in the Haunted_State.
- **Storm**: The two or three lightning flashes with a short screen shake at the start of a Haunting.
- **Thunder**: The soft low Effect_Sound of a filtered noise roll.
- **Uh_Oh_Motif**: The short descending two-note music-box phrase played when a Haunting starts.
- **Haunted_Waltz**: The slower, lower variation of the Waltz that plays during the Haunted_State.
- **Frightened_Face**: The Cute_Ghost face with wide eyes, a small round mouth and a sweat drop, worn by Guests in Loop_Rooms.
- **Far_Lightning**: A faint flash on the horizon in the Calm_State, with no shake.
- **Moon_Bat**: A bat that crosses the moon in the Calm_State.
- **Ground_Fog**: Light, soft fog drifting at the base of the Hotel.
- **Thirteenth_Room**: The hidden room that unfolds on the roof when Level 5 is solved, lit gold, with a brass plate "13".
- **Finale**: The sequence that plays when a Level with `finale` set is solved: the Thirteenth_Room unfolds, the Guests fly up to it, the Shadow_Figure tips his hat, bats burst and big Confetti falls.
- **Start_Cell**: The Cell that is selected, with the cursor in the Formula_Bar, when a Level starts.
- **Formula_Answer**: The exact formula text that solves a Level, for example `=SUM(A1:C1)`.
- **Nudge**: A hint that points at the idea but names no Formula_Answer.
- **noCycle**: The objective kind met while the Evaluation_Result has no Cycle diagnostic.
- **roomsLit**: The objective kind met while every named Room is lit.
- **cellEqualsViaFormula**: The objective kind met while a named Cell equals a given value and depends on at least one other Cell.

## Requirements

### Requirement 1: Continuity, Scope and Repository Rules

**User Story:** As a developer, I want Specs 1 and 2 kept intact and this spec kept small, so that the haunting cannot break the game.

#### Acceptance Criteria

1. WHEN `npm test` runs after any task in this spec, THE Repository SHALL pass every Spec 1 and Spec 2 test that this spec does not intentionally change.
2. WHERE a task intentionally changes a Spec 1 or Spec 2 behaviour (the shooting star, the Ledger start selection, the cycle note, the End_Card text, the Level 2 and Level 3 copy), THE Developer SHALL update the affected test in the same task and say so in the Dev_Log.
3. THE Game SHALL keep the one-way data flow `Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`.
4. THE Hotel SHALL read only `SceneState` and static Level geometry, and SHALL NOT parse or compute formulas.
5. THE Game SHALL add no runtime or development dependency beyond Vite, TypeScript, Three.js, Vitest, fast-check and their type packages.
6. THE Game SHALL load no image, model or audio file; every picture, texture and sound SHALL be drawn or synthesised in code, and Thunder SHALL come from a noise buffer filled in code.
7. THE Game SHALL remain a static site with no backend, no accounts, no API keys and no runtime AI calls.
8. THE Game SHALL NOT use `Math.random` to choose a gameplay outcome; Guests, Traits, Loop_Rooms, Level numbers and the Level 5 answers SHALL come from Level JSON and the Evaluator; cosmetic particles, blinks and timing MAY use randomness.
9. WHEN a task in this spec is completed, THE Developer SHALL commit the changes for that task to the Repository.
10. THE Developer SHALL leave the five Levels and the Sandbox playable and the Game shippable after every task, and SHALL leave `npm test` and `npx tsc --noEmit` green.
11. THE Developer SHALL NOT commit anything under `handovers/`.
12. THE Developer SHALL NOT add `+`, `-`, `IF`, `#REF!` or any other new formula feature, more than five Levels, saved progress or undo in this spec.
13. THE task list SHALL have at most 12 top-level tasks, numbered from 1, each on one line formatted `- [ ] N. Title`, with no checkbox sub-tasks.

### Requirement 2: Haunted State from Cycles

**User Story:** As a player, I want the hotel to react to a loop in my formulas, so that a spreadsheet error is something I can see and use.

#### Acceptance Criteria

1. THE Evaluator SHALL return, in the Evaluation_Result, the list of Cycle_Members in Grid order, and the list SHALL be empty when there is no Cycle.
2. WHEN the Evaluation_Result has at least one Cycle_Member, THE Scene_State SHALL set `haunted.active` to true; OTHERWISE `haunted.active` SHALL be false.
3. THE Scene_State SHALL list `haunted.loopRoomIds`: the ids of the Rooms whose Cell is a Cycle_Member, in Grid order, and the list SHALL contain no Room that is not a Cycle_Member.
4. WHEN a Cell holds a Cycle, for example `=B2` in B2, or A1 `=B1` with B1 `=A1`, THE Game SHALL treat it as a Cycle in any Level, including the Sandbox.
5. THE Scene_State SHALL carry `haunted.startTick` and `haunted.endTick`, each rising by one when the Haunted_State turns on or off, so the Hotel and the Audio_Engine can tell a new Haunting from a re-render.
6. WHEN the debug override `haunted=1` is on, THE Scene_State SHALL report `haunted.active` as true, with every Room in `loopRoomIds`, until the Player's first commit; after that THE Scene_State SHALL follow the real Evaluation_Result.
7. WHILE the Haunted_State is on, THE Game SHALL hold the solved hook: WHEN every objective is met and the Haunted_State is on, THE Game SHALL wait and SHALL fire the solved hook once, at the first state in which every objective is met and the Haunted_State is off.
8. THE derivation SHALL be a pure function of the Level, the Evaluation_Result, the objective report and the debug override, with no DOM and no Three.js.
9. THE Haunted_State SHALL NOT change any Cell value, objective result or diagnostic; it only changes what the Hotel, the Audio_Engine, the Night_Auditor and the Ledger show.

### Requirement 3: The Haunting Look

**User Story:** As a player, I want a Haunting to be a real scare in a cartoon style, so that errors feel like events.

#### Acceptance Criteria

1. WHEN the Haunted_State turns on, THE Hotel SHALL turn every lamp off and SHALL change the sky from the violet-to-indigo Palette gradient to the Haunt_Sky (deep red-black) over 0.5 seconds.
2. WHEN the Haunted_State turns on, THE Hotel SHALL open one pair of Red_Eyes in every unlit window (every Slot, Room or Empty_Slot, without a lit lamp), and each pair SHALL blink every 2 to 5 seconds.
3. WHILE the Haunted_State is on, THE Hotel SHALL make every Room in `loopRoomIds` flicker its wall light, with a flicker no faster than 4 changes per second.
4. WHILE the Haunted_State is on, THE Guest of each Room in `loopRoomIds` SHALL spin in a loop between the Loop_Rooms in Grid order, SHALL wear a Frightened_Face, and, WHEN only one Loop_Room exists, SHALL spin in place.
5. WHEN the Haunted_State turns on, THE Hotel SHALL raise a Shadow_Figure behind the roof over 1 second: a tall hat, two white eyes, taller than the Hotel, with the Shadow_Figure body drawn behind the building and never in front of a Room or the Axis_Labels.
6. WHEN the Haunted_State turns on, THE Hotel SHALL run the Storm: lightning flashes three times, at 0.1, 0.5 and 0.9 seconds, each with a screen shake of at most 0.25 seconds, and no further flash or shake SHALL follow until the Haunted_State has turned off and on again.
7. WHEN the Haunted_State turns off, THE Hotel SHALL sink the Shadow_Figure over 1 second, close the Red_Eyes, return the sky over 0.5 seconds, and bring the lamps back one by one, 0.15 seconds apart in Slot order, each with a pop and Sparkles, and every Guest SHALL sigh (a short droop and rise).
8. WHILE the Haunted_State is on, THE Hotel SHALL keep every Room and Guest readable: Room walls and Guests SHALL stay at or above a relative luminance of 0.03, and only the Haunt_Sky and the Shadow_Figure MAY be darker.
9. WHILE the Haunted_State is on, THE Haunt_Sky and Shadow_Figure SHALL use only the colours named in `visual-design.md`, and THE Shadow_Figure SHALL cover no more than 40% of the panel area.
10. THE Haunting SHALL contain no blood, no gore, no weapons and no jump scare; the Shadow_Figure SHALL stay behind the building.
11. THE Haunting SHALL be shown by shape and motion as well as colour: the Red_Eyes, the Frightened_Face, the Shadow_Figure and the flicker are all shapes, so the state is readable without colour.
12. THE Hotel SHALL keep at least 30 frames per second at 1280 by 720 in the Haunted_State.

### Requirement 4: The Auditor in the Haunted State

**User Story:** As a player, I want the Night Auditor to tell me, in his dry voice, what went wrong, so that I can fix it.

#### Acceptance Criteria

1. WHILE the Haunted_State is on, THE Ledger SHALL show the Auditor_Note in an alarm red ink (`#c4161c`, at least 4.5:1 contrast on the paper), in a heavier stroke than the calm ink, and SHALL mark the Ledger root with `data-haunted`.
2. WHEN a commit creates a Cycle, THE Night_Auditor SHALL write a note that names a Cell on the loop, says in plain words that it waits on itself, and ends with the next thing to try, at most 120 characters, without naming a Formula_Answer.
3. THE global cycle note in `src/auditor/rules.ts` SHALL read: "{cell} waits on itself through the other cells. Change one cell in the loop, then press Enter."
4. WHILE the Haunted_State is on, THE Night_Auditor SHALL keep the cycle note as the reaction to every commit that leaves the Cycle in place.
5. WHEN the Haunted_State turns off, THE Ledger SHALL return the note to the calm ink and THE Night_Auditor SHALL write the Level's reaction note as before.
6. THE Live_Region SHALL announce the cycle note once when the Haunting starts and "The hotel is calm again" once when it ends.
7. THE cycle note, the haunted ink colour and the announcements SHALL live in a data module or in `src/auditor/rules.ts` and `src/auditor/uiCopy.ts`, not in rendering code.

### Requirement 5: Haunting Sound

**User Story:** As a player, I want a rumble and a worried tune when the hotel is haunted, without anything harsh.

#### Acceptance Criteria

1. WHEN the Haunted_State turns on, THE Audio_Engine SHALL play Thunder: filtered noise (a low-pass filter below 400 Hz), at most 1.4 seconds long, peak gain at most 0.1, ending in an exponential decay and a scheduled stop.
2. WHEN the Haunted_State turns on, THE Audio_Engine SHALL play the Uh_Oh_Motif 0.3 seconds after Thunder starts: two descending bell notes (E5 then C5), sine or triangle, each at most 0.5 seconds, peak gain at most 0.08.
3. WHILE the Haunted_State is on, THE Music_Scheduler SHALL play the Haunted_Waltz: the same 12 bars at 54 beats per minute and one octave lower, switched at the next bar line, with no gap or overlap.
4. WHEN the Haunted_State turns off, THE Music_Scheduler SHALL return to the normal Waltz at the next bar line.
5. WHILE the Haunted_State is on, THE Audio_Engine SHALL play no Room layer, so the music thins while the lamps are out; WHEN the Haunted_State turns off the layers SHALL return with the lamps.
6. THE Haunted_Waltz notes SHALL last at most 2 seconds, and the product `MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK` SHALL stay at or below 0.1.
7. THE Audio_Engine SHALL add no drone, no hum, no sustained tone, no square or sawtooth oscillator, and no sound above `EVENT_PEAK_CAP` (0.12); every started node SHALL end and be disconnected.
8. THE Audio_Engine SHALL stay the only module that creates an `AudioContext`; the noise buffer, the filter and the buffer source SHALL be created there.
9. WHILE the Game is muted, THE Audio_Engine SHALL play none of these sounds, and WHILE the music is off THE Haunted_Waltz SHALL not play.

### Requirement 6: Reduced Motion and Accessibility in the Haunting

**User Story:** As a player who is sensitive to motion or flashing, I want the haunting without shake or flashes, so that the game is safe to play.

#### Acceptance Criteria

1. WHILE reduced motion is on, THE Hotel SHALL NOT shake the screen, SHALL NOT run any lightning flash, and SHALL NOT blink the Red_Eyes.
2. WHILE reduced motion is on, THE Hotel SHALL still show the Haunt_Sky, the open Red_Eyes, the Shadow_Figure, the dimmed Loop_Rooms (steady, not flickering) and the Frightened_Faces, as end states with no animation.
3. WHILE reduced motion is on, THE Hotel SHALL show the Haunt_Sky and the Shadow_Figure at once, show the lamps off at once, and bring the lamps back at once when the Haunted_State turns off.
4. WHILE reduced motion is off, THE Hotel SHALL NOT flash more than three times in any one second, and each flash SHALL be a smooth swell of at least 0.2 seconds, never a hard on-off step.
5. THE Haunting SHALL be announced through the Live_Region as text, not by colour or sound alone.
6. THE Far_Lightning, the Moon_Bat, the Sleepy_Eyes, the Ground_Fog drift and the Finale SHALL also stop or show their end state under reduced motion.

### Requirement 7: New Objective Kinds

**User Story:** As a level author, I want objectives for "no loop", "all these rooms lit" and "this cell equals a number through a formula", so that Levels 4 and 5 can be plain JSON.

#### Acceptance Criteria

1. THE Level_Schema SHALL accept the objective `{ kind: "noCycle", label? }`, met while the Evaluation_Result has no Cycle diagnostic.
2. THE Level_Schema SHALL accept the objective `{ kind: "roomsLit", roomIds: string[], label? }`, met while every named Room's Cell has a value above 0.
3. THE Level_Schema SHALL accept the objective `{ kind: "cellEqualsViaFormula", cell, value, label? }`, met while the named Cell has the value `value`, has no Cycle diagnostic and depends on at least one other Cell.
4. THE objective `cellEqualsViaFormula` SHALL NOT be met when the Cell holds a plain number equal to `value`, even though the value matches.
5. THE objective `cellEqualsViaFormula` SHALL be met by any formula that gives `value` using only references and SUM, including a chain through helper Cells.
6. THE validator SHALL reject, with an exact field path: an empty `roomIds` or a `roomIds` entry naming no Room (`objectives[i].roomIds[j]`); a `cell` outside the Grid (`objectives[i].cell`); a `value` that is not an integer from 0 to 999 (`objectives[i].value`).
7. THE validator SHALL accept an optional Level field `finale` with the value `"thirteenthRoom"` and reject any other value at the path `finale`.
8. THE Goal_Item default sentences for the three new kinds SHALL live in `src/auditor/uiCopy.ts`.
9. THE function `nextTargetCell` SHALL return, for `roomsLit`, the Cell of the first unlit named Room; for `cellEqualsViaFormula`, its `cell`; and for `noCycle`, null.
10. THE function `guestWishes` SHALL give the Wish of every Guest in a named Room for an unmet `roomsLit`, and SHALL give no Wish for `noCycle` or `cellEqualsViaFormula`.
11. EVERY Spec 1 and Spec 2 Level SHALL still validate and solve unchanged by these additions.

### Requirement 8: Level 4 "The Loop"

**User Story:** As a player, I want a level that opens already haunted, so that I learn an error is something to solve.

#### Acceptance Criteria

1. THE Game SHALL provide `levels/level-4.json` with the name "The Loop", a 3 by 3 Grid, and `initialCells` A2 `=C2`, B2 `=A2` and C2 `=B2`.
2. THE Level SHALL have three Rooms, one in each of A2, B2 and C2 on floor 2, and one Guest in each Room with a different Trait.
3. THE Level SHALL have two objectives, in this order: `noCycle` with the label "Break the loop", and `roomsLit` over the three Rooms with the label "Light all three rooms on floor 2".
4. WHEN Level 4 loads, THE Hotel SHALL already be in the Haunted_State, with the Storm played once.
5. THE Level SHALL be solved by any correct fix: a plain number from 1 to 999 in any one of A2, B2 or C2, because the other two Cells then read it through the chain and all three light.
6. THE Level SHALL NOT be solved by a 0 or an empty Cell in the loop, because the Rooms must be lit.
7. THE Stored_Solution SHALL be `C2` = `5`, and THE existing Stored_Solution check SHALL pass for it.
8. THE Level SHALL have no Target_Cell pulse, because the player must work out where to change the loop; the Start_Cell SHALL be B2.
9. THE opening note, the hint, the solved note, the Wishes and the Goal_Labels SHALL be as in the design, none of them naming a Formula_Answer or the winning Cell.
10. WHEN the Player breaks the loop, THE Hotel SHALL go calm as in Requirement 3.7, the Goal_Items SHALL tick, and the Complete_Card SHALL follow after the Guests settle.

### Requirement 9: Level 5 "Cell 13"

**User Story:** As a player, I want a last puzzle with more than one right answer, so that I feel I worked it out myself.

#### Acceptance Criteria

1. THE Game SHALL provide `levels/level-5.json` with the name "Cell 13", a 3 by 3 Grid, `finale` set to `"thirteenthRoom"`, and `initialCells` A1 `4`, B1 `7`, C1 `9`, A2 `2`, B2 `6` and C2 `4`; C3 SHALL start empty.
2. THE Level SHALL have a Room in each of A1, B1, C1, A2, B2, C2 and C3, and three Guests.
3. THE Level SHALL have one objective: `cellEqualsViaFormula` for C3 with the value 13 and the label "Make C3 equal 13 with a formula. Typing 13 does not count."
4. AT LEAST two different formulas that use only references and SUM and are written in C3 SHALL make C3 equal 13, and the design SHALL state them: `=SUM(B1:B2)` (7 + 6) and `=SUM(C1:C2)` (9 + 4); `=SUM(B1:B3)` also gives 13 because B3 is empty.
5. NO initial Cell SHALL equal 13, so that no single reference such as `=A1` solves the Level, and the near misses SHALL stay wrong (for example `=SUM(A1:C1)` is 20, `=SUM(A2:C2)` is 12).
6. THE test suite SHALL enumerate every one-row and one-column Range outside C3 and check that at least two of them total 13.
7. WHEN the Player types 13 into C3, THE Level SHALL NOT be solved, the Easter egg note SHALL show, and every light SHALL blink once for 1 second as in Spec 1.
8. THE Stored_Solution SHALL be `C3` = `=SUM(B1:B2)`, and THE existing Stored_Solution check SHALL pass for it.
9. THE Target_Cell SHALL be C3 and the Start_Cell SHALL be C3.
10. THE opening note, the hint (a Nudge), the solved note, the Wishes and the Goal_Label SHALL be as in the design.
11. WHEN the Player creates a Cycle in Level 5, THE Haunted_State SHALL apply as in Requirement 3, and the solved hook SHALL wait as in Requirement 2.7.

### Requirement 10: The Finale and the Ending

**User Story:** As a player, I want a payoff for the name "Cell 13", so that finishing the game feels like an arrival.

#### Acceptance Criteria

1. WHEN a Level with `finale` set is solved and the Haunted_State is off, THE Hotel SHALL unfold the Thirteenth_Room on the roof over 1.2 seconds: lit gold, with a brass plate "13" drawn on a canvas texture.
2. WHEN the Finale starts, THE Hotel SHALL make every Guest fly up to the Thirteenth_Room along a rising arc over at most 2 seconds, with squash and stretch.
3. WHEN the Finale starts, THE Hotel SHALL raise the Shadow_Figure behind the roof (the Hotel is calm at this point, so the figure appears for this moment alone), SHALL have him tip his hat once over 1 second, and SHALL then sink him.
4. WHEN the Finale starts, THE Hotel SHALL burst bats and big Confetti from the roof, using the pooled particles (at most 200 at once, each gone within 4 seconds).
5. THE Audio_Engine SHALL play the fanfare and sparkle Effect_Sounds at the start of the Finale, and the Finale SHALL add no new sound type.
6. WHEN the Finale ends, THE Game SHALL show the End_Card with the text "Cell 13 is open. You built the hotel." and a button to open the Sandbox; a Finale Level SHALL NOT show the Complete_Card first.
7. THE Game SHALL NOT advance by itself; the End_Card appears after the Finale and waits for the Player.
8. WHEN the Player opens the Sandbox, THE Thirteenth_Room and the Shadow_Figure SHALL be gone and the Sandbox SHALL work as in Spec 2.
9. WHILE reduced motion is on, THE Hotel SHALL show the open Thirteenth_Room, the Guests at it and a steady brightening at once, and the End_Card SHALL appear with no sliding.
10. THE End_Card text SHALL live in `src/auditor/uiCopy.ts`.

### Requirement 11: No Free Answers

**User Story:** As a player, I want to work the answer out, so that the puzzles are puzzles.

#### Acceptance Criteria

1. THE Wishes in every Level file SHALL say what the Guest wants and SHALL NOT contain a Formula_Answer or any text of the form `=` followed by a letter.
2. THE `notes.opening` of every Level SHALL say what is wrong or wanted and SHALL NOT contain a Formula_Answer.
3. THE `notes.hint` of Levels 1 to 3 SHALL give the exact Formula_Answer (or, for Level 1, the number to type) and SHALL be shown only when the Player presses the Hint_Button or after the 20-second idle timer.
4. THE `notes.hint` of Levels 4 and 5 SHALL be a Nudge that contains no Formula_Answer and no text of the form `=` followed by a letter.
5. THE Level 2 and Level 3 `opening` notes and Wishes SHALL be rewritten to meet 11.1 and 11.2.
6. THE Goal_Labels SHALL name the goal and MAY name the Cells, but SHALL NOT contain a Formula_Answer.
7. EVERY note, Wish and Goal_Label SHALL keep its length limits (notes at most 120 characters, Wishes and labels at most 80), and every note SHALL still end with the next thing to try.
8. A data test over all Level files SHALL check 11.1 to 11.7.
9. THE Spec 2 Complete_Card and the Level `solved` notes MAY name the next step but SHALL NOT reveal the next Level's answer.

### Requirement 12: Level Start Selection and Focus

**User Story:** As a player, I want to type the moment a level starts, so that I do not have to find the cell first.

#### Acceptance Criteria

1. WHEN a Level starts, restarts or loads after the Next_Room_Button, THE Game SHALL select the Start_Cell and THE Ledger SHALL put the cursor in the Formula_Bar so the Player can type at once.
2. THE Start_Cell SHALL be the Target_Cell when the Level has one at start; OTHERWISE it SHALL be B2.
3. THE Start_Cell of Level 1 SHALL be B2, of Level 2 B1, of Level 3 B2, of Level 4 B2 (a Cell on the loop) and of Level 5 C3.
4. THE existing bug, where Level 2 starts with B2 still selected, SHALL be fixed and covered by a test.
5. WHEN the Phase is `title`, THE Game SHALL NOT move focus; WHEN the Player presses Start, THE Game SHALL apply 12.1 for Level 1.
6. THE Start_Cell logic SHALL be a pure function of the Level and the objective report.
7. THE Ledger SHALL NOT steal focus from the End_Card or the Complete_Card buttons while they show.

### Requirement 13: Mood in the Calm State

**User Story:** As a player, I want the idle hotel to have a little mischief, so that it feels alive and slightly spooky.

#### Acceptance Criteria

1. THE Hotel SHALL, every 20 to 40 seconds in the Calm_State, show Far_Lightning: a faint flash on the horizon behind the Hotel, at most a 15% brightening of the sky, 0.25 to 0.6 seconds, with no shake and no change to any Room.
2. THE Hotel SHALL, at the same moments, send a Moon_Bat across the moon in 2 seconds.
3. THE Far_Lightning and Moon_Bat SHALL replace the Spec 2 shooting star and warm brightening; the debug parameter `flash=1` SHALL still force one on the first frame.
4. WHILE the Calm_State is on, THE Hotel SHALL show one pair of Sleepy_Eyes in every unlit window of a Slot that holds no visible Guest, and the pupils SHALL look toward the selected Cell.
5. THE Sleepy_Eyes SHALL NOT duplicate a Guest: an unlit Room with a Guest keeps the Spec 2 drowsy Guest eyes.
6. THE Hotel SHALL show light Ground_Fog drifting along the base of the Hotel: soft translucent shapes with at most 0.25 opacity, never covering a Room, a Cell address, an Axis_Label or the Sign.
7. THE Ground_Fog SHALL tint slightly red in the Haunted_State at no more than 0.35 opacity.
8. THE Hotel SHALL keep at least 30 frames per second at 1280 by 720 with all of these on, in the Calm_State and the Haunted_State.
9. ALL these effects SHALL be drawn in code, stop under reduced motion, and use randomness only for cosmetic timing.

### Requirement 14: Debug Query and Level List

**User Story:** As a developer, I want to reach each new state by URL, so that I can screenshot and test it.

#### Acceptance Criteria

1. THE debug query SHALL accept `level` values 1, 2, 3, 4 and 5; any other value SHALL fall back to 1.
2. THE debug query SHALL accept `haunted` with values `0` and `1`; `1` SHALL force the Haunted_State until the first commit, and any other value SHALL fall back to `0`.
3. THE parameters `solved`, `flash` and `title` SHALL keep their Spec 2 behaviour; unknown or invalid values SHALL fall back to the defaults and never throw.
4. WHEN `solved=1` is used with `level=4` or `level=5`, THE Game SHALL apply that Level's Stored_Solution before the first render, and a Level 5 start SHALL show the Thirteenth_Room open without replaying the Finale.
5. THE Game SHALL load five numbered Levels, so the Goal_Bar SHALL read "Level N of 5" and the Sandbox SHALL stay unnumbered.
6. THE debug parameters SHALL be pure query parsing in `src/state/debugQuery.ts` with unit tests.
7. THE debug query SHALL NOT appear in any player-facing screen.

### Requirement 15: Verification, Tests and Documentation

**User Story:** As a developer, I want proof that the haunting is correct and looks right, so that the submission is credible.

#### Acceptance Criteria

1. THE Repository SHALL contain unit and property tests for: the Cycle_Members list, the Haunted_State derivation, the three new objective kinds, the Start_Cell, the Level 4 and Level 5 Stored_Solutions, the Level 5 answers, the data rules of Requirement 11, the Haunted_Waltz and the haunted Effect_Sounds.
2. EACH property test SHALL run at least 100 iterations and name its design property number and the requirements it validates.
3. THE tests for new Hotel parts SHALL use the fake canvas and fake timers of Specs 1 and 2; THE tests for the Audio_Engine SHALL use a fake `AudioContext` extended with a buffer, a buffer source and a biquad filter.
4. THE static tests SHALL still pass: no dynamic code in `src/evaluator/`, the import boundary, only `src/audio/engine.ts` creates an `AudioContext`, and no `role="dialog"` under `src/ui/`; THE import-boundary test SHALL cover any new pure module.
5. THE Developer SHALL capture, with the Browser_Checker at 1280 by 720, three screenshots into `docs/screenshots/`: `haunting-haunted.png` (the haunted hotel), `haunting-level4-start.png` and `haunting-level5-solved.png` (the Thirteenth_Room).
6. IN the browser check, THE Developer SHALL click the "Mute" button before any other interaction and close the page when done.
7. EACH screenshot SHALL be compared with `visual-design.md`, mismatches SHALL be listed and fixed, and a failing Browser_Checker SHALL be logged in the Dev_Log.
8. THE Developer SHALL record the average frame rate over 5 seconds at 1280 by 720 in the calm title view, the haunted Level 4 start, the calm Level 5 and the Level 5 solved state, with the machine description, in `docs/kiro-development.md`.
9. THE README SHALL describe five levels, the haunting, the new objective kinds and Level fields (`finale`, `noCycle`, `roomsLit`, `cellEqualsViaFormula`), and the debug parameters `level` (1 to 5) and `haunted`.
10. THE Dev_Log SHALL receive a dated entry for each prompt used, decision made, bug caught and surprise that actually occurred.
11. WHEN the last task is done, THE Developer SHALL push, confirm the Pages workflow succeeds and the live URL loads, and then stop for the user's review.

### Requirement 16: Steering Documents

**User Story:** As a developer, I want the steering docs to describe the haunted state and five levels, so that later specs do not drift back to either extreme.

#### Acceptance Criteria

1. THE `visual-design.md` steering doc SHALL describe the Calm_State and the Haunted_State, the Haunt_Sky and Shadow_Figure colours, the calm-state mood effects, the Finale, the haunted sound rules and the reduced-motion rules of this spec, and SHALL keep its conditional inclusion front matter.
2. THE `visual-design.md` steering doc SHALL keep every Spec 2 ban in the Calm_State and SHALL name the Haunted_State as the one exception for a dark red sky, red eyes and a Shadow_Figure, with a luminance floor and no gore.
3. THE `product.md` steering doc SHALL update the mood (cosy-spooky with a scary-fun contrast), the play description (five levels, the haunting, the ending), the hard rules and the roadmap to match this spec, and SHALL keep its always-included front matter.
4. THE `product.md` roadmap SHALL list this spec as Spec 3 "Haunting" and move the remaining error types, guest puzzles and the finished hotel to Specs 4 and 5.
5. THE `tech.md`, `structure.md` and `auditor-voice.md` steering docs SHALL stay unchanged by this spec; where this spec adds a module or directory, the design SHALL state how it fits their rules.
6. THE steering updates SHALL be committed together with this spec, before the first code task starts.
