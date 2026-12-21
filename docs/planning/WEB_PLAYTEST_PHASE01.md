# 《網線拍檔：錦標賽》Phase 01 Web 試玩營運準備計畫

> **文件狀態**：`P0_VERIFIED_AWAITING_OWNER_RELEASE_APPROVAL`（P0-1～P0-7 全數實作並通過所有自動化、建置、中立化與瀏覽器驗收閘門；尚未提交、尚未合併 `main`、尚未部署，待 Owner 審閱第十二節發布前驗收報告並完成實機與 Supabase 核對後核准發布）
> **建立日期**：2026-12-15（台灣時間 UTC+8）
> **工作樹基準**：`D:/Championship2026-worktrees/web-playtest-phase01-20261215`｜分支：`feat/web-playtest-phase01-20261215`｜HEAD：`431ef7307e40b5a3f958b81908f93c991322edf8`（Merge PR #469，2026-12-15 09:45:33 +0800）
> **線上正式站基準**：`https://orochi771127.github.io/championship-2026/`（實測 `pages-build.json`：`commit = 431ef7307…`、`buildId = 97690e90…`、`6,986` 檔、`735.47 MiB`）
> **不變紅線**：本計畫不擴充非必要遊戲模式、不重寫架構、不建第二套主程式或存檔、不破壞既有角色／進化／牧場／技能、不強制註冊帳號、不開放真實付費、不虛報未驗證項目、不未經 Owner 核准自動部署。

---

## 0. 執行摘要（Executive Summary）

1. **公開版與 `origin/main` 完全同步，但營運觀測能力為零**：公開站已部署至最新 `origin/main`（`431ef7307`），0 commit 落差；但 `origin/main` 上**尚未合併任何玩家事件追蹤、隱私權頁面、玩家回饋或營運控制台**。
2. **高度可重用資產已存在於未合併分支與現有程式碼中**：
   - 未合併分支 `origin/feat/analytics-p1-20261210` 與 `origin/feat/analytics-p2-20261210` 已含 Owner 於 2026-12-10 核准的 `PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md`、GA4 屬性 `G-DCQSKV46SE`、五語 `privacy.html`（聯絡信箱 `nexuslink1321@gmail.com`）、`playerAnalyticsCore.js`、`playerAnalyticsConsent.js`、`playerAnalyticsTransport.js`、`playerAnalyticsBridge.js`、`playerAnalyticsConsentUi.js` 與 321 行單元測試；**禁止另建第二套事件框架**，應在既有模組上補齊 Phase 01 所需的 18 個事件、去重與離線重試佇列、心跳／逾時工作階段估計與第一方營運後端接收端。
   - `origin/main` 已於 2026-12-11～12 合併四批新手重整（`ONBOARDING_FIRST_TEN_20261211`、`GOAL_CHAIN_20261211`、`MODE_CARDS_20261212`、`FIRST_HINTS_20261212`），`first-session`、`tutorial-touch`、`goal-chain`、`mode-cards` 四支無頭手機觸控驗收已過關，但**尚未經任何真人新玩家與實機手機驗證**，且 `first-hints` 實測發現 `TALENT_POINT` 高亮框 1.22px 偏移回歸。
   - `origin/main` 已有完整的離線優先 Supabase 層（`supabase/migrations/001_championship_online.sql`、`vendor-supabase.js`、`supabaseMode.js`），但 `src/data/championship/online-service.v1.json` 仍全空（`""`），且尚無匿名遙測表、回饋表或營運控制台。
3. **三個立即影響 2026/12/19 Alpha 與 2027/01/09 Open Beta 的關鍵阻擋／發現**：
   - **公開建置與本機驗證旗標差異（PL-007 實測確認）**：直接於本機執行無旗標 `npm run validate:playtest` 會因全角色內嵌達 **1,387.4 MB > 1,000.0 MB** 觸發設計守門失敗（`PAGES_SITE_OVER_LIMIT_WITHOUT_EXTERNAL_CHARACTERS`）；`.github/workflows/ci.yml` 係依 `CI=true` 自動降為警告而不阻斷測試，但真正可部署至 GitHub Pages 的指令必須使用 `--external-characters`（與 `.github/workflows/github-pages.yml` 一致，產出 6,986 檔 / 735.47 MiB），本機非部署驗證則需 `--local-test`。`README.md` 與發布檢核表應同步標明該旗標以避免發布工程師誤判。
   - **存檔有匯出但缺本機匯入還原**：設定頁提供下載 `championship-backup.json`，README 也提醒玩家清資料前先備份，但在 Supabase 未開通時**完全沒有本機 JSON 備份檔匯入介面**，玩家清瀏覽器或換裝置無法自行還原。
   - **PL-001 剩餘 112 檔與權利狀態**：`assert-public-payload --release` 已從 12/08 的 495 檔大幅收斂至 **112 筆視覺檔（0 音訊，542,179 bytes）**，分佈在 4 個目錄；但 `ART_PRODUCTION_INDEX.json` 仍為 `shippingReadyBundles: 0 / 902`，`public-playtest.r1.json` 仍為 `rightsDocumentVerified: false`、`commercialReleaseAccepted: false`。封測／試玩可依既有 `OWNER_AUTHORIZED_PUBLIC_PLAYTEST` 進行，但**不得以未確認權利之素材進行付費廣告或商業宣傳擴張**。

---

## 一、預定營運時程與發布閘門（台灣時間 UTC+8）

> 所有日期均為暫定目標。**任一階段若未通過對應 Go/No-Go 閘門，禁止強行對外發布或擴大招募。**

| 期間（台灣時間） | 營運階段 | 目標規模 | 必過發布閘門（Go / No-Go Gate） |
|---|---|---|---|
| **2026/12/15～12/18** | 試玩準備與版本驗收 | 內部＋Owner 驗收 | 所有 **P0** 開發完成；`test:ci` 全過；`build/validate:playtest --external-characters` 全過；18 事件＋去重／重試＋營運控制台實測有真實資料入庫且無假數據；實機 iPhone Safari + Android Chrome 跑完首場 15 分鐘 0 崩潰；Owner 書面核准合併與發布 |
| **2026/12/19 20:00** | **Alpha 封閉試玩** | 10～20 人（邀請制） | 僅使用既有授權試玩網址，不對外投廣；驗證真人無口頭指導完成首場 15 分鐘、實機穩定性、存檔備份／還原、控制台漏斗與回饋真實入庫；收集 Top 5 流失斷點 |
| **2026/12/26～2027/01/08** | **Beta 擴大測試** | 50～100 人（分批邀請） | Alpha 發現之 P0／P1 阻斷全數修復並出新版（可於控制台做版本對照）；崩潰率／存檔錯誤率低於門檻；確認 D1／D7 同批留存計算無重複計數 |
| **2027/01/09 20:00** | **Open Beta 公開試玩** | 公開社群招募 | 完成 Beta 關鍵修復；**PL-001 剩餘 112 檔處置與宣傳素材權利界線經 Owner 明確拍板（見決策 D2）**；隱私權頁面與社群回饋管道就緒；備妥 5 分鐘內回滾演練 |
| **2027/01/23** | 主要招募批次結束 | 維持開放遊玩 | 停止主批次招募導入，鎖定最後一批次作為完整 D7 觀察樣本；不任意清空既有玩家存檔 |
| **2027/01/31** | **七日留存與商業化評估** | 數據結案報告 | 產出完整 D1／D7 同批留存、核心循環轉換率、模式留存關聯、崩潰與存檔錯誤率、`purchase_interest` 意願分布與玩家質化回饋報告，供 Owner 決定後續商業化與 Phase 02 方向 |

---

## 二、目前真實狀態盤點（唯讀稽核 + 實測證據）

### 2.1 倉庫、分支與線上正式站核對

| 檢查項目 | 真實狀態（2026-12-15 實測） | 備註／風險 |
|---|---|---|
| 凍結主目錄 `R:\Projects\Championship2026\championship-2026` | 停留在 `a3cb8f21b`（`feat/manual-burst-evolution-20261108`，落後數百筆提交） | 依規則維持唯讀凍結，不得直接編輯或清樹 |
| 最新 `origin/main` | `431ef7307e40b5a3f958b81908f93c991322edf8`（Merge PR #469，2026-12-15 09:45 +0800） | 本次在乾淨工作樹 `D:/Championship2026-worktrees/web-playtest-phase01-20261215` 稽核與實測 |
| 線上正式站 `pages-build.json` | `commit = 431ef7307…`、`buildId = 97690e90…`、`target = GITHUB_PAGES_OWNER_PLAYTEST`、`fileCount = 6,986`（`735.47 MiB`）、`moduleCount = 213` | **與 `origin/main` 0 commit 差異**；`ownerSelectedReferenceArtIncluded = true` |
| 遠端 Git / GitHub CLI 連線 | 本機 Shell 內 `git fetch`／`gh` 遇根憑證驗證失敗（`SEC_E_UNTRUSTED_ROOT` / `x509 unknown authority`）；HTTPS `Invoke-WebRequest` 可直接讀取公開站 `pages-build.json` | 無法於此 Shell 查詢 GitHub Actions 歷史 run 列表，但透過 `pages-build.json` 確認最新 Pages 部署已成功落地至 `431ef7307` |
| 相關未合併分支 | `origin/feat/analytics-p1-20261210`（ahead 9，12/15 曾合入 main）、`origin/feat/analytics-p2-20261210`（ahead 6，落後 main 177 commits，含 `playerAnalyticsTransport.js` 與 `privacy.html`） | 已有大量已核准規劃與實作，**尚未合入 `main`** |
| 已合併的新手引導分支 | `feat/onboarding-first-ten-20261211`（#424）、`feat/onboarding-goal-chain-20261211`（#425）、`feat/onboarding-mode-cards-20261212`（#426）、`feat/onboarding-first-hints-20261212`（#427） | **全數已在 `origin/main`** |
| `.github/workflows/github-pages.yml` | 推送至 `main` 即**自動建置並部署** `dist/github-playtest-neutral`（經 `--external-characters` + 雜湊審核） | **高風險操作紅線**：未獲 Owner 明確核准發布前，嚴禁 merge／push 至 `main` |
| `.github/workflows/ci.yml` | 呼叫無旗標 `npm run build:playtest` 與 `npm run validate:playtest`，依 `scripts/validate-github-pages.mjs:8,16`（PL-007）在 GitHub Actions `CI=true` 環境降級為 `::warning::` | 屬刻意設計（CI 不部署）；但本機發布驗收必須明確加上 `--external-characters`（或 `--local-test`），建議於發布手冊與 `README.md` 明列，並於發布前固定驗 `--external-characters` |

### 2.2 PL-001 剩餘素材替換、來源權利與 `--release` 閘門實況

對 `431ef7307` 建置產物實際執行 `node scripts/assert-public-payload.mjs --release dist/github-playtest`（並以相同規則對線上 `pages-build.json` 6,985 檔交叉驗算，兩者結果逐筆一致）：

- **閘門狀態**：`RELEASE_BLOCKED`（exit code `1`）
- **剩餘阻擋數量**：較 2026-12-08 的 495 檔（圖 441、音 54、4.59 MB）已收斂至 **112 筆視覺檔、0 筆音訊檔、共 542,179 bytes（約 529.5 KB）**：

