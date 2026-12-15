# Item icons, batch 3 — the twenty gacha chips

Game: Cyber Partner: Tournament (網線拍檔：錦標賽). Generate **original** item icons with your built-in image tool.
Do not edit any code or any file outside this folder. Write images to `out/` and add to `out/NOTES.md`
(one or two lines per file). The prompt that started you says whether to do **PART C** or **PART D**; do only that part.

## Look at these first

- `reference/supplements-64px/*.png`, `reference/target-style-enlarged-8x.png`,
  `reference/target-style-on-game-tile.png` — the game's eight supplement icons. **This is the style to match.**
- `reference/same-set-examples/*.png` — three icons made earlier today in this same job. Yours join this set: same
  outline weight, same pixel size, same colour depth.
- `reference/current-cartridges-to-replace.png` — the dull cartridge pictures the chips borrow today (thirty flat
  grey-green shapes that all look alike). Do not copy them. Today a chip shows a cartridge that belongs to a
  different item, so the picture does not match the chip's name; each chip now gets its own picture.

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

## The chips

A player must tell every chip from the others by **colour and emblem** at 24 px, and the picture must say what the
chip does.

### PART C — ten growth chips (used on a partner in the ranch)

Six "overclock chips": the same object each time, a chunky square microchip seen slightly from above, with a row of
gold pins along the bottom edge and a bevelled face. Only the face colour and the big emblem change.

| File | Item | What it does | Face colour and emblem |
|---|---|---|---|
| `chip-hp.png` | 生命超頻晶片 | max HP up | rose-pink face, big white heart |
| `chip-attack.png` | 攻擊超頻晶片 | attack up | red face, big white sword pointing up |
| `chip-defense.png` | 防禦超頻晶片 | defence up | blue face, big white shield |
| `chip-speed.png` | 速度超頻晶片 | speed up, grows faster | yellow face, big white lightning bolt |
| `chip-personality.png` | 性格重塑晶片 | choose a new personality | purple face, big white mask that is half smiling and half frowning |
| `chip-memory.png` | 記憶體擴充晶片 | +2 G entry capacity | teal face; this one is a longer memory module with notches and a big gold plus sign |

Three "all-round overclock cores" (全能超頻核心 α / β / Ω): a round reactor core, a glowing orb held in a metal ring
with three clamps, front view. The three are one family but three clear ranks:

| File | Rank | Design |
|---|---|---|
| `core-alpha.png` | lowest | bronze ring, green orb, **one** small gold stud on the ring |
| `core-beta.png` | middle | silver ring, blue orb, **two** gold studs |
| `core-omega.png` | highest | gold ring with small wings on the sides, orb split into three bright colours (pink, yellow, cyan), **three** gold studs |

And one chip from the hunt group:

| File | Item | What it does | Design |
|---|---|---|---|
| `stun-mag.png` | 高壓麻痺彈匣 | shots stun twice as long | a short fat ammunition magazine, dark blue, with three yellow lightning-tipped rounds showing at the top and a yellow lightning mark on its side |

### PART D — ten hunt and bounty chips (loaded before a hunt or a battle)

| File | Item | What it does | Design |
|---|---|---|---|
| `sure-wire.png` | 量子必中鋼索晶片 | the first partner caught by the wire is captured for sure | a coiled cyan steel wire lasso forming a loop, with a red-and-white bullseye target in the middle of the loop and a small metal handle |
| `rare-bait.png` | 高純度異色誘餌 | lures the area's rarest partner | a plump bait dumpling on a short gold cord, coloured in three bands (teal, violet, pink) like an oil-slick sheen, with one white four-point glint on it |
| `gravity-field.png` | 重力緩速力場匣 | wild partners move at half speed | a squat projector base holding a violet dome; inside the dome a heavy black iron weight and two big white chevrons pointing down |
| `elite-radar.png` | 歷戰菁英雷達 | a battle-hardened elite appears | a round handheld radar with a short handle, red casing, dark green screen with one sweep line and one large red blip shaped like a horned head with a scar |
| `ancestor-radar.png` | 祖靈血脈雷達 | an ancestor spirit appears | the same handheld radar, violet casing with gold trim, screen showing one large pale-blue spirit flame blip |
| `chrono-clock.png` | 次元時鐘擴充匣 | +120 seconds of hunt time | a chunky stopwatch, blue case and gold crown button, white dial with two hands and a green wedge added to the dial (the extra time) |
| `bounty-alpha.png` | 強敵賞金信標 α | battle prize ×1.5 | a signal beacon: short striped base, glass lamp on top with a gold coin emblem inside. **Green** lamp, **one** light ray stud on the base |
| `bounty-beta.png` | 強敵賞金信標 β | prize ×2 | the same beacon, **blue** lamp, **two** studs |
| `bounty-gamma.png` | 強敵賞金信標 γ | prize ×3 | the same beacon, **purple** lamp, **three** studs |
| `bounty-omega.png` | 強敵賞金信標 Ω | prize ×5 and a metal shard | the same beacon, **gold** lamp with a small crown on top, **four** studs |

Look at your own earlier images in `out/` before each new one so the set stays one set.
