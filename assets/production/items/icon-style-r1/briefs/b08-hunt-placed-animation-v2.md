# Hunt map placed-tool animation, version 2

You are redoing the small pixel animations of the tools a player places on the hunt map of our game
(bait, walking decoys, lure lamps, bombs, mines, a capture trap, a capture prison) and their hit and blast effects.

Version 1 is in the game now. The Owner looked at it and said the animations do not look good; the still icons
are fine. Your job is the **motion**: make each one a real, hand-made-looking pixel animation, and judge it with
your own eyes, by rendering previews and looking at them, until it plays well.

## Why version 1 failed (our own reading)

Look at `reference/rejected-v1/*.png` (every v1 cell, numbered) and `reference/v1-banks/` (the same as files).

- Frames were derived mechanically from one still icon: brightened copy, squashed copy, white silhouette.
  Nothing is redrawn between frames, so nothing has weight, anticipation or follow-through.
- "Walk" is two near-identical pictures. "Tip over" is a rotated copy.
- Smoke is a round blob that shrinks. Sparks are a generic four-point star. Blasts lack a clear flash, an
  expanding fireball and smoke that rolls away.
- Trap arcs are small and stiff; the prison rings pop in instead of rising.
- Several cells are duplicates of each other.

## Hard rules

1. Original work only. Do not look at, copy or trace any commercial game's sprites. Do not open
   `assets/production/internal-faithful-baseline` or `ART_REFERENCE_LIBRARY` anywhere on this machine.
   The only references are the files in this folder's `reference/`.
2. Work only inside this folder. Do not edit the game repository. Do not start servers. Do not stop any process.
3. Never draw a two-colour ball with a band and a centre button on anything.
4. Keep each item recognisable as the same object as its icon in `reference/tools/` (same shape language,
   colours, thick dark plum outline, flat saturated colour, one highlight). The picture on the map is that
   object seen on the ground, not a new design.

## What you deliver

For each bank, a folder `out/<bank-name>/` with:

- `cell-NNN.png`: RGBA, hard-edged pixel art, alpha only 0 or 255, width and height multiples of 4, at most 480 px.
- `bank.json`:

```json
{ "cells": [ { "cell": 0, "origin": [40, 92] } ],
  "sequences": [ { "id": 0, "playbackMode": 2, "loopStartFrame": 0,
                   "frames": [ { "cell": 0, "ticks": 6 }, { "cell": 1, "ticks": 6 } ] } ] }
```

`origin` is the pixel of the picture that sits on the object's spot on the map, in raster pixels from the
picture's top-left, multiples of 4. For an object on the ground it is the middle of where it touches the ground;
for an effect it is the centre. Keep the origin steady across the frames of one object so it does not slide.

Scale: 4 raster px = 1 native unit. On a phone the raster picture is shown at about one device pixel per raster
pixel, so a 96 px tall picture is roughly 32 CSS px on screen: small. Bold shapes, few colours, readable
silhouettes. Use one art-pixel size per bank: 2 or 4 raster px per art pixel, every edge on that grid.
`timelines.json` gives, for every v1 cell, its size and origin (`sizeGuideRasterPx`): stay within about 15% of
the v1 object's size so the picture still matches the game's reach and trigger areas.

### What is fixed and what is yours

`timelines.json` lists every bank and its sequences. Fixed: the sequence ids, each sequence's `playbackMode`
(1 = plays once and holds its last frame, 2 = loops) and each sequence's `totalTicks` (60 ticks = 1 second).
The game reads those. **Yours to choose:** how many frames a sequence has, how long each one lasts (whole ticks,
at least 2 ticks unless you want a single-tick flash), which cell each frame shows, and the cell numbers.
`framesNow` is only what v1 did. More frames with shorter holds is usually what makes it read as animation.
Aim for 40 cells or fewer per bank; reuse a cell where a pose truly repeats.

## How to work (this is the point of the job)

1. Read `tools/preview.py` (its header explains the outputs). Run `python tools/preview.py <bank>` after every pass.
2. **Open and look at** `preview/<bank>/time-seq<id>.png` (the sequence as it plays, true size),
   `strip-seq<id>.png` (every frame enlarged), `scene.png` (on our hunt map at phone size) and, for trap, prison,
   bombs and mines, `combo-sheet.png` (layers and bursts together). Decide what is wrong as an animator would:
   Is there anticipation before the action? Does it squash and stretch? Does anything overlap or follow through?
   Are the arcs smooth? Do holds and fast frames give it rhythm? Is the silhouette readable at phone size?
3. Fix and render again. Do at least three look-and-fix passes per bank. Do not stop at "the check passes".
4. Draw the frames yourself. A good way: build the base sprite as pixel data (PIL / numpy), then author every pose
   as its own redrawn picture (move, bend and reshape the parts; add smear, dust, sparks and shadow by hand), not as
   a transform of one image. You may use your image generation tool for a key pose or an effect sheet, but then
   snap it to the pixel grid, clean it, and make every in-between consistent; mismatched generated frames flicker.
5. When a part is done run `python tools/preview.py <its banks>`; every bank must print `PASS`.
   Append to `out/NOTES.md`: per bank, the frame plan (poses and ticks) and what you changed in each pass.

## The banks

Ticks below are the fixed totals. "Played by the game" tells you where to spend effort; a sequence marked unused
must still exist and pass the check, but may reuse cells.

### PART C: decoys and lamps (do this part first)

