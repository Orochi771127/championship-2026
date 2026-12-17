# HIVEMIND ｜《網線拍檔》本機協作

由一位整合者負責一批任務，以已授權的範圍、驗收清單及原始證據協調工作。單一功能預設單人完成。分開查證互不依賴的資料、角色或語言。涉及同一份檔案、帳號或存檔契約，先安排寫入順序。需要分派時，按當前工作階段的授權和工具限制處理。此工具本身不啟動模型、不提交、不連網、不發布。

## 開新對話及自動比較

Codex 和 Claude 以本倉庫的 AGENTS.md、CLAUDE.md 為入口。每個對話先執行 `node scripts/hivemind.mjs start`。這個指令只讀取本地狀態，回傳目前分支、未結案項目摘要與量測進度。跨工作樹協調時先用 brief 讀完整範圍。此流程不安裝全域 hook，不要求繞過客戶端的信任審查。

- 授權的開發工作由 Agent 依下節自動 plan、claim、handoff、close。每個 PR 用一個 ID。已設定本機追蹤時，claim 同時建立對話連結。讓該命令正常回傳 JSON，不要捨棄 link 欄位。在相同分支接手的新對話、額外的審查對話或同一對話的下一個 PR，先到對應工作樹執行 `node scripts/hivemind.mjs begin`。這只連結計量，不能授予編輯權。
- 查詢進度使用 `node scripts/hivemind.mjs compare`。尚未設定的機器只會看到 inactive。沒有設定的 checkout 不會自行掃描對話。私有報告、對話路徑、量測連結、排程及本機基準均留在版本庫外。測試使用合成紀錄。
- 本批採用使用者同意啟用的 Windows 使用者工作排程。執行經審查的本機副本，每十分鐘只讀 GitHub main 及指定 PR 資訊。登入期間運作，電腦休眠或離線會在下次可用時補登。排程只讀本機已安裝的工具與帳號狀態，不呼叫模型。GitHub 請求只含版本庫、版本或 PR 編號。
- 自整合合併提交之後，依 main 第一父系取最早十筆標準 merge 或帶 PR 編號的 squash。直接提交、本次工具整合與未合併工作不占名額。branch 加時間窗連結至本機 Codex、Claude 的專案工作紀錄，有明確 link 或執行緒關聯時優先使用。子工作依開啟時的上層任務分配。沒有連結時以分支推定並標示。指紋僅供重播核對，無法還原訊息內容。
- comparison.json 依相同十組基準顯示總流量、扣除快取讀取、子任務流量、工具呼叫與活動分鐘。十組均有可用資料且最後一組合併滿十分鐘才顯示增減百分比。未找到或解析失敗不當零、不拿第十一筆替補。完成後停止讀取後續工作。明確連結有助歸屬，無法證明完整涵蓋未登記對話、遠端機器、刪除的紀錄或其他付費服務。
- 使用者可在 Windows 工作排程器停用「Championship-HIVEMIND-Next10」。heartbeat.json 記錄最近執行時間與結果，失敗時先核對 GitHub CLI、基準指紋及工作目錄。比較結果是不同樣本間的描述統計，不能單靠它宣稱品質不變、節省金額或因果效果。

## 開始

使用 Node 22+ 和 Git。在目標工作樹根目錄執行。若該分支尚無腳本，可將 $hm 改為工具 checkout 的絕對入口路徑。指令對目前工作目錄生效。

```powershell
$hm = 'scripts/hivemind.mjs'
node $hm doctor
node $hm board
node $hm history 10
```

- 先核對遠端與本機 origin/main。doctor 只讀本機追蹤分支，remoteChecked 固定為 false。使用基於該基準的獨立乾淨 worktree。唯讀小問題無須登記。
- 在目前的 Championship 工作區，共用狀態預設在產品倉庫旁的 HIVEMIND-local。其他位置預設在個人目錄下，依 Git 共用目錄分開。可設環境變數 HIVEMIND_HOME 指向同一台電腦的倉庫外私人資料夾。需支援硬連結的本機檔案系統。不同 home 的任務不相互鎖定。
- 機器可讀的成功結果為 stdout JSON。--help 給人閱讀，加 --json 可讀 JSON。失敗為 stderr 的 {"error":"..."} 並回傳非零。plan 的 blocks 非空時，預檢仍成功，canClaim 為 false，claim 則會拒絕。
- 登記只保護參與這本任務簿的寫入者。未登記工作、其他 Git 用戶或模型不會被攔截。無背景排程，board 每次重查證據，render 更新離線網頁。請勿把紀錄、路徑或報告發到公開站台。

## 一批工作的操作順序

1. 從本批指令逐字保留重要限制。另存 task.json 在本機資料夾，填入 doctor 的完整 base。檔名需為相對於 Git 根目錄的明確路徑，目錄與萬用字元不作範圍。唯讀任務用空陣列。授權由本次指令決定，舊任務不得授予新任務發布權。
2. 先讀 plan 的風險與依賴，再 claim。發生重疊就改排順序或交回同一整合者。不同工作樹的帳號、連線及主要存檔路徑也有保守的共同寫入限制。登記後若範圍改變，以有原因的 withdraw 結束舊登記，另開 ID 並重新核對工作差異。
3. 實作完成後，在原工作樹用 handoff 登錄驗收，傳回 brief。預設只傳結果、例外、證據路徑及雜湊。需要查證時再開原件。不得因摘要省略失敗項、原始限制或必要檢查。
4. 整合者複核證據與最新差異後使用 close。只代表按申報項目本機結案。程式驗的是檔案身分與一致性，證據內容是否足夠仍由審查者負責。若為依賴任務，結案只證明交接狀態，需另外確認成果已在目標工作樹可用。