| 目錄 | 阻擋原因 | 類型 | 檔數 | 容量 | 實檔範例 |
|---|---|---|---:|---:|---|
| `assets/production/internal-faithful-baseline/battle-effects-v1` | `INTERNAL_FAITHFUL_BASELINE` | visual | 1 | 224,263 B | `effects.png` |
| `assets/production/internal-faithful-baseline/raising-feedback-v1` | `INTERNAL_FAITHFUL_BASELINE` | visual | 48 | 9,463 B | `cell-000.png` 等牧場回饋小圖 |
| `assets/production/toolbar/licensed-runtime-v1` | `LICENSED_RUNTIME_NOT_APPROVED` | visual | 8 | 3,130 B | `hand/feed/clean/medicine/woundMedicine/protein/manage/system-rest.png` |
| `assets/production/vfx/licensed-runtime-v1` | `LICENSED_RUNTIME_NOT_APPROVED` | visual | 55 | 305,323 B | `battle/atkup`, `circle`, `critup`, `defup`, `earth_hit`, `hitspark_big` 等 `.glb/.png` |
| **合計** | | **112 visual / 0 audio** | **112** | **542,179 B** | |

- **更廣義之來源權利與商業發布狀態（不可與 `--release` 112 檔混為一談）**：
  - `assets/production/ART_PRODUCTION_INDEX.json`：`registeredRuntimeBundles = 902`，**`shippingReadyBundles = 0`**。
  - `src/data/championship/public-playtest.r1.json`：`rightsDocumentVerified = false`、`commercialReleaseAccepted = false`、`fullOriginalParityAccepted = false`。
  - `pages-build.json`：`ownerSelectedReferenceArtIncluded = true`。
  - **結論**：目前狀態僅涵蓋 Owner 核准之「公開開發試玩網址（`OWNER_AUTHORIZED_PUBLIC_PLAYTEST`）」，**不具商業發布或擴大公開廣告宣傳權利**。

### 2.3 新玩家自然遊玩路線盤點

對照程式碼（`openingPresentation.js`、`interactiveTutorialRaisingSteps.js`、`interactiveTutorialHuntSteps.js`、`productFirstSteps.js`、`firstStepsLine.js`、`modeCardSets.js`、`firstHint.js`、`productGrowthPolicy.js`、`realtimeClock.js`）：

1. **現有實際流程（`origin/main @ 431ef7307`）**：
   - 標題頁 → 開始新遊戲 → 序章（愛醬）→ **馴獸師命名**（1–5 字，確認）→ 贈禮信 → **8 選 1 培育蛋** → **幫蛋／拍檔命名**（與馴獸師同名時提醒一次）
   - 進入引導牧場（`ONBOARDING_FIRST_TEN_20261211`）：**點擊孵化**（直接使用玩家自選蛋，非示範假蛋，孵化後保留）→ **餵食 1 次** → **拖曳至訓練籠特訓 1 次** → 系統選單開啟狩獵
   - 進入引導狩獵：滑動鏡頭 → 3 段示範 → **套索圈住 → 拉繩消耗體力 → 切換手回收 1 隻野生拍檔**（真實帶回並寫入存檔）→ 捕獲卡
   - 回到真實牧場：自動顯示「新手目標列（`FIRST_STEP_GOALS`）」與愛醬交接台詞：
     - **目標 1（`FIRST_BATTLE`）**：征途 1-1（點擊「前往」→ 首次進入顯示 3 張 `JOURNEY` 圖解卡 → **3v3 即時接力對戰** → 勝後獲 Sync EXP／Bits／結晶）→ 返回牧場 → 點擊「**領取**（Bits +300）」
     - **目標 2（`CATCH_TWO`）**：抓到 2 隻拍檔（獎勵 Bits +500，領取後解鎖「商店」並播放飛入解鎖卡）
     - 後續依序：`JOURNEY_1_3`（解鎖轉蛋）→ `TRAIN_THREE`（解鎖設施配置＆擴地）→ `ZONE_ONE`（解鎖故事）→ `STORY_ONE`（解鎖數據競技場）→ `TAMER_FIVE`（解鎖天賦＆技能卡＆第 2 狩獵場）→ `ZONE_TWO`（解鎖大地圖）→ `TITLE_ENTRY`（解鎖冠軍賽＆賽程）。
   - **已修正的舊陷阱確認**：`TECH_DEBT_REGISTER.md`（2026-09-13）曾記錄「進普通狩獵預設沒裝備繩索」，經查 `championshipStandaloneApp.js:7077`，**現行 `origin/main` 已自動預選背包中最佳捕捉繩**，新手進第二次普通狩獵不會再空手進場。
2. **與 Phase 01「15 分鐘核心體驗」要求之關鍵差異**：
   - **差異 A（首次錦標賽 vs 征途 1-1）**：現有第 1 場實戰是「征途 1-1（3v3 即時接力）」，而非傳統自動對戰的「錦標賽（`CHAMPIONSHIP`）」（目前被鎖在目標鏈最後第 9 步 `TITLE_ENTRY` 之後）。
   - **差異 B（15 分鐘內「成長強化或進化」）**：經實測 `tests/championship-realtime-clock-cases.mjs` 與 `raising-lifecycle.r1.json`，新手蛋孵化需 30 秒，但**幼年期 I → 幼年期 II 自然進化需約 30 分鐘實時**（`life = 1440`、`rate = 0.8/s` → `1800s`）。首場 15 分鐘內可自然完成的是「訓練籠特訓＋首戰 Sync EXP 升級」等成長強化；`first_evolution` 多數玩家會在第 25–35 分鐘或第二次回訪觸發。
   - **差異 C（`first-hints` 自動測試回歸）**：實測 `tests/championship-first-hints-browser.cjs` 在 `TALENT_POINT` 高亮框位置斷言失敗（`ring.top` 偏差 `1.22px > 1.0px`）。
   - **差異 D（真人體驗尚未驗證）**：自動化 `first-session-browser.cjs` 僅以固定腳本在桌機無頭 Chromium 跑完 186.1 秒，**嚴禁將此視為真人新玩家無指導可順利通關之證明**（特別是狩獵畫圈＋拉繩斷裂手感、普通狩獵時間壓力、第二次戰鬥與裝備切換理解）。

### 2.4 手機實機穩定性盤點

- **已驗證（僅桌機無頭 Chromium 模擬）**：
  - `375×812`／`390×844` 響應式、安全區、直／橫屏底欄（`hunt-exit-memory-2026-11-26`）、25 輪場景切換壓測（DOM 841、Listener 304 持平，Heap 70→78.7 MB 趨平）、15 次連續狩獵進出 WebGL 紋理回收（離開時回落至 68.2 MB，但狩獵中草地峰值 105 MB、峽谷 73 MB）、iOS 失活重載自動續接檢查點（`championshipSessionCheckpoint:v1`）。
- **未驗證／高風險開放項目（不可宣稱已解決）**：
  - **實體 iPhone Safari（含加入主畫面 Web App 模式）與實體 Android Chrome** 全程 15 分鐘＋長局穩定性**全面未驗**。
  - `docs/TECH_DEBT_REGISTER.md` 與 `CURRENT_PRODUCT_STATUS.md` 仍記錄未定因之歷史實機問題：教學對戰約 38 秒重啟回 TITLE、未知舊存檔返家卡載入、公開站 58 秒片頭影片串流逾時風險、iOS WebKit GPU 記憶體回收延遲導致 Jetsam 殺頁（尤其狩獵峰值 73–105 MB 紋理）。
  - 行動 4G/5G 弱網冷載入時間（線上全站 735.47 MiB，雖按需載入，但首進牧場與首進狩獵之體感秒數尚未在實機行動網路量測）。

### 2.5 存檔保存、備份、還原及相容性盤點

- **已有強健基線（全部單一權威，不重寫）**：
  - 單一存檔鍵 `championshipModernSave:v1`（`championshipStandaloneSave.js`），支援 schema `5 / 6 / 7` 向下相容、64 KB 容量上限、deny-by-default 鍵檢查、Web Locks 多分頁防覆蓋鎖。
  - 關鍵操作後自動保存（`autosaveScheduler.js`）＋狀態列顯示保存中／已存到本機／保存失敗可重試。
  - PL-011 寫入前自動鏡像備份鍵 `championshipModernSave:backup:v1`：主存檔損毀時 `inspect()` 偵測並提示 `restoreBackup()` 還原；較新版本存檔（schema > 7）明確提示不誤判損毀亦不覆蓋。
  - iOS 重載續接暫存 `championshipSessionCheckpoint:v1`（登出即清除）。
  - 設定頁提供「下載備份（`championship-backup.json`）」與「下載診斷檔（`championship-runtime-diagnostics.json`）」。
- **盤點發現的真實缺口（P0/P1）**：
  1. **缺少本機 JSON 備份檔匯入還原介面（高風險）**：玩家按說明下載 `championship-backup.json` 後，若清除瀏覽器資料或換裝置（在 Supabase 未開通情況下），**遊戲內無任何按鈕可將該 JSON 檔匯入驗證並還原**。
  2. **缺少 `save_success`／`save_error` 匿名事件紀錄**：目前存檔錯誤只留在設定頁與本機 32 筆診斷環，營運端看不到真實玩家的存檔失敗率（如 Safari 無痕模式／QuotaExceeded）。
  3. **雲端同步與 6 碼引繼碼尚未連線**：`online-service.v1.json` 為空，前端皆跑本地模擬模式，不可對試玩玩家宣稱跨裝置雲端存檔已可用。

### 2.6 既有 Supabase 與營運數據基礎設施盤點

| 基礎設施 | 目前 `origin/main` 狀態 | 未合併分支／既有資源 | Phase 01 缺口 |
|---|---|---|---|
| **Supabase 線上層** | 已合入 `supabase/migrations/001_championship_online.sql`（5 表：`tamer_profiles`, `tamer_cloud_saves`, `friendships`, `pvp_matches`, `bind_reward_claims` + RLS + RPC）、`vendor-supabase.js`、`supabaseMode.js` | `online-service.v1.json` 的 `supabaseUrl`／`supabaseAnonKey` 均為 `""`（完全離線模擬） | 無匿名事件表、無工作階段心跳／彙總視圖、無玩家回饋表、無營運控制台 RPC |
| **匿名事件分析系統** | `origin/main` 上 **0 檔** | `origin/feat/analytics-p1-20261210` & `analytics-p2-20261210` 已有：`analytics-service.v1.json`（GA4 `G-DCQSKV46SE`）、`privacy.html`（五語、`nexuslink1321@gmail.com`）、`playerAnalyticsCore.js`、`playerAnalyticsConsent.js`、`playerAnalyticsTransport.js`、`playerAnalyticsBridge.js`、`playerAnalyticsConsentUi.js`、321+ 測試 | 尚未合入 `main`；缺少 P3 里程碑掛鉤；與 Phase 01 18 事件名稱／覆蓋有落差；缺少 `event_id` 去重＋離線重試佇列＋心跳工作階段估計；無第一方資料接收端（GA4 單獨無法支撐遊戲營運控制台即時反查與回饋儲存） |
| **玩家回饋／付費意願** | **無**（僅 `ranchExpansionPreview.js` 有一顆停用的「尚未開放」按鈕） | 無 | 無匿名回饋入口（`feedback_submitted`）；無非交易型「感興趣」意願事件（`purchase_interest`） |
| **營運控制台** | **無** | 僅有 `MARKETING_AGENT_REPORT.v1.schema.json` 報表規格 | 需建立整合既有基礎設施之營運控制台，顯示全部 10 大指標並於無資料時嚴格顯示「尚無數據」 |
| **社群連結塢** | `src/championship/config/socialLinksConfig.js` 已上線，4 個 URL 全為 `""`（顯示「即將開放」） | 無 | 若 Alpha／Beta 需透過 Discord 或表單招募／收集回報，需 Owner 填入官方社群網址 |

