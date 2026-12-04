---
inclusion: fileMatch
fileMatchPattern: ["src/ui/**", "src/audio/**", "**/*.css", "index.html", "public/**"]
---

# Visual design

The look: a crooked Victorian mansion at night, like the concept art, beside the hotel's reception desk. Warm amber rooms with wine-red walls, brass and slate, cute white ghosts and three cyan and pink signature effects. Cosy-spooky in the calm state, never gory. A judge should want to screenshot it.

There are two states. The **calm state** is the warm night mansion described below, and it is the default. The **haunted state** is the contrast: a short, scary-fun fright that appears only while a cell holds a circular reference and ends the moment the loop is fixed. See "The haunted state" below.

`docs/reference/cell-13.png` is the author's AI-generated concept art. It is not committed. A resized copy ships as the title backdrop, `public/concept-art.jpg`.

## Principle: a happy answer and a clear next step

- Warm light and a friendly surprise are the default. In the calm state there is no dread.
- Every action answers back at once: a bounce, a pop, a sparkle, a cheer or a gentle shrug.
- The Player always knows what to do next: the goal bar, the instruction line, the pulsing target key, the ghost's speech bubble and the Hint button. Ghosts say what they want, never the formula.
- Banned in the calm state: grey-black or pure black sky, murky or dense fog, film grain, scary silhouettes, flickering that could read as scary, harsh or droning sound.
- Banned always: gore, blood, weapons, jump scares, hard strobing, sustained drones or hums, harsh sound.

## Scene: the mansion

- The Mansion is built in code around the room grid: rounded Bay_Tiers that bulge forward on each floor with brass Balcony_Rails, a steep slate Mansard with fish-scale shingles and amber Dormers, Turrets with finials, crooked Chimneys, a round Side_Tower with tall arched windows on one side and an outside curved Staircase with a brass balustrade on the other. The tiers lean a little, so the outline is irregular. The building leans a few degrees as a whole.
- Every Room has an arched opening. The grid stays straight so each Room matches its key at the desk: 3 columns by 3 floors in Levels 1 to 8, 6 by 6 in the sandbox. Row 1 is the bottom floor. Column letters run along the plinth and floor numbers up the side. The Cell name is on a door plate (canvas texture with a self-hosted font, never `TextGeometry`).
- Cells without a Room are furnished Empty_Slots with closed shutters.
- The Level 4 dining room widens across three slots when its cell holds a SUM and seats one ghost per summed cell.
- Roof: the "CELL 13" Sign, a dark wood and brass plaque with amber letters on the Mansard, is the only title in the playing view. Smoke from a leaning chimney, bats round a white-grey moon, and a string of small lights on the eave.
- Sky: a vertical gradient from deep navy to dark teal at the horizon, grey-blue cloud bands, the moon with a soft halo in the upper right, and Far_Castles (crooked tower silhouettes with a few amber windows) on the horizon. Every 20 to 40 seconds in the calm state: far lightning on the horizon (at most a 15% sky brightening, no shake) and a bat across the moon.
- Yard: a broken iron fence with a gate, dead trees, graves, a crypt, jack-o'-lanterns on the Staircase steps, hanging and standing Lanterns that glow amber, and Ground_Fog rolling along the ground (grey-blue, at most 0.3 opacity). Bare twisted branches frame the top corners of the panel. Nothing in the yard or fog covers an arch, a door plate, an axis label or the Sign.
- Calm mood: unlit windows with no ghost in them show a pair of sleepy cream eyes that follow the selected room.
- Camera: a slight three-quarter view from below, 10 degrees to the side and 5 degrees below the grid centre, looking up. It drifts by at most 2 degrees sideways and 1 degree up and down over 24 seconds (none under reduced motion). At every drift angle at 1280 by 720 all nine Rooms are on screen and at least 140 px wide (100 px in the sandbox). During the Level 8 Finale the camera tilts up to the thirteenth room.
- At most one shadow-casting light (the moon). A cool blue rim light from behind outlines the roof. Each lit Room and each Lantern has a warm amber point light; lights are created when a Level loads and only change intensity afterwards. No ambient occlusion, no volumetrics, no dense fog.

## Look: toon with real furniture

