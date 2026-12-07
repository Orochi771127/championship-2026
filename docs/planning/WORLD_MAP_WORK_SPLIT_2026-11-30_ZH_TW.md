# 大地圖・野外生存：三個工作階段的分工（2026-11-30）

Owner 2026-11-30：「這裡做第一批 我另外開任務做第二批跟第三了」。

三個工作階段在同一個資料夾 `src/championship/worldMap/` 裡工作，所以先講好誰改哪些檔案、兩邊怎麼接。改到別人的檔案之前，先傳訊息給那個工作階段。

## 分支

- 第 1 批：分支 `feat/world-map-20261130`，草稿 PR #336（還沒合併）。
- 第 2、3 批：請從 `feat/world-map-20261130` 開分支，不要從 `main` 開，因為這一層和介面都在這個分支上。第 1 批會持續推新的提交；要同步時把它合併進你們的分支，不要 rebase 改寫歷史。
- PR #336 合併後，改從 `main` 開。

## 誰改哪些檔案

| 檔案 | 負責 | 內容 |
|---|---|---|
| `worldMap/worldZoneTerrain.js` | 第 1 批 | 地形、碰撞、水域變慢 |
| `worldMap/worldFog.js` | 第 1 批 | 視野迷霧 |
| `worldMap/worldActorLayer.mjs` | 第 1 批 | 角色和陰影的繪製層 |
| `worldMap/worldBulletLayer.mjs`（新） | 第 1 批 | 子彈的繪製（只畫，規則在戰鬥模擬） |
| `worldMap/worldLayoutPlanner.js`（新） | 第 1 批 | 每趟隨機的區排法、出口、傳送點，以及怪群、寶箱、王、撤離點的**位置** |
| `worldMap/worldRun.js`（新） | 第 1 批 | 一趟的狀態：種子、目前在哪一區、換區、去過哪些區 |
| `worldMap/worldZoneScene.js`（新） | 第 1 批 | 一區的畫面：地圖、角色、迷霧、小地圖、鏡頭、輸入、出口標記 |
| `worldMap/worldMapSession.js`（新） | 第 1 批 | 進出模式、選搭檔、總覽地圖、換區布幕、介面外框 |
| `app/main.js`、`app/vs5Screens.js`、稜鏡的面 | 第 1 批 | 入口（先用 `?worldMap=1` 隱藏） |
| `worldMap/worldPrototypeSim.js` | 第 1 批暫用 | **暫代**的戰鬥模擬，只為了讓第 1 批能玩；第 2 批做好就換掉並刪除 |
| `worldMap/worldBattle*.js`（新） | 第 2 批 | 正式的戰鬥模擬：搭檔招式與數值、策略、爆裂、小怪彈幕規則、精英和王的前搖與範圍技、危險度 |
| `worldMap/worldItems*.js`、`worldMap/worldTeams*.js`、`worldMap/worldExtraction*.js`（新） | 第 3 批 | 補品、馴獸師卡片、寶箱內容、AI 玩家隊伍、撤離、帶在身上與已存入 |
| `contracts/productWorldSurvival.js`、存檔欄位、存檔合約 | 第 3 批 | `progression.worldSurvival` |
| `tests/championship-world-map-*` | 各自的檔案各自測 | 檔名用自己負責的部分開頭，例如 `-battle-`、`-items-` |

大家都會碰、要小心合併的共用檔案：

- `tests/ci-test-scope.v1.json`：新增自己那一行就好。
- 兩份雜湊清單：合併時重新套用自己那幾行，不要手動合併別人的。
- `docs/coordination/OWNER_DIRECTION.md`：各寫各的段落。

## 戰鬥模擬要符合的介面

第 1 批的畫面（`worldZoneScene.js`）只透過下面這個介面讀寫戰鬥。第 2 批的正式模擬只要符合它，就能直接換掉暫代的那一個。

### 建立

