# Supabase 三分鐘開通指南（遊客／帳號、雲端備份、好友、連線對戰）

> **2026-10-29 更新**：Google／Facebook／Discord 綁定、首次綁定禮包、6 碼引繼碼、社群連結與炫耀名片的完整步驟，請看新版 [`SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md`](SOCIAL_AND_MULTIPLAYER_SETUP_ZH_TW.md)。本頁保留給只想開通雲端備份的人。
>
> 對象：不熟後端的 Owner。照著做，不需要寫任何程式。
> 遊戲永遠「離線優先」：這份設定沒開之前，或玩家斷網時，遊戲本體與本機存檔完全不受影響。連不上雲端時畫面會直接說備份失敗，不會假裝成功。

## 要貼在哪一行（最重要）

打開 [`src/data/championship/online-service.v1.json`](../src/data/championship/online-service.v1.json)：

```json
{
  "schemaVersion": 1,
  "supabaseUrl": "",          ← 第 3 行：貼 Project URL（https://xxxxxxxxxxxxxxxxxxxx.supabase.co）
  "supabaseAnonKey": "",      ← 第 4 行：貼 publishable key（sb_publishable_…）或舊版 anon key（eyJ…）
  "accountFeaturesEnabled": false,  ← 第 5 行：帳號總開關，資料庫與登入方式都測好才改成 true
  "googleSignIn": false,
  "oauthProviders": [],       ← 第 7 行：開啟的登入方式，例如 ["google", "facebook", "discord"]
  "emailSignIn": false,       ← 第 8 行：接好自己的寄信服務後才改成 true
  "bindRewardEnabled": false, ← 第 9 行：首次綁定禮包要不要真的發
  "roomCodeLength": 4
}
```

兩個值都填好、第 5 行改成 `true`、存檔、重新整理遊戲，「資料與帳號」頁就會從「還沒開放」變成可以綁定。第 5 行是 `false` 時，玩家只看得到一句「還沒開放」，不會有假的備份按鈕。

**絕對不要貼** `sb_secret_…` 或 `service_role` 開頭是 `eyJ…` 但標示 service_role 的金鑰。遊戲前端會直接拒絕這種金鑰並維持離線（它能繞過所有安全鎖，只能放在伺服器）。

## 步驟

### 1. 建立免費專案（約 1 分鐘）
1. 到 supabase.com → **New project**。
2. Region 選 **Northeast Asia (Tokyo)** 或 **Southeast Asia (Singapore)**。
3. 記下資料庫密碼（之後不太會用到）。等專案狀態變成 Active。

### 2. 貼 SQL（約 30 秒）
1. 左側 **SQL Editor** → **New query**。
2. 把整份 [`supabase/migrations/001_championship_online.sql`](../supabase/migrations/001_championship_online.sql) 複製貼上 → **Run**。
3. 看到 `Success. No rows returned` 就完成。可以重複執行，不會壞。
4. 再開一個新查詢，把 [`supabase/migrations/003_numeric_tamer_code.sql`](../supabase/migrations/003_numeric_tamer_code.sql) 整份貼上 → **Run**。它把馴獸師代碼改成 9 位數字（畫面顯示成 `482 916 035`）。順序是先 001、再 003；重跑 001 之後要再跑一次 003。
5. 再開一個新查詢，把 [`supabase/migrations/004_online_hardening.sql`](../supabase/migrations/004_online_hardening.sql) 整份貼上 → **Run**。這份是安全加固：房號固定 6 碼、亂猜有次數上限、結束的房間自動清掉、存檔與好友只能透過函式寫入。順序是 001 → 003 → 004 → 005；重跑前面任何一份之後，後面的都要再跑一次。
6. 再開一個新查詢，把 [`supabase/migrations/005_server_issued_tamer_code.sql`](../supabase/migrations/005_server_issued_tamer_code.sql) 整份貼上 → **Run**。玩家代碼改成一律由伺服器發，別人看到炫耀卡也沒辦法搶先註冊同一個代碼。已有名片的代碼不會變。

