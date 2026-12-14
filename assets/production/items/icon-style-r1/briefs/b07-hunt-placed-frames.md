# Hunt field frames, batch 7 — what the hunt tools look like after they are placed

Game: Cyber Partner: Tournament (網線拍檔：錦標賽). Generate **original** pixel-art animation frames with your built-in
image tool. Do not edit any code or any file outside this folder. Write images to `out/` and add to `out/NOTES.md`
(one or two lines per file). The prompt that started you says whether to do **PART P** or **PART Q**; do only that part.

These frames are drawn small on the hunt map (an object is about 30 to 60 screen pixels), next to chunky pixel-art
creatures. They must be even simpler and bolder than the item icons.

## Look at these first

- `reference/tools/*.png` — the item icons of these tools, drawn earlier in this job. **A placed tool is the same object
  as its icon**: same shape, same colours, same outline. Start every object frame from the matching icon.
- `reference/supplements-64px/*.png`, `reference/target-style-enlarged-8x.png` — the game's item icon style.

## Style



1. Chunky pixel art as if drawn on a 64×64 grid: stair-stepped edges, no smooth curves, no airbrush, no gradients.
   Crisp pixel edges.
2. Thick dark plum/navy outline all round, about 2 px at 64 px scale.
3. Flat saturated colour in **three** steps per material (light, base, shade) plus one small white highlight glint,
   and one or two small material details (gold pins, a rivet, a cord). Bright and toy-like, never grey, brown or
   muddy.
4. One object, front view or slight 3/4, bold silhouette, nothing thinner than 2 px at 64 px scale; it must read at
   24 px.
5. The object fills about 85% of the square, centred. Compact shapes.
6. No text, letters, numbers, Greek letters, frame, tile, ground shadow, glow halo, floating sparkles or background.
   Transparent background (or flat pure green `#00FF00` if you cannot).
7. Nothing that resembles another company's product or logo. In particular no two-colour ball with a band and a
   centre button.



Rule 5 and "one object" do not apply to this batch: follow the sheet layout below instead.

## Sheet layout (important: a script cuts these images up)

Every file is ONE square image that holds several frames on an invisible grid of equal cells:

- "**2×2**" = four frames: top-left is frame 1, top-right frame 2, bottom-left frame 3, bottom-right frame 4.
- "**3×2**" = six frames: top row left to right is frames 1, 2, 3; bottom row left to right is frames 4, 5, 6.
- Each frame sits in the **centre of its own cell** with a clear empty margin on all four sides (at least 10% of the
  cell). Nothing may touch or cross a cell border. Do not draw the grid lines, frame numbers, labels or arrows.
- All frames of one file use the **same scale, the same outline weight and the same colours**. An object keeps the
  same position inside its cell from frame to frame unless the frame says it moves, so the frames play as an animation.
- Background transparent (or flat pure green `#00FF00` everywhere if you cannot). No ground, no cast shadow.

## PART P — effects (five files, each **3×2**, six frames that play in order)

Effects have no outline round the whole frame's edge glow; keep them as flat pixel shapes in three tones with a thin
dark outline, like a cartoon effect sticker. Frame 3 is the biggest; frames 5 and 6 are nearly gone.

| File | Effect | The six frames |
|---|---|---|
| `fx-hit-spark.png` | a shot hits | 1 a small white dot; 2 a four-point yellow-white star burst; 3 the star at full size with an orange rim; 4 a smaller orange star; 5 a small red-orange cross; 6 one red speck |
| `fx-twinkle.png` | a status shot takes hold | 1 one bright cyan diamond sparkle; 2 the diamond with two small sparkles beside it; 3 four cyan sparkles in a ring; 4 the ring wider, sparkles smaller; 5 four tiny cyan dots; 6 two tiny dots |
| `fx-smoke.png` | smoke after a blast | 1 a small cream-grey puff; 2 a bigger puff of two lobes; 3 a full cloud of three lobes; 4 the cloud drifting up and splitting in two; 5 three thin wisps; 6 two specks. Cream-white, light grey and mid grey only |
| `fx-explosion.png` | a bomb or mine blows up | 1 a small white-yellow core; 2 an orange fireball with a red rim; 3 the biggest burst, lumpy, white-yellow centre, orange body, red rim, filling most of the cell; 4 the burst breaking into three red-orange chunks; 5 scattered dark-red embers; 6 two tiny embers |
| `fx-fireball.png` | a small second blast | 1 a yellow spark; 2 a small yellow-orange ball; 3 a medium orange ball with a red rim; 4 the ball fading to red; 5 a red wisp; 6 one speck |

## PART Q — objects and their states (eleven files)

| File | Layout | Object (see its icon) | The frames |
|---|---|---|---|
| `meat-normal.png` | 2×2 | `reference/tools/bait-normal.png` | the same roast being eaten: 1 one bite taken out of the meat; 2 half the meat gone; 3 the bare cream bone only; 4 the bare bone with two small meat scraps left on it |
| `meat-large.png` | 2×2 | `reference/tools/bait-large.png` | same four states for the big roast |
| `meat-poison.png` | 2×2 | `reference/tools/bait-poison.png` | same four states, green meat |
| `meat-paralysis.png` | 2×2 | `reference/tools/bait-paralysis.png` | same four states, yellow meat |
| `decoy-walk.png` | 2×2 | `reference/tools/decoy.png` | the pumpkin toy walking: 1 standing with its left foot forward; 2 standing with its right foot forward; 3 tipping over at 45 degrees; 4 lying on its side, feet in the air |
| `decoy-evolved-walk.png` | 2×2 | `reference/tools/decoy-evolved.png` | the same four frames for the watermelon toy |
| `lamps.png` | 2×2 | `reference/tools/lamp-yellow.png`, `lamp-blue.png` | 1 the yellow lamp with a SMALL dim orb; 2 the yellow lamp with a BIG bright orb; 3 the blue lamp with a small dim orb; 4 the blue lamp with a big bright orb. The ring base does not change |
| `trap-parts.png` | 2×2 | `reference/tools/trap.png` | seen from 3/4 above: 1 four small cyan corner marks on the ground, at the corners of a diamond; 2 four short dark pylons standing at those corners, lights off; 3 the same four pylons with yellow lights on; 4 the same four pylons with lights bright white |
| `trap-arcs.png` | 2×2 | `reference/tools/trap.png` | the energy only, no pylons: 1 four short cyan sparks rising from the four corners; 2 four cyan arcs half grown, curving inwards; 3 the four arcs meeting at the top as a dome; 4 the same dome a little brighter with a white point at the top |
| `prison-base.png` | 2×2 | `reference/tools/prison.png` | the round base only, seen from 3/4 above: 1 a closed steel disc hatch with one small green light; 2 the hatch with a glowing green cross-shaped slit; 3 the hatch half open, green light inside; 4 the hatch fully open, a bright green pool of light |
| `prison-rings.png` | 2×2 | `reference/tools/prison.png` | the cage only, no base: 1 ONE glowing cyan ring, low; 2 TWO stacked rings; 3 THREE stacked rings; 4 FOUR stacked rings, the full cage |