---

## 三、風險分級矩陣（Risk Register）

| 風險 ID | 嚴重度 | 風險描述 | 影響範圍 | 緩解策略 |
|---|---|---|---|---|
| **R-01** | **Critical** | **無事件與無控制台即開測（盲飛）**：`origin/main` 尚無事件系統與營運控制台，Alpha 10–20 人開跑將無法量測新手漏斗、首場時長、崩潰率與 D1/D7 留存 | 全體 Alpha/Beta/Open Beta 決策失真 | 列為 **P0 硬門檻**：合入並升級既有 `analytics-p1/p2` 為雙匯出（Supabase 第一方遙測＋GA4），交付營運控制台後方可開跑 Alpha |
| **R-02** | **Critical** | **實體 iPhone Safari／Android Chrome 未驗**：WebKit GPU 紋理回收（狩獵峰值 73–105 MB）、Jetsam 殺頁重載、片頭串流逾時與觸控鍵盤排版皆未經真機驗證 | 行動玩家首場閃退或卡載入，直接毀掉 D1 留存 | 列為 **P0 真機驗收門檻**：12/16–18 必做實體 iPhone Safari + Android Chrome 15 分鐘新遊戲全程實測＋記錄真實冷載入與錯誤事件 |
| **R-03** | **Critical** | **PL-001 剩餘 112 檔與權利未驗證（`rightsDocumentVerified: false`）**：若在未清完 112 檔或未核實權利前擴大公開宣傳／投廣，將產生版權與下架風險 | Open Beta 擴大宣傳與後續商業化 | Alpha/Beta 嚴守邀請制試玩範圍、不投廣；Open Beta 前需 Owner 拍板剩餘 112 檔替換與宣傳素材全用已確認原創資產（決策 D2） |
| **R-04** | **Medium** | **本機發布命令與 PL-007 1 GB 守門易誤判**：`README.md` 僅列無旗標 `build:playtest`/`validate:playtest`，本機執行會被 PL-007 1,387.4 MB 擋下（`ci.yml` 靠 `CI=true` 轉警告） | 發布前驗證流程混淆、誤把不可部署全量包當成正式產物 | 列為 **P0-1**：更新發布檢核表與 `README.md` 明確區分 `--external-characters`（可部署）與 `--local-test`（本機測試），並評估將 `ci.yml` 改驗可部署模式 |
| **R-05** | **High** | **瀏覽器清資料／換裝置無本機匯入還原**：目前可下載 `championship-backup.json` 卻無法匯入，且 Supabase 雲端同步未開通 | 試玩玩家誤清快取或 iOS 7 天 ITP 清理後進度全失，重創 D7 留存 | 列為 **P0／P1**：在設定頁補齊「匯入備份檔」驗證還原（沿用單一 `deserializeChampionshipModernSave` 權威與覆蓋確認框） |
| **R-06** | **High** | **頁面突關／iOS Jetsam 導致 `session_end` 遺失與留存重複計算**：單靠 `unload`/`session_end` 會嚴重低估遊玩時間，廣告阻擋器會丟棄 20–35% GA4 請求 | 首場遊玩時間中位數與 D1/D7 失真 | 採用**第一方 Supabase 遙測＋低頻前景心跳（60s）＋伺服器端 30 分鐘逾時工作階段推估＋`event_id` 冪等去重＋本機離線重試佇列** |
| **R-07** | **Medium** | **首場 15 分鐘體驗定義落差**：現有首戰為征途 1-1（非鎖在最後的冠軍賽），自然進化需 ~30 分鐘；且 `first-hints` 實測出現 `1.22px` 高亮框回歸 | 指標定義（`core_loop_complete`/`first_evolution`）與實際玩家路線對不上 | 透過決策 D3 明確定義事件語意、修復 `first-hints` 偏移，並在 Alpha 以真人無口頭指導驗證 15 分鐘體感 |
| **R-08** | **Medium** | **分析同意門檻與隱私法規合規**：現行設定頁仍寫「這台裝置的資料不會上傳」；未更新文案與 `privacy.html` 即送資料將違背承諾 | 玩家信任與隱私合規風險 | 嚴守既有 D2 原則（全地區先同意、預設關閉、零 PII、隨時可撤回與重設 ID），同步改寫五語文案與更新 `privacy.html` |

---

## 四、首場 15 分鐘核心體驗設計與核對

目標路徑：`選蛋 → 孵化 → 命名 → 照護 → 狩獵 → 捕捉 → 成長強化或進化 → 首次錦標賽（首戰）→ 領取獎勵 → 返回牧場 → 下一個養成目標`

| 階段 | 目前 `origin/main` 實況 | 無口頭指導可完成性 | 對應匿名事件 | Phase 01 調整建議（零重寫） |
|---|---|---|---|---|
| 1. 選蛋 & 2. 命名 | 序章 → 馴獸師命名 → 8 選 1 培育蛋 → 幫蛋命名（與馴獸師同名會提醒一次） | 已有觸控鍵盤收合保護，手機實機待驗 | `new_game_start`, `egg_selected` | 維持既有流程；在選蛋提交與開局寫檔處發出事件 |
| 3. 孵化 | 引導牧場直接孵化玩家自選蛋並保留（`ONBOARDING_FIRST_TEN_20261211`） | 自動化通過；需確認實機首次點蛋反饋夠明確 | `first_hatch` | 補上唯讀里程碑掛鉤 |
| 4. 照護 & 初期強化 | 引導餵食 1 次 → 拖曳至訓練籠特訓 1 次（提升能力） | `tutorial-touch` 驗證拖曳可視；真人首次拖曳需 Alpha 觀察 | `tutorial_progress` | 不加長引導；確保失敗拖曳有清楚回彈與重試 |
| 5. 狩獵 & 6. 捕捉 | 引導鏡頭 → 3 段示範 → 套索圈住 → 拉扯 → 切換手回收 1 隻拍檔（真實入檔） | 已有斷繩重試與慢畫提醒；**真人畫圈／拉繩手感為最大體驗風險點** | `first_hunt_start`, `first_capture_success`, `tutorial_complete` | 補齊狩獵開始與捕獲提交事件；保留既有多隻捕獲逐一命名功能 |
| 7. 成長強化或進化 | 訓練籠 1 次＋首戰獲得 Sync EXP 升級；幼年期 I 自然進化需 **~30 分鐘** 實時 | 15 分鐘首場多數玩家只會經歷「訓練／Sync 升級」，進化會在 ~30 分鐘或第二次回訪觸發 | `first_evolution`（真實觸發時記錄） | **不魔改原作／產品 30 分鐘進化節奏**（除非 Owner 另行核准）；在首戰結算後明確呈現 Sync EXP 成長與「距離進化」提示 |
| 8. 首次對戰／錦標賽 | 目標 1 `FIRST_BATTLE` 引導至「征途 1-1」（首次開 3 張圖解卡，3v3 即時接力）；傳統「冠軍賽」鎖在目標 9 | 目標列一鍵「前往」且有高亮提示；但玩家可能混淆「征途」與標題「錦標賽」 | `first_battle_start`, `first_battle_complete`, `second_battle_start` | 需 **Owner 決策 D3**：確認以 `FIRST_BATTLE`（征途 1-1）作為首場 15 分鐘核心首戰，或調整目標鏈提前開放自由對戰／錦標賽 |
| 9. 領取獎勵 → 10. 返回牧場 → 11. 下一個養成目標 | 勝出返場 → 目標列轉為「領取（Bits +300）」→ 領完即切換 `CATCH_TWO`（「抓到 2 隻拍檔」，獎勵 Bits +500＋解鎖商店） | `first-session` 與 `goal-chain` 全程通過（186.1s 無頭模擬）；普通狩獵已自動預選最佳繩索 | `core_loop_complete` | 定義 `core_loop_complete` 於「首次實戰完成並返場領取首目標獎勵（`FIRST_BATTLE` claimed）」時每人至多觸發一次，隨後可提供非強制性的輕量回饋入口 |

> **嚴格原則**：驗證時一律使用全新瀏覽器設定檔從頭開新遊戲，**嚴禁以 `full-qa-save.html` 冒充新手流程**，且**絕不強制修改或洗掉任何既有玩家的存檔**（舊存檔無 `firstSteps` 欄位仍維持全解鎖相容）。

---

## 五、匿名營運事件系統設計（整合既有 `analytics-p1/p2` + Supabase 第一方遙測）

### 5.1 設計原則：絕不重複建置

直接以未合併分支 `origin/feat/analytics-p1-20261210` 與 `origin/feat/analytics-p2-20261210` 的模組為基底，全部置於既有目錄 `src/championship/online/` 與 `src/championship/app/`（完全遵守 `championship-migration-firewall-cases.mjs` 禁止在 `src/championship/` 新增子目錄之規則）：

- **重用並擴充**：
  - `src/championship/online/playerAnalyticsCore.js`：擴充白名單事件字典至 Phase 01 全 18 必要事件＋心跳／模式切換事件；新增 `event_id`（UUID v4）、`session_id`（UUID v4 + 30 分鐘無互動切分）、`app_version`、`event_ts`（ISO-8601 UTC + `cohort_day_taipei`）。
  - `src/championship/online/playerAnalyticsConsent.js`：沿用裝置級鍵 `championshipModernSave:analytics:v1`（全地區先同意、預設關閉、撤回即刪 ID 與清佇列、重設 ID 清里程碑），版本升為 `2026-12-p01`。
  - `src/championship/online/playerAnalyticsTransport.js`：支援**雙匯出架構**（均於同意後且為 `public_player`/`friends_playtest`/`internal` 才運作；`dev`/`automation` 永遠不送外網）：
    1. **第一方 Supabase 遙測匯出（主資料源，供營運控制台真實查詢）**：透過匿名 RPC `ingest_playtest_events(p_events jsonb)` 批次寫入（支援 `keepalive: true` 與 `navigator.sendBeacon` 離頁送出）；失敗自動寫入有上限本機重試佇列（`championshipModernSave:analyticsOutbox:v1`，上限 100 筆 / 16 KB / 72 小時 TTL，經 `ChampionshipPersistentSavePort.js` 單一寫入邊界管理），下次啟動或切回前景時以指數退避補送。
    2. **GA4 匯出（既有 `G-DCQSKV46SE`，選配並存）**：沿用 `analytics-p2` 的延遲載入 `gtag.js`、零廣告訊號與撤回清 Cookie 機制。
  - `src/championship/app/playerAnalyticsBridge.js` + `championshipStandaloneApp.js` 唯讀 `subscribeMilestones`：所有觀察掛鉤皆包覆於 `try/catch`，不影響遊戲狀態、RNG 或存檔位元組。

