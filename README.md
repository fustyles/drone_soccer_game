# 無人機足球 模擬遊戲

作者：法蘭斯 (台灣高雄)　
網站：https://github.com/fustyles

在瀏覽器裡練習無人機足球的 3D 模擬遊戲：自由飛行、AI 對戰、多人同機對戰、FAI 正式賽制、競速關卡與區網連線對戰。支援鍵盤、平板／手機觸控、USB 或藍牙連線的遊戲手把，以及接 PS2 手把的藍牙／序列埠控制板。

共 80 個遊戲網頁，每個都是獨立的單一 html 檔，不需要安裝。另附「無人機積木飛控（Blockly）」與「FPV 穿越闖關」（見下方說明）。

## 開始玩

- **線上**：開啟遊戲選單 https://fustyles.github.io/drone_soccer_game/
- **離線**：下載整個資料夾，用瀏覽器開啟 `index.html`。每個版本資料夾內附 `lib/three`（3D 引擎），沒有網路也能玩；只拿單一 html 檔時會自動改從網路載入 3D 引擎

## 無人機積木飛控（Blockly）

拖拉積木寫程式，讓無人機在 3D 場地照著飛。檔案放在本專案的 `Blockly/` 資料夾，跟對戰遊戲在同一個專案裡。

### 開始玩

- **線上**：開啟 https://fustyles.github.io/drone_soccer_game/Blockly/index.html
- **離線**：下載整個資料夾，用瀏覽器開啟 `Blockly/index.html`。資料夾內附 `lib/three`（3D 引擎），沒有網路也能玩；只拿單一 html 檔時會自動改從網路載入 3D 引擎

## FPV 穿越闖關

獨立網頁：自己設計 FPV 穿越賽道，再用鍵盤、PS2 控制板或遊戲手把（USB 或藍牙）飛行計時。可從積木飛控模擬器上方的「🏁 FPV 闖關」按鈕開啟。

- **線上**：開啟 https://fustyles.github.io/drone_soccer_game/Blockly/fpv.html

## 操控方式（資料夾）

| 資料夾 | 版本 | 需要 | 瀏覽器 |
|---|---|---|---|
| [Keyboard/](Keyboard/) | 鍵盤／觸控版 | 電腦鍵盤，或平板／手機觸控 | 任何新版瀏覽器 |
| [GamePad/](GamePad/) | 遊戲手把版 | USB 或藍牙遊戲手把，每位玩家一支 | Chrome／Edge（建議） |
| [WebBluetooth/](WebBluetooth/) | 藍牙控制板版 | 控制板（ESP32、HM-10、JDY 等 BLE 透傳模組）＋ PS2 手把 | Chrome／Edge（電腦、Android） |
| [WebSerial/](WebSerial/) | 序列埠控制板版 | 控制板（Arduino、ESP32 等，USB 連接電腦）＋ PS2 手把 | 電腦版 Chrome／Edge |

各版本的注意事項：

