# 玩家行為分析基礎建設：盤點與規劃（第一階段）

> **2026-12-15 整併說明**：本文件與後續 P1（PR #415）／P2（PR #418）已由 Owner 2026-12-15 核准整併並擴充至 [WEB_PLAYTEST_PHASE01.md](WEB_PLAYTEST_PHASE01.md)（18 項必要營運事件、GA4＋Supabase 第一方雙匯出、去重與離線重試佇列、60s 心跳與 30 分鐘逾時工作階段估計、匿名回饋、非付費意願與 Owner 營運控制台）；保留本歷史文件與附件供後續 P3+ 行銷報表規格沿用。
> 狀態：`SUPERSEDED_BY_WEB_PLAYTEST_PHASE01`（原 `APPROVED_FOR_P1`，2026-12-10 核准紀錄完整保留如下）。Owner 2026-12-10 核准本計畫（「可以呀」），並把 D2～D12 交由 Claude 評估決定（「幫我評估然後幫我決定」）；決定結果見 §10。**每一階段發布到正式站仍需 Owner 另行同意。**本批只新增規劃文件，沒有修改任何正式版程式碼、測試、合約或發布清單，也沒有部署。
> 盤點基準：`origin/main` `4fed1909c`（2026-12-10 06:31 +0800，PR #409）。文中的 `檔案:行號` 都以此提交為準，實作前必須重讀。
> 附件：[事件字典](player-analytics-20261210/EVENT_DICTIONARY.v1.json)｜[驗收測試](player-analytics-20261210/ACCEPTANCE_TESTS_ZH_TW.md)｜[AI 行銷代理人報告格式](player-analytics-20261210/MARKETING_AGENT_REPORT_FORMAT_ZH_TW.md)（[JSON schema](player-analytics-20261210/MARKETING_AGENT_REPORT.v1.schema.json)）

## 0. 結論摘要

1. **目前完全沒有分析能力。** 沒有 GA4、Meta Pixel、UTM 解析、分析用匿名 ID、Session ID、執行期版本識別，也沒有隱私權政策或同意機制。唯一的事件紀錄是本機診斷環（最多 32 筆、只存本機、只能手動下載）。
2. **遊戲本身已有足夠的觀察點。** 畫面切換（`subscribeScreen`）、養成狀態（`subscribeRaising` + 生命週期訊息）、夥伴生活事件、商店、存檔狀態、診斷紀錄器都能「只讀不改」地接上；孵化、捕獲提交、戰鬥結算、狩獵開始等少數點需要加一行唯讀觀察呼叫。
3. **既有閘門會擋住任何外部追蹤碼，這是好事。** 遷移防火牆禁止 `src/` 出現 `https://` 字面值、禁止新的 `src/championship/` 資料夾、限制 `.setItem(` 只能在存檔埠；儲存防火牆測試會因新 localStorage 鍵失敗。實作時要以 Owner 核准的「精確例外」更新這些閘門，不用拼字串繞過。
4. **設定頁目前對玩家承諾「這台裝置的資料不會上傳」**（`settings/settingsPanel.js:441`，五語）。接上分析前必須改寫這段文案並上線隱私權政策，否則就是對玩家說謊。
5. **建議架構：全部免費。** GA4（免費）＋ gtag.js 在玩家「同意後」才延遲載入；Meta Pixel 只在另一個「廣告成效」同意後才載入；Conversions API 的權杖只放在 Cloudflare Workers 免費方案的伺服器端密鑰，前端永遠不含任何秘密。
6. **開發、QA 自動操作、真人資料分流**：本機與桌面版永不連網送資料；`navigator.webdriver`（Playwright 會設）與測試注入的全域旗標一律不送；QA 網址旗標與 Owner 裝置標記為 `internal` 並由 GA4 內部流量篩選器排除；朋友試玩分開標記。
7. **付費廣告（Meta）要等權利驗收。** `public-playtest.r1.json` 的 `rightsDocumentVerified` 與 `commercialReleaseAccepted` 都是 `false`，PL-001 的 441 張視覺素材替換也還沒完成。GA4 量測可以先做；Pixel／CAPI 與投放排在最後一階，需 Owner 另行核准。

## 1. 盤點範圍與方法

- 在 C: 建立只含程式碼與文件的稀疏工作複本（`R:` 與 `D:` 已滿），分支 `docs/analytics-inventory-20261210`，基於最新 `origin/main`。沒有動到 `R:\Projects\Championship2026\championship-2026` 的工作樹。
- 讀過：`README.md`、`docs/CURRENT_PRODUCT_STATUS.md`、`.agents/PROJECT_STATE.md`、`docs/planning/ACCOUNT_CLOUD_SAVE_PLAN_2026-09-29_ZH_TW.md`、`docs/legal/`、`.github/workflows/`，以及存檔、路由、教學、養成、狩獵、戰鬥、競技場、世界地圖、故事、商店／轉蛋、診斷、線上層與建置腳本的原始碼。
- 四個唯讀探索代理分頭盤點，關鍵結論（防火牆規則、隱私文案、掛鉤行號、教學邀請範圍、QA 解鎖旗標）都由主執行者以原始碼逐行核對。
- 正式站狀態以 GitHub Actions 與線上 `pages-build.json` 為準（§2.1）。

## 2. 現況盤點

### 2.1 最新成功部署

| 項目 | 值 |
|---|---|
| Pages 工作流程 | run `48421118991`，2026-12-09 22:31 UTC，**success** |
| 部署提交 | `4fed1909c`（PR #409「Restore the December 10 00:12 Taipei deployed version」，樹與 #403 `0e29a120b` 相同） |
| 線上 `pages-build.json` | `commit` = `4fed1909c…`、`buildId` = `8828fe4e…`、`target` = `GITHUB_PAGES_OWNER_PLAYTEST`、模組閉包 212 |
| 正式站 | `https://orochi771127.github.io/championship-2026/` |
| 工作流程密鑰 | 15 支 workflow 都沒有引用 `secrets.*` |

### 2.2 追蹤能力檢查表