- `MeshToonMaterial` with a banded gradient, or flat colours. A thin dark outline on the building, props and ghosts.
- Furniture comes from two CC0 model packs by Kay Lousberg, KayKit Furniture Bits 1.0 and KayKit Halloween Bits 1.0, vendored under `public/models/` and credited in `public/models/CREDITS.md`. Models are tinted toward the palette, converted to the toon look and dimmed toward unlit teal while their Room is unlit. If a model fails to load or takes longer than 10 seconds, its furniture role falls back to a primitive prop and a yard or lantern role is left out.
- Every Room holds one Room_Set chosen by a fixed function of its slot index: bedroom (canopy bed, lamp, picture, rug), library (bookshelf, armchair, lamp), dining room (long table, chairs, triple candles) or parlour (couch or armchair, pictures, cabinet). Canopies, curtains and wallpaper are generated in code.
- Bloom is gentle (strength 0.4, threshold 0.98) and affects only light sources: windows, Lanterns, candles, the neon outline, the light path and the loop ring. Walls, ghosts, the moon and speech bubbles stay below the threshold. The vignette is light (at most 25% corner darkening). No film grain.

## Palette (`src/ui/hotel/palette.ts`)

| Name | Value | Use |
|---|---|---|
| `nightTop` | `#0f1d38` | sky top (the one calm area allowed under 0.03, at least 0.012) |
| `nightHorizon` | `#1f4e5f` | sky at the horizon, frame and letterbox |
| `cloud` | `#5a6b84` | cloud bands |
| `moon` | `#e8ecf0` | moon disc |
| `castle` | `#1a2840` | Far_Castles and branches (thin shapes only) |
| `wine` | `#6e1a2c` | Mansion walls |
| `wineLit` | `#8e2a3a` | lit wallpaper |
| `velvet` | `#8c1c2e` | curtains, upholstery |
| `slate` | `#2e3444` | Mansard, turret caps |
| `woodDark` | `#5c3a24` | arch frames, furniture |
| `brass` | `#c9a24b` | rails, trim, the "13" plate |
| `gold` | `#e8c26a` | highlights, stars, the gold frame |
| `amber` | `#ffb347` | windows, lamps, Lanterns, point lights |
| `amberDeep` | `#e8892b` | candle flames, jack-o'-lanterns |
| `unlitTeal` | `#2f5a6e` | unlit rooms |
| `rimBlue` | `#8fb8ff` | moon rim light |
| `ghost` | `#f4fbff` | ghost body |
| `ghostGlow` | `#bff6ff` | ghost glow |
| `neonCyan` | `#4ff3ff` | neon outline, light path |
| `loopPink` | `#ff3fa4` | loop ring |
| `fog` | `#8fa3b8` | ground fog |
| `inkRed` | `#8c1c13` | red-ink stamps |

- In the calm state every colour that covers more than 5% of the panel has a relative luminance of at least 0.03 (`wine`, `wineLit`, `slate`, `unlitTeal`, `nightHorizon`), except the sky top, which may go down to 0.012. The horizon stays at 0.06 or more.
- Haunted-state colours (used only while haunted):

| Name | Value | Use |
|---|---|---|
| `hauntSkyTop` | `#24060f` | haunted sky top |
| `hauntSkyBottom` | `#5a1020` | haunted sky bottom |
| `shadowFigure` | `#12040a` | the Night Auditor's shadow figure body only |
| `shadowEyes` | `#ffffff` | the figure's two eyes |
| `redEyes` | `#ff3b30` | red eyes in unlit windows |
| `hauntInk` | `#c4161c` | the instruction line while haunted |
| `brassPlate` | `#c9a24b` | the "13" plate on the thirteenth room |

- Colour is never the only signal. Every state also has a shape, a text cue or a sound.

## Signature effects

- Neon outline: a Room whose cell holds a value above 0 shows a glowing cyan line round its arch. The selected slot shows a brighter, thicker outline with a slow pulse (no pulse under reduced motion), so selection is not shown by colour alone.
- Light path: a reference such as `=A1` draws a thick glowing cyan tube from the source Room to the target Room over 0.6 seconds, with a moving trail that shows the direction. It runs in front of the facade, never through a wall. The ghost rides it. A self-reference draws none.
- Loop ring: while haunted, a closed ring of hot-pink arrows passes in front of each loop Room in cycle order and chases round about once every 3 seconds, with no flashing. The ghosts of the loop Rooms ride it with frightened faces.
- While typing, a faint preview shows what Enter will do: a faint outline and value on the Room and dashed preview paths.

## The haunted state (the contrast)

The haunted state is on exactly while a cell holds a circular reference (for example `=B2` in B2, or A1 `=B1` with B1 `=A1`). It never changes a value or an objective; it only changes what the hotel, the sound and the instruction line show. It ends the moment the loop is gone.

