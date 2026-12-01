---
inclusion: fileMatch
fileMatchPattern: ["src/ui/**", "src/audio/**", "**/*.css", "index.html", "public/**"]
---

# Visual design

The look: a miniature haunted dollhouse hotel at night, seen through a long lens, beside an old accountant's ledger. Cosy and eerie, not gory. A judge should want to screenshot it.

`docs/reference/cell-13.png` is an AI-generated concept image. Use it for mood only. Never ship it or trace it.

## Principle: dread, then relief

- Darkness is the default. Light is the Player's power.
- Things move at the edge of vision (blinking Eyes, a silhouette in a window, a drifting Guest).
- Every scare is followed at once by a clear next step (a lit room, an Auditor note telling the Player what to try).

## Scene

- 3D diorama with one fixed camera at about 40 degrees. No free camera, no Player movement, no controls.
- The hotel is a crooked cutaway: the front wall is missing, each Room is a small box, and the Cell name is painted on the Room floor (canvas texture with the self-hosted font, never `TextGeometry`).
- Near-black blue night, thin fog, a few warm flickering lights. Lit Rooms glow warm amber; unlit Rooms are cold and dark.
- Post-processing: bloom on windows and Guests, vignette, light film grain, soft blur bands at top and bottom for the miniature look (CSS `backdrop-filter` overlays).
- At most one shadow-casting light. No ambient occlusion, no volumetrics.

## Palette

| Name | Value | Use |
|---|---|---|
| Midnight blue | `#101923` | background, night |
| Brass | `#b58a51` | frames, edges, ledger corners |
| Ghost cyan | `#68d9cb` | Guests, Eyes, valid links, Corridors |
| Loop magenta | `#e25cac` | cycles, hauntings, poltergeist |
| Oxblood red | deep red-brown ink | Auditor notes, red-ink stamps |
| Warm amber | warm orange-yellow | lit Room light |
| Aged paper | warm off-white | Ledger background |

Colour is never the only signal. Every state also has a shape, a text cue or a sound.

## Opening state (Level 1, before the first input)

- The B2 Room is almost black and cold. Its floor name stays readable.
- The Sign, fog, the Room's floor name and the Guest's Eyes stay visible against the near-black Room.
- No Guest figure is visible; only two blinking Eyes, appearing within 5 seconds of load.
- When the Room lights, the Eyes go and the Guest is revealed already standing there, with its trait.

## Recurring atmosphere

- **Sign**: "CELL 13" on the Hotel roof, flickering from load. It is the only title. Steady under reduced motion.
- **Lightning**: a distant flash every 20 to 40 seconds lights the whole Hotel for a moment and shows a silhouette in an unlit window. Off under reduced motion.
- **Room glow scales with value**: light intensity rises monotonically with the Cell value; at 999 it is at least three times the intensity at 1. Value 0 or empty is dark.
- **Guest wall drift and Trail**: when a Guest moves to a Room, it drifts through the destination Room's wall to settle, leaving a faint afterimage Trail that fades within 1.5 seconds.
- **Idle hint**: after 20 seconds with no edit, three procedural knocks and a door creak play, then the Auditor writes the hint.
- **Easter egg (13)**: committing 13 to any Cell flickers every Hotel light for 1 second. The Auditor writes "We do not say that number here." Input keeps working and 13 evaluates as an ordinary number. No flicker under reduced motion.

## Ledger

- Aged paper with ruled lines and brass corners. Real HTML: crisp, selectable, keyboard friendly.
- Cell text in a monospace face (JetBrains Mono). Headings in an old-style serif (IM Fell English). Auditor notes in a handwriting face (Caveat), in oxblood red ink, written on with a stroke animation of at most 1.5 seconds.
- Only self-hosted open-licence fonts, recorded in `docs/asset-provenance.md`.
- Errors appear as red-ink stamps on the Cell, never as pop-ups. No modal dialogs anywhere.
- Selection indicator (filled highlight) and keyboard focus indicator (outline of a different style and thickness) are visibly different and not colour-only.

## Ghosts

- Simple sheet shapes with two eye dots, slightly see-through, soft cyan glow, always bobbing.
- Each Guest has one visible trait from the Level file: hat, suitcase or monocle.
- The poltergeist (later spec) is magenta, fast and jittery.
- No Kiro ghost logo or any other brand mark.

## Motion ("juice")

- A committed value flashes its Cell at once; the Room responds within 0.2 seconds.
- A Corridor grows over 0.6 seconds with a small overshoot and a puff of dust.
- Recalculation flashes Cells in dependency order, so the Player sees the chain.
- Solving a Level plays a chord and briefly warms the whole Hotel.
- Later specs: bricks slam in one by one for `#REF!`; the loop corridor bends visibly and the ghost passes the same window again and again; the ending brings dawn light through the windows.

## Reduced motion

- Read `prefers-reduced-motion` at load and offer an in-game switch.
- When on: no bobbing, no flicker (Sign and Easter egg), no grain animation, no Lightning, no Eyes blinking (Eyes shown steadily), no Trail, no Corridor overshoot, dust or walking (show the end state), no Auditor stroke animation (text still announced), no level-warm transition.

## Signature shots (these are the video)

1. First keystroke: a dark Room blooms into light and a ghost sighs.
2. A Corridor unrolls between two Rooms.
3. A door bricks itself shut in front of a Guest (later spec).
4. The Corridor loops and the poltergeist is trapped (later spec).
5. Dawn, and the Auditor hands over the invoice (later spec).

## Checking the look

After each visual task, load the running Game at 1280 by 720 with the chrome-devtools MCP server, take a screenshot, compare it with this file, list what does not match, and fix it before moving on. Target at least 30 frames per second at 1280 by 720.