| 能力 | 現況 | 證據 |
|---|---|---|
| Google Analytics 4 | **無** | `src/`、`championship.html`、`scripts/`、`.github/`、`supabase/` 搜尋 `gtag`／`googletagmanager`／`dataLayer`／`measurement_id` 皆 0 筆 |
| Meta Pixel／Conversions API | **無** | 搜尋 `fbq(`／`connect.facebook.net`／`FB.init` 皆 0 筆；Facebook 只出現在 Supabase OAuth 綁定設定（未啟用） |
| UTM 行銷來源 | **無** | 搜尋 `utm_` 0 筆；也沒有讀取 `document.referrer` 作歸因 |
| 匿名玩家識別 | **有，但不適合分析** | `guestId`（`guest-<16 hex>`，`futureSystemsPort.js:28-50`）會衍生出給別人看的馴獸師代碼，且混入玩家輸入的名字（`futureSystemsPort.js:77-83`）；`saveId`（`championshipStandaloneSave.js:129-138`）每次新遊戲會換 |
| Session ID | **無** | 存檔裡的 `sessionId` 是常數 `"championship-modern-home"`（`championshipStandaloneApp.js:211`）；診斷環有每頁 8 位亂數 document id，只存本機 |
| 首玩日期（留存 cohort 用） | **無** | 存檔只有最後寫入的 `updatedAt`；`guestIdentity.createdAt` 對 10-28 前的舊存檔可能晚發 |
| 遊玩時間 | **無** | 馴獸師資料的「遊玩時間」欄位未接線（`tamerInfoScreen.js:90` `source:null`） |
| 執行期版本識別 | **部分** | 執行中的頁面不讀 `pages-build.json`；只有診斷用的 `main-[hash].js` 檔名（`main.js:778`），可直接當 `app_build` |
| 事件追蹤 | **只有本機診斷環** | `runtimeRecoveryDiagnostics.js`，17 種型別，最多 32 筆／8 KB，不上傳；`STORY`、`CLOUD_RESTORE`、`BIND_REWARD` 被型別白名單丟掉 |
| 同意／Cookie 橫幅、隱私權政策、年齡提示 | **無** | `docs/legal/` 只有權利登錄；`src/` 與任何 HTML 都沒有 |
| 真實金流 | **無** | 鑽石是「測試鑽」，只能遊玩取得；`stripe`／`payment`／`checkout`／`IAP` 只出現在「不收費」的註解 |
| 聊天 | **無** | 沒有任何玩家文字傳給其他玩家的功能 |

### 2.3 存檔系統（資料最小化要避開的地方）

- 主存檔 `championshipModernSave:v1`，唯一寫入者是 `ChampionshipPersistentSavePort.js`（寫入於 :393），schema 5～7，以 Web Locks 保證單分頁（:434-445），換頁與隱藏時自動存（`main.js:4922-4934`）。
- 目前的 localStorage 鍵：`championshipModernSave:v1`、`:backup:v1`、`:preferences:v1`、`:runtimeDiagnostics:v1`、`:friendsPlaytest:v1`、`:dataArena:v1`、`:guestIdentity:v1`、`:onlineSession:v1`（雲端未設定時不會出現）、`championshipSessionCheckpoint:v1`，另有 `championship:evolutionPins:v1`（見 §2.13）。
- 存檔內含玩家自由輸入文字：馴獸師名字（1～5 字，`progression.nativeOpening.trainerName`）與夥伴暱稱（最長 64 字，`creature.displayName`）。**兩者都列入禁止傳送清單。**
- 既有規劃已寫明：新增 localStorage 鍵「需要 Owner 同意並同步更新 firewall 測試；不能偷偷新增」（`ACCOUNT_CLOUD_SAVE_PLAN_2026-09-29_ZH_TW.md:81`）。本計畫照此列為決策 D3。

### 2.4 路由與畫面

- 畫面堆疊 `championshipScreenStack.js`：17 個 id（`RAISING_HOME`、`SHOP`、`DATABASE`、`MEDALS`、`CAGE_EDIT`、`PARTNER_LIST`、`SCHEDULE`、`HELP`、`TAMER_INFO`、`GATE_SELECT`、`HUNT_LOADOUT`、`HUNT_FIELD`、`HUNT_RESULT`、`BATTLE_SELECT`、`CHAMPIONSHIP`、`BATTLE_FIELD`、`BATTLE_RESULT`）。
- 觀察點：`app.subscribeScreen(listener)`（`championshipStandaloneApp.js:4104`）。它每個狩獵／戰鬥畫格都會通知，**不去重**，分析橋必須比對前一個 id。畫面真正掛載在 `main.js mountCurrentScreen()`（2977），並於 3154 設定 `#cm-root[data-active-screen]`。
- 沒有堆疊 id 的「覆蓋層」：Data Arena（`main.js:4666`）、征途（2049／2167）、世界地圖（4607）、故事／VN（3747／3852）、設定（889）、轉蛋（商店內分頁，`vs4Screens.js:491`）、標題畫面（`#cm-title`）。事件字典以 `V_*` 虛擬畫面補上。

### 2.5 新手教學

- 流程：標題 → 新遊戲（覆寫確認）→ 片頭信件、命名、選蛋（8 顆，`openingEggChoices.js`）→ `startNewGame`（`main.js:4476`）→ `app.offerInteractiveTutorial()`（`championshipStandaloneApp.js:3664`）。
- **公開站也會邀請教學**：`shouldOfferInteractiveTutorial` 對本機與核准的公開網址都成立（`interactiveTutorialPreview.js:31-34`）。
- 所有進度都經 `commitTutorialOpening`（2688）寫進存檔 `nativeOpening.checkpoint.stage`；開始＝`chooseInteractiveTutorial(true)`（3679），略過＝`chooseInteractiveTutorial(false)` 或 `exitInteractiveTutorial`（3701），兩者都存成 `declined`；完成＝`completed`（`acknowledgeInteractiveTutorial` 3718）。
- 約 90 個步驟分成 10 課（`TUTORIAL_GUIDE_LESSONS`，`interactiveTutorialPreview.js:37`）。事件只在「進入新的一課」時送，避免洗量。
- 按鈕文字是「跳過教學」與「結束教學」（不是「略過教學」）。

### 2.6 養成：孵化、照護、換日、進化

- 孵化沒有事件發射器，唯一訊號是 `advanceNativeRaising` 裡的 `result.hatched`（`championshipStandaloneApp.js:1255`）。
- 照護行為散在多個 app 方法（`placeRaisingFood` 3390、`cleanRaisingFood` 3366、`treatRaisingResident` 3338…），沒有單一指令匯流排；只有 `END_DAY` 走 `dispatch`。換日確認是 `confirmRaisingDayEnd`（3194）。
- 進化結果放在 `raisingLifecycleMessage`（`EVOLVED`／`REBORN`／`DISAPPEARED`），經 `getRaisingLifecycleFrame()`（3165）讀取；畫面端已用 `kind:instanceId:target` 去重（`raisingHomeP1RView.js:934-970`），分析橋照同一方式去重即可，不必改遊戲碼。
- 覺醒／超越經 `main.js` 的 `onAwakening`（3070-3078）。

### 2.7 狩獵

- 入場：`beginHunt`（6888），入場費在 7005-7008 扣款；錯誤碼包含 `HUNT_ENTRY_WALLET_CHANGED` 等。
- 載入：`createHuntFieldView`（`vs2Screens.js`，停滯 30 秒、最長 240 秒），逾時理由 `STALLED`／`TOO_LONG`（`onExpire` 1061）。舊文件提到的 `loadTimeoutMs` 已不存在於現行程式。
- 捕獲成功：野生個體進入 `ON_CARD`（`nativeWildActor.js:258`），UI 端以 `seenCaptures` 去重（`vs2Screens.js:1207`）。**沒有單一「捕獲失敗」事件**，只有斷繩、逃脫、太重等提示，計畫改為在狩獵結束時彙總次數。
- 結束：`exitHunt`（7045）沒有理由參數，**手動離開與時間到無法區分**；要在 `checkHuntDeadline`（7036）標記。提交：`confirmHuntResult`（7129）。

### 2.8 戰鬥、競技場與各模式

