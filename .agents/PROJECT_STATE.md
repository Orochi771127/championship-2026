# Championship 2026 — Project State Snapshot
> 更新：2026-12-08｜main 到 #392（`09c21feb7`）｜上架前修正第 1 批已合併（#388，`3bdff1c28`）｜第 2 批隨分支 `fix/prelaunch-batch2-20261208` 合併上線（Owner 12-08 授權自審後上線；紀錄 `docs/contracts/championship/PRELAUNCH_FIX_BATCH2_20261208.json`）
> 標示：【驗】已執行驗證（附出處）｜【靜】靜態接線確認（讀碼，未執行）｜【待】待查證。路徑省略前綴 `src/championship/`。本檔是索引，不是規則，也不授權任何工作。

## 當前首要目標
- 上架前修正：依 2026-12-08 稽核報告（`prelaunch-audit-20261208-report`，PL-001～PL-019）分批處理。第 1 批（PL-002～PL-011）已上線；第 2 批（其餘非美術項：商標中性化、`--release` 閘門、404、孤兒 CSS、現役 CSS 規則、語系、無障礙、計時器、記憶體壓測、對比與文件）隨本批合併上線。PL-001 的視覺素材替換另案，`--release` 只列出剩餘清單【靜】。
- 共同玩法收斂：決策見 `docs/coordination/OWNER_DIRECTION.md` 的 `CORE_LOOP_CONVERGENCE_20261130`。①收模式入口（#330 已上線）②數值換算（#333 已合併 11-30）。塔先不動；大地圖野外生存模式已公開（#376，`?worldMap=0` 可隱藏）【靜：git log】。
- 並行量產：Data Arena PB 招式重建，main 已到 Batch 5A（`e67e6e541`）與底座升級（`dcca83609`）【靜：git log】；剩餘招數【待】。

## 已落地完成模組
- 永久成長：同步等級 Lv1–50、每星上限 +10、溢出轉結晶（`contracts/productSyncLevel.js:22,63-75,246-259`）【靜】。
- 資質 S/A/B/C 與同線融合升星，點數 6/10/16/24（`contracts/productLineFusion.js:23-76`、`productSyncLevel.js:66-68`）【靜】。
- 狩獵：一趟約 60 秒、群體補員上限 20、歷戰 1.5%／祖靈 0.3% 各至多 1（`hunt/capture/productHuntHerds.js`、`contracts/productAwakeningOverdrive.js:106-118`）【靜】。
- 自動對戰：方針三選一、馴獸師技能手牌、爆裂（`contracts/productTamerSkillCards.js`、`battle/battleSkillCards.js`）【靜】。
- 征途分頁：12-08 起只剩 3 頁「主線戰區｜同步之塔｜馴獸師」（`JOURNEY_TABS = ZONES, TOWER, FEED`），故事章節嵌在戰區路線上；地牢、故事、挑戰波次、陪練收起，`?modes=all` 可全開（`contracts/productJourney.js:38-42`）【靜；#385、#386】。征途內的天賦星盤按 Escape 關閉，焦點回到開啟鍵（PL-016，第 2 批）【驗：`tests/championship-talent-sheet-save-key-cases.mjs`】。
- Data Arena：正常入口只開 RELAY 3v3，其餘三種需 `?mode=`（`app/dataArenaScreen.js:206-208`）【靜；隱藏模式現況可玩性待】。
- 素材：chibi 像素 GR/MA/AW/UL 已整合（#323、#328）【靜：git log】；實際可玩角色數【待】；`assets/production/ART_PRODUCTION_INDEX.json` 註冊 809、shippingReady 0【靜】。
- 測試：`docs/CURRENT_PRODUCT_STATUS.md` 最新條目為 `PRELAUNCH_FIX_BATCH2_20261208`（第 2 批本機驗收數字）【驗：該文件】。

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

## 11-30 → 12-08 變更索引（合併到 main 的 PR）【靜：git log --first-parent】
- 11-30：#330 模式入口收斂、#333 數值換算、#335 角色落地、#338 RELAY 3v3、#342 批次角色層。
- 12-01：#336 大地圖、#341 chibi 尺寸、#344 Arena 桌面列、#345 RELAY 池、#346 UR 光澤、#347 標題遊行落地、#348 RELAY 節奏、#350 陣營標誌、#351 點數籠、#352 Arena 對手速度、#354 大地圖戰鬥。
- 12-02：#353 訓練預算、#355 大廳頭像、#356 RELAY 場地操作、#357 牧場與狩獵審閱、#358 RELAY 鏡頭效能、#359 進化交還、#360 世界道具。
- 12-03：#337 爆裂二階光環、#361 狩獵結算、#362 商店圖示、#363 草系特效、#365 戰鬥特效、#366 瀏覽器測試、#367 被動技能、#368 寵物資訊、#369 角色名統一、#370 成長 AI、#371 戰鬥風格、#372 角色身分轉場。
- 12-06：#375 牧場人群、#376 大地圖公開、#377 文字修潤 b1。
- 12-07：#339 狩獵群聚、#374 大地圖馴獸師小人、#378 馴獸師選擇、#379 狩獵即時追趕、#380 故事 VN 文字、#381 大地圖迷霧、#382 文字修潤 b3。
- 12-08：#383 方向政策 A、#384 征途與轉蛋主題、#373 PB 像素、#385 征途主線＋馴獸師中樞、#386 馴獸師終局 B、#387 終局平衡、#388 上架前修正第 1 批、#389 戰鬥穩定、#391／#392 進化樹與圖鑑。
