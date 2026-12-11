# 玩家行為分析：驗收測試（草案，待 Owner 核准）

> 狀態：`PLANNING_DRAFT`。主計畫：[PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md](../PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md)｜事件字典：[EVENT_DICTIONARY.v1.json](EVENT_DICTIONARY.v1.json)
> 規則：瀏覽器測試一律在隔離埠（例如 `127.0.0.1:8761`）跑，**不得使用 Owner 的 8732 存檔**；手機視口 375×812；Console 0 錯誤。實機與正式站驗收（D、H 組）只在 Owner 核准該階段發布後進行。

## A. 單元與靜態檢查（`node --test`，納入 `test:ci`）

| ID | 階段 | 檢查 | 通過條件 |
|---|---|---|---|
| A1 | P1 | 事件字典格式 | JSON 可解析；事件名 snake_case ≤ 40 字；參數名 ≤ 40 字且無 `google_`／`ga_`／`firebase_` 前綴；不含 GA4 保留事件名；通用參數 + 事件參數 ≤ 25 |
| A2 | P1 | 程式與字典一致 | 核心模組能送出的事件集合 = 字典中已到該階段的事件；任何未列名事件或參數在驗證時被拒 |
| A3 | P1 | 清洗器 | 對下列輸入全部拒絕或剝除：中文名字、含空白的自由文字、Email、電話、URL、`TM-XXXX-XXXX`、`guest-…`、`sv1-…`、超過 100 字的值、物件或陣列值 |
| A4 | P1 | UTM 解析 | 只保留 6 個 utm 參數；非法字元與超長值被剝除；`friends`、`qa` 等參數不出現在 `page_location`；`fbclid` 只記錄存在與否 |
| A5 | P1 | 流量分類真值表 | 主機（本機／公開／其他）× `webdriver`（真／假）× QA 旗標 × 朋友模式 × 內部裝置標記的每種組合，結果與主計畫 §6 表格一致 |
| A6 | P1 | 同意狀態機 | 未決定 → 不送、不寫鍵；同意 → 產生 ID；拒絕 → 記住拒絕、不產生 ID；撤回 → 刪除 ID 並清空佇列；重設 → 新 ID 且 `milestones` 歸零 |
| A7 | P1 | 單一寫入者 | `.setItem(` 仍只出現在 `ChampionshipPersistentSavePort.js`；新鍵只能由新子埠寫入 |
| A8 | P1 | 防火牆精確例外 | `https://` 字面值只多出 `playerAnalyticsTransport.js` 中列名的網址；其他檔案加入任何外部網址仍失敗；`src/championship/` 子資料夾清單不變 |
| A9 | P1 | 設定檔空值 | `analytics-service.v1.json` 全空時，傳送端不建立任何 `<script>`、不呼叫任何網路 API |
| A10 | P1 | 設定檔格式 | 評估 ID 只接受 `^G-[A-Z0-9]{6,12}$`、Pixel ID 只接受 `^[0-9]{15,16}$`；任何看起來像秘密的值（`EAA…`、`api_secret`、`service_role`、`sb_secret_`）被拒 |
| A11 | P1 | 上限 | 每頁 300、`load_error` 10、`app_error` 5 的上限生效 |
| A12 | P1 | `is_first` | 同一分析 ID 的每種里程碑最多一次 `is_first=true`；重設 ID 後重新計算 |
| A13 | P3 | 遊戲不變性 | 掛上 `subscribeMilestones` 前後，固定種子跑同一段養成／狩獵／戰鬥，存檔位元組、RNG 序列與結算結果完全相同；觀察者擲出例外不影響遊戲 |
| A14 | P1 | 公開建置清單 | 新模組與設定檔列入 `WEB_BUILD_INPUTS` 與 `PUBLIC_RUNTIME_ALLOWLIST`（含 `jsonFields`）；`build:playtest`、`validate:playtest`、`assert-public-payload` 通過 |

## B. 本機瀏覽器（隔離埠、本機除錯接收器 `?analyticsDebug=1`）

