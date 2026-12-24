# Phase 01 Web 試玩遙測與營運控制台開通指南

> 對象：Owner。與既有 [`SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md`](SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md) 共用同一個免費 Supabase 專案，不需第二套伺服器，也不放任何密鑰進前端或 Git。

## 1. 執行資料表與 RPC 遷移（約 30 秒）

1. 開啟 Supabase 專案 → **SQL Editor → New query**。
2. 先確認已執行過 `supabase/migrations/001_championship_online.sql`。
3. 貼上整份 [`supabase/migrations/002_playtest_telemetry_ops.sql`](../supabase/migrations/002_playtest_telemetry_ops.sql) → 按 **Run**。
4. 看到 `Success. No rows returned` 即完成：
   - 建立 `playtest_events`、`playtest_feedback`、`playtest_ops_admins` 三張表（預設全面開啟 RLS，匿名端不可讀）。
   - 建立匿名寫入 RPC：`ingest_playtest_events`（`event_id` 冪等去重＋每分鐘 60 筆節流）與 `submit_playtest_feedback`（每小時 5 筆節流）。
   - 建立管理員專用查詢 RPC：`get_playtest_ops_dashboard`。

## 2. 將 Owner 帳號加入營運管理員（約 30 秒）

1. 到 Supabase **Authentication → Users** 建立或確認 Owner 自己的 Email 帳號，複製該筆 **User UID**。
2. 在 SQL Editor 執行（把 `<YOUR_OWNER_UID>` 換成你的 UID）：

```sql
insert into public.playtest_ops_admins (user_id, note)
values ('<YOUR_OWNER_UID>', 'Owner')
on conflict (user_id) do nothing;
```

## 3. 填入公開設定並開啟營運控制台

1. 確認 [`src/data/championship/online-service.v1.json`](../src/data/championship/online-service.v1.json) 已填入 `supabaseUrl` 與 publishable/anon key（**嚴禁填入 `sb_secret_` 或 `service_role`**），且 `accountFeaturesEnabled` 維持 `false`（Alpha 僅啟用匿名遙測與玩家回饋，帳號／好友／雲端存檔／PvP 房間／綁定禮全數維持離線模擬、不發任何網路請求）。
2. 本機啟動 `npm run serve`，在瀏覽器開啟 `http://127.0.0.1:8732/ops-console.html`：
   - **即時雲端模式**：頁面會自動帶入公開 Supabase URL 與 Publishable Key，Owner 只需輸入自己的管理員 Email 與密碼登入即可讀取真實 10 大指標；
   - **本機除錯匯入模式**：未連線或本機驗收時，可直接匯入由 `?analyticsDebug=1` 匯出的真實事件 JSON 檢視；無資料時一律顯示「尚無數據」。

## 4. 180 天原始資料定期清理

`prune_old_playtest_events` 已收回 `public`、`anon`、`authenticated` 的執行權，僅能由 Owner 於 Supabase SQL Editor（或透過 pg_cron）執行：

```sql
select public.prune_old_playtest_events(180);
```

## 5. 重點、有效玩家、對戰查詢、給 AI 分析（2026-12-24）

| 想知道什麼 | 看哪裡 | 需要的資料庫更新 |
|---|---|---|
| 先看哪裡有問題 | 最上面的「重點」（紅色最急） | 無 |
| 關卡太難還是太簡單 | 11. 主線 36 關勝率 | 009 |
| 誰真的在玩、誰只是試玩或重複開局 | 12. 有效玩家 | 010 |
| 某位玩家的對戰、常不常斷線 | 13. 多人對戰查詢（輸入 9 位數馴獸師編號） | 010 |

- 按 **複製給 AI 分析**，貼給任何 AI 都可以。內容只有統計數字和玩家回饋；沒有玩家編號和名字，回饋裡的信箱與長號碼會遮掉。
- **玩家和測試帳號分開算。** 執行 010 那一刻以前來過的瀏覽器和帳號，全部算測試帳號，以後再來也一樣；在那之後第一次出現的裝置算玩家。換了新的測試裝置，在「玩家裝置」清單按「標為測試」，或輸入那台的代號；也可以用那台開一次 `https://cyberpartnergame.com/championship.html?analytics=internal`。加到桌面的 App 和瀏覽器是兩台，要各標一次。
- 標錯了按「移出」。開服時間寫在資料庫的 `championship_opened_at()`。
- 玩家種類的門檻寫在 [`opsReport.js`](../tools/ops-console/opsReport.js) 的 `PLAYER_RULES`，改那裡就好。
- 看得到的極限：只算同意匿名統計的玩家；清掉瀏覽器資料或換裝置的人會算成新玩家。我們不做裝置指紋，所以不會硬把兩者連在一起。
- 玩家少於 20 位時，比例只能參考。

## 6. 若 Alpha 前更換自訂網域（公開網址集中設定）

> **重要提醒**：瀏覽器 `localStorage` 存檔與網域（origin）綁定；若換網址，舊網址上的玩家存檔需透過「設定 → 匯出／匯入本機備份」搬移，強烈建議在 **12/19 Alpha 開測前** 定案網域。

所有前端與建置檢查皆已集中讀取 [`src/data/championship/public-playtest-runtime.v1.json`](../src/data/championship/public-playtest-runtime.v1.json)（不再寫死於 `src/**/*.js`）：

1. 更新 `src/data/championship/public-playtest-runtime.v1.json` 的 `origin`（例如 `"https://cyberpartner.example.com"`）與 `basePath`（根目錄為 `"/"`）。
   - 若外部角色素材庫仍沿用 GitHub Pages 的 `cyber-partner-runtime-assets`，請在該檔加上 `"assetOrigin": "https://orochi771127.github.io"`（並把 `"assetOrigin"` 加入 `PUBLIC_RUNTIME_ALLOWLIST.v1.json` 的 `jsonFields`）。
2. 同步更新 [`src/data/championship/public-playtest.r1.json`](../src/data/championship/public-playtest.r1.json) 的 `origin` 與 `basePath`。
3. 重新計算雜湊並跑 `npm run test:ci`、`npm run build:playtest -- --external-characters` 與 `npm run validate:playtest -- --external-characters`。
