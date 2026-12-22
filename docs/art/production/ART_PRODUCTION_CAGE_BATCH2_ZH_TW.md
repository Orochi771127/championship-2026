# 飼育籠重製第二批：健身房、道場（2026-12-22）

Owner 2026-12-22：「好，繼續做健身房和道場」，看過畫面後：「OK繼續吧」。

## 模型

- **來源**：`scripts/build-cage-batch2-maps.py` 在 Blender 5.2 無介面建模、烘焙、輸出；共用工具在 `scripts/ranch_cage_kit.py`。沒有外部素材，也沒有取用 ROM 或研究素材。
- **健身房** `field_cm05_01.glb`：`00887b592c7e3129f60965a5c30df359d56826da2b45f9768eccebba72c5c322`，772,652 bytes。
- **道場** `field_cm04_01.glb`：`3d3a7db2d9c604be448ef084060eda748e90b396d506dd2171b2bb62fa2e117a`，484,948 bytes。
- **結構**和第一批相同：`<fieldId>-runtime-static` 是地板，`<fieldId>-set-props` 是家具。會動的部分各自一個節點，`userData.cageProp` 寫動法、`propId` 寫是哪一件：

| 動法 | 家具 | 動作 |
|---|---|---|
| `bag` | 兩個沙包 | 從吊鉤擺動 |
| `belt` | 三台跑步機 | 履帶照 `pitch` 滑動 |
| `wheel` | 四台腳踏車 | 飛輪轉動 |
| `spin` | 木人樁 | 繞柱子轉，最後回到原來的角度 |
| `sway` | 稻草對手 | 從腳往後彎再彈回 |
| `drum` | 太鼓 | 鼓皮一震，外面一圈波紋 |

## 可走的格子

- 遊戲用的是 `ranch-three-ground.r1.json`，那是照舊模型的家具算的。換了模型就要重算，否則舊家具的位置會留下看不見的牆。
- 重算：`blender -b --factory-startup --python scripts/update-ranch-three-ground.py -- field_cm04_01 field_cm05_01 field_cm34_01`。從原始地面資料出發，只有 12 到 45 公分高的家具蓋住八分之一格以上才算擋路。
- 結果：健身房和小健身房沒有多擋任何一格，道場只擋木人樁腳邊的一格。小健身房是第一批換的模型，這次一起補算。
- 原始地面資料、容量、訓練數值、價格、存檔都沒有改。

## 夥伴會用家具

- 位置和規則在 `src/championship/raising/ranchCagePropUse.js`。`mount` 只影響畫的位置（站上履帶、坐上車），夥伴本身仍站在旁邊的格子。
- 一件家具一次一位。疲累或不舒服的夥伴只喝水。輪到訓練時先訓練。
- 點家具：最近的空閒夥伴會過來用。大家都在忙時，最近的一位忙完就去，8 秒內有效。這條規則第一批的兩間也適用。

## 畫面和聲音

- `src/championship/presentation/ranchCageProps.js`。「減少動態」開啟時全部不動；省電畫質沒有火花和汗珠。
- 聲音沿用現有 CC0 音效，在 `arcadeFx.js` 的 `propSounds` 調整音高和音量。
- 舊健身房地板的調色著色器（`gym-rubber`）已移除，新地板的顏色直接烘焙在模型裡。
