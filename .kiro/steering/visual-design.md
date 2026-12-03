---
inclusion: fileMatch
fileMatchPattern: ["src/ui/**", "src/audio/**", "**/*.css", "index.html", "public/**"]
---

# Visual design

The look: a friendly haunted dollhouse hotel, like a children's Halloween picture book, beside a paper accountant's ledger. Playful, colourful, cute and bouncy. Cosy-spooky in the calm state, never gory, never dark and muddy. A judge should want to screenshot it.

There are two states. The **calm state** is the cosy cartoon hotel described below, and it is the default. The **haunted state** is the contrast: a short, scary-fun fright that appears only while a cell holds a circular reference and ends the moment the loop is fixed. The fright works because the hotel is cheerful the rest of the time. See "The haunted state" below.

`docs/reference/cell-13.png` is an AI-generated concept image from the first direction. Use it for the dollhouse idea only. Its dark mood is retired. Never ship it or trace it.

## Principle: a happy answer and a clear next step

- Light, colour and a friendly surprise are the default. In the calm state there is no dread.
- Every action answers back at once: a bounce, a pop, a sparkle, a cheer or a gentle shrug.
- The Player always knows what to do next: the goal bar, the pulsing target cell, the ghost's speech bubble, the hint button and the Night Auditor's note. Ghosts and notes say what is wanted, never the formula. The exact formula appears only after Hint, and only in Levels 1 to 3.
- Banned in the calm state: near-black scenes, murky or dense fog, film grain, scary silhouettes or eyes in the dark, flickering that could read as scary, harsh or droning sound.
- Banned always: gore, blood, weapons, jump scares, hard strobing, sustained drones or hums, harsh sound.

## Scene: the dollhouse