### 5.2 18 項必要事件規格對照表

每筆事件強制攜帶共用信封欄位：
`event_id`（UUID v4）、`anon_player_id`（同意後產生之 128-bit 隨機 hex，非 saveId／guestId／tamerCode）、`session_id`（工作階段 UUID）、`app_version`（`main-[hash].js`）、`event_ts`（UTC ISO-8601）、`taipei_day`（`YYYY-MM-DD`）、`traffic_class`（`public_player | friends_playtest | internal`）、`locale`、`is_pwa`、`device_class`（`mobile | tablet | desktop`）。

| # | 事件名稱 | 觸發時機與既有掛鉤點 | 去重／鎖定規則 | 必要附加參數（白名單） |
|---:|---|---|---|---|
| 1 | `game_open` | `championship:ready` 且已同意（或同意當下補記本次開啟） | 每頁載入最多 1 筆 | `has_save`, `entry` (`title`/`auto_resume`), `days_since_first_play`, `player_origin` (`new_after_consent`/`existing_save`) |
| 2 | `new_game_start` | `app.newGame()` 後首次存檔成功 | 每次開新遊戲 1 筆 | `overwrote_save`, `egg_element` |
| 3 | `egg_selected` | `openingPresentation.js` 玩家確認所選培育蛋 | 每次開局 1 筆 | `egg_element`, `egg_species_index` |
| 4 | `first_hatch` | `app` 孵化里程碑回報（引導或自然孵化皆計） | 裝置里程碑鎖：每 `anon_player_id` 至多 1 筆 | `egg_element`, `in_tutorial`, `elapsed_session_sec` |
| 5 | `tutorial_complete` | `checkpoint.stage` 轉入 `completed` | 每 `anon_player_id` 至多 1 筆 | `elapsed_session_sec`, `skipped_any` |
| 6 | `first_hunt_start` | 首次進入引導狩獵或普通狩獵（`beginHunt`） | 每 `anon_player_id` 至多 1 筆 | `hunt_kind` (`tutorial`/`normal`), `gate_id` |
| 7 | `first_capture_success` | 首次成功捕捉並回收／帶回拍檔 | 每 `anon_player_id` 至多 1 筆 | `hunt_kind`, `caught_count`, `elapsed_session_sec` |
| 8 | `first_evolution` | `raisingLifecycleMessage.kind === 'EVOLVED'` 首次發生 | 每 `anon_player_id` 至多 1 筆 | `target_stage` (`B2`/`GR`/`MA`), `days_since_first_play` |
| 9 | `first_battle_start` | 首次進入任何實戰（征途／自由／競技場／頭銜／冠軍賽） | 每 `anon_player_id` 至多 1 筆 | `battle_mode` |
| 10 | `first_battle_complete` | 首次實戰結算完成（含勝／敗／平） | 每 `anon_player_id` 至多 1 筆 | `battle_mode`, `outcome`, `active_seconds` |
| 11 | `core_loop_complete` | 首次實戰完成並返場領取首目標獎勵（`FIRST_BATTLE` claimed） | 每 `anon_player_id` 至多 1 筆 | `elapsed_session_sec`, `has_capture`, `has_hatch` |
| 12 | `second_battle_start` | 同一 `anon_player_id` 啟動第 2 場實戰 | 每 `anon_player_id` 至多 1 筆 | `battle_mode`, `same_session` |
| 13 | `session_end` | `visibilitychange(hidden)` / `pagehide` 透過 `sendBeacon`/`keepalive` 盡力送出 | 帶 `session_id` + 累計前景秒數；搭配下方心跳／逾時機制 | `active_seconds`, `last_mode`, `end_reason` (`hidden`/`pagehide`) |
| 14 | `save_success` | `ChampionshipPersistentSavePort` 寫入成功（節流：每工作階段最多 20 筆或僅記關鍵寫入） | 防洗版節流 | `save_reason` (`manual`/`auto`/`import`/`recovery`), `bytes_bucket` |
| 15 | `save_error` | `ChampionshipPersistentSavePort` 寫入／解析失敗 | 每頁上限 10 筆 | `error_code`（列舉：`QUOTA_EXCEEDED`/`CORRUPT`/`NEWER_SCHEMA`/`LOCKED`/`OTHER`，不含原始訊息） |
| 16 | `runtime_error` | `runtimeRecoveryDiagnostics` 捕捉 `ERROR`/`REJECTION`/`LOAD_FAILED`/`CONTEXT_LOST` | 每頁上限 10 筆 | `error_kind`, `load_area`, `error_code`（嚴格列舉，絕不傳堆疊與 URL） |
| 17 | `feedback_submitted` | 玩家於設定頁或首場核心循環完成後主動送出匿名回饋表單 | 帶 `event_id` 冪等防重送＋前端 60 秒冷卻 | `rating` (1–5), `category` (`fun`/`ui`/`bug`/`difficulty`/`other`), `stage_context`, 匿名短評（≤ 300 字，於獨立 `playtest_feedback` 表儲存並明示請勿輸入個資） |
| 18 | `purchase_interest` | 玩家點擊非交易型「感興趣／未來開放通知」按鈕（如牧場 +10 格擴建預覽、外觀／便利功能意願調查；**絕不收款**） | 每項目每工作階段至多 1 筆 | `offer_id`（如 `ranch_expansion_10`, `starter_cosmetic`, `cloud_convenience`）, `price_tier_hint` |

*(補充事件：`mode_enter`、`mode_exit`、`session_heartbeat` 同步納入核心事件表，用以支撐營運控制台「各遊戲模式使用率」與「不依賴 `session_end` 之可靠遊玩時間估計」。)*

*(2026-12-22 補充 `stage_result`：主線 36 關每打完一場送 1 筆，勝敗都送、只限已同意的玩家；參數 `stage_id`、`stage_tier`、`battle_outcome`、`active_seconds`、`first_clear`。營運控制台第 11 格讀 `get_playtest_stage_results`；資料庫要先由 Owner 執行 `009_stage_result_event.sql` 才會入庫，在那之前這類事件會逐筆略過，其他事件照常入庫。)*

### 5.3 防偽造、防重複留存與工作階段時間估計策略

1. **事件去重（Idempotent Dedup）**：
   - 資料庫 `playtest_events(event_id uuid primary key)` 採 `INSERT ... ON CONFLICT (event_id) DO NOTHING`，網路重試絕不造成雙重計數。
   - 里程碑事件（`first_*`、`tutorial_complete`、`core_loop_complete`）在用戶端同意紀錄與伺服器查詢端雙重採 `MIN(event_ts) GROUP BY anon_player_id`，確保單一玩家絕不被重複計算。
2. **工作階段逾時與心跳機制（應對頁面突關／iOS 殺頁）**：
   - 用戶端每累積 **60 秒有效前景遊玩時間**（在既有狀態切換與低頻檢核點觸發，不新增高頻 `rAF`/短間隔 timer，且戰鬥／狩獵載入期間不發網路請求）送出 1 筆 `session_heartbeat`（含 `active_seconds` 與當前 `game_mode`）。
   - `visibilitychange(hidden)` 與 `pagehide` 透過 `navigator.sendBeacon` / `fetch(..., { keepalive: true })` 立即沖刷 `session_end` 與未送出佇列。
   - **伺服器端遊玩時間公式**：以 `(anon_player_id, session_id)` 分組，並將相鄰事件間隔超過 **30 分鐘** 視為新工作階段；工作階段有效遊玩秒數取 `MAX(reported_active_seconds)`（若缺則以 `LEAST(1800, EXTRACT(EPOCH FROM MAX(event_ts) - MIN(event_ts)))` 作為下界估計），即使 `session_end` 未送達亦能精準統計首場遊玩時間中位數。
3. **防汙染與防偽造留存**：
   - `localhost`／`127.0.0.1`、`navigator.webdriver === true`、測試全域旗標一律分類為 `dev`／`automation`，**永不入庫**。
   - QA 網址參數（`?qa=`、`?arenaQa=` 等）與 `?analytics=internal` 標記為 `internal`，預設自公開報表排除；`?friends=1` 標記為 `friends_playtest` 獨立分層。
   - D1／D7 同批留存計算嚴格排除 `player_origin = 'existing_save'`，僅以 `first_play_day`（台北日曆日）之新進 `anon_player_id` 計算回訪，且單一 IP／裝置異常高頻寫入受 Supabase RPC 速率上限（每 `anon_player_id` 每分鐘上限 60 筆事件）保護。

### 5.4 隱私告知、資料最小化與資料保存政策

- **資料最小化**：絕不蒐集馴獸師名字、拍檔暱稱、Email、帳號代碼、存檔內容、精確 GPS、原始錯誤堆疊、非 `utm_*` URL 查詢參數；匿名回饋欄明確標示「請勿填寫姓名、電話、Email 或帳號資訊」。
- **同意機制**：維持 Owner 核准的 D2「全地區先同意、預設關閉」；拒絕也能完整遊玩所有遊戲內容，拒絕狀態只記在本機不回傳；同步改寫 `settingsPanel.js` 原本的「這台裝置的資料不會上傳」五語文案。
- **保存期限與刪除權**：Supabase 原始匿名事件保留 **180 天** 後由排程自動清除（保留去識別化日彙總報表）；GA4 保留 **14 個月**；玩家可在設定頁隨時關閉分析、重設匿名 ID，或憑設定頁顯示的匿名 ID 前 8 碼寄信至 `nexuslink1321@gmail.com` 申請刪除資料；同步更新 `privacy.html`（五語，政策版本 `2026-12-p01`）。

---

## 六、營運控制台架構設計（Ops Console）

### 6.1 技術架構與安全邊界

- **不重寫、不污染公開玩家包**：
  - 資料庫層：新增 `supabase/migrations/002_playtest_telemetry_ops.sql`，建立：
    - `playtest_events`（唯新增 `INSERT` 經 `SECURITY DEFINER` RPC `ingest_playtest_events` 寫入，含欄位白名單與速率限制；匿名角色 `anon` **完全沒有 `SELECT`/`UPDATE`/`DELETE` 權限**，防止外部爬走玩家數據！）
    - `playtest_feedback`（同由 RPC `submit_playtest_feedback` 寫入，`anon` 不可讀取）
    - `ops_admins`（白名單表，僅紀錄 Owner 的 Supabase Auth `user_id`）
    - 只允許 `ops_admins` 呼叫的唯讀彙總 RPC：`get_playtest_ops_summary(p_traffic_class, p_version, p_from_day, p_to_day)`、`get_playtest_retention_cohorts(...)`、`get_playtest_feedback_list(...)`、`get_playtest_version_comparison(...)`。
  - 前端控制台層：建立獨立營運控制台頁面（`ops-console.html` + `tools/ops-console/`，**不列入玩家端 `championship.html` 入口**，登入採 Owner Supabase Email OTP／帳號驗證；離線時亦可匯入本機除錯 JSON 檢視，便於本機端對端測試）。
  - **嚴格禁止假數據**：所有卡片、漏斗、圖表、留存表與回饋清單在回傳樣本數 `n === 0` 或尚未連線後端時，一律明確顯示 **「尚無數據」**（附條件說明與樣本數 `n = 0`），**嚴禁產生任何預設假數字、Mock 曲線或示範玩家資料**。

