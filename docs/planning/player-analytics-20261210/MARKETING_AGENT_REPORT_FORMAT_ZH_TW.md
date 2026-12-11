# AI 行銷代理人報告格式 v1（草案，待 Owner 核准）

> 狀態：`PLANNING_DRAFT`。本檔定義「AI 行銷代理人」讀取玩家行為資料後必須交出的報告格式。實作前不會有任何真實數字；在資料源接上之前，任何代理人都不得產出含數值的報告。
> 主計畫：[PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md](../PLAYER_ANALYTICS_PLAN_2026-12-10_ZH_TW.md)｜事件字典：[EVENT_DICTIONARY.v1.json](EVENT_DICTIONARY.v1.json)｜機器格式：[MARKETING_AGENT_REPORT.v1.schema.json](MARKETING_AGENT_REPORT.v1.schema.json)

## 1. 代理人必守規則

1. **只用來源資料。** 每個數字都要附 `source`（GA4 報表／探索、BigQuery 查詢、廣告平台匯出檔）與擷取時間。沒有來源的數字一律不寫，狀態填 `NOT_COLLECTED` 或 `UNKNOWN`。
2. **不補數、不外推。** 未同意追蹤的玩家看不到；報告只描述「已同意分析的玩家」。若要估算全體，必須另列 `estimate` 區塊，寫明公式與假設，且不得與實測值合併。
3. **樣本不足要標示。** 分母 < 30 時狀態填 `INSUFFICIENT_SAMPLE`，不得下結論或做 A/B 判斷。
4. **只看真人公開流量。** 預設篩選 `traffic_class = public_player`；開發（`dev`）、QA 自動操作（`automation`）與內部（`internal`）流量不得混入。朋友試玩（`friends_playtest`）分開列。
5. **兩套歸因不合併。** GA4 的 UTM 歸因與 Meta／Google 廣告平台自報的轉換數各列一欄，並註明差異原因；不得相加或擇優。
6. **不含個人資料。** 報告不得出現玩家匿名 ID 清單、玩家輸入的名字、聊天或任何可識別個人的資料。只輸出彙總值。
7. **建議要可回溯。** 每條建議都要指向報告內的指標 ID 與數值，並標示信心（`high`／`medium`／`low`）。
8. **金額單位明確。** 廣告花費以廣告帳戶幣別記錄，另附換算成 TWD 的匯率來源與日期；遊戲目前沒有真實金流，不得出現 ARPU／ROAS 等營收指標。

## 2. 報告結構（人類閱讀版）

```
# 玩家行為週報｜<期間 YYYY-MM-DD ~ YYYY-MM-DD（Asia/Taipei）>
資料來源：<GA4 property 別名>（擷取 <時間>）、<廣告匯出檔名>（擷取 <時間>）
篩選：traffic_class=public_player、build=<build 短碼範圍>
已同意分析的新玩家：<n>（同意率 <x%>，分母＝看到同意視窗的新訪客 [若可得]）

## A. 一句話結論（≤3 條，每條指向指標 ID）
## B. 取得與成本（表：campaign × 花費、新玩家、有效玩家、CAC、有效玩家 CAC、平台自報轉換）
## C. 新手漏斗（表：步驟、人數、步驟轉換率、樣本狀態）
## D. 留存（表：首玩週 cohort × D1／D7／D30，含分母）
## E. 模式使用與遊玩時間（表：模式、進入玩家數、平均每人時間、中位數）
## F. 戰鬥（表：模式、開戰數、敗率、中途退出率）
## G. 退出點與錯誤（表：最後畫面 Top 10、載入錯誤碼 Top 10、錯誤率）
## H. 版本比較（同期間內不同 build 的關鍵指標，僅在兩邊樣本都足夠時）
## I. 資料品質（同意率、事件遺失疑慮、已知量測限制）
## J. 建議（每條：行動、依據指標、預期影響、信心）
```

## 3. 指標定義（代理人必須照此計算）

