---
name: visual-qa-loop
description: "Mobile-first (375x812) visual QA for Cyber Partner: Tournament. Prefer /browser or use an equivalent controlled browser. Capture screenshots and continuous motion, check Console, overflow, VFX rhythm and leaks, and record defects before fixes. Limit subjective visual changes to three rounds. Use after any VFX, animation, or UI/HUD visual change."
---

# Visual QA Loop — 375×812 視覺閉環驗收流程

本 Skill 定義所有視覺類改動（技能 VFX、受擊反饋、UI/HUD 改造）的強制驗收閉環，杜絕「只看程式碼就宣稱修好」的盲改行為。

## 硬性紀律

- **未經真實瀏覽器渲染並保存截圖或錄影，不得宣告視覺任務完成。** 優先使用 `/browser`，可用能提供同等視口、互動、畫面、Console 與量測證據的受控瀏覽器（如 Playwright）。無瀏覽器時視覺驗收標記「未驗證」。
- **主觀視覺調整最多 3 輪**，第 3 輪後依 Step 5 處理剩餘缺陷。
- **先寫客觀缺陷清單，再改程式碼**：每輪修訂前必須以「元件／時間點、實測現象、預期標準、嚴重度」列出缺陷，禁止無根據亂調數值。

---

## 標準五步驟驗收流程

### Step 1：啟動本機開發環境
- 從本次隔離工作樹的 Git 根目錄啟動。將 `CHAMPIONSHIP_PORT` 設為空閒埠，再執行 `node scripts/serve.mjs`。禁用預設埠 `8732`（Owner 存檔）。
- 驗收前確認伺服器根目錄，並比對瀏覽器載入的改動檔案與本工作樹待驗版本，避免測到其他工作樹或舊快取。
- 目標入口：
  - **VFX 試車場**：`http://127.0.0.1:<port>/vfx-sandbox.html`
  - **正式遊戲頁面**：`http://127.0.0.1:<port>/championship.html`

### Step 2：鎖定 `375×812` 手機直屏視口
- 在受控瀏覽器設定 **`375 × 812`**（直屏手機基準，portrait、觸控優先）。
- 共用 UI 樣式須涵蓋 `arcade`、`cyber`、`breeze`。檢查 `100% / 115% / 130%` 文字縮放與受影響的顯示語系，補測適用的橫屏及桌面，列明已測與未覆蓋的組合。

### Step 3：擷取關鍵狀態截圖與動作錄影（保存為 Artifact）
依改動類型擷取證據並存至對話 Artifact 目錄。靜態改動可用截圖。涉及動作、節奏或命中同步時，須留存 `1.0x` 與 `0.25x` 連續錄影或等效連續幀序列，實際檢查幀間運動、命中同步與收招。

- **A. 技能 VFX 驗收（於 `/vfx-sandbox.html`）**
  1. 切換 **實戰草地** 與 **暗色對比** 兩種背景各測一次。
  2. 以兩種速度觸發目標招式，依下列 4 個相位定位。關鍵截圖只供摘要，不可取代連續證據。
     - `T1_anticipation`（前搖蓄力與地面法陣）
     - `T2_release_trail`（釋放與非線性拖尾）
     - `T3_impact_peak`（命中爆點、頓幀閃白與雙層粒子）
     - `T4_settled`（消散結束後 1.5s，驗證殘留計數歸 0）
  3. 切回 **`1.0x`** 執行一次「連發洩漏壓測（日常 `runLeakStress(10)`，黃金樣板／上線前跑 `runLeakStress(100)`）」，記錄壓測前後活體粒子數與記憶體讀數。
- **B. UI / HUD 改版驗收（於 `/championship.html`）**
  - 注意：根目錄既有的 `ui-skin-review.html` 屬於舊版原作 DS 皮層（`nativeUiSkin.css` 300×225 4:3）參考頁，**不可改壞**；Cyber Pop 375×812 驗收一律直接測正式遊戲對應畫面（如數據競技場、牧場、圖鑑、商店），或另建獨立 `ui-sandbox.html`。
  1. 擷取目標畫面的 **預設靜止態**（整頁首屏）。
  2. 擷取 **互動展開態**（按鈕按下態、抽屜／詳情頁開啟、頁籤切換）。
  3. 擷取 **極限窄屏／長字態**（375px 下長數字與多字標籤）。
  4. 確認 `#cm-title` 標題畫面未受污染（無樣式外溢）。

### Step 4：執行客觀自動化與視覺核查
在瀏覽器中同時核查以下 4 類硬指標：

1. **Console 零錯誤**：`console.error` = 0、`pageerror` = 0、無未捕獲 Promise rejection、無 404 資源缺失。
2. **版面零爆框（UI）**：
   - `document.documentElement.scrollWidth <= window.innerWidth`
   - 目標文字元素無意外裁切（檢查 `scrollWidth > clientWidth` / 垂直遮擋）
   - 相鄰按鈕／膠囊 BoundingBox 零重疊，可點擊控制項的實際觸控區寬、高均 `>= 44px`
   - 檢查「只有可點擊按鈕有粗黑框＋底陰影」，非互動標籤已去框。
3. **打擊節奏與可讀性（VFX）**：
   - 慢動作下肉眼可清楚分辨五段式節奏，無純直線等速僵硬位移。
   - 在草地背景上核心夠亮不發灰、在暗色背景上無髒邊鋸齒或過曝白塊。
   - 單招同屏活體粒子未突破品質上限。記錄裝置、瀏覽器、畫質、場景、角色數、招式、暖機與取樣時間，同條件重測並比較改動前後的 FPS 與幀時間分布，依既有效能門檻判定。桌面模擬不能代替手機實機驗收。
4. **零記憶體與物件洩漏**：
   - 招式結束冷卻後：`kit.live === 0`、`pieces.live === 0`、`pixelHits.live === 0`、`motes.live === 0`。
   - 同場景暖機後重複相同批次的觸發、冷卻與卸載。逐批記錄 `live`、舞台節點數、池容量及可取得的記憶體讀數（含 `performance.memory` 支援時的 JS Heap 增量）。`live` 須歸零，節點與池須回到基準或符合既定上限，持續累增列為缺陷。

### Step 5：輸出缺陷清單、修訂與重驗
每輪驗收產出以下精簡表單：

```markdown
### Visual QA Round <1|2|3> 或 Fix pass <1|2>
- Viewport: 375x812 | Target: <URL> | Artifacts: <截圖/錄影路徑>
- Console Errors: 0 | Overflow: PASS/FAIL | Leak Check (live=0): PASS/FAIL

| # | 嚴重度 (P0/P1/P2) | 區域 / 時間點 | 實測現象 | 預期標準 | 修正動作 |
|---|---|---|---|---|---|
| 1 | P0 | ... | ... | ... | ... |
```

- **終止條件**：
  - 僅當**所有適用硬性檢查均有證據通過，且 P0 = 0、P1 = 0** 才可判為 PASS。未執行或無法量測須據實標記，不得算作通過。
  - 未滿 3 輪時，依缺陷清單修訂並重驗。第 3 輪後停止主觀調整，只能在原授權範圍內修復第 3 輪結束前已列入清單、可重現，且由量測判定的缺陷：Console 錯誤、溢位或裁切、重疊、觸控區小於 44px、`live` 未歸零。靠肉眼判斷的項目（節奏、亮度、構圖、去框）不在此列。這類修復全部合計最多 2 次，每次修復後重驗，若無進展、需改變設計決策或超出授權，立即停止並報告。
  - 彙報各輪前後對比、Artifact 路徑、量測與重驗結果，列出剩餘問題供使用者決策。