範例僅說明格式，須依當批目標填寫。

```json
{
  "id": "arena-audit-01",
  "title": "3v3 事件唯讀檢查",
  "owner": "arena-review",
  "base": "<40 字元 SHA>",
  "writes": [],
  "rules": ["唯讀，不碰正式存檔，不推送或發布"],
  "checks": ["trigger", "audio-review"],
  "depends": []
}
```

```powershell
node $hm plan task.json
node $hm claim task.json --dry-run
node $hm claim task.json
node $hm brief arena-audit-01
```

task.json 和 result.json 必須放在 worktree 外，指令範例請換成適用的路徑。編號 REV 取自對應任務上次回傳的 revision，以下數字為示意。

```json
{
  "summary": "觸發事件已檢查，完整影音待驗。",
  "exceptions": ["PB-262 需要單獨核對特殊觸發事件"],
  "results": {
    "trigger": {"status":"pass", "file":"D:/QA/trigger.json"},
    "audio-review": {"status":"unknown"}
  },
  "metrics": {"nonRead":null,"cacheRead":null,"minutes":null,"childLogs":null,"toolBytes":null},
  "next": "審閱原始影音並核對命中時間"
}
```

```powershell
node $hm handoff arena-audit-01 1 result.json
node $hm brief arena-audit-01
node $hm handoff arena-audit-01 2 reviewed.json
node $hm close arena-audit-01 3
node $hm render
```

- 檢查值 pass 要附本機絕對檔案路徑。fail 或 unknown 會進 blocked 並保留範圍。全部 pass 進 review。close 前重驗檔案、工作分支、HEAD 與 origin/main。內容、基準、證據異動時先重新確認，不把過期結果沿用到新基準。
- 結案或撤回才釋放範圍。撤回用 `node $hm withdraw arena-audit-01 2 "基準變動，重新排程"`，保留記錄，不更動工作檔。寫入命令可加 --dry-run。兩者都不會修改遊戲、Git 或其他代理的狀態檔。
- 實際工作請依範圍分列自動測試、正常玩家流程、375×812、橫屏、影音、實體 iPhone、來源及權限。未驗填 unknown。已完成的其他項目不能代替缺項。授權、PR、CI、線上雜湊與實機結果另外核對。
- 登記記錄按 revision 追加，遇到相同序號競爭時重新讀取，禁止直接修改事件檔。任務內容和證據請勿夾帶帳密或私密資料。工具不分析錄影音的實質內容。

## 成本量測與再驗證

```powershell
node $hm meter windows-one.json
node $hm audit windows-batch.json
node --test tests/championship-hivemind-cases.mjs
```

meter 適用單一任務，來源清單示意如下。每筆 ranges 是 [分組, 起始行, 結束行]，行號從 1 起且包含兩端，單項分組固定 1。同檔的片段依序填在同一筆，不可重疊。子任務另列並標明 sub。請只列使用者授權的相關本機紀錄。沒有記錄時，保留未量測。

```json
{"sources":[{"kind":"claude","path":"D:/private/run.jsonl","ranges":[[1,12,89]],"sub":false}]}
```

- 手動確認任務交界。Claude 按 requestId 與 message.id 去重，同一回覆的多個區塊取各項最大值。Codex 使用 kind 等於 codex 的區段，逐筆取累積 total_token_usage 的增量，排除各區段外的用量。區段應包含最後用量回報。請勿把 reasoning 再加一次。子任務是合計的一部分。若來源本身已合併子開銷，不再另列。
- meter 回傳 metrics，填入同批回條。brief 與 meter 對高於本機基準第 75 百分位的項目提供提醒。這是提示，不降低品質或自動中止工作。
- audit 另需 base 與 titles，例如 {"base":"<SHA>","titles":{"515":"3v3 翻譯"},"sources":[...]}。分組改為 PR 號碼。取該版本第一父系最近相同數量的標準 Merge pull request 提交，與第一父提交相比計入 src/ 共用檔案。未含 squash、尚未合併或未被選入的工作。用量依所選時間片歸屬，與帳單有別。工具結果量計 UTF-8，圖片含編碼字元。活動分鐘只加總同組相鄰計量點不超過 5 分鐘的間隔。重複指令與共用檔案僅供檢視。
- audit 只輸出統計、檔案清單與來源行段指紋。需要改用新基準時，先審核輸出，再保留舊基準並把新檔放在本機資料夾的 baseline.json。保留行段清單供重跑，禁止提交本機資料。render 讀取基準及登記狀態，沒有基準仍能使用任務簿。
- 以後用同類工作比較每項通過驗收的非快取讀取量、交付時間、需要製作人補充的次數、漏驗與回歸。先保持驗收範圍一致，再評估精簡交接是否有效。不要按總流量直接推算金額或節省率。