- A front-on cutaway dollhouse that fills about 85% of the hotel panel. The camera is fixed, front-on, with a slight downward tilt (about 8 degrees). No free camera, no Player movement, no controls.
- It always shows the whole grid of the level as rooms: 3 columns by 3 floors for Levels 1 to 5, so each room matches one ledger cell by position. Row 1 is the bottom floor. Column letters run along the bottom and floor numbers up the side, so B2 reads as "column B, floor 2".
- Rooms are large: at least 140 px wide at 1280 by 720 (at least 100 px in the 6 by 6 sandbox). Every room is visible at once.
- Cells without a room are furnished empty slots, unlit, with a muted cell name. The Cell name is painted on each room floor (canvas texture with the self-hosted font, never `TextGeometry`).
- A room can be widened (Level 3's dining room covers three slots when it holds a SUM) and seats one ghost per summed cell.
- Roof: a crooked chimney that puffs small clouds, a few bats circling a big cream moon, the glowing "CELL 13" sign (the only title in the playing view), and strings of small lights on the facade that twinkle.
- Sky: a deep violet to indigo gradient with twinkling stars. Every 20 to 40 seconds in the calm state: far lightning on the horizon (a faint flash, at most a 15% sky brightening, no shake) and a bat crossing the moon. These replace the Spec 2 shooting star.
- Calm mood: unlit windows with no ghost in them show one pair of sleepy cream eyes that follow the selected cell; light ground fog (soft, at most 0.25 opacity) drifts at the base of the hotel and never covers a room, a cell address, an axis label or the sign.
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

- In the calm state no large surface may be near-black. Every colour used for more than 5% of the panel has a relative luminance of at least 0.03.
- Haunted-state colours (used only while haunted, see below):

| Name | Value | Use |
|---|---|---|
| Haunt sky top | `#24060f` | haunted sky top (the one allowed dark area) |
| Haunt sky bottom | `#5a1020` | haunted sky bottom |
| Shadow figure | `#12040a` | the Night Auditor's shadow figure body only |
| Shadow eyes | `#ffffff` | the figure's two eyes |
| Red eyes | `#ff3b30` | red eyes in unlit windows |
| Haunt ink | `#c4161c` | Auditor note while haunted (about 5:1 on the paper) |
| Brass | `#c9a24b` | the "13" plate on the thirteenth room |

- Colour is never the only signal. Every state also has a shape, a text cue or a sound.

## The haunted state (the contrast)

The haunted state is on exactly while a cell holds a circular reference (for example `=B2` in B2, or A1 `=B1` with B1 `=A1`). It never changes a value or an objective; it only changes what the hotel, the sound and the note show. It ends the moment the loop is gone. It is scary-fun, like a haunted-house ride, never gory.

- Sky: over 0.5 seconds the violet-to-indigo sky turns to the haunt sky (deep red-black). Every lamp goes out.
- Red eyes: a pair of red eyes opens in every unlit window and blinks every 2 to 5 seconds.
- The loop: rooms whose cell is on the cycle flicker (at most 4 changes per second) and their ghosts spin in a loop between those rooms with frightened faces (wide eyes, round mouth, sweat drop).
- The shadow figure: the Night Auditor as a huge shadow, tall hat and two white eyes, rises behind the roof over 1 second, taller than the hotel, never in front of a room, label or the sign. It covers at most 40% of the panel.
- The storm: lightning flashes three times (at 0.1, 0.5 and 0.9 seconds) with a short screen shake (at most 0.25 seconds, a few pixels). Every flash is a smooth swell of at least 0.2 seconds, never a hard on-off step, never more than three in a second.
- The note: the Auditor's margin note turns alarm red and heavier and says in his dry voice what went wrong, ending with the next thing to try.
- Fixing the loop: the shadow sinks over 1 second, the eyes close, the sky returns, the lamps come back one by one (0.15 seconds apart) with a pop, and the ghosts sigh.
- Floor for the dark: only the haunt sky and the shadow figure may be near-black. Rooms, ghosts, the ledger and the axis labels keep a luminance of at least 0.03 so the player can still read and act.
- Ground fog tints slightly red (at most 0.35 opacity). Reduced motion: no shake, no flashes, no blinking, no flicker and no spin; the sky colour, open red eyes, shadow figure and frightened faces stay as steady end states.

## The finale and the ending

- Level 4, "The Loop", opens already haunted: A2 `=C2`, B2 `=A2`, C2 `=B2`. Any plain number in one of the three cells fixes it.
- Level 5, "Cell 13", asks for C3 to equal exactly 13 through a formula (typing 13 does not count). Fixed numbers sit in the grid and at least two answers using only references and SUM work.
- When C3 evaluates to 13 through a formula, a hidden thirteenth room unfolds on the roof, lit gold, with a brass "13" plate. All ghosts fly up to it, the shadow figure tips his hat, bats burst and big confetti falls. Then the end card says "Cell 13 is open. You built the hotel." and opens the sandbox. A finale level skips the level-complete card.

## Ghosts

- Cute: a round sheet body with a rounded wavy hem, opaque mint-white, soft cyan glow, dark outline.
- Big eyes that blink every 2 to 5 seconds and look toward the selected room, a small smile, pink blush, a floaty bob, squash and stretch when they move.
- One large, readable trait from the Level file: hat, suitcase or monocle, at least 30% of the body height.
- Ghosts are always visible. In an unlit room a ghost is drowsy with half-closed eyes and a speech bubble saying what it wants ("I'm waiting for C2 to go first!"), never the formula. It wakes when the room is lit. In the haunted state ghosts in the loop wear frightened faces and spin; after the fix they sigh.
- No Kiro ghost logo or any other brand mark.

## Juice: every action answers back

- A valid value: the matching room does a small bounce within 0.2 seconds. A room that lights pops its lamp on with a burst of sparkles and its ghost cheers (jump and spin).
- A reference such as `=A1`: a glowing ribbon of light with arrow chevrons draws itself over 0.6 seconds from the source room to the target room, then the ghost glides along it.
- Solving a level: confetti and bats burst from the roof, all lit windows pulse in time with a short fanfare, and a "Level complete" card slides in with a "Next room" button (Enter works too). Nothing advances by itself.
- Invalid input: the cell shakes, the ghost shrugs, a soft "bonk" plays, and the red-ink stamp names the problem.
- Selecting a cell highlights its room with a bright outline. Hovering a room highlights its cell.
- Committing 13 blinks every hotel light for 1 second and the Auditor says "We do not say that number here."
- A loop (cycle): the haunted state above.
- Particles come from fixed pools (at most 200 at once, each gone within 4 seconds).

## Ledger

- Aged paper with ruled lines and brass-gold corners. Real HTML: crisp, selectable, keyboard friendly.
- A goal bar sits above the ledger: "Level N of 5 — Name" and a checklist of the level's goals in plain words, each with a tick box that ticks with a small animation. The sandbox shows "Free play".
- A formula bar sits above the grid with the selected cell's name and a real text input (typing, paste and touch keyboards work). A cell mirrors the draft while you type. When a level starts, its target cell is selected and the cursor is already in the formula bar.
- The target cell pulses softly until the Player types in it. Hint and Restart buttons sit in the footer next to the Music, Volume, Mute and Reduced motion controls.
- Cell text in a monospace face (JetBrains Mono, at least 16 px). Headings in IM Fell English. Auditor notes in Caveat, in ink red, at least 20 px, short (at most 120 characters), with a stroke animation of at most 1.5 seconds.
- Only self-hosted open-licence fonts, recorded in `docs/asset-provenance.md`.
- Errors appear as red-ink stamps on the cell, never as pop-ups. No modal dialogs. The title card, the level-complete card and the end card are inline cards (`role="region"`), not dialogs, and the hotel keeps animating behind them.
- Selection indicator (filled highlight), keyboard focus indicator (thick outline) and hover highlight (dashed outline with a pin glyph) are visibly different and not colour-only.

## Onboarding

- The Game opens on a title card: "Cell 13", the line "Write formulas. Build a haunted hotel.", three small pictures drawn in code with captions ("1. Click a cell.", "2. Type a number or a formula.", "3. Press Enter and watch the hotel."), and a large Start button. Start also unlocks sound.
- After the last level an end card says "Cell 13 is open. You built the hotel." and offers a free-play sandbox on the full 6 by 6 grid.

## Music and sound

- Procedural WebAudio only. No audio files.
- Background music: a slow music-box waltz in a minor key, 3/4 time, about 72 beats per minute, 8 to 16 bars, looping cleanly. Soft sine or triangle notes with a gentle attack and release. Quiet: combined peak gain under 0.1. Never a sustained drone or hum.
- While haunted the waltz switches, at the next bar line, to a slower (54 beats per minute), lower (one octave down) variation of the same tune, and the room layers stop. It returns to the normal waltz when the loop is fixed.
- Each lit room adds one soft layer (a bass note or a bell on the beat). The music grows as the hotel fills. A room's value still maps to pitch with the existing pitch mapper.
- Short cute effects: pop (lamp on), whoosh (ghost glide), sparkle and fanfare (solved), bonk (error), a soft two-note bell nudge for the idle hint. No square-wave knocks, no sawtooth creaks.
- Haunted effects: a soft low thunder roll (low-pass filtered noise, under 1.5 seconds, peak under 0.12) and a short descending two-note "uh-oh" on the music box (peak under 0.1). Nothing sustained, nothing harsh.
- Sound starts only after the first click or key press (the Start button counts). Visible controls: music on/off, volume slider, mute. Every sound ends or loops cleanly. Nothing harsh.

## Reduced motion

- Read `prefers-reduced-motion` at load and offer an in-game switch.
- When on: no bobbing, blinking, twinkling, bat circling, smoke, far lightning, moon bat, fog drifting, confetti, sparkles, bounce, cheer, shrug, shake, storm flashes, haunted flicker and spin, ribbon drawing, glide, card sliding, tick animation, Auditor stroke animation, celebration or finale flight. Show the end state of everything (the haunt sky, open red eyes and shadow figure stay as steady shapes; the thirteenth room shows open). Sound and music are not affected.

## Signature shots (these are the video)

1. First keystroke: a dusky room pops into warm light, sparkles burst, and a ghost cheers.
2. A ribbon of light draws itself between two rooms and a ghost glides along it.
3. Level 3: the dining room stretches wide and three ghosts take their seats around the table.
4. Level 4: the lamps go out, red eyes open in every window, the Auditor's shadow rises behind the roof and lightning flashes. Then one number fixes the loop and the hotel sighs.
5. Level 5: the thirteenth room unfolds gold on the roof, the ghosts fly up to it, the shadow tips his hat and confetti falls.
6. Later specs: more error types, guest puzzles and a finished hotel, in the same style: cheerful by default, scary-fun on errors.

## Checking the look

After each visual task, load the running Game at 1280 by 720 with the chrome-devtools MCP server, take a screenshot, compare it with this file, list what does not match, and fix it before moving on. Each screenshot must be colourful and readable at a glance, with no large near-black area (the haunted sky and shadow figure are the only exceptions) and every room at least 140 px wide. Target at least 30 frames per second at 1280 by 720 and record the numbers in `docs/kiro-development.md`.