```js
createZoneBattle({
  terrain,        // createWorldZoneTerrain(...)：walkableAt、fits、slide、speedAt、nearestOpen
  zone,           // 這一區的配置：mapId、tier、danger、spawns（下面說明）
  entry,          // 馴獸師進場的位置 {x, y}
  carry,          // 從上一區帶過來的狀態：{ tamer: {hp, maxHp}, partner: {hp, maxHp, ...}, coins, time, ... } 或 null
  partner,        // 玩家帶進來的搭檔：{ instanceId, speciesId, profile }，profile 來自 app.getArenaPartnerProfile
  seed            // 這一區這一次進入的亂數種子
})
```

### 回傳

```js
{
  state,                      // 畫面每格讀，下面列出欄位
  step(dt, input),            // input: { x, y }，各 -1..1，馴獸師移動方向
  takeEvents(),               // 取出這格以來的事件，陣列
  setStrategy(id), focus(enemyId), castSkill(slot), burst(),   // 第 2 批可以增加
  carryOut()                  // 離開這一區時要帶到下一區的狀態（給下一次的 carry）
}
```

### `state` 裡畫面會讀的欄位

- `time`、`status`（`'RUNNING'`、`'DEFEATED'`、`'EXTRACTED'`）、`danger`、`dangerProgress`
- `tamer`、`partner`、`enemies[]`：每個身體都有
  - `id`、`kind`（`'TAMER'`、`'PARTNER'`、`'MINION'`、`'ELITE'`、`'BOSS'`、`'RIVAL_TAMER'`、`'RIVAL_PARTNER'`）
  - `speciesId`（馴獸師沒有）
  - `x`、`y`、`vx`、`vy`、`facing`、`radius`、`hp`、`maxHp`
  - `hitUntil`、`attackUntil`、`attackAngle`、`castId`（每出一招加一）
  - `alert`（敵人是否已經發現玩家，畫面拿來決定要不要顯示血條）
- `telegraphs[]`：範圍預告。`{ id, shape: 'CIRCLE'|'CONE'|'LINE'|'RING', x, y, radius, inner, angle, spread, length, halfWidth, startedAt, hitsAt, resolved }`
- `bullets[]`：子彈。`{ id, x, y, radius, color, kind }`。畫面每格整批畫，不追蹤個別子彈。
- `chests[]`：`{ id, x, y, progress, opened }`
- `focusId`、`strategy`、`skillReadyAt`、`coins`

### 畫面會處理的事件

`HIT`、`DOWN`、`LOOT`、`SKILL`、`CHEST_OPEN`、`DANGER_UP`、`BOSS_ENRAGE`、`TELEGRAPH`、`TELEGRAPH_HIT`、`ALERT`、`RUN_END`。第 2、3 批新增的事件，畫面先忽略，之後再接演出。

## 每一區的配置（第 1 批產生，第 2、3 批使用）

`worldLayoutPlanner.js` 每趟產生一份世界，每一區有：

- `mapId`、`fieldId`、`tier`（離起點越遠越高）
- `exits[]`：`{ side, toMap, from, to }`（邊上的格子範圍）
- `warps[]`：`{ a: [x, y], b: [x, y] }`（格子座標）
- `spawns`：都放在開闊地，單位是世界座標
  - `packs[]`：`{ x, y, size, elite }`，size 是建議的小怪數
  - `chests[]`：`{ x, y }`
  - `boss`：`{ x, y }` 或 `null`（這一趟這一區沒有王）
  - `extraction`：`{ x, y }` 或 `null`（這一趟這一區沒有撤離點）
- 第 2、3 批決定這些位置上實際出現什麼、多強、掉什麼。

## 搭檔的數值

照核心循環那邊的約定：玩家的搭檔讀 `app.getArenaPartnerProfile(instanceId)`，再乘 `syncArenaPower` 和 `moodArenaPower`，各算一次；AI 隊伍的搭檔用純函式 `arenaPartnerProfile({ fields, generation })`；小怪、精英、王用新模式自己定的等級乘危險度。新模式不另做一套個體能力換算。3v3 的 `dataArenaSimulation.js`、`dataArenaEligibility.js` 由核心循環那邊負責，大地圖這邊不改。

## 馴獸師角色

由「馴獸師角色選擇」那一批做（開新遊戲時選、存檔、馴獸師介面顯示，提供 `app.getTamerAvatar()`）。在那之前，第 1 批的畫面用暫代的小人。
