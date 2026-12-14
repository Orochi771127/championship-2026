# Celebration platter and birthday cake, in the Owner's care-item style

A monster-raising game has a ranch floor where food lies on the ground. The Owner already redrew the meat, the
protein tablet and the dropping (`reference/owner-style/`). Two foods were never redrawn and are flat vector
drawings: the celebration platter and the birthday cake (`reference/replace-these/`). The Owner's words on them:
"super ugly, a different art style from the rest, I don't want them". Draw those two again so they belong with
the meat and the tablet. Nothing else is in scope; do not redraw or alter the meat, tablet or dropping.

## What to deliver

Twelve RGBA PNGs in `out/`, each exactly 128 x 128, transparent background:

| File | Picture |
| --- | --- |
| `feast-0.png` | whole celebration platter: a glazed roast on a plate with a little garnish |
| `feast-1.png` | about three quarters left |
| `feast-2.png` | about half left |
| `feast-3.png` | a last bite and crumbs on the plate |
| `feast-rot-0.png`, `feast-rot-1.png` | the whole platter gone bad, two poses (see "Spoiled") |
| `cake-0.png` | whole birthday cake on a plate: cream, red fruit, one lit candle |
| `cake-1.png` | about three quarters left |
| `cake-2.png` | about half left (the candle has gone with the eaten part or stands unlit, your call) |
| `cake-3.png` | a last small piece and crumbs on the plate |
| `cake-rot-0.png`, `cake-rot-1.png` | the whole cake gone bad, two poses |

Also write `out/NOTES.md`: how each picture was made, what you checked, anything you are unsure about.

## Style: match `reference/owner-style/` exactly

Study `meat-0..3`, `meat-rot-0/1`, `protein-0..3`, `protein-rot-0/1`, `waste-0/1` (`_all-enlarged-2x.png` shows them
together at twice the size). The new pictures must look as if the same hand drew them in the same sitting:

- high-density pixel painting: small faceted colour clusters, rich shading with several tones per surface,
  a clear bright highlight, not flat fills and not smooth vector gradients;
- a strong dark outline around the whole object, as on the meat; edges are anti-aliased as in the references;
- saturated, appetising colours; the same warm reds and oranges as the meat where roast or glaze is shown;
- light from the upper left, as on the meat and the tablet;
- the same level of detail per pixel as the references. Do not go simpler (icon-like) or softer (airbrushed).

`reference/replace-these/` is there only to show what each food is and what is being replaced. Do not copy its
look: flat shapes, thin grey outlines, see-through plate.

## Sitting on the floor, not floating on it

The Owner asked that props look "really placed in the map, not a sticker on top of the picture". The ranch floor
is seen from about 40 degrees above (`reference/ranch-ground.png`, and `reference/replace-these/in-game-now.png`
shows the floor with the Owner's meat and tablet on it, plus the flat platter and cake that are being replaced).

- Draw both dishes from that same raised viewpoint. A round plate lying on the floor must read as an ellipse whose
  height is about 0.60 to 0.68 of its width. The tablet in the references shows the angle: its top face is a wide
  ellipse and its near side is visible. A plate drawn as a thin sliver, or seen from the side, is wrong.
- The plate is opaque, solid and has thickness: a visible near rim, a darker underside edge where it meets the floor.
- The food sits IN the plate and overlaps its far rim; the near rim overlaps nothing. Add the food's own shade on
  the plate (a soft darker patch on the plate surface under and to the lower right of the food).
- Do NOT draw any shadow on the floor itself and no floor. The game draws the ground shadow.

## Geometry, the same for all six cells of a dish

- Cell 128 x 128. The floor point is x 64, y 108: the centre of the plate's lowest edge sits there
  (lowest opaque row at about y 108, plate centred on x 64).
- Plate width 96 to 112 px. The platter with its roast is about 70 to 80 px tall; the whole cake with its candle
  about 88 to 100 px tall. Leave at least 2 transparent px at every cell edge.
- **The plate must be the very same pixels in all six cells of a dish** (same place, same size, same shading where
  it shows). Only the food changes. When food is eaten, the plate surface that was under it shows, with crumbs or
  a little sauce or cream. A dependable way: make the whole dish and the empty plate as aligned layers, then cut the
  eaten states out of the food layer with bite-shaped edges and paint the bitten face (roast: pink-brown cut
  meat; cake: sponge layers and jam). Any method is fine if the result holds to this rule.
- Eaten states must read at a glance at phone size: each step clearly smaller than the one before, the bite taken
  from the same side every time (the references bite from the upper right).

## Spoiled (two poses)

Look at `meat-rot-0/1` and `protein-rot-0/1`: the food keeps its shape, goes dull and darker, grows green mold
patches, and two or three tiny flies hover over it. The two poses differ only by the flies (they move a few
pixels and flap) so the game can alternate them about three times a second. Do the same: the whole platter and
the whole cake (candle out, a dark wick), dull colours, mold in the references' greens, flies of the references'
size and drawing. The food and plate pixels are identical in both poses; only the flies move.

## Hard rules

- Everything is drawn or generated new for this job. No stock art, no downloaded sprites, no other game's
  pictures, no real brand marks.
- No object that could read as a two-coloured ball with a band and a centre button.
- No text, letters or numbers in any picture.
- Work only inside this folder. Do not touch any other folder on this machine.

## Check your own work, at least three look-and-fix passes

Run `python tools/preview.py` after each pass. It checks size, format, the fixed plate and the floor point, and
writes `preview/sheet.png` (your cells on the ranch floor beside the Owner's meat and tablet) and
`preview/sheet-phone-size.png` (how big it reads on a phone). Open both pictures and judge them honestly:

1. Would a player believe the platter, the cake, the meat and the tablet were drawn by one artist? If the new ones
   look flatter, smoother, thinner-lined or paler than the references, fix that.
2. Does each plate lie on the floor at the floor's angle, or does it float or tilt?
3. Are the four eaten states distinct at phone size?
4. Is the spoiled version clearly "gone bad" at phone size, and do the two poses differ only by the flies?

Fix what fails and run it again. Finish only when `CHECK PASS` prints and all four answers are yes; say in
`out/NOTES.md` which ones took a fix.