### 6.2 十大必要營運指標面板

| # | 控制台區塊 | 計算定義（全由真實事件推導） | 無資料時顯示 |
|---:|---|---|---|
| 1 | **新增玩家與活躍玩家** | 依台北日彙總不重複 `anon_player_id`：New Players（`first_play_day = day` 且 `new_after_consent`）、DAU、WAU；支援 `traffic_class` 篩選 | 「尚無數據（n = 0）」 |
| 2 | **首場遊玩時間中位數** | 新進玩家首個 `session_id` 之有效遊玩秒數 `PERCENTILE_CONT(0.5)`（由 `session_end`＋`session_heartbeat`＋30 分鐘逾時推估），並標註樣本數與心跳覆蓋率 | 「尚無數據」 |
| 3 | **新手教學完成率** | `COUNT(DISTINCT tutorial_complete) / COUNT(DISTINCT new_game_start)`，另列 `egg_selected → first_hatch → first_hunt_start → first_capture_success → tutorial_complete` 逐步漏斗 | 「尚無數據」 |
| 4 | **首次捕捉／進化／戰鬥完成率** | 各以新進玩家分母計算 `first_capture_success`、`first_evolution`、`first_battle_start`、`first_battle_complete` 完成率與中位達成時間 | 「尚無數據」 |
| 5 | **核心循環完成率** | `COUNT(DISTINCT core_loop_complete) / COUNT(DISTINCT new_game_start)`＋`second_battle_start` 續玩轉換率 | 「尚無數據」 |
| 6 | **D1、D7 同批玩家留存率** | 按 `first_play_day` 分組（同批 Cohort），統計 D+1 與 D+7 有 `game_open` 或任何有效事件之回訪比例（未滿 D+1／D+7 的近期批次標示「觀察中」，不誤顯示 0%） | 「尚無數據」 |
| 7 | **各遊戲模式使用率** | 依 `mode_enter`／`mode_exit` 統計各模式（牧場、狩獵、對戰、征途、數據競技場、大地圖、商店、轉蛋、故事、圖鑑）之觸及玩家比例與中位停留秒數 | 「尚無數據」 |
| 8 | **崩潰與存檔錯誤率** | `runtime_error` 影響工作階段比率、`save_error / (save_success + save_error)`、Top 錯誤代碼分佈（`load_area` × `error_code`） | 「尚無數據」 |
| 9 | **付費意願與玩家回饋** | `purchase_interest` 各項目點擊數與不重複玩家比例＋`feedback_submitted` 1–5 分均值／分佈與最新匿名回饋清單 | 「尚無數據」 |
| 10 | **各版本數據比較** | 依 `app_version`（`main-[hash].js`）並列對照：新玩家數、首場時長中位數、教學完成率、核心循環率、D1/D7 留存、崩潰與存檔錯誤率 | 「尚無數據」 |

---

## 七、可重用既有功能盤點（避免重複開發）

| 功能領域 | 可直接重用之既有檔案／分支 | 重用方式 |
|---|---|---|
| **事件核心／同意／GA4／隱私頁** | `origin/feat/analytics-p1-20261210`、`origin/feat/analytics-p2-20261210`（`playerAnalyticsCore.js`, `playerAnalyticsConsent.js`, `playerAnalyticsTransport.js`, `playerAnalyticsBridge.js`, `playerAnalyticsConsentUi.js`, `privacy.html`, `tests/championship-player-analytics-cases.mjs`） | 基於最新 `origin/main` 整併重播（cherry-pick / rebase），在其上擴充 18 事件、重試佇列、心跳與 Supabase 接收端 |
| **首場新手與目標鏈** | `interactiveTutorialRaisingSteps.js`, `interactiveTutorialHuntSteps.js`, `productFirstSteps.js`, `firstStepsLine.js`, `firstStepLocks.js`, `firstStepUnlock.js`, `modeCards.js`, `firstHint.js` | 直接保留流程，僅新增唯讀里程碑通知與修復 `first-hints` 1.22px 高亮框偏差 |
| **單一存檔與備份基礎** | `ChampionshipPersistentSavePort.js`, `championshipStandaloneSave.js`, `downloadSaveBackup.js`, `saveConflictArbiter.js`, `settingsPanel.js` | 在 `settingsPanel.js` 既有下載備份鈕旁新增「匯入備份檔」，內部完全呼叫既有 `deserializeChampionshipModernSave` 與 `ChampionshipPersistentSavePort` |
| **Supabase 連線與安全護欄** | `supabaseMode.js`, `supabaseLoader.js`, `onlineServiceConfig.js`, `assets/production/public-runtime/vendor-supabase.js`, `docs/SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md` | 共用同一個 Supabase 專案與 `online-service.v1.json`，新增 `002_playtest_telemetry_ops.sql` 遷移檔 |
| **非付費商業意願載體** | `ranchExpansionPreview.js`（+10 格擴建預覽彈窗） | 將停用鈕旁增設非交易型「有興趣（未來開放通知）」意願回饋鍵，不收費不改存檔 |
| **測試與建置閘門** | `scripts/test-ci.mjs`, `scripts/assert-public-payload.mjs`, `tests/championship-first-session-browser.cjs`, `tests/championship-tutorial-touch-browser.cjs`, `tests/championship-goal-chain-browser.cjs`, `tests/championship-migration-firewall-cases.mjs` | 直接納入 Phase 01 驗收矩陣，並新增事件／離線重試／備份匯入／控制台空狀態自動化測試 |

---

## 八、P0 / P1 / P2 工作清單、預估工時與測試方法

### P0 — 2026/12/19 Alpha 封閉試玩前必達（總預估：約 28–36 小時）

| 編號 | 工作項目 | 主要影響檔案 | 預估工時 | 驗收／測試方法 |
|---|---|---|---:|---|
| **P0-1** | **統一發布驗收腳本與文件（明確區分 `--external-characters` 可部署模式與 `--local-test`）** | `README.md`, 發布檢核表（選配評估同步 `.github/workflows/ci.yml`） | 0.5h | 實測 `npm run build:playtest -- --external-characters` + `npm run validate:playtest -- --external-characters` + `assert-public-payload.mjs` 全部 exit 0 且 `< 1,000 MB` |
| **P0-2** | **整併既有 `analytics-p1/p2` 至最新 `main` 並升級為 Phase 01 18 事件＋去重／重試／心跳** | `src/championship/online/playerAnalyticsCore.js`, `playerAnalyticsConsent.js`, `playerAnalyticsTransport.js`, `src/championship/app/playerAnalyticsBridge.js`, `playerAnalyticsConsentUi.js`, `championshipStandaloneApp.js` (唯讀 `subscribeMilestones`), `ChampionshipPersistentSavePort.js`, `main.js`, `settingsPanel.js`, `privacy.html`, `tests/championship-migration-firewall-cases.mjs`, `WEB_BUILD_INPUTS.v1.json`, `PUBLIC_RUNTIME_ALLOWLIST.v1.json` | 10–12h | 擴充 `tests/championship-player-analytics-cases.mjs`（覆蓋 18 事件白名單、零 PII 清洗、`event_id` 去重、斷網寫入 outbox 與恢復後重試、60s 心跳、撤回刪 ID、遊戲 RNG/存檔零不變性）＋瀏覽器隔離埠端對端實測 |
| **P0-3** | **建立 Supabase 匿名遙測與回饋遷移 (`002_playtest_telemetry_ops.sql`)** | `supabase/migrations/002_playtest_telemetry_ops.sql`, `docs/PLAYTEST_OPS_SETUP_ZH_TW.md` | 4–5h | 實際在 Owner 建立之 Supabase 專案執行 SQL，驗證 `anon` 只能呼叫寫入 RPC 不能 `SELECT` 原始表、同 `event_id` 重送不重複入列、`ops_admins` 可讀取全部 10 大彙總指標 |
| **P0-4** | **新增遊戲內匿名回饋入口與非付費 `purchase_interest` 埋點** | `src/championship/app/playtestFeedbackDialog.js`, `src/championship/app/settings/settingsPanel.js`, `src/championship/app/ranchExpansionPreview.js`, 五語 `uiText.*.js` | 4–5h | 單元測試＋`375×812` 手機觸控瀏覽器驗收：設定頁與首次核心循環完成後可開啟回饋框、0 必填個資、送出寫入 `feedback_submitted`；擴建預覽點擊送出 `purchase_interest` 且無真實付費行為 |
| **P0-5** | **建立營運控制台（Ops Console）10 大指標＋嚴格「尚無數據」空狀態** | `ops-console.html`, `tools/ops-console/*`, `tests/championship-ops-console-cases.mjs` | 6–8h | 單元與瀏覽器測試：空資料時 10 區塊 100% 顯示「尚無數據」無假數；匯入／連線實測資料後核對 D1/D7 同批留存、首場時長中位數、漏斗分母與版本對照表計算精確度 |
| **P0-6** | **新增設定頁「本機 JSON 備份檔匯入還原」＋存檔成功／錯誤事件追蹤** | `src/championship/app/downloadSaveBackup.js`, `src/championship/app/settings/settingsPanel.js`, `src/championship/app/main.js`, `tests/championship-save-backup-cases.mjs` | 2.5–3h | 單元＋瀏覽器實測：下載 `championship-backup.json` → 清除 `localStorage` → 匯入同一檔（須經二次確認）→ 驗證角色／進度完整恢復；匯入損毀檔／超 64KB 檔／陌生格式檔安全拒絕且不毀壞現有存檔 |
| **P0-7** | **修復 `first-hints` 瀏覽器測試 `TALENT_POINT` 高亮框 1.22px 偏移** | `src/championship/app/ui/firstHint.js`（或選單定位時序） | 1–2h | 重跑 `node tests/championship-first-hints-browser.cjs` 確認 `FIRST_HINTS_PASS` 且 0 console/page errors |

### P1 — Alpha 期間驗收與 2026/12/26 Beta 擴大測試前必達（總預估：約 16–24 小時 + 真人實機測試）

