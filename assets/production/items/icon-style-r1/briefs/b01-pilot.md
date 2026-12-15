# Item icon pilot — four icons in the supplement style (Cyber Partner: Tournament / 網線拍檔：錦標賽)

Generate **original** item icons with your built-in image tool. This is a small pilot: the Owner will compare the
results with the game's existing supplement icons before any more are drawn, so **matching that style exactly matters
more than anything else**. An earlier redraw was rejected for not matching the game.

Do not edit any code or any file outside this folder. Write images to `out/` and a short `out/NOTES.md`.

## Look at these first

- `reference/supplements-64px/*.png` — the eight target-style icons, the real game files (64×64 px).
- `reference/target-style-enlarged-8x.png` — the same eight enlarged so the pixel grain is visible.
- `reference/target-style-on-game-tile.png` — how they look in the game (48 px icon on a cream tile, phone at 3×).
- `reference/workshop-list-phone.png` — the phone screen where the four new icons appear (list of cards, each with a
  56 px cream tile at the left). The 力量錠+ card already shows a target-style icon; the other four do not.
- `reference/current-four-to-replace.png` — today's four off-style icons. Use them only to see **what each object is**,
  not how to draw it.

## The style to match (read it off the eight reference icons)

1. **Chunky pixel art, as if drawn on a 64×64 pixel grid.** Stair-stepped edges, big pixels, no smooth curves, no
   anti-aliased vector look, no soft airbrush, no gradients. When your image is reduced to 64×64 it must still look
   like the reference icons, with the same pixel size.
2. **Thick dark outline** all the way round (dark plum / navy ink, about 2 px at 64 px scale), the same weight as the
   references.
3. **Flat saturated colour** in two or three steps per material (base, one shade, one light), plus **one small white
   highlight glint**. Bright, clean, toy-like; never dull, grey or muddy.
4. **One simple object, front view or a slight 3/4 tilt**, with a bold silhouette. Few parts. Nothing thinner than
   2 px at 64 px scale. It must read at 24 px.
5. The object **fills about 85% of the square**, centred, like the references.
6. **No** text, letters, numbers, frame, tile, background shape, ground shadow, glow halo, sparkles floating outside
   the object, or scenery. The game adds the cream tile itself.

## The four icons

| File key | Name | What it is | Design |
|---|---|---|---|
| `gacha-ticket` | 數碼轉蛋券 gacha ticket | Currency for the capsule-toy machine | One ticket, tilted about 15°, deep teal body with a gold rim and a half-round notch cut into each short side; in the middle a simple capsule-toy ball (top half pink, bottom half white, dark band). No fine line patterns, no holographic gradient. |
| `imprint-scroll` | 拓印卷 imprint scroll | A blank scroll that copies a move | One scroll lying on a diagonal, partly unrolled: a pale cyan sheet between two chunky steel-blue rollers with teal bands. The sheet is blank (at most one small stamp square). No circuit lines. |
| `grade-lure` | 高資質誘餌 high-grade lure | Bait used on the next hunt; doubles the chance of top-grade wild partners | A premium bait treat: a round rose-pink glazed bait ball tied with a gold ribbon bow, with one gold star on its front. It must not look like the heart biscuit (`snack.png`) or the green bag (`growth.png`). |
| `supernova-alloy` | 超新星合金 supernova alloy | A rare ingot that raises a partner by one star | One chunky metal ingot in a slight 3/4 view, hot orange to gold in flat steps, with one white-yellow four-point star flare set on its top face. Bright and precious, not brown. |

Each of the four must look like it belongs in the same set as the eight references and be easy to tell apart from
them and from each other by colour and silhouette.

## Deliverables

For each key make **two candidates** (`a` and `b`, a real design difference between them, same style):

- `out/<key>-a.png` and `out/<key>-b.png` — one icon per image, square, the object centred and filling about 85%.
  Background: transparent if your tool can; otherwise one flat pure green `#00FF00` with no shadow, glow or texture
  (it will be keyed out). Do not draw the cream tile.
- `out/NOTES.md` — one or two lines per file: the prompt idea and anything you know is off.

Eight images in total. Do not make a contact sheet; the comparison is done afterwards from your single images.