- Sky: over 0.5 seconds the night sky eases to the haunt sky (deep red-black). Every lamp goes out.
- Red eyes open in every unlit window and blink every 2 to 5 seconds.
- The loop: loop Rooms flicker (at most 4 changes per second), the loop ring joins them, and their ghosts ride it with frightened faces (wide eyes, round mouth, sweat drop). Skull candles appear on the Staircase steps and the loop Rooms' sills. At the desk every loop key glows red with a skull and the LOOP stamp.
- The shadow figure: the Night Auditor as a huge shadow, tall hat and two white eyes, rises behind the roof over 1 second, taller than the hotel, never in front of a room, label or the Sign. It covers at most 40% of the panel.
- The storm: lightning flashes three times (at 0.1, 0.5 and 0.9 seconds) with a short screen shake (at most 0.25 seconds, a few pixels). Every flash is a smooth swell of at least 0.2 seconds, never more than three in a second. The storm plays once when a haunting starts and never again on a later Level load.
- The instruction line turns alarm red and says in the Auditor's dry voice what went wrong, ending with the next thing to try.
- Fixing the loop: the shadow sinks over 1 second, the eyes close, the sky returns, the lamps come back one by one (0.15 seconds apart) with a pop, and the ghosts sigh.
- Only the haunt sky and the shadow figure may be near-black. Rooms, ghosts, the desk and the axis labels keep a luminance of at least 0.03.
- Ground fog tints slightly red (at most 0.35 opacity). Reduced motion: no shake, no flashes, no blinking, no flicker and no ring riding; the sky colour, open red eyes, shadow figure and frightened faces stay as steady end states.

## Levels that change the look

- Level 4, "The Long Table": the dining room widens across three slots and the ghosts sit down, one per seat.
- Level 5, "The Loop", opens haunted: A2 `=C2`, B2 `=A2`, C2 `=B2`.
- Level 7, "The Séance", opens haunted: B1 holds `=SUM(A1:C1)`, which counts its own room.
- Level moments, under two seconds, with the solve confetti and none under reduced motion: Level 3 the porter drops his suitcase and bows, Level 6 the bats circle the tower, Level 7 the Auditor's shadow rises a little, tips his hat and sinks.
- Level 8, "Cell 13": when C3 equals 13 through a formula, the shutters of the central Dormer open over 1.2 seconds on the thirteenth room, lit gold with a brass "13" plate. All ghosts fly up to it, the camera tilts up, the shadow tips his hat, bats burst and big confetti falls. After 5 seconds the end card says "Cell 13 is open. You built the hotel." with the Star total out of 24 and a **Play again** button. A finale level skips the level-complete card. The reception desk is inert from the solve until the card is dismissed, so no edit can cancel the Finale.

## Ghosts

- Cute: a round sheet body with a rounded wavy hem, opaque white, soft cyan-white glow, thin dark outline.
- Big eyes that blink every 2 to 5 seconds and look toward the selected room, a small smile, pink blush, a floaty bob, squash and stretch when they move.
- One large, readable trait from the Level file: hat, suitcase or monocle.
- Ghosts are always visible. In an unlit room a ghost is drowsy with half-closed eyes and a speech bubble saying what it wants, never the formula. It wakes when the room is lit. Speech bubble text is at least 16 px on screen and bubbles lift clear of each other.
- No Kiro ghost logo or any other brand mark.

## Juice: every action answers back

- A valid value: the matching room does a small bounce within 0.2 seconds. A room that lights pops its lamp on with sparkles and its ghost cheers (jump and spin).
- A reference: the light path draws itself and the ghost rides it.
- Solving a level: confetti and bats burst from the roof, all lit windows pulse with a short fanfare, the level's moment plays, and a "Level complete" card slides in with up to three Stars and a "Next room" button. Nothing advances by itself.
- Invalid input: the key shakes, the ghost shrugs and says a short Failure_Line, a soft "bonk" plays, and the red-ink stamp names the problem.
- Selecting a cell lights its room's neon outline. Hovering a room highlights its key.
- Committing 13 blinks every hotel light for 1 second and the Auditor says "We do not say that number here."
- Particles come from fixed pools (at most 200 at once, each gone within 4 seconds).

## Reception desk (the Ledger)

- The left column is the hotel's reception desk on dark red velvet: a rack of brass room keys, one tile per cell, top floor first and row 1 at the bottom. Each tile has a brass room plate, its value in large handwriting (Caveat) or the value with the formula in small text, a hanging key while empty, an amber glow while lit, a cyan ring with a corner square while selected, and a red glow and skull while in a loop. Real HTML: crisp, selectable and keyboard friendly. CSS and inline SVG only, no image files.
- The goal bar above the rack is a tilted parchment luggage tag: "Level N of 8 — Name" and a checklist of the level's goals with red wax ticks. The sandbox shows "Free play".
- The instruction line sits above the rack and always says the next thing to do.
- The formula bar is a parchment guest-book line with a quill, a brass address plate, a real text input and a row of formula chips. The brass formula buttons sit under it; each level shows only the ones it needs (digits, `=`, `SUM(`, `)`), and `⌫` and the green `Enter ↵` always show. Every button is at least 44 by 44 px with an accessible name.
- Hint, Restart and Menu sit in the icon row with the Mute, Music, Volume and Reduced motion controls, all brass on velvet and reachable with Tab.
- The desk fits its column at 1280 by 720 with nothing cut off, in every Level and the sandbox. All text has a contrast of at least 4.5:1 against what is behind it.
- Errors appear as red-ink stamps on the key, never as pop-ups. No modal dialogs.
- Only self-hosted open-licence fonts (Caveat, IM Fell English, JetBrains Mono), recorded in `docs/asset-provenance.md` and `public/fonts/CREDITS.md`.