| 編號 | 工作項目 | 主要影響範圍 | 預估工時 | 驗收／測試方法 |
|---|---|---|---:|---|
| **P1-1** | **實機手機（iPhone Safari + Android Chrome）15 分鐘新遊戲全程穩定性與弱網驗收** | 實機測報＋針對性修復（如狩獵紋理峰值、片頭串流逾時、觸控鍵盤） | 6–8h | Owner／QA 使用實體 iPhone（Safari + 加入主畫面）與 Android Chrome，從清快取開啟公開網址完整遊玩 15 分鐘＋切背景＋重開，記錄實際冷載入秒數、記憶體重載與控制台實收事件 |
| **P1-2** | **Alpha 10–20 人無口頭指導招募包與觀察表** | `docs/planning/ALPHA_PLAYTEST_KIT_ZH_TW.md`（沿用既有 `PLAYTEST_KIT_ZH_TW.md` 結構） | 2–3h | 產出招募連結（帶 `utm_campaign=alpha_20261219`）、免責與備份提醒、中立問題清單、問題分級 SOP；由控制台比對實收數據與質化訪談 |
| **P1-3** | **依 Alpha 數據修復首場核心體驗 Top 斷點（例如狩獵拉繩／首戰認知／載入提示）** | 依 Alpha 實測結果定界（嚴禁預先猜測大改） | 6–10h | 每次修復更新版本後於控制台「各版本數據比較」驗證漏斗與錯誤率實際改善 |
| **P1-4** | **社群連結配置（`socialLinksConfig.js`）與試玩問題回報引導** | `src/championship/config/socialLinksConfig.js` | 0.5h | 經 Owner 填入官方 Discord／表單連結後跑 `championship-migration-firewall-cases.mjs` 通過 |

### P2 — 2027/01/09 Open Beta 前與 2027/01/31 結案評估（總預估：視美術資源投入而定）

| 編號 | 工作項目 | 說明 | 預估工時 | 驗收／測試方法 |
|---|---|---|---:|---|
| **P2-1** | **（Owner 2026-12-15 已免除／移交美術線）** PL-001 剩餘 112 檔不列入 Phase 01 替換任務 | Owner 2026-12-15 明確指示剩餘 112 檔已核可無須替換，且 CODEX 正並行負責「盤點遊戲美術與視覺風格」；Phase 01 嚴禁改動 `assets/production/` 或美術索引以避免與 CODEX 衝突（註：在美術線更新索引前，`assert-public-payload --release` 仍會依現行規則回報此 112 筆，報告維持如實記載） | 0h（不佔 Phase 01 工時） | 維持 `assets/production/` 零改動 diff |
| **P2-2** | **Open Beta 批次營運、招募分流與 D1/D7 留存監控** | 以不同 `utm_campaign` 區分社群來源，每日檢視崩潰／存檔錯誤／留存健康度 | 持續營運 | 控制台每日檢視＋每週快照匯出 |
| **P2-3** | **2027/01/31 七日留存與商業化評估報告** | 匯出 2027/01/09–01/23 批次完整 D1/D7 留存、核心循環轉換、模式使用率、`purchase_interest` 意願排行與玩家回饋彙整 | 4–6h | 產出最終評估簡報供 Owner 決定 Phase 02 商業化與正式上市路線 |

---

## 九、基線實測執行證據（2026-12-15，`origin/main @ 431ef7307`）

所有指令均在乾淨工作樹 `D:/Championship2026-worktrees/web-playtest-phase01-20261215` 實際執行，未修改任何產品程式碼：

| 指令 | 結束碼 | 耗時 | 實際結果摘要 | 備註 |
|---|---:|---:|---|---|
| `npm run validate:preload` | `0` | 8.6s | **PASS**：`483 startup modules` | 完全通過 |
| `npm run test:ci`（初次無 `safe.directory`） | `1` | 565.8s | `4,787 / 4,794` 通過、`7` 失敗（`629` portable 模組） | 7 項失敗全數為 D: exFAT `git dubious ownership` |
| 複驗上述 3 支 git 測試模組（帶 `GIT_CONFIG_COUNT=1 safe.directory=...`） | `0` | 40.2s | **PASS**：`22 / 22` 通過、`0` 失敗 | **合計 `test:ci` 4,794 / 4,794 全過** |
| `npm test` | `1` | 159.0s | `4,997 / 5,057` 通過、`58` 失敗、`2` 跳過 | 除上述 7 項 `safe.directory` 外，其餘均為 `localReference` 未追蹤本機美術審閱套件（依 `ci-test-scope.v1.json` 50 支模組） |
| `npm run build:playtest`（無 `--external-characters`） | `0` | 394.6s | **PASS**：`12,419` 檔，`buildId = 754d9c0e…` | 本機全角色內嵌版（`1,387.4 MB`） |
| `npm run validate:playtest`（無 `--external-characters`／無 `CI=true`） | `1` | 660.0s | **FAIL（依 PL-007 預期守門）**：`PAGES_SITE_OVER_LIMIT_WITHOUT_EXTERNAL_CHARACTERS`（`1387.4 MB > 1000.0 MB`） | `scripts/validate-github-pages.mjs:8,16` 刻意於本機擋下未抽離角色美術之超限包；可部署驗證須帶 `--external-characters`，本機全量驗證須帶 `--local-test` |
| `node scripts/assert-public-payload.mjs dist/github-playtest` | `0` | <5s | **PASS**：`PUBLIC_PAYLOAD_VALIDATED`（`12,419` 檔，`authorityIndexIncluded: false`） | 公開試玩邊界檢查通過 |
| `node scripts/assert-public-payload.mjs --release dist/github-playtest` | `1` | <5s | **`RELEASE_BLOCKED`**：`112` 視覺檔、`0` 音訊檔、`542,179 B`（4 目錄） | 較 12/08 的 495 檔明顯收斂，仍待清完方能過正式上架閘門 |
| `node tests/championship-first-session-browser.cjs` | `0` | 189.2s | **PASS**：`FIRST_SESSION_PASS`（`totalSeconds = 186.1`，`375×812` 觸控全程通過，領取 Bits +300 後切至「抓到拍檔 0/2」） | 無頭模擬通過，**不等同真人體驗已驗證** |
| `node tests/championship-tutorial-touch-browser.cjs` | `0` | 21.8s | **PASS**：`TUTORIAL_TOUCH_PASS`（3/3：`hunt-first-rope`, `raising-camera`, `raising-training-drop`） | 通過 |
| `node tests/championship-goal-chain-browser.cjs` | `0` | 21.9s | **PASS**：`GOAL_CHAIN_PASS`（`375×812`，Bits +300/+500、商店解鎖動畫、轉蛋鎖定提示） | 通過 |
| `node tests/championship-mode-cards-browser.cjs` | `0` | 153.0s | **PASS**：`MODE_CARDS_PASS`（7/7 模式圖解卡＋說明頁重播） | 通過 |
| `node tests/championship-first-hints-browser.cjs` | `1` | 75.0s | **FAIL**：`TALENT_POINT` 高亮框 `ring.top = 597.41` vs `key.top - 4 = 598.63`（偏差 `1.22px > 1.0px`）；`waste`/`illness` 通過，0 console/page errors | **已確認回歸，納入 P0-7 修復** |
| `npm run build:playtest -- --external-characters` | `0` | 793.5s | **PASS**：`6,986` 檔，`buildId = 01c6c3d1…`，抽離 `5,434` 角色檔（`616.2 MB`）至外部資源庫 `cyber-partner-runtime-assets` | 與線上檔案數完全一致 |
| `npm run validate:playtest -- --external-characters` | `0` | ~578s | **PASS**：`6,986` 檔、`771,221,140 B`（`735.49 MiB < 1,000 MB`）、`deployable: true` | **可部署之 GitHub Pages 試玩建置驗證通過** |

---

## 十、四象限狀態分類（嚴格區分）

### A. 已完成（Verified Done on `origin/main @ 431ef7307`）
- 線上公開站與 `origin/main` 完全同步（`431ef7307`、`buildId = 97690e90…`、`735.47 MiB`）。
- 4,794 項 portable CI 單元與契約測試全數通過（含 exFAT `safe.directory` 複驗）、`validate:preload` 483 啟動模組通過。
- 首場新手流程四批重整（選蛋→命名→自選蛋孵化→餵食訓練→引導狩獵實捕→征途 1-1→領取 Bits +300→目標鏈解鎖→7 模式圖解卡→普通狩獵自動預選最佳繩索），四支核心瀏覽器閘門（`first-session`, `tutorial-touch`, `goal-chain`, `mode-cards`）全數通過。
- 單一存檔權威（schema 5/6/7、64 KB 上限、Web Locks 多分頁鎖）、寫入前自動本機備份與毀損還原（PL-011）、設定頁 JSON 備份下載、iOS 失活續接檢查點。
- PL-001 音訊阻擋已歸零（54 → 0），視覺阻擋由 441 降至 112 檔。
- 未合併分支 `feat/analytics-p1/p2` 已備妥 Owner 核准計畫、GA4 `G-DCQSKV46SE`、五語 `privacy.html` 與核心事件／同意／傳送模組。

### B. 待修復與待開發（To Fix / Build）
- **P0-1**：明確化發布驗證指令與文件（統一以 `--external-characters` 驗證可部署封包、`--local-test` 驗證本機全量包）。
- **P0-2**：合入並升級 `analytics-p1/p2` 至最新 `main`，補齊 Phase 01 全 18 事件、`event_id` 去重、離線重試佇列、60s 心跳＋30 分鐘逾時工作階段估計、雙匯出（Supabase + GA4）與五語隱私文案修正。
- **P0-3**：新增 `supabase/migrations/002_playtest_telemetry_ops.sql`（匿名寫入 RPC、去重主鍵、回饋表、admin-only 10 大指標彙總 RPC）。
- **P0-4**：實作遊戲內匿名回饋彈窗（`feedback_submitted`）與非付費意願埋點（`purchase_interest`）。
- **P0-5**：建立營運控制台（10 大指標＋嚴格「尚無數據」空狀態＋版本對照）。
- **P0-6**：新增設定頁本機 JSON 備份檔匯入驗證與還原流程＋`save_success`/`save_error` 埋點。
- **P0-7**：修復 `first-hints` `TALENT_POINT` 高亮框 `1.22px` 偏移回歸。
- **P2-1**：替換 PL-001 剩餘 112 筆視覺素材並推進權利文件驗收。

### C. Owner 決策紀錄（2026-12-15 已核定 D1–D6）

> Owner 2026-12-15 決議：「**D1–D6 皆照建議核准，開始 P0 開發，但剩餘 112 檔不用替換都已通過，CODEX 也還在改任務是『盤點遊戲美術與視覺風格』**」。據此：D1（Supabase 第一方遙測＋GA4 雙匯出）、D3（以征途 1-1 首戰＋返場領獎為核心循環、保留 30 分自然進化節奏）、D4（匿名回饋＋非付費 `purchase_interest`）、D5（設定頁本機備份匯入＋`privacy.html` 升版 `2026-12-p01`）與 D6（於乾淨工作樹分支啟動 P0 開發，完成驗收報告後再二次核准合併與發布）皆已核定；D2 明確將剩餘 112 檔移出 Phase 01 替換範圍，嚴守 `assets/production/` 零改動以避讓 CODEX 並行美術盤點任務。

