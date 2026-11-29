# Championship 2026 — Project State Snapshot
> 更新：2026-11-30｜批次 1 已合併（#330，`82877ef40`，正式站已上線）｜批次 2 待合併（#333，分支 `feat/core-loop-arena-profile-20261130`）
> 標示：【驗】已執行驗證（附出處）｜【靜】靜態接線確認（讀碼，未執行）｜【待】待查證。路徑省略前綴 `src/championship/`。本檔是索引，不是規則，也不授權任何工作。

## 當前首要目標
- 共同玩法收斂：決策見 `docs/coordination/OWNER_DIRECTION.md` 的 `CORE_LOOP_CONVERGENCE_20261130`。①收模式入口（已上線）②數值換算（#333：規則與夥伴名單養成六角，戰鬥尚未讀取）。塔先不動（Owner 改用另一工作階段規劃的大地圖野外生存模式）。
- 並行量產：Data Arena PB 招式重建，main 已到 Batch 5A（`e67e6e541`）與底座升級（`dcca83609`）【靜：git log】；剩餘招數【待】。

## 已落地完成模組
- 永久成長：同步等級 Lv1–50、每星上限 +10、溢出轉結晶（`contracts/productSyncLevel.js:22,63-75,246-259`）【靜】。
- 資質 S/A/B/C 與同線融合升星，點數 6/10/16/24（`contracts/productLineFusion.js:23-76`、`productSyncLevel.js:66-68`）【靜】。
- 狩獵：一趟約 60 秒、群體補員上限 20、歷戰 1.5%／祖靈 0.3% 各至多 1（`hunt/capture/productHuntHerds.js`、`contracts/productAwakeningOverdrive.js:106-118`）【靜】。
- 自動對戰：方針三選一、馴獸師技能手牌、爆裂（`contracts/productTamerSkillCards.js`、`battle/battleSkillCards.js`）【靜】。
- 征途分頁：預設只剩故事、塔、餵結晶、區域；地牢、挑戰波次、陪練已收起，`?modes=all` 可全開（`contracts/productJourney.js` `RETIRED_JOURNEY_TABS`、`app/journeyScreen.js`）【驗：`tests/championship-core-loop-entries-cases.mjs` 5 項、375×812 瀏覽器實測 2026-11-30】。
- Data Arena：正常入口只開 RELAY 3v3，其餘三種需 `?mode=`（`app/dataArenaScreen.js:206-208`）【靜；隱藏模式現況可玩性待】。
- 素材：chibi 像素 GR/MA/AW/UL 已整合（#323、#328）【靜：git log】；實際可玩角色數【待】；`assets/production/ART_PRODUCTION_INDEX.json` 註冊 809、shippingReady 0【靜】。
- 測試：`docs/CURRENT_PRODUCT_STATUS.md` 最新條目停在 2026-10-29（test:ci 3,109 全過）【驗：該文件】；之後整套結果本次未重跑【待】。

## 目前待解決核心痛點
1. 兩套引擎的養成來源不同：Arena 戰力只吃等級與心情，不吃資質、真實數值、補給、刻印技能（`app/dataArenaScreen.js:2624`、`modes/dataArena/dataArenaEligibility.js`）【靜】。
2. 塔與區域仍是一關一場戰鬥：塔由樓層號碼決定對手（`contracts/productJourney.js`），區域只有對手血量隨深度放大（`contracts/productCampaign.js:52`）【靜】。塔的超載遠征暫緩；區域形式未定。
3. 撤離沒有代價：波次戰敗政策 `KEEP_PICKED`，註記 Owner 未定（`contracts/productWaveRun.js:26`）【靜】。
4. 沒有永久三槽裝備；現有永久欄位是 2 個刻印技能（只在自動對戰）＋1 個競技招式（只在 Arena）【靜】。
5. 狩獵目標難取捨：資質到結算才揭曉（`app/vs3Screens.js:235-239`）【靜】。
6. 結算去重不一致：Arena 同步經驗無持久領取紀錄（`app/championshipStandaloneApp.js:4983-4988`）；`getWaveRunBest` 不存在（`app/main.js:2041`）【靜】。

## 已否決或避開的路線
- 另起爐灶重寫、第二套 app／存檔／Pixi：根 `AGENTS.md`「Future original-product productization」。
- 開太多模式：Owner 2026-11-09（`docs/coordination/OWNER_DIRECTION.md`，`BATTLE_MODE_PRISM_AND_JOURNEY_20261109` D5）。
- 結晶餵拍檔：Owner 2026-11-18 R1 改餵馴獸師（`OWNER_DIRECTION.md:107`；`feedSyncCrystals` 已停用）。
- 繩索角色加成：Owner 2026-11-11 關回原作（`hunt/capture/huntRopeTactics.js:3-6`）。
- 升星靠機率或進轉蛋：Owner 2026-11-18 R3 定為計量條（`contracts/productSyncLevel.js:56-62`）。
- 手動對戰多模式並存：程式註解記「Plan A（Owner 2026-11-23）」收斂為 RELAY（`app/dataArenaScreen.js:206`）；`OWNER_DIRECTION.md` 未見對應條目【待】。
- 機制只用文字呈現、改 `#cm-title`、即時 Pixi 上疊 `backdrop-filter`：根 `AGENTS.md` 紅線、Owner 2026-11-18。