| ID | 階段 | 流程 | 通過條件 |
|---|---|---|---|
| B1 | P1 | 新遊戲 → 同意分析 → 片頭 → 接受教學 → 完成第一課 | 除錯接收器依序收到 `analytics_consent`、`game_new_start`、`tutorial_offer`、`tutorial_begin`、`tutorial_progress(lesson_index=1)`；參數全在白名單內 |
| B2 | P1 | 新遊戲 → 同意 → 「跳過教學」 | 收到 `tutorial_skip(skip_point=invitation)`，沒有 `tutorial_begin` |
| B3 | P1 | 教學中途「結束教學」 | `tutorial_skip(skip_point=mid_tutorial, lesson_index=當前課)` |
| B4 | P1 | 完整教學（可用既有教學瀏覽器閘門的流程） | 恰好一個 `tutorial_complete`，`tutorial_battle` 與實際結果一致 |
| B5 | P1 | 牧場 → 商店 → 圖鑑 → 狩獵選擇 → 返回 | `page_view` 每次換畫面一筆，狩獵／戰鬥畫格更新不產生重複；`mode_enter`／`mode_exit` 成對，`active_seconds` 與實際停留誤差 ≤ 1 秒 |
| B6 | P1 | 在牧場切到背景 10 秒再回來 | 背景時間不計入 `active_seconds`；隱藏時有一筆 `app_hidden` |
| B7 | P1 | 以路由攔截讓狩獵場地資源失敗 | 收到 `load_error(load_area=hunt)`，`error_code` 在列舉內；不含網址 |
| B8 | P1 | 拒絕全部 | 除錯接收器 0 事件；網路紀錄沒有任何 google／facebook 網域請求；`document.cookie` 沒有 `_ga`／`_fbp` |
| B9 | P1 | 不帶 `?analyticsDebug=1` 的本機 | 0 事件、0 外部請求、不顯示同意卡以外的任何分析 UI |
| B10 | P1 | Playwright 預設（`navigator.webdriver=true`）載入「正式網址」攔截版 | 不顯示同意卡、0 事件、0 外部請求；既有 `friends-playtest`、`evolution-streaming` 等閘門維持綠燈 |
| B11 | P1 | 標題畫面截圖 | 與 main 零差異（同意卡只在按下新遊戲／繼續後出現） |
| B12 | P1 | 設定 → 資料頁 | 兩個開關、重設 ID、ID 前 8 碼、隱私權政策連結；撤回後立即不再送出；五語無缺字、375 寬無溢位；觸控區 ≥ 44×44 |
| B13 | P1 | 儲存鍵 | 同意或拒絕後只多出 `championshipModernSave:analytics:v1`；未做選擇時沒有新鍵 |
| B14 | P3 | QA 存檔：孵化、捕獲 3 隻、時間到離開狩獵、提交 | `partner_hatch` 1、`capture_success` 3、`hunt_end(end_reason=time_up, catches=3)`、`hunt_settle(commit_result=ok)` |
| B15 | P3 | 自由對戰打完一場；另一場中途「離開對戰」 | 第一場 `battle_end` 的勝負與結算畫面一致；第二場 `battle_outcome=abandon`、`end_reason=player_quit` |
| B16 | P3 | Data Arena 中途關閉 | 補發 `battle_end(battle_outcome=abandon)`；正常結束時 `active_seconds` 等於結果的 `timeSeconds`（四捨五入） |
| B17 | P3 | 世界地圖撤離／陣亡／放棄各一次 | 各一筆 `world_trip_end`，結果正確，同一 `tripId` 不重複 |
| B18 | P3 | 進化（QA 存檔推進到進化） | 一筆 `partner_evolve`，重新整理後不重送 |

## C. 效能與穩定

| ID | 階段 | 檢查 | 通過條件 |
|---|---|---|---|
| C1 | P1 | 25 輪場景壓測（沿用 `championship-mobile-stress-leak-browser.cjs` 的方法） | 節點數、監聽器數、interval 數與 main 持平；分析橋 `dispose` 後監聽器歸零 |
| C2 | P2 | 戰鬥與狩獵 soak，4 倍 CPU 節流 | 畫格時間 p95 與 main 的差在量測雜訊內（以同機三次量測的標準差為準）；沒有分析造成的 > 50 ms 長任務落在戰鬥／狩獵 |
| C3 | P2 | gtag.js 載入時機 | 只在同意後、平靜畫面、閒置時載入；狩獵／戰鬥載入期間不插入腳本 |
| C4 | P2 | 傳輸量 | 記錄 gtag.js 傳輸大小與一小時遊玩的分析請求數與位元組，寫入 P2 報告 |
| C5 | P1 | 計時器紅線 | 分析模組沒有 `setTimeout`／`setInterval`／`requestAnimationFrame`（靜態掃描） |

## D. GA4 正式站驗收（P2，Owner 核准發布後，人工 + DebugView）