| 決策編號 | 決策主題 | 核定結果（2026-12-15） | 影響項目 |
|---|---|---|---|
| **D1** | **事件後端與營運控制台架構** | **建議（A）Supabase 第一方遙測（`002_playtest_telemetry_ops.sql`）＋保留既有 GA4（`G-DCQSKV46SE`）雙匯出**：由 Owner 依 3 分鐘指南建立免費 Supabase 專案並填入 `online-service.v1.json`，使營運控制台能即時呈現全部 10 大指標與匿名回饋。<br>替代（B）僅 GA4＋本機除錯 JSON：無法集中收集自由文字回饋，且無後端無法在瀏覽器控制台直接即時拉取全站 D1/D7 留存。 | P0-2, P0-3, P0-5 |
| **D2** | **PL-001 剩餘 112 檔與各波次權利界線** | **建議**：Alpha（12/19，10–20 人）與 Beta（12/26，50–100 人）維持既有 `OWNER_AUTHORIZED_PUBLIC_PLAYTEST` 邀請試玩範圍、**絕不投廣與不擴大公開宣傳**；請 Owner 拍板 **Open Beta（01/09）前是否必須清完剩餘 112 檔使 `--release` 通過**，以及對外宣傳圖文全面僅使用已確認原創素材。 | 01/09 Open Beta 閘門 |
| **D3** | **首場 15 分鐘「首次錦標賽」與「進化」定義** | **建議**：維持既有遊戲平衡（不提前破格縮短 30 分鐘自然進化，不重排已驗證的新手目標鏈），以「完成征途 1-1 首戰並返場領取首目標（Bits +300）」作為 `first_battle_complete` / `core_loop_complete`，將 `first_evolution` 作為 ~30 分鐘／跨場自然里程碑追蹤。若 Owner 希望前 15 分鐘就打傳統自動對戰／錦標賽，則需明確授權調整 `FIRST_STEP_GOALS` 順序。 | P0-2 事件定義與首場流程 |
| **D4** | **回饋入口與非付費 `purchase_interest` 埋點設計** | **建議**：核准在「設定頁」與「首次核心循環完成後（一次性非強迫提示）」提供匿名回饋框（1–5 分＋分類＋選填 300 字）；並在「牧場 +10 格擴建預覽」增設非交易型「有興趣／開放通知我」按鈕記錄 `purchase_interest`（不收費、不涉及金流）。 | P0-4 |
| **D5** | **本機備份檔匯入還原、隱私頁更新與社群連結** | **建議**：核准在設定頁補上「匯入備份檔」；確認 `privacy.html` 續用聯絡信箱 `nexuslink1321@gmail.com` 並更新至 `2026-12-p01` 涵蓋 Supabase 匿名遙測與 180 天保存期；決定 Alpha 前是否提供 Discord／社群網址填入 `socialLinksConfig.js`。 | P0-2, P0-6, P1-4 |
| **D6** | **P0 開發與後續發布授權** | 核准開始在本乾淨工作樹分支 `feat/web-playtest-phase01-20261215` 實作 P0-1～P0-7（實作完成後先提交完整本機＋瀏覽器＋實機驗收報告，**獲得二次核准後才合併 `main` 並部署至 GitHub Pages**）。 | 啟動 P0 開發 |

### D. 本環境不可驗證事項（Unverifiable Here — 絕不偽造為已通過）
1. **實體行動裝置體驗**：實體 iPhone（Safari + 加入主畫面 PWA）與實體 Android Chrome 的 15 分鐘首場流暢度、iOS WebKit GPU 紋理回收／Jetsam 穩定性、實體觸控鍵盤、真實 4G/5G 弱網冷載入、58 秒片頭公開串流與真實聽感。
2. **真人新玩家無指導完成率**：真實首次接觸玩家對狩獵套索／拉繩手感、第二次普通狩獵、目標切換與對戰規則的理解度（必須透過 12/19 Alpha 真人測試取得）。
3. **真實外部雲端／第三方連線**：Supabase 真實專案連線與 RLS 實測（目前 `online-service.v1.json` 為空，且本機 Shell 有外部 TLS 憑證限制）、GA4 DebugView 即時進件與 OAuth 綁定。
4. **法律與第三方商業權利認證**：`privacy.html` 尚未經法律專業人士審閱；`rightsDocumentVerified` 與 `commercialReleaseAccepted` 仍為 `false`。

---

## 十一、回滾方案（Rollback Plan）

若 Alpha／Beta／Open Beta 發布後發生 P0 事故（例如載入阻斷、存檔錯誤暴增、iOS 閃退或遙測異常）：

1. **即時遙測與雲端熔斷（不影響遊戲本體）**：
   - 將 `src/data/championship/analytics-service.v1.json` 的 `ga4MeasurementId` 清空為 `""`、或將 `src/data/championship/online-service.v1.json` 的 `supabaseUrl`／`supabaseAnonKey` 清空為 `""`（同步更新 `WEB_BUILD_INPUTS.v1.json` / `PUBLIC_RUNTIME_ALLOWLIST.v1.json` 雜湊）→ 遊戲自動退回 100% 離線模式，零外部請求，不觸碰玩家既有存檔。
2. **GitHub Pages 版本快速回滾（預估 5–10 分鐘）**：
   - 在新分支對異常合併提交執行 `git revert -m 1 <merge_sha>`（**絕不對 `main` 做 force-push 或 `git reset --hard`**），經 Owner 核准推回 `main`，由 `.github/workflows/github-pages.yml` 重新驗證雜湊並部署至上一已知穩定版本（目前已知穩定基準：`431ef7307`，`buildId = 97690e90…`）。
3. **玩家存檔安全保證**：
   - Phase 01 所有新增事件、同意紀錄與重試佇列一律獨立存放於 `championshipModernSave:analytics:v1`／`championshipModernSave:analyticsOutbox:v1`，**絕不修改主存檔 `championshipModernSave:v1` 之 schema（維持 5/6/7）**；因此版本回滾後，玩家在新版建立或遊玩過的存檔 100% 可被舊版正常讀取，無須清空進度。
4. **事故紀錄與事後檢查**：
   - 回滾後檢視控制台錯誤代碼分佈與玩家匯出之 `championship-runtime-diagnostics.json`，修復並補上對應回歸測試，待 Owner 重新核准後再推進下一波次。

---

## 十二、P0-1～P0-7 發布前驗收報告與實測證據（2026-12-16，已併入 `origin/main @ 0b31bdbc5`、完成正式 Supabase 交接與 `cyberpartnergame.com` 切換演練）

> **工作樹**：`D:/Championship2026-worktrees/web-playtest-phase01-20261215`｜分支：`feat/web-playtest-phase01-20261215`（已併入最新 `origin/main @ 0b31bdbc5`）｜**PR #487**
> **已取代 PR**：本分支已完整納入 **#410**、**#415** 與 **#418**，該三筆 PR 可安全關閉。
> **與 CODEX 美術盤點零衝突確認**：`git diff --name-only origin/main -- assets/production` 輸出為空（**0 檔修改**）。
> **發布狀態**：PR #487 **未合併 `main`、未設定 GitHub Pages Custom domain、未觸發部署**；待 Owner 完成實機手機 10 分鐘測試並再次核准後方可依交接順序合併與切換網域。

### 12.1 P0 交付物與 Supabase 交接完成清單

| 編號 | 狀態 | 實際交付檔案與關鍵能力 |
|---|---|---|
| **P0-1** | **已完成並驗收** | `README.md` 明確標註可部署建置／驗證必須使用 `--external-characters`（`< 1,000 MB`），本機全量驗證使用 `--local-test`；`scripts/lib/web-build-plan.mjs` 核准 `privacy.html` 與 `mailto:` 靜態連結。 |
| **P0-2** | **已完成並驗收** | 整併並升級 `analytics-p1/p2`（#410/#415/#418 文件與程式皆已完整納入）為 Phase 01 全 **18 項必要事件**＋`mode_enter`/`mode_exit`/`session_heartbeat`；支援 `event_id` UUID v4 去重、上限 100 筆／16 KiB／72h 本機離線重試佇列、指數退避、`keepalive` 離頁沖刷、60 秒前景心跳、30 分鐘無互動切分工作階段，以及 GA4（`G-DCQSKV46SE`）＋Supabase 第一方遙測雙匯出；`dev`/`automation` 永遠不送外網。 |
| **P0-3** | **已完成並於東京正式庫實測通過** | `supabase/migrations/002_playtest_telemetry_ops.sql` 已補上 3 行權限收回／授權（`revoke all on function public.prune_old_playtest_events(int) from public, anon, authenticated;`、`revoke all on function public.get_playtest_ops_dashboard(text, text, int) from public, anon;`、`grant execute ... to authenticated;`）與單元測試；`onlineServiceConfig.js` 已將遙測（`telemetryConfigured`/`telemetryUrl`/`telemetryAnonKey`）與帳號／好友／雲端存檔／PvP 房間／綁定禮（`accountFeaturesEnabled`，預設 `false`）徹底分離並補零網路請求測試；`online-service.v1.json` 已填入東京正式專案 `cyber-partner-tokyo`（`https://immgqhbceaibqiwkzynq.supabase.co`）與公開 publishable key，且 `accountFeaturesEnabled: false`。 |
| **P0-4** | **已完成並驗收** | `src/championship/app/playtestFeedbackDialog.js`（零 PII 匿名回饋彈窗：1–5 星、5 分類、選填 300 字、60 秒防連點冷卻，入口位於「設定 → 資料與帳號」）；`src/championship/app/ranchExpansionPreview.js`（牧場與設施編輯的南側 +10 格擴建預覽內新增非交易型 `purchase_interest` 意願按鈕，不收費且保留原本停用的「尚未開放」按鈕與 4 點規格）。 |
| **P0-5** | **已完成並驗收** | Owner 專用唯讀控制台 `ops-console.html`、`tools/ops-console/opsMetrics.js`、`tools/ops-console/opsConsoleApp.js`（**明確排除於公開試玩封包之外**，經實測 `dist/github-playtest` 與 `dist/github-playtest-neutral` 均無此頁；啟動時自動帶入公開 URL／Publishable Key，Owner 僅需輸入管理員 Email 與密碼）。無資料時所有欄位嚴格顯示 **「尚無數據」**，絕無假數字。 |
| **P0-6** | **已完成並驗收** | `src/championship/app/downloadSaveBackup.js`（`readSaveBackupText`，64 KiB 預算守門）、`championshipStandaloneApp.js`（唯讀 `validateExternalSaveText`）、`ChampionshipPersistentSavePort.js`（標題頁匯入亦完整旋轉舊存檔至 `backup:v1`）、`settingsPanel.js` 與 `main.js`（支援標題頁與遊戲內匯入 `.json`，強制經格式驗證、二次危險確認、Web Locks 鎖保護與重載，並觸發 `save_success`/`save_error`）。 |
| **P0-7** | **已完成並驗收** | `src/championship/app/ui/firstHint.js` 將追焦間隔 `FOLLOW_MS` 由 250ms 收緊為 100ms 並補上 `animationend`/`transitionend` 監聽（於 `end()` 釋放），徹底修復 `TALENT_POINT` 高亮框 1.22px 偏移回歸。 |
| **新網域切換與雙網址過渡 (`cyberpartnergame.com`)** | **已完成並通過跨站演練** | `src/data/championship/public-playtest.r1.json` 切換為 `origin: "https://cyberpartnergame.com"`、`basePath: "/"`、`assetOrigin: "https://orochi771127.github.io"` 與 `legacyOrigins: [{ origin: "https://orochi771127.github.io", basePath: "/championship-2026/" }]`；修正 `scripts/project-public-ui-runtime.mjs` 完整保留 `assetOrigin` 與 `legacyOrigins` 並補單元測試；`characterAssetDelivery.js`、`originalRuntimeLocation.js`、`battleEffectArt.js` 過渡期同時認得新舊兩網址，分享卡與邀請文字僅顯示 `https://cyberpartnergame.com/`；於 `titleParade.js`、`loadingWalker.js`、`dataArenaScreen.js`、`worldMapSession.js` 補齊跨站 `crossOrigin = "anonymous"`；盤點 75 支舊網址測試檔並統一改讀 `tests/lib/publicPlaytestUrl.{mjs,cjs}`（保留反例、圖庫網址與歷史紀錄）。新增並通過跨站演練 `tests/championship-custom-domain-drill-browser.cjs`（含舊網址匯出 → 新網址匯入存檔實測）。 |