## Cards and onboarding

- The title card sits over the title backdrop (the concept art under a navy scrim): "Cell 13", the line "Write formulas. Build a haunted hotel.", three small pictures drawn in code with the captions "Click a room", "Press the brass keys" and "Watch the hotel", and a large Start button. Start stays disabled with a loading line until every model has loaded, failed or timed out. A small **Free play** link under Start opens the sandbox. With saved progress past Level 1 the main button reads **Continue (Level N)** and a smaller **Start over** shows. If the backdrop image fails, the card moves over the live Hotel.
- Level 1 runs a tutorial once per page load: the screen dims except room B2 and its key, a pointing hand shows where to click and the ghost says each step. A Skip tutorial link is always there.
- The title card, the level-complete card, the end card and the Menu confirm card ("Leave this room and go back to the main menu?" with Stay and Main menu) are parchment cards in a gold frame. They are inline regions, not dialogs, and the hotel keeps animating behind them. While one shows, the desk is inert.
- Without WebGL the page shows one red-ink line instead of the game: "Cell 13 needs WebGL. Turn on hardware acceleration or try another browser."

## Music and sound

- Procedural WebAudio only. No audio files.
- Background music: a slow music-box waltz in a minor key, 3/4 time, about 72 beats per minute, 8 to 16 bars, looping cleanly. Soft sine or triangle notes with a gentle attack and release. Combined peak gain under 0.1. Never a sustained drone or hum.
- While haunted the waltz switches, at the next bar line, to a slower (54 beats per minute), lower (one octave down) variation of the same tune, and the room layers stop. It returns when the loop is fixed.
- Each lit room adds one soft layer (a bass note or a bell on the beat). A room's value maps to pitch with the pitch mapper.
- Short cute effects: pop (lamp on), whoosh (ghost ride), sparkle and fanfare (solved), bonk (error), a soft two-note bell when the Hint button starts to pulse after 20 seconds idle.
- Haunted effects: a soft low thunder roll (low-pass filtered noise, under 1.5 seconds, peak under 0.12) and a short descending two-note "uh-oh" on the music box (peak under 0.1).
- Sound starts only after the first click or key press (Start counts). If the browser cannot build an audio context, the game plays on silently. Every sound ends or loops cleanly.

## Reduced motion

- Read `prefers-reduced-motion` at load and offer an in-game switch.
- When on: no camera drift, bobbing, blinking, twinkling, bat circling, smoke, far lightning, moon bat, fog drifting, confetti, sparkles, bounce, cheer, shrug, shake, storm flashes, haunted flicker, ring riding, light-path drawing or trail, ride, card sliding, tick animation, selection pulse, key swing, level moment, celebration, finale flight or camera tilt. Show the end state of everything (the haunt sky, open red eyes and shadow figure stay as steady shapes; the thirteenth room shows open). Sound and music are not affected.

## Signature shots (these are the video)

1. First keystroke: a dark teal room pops into warm amber light, sparkles burst, and a ghost cheers.
2. A cyan light path draws itself between two rooms and a ghost rides it.
3. Level 4: the dining room stretches wide and three ghosts take their seats around the table.
4. Level 5: the lamps go out, red eyes open in every window, the pink loop ring spins, the Auditor's shadow rises behind the roof and lightning flashes. Then one number fixes the loop and the hotel sighs.
5. Level 8: the thirteenth room opens gold in the central Dormer, the ghosts fly up to it, the shadow tips his hat and confetti falls.

## Checking the look

After each visual change, load the running Game at 1280 by 720 with the chrome-devtools MCP server, click Mute before any other interaction, take a screenshot, compare it with this file and the concept art, list what does not match, and fix it before moving on. Each screenshot must be readable at a glance, with no grey-black or pure black sky (the haunted sky and shadow figure are the only exceptions) and every room at least 140 px wide. Target at least 30 frames per second at 1280 by 720 and record the numbers in `docs/kiro-development.md`.