- 原生戰鬥（自由、練習、密碼、通訊、頭銜賽、冠軍賽、塔、切磋、地城、波次、故事、教學）共用 `enterPreparedBattle`（`main.js:1821`）與 `app.finishMatch`（`main.js:2594` → app 6715）；結果 `getSettlementResult`（`battleRuntime.js:760-783`）含勝負判定、結束理由、`contractStats.seconds`、倒下數。戰鬥是即時畫格，**沒有回合數**；判定 `LEVEL` 不等於平手（`battleOutcome.js:96`）。
- 中途離開：「離開對戰」確認後走 `exitBattle`（6776）→ `abandonBattleAttempt`，狀態 `ABANDONED`。
- Data Arena（TOURNAMENT／HARBOR／RELAY／SURVIVAL；征途關卡以 RELAY 開啟）：`showResult`（`dataArenaScreen.js:3326`）；中途關閉（3442）**不產生結果**，需由分析橋補 `abandon`。
- 世界地圖：每個 `tripId` 只結算一次，`onTripEnd`（`main.js:4651`），結果 `EXTRACTED`／`DEFEATED`／`ABANDONED`。
- 故事：`playStoryChapter`／`playVnChapter` 已呼叫診斷 `STORY` 紀錄（3762 等），但被診斷型別白名單丟掉。
- 線上房間 PvP 目前只有本機模擬（Supabase 設定為空），不列入第一輪事件。

### 2.9 既有事件紀錄機制

本機診斷環（`runtimeRecoveryDiagnostics.js`）是唯一的「事件管線」：已監聽 `error`、`unhandledrejection`、WebGL 失去／恢復、頁面顯示／隱藏，並由 `main.js` 寫入 `LOAD`、`LOAD_FAILED`、`ASSET_FAILED`、`SCREEN` 等；清洗器明訂「不保留原始訊息、URL 查詢、堆疊、名字或應用程式狀態」。分析計畫**沿用這個紀錄器當錯誤來源**（包一層轉送允許的代碼），但**不上傳診斷環本身**。

### 2.10 環境判別與 QA 自動化

- 已有：`isOriginalLoopbackLocation`／`isApprovedOriginalPublicLocation`／`isDesktopOfflineLocation`（`presentation/originalRuntimeLocation.js`）、朋友試玩策略（`friendsPlaytestPolicy.js:18-27`）。
- **沒有任何自動化偵測**（`navigator.webdriver` 等搜尋 0 筆）。約 30 支瀏覽器閘門以 Playwright 攔截請求、用「正式網址」載入建置，所以「是不是正式網址」分不出測試與真人。
- 不受主機限制的 QA 旗標仍可在公開站使用，例如 `?qa=unlock`（直接給滿 Bits／階級／徽章，`qaUnlock.js:45`、`main.js:3196-3199`）、`?arenaQa=1`、`?arenaSeed=`、`?worldSoak=1`、`?clock=native`、`?presentation=developer`。分析必須把帶這些旗標的裝置標成 `internal`。
- 瀏覽器閘門會中止並判定失敗任何非建置請求（例如 `championship-friends-playtest-browser.cjs:262` 的 `NON_BUILD_REQUEST_BLOCKED`）。所以「自動化環境絕不載入 gtag」同時也是讓既有閘門維持綠燈的必要條件。

### 2.11 會擋住分析程式的既有閘門

| 閘門 | 規則 | 對分析的影響 |
|---|---|---|
| 遷移防火牆 `tests/championship-migration-firewall-cases.mjs:42` | `src/**` 與 `championship.html` 不得有 `https?://` 字面值，只有列名的精確例外 | gtag／Pixel／Relay 網址需要新增列名例外 |
| 同檔 :149-154 | `src/championship/` 子資料夾必須完全等於 21 個既有名稱 | 不新增 `analytics/` 資料夾，模組放進 `online/` |
| 同檔 :299-306 | `.setItem(` 只能出現在 `ChampionshipPersistentSavePort.js` | 同意紀錄要在存檔埠新增一個子埠 |
| 儲存防火牆 `tests/championship-evolution-streaming-browser.cjs:303-309` | 開系統選單後不得出現新 localStorage 鍵 | 新鍵只在玩家「做出選擇」時寫入；閘門要明確加入核准鍵 |
| 公開建置 `WEB_BUILD_INPUTS.v1.json`、`PUBLIC_RUNTIME_ALLOWLIST.v1.json` | 每個發布檔案都要列名並鎖 SHA-256；JSON 每個欄位都要列入 `jsonFields` | 新模組與 `analytics-service.v1.json` 要逐一列入 |
| 紅線（`AGENTS.md`） | 不得野生 `setTimeout`／`setInterval`／`requestAnimationFrame`；`#cm-title` 零差異 | 計時只用轉場時的 `performance.now()` 差值；同意視窗不放在標題畫面樣式上 |

### 2.12 隱私現況與會被推翻的介面承諾

- `settings/settingsPanel.js:441`：「尚未提供帳號登入與雲端同步，這台裝置的資料不會上傳。」（英文 `uiText.en.js:1946`「Nothing on this device is uploaded.」）
- `text/uiText.js:341` `DIAGNOSTIC_HINT`：診斷日誌「也不會自動上傳」。分析上線後，診斷環本身仍不上傳，這句保留，但要補一句說明「若你同意分析，錯誤代碼會以匿名統計傳送」。
- `docs/SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md:101` 已提到 Meta 開發者應用程式需要隱私權政策網址；總製作計畫要求公開發布前完成 IP 與隱私審查。

### 2.13 順帶發現（本批不修，只回報）

1. `partnerEvolutionCompass.js:183` 以 `storage.setItem?.(` 直接寫 `championship:evolutionPins:v1`，繞過存檔埠；防火牆的正規式 `/\.setItem\s*\(/` 抓不到 `?.(`。
2. 診斷環的型別白名單會靜默丟棄 `STORY`、`CLOUD_RESTORE`、`BIND_REWARD`、`BIND_REWARD_RECOVERED`。
3. `?qa=unlock` 在公開站也能用，會直接改變玩家存檔的資源。
4. Supabase 工作階段權杖放在 localStorage（`championshipModernSave:onlineSession:v1`），與雲端存檔規劃「不放 localStorage」不一致（目前雲端未設定，不會出現）。
5. `docs/qa/FULL_QA_SAVE_ZH_TW.md` 仍給公開網址，但 `full-qa-save.html` 早已不在公開建置中。

## 3. 設計原則

1. **事件只對應真實遊戲行為。** 每個事件在[事件字典](player-analytics-20261210/EVENT_DICTIONARY.v1.json)都註明觸發的程式位置；沒有掛鉤的指標一律標 `NOT_COLLECTED`，不估算、不補數。
2. **先同意、後載入。** 玩家同意前不載入任何第三方腳本、不寫 Cookie、不發任何分析請求（不使用 GA4「進階同意模式」的無 Cookie 偵測請求）。
3. **兩種同意分開。** 「遊戲改善分析」（GA4）與「廣告成效衡量」（Meta）各自開關，預設都關閉。
4. **資料最小化。** 參數只允許列舉值、整數、布林或遊戲內容 ID；禁止任何自由文字、URL 查詢、存檔內容、原始錯誤訊息。
5. **不影響遊戲。** 分析橋只讀觀察點，不改遊戲狀態、時序、RNG、存檔；沒有計時器；第三方腳本在閒置時才載入。
6. **前端零秘密。** GA4 評估 ID、Pixel ID 屬公開識別碼；GA4 Measurement Protocol `api_secret` 與 Meta CAPI 存取權杖只能放在伺服器端密鑰。
7. **沿用既有系統。** 依 `AGENTS.md`，不建立第二套存檔、路由、全域狀態或 ticker；分析模組放在既有 `online/` 家族、同意紀錄走既有存檔埠。