- `decoy` 誘導玩具: a wind-up toy that walks around to lure wild creatures (v1: a pumpkin on little legs).
  `decoy-evolved` 強化誘導玩具: the stronger toy (v1: a watermelon slice on legs).
  - seq 0, loop, 27 ticks: walking in place. A real walk cycle: at least four poses, body bob, legs alternating,
    the leaf / key wobbling behind the beat. It must loop cleanly.
  - seq 1, once, 30 ticks: caught or spent, it tips over: stagger, fall with overlap, small bounce, settle.
  - seq 2, once, 15 ticks: it disappears: a quick flash or pop that shrinks to nothing (last frame may be nearly empty).
- `lamp-yellow` 黃色誘引燈, `lamp-blue` 藍色誘引燈: a lure lamp standing on the ground.
  - seq 0, loop, 30 ticks: the light pulses: glow swells and fades, a ring or rays breathe out, the orb bobs a
    little. It should feel alive and calm, not a blink between two pictures.

### PART D: bombs and mines

`bomb-normal` 爆破彈, `bomb-sleep` 睡眠彈 (purple, moon mark), `bomb-paralysis` 麻痺彈 (yellow, lightning mark),
`bomb-flash` 閃光彈 (blue, star mark), `mine-normal` 地雷, `mine-giant` 大型地雷 (flat plate with hazard stripes).

- seq 0, loop, 30 ticks: waiting on the ground. Bombs: the fuse burns: spark flickers and travels, the body
  breathes slightly. Mines: the indicator light blinks, a faint pulse on the plate.
- seq 1, once, 15 ticks: about to go off: it swells, shakes, flashes white for a frame or two, swells again.
- seq 2, once, 36 ticks: one puff of smoke (the game scatters about twenty of these around the blast). It must
  be a real puff: bursts out, rolls, rises, breaks into wisps, fades by getting smaller and more broken (alpha is
  hard, so "fade" means fewer pixels). Colour: grey for normal bomb and both mines, purple for sleep, yellow for
  paralysis, light blue for flash. The first frame must already be clearly visible.
- seq 3, once, 36 ticks: the large burst (five of these, staggered, around the bomb): white-hot flash, fireball
  expanding fast, then tearing into flame tongues and dark smoke, then gone. Opens on a bright, big frame.
- seq 4, once, 36 ticks: the small burst (three of these): a smaller, quicker version with its own shape.

Draw the three effects once, well, and reuse them across the six banks (recolour the smoke); the bodies differ.
Look at `combo-sheet.png`: the whole blast must read as one explosion.

### PART E: trap and prison

- `trap` 捕捉陷阱: marks on the ground; when a creature steps in, four pylons rise and electric arcs hold it.
  - seq 0, once, 2 ticks: the armed trap lying on the ground (one picture; the game holds it while it waits).
  - seq 1, once, 31 ticks: triggered: the pylons shoot up out of the ground with overshoot and settle, then light up.
    The last frame is held for as long as the creature is caught.
  - seq 2, once, 31 ticks: drawn on top of seq 1 at the same time: empty at first (while the pylons rise), then
    the arcs snap on between the pylons and form a dome.
  - seq 4, loop, 14 ticks: drawn on top after seq 2 ends, for as long as the creature is held: the arcs crackling.
    Every frame a different arc shape (three or four frames), not two pictures alternating.
  - seq 3, loop, 14 ticks: unused by the game (pylons lit, pulsing).
- `prison` 強化捕捉陷阱: a round base plate; when triggered it opens and rings of light rise into a cage.
  - seq 0, once, 7 ticks: the closed base on the ground.
  - seq 1, once, 49 ticks: triggered: the base opens and its core lights up; last frame held.
  - seq 2, once, 49 ticks: on top of seq 1: empty for the first 14 ticks, then the cage of rings rises ring by
    ring with a little overshoot; last frame (full cage) held.
  - seq 3, once, 49 ticks: on top of seq 2: empty for the first 14 ticks, then a second layer for the cage
    (use it for the glow / shimmer travelling up the rings); last frame held.
  - seq 7, once, 7 ticks: on top of everything, held: the front part of the lowest ring, so a caught creature
    looks inside the cage. May be empty if your cage does not need it.
  - seq 4, 5, 6, loop, 7 ticks each: unused by the game.
  Look at `combo-sheet.png` and `combo.gif`: the layers must line up exactly (same origin).

### PART A: hit effects

`shot-normal` 普通射擊, `shot-sleep` 睡眠射擊, `shot-stun` 麻痺射擊.

- seq 0, once, 8 ticks: a shot hits. Very short: opens on its biggest, brightest frame (impact star with a ring
  or shards), then breaks apart fast. Normal: white-yellow. Sleep: purple with a small "z" or moon fleck.
  Stun: yellow with a lightning fleck.
- seq 1, once, 13 ticks: unused by the game (a status twinkle).
- seq 2, once, 36 ticks: unused by the game (smoke puff; reuse the bomb smoke in the matching colour).

### PART B: baits

`meat-large` 大型肉餌, `meat-poison` 毒肉餌, `meat-paralysis` 麻痺肉餌. (The ordinary bait is not part of this job.)

- seq 0, 1, 2, 3, once, 2 ticks each: one picture each: the bait whole, a third eaten, mostly eaten, only the
  bone and scraps. Four clearly different stages with visible bite marks, same origin, the bone staying put.
- seq 4, loop, 36 ticks: unused by the game (leftovers; a small fly or sparkle loop is enough).

## Done means

Every bank of the part passes `python tools/preview.py`, you have looked at the previews after your last change,
and `out/NOTES.md` says, bank by bank, what the animation does and anything you are not satisfied with.
