# 飼育籠重製第一批：小健身房、等候室（2026-12-22）

Owner 2026-12-22：「好，開始做第一批，等候室和小健身房」。

## 模型

- **來源**：全部由 `scripts/build-cage-batch1-maps.py` 在 Blender 5.2 無介面建模、烘焙、輸出，沒有外部素材，也沒有取用 ROM 或研究素材。等候室地板的 Logo 是遊戲自己的英文標題圖 `assets/production/title-multilingual-r1/logo-en.png`，原圖沒有更動。腳本可以重跑，之後要改細節就改腳本。
- **小健身房** `field_cm34_01.glb`：`2d91a280a34f07b26cb8f0a0ef307f7580baa73a4edaadc21124d21bfd7ef687`，473,616 bytes。
- **等候室** `field_cm28_01.glb`：`85df88cd78617d93d4c95702da4855434cd349e068159580b3f8f55afd5e1add`，632,944 bytes。
- **結構**：
  - `<fieldId>-runtime-static`：地板，node 0，不壓縮。支撐面照它的頂點核對，角點和原本完全相同。
  - `<fieldId>-set-props`：家具，不算地面。`cageLights` 是燈的位置，`cageWater` 是飲水機的水。
  - `…-glow`：傍晚後會亮的部分。
  - `…-bag`：沙包，原點在吊鉤上，所以能擺動。米白帶上下各縫一圈紅線，不放腳印（Owner 2026-12-23）。紅線是另外的小物件 `SEW`，借用沙包的深紅色，不佔貼圖位置，所以其他器材的貼圖沒有變。
  - `…-rim-joint-e#`：健身房邊條，和同型籠相鄰時會隱藏。
- **等候室地板**（Owner 2026-12-22 選定）：英文 Logo 直接印在地磚上，橫放，不鋪地毯。照地面真實比例，不為了好讀而拉高；去掉反光，只用八個平面色。磚縫和米色角磚不穿過 Logo（Owner 2026-12-23），Logo 裡只留很淡的地板磨損紋，看起來是印上去的，不是貼上去的。坐墊離 Logo 遠一點，位置同時寫在 `CUSHIONS` 和 `ranchCagePropUse.js`，要改就一起改。
- 可走資料、容量、訓練數值、價格都沒有改。高家具只放在不可走的格子上。

## 夥伴會用家具

- 規則：`src/championship/raising/ranchCagePropUse.js`。夥伴每過 40 到 60 秒的日常，下一次閒下來就去用一次家具（等候室約佔 15% 的時間，小健身房約 7%）。不抽亂數，也不改任何數值或存檔。輪到訓練時先訓練，等候室本來就不能訓練，所以不受影響。使用中的夥伴可以撫摸，打掃機器人不會載走牠。
- 小健身房打沙包，一次三下，一次一位；疲累或不舒服的夥伴不打。等候室可以趴在坐墊上，或去飲水機喝水。
- 點沙包：沙包會晃一下，同一籠最近的空閒夥伴會過來打。

## 畫面和聲音

- `src/championship/presentation/ranchCageProps.js`：沙包擺動、打擊火花、水泡、燈光。燈光每籠只多一次繪製，並裁在地板範圍內。
- 「減少動態」開啟時沙包不擺動、沒有火花；省電畫質沒有火花。
- 聲音沿用現有 CC0 音效，在 `arcadeFx.js` 的 `propSounds` 調整音高和音量。

## 換模型後要更新

三維清單、支撐面指紋 `SUPPORT_METADATA_SHA`、商店與編輯器圖片、`cage-ui-three.v1.json`、`cage-ui.map.v1.json`、`PUBLIC_MAP_RENDER_SOURCES`、兩份發布合約。`tests/fixtures/ranch-v4/` 是固定在 2026-12-22 的舊紀錄，不用跟著改。