## 4. 資料流架構

```mermaid
flowchart LR
  subgraph Game["遊戲（既有，不改邏輯）"]
    S1["subscribeScreen<br/>畫面切換"]
    S2["subscribeRaising<br/>教學／進化"]
    S3["診斷紀錄器 record()<br/>載入錯誤／例外"]
    S4["唯讀里程碑觀察<br/>孵化／捕獲／戰鬥結算"]
  end
  subgraph Core["分析核心（新增，online/）"]
    B["分析橋<br/>去重、模式計時"]
    C{"流量分類<br/>dev / automation / internal<br/>friends / public"}
    K{"同意狀態"}
    Z["清洗與白名單<br/>事件字典 v1"]
    Q["記憶體佇列<br/>上限 300／頁"]
  end
  subgraph Sinks["傳送端"]
    D["本機除錯接收器<br/>（只在本機，無網路）"]
    G["gtag.js → GA4"]
    P["Meta Pixel（P5）"]
    W["Cloudflare Worker<br/>持有 CAPI 權杖（P5）"]
  end
  S1 & S2 & S3 & S4 --> B --> C
  C -- "dev / automation" --> D
  C -- "internal / friends / public" --> K
  K -- "分析同意" --> Z --> Q --> G
  K -- "廣告同意" --> P
  P -- "同一 event_id" --> W --> M["Meta Conversions API"]
  G --> GA["GA4 屬性<br/>內部流量篩選"]
  GA --> R["GA4 Data API／BigQuery 匯出"]
  X["廣告平台花費匯出"] --> A
  R --> A["報告產生器<br/>→ AI 行銷代理人<br/>MARKETING_AGENT_REPORT v1"]
```

- **資料只往外流一次。** 遊戲內不讀回 GA4 資料；報告在 Owner 端或代理人端用唯讀憑證產生，憑證不進倉庫。
- **拒絕時的路徑**：分類為 `public_player` 但未同意 → 事件在記憶體丟棄，沒有任何網路請求。

## 5. 程式結構規劃（核准後才實作）

### 5.1 模組位置

| 檔案（全部在既有 `src/championship/online/`） | 責任 |
|---|---|
| `playerAnalyticsCore.js` | 純函式：事件白名單驗證、清洗、上限、流量分類、UTM 解析、`is_first` 判斷。可在 Node 測試，不碰 DOM／網路。 |
| `playerAnalyticsConsent.js` | 同意狀態機與同意紀錄格式；讀寫只經存檔埠的新子埠。 |
| `playerAnalyticsTransport.js` | 延遲載入 gtag.js／Pixel、`gtag('consent', …)`、撤回時停止與清除 Cookie。唯一含外部網址的檔案（防火牆列名例外）。 |
| `src/championship/app/playerAnalyticsBridge.js` | 訂閱既有觀察點、畫面去重、模式計時、把遊戲事件轉成字典事件；由 `main.js` 在 `boot()` 後掛上、`dispose` 時解除。 |
| `src/data/championship/analytics-service.v1.json` | `{ "ga4MeasurementId": "", "metaPixelId": "", "capiRelayUrl": "" }`，比照 `online-service.v1.json`：**預設全空＝完全不送**。格式驗證：`^G-[A-Z0-9]{6,12}$`、`^[0-9]{15,16}$`。 |
| `ChampionshipPersistentSavePort.js` 新增 `createChampionshipAnalyticsConsentPort` | 唯一寫入 `championshipModernSave:analytics:v1` 的地方（維持單一寫入者規則）。 |

### 5.2 同意紀錄（本機，`championshipModernSave:analytics:v1`）

```json
{
  "version": 1,
  "policyVersion": "2027-01",
  "analytics": "granted | denied | null",
  "marketing": "granted | denied | null",
  "decidedDay": "YYYY-MM-DD",
  "analyticsId": "32 hex，同意後才產生；撤回即刪除",
  "firstPlayDay": "YYYY-MM-DD（第一次同意後的 game_open，Asia/Taipei）",
  "playerOrigin": "new_after_consent | existing_save",
  "firstTouch": { "source": "", "medium": "", "campaign": "", "content": "", "term": "" },
  "milestones": { "hatch": false, "capture": false, "battle": false, "evolve": false, "awaken": false, "qualified": false },
  "internalDevice": false
}
```

- 這個鍵只在玩家「做出選擇」時寫入；拒絕也會記住，避免一直打擾（拒絕本身永不上傳）。
- 放在獨立鍵而不是主存檔：同意是「裝置層級」，新遊戲不能把它洗掉，而且同意要在存檔存在之前就能決定。

### 5.3 遊戲掛鉤方式

- **不改遊戲碼即可取得（P1）**：畫面／覆蓋層、模式時間、頁面隱藏、教學階段（比對 `getInteractiveTutorial().checkpoint.stage`）、進化訊息、故事、載入錯誤與例外（包裝診斷紀錄器）、世界地圖結算、覺醒。
- **需加唯讀觀察（P3）**：在 app 外觀新增 `subscribeMilestones(listener)`，於既有回傳旗標處各加一行 `notifyMilestone({...})`：孵化（1255）、狩獵開始（7008 後）、狩獵結束與時間到（7045／7036）、狩獵提交（7129）、戰鬥開始（`main.js:1821`）、戰鬥結算（`main.js:2594`）、放棄（6776）、商店與轉蛋消費（4436／5970）。觀察呼叫包在 `try/catch`、不回傳值、不影響流程，並加回歸測試證明遊戲狀態與存檔位元組不變。

### 5.4 效能預算

| 項目 | 預算 |
|---|---|
| 每個事件主執行緒成本 | < 0.5 ms（只做白名單檢查與推入佇列） |
| 畫格路徑 | 0 個事件；`subscribeScreen` 每格通知只做一次字串比較 |
| 第三方腳本載入時機 | 同意後、`championship:ready` 後、位於 `RAISING_HOME`／標題等平靜畫面時，以 `requestIdleCallback`（備援 `load` 事件）插入 `<script async>`；永不在狩獵／戰鬥載入期間 |
| 傳送 | gtag `transport_type: 'beacon'`；頁面隱藏時才 flush |
| 計時 | 只在轉場與 `visibilitychange` 讀 `performance.now()`，不新增任何 `setTimeout`／`setInterval`／`requestAnimationFrame` |
| 驗收 | 戰鬥與狩獵 soak 的畫格時間 p95 增量在量測雜訊內；沒有由分析腳本造成的 > 50 ms 長任務落在戰鬥／狩獵期間；25 輪場景壓測的監聽器數持平（見驗收文件 C 組） |

gtag.js 與 fbevents.js 的實際傳輸大小與解析時間，在 P2 以 4 倍 CPU 節流實測後寫入報告，不在此預估數字。

## 6. 流量分類：開發、QA 自動操作、真人

