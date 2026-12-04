# Requirements Document

Written after the build to document two brief-driven passes. The work was done first, from the local briefs `handovers/18-More-Rounds-Brief.md` and `handovers/19-Main-Menu-Button-Brief.md` (not committed), and recorded in `docs/kiro-development.md`. This spec was written afterwards from those briefs, the commits and the tests, so that the work has the same requirements, design and tasks as the other specs. It was not written before the code.

## Introduction

Spec 5, "More rounds", of Cell 13: The Hotel That Calculates. After the Mansion spec the game had five levels and ended in a free-play sandbox. The owner said: "We are not building a sandbox. We have levels to play. Create a few more rounds to make it engaging." A second note followed: "When we enter a level or free play, there is no way back to the main menu. Add a button, ask to confirm, then go back."

This spec covers both passes: three new levels (eight in all), an ending with Play again, a short solve moment for three levels, a Menu button with a confirm card, saved progress with Continue and Start over, and the Free play label. Fixes from the final review (handover 20) that guard the new ending and mark every loop Cell are listed in Requirements 8 and 9.

Out of scope: changes to the evaluator grammar, new objective kinds that the levels do not need, new sound types, and saving the cells of an unfinished level.

## Glossary

Terms from Specs 1 to 4 keep their meaning (Game, Level, Cell, Room, Guest, Objective, Stored_Solution, Title_Card, Complete_Card, End_Card, Sandbox, Phase, Stars, Hint_Ladder, Formula_Buttons, Instruction_Line, Reception desk, Finale, Shadow_Figure). Additions:

- **Level_Moment**: a short solve effect of one level, played with the confetti before the Complete_Card.
- **Menu_Button**: the button in the desk's icon row that leads back to the Title_Card.
- **Confirm_Card**: the parchment card that asks "Leave this room and go back to the main menu?".
- **Progress**: the best Stars per level and the highest level reached, saved under one `localStorage` key.
- **Debug_URL**: a page URL with any of the debug query parameters `level`, `solved`, `flash`, `title` or `haunted`.

## Requirements

### Requirement 1: Eight Levels in Order

**User Story:** As a player, I want more rounds between the corridor and the finale, so that the game teaches one idea at a time and lasts longer.

#### Acceptance Criteria

1. THE Game SHALL have eight levels in this order: 1 "Lights On", 2 "The Corridor", 3 "The Chain", 4 "The Long Table", 5 "The Loop", 6 "The Tower", 7 "The Séance", 8 "Cell 13".
2. THE level files SHALL be `levels/level-1.json` to `levels/level-8.json`, each `id` matching its number; the existing Long Table, Loop and Cell 13 files SHALL be renamed, not rewritten.
3. THE goal bar SHALL read "Level N of 8" with the level name.
4. THE debug query SHALL accept `level=1` to `8`; any other value SHALL fall back to Level 1.
5. EVERY level SHALL have a `guide` block and a Stored_Solution that solves it.
6. THE evaluator grammar SHALL NOT change.

### Requirement 2: Level 3, The Chain

**User Story:** As a player, I want to pass a value along two rooms, so that I learn a reference to a reference.

#### Acceptance Criteria

1. Level 3 SHALL start with A1 `3` and the porter with a suitcase in A1.
2. ITS goals SHALL be "Send the suitcase to B1" and "Then on to C1", as two `guestReachesRoom` objectives.
3. THE second goal SHALL be met only while C1 references B1 directly; C1 `=A1` SHALL NOT meet it.
4. THE porter SHALL walk the two corridors one after the other and stop in the last room whose hop is met.
5. THE Stored_Solution SHALL be B1 `=A1`, then C1 `=B1`. THE guide SHALL be `steps` with the `=` button.

### Requirement 3: Level 6, The Tower

**User Story:** As a player, I want to add up a column and then add up totals, so that I learn that a SUM can feed another formula.

#### Acceptance Criteria

1. Level 6 SHALL start with A1 `2`, A2 `5`, A3 `1` and the cellar B1 `4`.
2. ITS goals SHALL be B2 equal to 8 through a formula and C3 equal to 12 through a formula (`cellEqualsViaFormula`).
3. THE Stored_Solution SHALL be B2 `=SUM(A1:A3)`, then C3 `=SUM(B1:B2)`.
4. THE guide SHALL be `goal` with `=`, `SUM(` and `)`; the first Hint press SHALL nudge and the second SHALL show the answer.

### Requirement 4: Level 7, The Séance

**User Story:** As a player, I want a loop hidden inside a SUM, so that I learn that a range can include its own cell.

#### Acceptance Criteria