### 12.2 最終實測驗證矩陣（併入 `0b31bdbc5` 並完成 `cyberpartnergame.com` 改造後全量重跑）

| 驗收指令／項目 | 結束碼 | 耗時 | 實際輸出摘要 |
|---|---:|---:|---|
| `node scripts/check-locale-coverage.mjs` | `0` | 16.7s | 五語（`zh-Hant`/`en`/`ja`/`th`/`vi`）全數 `missing: 0`、`uiCopyMissing: 0`、`catalogGaps: 0` |
| `npm run validate:preload` | `0` | 10.7s | **PASS**：`module preload check ok: 492 startup modules` |
| `npm run test:ci`（帶 exFAT `safe.directory`） | `0` | 458.2s | **PASS**：**`4,854 / 4,854` 通過、`0` 失敗、`0` 跳過**（涵蓋 631 支 portable 模組、雙網址過渡、`projectPublicPlaytestRuntime` `assetOrigin` 測試、帳號零請求隔離與 002 權限測試） |
| `node tests/championship-custom-domain-drill-browser.cjs` | `0` | 292.0s | **PASS**：**`CUSTOM_DOMAIN_DRILL_PASS`**（11/11 檢查全過；實測建置包掛載於 `https://cyberpartnergame.com/`＋跨站角色圖庫 `https://orochi771127.github.io/cyber-partner-runtime-assets/v/63776034…/`，跨站命中 **185 筆**、過渡舊網址命中 **17 筆**；走完標題、8 顆選蛋、牧場、圖鑑 21/117、一般戰鬥、RELAY 12 actor bundles 0 fault、世界地圖、狩獵、分享卡橫直向預覽與 `3,438,669 B` PNG 實載下載、舊網址匯出 → 新網址匯入存檔完整還原；**0 CORS / 0 tainted canvas / 0 `SecurityError` / 0 console error / 0 404**） |
| `node tests/championship-playtest-phase01-browser.cjs` | `0` | 21.0s | **PASS**：`PLAYTEST_PHASE01_BROWSER_PASS`（375×812 手機直屏實測隱私頁、控制台空狀態、同意框、匿名回饋、備份還原與事件匯入控制台） |
| `node tests/championship-tutorial-touch-browser.cjs` | `0` | 23.5s | **PASS**：`TUTORIAL_TOUCH_PASS`（3/3 觸控關卡通過） |
| `node tests/championship-goal-chain-browser.cjs` | `0` | 20.9s | **PASS**：`GOAL_CHAIN_PASS`（375×812 獎勵與商店解鎖動畫通過） |
| `node tests/championship-first-hints-browser.cjs` | `0` | 84.1s | **PASS**：`FIRST_HINTS_PASS`（5/5 提示通過，含 P0-7 `TALENT_POINT` 回歸修復） |
| `node tests/championship-first-session-browser.cjs` | `0` | 208.5s | **PASS**：`FIRST_SESSION_PASS`（375×812 新局全程通過） |
| `npm run build:playtest -- --external-characters` | `0` | ~20m | **PASS**：`7,049` 檔（含 `privacy.html`、不含 `ops-console.html`）、`buildId = 7cfee756…` |
| `npm run validate:playtest -- --external-characters` | `0` | ~25m | **PASS**：`7,049` 檔、`771,927,786 B`（`736.17 MiB < 1,000 MB`）、`deployable: true` |
| `node scripts/assert-public-payload.mjs dist/github-playtest` | `0` | 183.4s | **PASS**：`PUBLIC_PAYLOAD_VALIDATED`（`authorityIndexIncluded: false`） |
| `node scripts/public-identity/build-neutral-pages.mjs` | `0` | ~4m | **PASS**：`NEUTRAL_CANDIDATE_PASSED`（`7,049` 檔、`buildId = 5af94414…`、含 `privacy.html`、不含 `ops-console.html`、0 商標字串外洩） |
| 東京正式 Supabase 實寫與去重實測（嚴格標記 `traffic_class: "internal"`） | `200` / `401` | <3s | `ingest_playtest_events` 首送 `200 {"ok":true,"skipped":0,"inserted":1}`（`event_id: aade8900-3dcb-435e-ad5c-11d5af6fc0ec`）、同 ID 重送 `200 {"ok":true,"skipped":1,"inserted":0}`（去重生效）；`submit_playtest_feedback` 送出 `200`（`event_id: c0dc7b99-0d37-4885-9262-71be1ab7808a`）；匿名 `GET playtest_events`、`POST prune_old_playtest_events`、`POST get_playtest_ops_dashboard` 全數 `401` 拒絕 |

### 12.3 尚未驗證（待 Owner / 真機完成，絕不宣稱已驗）

1. **Owner 登入營運控制台 `ops-console.html`**：請 Owner 以自己建立的管理員帳號密碼登入（切至 `traffic_class = internal` 即可看到上述 1 筆實測事件與 1 則實測回饋；`public_player` 維持「尚無數據」零汙染）。
2. **實體手機裝置 10 分鐘實測（iPhone Safari／PWA + Android Chrome）**：無頭 Chromium 無法替代實體 iOS WebKit GPU 紋理回收、Jetsam 殺頁續接、4G/5G 冷載入體感與真實觸控鍵盤；須於合併 `main` 前由 Owner 實測通過。
3. **真人新玩家無口頭指導首場體感**：須由 2026/12/19 Alpha（10–20 人）真人實測驗證狩獵套索／拉繩手感與目標銜接，再依控制台真實漏斗數據決定 P1 調整。
4. **GA4 DebugView 即時入站檢核**：合併部署至公開站後以 `?analytics=internal&analyticsDebug=1` 實測 GA4 DebugView 進件。
5. **帳號／好友／雲端存檔／PvP 房間／Realtime**：目前 `accountFeaturesEnabled: false` 明確維持離線模擬不啟用，留待 Alpha 後另行實測開通。
6. **法律審閱**：`privacy.html`（`2026-12-p01`）已完整對齊現有蒐集範圍，但仍未經外部法律顧問審校。

---

## 十三、iPhone / Android 10 分鐘實機驗收清單（合併上線前必做）

> **重要技術提醒**：因 `originalRuntimeLocation.js` 嚴格只允許 `localhost`／`127.0.0.1`、`https://cyberpartnergame.com/` 與 `https://orochi771127.github.io/championship-2026/` 載入原創／已審核美術，**請勿直接用區網 IP（如 `http://192.168.x.x:8732`）或第三方臨時隧道網址測試**，否則保護閘門會擋住美術載入。
> - **Android 實機（合併前即測）**：電腦在工作樹執行 `npm run serve`（`127.0.0.1:8732`），USB 接上 Android 後用 `adb reverse tcp:8732 tcp:8732`（或 Chrome `chrome://inspect/#devices` → Port forwarding `8732 -> localhost:8732`），手機 Chrome 直接開 `http://localhost:8732/championship.html?analyticsDebug=1&friends=0`。
> - **iPhone 實機**：(A) 合併前可用 SSH 本機埠轉發（Termius／iSH 將電腦 `8732` 轉至 iPhone `127.0.0.1:8732`）讓 Safari 開 `http://localhost:8732/championship.html?analyticsDebug=1&friends=0`；或 (B) Android 過關後先合併 PR #487 部署至舊網址（**先不設 Custom domain**），用 iPhone Safari 開 `https://orochi771127.github.io/championship-2026/?analytics=internal` 實測（同時驗證真實 HTTPS 與正式 Supabase `internal` 入庫），iPhone 也過關後再設定 GitHub Pages Custom domain 為 `cyberpartnergame.com`。
> - **每台 ≤ 10 分鐘**；任一阻斷項未過不得開放對外招募。

| 時間 | 測試階段 | 操作步驟 | 通過標準（iPhone Safari & Android Chrome） |
|---:|---|---|---|
| **0:00–1:30** | **1. 冷載入與同意隱私** | 無痕／清快取開啟遊戲 → 點擊「進入遊戲」 | 標題與按鈕無裁切；若帶 `?analyticsDebug=1` 或正式站，同意框清楚顯示且點「隱私權政策」可開 `privacy.html`；點「同意」或「不要」皆不卡住 |
| **1:30–3:30** | **2. 開場命名與 8 選 1 選蛋** | 跳過／閱讀序章 → 輸入馴獸師名（觸控鍵盤彈出與收合）→ 任選 1 顆培育蛋 → 命名進入牧場 | 虛擬鍵盤不遮擋確認鍵；進入牧場無黑屏／白屏，冷載入秒數可接受 |
| **3:30–6:00** | **3. 首場引導：孵化・照護・狩獵捕捉** | 點蛋孵化 → 餵食 1 次 → 拖曳拍檔至訓練籠 → 進引導狩獵畫圈套索＋拉繩＋切手回收 → 返回牧場 | 拖曳與畫圈觸控跟手、無畫面凍結或 Safari 崩潰重整（Jetsam） |
| **6:00–7:30** | **4. 首次對戰與核心循環領獎** | 點擊目標列「征途 1-1 前往」→ 翻過 3 張圖解卡 → 完成首場對戰 → 回牧場點「領取（Bits +300）」 | 對戰順暢無卡死，領獎後目標列自動切至「抓到拍檔 0/2」，且牧場南側鎖定區點「查看擴充」→ 點「開放時通知我」可成功記錄且無扣款 |
| **7:30–9:00** | **5. 存檔備份・清快取還原・切背景續接** | 設定 → 資料與帳號 → 下載備份（`.json`）→ 切至其他 App／鎖屏 15 秒再回遊戲 → 驗證不丟進度；另測「匯入本機備份檔（JSON）」選取剛下載之檔案確認還原 | 切背景回前景無掉檔；匯入合法 `.json` 經確認後正常重載並顯示「繼續遊戲」；匯入錯誤檔安全拒絕不毀檔 |
| **9:00–10:00** | **6. 匿名回饋與診斷匯出** | 設定 → 資料與帳號 → 點「填寫匿名試玩回饋」選星等與分類送出；確認「資料分析」開關可切換關閉／重設 ID；無錯誤時不需下載診斷檔 | 回饋彈窗排版無溢出、送出顯示感謝；關閉分析後分析 ID 立即隱藏；全程無強制登入、無假付費 |