分類在每次載入時依序判斷，**先符合者為準**：

| 順序 | 條件 | 類別 | 行為 |
|---|---|---|---|
| 1 | 主機是 localhost／127.0.0.1／[::1]、桌面離線協定，或不是核准的公開網址 | `dev` | **永不載入第三方腳本、永不連網**；`?analyticsDebug=1` 時事件寫到本機除錯接收器（供測試讀取） |
| 2 | `navigator.webdriver === true`，或存在測試注入的全域旗標（`__CHAMPIONSHIP_FRIENDS_PLAYTEST__`、`__CHAMPIONSHIP_PARTNER_LIFE__`、`__CHAMPIONSHIP_SUPABASE_CONFIG__`） | `automation` | 不顯示同意視窗、不送任何資料 |
| 3 | 網址含 QA／開發旗標（`qa`、`arenaQa`、`arenaSeed`、`worldSoak`、`clock`、`presentation=developer`、`battleAi`、`battleTaxonomy`、`battleBurst`、`battlePolicy`、`vfxOriginal`、`moveSystem`、`relay3v3`、`relaySide`、`modes` 等，清單集中於核心模組並有測試），或此裝置曾用 `?analytics=internal` 標記 | `internal` | 經同意後送出，但帶 `traffic_type=internal`，GA4 內部流量篩選器排除；裝置標記會記住 |
| 4 | 朋友試玩模式生效（`resolveFriendsPlaytestPolicy` 為真） | `friends_playtest` | 經同意後送出，報告分開列，不與公開經濟混算 |
| 5 | 其他 | `public_player` | 經同意後送出 |

GA4 端：建立「內部流量」與「開發人員流量」兩個資料篩選器，先設「測試」確認無誤再改「啟用」；`traffic_class` 註冊為使用者範圍自訂維度。GA4 會自動排除已知機器人。

## 7. 匿名識別、Session、版本與留存

- **匿名 ID**：同意後以 `crypto.getRandomValues` 產生 128 位元 `analyticsId`，作為 GA4 `user_id`。不使用 `guestId`、馴獸師代碼或 `saveId`（理由見 §2.2）。玩家可在設定重設；撤回同意即刪除。
- **為什麼要 `user_id`**：Safari 會把腳本寫入的 Cookie 縮短為 7 天，GA 的 `_ga` 可能在 D30 前過期；本機同意紀錄只要玩家持續造訪就會保留，用它當 `user_id` 可以把回訪縫合起來（報告標註 `SAFARI_7_DAY_COOKIE_CAP` 限制）。
- **Session**：使用 GA4 自己的工作階段（`session_start`、`ga_session_id`，閒置 30 分鐘切分），不另建自訂 session；遊戲端只提供 `app_hidden` 與 `mode_exit` 的前景秒數。
- **版本**：`app_build` = 主程式包檔名（`main-[hash].js`，取法與 `main.js:778` 相同），**不必改建置流程**，且同一內容永遠同一值；對應的提交可從該次部署的 `pages-build.json` 查到。
- **留存 D1／D7／D30**：GA4「同類群組探索」以首次造訪為 D0；同時送 `days_since_first_play` 與使用者屬性 `first_play_week`，讓報告能以「首次同意遊玩日」計算經典 Day-N 留存。`playerOrigin=existing_save` 的舊玩家（例如朋友）排除在新玩家 cohort 之外。
- **資料保留**：GA4 標準屬性可選 2 或 14 個月（只影響探索報表）；要看跨年度 cohort 建議 14 個月（決策 D6）。

## 8. UTM、行銷來源與取得成本

### 8.1 擷取規則

1. `main.js` 最早期讀取一次 `location.search` 與 `document.referrer`，只保留 `utm_source`、`utm_medium`、`utm_campaign`、`utm_content`、`utm_term`、`utm_id`，以及 `gclid`／`fbclid` 是否存在。值限 `[A-Za-z0-9_.~-]`、最長 100 字（使用者屬性截 36 字）。
2. 同意前只放在記憶體；同意後寫入同意紀錄的 `firstTouch`（首次接觸，之後不覆寫）。
3. GA4 第一個 `page_view` 的 `page_location` 帶「站點路徑 + 允許的 utm 參數」，讓 GA4 原生歸因生效；其他查詢參數（`friends`、`qa` 等）一律不送。
4. `fbclid` 只在「廣告成效」同意後交給 Pixel／CAPI 產生 `_fbc`。

### 8.2 UTM 命名慣例（全小寫、底線）

| 參數 | 規則 | 例 |
|---|---|---|
| `utm_source` | 平台 | `meta`、`google`、`youtube`、`discord`、`bahamut`、`threads`、`x`、`line` |
| `utm_medium` | 類型 | `paid_social`、`paid_search`、`organic_social`、`community`、`referral`、`email` |
| `utm_campaign` | `cp_<yyyymm>_<目標>_<地區>`，≤ 36 字 | `cp_202701_install_tw` |
| `utm_content` | 素材 ID | `vid_hatch_15s_a` |
| `utm_term` | 受眾或關鍵字代碼（非個資） | `aud_monster_raising` |

### 8.3 取得成本

- **CAC** = 廣告花費 ÷ 該 campaign 歸因的新玩家（`game_new_start`）。
- **有效玩家 CAC** = 廣告花費 ÷ 該 campaign 歸因的有效玩家（`qualified_player`）。預設定義：完成教學，且首玩後 7 天內另一天回訪（決策 D5）。
- 花費來源：廣告平台匯出檔（Meta Ads Manager／Google Ads）。報告產生器把匯出檔與 GA4 依 `utm_campaign` 對齊；GA4 的成本資料匯入（免費）可作為後續選項。平台自報轉換與 GA4 歸因**分開列**，不相加。

## 9. 隱私、同意、資料最小化與拒絕追蹤

### 9.1 同意流程

- **時機**：玩家第一次按「新遊戲」或「繼續」時，在片頭開始前以既有 `uiDialog` 顯示同意卡；不改 `#cm-title` 與開場畫面樣式（維持標題零差異）。
- **內容**（短句、數字優先）：兩個開關「遊戲改善分析」「廣告成效衡量」，預設關；按鈕「全部拒絕」「儲存選擇」「全部同意」等重；附隱私權政策連結。
- **撤回／修改**：設定 → 資料頁新增兩個開關、「重設分析 ID」、顯示 ID 前 8 碼（供刪除申請）、隱私權政策連結。撤回後立即：停止送出、`gtag('consent','update',{analytics_storage:'denied'})`、刪除本網域 `_ga*` Cookie、刪除 `analyticsId`；Pixel 走 `fbq('consent','revoke')`。
- **瀏覽器訊號**：`navigator.globalPrivacyControl === true` 時，「廣告成效衡量」固定關閉且不詢問；分析仍可詢問。
- **所有地區一律「先同意」**：玩家語系含台灣、日本、泰國、越南，也可能有歐盟玩家與未成年玩家；統一採最嚴格的同意制最簡單也最安全（決策 D2）。

### 9.2 資料最小化

