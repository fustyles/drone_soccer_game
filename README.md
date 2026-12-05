# 無人機足球 模擬遊戲

作者：法蘭斯 (台灣高雄)　
網站：https://github.com/fustyles

在瀏覽器裡練習無人機足球的 3D 模擬遊戲：自由飛行、AI 對戰、多人同機對戰、FAI 正式賽制、競速關卡與區網連線對戰。支援鍵盤、平板／手機觸控、USB 遊戲手把，以及接 PS2 手把的藍牙／序列埠控制板。

共 76 個遊戲網頁，每個都是獨立的單一 html 檔，不需要安裝。

## 開始玩

- **線上**：開啟遊戲選單 https://fustyles.github.io/drone_soccer_game/
- **離線**：下載整個資料夾，用瀏覽器開啟 `index.html`。每個版本資料夾內附 `lib/three`（3D 引擎），沒有網路也能玩；只拿單一 html 檔時會自動改從網路載入 3D 引擎

## 操控方式（資料夾）

| 資料夾 | 版本 | 需要 | 瀏覽器 |
|---|---|---|---|
| [Keyboard/](Keyboard/) | 鍵盤／觸控版 | 電腦鍵盤，或平板／手機觸控 | 任何新版瀏覽器 |
| [GamePad/](GamePad/) | USB 手把版 | USB 或藍牙遊戲手把，每位玩家一支 | Chrome／Edge（建議） |
| [WebBluetooth/](WebBluetooth/) | 藍牙控制板版 | 控制板（ESP32、HM-10、JDY 等 BLE 透傳模組）＋ PS2 手把 | Chrome／Edge（電腦、Android） |
| [WebSerial/](WebSerial/) | 序列埠控制板版 | 控制板（Arduino、ESP32 等，USB 連接電腦）＋ PS2 手把 | 電腦版 Chrome／Edge |

各版本的注意事項：

- **鍵盤／觸控版（Keyboard）**：任何新版瀏覽器都能玩（Chrome、Edge、Safari、Firefox）；多人同機對戰時，所有玩家共用同一個鍵盤，各用一組按鍵；區網連線版需要下載整個資料夾到電腦執行（見下方說明）
- **USB 手把版（GamePad）**：建議使用 Chrome 或 Edge；瀏覽器最多同時讀 4 支手把；超過 4 位玩家時執行資料夾內「手把橋接／啟動手把橋接.bat」（需要 Python）；從網路開啟本頁時，瀏覽器可能詢問是否允許存取本機網路（手把橋接用），請按允許
- **藍牙控制板版（WebBluetooth）**：需使用 Chrome 或 Edge（電腦或 Android）；iPhone／iPad 不支援 Web Bluetooth；進入遊戲後點「手把」→「連接控制板」選擇裝置；PS2 手把需開啟 ANALOG 類比模式（紅燈亮）
- **序列埠控制板版（WebSerial）**：需使用電腦版 Chrome 或 Edge；控制板每行送出「左X,左Y,右X,右Y」（0～255），傳輸速率 115200；PS2 手把需開啟 ANALOG 類比模式（紅燈亮）

## 遊戲列表

同一個遊戲在每個資料夾都有一份，只差在操控方式。

### 入門練習

先熟悉起飛、定高、轉向與移動

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | USB 手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 自由練習 | 可選前鋒機或防守機，在正式球場自由飛行、熟悉操控。 | 1 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_practise.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_practise.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_practise.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_practise.html) |
| 無人機競技場 | 基本飛行場地，附姿態儀與遙測數據，練習油門、定高與各方向移動。 | 1 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_racing_base.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_racing_base.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_racing_base.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_racing_base.html) |

### 單人挑戰 AI

一位玩家對抗電腦控制的無人機

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | USB 手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 前鋒機挑戰 | 操控前鋒機穿越對方球門得分，對手是 2 台 AI 守門機；可選難度與隊伍。 | 1 人、AI 對手 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition.html) |
| 防守機挑戰 | 操控防守機和 AI 隊友一起守門，攔截並彈開來襲的 AI 前鋒機。 | 1 人、AI 對手 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_defense.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_defense.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_defense.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_defense.html) |

### 多人同機對戰

同一台電腦分割畫面，多位玩家一起玩

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | USB 手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 雙人對戰：前鋒 vs 防守 | 玩家 1 操控紅隊前鋒機進攻，玩家 2 操控藍隊防守機攔截。 | 2 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_ad.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_ad.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_ad.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_ad.html) |
| 雙人合作防守 | 兩位玩家各操控一台防守機，合力阻擋 AI 前鋒機；可選 AI 難度。 | 2 人、合作、AI 對手 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_dd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_dd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_dd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_dd.html) |
| 三人對戰：1 前鋒 vs 2 防守 | 一位玩家當前鋒機，另外兩位玩家當防守機聯手攔截。 | 3 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add.html) |
| 3v3：玩家隊 vs AI 隊 | 藍隊 3 台（1 前鋒 + 2 防守）由三位玩家操控，對戰 AI 紅隊。 | 3 人、AI 對手 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai.html) |
| 3v3 六人對戰 | 紅藍兩隊各 3 台無人機，六位玩家完整 3 對 3 比賽。 | 6 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd.html) |