- **鍵盤／觸控版（Keyboard）**：任何新版瀏覽器都能玩（Chrome、Edge、Safari、Firefox）；虛擬搖桿的出現時機：用手機、平板（含 iPad）開啟時自動出現在畫面最底部左右兩角（左搖桿：上推上升、下拉下降、左右偏航旋轉；右搖桿：前後左右移動），同時隱藏底部的飛行數據面板，避免擋住球機；用電腦開啟時（含以滑鼠操作的觸控筆電）不顯示，改用鍵盤操控；虛擬搖桿可在遊戲中切換美國手／日本手：點兩個搖桿中間的「美國手」按鈕即可切換（日本手：左搖桿前後＋偏航、右搖桿升降＋左右），所有遊戲共用；多人同機對戰時，所有玩家共用同一個鍵盤，各用一組按鍵；區網連線版可用手機 App 當伺服器直接開啟，或下載整個資料夾到電腦執行（見下方說明）
- **遊戲手把版（GamePad）**：建議使用 Chrome 或 Edge；瀏覽器最多同時讀 4 支手把；超過 4 位玩家時執行資料夾內「手把橋接／啟動手把橋接.bat」（需要 Python）；從網路開啟本頁時，瀏覽器可能詢問是否允許存取本機網路（手把橋接用），請按允許；手把 R1（RB）起飛、R2（RT）降落，按一下觸發一次，同時按視為沒按；美國手（預設：左搖桿升降＋偏航、右搖桿前後＋左右）／日本手（左搖桿前後＋偏航、右搖桿升降＋左右）在「搖桿設定」（校正）面板切換，所有遊戲共用
- **藍牙控制板版（WebBluetooth）**：需使用 Chrome 或 Edge（電腦或 Android）；iPhone／iPad 不支援 Web Bluetooth；控制板經藍牙 UART（BLE 透傳，例如 ESP32 的 Nordic UART 服務、HM-10／JDY 模組的 FFE0／FFE1）送出「左X,左Y,右X,右Y」（0～255）；每筆可用換行結尾，也可以一次通知送一筆不加換行；可再加送按鍵「,R1,R2,L1,L2」（只認 1 為按下，可不送）：R1 起飛、R2 降落、L1 教練接管，L2 在「多旋翼機術科測驗」當作口誦；只支援 BLE 低功耗藍牙，HC-05／HC-06 這類傳統藍牙模組無法使用；進入遊戲後點「手把」→「連接控制板」選擇裝置；PS2 手把需開啟 ANALOG 類比模式（紅燈亮）；美國手／日本手在「搖桿設定」面板切換：切成日本手時，收到的「左X,左Y,右X,右Y」自動對調成「左X,右Y,右X,左Y」，控制板程式不用改
- **序列埠控制板版（WebSerial）**：需使用電腦版 Chrome 或 Edge；控制板每行送出「左X,左Y,右X,右Y」（0～255），傳輸速率 115200；可再加送按鍵「,R1,R2,L1,L2」（只認 1 為按下，可不送）：R1 起飛、R2 降落、L1 教練接管，L2 在「多旋翼機術科測驗」當作口誦；PS2 手把需開啟 ANALOG 類比模式（紅燈亮）；美國手／日本手在「搖桿設定」面板切換：切成日本手時，收到的「左X,左Y,右X,右Y」自動對調成「左X,右Y,右X,左Y」，控制板程式不用改

## 遊戲列表

同一個遊戲在每個資料夾都有一份，只差在操控方式。

### 入門練習

先熟悉起飛、定高、轉向與移動

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 自由練習 | 可選前鋒機或防守機，在正式球場自由飛行、熟悉操控。 | 1 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_practise.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_practise.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_practise.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_practise.html) |
| 無人機競技場 | 基本飛行場地，附姿態儀與遙測數據，練習油門、定高與各方向移動。 | 1 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_racing_base.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_racing_base.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_racing_base.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_racing_base.html) |

### 單人挑戰 AI

一位玩家對抗電腦控制的無人機

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 前鋒機挑戰 | 操控前鋒機穿越對方球門得分，對手是 2 台分工的 AI 防守機（保守機守門、積極機盯人並伺機衝撞）；可選難度與隊伍。可開教練機模式。 | 1 人、AI 對手、教練機 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition.html) |
| 防守機挑戰 | 操控防守機和 AI 隊友一起守門（AI 隊友在門口守門，你上前盯防），攔截並彈開來襲的 AI 前鋒機。可開教練機模式。 | 1 人、AI 對手、教練機 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_defense.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_defense.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_defense.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_defense.html) |

### 多人同機對戰

同一台電腦分割畫面，多位玩家一起玩

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 雙人對戰：前鋒 vs 防守 | 玩家 1 操控紅隊前鋒機進攻，玩家 2 操控藍隊防守機攔截。 | 2 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_ad.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_ad.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_ad.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_ad.html) |
| 雙人合作防守 | 兩位玩家各操控一台防守機，合力阻擋 AI 前鋒機；可選 AI 難度。 | 2 人、合作、AI 對手 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_dd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_dd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_dd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_dd.html) |
| 三人對戰：1 前鋒 vs 2 防守 | 一位玩家當前鋒機，另外兩位玩家當防守機聯手攔截。 | 3 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add.html) |
| 3v3：玩家隊 vs AI 隊 | 藍隊 3 台（1 前鋒 + 2 防守）由三位玩家操控，對戰 AI 紅隊。 | 3 人、AI 對手 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai.html) |
| 3v3 六人對戰 | 紅藍兩隊各 3 台無人機，六位玩家完整 3 對 3 比賽。 | 6 人 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd.html) |