- 只送[事件字典](player-analytics-20261210/EVENT_DICTIONARY.v1.json)列出的事件與參數；核心模組以白名單驗證，未列名的參數直接丟棄並在本機除錯模式報錯。
- 禁止：馴獸師名字、夥伴暱稱、任何自由文字或聊天、Email／OAuth 身分、馴獸師代碼、guestId、saveId、存檔內容、原始錯誤訊息與堆疊、資產網址、URL 查詢（utm 除外）。
- GA4 屬性設定：Google 信號**關閉**、廣告個人化**關閉**、「精細位置與裝置資料收集」**關閉**（只保留國家層級）、時區 Asia/Taipei。GA4 不記錄或儲存 IP 位址（依 Google 說明）。
- 每頁事件上限 300、`load_error` 10、`app_error` 5，防止異常洗量。

### 9.3 隱私權政策（新頁面，五語）

- 位置：遊戲自己的 Pages 站（例如 `privacy.html`），需列入公開建置清單；同意卡、設定頁、商店頁都連過去。
- 大綱：營運者與聯絡方式（Owner 提供）／收集什麼（事件類別、分析 ID、GA4 自動推得的國家、裝置類別、瀏覽器與作業系統）／**不收集什麼**（名字、暱稱、聊天、Email、精確位置、聯絡人、廣告識別碼）／目的／法律依據（同意）／處理者（Google、未來的 Meta 與 Cloudflare）／跨境傳輸／保存期間（GA4 2 或 14 個月；Relay 不儲存）／玩家權利（撤回、重設、刪除申請：提供分析 ID 前 8 碼，Owner 以 GA4 使用者刪除功能處理）／未成年人／政策變更與生效日。
- 需要同步修改的介面文案（五語）：`settingsPanel.js:441` 的「資料不會上傳」與 `DIAGNOSTIC_HINT` 的補充說明。
- 本文件不是法律意見；上線前需 Owner 確認營運者身分、聯絡方式，並視需要請法律專業人士審閱（未成年人與家長同意規定沿用雲端存檔規劃的待決事項）。

### 9.4 Meta Pixel 與 Conversions API（P5，未來）

```
玩家瀏覽器（廣告同意）            Cloudflare Worker（免費方案）           Meta
fbq('track', ev, {..}, {eventID}) ─┐
                                   ├─ POST /capi {event_name, event_id,   ─→ Graph API /{pixel_id}/events
navigator.sendBeacon(relay, …) ────┘   event_time, fbp, fbc, page_path}      （access_token 只在 Worker 密鑰）
                                       Worker 加上 client_ip / user_agent
                                       檢查 Origin、事件白名單、頻率限制
                                       不寫任何日誌或儲存
```

- Pixel 與 CAPI 以相同 `event_id` 去重。對應：`game_open`→`PageView`、`game_new_start`→自訂 `GameStart`、`tutorial_complete`→`CompleteRegistration`、`qualified_player`→自訂 `QualifiedPlayer`（最佳化目標由 Owner 決定，D9）。
- 秘密只有兩個，且都只放在 Worker 加密密鑰：Meta CAPI 存取權杖；（若日後需要）GA4 Measurement Protocol `api_secret`。前端與倉庫永不出現；驗收測試會掃描建置產物（見驗收文件 E 組）。
- 前置條件：權利驗收、隱私權政策上線、Meta 網域驗證（`orochi771127.github.io` 是公共後綴下的獨立網域，可用頁面 meta 標籤驗證；改用自訂網域需付費，屬決策 D7）。

### 9.5 AI 行銷代理人的資料存取

- 代理人只拿「彙總報表」：GA4 Data API（唯讀服務帳號，僅 Viewer）或 BigQuery 匯出表的彙總查詢，以及廣告平台匯出檔。憑證存放在代理人執行環境，不進倉庫、不進前端。
- 代理人輸出必須符合[報告格式](player-analytics-20261210/MARKETING_AGENT_REPORT_FORMAT_ZH_TW.md)：每個數字附來源與分子分母，缺資料寫 `NOT_COLLECTED`，樣本 < 30 標 `INSUFFICIENT_SAMPLE`，不得輸出玩家層級資料。

## 10. 需要 Owner 決定的事

| # | 決定 | 選項 | 建議 |
|---|---|---|---|
| D1 | 是否建立 GA4 | 建立（Owner 的 Google 帳號，免費）／暫不 | 建立一個正式屬性 + 一個網站資料串流，把評估 ID 給 Claude 填入設定檔 |
| D2 | 同意模式 | 全地區先同意／依地區 | **全地區先同意**，兩個開關預設關 |
| D3 | 同意紀錄存放 | 新 localStorage 鍵 `championshipModernSave:analytics:v1`／放進主存檔 | **新鍵**（裝置層級，不被新遊戲洗掉）；同步更新兩個防火牆測試 |
| D4 | 防火牆例外 | 列名精確例外／不做 | 只允許 `playerAnalyticsTransport.js` 含 gtag、Pixel、Relay 三個精確網址；模組放 `online/`，不新增資料夾 |
| D5 | 有效玩家定義 | 完成教學 + 7 天內另一天回訪／完成教學 + 首次戰鬥／自訂 | 完成教學 + 7 天內另一天回訪 |
| D6 | GA4 資料保留 | 2 個月／14 個月 | 14 個月（跨年度 cohort）；若重視最小化可選 2 個月並開 BigQuery 匯出 |
| D7 | Meta Pixel／CAPI 與付費投放時程 | 權利驗收後／現在 | **權利驗收、隱私權政策上線後**才進 P5；Cloudflare 帳號由 Owner 建立（免費）；是否購買自訂網域另議 |
| D8 | 隱私權政策 | 營運者名稱、聯絡信箱、是否請法律審閱、未成年人政策 | Owner 提供營運者資訊；政策聲明不以 13 歲以下兒童為對象 |
| D9 | Pixel 最佳化事件 | `CompleteRegistration`（教學完成）／`QualifiedPlayer`／`GameStart` | 先用 `CompleteRegistration`，量足後改 `QualifiedPlayer` |
| D10 | BigQuery 匯出 | 開／不開 | 開（免費沙箱，表格 60 天到期；超過需另行設定計費） |
| D11 | 朋友試玩資料 | 收集並分開標記／完全不收 | 收集並以 `friends_playtest` 分開 |
| D12 | 介面文案 | 同意卡、設定頁、診斷提示五語改寫 | 依「文案短、數字優先」規則改寫，送 Owner 過目 |

### 10.1 決定結果（2026-12-10，Owner 授權 Claude 代為評估決定）