| 指標 ID | 中文 | 定義 | 來源事件 |
|---|---|---|---|
| `new_players` | 新玩家 | 期間內首次送出 `game_new_start` 的匿名玩家數 | `game_new_start` |
| `tutorial_begin_rate` | 教學開始率 | `tutorial_begin` 玩家 ÷ `new_players` | `tutorial_begin` |
| `tutorial_complete_rate` | 教學完成率 | `tutorial_complete` 玩家 ÷ `tutorial_begin` 玩家 | `tutorial_complete` |
| `tutorial_skip_rate` | 教學略過率 | `tutorial_skip` 玩家 ÷ 看到教學邀請的玩家 | `tutorial_skip`、`tutorial_offer` |
| `first_hatch_rate` | 首次孵化率 | `partner_hatch`（`is_first=true`）玩家 ÷ `new_players` | `partner_hatch` |
| `first_capture_rate` | 首次捕獲率 | `capture_success`（`is_first=true`）玩家 ÷ `new_players` | `capture_success` |
| `first_battle_rate` | 首次對戰率 | `battle_end`（`is_first=true`）玩家 ÷ `new_players` | `battle_end` |
| `first_evolution_rate` | 首次進化率 | `partner_evolve`（`is_first=true`）玩家 ÷ `new_players` | `partner_evolve` |
| `d1_retention`／`d7_retention`／`d30_retention` | 第 N 日留存 | 首玩日（存檔建立日，Asia/Taipei）為 D0 的玩家中，在 D1／D7／D30 當日有任一 `game_open` 的比例（經典 Day-N） | `game_open` 的 `days_since_first_play` |
| `mode_reach` | 模式觸及率 | 進入某模式的玩家 ÷ 期間活躍玩家 | `mode_enter` |
| `mode_time_per_player` | 每人模式時間 | 該模式 `mode_exit.active_seconds` 加總 ÷ 進入該模式的玩家 | `mode_exit` |
| `battle_loss_rate` | 戰鬥敗率 | `battle_end` 中 `battle_outcome=lose` ÷（`win`+`lose`+`level`） | `battle_end` |
| `battle_abandon_rate` | 戰鬥中途退出率 | `battle_end` 中 `battle_outcome=abandon` ÷ `battle_start` | `battle_start`、`battle_end` |
| `exit_screen_share` | 退出畫面占比 | `app_hidden` 依 `screen_id` 分組 ÷ 全部 `app_hidden` | `app_hidden` |
| `load_error_rate` | 載入錯誤率 | `load_error` 次數 ÷（`load_error` + `screen_load_complete`）次數，依畫面分組 | `load_error`、`screen_load_complete` |
| `qualified_players` | 有效玩家 | 預設：完成教學，且首玩後 7 天內另有一天回訪（定義待 Owner 核准，見主計畫 §10 D5） | `qualified_player` |
| `cac` | 取得成本 | 廣告花費 ÷ 該 campaign 歸因的 `new_players` | 廣告匯出 + `game_new_start` |
| `qualified_cac` | 有效玩家取得成本 | 廣告花費 ÷ 該 campaign 歸因的 `qualified_players` | 同上 |

所有比例都要同時列出分子與分母。

## 4. 機器格式

代理人輸出必須通過 [MARKETING_AGENT_REPORT.v1.schema.json](MARKETING_AGENT_REPORT.v1.schema.json)。精簡示例（**示例值全部為 null，因為目前沒有任何真實資料**）：

```json
{
  "schema": "cyber-partner.marketing-report.v1",
  "period": { "start": "2027-01-04", "end": "2027-01-10", "timezone": "Asia/Taipei" },
  "generatedAt": "2027-01-11T09:00:00+08:00",
  "sources": [
    { "id": "ga4", "kind": "GA4_EXPLORATION", "retrievedAt": null, "note": "property alias only, no IDs" },
    { "id": "meta_ads", "kind": "AD_PLATFORM_EXPORT", "retrievedAt": null, "currency": "TWD" }
  ],
  "filters": { "traffic_class": ["public_player"], "builds": [] },
  "metrics": [
    {
      "id": "tutorial_complete_rate",
      "value": null, "numerator": null, "denominator": null,
      "status": "NOT_COLLECTED", "source": "ga4", "segment": null
    }
  ],
  "campaigns": [],
  "dataQuality": { "consentRate": null, "knownLimitations": ["SAFARI_7_DAY_COOKIE_CAP"] },
  "recommendations": []
}
```

`status` 只能是：`OK`、`INSUFFICIENT_SAMPLE`、`NOT_COLLECTED`、`UNKNOWN`、`ESTIMATE`。

## 5. 已知量測限制（每份報告的「資料品質」都要帶上相關項）

| 代碼 | 說明 |
|---|---|
| `CONSENT_OPT_IN_ONLY` | 只有同意分析的玩家被量測；拒絕者完全不送資料。 |
| `SAFARI_7_DAY_COOKIE_CAP` | Safari 會把腳本寫的 Cookie 縮短為 7 天；GA 的 `_ga` 可能過期，跨週回訪靠存檔內的匿名 ID（`user_id`）縫合，存檔被清除就無法辨識。 |
| `LOCAL_SAVE_ONLY` | 存檔只在單一瀏覽器；換裝置或清除網站資料的玩家會被算成新玩家。 |
| `AD_BLOCKERS` | 廣告攔截器會擋 GA4 與 Pixel，數值為下限。 |
| `PLATFORM_ATTRIBUTION_DIFFERS` | 廣告平台自報轉換與 GA4 UTM 歸因口徑不同，不能直接比較。 |
| `FRIENDS_ECONOMY` | 朋友試玩模式的經濟數值與公開版不同，不能混算。 |
