# Item icons, batch 5 — care items, machines, hunt goods, scrolls, drops

Game: Cyber Partner: Tournament (網線拍檔：錦標賽). Generate **original** item icons with your built-in image tool.
Do not edit any code or any file outside this folder. Write images to `out/` and add to `out/NOTES.md`
(one or two lines per file). The prompt that started you says whether to do **PART H**, **PART I** or **PART J**; do
only that part.

## Look at these first

- `reference/supplements-64px/*.png`, `reference/target-style-enlarged-8x.png`,
  `reference/target-style-on-game-tile.png` — the game's eight supplement icons. **This is the style to match.**
- `reference/accepted/*.png` — three icons from this job that the Owner accepted. Yours join this set: same outline
  weight, same pixel size, same colour depth.
- `reference/game-bits-coin.png` — the game's own coin (Bits). Coins you draw are this coin.
- `reference/current-goods-to-replace.png` — today's pictures of many of these items: painted, soft, full of tiny
  detail, a different style from the supplements. Use the sheet only to see which item is which.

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


## The items

Simplify hard. Each icon is **one chunky object with two or three colours**, not a detailed painting.

### PART H — care items and ranch machines (ten)

| File | Item | What it does | Design |
|---|---|---|---|
| `feed-meat.png` | 飼料 | feeds a partner | a roast meat joint on a bone, red-orange glaze, cream bone ends, one white glint. In the ranch this item is a small red roast on a bone, so keep that object |
| `protein.png` | 蛋白質 | attack up before a match | a thick round white tablet with one score line across it, pale-blue shading, lying at a slight tilt, with a second half tablet leaning on it |
| `wound-medicine.png` | 傷藥 | heals an injury | a fat roll of white bandage with its loose end curling out, fastened with a small red-cross clip |
| `medicine.png` | 藥品 | cures sickness | a short, fat syringe full of cyan medicine, gold plunger, one drop at the needle tip; drawn chunky, never thin |
| `auto-cleaner.png` | 奈米掃地機器人 | a robot that patrols and vacuums | a round white robot vacuum disc seen from a 3/4 top view, cyan light ring on top, dark bumper, two small yellow side brushes |
| `auto-feeder.png` | 智慧自動餵食機 | a machine that throws meat to hungry partners | a white tower with a round base, a glass hopper in the middle full of red meat pieces, and a small turret nozzle on top with a cyan light |
| `auto-royal-core.png` | 皇家雙效核心 | runs both machines at once | the robot disc in front and the feeder tower behind it, both trimmed in gold, with a small gold crown above |
| `royal-ranch.png` | 全自動皇家牧場 | a royal ranch cage | a tiny diorama on a green hexagon tile: a red barn with a gold crown on its roof and a white fence |
| `stellar-zoo.png` | 全自動星際動物園 | a space zoo cage | a tiny diorama on a violet hexagon tile: a glass dome holding a ringed planet and two stars |
| `founder-pack.png` | 創始馴獸師開拓禮盒 | a founder gift box | a royal-blue treasure chest with a gold ribbon bow and a gold crown emblem on its front |

### PART I — hunt goods (ten)

| File | Item | What it does | Design |
|---|---|---|---|
| `pistol-mag.png` | 手槍能量彈匣 | pistol shots | a short steel-grey magazine with three cyan energy rounds showing at the top |
| `paralysis-round.png` | 麻痺特殊彈藥 | shots that paralyse | one fat round bullet standing upright, purple casing, yellow lightning band round it, gold tip |
| `wire-reel.png` | 磁力鋼索捲盤 | lays a magnetic trip wire | a chunky cable reel wound with silver wire, with a red-and-blue horseshoe magnet on the wire's end |
| `hunt-bait.png` | 大型狩獵肉餌 | lures wild partners | a big dark-glazed roast tied with white string and a green herb sprig on top; clearly bigger and darker than the feed meat |
| `decoy-toy.png` | 怪獸誘餌玩偶 | a walking toy wild partners chase | a wind-up orange pumpkin toy with a carved smile, two small feet and a gold wind-up key on its back |
| `lure-light.png` | 信號誘引燈筒 | a light that draws partners at night | a squat lantern with a glowing warm-yellow glass, dark-teal cap and base, a ring handle on top |
| `bomb.png` | 戰術爆破炸彈 | a thrown bomb | a round black bomb with an orange hazard band, a gold pull ring and a short lit fuse |
| `mine.png` | 十字感應地雷 | a mine that goes off when stepped on | a flat round steel mine seen from 3/4 above, a red cross-shaped sensor glowing on top, four stubby legs |
| `hunt-supply-crate.png` | 狩獵戰備補給箱 | a crate of hunt tools | an open green crate with gold corners; a bomb, a meat joint and a wire coil stick out of the top |
| `ticket-pack.png` | 幸運轉蛋券禮包 | several gacha tickets | a fan of three tickets exactly like `reference/accepted/gacha-ticket-ACCEPTED.png` (teal, gold rim, gold four-point star stamp), tied at the bottom with a gold ribbon bow |

### PART J — scrolls, crystal, drops and expedition items (twelve)

The three scrolls are the same object as `reference/accepted/imprint-scroll-ACCEPTED.png` (an open scroll, two
rollers, tilted). Keep its shape, size and tilt.

| File | Item | What it does | Design |
|---|---|---|---|
| `scroll-imprinted.png` | 拓印卷（已拓印） | holds one copied skill | the accepted scroll, with one bold dark-blue burst mark (an eight-point spark) stamped in the middle of the sheet |
| `holo-scroll.png` | 全息拓印卷 | the rare scroll, can copy rare skills | the same scroll with **gold** rollers and a sheet in three soft diagonal bands (pink, pale yellow, cyan) like a hologram |
| `holo-scroll-imprinted.png` | 全息拓印卷（已拓印） | the rare scroll holding a skill | the holo scroll with a bold violet burst mark stamped in the middle |
| `exp-crystal.png` | 經驗結晶 | experience points for the tamer | a fat cyan crystal drop, faceted, with a white upward chevron inside it |
| `drop-coins.png` | 位元幣掉落 | a few coins dropped by an enemy | three of the game's coins, two lying and one standing |
| `drop-coin-heap.png` | 位元幣堆 | a lot of coins | a tall heap of the game's coins, about ten, with one coin standing on top |
| `loot-bag.png` | 戰利品袋 | a bag of loot | a bulging red-brown sack tied with gold cord, a gold star patch on its front |
| `first-aid-kit.png` | 急救包 | heals during an expedition | a white first-aid case with a red cross, red handle and two clasps |
| `revive-needle.png` | 喚醒針 | revives a fallen partner | a short fat injector, pink medicine, with a small gold heart on the barrel and a spark at the tip |
| `duo-salve.png` | 雙人藥膏 | heals tamer and partner together | a round open ointment tin, mint-green salve inside, two small white hearts on the lid leaning beside it |
| `blessing-pick.png` | 祝福三選一 | choose one of three blessings | three cards fanned out, gold, blue and pink, each with one white star |
| `card-plus.png` | 卡片 +1 | one more skill card | one upright card, blue with a gold border and a white star, and a big gold plus sign at its top-right corner |

Look at your own earlier images in `out/` before each new one so the set stays one set.