| # | 決定 | 理由 |
|---|---|---|
| D1 | **建立 GA4。** Claude 無法也不應持有 Owner 的 Google 密碼：Owner 在內建瀏覽器自行登入，Claude 依下方設定填寫；服務條款與資料處理條款由 Owner 本人按同意，或在對話中明確指示 Claude 代按 | 建立帳戶與接受條款屬於 Owner 本人的法律行為 |
| D2 | **全地區先同意，兩個開關預設關** | 玩家來自台灣、日本、泰國、越南並可能有未成年人；單一最嚴規則最安全，也最容易驗收 |
| D3 | **新鍵 `championshipModernSave:analytics:v1`**，只在玩家做出選擇時寫入；兩個防火牆測試同步列名 | 同意屬裝置層級，不能被新遊戲洗掉，也要在有存檔前就能決定 |
| D4 | **列名精確例外**：只有 `playerAnalyticsTransport.js` 可含 gtag（P2）與 Pixel／Relay（P5）網址；模組放 `online/` | 不拼字串繞過，防火牆的意圖保持清楚 |
| D5 | **有效玩家＝完成教學，且首玩後 7 天內在另一個日曆日回訪** | 兩個條件都是真實事件，7 天內就能算出廣告成效，不必等 D30 |
| D6 | **14 個月** | 資料是假名化的彙總用途；2 個月看不了季度 cohort。可隨時改短 |
| D7 | **Meta 延到 P5**：權利驗收完成、隱私權政策上線後才做；**不買自訂網域**（維持零費用）；Cloudflare 帳號到 P5 再由 Owner 建立 | 權利旗標仍為 false；先把免費、低風險的 GA4 做好 |
| D8 | **隱私權政策聲明不以 13 歲以下兒童為對象**；營運者對外名稱用遊戲名稱；**對外聯絡信箱仍需 Owner 指定**（不會自行公開 Owner 的個人信箱）。投放付費廣告（P5）前建議請法律專業人士審閱 | 聯絡方式是 Owner 的個人資訊，必須本人同意才能公開 |
| D9 | **P5 先用 `CompleteRegistration`（教學完成）**，累積足夠樣本後改 `QualifiedPlayer` | 初期轉換數少時，較早的事件才能讓廣告系統學習 |
| D10 | **先不開 BigQuery**，P4 再評估 | 需另建 Google Cloud 專案並接受另一份條款；GA4 探索報表與 Data API 已足夠第一輪分析 |
| D11 | **收集朋友試玩資料，以 `friends_playtest` 分開** | 目前玩家主要是朋友，完全不收就沒有任何早期資料 |
| D12 | **Claude 依「文案短、數字優先」撰寫五語文案**，P1 驗收時附截圖給 Owner 看 | 文案錯誤可隨時修正，不需事前逐字核可 |

### 10.2 GA4 建立時的設定（D1）

| 項目 | 值 |
|---|---|
| 帳戶名稱 | `Cyber Partner` |
| 資源名稱 | `Cyber Partner Tournament Web` |
| 報表時區／幣別 | 台灣（Asia/Taipei）／新台幣 TWD |
| 產業類別／規模 | 遊戲／小型 |
| 帳戶資料共用選項 | 全部不勾（Google 產品與服務、模型建立與業務洞察、技術支援、業務建議）；日後需要技術支援時再開 |
| 資料串流 | 網站，`orochi771127.github.io`，名稱 `Pages playtest` |
| 加強型評估 | **關閉**（只用事件字典的手動事件，避免自動收集捲動、外連點擊、表單互動等） |
| Google 信號 | 關閉 |
| 精細位置與裝置資料收集 | 所有地區關閉 |
| 資料保留 | 14 個月（D6） |
| 資料篩選器 | 「內部流量」`traffic_type=internal`、「開發人員流量」：先設「測試」，P2 驗收後改「啟用」 |

建立後只取得**評估 ID**（`G-` 開頭，屬公開識別碼，不是秘密）。P1 期間設定檔維持空值，P2 才填入並接上。

**建立結果（2026-12-10，Owner 本人登入並同意條款後由 Claude 填寫）**

- 評估 ID：`G-DCQSKV46SE`（網頁串流 `Pages playtest`，`https://orochi771127.github.io`）。P2 才寫入 `analytics-service.v1.json`。
- 表格內各項都照上表設定，並已在管理頁逐項核對；「內部流量」條件為 `traffic_type` 完全符合 `internal`。
- 表格以外另外決定的四項：
  - 「發生新使用者活動時重設」關閉，使用者資料保留期限才會真的是 14 個月，與隱私權政策草稿一致。
  - 「允許廣告個人化」所有地區（307 個）都關閉。
  - 業務目標選「瞭解網站流量」和「查看使用者參與度和留存率」。
  - Google Analytics 行銷郵件全部不訂閱。
- 帳戶已接受 Google Analytics 服務條款（台灣）與 GDPR《資料處理條款》（Owner 同意）。
- 目前還沒有任何程式送資料到這個資源。

### 10.3 P1 實作紀錄（2026-12-10）

P1 依本計畫實作，有五處依實際程式調整，P2 以後照此為準：

1. **P1 只問「遊戲改善分析」一個開關。** 「廣告成效衡量」到 P5 接上 Meta 時才出現；不先詢問用不到的同意，同意紀錄的 `marketing` 維持 `null`。
2. **同意卡在標題按「進入遊戲」時出現。** 這是「新遊戲」「繼續」之前唯一的入口，同意卡用既有 `showChoiceDialog`，「不要」「同意」兩鍵同樣大小，預設焦點在「不要」。按 Esc 或點背景不算選擇，下次造訪再問。
3. **沒有評估 ID 時完全不啟動。** 設定檔 `ga4MeasurementId` 為空（出貨預設），分析橋不建立，不問同意、設定頁不出現分析區塊、不寫任何儲存鍵，玩家看不到任何差異。本機開發主機加 `?analyticsDebug=1` 才會啟動，事件只進記憶體（`window.__CHAMPIONSHIP_ANALYTICS_DEBUG__`）。
4. **防火牆精確例外（D4）延到 P2。** P1 沒有任何外部網址，現有防火牆不用放寬；P2 加入 gtag 載入時才為 `playerAnalyticsTransport.js` 列名例外。
5. **延到 P3 的 P1 項目**：`V_SETTINGS`、`V_GACHA` 兩個覆蓋層的頁面瀏覽，以及 `game_new_start.egg_element`。這三項要改設定面板與商店的開關流程，放進 P3 的唯讀觀察一起做；P1 不送這些值，也不補假值。

P1 檔案：`src/championship/online/playerAnalyticsCore.js`（白名單、流量分類、UTM、設定檔）、`src/championship/online/playerAnalyticsConsent.js`（同意紀錄）、`src/championship/app/playerAnalyticsBridge.js`（觀察點轉事件、本機除錯接收器）、`src/championship/app/playerAnalyticsConsentUi.js`（同意卡與設定區塊）、`src/data/championship/analytics-service.v1.json`（空的評估 ID）、存檔埠新增 `createChampionshipAnalyticsConsentPort`、診斷紀錄器新增唯讀 `observe`、五語文案、`tests/championship-player-analytics-cases.mjs`（15 項）。隱私權政策草稿：[PRIVACY_POLICY_DRAFT_ZH_TW.md](player-analytics-20261210/PRIVACY_POLICY_DRAFT_ZH_TW.md)。

### 10.4 P2 實作紀錄（2026-12-10）

Owner 說「開始第二階段」。這一批接上 GA4，但**合併到 main 就等於發布**，所以發布前要再問 Owner 一次。

**程式行為**

