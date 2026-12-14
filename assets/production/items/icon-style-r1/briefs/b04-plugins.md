# Item icons, batch 4 — the thirty hunt plug-ins

Game: Cyber Partner: Tournament (網線拍檔：錦標賽). Generate **original** item icons with your built-in image tool.
Do not edit any code or any file outside this folder. Write images to `out/` and add to `out/NOTES.md`
(one or two lines per file). The prompt that started you says whether to do **PART E**, **PART F** or **PART G**; do
only that part.

## Look at these first

- `reference/supplements-64px/*.png`, `reference/target-style-enlarged-8x.png`,
  `reference/target-style-on-game-tile.png` — the game's eight supplement icons. **This is the style to match.**
- `reference/same-set-examples/*.png` — three icons made earlier today in this same job. Yours join this set.
- `reference/current-cartridges-to-replace.png` — today's thirty plug-in pictures: flat, dull, and so alike that a
  player cannot tell them apart. Use the sheet only to see which item is which. Do not copy its shapes or colours.

## Style


1. Chunky pixel art as if drawn on a 64×64 grid: stair-stepped edges, no smooth curves, no airbrush, no gradients.
   Crisp pixel edges.
2. Thick dark plum/navy outline all round, about 2 px at 64 px scale.
3. Flat saturated colour in **three** steps per material (light, base, shade) plus one small white highlight glint,
   and one or two small material details (gold pins, a rivet, a cord). Bright and toy-like, never grey, brown or
   muddy.
4. One object, front view or slight 3/4, bold silhouette, nothing thinner than 2 px at 64 px scale; it must read at
   24 px. **The emblem on the object is large**: it takes about half the object's face.
5. The object fills about 85% of the square, centred. Compact shapes.
6. No text, letters, numbers, Greek letters, frame, tile, ground shadow, glow halo, floating sparkles or background.
   Transparent background (or flat pure green `#00FF00` if you cannot).
7. Nothing that resembles another company's product or logo. In particular no two-colour ball with a band and a
   centre button.


## The plug-ins

A plug-in is a gadget a hunter slots in before a hunt. There are three kinds, and each kind is one gadget shape so a
player learns the kind by its silhouette and the exact plug-in by its **colour and big emblem**. The emblem takes
about half the gadget's face and must read at 24 px.

### PART E — nine analyzers (分析器): they show information about a wild partner

Gadget: a chunky handheld **scanner** with a short grip at the bottom and a large round lens-screen, mint-green
casing, dark teal screen. The emblem glows on the screen in bright white-mint.

| File | Item | It shows | Emblem on the screen |
|---|---|---|---|
| `analyzer-stage.png` | 世代分析器 | growth stage | three bars rising like steps |
| `analyzer-race.png` | 種族分析器 | race | a paw print |
| `analyzer-faction.png` | 陣營分析器 | faction | a small flag on a pole |
| `analyzer-hp.png` | 生命值分析器 | max HP | a heart |
| `analyzer-personality.png` | 性格分析器 | personality | a smiling face |
| `analyzer-capacity.png` | 容量分析器 | storage size needed | a memory card with a notched corner |
| `analyzer-all-alpha.png` | 綜合分析器 α | several things, lowest rank | an eye; bronze trim round the lens; one gold stud on the grip |
| `analyzer-all-beta.png` | 綜合分析器 β | more things, middle rank | an eye; silver trim; two gold studs |
| `analyzer-all-omega.png` | 綜合分析器 Ω | everything, top rank | an eye with three lashes like rays; gold trim and a small antenna; three gold studs |

### PART F — six checkers (檢查器) and four stage radars (世代雷達)

Checker gadget: a chunky **counter pad**, coral-pink casing, cream screen with three small tally marks along the
bottom edge, one round button. It counts what the hunter has left. The emblem is drawn on the screen in dark plum.

| File | Item | It counts | Emblem |
|---|---|---|---|
| `checker-shot.png` | 射擊檢查器 | shots left | a bullet |
| `checker-wire.png` | 鋼索檢查器 | wires left | a coil of wire |
| `checker-lure.png` | 誘引道具檢查器 | lures left | a piece of meat on a bone |
| `checker-trap.png` | 傷害陷阱檢查器 | bombs and mines left | a round bomb with a fuse |
| `checker-all.png` | 全道具檢查器 | everything | four small squares in a 2×2 grid, gold trim on the casing |
| `checker-memory.png` | 記憶卡檢查器 | memory card space | a memory card with a notched corner |

Radar gadget: a **radar dome**, a wide low base with a round glass dome over a dark screen with two rings and one
sweep line, short antenna on top. Blips glow on the screen.

| File | Item | It marks | Casing colour and blips |
|---|---|---|---|
| `radar-stage-alpha.png` | 世代雷達 α | baby-stage partners | sky-blue casing, **one** small yellow blip |
| `radar-stage-beta.png` | 世代雷達 β | growing-stage partners | sky-blue casing, **two** blips |
| `radar-stage-gamma.png` | 世代雷達 γ | mature-stage partners | sky-blue casing, **three** blips |
| `radar-stage-omega.png` | 世代雷達 Ω | hidden awakened partners | royal-blue casing with gold trim, **four** blips and a tiny crown on the antenna |

### PART G — three faction searches (搜尋) and eight race radars (族雷達)

Same radar dome as PART F (look at your PART F radars in `out/` first). Here the dome shows **one large emblem**
instead of blips, and the casing colour changes.

| File | Item | Casing colour | Emblem on the screen |
|---|---|---|---|
| `search-iron.png` | 黑鐵搜尋 (Black Iron faction) | dark gunmetal with red rivets | an anvil |
| `search-radiance.png` | 心輝搜尋 (Heart Radiance faction) | warm gold | a heart with short rays |
| `search-rift.png` | 裂隙搜尋 (Rift faction) | violet | a jagged crack |
| `radar-dragon.png` | 龍族雷達 | red | a horned dragon head in profile |
| `radar-beast.png` | 獸族雷達 | orange | a fang-toothed beast paw with claws |
| `radar-wing.png` | 羽翼族雷達 | sky blue | a feathered wing |
| `radar-abyss.png` | 海淵族雷達 | deep sea blue | a fish fin over a wave |
| `radar-star.png` | 星靈族雷達 | pale yellow | a four-point star with a small ring |
| `radar-nether.png` | 幽冥族雷達 | purple | a ghost flame with two eyes |
| `radar-forest.png` | 森羅族雷達 | leaf green | a leaf with a curled sprout |
| `radar-machine.png` | 機巧族雷達 | teal-grey steel | a cog with a bolt in the centre |

Look at your own earlier images in `out/` before each new one so the set stays one set.