1. Level 7 SHALL start with A1 `6`, B1 `=SUM(A1:C1)` and C1 `7`, so it opens haunted.
2. ITS goals SHALL be "Break the loop" (`noCycle`) and B2 equal to 13 through a formula (`cellEqualsViaFormula`).
3. AT least two answers SHALL work, for example B1 cleared with B2 `=SUM(A1:C1)`, or B1 `7` with B2 `=SUM(A1:B1)`.
4. THE guide SHALL be `goal` with the digits, `=`, `SUM(` and `)`; the first Hint press SHALL say "One room is counting itself." and the second SHALL show an answer.

### Requirement 5: The Ending

**User Story:** As a player, I want the game to end on the finale and let me play again, so that the last level feels like an ending.

#### Acceptance Criteria

1. AFTER Level 8 the End_Card SHALL say "Cell 13 is open. You built the hotel.", show the Star total out of 24 and have one main button, **Play again**.
2. Play again SHALL load Level 1 in play and reset the Stars to 0.
3. THE End_Card SHALL NOT offer the Sandbox.
4. THE Sandbox SHALL open only from a small **Free play** link on the Title_Card under Start. Its code and tests SHALL stay.
5. THE Level 8 solved note SHALL point at Play again.

### Requirement 6: Level Moments

**User Story:** As a player, I want each round to end a little differently, so that the rounds do not blur together.

#### Acceptance Criteria

1. A level MAY have an optional `moment` field; THE validator SHALL check it and name the exact field on failure.
2. Level 3 SHALL use `guestBow`: the porter drops his suitcase and bows.
3. Level 6 SHALL use `batsCircle` with the tower rooms: the celebration bats circle the tower.
4. Level 7 SHALL use `shadowTipHat`: the Shadow_Figure rises a little, tips his hat and sinks.
5. EVERY Level_Moment SHALL use effects that already exist, last under two seconds, play with the confetti before the Complete_Card, and add no sustained sound.
6. WHILE reduced motion is on, THE Level_Moment SHALL NOT play.

### Requirement 7: Back to the Main Menu and Saved Progress

**User Story:** As a player, I want to leave a level for the main menu and come back later, so that I am never stuck in a level.

#### Acceptance Criteria

1. THE desk's icon row SHALL show a **Menu** button directly after Restart, in every level and in free play, with the visible label "Menu", the accessible name "Back to main menu" and the size of the other icons.
2. WHEN the Player presses Menu, THE Game SHALL show the Confirm_Card "Leave this room and go back to the main menu?" with **Stay** (focused first) and **Main menu**. It SHALL be an inline region, not a dialog.
3. Stay and Escape SHALL close the Confirm_Card and change nothing. WHILE it is open, Tab SHALL cycle between its two buttons and the desk SHALL be inert. WHEN it closes, focus SHALL return to the Menu button.
4. Main menu SHALL show the Title_Card and drop the cells of the unfinished level; the Stars and the highest level reached SHALL be kept.
5. THE Game SHALL save Progress under the `localStorage` key `cell13.progress` as `{ v: 1, highestLevel, stars }`; empty Progress SHALL remove the key.
6. IF the storage is missing, blocked or holds bad data, THEN THE Game SHALL start with no Progress and SHALL never throw; reading `window.localStorage` itself SHALL be guarded.
7. WITH saved Progress past Level 1, THE Title_Card SHALL show **Continue (Level N)** as the main button and a smaller **Start over**; Continue SHALL load Level N fresh; Start over SHALL clear Progress and play Level 1. Without such Progress the Title_Card SHALL be unchanged.
8. Play again SHALL clear Progress.
9. A Debug_URL SHALL neither read nor write Progress.
10. IN free play the goal tag SHALL read "Free play" and the ghost line "No goal here. Build anything you like."

### Requirement 8: Guards Around the Ending (handover 20)

**User Story:** As a player, I want the end card to come every time I solve the last level, so that the ending is never lost.

#### Acceptance Criteria

1. FROM the moment a level is solved until its Complete_Card or End_Card is dismissed, THE reception desk SHALL be inert, so no edit can cancel the celebration or the Finale.
2. IF the level is restarted or left before its card shows, THEN no card SHALL show, the level SHALL NOT be skipped and the desk SHALL be free again.
3. A celebration that ends after the Player has gone to the menu SHALL NOT complete the level loaded since.

### Requirement 9: Every Loop Cell Is a Loop Member (handover 20)

**User Story:** As a player, I want every room on a loop to glow red and join the ring, so that I can see the whole loop I have to break.

#### Acceptance Criteria

1. THE Evaluator SHALL list a Cell in `cycleMembers` exactly when it can reach itself by following its dependencies, whatever order the Cells are visited in.
2. A Cell that only reads a loop SHALL keep value 0 and a cycle diagnostic but SHALL NOT be listed as a member.
3. EVERY member Cell's key SHALL glow red at the desk, and every member Room SHALL join the loop ring.
4. THE evaluator grammar SHALL NOT change, and a 36-Cell Grid SHALL still evaluate in under 16 ms.