- 設定檔填入評估 ID `G-DCQSKV46SE`。
- 新模組 `src/championship/online/playerAnalyticsTransport.js` 是唯一含外部網址的檔案（D4 列名例外，見遷移防火牆測試），行為如下：
  - 收到第一個「已同意」事件才建立 `dataLayer`；頁面載入完成後，在閒置時段才插入 gtag.js。
  - `consent default` 中廣告三項為 denied，`allow_google_signals` 與 `allow_ad_personalization_signals` 都是 false，`send_page_view` 也是 false。
  - `page_location` 一律用清洗過的網址：只有網址本體加 `utm_*`，不帶真實查詢參數，以免 `code`、`state` 等外洩。`page_referrer` 只留來源網站的網域。
  - `user_id` 用分析 ID，Cookie 路徑限定在遊戲資料夾。
- 撤回：設 `ga-disable-<ID>`、送 `consent update` 把 analytics 改為 denied、刪除本網域所有 `_ga*` Cookie，之後一律不送。重新同意時恢復。
- 重設分析 ID：刪除 GA 的 Cookie，`user_id` 換成新 ID。
- 只有「內部裝置」在公開站加上 `?analyticsDebug=1` 時，事件才帶 `debug_mode`，用來在 DebugView 驗收 D1。開發主機仍然只記在記憶體。
- 自動化與開發主機照舊不建立 transport，所以 CI 的瀏覽器閘門不會看到 Google 的請求。

**新增與改寫的內容**

- `privacy.html`（五語、無腳本）放在網站根目錄，`web-build-plan.mjs` 的 `permittedCopyPath` 與兩份建置清單都已列入。同意卡與設定頁都有「隱私權政策」連結，會依介面語言開啟對應段落。
- 文案改寫（E7）：
  - 帳號段的「資料不會上傳」改為「存檔只保存在這台裝置」。
  - `DIAGNOSTIC_HINT` 說明診斷紀錄不上傳，並指向「資料分析」。

**測試**

- 分析測試從 15 項增為 19 項，新增 transport 三項與隱私權頁一項。
- 138 個相關測試檔的失敗清單與改動前完全相同，都是精簡複本缺少美術或研究檔所致。

**發布後要做**

- Owner 裝置以 `?analytics=internal&analyticsDebug=1` 開啟，在 DebugView 驗收 D1、D2、D5。
- 註冊自訂維度（D3）。
- 24 小時後把兩個篩選器改為「啟用」。
- 量測 gtag 的大小與長任務。

## 11. 分階段實作計畫

每一階段都是獨立 PR；**任何階段發布到正式站都需要 Owner 明確核准**（本計畫不構成發布授權）。設定檔評估 ID 為空時，即使程式碼合併也不會送出任何資料。

| 階段 | 範圍 | 產出 | 驗收（見驗收文件） | 上線閘門 |
|---|---|---|---|---|
| **P0 盤點與規劃**（本批） | 文件 | 本計畫、事件字典、驗收測試、報告格式 | 文件內容與連結檢查 | Owner 核准本計畫與 D1～D12 |
| **P1 基礎（不連網）** | 核心模組、同意狀態機與 UI、設定頁開關、存檔子埠、分析橋（P1 事件）、本機除錯接收器、UTM 擷取、流量分類、防火牆精確例外、隱私權政策草稿 | 程式 + 單元測試 + 瀏覽器閘門 | A、B、C、F 組全過；設定檔空 → 0 個外部請求 | Owner 核准 D2～D4、D12 與政策草稿 |
| **P2 接上 GA4** | 填入評估 ID；gtag 延遲載入；GA4 屬性設定（篩選器、自訂維度、資料保留、關閉 Google 信號與精細資料）；DebugView 驗證 | GA4 設定紀錄、量測報告（gtag 大小與長任務） | D、E 組；本機與自動化 0 送出 | Owner 核准發布；先以 `internal` 裝置在 DebugView 驗收 24 小時 |
| **P3 遊戲深度事件** | `subscribeMilestones` 唯讀觀察；孵化／捕獲／狩獵／戰鬥／競技場／世界地圖／故事／虛擬貨幣／有效玩家 | 程式 + 不變性回歸測試 | A、B、C、F 組；存檔位元組與 RNG 不變 | Owner 核准發布 |
| **P4 報表** | GA4 探索範本（新手漏斗、cohort 留存、模式使用、敗率、錯誤）；BigQuery 匯出（D10）；報告產生器腳本（讀 Data API／BigQuery + 廣告匯出 → 報告 JSON）；UTM 產生表 | 腳本 + 範本 + 第一份真實資料報告 | G 組；報告通過 schema，每個數字有來源 | 報告只給 Owner，不公開 |
| **P5 Meta Pixel + CAPI** | 廣告同意開關生效、Pixel 延遲載入、Cloudflare Worker Relay、`event_id` 去重、Events Manager 測試事件 | Worker 原始碼（不含秘密）、部署紀錄 | H 組 | D7 前置條件全部完成 + Owner 核准 |

## 12. 費用評估

| 服務 | 方案 | 費用 |
|---|---|---|
| GA4 標準屬性 | 免費 | 0 |
| GA4 → BigQuery 匯出 | 免費沙箱（儲存 10 GB、每月查詢 1 TB；表格 60 天到期） | 0；若要長期保存需開計費帳戶（Owner 決定） |
| Meta Pixel／Conversions API | 免費 | 0 |
| Cloudflare Workers | 免費方案（每日 10 萬次請求） | 0 |
| GitHub Pages | 既有 | 0 |
| 自訂網域（選用） | 年費 | 需付費，屬 D7 |

上表方案額度以各服務官方頁面為準，P2／P5 開始前再核對一次。

## 13. 風險

| 風險 | 影響 | 對策 |
|---|---|---|
| 同意率低 | 樣本少、留存估不準 | 報告只描述已同意玩家，並標示 `CONSENT_OPT_IN_ONLY`；不外推 |
| 第三方腳本拖慢手機 | 卡頓 | 同意後、平靜畫面、閒置時才載入；P2 實測後才發布 |
| 自動化測試誤載 gtag | 測試變紅、資料汙染 | `navigator.webdriver` 與注入旗標判為 `automation`；瀏覽器閘門加一條「沒有 google／facebook 請求」 |
| 舊存檔玩家被算成新玩家 | CAC 失真 | `player_origin=existing_save` 排除 |
| 權利未驗收就投廣告 | 帳號或作品風險 | P5 以權利驗收為前置條件 |
| 介面承諾與實際不符 | 玩家信任 | 文案與政策在 P1 同步修改，未改完不得發布 P2 |

## 14. 文件清單

| 檔案 | 用途 |
|---|---|
| `docs/planning/PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md` | 本計畫（盤點、架構、隱私、分階段、決策） |
| `docs/planning/player-analytics-20261210/EVENT_DICTIONARY.v1.json` | 事件字典：32 個事件、通用參數、使用者屬性、禁止資料、每個事件的程式掛鉤位置 |
| `docs/planning/player-analytics-20261210/ACCEPTANCE_TESTS_ZH_TW.md` | 驗收測試（A～H 組） |
| `docs/planning/player-analytics-20261210/MARKETING_AGENT_REPORT_FORMAT_ZH_TW.md` | AI 行銷代理人報告格式與指標定義 |
| `docs/planning/player-analytics-20261210/MARKETING_AGENT_REPORT.v1.schema.json` | 報告 JSON schema |
| `docs/planning/player-analytics-20261210/PRIVACY_POLICY_DRAFT_ZH_TW.md` | 隱私權政策草稿（P1，未發布） |