### FAI 正式賽制

依 FAI 無人機足球規則：三局兩勝、局間休息、罰球與點球大戰

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | USB 手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| FAI 賽制：玩家隊 vs AI 隊 | 三位玩家組成藍隊對戰 AI 紅隊，完整正式賽流程。 | 3 人、AI 對手、FAI | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai_realgame.html) |
| FAI 賽制：六人對戰 | 紅藍兩隊各 3 位玩家，依正式規則三局兩勝。 | 6 人、FAI | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd_realgame.html) |

### 競速關卡

穿越障礙計時挑戰

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | USB 手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 高低環競速 | 3 個關卡（新手到高手），依序穿越高低不同的環圈，通過最後一環即完賽；中途降落可再起飛繼續。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_1.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_1.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_1.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_1.html) |
| 立體迷宮競速 | 3m 立方的水管晶格迷宮，易／中／難三種格數，從入口穿到對角出口；可選撞網回彈或碰壁即失敗。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_2.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_2.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_2.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_2.html) |
| 九宮格競速 | 依 1→9 順序穿越九宮格框，6 個關卡跳躍距離逐步加大。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_3.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_3.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_3.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_3.html) |
| 單軌隧道穿越 | 唯一路徑的水管隧道，6 個關卡場地由 3m 擴大到 8m 立方；可選撞網回彈或碰壁即失敗。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_4.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_4.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_4.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_4.html) |

### 區網連線對戰

每位玩家一台電腦（或平板、手機），另一台電腦當主機觀戰

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | USB 手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 連線：玩家隊 vs AI 隊 | 藍隊 3 位玩家各用一台裝置，對戰 AI 紅隊。 | 3 人、AI 對手、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai_lan.html) |
| 連線：FAI 賽制 vs AI 隊 | FAI 正式賽流程，藍隊 3 位玩家連線對戰 AI 紅隊。 | 3 人、AI 對手、FAI、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai_realgame_lan.html) |
| 連線：3v3 六人對戰 | 紅藍兩隊 6 位玩家各用一台裝置對戰。 | 6 人、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd_lan.html) |
| 連線：FAI 賽制六人對戰 | FAI 正式賽流程，6 位玩家連線對戰。 | 6 人、FAI、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd_realgame_lan.html) |

- 區網連線版不能直接從網路開啟（瀏覽器會擋下網頁連到區網內的電腦），請下載整個資料夾到每台電腦，在本機開啟網頁
- 主機電腦執行該資料夾內的 start_lan_server.bat（需要 Python 3），其他電腦輸入主機畫面上顯示的位址
- 手把、藍牙控制板、序列埠控制板三種版本可混在同一場；鍵盤版只能和鍵盤版同一場
- 同一個區網可同時進行多場比賽，每場用不同的「場地名稱」
- 詳細步驟請看資料夾內的「連線版使用說明.txt」

## 共通操控（鍵盤）

| 按鍵 | 功能 |
|---|---|
| W／S | 油門上升／下降（放開維持高度） |
| A／D | 向左／向右偏航旋轉 |
| 方向鍵 | 前進、後退、左右側滾 |
| T／L | 一鍵起飛／降落 |
| C | 切換鏡頭視角 |
| R | 重設 |
| M | 靜音 |
| B | 切換有刷／無刷馬達（在地面時；預設有刷） |
| G | 切換速度檔位（低／中／高；預設低速） |

鍵盤多人同機版每位玩家使用不同的一組按鍵（開始畫面有完整按鍵表），馬達與檔位改用 Shift+B／Shift+G，全隊共用同一設定；區網連線版每位玩家都用上表的按鍵，馬達與檔位由主機設定。平板、手機會顯示虛擬搖桿。

## 資料夾結構

```
index.html       遊戲選單網頁
Keyboard/        鍵盤／觸控版（每個版本資料夾都含區網連線版 *_lan.html、lan_server.py、start_lan_server.bat、連線版使用說明.txt）
GamePad/         USB 手把版（另含「手把橋接」程式、UsbTreeView）
WebBluetooth/    藍牙控制板版
WebSerial/       序列埠控制板版
  └ lib/three/   每個版本資料夾各一份 three.js r128
tools/           維護用程式（共用程式同步、圖示、樣式、連線版與本頁產生器）
維護說明.md       開發與維護說明
```

## 使用的第三方程式庫

- [three.js](https://threejs.org/) r128（MIT 授權）：3D 繪圖引擎

圖示為自製 SVG，字型使用作業系統內建字型。
