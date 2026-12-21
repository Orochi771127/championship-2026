# Full-land pack picture (two designs)

Use these skills, in this order: `imagegen` (to draw), `create-game-assets` (art direction and checks), `game-ui-design` (readability).
You draw. Claude cuts, places and checks. Write only inside this folder (`out/`). Do not touch any other folder.

## What it is for
The game 「網線拍檔：錦標賽 / Cyber Partner: Tournament」 sells two fixed packs in its shop, side by side:
- the founder box (already drawn): `reference/founder-box-icon.png` (blue chest, gold bow, crown plate);
- a NEW **full-land pack** (牧場全開禮包). It opens the player's ranch land from 20 to all 100 cells at once. In this game the ranch land is a board of **hexagon cells**; buying land lights more hexagons in gold.

`reference/shop-card-today.png` shows where the picture sits: about 170 x 170 px on a cream card, left of the title.
`reference/same-shop-icons.png` and `reference/game-ui-art.png` are the game's own pictures. **This is the drawing style to match.**

## Style: the most important rule
It must look as if the same artist drew it next to the founder box, for the same game:
- Chunky sticker icon, front view, slightly from above like the founder box. Thick even dark plum-ink outline (#1a1024) around every shape.
- Flat saturated fills. Each shape: base colour, ONE darker facet, ONE lighter facet, a small white glint. Nothing more.
- Large simple shapes, few details, readable at 48 px.
- NOT realistic, NOT 3D render, NOT airbrush, no noise, no texture, no soft glow, no gradients beyond the facets.
- Not blue like the founder box: this one is about land, so grass green and warm gold, with the gold ribbon.

## Draw two different designs, one image each
**A. Land chest** (`out/land-a.png`)
A chest the same size and build as the founder box, but its body is grass green with gold trim. On the lid, instead of a bow, three or four small hexagon land tiles (grass-green tops, brown earth sides) stacked like a tiny field, with a short white ranch fence and a gold ribbon around the chest. The front plate shows one gold hexagon.

**B. Hexagon field crate** (`out/land-b.png`)
One big hexagon slab of land (grass top, brown earth sides) seen slightly from above, wrapped with a gold ribbon and a bow like a present. On the grass: a short white ranch fence and two or three small gold hexagon outlines glowing, showing the land opening. No creatures.

## Rules for both
- One square image each, 1024 x 1024, the object centred and filling about 80% of the width.
- Background: real transparency. If that is not possible, one flat pure magenta #FF00FF everywhere outside the object, nothing spilling onto it.
- No letters, numbers, logos, people, creatures, or round two-tone capsules. Nothing from an existing game or brand.

## Finish
Look at each image yourself beside `founder-box-icon.png` and `same-shop-icons.png`, also shrunk to 64 px. If the style does not match, the outline is thin, or it does not read as "land" at small size, draw it again once.
Then write `out/DONE.md`: the files, their sizes, transparent or magenta background, and which skills you used.
