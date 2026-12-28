# Championship Owner Direction

<!-- record-id: GITHUB_COPY_KEPT_ONLY_20261225 -->
## 2026-12-25 — The GitHub copy only has to be kept; the official site comes first

Owner: 「GitHub 那一版不重要啊，可不可以另外存一個檔？現在是正式服有上去比較重要，然後github版只要有存起來就好。」

- The repository keeps the source and the art. The old GitHub address already shows the "moved" page only (2026-12-24).
- `character-asset-bridge.yml` checked the reduced copy for GitHub Pages and its 1 GB limit. It runs by hand only and never holds up a merge or the official site.

<!-- record-id: NEW_PROLOGUE_20261225 -->
## 2026-12-25 — The New Game opening is replaced: one film, and both names are written inside it

Owner: 「我覺得新序章就可以先把現在遊戲的序章替換掉」, 「把那個新序章裡面的取名那個地方跟系統做結合…就是把舊的那個系統取名替換掉」, 「走路只要走兩步，然後旁邊的海報…改成那個龍跟小滿打架的那個照片，然後主角要說阿忘記看那場比賽了，然後拿出那個手機…主角看著發光的螢幕，然後就接到燈開始熄滅」, 「我也好想要有搭檔可以一起參加比賽喔」, 「電腦版還有直立手機橫的手機值都調配好」.

- Order: light opens on the river path, two steps, the match poster, 「啊！我忘記看那場比賽了！」, the phone until night, the wish, the lamps go out, a hand reaches for the heart, the Association's call saves it, Ai-chan, the world of photos and wishes, the egg.
- The match itself is no longer played. This replaces the match pages of `OPENING_REPLAY_20261219`; its canon stays (photos and wishes make a world, never partners; Ai-chan comes by phone; no door).
- The player's name goes on the tamer licence and the partner's name on the paper note on the shell: typed or drawn by lot. The two old naming screens are gone.
- The box coming out IS the choice (Owner: 「我以為愛講拿出那箱蛋的時候就是已經開始選蛋了」): box, choose an egg, 「等等！」 the licence, catch the egg, knock, its name.
- One look with the rest of the game (Owner: 「風格要一致不要有都另外做」): the prologue uses the story mode's box, plate and keys (`ui/storyVn.css`) and the shared size tokens. It has no type sizes, boxes or buttons of its own.
- The hero's and passers-by's eyes stay hidden: the hero is whoever plays. The partner is never drawn before it hatches.
- Pictures carry no words. Every word is live text in five languages over a silent film, so a language never needs its own film. Upright and lying screens each have their own cut of every film.
- `app/openingStoryScript.js` is the page list, `app/openingStoryFilm.js` plays the films, `app/openingSound.js` ties each sound to a moment of its film. After any change of films or pictures run `scripts/build-new-prologue-manifest.mjs`, then `scripts/pin-new-prologue-files.mjs`.

<!-- record-id: CARD_TALENT_BALANCE_20261224 -->
## 2026-12-24 — Skill cards and commander talents follow the approved table

Owner: 「好」, answering 「要我照那兩張表修改卡片和天賦的數字，等上市後再上線嗎？」. Planned for after the launch at first; the same day the Owner put it into the evening update (「第二個一起進」, answering 「卡片與天賦數值（PR 626）要不要一起進今晚？」).

- Cards: 加油聲援 15, 急救噴霧 12, 掩護指令 15, 弱點標記 30, 干擾煙幕 25, 營養劑 8, 鎮靜香 also heals 6, 活力循環 3, 全軍突擊 25, 爆擊教範 60 points of 100, 連攜號令 gives the team 30 % TP.
- 麻痺彈 and 陷阱繩 stop a foe when it next chooses an action. Aimed cards pick the foe with the most HP.
- Talents: 好心情 is gone and its points come back. Per rank: 心輝共鳴 12 %, 裂隙共鳴 30 %, 蓄能 10. This replaces those lines of `TAMER_TALENTS_T3_20261118`.
- 覺醒共鳴 is dealt only when a partner in the battle can awaken; otherwise another card comes (Owner: 「好，就照你建議」).
- The world map uses the same card table.
- `CARD_CALL_FLOATS_20261224`: Owner, on the yellow plate with the name of the thrown card: 「把那個黃背板去掉就是只要看得清楚的文字，然後可以浮出然後馬上消失或者是往上飄散」. Outlined words come up above the party's bars, rise and are gone within a second.

<!-- record-id: PLAYER_VERSION_AND_DIAMONDS_20261224 -->
## 2026-12-24 — The game opens as Ver 1.0; plain diamonds; land no longer enlarges the hunt memory card

Owner: 「最終我們決定開放的時候是ver1.0,那之後我們都會累積一定程度的更新以後才會在那個V E R的版本號做變動」, 「鑽石應該要寫零…點了先沒有作用等我們把之後有打算開放儲值這個再談」, 「好，全部改成鑽石」.

- Players see `Ver 1.0`. The one source is `src/championship/gameVersion.js`. It changes on the Owner's word, after a batch of updates, not with every deploy.
- The ranch bar always shows the diamond figure, 0 too. A tap opens nothing until the Owner decides about top-ups.
- All five languages say plain 「鑽石」. The words 「測試鑽」 and 「沒有真實付款」 are gone. This replaces the wording rule in the self-review line of the diamond economy record (2026-11-02). Prices, wallet and save are unchanged.
- Land and the hunt memory card: 「狩獵記憶卡在商店有賣記憶卡的擴充啊，為什麼土地這邊會加？請把狩獵記憶卡從擴充土地取消」. A land step gives 10 cells and 8 G of ranch capacity. The hunt memory card grows in the Shop and by the hunter talent only. This replaces the +8 G memory card of 2026-11-02 and 2026-11-03.
- The land plate on 設施配置 counts the cells in use against the land open now (20 before any expansion), not against the final 100: 「應該是要用成目前的最大上限」.

<!-- record-id: FOUNDER_TITLE_20261224 -->
## 2026-12-24 — The founder box gives a title and the card frame; nothing is sold at launch

Owner: 「好，創始禮盒改成送稱號跟名片框，更新到官網」, 「應該說你把它做成兩個」, 「把原本的那一包隱藏起來…之後如果我想要把它改成賣錢，我就可以直接快速地轉換」.

- The free box holds the title 「創始」 and the gold card frame. No diamonds, gacha tickets or machine cores.
- Whoever took the earlier free box keeps all of it and holds the title too.
- The box prepared for sale (NT$199) stays whole and hidden while payments are closed. It has its own card, beside the free one.
- Contract: `docs/contracts/championship/FOUNDER_TITLE_20261224.json`. It replaces the founder box contents of 2026-12-20.

<!-- record-id: HUNT_GATE_FEES_20261221 -->
## 2026-12-21 — Four hunt gates cost less to enter

Owner: 「狩獵場門票價格你覺得要不要調整你幫我看啊…為什麼都要問我」. The price is the economy task's call.

- 礦坑 500 (was 830), 火山 900 (was 1,350), 綠洲 1,000 (was 2,800), 遺跡 1,200 (was 4,000) Bits. The other twelve gates keep the cartridge's fee.
- Reason: a hunt is 60 seconds and pays almost no Bits; on the day these gates open, one hunt now costs at most about 15 minutes of play instead of up to 49.
- `gate-table.r1.json` keeps the cartridge's fees. Contract: `docs/contracts/championship/HUNT_GATE_FEES_20261221.json`.

<!-- record-id: REWARD_LOOPHOLES_20261221 -->
## 2026-12-21 — A tournament pays once; every repeatable win ticket shares one daily ten

Owner: 「好，把冠軍賽和轉蛋券的漏洞修掉」, answering 「冠軍賽獎金只發一次，兩種轉蛋券都算進每天的上限」.

- The Championship (50,000 Bits) and the World tournament (300,000 Bits) pay their prize and their 2-4 gacha tickets the first time each is won. A tournament won before can be played again for nothing; its plate says 「已奪冠・無獎金」.
- A Data Arena cup's 2-4 tickets and the 幸運籤 skill card's ticket count toward the ten win tickets a day. Beacon tickets and once-only prizes stay outside it.
- Contract: `docs/contracts/championship/REWARD_LOOPHOLES_20261221.json`.

<!-- record-id: ADDRESS_SWITCHES_LOCAL_20261220 -->
## 2026-12-20 — Switches in the address count on this computer only

Owner: 「關掉並更新」, 「接著關掉」, 「一起關掉」, 「都關掉」. A link must not give a player money, rank, hidden modes, weaker rivals or other rules.

- These answer on `localhost`, `127.0.0.1` and `[::1]` only; every public address ignores them: `?qa=unlock`, `?presentation=developer`, `?modes=all`, `?clock=native`, `?arenaAi=`, `?mode=`, `?relay3v3=`, `?relaySide=`, `?moveSystem=`, `?arenaSeed=` and every `?battle…=` switch (`battleAi`, `battleCast`, `battleTaxonomy`, `battleBurst`, `battlePolicy`, `battleFx`, `battleArt`). Earlier records that offer one of them for comparison mean a local page.
- Other keys are still read at a public address, because none of them gives a reward. Examples: display fallbacks (`responsiveLayout`, `gateMode`, `moveVfx`, `tacticRecord`, `juicy`), art review keys, `?worldMap=0` (hides the world map entry), `?playtest=1` (a download of the player's own record), `?arenaQa=1` (read only), `?worldSoak=1` (a measurement trip: the tamer cannot fall, and it pays nothing) and the analytics keys.
- `?ranchExpansion=prototype` is also still read. Its free expansion button cannot appear with today's ranch, and the ranch refuses the gift. Close it before any change to that ranch layout.
- Saves that already gained from a switch are left alone.

<!-- record-id: FOUNDER_ECONOMY_20261220 -->
## 2026-12-20 — Launch prices: smaller coin bags, the two royal cages by pulls only, one prize per title

Owner: 「為什麼皇家牧場跟星際動物園會用合成就可以得到啊？這個我想要改掉耶」, 「抽獎卷也很好拿，所以不用送啊，就是讓他們去抽」, 「不用調就是那個本來就是比較難拿的」, 「我也希望金錢包的金幣量也調低一點」, 「3分之一」, 「百元禮包，不要送皇家牧場啦」.

- The royal ranch and the stellar zoo leave the furnace. They come out of premium pulls only, at the same odds, and nothing is given after a number of pulls.
- The four coin bags hold 10,000 / 20,000 / 50,000 / 150,000 Bits. The second is now 「位元幣中錢袋」.
- The founder box holds 1,000 diamonds, 10 gacha tickets, one feed core, one clean core and its own brag card frame. No royal ranch.
- The brag card of a tamer who holds the box wears that frame, with 「創始馴獸師」 on its plate. The Owner left the choice between three frames to the implementer; the gold and blue one is used, the other two are kept for later.
- A title pays its prize once. A title already won can be fought again with no entry fee and no prize.
- The 18-star zone chest pays 300 diamonds.
- Contract: `docs/contracts/championship/FOUNDER_ECONOMY_20261220.json`. Payment for the box is not decided and not part of it.

<!-- record-id: OPENING_REPLAY_20261219 -->
## 2026-12-19 — The New Game opening: last tournament's replay, a phone call, a world made of photos and wishes

Owner: 「聲音跟劇情好像沒有搭配得上，然後貓咪他是透過手機來跟你聯絡，所以不知道為什麼會有門」, 「一開始看到的那些圖還有角色都不是現在這個玩家固定搭配的夥伴…真正屬於你的搭檔是後面給的那一顆蛋」, 「直接說啊，那是他們的暗號就好了，就是那個對話有點不像自然語言」, 「大家在網路上留著這些照片跟許下的心願就慢慢匯聚成這個…世界的地方，世界而不是長成拍檔」.

- Canon: photos and wishes people left online gather into a **world**. Partners live in that world; they do not grow out of photos.
- The creatures in the first pages are another tamer's, in the replay of the last tournament. The player's partner is the egg given later, and its two taps become their own signal.
- Ai-chan reaches the player by phone. There is no door anywhere, and every sound belongs to what the page shows.
- 「啊！那是他們的暗號！」 is the Owner's line. Dialogue is spoken language, two short lines a page.
- Made with Codex (gpt-6.3-astra): layered match pictures, the world, nine photos, three wishes (`match-replay-r1-20261219`), the effects layer `app/openingStoryFx.js`, fourteen sounds (`original-opening-sfx-r1`, CC0 recordings plus in-house synthesis) and a native-reader pass over English, Japanese, Thai and Vietnamese.
- `app/openingStoryScenes.js` draws the pages, `app/openingSound.js` says which page plays which sound. Reduced motion ends every page on its finished picture. Mute and the sfx volume apply; a missing sound or picture never holds a page.

<!-- record-id: DEX_ONE_VIEW_KEY_20261219 -->
## 2026-12-19 — The Dex picture has one small key: illustration or ranch look

Owner: 「圖鑑的高清立繪跟時機動作可以改成一個按鈕嗎？一般都是保持高清立繪」, 「叫牧場模樣好了，切回只有牧場模樣的待機動作不用其他的動作，然後再按一下就換回高清立繪然後保持一個按鈕的大小，不用分成兩半的感覺」, 「現在的按鈕就是太長，然後又太大顆了…一般小按鈕就好」.

- The detail opens on the illustration. 「牧場模樣」 swaps it for the partner's idle seen from above; the same key then reads 「高清立繪」 and swaps back.
- Idle only: the turn key and the walk, attack and cheer keys of 2026-10-28 are gone from the Dex. The motion data stays, the battle and story screens use it.
- The key is a small pill in the picture's lower right corner, the same size for both names, with a 44 px touch target round it.
- Names in the other languages are our translation: Ranch look / HD art, 牧場での姿 / イラスト, ลุคในฟาร์ม / ภาพ HD, Ở trang trại / Ảnh HD.

<!-- record-id: STAGE_NAMES_20261218 -->
## 2026-12-18 — The four growth stages get new names, in every language

Owner: 「幼年期I能不能全遊戲改成初生體，幼年期II改成幼生體，成長期改成 成長體，成熟期改成成熟體，你先盤點…要全部不要漏掉的來改動，包含其他語言的」. It replaces the old stage names wherever the game shows them: Dex, partner list, shop, hunt radar and analyzers, 3v3 arena, title matches, journey, cyber dungeon, capsule bag, help, evolution show.

| Generation | 繁中 | 日本語 | English | ไทย | Tiếng Việt |
|---|---|---|---|---|---|
| 1 (was 幼年期Ⅰ) | 初生體 | 初生体 | Hatchling | ร่างแรกเกิด | Sơ sinh |
| 2 (was 幼年期Ⅱ) | 幼生體 | 幼生体 | Youngling | ร่างเยาว์วัย | Ấu thể |
| 3 (was 成長期) | 成長體 | 成長体 | Junior (kept) | ร่างเติบโต | Thiếu niên (kept) |
| 4 (was 成熟期) | 成熟體 | 成熟体 | Prime (kept) | ร่างโตเต็มที่ | Trưởng thành (kept) |

- The Owner chose the Traditional Chinese names; the other languages are our translation of them. Simplified Chinese follows by itself.
- Text that meant both young stages now names both (「初生體與幼生體」); the radar and the battle texts, where one name must do, say 幼生體.
- A partner with no race yet showed 「種族：幼生」, which now reads like a stage: it says 「未定」, as the faction beside it does.
- Names only: no rule, number or save field changed. Records, reports and code comments from before this date keep the old words.
- `tests/championship-stage-names-cases.mjs` fails when an old name comes back in any shown text.

<!-- record-id: RANCH_AWAY_TIME_20261218 -->
## 2026-12-18 — Partners' time goes on while the player is away

Owner, with a phone screenshot of every partner asleep at 16:13: 「為什麼下午4:13這些夥伴還會再睡覺嗎？」, then 「玩家的夥伴的時間。在玩家沒有上線的時候也可以照常計算嗎？」. The Owner approved the proposal below with 「嗯 好做完後自我審查沒問題就合併更新到正式站cyberpartnergame.com」. OWNER_APPROVED_ADAPTATION; it replaces the rule of 2026-11-02 that only growth counts offline, and only up to twelve hours.

Cause: the ranch runs only on its own screen. A partner asleep when the game closed kept its full tiredness and started the same sleep over on every opening.

| Time away from the ranch (game closed, background, hunt, battle, other screens) | Rule |
|---|---|
| Growth | counts in full to the end of the stage; the evolution waits for the player |
| Sleep | runs out and comes back on the ranch's own clock and the 22:00-07:00 nap |
| HP, TP, stress | the slow HP recovery counts; infirmaries and the hot spring keep treating |
| Hunger | counts, but stops at the hungry bubble (satiety 2) |
| Food left out | unchanged: at most twelve hours |
| Sickness, collapse, death, droppings, training, affection, journal rewards | never |

Code: `raising/realtimeAwayTime.js` (the rules) and `catchUpRanch` in the app. The time is the device's own; a server clock for signed-in players is a separate step that needs its own yes.

Same day, same approval: the ranch dock stays hidden until the ranch is mounted (its unstyled square keys used to flash on opening), and the brag card says CYBER PARTNER: TOURNAMENT instead of the project's working name.

<!-- record-id: STORY_STOP_BLEED_20261218 -->
## 2026-12-18 — Story mode: Ai-chan opens the story map, continuity holes closed

Second batch of the same 12-18 diagnosis (record `OPENING_REWRITE_20261218` below). Story mode is delegated (ask only about plot); nothing here changes where the plot goes.

- **The story map's first three cells.** The prologue cell replayed the old world-origin lore and the first-resonance cell had NAVI order a player who may be fifty hours in to feed the partner. The prologue now replays the opening's call (「外面有人嗎？」 … 叩、叩 … 「有。」); Ai-chan, in the form the player chose, speaks NAVI's lines in all three cells and teaches the two-tap signal instead of the feeding order. Card titles and summaries follow.
- **Part one to part two.** Part one ends before the promised local final against Rin, yet part two called the player 「地方冠軍」. Now the final was called off after the evacuation, Rin is 「先記著」, and everyone who held the evacuation line was invited to the regional cup.
- **Subaru's partner has a name: 小金平** (en/vi Konpei, ja こんぺい, th คนเป), after the star candy it steals. The scoreboard now eats that name in the quarter-final, and Subaru calls it back by it.
- **Choices are heard.** Chapter 11's thanks no longer credits only 「喊停」, whichever option was picked. Chapter 5's two answers to Hush each get the partner's own line before they meet.
- **Smaller:** the part-two side story no longer says the train doors are not open yet; 「贏球」 → 「贏」; the AIN_9 teaser asks instead of telling what is in the pipes.

Left for the scene batch: part three's fifth request (the gears) still comes after the purge deadline.

<!-- record-id: OPENING_REWRITE_20261218 -->
## 2026-12-18 — The New Game opening follows one distress call

Owner, after playing a new game from the start: 「故事寫得好爛…一點都不吸引人也沒故事性」. A read-only diagnosis by three agents (Codex reading as a first-time player and scoring each part, Antigravity, Claude) agreed that the first fifteen minutes are the weakest part: the world's origin is explained four times, the three-faction page scored 2/10, and the first moment with feeling (the distress call, the partner reaching out) is buried a page later. Owner, asked whether the protected prologue and letters may be rewritten: 「可以重寫開場」.

Scope of that permission: the New Game story pages (`text/aiChanStoryText.js`), the welcome and gift letters (`text/openingStoryText.js`) and the egg-chooser hint. The 80-second `background.mp4`, Ai-chan's portraits, the title, the menu and the title film are not part of it and are unchanged.

As built: the eight sections keep their video beats in order. 「外面有人嗎？」 drifts down the net, becomes a light that grows ears and waits; the Noise makes things forget their names; the phone knocks, the player answers, Ai-chan (the receptionist) opens the door and slips 「歡迎回來」 before correcting herself (paid off in part three); the partner taps the player's palm twice; the four-yearly tournament is the way to keep its name. The letters carry the knock: the entry form arrives, the gift box knocks, the egg is knocking its shell. The factions are left to part one. Five locales; zh-Hans derived.

Not in this record: the story-mode fixes (old NAVI rift nodes, continuity holes) and the part-one scene pass are separate batches. Parts four and five stay held.

<!-- record-id: ARENA_RECORD_IN_SAVE_20261217 -->
## 2026-12-17 — The 3v3 record and the evolution goals follow the account

Owner: 「幫我把整個連線都做好喔，你都有自我審查過了嗎？包含 3v3 data arena 跟大地圖模式？」, after 「綁定之後不管從哪個裝置登錄他都會切到同一個遊戲進度」 (2026-12-16).

What was checked, mode by mode:

| Mode | Where its progress was | Result |
|---|---|---|
| World map | in the save (`progression.worldSurvival`) | already followed the account; a trip in progress is never saved, on any device |
| 3v3 Data Arena | its own device key (`championshipModernSave:dataArena:v1`) | rank points, wins, chosen moves and team stayed behind on the old device: moved into the save |
| Evolution goal of a partner | its own device key, outside the storage guard | moved into the save |
| Screen shake, quality, touch layout, language, volume | device keys | stay on the device on purpose |

`OWNER_APPROVED_ADAPTATION`: `progression.arenaRecord` and `progression.evolutionPins`, both optional. A rank an older build kept on a device moves into that device's save with the next change; a new game, or an account's save taken over, starts without it. Contract: `docs/contracts/championship/ARENA_RECORD_IN_SAVE_20261217.json`. Code: `contracts/productArenaRecord.js`, `app/arenaRecordPort.js`. Tests: `championship-arena-record-save-cases.mjs`, `championship-cloud-modes-browser.cjs` (two devices, one account, inside 3v3 and inside a world map trip).

<!-- record-id: RANK_UP_CEREMONY_20261216 -->
## 2026-12-16 — Rank-up ceremony wherever the rank rises

After `TAMER_RANK_UNIFIED_20261216` the one tamer rank rises by level as well as by titles, so it can rise anywhere tamer EXP is paid (a battle won or lost, a hunt, a fusion, care on the ranch, a journey star, a tower clear), but only the Journey's pour announced it (a small toast). Claude asked whether to add a ceremony for the other places; Owner: 「好，補上」.

`OWNER_DECISION` (build handed to Claude):

- **One ceremony, the same everywhere** (`rank-up`, a "moment" like the title medal): a gold star flares, the tamer's level badge lands on it, the plate reads 馴獸師升階 and the new rank's name, a ten-rung ladder lights the rung just reached, and a chip counts what the rank opens (「狩獵場 +2・商品 +15」). Its own cue (`rankup`: four steps up, the top note held); the music steps back as it does for a medal. A tap ends it; it ends by itself after 2.6 s (1.6 s on saver, a short fade under reduced motion).
- **The art is the game's own:** the tamer emblem set's level badge and star (`assets/production/ui/tamer-emblems-r1`), the ceremony layer's rays, ring, sparks and plate. No new picture.
- **Where it plays:** on the battle result's 升階 page (which now names the ranks, 「紅階 → 白階」, instead of 「階級 2 → 3」); in the Journey when a pour opens a rank (replacing the toast); for every other rise, on the next calm screen (ranch, battle menu, gate select, tamer card, shop, partner list, medals, Dex, schedule), never over a battle, a hunt, a result or a story scene, and after any ceremony the same action started (a star, an evolution).
- **Shown once.** The app compares the rank with the rank last shown (`getPendingRankUp` / `markRankShown`), so no payer has to report a rise and none can be missed or played twice. It is not saved: a load starts from the rank it finds. Two rungs in one rise (a title win over a low level) light both rungs and add up what they open.

Checked on 2026-12-16 at 375×812 with a Lv.14 save one EXP short of Lv.15: food placed on the ranch, a Journey pour and a won free battle each played it once (白階, Lv.15 in the badge, rungs 0–3 lit, 「狩獵場 +2・商品 +15」), nothing replayed on the next screens, 0 console errors; landscape 844×390 and 667×375, 320×568, reduced motion, English and Thai words all sit inside the plate.

<!-- record-id: TAMER_RANK_UNIFIED_20261216 -->
## 2026-12-16 — One tamer rank for the whole game

The Owner sent two phone screenshots of one save: the Journey's 馴獸師 tab read 「Lv.14 … 🔒 Lv.15 白階」 while 馴獸師資料 read 「階級 綠階」. Owner: 「征途裡面的這個什麼紅階白階，跟可以買東西還有在訓獸師資料裡的這個階級是不一樣的，那些階級可以整合在一起嗎？包括開放買東西的那些階級。請幫我盤點所有階級系統然後把他們整合在一起，所以你還要盤點徽章跟商店還有征途，直接變成一套系統，我交給你去規劃還有做出這個遊戲系統」.

Inventory (read from the code on 2026-12-16, main `d44b28a7c`):

| What | Where it came from | What read it |
|---|---|---|
| Title rank 0–9 (綠階 … 大師, save word `tamerRank`) | won title matches only | the 階級 on the tamer card, the growth licence (成熟期 from rank 1), ranch capacity G and slots, title entry tiers (rank ÷ 2), the Sync and commander caps in title matches, +2 talent points a rank, the card hand in title matches (2 at rank 3, 3 at rank 6), arena rival strength, first-time rank diamonds |
| Level rank 0–9 (the SAME ten names; `ROADMAP_R1B_20261118`) | tamer level ÷ 5 | 65 shop rows, 12 hunt gates, the hunt tools; shown in the Journey as 「Lv.15 白階」 |
| Badges (61 titles) | a won title | 38 shop rows and 3 hunt gates, one badge each |
| Tamer level 1–50 and 超載 0–20 | crystals | talent points, 結晶工坊 (Lv.50), talent builds |
| First-goal chain (9 goals) | a new player's first hours | which modes are open at all |
| Data Arena ladder (六段, by RP) | arena wins and losses | shown in the arena only; its six names were tamer rank names 4–9 with 階 added |

The screenshots show the first two rows disagreeing: Lv.14 is level rank 2 (紅階, next 白階 at Lv.15) and the same save had won no title, so its title rank was 0 (綠階). That save could buy 紅階 goods yet could not grow a partner past 成長期, because the licence read the other rank and a new player's title matches open last and by the real clock.

`OWNER_DECISION` (planning and build handed to Claude):

- **There is one tamer rank.** It is the rank the tamer's level stands for (5 levels a rank: Lv.5 藍階 … Lv.45 大師) or the one the title matches gave, whichever is higher. It never falls. `tamerUnifiedRank(titleRank, level)` in `productTamerTalents.js` is the rule; the app's `tamerRank()` is the only reader.
- **Everything a rank opens or caps reads it:** shop rows, hunt gates and tools (as before), and now also the 階級 on the tamer card and the share card, the growth licence, ranch capacity G and slots, title entry tiers and the weekly title list, the Sync cap and the commander cap in title matches, the +2 talent points a rank, the card hand, arena rival strength, the rank diamonds, and the rank in the save-conflict cards.
- **The original title counter stays as it is** (PlayerData +0xAE8, `resolveNativeTitleResult`, the 600 CPU vectors): the title result routine reads and writes it, the save keeps it, no screen shows it. A title win that lifts it above the level rank lifts the one rank; the promotion letter goes out only when the rank the player sees rose. The championship still opens through the title rule (title counter 4), as in the original.
- **Badges hang on the same ladder.** 階級解鎖一覽 lists each rank with its level, what it opens, the title matches it opens and how many goods those matches' badges open (7 / 13 / 12 / 8 / 1 at ranks 0 / 2 / 4 / 6 / 8: all 38 shop rows and 3 gates). A locked badge good keeps its line 贏得「…」開放.
- **Lock copy names one condition**, in five languages: 「紅階（Lv.10）開放」, not 「階級 2／Lv.10」 or 「階級「紅階」或馴獸師 Lv.10」. The Journey's tamer card shows the current rank beside 馴獸師; the padlock chip is the next rank.
- **The Data Arena ladder is a win/loss rating, not an unlock rank, so it stays its own thing with its own words:** 見習・正式・精銳・王牌・傳說・殿堂 (Rookie, Regular, Elite, Ace, Legend, Hall of Fame). The first-goal chain and the tamer level are unchanged.

What changes for a player (no save field changes; an old save simply reads its higher rank):

- A tamer who levels without title matches now also gets, at the same levels the shop already opened: 成熟期 growth from Lv.5; ranch capacity 136 → 144 → 152 → 160 → 220 → 232 → 248 → 264 → 276 G (rank 0 → 8, before land bonuses); title tiers at Lv.10 / 20 / 30 / 40; the Sync cap in title matches at 10 + 5 a rank; 2 talent points at each of Lv.5 … Lv.45 (18 in all, the same total a full title career gave); a 2-card hand at Lv.15 and 3 at Lv.30 in title matches; the 300–500 first-time diamonds of each rank (3,600 in all, unchanged, each paid once).
- Crystals to reach each rank by level: 548 / 3,078 / 8,149 / 16,114 / 27,245 / 41,767 / 59,875 / 81,743 / 107,528.
- The tutorial keeps the title counter alone, and the friends playtest keeps its own lifts.

Code: `src/championship/contracts/productTamerTalents.js`, `src/championship/app/championshipStandaloneApp.js`, `src/championship/app/rankUnlocks.js`, `src/championship/app/tamerInfoScreen.js`, `src/championship/app/journeyScreen.js`, `src/championship/app/huntToolFamilyCards.js`, `src/championship/app/vs2Screens.js`, `src/championship/online/cloudSaveEnvelope.js`, `src/championship/text/uiText.{en,ja,th,vi}.js`, `src/championship/text/tamerTalentText.js`, `src/championship/text/dataArenaText.js`, `src/championship/app/styles.css`, `src/championship/app/ui/journey.css`, `src/championship/app/ui/screenLayout.css` (the lock line wraps in two even lines), `championship.html` (style cache tags). Tests: `tests/championship-tamer-level-unlocks-cases.mjs` (the rule; Lv.14 with no title is rank 2 on every reader; the title counter only lifts; the ladder's levels, 61 titles and 41 badge goods; arena words never a tamer rank name), `tests/championship-tamer-emblems-cases.mjs`, `tests/championship-hud-gate-stability-cases.mjs`, `tests/championship-rank-launch-readiness-cases.mjs`, `tests/championship-locked-shop-dex-shadow-cases.mjs`, `tests/championship-tamer-talents-t3-cases.mjs` and `-t5-cases.mjs` (the commander cap reads the one rank: a tamer below Lv.5 with no title is capped, a Lv.50 tamer is not). Browser check at 375×812 on a Lv.14 save with no title: the tamer card reads 紅階 and 成熟期, the Journey reads 紅階 with 「Lv.15 白階」 next, shop locks read 「白階（Lv.15）開放」, 0 console errors.

<!-- record-id: BATTLE_PACE_INFIRMARY_TP_20261216 -->
## 2026-12-16 — Normal-battle moves play out; infirmary cages restore TP; the vigor drink costs 500

The Owner played 幼年期 in the normal battle and asked how TP comes back: 「一般對戰模式放技能的時候好像有點太趕…閃一下就沒了，技能都沒有完整放完的感覺就很趕時間那種」. Claude filmed and measured two battles and proposed three changes; the Owner answered 「照這三項改一般對戰,每個保健室育成籠 改成也會回TP」 and 「然後保健室回復量 HP也再提高一些,元氣飲售價改成500位元幣」.

`OWNER_DECISION`:

- **Hit art plays its whole clip** (presentation only). A basic bite's art is 500–556 ms; it was squeezed into 365 ms (heavy 485, beam impacts 440) and faded from its first frame. It now plays its authored length and only the last quarter fades. Filmed 幼年期 battle: art on screen 395 ms → 576 ms (median), none under 450 ms.
- **A launched basic attack finishes** — `OWNER_APPROVED_ADAPTATION`, policy `COMMITTED_V1` (`src/championship/battle/battleCastAdaptation.js`), NOT original behaviour. A light or blocked hit the caster survives still costs its HP, but no longer releases the caster's launched basic attack; in the launch state the caster does not flinch either. A knockout, a launching or shaking hit and a hit whose status lands end the attack the original way. Menu battles use it for both teams; `?battleCast=original` keeps the original rule; the guided tutorial battle, parity fixtures and replays stay on the original rule (the runtime default).
- **Special strips take turns** in the normal battle: each plays its 650 ms, at most two wait, one that waited over 1.3 s is dropped. Data Arena and the Dex theater keep replacing.
- **The two infirmary cages (小保健室 15, 保健室 28) heal 1.6 times as fast and restore TP** at the same share per step: full HP and TP in about 6 min and about 4 min (were 10 and 7, HP only). The hot spring keeps its 4 min of HP and, by the Owner's follow-up 「溫泉也改成會回TP」 the same day, restores TP in those 4 min too. The native command table and the overnight settlement are unchanged. No save change.
- **元氣飲 costs 500 Bits** (was 150). 拾荒 still finds it (the scavenge pool is named, not picked by price). The world-map trader's own price (55 of that mode's coins) is unchanged.

Measured, 56 seeded headless battles per rule (幼年期 II to 覺醒體, both teams on the improved AI): basic attacks cut by a hit 35–41 % → 6–9 % (all knockouts or launching hits); no stuck launch, no timeout; wins 7/7 at every stage. Because more attacks land, the median battle is shorter: 幼年期 II 25.2 → 18.9 s, 成長期 40.4 → 37.5 s, 成熟期 45.7 → 39.4 s, 覺醒體 39.4 → 29.5 s. Damage, costs and cooldowns are unchanged; lengthening battles again would be a separate decision.

Asked whether the hot spring should also restore TP, the Owner answered 「溫泉也改成會回TP」 (built in the same PR). The hospital is a faction cage and heals nothing on real time, so it is unchanged.

Code: `src/championship/presentation/battleFx/autoMoveAtlas.js`, `src/championship/battle/battleCastAdaptation.js`, `battleHitState.js`, `battleHitRuntime.js`, `src/championship/app/battleRuntime.js`, `main.js`, `src/championship/presentation/juicy/skillCutIn.js`, `src/championship/time/realtimeClock.js`, `championshipStandaloneApp.js`, `src/championship/contracts/productSupplements.js`, cage and tip copy in five languages. Tests: `tests/championship-battle-cast-adaptation-cases.mjs` (new), `championship-battle-dynamic-fx-cases.mjs`, `championship-juicy-showcase-cases.mjs`, `championship-realtime-clock-cases.mjs`, `championship-supplements-cases.mjs`.

<!-- record-id: JOURNAL_TIMED_FINDS_RETIRED_20261215 -->
## 2026-12-15 — The discovery journal holds only what partners find strolling and meeting

The Owner sent a phone screenshot of 探索手帳 at 12/12 with 0 connected paths and asked: 「這個功能要飼養籠舍地圖有打通，夥伴們見到面打招呼才會取得不是嗎？為什麼會一直隨時都有拿到這個取得的東西？」 Claude's read-only check found two sources in one journal: the stroll finds and greetings, gated on a connected region since the Owner's 2026-11-03 rule (`championshipStandaloneApp.js`, `actorInConnectedRanchRegion`), and a timed discovery from the 2026-10-21 ranch batch (one find every 2 real hours for the whole ranch, up to 12, offline too, from any partner in any placed cage, no passage needed, partner names assigned in turn). No Owner record approved the timed source. Offered "remove it" (recommended) or "keep it but only for connected partners", the Owner answered 「拿掉A，開工，併進470一起上線」.

`OWNER_DECISION`:

- **The timed discovery is gone.** Nothing adds to `nativeHome.discoveries` any more (`settleRanchDiscoveries` and the app's settle tick are removed). Items in the journal come only from strolls and greetings in a connected region (unchanged rules: 8 finds and 4 greetings per in-game day, 15–30 min of strolling per find).
- **Old saves lose nothing:** finds a save already holds stay in the journal and 收下發現 pays them once, as before (a full wallet or bag keeps them waiting).
- **The journal key** shows the number waiting (no "/12"); it hides when nothing waits.
- **The list** (same PR #470): one row per item, totalled over everything one 收下發現 pays; 待領 N 份 · 步道 N 條; with no passage one line 到設施配置連接籠舍，拍檔才會散步相遇; stroll rows end in 待領 / 已領.
- **Copy that promised the timed find is rewritten** in five languages: the journal blurb and empty line, and the no-meat hint, now 缺肉待補：到商店買肉 (a new player's single cage has no passage, so the journal never brings meat).

Code: `src/championship/app/championshipStandaloneApp.js`, `src/championship/raising/ranchDiscoveries.js`, `src/championship/app/ranchDiscoveryJournal.js`, `src/championship/app/raisingHomeP1RView.js`, `src/championship/text/uiText*.js`. Tests: `tests/championship-ranch-discoveries-cases.mjs` (no timed find over 1, 2 and 7 days; legacy finds paid once, kept through a failed save and a full wallet), `tests/championship-resident-notice-cases.mjs`, `tests/championship-hex-builder-cases.mjs`, `tests/championship-ranch-six-fixes-cases.mjs`.

<!-- record-id: INCOME_BONUSES_ADD_20261213 -->
## 2026-12-13 — Income bonuses already add; no cap is added

Fourth of the four items the Owner approved in order on 2026-12-13 (see `TRAINING_BATTLE_STEP_20261213`). The audit had said income multipliers stack six deep and proposed "base × (1 + small bonuses, at most +50%) × one event multiplier". Reading the code before building it showed the premise was wrong: the audit had counted sources, not multiplications. Claude reported this and recommended leaving income as it is; Owner: 「照你建議」.

`OWNER_DECISION`: nothing is changed and no +50% cap is added.

What the code does today (checked 2026-12-13):

- **Bits of a won owned-party match:** purse × (1 + 賞金 talent 15% + the Bits skill card 20%) plus an armed beacon's extra (×1.5 to ×5 of the purse; the keystone 賞金獵人 makes that extra half as large again). Every share is taken from the purse, never from another share.
- **Crystals:** base × (1 + 結晶 talent 30% + 塔 or 巡邏 talent 30%).
- **Sync EXP:** base × (1 + 同步訓練 talent 15% + the Sync skill card 25% + 同步飲 50% + a wave run's streak share).
- **Event multipliers never meet on one payout:** a beacon pays Bits on a match; 超頻協議 pays a tower floor's or zone's crystals again, or a world-map extraction's Bits again; a sponsor contract pays back its own stake (×2 to ×3) and never touches the purse.

A cap of +50% would only have trimmed crystals (+60%) and Sync EXP with a 同步飲 (+90%), taking from players who filled the talents.

Standing rule for later work: a new income bonus adds its share to the same sum; it does not multiply another bonus, and a second event multiplier is not put on a payout that already has one.

<!-- record-id: SUPPLEMENTS_ONE_KIND_20261213 -->
## 2026-12-13 — A supplement has one kind and one job

Third of the four items the Owner approved in order on 2026-12-13 (see `TRAINING_BATTLE_STEP_20261213`), second half; the metals are `METALS_EVOLUTION_ONLY_20261213`. Claude proposed: 「補品只做『下一場／兩小時』的臨時效果，移除高級款（工坊改賣三包一組的基本款，天賦『行商』換一個效果）」; Owner: 「好就讓你照順序來」.

`OWNER_APPROVED_ADAPTATION`:

- **The six 高級 supplements are gone** (親密零食+, 成長粉+, 力量錠+, 鐵壁錠+, 疾風錠+, 同步飲+: the same effect x1.5, a curve step +2). Nine supplements remain, one kind each, each good for one battle or two hours.
- **結晶工坊:** the supply offer is a 補給包, three of one kind, at the same 8,000 crystals and 5 a week. The card says 「×3」.
- **行商** (the trader keystone, which traded three for one 高級): a 補給包 holds two more, five in all. The three-for-one key in the bag is gone.
- **萃取** (the breeder keystone): an S partner becomes two curve supplements and a UR one two 同步飲, where each gave one 高級 kind. C, B and A are unchanged.
- **疾風錠 now does something.** It stood on native word `090`, which no ported battle routine reads (measured in `TRAINING_BATTLE_STEP_20261213`), so it never changed a battle. It stands on `08c`, the action cooldown, the same word a trained 速度 reaches. 萃取 reads the same three words (084, 088, 08c) to pick an S partner's supplement.
- **Older saves:** a kept 高級 supplement becomes two of its kind (99 at most); one a partner carries stays on as its kind; a running 成長粉+ runs on as the 成長粉 until its own end.
- The pack of three, the +2 and the two-for-one conversion are Claude's numbers: three basic ones were the old trade price of one 高級.

Not changed: the Bits prices, the nine effects, the carry slots, the 高資質誘餌, the Sync breakthroughs (TEMPO and CROWN still list `090` beside `08c`; the `08c` step is the one that works, the `090` one is inert and left as it is), password, link and online battles.

<!-- record-id: METALS_EVOLUTION_ONLY_20261213 -->
## 2026-12-13 — A metal pushes an evolution or an awakening, never a stat

Third of the four items the Owner approved in order on 2026-12-13 (see `TRAINING_BATTLE_STEP_20261213`), first half; the supplements follow in their own record. The audit found three item families raising the same four stats: growth chips, metals and supplements. Claude proposed one job each; Owner: 「好就讓你照順序來」.

`OWNER_APPROVED_ADAPTATION`:

- **A metal raises no stat.** Used on a partner (the key now reads 「進化銘刻」, it read 「強化銘刻」) it no longer adds 攻擊/防禦/智力/速度 +10..40, 最大 HP +100..400 and 最大 TP. What it does there:
  - a shard (all six, not only the two basic ones): +25 to the evolution counter the partner's next evolution lacks most;
  - a whole metal: +30 to all eleven counters (an evolution asks 10 to 30 of one counter), and the bond points it always gave (艾瑪/貝塔 9, 時之 15, 超新星 20) because the awakening's own road asks for the bond (超越);
  - SSR and above still inscribe the bloodline.
- **Unchanged:** 催化進化 (a shard waives two unmet conditions, a whole metal any number, never the level), feeding an awakening (the whole metal still raises the bond there, and no longer the stats), the fusing of shards, every drop rate.
- **A shard is not spent for nothing.** On a partner with no evolution left (a 成熟期 or later) a shard is refused and kept (「這隻拍檔沒有進化路線，用不到這塊金屬。」).
- **Growth chips are the one item that raises a stat for good.** Their numbers are unchanged.
- The numbers 25 and 30 are Claude's call: 25 is what the two basic shards already gave; 30 is the largest counter any evolution asks for.

Code: `gacha/cyberGacha.js` (`GACHA_METALS`, `METAL_SHARD_GAP_EXP`, `METAL_WHOLE_EVERY_EXP`, `metalUseEffect`, `gachaMetalEffectLines`), `app/championshipStandaloneApp.js` (`gachaUseItem`, `feedAwakening`), `app/cyberGachaView.js` (`gachaMetalNote`, the receipt line), `app/ranchBackpack.js`, `text/uiText*.js`. Tests: `tests/championship-metals-evolution-only-cases.mjs`.

<!-- record-id: ALLOY_WORKSHOP_20261213 -->
## 2026-12-13 — The supernova alloy gets a source: the crystal workshop, one a week

Second of the four items the Owner approved in order on 2026-12-13 (see `TRAINING_BATTLE_STEP_20261213`). The 超新星合金 could be used from the backpack (one whole star for one partner, five stars still the most, fusion progress kept) but nothing granted it. Owner, asked what it does: 「我記得超新星合金是讓夥伴加一星等！對嗎？」 (yes), then approved Claude's proposal: sold in the 結晶工坊, one a week, priced high.

`OWNER_APPROVED_ADAPTATION`:

- **結晶工坊 offer `alloy`: 60,000 crystals, one a week** (resets with the other offers on Monday). The price is Claude's call inside 「定價高」: three times the dearest offer so far (拓印卷 20,000) and more than a full day of the patrol pod for a Lv.50 tamer with about a hundred points of Journey progress (47,000 for a twelve-hour pod). A partner taken from one star to five by alloy alone is four weeks and 240,000 crystals; fusing the same species still fills the star meter for nothing.
- The card shows the alloy's own picture and a short note beside the weekly count: 「拍檔 +1 星」 (five languages). The alloy is used where it always was, in the backpack.
- No other source: not the gachapon, not a mode reward. The star rule (「最高是五星」, played for, never in the gachapon) is unchanged.

Code: `contracts/productCrystalWorkshop.js` (`WORKSHOP_OFFERS`), `app/championshipStandaloneApp.js` (`buyWorkshopOffer`), `app/journeyScreen.js` (`WORKSHOP_ART`, `WORKSHOP_NOTE`), `app/ui/journey.css`, `text/journeyText.js`. Tests: `tests/championship-alloy-workshop-cases.mjs`.

<!-- record-id: TRAINING_BATTLE_STEP_20261213 -->
## 2026-12-13 — Training reaches the auto battle: one curve step for a stat trained past 35 of 50 points

Claude reported the measured finding of `NUMBERS_RESTRAINT_20261213` (training reached the 3v3 only) and proposed one curve step in the auto battle for a trained stat, after a simulation. Owner: 「的確那時候有把一些素質往下調，然後透過訓練增加數值以後會反映在自動對戰包括3v3的data arena，好就讓你照順序來」. This is the first of four items the Owner approved in that order (the others: a source for the supernova alloy; one job for each consumable family; two layers of income multipliers).

`OWNER_APPROVED_ADAPTATION`, not original behaviour (the original's training reaches a battle only through an evolution):

- **The rule.** A battle stat (攻擊, 防禦, 智力, 速度) with 35 of its 50 training points stands one curve step higher in the battle copy of every local auto battle (Sync Tower, Journey stages, story, dungeon, free and practice battles, sparring, title matches and championships). The 100-point budget pays for at most two stats. HP and TP already reach the battle as they are. Password, link and online battles do not read it. The saved partner is unchanged: the step is added to the battle copy before the Sync, mood and supplement steps, and the result restore takes it back with them.
- **Why 35 and not "trained to the bound"** (Claude's call, differs from the wording first proposed): a caught partner starts 14 points up its stats at the median and 36 at the most (400 catches), so two stats at their bound seldom fit the budget and one training past the budget would take a step away. At 35 two stats always fit (70 + at most 24) and three never do (105).
- **What each step does** (measured, `scripts/qa/training-battle-step-measure.mjs`, mirror matches of three a side, 20 seeds, the trained side's wins out of 20; untrained 8 / 14 / 10 for a 成長期 / 完全體 / 究極體): 攻擊 20 / 19 / 11; 防禦 15 / 13 / 10; the action cooldown word, one step 9 / 14 / 12 and two steps 13 / 16 (third not run), which is inside the run-to-run spread except for the 成長期. The effect of 攻擊 and 防禦 is large early, where one curve step is +27 % of the curve, and small late (+7 %).
- **智力 and 速度 share one word.** The ported battle reads +0x8C (the action cooldown, 90 - 2 x step frames) and never reads +0x90: four steps added to +0x90 gave the same battles tick for tick. So 智力 stands on its own word, +0x8C, and 速度, whose own word does nothing, stands there too: both make the partner act sooner. What the original does with +0x90 is `UNKNOWN_REQUIRES_TRACE`.
- **On screen.** The partner sheet's stat list draws a line at 70 % on the four battle stats; a stat past it reads 「戰鬥 +1 階」 (five languages) in place of its percentage.
- **Enemies are not retuned.** A step is the same size as a 攻擊強化劑 or the Sync Lv.10 breakthrough, and the measured late-game effect is one win in twenty.

Found on the way, NOT changed here: 疾風強化劑 (`supply:gale`, 「下一場速度 +1 階」) and the 速度 step of the Sync Lv.50 breakthrough add to +0x90, which the battle does not read, so they do nothing today. The supplement is corrected with the consumable item (third of the four).

Code: `contracts/productPartnerStats.js` (`trainedBattleStats`, `trainingBattleSteps`, `trainingBattleProfile`, `TRAINING_BATTLE_STEP_POINTS`), `app/championshipStandaloneApp.js` (`boostBattleProfile`, `getArenaPartnerProfile().battleSteps`), `app/partnerListScreen.js`, `app/ui/screenLayout.css`, `text/uiText*.js` (`PARTNER_BATTLE_STEP`). Tests: `tests/championship-training-battle-step-cases.mjs`.

<!-- record-id: NUMBERS_RESTRAINT_20261213 -->
## 2026-12-13 — Fewer numbers on screen: one tamer level, a shorter partner sheet

Owner asked whether systems and numbers were over-full and should be merged (「看看有沒有需要把系統數值做太滿的給整合」). Claude audited player resources, partner numbers and tamer progression, proposed to start with the two display-only items and to measure one finding. Owner: 「好，繼續」.

`OWNER_APPROVED_ADAPTATION`, display only (no rule, cost, gate or save field changes):

- **One tamer level.** The 超載認證 (overdrive 0..20) past Lv.50 was a second number beside the level ("Lv.50 OD 7"). It now reads on as the tamer level: Lv.51..70, on the one badge, in the Journey 馴獸師 station, the talent sheet and the pour line (`Lv.57 → Lv.58`). The third talent build's lock reads `Lv.55` instead of `超載 5`. The save still keeps `level` (1..50) and `overdriveLevel` (0..20) apart; costs (20,000 + 8,000 per level), the talent point per level and the build gates are unchanged.
- **A shorter partner sheet.** In the roster (拍檔名單) the sheet opens on what a player reads before a fight: who it is, grade, stage, personality, element, HP/TP, the raising hexagon, battle style and skills, moves, the awakening path. The memory-card weight (容量), the record (戰鬥次數, 勝率, 退化次數), an empty skill slot, a species name that only repeats the nickname and the resistance bar move to the end behind one key, 「詳細資料」 / 「收起」 (five languages). Nothing is removed. Measured on a 375 x 812 phone with a 成熟期 partner: the sheet went from 1,877 px to 1,591 px and from 40 numbers to 36. The ranch's shared sheet is unchanged.

Measured and reported to the Owner, NOT changed here (each needs an Owner decision because it changes balance or the economy):

- **Training does not reach auto-battle damage.** The same partner with ATK/DEF/WIS/SPD at its lowest and at its highest bound has the same battle curve steps (the 0x84.. words) and deals the same damage core (45 at power 100) in tower, free and title battles. The trained values only enter the 3v3 (melee/ranged x1.00 -> x1.25, guard x1.20, speed x1.15) and evolution conditions.
- Supernova alloy (超新星合金) can be used and is listed in the backpack, but nothing grants it.
- Three consumable families raise the same four stats (growth chips, metals, supplements); income multipliers stack six deep for Bits, five for crystals and four for Sync EXP; the training budget (100 points, 50 per stat) is shown nowhere.

Code: `contracts/productTamerTalents.js` (`tamerShownLevel`, `TAMER_SHOWN_LEVEL_MAX`), `app/journeyScreen.js`, `app/tamerTalentPanel.js`, `app/partnerListScreen.js` (`foldPartnerDetail`, `data-fold="more"`), `app/ui/screenLayout.css`, `app/ui/journey.css`, `app/styles.css`, `text/journeyText.js`, `text/tamerTalentText.js`, `text/uiText*.js`. Tests: `tests/championship-numbers-restraint-cases.mjs`.

<!-- record-id: RANCH_PARTNER_POINTER_20261212 -->
## 2026-12-12 — A partner out of view: a key on the edge brings it back

Owner, asked which of two fixes was better for a ranch that looks empty on a phone (the camera following the only partner, or an arrow on the edge of the screen), took Claude's recommendation of the arrow: 「好」.

`OWNER_APPROVED_ADAPTATION`:

- **The problem:** a new player has one partner. On a phone most of the ranch lies past the edge of the screen, and the partner walks there, so the ranch looked empty after the tutorial. (The currency HUD gate on CI met the same thing on 2026-12-11.)
- **The key:** while no partner is in view, a round key sits on the edge the nearest one walked past. It wears that partner's own action picture and a yellow chevron pointing its way. A touch eases the camera to that partner, across and up or down. As soon as any partner is in view the key is gone.
- **Not a following camera:** the camera is never moved for the player. A following camera fights the player's own swipe, has no answer for a second partner, and moves the ground under a feed or a clean.
- **Manners:** it waits 0.7 s, so a partner that steps over the edge and back does not flash it. It is not shown during the guided first session, while a partner's card is open, or during a ceremony, a day change or a letter. It keeps to the middle of the height, clear of the status bar, the goal line, the glance pill, the dock and the 出發 key. A partner the camera cannot bring in (the ranch ends there) is not offered twice.
- **Entering the ranch** already opens on the first partner (unchanged).
- **Self-review, same day (three fixes):** a chapter playing on the ranch clears the key like the rest of the HUD (the key lives in the field frame, which the story stage keeps). The key keeps a 0.25 s beat of its own, because the ranch publishes a frame only about once a second at rest while the player's swipe moves the view in between, so the key used to outstay a partner the player had swiped back into view by up to 1.3 s. And the key holds its place on the edge while the partner strolls (it moves once the partner has gone 40 px along that edge): a key is a thing to tap, not a gauge.
- No new drawn art: the picture is the partner's own action animation (Owner 2026-11-12), the key uses the ranch's existing pill style. The label 「找拍檔」 is said in five languages.

Code: `src/championship/app/ui/ranchPartnerPointer.js`, `raisingHomeP1RView.js` (mounted in the field frame, painted with the glance pill's "something owns the ranch" rule), `createRaisingFieldPixiPresentation.js` (`focusResident(…, { center: true })`), `intRh2Styles.css` (`.int-rh2-find`). Tests: `tests/championship-ranch-partner-pointer-cases.mjs`; real touch: `npm run test:browser:ranch-pointer` (375x812, 844x390 and 1440x900).

<!-- record-id: FIRST_HINTS_20261212 -->
## 2026-12-12 — First-time hints: the key lights up and one line says what to do

Owner, on the plan 「新手引導重整規劃」 (batch 4: 「7 個觸發點見上一節，每個觸發時亮起對應工具，並給一行提示。」 「完成標準：每個觸發點各有一個單元測試；手機實測至少跑過便便、生病、夜間三種。」): 「照你的建議」.

`OWNER_APPROVED_ADAPTATION`, batch 4 of 4:

- **What a hint is:** the first time something a new player has not met happens, the key it needs wears a yellow frame and a one-line bubble points at it. Nothing is blocked. The hint leaves when the lit key is pressed, when the bubble is pressed, when the player leaves that screen, or after 30 seconds (12 for the one that lights no key). One hint at a time; it waits while picture cards or a goal reward are up, and while its key cannot be pressed (a sheet over it, a hunt still opening).
- **The triggers and their lines** (Traditional Chinese, each at most 24 characters; English, Japanese, Thai and Vietnamese are said beside them), in the order they are offered when several are owed:

  | Plan trigger | Hint | When | Lit key | Line |
  |---|---|---|---|---|
  | 第一次生病或受傷 | ILLNESS | a hatched partner is sick | 藥品 | 生病了！選藥品，點牠治療 |
  | 第一次生病或受傷 | INJURY | a hatched partner is hurt | 傷藥 | 受傷了！選傷藥，點牠治療 |
  | 第一次出現便便 | WASTE | droppings on the ground | 清潔 | 有便便！選清潔，點它掃掉 |
  | 食物放超過 3 小時 | FOOD_OLD | food with one of its four hours left (real clock) | 清潔 | 食物放 4 小時會壞，壞了要掃掉 |
  | 第一個晚上 22:00 | NIGHT | 22:00–7:00 with a hatched partner (real clock) | none | 22:00–7:00 睡覺，吵醒親密 -5 |
  | 第一次拿到天賦點 | TALENT_POINT | a point to spend, once talents are open | 管理, then 馴獸師 | 有天賦點！到馴獸師點亮天賦 |
  | 第一次可以進化、融合或覺醒 | GROWTH | the ranch's own growth row shows | the row itself | (the row's own words) |
  | 第一次帶陷阱食物去狩獵 | HUNT_BAIT | a 肉餌 carried into a hunt | 誘餌 key of the hunt dock | 選肉餌，點地面放下引牠來 |
  | 第一次帶麻醉彈去狩獵 | HUNT_SLEEP_SHOT | a 睡眠射擊 carried into a hunt | 射擊 key of the hunt dock | 選睡眠射擊，點牠，射中會想睡 |

  Every number is the game's own: food spoils after four real hours, the night nap runs 22:00–7:00, and waking a sleeping partner costs 5 affection (and one care mistake). Illness and injury are separate hints because they need different tools; the two hunt tools likewise.
- **Growth reuses what exists** (「沿用現有提示列」): the ranch row that already says an evolution is waiting or a fusion is ready wears the yellow frame the first time it shows, until it is pressed. Awakening keeps its existing toast. Patrol results on the same row are not growth and are not framed.
- **Said once, kept in the save:** `progression.firstSteps.hints` lists the hints already shown. It is part of the new player's goal slice, so hints belong to games that have that slice: a save from before 2026-12-11 is told none, and neither is the guided first session (it teaches its own steps). A hint is recorded only when it is really on the page.
- **Out of the way of the game's own lines:** while a hint is up, the ranch's tool caption, its passing 「點選…」 line and the hunt field's line step aside (the hunt's line takes over once the lit tool is picked); the bubble never lies on the ranch's 出發 key or its growth row; and while a partner's card is open (it sits where the bubble lands) the hint waits out of sight.
- This completes the four batches of the plan.

Code: `src/championship/contracts/productFirstSteps.js` (`FIRST_HINTS`, `firstHintDue`, `markFirstHintShown`), `src/championship/app/championshipStandaloneApp.js` (`getFirstHint`, `markFirstHintShown`), `main.js` (`offerFirstHint`), `ui/firstHint.js`, `raisingHomeP1RView.js` (the growth row), `styles.css`; lines in `src/championship/text/uiText*.js`. Tests: `tests/championship-first-hints-cases.mjs` (one per trigger), `tests/championship-first-hints-browser.cjs` (`npm run test:browser:first-hints`: droppings, illness, a talent point, a bait on a hunt and the night, by touch, at 375×812 and 1440×900).

<!-- record-id: MODE_CARDS_20261212 -->
## 2026-12-12 — First visit to a mode: three picture cards

Owner, on the plan 「新手引導重整規劃」 (batch 3: 「7 個玩法第一次進入時，給 3 張可跳過的圖卡，每張配一句不超過 12 字的說明。7 個玩法是：征途、大地圖、轉蛋、故事、天賦與技能卡、頭銜賽、設施配置。」 「圖卡用遊戲內的實際畫面加標示，不另外畫新圖。」 「沿用數據競技場簡報的做法：看過一次就記住，不再出現。」 「說明頁補上這些玩法的條目，並加「再看一次」。」): 「照你的建議」.

`OWNER_APPROVED_ADAPTATION`, batch 3 of 4:

- **Three cards over the mode that just opened**, one at a time: a picture of that mode's own screen, a yellow frame round the control the line is about, and one line. The Next key, a press on the picture, a swipe and the arrow keys turn the card; 「跳過」, Escape and the last card's 「開始」 end it. While the cards are up nothing under them hears a press or a key.
- **The lines** (Traditional Chinese, each at most 12 characters; English, Japanese, Thai and Vietnamese are said beside them):

  | Mode | 1 | 2 | 3 |
  |---|---|---|---|
  | 征途 | 點關卡，按挑戰 | 三星：90 秒內無人倒下 | 巡航每小時送結晶 |
  | 轉蛋 | 點單抽，機器自己轉 | 抽到的去晶片背包用 | 5 個晶片熔 1 塊金屬 |
  | 設施配置 | 點設施，再點空格放 | 擺在可連通設施旁 | 擴充土地 +10 格 |
  | 故事 | 點星點，選章節 | 可自動播放或跳過 | 首通獎勵在轉蛋禮盒 |
  | 頭銜賽 | 依行事曆時段開賽 | 賽程表看每天的場次 | 贏了拿頭銜與徽章 |
  | 天賦與技能卡 | 升級得點數，點亮天賦 | 4 條路線各有專長 | 同線投 3 點得技能卡 |
  | 大地圖 | 你走位，拍檔自動打 | 卡片、閃避靠你按 | 到撤離點站 3 秒帶走 |

  Each states a rule the game already has (three stars = cleared, inside 90 s, nobody down; five chips smelt one metal; land grows by ten cells; the first tamer card of a line at three points; three seconds stood still at an extraction point).
- **The pictures are the game's own screens, not new art:** 21 captures (640 × 480 WebP, 666 KB in all) taken by `scripts/qa/capture-mode-cards.cjs` on an ephemeral loopback server with the repository's QA save, recorded as `art:ui:mode-cards:r1` with rights status `PRODUCT_SCREEN_CAPTURE_NO_NEW_RIGHTS`. The frames are not in the pictures; the same run writes them as percent boxes. The screens in the pictures are Traditional Chinese in every language; only the line under them is translated.
- **Seen once, kept in the save:** `progression.firstSteps.cards` lists the modes whose set has been shown. It is part of the new player's goal slice, so the cards belong to games that have that slice: a save from before 2026-12-11 owes none, and neither does the guided first session. The set is marked seen when it opens, so a reload half-way does not bring it back.
- **Where a set opens:** the Journey screen, the world map, the Shop's gachapon tab, the cage layout screen, the story star map, the title-match list of the battle prism, and the talent web (from the Tamer page and from the Journey feed).
- **Help:** a product-authored block 「玩法圖卡」 above the cartridge's list, one key per mode with 「再看一次」. A replay works in every game, marks nothing, and ends on 「關閉」.
- **Wording aligned with the game:** the goal chain's lines of batches 1–2 said 「夥伴」; they now say 「拍檔」, the word the game uses everywhere else (「抓到拍檔」, 「拍檔訓練」, 「拍檔到齊，先打第一場！」).
- Batch 4 of the plan (the just-in-time hints) is approved but not built by this record (built by `FIRST_HINTS_20261212`).

Code: `src/championship/contracts/productFirstSteps.js` (`MODE_CARD_IDS`, `modeCardsDue`, `markModeCardsShown`), `src/championship/app/championshipStandaloneApp.js`, `main.js` (`offerModeCards`), `ui/modeCards.js`, `ui/modeCardSets.js`, `ui/modeCardMarks.js`, `helpScreen.js`, `vs4Screens.js`, `journeyScreen.js`, `styles.css`; pictures `assets/production/ui/mode-cards-r1/`; tests `tests/championship-mode-cards-cases.mjs`, `tests/championship-zh-hant-views-cases.mjs`, and the touch gate `tests/championship-mode-cards-browser.cjs` (375 × 812 and 1440 × 900: every card whole on the page, photographed, turned and ended every way, and absent on a second visit).

<!-- record-id: GOAL_CHAIN_20261211 -->
## 2026-12-11 — New-player goal chain: claim a reward, open a mode

Owner, on the plan 「新手引導重整規劃」 (decision 2: modes open step by step through the new-player goals; older saves open everything): 「照你的建議」.

`OWNER_APPROVED_ADAPTATION`, batch 2 of 4:

- **One goal at a time on the ranch, and a met goal waits to be claimed.** The line shows the goal, its count and a key that goes there; when the goal is met the key reads 「領取」 with the reward beside it. The claim pays Bits and opens the modes that goal held, in one save (`progression.firstSteps.index` is the number of goals claimed, so what is open can never drift from what was paid).
- **The chain as built** (the plan's table was a suggested order to be adjusted after batch 1):

  | # | Goal | Bits | Opens |
  |---|---|---|---|
  | 1 | 征途 1-1 過關 | 300 | — |
  | 2 | 抓到 2 隻夥伴 | 500 | 商店 |
  | 3 | 征途 1-3 過關 | 500 | 轉蛋 |
  | 4 | 訓練 3 次 | 800 | 設施配置、擴地（商店的籠子設施分頁一起開） |
  | 5 | 征途第 1 戰區全過 | 1,000 | 故事章節 |
  | 6 | 讀完故事 1 章 | 1,000 | 數據競技場 |
  | 7 | 馴獸師 Lv.5 | 1,500 | 天賦、技能卡、第 1 張以外的狩獵地圖 |
  | 8 | 征途第 2 戰區全過 | 1,500 | 大地圖 |
  | 9 | 報名頭銜賽 1 次 | 2,000 | 冠軍賽、賽程 |

  Total 9,100 Bits. Differences from the plan's table, decided while building: the Journey 1-1 goal of batch 1 stays first, so there are nine; 「報名頭銜賽」 moved to the end because a new tamer's title matches open only in real-clock daytime slots and a goal that waits for the clock must not stand in front of another mode; training counts every session a partner starts (entering another cage, every 300 s in one, once after a battle or a hunt), so the goal's key explains it instead of leading somewhere.
- **Always open:** the ranch, partner list, backpack, Dex, settings, help, letters, the first hunt field, every Journey tab, and title, free, practice, link and password battles.
- **A held mode stays where it is, under a padlock** (the existing `lock-level` emblem; no new art, no emoji): toolbar keys and menu rows, the Shop's gachapon and cage tabs, the arena pillar and the world-map face of the battle prism, the Journey's star-map chapters and talent key, the Tamer Info talent tab. A press answers with one line, 「完成「…」後開放」, and opens nothing.
- **Unlock ceremony:** after the claim's reward a cream card says 「新玩法開放」 with the mode's own menu icon and name; the icon then flies to the key that reaches it, which answers with the existing snap and sparkle. Reduced motion shows the card only.
- **Who has no chain:** a save without `progression.firstSteps` (every game started before 2026-12-11) shows no line and holds nothing; the friends playtest (`?friends=1`) keeps every mode open; nothing is counted, claimed or held during the guided first session. The locks do apply to a new game that skips the tutorial.
- Batches 3–4 of the plan (picture cards on first entry to seven modes, the just-in-time hints) are approved but not built by this record.

Code: `src/championship/contracts/productFirstSteps.js`, `src/championship/app/championshipStandaloneApp.js` (claim, counts, locks), `main.js`, `ui/firstStepsLine.js`, `ui/firstStepLocks.js`, `ui/firstStepUnlock.js`, `championshipToolbar.js`, `vs2Screens.js`, `vs4Screens.js`, `vs5Screens.js`, `journeyScreen.js`, `presentation/vs5/createBattleSelectThreePresentation.js`; tests `tests/championship-first-steps-cases.mjs`, `tests/championship-goal-chain-cases.mjs` (the whole chain), `tests/championship-goal-chain-browser.cjs` (touch: a held key, one claim, the unlock card, 375×812 and 1440×900). Browser gates written for the open ranch retire the chain after declining the tutorial through a loopback-only seam (`tests/championship-browser-opening.cjs`).

<!-- record-id: FIRST_STEPS_20261211 -->
## 2026-12-11 — First ten minutes: the player's own egg, kept results, a goal line

Owner, on the plan 「新手引導重整規劃」 and its three decisions (own egg and no rollback; modes unlock through eight new-player goals; the first battle is Journey 1-1): 「照你的建議」.

`OWNER_APPROVED_ADAPTATION`, batch 1 of 4:

- **The guided first session uses the player's own egg and keeps what was done.** The species-0 demo egg and its species-17 partner are gone: the hatch is the real draw from the new game's own RNG, under the name the player gave. Leaving the session, finished or early, writes in the hatch, the meal, the training and the guided hunt's catch (species 44) for the steps the player reached. It is settled once from the new game itself, so a reload or a retried save gives the same partners and nothing is paid twice (`src/championship/app/tutorialGraduation.js`).
- **Order:** hatch → feed once → carry to the training cage once → hunt (rope, pull, collect by hand) → back on the ranch; the guide speaks 18 lines on this path (64 before). The clean, treat, rest, wound-medicine, trap-food and stun-shot lessons leave the first session and return as just-in-time hints in batch 4. A save that was already part-way through the old session keeps its stages.
- **A goal line on the ranch for a new game** (`progression.firstSteps`, `docs/contracts/championship/FIRST_STEPS_20261211.json`): first 「征途 1-1 過關」, whose key opens the Journey at zone 1 and whose result key returns to the ranch, then 「抓到夥伴 0/2」. A save without the field has every goal behind it and shows no line. With fewer than three partners the Journey lends practice partners, as the arena already did.
- Batches 2–4 of the same plan (the eight goals and the modes they unlock, three picture cards on first entry to seven modes, the just-in-time hints) are approved but not built by this record.

Code: `src/championship/app/tutorialGraduation.js`, `championshipStandaloneApp.js`, `championshipStandaloneSave.js`, `main.js`, `ui/firstStepsLine.js`, `src/championship/contracts/productFirstSteps.js`; tests `tests/championship-tutorial-graduation-cases.mjs`, `tests/championship-first-steps-cases.mjs`, `tests/championship-first-session-browser.cjs` (touch, new game to the goal line).

<!-- record-id: BATTLE_PERSONALITY_20261201 -->
## 2026-12-01 — Personality in the ordinary auto battle

Owner: 「這些要影響一般對戰」, then 「做完記得要在自我審查一下，沒問題就推送合併到正式服」.

The training budget, the grade shift and the defence from resistance cages already reach the ordinary auto battle through the individual's own stats. For personality, the original already holds traced wiring (2026-10-05, `battleRosterSource.originalPersonalityFields`): personality picks the target selector and the temper threshold, and policy 3 takes each personality's AI profile (`BATTLE_PERSONALITY_POLICY_PROFILE`: 任性 急躁 大膽 special first, 悠閒 冷靜 support first, 坦率 熱血 膽小 normal). It ran in Free and Practice battles only.

`OWNER_APPROVED_ADAPTATION`:

- Title matches and password matches now run that original wiring too (`personalityPolicy` ORIGINAL; `?battlePolicy=baseline` still compares). The link battle keeps the baseline, since both ends must agree.
- Real-time clock: a partner whose player set no plan fights with its personality's plan from that table. The match pick, a ranch drill and the saved plan still come first; a chosen ノーマルアタック is now saved, so the personality never overrides it. The automatic cage habit (CAGE_ECO) no longer sets the plan. The native clock keeps the old default.
- The improved AI's first skill waits longer for a cautious personality under that wiring: 膽小 6 s, 悠閒 / 冷靜 8 s; the rest keep 5 s. A first try at 2–4 s for 急躁 / 熱血 / 大膽 was withdrawn: in the full-map gate a skill that early left the battle's 3D effects unrendered for about 40 s (they are still loading), so no personality may come before the original five seconds. No energy, cost, damage or timer of the original changes.
- Measured with `node scripts/qa/battle-personality-measure.mjs` (Practice, same species, stats and seeds): the support-first 悠閒 and 冷靜 make 11–13 attacks a match against 22–40 and their matches run 50–60 % longer; 大膽 attacks most (40).

Self-review of the 2026-12-01 batches (an independent reviewer read the diffs) found and fixed: the 3v3 resistance cut had detached the rival's guard division; the classic relay's difficulty had followed the rank; 任性 / 悠閒 could stand idle (the basic now counts only moves they will use); a rival swap did not name its temper; a gachapon boost above the upper bound could be scaled away (it now rides on top); the main partner could fight before its grade shift was stored (every read goes through the rule); the points readout could show 102.

Code: `src/championship/app/main.js`, `championshipStandaloneApp.js`, `championshipStandaloneSave.js`, `src/championship/battle/battleAiAdaptation.js`, `battleSession.js`; tests `tests/championship-battle-personality-plan-cases.mjs`, `tests/championship-battle-tactics-cases.mjs`.

<!-- record-id: ARENA_PERSONALITY_20261201 -->
## 2026-12-01 — 3v3: personality is a play style; no difficulty chips; resistances cut their elements

Owner: 「個性影響對戰中Ai的行為跟判斷如何？」; on the proposal 「性格就照你說的，然後那個差異也要明顯」; and 「對戰的那個簡單中等高手也都可以取消」. The Owner had also asked Codex on 2026-11-30 for a 3v3 personality proof; that run made no change (read-only environment), and its constraints are kept here: the individual's own personality word, decision preferences only, explicit player input always wins.

`OWNER_APPROVED_ADAPTATION`, trial (PB) 3v3 rules (`src/championship/modes/dataArena/dataArenaPersonality.js`):

- **Personality = how the AI plays, never its numbers.** The player's partner uses its own word 018 in auto play (manual play is untouched; a trainer call-out still goes first); each rival rolls one from the match seed (stable on a replay) and the screen names it when it steps in (「熱血：貼身猛攻」). 坦率 standard; 任性 only its two favourite moves; 急躁 acts at once, closes to 180 px, never hides; 悠閒 slow, keeps 55 % TP, stands off; 熱血 closes to 120 px and walks in before attacking, all in below 40 % HP; 冷靜 dodges and guards most, answers the foe's own move at once; 大膽 presses to 150 px, rarely dodges or guards; 膽小 keeps 320 px, dodges a lot, runs to 460 px below 35 % HP. No damage, speed, TP or RNG knob exists.
- **No difficulty chips.** The AI follows the tamer rank: ranks 0–2 easy, 3–6 normal, 7–9 hard bands, the rival's skill 0.55 + 0.05 a rank. `?arenaAi=easy|normal|hard` pins a band for QA (since 2026-12-20 on this computer only).
- **Resistances in the 3v3.** Each of the five resistances takes up to 10 % off a hit of its two elements (`TAXONOMY_RESISTANCE_AXES`); the rival at its own raising share in all five.
- Measured with `node scripts/qa/arena-personality-measure.mjs` (same seeds, rivals neutral or mirrored): 熱血 and 大膽 spend about twice 坦率's time within 200 px; 膽小 hurt stands furthest; 任性 casts least and uses the fewest moves; 冷靜 makes the most perfect dodges; 大膽 and 悠閒 dash least.

Code: `dataArenaPersonality.js`, `dataArenaSimulation.js`, `src/championship/app/dataArenaScreen.js`, `main.js`, `championshipStandaloneApp.js` (`getPartnerPersonality`), `src/championship/contracts/productArenaProfile.js` (`resist`), `src/championship/text/dataArenaText.js`; test `tests/championship-arena-personality-cases.mjs`.

<!-- record-id: PARTNER_STATS_BUDGET_20261201 -->
## 2026-12-01 — Partner stats: grade as individual values, a 100-point training budget, resistances train defence

Owner: 「我本來是想說像寶可夢那樣，他們每一隻都有本身的個體質，然後都可以在訓練那個六角形…可能最多就100點吧…HP練滿然後相對應的另一個點數就會比較少」; 「資質當然就是越好的本身個體值更高」; on the proposals: single stat at most 50, existing partners scaled back proportionally, resistances folded into defence (all the recommended options), then 「你覺不錯也可以喔…玩起來是不是真的有感覺才是重要的」.

`OWNER_APPROVED_ADAPTATION`, real-time ranch outside the tutorial (`src/championship/contracts/productPartnerStats.js`):

- **Species** keeps its native bounds (recomputed from the species, never stored as truth by this rule).
- **Grade = individual values.** Both bounds of each of the six stats move up by floor(0.15 × q / 100 × native upper) for that stat's quality q: C +0–5 %, B 5–10 %, A 10–13 %, S 13–15 %, UR 15–18 %, kept after full training. This replaces the 2026-11-17 head start on the real-time ranch. The 3v3 multiplies each stat by the same 1 + 0.15 × q / 100. Applied only to bounds the rule recognises (native, or native moved up together); reversible.
- **Training budget.** A stat's training points are 50 × its share of its (shifted) range: at most 50 in one stat, 100 in all six. Above 100 every share is scaled by 100 / total (largest remainder first), so training one stat further takes from the others. Saves are scaled the same way when loaded.
- **Resistances fold into defence.** On the real-time ranch every resistance gain also trains defence by the same amount; the cage card names 防禦上升 first. The −10 % element tag in the 3v3 comes with the next batch.

Code: `productPartnerStats.js`, `src/championship/app/championshipStandaloneApp.js` (reads and writes go through the rule; the catch skips the old head start), `src/championship/raising/productTrainingPolicy.js` (`REALTIME_CAGE_PROGRAMS`), `src/championship/contracts/productArenaProfile.js`, `src/championship/presentation/cageUiArt.js`; test `tests/championship-partner-stats-budget-cases.mjs`.
<!-- record-id: WORLD_MAP_SURVIVAL_20261130 -->
## 2026-11-30 — World map survival: the sixteen hunt maps as one zone world

The Owner asked whether the hunt maps could be joined into a big map for a new mode, approved the plan in `docs/planning/WORLD_MAP_SURVIVAL_PLAN_2026-11-30_ZH_TW.md`, and handed it over: 「那就交給你自主開發跟選skill來製作，如果地圖你建議重新做的話也可以」. `OWNER_APPROVED_ADAPTATION`; a new product mode, not a reconstruction of original behaviour.

The Owner's one-line description: Diablo-style monster hunting and loot, the battles of PB Ranked, and the extraction battle royale of Mecha Break. Structure and feel are taken from the references; art, names and number tables are not.

Decisions, in the Owner's words where given:

- **The hunt maps are reused, never changed.** 「我是指拿狩獵地圖的檔案來使用，但狩獵模式的地圖不要改喔」. The new mode reads the hunt map files; the hunt mode's maps, data and behaviour stay as they are. Exits, warp points and markers belong to the new mode's own layer.
- **A battle royale without the poison circle.** 「有點像把3v3的戰鬥做成大逃殺但沒毒霧生存，這裡有寶箱可以開，然後怪會再隨機地點群聚，會主動攻擊，可以在這裡練等然後拿金幣」. AI player teams roam the map and can be fought.
- **The tamer is on the map.** 「玩家的代表人物也會在地圖上，如果玩家的人物被擊倒也會輸」. Movement is WASD on a computer and a virtual stick on a phone. The tamer sprite comes from free online assets with a licence that allows commercial use.
- **One partner, AI-controlled.** 「改成一隻就好，就是玩家跟一隻搭檔」. The player gives orders (attack a target, guard the owner, a protective or an aggressive strategy) and may tap the partner's move buttons. Burst evolution is allowed.
- **Losing costs the whole trip.** 「只要訓練家被打倒就會失去所有打到的金錢跟道具，然後結束這個模式」. Supplements and tamer card items exist in the mode. Rewards count only after an extraction point.
- **The longer the stay, the stronger the monsters.** 「要讓玩家能夠知難而退」. Elites and bosses have weaker monsters around them that gang up on the player.
- **Big bosses.** 「很大隻的王會用範圍招式要閃招，然後會調比較好的道具或裝備」.
- **Entry.** A new face on the battle prism.
- **Every trip is random.** 「地圖連結的排放跟怪物的位置跟撤離能不能每次都隨機產生」. The zone arrangement and its links, the monster packs and the extraction points are generated per trip from a seed. The start zone and the rule that distance from the start raises difficulty stay fixed, and every generated world passes the same checks as the layout draft.
- **Bosses move between trips and AI players hunt them too.** 「每一局的王是隨機在某些地圖出現，然後那局有Ai玩家也會去打王，所以在王那邊就會要注意打王跟被別人攻擊」. A boss's area attacks hit everyone in them, AI teams included.
- **Three tiers of enemy.** 「盡量讓小怪佔用資源少，可以多一點小怪，然後小怪招式可以另外做可能就是那種彈幕的啊，就是小怪招式不用很華麗」. Minions are cheap to draw and to think, come in numbers and attack with plain bullet patterns. 「菁英跟王的招要有前搖 然後範圍技 並且有魄力像動作遊戲的王那樣，暗黑破壞神那種」. Elites and bosses wind up, mark an area and land with weight.
- **The tamer sprite.** The Owner chose `screensmith.itch.io/pokemon-style-characters-townspeople` (free; the page states a CC0 release; sixteen four-direction walkers, 18x26 cells, walking only; the page says the sprites were generated with Retro Diffusion and asks users to disclose that). Hurt and knocked-down frames are ours to add. Store disclosure of AI-generated art follows each store's rule at release.
- **The player picks the tamer at the start of a new game.** 「馴獸師角色其實應該要新遊戲開始時，前面在開頭的時候就要讓玩家做選擇，並且在馴獸師介面也要有顯示然後進到這個新模式的時候就是前面選了誰就是直接使用」. A game-wide setting saved with the game, shown on the tamer screen and read by this mode. Built as its own batch.
- **Fog of war and a minimap.** The Owner asked for a shaded, not fully visible, unexplored area 「有點像DoTA的畫面」 and a simple minimap at the top right.
- **No move buttons (2026-12-01).** 「這模式角色全交給Ai按鍵先不用有招式，因為玩家只有控制馴獸師」. This replaces the earlier "may tap the partner's move buttons": the partner picks and casts every move itself. The player moves the tamer and keeps the tamer's own actions (cards, supplies) and the orders (strategy, a tapped target, burst).

Adopted as defaults the Owner did not object to: a boss's reward drops on the ground for whoever picks it up; three boss zones and three extraction zones per trip, one extraction within two zones of the start, shown by zone on the overview map; the partner's EXP is kept on a defeat; supplements brought in are only reduced by what was used; the fog resets every trip and only the visited zones are saved.

Measured on 2026-11-30 and accepted with the plan: the first version neither remakes the maps nor joins them seamlessly. The maps use three camera angles (51°, 52°, 55°), hm01 and hm08 are baked pictures, the board edges are straight cuts, and one map costs 30–80 MB, so four at once would exceed what the iPhone web app survives. Zones are joined by exits with a curtain. Ten maps are walkable as they are; hm09, hm13, hm14 and hm15 are split by cliffs and get warp points from the new mode; water is walkable but slow.

Not decided: the equipment system (options go to the Owner before batch 3), and whether the tamer sprite is recoloured or restyled away from the pack's look.

Batch 1 adds one optional extension point to the hunt map loader (`createHuntThreeMap.mjs`, `loadHuntThreeMap.mjs`, parameter `sceneExtension`, absent by default) so the mode's own body layer can join that scene. The hunt passes none; its maps, data and behaviour are unchanged, and a test asserts the hunt does not use it.

Batches: 0 layout sketch, tamer candidates and a one-zone prototype; 1 the walkable world; 2 combat; 2b danger level, elites and bosses; 3 items, chests, AI teams, extraction and the save contract; 4 art, motion and sound; 5 acceptance and release.

<!-- record-id: ARENA_SPEED_RIVAL_20261201 -->
## 2026-12-01 — 3v3: the rival stops copying the player's raising; speed becomes dodging

Owner, on the plan to make the partner profile count in the 3v3: 「都同意」. Earlier the same day: 「現在速度會影響走路速度我覺得這個很重要，因為在打架的時候你速度快就可以閃招式」.

`OWNER_APPROVED_ADAPTATION`, trial (PB) 3v3 rules only:

- The AI rival no longer averages the player's raising profile. It fights at a raising share of its own, the same in every stat: 0.10 + 0.045 per tamer rank, at most 0.50 (`arenaRivalCompletion`; since 2026-12-28, 「AI太強」, that curve is for gatekeepers and fights with a stake only, an open match uses 0.05 + 0.012 per rank, at most 0.17), at its own species' stage bonus, and still at the Sync Level power of the player's three.
- Speed: species walk now spans ±25 % (was ±15 %) and is read from the species' speed against its own other stats, amplified x3.5 (Owner: 「像寶可夢耿鬼的速度就很快」; read against the roster, every 究極體 out-walked every 成長期); a fully raised SPD adds +15 % (was +8 %). Fastest raised against slowest walks about 1.9x as fast. The player's agility (species walk x raised walk, held to 0.8–1.25) divides the dash recharge, lengthens the dash's untouchable time (x0.9–1.25) and widens the near-miss reach. A perfect dodge also gives back 8 TP. The existing perfect-dodge sound, ring and burst play as before.

Code: `src/championship/contracts/productArenaProfile.js`, `src/championship/modes/dataArena/dataArenaSimulation.js`, `dataArenaSpeciesStats.js`, `src/championship/app/dataArenaScreen.js`, `main.js`; tests `tests/championship-arena-profile-cases.mjs`, `tests/championship-data-arena-relay-3v3-trial-cases.mjs`.

Next on this plan (decided 2026-12-01, not built yet): a 100-point training budget (at most 50 in one stat; existing partners scaled back proportionally), resistances folded into defence (resistance cages train DEF points plus a −10 % tag for their element), and the partner screen rebuilt around one hexagon (tags as icons, the tendency drill removed, the evolution compass behind a button).
<!-- record-id: POINT_CAGE_NO_HP_20261201 -->
## 2026-12-01 — Point cages cost no HP per training

Owner: 「籠子訓練我想不要每次都扣HP好了，因為我想要讓籠子變成可以把角色長期養在裡面…我的意思是那種加陣營點數的或是種族點數的。如果是訓練用的，就是加攻擊加防禦那些都可以保持原樣。」

`OWNER_APPROVED_ADAPTATION`, real-time ranch only (the NATIVE clock keeps the traced writers):

- A cage whose original training is a faction or race point (`FAMILY_UP` in `cage-definitions.r1.json`: 5, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17, 22, 29, 31, 32, 33) no longer takes HP per training. The zoo, the ranch and the royal maps never did.
- Stat cages (`STAT_UP`) and resistance cages (`RESIST_UP`) keep the original HP cost. The food, stress and illness steps of every cage are unchanged.

Code: `src/championship/raising/productTrainingPolicy.js` (`HP_FREE_TRAINING_CAGES`), `nativeRaisingTraining.js` (`hpFree`), `nativeRaisingActor.js`; test `tests/championship-awakening-raising-cases.mjs`.
<!-- record-id: HUNT_SPAWN_CLUSTERS_20261130 -->
## 2026-11-30 — Hunt: up to 32 wild partners, gathered in a few big clusters

Friends who playtested the hunt said 「很少隻然後一下就看完了太分散不好找」. Measured cause: on 2026-11-25 every hunt map grew from 128x128 to 180x180 tiles (about twice the area) while the count stayed native 6–12 plus a herd of 2–6 (cap 20), and the 11-10 spread kept groups of at most 3 about a third of a screen apart. The Owner chose **最多 32 隻** and **幾個大群聚點**. This supersedes the count of HUNT_HERDS_20261117 and the layout of HUNT_SPAWN_SPREAD_20261110; the 11-10 ruling that the player finds the wilds still holds (the camera never frames them).

OWNER_APPROVED_ADAPTATION, product rules after the native draw:

- Count (`hunt/capture/productHuntHerds.js`, `HUNT_HERD_RULES` share 2, min 12, max 20, total 32): the herd adds twice the native count, 12–20, never past 32 in all, so a native 6–12 becomes 18–32. 32 is the native spatial slot count (`nativeWildSpatial.js` reads 32 actors). The native draw and its RNG order are unchanged; the herd still comes after every native and lured draw, of species already out. The hunter talent 群聚嗅覺 still adds on top, inside the 32.
- Layout (`hunt/capture/productHuntSpawnSpread.js`, `HUNT_SPAWN_CLUSTERS`): 4–6 clusters of 4–8 once there are 16 partners (32 → 7, 7, 6, 6, 6), fewer clusters of four or more below. Same species are dealt together. A cluster centre stands on open ground (≥ 70 % standing tiles within 4 tiles) in a standing region of at least 300 tiles, outside the opening view (portrait view around tile 64,64 plus the cluster radius); centres are best-of-64 candidates, so clusters spread over the field. Members stand within 58 native px of the centre (76 when cramped), at least 24 px (about one body width) apart, on tiles open on four sides, two tiles from the edge and above the dock band. Positions only: it never reads the native RNG, and a retried entry places the same.
- Measured over 6 entries on each of the 16 gates on the 180x180 maps: 21–32 partners, 4–5 clusters of 5–7, no partner in the opening view, 2–64 ms to place.
- `huntSpawnSpread: false` (app option) still keeps the native positions for tests that script one partner's path; capture replays and the tutorial hunt keep the native head count.
- Rendering (`huntThree/createHuntThreeMap.mjs`): wild partners the player is not touching are drawn through the shared batched layer (`huntThree/batchedActorLayer.mjs`, from the world-map work): one quad per body, one draw call per atlas page, their footprint contact and dark core in one shadow buffer. The partner being roped, bound, carried or selected, elite and ancestral partners (red/violet footprint glow) and partners in water keep the full per-actor path with rope, ring, ground contact and the sun-cast silhouette; batched partners have no cast silhouette. Hunt maps and hunt data are unchanged.
- Measured in headless Chromium 390x844 DPR 3 with DevTools CPU slowdown (not a real phone), main / 32 on the old path / 32 batched, cluster in view, fps: x4 hm13 54.5 / 36.9 / 50.9, hm14 58.4 / 44.3 / 56.2; x6 hm13 20.3 / 19.9 / 30.9, hm14 39.6 / 23.0 / 31.4. With no partner in view, 32 still cost more than 20 (hm13 x4 58.6 -> 47 fps): the native wild simulation, unchanged.

<!-- record-id: CORE_LOOP_CONVERGENCE_20261130 -->
## 2026-11-30 — One shared core loop: two battle types, unified numbers, stages that are not single fights

The Owner handed over 《網線拍檔：總監討論、玩法提案與整合製作總指令》 (version 2, 2026-11-28), discussed the options read-only, and then said 「開工」 to this order: hide the extra mode entries, unify the battle numbers, then build a tower sample. `OWNER_APPROVED_ADAPTATION`; nothing here changes the original auto battle's own resolution.

Decisions, in the Owner's words where given:

- **Two battle types stay.** 「把有手動跟自動的3V3留下來，自動戰鬥一般也留下來其他的我們先摘掉…因為有一些模式明明可以整合在一起」. The ordinary auto battle and the 3v3 (manual or auto) remain. Other entries are hidden first, not deleted.
- **Numbers are unified before new content.** 「你不是應該先把整個戰鬥的數值那些統整嗎？」. The 3v3 reads the individual partner's real stats through one bounded conversion; raising is counted once. The Owner asked for the strengths of the three references (the original, PB Ranked, Pokémon Arena 2D): structure is taken, tables are not.
- **The evolution stage counts in the 3v3.** Owner: 「加成」 (to "a small bonus, or none"). This replaces the relay roster rule that the stage is never a stat advantage (`src/championship/modes/dataArena/dataArenaRelayRoster.js`). Starting magnitude: 成熟期 +5 %, the fifth stage +10 %, 究極體 +15 % on HP and damage, to be tuned by measurement.
- **The tower and the zones stay, but a stage is no longer one fight.** 「塔和區域關卡我是想留下，但改變那種一局一局打的那種模式，就不是拿對戰來當作關卡」.
- **The tower becomes 超載遠征, built on the 3v3 rules.** Owner: 「照你的建議」, after an outside proposal put it on the hidden HARBOR cartridge. A team of three climbs, rivals arrive one after another, the player holds two keys (shield, extract), a trip offers three picks of one in three, and there is an extraction point every five floors. HARBOR is not brought back: it holds three partners and runs the older move system.
- **A defeat loses only what the trip carries and has not banked.** Sync EXP and banked rewards stay. Adopted as the default the Owner did not object to; the outside proposal states the same rule.
- This narrows the 2026-11-23 "Plan A" note in `src/championship/app/dataArenaScreen.js` (one real-time arena): the arena stays one ruleset, and the tower is a way to play it.

Not decided: the form of the zone stages (a route with nodes, or puzzle stages).

Later the same day: the tower is left as it is for now. Owner: 「我先用這模式好了，塔先不動」, pointing at the wild survival mode planned in another session (16 hunt maps read as one large map, one partner with the tamer on the field, extraction to keep the haul). The 超載遠征 tower above is on hold, not cancelled; the wave rule the Owner gave for it (wave 1 one foe, later waves more or stronger foes at once, extraction between waves) stays on record. The partner list's raise hexagon (batch 2) moved there from the arena squad card at the Owner's word: 「競技場只需要選角 選招」.

Batch 1, CORE_LOOP_ENTRIES_20261130:

- The cyber dungeon, the challenge waves and the practice series leave the Journey row; the dungeon pillar leaves the battle menu; the partner card's practice shortcut goes with it.
- Their rules, saves and tests are unchanged. A challenge run, its unread debrief or a practice series that is still open keeps its tab until the player finishes it, so nothing is settled for the player.
- `?modes=all` shows every entry again (since 2026-12-20 on this computer only; a public address ignores it).
- The story still uses the wave controller for its battle nodes. The feed tab stays until the crystals have another place.

Code: `src/championship/contracts/productJourney.js` (`RETIRED_JOURNEY_TABS`, `retiredJourneyTabs`, `journeyTabShown`), `src/championship/app/journeyScreen.js`, `src/championship/app/main.js`, `src/championship/app/vs5Screens.js`; test `tests/championship-core-loop-entries-cases.mjs`.

<!-- record-id: HUNT_DESKTOP_NO_EDGE_MARGIN_20261125 -->
## 2026-11-25 — Desktop hunt: no blank page beside the map

Owner: 「電腦版地圖拉到邊會出現空白處」, then 「先修電腦版空白」.

`OWNER_APPROVED_ADAPTATION`. This replaces the 2026-10-14 wide-hunt rule of neutral margins beside the map:

- In the wide (desktop / landscape) hunt layout, the view stops at the map edge.
- When the window is wider or taller than the whole map at the portrait scale (2048 maps on a 1920 wide screen), the view zooms in just enough to fill the window.
- Panning starts from the centre the player sees, so dragging back from an edge moves at once.
- The native camera centre stays inside the runtime's own clamp range.
- The portrait layout is unchanged.
- Owner, same day: 「為什麼他這個工具一定要在旁邊啊？電腦板難道不能像手機版一樣工具也是放在下面嗎？」.
  - A wide hunt window of at least 1024×600 keeps the phone's bottom tool dock over a full-width map (`body[data-hunt-desktop]`). The dock is centred, as wide as its tools and at most 720 px.
  - A shorter landscape window (a phone on its side) keeps the side panel (`body[data-hunt-wide]`).
- Owner 2026-11-26, after the hunt self-audit showed the phone-landscape side panel taking 30% of the width while mostly empty: "Yes, change it".
  - Every wide hunt window now uses the bottom dock, phone landscape included. This replaces the line above; `body[data-hunt-wide]` is no longer set.
  - On a notched phone held sideways, the title, the return button, the info rows and the dock stay inside the left and right safe areas; the map runs edge to edge.

Code: `src/championship/hunt/huntPresentationViewport.js`, `src/championship/hunt/huntPresentationBinding.js`; test `tests/championship-hunt-desktop-edge-cases.mjs`.

<!-- record-id: ROADMAP_R4_TAMER_SKILL_CARDS_20261118 -->
## 2026-11-18 — Roadmap R4: the tamer's skill-card hand

Owner: 「馴獸師可以有20個技能，然後自動對戰的時候會從20個技能中隨機選三個技能卡來施放…也可以加入到天賦技能樹」 and 「玩家點擊釋放，做成一個技能卡片三張手牌在手中的樣子，然後玩家可以把它往上提以後丟出去的樣子」.

`OWNER_APPROVED_ADAPTATION`. This settles `D5_TAMER_SKILL_CARDS` (the player casts):

- 20 cards: four basic, four per talent line given at 3 / 9 / 15 / 22 points spent.
- Each auto battle draws a hand: three in Free Battle and Practice, one to three by title rank in title matches and tournaments, none in password, link and online battles.
- The player drags a card up to throw it (or taps to lift, taps again). The first is playable at 3 s, then one more every 6 s.
- Decided while wiring: the pacing was shortened from the draft's 10 s / 15 s because a free battle can end in about 13 s; 干擾煙幕 became foes' TP −30% because the original resolver takes no negative critical bonus.

Contract: `docs/contracts/championship/TAMER_SKILL_CARDS_20261118.json`.

<!-- record-id: TALENT_TREE_20261118 -->
## 2026-11-18 — The talent screen is a tree of icons; systems read at a glance

Owner: 「還有你可以多用一下你的Skill啊…我沒有辦法給你很詳細的數值或是指令…我只能給你一個大概的感覺，然後請你自主開發，像現在我就覺得這些系統都太多字了太複雜了，玩家要的是一個直覺的玩法直覺的系統不需要這麼多說明，然後很詳細的這些數值，能不能用深入淺出的方式？」 and 「為什麼你連天賦都做成好像文字版啊？而不是那種樹狀圖…有圖片人家點一下會發亮這樣，然後按著才會顯示那個天賦的功能作用」

Standing direction, on top of `MECHANICS_AS_GAME_NOT_TEXT_20261118`:

- Three layers for every system screen: a glance of icons, pips and gauges; a tap that acts; a press-and-hold that explains. Explanations and exact numbers live in the third layer or go.
- Claude decides layout, numbers and feel from the design skills and the Owner's sense of it; the Owner does not supply values.

First use: the tamer talent tree (`art:ui:talent-icons:r1`, 48 Codex icons). The talent rules are unchanged.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`treePresentation`).

<!-- record-id: MECHANICS_AS_GAME_NOT_TEXT_20261118 -->
## 2026-11-18 — New mechanics are shown as game art and motion, never as text

Owner: 「你能不能直接把它做成遊戲的樣子啊？就是有美術的美術圖可以cli跟Codex講，然後要有遊戲的那種動態效果，而不是把這些機制變成一個好像文字遊戲或者是Word檔，都是一些字而已，我要的是把這些機制融入現在的遊戲變成一款完成度高的網頁遊戲，交由你自由發揮，但是風格畫風要一致」

Standing direction for the roadmap and after:

- Every new mechanic ships with an emblem or icon, a meter or pips that move, and a moment when it pays off (ceremony, flash, cue), in the screens players already use. A sentence is at most a label or an accessible name.
- Art beyond what code draws is requested from Codex by CLI, in the game's own arcade sticker style, and enters through the art production record like any other bundle.
- Applies to R3 as first shipped this way, and R1, R1b and R2 are to be brought up to it.

First use: partner stars (`art:ui:tamer-emblems:r1`, the star-up ceremony).

<!-- record-id: ROADMAP_R3_PARTNER_STARS_20261118 -->
## 2026-11-18 — Roadmap R3: partner stars

Owner: 「你覺得現在這個遊戲要不要再加上星級的系統，同一隻合成的時候有機會提升一顆星的等級，最高是五星，加入這個會好玩嗎？」, with the whole roadmap handed to Claude.

`OWNER_APPROVED_ADAPTATION`, decided by Claude under that hand-over:

- Built as a meter, not a chance. Fusing a partner of the base's own species fills the base's star meter (a better grade fills more); a full meter is one more star, up to five.
- Every star lifts the Sync Level cap by ten: one star Lv.10, five stars Lv.50. What a partner cannot take at its cap becomes crystals, which now feed the tamer.
- A lower stage of the base's own line fills a little, because some 成熟期 forms are in no hunt gate.
- Stars are never in the gachapon.
- A save from before stars loses no level: it reads with the stars that level needs.

Contract: `docs/contracts/championship/SYNC_LEVEL_20261109.json` (`rules.stars`).

<!-- record-id: ROADMAP_R2_EVOLUTION_LEVEL_GATE_20261118 -->
## 2026-11-18 — Roadmap R2: evolution also asks for a level

Owner: 「然後進化的條件也再多一個就是幾等的時候可以進化。但是會依照就是現有的那個進化條件就是他們的種族族群的素質，然後影響有那個分歧進化。」

`OWNER_APPROVED_ADAPTATION`, as directed:

- A partner whose conditions already choose a next form evolves only at its stage's Sync Level: 幼年期 II at Lv.3, 成長期 at Lv.10. The egg and 幼年期 I have no gate.
- The form it becomes is still decided by the existing conditions. The level never picks a branch.
- Decided while wiring: a ready partner under its level never loses its life to the wait; a catalyst does not waive the level; the tutorial and the friends playtest do not apply the gate; the numbers (3 and 10) are Claude's, sized on six won free battles for the first gate.

Contract: `docs/contracts/championship/SYNC_LEVEL_20261109.json` (`rules.evolutionLevelGate`).

<!-- record-id: ROADMAP_R1B_LEVEL_UNLOCKS_20261118 -->
## 2026-11-18 — Roadmap R1b: the tamer's level also opens the shop and the gates

Under `TAMER_PROGRESSION_ROADMAP_20261118` (Owner handed over the tamer's progression; the crystals now raise the tamer, so the level has to open something).

`OWNER_APPROVED_ADAPTATION`, decided by Claude under that hand-over:

- A shop row, a hunt tool or a hunt gate that asks for a tamer rank opens at that rank or at the tamer level that stands for it: 5 levels a rank, Lv.45 = rank 9.
- The title rank and everything else it gives are unchanged: title matches, ranch land, generation licence, Sync cap, burst tier. A badge lock still asks for the badge.
- The lock copy names both roads; the rank overview and the talent panel say which level opens the next rank.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`levelUnlocksR1b`).

<!-- record-id: ROADMAP_R1_CRYSTALS_FEED_TAMER_20261118 -->
## 2026-11-18 — Roadmap R1: the crystals raise the tamer

Under `TAMER_PROGRESSION_ROADMAP_20261118` (Owner: 「灌那個經驗結晶原本是給夥伴，我想說變成訓練師的經驗…但是不用灌給夥伴」).

`OWNER_APPROVED_ADAPTATION`, as directed:

- The Journey's 灌注結晶 page pours into the tamer: 1 crystal = 1 tamer EXP, one save. Nothing is spent past Lv.50.
- A partner no longer takes crystals. It grows by fusing its own kind, and a battle still pays its Sync EXP.
- Crystals already held are kept. No save field is added.
- Decided while wiring: the rate is 1 to 1. The climb to Lv.50 is 137,370 EXP, about a month of the Journey's crystal income beside the EXP that captures, battles and care already pay.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`crystalsFeedTamerR1`).

<!-- record-id: TAMER_PROGRESSION_ROADMAP_20261118 -->
## 2026-11-18 — Owner hands over a roadmap: tamer growth, skill-card hand, stars, a side-scrolling mode, a plain joystick

Owner, in one set of messages, with a screenshot of the Data Arena relay controls and a reference shot of a side-scrolling squad battler:

- 「我希望這個搖桿可以做得比較時尚直接一點不要那麼多花紋」
- 「全部都交給你自主去開發包含玩法模式啊，那些，我都不介入」
- Skill cards: 「玩家點擊釋放，做成一個技能卡片三張手牌在手中的樣子，然後玩家可以把它往上提以後丟出去的樣子」
- Tamer growth: 「現在的那個六大巡航區域，然後灌那個經驗結晶原本是給夥伴，我想說變成訓練師的經驗，戰鬥結束夥伴當然也會提升一點經驗，但是不用灌給夥伴。因為現在經驗值的獲取變成是抓同樣的怪物，然後互相合成」
- Evolution: 「進化的條件也再多一個就是幾等的時候可以進化。但是會依照就是現有的那個進化條件就是他們的種族族群的素質，然後影響有那個分歧進化」
- Stars: 「同一隻合成的時候有機會提升一顆星的等級，最高是五星，加入這個會好玩嗎？」 (asked as a question; left to Claude with the rest)
- A new mode: 「加入那種橫向的推進遊戲的玩法…只是用我們的自動對戰模式去改」

What this settles:

- Decision D5 (who casts the tamer skill cards): the player, from a hand of three, by lifting a card and throwing it.
- Decision D1 (the tamer rank is slow and locks the shop): the tamer grows by playing stages (crystals become tamer EXP), and the tamer level also opens product unlocks. The native title rules are not changed.
- The plan and its batches R0–R6: `docs/planning/TAMER_PROGRESSION_ROADMAP_2026-11-18_ZH_TW.md`. Stars are built with a progress meter instead of a bare chance, and raise the level cap; the reasons are in section 4 of the plan.
- The side-scrolling mode is built as an original mode of this game in that genre, with this game's own partners, arenas and auto battle; no other game's name, art, characters or stages are used.

R0 (the batch of this record): the Data Arena movement and aim sticks are one thin ring and one flat thumb; the spokes, inner rings and gradients are gone.

<!-- record-id: TAMER_TALENTS_T7_20261118 -->
## 2026-11-18 — Tamer talents T7: 省彈, and one normal-entry run of the whole game on main

Under the standing goal and `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan section 4.1).

- `OWNER_APPROVED_ADAPTATION`, as designed: hunter 省彈 (10 % a rank that a shot costs no ammunition). 32 of the 36 nodes and 4 of the 8 keystones are open.
- The four nodes and four keystones still closed either change the native hunt itself (繩索保養, 疾步, 穩手, 慧眼, 連獵), wait for the Owner (蓄能: which meter), or need something not built (萃取, 行商).
- Verification record: `docs/reports/normal-entry-run-2026-11-18/REPORT_ZH_TW.md` (every ranch entry and back, a battle, the Data Arena, the gachapon, and partner art answering 503, on main `806a49fb`).

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`wiredT7`).

<!-- record-id: TAMER_TALENTS_T6_20261118 -->
## 2026-11-18 — Tamer talents T6: the breeder keystone 傳承 (fusion P4)

Under the standing goal, `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` and the fusion plan's decided P4 (「由育成師頂點天賦『傳承』解鎖」).

`OWNER_APPROVED_ADAPTATION`, as designed:

- With 傳承, a fusion also gives the base one unit of each stat where the fodder's quality is higher, never past the individual's own upper bound. Without the keystone a fusion is unchanged.
- Decided while wiring, inside the plan: it counts per fodder (five fodders can give five units of a stat, if the bound allows); a base without a grade counts as quality 50; a fodder without a grade hands over nothing; HP and TP raise their current value by what the maximum gained.
- Both fusion places do it: the ranch fusion in its own save, the Hunt Result's fusions in the Home commit.
- 31 of the 36 nodes and 4 of the 8 keystones are open.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`wiredT6`).


<!-- record-id: UNIFIED_MOVES_20261118 -->
## 2026-11-18 — One move list for both battle modes, move icons, and three.js move effects

Owner: 「讓這些招式，不管是自動戰鬥還是 Data Arena 這兩個對戰模式都能使用這六百多招，就是不分 data arena 還是一般模式的招式」, 「跟 Codex CLI 讓 Codex 生成這些招式的小圖示」 and 「照剛剛我給你的那個網址照你所建議的去把這六百多招都做好」 (the 00GameDevs three.js effect library, MIT). Asked which scope, the Owner chose **each partner brings its own moves**: one move list; a partner fights with its own moves in both modes, its own ultimate included; the 49 Data Arena moves also get auto-battle numbers and become learnable. No free move equipping. Plan: `docs/planning/UNIFIED_MOVES_PLAN_2026-11-18_ZH_TW.md`. Continues BESPOKE_MOVE_VFX_PROGRAM_20261111, so the agent picks and ships the batches.

Done in the first batch:

- U1-1: in the Data Arena, the R slot is now the partner's own ultimate (its strongest kind-1 move). It fights with the numbers of the ultimate its element pool used to lend, so balance is unchanged. The kit data marks the own ultimate.
- U3 (first part): the 71 moves that had no contact piece of their own now play a three.js piece. These are the eight originals' 22 moves (#596–622) and the Data Arena's 49 moves.
  - The pieces are rendered once by `scripts/vfx/bake-3d-move-vfx.mjs` from the library, offline in a headless browser, so the game has no three.js dependency for them.
  - They are finished like the pixelfx pieces and loaded per element group only when a move needs one; the shared piece plays until the group arrives.
  - The MIT notices of 00GameDevs and three.js ride in every group module.

- U3 (second part): every species ultimate (204) lands a three.js piece no other ultimate plays (42 library effects × 6 variants of size, pace and camera angle, picked to fit each move's palette and archetype; `scripts/vfx/move-piece-3d-ultimates.json` keeps the pick). Each loads as its own small module. The bake now reads the ground anchor after the camera is placed (the first batch's ground anchors were corrected).

- U3 (third part): every species skill (157) lands a three.js piece no other skill of its element plays, from six skill variants (smaller and quicker) so none repeats an ultimate's look (`scripts/vfx/move-piece-3d-skills.json`).

- U3 (fourth part): every species basic move (204) lands a three.js piece no other basic of its element plays, from six basic variants (the smallest and quickest) so none repeats a skill's or an ultimate's look (`scripts/vfx/move-piece-3d-basics.json`). With this, every attacking move in the game plays a contact piece of its own.

- U2: every move (666) has its own icon, generated by Codex from per-batch briefs (`assets/production/ui/move-icons-r1`, ORIGINAL_GENERATED, not human-approved yet). Shown on the Dex move cards, the Data Arena move slots and move picker, and in the ultimate cut-in of both battle modes.

- U1-2/3: the 49 Data Arena moves are auto-battle move records #623–671 (a donor native move's timing and effect banks with the move's own power, cost, element and status; `scripts/build-product-arena-moves.mjs`). A partner learns one of its own Data Arena element pool's moves on its page (競技招式) or none; it is saved in its sync record and joins its moves in local battles only (where Sync applies), so password, link and online battles keep the native move lists. Learning needs no item and changes no gachapon rate (the plan's scroll idea was dropped to keep the economy as it is).

With this the plan is complete: one move list for both modes, a piece and an icon for every move.
<!-- record-id: TAMER_TALENTS_T5_20261118 -->
## 2026-11-18 — Tamer talents T5: 安撫 and the first three keystones

Under the standing goal and `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan sections 4.2 to 4.4).

`OWNER_APPROVED_ADAPTATION`, as designed:

- Breeder 安撫. The mood is a score worked out from the partner's state, not a value that runs down, so 「心情下降速度 −10%」 is read as: everything that pulls the score down pulls 10 % less a rank. What lifts it is unchanged.
- Keystones (4 points at 22 points in the line; a line takes one of its two): commander 純色陣營 and 三色指揮, trader 賞金獵人, with the numbers the plan gives.
- 31 of the 36 nodes and 3 of the 8 keystones are open. Not open: the four hunter nodes and two hunter keystones that touch the native hunt, 蓄能, 傳承, 萃取 and 行商.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`wiredT5`).

<!-- record-id: EXTERNAL_ASSET_RETRY_20261118 -->
## 2026-11-18 — A passing asset-host fault is tried again before partner art is called lost

Under the standing goal (section 5.3: external resource loading and failure handling verified). Not a gameplay change.

- Found by answering 503 once to every character asset in a browser: the ranch loaded, showed 「夥伴外觀載入失敗，遊戲資料仍保留。」 and needed its 重新載入牧場 key pressed six times. The live asset host answered 503 twice during CI on 2026-11-17.
- Now a load that fails that way (a 5xx, a dropped request) is tried again after 0.4 s and 1.2 s, three attempts in all, before the scene is told. An aborted load is never tried again and a 4xx is final. The ranch's own retry key is unchanged and still recovers a longer outage.
- Where: `presentation/assetRetry.js`, used by the Pixi asset scope every scene loads through, the streamed atlas metadata, the public character roster and the HUD art manifest.
- Gate (not in CI, needs an isolated origin): `tests/championship-asset-503-recovery-browser.cjs` with `FAILS=1` and `FAILS=3`.

<!-- record-id: TAMER_TALENTS_T4_20261118 -->
## 2026-11-18 — Tamer talents T4: the rest of the trader line and the breeder's stroll luck

Under the standing goal and `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan sections 4.2 and 4.4).

`OWNER_APPROVED_ADAPTATION`, as designed:

- Trader: 殺價 (shop Bits prices −3 % a rank; not diamonds, not the gachapon), 拾荒 (10 % a rank that a hunt turns up one basic supplement), 鑑價 (stroll Bits +10 % a rank).
- Breeder: 散步好運 (10 % a rank that a solo stroll find brings one more).
- The whole trader line is open. 30 of the 36 nodes are open; six nodes and the 8 keystones are not.
- Decided while wiring: the three basic supplements are the ones that cost 400 Bits or less; 殺價 rounds a price up and never below 1 Bit; the supplement shelf keeps its own talent (熟客) and is not discounted twice.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`wiredT4`).

<!-- record-id: TAMER_TALENTS_T3_20261118 -->
## 2026-11-18 — Tamer talents T3: the commander line in the auto battle, and the hunter's elite sense

Under the standing goal and `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan sections 4.1 and 4.3).

`OWNER_APPROVED_ADAPTATION`, as designed:

- Commander: 先手 (opening TP +5 % a rank), 好心情 (the best mood's share 10 % up to 13 %), 心輝共鳴, 黑鐵共鳴 and 裂隙共鳴 (that resonance's own bonus +20 % a rank), 逆境 (defence +5 % a rank under 30 % HP), 必殺 (signature move +3 % a rank).
- Hunter: 野性嗅覺 (the elite share +30 % of itself a rank; a hunt still holds at most one elite).
- The commander line acts for the local player's team only. Tournaments and title matches count the first `6 + 3 × rank` commander points in the tree's own order; Free Battle and Practice count all of them; password and link battles count none.
- 26 of the 36 nodes are open. Not wired yet: the Data Arena does not read the commander line; 蓄能; the ten nodes listed in the contract's `notYetOpen`; the 8 keystones.
- Found replaying the main loop in a browser and fixed in the same batch: the tournament's partner picker printed a starter's native name instead of the name the rest of the game shows.

Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`wiredT3`).

<!-- record-id: TAMER_TALENTS_T2_20261118 -->
## 2026-11-18 — Tamer talents T2: eight more nodes read by the game

Under the standing goal and `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan sections 4.2, 4.4 and 6).

`OWNER_APPROVED_ADAPTATION`, as designed:

- Breeder: 自動化 (a core lasts 10 % longer a rank), 藥膳 (親密零食, 成長粉 and 同步飲 give 10 % more a rank), 長效 (a carried supplement lasts one more settled battle a rank).
- Trader: 賞金 (+5 % Bits a rank on a won owned-party match and on the tournament prize), 巡邏 and 塔 (+10 % crystals a rank on the patrol pod and on a tower floor's first clear), 熟客 (the day's first supplement costs 15 % less a rank), 補給帶 (a partner carries two supplements).
- With these the breeder and the trader lines reach their third tier. 18 of the 36 nodes are open; the rest and the 8 keystones stay shown as not open yet.
- Decided while wiring, inside the plan's own limits:
  - 自動化 slows the core clock instead of storing more seconds, so removing a cage never refunds more cores than were put in.
  - A supplement that has been through a battle stays on the partner until it is used up; only a whole one goes back to the bag.
  - 熟客 is one unit a day, whatever the quantity bought.
  - The tower pays no Bits, so 塔 raises its first-clear crystals only. Tickets and diamonds are not changed.
- Password, link and online battles read none of it. No native individual field, battle code or gachapon rate is changed.

Contracts: `docs/contracts/championship/TAMER_TALENTS_20261117.json` (`wiredT2`), `docs/contracts/championship/SUPPLEMENTS_20261118.json` (`rules.talentsT2`).

<!-- record-id: SUPPLEMENTS_S2_20261118 -->
## 2026-11-18 — Supplements S2: pre-battle supplements carried into a battle

Under the standing goal and `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan section 6).

`OWNER_APPROVED_ADAPTATION`, as designed:

- Four pre-battle supplements on the 補品 shelf: 力量錠, 鐵壁錠, 疾風錠 (600 Bits each: attack, defense or speed curve +1 step) and 同步飲 (1,000 Bits: Sync EXP +50 %).
- A partner carries one. Putting it on spends it from the bag; a second one swaps the first back; it can be taken off again. Each is one save.
- It changes only the battle copy, never past curve step 26, exactly as a Sync breakthrough does, and is taken back when the battle writes its result. It is used up by that settled battle, in the battle's own save.
- Only battles where Sync applies read it. Password, link and online battles neither read it nor use it up.
- 覺醒精華 and 共鳴香 are not sold yet: they go on the shelf when their effects are wired, the same rule as the talent tree.

Contract: `docs/contracts/championship/SUPPLEMENTS_20261118.json` (`rules.s2`).

<!-- record-id: SUPPLEMENTS_S1_20261118 -->
## 2026-11-18 — Supplements S1: a 補品 shelf in the bag, recovery and ranch supplements

Under the standing goal recorded in `LINE_FUSION_P2_FUSION_20261117` and the design `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117` (talent plan section 6).

`OWNER_APPROVED_ADAPTATION`, as designed:

- Four supplements are bought with Bits on a new 補品 tab of the bag (the original 118-row shop table is untouched): 元氣飲 150 fills HP and TP; 親密零食 400 adds 5 affection (at most 100); 成長粉 800 gives +15 % training growth for two real hours (a second one extends the first); 安眠香 300 stops night disturbance until the next 07:00.
- A recovery supplement writes only the partner's own current HP, TP and affection, inside their native range. One that would change nothing is refused and stays in the bag.
- Buying writes the wallet and the bag in one save; using writes the partner (or the ranch clock) and the bag in one save. A failed save changes nothing.
- Supplements are never a gachapon prize.
- Saved in `progression.tamerSupplies`; lock `SUPPLEMENTS_20261118.json` supersedes `SAVE_ID_20261108.json`.

Not in S1, to follow: the pre-battle supplements and the battle slot (S2), the higher grade, and the other ways to get supplements (stroll finds, journey rewards, the Breeder and Trader talents).

<!-- record-id: TAMER_TALENTS_T1_20261117 -->
## 2026-11-17 — Tamer talents T1: tamer level, points, the tree, and ten wired effects

Under the standing goal recorded in `LINE_FUSION_P2_FUSION_20261117` and the design `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117`.

`OWNER_APPROVED_ADAPTATION`, as designed (talent plan sections 3–4):

- The tamer has a level 1–50 (`round(40 × level^1.3)` EXP a level). T1 pays tamer EXP for a catch brought Home (20 × grade), a fusion (8 a fodder) and a settled owned-party battle (title/championship 60, free/arena 30, practice 5; a loss 40 %), in the same save as what earned it. Password, link and online battles pay none.
- Points are worked out, never stored: `(level − 1) + 2 × title rank + floor(registered species / 25)`. The save keeps where they were spent (`progression.tamerTalents`). The first respec is free, later ones cost 500 crystals.
- The tree is the decided one: four lines × three tiers × three nodes and two keystones a line; tiers open at 6 and 14 points in the line, a keystone at 22. Title matches and championships count only the first `6 + 3 × rank` commander points.
- **A node is offered only once its effect is wired.** T1 opens ten: 記憶擴充, 長息, 群聚嗅覺, 識貨 (hunter); 精心照料, 守夜, 同調融合, 同線親和 (breeder); 同步訓練 (commander); 結晶 (trader). The other 26 nodes and the eight keystones show as 「未開放」 and take no point, so a point is never spent on something that does nothing.
- 守夜 is read as "15 % a rank that a handled sleeper is not disturbed": the night disturbance itself is not a chance in the game.
- The tree opens in place on the tamer profile (「天賦」); the ROM layout is untouched.

Not in T1, to follow: the remaining nodes and keystones (T2/T3), the supplement-dependent ones (S1/S2), and the other tamer EXP sources (journey stars, tower first clears, daily care, the day's first hunt and battle). Contract: `docs/contracts/championship/TAMER_TALENTS_20261117.json`.

<!-- record-id: HUNT_HERDS_P3_20261117 -->
## 2026-11-17 — Fusion plan P3: Hunt herds, more partners of the species already out

Under the standing goal recorded in `LINE_FUSION_P2_FUSION_20261117` and the design `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117`.

`OWNER_APPROVED_ADAPTATION`, as designed (plan section 5):

- After the native encounter and the rare lure, the product adds `clamp(round(native count × 0.4), 2, 6)` partners, never past 20 in all. Only species already out natively are added: the one with the fewest partners first, a tie to the more common species of the table. A species only the lure called is not filled.
- Each added partner is a native individual built and placed the way the encounter builds its own, from the same continuing hunt RNG after every native draw. The native and lured actors are byte-identical with the herd on or off (tested).
- No species is added, so no extra atlas is decoded; the native generation already reaches 22–23 partners, where the herd adds none, so the worst case is unchanged. The instinct caps and radars are unchanged.
- The tutorial hunt, capture replays and `huntHerds: false` keep the native head count.

Contract: `docs/contracts/championship/LINE_FUSION_20261117.json` (`herds`). This closes fusion P1–P3; P4 (stat inheritance) belongs to the Breeder keystone in the talent plan.

<!-- record-id: LINE_FUSION_P2_FUSION_20261117 -->
## 2026-11-17 — Fusion plan P2: same-line fusion feeds Sync EXP, on the Hunt Result and on the partner list

The Owner set the standing goal for this product version: 「我授權你把本產品版本已定案的非動畫設計，依依賴關係持續分批實作、整合與驗證，不必每批詢問是否開始」, with character action animation left to Codex. This entry is the go-ahead for fusion P2 under `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117`.

`OWNER_APPROVED_ADAPTATION`, as designed (plan section 4):

- A catch on the memory card or a saved partner can be fused into a saved partner of its own line: the same species at ×1.0, a lower stage of the base's own line at ×0.6. Side branches and other lines are refused. The main partner (also the starter egg) is never fodder.
- One fodder pays `round(EXP the base needs at its level × 0.25 × grade × line) + floor(the fodder's own gathered Sync EXP × 0.5)`; grade S 1.6, A 1.25, B 1.0, C 0.8, no grade 1.0. At most five fodder at a time. Overflow past Lv.50 becomes crystals, as before.
- Hunt Result: 「融合」 beside 「放生」. The fusion is staged and written by the Home commit in the same save; a fused catch takes no roster slot and no ranch G.
- Partner list: 「融合」 opens a panel that ticks up to five same-line partners, shows `Lv.12 → Lv.14 · +5,612 EXP` and what a fodder loses, and writes in one save. A failed save changes nothing.
- Fusion writes `progression.syncLevels` only. The native individuals, the native release history and the Dex registration are untouched.

No dispatch, patrol-member or rental occupancy exists in the current code, so that part of the plan's fodder rule has nothing to check yet. Contract: `docs/contracts/championship/LINE_FUSION_20261117.json` (`fusion`). P3 (Hunt herds) follows.

<!-- record-id: LINE_FUSION_P1_GRADES_20261117 -->
## 2026-11-17 — Fusion plan P1: partner grades and the capture head start

The Owner handed over the shipping decisions: 「我可不可以交給你去判斷去處理呀？包括要不要推送然後推送完要不要繼續做下一批」. Claude decides whether a finished batch is committed, pushed, merged and published, and whether the next planned batch starts. This entry is the go-ahead for fusion P1 under `LINE_FUSION_TAMER_TALENTS_DESIGN_20261117`.

`OWNER_APPROVED_ADAPTATION`, as designed:

- Every wild partner rolls a hidden grade S/A/B/C (5 / 20 / 35 / 40 %) with six q values when the Hunt is entered. Product noise `instinctNoise(0x50..0x56, i, species, 058, 060, 064, 068, 06c, 018)`; the native RNG and the native individual are not touched. Elite and ancestral partners are never below A.
- The grade shows on the Hunt Result row once caught and on the partner list (資質). A partner with no grade record shows 「—」.
- On the Home commit, the six stats (058, 05c, 060, 064, 068, 06c) move to at most `lower + 40 % × q/100 × (upper − lower)`, in native units, never below the native roll and never above the individual's own upper bound. HP and TP fill to the new maximum. The elite +6 is added after it.
- The grade is saved beside the Sync record: `progression.syncLevels.partners[id].grade = { grade, q: [6] }`. Unknown shapes are dropped and the level is kept.

Contract: `docs/contracts/championship/LINE_FUSION_20261117.json`. P2 (fusion → Sync EXP) and P3 (Hunt herds) follow as their own batches.

<!-- record-id: SKILL_IMPRINT_SCROLL_20261117 -->
## 2026-11-17 — Skill imprint scrolls in the gachapon; engraved skills also play online

The Owner asked for 「技能拓印卷」: copy partner A's skill onto a scroll and give it to partner B, placed in the gachapon, with the art requested from Codex through the CLI. The Owner directed 「規劃好後，如果你自我審查沒有問題，就可以開始實作」. After the first build the Owner added 「拓印技能，未來上線也要有效啊，線上對戰，不然人家要幹嘛轉蛋轉那個」.

`OWNER_APPROVED_ADAPTATION`, implemented locally:

- Only the thirty shared special skills (move records 1–30) are copied. They live in the two special-skill words `12c` and `130`, which the battle appends to the species' moves and files into the AI buckets (VERIFIED_BINARY). Species moves never move. Imprinting never changes partner A.
- The standard scroll (SR) holds 13 basic skills; the holo scroll (SSR) holds all thirty. Premium machine: 12 % of the SR and SSR main band after automation and the jackpot (about 2.57 % and 0.92 % a pull). Bits machine: one more top-tier slot (1 %). The published rate lines changed with it.
- Online: link and room battles already carry all 108 individual words. Password codes, which online defence teams also use, carry an engraved slot only. The gachapon state records which slot of which partner a scroll engraved (`engraved`). Only a slot still holding that skill travels, as `skills` in a `CM26-PASSWORD-2.` member. Every other slot is rebuilt from species and personality as in the original, and teams without an engraved slot keep the original short code byte for byte.
- Art: four `ORIGINAL_GENERATED` icons in `assets/production/items/skill-scrolls-r1/` (Codex `gpt-6.1-sol`, refs = the project's own item icons). `humanApproved: false`.

Plan: `docs/planning/SKILL_IMPRINT_SCROLL_PLAN_2026-11-17_ZH_TW.md`. Commit, push and publication are not authorized by this entry.

<!-- record-id: LINE_FUSION_TAMER_TALENTS_DESIGN_20261117 -->
## 2026-11-17 — Design decided: same-line fusion, individual grades, Hunt herds, tamer talent tree and partner supplements

The Owner asked whether a same-line fusion could raise a partner's experience and level, with more wild partners in the Hunt to encourage catching for fusion and per-catch stats that differ within a range (「你覺得我能不能在遊戲中加入同一支融合然後可以提升經驗跟等級的機制」), and chose 「先寫規格」. The Owner then asked for a tamer talent tree: how talent points are earned, talents that form builds, and supplements kept in the bag for partners. After reading both plans the Owner directed 「照建議定案」. Two talent questions had no written recommendation (talents in title matches, supplements in the gachapon); they were decided the conservative way below.

Decided as `OWNER_APPROVED_ADAPTATION` design. The ROM tables, the native individual roll, save words and the battle core stay unchanged:

- **Fusion** feeds Sync EXP only (`grantSyncExp`). Fodder of the same species counts ×1.0; a lower stage of the base's own line counts ×0.6; side branches are refused. Each fodder pays 25 % of the base's current level requirement × its grade multiplier (S 1.6, A 1.25, B 1.0, C 0.8). Fusion never writes the native release history.
- **Grades** S/A/B/C (5 / 20 / 35 / 40 %) come from product noise, never the native RNG, and are revealed at Hunt Result. The capture head start is at most 40 % of each stat's native growth room and stops at the native upper bound. Partners without a grade show 「—」.
- **Hunt herds** add +40 % (2–6) copies of species already present, at most 20 actors and never a new species. Tutorial, capture replay and parity paths stay native.
- **Stat inheritance** (fusion plan P4) is unlocked only by the Breeder keystone 「傳承」.
- **Tamer talents**: points = (tamer level − 1) + 2 × rank + floor(registered species / 25), about 76 in all. Four lines (Hunter, Breeder, Commander, Trader) cost 124 points. The first respec is free; later ones cost 500 crystals.
- **Battle talents** apply in auto battles and the Data Arena. Title matches and championships count only the first 6 + 3 × rank Commander points. Password, link and online battles ignore talents and supplements.
- **Supplements** come in recovery, pre-battle and ranch kinds. Pre-battle supplements modify the battle copy the way Sync Level does. Supplements cannot be used during battle and are not added to gachapon prize pools. Talents never change gacha rates, diamond prices or diamond and ticket rewards.

Plans: `docs/planning/LINE_FUSION_AND_HUNT_HERDS_PLAN_2026-11-17_ZH_TW.md` and `docs/planning/TAMER_TALENT_TREE_AND_SUPPLEMENTS_PLAN_2026-11-17_ZH_TW.md`.

Scope: design decisions only. This does not authorize implementation, commit, push or publication. Each batch (fusion P1–P3, talents T1–T3, supplements S1–S2) needs its own go-ahead.

<!-- record-id: IPHONE_WEB_APP_BATTLE_CRASH_AND_AUTORESUME_20261114 -->
## 2026-11-14 — Whole-game iPhone Web App audit: Battle / Data Arena memory leaks, pooled 3D VFX texture deduplication, and silent reload auto-resume

The Owner requested a whole-game audit and iPhone Web App optimization for frequent mid-battle reloads that jump back to the game's home screen: 「你有辦法盤查整個遊戲嗎？然後針對遊戲做出iPhone的Web app的優化，因為我現在常常玩啊，在對戰啊，會閃退跳回到遊戲首頁」.

Engineering repair only; no gameplay value, save schema, RNG, clock or artwork change:

- **Pooled 3D VFX `THREE.Source` / `ImageBitmap` deduplication and disposal (`licensedVfxRuntimeBundle.js`):**
  - `createBattleVfxThreeOverlay` loads 16 pooled instances across 5 impact families (`80` `.glb` loads per battle). Previously, each slot decoded its own `ImageBitmap` and uploaded a separate WebGL texture, and `disposeObject` called `texture.dispose()` without closing the underlying `ImageBitmap`. `createLicensedVfxRuntime` now shares the canonical `THREE.Texture.source` across pooled instances of the same `.glb` model, immediately `.close()`s redundant `ImageBitmap`s before GPU warmup, and reference-counts shared `THREE.Source`s so the underlying `ImageBitmap` is closed when the last channel unloads.
- **Scoped `ImageBitmap` release across Battle and Data Arena (`main.js`, `battleEffectArt.js`, `dataArenaScreen.js`, `pixiCharacterRuntimeBundle.js`):**
  - `loadOptionalBattleFieldArt`, `loadOptionalOriginalVfxReview`, `loadRegisteredBattleEffectArt`, `loadDataArenaEnvironment` and `loadDataArenaInteractionArt` now load through `createPixiAssetScope` so arena backgrounds, water/cloud/canopy ambient layers, shared 2048×2048 VFX atlases and Data Arena maps close their decoded `ImageBitmap`s on disposal. `pixiCharacterRuntimeBundle.js` records `pageSource` in `decodedSources` for non-streamed character sprite sheets as well.
- **2D `<canvas>` and GPU texture cleanup (`elementVfxLayer.js`, `battleFxLayer.js`, `moveVfxSetPieces.js`, `createBattleSelectThreePresentation.js`, `actionPortrait.js`, `vs5Screens.js`):**
  - Disposes `bakedMarks` and `hyperSheet` textures and zeroes temporary/retired `<canvas>` backing stores (`width = height = 0`) on exit; automatically sweeps and disposes disconnected DOM `actionPortrait` instances.
- **Preventing reloads from jumping back to `#cm-title` (`ChampionshipPersistentSavePort.js`, `webAppInstall.js`, `main.js`):**
  - Extends `CHAMPIONSHIP_SESSION_CHECKPOINT_TTL_MS` from 3 minutes (`180_000`) to 30 minutes (`1_800_000`) and adds a 30-second active-session checkpoint heartbeat while `titleScreen.hidden` is true so multi-round cups, Data Arena campaigns and long battles never outlive the checkpoint TTL.
  - Extends silent reload `AUTO_RESUME` via `isMobileOrInstalledWebApp` to cover both installed Home Screen Web Apps and iPhone / iPad Safari (`iPhone|iPad|iPod` or `MacIntel` with `maxTouchPoints > 1`), hiding `#cm-title` and skipping title-screen hero-art/film startup when auto-resuming.

<!-- record-id: VISUAL_LINEAGE_EVOLUTION_ROUTES_20261114 -->
## 2026-11-14 — Visual lineage audit across all character evolution and awakening routes

The Owner asked for an inventory of character evolution routes and rules, shared a screenshot of `AW52 星爆豬王` (which showed only `MA65 隕甲豬 → AW52 星爆豬王 · 一段覺醒`), and requested a visual inspection of every character so that visually similar characters share coherent, Digimon-like evolution and awakening routes (「用視覺檢查每一隻角色，然後在那種長得相似的，讓他們有類似像數碼寶貝的進化的那種關係就是請確保他們的進化路線都有正確可以進化的樣子」). The Owner then delegated the decisions, implementation, self-review and publication: 「我可以交給你去處理嗎？讓你來決斷。做好後跟我回報，自我審查沒有問題後，就請你幫我推送發佈到正式站。」

`OWNER_APPROVED_ADAPTATION` over `STAGE_REDESIGN_BURST_20261102` and `OWNER_APPROVED_PROVISIONAL_ORIGINAL_DATA_20261029`:

- **Original characters (`product-species-originals.r1.json`, `PROPOSAL.v1.json`, `databaseIllustrations.js`):**
  - `AW52 星爆豬王 (#233)` gains two Tier-2 Ultimate (`究極體`) branches (`UL20 番長獅 (#199)` and `UL33 蹦迪猿 (#211)`).
  - `MA65 隕甲豬 (#232)` gains armored beast `AW21 三角犀 (#152)` before its fallback `AW37 長毛象 (#165)`.
  - `databaseIllustrationLinks` walks the connected original-species lineage so an art-only original displays its complete multi-stage planned chain in the encyclopedia (`B205 摔跤絨 → GR39 星塵豬 → MA65 隕甲豬 → AW52 星爆豬王 → UL20 番長獅 / UL33 蹦迪猿`, and `B112 毛草球 → B215 閃電崽 → GR41 迅雷貓狼 → MA69 雷霆戰狼 → AW53 雷刃狼王 → UL40 天雷霸狼`).
- **Ranch natural growth (`product-growth-adaptations.r1.json`):**
  - Appends 16 visual-lineage branches across `幼年期 I → 幼年期 II → 成長期 → 成熟期`, including `B207 呼嚕喵 (#25) → GR41 迅雷貓狼 (#239)` so `GR41 迅雷貓狼 → MA69 雷霆戰狼` is reachable from an egg while `B215 閃電崽 (#238)` awaits motion art, plus matching branches for aquatic buds/pups (`B106 → B210 → GR05`), fire dino pups (`B212 → GR01 / GR12`), wolves (`GR06 / GR19 → MA15 / MA16 / MA20`), horned/crested dinos (`GR23 → MA21`, `GR24 → MA08`), ice/beast/plant/rabbit/lion families (`GR29 → MA01`, `GR35 → MA46`, `GR36 → MA05`, `GR18 → MA50`, `GR37 → MA14`). Native branch slots and saved branch history remain untouched.
- **Burst / Awakening evolution (`scripts/build-product-burst-evolution.mjs`, `product-burst-evolution.r1.json`, `product-hunt-overlay.r1.json`):**
  - Seeds visual-lineage Tier-1 (`覺醒體`) and Tier-2 (`究極體`) pairings before greedy fan-in fill so all 64 native `成熟期` and 5 playable original `成熟期` awaken into visually coherent forms, every `覺醒體` (51) and `究極體` (37) remains reachable within the fan-in cap, and zero `成熟期` lack a Tier-2 `究極體` (`basesWithoutTier2: []`).
- **Publication:** authorizes committing the scoped files, updating their hashes in `WEB_BUILD_INPUTS.v1.json` and `PUBLIC_RUNTIME_ALLOWLIST.v1.json`, merging and pushing to `main` after `npm run test:ci`, `npm run build:playtest` and `npm run validate:playtest` pass.

<!-- record-id: IOS_HUNT_ENTRY_RELOAD_20261112 -->
## 2026-11-12 — iPhone home-screen app reloads on entering 戴納草原: decoded map frames freed after upload, Hunt entry steps in the diagnostics

Owner report (2026-11-12, iPhone 15 Pro Max, home-screen app, with the downloaded diagnostics file): 「我剛剛要從遊戲進入狩獵地圖，結果馬上跳回首頁出錯」; then 「他就直接閃白，然後跳回主頁以後又跳回到狩獵地圖，出發前在選道具那邊」 on 戴納草原. Delegation: 「我可以交給你去做判斷跟修嗎？」. Publication: 「好啊，合併都發佈做完自我審查沒問題就發」 (PR #241 only).

Engineering repair and diagnostics only. No gameplay value, save field, reward, clock, RNG, art or map picture change.

- Reading of the export: the old document ends with no `PAGE_HIDE` and the next one boots as `back_forward` with no `wasDiscarded` field (WebKit), so iOS ended the page; no script error was recorded for the Hunt. The three `ERROR / OTHER` rows before it are on the battle selection and their messages are not kept.
- Measured on the published build (390x844, DPR 3): the hm01 day field kept three decoded 2880 x 2880 bitmaps (102 MB) beside their uploaded textures for the whole hunt; other maps keep 8-21 MB. `externalMapAssets.mjs` now closes each bitmap once `createHuntThreeMap.mjs` proves its texture is uploaded (102 MB -> 8 MB; WebGL bytes and the picture unchanged).
- Battles were checked and left alone: two Free Battles leave about 4 MB of small cached canvases each, no large leak.
- Diagnostics: a Hunt entry records `engine / partners / arena / scene / ready`; each document's last `SCREEN` survives the next `BOOT`; the home-screen auto-resume writes `AUTO_RESUME` with its target screen.
- Open: no iPhone was available to the agent. On an 8 GB device total memory alone is a weak explanation, so the Owner's retest decides; if it recurs, the new Hunt rows show the step reached. A single-channel coverage mask (16-25 MB less GPU memory) was not done because it cannot be checked on WebKit here.

<!-- record-id: UI_THREE_LAYOUT_SETS_20261111 -->
## 2026-11-11 — Three layout sets (phone upright, phone sideways, desktop): full-game page audit, desktop interface zoom, reading size and quality settings audit

Owner brief (2026-11-11): 「請你盤點這個遊戲的所有頁面，還有盤點在電腦版，手機直立，手機橫式的所有UI配置看有沒有互相擋住或者是擺放不OK，幫我全遊戲、全系統檢查，然後做UI的配置優化H U D的配置優化調整成適當的位置跟大小，因為目前是網頁遊戲，但是可以用網頁遊戲App化，在手機跟電腦遊玩，所以要有三套的UI跟Hud 的配置。請調整成符合商業遊戲的水準跟品質。我不介入，就讓你自己去做，都請你自行去判定跟規劃還有調整」. Added the same day: 「可以的話也可以幫我研究一下字體字型幫我找個比較適合的字體字型，然後設定中的配置是否都有正確實裝，字型的大小會不會造成頁面跑掉啊？高畫質低畫質省電那些設定的內容是不是也都可以使用是否有差別啊就是幫我全系統全遊戲都檢查」.

OWNER_APPROVED_ADAPTATION, layout, sizing and display-preference wiring only. No gameplay value, save field, reward, clock, RNG or art change. Report: `docs/reports/ui-three-layouts-2026-11-11/REPORT_ZH_TW.md`.

- Three named sets (`layoutSetFor` in `app/portraitFrame.js`, published as `<html data-layout-set>`): `upright`, `sideways` (wider than tall and at most 520px high) and `desktop` (from 1024x600).
- Desktop interface zoom: the desktop set is drawn for 1366x768; a larger desktop window shows that layout zoomed in steps of 0.05 up to 2 (`desktopUiZoom`, CSS `zoom` on `<html>`, `data-ui-zoom`). Touch devices never zoom. Canvases back each page pixel with the device ratio times the zoom, viewport units in the game's sheets go through `--cm-vw` / `--cm-dvh` (`scripts/qa/apply-viewport-units.mjs`), and pointer math in the facility editor, the Data Arena and the story hall divides by the on-screen scale.
- Title: the first pass left the title, logo, main menu and opening as main shipped them (Owner 2026-10-27) and reported three observations. Shown them, the Owner said 「第二個問題要一起調整」, so the title's landscape entry takes exactly these three fixes: on a large desktop window the logo, keys and strolling partners grow by the scale the game will have (`--cm-title-scale`; the picture itself is not zoomed); held sideways 繼續遊戲 and 開始新遊戲 stand side by side (the second ended on the last pixel row); the landscape entry starts at 640px wide (was 720), so a 667x375 phone no longer falls back to the upright poster. The logo art, the picture and the opening are untouched.
- Page fixes live in `app/ui/layoutSets.css`, loaded last: battle selection in all three sets (the sponsor contract no longer displaces the mode prism), Cyber Gachapon and furnace sideways, the facility editor's selection panel, the partner list's element row, Data Arena lobby and relay keys, badge detail, backpack, schedule, help contrast, battle result on 375px phones, page footers sideways.
- Shown the before / after sheets, the Owner pointed at the sideways back row: 「像你看我圈起來，那兩塊就又大又厚，然後佔了很多空間」. Sideways the row now has no height and no band: the page's keys float together in the lower right corner, and the page runs to the bottom edge.
- Reading size (設定 → 文字大小): 672 literal pixel font sizes in 23 sheets now follow `--text-scale`; live HUD sheets follow `--text-scale-hud` (half the step). At 100% every computed value is unchanged.
- Quality: the 3D ranch re-rates its pixel ratio and shadows on the next frame after the tier changes (it needed a re-entry). Antialiasing still applies at the next launch, as the settings page says.
- Font: asked which face, the Owner chose the recommended one: 「好啊，換成你說的那個字體，字體我當然是希望用比較特別有設計感的字」. The interface font is 源泉圓體 GenSenRounded2 TW v2.100 (SIL OFL 1.1, licence shipped beside the files), cut down to the 3,344 characters the game's own text uses, in two weights (Bold for text, Heavy for keys and titles; 1.4 MB together), family name "Cyber Partner Rounded", `font-display: swap`. Characters outside the subset (typed names, Thai, Vietnamese accents) fall back to the system faces. `scripts/build-ui-font-subset.py` rebuilds it; the 60 MB source is not in the repository.
- Themes: 「我現在這麼多主題可不可以幫我縮減？留下街機，跟一套適合電子生命比較深色的，還有一套比較清新爽朗的你可以在自動幫我做另一種主題也可以」. Seven choices become three: 街機拍檔 (default), 電子生命 (`cyber`, a dark net space with mint LCD panels and neon keys) and 晴空清新 (`breeze`, sky to sea behind white panels, navy ink). The two new ones are palettes of the arcade interface (`<html data-theme="arcade" data-theme-tone>`), so every layout rule applies to all three. A choice saved earlier moves to the nearest: 深色夜景 / 復古藍金 → 電子生命; 晴空競技 / 藍白清爽 / 經典暖黃 → 晴空清新; 跟隨系統 → 街機拍檔. The older palettes stay in the sheets only for the pieces that name them (the title panel).
- Second review round, three layout points the Owner circled: the partner list's element block upright (the chart key now ends the heading line instead of taking a line of its own), the shop's category row sideways (four equal keys, no sideways scrolling, so nothing is clipped), the facility editor's title underline (hidden under the title's own drop shadow).
- The audit runner gained a sixth slice (title menu, partner list, schedule, help, badges, settings, backpack, Journey, championship, end of day) and `scripts/qa/settings-audit.cjs`.

Merge and publication: authorized by the Owner on 2026-11-11 after the review rounds, 「要合併發佈，並且要到正式站」. Story parts four and five are not part of this (HELD entry below).

<!-- record-id: STORY_VN_PARTS_FOUR_FIVE_HELD_20261111 -->
## 2026-11-11 — Story parts four and five are held back until both are done

The Owner: 「第四部跟第五部做完以後先不要上線」. Part four had already gone live through #231 (dd170550) before this was said. Asked whether to take it down, the Owner chose to take it down. #231 is reverted on main. Part four stays complete on `feat/story-vn-part4-20261111`. Part five is built on top of it and neither ships until the Owner says so; re-releasing means reverting this revert together with part five. Parts one to three stay live.

<!-- record-id: STORY_VN_PART_THREE_20261111 -->
## 2026-11-11 — Story part three 「愛醬的報名表」: a walkable reception hall, exploration, requests that open chapters, and story sounds

After part two and the Ai-chan hosting shipped, the Owner asked for the next step and handed all of it over, plot included: 「都交給你我不介入，請你依照故事劇情還有數碼寶貝月光來幫我做」. The proposed next steps were all taken on: part three, walking on a map to trigger scenes (the Owner's own idea from the part-two round), a bond that counts, and sound.

OWNER_APPROVED_ADAPTATION, presentation, story content and story structure. No new save field. No battle rule, RNG, clock or reward-amount change.

- Moonlight (the research-only design briefs of 2026-10-29) informed structure only. Each place is one composed picture, with the walkable area as data and the people, clues and exits as a list. Story chapters open after a number of side jobs. A hub counter hands out the work. No text, names, art, maps or layouts were taken from it.
- Plot (original): the reception moves into the new Tamer Union hall. A request with no sender, signed "AI-00", leads through an abandoned channel street, the old records and the Echo Forest to Ai-chan's origin. She was put together from the "welcome back" of a partner whose tamer never came back. The Recycler, a spiral remnant, gathers unheard echoes for scrap. Ai-chan goes alone to the forgotten ranch she came from, and the partner and friends follow her there. She signs an entry form with her own name.
- Exploration (`presentation/story/storyVnField.js`): the partner walks a painted plate where the player taps (DOM and Web Animations, no frame loop), and the camera pans on phones. Tapping a person, a glinting clue or an exit walks there and plays that spot's beats. Goals show in the prompt bar with counts. New beats: `explore` (spots with requires / after / end) and `board`.
- Part three (`data/storyVnPartThree.js`): six chapters (14–19), six requests, and the hub `vn3-hub`. On the chart it is one node in place of the reserved "beyond" coordinate. Ai-chan's counter opens the request board; a picked chapter plays, then the player is back in the hall. Chapters 15–19 need 1, 2, 3, 4 and 5 cleared requests. Ledger keys are `story:vn3:c*` and `story:vn3:s*`, and every chapter and request pays one ticket.
- Four new hand-painted scenes (reception hall, old channel street, Echo Forest, origin ranch), with the opening art as the style reference, in `vn-backgrounds-v3` with living loops.
- Bond: the clear card shows the running bond total, which is the number of main chapters cleared, because every main chapter ends with a bond moment. Nothing new is saved.
- Story sounds (`presentation/story/storyVnAudio.js`) are synthesized by the ceremony synth through the sfx bus: talk, clue, step, choice, bond, warning, clear.
- Fix: `claimGachaReward` now saves a key recorded for the first time even when it pays no ticket. At the ticket cap, a story chapter's clear was not saved before this fix.

<!-- record-id: STORY_VN_HOSTED_HANDPAINTED_20261111 -->
## 2026-11-11 — Ai-chan hosts the story, a bond moment every chapter, and the scenes redrawn in a Japanese hand-painted style

After playing part two the Owner wrote: 「我也沒有感覺到有什麼吸引人的，我都是點過點過點過我都沒有認真在看故事」, 「我之前還有做了一個導覽員叫做愛醬，愛醬也都沒有出現在故事中，牠才是接待員，你可以找一下訓練任務那邊」, 「我的風格想要那種日系手繪風格」 and 「接下來就交給你去處理了，我不介入」.

OWNER_APPROVED_ADAPTATION, presentation and story content. No new save field, no reward, battle, RNG or clock change.

- Ai-chan replaces NAVI as the story's guide and speaks in the form the player chose for her (preference `guideAppearance`, cat or catgirl). Ten drawn expressions (happy, shock, sad, serious, talk, per form) are made from her own approved portraits.
- Every main chapter (2–13) is hosted: Ai-chan opens with a "last time" recap once the first scene is up and closes with a "next time" teaser. Side stories stay unhosted. The copy is in five locales.
- A bond moment before each teaser: the player answers the partner (pat its head / high five / cheer together), the partner reacts by name, a "Bond ♥ +1" toast shows, and the clear card records it. Nothing is saved; it is a scene beat.
- The chart's cast chips show Ai-chan's face. The speaker's bust breathes between lines (reduced motion off).
- All fifteen scenes are redrawn in a Japanese hand-painted anime style, with the approved opening art as the style reference and each v2 plate as the layout reference (`assets/production/story/vn-backgrounds-v3`). They are re-rendered as living loops (same DepthFlow / Depth Anything V2 Small pipeline). v2 is retired. Two tap targets moved to the new art: the vault's lock rings and the throne room's right-hand stands.
- Size gate: the test build that keeps the character art (ci.yml and the browser jobs, never uploaded) reached 1,001.9 MB and failed `PUBLIC_PAGES_SITE_SIZE`; the deploy build is ~385 MB. Main fixed the same gate in #224 (`deployedPagesRows`), which this batch takes as is.

<!-- record-id: STORY_VN_PART_TWO_20261111 -->
## 2026-11-11 — Story part two 「螺旋之冠」 (chapters 8–13), a phone layout that stands the bust on the dialogue box, and one ticket per chapter

After part one shipped (#219), the Owner asked to make the next part: 「我是指把故事模式，接下來的做好」, and chose the direction 錦標賽晉級篇 (regional cup, a new rival Subaru, Rin back as a rival, the sponsor Victor harvesting cheers so the Spiral Void Lord can crown a "perfect champion"). From an iPhone the Owner then reported: 「這種直立式的除了角色都擋在一起，然後地圖整個都擋在一起，角色也沒有因為半身而出現在對話框上整個配置都亂掉了」 and 「每一關的獎勵都太多可能一關就給個10鑽石吧，如果是轉蛋卷就一張」, and is considering a map you walk on that triggers scenes later (not built now).

OWNER_APPROVED_ADAPTATION, presentation, story content and story rewards.

- Part two (`data/storyVnPartTwo.js`): six chapters and two side stories (the lost little star on the train; Rin's night practice) on the chart as chapters 8–13. They open after chapter 7. Progress uses `story:vn2:*`. New cast: Subaru (153, preset 530), Victor (200, 568), the puppet troupe (201, 563), Axle (157, 551), the announcer Charlotte (205), Twinkle (99), the Spiral Crown (211, 574). Every story battle is a native free-battle preset whose partner the story shows. Five-locale copy now holds 390 keys.
- Six new living scenes: train, sky arena city, players' lounge, undercroft, regional arena at night, spiral throne. 19 new drawn expressions for the new cast, made from their own Database art.
- Phones upright: the scene is a cinema window in the top half. The speaker's bust stands on the dialogue box below it, over a blurred copy of the scene, and never covers the actors. The box is shorter. A bust always reaches down behind the box, so a cropped expression shows no cut. Only the speaker's bust shows; an entrance animation no longer holds an idle bust visible.
- Chart: it scrolls with a fixed band per coordinate, so labels no longer pile up. Contour rings are hidden on the tall canvas, and a cast list longer than four shows "+N".
- Rewards: every story chapter's first clear pays one gacha ticket (the rift chapters too, which paid 3–5). The story diamond reward is 10 (`DIAMOND_REWARDS.storyChapter`, was 300).

<!-- record-id: STORY_VN_PART_ONE_20261111 -->
## 2026-11-11 — The story mode becomes a half-body story theater; part one 「未被聽見的回聲」 plays as chapters 2–7

The Owner asked for an inventory of the story mode and handed it over: 「交給你自己處理，幫我把故事模式給做好，可以用附圖的這種半身的講故事的模式，然後有很多角色資料夾的動作或表情高清圖可以選用，但是還是要用網頁遊戲適合的圖檔跟格式」, then 「故事模式就交給你去製作我不介入，除非你有需要可能故事走向啊，那些可以問我」 and 「可能要找一下之前做故事模式的那個任務」. The reference screenshot (another game) was used for layout only: a painted side-view scene, small characters on its ground, one large bust, a name-plate tab over a framed dialogue box, Skip/Esc in the corner.

OWNER_APPROVED_ADAPTATION, presentation and story content. No new save field, no battle rule, RNG or clock change.

- Content: the original six-chapter script first written 2026-10-29 (feat/story-unheard-echoes-20261029, never merged) and its two chapter-two side stories (uncommitted in that worktree's archive) are restaged in `data/storyVnCampaign.js`, with a few new lines (NAVI as the guide, the "tamers appear through their partners" rule). The Digimon Story Moonlight ROM (`moonlight-japan.zip`, the same archive unpacked research-only on 2026-10-29) informed structure and pacing only; no text, names, art or layout from it.
- Entry: the existing rift observation chart. Its reserved chapters 2–4 become chapters 2–7 of part one plus two side stories hanging off chapter 3; they open in order once the rift chapter 1 was watched. Progress is the once-only reward ledger (`story:vn1:c1…c6`, `s1`, `s2`); first clears pay 6/6/7/7/8/12 and 3/3 gacha tickets.
- Theater (`presentation/story/storyVnStage.js`, `storyVnTheater.js`, `storyVnDirector.js`, `app/ui/storyVn.css`): DOM only, no canvas or second ticker. Busts are each partner's Database hero art (232 species, ~864 px WebP), head-framed by the cut-in calibration and mirrored toward the screen; only the speaker's bust shows; moods move and light the bust. Partners on the ground play their own motion cells (idle, walk, attack, hit, cheer). Tamers speak through their partners' figures with a "partner · species" caption.
- Battles: chapters 2, 6 and 7 fight the game's own auto battle (free battle against native presets 491, 515, 542; no fee, no purse) and resume on the win or loss branch; a battle that cannot start carries on.
- Art: nine original scene plates, text-only image generation. ART_PRODUCTION_INDEX record `art:story:vn-backgrounds:original:v2`; not shipping-ready until Owner review.
- Owner follow-up the same day: the story mode must be commercial quality and appeal broadly; the busts lacked 「很多表情的變化或者是動作」 (「要叫Codex幫你生成嗎？」); the backgrounds should be 「會稍微有一點動作的那種動態的漫畫的感覺而不是一張不會動的圖」. The Moonlight ROM is the story reference; Blender and Codex are available for art. Answer built:
  - Living scenes (`assets/production/story/vn-backgrounds-v2/`): each plate is a seamless 8 s 2.5D parallax loop (DepthFlow with Depth Anything V2 Small, the commercial-safe size; focus plane on the ground band so footing never slides; 960 × 640, 15 fps H.264) over a still taken from its own first frame. Per-scene ambient motes (leaves, confetti, dust, fireflies, data squares, petals, sparks, shards). The still alone under reduced motion and the saver tier. The nine scenes come to 2.1 MB.
  - Drawn expressions (`assets/production/story/vn-expressions-v1/`, `data/storyVnExpressions.js`): the recurring partners get happy / angry / sad / shock / serious variants, generated by Codex from each partner's own Database hero art as the only image input. The head square is carried over by silhouette matching. A line's mood swaps the face with a cross-fade. The player's partner (any of 232 species) keeps its Database art with procedural mood motion and stage actions. Variants are cropped to the visible upper body at 600 px (about 52 KB each).
  - Motion-comic accents: speed lines on shock, an impact burst on anger, and a short camera push-in on both.
  - Size: the story media adds about 4.3 MB. The deployed main site (built with `--external-characters`, as the Pages workflow does) is about 383 MB of GitHub Pages' 1,000 MB, because character art is served from the separate asset host.

Verified by `tests/championship-story-vn-cases.mjs`, the updated chart cases, the locale gate, and a QA save on an isolated port (8943) at 1366 × 768, 390 × 844 and 844 × 390, including a real lost battle that resumed on the losing branch and paid the first-clear reward.

Publication: the Owner said 「講完這句，其他的就交給你去處理了，我就不介入了」 (2026-11-11), handing the rest of this batch over, merge and publication included. This authorizes this batch only.

<!-- record-id: HUNT_ROPE_TIERS_20261111 -->
## 2026-11-11 — The rope and wire you equipped are the ones you see: family colour, tier detail

Asked whether ropes and wires should look different by family and tier, the agent recommended family by colour and tier by a quiet detail (a higher tier looks sturdier, not flashier); the Owner answered 「都做好一起發佈」.

OWNER_APPROVED_ADAPTATION, presentation only (`huntRopeVfx.js`, `huntWireVfx.js`); hunt rules unchanged. The controls publish the equipped rope's `ropeItemIndex`.
- Ropes (native items 0–11): the braid takes the shop icon's colour per family — 基礎 blue, 強化 green, 高階 gold, 頂級 red — with the drawing glow, cinch and bind burst in that colour. α is a plain braid; β adds a silver tracer strand and a silver knot; γ has a gold knot, a slow light running along the rope and a glint round the coil. Pull tension stays on the outer glow (cyan slack, amber pull, red strong).
- Wires (native items 0–5): the kind colours stay (cyan 阻擋, violet 磁力, yellow 電擊). β runs as a twin cable with a second lamp on each post and a stronger effect (six field rings instead of four, a third bolt, twice the hit sparks).

<!-- record-id: HUNT_WIRE_VFX_20261111 -->
## 2026-11-11 — Hunt wires look like gear: pixel steel cable, one look per wire kind, hit feedback

After the rope, the Owner said the hunt-tool wires were the same cheap line: 「包含狩獵道具這些鋼索，拉出來的線也就是一個很便宜的線的感覺一點都沒有那種特效感」.

OWNER_APPROVED_ADAPTATION, presentation only (`presentation/vs2/huntWireVfx.js`), in the rope's HD-pixel language: an 8×8 twisted steel texture bent with Pixi `MeshRope` (nearest filtering), an additive glow under it, square pixel posts and sparks.
- 標準鋼索 (BLOCK, items 0–1): cool cyan steel; a partner that meets it makes it hum and throw sparks.
- 磁力鋼索 (BIND, items 2–3): violet field rings run along the cable with orbiting motes; a held partner sends out pulse rings.
- 電擊鋼索 (DAMAGE, items 4–5): crackling pixel lightning along the cable; a partner that meets it is struck by a bolt.
- Dragging: a holographic dashed line in the kind's colour, red while too short. Placing: the cable shoots out from its first post. Last 2 s: it flickers. Removed: it fades.
- The wire rules (`nativeHuntWire.js`) are unchanged; it only publishes `slot`, `remaining` and a 14-tick `hit`/`hitPoint` for display. Reduced motion keeps the kinds readable without bolts, hum or sparks. The old bare line is removed.

<!-- record-id: HUNT_ROPE_VFX_20261111 -->
## 2026-11-11 — The hunt rope looks like a rope: braided pixel cord, cinch, coil, tension and snap

The Owner asked for commercial-quality lasso and pull effects: 「現在就好像一個很便宜的線」.

OWNER_APPROVED_ADAPTATION, presentation only (`presentation/vs2/huntRopeVfx.js`); it reads the published tool state and never writes the hunt. One HD-pixel look: an 8×8 two-strand braid bent along the path with Pixi `MeshRope` (nearest filtering), an additive glow rope under it, square pixel sparks.
- Drawing: the rope follows the finger with a bright head and shed sparks; the start point pulses once the head comes back round. The drawn path is published for display only (`lassoPath` from the finger trail, `closure.trail`); binding is unchanged (HUNT_ROPE_ORIGINAL_20261111).
- Release: the drawn loop pulls tight toward its centre in gold; a hit bursts (shock ring, flash, shards) on every partner it bound, a miss lets the loop drop grey and puff.
- Bound: a glowing rope coil with a knot at the partner's feet.
- Pull: the tether sags and glows cyan when slack, nearly straight in amber under pull, taut red and humming under a strong pull; below 30 % durability it flickers and frays.
- Snap: the rope breaks at the middle, both halves whip back, sparks burst (`snap` event from the controls).
- Reduced motion keeps every state readable without hum, jitter or sparks. The old line-and-star drawing is removed.

<!-- record-id: HUNT_ROPE_ORIGINAL_20261111 -->
## 2026-11-11 — Hunt rope back to the original: loop read on release, a touch on the partner to pull, no rope role bonuses

The Owner felt the lasso-and-pull play had drifted (「這個好像有點跑掉了」) and first asked for one partner per loop. The evidence was checked before changing anything:

- OVL0 `0x021148CC` (research-only `DISASM_capture_handlers.txt` lines 194–301): after the shape test it queries a ±48 px box round the loop's centre (`0x02066538`) and loops over **every** hit (`0x021149A0..0x02114A04`), sending each the bind event `0x23`. The query keeps native slot order and appends only a partner lower on screen than the last, so one loop can bind more than one partner but not necessarily all of them.
- The shape is read when the finger lifts (`02114718`, predicate `02114388`: at least 6 samples, four extremes in order, width over 25 px, width about equal to or twice the height within 15 px).
- The pull (`02114F54`, CPU-replayed over 198 updates, unchanged): under 40 px slack (no damage, +10 durability), 40–80 px ×1, 80 px or more ×2 with the partner dragged toward the finger, over 160 px the rope breaks; damage is max HP over the rope coefficient, no capture roll. In the original the pull starts by touching the bound partner.

Told that one-per-loop is not original, the Owner chose 照原作 and asked to restore the loop reading, the touch-to-pull and the rope roles: 「圈的判定方式, 要按在怪身上才能拉, 四種繩子的特殊加成」.

OWNER_APPROVED_ADAPTATION reversal (back toward ROM behaviour):
- The 2026-10-27 mid-stroke polygon lasso no longer binds; the native shape test on release and the ±48 px centre query bind, after the native 18-tick cinch, for every rope.
- The 2026-11-03 press-anywhere pull is gone: a pull starts only on a bound partner under the finger (native hit test, front-most first); a press elsewhere draws a new loop. The 3-second slip watchdog stays.
- The 2026-10-28 rope role bonuses are off: no 捕捉繩 +30 % damage, faster cinch or wider catch; no 強力繩 half wear or two-partner hold; no 克隆繩 awake tolerance cut or doubled imprint; no 究極繩 repel or rage guard; no extra wear for a rope line crossing rocks.
- Kept: each role's extra reach rows (so every rope can still bind the stages it is sold for), counted ropes and wear (HUNT_TOOL_TIERS_20261103), the lure → disable → rope chain bonus.
- Web input: the DS sampled the stylus once per 60 Hz frame. When a slow browser frame brings several pointer moves between two ticks, the position each newer move replaces is sampled first, so a loop is not lost to frame rate; one move per tick samples exactly as the native tick did. Measured in Chromium: a quick loop (about 0.4–0.5 s) binds; a touch on the bound partner dragged about 52 native px wears it down to the hand; a press 300 px away does nothing.

<!-- record-id: BESPOKE_MOVE_VFX_PROGRAM_20261111 -->
## 2026-11-11 — Every move gets its own animated effect; the Owner hands the programme over

The Owner asked (2026-11-11): 「我可以交給你，讓你自己幫我去把每一個特效都做好嗎？幫我依照我的招式，然後幫我把每個特效都做出專屬那個招式的特效的動畫，有打擊感，然後要商業遊戲的水準」. After a tiered, batched plan was offered, the Owner answered: 「就是都交給你自己去處理自己去分批我不介入」.

OWNER_APPROVED_ADAPTATION, presentation only, standing for this programme:

- Every move gets its own choreography: wind-up, release, travel, contact (with hit-stop, shake and knock scaled by its weight) and aftermath. It is drawn in the one pixel style and plays the same in the AI battle, the Data Arena and the Dex preview.
- Tiers: signature (ultimate) moves are designed one by one; skills get their own shot and contact over shared parts; basic moves are distinct parameter sets over the shared library, and no two look alike.
- The original structure stays the skeleton: the native effect pool's timing, positions and counts (UNIQUE_PIXEL_MOVE_VFX_20261108). Battle rules, RNG and the battle clock never change.
- The agent picks the batches, the order and the review itself. Each batch is checked with tests, the full `test:ci`, the Pages build and real battles on an isolated port, then committed, merged and published without waiting for the Owner. A batch that fails its checks is fixed or held, never published.
- Rights: only the project's own drawings and code-made effects, plus MIT-licensed code with its notice kept. No ROM pixels and no third-party characters.

Batch 1 (2026-11-11): the Owner's main team, 角暴龍 (193 裂顎咬, 194 熔核彈, 195 裂顎貫角), 熔岩龍 (213 暴牙咬, 214 地炎熔岩彈, 215 焚天炎砲, 216 地炎角刺) and 黑暴龍 (226 夜獄掠爪, 227 夜獄焚焰砲). It adds the per-move table `presentation/vfx/moveVfxChoreography.js` and the animator `presentation/vfx/moveVfxSetPieces.js`, with seven pieces: jaws, jaws-horn, horn, claws, core, muzzle, muzzle-spiral. The pieces are new pxl drawings in `drawn-vfx.px.js`: an arched flame jaw with inward fangs, a claw mark, a horn tip, a molten core and a muzzle ring. Each move sets its own hit-stop, shake and knock. The AI battle plays the pieces on LAUNCH and HIT; the Data Arena plays them on release and hit.

Batch 2 (2026-11-11): all 46 strike and slash signatures, plus 咬衣豆 (43, 44) and 跳跳蕾 (45, 46). There are ten new pieces: fist, rush, quake, spin, roar, cross, slash, scissor, iai and knives. They use new pxl drawings: a fist with grooved knuckles, an eight-point impact star, a ground crack, a blade crescent, speed streaks and a knife. Each move's piece follows what its name does: 拳/掌 fist, 衝/俯/天墜/翔 rush, 錘/鎚/重擊/踏/墜擊 quake, 迴旋/旋衝 spin, 吼/嘯 roar, 十字 cross; 斬/刃/裁 slash, 剪/鋏 scissor, 一閃 iai, 飛刀 knives. The hold, shake and knock follow the move's power.

Batch 3 (2026-11-11): the remaining 75 fire, orb, lance, pierce, missile and claw signatures. There are eight new pieces: stream, wisps, orb, splat, eye, lance, rain and clock. They use new pxl drawings (a flame tongue, a lance of light, a toxic blob) and reuse the earlier eye, missile and clock drawings. The name decides the piece: 嘯/吼 roar, 飛牙 jaws, 鬼火/神火/妖火 wisps, 邪瞳 eye, 時鋼 clock, 毒/泥/孢 splat, 彈雨/全彈/釘雨 rain, 轟爆/核焰/天爆 quake, 焰流/焰息/奔流/射線 stream, 爪 claws, 槍/矛/光/砲 lance, 刺/喙/突 horn, 珠/彈 orb, 火球 core. Strength scales with power: 1x, 1.15x or 1.25x, with a hold of 80, 88 or 95 ms.

Batch 4 (2026-11-11): every remaining signature, so all 204 signatures now have their own choreography. There are seven new pieces: flurry and drop, which take a drawing named by the move, plus bolt, vortex, vines, mist and wave. New pxl drawings: a note, a leaf, a feather, a bubble, an ice shard, a vortex and a vine. The earlier bomb, mushroom, gear, bone, fish, heart, lightning, cloud and splash drawings are reused. The piece follows the move's archetype: notes, bubbles, leaves, petals, feathers, shards and fish flurry; bombs, mushrooms, gears and bones drop; thunder bolts; black holes, tornadoes and wind become vortices; vines, trees and spikes become vines; water waves; mist rolls.

Batches 5 and 6 (2026-11-11): every skill move (154) and every basic move (199) without a signature also gets its own row, for 565 rows in all. The name picks the piece first, as in batches 2–4, with more verbs: 翻滾 spin, 抱擊 jaws, 穿/舌彈 horn, 拂/尾擊 slash, 踢/頭槌/敲/杖 quake, 撞/撲 rush; otherwise the move's archetype decides. Skills are a medium blow (scale 0.85–1.05, hold 55–70 ms, medium shake) and basics a light one (scale 0.70–0.82, hold 35–50 ms, light shake), stepped by power. Shot-type skills also play a muzzle flash on release.

Batch 7 (2026-11-11): the support moves. Each one plays its own cast on every body that receives it, keyed by the effect it applies. There are seven new pieces: heal (pluses well up from a ground ring, bigger for 300/900/2100 HP, a little smaller per body for a team heal), cleanse (rings sweep out, shards of the cleared status rise), attack up (three arrows climb, a flash over the head), speed up (streaks shoot up), defence up (a shield slams up, overshoots and settles), accuracy up (a reticle spins in and locks) and resist up (a shield with four circling shards, in the resisted element's colour). New pxl drawings: a plus, an up-arrow, a shield and a reticle. Records 1 and 28-30 apply no effect and keep the shared cue. The Data Arena has no support moves.

Refinement pass 1 (2026-11-11). The Owner said the drawn pieces looked「很像卡通」「很廉價」「像小朋友畫的」 and pointed to the original, Pokemon Arena 2D and pixelfx:「特效的質感要像這樣」. The original's own hit effects (research only) are energy -- a white-hot core, a hue rim, sharp rays and sparks -- with no outline and no drawn object. So every set piece is now a pixelfx effect (MIT, notice kept), baked by `scripts/vfx/bake-move-piece-vfx.mjs` into `presentation/vfx/moveVfxPieceSprites.js`. Each piece keeps two layers, as pixelfx composites them: a crisp colour layer (stepped, no outline) and its light layer (the soft bloom, half resolution, added over the colour). Both are recoloured per move by brightness. The sheets load on demand when a battle starts (about 2.8 MB of text). Examples: claws = claw swipe, horn = thrust, fist = blunt hit, rush = critical flare, quake = ground slam, slash/cross/scissor = sword and double slashes, stream = flamethrower, bolt = lightning strike, vortex = black hole, wave = wave crash, heal = area heal, defence up = divine shield. An ultimate plays its contact 1.55x (release 1.3x) and opens it with an impact frame, a white star flare held under the hit-stop; a critical hit does the same. A contact piece starts on its connecting frame, so the hit-stop holds the blow landing, not its approach. `move-vfx-kit-review.html` now shows each move's own pieces with the AI battle's hit layers, and the loopback `?moveFxQa=<records>` replays chosen moves in a real battle. The size gate counts the deployed site: a plain build leaves out the character art the deploy serves from its own host. Next: the kit's flying shots, ground sigils and the Data Arena's pool and environment effects (ground and obstacle breaks), to the same level.

Refinement pass 2 (2026-11-11), Owner:「那個地板的六芒星那些也可以重做嗎」 and 「Data Arena的招式特效還有環境互動的特效像場地破壞啊，場地上的障礙物的破壞啊，希望也都可以有同樣等級」. Three changes:
- The kit's drawn hexagram sigils, under a caster and under an ultimate's contact, are now pixelfx casting and rune circles, baked the same way. They are already drawn flat on the ground, and their light layer plays as an added part.
- In the Data Arena a heavy hit now marks the floor with its element's ground mark (crater, scorch, frost, puddle...), as the AI battle does. The kit path used to return before it.
- Struck cover throws a baked chip burst in its own material's colours. Broken cover bursts into debris and dust, leaves a crater under its rubble and holds the layer for 45 ms. These run on top of the scene's existing rock particles and camera trauma.
Next: the kit's flying shots and drawn heads (water blobs, missiles, bombs...).

Refinement pass 3 (2026-11-11): the flying shots and the Data Arena's floor hexagram.
- Shots: once the baked pieces are in, the kit's fire, water, bubble, orb, pillar, black-hole, thunder, lance, arrow, bullet, gatling, shard, snowflake, missile, crescent and shuriken shots fly a looping pixelfx head (a fireball, a water orb, an arcane or void orb, a plasma or laser bolt, an ice lance, a rocket, an energy disc). The head is recoloured to the move and points along its flight; the kit's trails and escorts stay.
- Zones: the Data Arena's delayed ground zones drew a hexagram of two crossed triangles. That is now a baked pixelfx sigil, seen from above, that draws itself in as the zone charges. It takes the zone's colour, with crisp lines and an added glow. The zone's circle and fill stay as the gameplay warning.
Next: the kit's impact shapes (water drops and crests and other drawn bursts).

Refinement pass 4 (2026-11-11): the kit's impact shapes. Once the baked pieces are in, the kit's impact for each mapped archetype lands a baked pixelfx hit instead of its drawn shape.
- Mapped archetypes: fire, water, bubble, shard, snowflake, quake, orb, thunder, leaf, petal, wind, claw, slash, crescent, pierce, lance, bullet, gatling, vine, missile, cannon, meteor, arrows, black hole, shuriken, strike, feather, note, heart, mist, bite.
- Shapes replaced: the water drops and crest, the stems, the crescents and similar drawings. The kit's flare and the move's signature motif stay.
- The same impact plays in the AI battle (kit stand-ins) and the Data Arena.
- A shot that flies a baked head no longer drops the kit's drawn trail, because the head carries its own.
- The 292 original-style frames, such as the tsunami, stay as they are.

Refinement pass 5 (2026-11-11). Owner: 「請繼續下一步，這邊交給你處理」.
- More baked heads replace the kit's drawn ones. Leaves, petals, roots and trees fly a leaf swirl; a tornado flies a pixelfx tornado (upright); a feather flies an arrow; a note a glowing orb; a heart a glowing heart; a star a power star; a fish a fish school; a spore a wisp; a meteor a fireball.
- The Dex "Preview special" now lands each move's own baked contact piece at its impact. It plays on a DOM canvas (`presentation/juicy/showcaseBakedPiece.js`) with the colour and light layers in the move's palette, the same piece as in battle. The Dex keeps its own impact flash.
- Objects with no pixelfx counterpart (bombs, gears, bones, bananas, eggs, syringes, drills) keep their drawings.

Refinement pass 6 (2026-11-12). A real Data Arena round, played by the QA autopilot on an isolated port, confirmed the cover chips and breaks (10 hits, 2 breaks), the craters left under broken cover and after heavy hits, and the zone sigils. It also showed a fire hit stacking three red-ball explosions -- the move's contact piece, the kit's baked impact and the element hit burst -- into one blob a third of the screen wide. Fixes:
- When a move's own contact piece plays, the kit's impact keeps only its flare and the move's signature motif. This applies in the Data Arena and to the AI battle's stand-ins.
- Fire cores and bomb drops now burst as pixelfx's plasma explosion (a white-hot core and energy rings) instead of red balls.
- A fist lands pixelfx's firework burst, radial rays from a white core, as the original's knuckle hit does.

Refinement pass 7 (2026-11-12). All 204 ultimates were recaptured on the review page, which mirrors the AI battle's hit layers. Every contact opened with the same large white flare and its ring of tick marks, so for the first beat every ultimate looked alike. The impact frame is now only the first two frames of the flash, before the ring forms, at 0.7 of the move's contact scale. Each move's own shape reads from the contact frame: a pillar of light and notes, a black hole, an energy ring, fire tongues, an ice lance.

Refinement pass 8 (2026-11-12). The Owner sent a phone recording of 阿花仔's 花藤纏縛 and then said:「我想要你把目前遊戲中還是用舊的那種廉價感的方式的特效都升級」. The recording showed two vector drawings:
- The special prelude's hyper ring: a gold ellipse with white light streaks, drawn as strokes round the caster. Once the baked pieces are in, it is a gold pixelfx rune circle with its rising light, colour plus glow, looping for the whole prelude. The strokes stay as the fallback.
- The hit ground marks other than the crater and scorch: a spiral of roots, frost spokes, ripple rings, sun rays, shade blots, all canvas strokes. They are now still frames of baked pixelfx ground effects (ripples, a frost ring of ice spikes, root snares, a low cloud, a light ring, a hex sigil), each its fullest frame. A thunder mark scorches the floor as a fire crater does.
- The caster's dark red tint in the prelude is the original's own tint (nativeMotion.tintRgb) and stays.
The full audit of the effects still drawn as strokes, circles and gradients follows in later passes: the shared element and battle layers, then the Data Arena's event effects, then ambient, hunt and ranch.

Refinement pass 9 (2026-11-12). Owner:「全部階段都要做好以後推上去正式服，其他我不介入」. The kit's shared parts and the AI battle layer's drawn rings now play baked pieces once those are loaded; before that, they draw as before.
- Wind-up: pixelfx's spell charge at the hand replaces the orb, the thin ring and the drawn streaks.
- Release: pixelfx's muzzle flash along the shot replaces the flare, the shock ellipse and the sparks.
- Contact: no signature-motif rings or crosses over a move's own piece; only a small flare stays.
- The Data Arena 80 TP close: pixelfx's ground slam replaces three drawn rings and sparks.
- Battle layer: its drawn ground rings (launch, hit, ending, ultimate implode, heal, status, KO) and the heal light pillar stand down, since each of those moments already plays a baked piece. A heal that no support move cast shows the baked heal. A fall bursts as pixelfx's dirt explosion.

Refinement pass 10 (2026-11-12): the Data Arena's events.
- Every event ring the scene draws (about 45 call sites: shockwaves, recoveries, splashes, zone bursts, barrier, relay switches and so on) goes through one `ring()`. Once the baked pieces are in, that is an energy ring in the event's tint, seen from above: pixelfx's mana burst, or its parry pop for a small ring. Rings fired together at one spot play once. Before the pieces load the drawn ring stays.
- The fire element's pixel hit burst was a heap of red balls (pixelfx's small explosion). It is now pixelfx's ring of fire bursting out at the feet, starting on its burst frame.
- The arena's own floor markings (the centre ring and start marks) and the gameplay telegraphs stay as they are.

Refinement pass 11 (2026-11-12): the battle field's hazard events. Once the baked pieces are in, each plays a pixelfx piece instead of the circles and ellipses drawn per frame:
- a shock charge: a lightning strike
- a shock: an electric pop
- a fall into water: a splash
- a recovery: a dust burst
- ice heated or lava cooled: steam
- a lava burn: a plasma burst
- a resisted shock or burn: a guard shield
Charged water shows electric pops on its tiles instead of drawn zigzag arcs. The terrain overlays that tell the player where a hazard is stay: charged-tile frames, ice and crust states. These events show in the AI battle and in the Data Arena's relay maps, both of which use this module.

Audit close: what still draws as vector shapes after passes 8-11 is interface or a gameplay sign, not a move effect -- telegraphs and danger zones, HP and TP bars, the ranch's selection rings, crests, mood and emote icons, the arena floor markings, the Data Arena's relay projectile heads and Tide Surge wave (only when the kit cannot draw a shot), and the hunt's tools (redone from the original at the Owner's request).

<!-- record-id: SPECIAL_HEX_DECLUTTER_20261111 -->
## 2026-11-11 — The cyan hex sprays at hits give way to the pixel hit bursts

The Owner asked: 「必殺技的青色六角形也幫我整理一下，看看可以整理什麼」. A frozen-frame probe showed the cyan hexagons are not drawn by Pixi. They are the original game's two hit-spark families (`battle-hitspark_small`, `battle-hitspark_big`), which the Three.js battle overlay draws at every native impact in a fixed cyan, whatever the move's element. They overlap the pixel hit bursts (STATUS_AILMENT_VFX_20261110) and motes (MOVE_VFX_QUALITY_20261110). Three plans were offered: shrink and fade, hand the contact to the pixel bursts, or recolour (rejected: tinting cyan models gives a muddy colour). The Owner chose 「用B」.

OWNER_APPROVED_ADAPTATION, presentation only. The native impact pools, their timing and positions, and the `s_impact` and `earth_hit` families are unchanged.

- `createBattleVfxThreeOverlay.js` leaves the two hit-spark families out while `pixelHitsOwnSparks()` is true. That holds when the dynamic layer draws a pixel hit burst at every contact (`battleFxLayer.ownsHitSparks`, exposed by the battle scene and passed in by `app/main.js`). The classic presentation still draws them. The overlay reports `handedToPixelHits` in its `data-impacts` record.
- Burst evolution scatter (`battleBurstShell.js`): every other plate crumbles in place in the first third. The rest fly 0.8–1.8 radii instead of 1.4–3.2, shrink to a third, darken toward the edge colour and fade in steps. The timing is unchanged.
- A shot that ends without a hit throws a few of its element's motes instead of eight generic sparks.

Measured on the same QA Free Battle: cyan battlefield pixels at the peak fell from about 3,800 to under 50.

Publication: covered by BESPOKE_MOVE_VFX_PROGRAM_20261111 below (the Owner hands the whole move-effect work over, publication included).

<!-- record-id: HUNT_SPAWN_SPREAD_20261110 -->
## 2026-11-10 — Hunt partners spread out: loose same-species groups, a third of a screen apart

The 2026-11-10 hunt audit measured that 24–39 % of partners entered within 32 native px of another on every gate (an even spread gives 5–7 %): the native entry groups same-species pairs 30 % of the time within 31 px and pushes blocked spawns to the first open tile on the right. Asked again, the Owner chose 保留成鬆散小群 and 約 1/3 個畫面寬. A guarantee of one or two partners in the opening view was built and then withdrawn by the Owner: 「拖動地圖才找得到怪這個是沒關係吧因為本來就是讓玩家去找怪」.

OWNER_APPROVED_ADAPTATION, positions only (`hunt/capture/productHuntSpawnSpread.js`). It runs after the native entry, never reads or advances the native RNG, and changes no other actor field; its own stream is seeded from the partners' native values, so a retried entry spreads the same.

- Partners stand only on open tiles with open ground on four sides, two tiles from the edge and above the dock band (bottom 10 tiles).
- Same species form loose groups of 1–3 (members 48–80 px from their leader, at least 36 px apart); groups keep about 96 native px (a third of the 256 px view) between them.
- Nothing is placed in the opening view on purpose: about 1.9 partners stand in it on average and about 15 % of entries open on an empty screen, left for the player to search.
- Measured over 150 entries on each of the 16 gates: partners within 32 px of another 24–39 % → 0 %; partners of different species at least 72 px apart; spawns on blocked ground or in the dock band → 0.
- `huntSpawnSpread: false` (app option) keeps the native positions for a test that scripts one partner's path.

<!-- record-id: MOVE_VFX_QUALITY_20261110 -->
## 2026-11-10 — Move effects gain pixel motes and a hold that follows the blow

After STATUS_AILMENT_VFX_20261110 shipped, the Owner chose the plan 「骨架照原作，品質手法學 pixelfx」 for move effects. Under that plan every move keeps its original structure and gains the small things that sell it. The Owner then said 「想做」 (2026-11-10).

OWNER_APPROVED_ADAPTATION, presentation only. The native effect pool keeps each move's cells, count, place and timing (UNIQUE_PIXEL_MOVE_VFX_20261108). Battle rules, RNG and the battle clock are unchanged.

- `presentation/vfx/pixelMotes.js`: element particles drawn here as tiny outlined pixel sprites in the element's own palette (no image file, no reference pixel). Fire throws embers, water drops, ice glints, thunder sparks, wood leaves, earth pebbles, wind streaks, sun motes, moon wisps, metal sparks, and neutral chips. They trail live projectiles and streams and scatter from every landed hit, thrown along the blow (amounts in the decluttering note below). The simulation is seeded and stepped by the owner's frame delta. It has no ticker of its own and holds during a hit-stop. Reduced motion drops trails and throws a third of a burst. It plays in the AI battle (`battleFxLayer.js`) and the Data Arena (`dataArenaElementFx.js` projectiles, hits and areas).
- Decluttered before shipping: the first cut looked 「很雜亂」 to the Owner, who then said 「要交給你去判斷」. The motes now replace the battle's old generic hit and launch sparks instead of adding to them. A hit throws motes by weight: light 3, medium 6, heavy the recipe, signature 1.3x. Only projectiles and streams trail, at 1.6x the cadence, and trails stop once the field is half full. A crowded field takes fewer new motes. Caps are saver 30, balanced 80. A run of light hits on one target shows its pixel hit burst once per 220 ms. In the same QA Free Battle, peak particles fell from about 214 on production to about 137 plus at most 33 motes. Particles spawned fell from about 470 to about 373, roughly 20% fewer.
- Hit-stop by weight (`BATTLE_FX_JUICY.hitStopByTier`): a light hit never holds, a medium hit 45 ms, a heavy hit 65 ms (as before), a critical or signature hit 95 ms. It is drawing only; the battle keeps stepping.

Verified by `tests/championship-move-vfx-quality-cases.mjs`, the updated juicy quartet case, an offline per-element mote sheet, and real Free Battles on an isolated port (8926).

Publication: the Owner said 「好啊，提交發佈到合併到正式站」 (2026-11-10).

<!-- record-id: HUNT_INSTINCT_VFX_RARITY_20261110 -->
## 2026-11-10 — Hunt: rare veteran elites with premium radars, an instinct glow underfoot, partners that stand on the ground, and 捕獲移動

After a hunt audit the Owner found the 歷戰體 effect ugly, shadows drifting, and friends not knowing what the 手 tool did: 「那些特別的立戰體或者是其他的那些比較不一樣的生物體的特效請重做，以及工具列那個手請改成補獲移動的文字」. On the result: 「他看起來就不像貼地感，就是沒有踩在那個地板上的感覺」. Then: 「這種強大的歷戰體，應該不能常常出現……要用那個道具才可以比較容易出現」, choosing 非常稀有 and the premium machine only, and asking to reuse existing items rather than draw new ones.

OWNER_APPROVED_ADAPTATION, presentation and product rules only; the native hunt generation, RNG and positions are unchanged.

- Instinct mark: after seeing a pixel outline, ground sigil and sparks, the Owner chose the plain look (「你像這樣子就很好啊，就是不要太花俏」): a special partner's feathered footprint shadow glows in its tier's colour instead of black — veteran elite red-orange (0xff2a10), ancestral violet (0x9a5cff), 0.9 opacity, no other layer (HUNT_INSTINCT_GLOW in huntThree/actorShadows.mjs). The 2D fallback draws the same coloured ellipse. The old random zigzags are gone.
- Grounding (huntThree/actorFootprint.mjs): measured in the browser the drawn feet already sit on the foot point. The contact shadow and sigil now lie on the ranch footprint table at the map's pitch, 60 % ahead of the nearest foot; a small dark core hugs the feet (the soft ellipse stays at ≤ 0.45); the idle 2D cyan ring is hidden over the 3D scene (the tethered gold ring stays).
- The hand tool reads 捕獲移動 (en Grab & Move, ja 捕獲移動, th จับ/ย้าย, vi Bắt & dời); its slot is 60 px and a long name wraps.
- Rarity: ELITE 1.5 %, ANCESTOR 0.3 % per partner, at most one of each per hunt (≈ 1 elite hunt in 6, 1 ancestral in 30). Two HUNT cartridges reuse the idle 龍族雷達 (row 74) and 星靈族雷達 (row 78) plugin rows and art: 歷戰菁英雷達 (SR: elite ×10, at least 1, at most 2) and 祖靈血脈雷達 (SSR: ancestral ×10, exactly 1). SR/SSR, so only the premium machine pays them.
- Loopback review only: `?huntInstinctQa=ELITE|ANCESTOR|mix`.

<!-- record-id: JOURNEY_RIVAL_ART_GROUND_CRATER_SHADOWS_20261110 -->
## 2026-11-10 — Journey rivals show their art, ground marks become craters, and every battle body stands on a shadow

The Owner reports, with an iPhone screenshot of a Journey zone stage, that the rival is not shown, asks for an inventory of every mode's characters, shadows and depth, and, with a circled screenshot, that the floor-break effect under a move is ugly and should look like a commercial game.

Presentation only; no gameplay, save or ROM table changes.

- Journey zone rivals are not in the Data Arena's own rival list, so they were drawn as the placeholder; they are now drawn as the roster partner of their species.
- Ground marks of kind scorch and crack (UNIQUE_PIXEL_MOVE_VFX_20261108 HD-pixel style) are drawn as pixel craters: a bowl lit from above, a raised lip casting a shadow forward, jagged cracks with a light bevel and two-tone rock chips; a fire hit adds an additive ember layer (molten pit floor, hot seams) that cools within about 1.7 s; the crater lands with a short pop. Other marks are unchanged.
- The battle result screen gives each body a contact shadow; the Data Arena contact shadow gets a defined core so it shows on bright floors.
- Data Arena cover blocks: the shadow sits at the block's base instead of 14 px below it, so blocks no longer look as if they float.
- Hunt: wilds render with their contact and cast shadows (night casts are dimmer by design). On entry the camera can start away from the herd; the Owner keeps it that way (「不用啊，因為我們就是要讓玩家自己去找角色」): finding the wilds is part of the hunt.

Publication: the Owner asked 「要不要都修完再一起上線？」 and, once the remaining items were done, kept the Hunt camera as it is. This authorizes pushing this batch, merging it to main and publishing it through the existing Pages playtest workflow, with the new module listed and the changed source hashes restated. It does not widen to any other batch.

<!-- record-id: STATUS_AILMENT_VFX_20261110 -->
## 2026-11-10 — Battle status ailments get their own pixel loops

The Owner shared the MIT-licensed pixelfx library (github.com/patch-gg/pixelfx) and asked whether it could help the move effects. After the read-only review (style clash with the 292 cells; the battle keeps a negative-status slot but draws nothing for it) the Owner said: 「好好啊，交給你去處理幫我補完，然後或者是轉成我們適用的，請多用Skill處理」.

OWNER_APPROVED_ADAPTATION, presentation only. Status mechanics, durations, RNG, damage and AI are unchanged (`battle/battleStatus.js`, VERIFIED_BINARY).

- `presentation/battleFx/battleStatusAilmentFx.js` gives each runtime status code 1..14 a look. A loop of pixels sits round the fighter, and the fighter's own frame gets a multiply tint plus, for hot or charged looks, a pulsing additive copy of the same frame. The ROM proves each code's mechanics but not its name, so every row of `STATUS_AILMENT_BY_RUNTIME_CODE` records what it rests on: the mechanic, plus what the approved names of the moves that apply it describe. The nine codes that moves apply wear nine different looks. Petrify (12) is the body only (stone tint, no overlay).
- `presentation/vfx/statusAilmentSprites.js` is generated by `scripts/vfx/bake-status-ailment-vfx.mjs` from pixelfx effect code. The bake plays each effect round a 40 x 34 stand-in creature at 12 fps and drops everything painted on the stand-in's body (the game paints the real body itself). It steps light and alpha (no soft halos), adds a one-texel dark outline to bright shapes, and writes palette-keyed run-length rows. It ships no image files. The module carries the MIT notice in a `/*!` legal comment. pixelfx is a local authoring tool (`PIXELFX_HOME`), never a game dependency.
- Runtime: one canvas per look (plus one Scale2x canvas when a big body needs it), nearest sampling, no ticker of its own. The grain follows the arena (0.35 native px per texel, at most 1.25x). Flames stand in front; curse smoke and the slow clock sit behind the fighter. Reduced motion holds one frame and a steady glow; saver quality drops the glow. `?statusFxQa=7,9,14` on a loopback host forces looks per slot for review.
- Data Arena (relay): the Owner then asked (2026-11-10) 「我希望這個特殊效果，也可以用在Data Arena」. Its fighters carry three real conditions (`dataArenaSimulation.js`): root (fire clears it, and the scene already drew it icy), burn and slow. `dataArenaStatusLook` maps them to frozen, burning and slowed, strongest first. The same layer draws them in `dataArenaPixiScene.js` and replaces the earlier ember, ring and mist dressing. `?statusFxQa=frozen,burning` (loopback) forces looks on the player, then on each rival.
- Move hits: the Owner added 「幫我把招式的特效也做得漂亮一點，像這次特殊效果的特效，我就覺得很不錯」. `presentation/vfx/pixelHitBursts.js` plays one pixel burst per effect element at every landed move, in the AI battle (`battleFxLayer.js` HIT) and in the Data Arena (`dataArenaElementFx.js` hit and area). The bursts come from the same bake (`pixelHitBurstSprites.js`): fire explosion, water splash, ice nova, thunder zap, wood thorns, earth burst, wind ring (recoloured), sun star, moon dark burst, metal sparks (recoloured) and a neutral blunt hit. Each keeps only its burst (wind-up and smoke tail dropped), plays at 15 fps and stands on the ground or at the contact. This is a quality layer on top of each move's own cells, kit burst and flash. Those keep the original structure, timing and place (UNIQUE_PIXEL_MOVE_VFX_20261108). Caps: 4 on saver, 10 on balanced. Reduced motion shows one strong frame for 160 ms.

Verified by `tests/championship-status-ailment-vfx-cases.mjs`, by real Free Battles on an isolated port (8925) in portrait 390 x 844, landscape 844 x 390, desktop 1366 x 768 and reduced motion, and by Data Arena relay matches on the same port (forced looks, then live hits).

Publication: the Owner said 「那就提交、開 PR、合併並發佈到正式站」 (2026-11-10), after deciding the effects stay in this repository rather than a separate one.

<!-- record-id: LOCKED_SHOP_DEX_SHADOW_20261110 -->
## 2026-11-10 — Locked shop goods stay on the shelf, and unrecorded Dex partners are silhouettes

With the friends mode off on the public site, the Owner saw the Dex as plain 「?」 boxes and the shop's hunt tools and cages hidden until their rank (2026-11-10), and asked: 「圖鑑要不要改成用影子的方式顯示有誰」 and 「商店裡的道具要不要也都開放然後只是先鎖起來……要什麼樣的條件才會開啟才可以購買」, then 「把這個階段做好再一起推送」.

OWNER_APPROVED_ADAPTATION; it carries out the launch rule of 2026-11-04 (a partner the player has not raised or caught is a black silhouette with 「?」).

- Dex: every unrecorded partner with Dex art shows its thumbnail filled black with a white 「?」 and the name 「????」; its detail shows the same silhouette, still without name, profile, data or moves. The silhouette uses its own classes (`cm-dex-list-shadow`, `cm-dex-shadow`), so the registered portrait stage stays absent as the masking contracts expect. Eggs keep their own card.
- Shop: the frame adds `lockedListings` (each hidden row with its `unlock` — tamer rank or title badge) and an `unlock` on hidden hunt tool families and locked next tiers. The view lists them after the open goods, greyed, with a lock line 「{rank}開放」 or 「贏得「{title}」開放」; the sheet says 「尚未開放：馴獸師階級達到「{rank}」後即可購買。」 or the badge sentence and the buy key reads 尚未開放. A family's locked next tier shows the rank on its key and the full sentence in the sheet. Buying a locked row is still refused (`UNAVAILABLE`). The gacha tab is unchanged.

Verified by `tests/championship-locked-shop-dex-shadow-cases.mjs`, the full `test:ci`, and a phone-portrait New Game with `?friends=0` on an isolated port (226 silhouettes; locked cages and tools with their rank or badge).

Publication: shipped together with WEEKLY_SEASON_FACTIONS_20261110 under the Owner's 「請你自我審查一次沒有問題就提交、開 PR、合併並發佈」 and 「把這個階段做好再一起推送」 (2026-11-10).

<!-- record-id: WEEKLY_SEASON_FACTIONS_20261110 -->
## 2026-11-10 — One real week per season, title matches by time slot, and faction / race words everywhere

The Owner asked (2026-11-10) to inventory the title schedule, medals and copy that still said 疫苗／資料／病毒, and: 「文案中如果有寫疫苗資料病毒的……就可以改成增加心輝的陣營聲望，依此類推」; 「現實一個月有四個禮拜，每個禮拜就是一季……每個月就會輪迴一次所有的徽章比賽」; 「一個禮拜是七天要分配完這八天的賽程……把一天的賽程改成時段開放，所以交給你去盤點跟分配」. Choices made the same day: 全改「陣營聲望」 (Dex labels too), race names change with it, the calendar 對齊每月 1 號, and the world championship 每 4 個月一次.

OWNER_APPROVED_ADAPTATION; the NATIVE clock policy (parity fixtures, 4 × 8 days, all-day titles) is unchanged.

- Calendar (real-time clock only, `time/monthlyCalendar.js`): days 1–7 spring, 8–14 summer, 15–21 autumn, 22–28 winter; 29–31 are winter overtime and replay winter's last day. Each calendar month is one championship year (months since 2026-01, wrapping at 96), so the world championship (`year % 4 === 3`) comes every fourth month. The stored season/day/year follow the device date on every sync (`advanceRaisingHomeClock` `calendar` option), also for a save from the eight-day clock.
- Title schedule (`time/weeklyTitleSchedule.js`): days 1–7 keep their native day; the ten native day-8 titles move to the lightest day of the same season. Slots: one title a day is 全天 07–22; two split into 日場 07–17 (lower rank tier) and 晚場 17–22 (higher); three take 早場 07–12 / 午場 12–17 / 晚場 17–22; on a four-title day the two lowest share 早場. The championship stays on autumn day 5 (the 19th), all day. The rank-tier gate and the five-title cap are native. The schedule board, the medal date and the day-change calendar show the weekly day and slot.
- Copy: the three ROM attributes read as factions with 陣營聲望 (心輝／黑鐵／裂隙; Dex 心輝聲望), the eight families as the taxonomy races with 點數 (龍族、獸族、羽翼族、森羅族、海淵族、機巧族、星靈族、幽冥族) across zh-Hant, en, ja, th and vi: habitat descriptions and effect labels, hunt radars and analyzers, title restrictions (病毒獵殺者 → 裂隙獵殺者, 資料殺手 → 黑鐵殺手), the glossary entry 屬性 → 陣營, medal conditions, the brag card, Dex stories and the training float labels. The three alignment radars now find factions from the taxonomy, so the former free partners show up under the faction they were given.
- Self-review additions: the mentor letter on seasons and the glossary entry 時間 describe the weekly calendar instead of 「八天為一季」 / ten-minute days; the seasonal letters use the race names; on the real-time clock the sixteen season letters come round every four months (`year % 4`), because a month-year would otherwise skip them for good.

Verified by `tests/championship-weekly-season-cases.mjs`, the full `test:ci` against a main baseline, `build:playtest` / `validate:playtest`, and a phone-portrait New Game on an isolated port (status bar 夏季 第3日 on 2026-11-10; at 08:33 only the morning title 水域百夫長 is open).

Publication: the Owner said 「請你自我審查一次沒有問題就提交、開 PR、合併並發佈」 (2026-11-10). This authorizes this batch only.

<!-- record-id: BATTLE_MODE_PRISM_AND_JOURNEY_20261109 -->
## 2026-11-09 — The battle menu becomes a mode prism; levels, tower and campaign go into one Journey face

The Owner sent a phone screenshot of 選擇對戰 and asked for a commercial-grade redesign of the cube: a polygon that turns like the cube, whose faces replace the six mode buttons under it (「點方塊就等於點下面的按鍵」), shaped by the number of modes so a later mode only adds a face (「現在就是只有六個也可以做成六面」). After seeing the result the Owner accepted it (「多邊形柱是可以啦」).

The same day the Owner pasted a four-phase brief (Sync Level 1–50 with a post-battle level-up panel, a 100-floor tower with idle patrol, a 6×6 star campaign in the Data Arena with three-choice buffs) and then said 「不希望開太多模式，而是把這些模式都整合在一起」. A read-only inventory found 18 conflicts with current rules; the Owner delegated the open decisions (「我就相信你的決定好嗎？你幫我」). The session decided:

- Prism (presentation only): one face per battle mode, procedural original panels, turn keys and caption; tap a face to press it, swipe to turn, settle on the app's one Pixi ticker. Face buttons stay in the page undrawn for keyboards and screen readers. The four-face texture pack stays for the no-WebGL fallback.
- D1: Sync Level bonuses apply in title matches and championships under a level cap by tamer rank (Lv.10 at rank 0, +5 per rank, at most 50). OWNER_APPROVED_ADAPTATION over the ROM_VERIFIED match tables, which are unchanged.
- D2: the Data Arena grants Sync EXP and reads Sync bonuses in Journey and practice play. This amends the 2026-10-15 isolation rule for that one purpose.
- D3: password, link and online battles ignore Sync bonuses and grant no Sync EXP.
- D4: Sync Level stays through evolution; rebirth keeps 30 %.
- D5: no new menu modes. A seventh prism face, 征途 (Journey), holds the campaign, the tower, story chapters and the patrol pod. The tower is not named 「裂隙」, which is a faction name.
- Sync Level is a modifier applied when a battle is built; it never rewrites the ROM individual fields, save words or battle codes.

Batch plan and conflicts: workspace report `對戰模式整合盤點_20261109/REPORT_ZH_TW.md`.

Merged with main after the awakening overdrive batch: a Journey zone stage never takes a sponsor contract (its stake, foe boost or payout); the stage pays only its own stars and prizes, and the contract waits for the next cup or relay.

Publication: on 2026-11-10 the Owner directed 「好啊，整批一起推送，然後確認沒問題就公開發佈」. This authorizes pushing the whole batch, merging it to main once its checks pass, and publishing it through the existing Pages playtest workflow, with the new modules listed and the changed source hashes restated. It does not widen to any other batch.

<!-- record-id: CHRONO_ARENA_FRIENDS_SWITCH_20261110 -->
## 2026-11-10 — One-minute hunt with chrono cartridges in the field, Data Arena beacons, friends mode off on the public site

After GACHA_FULL_EFFECTS_20261109 went live the Owner decided (2026-11-10): old test saves simply restart (no migration buffer for the ranch-capacity rule); use the chrono cartridge inside a running hunt and let Data Arena wins use the bounty beacon (「就把三跟四也都做好」); 「狩獵本身的時間現在也改成1分鐘就好，其他都要用加時間的那個」; and for the friends playtest mode chose 「公開版關閉，保留隱藏開關」.

OWNER_APPROVED_ADAPTATION on top of GACHA_FULL_EFFECTS_20261109.

- Hunt: a real-time hunt lasts one real minute (`REALTIME_HUNT_BASE_MINUTES` 144 hunt minutes). The HUD shows a 「時鐘 +120 秒」 key while a chrono cartridge sits in the bag; each use takes one from the bag and adds its 288 hunt minutes to the live countdown at once; several may be used. An armed chrono still adds its time at entry. The native (non-real-time) clock keeps its traced 480-minute deadline. The real-time hunt HUD and its loading card show the remaining time in real minutes and seconds (「限時 01:00」), amber under 30 s and red at 10 s.
- Data Arena: a win settles like an AI win without a purse — one ticket 60% of the time, a cup 2–4 more — and spends an armed beacon (its tickets, the Ω shard, and battles/wins or race/faction points on the relay party). An AI tournament title now also pays 2–4 tickets (was 3–10), matching the 2026-11-09 balance.
- Friends playtest: the public site defaults to the real economy (no 8,000,000 bits or 20,000 diamonds, rank-gated shop and hunt, Dex by records). `?friends=1` turns the friends mode on for that device and `?friends=0` off, remembered through the save port (`championshipModernSave:friendsPlaytest:v1`); without a choice, loopback hosts (local play and every browser gate) keep it on. The grant only reaches a save started while it is on.

Verified by `tests/championship-gacha-full-effects-cases.mjs` and a phone-portrait run of the in-hunt chrono key on an isolated port.

Publication: asked whether to commit, open a PR, merge to main and publish, the Owner chose 「是，合併並公開發佈」 (2026-11-10). This authorizes this batch only.

<!-- record-id: GACHA_FULL_EFFECTS_20261109 -->
## 2026-11-09 — Gachapon items act on the partner's own words, and both machines pay a fuller pool

With the five-phase sheet pasted again, the Owner asks (2026-11-09) 「請你先盤點目前遊戲專案中的轉蛋機系統，然後確認這些項目都有新增到轉單及系統中，並且這些道具的作用都有實裝了，轉到以後也都有跟背包連動會加入到背包中」, and mid-batch 「皇家牧場從SsR品項改成UR，跟星際動物園是同樣等級的」. This decides the four items GACHA_ITEM_EFFECTS_20261102 left for the Owner: they are now in, including their effect on awakening conditions (race/faction counters and battle counts are what `evaluateBurstConditions` reads).

OWNER_APPROVED_ADAPTATION on top of CYBER_GACHA_20261029 and GACHA_ITEM_EFFECTS_20261102. No save field, ROM table or native writer changes; items adjust a partner's persistent words, a hunt's inputs or a won match's settlement.

- Growth chips follow the sheet: HP +120 and training fatigue (0x40) cleared; attack +18 and the partner's race counter +15; defense +18 and its faction counter +15; speed +18, wisdom +12 and growth age (0x18C) +15% of its life threshold (never past it; 成熟期 has none); cores α +12/HP +80/affection +10, β +25/HP +180/+25/care mistakes −1, Ω +50/HP +350/affection full/care mistakes 0/all eleven counters +20. Counters come from the three-axis taxonomy (faction = ROM attribute, race = ROM family), so they are the ones evolution reads. After any use the ranch checks evolution again on the partner's next idle step.
- Kept against the sheet: the capacity chip still raises 0x10 by 2 G, because that word is a tournament entry minimum (`battleParty.js`), so lowering it would hurt; individual capacity does not decide ranch room.
- Hunt: the sure wire is one charge — the first partner it ropes this hunt drops at once (a sure capture) and keeps +15% on its four stats. The chrono cartridge gives 288 hunt-clock minutes, which is +120 real seconds of the 200-second real-time hunt.
- Beacons: α also gives every fighter +8 race and faction points; β/γ/Ω also give every fighter +2/+3/+5 battles and wins. Their ticket drops stay at +1/+2/+3/+5, above the sheet's minimum.
- Metals: 艾瑪/貝塔 shards give every stat +10 and +25 on the counter the next evolution lacks most. A catalyst takes the route the player picks; a shard waives at most two unmet conditions (product routes ask for one or two), a whole metal any number; a 時之 catalyst inscribes its family. Tier smelting: any three R shards make a 時之合金碎片, any three SR shards a 時之合金. 成熟期 metals keep feeding awakening as STAGE_REDESIGN_BURST_20261102 decided.
- Bits machine: supply boxes 45% (feed ×10, protein ×3, wound ×5, medicine ×3, a hunt box of bomb, meat bait or mine ×3) into the shop stacks the ranch toolbar and the hunt loadout read; coin pouch 30,000, coin purse 60,000, a basic chip, a hunt cartridge and the α beacon 35%; coin chest 150,000, reshape chip, capacity chip and the two basic shards 16%; one ticket, a 時之礦石 shard and the β core 4%. Stacks stay capped at the shop's 99, the rest paid back at shop price.
- Premium machine: below automation, 10% of each SR/SSR/UR roll is the jackpot slot — coin chest (SR), coin vault 500,000 with protein ×5 or a ticket pack ×2–3 (SSR), a ticket pack ×4–5 (UR). Supplies never enter its main slot; an R chip still brings feed ×5 or protein ×1.
- The royal ranch is UR, like the stellar zoo, with the same forging recipe (5 chips + 10 shards).
- The bag: every tile shows two effect lines and a use/load key; the partner list shows HP/attack/defense/wisdom/speed and how far evolution is; uses pop the stat changes; loaded cartridges and beacons show 「已裝填（下一場自動生效）」 with take-out and go-to-hunt / go-to-battle keys.

Balance, same day. The Owner found awakening too easy and asked for partners to weigh 18–24 G so memory-card upgrades matter, with the ranch adjusted too (「連牧場一起調」), mindful that many partners make phones lag and that the ranch holds 16. After a pace model (one AI match ≈ 3 min: +1 battle, one training of +10 points, 70% wins) showed tier 1 at 8 matches and both tiers at 16 without items (half that with items), the Owner chose 「照提案全部實作」:

- Awakening thresholds are scaled per tier (`awakening.thresholdScale` {1: 2.5, 2: 3}; points and battle counts only, remembered forms still halve): natural pace about 20 matches for tier 1 and 48 in all for tier 2.
- Item energy: shards R 5 / SR 10 / SSR 15, SSR metals 30 (tier 1) / 20 (tier 2), cap 40%; a UR metal still fills. A won AI match drops one ticket 60% of the time (was 1–3), a title 2–4 more (was 3–10); beacons' tickets come on top. With items the model gives tier 1 in about 12 matches and both tiers in about 27.
- Partner weight (`PRODUCT_CAPACITY.partnerBonusG` 6): 18–24 G up to 成熟期, used on the hunt memory card and in the ranch. Rank capacity ×1.375 (88…276 G, about 4 to 12 成熟期), plus 8 G per land expansion tier (up to +64 G), never past the 16 native slots. A hunt's catches come home only within that capacity (`RANCH_CAPACITY_FULL`, release or grow first); the scripted tutorial catches keep their native weight.

Verified by `tests/championship-gacha-full-effects-cases.mjs`, `tests/championship-cyber-gacha-cases.mjs`, `tests/championship-diamond-economy-cases.mjs`, `tests/championship-awakening-raising-cases.mjs` and `tests/championship-hunt-capture-closure-cases.mjs`. Not published: the Owner asked for no push or deploy in this batch.

<!-- record-id: HUNT_BATTLE_TITLE_UNDERLINE_20261110 -->
## 2026-11-10 — The hunt and battle titles show their underline in full

The Owner reports, with iPhone screenshots, that the underline under 選擇狩獵場 is covered, and that the one under 選擇對戰 seems covered too.

Presentation fix only (arcade theme), no gameplay or save change:

- 選擇狩獵場 (GATE_SELECT, HOLO_NAV_R1): the title's tight 1.15 line box let its stroke and drop shadow cover the teal link line, so only the lit node showed. The title gains bottom padding so the whole line sits below the shadow.
- 選擇對戰 (BATTLE_SELECT): the amber slab sits 11 px under the title instead of 6 px and paints above the title's text, so the lower-sitting iOS glyph shadow no longer covers its top edge.

Publication: the Owner directed 「合併並發佈到正式站」 for PR #202. This authorizes merging #202 to main and publishing it through the existing Pages playtest workflow, with the approval hashes of the two changed stylesheets restated. It does not widen the asset set, and it is not a physical-device acceptance.

<!-- record-id: AWAKENING_OVERDRIVE_20261109 -->
## 2026-11-09 — Awakening overdrive: starter egg, tactile cocoon, overdrive training, over-limit burst, sponsor contracts, wild instinct

The Owner asks that the new game's egg hatch in 30 seconds and every later (reborn) egg in three minutes, and to add four upgrades to the awakening raising plan: a three-tap cocoon for the first awakening, overdrive cage training with core heat, a long-press over-limit burst with pre-match sponsor stake contracts, and a hidden wild instinct in the hunt. Same day follow-ups: no automatic burst (「我不要自動爆裂」), real jagged cracks with depth and no eyes in the cocoon, battle team rings replaced by ground shadows only (「就不能給他們個影子就好了嗎？」), the ranch card's › opens the roster on that partner instead of a second sheet, the backpack partner picker is a list with localized names and a lit selection, and the ranch look switch must actually redraw.

OWNER_APPROVED_ADAPTATION over AWAKENING_RAISING (STAGE_REDESIGN_BURST_20261102) and BURST_TRUE_FORM_20261108. Rules and numbers: `docs/contracts/championship/AWAKENING_OVERDRIVE_20261109_ZH_TW.md`.

Publication: the Owner directed 「改好後，如果你自審沒有問題，就commit 跟push並合併到main公開」 (2026-11-10). This authorizes committing, pushing and merging this batch to main and publishing it through the existing Pages playtest workflow, with its two new modules listed and changed source hashes restated. It is not a physical-device acceptance.

<!-- record-id: CM27_ARENA_RING_AND_DROP_HOP_20261109 -->
## 2026-11-09 — The arena keeps its full-size ring, walkable on top with stairs down, and a dropped partner always hops to open ground

The Owner reports that a partner dropped onto the arena (擂台) ring bounces in place and cannot be put there, and that on many cage maps a partner dropped where it does not fit bounces in place instead of hopping to the nearest open spot. The Owner asks for a ring partners can be dropped on and walk down from by its stairs, the original placement (a full-size ring, not a small ring in an empty hall), a large area for partners to stroll, a better floor, and the shop and facility-editor pictures to match.

OWNER_APPROVED_ADAPTATION over OWNER_APPROVED_3D_CAGE_MODEL_CONTACTS_20261021 (definition 26 only) and the product-grid landing hop; the native ring layout and `raising-ground.r1.json` are unchanged.

- Landing hop (product grid only): a partner hopping toward open ground no longer stops on a 3D prop hull (an owned but blocked cell); it continues to the open cell it was sent to. Native owned cells are always open, so native layouts behave as before.
- Arena walk grid (`ranch-three-ground.r1.json`, definition 26): the ring top is open, the rope line around it is blocked, the two stairs are the only way between the ring and the floor, and the floor in front of the ring is open except the ringside table and chairs; 160 open cells (was 66).
- Arena art: the original-size ring stays; the floor is maple parquet with a crimson ring carpet and gold border; a ringside table with bell and belt and two judges' chairs stand on blocked cells. Walk surfaces give the ring top 0.32 and the stairs a ramp, so partners stand on the canvas. The shop and facility-editor pictures are re-rendered from the new model.

<!-- record-id: BURST_TRUE_FORM_20261108 -->
## 2026-11-08 — Burst evolution goes only on the player's press and the burst form fights as itself

The Owner reports that in both the auto battle and the Data Arena manual battle the partner bursts by itself, and asks that it always wait for the player's press; after the burst, its battle moves, element and stats should change with the form instead of only its appearance. Asked to decide the details, the session chose the rules below and the Owner approved them (「照你建議的方式去調整」).

OWNER_APPROVED_ADAPTATION over STAGE_REDESIGN_BURST_20261102; parity runs (burst policy OFF) are unchanged.

- Trigger: the player's partners wait READY until pressed or knocked out. The six-second fallback and the below-30 % automatic burst are removed in the auto battle and in RELAY. The AI side still bursts when its gauge fills.
- True form, auto battle: between actions the combatant becomes the form species: its move list, prelude and movement, its native animation graph and cell boxes, and its taxonomy element. Faction resonance stays the team that started. Its maximum HP follows the form's native HP curve over the partner's own maximum (`burstHpRatio`, capped at 3×, current share kept). Level-based stats stay the individual's. It returns to its 成熟期 the same way after the burst, and the saved HP is always in the partner's own scale.
- True form, RELAY: the active fighter takes the form's relay role (kit, basic attack, element and speed) and its species and HP curve. It keeps its seat, partner power and swimming ability, and is itself again when the burst ends or it is switched out. A rival changes species, element and HP; its kit stays, because the rival AI reads it.
- Which form (Owner follow-up the same day: forms differ per character and per raising; Owner chose 「1」): a partner bursts only into a form it learned on the ranch, chosen as before by `burstPlanFor` (tamer-rank tier, the player's preferred form, else the highest tier). In RELAY a Dex-only or rental fighter, or one that learned no form, never bursts; the generic per-element fallback form is removed. Of several held individuals of one species, the one that learned a form takes the seat. The Dex and both battles read the same table, `product-burst-evolution.r1.json`.
- Balance: damage dealt keeps the tier multiplier (×1.4 / ×1.7). Damage taken is no longer divided, because the form's own HP now carries its toughness. Weakness after the burst is unchanged. A former 覺醒體/究極體 preset fights as its 成熟期 species with the lower HP and reaches its preset strength only after bursting.

Verified by the unit cases in `tests/championship-stage-redesign-battle-burst-cases.mjs` and `tests/championship-awakening-raising-cases.mjs`, including a real auto-battle match and a RELAY match.

Publication: after PR #197 passed CI the Owner directed 「合併並發佈上線」 (merge and publish). This authorizes merging #196 and #197 to main and publishing this batch through the existing Pages playtest workflow, with the approval hashes of its changed sources restated. It does not widen the asset set, and it is not a physical-device acceptance.

<!-- record-id: UNIQUE_PIXEL_MOVE_VFX_20261108 -->
## 2026-11-08 — One pixel style for move effects, and every move its own

After a read-only comparison showed three move-effect looks side by side (enlarged low-resolution original cells, the remade 292-cell pixel atlas, and the Data Arena kit's smooth glow) and that 587 species moves shared about 200 looks, the Owner asked to unify the style and give every move a distinct effect, chose the plan to unify on the remade cells' pixel look, and said: 「那就讓你幫我自行規劃跟製作，總之我要每一招都獨特」.

OWNER_APPROVED_ADAPTATION. This supersedes the 2026-11-05 MOVE_VFX_KIT_20261105 decision that each mode keeps its own look.

- The move VFX kit paints with a pixel finish (flat tones, a one-texel dark outline, stepped light bands, nearest sampling). Every effect stays computed in code: no image file, no ROM pixel, no generated picture.
- `src/data/championship/move-vfx-signatures.r1.json` (generator `scripts/build-move-vfx-signatures.mjs`) gives each of the 666 moves -- species and original-character moves, learnable support moves, Data Arena pool moves -- its own size, volley and path (or combo and swing), trail, closing burst and a sigil glyph drawn from its own seed. No two moves share a look; two moves of one archetype and palette differ in at least two choices; no sigil repeats (tests).
- Nine thrown archetypes join the kit by name: shuriken, crescent, star, bubble, note, feather, petal, snowflake, drill.
- First batch: the Data Arena draws every phase with the move's signature.
- Second batch (Owner 「先做 AI 對戰」): in the AI battle a cell that only the reference atlas has is no longer drawn; the kit draws the move's own effect on that same live effect actor, so the native timing and path stay. Every move also opens its sigil on the ground (skills and signature moves), trails its original-cell shots with its own motif and closes each hit on its own burst. The Dex follows in a later batch.
- Third batch (Owner: the mushroom move must plant mushrooms and burst into spores; 「表現方式也要一樣…每一招都要照著作為參考」; 「外觀盡量一樣但你幫我畫」 after declining a pixel-for-pixel copy of the reference cells, whose record is `ROM_COPYRIGHTED_REFERENCE`): every reference-only cell is remade (`remadeEffectCells.js`) from a written per-family brief (`remadeEffectBriefs.js`, 113 families) and handed back in its place, so the native pool keeps each move's count, positions, timing, turn, scale and fade. Remade cells face left as the native cells do. Concrete things are hand-drawn with the pxl tool in `docs/art/production/move-vfx-drawn-r1/drawn-vfx.px.js` (mushrooms, spore clouds, explosions, bombs, cherries, six missile shapes, a shoal of small fish, hearts, splashes) and generated into `drawnVfxSprites.js`; the Owner accepted the comparison sheets of this round (「這次的還可以」).
- Fourth batch (Owner 「照順序幫我處理呀，然後要合併」): round two of the drawings (48 px explosions without outline, smoke grain, hand-drawn forked lightning, ray hits, gear, bone, alarm clock, cat's eye, ghost, light gate; remade cells widen for larger drawings); the Dex special preview plays the remade cells; the Data Arena kit draws the hand-drawn sprites (a ring of violet mushrooms that burst into spore clouds, explosions, bombs, missiles, fish); hit feel (`battleHitFeel.js`): a shock ring on heavy hits, an RGB split on criticals and a radial rush on signature releases, written on Pixi's own Filter in the manner of pixi-filters (no new package), screen-sized and only while running, off on saver and reduced motion. iPhone-sized battles measured 93–104 MB WebGL against 96–103 MB before this direction; no physical device was available.
- Presentation only: no power, element rule, range, timing, RNG, save or gameplay value changes.

This records the direction and the first batch, not publication: commit, push, merge and deploy keep their own authorization.


<!-- record-id: CHARACTER_ASSET_REPOSITORY_MIGRATION_20261106 -->
## 2026-11-06 — Inventory all character stages and move animation delivery out of the game-site payload

After requesting a dedicated private character-animation repository, the Owner asks to inventory every stage, character number and animation and transfer them completely, referring to the earlier one-gigabyte publication-capacity problem and a separate repository connection. This batch preserves the existing game and its selected artwork while separating source production/archive storage from public runtime delivery.

- Inventory and byte-preserving transfer use the game snapshot `63776034296faa32f3498f94396c0e825403a340`; canonical species/entity IDs, display aliases, original runtime sets, newer reviewed sets and loopback-only partial handoffs remain distinct.
- `Orochi771127/cyber-partner-animation` is the private production/archive destination. Main illustrations, views, drafts and authoring/review records do not become public because they are copied there.
- `Orochi771127/cyber-partner-runtime-assets` serves only the already-public, hash-selected `assets/production/characters/` files extracted from the validated game artifact. The initial immutable delivery directory is `v/63776034296faa32f3498f94396c0e825403a340/`; it does not publish the whole production archive or promote a QA-only animation.
- The game bridge changes URL transport and the final upload partition only. Character pixels, frame rectangles, timing, geometry, game rules, saves and visible title design remain unchanged. Source files stay in the game checkout until the separate backup/removal decision is verified.
- Default source/local and full builds remain available. External publication is explicit and requires a pinned manifest, identical selected source bytes, a verified endpoint, the normal release checks and normal browser verification. The existing public selection/rights gates remain in force.

This records the bounded migration requested in the current session, not completion of new art, proof that every action is finished, a third-party rights grant, or authorization to rewrite repository history.

<!-- record-id: ROYAL_NEW_MAPS_20261103 -->
## 2026-11-03 — The gachapon's royal ranch and stellar zoo become their own Blender maps

The Owner rejects drawing 全自動皇家牧場／全自動星際動物園 as the plain ranch and zoo with extra decor: two new maps in their own files, the barn, silo and trough torn down, the waiting room's hexagon arrangement, stellar elements for the zoo, the royal ranch far more lavish, built in Blender. After the Blender preview: 「是可以啦，但可以再做精細一點，可以有一些動態效果，而且要做成3D地圖……適合網頁遊戲，然後你自己去做測試OK就可以加入遊戲commit 跟push然後整合至main發佈」, and 「你也要確認他會自己餵食，然後跟清理大便」.

OWNER_APPROVED_ADAPTATION. Pipeline and rules: `docs/art/production/ART_PRODUCTION_ROYAL_CAGE_MAPS_ZH_TW.md`.

- Definitions 36 (`championship:2026:cage:royal-ranch`) and 37 (`…:stellar-zoo`) in `productCageCatalog.js`, the waiting room's shape 10 (four hexes), own walk data, GLB and UI pictures; the 36 original definitions and the authoring-locked catalog files are unchanged.
- The simulation runs them by the ranch's (25) and the zoo's (24) original rules; the built-in auto-feed, auto-clean, faster sleep and beast points stay with the edition record by instance id. Each joins only its own kind.
- Saves from 11-02 that placed a royal cage as a ranch or zoo move it onto its own map on load (nearest free four-hex footprint, same instance id; residents respawn on it, food and droppings move to the nearest safe ground).
- Verified: auto-feed and auto-clean events for both maps in the app tests and in a phone-portrait browser run on an isolated loopback port.

<!-- record-id: MA_WEAK_FOUR_SLOT_CYCLES_20261104 -->
## 2026-11-04 — Eleven 成熟期 weak walks play dot's four-slot cycle

dot delivers a 53-package index plus nine more packages (2026-11-04). Every 成熟期 Main12 weak-walk proposal has three to six poses, while the original sequence 12 is two cells at 37/37 ticks. Asked, the Owner answers 「Allow 4-pose cycle」: four sequence positions per cycle, keeping the original 74 ticks.

OWNER_APPROVED_ADAPTATION.

- Bound: MA05, MA07, MA09, MA10, MA13, MA14, MA17, MA36, MA47, MA49 and MA66 play dot's sequence order at 19/18/19/18 ticks. MA66 uses three poses over four slots (A→M→B→M).
- Registration:
  - poses keep dot's shared canvas (offset and scale from each package's `SEQUENCE_MANIFEST.json`), so the motion between them is as delivered;
  - one density per role (median silhouette area against the old one-drawing weak frame), at most density 8;
  - one origin per role, with the lowest pose on the old weak feet line;
  - pixels with alpha below 10 are cleared.
- MA13 uses dot's C2 repair in place of C, whose opaque white wedge is a visible defect.
- Authoring `animation.web-weak-20261104b.json` with `patch20261104Weak`; MA66's patch sits on its KO patch.
- Not bound:
  - MA20, MA37, MA40: the poses do not match the shipped drawing (upright vs crouched, a flat flame shape vs the compact bird, standing vs kneeling).
  - MA11, MA15, MA48: six-pose cycles are outside the four-slot approval.
  - MA35, MA67: dot reports jumps and pending fin roots.
  - AW48 (species-176), AW50 (species-179) and every UL species: they have no reviewed set in the game.
- Archive: 54 new packages, SHA-checked, in `D:/Championship2026-archive/character-animation-art-archive-20261025/drive-delivery-20261104-v2`. R: had 27 MB free.

<!-- record-id: ORIGINAL8_KO_WEAK_MOVES_20261104 -->
## 2026-11-04 — Arena KO for the eight playable originals; MA23, MA31 and MA51 weak moves play two drawings

dot delivers a 20-package manifest and eight extra links (2026-11-04). The Owner directs: dedupe and archive everything, review against the master, three-view and original semantics, play in sequence, and bind only what passes. 「原創 8 角 KO 總覽」 counts as the first appearance approval, but playback, ground, size and meaning are still checked. 「原作時序未知的不要猜」. 「不要以舊圖或單格假裝補齊，也不要為了湊套數混用不一致設計」. 「合併或公開發布前先向我報告具體範圍」.

- Archive: 28 manifest ZIPs plus 10 extra ZIPs and one PNG are in `D:/Championship2026-archive/character-animation-art-archive-20261025/drive-delivery-20261104-v1`, SHA-checked. R: had 0 bytes free, so they move to R later.
- KO: GR39, GR40, GR41, MA65, MA67 and MA69 each get one new static Arena KO frame. MA66 and MA68 reuse their own shipped lying cells (MAIN_B16 cell_09 / cell_10), with no redraw.
  - Each uses the existing `Arena_KO_STATIC_UNBOUND_ONLY` contract.
  - Size: the KO silhouette area matches the role's median Arena walk area.
  - Ground: the bottom of the drawing is the contact point.
  - Format: one WebP page per role, at most density 8.
  - Files: authoring `animation.web-ko-20261104.json` with a `patch20261104KO` block naming its parents.
  - dot's fall key sequences stay archived, because the runtime KO is a hold and the original gives no fall timing.
- Weak move: MA23, MA31 and MA51 get dot's two-pose sequence 12. The two drawings play at the native 37/37 ticks, on the old one-drawing weak frame's size and ground line. Authoring is `animation.web-weak-20261104.json` with `patch20261104Weak`; they leave the known single-drawing Main12 list.
- Held, not bound:
  - MA48 weak move: the original is a flight, but the shipped MA48 set is a grounded bird.
  - MA48 six-phase, MA35 three-pose and MA67 swim: more poses than the two native cells, with no timing for the extras.
  - Every AW/UL package (AW41, AW45, AW46, AW48, AW50, UL09/UL37, UL11, UL12, UL13, UL22, UL25, UL40): dot marks each one HOLD or unplayed.
- UL22 identity: the south-walk package's master `CURRENT_PUBLIC_MASTER_species217.webp` (sha256 b8013deb…) is species-217's Dex portrait.
  - The game shows species-217 as UL22.
  - `database-display.r1.json` stores the pre-reorder native code UL21, and `planUltimateDisplayOrder` renumbers it at runtime.
  - Bind by species id and SHA, never by code.
- Not reachable in normal play yet: the originals are not on the Data Arena relay roster, so the KO was checked through the loopback QA cast.
<!-- record-id: HUNT_TOOL_TIERS_20261103 -->
## 2026-11-03 — One shop slot per hunt tool, upgraded in place; ropes are counted and snap one at a time

The Owner pastes two versions of a phase brief with six phone pictures of the hunt shop (2026-11-03): tools of the same kind (捕捉繩 α/β/γ, 手槍 α/β, 記憶卡 32G/64G/96G…) take a slot per tier and old tiers stay in the hunt menus. Every same-kind tool becomes one slot upgraded in place, in the shop, the bag and the hunt loadout and dock; ropes become counted (持有 X/99) and a rope worn to nothing spends one and the next is tied on; the memory card becomes one card with sizes past 96 G. Asked, the Owner answers 「第一個問題沿用原本設定」 (ropes keep the ROM durability, not the brief's new numbers), leaves the gear model-upgrade fee to the implementer, and hands over the rest including the screenshots. After the report the Owner answers 「請你自我審查沒有問題就commit、push然後整合進main部署」, which authorizes this batch's push, merge to main and publication after a self-review.

OWNER_APPROVED_ADAPTATION. The ROM shop table, the native rope writer and its wear stay as traced; `src/championship/shop/huntToolTiers.js` groups the rows.

- Families: four rope colours (three tiers), six guns, three wires, meat, decoys, mines and traps (α→β), and the memory card. The family's stock sits on its current tier's row only; save `shop.toolTiers` (family → tier) and `shop.ropeWear` (the rope in hand's remaining durability, per-mille). Bombs, lights, poison and paralysis meat are different items, not tiers, and stay single.
- Old saves: each family takes the top tier held; ammo of all tiers is added up (cap 99); a rope held as 1/1 becomes 15 ropes of that tier; the last memory card held wins.
- Ropes: buying a colour or the next tier pays that row's ROM price once and adds 10 ropes; ropes already held move up 1:1. Refill per rope 20/35/50, 80/110/150, 200/260/320, 450/600/800 Bits. Durability per tier is the ROM value. Wear carries from one pull to the next; a snap spends one rope, the next is ready after 0.25 s (it replaces the 15 s overheat in normal hunts); the last of a colour hands over to the best other colour; with none left the rope key sells five (1.5× the refill price). The loadout ties on the best colour held.
- Gear: the β model costs about thirty β units (five for the traps): pistol 300, rapid 600, sleep 1,500, paralysis rifle 3,000, shotgun 3,600, paralysis shotgun 7,800, standard wire 900, magnetic 3,300, electric 12,000, meat 2,400, decoy 24,000, mine 24,000, trap 44,000. Every α unit becomes β 1:1.
- Memory card: the ROM starts the player with the 32 G card, so the card runs 32 → 64 (4,850) → 96 (9,850) for Bits, then 128 / 160 / 200 / 256 G for 150,000 / 350,000 / 800,000 / 1,800,000 Bits or 300 / 500 / 800 / 1,200 test diamonds (the friends-playtest diamonds; the land +8 G per step added on top until 2026-12-24).
- Self-review fix before publication: a refused emergency bundle (too few Bits) no longer leaves a never-bought rope colour unlocked.
- Not done: a rope-snap sound of its own (the existing denied cue plays); the hunt loadout keeps the catalog's rope names (基礎捕捉繩 γ…) while the shop says 捕捉繩 γ.

<!-- record-id: AUTO_CARE_3D_20261103 -->
## 2026-11-03 — Auto-care as 3D machines: a patrolling cleaning robot, a meat-throwing feeder, one hour per core

From a phone ranch screenshot (two flat device pictures on the floor and a 「⚙️ 全自動飼育運轉中（自動給食・自動清掃）」 banner over a partner, while another partner showed the hungry bubble with 99 meat in the bag and nothing was thrown) the Owner pastes a five-phase brief, then adds 「扭蛋的道具很醜耶，請照上面的做」: remove the floor pictures and the banner; build a 3D cleaning robot and a 3D feeding tower in Blender 5.2; the robot strolls the cage and every connected cage and drives to droppings; the tower lobs one piece of meat at a partner showing the hungry bubble and takes one 餵食 from the bag; the cores become consumables lasting one hour each (duplicates extend or run in other cages, 皇家雙效核心 runs both); a curious-partner / ride easter egg; tests, `npm run test:ci` and four phone screenshots; no push or deployment.

OWNER_APPROVED_ADAPTATION (`gacha/ranchAutomation.js`, `gacha/cyberGacha.js`, `raising/autoCareMachines.js`, `presentation/ranchAutoCareProps.js`):
- Items: 奈米掃地機器人 (SR), 智慧自動餵食機 (SR) and the new 皇家雙效核心 (SSR, both machines; furnace recipe 5→8 chips, 4 shards). The premium machine's SSR automation share is now split between the dual core and the royal ranch (0.75 % each of all pulls; it was 1.5 % for the royal ranch alone). Bag and gacha icons are rendered from the same Blender models.
- Consumables: deploying a core on a placed cage uses it up and runs its machine(s) for 3600 s; another core on a running machine adds 3600 s, at most 24 h. The save keeps `cyberGacha.runs` (seconds left per cage instance and machine). Cores still mounted in an older save go back into the bag once; a cage removed from the layout gives back one core per whole hour left. Nothing is unmounted any more.
- Time: runs count down by real play time on the ranch (the ranch simulation's own frames), not while the game is closed. A feeding tower with no meat holds its time.
- Cleaning robot: stands on the cage's lower-left floor (its main walkable component), strolls the whole walkable cluster it can reach (connected cages through open passages, `navigation.component`) at 0.8 world units/s, locks on to the nearest dropping (green flash, radar ring, 「!」), drives at 2.0 units/s, sweeps for 0.4 s and pays +50 bits. A dropping on an obstacle is swept from the nearest floor within 64 px.
- Feeding tower: at the lower-left corner; for any partner of its cluster showing the native hungry bubble (status 3, growth flag 418) or at the native hungry satiety, it turns 0.2 s with a squash, lobs one bone-in meat on a 0.55 s arc with a gold dotted trail, and on landing takes one 餵食 (shop record 0) and feeds the partner to full with the 2.4-affection auto-feed (heart, −1 on the meat pop and on the toolbar key). With no meat it throws nothing and its tag reads 缺肉待補.
- Easter egg: an in-training or rookie partner the robot passes shows a 「?」; an in-training partner hops on its lid for three seconds now and then (18 % of meetings, 24 s cooldown per partner).
- Ranch UI: no banner and no floor pictures. A small translucent drawn tag (CSS icon + 58:42) floats over each running machine; a tap opens its time left and 「續航 +1 小時」. Bag, gacha screen and facility editor show 「部署 1 小時 / 延長 +1 小時」 and the time left.
- Machines draw in the ranch's Three scene (shared depth, light and shadow) from `assets/production/items/auto-care-3d-r1/*.glb` (`scripts/blender/build_auto_care_3d_props.py`), with built-in meshes of the same shape until the models load. Royal cages keep their built-in instant feeding and cleaning unchanged (another session owns their new maps).
- Machines use their own seeded random stream; the gameplay RNG and the native raising sequences are unchanged.

<!-- record-id: GRMA_WALK_BOUND_FIX_20261103 -->
## 2026-11-03 — Walk jumps, Main17 stand/lie flip and MA01's floating walk fixed with existing frames

A frame-level audit of the 107 shipped 成長期/成熟期 sets compared the flagged clips with the original cells. In the original, the walk (sequence 2) keeps both cells on the ground, and Main17 (bound weak idle) holds two near-identical standing cells (37/28 ticks). Several sets break this. The Owner chose 「Fix now with existing art」.

- Re-bound from frames each role already ships; no pixel changes. Each role gets a new authoring file `animation.web-patch-20261103.json` with a `patch20261103` block naming the clips it replaces; the parent authoring files are untouched.
- MA02:
  - General walk and run keep their two grounded ends. The two middle drawings jumped and tumbled in the air.
  - Arena R and L drop their airborne middle frame.
- MA15 Arena DR/DL and MA21 Arena D drop the airborne middle frame. Every shortened clip still alternates two distinct drawings.
- Main17:
  - GR03 now plays its two standing bound-idle drawings at 37/28 ticks.
  - GR37 holds its one weak-sitting drawing for 65 ticks; no second sitting drawing exists.
  - Both used to alternate standing and lying flat.
- MA01 walk/run floated 6.5–10.5 native px while every other General clip stands on the pivot. One offset per clip grounds them and keeps the step bob.
- Left as they are:
  - MA02 Arena DR/UR/UL/DL: the first and last frames are the same pose, so removing the jump would leave a slide. These need a new grounded drawing from dot.
  - MA13: its mid-step lift is a real heavy stride.
  - GR26: the whole set sits about 5 px above the pivot in every clip, a consistent offset rather than a broken walk.
- `tests/championship-weak-walk-pose-cases.mjs` keeps these clips grounded and Main17 standing, and pins the four remaining MA02 headings.
<!-- record-id: STAGE_BODY_SIZE_GR_MA_20261103 -->
## 2026-11-03 — Body size follows species and biology, not stage

From a ranch screenshot the Owner asks 「全遊戲的角色的大小再幫我檢查一次…同一個時期的，像那個狼怎麼會比龍大？」. Measured at idle (S = √(height × width), native px), the redrawn Growth and Mature art had drifted from the original relative sizes. Mature ran from 24 to 50 (2.1×; the original idle cells span 1.76×) and Growth from 13 to 33 (2.5×). In the screenshot MA21 角暴龍 showed at 47, MA11 風刃狼 at 40 and MA34 熔岩龍 at 30.

The Owner first chooses 「A 依原作比例收斂」 and asks whether it will blur the art. Then come 「有的太大的可以再縮小一點」, 「縮小一點點就好…讓彼此大小稍微有一點差異，但是又不會到那種落差很大」, 「像數碼寶貝，機械暴龍獸，跟戰鬥暴龍獸就有體型差異，然後機械邪龍獸也是很大一隻」 and 「不是那種究極體就很大，而是要依照他們的物種然後可能生物性啊，來調整大小」. Offered size classes, the Owner answers 「A」. After reviewing the 157-partner class sheet, the Owner answers 「可以，套用」.

OWNER_APPROVED_ADAPTATION (`stage-body-size.v1.json`, `stageBodySize.js`):
- Growth: one band. Relative size comes from the original first idle cell (`character-main-zero-scale-candidates.json`, nativeVisibleSize); target = 20.2 × relative^0.7, within 0.8–1.1×. Result 17–22.
- Mature, Awakened and Ultimate share one ruler: target S = 40 × class × personal variation. Classes: small 0.75, humanoid 0.88, standard 1, large 1.15, giant 1.35. The personal variation is the original idle cell relative to its stage, ^0.3, within ±5 %. The stage no longer sets the size, so a large Mature dragon can stand taller than a humanoid Ultimate.
- Classes (`sizeClass` in the table) were assigned by each partner's species and biology:
  - small 8: e.g. 白靈貓, 小鋼豆.
  - humanoid 50: e.g. 白天使, 戰暴龍, 黑鎧龍.
  - standard 34: e.g. 風刃狼, 火九尾.
  - large 48: e.g. 角暴龍, 熔岩龍, 機暴龍, 紅機龍.
  - giant 17: e.g. 毀滅龍, 海島鯨, 長毛象, 海皇龍.
- Sharpness: no partner is enlarged more than 1.5× beyond its live scale, and shrinking never blurs. At 1.5× no partner is less sharp than art already live (about 2.1 source px per native px at the least). The review sheet showed a 1.3× limit. In the ranch check MA34 熔岩龍 then still read the same size as the wolf, so the limit was raised to 1.5× on that measurement. 19 large or giant partners whose art is drawn small still stay below their target, e.g. MA67 極光鯊 38 of 46, UL04 拋錨王 48 of 55. They need larger art to reach it.
- Dex heights and weights follow the new body. Growth keeps its stage base. From Mature up, heights use one shared ruler (stage base MA 2.6 / AW 3.0 / UL 3.4 m × (idle height / shared median)^1.6), so 角暴龍 3.3 m, 機暴龍 3.35 m, 戰暴龍 2.65 m, 毀滅龍 4.6 m.
- Applies wherever the stage body size already applied: ranch, hunt and battle geometry, reviewed General art, title parade. Data Arena still sizes by role height.
- Any partner the Owner later wants larger is an explicit exception in the class list.

<!-- record-id: INFIRMARY_REALTIME_HEAL_20261103 -->
## 2026-11-03 — Infirmaries heal on real time; cage shop copy fixed

The Owner reports 「我把我的夥伴丟進去他不會回血耶」 (小焰 at HP 57/1090 in the mini infirmary). Cause: the infirmaries heal on the partner's age clock, mostly in the 22:00 overnight settlement. On the real-time clock a 成熟期 partner ages one unit per twenty seconds and there is no overnight settlement, so the mini infirmary healed about 16 HP a minute (a full heal took over an hour; the NATIVE clock heals fully in about two minutes). Offered real-time healing or the native speed, the Owner chooses 「A，日文說明一起修正」.

OWNER_APPROVED_ADAPTATION, REALTIME_V1 only (`time/realtimeClock.js`); NATIVE and the overnight writer stay as traced.

- The mini infirmary (15), the hot spring (18) and the infirmary (28) run their condition commands once a real second at their native intervals. Each HP step heals delta/2400 of the maximum HP, so at any maximum a partner is full in about ten / four / seven minutes. Stress and affection keep their native steps. On the real-time ranch these cages skip the age-clock copy of the same commands.
- A partner that has collapsed gets up once its HP is above 10 %, as it does natively.
- Shop copy: the Japanese, Thai and Vietnamese descriptions of the research lab, hospital, gas room, both infirmaries, hot spring, zoo, ranch and ring all said 「defense up」. They now name each cage's effect. The zoo and ranch say 「beast family up」 in all five languages (DIAMOND_ECONOMY_20261102 replaced their automatic care with beast training).

<!-- record-id: HUNT_FOUR_FIXES_20261103 -->
## 2026-11-03 — Hunt: no ??? card, a bound partner is pulled from anywhere and never freezes, HD-2D shadows, no sliding on one drawing

The Owner pastes a four-phase brief from phone testing on 南橋峽谷 and 波浪海岸 (2026-11-03): remove the all-??? target card and the 「◎ 輕觸夥伴查看」 capsule; fix partners that freeze and cannot be pulled, above all near the bottom hint and dock; replace the flat black disc with two-layer HD-2D shadows; stop partners sliding on one drawing while they walk, flee or struggle; prove it with tests and three phone screenshots, no push or deployment. After the report the Owner answers 「Review first」, then 「請你自我審查沒有問題以後就commit 跟push然後整合至main發佈」, which authorizes this batch's push, merge to main and publication after a self-review.

OWNER_APPROVED_ADAPTATION. The native rope controller, AI states and capture rules stay as traced; the product layer wraps them.

- The target card and capsule are gone (the analyzer plug-ins are gacha chips now). A tap belongs to the tool in hand.
- Rope: once a loop is on a partner, a press anywhere on the field pulls the nearest bound partner; the drag is read from the press point as if the finger had landed on its rope anchor. Scripted tutorial partners keep the exact hit test.
- Watchdogs (`HUNT_FIELD_WATCHDOG`): a bound partner nobody pulls for 3 s slips its loop and runs on; a walker that cannot move for 1 s drops its goal (a partner wedged in a blocked cell steps to the nearest standable one); non-finite input or positions are ignored or restored; roaming goals keep 10 tiles clear of the map's bottom edge. The camera eases after a roped or bound partner that leaves the middle of the screen (12 % sides, 20 % top, 25 % bottom).
- Shadows (Hunt Three maps): a feathered contact ellipse (centre 0.45) plus the partner's current frame laid on the ground along the map's sun (0x120e1a, 0.30; 0.16 at night), turned to face the light. Found and fixed: reviewed partners' frame snapshots lacked the native frame authority, so Hunt dropped to its 2D fallback whenever one spawned.
- Motion: reviewed hunt loops run on their own clock instead of restarting with the shorter native loop (99 partners were cut short); flee and bound-escape sequences play 1.6×; a one-drawing walk or struggle borrows the same character's animated move or hurt clip; anything still on one drawing hops with squash and stretch while moving, shakes with sweat while bound, and shows blinking stars when downed; runners lean and kick dust. Audit: `scripts/qa/hunt-motion-binding-audit.mjs`.

<!-- record-id: AW_UL_TAKEOVER_20261103 -->
## 2026-11-03 — Claude takes over Codex's AW/UL release; web-sized AW23 and species 196

The Owner asks 「那你不能把Codex的接過來，由你來做嗎？我的覺醒體、究極體，新的角色動作動畫美術動作都還沒有上線。請你處理。」 and then 「你要用適合網頁遊戲的圖檔跟規格」. This hands Codex's open PRs #158 (GR03/GR16 Walk8, GR14/GR15 normal idle) and #159 (AW23, species 196) to Claude.

- Both are merged onto current main. Contracts take main's rows plus the branches' own additions, with the release-boundary baseline moved forward to main's selection. Codex's branches and worktrees are left as they were.
- Web delivery: AW23 and species 196 shipped one image per frame (16 MB and 24 MB). Each set is now repacked to the 2026-10-28 web spec as per-mode WebP pages with exact alpha and every frame at 28 dB or more.
- Painted frames are kept at no more than 2× the density-4 game grid, the 2026-11-01 sharpness rule. Species 196 (stored at density 12 and 32) is resampled once to density 8, at unchanged on-screen size; AW23 is already at density 8.
- Result: AW23 5.9 MB, species 196 3.7 MB. AW23's Arena still decodes to 45.6 MB, in the range of the live AW28 (reported, not shrunk).
- Not included: the other UL and AW coverage sets are dot first-pass sources with recorded heading, limb and identity defects (`AW_UL_RELEASE_TRIAGE.csv` in the R progress folder). They are not published wholesale; each needs its own review.

<!-- record-id: MA24_WEAK_WALK_20261103 -->
## 2026-11-03 — MA24 weak walk plays two drawings instead of sliding one pose

The Owner's 2026-11-03 animation brief reports partners translating across the ranch in one fixed pose (screenshot height suggests MA24, species-090) and directs: bind the two new MA24 weak-walk keys already archived on R 「在正常發布候選中完成綁定與測試」, check other characters for the same problem without forcing special states onto the normal walk, and 「符合來源／權利、完整測試、CI 和正常畫面驗證後，依專案流程整合 main 並公開發布」. This entry covers only that MA24 change.

- Cause: on the ranch the native raising actor plays sequence 12 (weak walk, cells 16/17, 37/37 ticks) while HP is above 10 % and at most 20 % of its maximum (`nativeRaisingActor.js`), and the body keeps moving. MA24's reviewed set resolved sequence 12 to a one-drawing `weak_move` alias, so the body slid in one pose.
- Fix: the two keys from `character-animation-art-archive-20261025/ma24-main12-20261103-task2` (ZIP sha256 3a4b92e0…; dot's own MA24 drawing, same 256 canvas, origin [128,220] and density 4 as MA24's other General cells; not a separate Owner art approval) become an explicit `main:12` clip at 37/37 ticks. Web page per the 2026-10-28 delivery spec (lossless, the lossy page failed the gate); authoring `animation.web-v3-ma24-main12-20261103.json`, web-v2 untouched. The healthy walk is unchanged.
- Same structural problem, still open: 53 other selected 成熟期 sets hold one drawing for sequence 12 (listed in `tests/championship-weak-walk-pose-cases.mjs`, which only lets the list shrink). They need their own second drawing; none is replaced by the healthy walk.

<!-- record-id: DIAMOND_ECONOMY_20261102 -->
## 2026-11-02 — Diamonds close the loop: shop cages lose free automation, gachapon automation, land 20 → 100

The Owner pastes a four-phase brief (2026-11-02): remove the free 「自動餵食／自動清大便」 from the cages sold for Bits and put ranch automation into the premium machine and the 5-in-1 furnace; expand the facility layout from 20 to 100 cells, +10 per 1,000 diamonds; add a fixed-content founder box to the shop; prove it with `npm run test:ci`, new tests and three phone screenshots, with no push and no deployment. Asked four questions, the Owner answers: give the shop ranch and zoo beast-family training; each land step adds +8 G to the hunt memory card (the 16-partner ranch pool stays); auto-feed is the full-meal +2 affection plus 20 % (2.4, carried in tenths); the founder box condition is left to the implementer (chosen: the first tournament medal, since the Owner was unsure the tamer rank is still visible). Mid-batch the Owner adds 「商品圖…cli給codex讓codex用Gptimage來生成」 (done: five item icons in `assets/production/items/ranch-automation-r1/`) and an item health check, then 「星核那個道具其他任務的agent會處理」, so the 星核 (supernova) family is left alone and never used by the new recipes. After the report and phone screenshots the Owner answers 「先 commit」, then 「請你自我審查一次沒有問題，就push並整合至main發佈」, which authorizes this batch's push, merge to main and publication after a self-review.

OWNER_APPROVED_ADAPTATION. ROM tables and the NATIVE overnight writer stay as traced; contract `docs/contracts/championship/DIAMOND_ECONOMY_20261102.json`.

- Bits shop zoo (24) and ranch (25): the product no longer shows or runs 「自動餵食與清潔」 (real-time play never ran it; the NATIVE overnight writer keeps it for parity replays). The real-time ranch trains the beast family there (`PRODUCT_CAGE_PROGRAMS`).
- Gachapon: SR 智慧自動清掃核心 (+50 Bits per clean, no care mistakes), SR 智慧自動給食核心 (feeds a hungry partner to full, +2.4 affection), SSR 全自動皇家牧場 and UR 全自動星際動物園 (editions of the ranch and zoo: both cores built in, sleep 30 % faster, +3 beast points per training, gold frame and a 「全自動飼育運轉中」 ranch badge). They take the top 15 % of each SR/SSR/UR category roll; the furnace forges each from fixed chips and shards.
- Land: 20 → 100 cells, +10 per 1,000 diamonds, saved at once, with a gold hex wave; the diamond wallet is the public build's existing wallet (cap raised to 9,999,999).
- Diamonds for players who never pay: story chapter first clear 300, tamer rank 1–9 300–500, encyclopedia 10/25/50/100 200–500, the founder box 1,000.
- Self-review fixes before publication: auto-feed affection carries drop partners no longer held; the furnace never melts SSR/UR chips; the hunt's land bonus can never block a hunt; a story chapter's diamonds show a toast; the land purchase and the wallet label keep 「測試鑽」 and 「沒有真實付款」 in all five languages, because these are still the friends-playtest test diamonds (CYBER_GACHA_20261029) (wording replaced on 2026-12-24) and the Friends playtest gate checks that wording.
- Not done: raising the 16-partner ranch pool; real payments; the founder gold frame on the brag card itself.

<!-- record-id: STAGE_REDESIGN_BURST_20261102 -->
## 2026-11-02 — 成熟期 is the main form; 覺醒體 become battle-only burst evolution

After the evolution inventory, the Owner proposes (2026-11-02) 「怕大家都只想用究極體，所以就集體可不可以變成一個所謂的爆裂進化就是在戰鬥中可以進化…把究極體跟覺醒體加在一起統稱覺醒體。讓大家多使用的是成熟期」, asks that hunt maps, free battles, title matches and championships, the encyclopedia's evolution routes and conditions, and the gachapon evolution metals and shards follow it, accepts the stage-redesign proposal (kept with the private art and audit material, outside the repository) and its six recommended values, and directs 「好，可以實作」.

OWNER_APPROVED_ADAPTATION. ROM growth, hatch and evolution functions and tables stay as traced; the product layer wraps them.

- Natural growth: 幼年期 I → 幼年期 II → 成長期 → 成熟期, which is the end. 成熟期 neither evolves nor reaches the end of its life; rebirth is the player's choice (roster 轉生). A fresh egg hatches a 幼年期 I species (pool 8–19 instead of the ROM's 8–27). Three appended branches: B106 → B212 and B212 → GR24 (both could only wait for their lifetime) and GR30 → MA30 (MA30 had no source). `product-growth-adaptations.r1.json`, `productGrowthRules.js`, `productGrowthPolicy.js`.
- 覺醒體 (burst forms): tier 1 = the former 覺醒體, tier 2 = the former 究極體. Each 成熟期 bursts into the forms of its own former evolution routes (at most three 成熟期 per form). Burst stats = the partner's own × 1.4 (tier 1) / × 1.7 (tier 2); once per battle, about 3 rounds / 20 s, then a short weakness. Tamer rank 4–5 allows tier 1, rank 6+ tier 2.
- Unlock conditions are the former evolution conditions; former lifetime-only routes use the standard ones (tier 1: race counter ≥ 30 and 8 battles; tier 2: race counter ≥ 60, 16 battles, win 50%). SSR metals unlock a tier-1 form, UR metals a tier-2 form; three shards of one family fuse into the next rarity.
- Opponents that were 覺醒體/究極體 start as the 成熟期 that bursts into the same form; the five title fixtures restricted to 覺醒體/究極體 accept a 成熟期 with that tier unlocked. Hunts no longer spawn 覺醒體 (each entry becomes a 成熟期 that bursts into it); capturable species absent from every map are placed by element, race and gate fee.
- Saves: a partner that is already 覺醒體/究極體 returns to its 成熟期 ancestor with that form unlocked.
- Real time (same day): natural growth to 成熟期 takes about 1.5 days, offline included up to 12 hours; offline never causes sickness, hunger or death. (The offline part is replaced by `RANCH_AWAY_TIME_20261218`.)
- Real-time clock (REALTIME_V1, `src/championship/time/realtimeClock.js`; Owner 2026-11-02 「時間要改成跟現實世界一樣」「取消快轉」): the ranch clock is the device's local time and the calendar keeps eight days a season (about eight real days). No 22:00 day end; 22:00-07:00 is a night nap in which a touch, feeding or treatment wakes a partner for ten minutes, and the End Day entry becomes 「讓拍檔休息」. Age runs at 0.5 / 0.8 / 0.533 / 0.1 native units a second for egg / 幼年期 I / 幼年期 II / 成長期 (about 2 min / 30 min / 3 h / 32 h), 0.05 from 成熟期 for care pacing. A hunt keeps its own 480-hunt-minute countdown. Up to 12 hours count while closed, as age only and never past the end of a stage, so an evolution waits for the player. The field is lit for morning / day / dusk / night. `?clock=native` keeps the fast clock (since 2026-12-20 on this computer only); tests and harnesses default to NATIVE.
- Awakening raising (Owner 2026-11-02, approving the awakening plan with his decisions: 「不要剝奪玩家養成更高階的型態的樂趣」; then 「後台自己有這些資料，但是玩家他們要能夠理解的」): burst forms are raised on the ranch and learned in a first-awakening ceremony there (tap the crest that glows from 80 % and flashes at 100 %; hex shell, then the learned card; a tier-2 form plays through its tier-1 form), registered in the encyclopedia and shown on the ranch for ten minutes; a learned look can be kept on the ranch at any time. No tamer rank gate. Progress = the form's own conditions plus item energy: shards +8/+15/+25 %, SSR metals +50 % (tier 1) / +30 % (tier 2), items at most 60 %; a UR metal fills the form and lifts its rebirth gate. Rebirth keeps learned forms; core-transcendence stars (bond ≥ 80 and one SSR/UR metal each, at most five) count as rebirths; the account remembers learned forms and halves their point and battle thresholds. Battle: the player's partner waits for the player's call when its gauge is full (six seconds at most, at once below 30 % HP); damage taken below 30 % HP fills the gauge ×1.5, bond adds up to 20 %; opponents warn from 80 %; bloodline colours and perks (艾瑪 gauge +20 %, 貝塔 no weakness, 時晶 +4 s, 時鋼 heal 15 %, 時輪 quicker cooldowns/actions, 星核 multiplier +0.1). Real-time ranch training: entering cages trains at most once per five minutes, staying trains every five minutes, a battle or hunt adds one (a minute after the last at the earliest); each point family's best cage gives +10. Players read one progress bar and one or two plain hints per form (where to train, battles left, stars needed), never the raw conditions. The relay uses each ranch partner's own learned form and bloodline.
- Gacha metal health fixes (Owner 2026-11-02 「修」 after an item health check): the bag's metal note follows the awakening rules (on a 成熟期 「催化進化」 adds awakening energy: shards +8/15/25 %, SSR metals +50 %, tier 2 +30 %, items stop at 60 %, a UR fills it and waives the rebirth gate) instead of the old SSR/UR unlock wording; near the 60 % cap a metal's button and receipt show what it really adds; the metal card names the bloodline it inscribes with its perk (超新星金屬 → 「星核：爆裂威力更強」).
- Art-only originals in the Dex (Owner 2026-11-03 「A」: show their data; then 「把角色美術，跟雷霆戰狼（覺醒體）的覺醒體拿掉，然後也是幫他們重新分配命名，就是雷霆戰狼系列的」): the six without motion art (B215, AW52, AW53, UL40, UL41, UL42) show their planned faction/race/element, height and weight, moves (five-language names in product-species-originals) and planned evolution/awakening links, marked 「動作圖製作中，暫未開放取得」; they are still not obtainable, raised or fought, and no previews play. The separate 「角色美術」 filter is gone; they sit in their own stages. The thunder wolf line is renamed B215 閃電崽, GR41 迅雷貓狼, MA69 雷霆戰狼, AW53 雷刃狼王, UL40 天雷霸狼.
- Playable original characters (Owner 2026-11-03 「正式開放成可玩角色」, then 「先開放有動作圖的，其餘五隻等補圖的再接上」; names 「星河山豬…取個進化型的名字，星核豆獸的豆豆也拿掉」): GR39 星塵豬, MA65 隕甲豬, AW52 星爆豬王 and 星核豆獸 (its first move 星豆彈跳). The eight with motion art (231 GR39, 232 MA65, 234 MA66, 235 MA67, 236 MA68, 237 GR40, 239 GR41, 240 MA69) are playable with the 10-29 provisional numbers: reached only by evolution (never in hunts), registered in the book after the two product forms (226 slots), raised, burst and fought like any partner. Each reads a same-stage, same-race native behavior donor for traced per-species rows (timing, cell boxes, cage reactions, eligibility rows) and its own record, lifecycle, branches and moves (records 596+, a donor move's effect banks with its own numbers and five names); its reviewed motion set is its only art. Their 10-29 branch positions decide evaluation order, while completed-route history keeps every native branch in its native slot. The new 成熟期 get awakening forms after every native base under the same fan-in cap (MA65 has only AW37 until AW52 has art). The three new 成長期 are drawn at the 成長期 body size (Owner: 「他們的大小好像太大了」). B215, AW52, AW53, UL40, UL41 and UL42 stay art-only until their motion art arrives. Not yet: password/link codes, Data Arena kits.
- Night disturbance (Owner 2026-11-02, asking that waking partners at night 「會讓他們不開心，然後會有一個叫做育成妨礙。也會影響進化類型」, then 「照這樣做」): under REALTIME_V1, waking a sleeping partner between 22:00 and 07:00 by handling it (a tap, the hand, a carry) counts as 育成妨礙: +1 on the native care-mistake count (narrow 0x3D, at most 7; the lifetime evolution routes that need 3-4 read it) and affection -5, with an anger emote and a notice. Feeding and treatment wake it without a penalty. A woken partner stays awake ten minutes, so it is counted again only after it falls asleep. The encyclopedia's care-mistake condition is labelled 「育成妨礙」.
- Data Arena relay (Owner 2026-11-02 「時鐘做完再做競技場的爆裂」): the relay roster no longer offers stage 5/6 entries or alternate forms (a saved pick of one becomes the 成熟期 that bursts into it). A 成熟期 fighter, and a 成熟期 rival, fills a burst gauge from damage dealt and taken and bursts once a match into its first tier-1 form with the battle rules (×1.4 for 20 s, then ×0.85 for 5 s); the hex shell closes and breaks open in 0.6 s without stopping the match, the call-out and HUD name the form, and switching out ends the burst.

<!-- record-id: GACHA_ITEM_EFFECTS_20261102 -->
## 2026-11-02 — Every gachapon item says what it does, and does it where it is used

With a pasted proposal for the 18 chips and the evolution metals, the Owner asks (2026-11-02) 「請你先盤點，目前轉蛋機可以得到的道具作用跟項目然後把作用都實裝到遊戲裡頭」 and to settle the metals with the evolution session. That session's STAGE_REDESIGN_BURST_20261102 owns metals, shards, catalysis, bloodlines and the real-time clock, so this batch covers chips, hunt cartridges, bounty beacons, supplies and the machines' prize tables. After the report and phone screenshots, the Owner answers 「Commit 並開 PR」 (PR #150) and then 「合併上線」, which authorizes the merge to main and publication.

OWNER_APPROVED_ADAPTATION on top of CYBER_GACHA_20261029. No save field, ROM table or metal rule changes.

- The bag, the hunt loadout and the battle menu spell each chip out from its own numbers (`gachaChipEffectLines`); the stat values on main are kept.
- Hunt cartridges load and unload on the hunt loadout, bounty beacons on the battle menu (`disarmGachaItem` returns a loaded one to the bag). The hunt HUD shows the loaded cartridges.
- The rare lure also calls one partner of the field's rarest candidate (lowest table weight, then latest stage) after the native actors (`appendNativeRareLureActor`). The Ω beacon also drops one random metal shard.
- The reshape chip writes a personality the player picks from the eight traced ones (8, ？？？, has no battle table).
- Bits machine: supplies 45%, R chips 27%, coin bags 20% (30,000 / 60,000 / 150,000 / 500,000), one ticket 1%; metals unchanged (R 6%, SR 1%). An R chip from the premium machine brings feed ×5 or protein ×1. Supplies a full stack cannot hold come back at their shop price.
- Left for the Owner: larger chip numbers, chips adding race or faction counters, cores lowering care mistakes, and beacons adding battle counts. These would bypass the burst-unlock gates or distort the ROM battle record.

<!-- record-id: NO_PAGE_PINCH_ZOOM_20261102 -->
## 2026-11-02 — Two fingers never zoom or drag the page

With a screenshot of the iPhone home-screen app, its prologue slid off screen, the Owner asks (2026-11-02) 「為什麼我用iPhone 將網頁加入主畫面，變成網頁app後我可以用兩指，然後讓那個畫面的頁面跑掉」. Told that iOS ignores `user-scalable=no`, that only the Data Arena cancelled the gesture, and that the fix would block page zoom game-wide, keep the ranch's and the cage editor's own two-finger zoom and cost low-vision players page zoom (the game keeps its text-size setting), the Owner answers 「1」: fix it, then commit, push, merge to main and publish.

- Supersedes the 2026-10-11 mobile-touch rule that kept pan and pinch on the page (`touch-action: manipulation`).
- `mobileTouch.css`: `html { touch-action: pan-x pan-y; }`; `main.js` cancels iOS `gesturestart` / `gesturechange`. The viewport meta is unchanged.
- Canvases keep `touch-action: none` and receive both fingers as pointers, so the ranch and cage editor zoom as before.
- Input only: no pixel of the title, logo, main menu, letter or prologue changes (`scripts/qa/title-zero-diff.cjs`).

<!-- record-id: SHOP_PURCHASE_POLISH_20261102 -->
## 2026-11-02 — Shop purchase: a toast that leaves, cards that stay still, the bits coin, a compact detail card

From a phone screenshot of the shop the Owner reports (2026-11-02): 「商店內，我買東西的時候後面都會跳動一下，然後附圖中有一個已購買什麼什麼的都會擋住後面的按鈕他應該是買完東西就要消失可能停個1秒2秒就要消失」; 「上方有一個持有多少的位元幣他那個錢幣的圖片跟我們的位元幣的圖片是不一樣的」; 「那個購買圖啊，都佔了很大的空間，然後都有很大的空白處，空間利用跟位子利用不是很好，請你想一個比較適合的排版」. After the fixes were shown, the Owner answers 「一樣 commit、push、整合至 main 並發佈建置」, which authorizes this batch's commit, push, merge to main and publication.

- Presentation only: no price, stock, purchase rule, double-tap guard or save change.
- The purchase line stays 1.6 s and fades in 0.24 s (`RECEIPT_TOAST_MS` in `vs4Screens.js`); a repaint no longer brings it back. It centres with `translate`, so the purchase pulse no longer throws it sideways.
- A purchase or a pick repaints the cards without replaying their deal-in; changing tabs still deals them in.
- The shop wallet shows the status bar's bits coin (`currency-hud-r1/bits-48.png`) instead of a drawn disc.
- The detail card puts the picture beside the words (168px desktop, 132px short landscape, 116px phone, 100px short phone); the 390×844 card drops from about 470px to 218px.

<!-- record-id: VFX_SHARED_292_PUBLIC_20261102 -->
## 2026-11-02 — The 292-cell shared VFX web atlas becomes the public selection

On 2026-11-01 the Owner directs 「你先自我審查一下，這批特效跟Pokémon Arena 2D還有我們原作的特效，在美術在動態上，是適合的嗎？若有通過美術審核就將這批 commit 並 push 到 PR #138,並合併部署。」 The art self-review (`docs/reports/vfx-five-layer-2026-11-01/web-atlas/REPORT_ZH_TW.md` §3b) compared every remade bank's native sequences against the ROM cells frame by frame (research only, never committed), fixed onpu00's hit to grow outward like the native sequence, and passed every bank a move or fallback plays; blacksmoke04 fails against the native look but nothing plays it. PR #138 merged as b692ad5b with the atlas still loopback-only. Asked whether the atlas should replace the public 210-cell selection, the Owner answers 「Make 292 public」 (2026-11-02).

- `src/data/championship/public-playtest.r1.json` `acceptedOriginalSharedVfx` is now `ACCEPTED_ORIGINAL_SHARED_VFX_20261102` for `original-shared-review-292-r1` (supersedes `ACCEPTED_ORIGINAL_SHARED_VFX_20261012`). The 210 cells are inside the atlas pixel for pixel; the 210-cell atlas file is no longer published.
- Published files: `effects.webp` (lossless, loaded first) and `effects.png` (fallback), plus the same three localized battle-text atlases. The manifest and `render.v1.json` stay private; the public descriptor `assets/production/public-runtime/shared-vfx.render.v1.json` is projected from the manifest.
- As for the 210 cells, the review flags inside the manifest and its ART_PRODUCTION_INDEX entry stay as provenance and the playtest policy record is the approval.
- Presentation only: no move value, timing, collision, damage or save change.

<!-- record-id: FULL_VIEWPORT_HEALTH_CHECK_20261101 -->
## 2026-11-01 — Six-viewport UI/UX and wiring health check over five slices

Owner brief (pasted 2026-11-01): a commercial-grade health check in six viewports (1920×1080, 1366×768, 390×844, 375×667, 844×390, 667×375) over five vertical slices — the ranch hub with the creation / egg / naming opening and the cage editor; shop, gacha, furnace and chip bag; Dex, motion viewer, showcases and the element chart; 3D hunt, AI battle and Data Arena; the 《未被聽見的回聲》 story, tamer licence, paper doll, brag card, social dock and passport. Five gates: no overlap; no clipping (badges, list ends against the way back); short landscape (`max-height: 520px`) docks the HUD at the sides with dialogs in two columns and the stage at least 55% visible, desktop centred; every system reachable from the main screen through buttons, without URL parameters, with a visible way back and no leftover scrim or timer; no horizontal overflow and primary keys at least 40px. Deliverables: a repeatable Playwright script `scripts/qa/run-full-viewport-health-check.cjs`, direct fixes, the report `docs/FULL_GAME_HEALTH_CHECK_REPORT_ZH_TW.md`, `npm run test:ci` and the new script green, before/after screenshots in 1366×768, 390×844 and 844×390. The brief kept push and deployment off.

- OWNER_APPROVED_ADAPTATION, layout only: no gameplay, save, timing, reward or art change. The compact landscape threshold drops from 720 to 640px (`COMPACT_LANDSCAPE_MIN_WIDTH` in `portraitFrame.js`; the hunt wide layout follows), so 640–719px landscape phones get the landscape menus, cage editor and side-docked hunt instead of the portrait frame scaled to about half.
- The brief names the creation / egg / naming opening, so the tamer licence, egg chooser and egg name take a short-landscape two-column layout. The title, logo, main menu, opening prologue and letter stay as main shipped them (`scripts/qa/title-zero-diff.cjs`, notch insets emulated). The prologue's skip key reaching into the side notch at 844×390 is reported, not changed.
- The story branch `feat/story-unheard-echoes-20261029` (another session's uncommitted work) is scanned read-only and reported. The paper-doll editor named in the brief exists on no branch (NOT_IMPLEMENTED).

After the report the Owner directs (2026-11-02) 「請你自我審查一次，沒問題就請你commit跟push並整合至main後發佈建置」, which authorizes this batch's self-review, commit, push, merge to main and publication. PR #140 merged as `fa33b2cc` and published.

Asked afterwards whether to fix the one finding left, the prologue's skip key reaching into the side notch at 844×390, after being told it would change only the prologue's side padding and be reviewed, committed, merged and published the same way, the Owner answers 「修」 (2026-11-02). This names the prologue's side padding only: `#cm-opening .cm-cutscene` takes `max(16px, env(safe-area-inset-left/right))`, which changes nothing on a screen without side insets. The title, logo, main menu and letter stay as main shipped them.

<!-- record-id: VFX_FIVE_LAYER_20261101 -->
## 2026-11-01 — Five-layer VFX: one element authority, Dex and Data Arena on the effect cells, idle 3D systems, remake r2

Owner brief (pasted 2026-11-01, after the read-only audit `docs/VFX_FULL_AUDIT_REPORT_ZH_TW.md`): keep the native effect VM timing (plan A) and add, as presentation only, (1) one effect-element resolver that every view reads, priority approved name → record element / bank → the caster's ten-element taxonomy (焰角泡泡 must read fire, never blue water); (2) a Dex special preview that preloads and awaits the effect atlas, carries the move's own cells on every travel style at 3.2–4.2x and drops the CSS flame cone; (3) a charge orb with four glints and a muzzle ring, a ~0.53 s full-field storm for signature moves (Moonlight bgeff timing), four-second ground marks, short body overlays (embers, rime, sparks, bubbles, miasma) and a 1.18–1.25x lens on signature hits in the AI battle, the Dex and the Data Arena; (4) the Data Arena on the remade cells with a 55 ms drawing hit-stop; (5) the idle licensed 3D systems on support codes, critical hits and signature weather, the three bank-less banks (seed00, snowcrystal00, blacksmoke04) and fallback cells for the 151 records that name no bank; (6) tests and phone screenshots. Mid-task the Owner added: remake the most used shared banks not yet in the 210-cell pack to raise original coverage.

- OWNER_APPROVED_ADAPTATION, presentation only: no move value, element rule, timing, RNG draw, native effect pool, collision or save changes. The battle keeps drawing each record's own banks through the native VM; fallback cells, accents and overlays are drawn by the dynamic layer.
- Remake r2 (`assets/production/vfx/original-shared-remake-r2-20261101`, `scripts/build-shared-vfx-remake-r2.py`): 72 cells over 11 banks (bubble00, walaser00, unchi00, lightball02, toge00, tatumaki00, rock00, seed00, snowcrystal00, beam01, blacksmoke04), procedural code with no image input, native sizes, anchors and ticks unchanged. Loopback review only (ART_PRODUCTION_INDEX `art:vfx:original-shared:remake-r2:v1`, humanApproved false); the public playtest keeps the 210-cell selection until the Owner approves this revision.
- The Data Arena loads original cells only (the 210-cell selection, plus remake r2 on loopback), never the ROM reference atlas.
- The idle `test_buff`, `test_eff` and `time_pl` systems stay unused: they are converter test assets and a timer prop, not move effects. Support code 24's stat is UNKNOWN_REQUIRES_TRACE; its `hitup` binding is a presentation choice.

The brief sets no commit, push or deployment. After the report the Owner directs 「要請你自我審查，審查後沒問題就先commit感恩push並整合至main發佈」, which authorizes this batch's self-review, commit, push, merge to main and publication. Remake r2 stays a loopback review: publishing this batch does not approve its 72 new cells for the public playtest, which keeps the approved 210-cell selection until the Owner reviews them.

<!-- record-id: HUNT_DOCK_STORY_CHART_JOURNAL_MENU_20261028 -->
## 2026-10-28 — Hunt tactical dock, rift observation chart and story stage, stroll-note names, menu icons

Owner brief (pasted 2026-10-28, four tasks, presentation only, no Blender or texture work): (1) the Hunt item row (繩索, 麻痺射擊 β, 電擊鋼索 β, 藍色誘引燈, 強化捕捉陷阱) could not be swiped or dragged and its large keys hid creatures near the bottom; (2) 裂縫觀測 / 故事章節 dropped a dialogue onto the ranch, over the 狩獵 / 對戰 / 商店 keys; (3) 逛街手札 showed `SPECIES 084`, `SPECIES 099`, `SPECIES 036`, including in saved logs; (4) only 徽章收藏 had a menu icon, and earned medal cards had near-black names on dark violet.

- Hunt: the cause was layout, not input capture — the row was a centred, non-scrolling flex row wider than a phone (scrollWidth 519 of 366 px), so both ends were clipped. The arcade dock is now a glass capsule (`huntTacticalDock.js`, `ui/screenLayout.css`): the rope in an amber primary slot with the spare-rope corner tag, the hand on the right, and a sideways belt (native `pan-x` on touch, drag and wheel with a mouse) for shots, wires, lures and traps, each with a category tag, the counter-plugin count and a disabled or cooling mask. A tap selects as before and the hint names the item (`按住目標射擊：麻痺射擊 β`, `點擊地面部署：藍色誘引燈`). Lures and traps can be dragged up onto the field: a ground ring shows where, and the drop runs the field's own tap path (`toolPointerDown` / `toolPointerUp` through Pixi's pointer mapping), so terrain and pool rules are unchanged. Off during the tutorial. Other themes keep one row in the original order.
- Story: the badge and the System menu open a full-screen 裂縫觀測星圖 (`storyChapterMap.js`, `data/storyRiftMap.js`, five locales) with the prologue, 第一次共鳴 and chapter 1 playable, chapters 2–4 and an unknown coordinate as reserved nodes that never play. A node shows its summary, progress, the speakers on stage as silhouettes and a first-watch sigil that only lights the node (no item, currency or save field). While a chapter plays, the ranch HUD is hidden, the stage gets cinema bars, the rift's violet air and an 觀測紀錄 log, and the chapter capsule and Log / Auto / Skip keys ride the dialogue box's top edge. Watched state stays the existing device preference `storyRiftChapter1Seen`; the opening's chapters count as watched.
- Stroll notes: the stroll writer now stores the nickname or the catalog name (`speciesNameForId`), never the internal code; a loaded save's log is repaired (`renameStrollLogPartners` + `localizeSpeciesCodes`) and written back on the next save; the journal also translates any leftover code at render and shows names as chips. `0 條通路已接通` is correct: greetings need the same area, not a passage, and the line now says so.
- Menu and medals: original inline SVG icons for 背包, 探索手帳, 故事章節 and leading marks for the five session keys (`ui/menuEntryGlyphs.js`); earned medal titles #FFF8E7 and subtitles #FFD166 on a solid dark card (arcade theme).

The brief set no commit, push or deployment. After the report the Owner directs 「好，那就合併吧，把它推送上去整合併發佈」, which authorizes this batch's commit, merging current main into it, push, merge to main and publication.

On 2026-10-29 the Owner directs 「合併發佈」 after PR #113's checks finished. Main is merged in again (#111, #117). The Friends playtest gate showed that the drawn icons had made the phone System sheet about 67 px taller, covering the ranch field at the gate's right-edge probe, so the session keys return to three columns and the corner badges to the 28 px art size; the sheet is back to its old height. Before PR #113 could run its checks, main moved again (#115 community dock and passport, #118 web image encodings), so main is merged in a third time; only the two publication lists and this file conflicted. #115 puts the passport strip and community dock at the foot of the same System sheet, which now rises to about 128 px from the top on a 390×844 phone with or without this batch's icons; the Friends groups that open it fail on main the same way since #115 and stay a follow-up of that batch. After that run main moved once more (#119 Dex web art, #120 gacha polish) and is merged a fourth time; again only the two publication lists conflicted.

<!-- record-id: SOCIAL_PASSPORT_BRAG_20261029 -->
## 2026-10-29 — Community dock, cyber passport binding, first-bind gift, save chooser, room presence and brag card

Owner brief (pasted 2026-10-29): a PokéBonk-style 3D community link dock (Discord, Facebook, X / Threads, Bahamut) in the ranch System menu and Tamer Info; a 數碼通行證 with Google / Facebook / Discord binding (guest progress kept through linkIdentity) and a one-time first-bind gift written to the save; an iPhone Home Screen route through a 6-character transfer code or an email code; a side-by-side local-vs-cloud chooser that never overwrites on its own; the 通訊對戰 / 密碼對戰 lobbies on the same account identity (4-digit room, joining a friend's room, a friend's AI defense team); a one-tap 📸 brag card (2x canvas, partner art, record, friend code, open room code) with share / download / copy; a zero-background setup guide. Everything works in local simulation until a Supabase URL and publishable key are filled; one cloud client serves binding, saves, friends and rooms. Decisions made in this batch: it evolves the 2026-10-28 online system in place (no second service, panel or save); the gift is 5,000 Bits (Bits are the game's only real currency), decided by a server ledger the client cannot write (one claim per account, idempotent per save) and recorded once per save in an optional `flags.onlineBindReward` (no schemaVersion change; saves without a paid gift keep their exact shape); the local simulation only previews the gift; transfer codes became 6 characters, 15 minutes, single use, with a 5-miss / 10-minute guess limit; the brief's `pvp_rooms` and `cloud_save_json` keep the shipped `pvp_matches` and the owner-only `tamer_cloud_saves.payload` (a profile column would be readable by friends); community link URLs stay empty until the Owner pastes them. OWNER_APPROVED_ADAPTATION of presentation and product features: no battle, raising or title-screen change. The brief asked for no push and no deployment; the Owner then said 「可以先commit跟push」 and, for deployment, 「現在可以部署嗎？可以的話就合併部署」, which authorizes this exact batch (its recorded public-playtest input hashes, merged with main) to be integrated into main through a PR and published by the existing Pages workflow once CI is green. It does not create a Supabase project, put a project URL, key or community link in the repository, or publish a later batch. New folder `src/championship/config`. See [report](../reports/social-brag-2026-10-29/REPORT_ZH_TW.md) and [setup guide](../SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md).

<!-- record-id: CYBER_GACHA_20261029 -->
## 2026-10-29 — Cyber Gachapon replaces the Shop's plugin tab

Owner brief (pasted 2026-10-29, six phases): turn the Shop's third tab 「外掛」 into 「🎰 數碼轉蛋機」 with a 5-in-1 chip synthesizer, find the evolution-metal art made earlier with Antigravity before drawing anything, have Codex make the missing PNG parts, turn the 18 plugin chips into stackable consumables, give evolution metals a catalyst use and a 金屬血統 title with a coloured ground halo, and drop 🎫 tickets from the welcome grant, wins, championships, story chapters and the journal. Mid-batch the Owner added: 「還有其他的道具的圖片也可以加進去，轉蛋雞得獎品裡」 (the other Antigravity item icons join the prize pool), 「這些圖請用適合網頁遊戲的檔案或格式來製作或接入」 (WebP), and 「要有一個專屬介面，是讓玩家自己去轉那個手把」 (a crank stage the player turns by hand; nothing is charged until one full turn). After review the Owner directs 「Commit跟push 然後整合至main發佈」, which authorizes this batch's commit, push, main integration through a PR and Pages publication.

- OWNER_APPROVED_ADAPTATION: the 118 shop rows are unchanged; plugin rows 53–70 become the chips' identity and art, and owned plugins still fit the hunt loadout. New save field `progression.cyberGacha` (schema version and storage key unchanged), contract `docs/contracts/championship/CYBER_GACHA_20261029.json`.
- Diamonds are the friends-playtest test diamonds; no real currency, payment or entitlement.
- Hunt cartridges adjust inputs and outputs around the unchanged native writers (stun ticks ×2, half wild speed, a rope that does not wear, +120 hunt-clock minutes, this hunt's appearance decay lifted for the rare bait). The bounty beacon multiplies one won purse.
- Art: Antigravity digital metals and item icons (found in the Antigravity brain folder and untracked in the main checkout), Codex-made machine, crank, capsules, ticket, furnace and supernova metal; all shipped as WebP.
- Second pass (Owner brief pasted later on 2026-10-29, six phases, with live phone screenshots): no system emoji anywhere in the gacha (the status bar's Bits and diamond art, one gacha ticket picture everywhere, inline SVG icons); the shop's arcade armour keys (3 px ink border, top highlight, 5 px hard shadow, 40 ms press); readable dark plates, one-line synth keys 「自動填入低階晶片」「開始熔煉合成」 and lists that scroll clear of the footer; the drag-the-handle stage is withdrawn by the Owner: one tap turns the crank while 16 live capsules tumble in the dome, one drops out of the chute and cracks; an opaque deep-space reveal deals one card per pull (ten for ten) with 55 ms staggered slams, 「確定收下」 and 「再轉十次」; warm filtered sounds (ratchet, tumble, drop, crack, C major-seventh reveal). Presentation only: rates, prices, prizes and the save are unchanged. The Owner first kept 「維持不自動 push 或部署」; after reviewing the phone screenshots the Owner directs 「Commit、push並整合到main發佈」, which authorizes this pass's commit, push, main integration through a PR and Pages publication.

<!-- record-id: ARENA_RELAY_KITS_20261028 -->
## 2026-10-28 — Data Arena RELAY kits that fit each partner's element and own moves

Owner directs, after the Pokémon Arena 2D study, a staged build of real-time partner battles: 「可以分階段做，然後盤點我們的角色幫他們配招要配適合的屬性還有招式就像不可能草系會發飛彈 …除了幼年期I跟幼年期II…其他都會進去可以選擇。那你自己分階段去做自己切片。」

- OWNER_APPROVED_ADAPTATION: a RELAY partner's element is derived from its own moves' evidence colours (`scripts/build-data-arena-relay-kits.mjs`); the three Tournament partners keep their designed kits. Its five choices open with its own special moves (mechanic from the approved VFX style, side effects from the colour, no stage scaling) and fill only from its own element's pool.
- Eligibility stays Rookie through Mega (196 identities). Report: `docs/reports/data-arena-relay-kits-2026-10-28/`.
- After stage one the Owner directs 「先commit並接著做第二階段，然後那些衝突的顏色可以另外做一個符合的效果嗎？或是你找一些skill可以做Vfx特效」: commit to the feature branch and continue with stage two (VFX). No push, merge or deployment is authorized.
- OWNER_APPROVED_ADAPTATION for the conflicts: 16 moves whose approved name names their substance against the original bank colour take the name's style and colour (`NAME_OVERRIDES` in `scripts/build-move-vfx-themes.mjs`), in the Dex, battle and arena alike.
- Stage two is presentation only: per-style projectile heads, element-following basics, impact families, 60–80 ms drawing-only hit-stop, windup charge orbs, beam tethers and status particles in RELAY.
- Owner then directs 「Start stage three」 (same terms: commit on the branch, no push). OWNER_APPROVED_ADAPTATION: each relay field gets destructible cover in its own material (weak elements deal 1.4x to cover; wood burns; broken cover opens a route) and timed arena zones (warning 2.5 s, active 6 s, every 22 s; one 0.7 s claim per team per cycle; effect by field theme). Rules in `dataArenaRelayArena.js`; cover and zones are game data over the existing field grids.
- Owner then directs 「Start stage four」 (same terms). OWNER_APPROVED_ADAPTATION, RELAY only: a landed hit staggers its target 0.10–0.20 s (walking stops and a windup's clock pauses, never cancels); a product-authored element wheel scales hits 1.25x / 0.8x (physical outside it; not a claim about the original's untraced element rules); opposing shots clash both ways (water/frost meets fire = steam, waves swallow shots, the heavier shot survives, equals trade); fire thaws a root and frost puts a burn out.
- Owner then directs 「Push and open PR」: push `feat/arena-relay-kits-20261028` (main merged in to clear doc/contract conflicts) and open a PR against main.
- On 2026-10-29 the Owner directs 「然後合併111」: merge PR #111 to main, which publishes it through the Pages workflow; verify the live build afterwards.
<!-- record-id: CAGE_GROUND_STANDARD_20261028 -->
## 2026-10-28 — Cage ground standard v1, track cage CM02, gym floors and lockers

Owner brief (2026-10-28, with an in-game screenshot): the cage grounds show a dark seam where a ground sheet is stacked on the plate, zones washed into one colour, and a hard-edged speckled patch under trees; check all 37 masters for stacked sheets. The Owner then narrowed CM02 to 「只要動跑道跟中央綠色的就好」 with a reference image (terracotta track, green infield, sand around), approved the geometry version from the master and asked for the long-term approach that suits a web game, since new cage maps will follow; added the gyms (CM05, CM34): black and orange rubber-tile floor and lockers in the colours of a reference photo; and directed 「做完完成之後請你自我審查，沒有問題就請你commit 跟push然後合併並發佈。37個籠子都要請你檢查跟製作都要確認沒有問題。」 This authorizes this batch's commit, push, main integration and Pages publication. Presentation only (OWNER_APPROVED_ADAPTATION of cage art): no gameplay, save, walkability or navigation change; CM02 and CM34 support triangles are the same faces remapped by exact position. Landform cages CM07/CM21/CM35 stay untouched per the earlier Owner direction. See the [standard](../art/production/ART_PRODUCTION_CAGE_GROUND_STANDARD_ZH_TW.md) and the [37-cage report](../reports/cage-ground-2026-10-28/README_ZH_TW.md).

<!-- record-id: STORY_RIFT_ONLINE_20261028 -->
## 2026-10-28 — Noise-rift story theater and Supabase-ready online play

Owner brief (pasted 2026-10-28): a Digimon-01/03-toned 「網路雜訊裂縫」 story performed Octopath-style on the live ranch with a portrait dialogue layer, and an offline-first online system (guest pass, account binding, cloud backup, friends by tamer code, AI-mirror sparring, room-code and quick-match PvP) that a Supabase URL and publishable key switch on. Decisions recorded in the Owner's session: the running onboarding session kept Phase 3 (tutorial fix, opening/naming/egg rebuild, shipped as PR #103 with its guest-id key and TM code); 密碼對戰 hosts the live 4-digit room and 通訊對戰 hosts quick match / ladder mirror, both reusing the existing deterministic link / password engines; one additional product key `championshipModernSave:onlineSession:v1` holds the cloud auth session and appears only once a cloud is configured and used; the first pass was local commits only; the Owner then asked 「現在能commit跟push整合至main發佈嗎」, which authorizes this exact batch (its recorded public-playtest input hashes) to be pushed, merged to main through a PR and published by the existing Pages workflow. It does not publish a later batch, create a Supabase project, or put a project URL or key in the repository. OWNER_APPROVED_ADAPTATION of presentation and product features: no gameplay value, save format, battle core or reward change. New folders `src/championship/data` and `src/championship/online`, new dev dependency `@supabase/supabase-js@2.117.3` vendored as a public-program source, SQL and setup guide under `supabase/` and `docs/`. See [report](../reports/story-online-2026-10-28/REPORT_ZH_TW.md).

<!-- record-id: MOVE_VFX_THEMES_HUNT_ROPE_TACTICS_20261028 -->
## 2026-10-28 — Dex move names and per-move preview VFX; Hunt rope roles, combos and overheat

Owner directs two fixes: (1) the Dex 「能力與招式」 move names read blank, the 「預覽必殺技」 banner showed 【 ？？？？ 】 and every partner's preview fired the same blue-white beam; restore the effects made earlier (「找一下，原本我們做好的Vfx招式」) and bind each partner's moves to effects by family × attribute × stage, insect/plant never firing a laser and machines firing missiles, with beams limited to true energy cannons (under 15 %); (2) the Hunt ropes, rifles, traps and meat lose all purpose once the 究極繩 γ catches everything; give the four rope families distinct roles, reward a lure → disable → rope chain, and let a broken rope overheat for the rest of the hunt while ownership (持有 1/1) and the shop UI stay unchanged.

- Names: the 565 approved names were intact in all five locales; `.cm-dex-move-card__name` was a fixed white on the arcade theme's white panel. It now takes the panel colour. An encrypted special preview names its move; an undiscovered caster's name stays hidden.
- Effects: each move's theme comes from `scripts/build-move-vfx-themes.mjs` (`move-vfx-themes.r1.json`): its original effect banks first (rose00 → vine, missile01 → missile, kikanzyu00 → gatling), else its approved name, else the family × attribute × stage rule. Beams stay on 8 of 206 signature moves (3.9 %). The Dex sandbox draws 23 DOM styles and plays the battle's own effect cells (the public battle-effects atlas with the Owner's remade shared VFX over the sequences it covers) wherever the battle may load them. Display only: no move value, battle timing or bank changes; no canvas or WebGL context.
- OWNER_APPROVED_ADAPTATION of Hunt rules around the unchanged native rope writer (`huntRopeTactics.js`): 捕捉繩 +30 % pull damage, a 14-tick cinch (native 18) and a 21 px catch margin, reaching 成長期; 強力繩 half terrain wear (a blocked pull or a rope line over blocked ground) and no snap while its loop holds two or more partners, reaching 成熟期; 克隆繩 35 % tolerance on an awake partner and a doubled bonus (data imprint); 究極繩 the only rope for 完全體 / 究極體, throwing off 幼年期 / 成長期 and facing a rage guard on 完全體 / 究極體 that doubles wear until shots (rapid shots most), meat, a trap, sleep, a stun or a blast break it. A lure → disable → rope catch pays 150 bits × generation (50 for a partial chain), credited in the same Home save as the catch. A rope that breaks overheats for 15 s of hunt time; a spare owned rope can be swapped in from the hunt HUD. The tutorial hunt never overheats.
- Not done: the data imprint pays bits rather than raising an individual's potential, because a per-individual bonus needs a save-schema change and its own Owner gate.

The first instruction set no commit, push or deployment. After the review the Owner directs 「好，請自我審查一次，沒問題的話就commit 並push，然後合併發佈」, which authorizes this batch's self-review, commit, push, merge to main and publication.

<!-- record-id: RANCH_PARTNER_LIFE_20261028 -->
## 2026-10-28 — Ground selection ring, partner moods, stroll finds and greetings

Owner directs, without push or deployment: draw the ranch lock-on ring as a ground decal under the partner (never over its body, centred on the foot, sized to the body, no marker dots); check why a partner card can show the tamer's name; give partners tap reactions with mood emotes, a mood/habitat/affection badge on the card, habitat suitability across the cages, stroll finds that add +1 to the bag and the matching tool badge (with a flight into the toolbar and a 逛街手札 log), and greetings where two partners in one connected area face each other for 1.5 seconds with 🎵 or ⚡ and find a doubled reward.

- The ring renders in the 3D depth buffer after the opaque actor billboards (`ranchSelectionRing.js`); the Pixi fallback ring keeps its place under the sprite.
- No code writes the tamer name into a partner. The card shows the egg name typed at the incubator; that step now asks once when it equals the tamer name.
- Mood, habitat and affection READ the original individual fields (wound 134, illness 138, stress growth 404, hunger growth 418, sleep 00c/178/13c, stroke music, affection 020) and the original cage like/dislike masks (`raising-activity.r1.json`). No second hunger, affection or timer.
- OWNER_APPROVED_ADAPTATION: a tap adds +1 to the original affection (020) at most once per 10 real minutes; stroll finds (at most 8 per in-game day) and greetings (at most 4 per in-game day, 5 minutes per pair, 30 seconds ranch-wide) pay through the Shop's existing gift path and `raising.nativeHome.strollLog` in one save; a greeting holds two idle or wandering partners in place without drawing native RNG.
- The product shell turns partner life on; harnesses that build the app directly keep the original frame-for-frame behaviour.

<!-- record-id: JUICY_EVOLUTION_CUTIN_SHOWCASE_20261028 -->
## 2026-10-28 — Arcade evolution, special cut-in, impact quartet and Dex holo showcase

Owner directs a presentation upgrade over the existing modules:

- a reusable evolution / back-to-egg runner of about 2.2–2.8 s with tap to speed or skip;
- a non-blocking special-move cut-in strip with a 35 % field dim, and a small capsule for ordinary skills;
- an "impact quartet" on moves: wind-up, additive contact flash, 60 ms hit-stop, and element-tinted knockback with damage numbers;
- in the Dex detail, an in-game motion viewer plus special and evolution previews in a sandbox, encrypted for partners and routes not yet completed.

The iOS budget must hold: no new WebGL context, and nothing written to the save.

Recorded as OWNER_APPROVED_ADAPTATION of presentation, for every theme except `classic` (which keeps the original sequence, callout and dim):

- the native evolution keeps its 272-frame phase clock and single RNG draw, and only its wall-clock playback is 2x (6x on a tap);
- the battle and the arenas never pause, and the cut-in and hit-stop are drawing only;
- the Dex previews are labelled simulations that read catalogs and call no intent.

The first instruction kept the batch unpushed and undeployed. After review, the Owner directs 「做完後請你自我審查一次,如果沒有問題，就請你commit 跟push並整合至main後發佈」. This authorizes the batch's commit, push, main integration and Pages publication. See the [report](../reports/juicy-showcase-2026-10-28/REPORT_ZH_TW.md).

<!-- record-id: BATTLE_TACTICS_MENU_20261028 -->
## 2026-10-28 — Pre-battle plan (作戰方針) menu, ROM-confirmed

Owner first directs 「要做AI戰術方針請你從ROM確認」, then 「開始做賽前作戰方針選單：每隻參戰拍檔三選一（必殺技優先／普通攻擊／支援優先，預設普通攻擊），存進存檔，先在自由對戰與練習對戰生效（目前只有這兩個模式讀取方針），自審通過後 commit、push、整合到 main 並發佈。」

The ROM trace shows the team-setup menu stores the chosen row as the policy:

- 0 = スペシャルアタック;
- 1 = ノーマルアタック, the team-init default;
- 2 = サポート.

Policies 3 and 4 are never offered. The partner picker gains this three-way choice per partner in Free Battle and Practice, saved as `progression.battleTactics`. Only those two modes read it; every other mode stays on BASELINE.

The menu's place in the product picker is an OWNER_APPROVED_ADAPTATION; the values and their meaning are ROM_VERIFIED. This authorizes the batch's commit, push, main integration and Pages publication after self-review. See the [trace](../reports/battle-tactics-policy-trace-2026-10-28/TRACE_ZH_TW.md) and [contract](../contracts/championship/BATTLE_TACTICS_20261028.json).
<!-- record-id: ONBOARDING_CINEMATIC_20261028 -->
## 2026-10-28 — Tutorial visibility fix, cinematic onboarding and future-systems ports

Owner directs, without push or deployment: fix the new-game tutorial that showed an empty ranch after character creation; rebuild the prologue as a one-screen cinematic stage inside the iPhone safe area with a skip capsule; turn tamer naming into a licence terminal with a random-name key and a guest-pass badge; give the eight starter eggs element tags and a locked/wobble selection; name the egg in a hatching pod that shows the egg actually chosen; restyle the tutorial as a tactical guide with lesson counter, spotlight and arcade keys; and add local, dependency-free ports for guest identity and account binding, tamer card codes and friends, and story-mode chapters. Root cause of the tutorial fault: since the hex cage world the original board sits at a world offset, but the tutorial still placed its demonstration egg, food, waste and targets in original-board coordinates, off the placed cages and above the view. The prologue keeps its four texts, order and comic art; each card's original reading hold becomes its beat's auto-advance (OWNER_APPROVED_ADAPTATION of presentation only). Saves, gameplay rules and the original layout's tutorial bytes are unchanged. After reviewing the screenshots the Owner directs 「完成後，請你自我審查如果沒有問題就commit 跟push並整合到main並發佈」: a self-review, then commit, push, integration into main and publication of this batch through the existing PR, CI and Pages workflow, with its exact public-playtest input hashes. Told that the parallel story/online session had a split note asking for placeholder-only account/friends/story code and no push, the Owner chose: "Push, merge to main and publish now, keeping futureSystemsPort, the guest id and the TM tamer code as built." The guest identity key `championshipModernSave:guestIdentity:v1` therefore ships with this batch.

<!-- record-id: BATTLE_UI_DUAL_MODE_20261028 -->
## 2026-10-28 — Dual-mode battle UI/HUD pass (presentation only)

Owner directs a full UI/HUD pass over both battle modes — the battle menu, the multi-round cups, the Data Arena lobby and manual HUD, and the automatic battle's loading, HUD and victory screen — with the title page and the unrotated hex cages untouched. It also asks to fix the stray Data Arena labels and covered buttons, the menu's back key covering the fourth row, and the result partner falling outside the frame. Battle logic, timing, damage, saves and every test anchor (ids, classes, `data-*`, button text, bindings) are preserved. New motion is transform / opacity only, with no large `backdrop-filter` and no new WebGL context. Answers given before implementation:

- the AI tactics (作戰方針) menu is not built in this batch and stays a separate, evidence-first task;
- the relay swap key stays at the left above the movement stick;
- commit to a local branch, with no push, merge or deployment. A later instruction in the same session superseded this: 「如果你做好以後，自我審查沒有問題，就請你commit跟push整合至main部署，然後發佈」. It authorizes this batch's commit, push, main integration and Pages publication after self-review, including the exact public-playtest input hashes of the changed files.

Decisions recorded as OWNER_APPROVED_ADAPTATION of presentation:

- the native READY / FIGHT timing is unchanged, and only the FIGHT word's scale curve and one speed-line burst are new;
- the victory podium centres the party (`layout: "podium"`), and the native result anchors stay the default and the classic theme's.

See the [report](../reports/battle-ui-dual-mode-2026-10-28/REPORT_ZH_TW.md).

<!-- record-id: DATA_ARENA_BATTLE_ENTRY_RELEASE_20261020 -->
## 2026-10-20 — Publish Data Arena battle entry and action timing repair

Owner explicitly directs: 「好幫我提交並部署上線確認線上版本，也能從對戰頁進入數據競技場，並正常遊玩跟返回」. This authorizes the reviewed Battle-page entry/return and character action-timing batch, its exact public-playtest input hashes, scoped commit and normal main push through existing CI/Pages. Verify the deployed commit and hosted bytes, then use the normal Battle entry to play both existing modes and return to Battle. Preserve unrelated candidate work, existing gameplay/save authority and the approved asset selection. No new art, dependency, multiplayer or physical-device acceptance is implied. See the [slice contract](../contracts/championship/DATA_ARENA_SLICE_2026-10-15.md).

<!-- record-id: DEX_WORKSPACE_CLOSEOUT_20261019 -->
## 2026-10-19 — Final single-image encyclopedia art and workspace closeout

Owner directs a complete character finalization inventory, integration of finalized portraits into the existing encyclopedia, commit/push/main integration after validation, a census and closeout of all workspaces, and updating Codebase Memory. Later clarifications define a finalized portrait as one complete single image: a character originally carrying a removable weapon must use its complete equipped hero, not the later empty-handed body reference or separate accessory file. Naturally unarmed designs do not need invented weapons. Owner explicitly confirms the exact nine equipped sources142/143/145/149/151/155/156/158/183: 「確認，9 張持裝圖都採用並整合」. Preserve unfinished candidates and existing player/save/gameplay authorities; static encyclopedia acceptance is separate from new animation completion. See [scope, per-character inventory, source hashes and all-worktree disposition](../reports/dex-workspace-closeout-2026-10-19/REPORT_ZH_TW.md).

<!-- record-id: OPENING_NAMING_VIEWPORT_20261018 -->
## 2026-10-18 — iPhone naming keyboard regression

Owner reports the opening trainer/egg naming became a narrow central stage and says it was not previously like this (Sentinel_fb01128052c88191b3b157dbdf202658; Sentinel_fe82186527cc8191a64201409cbaf927). Authorizes a precise fix and existing commit/push/main publication workflow after verification. Inspect both supplied screenshots; keep accepted title and inner-page safe-area fixes, original artwork/style, save authority and all exact approved art/music. Cover focus/blur, keyboard open/close, rotation and ordinary pages. Film restoration remains a separate read-only investigation. See [evidence and scope](../reports/opening-naming-viewport-2026-10-18/REPORT_ZH_TW.md).

<!-- record-id: INSTALLED_GAME_SAFE_AREA_20261018 -->
## 2026-10-18 — Inner-page standalone safe area

Owner confirms the title bottom strip is fixed on iPhone, but reports the strip on every game inner page. Authorizes shared game container/viewport/canvas repair across portrait and landscape, tests and publication, preserving saves and all latest icons/Dex work. Coordinate with art and music publishers and fetch current main before integration. No cache clearing, save reset, app deletion or repeated title acceptance required. See [scope and validation boundaries](../reports/installed-game-safe-area-2026-10-18/REPORT_ZH_TW.md).

<!-- record-id: IPHONE_CANVAS_FOLLOWUP_20261018 -->
## 2026-10-18 — Actual iPhone bottom strip persists

Owner reports the pale bottom strip remains after reopening standalone; do not mark the prior height change as device accepted. Authorizes focused canvas/background investigation and minimal visible build/viewport evidence, preserving saves and control safe areas. Publish through existing main gates; keep approved icon and concurrent Dex work. See [separate evidence and device limits](../reports/iphone-canvas-followup-2026-10-18/REPORT_ZH_TW.md).

<!-- record-id: APP_ICON_APPROVED_20261018 -->
## 2026-10-18 — Publish the approved app icon

Owner approved the exact head-and-shoulder fire dragon icon and manually downloaded its master. Authorizes three opaque square downsampled icons, versioned install references and existing approved zh-Hant brand labels; commit/push/main/Pages and safe R-main synchronization. Preserve current viewport repair and concurrent Dex changes; no PR56 merge, regenerated art or save changes. See [source identity and validation](../reports/app-icon-2026-10-18/REPORT_ZH_TW.md).

<!-- record-id: IPHONE_HOME_SCREEN_REPAIR_20261018 -->
## 2026-10-18 — iPhone Home Screen repair and publication

Owner requests the standalone bottom-gap repair and a compact top install entry, preserving touch safe areas and existing saves. Existing explicit commit/push/main/Pages and R-drive synchronization authorization applies to this focused repair. Use only supported installation APIs with system confirmation. Do not merge independent PR56 or replace concurrent Dex commits. See [implementation, platform evidence and device limits](../reports/iphone-home-screen-2026-10-18/REPORT_ZH_TW.md).

<!-- record-id: REFERENCE_POLISH_PUBLICATION_20261018 -->
## 2026-10-18 — Publish the reviewed reference polish and synchronize local main

The Owner explicitly directs: 「是 請 COMMIT 跟PUSH 並整合發布至MAIN 並確認本機端跟GITHUB的進度一致」.
This authorizes the scoped title-delivery, idle/feedback, upgrade-preview, Web App installation and reliability candidate,
its necessary build/public allowlist hashes and release records, commit/push to the existing main and Pages playtest,
and safe synchronization of the existing R-drive checkout. Preserve unreviewed local hatch-cutscene work and unrelated
untracked research; do not publish them or overwrite them. Complete existing CI, formal playtest build/validate and
payload checks, then verify remote workflows, public hashes and both local/main commits. Physical iPhone acceptance,
commercial rights and unrelated technical debt remain separate. See [candidate and release evidence](../reports/reference-polish-2026-10-18/REPORT_ZH_TW.md).

## 2026-10-15 — UI/HUD, scene presentation and ceremony upgrade (arena daylight)

The Owner hands over the UI/HUD, scene presentation and animation upgrade for direct integration, with a sellable, polished 2.5D monster game as the quality bar: 「先同步最新 main，理解現有引擎與流程，再訂一套一致的視覺與動效規範。設計要明亮、俐落、有輕科技感與世界觀辨識度；場景滿版、HUD 浮層、資訊清楚」. Scope: desktop, portrait and landscape UI/HUD with stable layouts and 44px targets; complete presentations for medal acquisition, hunt entry, capture success, evolution, battle opening and settlement, with skip, reduced motion and power saving; one art language; reuse approved original art (character art and style calibration stay with dot) and keep source/licence records; load only what a screen needs and release it on exit; keep gameplay, save, reward settlement and evolution/capture timing exactly. Build Raising → Hunt → reward/medal first as the quality template, then extend the rules. Verify at 390×844, 844×390 and 1366×768 with before/after captures, list what tools cannot verify, then 「自行審查修正通過後，依 repo 現有流程提交與發布」.

Decisions recorded under this entry (OWNER_APPROVED_ADAPTATION of presentation): the bright 「晴空競技」 arena palette becomes the default theme (explicit saved themes are kept); a ceremony layer (DOM + CSS timeline, synthesized cues through the existing sfx bus, no extra ticker) decorates only already-settled moments; the native evolution sequence and the native READY/FIGHT cue are untouched and the new reveals play after or beside them; the Hunt field frame gains one read-only `onCard` projection of the memory card. No new raster art, 3D model, font, gameplay value, save field or Battle core. See [spec](../reports/ui-ceremony-2026-10-15/SPEC_ZH_TW.md) and [report](../reports/ui-ceremony-2026-10-15/REPORT_ZH_TW.md).

## 2026-10-15 — Data Arena round 2: four-move kits and a short tournament (supplement, same batch)

Owner supplements the Data Arena task without restarting it. A playable reference, Pokémon Zarza Arena, guides the round:

- Controls and pacing to learn from: footwork, aimed attacks, dodging, four-move cooldown/energy kits and clear attack warnings, instead of standing and trading hits.
- Cover, obstacles and terrain must really change attack lines and positioning, keeping the fire/water/ice interactions.
- The short tournament stays separate from endless survival, and six rounds are not six waves. One complete, replayable slice comes first.
- Big Kid Nation is a reference for crowd and staging only; PokéSurvivor for upgrade and replay rhythm only.
- Use our own characters, art, skills and engine, with a few distinct characters rather than a large roster.
- Private-room 2v2 and other multiplayer stay as extension research. Build single-player/AI first; scope must not widen without a multiplayer backend.

Branch and scope rules:

- Continue on the independent mode branch.
- Protect existing UI, Database, medals, ranch and save work.
- List the minimal diff before implementing.
- Acceptance includes real operation and regression of existing features, at commercial-game quality.

Mechanics may be adopted by type only, under our own names, numbers, visuals and audio. See the [round-2 contract section](../contracts/championship/DATA_ARENA_SLICE_2026-10-15.md#第二輪補充2026-10-15同日-owner-補充指示).

## 2026-10-15 — Data Arena: Tidal Data Harbor Challenge (original real-time 1vE slice)

Owner authorizes a new original mode, 「Data Arena／數據競技場」, built as a complete playable vertical slice rather than a specification: title-menu entry → partner select → ten-second briefing → about four minutes of real-time 1vE (movement, aim, dash, sustained heat-limited laser, cooldown mate command, riding the water mate across a channel, fire/water/ice interactions, telegraphed bullet patterns, at least three three-choice upgrades, a final guardian) → victory/defeat → retry/return. It is an OWNER_APPROVED_ADAPTATION outside ROM parity: reuse existing approved creatures through a read-only adapter, the existing single Pixi Application/ticker, music presentation, audio bus and build/publication flow; keep mode data in its own namespace isolated from the raising save and economy; no Unity/Godot/Unreal engine switch, dependency upgrade or site rewrite; do not overwrite main menu, key art, Database, medals, shadows or character-form work owned by others; original or clearly licensed assets only, with a provenance list; honest physical-device and performance reporting. Commit, push, PR and the existing preview/publication flow are authorized after full checks, a real browser playthrough and a conflict-free comparison with latest main; no force push or rewriting others' commits. Swim relay and obstacle race stay as second-phase planning until this slice is accepted. See [slice contract](../contracts/championship/DATA_ARENA_SLICE_2026-10-15.md) and [batch report](../reports/data-arena-2026-10-15/REPORT_ZH_TW.md).

## 2026-10-15 — Integrate reviewed Database stories and twelve approved portraits

Owner authorizes completing and publishing the reviewed Dex batch through the existing public playtest. Integrate the corrected 216-species five-language stories, native attribute/family and species move display, and only B101–B112 approved portraits. Preserve latest main Hunt PR #3, registration/masking, IDs, save and existing gameplay. Refresh only this batch's build inputs/hashes and run full hosted CI plus public-playtest build/validation. Exclude unrelated candidate medal, viewport, Hunt-result, evolution and presentation work. Prepare a draft PR for serial final review before merge; the separate shadow batch remains separate.

## 2026-10-14 — Four-language TITLE logo integration and final local acceptance

Owner authorizes dot's complete en/ja/vi r1 and th r2 logo package for integration after self-review and final QA (Sentinel_12915bfd3898819189f1d26f133caa89). After cloud/Library transfer limitations, Owner approves local finishing and supplies `integration-handoff.tar.gz` by manual download (Sentinel_935b4aa7b9a08191907f5cd53f41e517),6575393 bytes, SHA256 `ecebbe66ce66f7381dd1ba74fe3049edd69c53b53fb1c562d637b7a20b65ff0d`, matching private Library `libfile_e760dc7c59f88191aed97a019f147dcc`. This is a local Owner handoff, not official-helper materialization or an xattr claim. Apply the reviewed three-product-file patch, copy only four exact PNGs, bound build approvals to five additions and three product hashes, then focused/normal-browser/aggregate/build/compiled/film validation, own-file commit, normal main push and exact-SHA CI/Pages/live checks. Necessary foreign-logo fit and fallback-text corrections stay inside opening.css; preserve original Chinese bytes/composition, names, film/audio/warmup/lifecycle, app/save/ticker and unrelated approvals. Character art remains dot's separate private Library batch; portrait/landscape,600→420,Battle/Hunt and atlas work are excluded. See [results and limits](../reports/title-multilingual-2026-10-14/REPORT_ZH_TW.md).

## 2026-10-14 — Database one-level candidate routes and limited missing-art audit

Owner delegates the bounded next slice after published `636e9efa`: project the existing 477 ordered candidates and `(oldSpecies-8)*5+index` completion history into registered ordinary Database details, with independent registration/history, unknown masking, approved existing HUD portraits, conservative invalid history, eggs/empty states, and existing mobile/desktop/five-language/two-HUD navigation. Preserve writers, resolver, economy, save, IDs/fixed codes, RNG, app and ticker. Only inspect the named missing species211/222 local masters, CSV, HUD delivery and approvals; preserve96/97 aliases and species9/20 鐵鈴芽 naming. Parent handles cloud masters and candidate review. The latest Owner direction has dot finish and review the entire art batch into private Library before deciding whether Codex downloads it; do not integrate individual candidates, including prior R1/R2/R3 or old coloring. Continue engineering with neutral missing-art placeholders (Sentinel_a6f7084b3ed48191af0bdb89f92b1f93 / Sentinel_29402c895b3c81919d2d152ff4f2a9f0). No new art is integrated in this batch. Self-review, focused/aggregate/build/isolated browser checks, own-file commit, non-force main push and exact-SHA CI/Pages/public artifact verification remain authorized for the route slice. See [contract](../contracts/championship/DATABASE_EVOLUTION_ROUTES_2026-10-14.md) and [results and outstanding art](../reports/database-routes-2026-10-14/REPORT_ZH_TW.md).

## 2026-10-13 — TITLE logo visibility and readable pending brand

After published Database batch `125ad364`, Owner delegates two bounded TITLE improvements from dot's existing source/controlled analysis: request the Chinese logo only in its visible language, and keep the existing approved text heading readable until the attached logo decodes or on failure. Preserve completed cache, language-synchronized ready/error/retry, original pixels/final composition, movie clone, music priority, six-second video preload headroom, 720/1080/540 choices, skip guard, idle/reduced-motion, background cancellation and Blob URL disposal. No new art, compression, deployment or Database expansion. An optional art ordering candidate requires spare scope and clear measurements; this batch retains the existing order. Use isolated QA and current app/save owners, then self-review, commit/push/publish and verify exact SHA and public artifact. See [results and limits](../reports/title-visibility-2026-10-13/REPORT_ZH_TW.md).

## 2026-10-13 — Database stage filter and explicit fixed codes

Owner delegates a separate small batch from published `391cbe78`: seven-stage filters and explicit stage-local append-only codes EG/B1/B2/GR/MA/AW/UL, with at least two serial digits and no 99 cap. Bootstrap the existing 216 species by legacy book order within stage, preserve all IDs/ordinals, and use the existing approved eight-egg catalog as untracked content outside regular registration. Do not add seen/egg saves, rewrite capture registration/rollback, invent stories/routes, promote special224–227 or copy research runtime. Preserve unknown masking and independent branch history, five languages, both HUD styles and desktop/mobile focus flow. After focused and necessary aggregate/build/browser checks, commit only this batch, integrate safely by normal push, publish and verify exact-SHA CI/Pages/live bytes. Three readable private Library attachments replace the Windows-incompatible ZIP materialization path. See [contract](../contracts/championship/DATABASE_DISPLAY_2026-10-13.md) and [evidence](../reports/database-display-2026-10-13/REPORT_ZH_TW.md).

## 2026-10-13 — Measure and reduce mobile Chrome TITLE entry cost

After publishing desktop browse `12c4b61a`, Owner delegates an independent small entry-performance batch. Measure URL→usable Skip, actual video first frame, and Skip→operable TITLE on the current formal artifact with isolated cold/warm cache and representative throttling; controlled Chromium is not Owner-device evidence. Modify measured costs only, starting with non-TITLE screen presenters. Keep the same app/router/save, already-lazy Pixi/Three/battleRuntime, approved 720p/1080p/540p media, image quality, skip/failure/reduced-motion/background/idle/music contracts and save validation. No deployment migration, ROM work or large rewrite. After focused/regression/CI/build checks, commit only this batch, normally push and publish, and verify exact-SHA CI/Pages/live bytes. See [measurement and bounded result](../reports/title-entry-2026-10-13/REPORT_ZH_TW.md).

## 2026-10-13 — Desktop Shop / Database browse layout

Owner delegates the small desktop layout batch: use horizontal space for the existing Shop list/detail and Database list/detail, retain mobile operation and both modern/classic styles. Scope is layout, readability and navigation/focus only; preserve registration, numbering, story, prices, economy, save and Battle. No new art, runtime, engine or ticker. Use an isolated QA context, check desktop/short desktop/390px phone, resize, five languages, scrolling and return focus. After self-review and tests, commit only this batch, integrate without force or moving Owner's main checkout, push and publish via existing Pages; verify exact-SHA CI/Pages and public bytes. Existing Pages size warnings do not authorize asset deletion or reduced quality. See [batch report](../reports/desktop-browse-2026-10-13/REPORT_ZH_TW.md).

## 2026-10-13 — Focused capture recovery, startup, classic UI and neutral authored labels

Owner delegated this focused batch after confirming quota reset: 「完成自審後可 commit、push 並發佈」 and 「通過後已授權提交相關檔案、非強制推送main並部署，核對exact SHA的CI/Pages」. Use an isolated worktree and QA context; preserve the user's main, other uncommitted work, AI/special fixes and Antigravity's tutorial asset routing work. Follow-ups include the provided tutorial battle MP4, bounded classic HUD/tool alignment and meat ground-depth corrections, and removal of the confirmed legacy branding from authored UI/error labels while preserving keys, IDs, research and player nicknames.

No new agent, art recreation, species/evolution change or unrelated debt scan is authorized. Unknown original save/TITLE restart and physical Safari causes stay unverified; do not infer OOM or claim an unreproduced issue fixed. Publication uses only the reviewed existing public-playtest selection and normal main push. See [batch evidence](../reports/capture-raising-recovery-2026-10-13/REPORT_ZH_TW.md).

## 2026-10-13 — Special hit on its launch frame: stop the battle-wide freeze

The Owner delegates the fix choice: 「修復方式交由你自行判斷，不限定一定恢復起手動畫。請根據根因，選擇對玩法影響最小、可驗證且不會再次卡死的方案；必要的演出流程調整，我授權你處理並記錄原因。」 They also direct:

- Start from the latest main and keep other people's changes.
- Do not just swallow the exception or force a result.
- Avoid double damage, double resource cost, a lingering presentation lock and accidental invincibility.
- Ask again before any large battle-rule or balance change.
- Reproduce with a test first, then verify the fix and normal battles.
- After self-review, commit, push and publish.

- **Root cause:**
  - An unengaged projectile can hit a special's owner on the launch frame (0210D690 / 0211D7C0).
  - The owner's hit reaction keeps running in the exclusive branch (0210D534). It replaces the script's pose and ends on a looping idle.
  - The script waits only on 0211D3A8 → 02047C48. The CPU oracle shows the prelude has no other exit.
  - The battle then freezes: in the prelude (the timeline throw) or silently in the primary.
- **Fix (OWNER_APPROVED_ADAPTATION, presentation flow):** while the special holds the owner's +94 lock, a script pose replaced by the owner's own notification lane counts as finished.
- **Unchanged:** hits, damage, costs, the reaction, the timeline detector and victory rules.
- **Original behaviour:** the original very likely waits forever too, but this stays PARTIAL until a full-encounter replay confirms it. See [the report](../reports/battle-prelude-hit-softlock-2026-10-13/REPORT_ZH_TW.md).

## 2026-10-13 — Corner stall: restore the original first, then a bounded improved AI

The Owner reports 「對戰角色被連續打到角落後，長時間停住、不移動也不出招」. They direct:

- Reproduce the stall first.
- Separate normal-game evidence from fixed-seed diagnostics.
- Trace the original ROM before changing anything.
- If it is a port error, apply a minimal fix with a regression test, and do not mask it.
- Then build a bounded improved AI prototype:
  - it may use only known positions, visible state and legal actions, with no future RNG and no unrevealed opponent decisions;
  - it must not add invincibility or endless kiting;
  - it must not disturb the existing simulation RNG sequence;
  - it must stay on the existing clock.
- Commit and record the original restoration and the improved AI separately, and label the improvement an Owner-authorized adaptation.
- After self-review and tests, handle it under the current publication authorization.

- **Original restoration:** a launch whose target was cleared on the same frame is refused by the initialiser, as in ROM 0211C0A0, instead of being refused at allocation. Before this fix the combatant held state 14 behind a looping walk and stood in a corner. See [the root-cause report](../reports/battle-corner-stall-2026-10-13/ROOT_CAUSE_ZH_TW.md).
- **Original behaviour kept:** the approach dead band in states 4 and 5 (021161F0 / 02116314) is CPU-verified against the ROM and stays unchanged in the original mode.
- **Not fixed in this batch:** the special-prelude timeline throw, whose root cause was still open (fixed in the later 2026-10-13 entry above).
- **Improved AI v1 (OWNER_APPROVED_ADAPTATION, separate commit):** when the original rule leaves a standing fighter idle inside the approach dead band for 20 battle frames, it issues the original walk notification toward the original aim point, using the reachable side when the target hugs a wall. It does this at most three times per decision and never in hit, down or recovery states. It draws no RNG. The runtime default stays ORIGINAL; menu battles use IMPROVED_V1, and ?battleAi=original restores the original rule. See [the AI report](../reports/battle-corner-stall-2026-10-13/IMPROVED_AI_V1_ZH_TW.md).

## 2026-10-12 — Approve move names, rename three characters, publish the remade shared VFX

The Owner delegated the move-name review: 「那些名稱你幫我審核啊，然後角色名稱也幫我更改。……你幫我核准以後就可以寫入遊戲並補齊翻譯。完成以後就commit 並push整合發佈至main」. On the private VFX pack: 「那包當然可以發佈啊，都已經重做了。你幫我審查一下吧若沒問題就是接入遊戲使用然後發佈啊」.

- **Move names (approved by delegated review):** every one of the 565 species moves has an approved five-language name in `src/championship/text/battleMoveNames.js`, keyed by stable skill ID. 504 generic rule candidates were rewritten. Values, IDs and owner links are unchanged. See [the review document](../reports/battle-move-names-2026-10-12/REVIEW_ZH_TW.md) and [the approved table](../reports/battle-move-names-2026-10-12/MOVE_NAMES_APPROVED.v1.csv).
- **Character names:** the three in-game names that were still original-work names now use the Owner's own name table:
  - 181 地嘯暴龍;
  - 211 黃銅王猿 (OC-220, chosen over OC-211);
  - 222 天穹帝龍.

  The other five table differences keep the in-game spelling.
- **Remade shared VFX (published):** revision `original-shared-review-210-seamfix-r1` (210 cells; Blender procedural; no original pixels; bank 110 excluded) and its three battle-text atlases now play on the approved public playtest URL. The approval is recorded as `acceptedOriginalSharedVfx` in `src/data/championship/public-playtest.r1.json` and hash-selected in the build inputs. The manifest's review flags stay as provenance, as for the accepted characters. Unselected revisions and candidates stay local. Pixels, timing, collision and damage are unchanged; `?vfxOriginal=off` shows the base art.

Still not authorized: gameplay changes; redrawing bank 110 (assigned to dot).

## 2026-10-12 — Dynamic battle presentation: original proportions, moving camera, skill–field interaction

The Owner shared two screen recordings of an arena fan game and asked for battles with that feel, built with the project's own original characters, moves and effects: 「我想讓我的戰鬥系統我的自創腳色們，也能擁由如同影片中的對戰動態效果感」, then 「就是全權交給你去設計跟處理…是我們自己的角色跟我們自己的招式絕招」. They then fixed the direction:

> 「角色維持原作的相對大小，取消額外放大 1.5 倍；原創圖片的清晰度照樣保留。我剛才建議保留 1.5 倍當基準，就不採用了。動感靠鏡頭拉近、拉遠與跟拍，加上既有技能特效和場地的互動，例如落地揚塵、命中衝擊波、爆炸碎屑、短暫焦痕。這些要對準真正的出招位置、命中點與地面，不能只是浮在角色身上的光效。這就是給 Claude 的最新方向：原作角色比例＋動態鏡頭＋技能與場地互動；先做視覺演出，保持傷害、碰撞與勝負規則不變。」

`OWNER_APPROVED_ADAPTATION` for the battle field presentation only:
- **Proportions:** under the dynamic presentation, completed original bodies are drawn at the original relative size (no 1.5× display factor) at their full density-4 resolution. The 2026-10-10 1.5× factor remains only in the `?battleFx=classic` comparison view.
- **Camera:** the camera follows the fight on the existing Pixi world container. It pushes in on a launch, follows live projectiles, pulls out to the whole group, punches and shakes on heavy hits, and holds on a knockout. Reduced motion keeps a steady shot.
- **Skill–field interaction:** take-off and landing dust, run dust, hit shockwaves, explosion debris and short-lived scorch are placed at the real launch point (the effect actor's first position), the real contact point (the native impact or the projectile's last position) and the ground beneath it (native ground y, height removed). These are not glows floating on a body.
- **Existing effects:** the Owner's own shared VFX pack and the existing native effect pool keep their timing and positions.
- **Unchanged:** simulation, damage, collision, timing, RNG, verdicts and save; classic view via `?battleFx=classic`.

Then the Owner authorized delivery: 「都做好後自審沒問題就commit 並push整合至main」, 「要發佈」 and 「都做好後就一樣commit並push然後發佈整合至main」 — self-review, commit, push, integration into `main` and publication through the existing Pages playtest.

On move names the Owner directed: 「我沒有另外的招式表，請你從現有技能資料、角色對應和已完成的原創特效清單整理。保留穩定的技能 ID、角色關聯及傷害、屬性、射程等既有規則，區分『技能本身』與『共用特效配方』…先查找專案裡已有的核准名稱與五語翻譯，有就沿用；缺少名稱的…擬定原創名稱，標記為待審候選，不要把通用組字當成已核准的正式招名。先交一小批代表角色的對照表供審查…演出驗收可以先用技能 ID 對照。」
- Display: only approved names are shown. The 30 special skills keep their approved five-language names. A species move without an approved name shows the character's name with 技能／絕招, and local acceptance (`?battleFxDebug`) shows the stable skill ID. The generic composed wording is withdrawn.
- Candidates: the review batch of 24 moves across 9 characters, plus rule candidates for the remaining 541 moves, are in [the review document](../reports/battle-move-names-2026-10-12/REVIEW_ZH_TW.md). All are pending review and unused at runtime. No skill ID, owner link or value changes.

Still not authorized: gameplay changes such as a beam clash; showing candidate names before approval.

## 2026-10-12 — Correct and publish the new-game gift-letter brand wording

Owner reports the two TITLE opening gift letters still show 「數碼獸／數碼蛋」 (Sentinel_cfc02d51dad48191b422823d4462a773), then explicitly directs 「改完自己審查沒有問題就送上去commit跟push並發佈」 (Sentinel_34621683f3508191bb44e93ffef6ca07). Dot relays this bounded implementation and release: use the existing centralized 拍檔／培育蛋 terms across five locales, check the actual envelope/letter flow, preserve player names and old saves, run focused/CI/build/validate checks, then normal main push and existing Pages exact-SHA verification. Three existing product hashes may be updated for these three changed modules. Do not change registry-wide term approval, research, IDs, gameplay, player storage or unrelated assets. Keep Owner main and Claude's battle conflict untouched. The newly reported full-tutorial actor/texture and return-to-TITLE issues are a separate diagnostic task. See [scope and checks](../reports/opening-letter-brand-2026-10-12/REPORT_ZH_TW.md).

## 2026-10-12 — Publish the independently reviewed eight-egg size and CSS touch correction

Owner requests native-sized eggs (Sentinel_ec2469868d0c8191b5fc1f129a04b880) and explicitly includes every egg (Sentinel_0ad6158a0628819197b140ea7ae3f3c4). After independent R1/R2 hash, geometry and landscape edge-tap review, Parent authorizes this bounded release under the Owner's self-review then publish instruction (Sentinel_cac9fa4b6e18819182496a5bde0bea78), local synchronization instruction (Sentinel_bc03219eebf48191bc531dfda959e940), and commit/push/publication instruction (Sentinel_7bfe8e2ba1848191a3eb73643142988c).

Only e000–e007 Raising visual normalization and their 44 CSS-pixel minimum touch area are approved, with the focused test and necessary release records. Preserve original art, cage/layout, other actors, Battle, evolution and save authority. Update exactly the two existing product approval hashes. Run the repository CI and formal build/validate, commit, integrate latest main without force, push and verify exact-SHA CI/Pages plus public artifacts. Preserve all Claude work and its unmerged VS5 conflict. This supersedes the pre-review no-push pause solely for this reviewed egg batch. Physical-device acceptance and commercial rights remain unverified. See [evidence and R2 correction](../reports/egg-native-sizing-2026-10-12/REPORT_ZH_TW.md).

## 2026-10-12 — Publish the reviewed NS33 opening film in the existing TITLE flow

Owner message `Sentinel_3dfc9984246c81918d9ca360d66ce7f3` at 2026-10-11 23:20 UTC: 「用好了就接入然後發佈啊。之後如果有有問題，我們再修就好。」 The Owner selected their original `ns33.mp3` music and authorized integration, isolated-worktree commit, normal main push and the existing Pages publication after the necessary checks. Only the reviewed 48.5-second textless 720×1280 H.264/AAC final file (SHA-256 `74e171baa7a3893a7e5e1274dab699339e9753733c1681ee18aff4f5dbaaf184`, 14,563,538 bytes) is selected. No production sources or music stems are published.

The film is a DOM presentation inside existing TITLE: immediate skip, muted inline startup, explicit sound consent respecting preferences, uninterrupted 15-second TITLE idle replay, graceful media failure, reduced-motion manual playback and existing five-language brand copy. Keep the same router, save, Pixi application/ticker and gameplay. Preserve collaborator work and the player's 8732 origin. Physical-device acceptance and complete subjective listening remain unverified; publication permission does not change those labels or commercial rights. See the [implementation contract](../contracts/championship/NS33_OPENING_FILM_2026-10-12.md) and [validation report](../reports/ns33-opening-2026-10-12/REPORT_ZH_TW.md).

## 2026-10-12 — Ranch opens right under the HUD; locked covers under the whole board

Looking at the published preview, the Owner asked 「你上方一定要留空白嗎?不能像圖一那樣不空白嗎做好就COMMIT PUSH跟整合至MAIN」 and, with a phone screenshot of a hole below the ranch, 「但是這塊空白能補上就好嗎」. A ranch with rows below its board (the locked preview or a granted annex) now opens with the board right under the HUD. The headroom stays above it: a drag down shows it, and tapping a resident brings its whole body into view. The locked covers now run under every column of the board, so panning never opens a hole; the padlocks stay on the expansion's ten bays. For Cage Edit the Owner added 「這裡也要補上可擴充開放的格子」, so the locked rows there now run under all ten board columns as well. The sheet says the other locked hexes are kept for later expansions, how many and how still undecided, and the expansion cap remains the Owner's call. The tutorial and legacy layouts keep their centred view. This authorizes the commit, the push and the integration into `main`, with publication through the existing Pages. Nothing else changes: no walkability, save, price or payment change.

## 2026-10-12 — Ranch expansion for every player (locked preview), real loading progress, UI polish

The Owner attached dot's UI handoff (`CLAUDE_UI_HANDOFF_20261011.md`, base `6d712b90`) and directed: 「請依附件接續 UI／HUD、使用者體驗與轉場打磨。沿用現有藍色蓋板完成後排擴充預覽，加入真實載入進度；先核對已發布版本，不要重做已完成的方塊旋轉、觸控／貼上與貨幣图示。片頭影片另案繼續，兩邊避免同時修改相同檔案。把籠子擴充系統也上線,全頁面或分頁跟功能頁面設計或籠子能容納的寵物數量都交由你評估跟決定,你只要跟我說為什麼你會這樣決定,請把這些UI /HUD介面再一次打磨優化…完成後請自審」.

「上線」 together with 「完成後請自審」 authorizes committing this batch to `main` and publishing it to the existing public-playtest Pages destination after the self-review and gates. Scope:
- **Ranch:** a native ranch without the expansion shows the annex's rows 3–4 locked under the original blue Lid, with a few padlocks.
- **Entry points:** a 查看擴充 entry on the ranch and in Cage Edit opens one sheet. The sheet says what the expansion adds, the rules it keeps, that the 16-resident limit stays, and that obtaining it is 尚未開放, with its purchase action disabled.
- **Loading:** ranch and battle loads show real step and byte progress. A ranch load is given up on when it stalls, no longer at a fixed 60 s.
- **Dialogs:** dialogs return focus to their opener.

The Owner delegated the page design and the resident capacity. The decisions are:
- no separate page or tab: Cage Edit plus one sheet, because the annex is the same honeycomb;
- the 16-resident limit stays, because it is the original's 16-slot resident pool, and keeping it also serves fairness and phone performance.

Not authorized and not included:
- price, a free unlock path, an expansion cap, fairness rules, payment, entitlement or a diamond ledger;
- any ordinary-player grant (the prototype grant stays QA/developer-only);
- walkability, save-format or gameplay changes;
- cube, touch/paste, currency icons or HUD logic;
- intro-video or TITLE files.

Existing granted annexes, layouts and saves are kept as they are. See [scope and evidence](../reports/ui-expansion-loading-2026-10-12/REPORT_ZH_TW.md).

## 2026-10-11 — Publish reviewed Touch R3 / Currency HUD R1 separately

The Owner directly authorized this receiving release chat: 「我授權發布已審查的 Touch R3／Currency HUD 這批 32 檔變更，包含手機防誤觸、明確複製貼上及貨幣列。請核對差異與測試後 commit、push 至 main、部署既有 Pages，並同步本機。保留其他協作者改動，不包含儲值、支付或付費開通。」 Publish its exact32 reviewed files plus necessary records with normal main push and existing Pages, then verify same-commit CI/Pages, local main and public hashes. Runtime25 paths match reviewed sequential candidate overlay; CI1679/1679, focused77, mobile16, four browser gates and formal build/validate9308 files pass. Diamond remains preview only; existing Bits balance and save authority unchanged. Physical iOS/OS clipboard remain UNVERIFIED; prior12 missing internal reference paths and public C long-flow limitations remain open. No recharge, payment, paid unlock, diamond ledger, new online LINK backend or other collaborator changes. See [scope and evidence](../reports/touch-hud-r3-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Publish reviewed and accepted six-face Cube R2 separately

The Owner directly authorized this receiving release chat: 「我授權發布已審查的 CM03／CM24 蜂巢前景修復，以及接下來完成並通過驗收的六面方塊自由旋轉。請各自核對差異、測試及 build／validate 後，分批 commit、push 至 main、部署既有 Pages 並同步本機。保留其他協作者改動，不混入金流、付費開通或其他未驗收功能。」 Cube R2 is now locally accepted with the reviewed product bytes unchanged: focused25, full LINK/PASSWORD16, CI1663/1663 and three browser gates, formal build/validate9292 files. Publish only its six-file allowlist plus necessary records using normal main push and existing Pages, then verify same-commit CI/Pages, local main and public hashes. Physical iOS remains UNVERIFIED. Mobile R3, paste UI, currency HUD, payment/unlock and other unaccepted work are excluded; no new online LINK backend or player-save migration. See [scope and evidence](../reports/cube-r2-2026-10-11/REPORT_ZH_TW.md).

> Reading guide — instruction maintenance, 2026-09-14: the dated Owner records below are preserved. Match authorization to the current task, batch, assets and destination. Later scope-specific continuation supersedes an older batch's stop only within that scope; it does not approve new gameplay, rights or publication. Use [authority by question](../README.md#authority-by-question) for evidence claims and [the current shared-file protocol](SHARED_FILE_UPDATE_PROTOCOL.md) for coordination. No new product or publication authorization is created by this annotation.

## 2026-10-11 — Reviewed CM03/CM24 fold foreground integration and bounded visual acceptance

Parent/dot explicitly selected the exact original two-file stencil candidate on C base 53939f7ec46de322d7d2d1d349eaef104d0f5b3b, rejected the mesh experiment and directed integration, formal build/validate and handoff to the existing release task. The original framebuffer zero-tolerance result remains FAIL. Parent's independent visual review accepts only the exact recorded hashes, viewport/DPR/poses and tiny differences in [VISUAL_ACCEPTANCE.json](../reports/annex-foreground-2026-10-11/VISUAL_ACCEPTANCE.json): desktop actor-free three listed pixels have per-channel differences at most one with alpha unchanged; the separately recorded front blue-channel point is not expected occlusion. Other coordinates, larger differences, art/shape/displacement changes remain blocked. Mobile retains the original zero-difference criterion. This is a bounded presentation acceptance decision, not source evidence or a generic test relaxation.

Only fold base lookup, clipping/projection and foreground depth are changed. Preserve existing maps, actor scale, collision, save, single Pixi owner and ordinary-player entitlement. No paid unlock, UI/B/cube or renderer monkey patch is included. Existing Owner quotes about annex checks and self-review/publication remain dated provenance; do not treat the earlier receiving-chat C-only authorization as publication approval for this batch. The receiving release task must validate applicable authorization and stop if direct authorization is required. See [scope and evidence](../reports/annex-foreground-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Publish reviewed Performance C: optional Battle audio, required VFX retained

The Owner directly authorized this receiving local chat: 「授權將已審查的 C 四檔及必要發布紀錄，經正式 build／validate 後 commit、一般 push 至既有 main、發布至既有公開 Pages，並完成本機同步與公開 hash 核對。」 This is a separate C batch based on 89b4ffa1faf78a182e5d54171f19c4761dde791a and supersedes the earlier A-only exclusion solely for the exact C candidate and necessary release records. The four reviewed hashes are recorded in the release file list; the handoff records independent review, 58 package hash checks, 17 independent checks, five controlled browser scenarios and complete CI 1,642/1,642 with loopback revalidation. Only audio is optional; core visual resources and required Three VFX retain their readiness gate. Update exactly two existing product approval hashes. Preserve all unrelated work, run formal build/validate before commit, then verify the existing CI/Pages, local main and public hashes. At most one bounded public normal-flow smoke; retain failures without claiming PASS. Expansion/UI, B, cube, actor geometry and the pre-existing CM03/CM24 fold foreground issue are excluded. See [scope and evidence](../reports/performance-c-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Publish independently reviewed Performance A: two-worker character loading

Owner's explicit commit/push/public integration instruction (Sentinel_d01bb93584408191bde36e59ea90a3de), self-review then publication (Sentinel_cac9fa4b6e18819182496a5bde0bea78), local synchronization (Sentinel_bc03219eebf48191bc531dfda959e940), and 「好你繼續工作，用好的就去發佈」 (Sentinel_ede15a1f2c8c81919b776025a59ba9fc) remain applicable to this reviewed release. Parent independently matched all eight before/after hashes, reconstructed the four-file patch and browser inputs, passed five queue/race/retry plus seven ownership checks, and explicitly approved these exact four files through the existing public-playtest release gates, commit/push, CI/Pages, live hashes and local-main synchronization. Update only the three changed product approval hashes and necessary release records. Describe a bounded two-worker scheduler; do not claim public speed halves or decode peak memory cannot rise. Public cold testing is at most one diagnostic round, with failures retained rather than repeated long waits. B is a separate uncommitted candidate after this release receipt; C, cube changes and actor geometry are excluded. See [scope and evidence](../reports/performance-a-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Publish the independently reviewed three-file resident-readiness clock P1

Owner explicitly directed commit/push/public integration (Sentinel_d01bb93584408191bde36e59ea90a3de), self-review then publication (Sentinel_cac9fa4b6e18819182496a5bde0bea78), local synchronization (Sentinel_bc03219eebf48191bc531dfda959e940), continuation and repair after quota reset (Sentinel_41317edf3a5c8191be84c51ce1c4b7a8), and 「好你繼續工作，用好的就去發佈」 (Sentinel_ede15a1f2c8c81919b776025a59ba9fc). After independent review of the exact three-file clock candidate, its readiness/getter boundaries, counters, RNG boundary and visual evidence, Parent approves this separate release after the seven-file hotfix. Run complete release gates and verify the remote CI/Pages, live hashes and isolated public hold→ready→normal input smoke. Update only the two existing product approval hashes and necessary publication records; preserve all unrelated worktrees/untracked files. Parent subsequently confirmed that the observed public Hunt download timeout is a separate reliability issue and must not block this independently reviewed clock release; retain the incomplete Hunt capture/text smoke as incomplete. Battle loading and brand wording remain separate. See [scope and evidence](../reports/clock-ready-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Publish the independently reviewed seven-file tutorial and rope hotfix

Parent independently approved the exact seven-file candidate after verifying 14 before/after hashes, six product bundle inputs, focused regressions and five-language UI evidence, and directed: 「核准這個精確7檔集進入公開測試版hotfix build/發布流程」. Commit/push to the existing main/Pages playtest only after required gates; update exactly six existing product approval hashes and necessary release records. Preserve unrelated worktrees/untracked files. Keep the unreviewed clock P1, Battle-loading work and further debranding separate; this authorization does not declare all main-flow P1 issues resolved. See [release scope and evidence](../reports/tutorial-rope-hotfix-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Publish the independently reviewed loading recovery R1 + R2

Owner authorizes the exact reviewed R1 16-file set with the six R2 replacements for the existing public playtest. Parent independently verified file hashes, the permanent Pixi-request document recovery, failed-save no-reload behavior, and retained gameplay/tutorial data, then directed: 「先完整必要release gates／CI與production build，再commit/push/Pages」. Update only the 14 selected product-file approval hashes; necessary generated preload output and publication records are listed separately. Preserve room, values and all unrelated untracked work; no force/reset/clean. Confirm remote main, CI/Pages and live build/assets at the same SHA, then continue the original organic tutorial save. Gate double-tap wording and the second-target legacy species name remain separate follow-up defects. See [the release scope and pre-publication validation](../reports/loading-recovery-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-11 — Reviewed handoff reconciliation, two-species contact shadows and reversible local migration

Owner requests direct file/result coordination, says 「做好後請你自我審查沒問題就發佈」 and 「本機端檔案也要記得更新喔」, and delegates the local branch integration with 「這些交給你去處理，好嗎？」 / 「我只負責看成果」 / 「嗯嗯」. Parent independently reviewed the bounded candidate and R2 preservation ledgers, then authorized exact allowlist commits, required CI/build/normal-flow gates, main/Pages publication and reversible original-checkout migration after those gates pass.

Scope: preserve selected offline handoff tools and tests; isolate synthetic save stores without changing the production lock default; publish only the visually reviewed contact-shadow renderer/helper for species-218 and species-034. Unknown species retain the prior fallback. Add the helper to the existing hash-selected build/module list; no new art, movement rule, application, save, destination or rights claim. The r18 production-promoter change is explicitly excluded: keep main's original r17 script and archive local r18 bytes. Preserve all local research, two unique commits, dirty-file originals and final-target collisions before migration; do not force checkout, clean, reset or restore intentionally excluded bytes over main. The independent room worktree is outside this release. See [the scoped integration record](../reports/reconcile-main-2026-10-11/REPORT_ZH_TW.md).

## 2026-10-10 — R7 / R9 / R10 reviewed fixes and safe local content sync

Owner says 「做好後請你自我審查沒問題就發佈」 (`Sentinel_cac9fa4b6e18819182496a5bde0bea78`) and 「本機端檔案也要記得更新喔」 (`Sentinel_bc03219eebf48191bc531dfda959e940`), then confirms continuation after a tool cancellation (`Sentinel_660355a8b82881918bff1bcce1b8b7aa`). This authorizes the reviewed Gate disposal, title controls, tutorial drag/cancel and bounded evolution-symbol replacement, their required validation and unused-symbol public artifact exclusion, commit/push to main and the existing Pages playtest after the gates pass. It does not authorize a rights-clearance claim, history rewrite, room candidate or actor/art scaling. Original-project content is backed up and merged by hunk; title files with missing R8 prerequisites remain explicit semantic conflicts. See [the scoped validation and local-sync report](../reports/release-r11-2026-10-10/REPORT_ZH_TW.md).

## 2026-10-10 — Publish the explicitly selected original runtime batch

Owner requests 「做好請commit 跟push並整合至公開發佈版」 and explicitly replies 「可以公開」 at 00:28 UTC (`Sentinel_8d960f4a95048191aaceee1ffa0fa441`) to the scoped question covering 222 original characters/HUD and UI art, 37 cages/35 thumbnails, 17 hunt terrain families, 11 arenas, comic R2 and accepted CM03/CM24 foregrounds. CM24 final ZIP download was confirmed at 00:27 UTC. This authorizes commit/push/integration and deployment to the existing Owner playtest site after required checks. Preserve all 195 original CI modules and add the 20 required modules; do not skip tests for publication. Exact selected outputs and hashes are recorded by the existing public-playtest policy and build-input contract. ROM, research payloads, masters and private candidates remain excluded; commercial rights and full-game acceptance remain unverified.

Owner additionally requests updated descriptions (`Sentinel_f0def42cca508191a40f88f42c9b9ff5`): README and GitHub About describe original creature companion raising, hunt/capture, cage management, automated tournaments, portrait web and five languages. Championship remains a working title; neither Candidate A nor real-time PvP is claimed as finalized. Preserve historical evidence and rights limitations. See [the bounded integration report](../reports/public-original-intake-2026-10-10/REPORT_ZH_TW.md).

## 2026-10-06 — Publish the ranch, personality and annex batch

The Owner asks 「新做好的籠子地圖對於牧場跟擴充都適用嗎?」 and directs 「自審沒問題就COMMIT跟PUSH整合至正式版看看」. After the self-review, commit the three work packages below to `main` and publish them to the existing public-playtest destination once the gates pass on the built artifact. This adds the batch's three new first-party modules (`src/championship/cage/ranchExpansion.js`, `src/championship/raising/nativeRaisingRanchRing.js`, `src/championship/presentation/raisingRanchArtPlan.js`) to `WEB_BUILD_INPUTS.v1.json` and its public-playtest approval list, refreshes the hashes of the listed files the batch changed and regenerates the startup module preload list. It adds no asset, destination or rights claim. The new original cage maps arrived on `main` meanwhile (`79f63dd3`, entry below) and are merged in, not re-authored: they keep the shipped manifest's field IDs, sizes and frame counts, and the annex draws through the same loader and art plan as the main ranch, so both use them. The annex grant appears only with `?presentation=developer` or `?ranchExpansion=prototype` and charges nothing. During the self-review the Owner added 「本來想說都是六角形應該可以拼起來」 and 「這中間空白區域也太大了吧!」 about the gap between the main ranch and the annex band. The annex is therefore drawn as the honeycomb's next two rows, with no gap, both on the ranch and in Cage Edit, and it is published with the batch. No force push, rebase, reset or cleanup is authorized.

## 2026-10-06 — Publish the highlight burst module the settings publication missed

The 2026-09-29 redesign approved the bounded Three.js highlight prop, and the 2026-10-04 publication was to register the batch's new first-party modules, but `src/championship/presentation/highlight/createHighlightBurstThree.js` was left out of `WEB_BUILD_INPUTS.v1.json`: `main.js` imports it dynamically, and the Pages closure check follows only static imports and the listed `moduleEntries`. The public playtest answered 404 for it, so a won battle landed the result plate without the shards. The Owner chose 「Commit and publish」: add the module to `files`, `moduleEntries` and the public-playtest approval list at its current hash, and publish `main` to the existing public-playtest destination once `build:playtest`, `validate:playtest` and a won battle on the built artifact pass. No other file changes; this adds no asset, destination or rights claim. No force push, rebase, reset or cleanup is authorized.

## 2026-10-06 — The new original cage maps replace the old ones in the game

After the opus cage-art rounds r1–r17 were reported (35 of the 36 in-use cages redrawn as original Blender 2.5D fields; the Waiting Room kept by its spec; final layout review PASS 11 / REVIEW 26 / FAIL 0), the Owner asks: 「能用新的籠子地圖版本替換掉舊的原作版本並確認地圖的功能都有接入遊戲,也有實質作用或累積數值 然後COMMIT跟PUSH並整合發布至正式版嗎」.
- The ranch and the cage editor now read `assets/production/cage/original-opus-v1` (registered in `ART_PRODUCTION_INDEX.json` as `art:cage:original-opus:v1`, rights `PROJECT_ORIGINAL`, no ROM pixels). `licensed-runtime-v1` stays stored and indexed but is no longer loaded. Shop goods icons are unchanged.
- Art only: collision, walkability, ranch placement, capacity and cage training stay in the Cage runtime, keyed by cage definition. Their existing parity cases (all 28 training writers, capacity and waste allocation, overnight Cage effects against 168 original CPU calls, live growth) pass unchanged.
- Commit to `main` and publish to the existing public-playtest destination once the gates pass on the built artifact. The new bundle's 42 files are added to the publication list; this adds no new destination and no shipping or commercial-release claim (`shippingReady` stays false).

## 2026-10-05 — Ranch top edge, personality in battle, and a non-paid ranch annex prototype

After the read-only review of the non-animation handoff and the report on the ranch edge and paid expansion, the Owner directs three work packages, each reported when finished without asking again before the next; only destructive changes, undecided payment rules or real blockers stop for a question:

1. 「修正牧場角色越過上緣及高個角色被遮住。依實際程式證據做最小修正，移動邊界、腳底／影子與畫面轉換必須一致；不要靠單獨下移角色掩蓋。必要的原作追證只用來解決具體疑點，不讓它無限阻擋可確認的修復。」
2. 「接入性格＋當下狀態的自動戰鬥偏好。把 W1 必要的資料接線與紀錄，和第一個能實際看出性格差異的 W2a 一起推進。先在自由／練習模式做兩種對照策略，保留原有合法動作、傷害公式與 baseline 回退。用正常進場流程驗收，不停在只加紀錄、沒有行為改變。」
3. 「完成牧場＋10格擴充的必要設計，並實作可操作的非付費原型：增加空間、保持格子清晰、支援直向捲動，驗證配置、碰撞與保存重開。」 A reversible technical choice between a single row and zones is the implementer's; only real player-rule divergences go to the Owner. Old saves are kept, new data is versioned with a migration, and the Owner's save is never reset.

Also: 「價格、免費解鎖途徑、擴充上限、競技公平規則與真實金流尚未定案；先做原型與必要介面，不自行接支付或決定收費。訓練數值未進戰鬥的疑點請記錄精確證據，不順手改整套平衡。」 Character animation in production and the paused Tamer Info change are not touched. To 「增加格子數量後(例如上下兩排)_現在籠子場地的大小就可以再縮小一點 你覺得呢?」 the answer was whole-number scaling (2× on phones) with vertical scrolling only where the frame needs it, which the first package implements. The cage-map vanishing seen once on a QA save is recorded, not investigated. Personality wiring under this entry restores traced original behaviour; the annex is `OWNER_APPROVAL_PENDING_ADAPTATION`.

## 2026-10-05 — Battle facing, naming every catch, and the state of game values

After 「繼續發佈」 (the Retro Blue & Gold theme was published as `bb6c7ef8`), the Owner reports: 「戰鬥時腳色的面朝方向不對,還有捕捉狩獵有複數時,沒辦法改抓到的其他隻的名稱只能改第一隻的,然後很多遊戲數值都沒接上,說是因為原作DOM的反向解讀還沒做完還是甚麼的,像個性跟進化條件之類的」.
- Fix the battle facing and let every catch of one hunt be named. Both are presentation and flow fixes; the traced battle simulation and capture records are unchanged.
- For game values, report which ones read traced original data and which remain untraced. Rules are not invented: untraced behaviour stays `UNKNOWN_REQUIRES_TRACE` until the evidence closes it.
- Shown the fixes, the Owner chose 「提交並發佈」: commit to `main` and publish to the existing public-playtest destination once the gates pass on the built artifact. This refreshes the hashes of the listed files the fixes changed and adds no new file, asset, destination or rights claim.
- For the values, the Owner chose 「先做完整盤點表」: an inventory of every player-facing value, its evidence status, where it is used and what evidence is missing, before any tracing work is prioritised.

## 2026-10-04 — The earlier interface skin returns as a theme

The Owner asks: 「原本仿原作的介面皮膚能不能加回去並放進設定的介面選擇就用然後另外取個名字不要提到原作之類的」, then 「就是舊皮膚但用改版後的樣式」. Bring the earlier interface skin (`src/championship/app/nativeUiSkin.css`, unlinked by the 2026-09-29 redesign) back as a fourth appearance theme. It looks like the earlier skin but keeps the redesigned layout and components, applies only when the player chooses it, and carries a player-facing name that does not refer to the original game: 「復古藍金」 / Retro Blue & Gold (internal id `classic`). Internal records keep its provenance: the design notes in `docs/art/production/ui/` and this entry. The skin is authored CSS. Its only runtime art is the already-approved toolbar cell set, and no ROM-derived, decoded or reference file is added. The other retired layers (the daylight glass layer and the per-screen layout layers) stay unlinked. Gameplay, numbers and the save format are unchanged. Shown the result, the Owner chose 「提交並發佈到正式站」: commit to `main` and publish to the existing public-playtest destination once the gates pass on the built artifact. This refreshes the approved hashes of the listed files the batch changed and adds no new file, asset, destination or rights claim. No force push, rebase, reset or cleanup is authorized.

## 2026-10-04 — Finish the settings round and publish it

The Owner directs: 「請繼續把之前沒做完的完成」, then 「全部完成後自檢沒問題就COMMIT跟PUSH且整合到MAIN發布」. With the settings-round instruction 「做完請你commit並push整合至main,且推到正式版」, this covers the work left open after `bfb1f28`: the settings report and glossary, per-tier performance measurement, the regenerated startup module preload list, the fixes found by the final checks and by the separate acceptance session, and publication. Once those fixes and the self-checks pass, add the batch's new first-party modules and stylesheets to `WEB_BUILD_INPUTS.v1.json` and its public-playtest approval list, refresh the approved hashes of the listed files the batch changed, and publish `main` to the existing public-playtest destination after `build:playtest`, `validate:playtest` and the local gates pass. It adds no asset, destination or rights claim; physical-device, rights and commercial-release acceptance stay separate. No force push, rebase, reset or cleanup is authorized.

The Owner also asks which skills and plugins can help game development and game UI/HUD art and construction, and to use them more. Third-party skills are installed only after the Owner confirms each install.

## 2026-09-29 — Commit and merge the UI redesign and settings to main

The Owner directs: 「先把做好的都commit 跟push整合至main」, and hands the settings acceptance checks (open, back button, Esc, persistence, save-failure retry, reset keeps the save, live language switch) to a separate session. This authorizes committing this session's UI redesign and settings work to `main` and pushing it, leaving other agents' uncommitted files untouched. It does not authorize publication: `WEB_BUILD_INPUTS.v1.json` is not refreshed, so the Pages build stops at its input check until the Owner approves publishing after acceptance. No force push, rebase, reset or cleanup is authorized.

## 2026-09-29 — Formal settings: appearance, quality, sound, language, access and data

The Owner adds a formal settings screen to the existing game: three themes (night, clear, warm) plus follow-system; graphics quality auto/saver/balanced/high with real renderer parameters; mute, master volume and only the sound categories that have real sources; Traditional Chinese and English across the whole player flow with a glossary and coverage check; text size 100/115/130, HUD density and reduced motion; flash intensity and a full/compact important highlight, with the highlight composition fixed so nothing covers the verdict or the amount. Preferences are versioned, kept apart from the game save, report storage failures honestly with a retry, and resetting them never touches progress. The 2026-09-29 redesign boundaries still apply: no invented rules or rewards, no second app, router, save or state, and no fake sign-in or cloud-sync claim.

## 2026-09-29 — Whole-game UI/HUD redesign, Hunt slow-network loading, local autosave and account direction

The Owner asks: 「請處理狩獵場慢速網路載入的問題」, then for a commercial-grade takeover that completes 「全遊戲 UI／HUD、頁面構圖、視覺配色與重要事件演出的整體重設計」 directly in the existing game, acting as UI/UX designer, art director, front-end engineer and QA. The highest priority is the empty band above the Raising Home habitat: find its real cause, design three Home states (none selected, selected, full record) and one consistent HUD behaviour for tools, dragging, switching, menus and lifecycle moments. A new art direction is chosen from compared candidates, with colour codes, type scale, component rules and one signature element, and is carried to every page (title, new game, continue, Home, roster, record, cage edit, shop, database, schedule, tamer, help, system menu, Gate, loadout, Hunt HUD, capture result, battle select, party, battle HUD, result) with 44×44 targets, focus handling, safe areas and tablet columns. Feedback is tiered (daily, ordinary result, important highlight); one high-quality highlight template runs from a real event in five phases (prepare, build, charge 0.6–1.0 s, burst, reveal and settle) with bounded Three.js props, Web Audio, reduced-motion support, no fabricated rewards and presentation kept separate from state. Engineering uses design tokens and a component system instead of stacked skins or `!important`. Verification covers 390×844, 360px, 820×1180, 1024×1366 and 1440×900 through normal entry, with measured frame times, and keeps browser emulation separate from real devices.

Authorized to change: UI/HUD position, size, layout and display; character cards, status bar, toolbar, menus and dialogs; page composition; colours, backgrounds, panels, borders, type and icons; entry grouping and return paths; responsive layouts; feedback, transitions and event presentation. The old glass panels, blue hex ground, gold frames, capsule buttons and fixed character data area are explicitly open to re-evaluation (this reopens the 2026-09-16 preference for the original ground). Unchanged: characters, animations, habitats and cages, maps, gameplay, numbers, evolution, collision and the save format; verified original behaviour stays; unknown behaviour stays unknown; no invented evolution conditions, battle rules, capture odds, refund rules or rewards; no second app, router, save, battle core or world state. Last round's fixes are kept (save on leaving any screen, New Game confirmation, purchase and stock sync, the unconfirmed cage-layout prompt, database return position, schedule detail and the battle leave confirmation).

A pasted addition, confirmed by the Owner for this round (「納入本輪」): write the local save automatically after important operations through the existing save entry, only in safe states and with coalesced writes; show only real save states (保存中／已存到本機／保存失敗) and keep manual save as a fallback; verify purchase, rename, cage confirmation, settlement, background and reload; design login, logout, account switching, sync status, first-login import and conflict flows as a developer preview only, never in the player flow; write an account/cloud plan. Until a cloud service exists there is no fake sign-in and no local save is labelled as cloud-synced.

This round is local implementation and verification only: 「本次不自動 commit、push、merge 或 deploy；不 reset、clean、不刪除既有成果、不覆寫我的正常存檔」, using an isolated browser and test saves; other agents' changes, assets and tests are kept; normal-entry flows are not replaced by developer jumps, and fixtures that prepare legal progress are labelled. Presentation changes under this entry are `OWNER_APPROVED_ADAPTATION` of presentation, not original evidence; the bounded Three.js highlight prop is approved by this entry. Accounts, cloud services, paid services and save-format migration still need the Owner's decision. Scope, evidence and results: [UI redesign report](../reports/ui-redesign-2026-09-29/REPORT_ZH_TW.md) and [account and cloud save plan](../planning/ACCOUNT_CLOUD_SAVE_PLAN_2026-09-29_ZH_TW.md).

## 2026-09-28 — Publish the page and flow integration to the public playtest

After the merge below, the Owner directs: 「請發佈到正式站」. Publish the page and flow integration merged into `main` at `fd6cb67` to the existing public-playtest destination in `public-playtest.r1.json`. This authorizes adding the batch's new first-party module `src/championship/app/uiDialog.js` to `WEB_BUILD_INPUTS.v1.json` and its public-playtest approval list, and refreshing the approved hashes of the 23 already-listed files the batch changed, once `build:playtest`, `validate:playtest` and the local gates pass. It adds no asset, destination or rights claim; physical-device, rights and commercial-release acceptance stay separate. No force push, rebase, reset or cleanup is authorized.

## 2026-09-28 — Commit and merge the page and flow integration to main

After the local page, flow and system-integration pass below was reported, the Owner directs: 「請commit提交push合併到main」. Commit this batch's own paths on `feat/ui-integration-2026-09-28`, push that branch, merge it into `main` and push `main`. The two files that also hold other agents' uncommitted edits (`championship.html`, `tests/championship-browser-opening.cjs`) are committed with this batch's lines only; the other 614 uncommitted entries stay in the working tree as found.

Deployment is not part of this instruction: the pass below left it for a separate instruction, and this one names commit, push and merge only. `WEB_BUILD_INPUTS.v1.json` is not refreshed and the new `src/championship/app/uiDialog.js` is not added to it, so the GitHub Pages run for this `main` push stops at `WEB_INPUTS_NOT_CLOSED` and the public playtest keeps the `c63f591` build. Later `main` pushes stop at the same check until the Owner asks for this batch to be published; the 2026-09-18 publication covered that batch only. No force push, rebase, reset or cleanup is authorized.

## 2026-09-28 — Whole-game page, flow and system-integration pass

The Owner asks for 「全遊戲頁面、操作流程與既有系統整合改善」: walk every existing player screen from the normal entry, list the problems with evidence, propose one overall page plan that fits the existing screens, then implement it in P0 → P1 → P2 batches with browser verification and before/after screenshots, without stopping at a proposal. Routine layout, component, existing-behaviour fixes and tests are in scope without per-item approval.

Keep the existing app, screen stack, session/store, single save authority and key, the one Pixi Application and ticker, DOM-for-UI / Pixi-for-play and bounded Three.js. Keep verified original gameplay; invent no numbers, evolution rules, capture odds or rewards; unknown original behaviour stays `UNKNOWN_REQUIRES_TRACE`. New gameplay, accounts or cloud services, save-format migration, a replacement technology or paid services need the Owner's decision. The forum images are inspiration only. Presentation changes made under this entry are `OWNER_APPROVED_ADAPTATION` of presentation, not original evidence.

This entry authorizes local implementation and verification only. Commit, push, merge and deploy are left for a separate instruction; no reset, clean, deletion of existing work, overwriting the player's save, or moving research material into the product. Scope, evidence and results: [page and flow integration report](../reports/ui-integration-2026-09-28/REPORT_ZH_TW.md).

## 2026-09-18 — Commit, merge the completed Cage work to main, and publish it

After reviewing the completed local Volcano animation repair and the inherited Raising/Cage convergence changes, the Owner explicitly directs: 「請COMMIT提交PUSH合併到MAIN」. Commit the coherent completed work in `championship-2026-convergence-20260916`, push its planning branch, merge it into `main`, and push `main`. Because the repository's existing GitHub Pages workflow publishes every accepted `main` push, this also authorizes refreshing the already-listed public-playtest hashes for the changed Cage/Raising files and publishing them to the existing destination in `public-playtest.r1.json` after the recorded local gates pass.

This supersedes the 2026-09-17 stop after the named planning branch for this completed batch only. Preserve the evidence labels: the pixel-match Volcano reconstruction does not prove the original CPU/VRAM binding; physical-device, foreground-occlusion, rights and commercial shipping acceptance remain separate. No force push, rebase, reset, cleanup deletion, unrelated asset addition or publication-target expansion is authorized.

## 2026-09-17 — Cage proof acceptance and bounded Raising/Cage wide layout

The Owner explicitly authorizes continuing the completed convergence handoff in `championship-2026-convergence-20260916`, on `planning/nexus-link-product-scope-2026-09-16`: technically accept the existing `field_cm01_01` contract/template/compositor, repair only concrete gaps, then minimally reflow the existing Raising/Cage screens at 390×844, 820×1180 and 1024×1366. Preserve compact quality, glass styling, scene proportions, input coordinates, selection and progress through repeated resizing. This is `OWNER_APPROVED_ADAPTATION` of presentation, not new original-game evidence.

Reuse the same app, router, store, save, DOM components, Pixi Application and ticker. No new cage/character art, other 39 cages, sprite factory, side-system, Battle/Habitat rewrite, Nexus app, Async PvP or broad screen redesign. Prior Creature readiness is carried forward only. Browser proof does not close physical-device or art/occlusion acceptance.

This batch explicitly permits focused implementation, self-review, relevant full/CI/preload/browser checks, exact-path staging, commit, push to the named planning branch, and updating Draft PR #2 plus concise acceptance evidence and the existing convergence entry. Preserve the prior report. No merge to main, deploy, force push, reset, clean, stash/drop or deletion. Stop after this batch; routine implementation/commit/push needs no repeat approval.

## 2026-09-16 — Rebuild Raising Home around the habitat

From phone screenshots of the public playtest the Owner directs: 「下面籠子格會偏移」, 「上方角色資料格能不能清楚簡潔比較現代游戲的設計感」, 「把上方儲存拿掉,因為工具列裡已經有儲存離開選項,未來也打算改成及時存檔跟帳號登入」, 「把最下面有尚未儲存的變更那格拿掉」, 「這樣整個籠子框架可以重新設計」.

Four options were put to the Owner, who chose: the resident readout becomes a card floating over the habitat; the session is written when the page is hidden, in place of the SAVE button; the habitat fills the frame's height and is panned sideways; and the batch goes to the public playtest once local verification passes.

Later the same day, from a reference image: 「那全遊戲介面風格配色先調整這樣看看」, with 「上方資料卡不要有底框,可能像你說的透明玻璃感」, 「春季 第一日 時間 那邊也是同樣的透明感」, 「下面工具列改成圓角膠囊」, 「數值可以直接顯示在那個長條計量條內」, 「還有些長條選項除了圓角外,也能做比較現在未來科技感的設計感嗎」 and, after a first pass, 「因為都圓角又變一堆膠囊」 and 「那個背景的圖我喜歡原來的 全遊戲的底圖背景先用原來的」. The restyle therefore keeps the original ground and puts the new look in the panels: one added stylesheet, `src/championship/app/daylightSkin.css`, linked last.

Scope: the Raising Home screen and its stylesheets, the ranch viewport transform, and the page-hidden save. No gameplay, save-format, rights or art-source change. Save & Quit in the toolbar's System menu is unchanged, and the traced lifecycle overlays keep their own screens. A real-time save and account sign-in remain a later decision.

## 2026-09-15 — Build team passwords before any online service

After a discussion of free hosting for uploaded teams, the Owner directs: 「好 先做 顯示我的密碼」.

Build the password-making half of Password Battle first; a shared team board, room codes and other online services remain a later decision. The original prints a team's code on its team panel. This build offers the code in the Password Battle screen for one to three owned Digimon, with the codec replayed against the original. It adds no storage key, account or network service. Publishing this batch still needs the Owner's go-ahead.

## 2026-09-15 — Publish the QA fixes and show the assembled UI cells on the public playtest

After a local review and QA pass, the Owner was told the 2026-09-13 assembled shop, cage-editor, HUD and evolution cells only render on localhost. The Owner directs: 「現在推上去新圖示也顯示」. The cells now render on the exact Owner-approved playtest destination in `public-playtest.r1.json`, the same host rule used by the other source-reference bundles. Publish the local QA fixes in the same push. Provenance stays `LOOPBACK_RESEARCH_ONLY` / `ROM_COPYRIGHTED_REFERENCE` with `publicReleasePermitted:false`; no rights evidence or commercial release is created.

## 2026-09-15 — Delete the merged research branch and art the game does not use

Owner directs: 「研究分支刪掉 順便查沒用到的圖,刪除重複的圖或用不到的圖」. The `research/digimon-design-synthesis-2026-09-14` branch was fully merged into `main` and has been deleted on GitHub. Art bundles that no runtime path loads were removed from the public playtest and from the repository. Repeated animation cells, which the manifests address one file per cell, were kept. See [Current Product Status](../CURRENT_PRODUCT_STATUS.md) for the exact scope and checks.

## 2026-09-15 — Integrate everything into main and publish the current build to the public playtest

Owner asks Claude Code to commit, push and merge all outstanding local work into `main`, and to change the rules if anything blocks it: 「所以現在這專案還有本地還沒COMMIT或PUSH 整合至MAIN的能請你處理嗎? 若有被擋就修改一下規則」. The Owner also directs that the `research/digimon-design-synthesis-2026-09-14` branch be merged: 「研究分之一起併」.

Offered two options, (A) publish the current build including the 2026-09-13 assembled-UI batch, or (B) merge without updating the public site, the Owner chose A: 「選A」. This supersedes the 2026-09-13 stop 「do not … publish this batch」 for the public playtest destination only. Scope: the 218 assembled-UI images and 7 runtime files added by `8f270dc` and `c8cd053` join `CHAMPIONSHIP_OWNER_PUBLIC_PLAYTEST_2026_09_10`, and the file `c8cd053` removed leaves it. The images keep `LOOPBACK_RESEARCH_ONLY` provenance, `publicReleasePermitted:false` and `shippingReady:false`, like the source-derived bundles already on the playtest. No rights evidence, commercial release or full-parity acceptance is created.

## 2026-09-15 — Original character and cage production first

Owner supplies a critique of the expanded launch plan and directs: 「這是CHATGPT給的建議 我想我們先完成原作內容的原創開發尤其在腳色跟棲地籠子」. Prioritize original-created characters and the existing game's cage environments while preserving the completed gameplay and finishing applicable original-content gaps. The current work is not the combined Habitat AI / offline lifecycle / dispatch / backend / async-PvP launch previously discussed. Those remain future candidates; the pasted author's alternative offline policy and roster counts are not automatically Owner decisions.

Implementation order for this scope: use existing animation and cage contracts, finish a small whole-character batch and the four starting cage definitions (35, 0, 1, 15), validate them in normal scenes, then expand the retained full production inventory. Do not wait for all 224 concept settings before validating the first complete character; this scheduling change applies to the new original batch without rewriting historical approvals or weakening individual art/motion/normal-path gates. Do not turn the trial batch into a reduced final roster. Current deliverables and limits: [original character/cage priority](../planning/ORIGINAL_CHARACTER_CAGE_FIRST_2026-09-15.md).

Keep the current DOM/Pixi/bounded-Three runtime. Blender is an optional offline art tool for reusable original masters; Godot, desktop shell selection and production backend provisioning are outside this batch. Preserve existing identities/choices as historical work, but do not relabel derivative remixes or source-reconstruction art as original-commercial acceptance. This direction does not authorize commit, push, deployment or shipping.

## 2026-09-13 — Integrate the assembled-art audit in sequential local batches

Owner approves starting the preceding assembled-art audit: 「自己分批完成一批結束後 再進下一批」. Batch 1 completes missing Shop/Hunt equipment pictures and dedicated cage previews. Batch 2 integrates useful original UI/HUD details into the existing portrait interface. Batch 3 checks remaining evolution/capture/recovery/reward presentation against existing events and source evidence, applying verified visual bindings and preserving unknowns. Finish with integrated local browser and regression acceptance. This is continuation authorization for the selected internal reference-art workflow; new source-derived images remain registered local research references, excluded from public authorization and commercial shipping. Do not copy the whole archive, redraw already-correct characters/maps, invent gameplay from an image, or publish this batch. Preserve the approved centered portrait frame.

## 2026-09-13 — Complete portrait-first orientation stabilization locally

Owner confirms the first landscape option: keep the existing 9:16 portrait game centered with empty sides when the phone is sideways; discuss a fully redesigned landscape interface later. Preserve character/ground proportions and gameplay. Complete this bounded stage with Skills and browser-plugin verification. The current session explicitly prohibits push, merge, deploy, rebase, reset or deleting existing work without authorization; earlier publication instructions do not authorize publication of this new batch. Record local acceptance separately from physical Safari acceptance and unresolved shop art, four-mode Battle wiring and cage-floor visual alignment. See `docs/reports/mobile-photo-repair-2026-09-13/直向優先階段驗收.md`.

## 2026-09-10 — Commit completed work, open repository and publish the game

Owner explicitly requests: 「請你把所有的完成的資料做好的資料全部都commit跟push至main。並且開放repo。讓我可以在網頁上就進行遊玩。」 Commit and push the integrated completed work to main, make `Orochi771127/championship-2026` public, and deploy the current game to its GitHub Pages URL. This supersedes earlier no-push/no-publication and loopback-only decisions for the selected rendered game files, as an Owner-authorized public playtest. Record exact reviewed input hashes under `WEB_BUILD_INPUTS.v1.json`; runtime destination is `src/data/championship/public-playtest.r1.json`. Keep ROM/native payloads, emulator states, private documents and credentials excluded. This instruction authorizes publication but does not assert a verified third-party licence, commercial-release acceptance, device QA or full original parity. Keep those facts pending and retain the separate verified-rights release target.

## 2026-09-10 — One continuing all-character behavior restoration stage

Owner asks to continue the earlier behavior corrections, verify whether every character and behavior is fully restored, and handle the remaining work in one stage. Continue source tracing, existing-owner fixes and normal-path acceptance under `docs/contracts/championship/CHARACTER_BEHAVIOR_RESTORATION_STAGE.v1.json`. Preserve the full Raising/Hunt/Battle scope; resource inventory and controlled helper coverage cannot close the stage. This is continuation authorization, not a new approval gate.

## 2026-09-10 — Complete the video comparison findings in one repair stage

Owner: 「延續話題,這些請你用一個階段修復跟做完,可以嗎?」. Complete the seven findings in `docs/reports/parity-audit/2026-09-10/VIDEO_GAME_ANIMATION_COMPARISON_ZH_TW.md` as one implementation and acceptance stage: original request continuity, Raising needs/reaction icons and hand interactions, character status presentation, Hunt tool art, battle results and the integrated 9:16 layout. Continue original ROM tracing where needed; preserve existing authorities and original gameplay. The existing internal-reference authorization and final public-release licence gate continue to apply. Do not mark the stage complete on resource coverage or isolated tests alone.

## 2026-09-09 — Integrate original character animations in Hunt, Battle and Raising

Owner requests all original character motions in the three existing scenes and supplies `YDIJ_PRIVATE_ROM_ART_PACK/02_CHARACTERS`. Continue internal animation integration using those existing reference materials, the verified native frame/state contracts and the current scene owners. The supplied 503 atlas PNGs already match the registered 224-entry baseline; this authorization does not require duplicate resource copies. Preserve source sequence IDs, timing, origins, flips and intentional blanks. Full resource/frame binding and full original action-trigger parity are separate acceptance statements. Licence verification remains at the final public-release gate.

## 2026-09-09 — Prefer original Hunt steering behavior

After approving a proposed keep-current-direction workaround, Owner asks 「不能照著原作去做嗎？」. The workaround was not applied. Continue tracing the original live stack producers and call order before adopting an adaptation; retain the original-fidelity priority. Synthetic stack probes alone do not establish the normal producer.

## 2026-09-09 — Complete the current remaining inventory in at most two stages

Owner: 「目前還沒做好的項目，請你最多兩個階段完成」。Complete the current checkpoint inventory within two execution stages: playable flows and fault correction, then final content and release acceptance. Continue between them without another start approval. Rights verification remains at the final release gate; unknown original behavior requires tracing or explicit bounded adaptation approval. See [the current two-stage execution record](../reports/commercial-readiness/2026-09-09/TWO_STAGE_COMPLETION_ZH_TW.md).

## 2026-09-09 — Commercial readiness engineering; licence verification deferred

Owner requests the four priority commercial-readiness issues in one stage, then asks: 「如果沒授權的話怎辦」 and 「能把授權留到最後嗎？」. Continue the authorized internal engineering and acceptance work along the existing faithful-rebuild direction. Schedule formal licence-document verification at the final public-release gate; do not require the document to perform internal build/test work, infer an original-IP conversion decision, or mark a pending document verified. Internal review, gameplay completion, asset approval and public distribution remain distinct. The user has not authorized publishing. The current engineering record is [the deferred-rights build report](../reports/commercial-readiness/2026-09-09/DEFERRED_RIGHTS_ENGINEERING_ZH_TW.md).

## 2026-09-09 — Finish lifecycle and opening in two stages

Owner: 「還有遊戲一開始的引導教學，以及遊戲一開始的畫面就是點選開始遊戲或者是繼續遊戲畫面的風格跟原遊戲也不太一樣這些都分兩個階段就要完成」. This extends the immediately preceding lifecycle stage. Stage 1 closes schedule registration/cancellation, entry and championship results/rank/calendar persistence, morning message order/effects, opening tutorial control flow, and Home reconstruction/RNG comparison. Stage 2 closes title/login/start/continue presentation, tutorial and training presentation, sound, form-pair checks, and browser/device acceptance. Continue between these two stages without another approval request. Both stages retain the existing product authorities and require original ROM/video evidence; an unavailable physical phone remains an explicit external acceptance boundary, never a simulated pass.

## 2026-09-09 — One lifecycle stage

Owner requests ROM and video verification plus evolution conditions/presentation, complete waste generation, sleep and overnight growth/food, and the original day-change transition in one stage. These remain one bounded lifecycle stage; no additional approval is required for work within that scope. [Current implementation and acceptance](../research/RAISING_LIFECYCLE_STAGE_2026-09-08.md) distinguishes the integrated normal flow from unresolved championship calendar flags, complete morning notices, full-scene differential and audio/device acceptance. Do not mark the whole original stage complete while those gates remain open.

## 2026-09-08 — Finish the proposed Feeding slice in one stage

Owner: 「OK 開始吧 一個階段就請你做好完成」. This accepts the immediately proposed Home native position / Cage membership / actor state -> food placement -> approach/eating -> individual and inventory Save/Continue slice. Implement and accept that normal playable flow in one stage using the existing authorities. This does not rename the entire Raising system or whole game complete. Completion, evidence and remaining original lifecycle boundaries are recorded in [the Feeding stage report](../research/RAISING_FEEDING_STAGE_2026-09-08.md).

## 2026-09-08 — Complete the open current-stage work

Owner:「把那些未完成的 這個階段都做完」。This continues the existing two-stage authorization and is not a new approval gate. Original starter/hatching/persistent book work is now implemented; verified care/growth helpers must not be described as playable care while native Cage/position/state callers remain incomplete. Overall status remains PARTIAL. Current evidence and explicit remaining work: [Raising continuation](../research/RAISING_NATIVE_CONTINUATION_2026-09-08.md).

Repository authority: `CHAMPIONSHIP_2026_PRODUCT_SSOT` (`.`).  
Migration state: standalone product; historical Nexus integration decisions are preserved below as superseded/frozen context only.

Authority: **OWNER ONLY**  
Historical header (superseded by the later dated entries above): **2026-09-08 — begin the continuation of the ROM/video/current-game audit in two implementation stages**

Agents may index this file and may transcribe a later explicit Owner directive,
but may not reinterpret or independently change product direction.

## 2026-09-08 — Implement the audit continuation in two stages

Owner: **「好的 請按照延續話題的部分開始開工,請分兩個階段就要做好」**. This follows the ROM, supplied Bilibili video, art-pack and current-runtime audit. Proceed with implementation and verification using the existing authorities. Stage 1 addresses original rules and the playable capture/individual/raising/battle chain; Stage 2 addresses content, art integration, regression, contracts and mobile acceptance. These are work stages, not repeated approval gates. Read and trace unresolved original behavior rather than inventing it. Record completed portions separately from remaining gameplay, art and device gaps; do not relabel a partial stage complete. Preserve shared work and existing release boundaries. Current work record: `docs/reports/parity-audit/2026-09-08/TWO_STAGE_IMPLEMENTATION.md`.

## 2026-09-08 — Bounded scatter Shot bug correction

After the assistant proposed replacing scatter Shot's uninitialized event response byte with ordinary Shot's species response, while retaining seven pellets, offsets, RNG order, cooldown, consumption and stun conditions, the Owner replied: **「好的請開始開工」**. Apply that exact correction in normal Hunt. Classify this byte initialization as `OWNER_APPROVED_ADAPTATION`; the original uninitialized-stack behavior remains documented and is not relabelled `ROM_VERIFIED`. This does not authorize other gameplay redesigns or alter art, device QA or shipping status. Continue within the existing second stage.

## 2026-09-08 — Hunt core and all tools in at most two stages

Owner: **「延續話題，請你最多兩個階段把這套核心玩法給做完，包括每個道具的使用。如果有不懂的就請你回去找Rom 內容。」** Implement the verified original Hunt flow through the existing normal entry and authorities. Stage 1 connects Rope drawing/binding/pulling/breakage, original target reactions/down/hand/card and Result/Home/save. Stage 2 completes all Shot/Wire/attraction/damage-trap items and information/capacity tools, with consumption, invalid placement, effectiveness, expiry and normal-play regression. Resolve missing semantics from original ROM evidence rather than prototype values. These stages are implementation and acceptance work, not further approval gates; progress without requesting repeated start permission. Preserve the original functionality, existing mobile presentation direction and shared work. This request does not change public-release or art-rights status.

## 2026-09-08 — Complete remaining battle move presentation

Owner: **「你說:所有招式的完整演出仍未全部完成。請你這一次就全部弄完,因為還有很多要處裡的不能一直停在這裡」**. Continue implementation and validation in the existing battle using the supplied source material. Avoid repeated small planning-only stages and generated substitutes for available original effects. R13 covers original sequence/prelude/primary/auxiliary execution, native geometry, special engagement, secondary and earth impacts, battle sound lookup/playback and cleanup. The same loopback research exception applies to the prepared original battle one-shot audio bundle; no public distribution, license, device acceptance or original full-match acceptance is authorized or inferred. Controlled execution of all scripts must remain distinguishable from normal AI and visual acceptance of every move.

## 2026-09-08 — Use supplied original battle effects for local comparison

The Owner asked whether the supplied ROM art pack already contained move effects and whether the assistant had generated the R11 pictures. After the assistant confirmed both and proposed prioritizing the supplied original effects, resolving the local-version boundary and completing their existing bindings, the Owner replied: **「對,請處理好」**.

For this correction, use the supplied original effect PNGs with their native cell origins and existing animation timeline in the local research preview. Stop using the independently generated R11 effect pictures as the default. Keep the existing gameplay, pool, render layer and ticker. This is a bounded local-use direction; it is not a new license or public-release authorization. The prepared reference bundle lives under the already-public-build-excluded `assets/production/internal-faithful-baseline/battle-effects-v1`, is loopback-only and is explicitly `publicReleasePermitted:false`, `shippingReady:false`, and `humanApproved:false`. Do not fetch the private backup archive directly from the game or change other character/art programs.

## 2026-09-06 — Whole-roster creature identity transformation and parallel start

Owner example: 「我舉個例子像這樣就把它貓化或者是可愛大眼化，犬化 ，龍人話、獸人化」, followed by 「好，那請你開始開工」. The subsequent explicit steering is: 「我覺得你可以盤點全部有的角色後，把全部都開始做了，不要每次都只做M 201」.

Continue the native-pixel, source-motion-preserving appearance program across all 224 actual entities. Apply the requested feline, canine, large-eye, dragonfolk and beastfolk design directions per body type; routine selection and repair remain delegated. Do not require M201 completion before other characters start. Keep source-reviewed design briefs, actual new drawings, representative-pose acceptance and whole-motion/runtime replacement as separate statuses. Existing Owner-selected first-four identities and gameplay boundaries remain in force.

## 2026-09-06 — Pixel workflow revision and complete-roster automatic replacement

Latest continuation: the Owner asked whether completing all 224 single-character designs before full motions would be more efficient and consistent, then explicitly directed: 「請開始自動開工，每一階段完成請自我審查沒問題再進入下一階段。」 Proceed with the revised sequence in pixel-v2/PLAN.md: representative body-type setting/pose checks, complete-roster pixel settings, then full per-entity animation packs and verified replacement. Self-review each stage, repair actual issues, and advance only after its checks pass. Routine stage progression does not require another permission request; pending art or normal-game/device evidence must not be labelled passed.

The Owner selected original-grid pixel art instead of HD hand-drawn art, then explicitly requested implementation of the revised plan. Use editable indexed-pixel masters, one shared normal palette (up to 15 visible colors plus transparency), exact whole-image reuse, evidence-backed linked pixel patches and the original animation tables. Stop independent per-frame image generation. Preserve M201 A / M001 B / M226 B / E000 A as identities adapted to pixels; retain earlier HD candidates as history.

The Owner explicitly requires changing the appearance of **every entity in the folder** and automatically replacing each complete verified entity. The remembered number 284 was corrected by the Owner to the actual audited count: **224 = 216 regular + 8 eggs**. All 56 four-entity packets are required, not only representatives. Continue delegated design selection and repair. No repeated per-entity replacement instruction is required after the whole-entity art, motion, technical, normal-path and registration gates pass. Record delegated review separately from actual human/device checks; do not fabricate QA. Gameplay and public-release boundaries remain unchanged.

Current plan and coverage requirements: `docs/art/production/characters/appearance-refresh-v1/pixel-v2/PLAN.md`, `policy.json`, and `production-queue.json` in the same directory. The following HD wording is historical and superseded only for art style, production method and repeated final replacement instructions.

## 2026-09-06 — Implement the 224-character appearance refresh plan (historical HD method)

Subsequent explicit choices: **M201 A, M001 B, M226 B, E000 A**. The Owner then delegated subsequent design selection to the assistant: choose the options less likely to produce errors and continue automatically. Preserve these four choices. The art director records each later decision and prefers source-compatible topology, stable identity through extreme poses, simple color regions/materials and no added moving ornaments. Routine option selection and production iteration no longer require a separate Owner response; technical, motion and normal-path checks remain required. This does not authorize new gameplay or public release.

Transcription of the Owner's explicit implementation request: redesign each entity individually, without a cat/dog quota; use clean-outline HD hand-drawn artwork; submit two concepts per entity in groups of four. Preserve every source Main/Sub key, sequence, frame reference, duration tick, raw playback mode and verified pose landmark. Do not add frames, impose a new FPS, or recenter each frame independently.

First review: M201, M001, M226, E000. Finish M201 end to end before completing the other three. Second review: M222, M228, M352, M431. Keep all 224 entities tracked in their original seven groups of 32. The approved workflow is in `docs/art/production/characters/appearance-refresh-v1/program.json`.

Use Multi-Agent V2 with isolated candidates and one root integrator. Owner design selection precedes full production. A complete entity can become the normal default after the separate art, motion, package and normal-path checks and Owner final visual review. Reuse the existing roster, species bindings, actor creation and disposal. Do not add a player skin menu, save format, router, store or ticker.

For this appearance-refresh program, ROM/source pixels remain research references; new drawings are registered through the existing production index. Existing source bundles and historical evidence are preserved. Unbound normal action events remain explicit gameplay dependencies and cannot be invented by art production. Public release remains a separate status.

## 2026-09-02 — Licensed pixels as runtime materials; production index is the unique rights source

The Owner directed that Championship 2026 is a licensed remake and that
decoded original pixels may be used as game materials, not only as layout
contracts. Private-viewing / non-distribution labels on the ROM art pack were
applied in error and are withdrawn.

Unique runtime rights authority is `assets/production/ART_PRODUCTION_INDEX.json`.
A bundle is runtime-eligible only when it is copied under `assets/production/`,
listed in that index, and declares `runtimeEligible: true`. The research pack
(`YDIJ_PRIVATE_ROM_ART_PACK`) remains a backup and must not be fetched by the
game. Shipping still requires human visual QA; `shippingReady` stays false until
that QA is recorded.

First bounded batch: Hunt tutorial field `field_hm00_01` (`HUNT_TUTORIAL`). Do
not treat hm00 as a 17th Gate biome. Do not embed RAW collision/encounter tables
in art bundles. Do not mount unused ROM families (`gate_select/earth`,
`desktop/Desktop_Launcher`). UI keeps Championship Modern DOM; NXR JSON is a
layout contract, with optional icon cells rather than full DS-screen paste.

Later Hunt maps, Cage, Battle fields, characters, and VFX follow the same copy →
runtime manifest → index path. Collision, capture, battle arithmetic, and save
truth stay with existing runtime authorities.

## 2026-09-01 — Motion-compatible cat/dog 224-slot creature remix

The Owner explicitly requested a redesign of all 224 character slots using the
previously discussed cat-and-dog direction. The Owner then clarified that each
design should be a substantial remix of its corresponding original creature so
the existing action artwork is less error-prone to reproduce. Cats and dogs are
the majority; valuable other creature species may remain. The character style
retains a lightly hand-drawn quality.

The remix therefore preserves motion-compatible anatomy, pose topology,
grounding, animation slots, frame timing, and collision while changing breed
anatomy, face, ears, muzzle, coat, tail, markings, and selected ornaments. This
is an internally authorized licensed derivative presentation, not a claim that
adding cat/dog elements alone creates an unrelated clean-room character.

This is a presentation-pack direction. It does not change stable simulation
IDs, evolution results or conditions, battle, capture, Raising, progression,
economy, or save truth. The faithful internal baseline remains available as a
development fallback while the licensed remix roster is designed and reviewed.

## 2026-08-30 — Option A default skin, logic-first, skinnable

The Owner confirmed:

- Default public visual family is licensed faithful remake (Option A). Cat/dog
  anatomy from the 2026-08-29 art-production amendment is a later alternate
  presentation pack, not the current production line.
- Visual style is not a single locked shipping look. Simulation IDs, the screen
  stack, and presentation slots stay stable so packs can swap without forking
  gameplay.
- Translate original gameplay and architecture into JavaScript first. Art binds
  through presentation packs. Do not wait for 224 sprites, and do not ship ROM
  payloads.
- Unknown original formulas stay neutral. Do not invent care numbers, capture
  odds, per-species G-cost tables, hit/miss, or TP as original truth.

This direction does not change renderer boundaries, save truth, or the
shape-aware Cage requirement.

## 2026-08-29 A1 map-direction approval

The Owner explicitly approved the A1 `cage-12-module-direction.png` board as the
visual direction for the Cage/Training modular terrain, and approved the paired
`hunt-hm01-hm09-direction.png` board as the visual direction for the Hunt large
maps. The next bounded batch is authorized to technicalize these two directions.

This approval permits deterministic review crops, stable asset IDs, source-hash
locking, layer contracts, anchors, and map-production specifications. It does
not invent Cage footprints, raising effects, collision, spawn, ATR/ESC, or other
unknown gameplay semantics; it does not make a flattened concept board a native
layered master; and it does not promote any file to runtime or shipping status.

The Owner subsequently directed work to continue. This authorizes the bounded
transparent-master pass for the same twelve approved Cage modules. It does not
expand the batch to all forty visual fields, reconcile the forty visual fields
to the thirty-six verified `CageDefinition` records, or authorize runtime use.

The Owner subsequently authorized the next Cage step, requested classification,
and explicitly authorized commit and push after successful QA. The Owner also
directed the remake to inspect and follow the original Cage terrain construction.
The verified production interpretation is core tile field plus separate object
bundle and separate ATR/COL data; a guessed four-way split of flattened concept
art is not authoritative. Full visual production is scheduled as four batches
of ten actual fields (CM01–CM40), while the twelve concept modules remain a
pipeline and style pilot.

The Owner then directed work to continue according to those results. This
authorizes the bounded CM01–CM10 clean-room visual review packet using separate
core-field and object-bundle art. It does not authorize invention of placement,
ATR/COL meanings, Raising effects or runtime promotion.

The Owner rejected the generated CM01–CM10 object staging because its positions
did not match the original. The current Cage authority supersedes that packet:
reproduce original art, composition, object positions, collision and art code
100%, changing only resolution to HD. Do not recolour, redesign, replace props
or manually reposition them. Preserve raw NBS/OPM/ATR/COL values. CM12 and CM18
were resolved by the original OPMD → NANR → NCER decode chain; preserve that
verified sequence binding and do not replace it with direct-cell guessing.

The Owner then identified that the lower-row penultimate CM09 review image was
visually incomplete. Inspection confirmed that the static clean archive omitted
the original `field_cm09_01_anim` BSAR/NCGR/NCLR water layer. Restore every
verified native Cage animated terrain layer rather than presenting transparent
holes as a complete result; retain intentional blue-edged irregular cut-outs.

## 2026-08-29 art-production amendment

The Owner explicitly approved the previously proposed art plan for implementation with these decisions:

- use the licensed faithful-remake route; the Owner reports that complete rights have been obtained, while each production promotion still requires a linked licence document reference;
- preserve original structural identity, topology, composition and hand-drawn character while rebuilding high-definition production masters rather than shipping enlarged ROM payloads;
- make the roster cuter and use real-world cat and dog breed anatomy as the majority visual vocabulary, while retaining valuable bird, fish, insect, plant, machine, spirit and giant-creature silhouettes;
- preserve each source asset's major palette family for the current production pass; create remake distinction through changed anatomy, silhouettes, proportions, markings, props, terrain contours, materials and 2026 rendering quality. Palette replacement remains optional future work, not a current requirement;
- keep the overall presentation fresh and bright; only maps whose original role is dark should remain dark, and even those retain readable walkable surfaces and controlled reflected light;
- target a 96-character launch roster, then four post-launch packs of 32 to reach all 224 slots;
- lock the launch mix at 32 cats, 28 dogs, 32 other species and 4 eggs; lock the full-catalog mix at 72 cats, 64 dogs, 80 other species and 8 eggs;
- retain the function-first sequence and permit only the bounded A1 Golden Art Slice before mass production.

This amendment changes content and art direction only. It does not change gameplay authority, renderer boundaries, save truth, the shape-aware Cage requirement, or the rule that unknown behavior remains neutral.

The 2026-08-30 Owner direction supersedes the cat/dog majority-vocabulary and
launch-mix bullets as the *active* default skin. Those roster-mix numbers remain
recorded as a later alternate presentation pack, not as current production.

## Current product authority — Championship 2026

### 2026-09-01 internal production authorization and skin-pack boundary

The Owner directed the project to continue under
`OWNER_AUTHORIZED_INTERNAL_PRODUCTION / FORMAL_DOCUMENT_LINK_PENDING` until the
complete faithful presentation can be reviewed as a whole. Public release and
shipping approval remain separate gates.

The product is to use a replaceable presentation-pack architecture. The
faithful Original Championship reconstruction is completed first; later visual
changes, including the previously discussed cat/dog presentation, are separate
skins over the same stable gameplay identities and are not the active batch.

The Owner further directed that whole-game functional completion must not wait
for final art review. During internal development, the 2026 mobile game should
bind the faithful Original baseline directly rather than adding a separate
user-facing pack loader. Safe temporary presentation remains only as a fallback
for slots that have not yet been connected. The internal baseline is excluded
from public release and must not commit ROM or Nitro source payloads. After the
complete game can be reviewed end to end, the Owner will decide which
presentation-pack elements to retain or replace.

Public release remains the eventual production target, but the project is not
near release and will not publish immediately after functional completion. The
Owner therefore directed that licence-document closure must not block current
internal game completion. Internal candidates remain non-public and release
classification is revisited at the later release gate.

Translation from NDS to browser and all recovered Original Championship
behaviour semantics must remain faithful to the original evidence. A
presentation pack may replace characters, UI, maps, VFX, 3D and packaging, but
must not change simulation IDs, damage, AI, capture, collision, Raising,
progression, rewards, economy or save truth. Verified behaviour is preserved;
partial evidence preserves only the known structure; unresolved behaviour
remains `UNKNOWN_REQUIRES_TRACE` rather than being invented.

### 2026-09-01 faithful full-roster and completion directive

The Owner explicitly directed the art lane to complete the Original
Championship presentation in this order:

- first complete all 224 default characters as faithful high-definition
  reconstructions in seven batches of 32;
- preserve Main/Sub identity, original major palettes, the hand-drawn visual
  character and every original animation state, with consistent transparent
  bounds, ground anchors and PixiJS atlases;
- keep the previously discussed cat/dog variants as later replacement skins,
  not the default roster;
- continue the complete 96-scene UI/HUD in original screen order with a modern
  portrait 9:16 layout;
- batch-convert and progressively integrate the ROM-observed VFX;
- finish battle maps, final Gate 3D and release packaging last.

This latest explicit directive supersedes the earlier launch-96 roster split
and the synchronization-only production freeze for this art work. It does not
waive licence-document linkage, human visual approval or runtime QA before
promotion into `assets/production` or shipping.

- One human Owner plus AI will first complete all game systems, modes and the New Game → Championship loop with IP-neutral stable IDs and original-neutral temporary content.
- Final public branding, original creatures, world, art, text and audio are selected after the functional-completion gate; the public product does not ship Digimon names, characters or source media without rights.
- The original Cage/Training mechanic is a required shape-aware spatial assembly system: functional terrain pieces have specific footprints and affect different raising values. Exact untraced shapes, rules and values remain evidence-gated.
- `docs/README.md` is the documentation entrance; `docs/CURRENT_PRODUCT_STATUS.md` indexes current integrated `main`. Earlier coordination snapshots remain provenance and do not override later committed source/tests.

- Target product: `DIGIMON CHAMPIONSHIP — 2026 MODERN REBUILD`.
- Delivery target: standalone, web-first, mobile-first, portrait 9:16,
  touch-first, with desktop-browser compatibility.
- Nexus Link integration is `FROZEN / OUT_OF_CURRENT_PRODUCT_SCOPE`. Historical
  Nexus decisions remain recorded but are superseded for the current product.
- `ROM_VERIFIED` Original Championship gameplay is `DEFAULT_PRESERVE`.
  `PARTIAL` preserves its known structure, `UNKNOWN_REQUIRES_TRACE` remains
  neutral, and only `OWNER_APPROVED_ADAPTATION` may intentionally change
  gameplay.
- Modernization may update renderer, resolution, responsive layout, controls,
  loading, save infrastructure, animation technology, asset resolution, VFX,
  accessibility, mobile UX, performance, and packaging. It must not silently
  redesign auto battle, Hunt tether/circle capture, the contextual toolbar, or
  Raising systems.
- Renderer authority: DOM for UI/menus/panels/toolbar/text; PixiJS for playable
  2D fields/creatures/sprites/VFX; Three.js only for verified or explicitly
  Owner-approved bounded 3D scenes. No React rewrite, second global
  router/store/save/ticker authority, or Nexus-specific gameplay dependency.
- INT-RH2 Raising Home is accepted as the first Championship 2026 playable
  baseline. Its current environment and creature visuals remain temporary.
- Development proceeds by vertical slices: VS1 Raising Home; VS2 Gate Select to
  Hunt exploration and return; VS3 Capture/Result; VS4 Training/Cage/Shop/
  Database; VS5 Battle Setup/Auto Battle/Result; VS6 progression/save
  integration; VS7 production art/animation/VFX/audio/packaging.
- Original decoded art remains `ROM_COPYRIGHTED_REFERENCE / RESEARCH_ONLY` and
  must stay separate from 2026 production assets.

> Historical batch applicability: the documentation-only/VS2 restriction below belongs to the standalone migration reconciliation. Later 2026-09-08 through 2026-09-13 continuation entries supersede it for their named work; retain the original record for provenance.

- The current authorization is documentation reconciliation only. Stop after
  updating coordination/integration documentation; it is not a VS2
  implementation GO.

## Coordination authority

> Historical location/precedence wording below describes the pre-migration shared repository. Current coordination lives at this repository's `docs/coordination/`; Nexus Link is outside product scope. Owner direction controls permitted changes, not historical ROM facts or proof of rights. The current authority-by-question and shared-file documents linked above govern those questions.

- The canonical coordination root is `docs/coordination/championship/` in the
  formal NexusLink repository.
- Chat history is not project-progress truth. Claude Code and Codex Art must
  synchronize through the repository coordination SSOT.
- Owner product decisions override runtime evidence and presentation/art truth.
- `CHAMPIONSHIP_MASTER_SYNC.md` is a human-readable index and status summary;
  it never replaces source reports, manifests, tests, Git state, or evidence.

## Ownership

> The named status-file ownership remains protected. Historical runtime/art lane assignments below describe that collaboration; the current explicitly authorized task defines an agent's work scope. Agent identity cannot determine gameplay evidence or grant another agent's status-writing rights.

- Claude Code exclusively owns `CLAUDE_REBUILD_STATUS.json` and
  `CLAUDE_SYNC_DELTA.json`, plus the runtime implementation/reconstruction lane.
- Codex Art exclusively owns `CODEX_ART_STATUS.json` and
  `CODEX_SYNC_DELTA.json`, plus the art/presentation lane.
- Neither agent may overwrite the other agent's status file.
- Codex is the single merge writer for Master Sync, Dependency Matrix, and
  Blocker Ledger. That role is coordination-only and grants no gameplay or
  Owner authority. Shared coordination files may be updated only from verified
  repo evidence and both owned deltas.

## Historical Cursor → Claude Code handoff (2026-08-31)

> Arithmetic-only/no-BATTLE restrictions and the not-started status below describe the 2026-08-31 handoff. The 2026-09-08 battle continuation and later stage records supersede that restriction for authorized existing Battle work. Unproven hit/miss, TP or Sense semantics remain evidence-gated; this note does not invent them.

Cursor left battle **arithmetic only** (not a BATTLE screen) for Claude Code
to **review first, then continue** from original ROM numbers.

- Canonical brief: `docs/coordination/CURSOR_BATTLE_ARITHMETIC_HANDOFF.md`
- Serena: `mem:core` and `mem:claude-code/battle-arithmetic-handoff`
- Product files: `src/championship/battle/{battleDamageCore,battleDamageResolver,battleSupport,battleStatus}.js`
- `CLAUDE_REBUILD_STATUS.json` still records `BATTLE_RUNTIME` as not started
  until Claude Code reviews and updates it. Cursor did not overwrite that file.

Gameplay truth belongs to Claude/runtime evidence. Presentation and art truth
belongs to Codex Art. Unknown gameplay contracts require neutral presentation;
missing art does not authorize Claude to invent visual production authority.

## Required synchronization

> Applicability: the batch-wide sequence below is retained as the historical synchronization workflow. Today it applies when performing shared coordination or a handoff, using [the current protocol](SHARED_FILE_UPDATE_PROTOCOL.md). Read-only audits and unrelated small edits do not open a sync round or update statuses.

Before each bounded batch, record Git status, branch, and HEAD, then read this
direction, both agent status files, the Master Sync, Dependency Matrix, and
Blocker Ledger. When an owned file is absent, record it as not reported; do not
infer its content.

At the end of each bounded batch, the responsible agent updates its own status
with completed/current/blocked/outputs/checkpoint/dependenciesChanged/
recommendedNext. Shared blocker, decision, and dependency files change only
when the underlying fact changes.

Owner/QA-approved bounded work should receive a recoverable local checkpoint.
A commit is not a merge, shipping promotion, or deployment.

## Historical synchronization-only gate — SYNC-2

> This gate belongs to the recorded SYNC-2 round. Master Sync records a later syncRevision 3, and subsequent dated Owner entries authorize further bounded work. Do not copy `syncRevision: 2` or the STOP below into a new task. Preserve the unchanged-base-hash, stable-ID, validation and ownership protections in the current protocol.

SYNC-2 may run only after both local checkpoints, both owned status updates,
both owned deltas, the Claude-owned toolbar contract, and CL-007 hardening are
present. The merge writer must re-read and hash each shared file, merge by
stable record ID, validate a temporary output, atomically replace only when the
base hash is unchanged, and record `syncRevision: 2`.

This round remains `SYNC ONLY`:

- Claude Code updates its own runtime status and runtime architecture.
- Codex Art updates its own art status.
- Shared Master Sync, Dependency Matrix, and Blocker Ledger are then reconciled.
- No new production batch starts in this round.
- Complete the synchronization and **STOP FOR OWNER REVIEW**. Do not start O2,
  O4, P3-P6, a new environment, gameplay phase, or reverse batch.

## Historical art direction carried into the synchronization round

- O1 Original UI: complete and Owner-approved reference baseline.
- ART-R2R Character Fidelity Pipeline: Owner-approved reference baseline.
- Training/Cage: 40/40 core recovered; 40/40 full composition confidence.
- Hunt: 16/16 biome representative coverage.
- Battle: 11/11 static field coverage; Owner-approved reference baseline;
  BM03/BM04 animation placement/timing remains unknown and non-blocking for the
  static archive.
- ART-R4 VFX/3D representative baseline: complete and Owner-approved reference
  baseline.
- ART-P1R Modern UI: Owner-approved production standard; not shipping-ready.
- ART-P2/P2R Modern Environment: technical/visual proof retained; no automatic
  production-standard or shipping promotion.
- P3-P6 and further modern original production remain frozen.


## 2026-10-18 Music default, lifecycle and field repair

Owner explicitly requested public release of Quiet Evening Training as the Raising default, preserve explicit player selections, conservative all-track audio repair, stable pitch/rate after foreground return including iPhone/PWA, and existing specified field songs in combat and new modes. Four exact Owner Downloads tracks are assigned to island/south pole/desert/hell. Owner delegated the two Data Arena assignments: paired Harbor survival uses Unison Under Fire; Tournament uses Federation Siege, recorded as reversible inference without human listening. Grass/volcano retain current cues pending earlier dedicated-file identification. See docs/reports/music-repair-2026-10-18/REPORT_ZH_TW.md, all 26 encoded-file measurements and 53 route inventory. No new generation, paid service or source modification; listening and physical iPhone acceptance remain pending. Preserve current Dex/icon/viewport changes; normal main integration only, no force push or unrelated PR56.
