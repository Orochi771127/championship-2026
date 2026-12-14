# Item icons, round 2 — the metals, their shards, the alloy, and the ticket again

Game: Cyber Partner: Tournament (網線拍檔：錦標賽). Generate **original** item icons with your built-in image tool.
Do not edit any code or any file outside this folder. Write images to `out/` and add to `out/NOTES.md`
(one or two lines per file). The prompt that started you says whether to do **PART A** or **PART B**; do only that part.

## Look at these first

- `reference/supplements-64px/*.png`, `reference/target-style-enlarged-8x.png`,
  `reference/target-style-on-game-tile.png` — the game's eight supplement icons. **This is the style to match.**
- `reference/accepted/imprint-scroll-ACCEPTED.png` — a round-1 icon the Owner accepted. Yours join this set.
- `reference/current-metals-to-replace.png` — today's metal icons. They are dull, flat and low-resolution. Use them
  only to see which item is which; do not copy their shapes or colours.
- `reference/ticket-round1-REJECTED-centre-motif.png` — round-1 ticket. The ticket body is fine; the centre ball was
  **rejected** because it looks like another company's well-known capture ball.

## Style (same as round 1, with what round 1 lacked)

1. Chunky pixel art as if drawn on a 64×64 grid: stair-stepped edges, no smooth curves, no airbrush, no gradients.
   Keep the pixel edges **crisp**; round 1 came out slightly soft.
2. Thick dark plum/navy outline all round, about 2 px at 64 px scale.
3. Flat saturated colour in **three** steps per material (light, base, shade) plus one small white highlight glint,
   and **one or two small material details** the way the references have a cork, a tassel or an emblem. Round 1 was a
   little too plain. Bright and toy-like, never grey, brown or muddy.
4. One object (a shard icon may be one big piece plus one small chip), front view or slight 3/4, bold silhouette,
   nothing thinner than 2 px at 64 px scale; it must read at 24 px.
5. The object fills about 85% of the square, centred. Compact shapes, not long thin bars.
6. No text, letters, numbers, Greek letters, frame, tile, ground shadow, glow halo, floating sparkles or background.
   Transparent background (or flat pure green `#00FF00` if you cannot).

## The metals: each must show what its name says

Six families. Each has a **whole** item and a **shard**. Draw the whole first, then make the shard **from your own
whole image**: the same material, colours and motif, as a broken-off jagged piece (one large fragment plus one small
chip) that shows part of the motif. Whole and shard must be obviously the same stuff, and the shard obviously the
lesser one. The six families must be easy to tell apart by colour **and** by shape, at 24 px.

"Ore" (礦石) means raw: crystal growing out of rough rock. "Metal" (金屬) means refined: a cast ingot. "Alloy" (合金)
means two metals joined: a two-tone forged piece.

| Family | Whole (file) | Shard (file) | Game colour | What the name says → design |
|---|---|---|---|---|
| 艾瑪 Emma | 艾瑪金屬 `emma-metal.png` | 艾瑪金屬碎片 `emma-shard.png` | lavender `#B9A6FF` | A gentle, pearly refined metal. A rounded, polished lavender ingot with a pearl sheen and one small four-petal flower stamp on top. |
| 貝塔 Beta | 貝塔礦石 `beta-ore.png` | 貝塔礦石碎片 `beta-shard.png` | green `#37E39B` | A tough raw ore. A sturdy chunk of dark slate rock with thick bright emerald crystals growing out of the top. |
| 時晶 Chrono ore | 時之礦石 `chrono-ore.png` | 時之礦石碎片 `chrono-ore-shard.png` | sky blue `#53C6FF` | Time, raw. Rough rock holding a sky-blue crystal that grew in an **hourglass** shape (two crystal cones tip to tip), a few grains of light falling inside. |
| 時鋼 Chrono metal | 時之金屬 `chrono-metal.png` | 時之金屬碎片 `chrono-metal-shard.png` | pale ice cyan `#9FF0FF` | Time, refined into steel. A cast pale-cyan steel ingot with a **clock face** inlaid on its top: a ring and two clock hands, no numerals. |
| 時輪 Chrono alloy | 時之合金 `chrono-alloy.png` | 時之合金碎片 `chrono-alloy-shard.png` | rose pink `#FF5F9E` | "Time wheel", two metals. A thick **cog wheel** forged from rose-pink metal with a silver hub and rim band; chunky teeth. |
| 星核 Supernova | 超新星金屬 `supernova-metal.png` | 超新星金屬碎片 `supernova-shard.png` | amber gold `#FFB52E` | "Star core". An amber-gold ingot split by a star-shaped crack with a white-hot core glowing inside it. |

Shard hints: Emma, a snapped ingot corner with half the flower stamp; Beta, one broken emerald crystal on a bit of
slate; Chrono ore, one crystal cone of the hourglass; Chrono metal, an ingot corner with part of the dial and one
hand; Chrono alloy, a cog segment with two teeth; Supernova, a jagged amber piece with one white-hot star point.

**超新星合金 Supernova alloy** `supernova-alloy.png` — a different, rarer item than the supernova metal: it raises a
partner by **one star**. Draw a thick **five-point star-shaped ingot**: blazing orange-gold with a white-hot centre,
bound by a dark violet metal band (the second metal). It must not look like a plain gold bar or a gold coin.

## The ticket again

數碼轉蛋券 gacha ticket, currency for the capsule-toy machine. Keep the round-1 body: a short, tall ticket tilted about
15°, deep teal with a gold rim and a half-round notch in each short side, a little larger so it fills the square.
Replace the centre. It must **not** be a ball split into two colour halves, must have **no** band across the middle
and **no** centre button, and must not be red-and-white.

- `gacha-ticket-a.png` — centre: a bold gold four-point star stamp inside a gold ring.
- `gacha-ticket-b.png` — centre: a small capsule-machine **crank knob** seen from the front (a gold round dial with a
  single raised turning bar across it and a small star above).

## Parts

- **PART A** (8 images): `gacha-ticket-a`, `gacha-ticket-b`, `emma-metal`, `emma-shard`, `beta-ore`, `beta-shard`,
  `chrono-ore`, `chrono-ore-shard`.
- **PART B** (7 images): `chrono-metal`, `chrono-metal-shard`, `chrono-alloy`, `chrono-alloy-shard`,
  `supernova-metal`, `supernova-shard`, `supernova-alloy`. If PART A images already exist in `out/`, look at them
  first so the two parts are one set.

One image per file, square, PNG, in `out/`. No contact sheet.