| ID | 檢查 | 通過條件 |
|---|---|---|
| D1 | Owner 裝置以 `?analytics=internal&analyticsDebug=1` 開啟 | DebugView 看到事件與參數；這些事件帶 `traffic_type=internal` |
| D2 | 內部流量篩選器「測試」模式 | 篩選器維度標示這些事件會被排除；確認後改「啟用」 |
| D3 | 自訂維度 | 事件字典的參數依計畫註冊；24～48 小時後報表可用 |
| D4 | 屬性設定 | Google 信號關、廣告個人化關、精細位置與裝置資料關、時區 Asia/Taipei、資料保留依 D6 |
| D5 | UTM | 以 `?utm_source=test&utm_medium=qa&utm_campaign=cp_test_internal` 開啟（內部裝置）；GA4 工作階段來源正確，`first_utm_*` 使用者屬性寫入 |
| D6 | BigQuery 匯出（若 D10 同意） | 隔日出現事件表，欄位與字典一致 |

## E. 隱私與秘密

| ID | 階段 | 檢查 | 通過條件 |
|---|---|---|---|
| E1 | P1 | 同意前零請求 | 全新設定檔、全新瀏覽器開正式網址攔截版，在同意前的網路紀錄中沒有任何第三方網域 |
| E2 | P1 | 撤回 | 撤回後 0 請求、`_ga*` Cookie 刪除、分析 ID 刪除 |
| E3 | P1 | GPC | 模擬 `navigator.globalPrivacyControl=true` 時廣告開關鎖定關閉、不詢問 |
| E4 | P1 | 酬載掃描 | 對除錯接收器在 B 組全部流程收到的事件做掃描：不含馴獸師名字、夥伴暱稱（測試時故意取獨特字串再搜尋）、URL 查詢、堆疊 |
| E5 | P1 | 建置產物秘密掃描 | `dist/github-playtest` 與倉庫不含 Meta 權杖樣式（`EAA[A-Za-z0-9]{20,}`）、`api_secret`、`service_role`、`sb_secret_`；既有 `assert-public-payload` 通過 |
| E6 | P1 | 隱私權政策 | 五語頁面可從同意卡、設定頁開啟；內容涵蓋主計畫 §9.3 大綱；生效日與政策版本與同意紀錄 `policyVersion` 一致 |
| E7 | P1 | 介面承諾 | `settingsPanel.js:441` 的「資料不會上傳」五語已改寫，`DIAGNOSTIC_HINT` 已補說明；診斷環本身仍不上傳 |

## F. 資料正確性

| ID | 階段 | 檢查 | 通過條件 |
|---|---|---|---|
| F1 | P1／P3 | 事件覆蓋率 | 一段腳本化完整遊玩（QA 存檔、隔離埠）觸發該階段字典中每個事件至少一次；未觸發者列清單說明原因 |
| F2 | P3 | 計數一致 | 腳本中的實際操作次數（捕獲、戰鬥、換日、消費）與事件數完全相等 |
| F3 | P1 | 去重 | `subscribeScreen` 的逐格通知不產生重複 `page_view`；進化訊息重新整理不重送 |
| F4 | P1 | 舊存檔 | 已有存檔的裝置第一次同意時 `player_origin=existing_save`，不送 `game_new_start` |

## G. 報表（P4）

| ID | 檢查 | 通過條件 |
|---|---|---|
| G1 | 報告 JSON | 通過 `MARKETING_AGENT_REPORT.v1.schema.json` |
| G2 | 來源 | 每個 `status=OK` 的數字都有 `source` 與分子分母；`NOT_COLLECTED`／`UNKNOWN` 的值為 `null` |
| G3 | 篩選 | 預設只含 `public_player`；`internal`、`automation`、`dev` 不出現 |
| G4 | 對帳 | 抽 3 個指標，以 GA4 介面手動查詢的數字與報告一致 |
| G5 | 無個資 | 報告不含任何分析 ID 清單或玩家層級列 |

## H. Meta Pixel／CAPI（P5，前置條件見主計畫 D7）

| ID | 檢查 | 通過條件 |
|---|---|---|
| H1 | 只有廣告同意才載入 Pixel | 只同意分析時，沒有 `connect.facebook.net` 請求、沒有 `_fbp` Cookie |
| H2 | Events Manager 測試事件 | 對應事件出現，Pixel 與 CAPI 以 `event_id` 去重 |
| H3 | Relay 安全 | 非遊戲 Origin、未列名事件、過大酬載、超過頻率限制的請求被拒；Worker 不寫日誌 |
| H4 | 權杖位置 | 權杖只存在 Worker 加密密鑰；倉庫、建置產物、瀏覽器網路紀錄都看不到 |
| H5 | 撤回 | 撤回廣告同意後 Pixel 不再送出、Relay 不再收到請求 |
