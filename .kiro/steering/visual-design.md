---
inclusion: fileMatch
fileMatchPattern: ["src/ui/**", "src/audio/**", "**/*.css", "index.html", "public/**"]
---

# Visual design

The look: a friendly haunted dollhouse hotel, like a children's Halloween picture book, beside a paper accountant's ledger. Playful, colourful, cute and bouncy. Cosy-spooky, never scary, never gory, never dark and muddy. A judge should want to screenshot it.

`docs/reference/cell-13.png` is an AI-generated concept image from the first direction. Use it for the dollhouse idea only. Its dark mood is retired. Never ship it or trace it.

## Principle: a happy answer and a clear next step

- Light, colour and a friendly surprise are the default. There is no dread.
- Every action answers back at once: a bounce, a pop, a sparkle, a cheer or a gentle shrug.
- The Player always knows what to do next: the goal bar, the pulsing target cell, the ghost's speech bubble, the hint button and the Night Auditor's note.
- Banned: near-black scenes, murky fog, film grain, scary silhouettes or eyes in the dark, flickering that could read as scary, harsh or droning sound.

## Scene: the dollhouse

- A front-on cutaway dollhouse that fills about 85% of the hotel panel. The camera is fixed, front-on, with a slight downward tilt (about 8 degrees). No free camera, no Player movement, no controls.
- It always shows the whole grid of the level as rooms: 3 columns by 3 floors for Levels 1 to 3, so each room matches one ledger cell by position. Row 1 is the bottom floor. Column letters run along the bottom and floor numbers up the side, so B2 reads as "column B, floor 2".
- Rooms are large: at least 140 px wide at 1280 by 720 (at least 100 px in the 6 by 6 sandbox). Every room is visible at once.
- Cells without a room are furnished empty slots, unlit, with a muted cell name. The Cell name is painted on each room floor (canvas texture with the self-hosted font, never `TextGeometry`).
- A room can be widened (Level 3's dining room covers three slots when it holds a SUM) and seats one ghost per summed cell.
- Roof: a crooked chimney that puffs small clouds, a few bats circling a big cream moon, the glowing "CELL 13" sign (the only title in the playing view), and strings of small lights on the facade that twinkle.
- Sky: a deep violet to indigo gradient with twinkling stars. A soft shooting star and a warm brightening every 20 to 40 seconds replace the old lightning.
- At most one shadow-casting light. No ambient occlusion, no volumetrics, no dense fog.

## Look: toon

- Use `MeshToonMaterial` with a banded gradient, or flat colours. Soft, rounded shapes. A dark aubergine outline on the building, props and ghosts (inverted hull or edge lines), kept thin.
- Remove the film grain and the blur bands. Keep bloom gentle (strength about 0.3) and the vignette light (at most 25% corner darkening).
- Every room has its own wallpaper colour and two or three chunky props (bed, armchair, lamp, piano, bathtub, bookshelf, table with candles), chosen by a fixed function of the slot index. Props are built from primitive shapes in code. No model files.

## Palette

| Name | Value | Use |
|---|---|---|
| Sky top (deep violet) | `#3b1e7a` | sky gradient top |
| Sky bottom (indigo) | `#2b3a9c` | sky gradient bottom, frame background |
| Moon cream | `#fff3c4` | moon, sign backing |
| Wall plum | `#8a4a9e` | walls, wallpaper |
| Wall teal | `#2fb5a8` | walls, wallpaper |
| Trim gold | `#f2c14e` | trim, sign, frames, labels |
| Lit orange | `#ff9f43` | lit room light |
| Lit pink | `#ff7eb6` | lit room accent, blush |
| Unlit dusk | `#5b5aa6` | unlit room, dusky blue-violet but clearly visible |
| Ghost mint | `#e6fff5` | ghost body |
| Ghost cyan | `#5ff0ff` | ghost glow, ribbons |
| Candy pink | `#ff5fa2` | accents, highlights |
| Lime | `#b6f24a` | accents, ticks, confetti |
| Outline aubergine | `#3b1d5a` | outlines only, never a large surface |
| Aged paper | `#f6ecd2` | ledger background |
| Ink red | `#8c1c13` | Auditor notes, red-ink stamps |

- No large surface may be near-black. Every colour used for more than 5% of the panel has a relative luminance of at least 0.03.
- Colour is never the only signal. Every state also has a shape, a text cue or a sound.

## Ghosts

- Cute: a round sheet body with a rounded wavy hem, opaque mint-white, soft cyan glow, dark outline.
- Big eyes that blink every 2 to 5 seconds and look toward the selected room, a small smile, pink blush, a floaty bob, squash and stretch when they move.
- One large, readable trait from the Level file: hat, suitcase or monocle, at least 30% of the body height.
- Ghosts are always visible. In an unlit room a ghost is drowsy with half-closed eyes and a speech bubble saying what it wants ("I can't see! Put a number in B2"). It wakes when the room is lit.
- No Kiro ghost logo or any other brand mark.

## Juice: every action answers back

- A valid value: the matching room does a small bounce within 0.2 seconds. A room that lights pops its lamp on with a burst of sparkles and its ghost cheers (jump and spin).
- A reference such as `=A1`: a glowing ribbon of light with arrow chevrons draws itself over 0.6 seconds from the source room to the target room, then the ghost glides along it.
- Solving a level: confetti and bats burst from the roof, all lit windows pulse in time with a short fanfare, and a "Level complete" card slides in with a "Next room" button (Enter works too). Nothing advances by itself.
- Invalid input: the cell shakes, the ghost shrugs, a soft "bonk" plays, and the red-ink stamp names the problem.
- Selecting a cell highlights its room with a bright outline. Hovering a room highlights its cell.
- Committing 13 blinks every hotel light for 1 second and the Auditor says "We do not say that number here."
- Particles come from fixed pools (at most 200 at once, each gone within 4 seconds).

## Ledger

- Aged paper with ruled lines and brass-gold corners. Real HTML: crisp, selectable, keyboard friendly.
- A goal bar sits above the ledger: "Level N of M — Name" and a checklist of the level's goals in plain words, each with a tick box that ticks with a small animation. The sandbox shows "Free play".
- A formula bar sits above the grid with the selected cell's name and a real text input (typing, paste and touch keyboards work). A cell mirrors the draft while you type.
- The target cell pulses softly until the Player types in it. Hint and Restart buttons sit in the footer next to the Music, Volume, Mute and Reduced motion controls.
- Cell text in a monospace face (JetBrains Mono, at least 16 px). Headings in IM Fell English. Auditor notes in Caveat, in ink red, at least 20 px, short (at most 120 characters), with a stroke animation of at most 1.5 seconds.
- Only self-hosted open-licence fonts, recorded in `docs/asset-provenance.md`.
- Errors appear as red-ink stamps on the cell, never as pop-ups. No modal dialogs. The title card, the level-complete card and the end card are inline cards (`role="region"`), not dialogs, and the hotel keeps animating behind them.
- Selection indicator (filled highlight), keyboard focus indicator (thick outline) and hover highlight (dashed outline with a pin glyph) are visibly different and not colour-only.

## Onboarding

- The Game opens on a title card: "Cell 13", the line "Write formulas. Build a haunted hotel.", three small pictures drawn in code with captions ("1. Click a cell.", "2. Type a number or a formula.", "3. Press Enter and watch the hotel."), and a large Start button. Start also unlocks sound.
- After the last level an end card says "You built the hotel" and offers a free-play sandbox on the full 6 by 6 grid.

## Music and sound

- Procedural WebAudio only. No audio files.
- Background music: a slow music-box waltz in a minor key, 3/4 time, about 72 beats per minute, 8 to 16 bars, looping cleanly. Soft sine or triangle notes with a gentle attack and release. Quiet: combined peak gain under 0.1. Never a sustained drone or hum.
- Each lit room adds one soft layer (a bass note or a bell on the beat). The music grows as the hotel fills. A room's value still maps to pitch with the existing pitch mapper.
- Short cute effects: pop (lamp on), whoosh (ghost glide), sparkle and fanfare (solved), bonk (error), a soft two-note bell nudge for the idle hint. No square-wave knocks, no sawtooth creaks.
- Sound starts only after the first click or key press (the Start button counts). Visible controls: music on/off, volume slider, mute. Every sound ends or loops cleanly. Nothing harsh.

## Reduced motion

- Read `prefers-reduced-motion` at load and offer an in-game switch.
- When on: no bobbing, blinking, twinkling, bat circling, smoke, shooting star, confetti, sparkles, bounce, cheer, shrug, shake, ribbon drawing, glide, card sliding, tick animation, Auditor stroke animation or celebration. Show the end state of everything. Sound and music are not affected.

## Signature shots (these are the video)

1. First keystroke: a dusky room pops into warm light, sparkles burst, and a ghost cheers.
2. A ribbon of light draws itself between two rooms and a ghost glides along it.
3. Level 3: the dining room stretches wide and three ghosts take their seats around the table.
4. A solved level: confetti and bats burst from the roof and the card slides in.
5. Later specs: error architecture, guest puzzles, a finished hotel and the dawn ending, in the same cheerful style.

## Checking the look

After each visual task, load the running Game at 1280 by 720 with the chrome-devtools MCP server, take a screenshot, compare it with this file, list what does not match, and fix it before moving on. Each screenshot must be colourful and readable at a glance, with no large near-black area and every room at least 140 px wide. Target at least 30 frames per second at 1280 by 720 and record the numbers in `docs/kiro-development.md`.