### FAI 正式賽制

依 FAI 無人機足球規則：三局兩勝、局間休息、罰球與點球大戰

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| FAI 賽制：玩家隊 vs AI 隊 | 三位玩家組成藍隊對戰 AI 紅隊，完整正式賽流程。 | 3 人、AI 對手、FAI | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai_realgame.html) |
| FAI 賽制：六人對戰 | 紅藍兩隊各 3 位玩家，依正式規則三局兩勝。 | 6 人、FAI | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd_realgame.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd_realgame.html) |

### 競速關卡

穿越障礙計時挑戰

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 高低環競速 | 3 個關卡（新手到高手），依序穿越高低不同的環圈，通過最後一環即完賽；中途降落可再起飛繼續。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_1.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_1.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_1.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_1.html) |
| 立體迷宮競速 | 3m 立方的水管晶格迷宮，易／中／難三種格數，從入口穿到對角出口；可選撞網回彈或碰壁即失敗。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_2.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_2.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_2.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_2.html) |
| 九宮格競速 | 依 1→9 順序穿越九宮格框，6 個關卡跳躍距離逐步加大。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_3.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_3.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_3.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_3.html) |
| 單軌隧道穿越 | 唯一路徑的水管隧道，6 個關卡場地由 3m 擴大到 8m 立方；可選撞網回彈或碰壁即失敗。 | 1 人、計時 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_racing_4.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_racing_4.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_racing_4.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_racing_4.html) |

### 術科測驗模擬

依民航局 AC 107-005D 練習遙控無人機專業操作證（多旋翼機）術科測驗

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 多旋翼機術科測驗 | 基本級（未達 2 公斤、級別 I）、高級第一～三組與屆期換證（25 公斤以上，級別 II／III）：真實比例考場、考試機與風，飛行前後檢查、設定飛行任務、四面停懸、8 字、矩形航線、側飛、五邊、緊急返航與口頭問答，自動評分並產生術科測驗報告表；可選模擬考或單項練習。 | 1 人、測驗 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_exam_multirotor.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_exam_multirotor.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_exam_multirotor.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_exam_multirotor.html) |

### 區網連線對戰

每位玩家一台電腦（或平板、手機），另一台電腦當主機觀戰

| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |
|---|---|---|---|---|---|---|
| 連線：玩家隊 vs AI 隊 | 藍隊 3 位玩家各用一台裝置，對戰 AI 紅隊。 | 3 人、AI 對手、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai_lan.html) |
| 連線：FAI 賽制 vs AI 隊 | FAI 正式賽流程，藍隊 3 位玩家連線對戰 AI 紅隊。 | 3 人、AI 對手、FAI、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_add_ai_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_add_ai_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_add_ai_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_add_ai_realgame_lan.html) |
| 連線：3v3 六人對戰 | 紅藍兩隊 6 位玩家各用一台裝置對戰。 | 6 人、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd_lan.html) |
| 連線：FAI 賽制六人對戰 | FAI 正式賽流程，6 位玩家連線對戰。 | 6 人、FAI、連線 | [開啟](https://fustyles.github.io/drone_soccer_game/Keyboard/drone_soccer_competition_addadd_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/GamePad/drone_soccer_competition_addadd_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebBluetooth/drone_soccer_competition_addadd_realgame_lan.html) | [開啟](https://fustyles.github.io/drone_soccer_game/WebSerial/drone_soccer_competition_addadd_realgame_lan.html) |

- 最簡單：Android 手機開熱點並開啟「無人機足球主機」App，手機就是伺服器；大家連上熱點後打開 App 上的網址（或掃 QR Code）就能玩，伺服器位址自動填好，不用另外準備電腦（序列埠／藍牙控制板版仍需在電腦開本機檔案）
- 也可以用電腦當伺服器：下載整個資料夾到每台電腦，在本機開啟網頁；伺服器電腦執行該資料夾內的 start_lan_server.bat（需要 Python 3），其他電腦輸入畫面上顯示的位址
- 區網連線版不能直接從本網站開啟（瀏覽器會擋下網頁連到區網內的電腦）
- 手把、藍牙控制板、序列埠控制板三種版本可混在同一場；鍵盤版只能和鍵盤版同一場
- 同一個區網可同時進行多場比賽，每場用不同的「場地名稱」
- 詳細步驟請看資料夾內的「連線版使用說明.txt」

## 教練機模式

「前鋒機挑戰」與「防守機挑戰」兩個遊戲（四種操控版本都有）可以開啟教練機模式：

- 學員與教練在同一台電腦上同時操控同一台無人機，像教練機一樣隨時介入
- 開啟方式：遊戲手把、藍牙控制板、序列埠控制板版在遊戲開始時的「搖桿設定」面板勾選「教練機模式」，再分別在「學員設定」「教練設定」兩頁選擇裝置並各自校正，開始前就確定誰是學員、誰是教練（教練裝置可不設定）；鍵盤版按遊戲上方按鈕列的「教練」按鈕開啟。設定會保留，下次開啟沿用
- 自動逐軸介入：教練推哪一軸（高度、偏航、前後、左右），那一軸就由教練控制，其他軸仍由學員控制；教練回中 0.4 秒後交還學員
- 完全接管：四軸全部由教練控制，學員輸入暫停
- 起飛、降落、馬達、速度檔位兩人都能按
- 畫面下方顯示目前誰在控制（學員操控／教練介入：哪幾軸／教練接管），教練介入時畫面外框變色；設定面板會統計介入次數與時間

| 版本 | 教練用什麼操控 |
|---|---|
| 鍵盤／觸控版 | 學員用原本鍵位；教練用 G／V 升降、F／B 偏航、U／H 前進後退、Y／J 左右，N 切換接管。開啟教練機模式時，馬達與檔位改按 Shift+B／Shift+G |
| 遊戲手把版 | 「搖桿設定」的「學員設定」「教練設定」兩頁各選一支手把、各自校正（選到對方的手把會自動對調）；教練 R1／R2（RB／RT）也能起飛／降落，L1（LB）或鍵盤 N 按一下切換接管 |
| 藍牙控制板版、序列埠控制板版 | 學員連一塊控制板；「教練設定」頁再連第二塊控制板（第二台藍牙控制板／第二個序列埠），或改選一支 遊戲手把，各自校正，可一鍵對調學員與教練控制板；教練的 R1／R2 也能起飛／降落；教練控制板 L1（第 7 個值）、遊戲手把 L1（LB）或鍵盤 N 按一下切換接管 |

## PS2 控制板範例程式（PS2 資料夾）

藍牙控制板版與序列埠控制板版需要一塊控制板讀取 PS2 手把，再把搖桿值傳給遊戲網頁。[PS2/](PS2/) 資料夾內附範例程式：

| 範例 | 用於 | PS2 接腳 |
|---|---|---|
| [WebBluebooth_PS2_droneSoccer_ESP32](PS2/PS2_WebBluetooth/WebBluebooth_PS2_droneSoccer_ESP32/) | ESP32：藍牙 BLE（Nordic UART，裝置名稱 DroneSoccer） | DAT 19、CMD 23、SEL 5、CLK 18 |
| [WebSerial_PS2_droneSoccer_ESP32](PS2/PS2_WebSerial/WebSerial_PS2_droneSoccer_ESP32/) | ESP32：USB 序列埠 115200 | DAT 19、CMD 23、SEL 5、CLK 18 |
| [WebSerial_PS2_droneSoccer_UNO](PS2/PS2_WebSerial/WebSerial_PS2_droneSoccer_UNO/) | Arduino UNO：USB 序列埠 115200 | DAT 12、CMD 11、SEL 10、CLK 13 |

- 每個範例資料夾內有 .ino（Arduino 程式，需安裝 PS2 資料夾內的 PS2X_lib 函式庫）、.xml（積木程式檔，可匯入積木編輯器）、.png（積木程式截圖）
- 各資料夾另附「Claude 改寫遊戲提示詞.txt」：請 Claude 修改遊戲網頁支援控制板時使用的說明

### PS2 無線接收器轉接板接線

PS2 無線接收器插在轉接板上，轉接板用 6 條線接到開發板（完整表格：[接線對照表.xlsx](PS2/PS2_手把接線對照表.xlsx)）：

| 開發板 | GND | VCC | DAT (MISO、DATA) | CMD (MOSI) | CS (SS、ATT) | CLK |
|---|---|---|---|---|---|---|
| NodeMCU-32S（ESP32） | GND | 5V | 19 | 23 | 5 | 18 |
| Web:Bit | GND | 3V3 | P14（GPIO19） | P15（GPIO23） | P16（GPIO5） | P13（GPIO18） |
| Arduino UNO | GND | 5V | 12 | 11 | 10 | 13 |
| Arduino NANO | GND | 5V | D12 (PB4) | D11 (PB3) | D10 (PB2) | D13 (PB5) |
| Raspberry Pi Pico W | GND | 3V3 (OUT) | GP16 | GP19 | GP17 | GP18 |
| BBC micro:bit | GND | 3V | P14 | P15 | P16（用 MakeCode 擴充時接 P12） | P13 |
| AMB82-mini | GND | V_USB | 14 | 13 | 12 | 15 |
| HUB 8735 Ultra | GND | 5V | 5 | 4 | 3 | 6 |

- DAT：手把 → 開發板的資料線（對應 SPI 的 MISO）
- CMD：開發板 → 手把的命令線（對應 SPI 的 MOSI）
- CS：選取手把（又稱 SS、ATT；範例程式裡叫 PS2_SEL）
- CLK：時脈線（對應 SPI 的 SCK）
- VCC、GND：電源。VCC 依上表接 5V 或 3.3V（Web:Bit、Pico W、micro:bit 接 3.3V）；GND 一定要接，否則訊號不穩
- Web:Bit 的 P13～P16 是金手指上的腳位編號，接到 ESP32 的 GPIO18、19、23、5，與 NodeMCU-32S 是同一組 SPI 腳位；寫 Arduino 程式時要用 GPIO 編號
- BBC micro:bit 的預設 SPI 腳位是 P13（SCK）、P14（MISO）、P15（MOSI）；CS 由程式用一般數位腳位控制（拉低代表選取），常用 P16。下方的 MakeCode 擴充 pxt-ps2-controller 把 CS 固定在 P12，用它時 CS 要接 P12。micro:bit 腳位在金手指邊緣，需搭配擴充板才好接杜邦線

### 各開發板的 PS2 函式庫

| 開發板 | 函式庫 | 說明 |
|---|---|---|
| Arduino UNO、Arduino NANO、NodeMCU-32S、Web:Bit（ESP32） | [PS2X_lib（PS2 資料夾內 PS2X_lib.zip）](PS2/PS2X_lib.zip) | 本專案範例程式使用的函式庫，UNO 與 ESP32 範例程式都用這一套。以原版 PS2X_lib v1.8（Bill Porter，GitHub：madsci1016／Arduino-PS2X）為基礎，加上 ESP32 支援，同一套就能用在 Arduino UNO、NANO 與 ESP32 開發板；Web:Bit 也是 ESP32，腳位用 GPIO 19、23、5、18。安裝：解壓縮後把 PS2X_lib 資料夾放進 Arduino 的 libraries 資料夾（通常在「文件\Arduino\libraries」），重新開啟 Arduino IDE。若電腦裡已裝過其他同名的 PS2X_lib（例如原版或其他 ESP32 改版），請先移除，避免 Arduino IDE 選錯 |
| Raspberry Pi Pico W | [PsxNewLib（SukkoPera）](https://github.com/SukkoPera/PsxNewLib) | 可用任意腳位的 PsxControllerBitBang；函式庫標示支援所有架構，但專案頁列出的是 Arduino UNO、NANO、Mega 等板子，沒有提到 RP2040，使用前請先實測。需另裝 DigitalIO 函式庫（作者建議從 GitHub 安裝，程式庫管理員的版本有編譯問題）；指令與 PS2X 不同，範例程式要改寫。Arduino 開發板套件用 Earle F. Philhower 的 Raspberry Pi Pico/RP2040。注意：原版 PS2X_lib 在 Pico 上雖然能編譯，但它走的是為 PIC32 寫的腳位暫存器程式，設定（SET）與清除（CLR）暫存器位置跟 RP2040 相反，訊號會反相，不建議直接使用 |
| BBC micro:bit | [pxt-ps2-controller（gbraad，MakeCode 擴充）](https://github.com/gbraad/pxt-ps2-controller) | MakeCode 的「擴充功能」貼上 GitHub 網址即可加入；SPI 用 P13、P14、P15，CS 固定在 P12。這個擴充的提交次數很少、尚有未解決的問題回報，請先實測 |

> makerviet 的 Arduino-PS2X-ESP32-Makerbot 分支是為 VIA Makerbot ESP32 板修改，頁面沒有寫支援 ESP32-C3／S3，所以不列入建議

### 接線與測試步驟

1. 開發板先拔掉 USB 斷電，再依上表用杜邦線把轉接板接到開發板，接好後把 PS2 無線接收器插上轉接板
2. Arduino IDE 安裝 PS2 資料夾內的 PS2X_lib 函式庫（UNO、NANO、NodeMCU-32S、Web:Bit 都用這一套，見上方「各開發板的 PS2 函式庫」），開啟 PS2 資料夾內對應的範例程式（ESP32 或 UNO）
3. 使用其他開發板時，確認程式開頭 PS2_DAT、PS2_CMD、PS2_SEL、PS2_CLK 四行的腳位：NANO 與 UNO 相同、Web:Bit 與 NodeMCU-32S 相同（GPIO 19、23、5、18），範例程式不用改；Pico W 改寫 GP 後面的數字，並改用上方 Pico W 的函式庫（指令不同，程式要改寫）。micro:bit 沒有附範例程式，接線照上表，讀取程式需另外撰寫（例如在 MakeCode 加入上方的 pxt-ps2-controller 擴充），送出的資料格式要與下方相同
4. 上傳程式後打開 PS2 手把電源，等手把與接收器配對完成（指示燈由閃爍變恆亮），再按 ANALOG 鍵讓紅燈亮起（類比模式）
5. 打開序列埠監控視窗（115200）確認：出現「連接成功」表示開發板已讀到接收器。序列埠版範例接著會一直送出 8 個數字（4 個搖桿值和 R1、R2、L1、L2），推動搖桿時數字跟著變化，按下按鍵時那一筆會出現 1；藍牙版範例的搖桿數值只經藍牙送出，監控視窗不會出現數字，直接開遊戲連接即可
6. 確認後關閉序列埠監控視窗（序列埠版遊戲才能開啟同一個序列埠），再開遊戲連接控制板

### 常見問題

- 監控視窗一直出現「重啟開發板」：開發板讀不到接收器，檢查 4 條訊號線是否接錯或鬆脫、GND 與 VCC 是否接上
- 數字都不會變：手把還沒配對，或沒有開啟 ANALOG 類比模式（紅燈沒亮）
- 序列埠版遊戲顯示序列埠已被開啟：先關閉 Arduino IDE 的序列埠監控視窗或其他開著遊戲的分頁
- 藍牙版找不到裝置：確認 ESP32 已上傳藍牙版範例（裝置名稱 DroneSoccer），或在連接畫面勾選「顯示所有藍牙裝置」

### 資料格式

- 每筆資料：左X,左Y,右X,右Y,R1,R2,L1,L2（文字，逗號分隔），範例程式每 10 毫秒送一筆；按鍵用 ButtonPressed()，按下的那一筆是 1，其他都是 0
- X：0（左）～127（中）～255（右）；Y：0（上）～128（中）～255（下）
- 控制板一律照實際搖桿送「左X,左Y,右X,右Y」；日本手玩家在遊戲的「搖桿設定」切到日本手，網頁收到後自動對調成「左X,右Y,右X,左Y」
- 左搖桿：上下控制升降、左右偏航旋轉；右搖桿：前後左右移動
- 序列埠：傳輸速率 115200，每筆以換行結尾（`Serial.println`）
- 藍牙：BLE UART 以通知（notify）送出，每筆可用換行結尾，也可以一次通知送一筆

### 按鍵起降（R1 起飛、R2 降落、L1 教練接管）

- PS2 範例程式預設送 8 個值「LX,LY,RX,RY,R1,R2,L1,L2」：R1 起飛、R2 降落、L1 教練接管（教練機模式，按一下切換），L2 在「多旋翼機術科測驗」當作口誦（「3、2、1、Go」／「結束」），其他遊戲沒有用到；所有遊戲都已內建
- 也相容只送 4 個值「LX,LY,RX,RY」或 6 個值「LX,LY,RX,RY,R1,R2」：沒有傳的值不處理，遊戲沒用到的值（例如 L2，或更多的值）直接略過，不會出錯
- R1、R2、L1、L2 的值只會是 1（按下）或 0（放開）
- 按下一次只觸發一次：範例程式用 PS2X 的 ButtonPressed()，按下時只送一次 1；R1、R2 同時為 1 視為沒按
- 剛連上控制板時，要先收到一次 0 才開始計，避免燒錄程式寫反或按鍵卡住時一連上就自己起飛
- 多人遊戲中每塊控制板只起降自己那台無人機；區網連線版由玩家電腦送起飛／降落指令給主機
- 「搖桿設定」面板有「按鍵」狀態燈，可確認控制板有沒有送對；遊戲手把版的 R1、R2、L1（RB、RT、LB）規則相同

Arduino 送出範例（序列埠版；藍牙版把同樣的字串交給 `characteristicTX->setValue()` 後 `notify()`）：

```cpp
// 預設送法：LX,LY,RX,RY,R1,R2,L1,L2（只要搖桿可刪掉後 4 個；只要起降可只送到 R2）
Serial.println(String(ps2x.Analog(PSS_LX)) + String(",") + String(ps2x.Analog(PSS_LY)) + String(",") +
               String(ps2x.Analog(PSS_RX)) + String(",") + String(ps2x.Analog(PSS_RY)) + String(",") +
               String(ps2x.ButtonPressed(PSB_R1)) + String(",") + String(ps2x.ButtonPressed(PSB_R2)) + String(",") +
               String(ps2x.ButtonPressed(PSB_L1)) + String(",") + String(ps2x.ButtonPressed(PSB_L2)));
```

## 共通操控（鍵盤）

| 按鍵 | 功能 |
|---|---|
| W／S | 油門上升／下降（放開維持高度） |
| A／D | 向左／向右偏航旋轉 |
| 方向鍵 | 前進、後退、左右側滾 |
| T／L | 一鍵起飛／降落 |
| C | 切換鏡頭視角（追蹤／操控手／座艙／自由） |
| [ ／ ] | 操控手視野縮小／放大 |
| Ctrl＋Shift＋方向鍵 | 移動操控手站位（單人遊戲；Ctrl＋Shift＋Home 回到預設） |
| R | 重設 |
| M | 靜音 |
| B | 切換有刷／無刷馬達（在地面時；預設有刷） |
| G | 切換速度檔位（低／中／高；預設低速） |

遊戲手把、藍牙控制板、序列埠控制板版本也能用電腦鍵盤的 T／L 起飛／降落（多人遊戲為全部無人機一起，與畫面上的起飛／降落按鈕相同）、[ ／ ] 調整視野、Ctrl＋Shift＋方向鍵移動站位（自由練習、前鋒機挑戰、防守機挑戰）、B／G 切換馬達與檔位。

### 操控手站位

原本的定中、定左、定右三種固定視角合併成一個「操控手」視角，比賽前或比賽中都能依個人習慣自由調整站立位置：

- 範圍：左右到場地兩側邊緣（中線左右各 1.5 公尺，等於場地寬度 3 公尺），前後從貼網到網後 1 公尺；眼睛高度固定 1.53 公尺（165 公分身高）
- 預設：前鋒機站在網邊正中央（原本的定中）；防守機站在原本定左／定右的位置（網後 1 公尺、偏離中線 0.9 公尺；雙防守機一左一右）
- 單人遊戲：Ctrl＋Shift＋方向鍵移動（↑ 往網前、↓ 往後、← → 左右），Ctrl＋Shift＋Home 回到預設；鍵盤版按住 Ctrl＋Shift 時暫停下降與方向鍵飛行，建議在起飛前或懸停時調整
- 遊戲手把版：手把十字鍵，比賽中也能邊飛邊調整；多人遊戲中各玩家用自己手把的十字鍵
- 每個畫面鏡頭按鈕旁的「站位」按鈕：按住箭頭移動、「回中」回到預設（多人共用鍵盤、手機平板用）
- 站位只影響自己的畫面（區網連線也不傳給主機），並記在瀏覽器裡，下次開啟沿用

### 機尾燈識別

每台無人機的護籠顏色代表隊伍，機尾燈則用來分辨前鋒機與防守機：

- 防守機：尾燈與本隊同色（紅隊紅燈、藍隊藍燈）
- 前鋒機：尾燈用對手顏色（紅隊前鋒機亮藍燈、藍隊前鋒機亮紅燈），一眼就能找到場上的進攻機

### AI 防守機分工

有兩台 AI 防守機的遊戲（前鋒機挑戰、玩家隊 vs AI 隊、FAI 賽制 vs AI 隊）採固定分工，動作刻意擬人化（慢半拍、偶爾遲疑或移動過頭、機頭平滑轉向）：

- 保守機：在門口不規則游移，不離開門口；前鋒機進到離門約 1.6 公尺內開始注意，約 0.7 公尺內全力攔截
- 積極機：前鋒機進到約 1.5 公尺內才上前盯防，擋在前方保持約 0.8～1.1 公尺；被繞過會從側邊繞回來擋
- 積極機偶爾衝撞：先往後拉蓄力再鎖定方向直衝，看到後拉就變向有機會閃開；撞到會把前鋒機撞退，之後要冷卻數秒
- 只有一台 AI 防守機的遊戲（雙人對戰：前鋒 vs 防守、防守機挑戰），AI 固定當保守機守門，上前盯人由玩家負責

| 難度 | 跟隨延遲 | 衝撞前蓄力 | 衝撞速度 | 衝撞冷卻 |
|---|---|---|---|---|
| 簡單 | 0.40 秒 | 0.45 秒 | 每秒 1.8 公尺 | 7～11 秒 |
| 中等 | 0.28 秒 | 0.32 秒 | 每秒 2.4 公尺 | 6～10 秒 |
| 困難 | 0.22 秒 | 0.20 秒 | 每秒 2.7 公尺 | 5～9 秒 |

鍵盤多人同機版每位玩家使用不同的一組按鍵（開始畫面有完整按鍵表），馬達與檔位改用 Shift+B／Shift+G，全隊共用同一設定；區網連線版每位玩家都用上表的按鍵，馬達與檔位由主機設定。平板、手機會顯示虛擬搖桿。

## 資料夾結構

```
index.html       遊戲選單網頁
Keyboard/        鍵盤／觸控版（每個版本資料夾都含區網連線版 *_lan.html、lan_server.py、start_lan_server.bat、連線版使用說明.txt）
GamePad/         遊戲手把版（另含「手把橋接」程式、UsbTreeView）
WebBluetooth/    藍牙控制板版
WebSerial/       序列埠控制板版
  └ lib/three/   每個版本資料夾各一份 three.js r128
Blockly/         無人機積木飛控（Blockly/index.html）與 FPV 穿越闖關（Blockly/fpv.html）
PS2/             PS2 手把控制板範例程式（藍牙 ESP32；序列埠 ESP32、Arduino UNO）、PS2X_lib 函式庫、接線對照表與 Claude 改寫遊戲提示詞
android/         區網主機 Android App（手機開熱點當連線伺服器；建置與使用見 android/App使用說明.md）
.github/         GitHub 自動建置 Android App（APK）的設定
tools/           維護用程式（共用程式同步、圖示、樣式、連線版與本頁產生器）
維護說明.md       開發與維護說明
```

## 使用的第三方程式庫

- [three.js](https://threejs.org/) r128（MIT 授權）：3D 繪圖引擎

圖示為自製 SVG，字型使用作業系統內建字型。