它建立了 5 張表（`tamer_profiles`、`tamer_cloud_saves`、`friendships`、`pvp_matches`、首次綁定帳本 `bind_reward_claims`）、每張表的 RLS 安全鎖（只有本人能改自己的列），以及遊戲會呼叫的 RPC 函式。

### 3. 開啟登入方式（約 30 秒）
左側 **Authentication → Sign In / Providers**：
- **Anonymous sign-ins**：開啟（遊客通行證需要）。
- **Email**：開啟。建議同時開 **Confirm email**。遊戲用「6 位數驗證碼」綁定 Email，不需要密碼。Supabase 內建寄信只寄給專案成員，要開放給玩家必須先接自己的寄信服務，再把第 8 行改成 `true`。
- **Google／Facebook／Discord**（選用）：需要先在各自的開發者網站建 OAuth client（步驟見新版指南）；開好之後把名稱列進 json 第 7 行 `oauthProviders`，沒列到的按鈕不會出現。
- **Allow manual linking**（在 Authentication → Settings 底下）：開啟，遊客才能「無痛升級」成正式帳號而不洗掉進度。

建議（防濫用）：Authentication → **Attack Protection** 開啟 Captcha（Turnstile）後，遊戲會在 json 多一個 `captcha` 欄位時使用；沒開也能玩。

### 4. 設定允許的網址（約 30 秒）
**Authentication → URL Configuration**：
- Site URL：`https://orochi771127.github.io/championship-2026/`
- Redirect URLs 加入：`https://orochi771127.github.io/championship-2026/**` ；正式專案不要加任何 `127.0.0.1` 網址（本機測試請另開專案）；換成 `cyberpartnergame.com` 後再加 `https://cyberpartnergame.com/**`。

### 5. 複製兩個值
**Project Settings → API Keys**：
- **Project URL** → 貼到 json 第 3 行 `supabaseUrl`。
- **Publishable key**（`sb_publishable_…`；舊專案叫 anon public）→ 貼到第 4 行 `supabaseAnonKey`。

### 6. 驗證
1. 開遊戲 → 設定 → **資料與帳號** → 綁定 Google：回到遊戲後應顯示「雲端已連線」「已同步」和 9 位數代碼。
2. 綁定後會自動備份：Supabase → Table Editor → `tamer_cloud_saves` 會多一列。
3. 第二支手機／瀏覽器：**輸入引繼碼** 貼上第一台產生的 6 碼（15 分鐘內、一次有效），兩邊進度不同時會先跳出並排卡片讓你選。
4. **👥 好友**：互相輸入 9 位數代碼 → 對方在申請列表按接受 → 卡片右側出現 **⚔️ 友誼切磋**。
5. **對戰 → 密碼對戰**：一台「建立房間」拿到 4 位房號，另一台「輸入房號加入」，倒數後兩邊各自開打同一場。

## 常見問題

- **免費方案會不會被停？** 免費專案 7 天沒有任何請求會自動暫停；玩家一打開遊戲（有連線）就算請求。暫停時本機照常玩，雲端備份會顯示失敗。到 Dashboard 按 Restore 即可。
- **匿名遊客會累積嗎？** 會。SQL 最後一段附了清理 30 天以上匿名使用者的建議；或在 Dashboard 的 Authentication → Users 手動清。
- **可以防作弊嗎？** RLS 只保證玩家改不了「別人的」資料。遊戲本體仍在玩家裝置上計算，密碼／通訊對戰勝負由雙方各自回報，不一致會標成 `disputed`。這不是反作弊系統。
- **想換 Firebase？** 只要替換 `src/championship/online/supabaseMode.js` 這一個轉接頭；介面、本地模擬與存檔規則都不用動。
- **把 key 推上 GitHub 安全嗎？** publishable/anon key 本來就是給瀏覽器用的公開金鑰，安全靠 RLS。`sb_secret_` 永遠不能進 repo。

## 這份設定會改動遊戲的什麼

- 新增一個本機儲存鍵 `championshipModernSave:onlineSession:v1`（只在雲端連線後、玩家開啟線上功能時才會出現），存 Supabase 的登入工作階段；離線遊玩時完全不存在。
- 遊戲存檔鍵、存檔格式、戰鬥規則、獎勵結算都沒有變。
