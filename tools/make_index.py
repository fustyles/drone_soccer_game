# -*- coding: utf-8 -*-
"""產生專案根目錄的 index.html（遊戲選單網頁）與 README.md。
新增或改名遊戲時，修改下方 GAMES／FOLDERS 後執行：python tools/make_index.py
"""
import html
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUTHOR, SITE = '法蘭斯 (台灣高雄)', 'https://github.com/fustyles'
BASE = 'https://fustyles.github.io/drone_soccer_game/'   # GitHub Pages 網址：README.md 的遊戲連結以此為開頭（index.html 用相對路徑）

# ---------- 遊戲（四個版本資料夾共用同一份清單；區網連線版只有 Keyboard）----------
GROUPS = [
    ('practice', '入門練習', '先熟悉起飛、定高、轉向與移動'),
    ('solo', '單人挑戰 AI', '一位玩家對抗電腦控制的無人機'),
    ('multi', '多人同機對戰', '同一台電腦分割畫面，多位玩家一起玩'),
    ('fai', 'FAI 正式賽制', '依 FAI 無人機足球規則：三局兩勝、局間休息、罰球與點球大戰'),
    ('racing', '競速關卡', '穿越障礙計時挑戰'),
    ('exam', '術科測驗模擬', '依民航局 AC 107-005D 練習遙控無人機專業操作證（多旋翼機）術科測驗'),
    ('lan', '區網連線對戰', '每位玩家一台電腦（或平板、手機），另一台電腦當主機觀戰'),
]
# (檔名, 名稱, 說明, 人數標籤, 其他標籤, 分組)
GAMES = [
    ('drone_soccer_practise.html', '自由練習', '可選前鋒機或防守機，在正式球場自由飛行、熟悉操控。', '1 人', [], 'practice'),
    ('drone_racing_base.html', '無人機競技場', '基本飛行場地，附姿態儀與遙測數據，練習油門、定高與各方向移動。', '1 人', [], 'practice'),
    ('drone_soccer_competition.html', '前鋒機挑戰', '操控前鋒機穿越對方球門得分，對手是 2 台分工的 AI 防守機（保守機守門、積極機盯人並伺機衝撞）；可選難度與隊伍。可開教練機模式。', '1 人', ['AI 對手', '教練機'], 'solo'),
    ('drone_soccer_defense.html', '防守機挑戰', '操控防守機和 AI 隊友一起守門（AI 隊友在門口守門，你上前盯防），攔截並彈開來襲的 AI 前鋒機。可開教練機模式。', '1 人', ['AI 對手', '教練機'], 'solo'),
    ('drone_soccer_competition_ad.html', '雙人對戰：前鋒 vs 防守', '玩家 1 操控紅隊前鋒機進攻，玩家 2 操控藍隊防守機攔截。', '2 人', [], 'multi'),
    ('drone_soccer_competition_dd.html', '雙人合作防守', '兩位玩家各操控一台防守機，合力阻擋 AI 前鋒機；可選 AI 難度。', '2 人', ['合作', 'AI 對手'], 'multi'),
    ('drone_soccer_competition_add.html', '三人對戰：1 前鋒 vs 2 防守', '一位玩家當前鋒機，另外兩位玩家當防守機聯手攔截。', '3 人', [], 'multi'),
    ('drone_soccer_competition_add_ai.html', '3v3：玩家隊 vs AI 隊', '藍隊 3 台（1 前鋒 + 2 防守）由三位玩家操控，對戰 AI 紅隊。', '3 人', ['AI 對手'], 'multi'),
    ('drone_soccer_competition_addadd.html', '3v3 六人對戰', '紅藍兩隊各 3 台無人機，六位玩家完整 3 對 3 比賽。', '6 人', [], 'multi'),
    ('drone_soccer_competition_add_ai_realgame.html', 'FAI 賽制：玩家隊 vs AI 隊', '三位玩家組成藍隊對戰 AI 紅隊，完整正式賽流程。', '3 人', ['AI 對手', 'FAI'], 'fai'),
    ('drone_soccer_competition_addadd_realgame.html', 'FAI 賽制：六人對戰', '紅藍兩隊各 3 位玩家，依正式規則三局兩勝。', '6 人', ['FAI'], 'fai'),
    ('drone_soccer_racing_1.html', '高低環競速', '3 個關卡（新手到高手），依序穿越高低不同的環圈，通過最後一環即完賽；中途降落可再起飛繼續。', '1 人', ['計時'], 'racing'),
    ('drone_soccer_racing_2.html', '立體迷宮競速', '3m 立方的水管晶格迷宮，易／中／難三種格數，從入口穿到對角出口；可選撞網回彈或碰壁即失敗。', '1 人', ['計時'], 'racing'),
    ('drone_soccer_racing_3.html', '九宮格競速', '依 1→9 順序穿越九宮格框，6 個關卡跳躍距離逐步加大。', '1 人', ['計時'], 'racing'),
    ('drone_soccer_racing_4.html', '單軌隧道穿越', '唯一路徑的水管隧道，6 個關卡場地由 3m 擴大到 8m 立方；可選撞網回彈或碰壁即失敗。', '1 人', ['計時'], 'racing'),
    ('drone_exam_multirotor.html', '多旋翼機術科測驗', '基本級（未達 2 公斤、級別 I）、高級第一～三組與屆期換證（25 公斤以上，級別 II／III）：真實比例考場、考試機與風，飛行前後檢查、設定飛行任務、四面停懸、8 字、矩形航線、側飛、五邊、緊急返航與口頭問答，自動評分並產生術科測驗報告表；可選模擬考或單項練習。', '1 人', ['測驗'], 'exam'),
    ('drone_soccer_competition_add_ai_lan.html', '連線：玩家隊 vs AI 隊', '藍隊 3 位玩家各用一台裝置，對戰 AI 紅隊。', '3 人', ['AI 對手', '連線'], 'lan'),
    ('drone_soccer_competition_add_ai_realgame_lan.html', '連線：FAI 賽制 vs AI 隊', 'FAI 正式賽流程，藍隊 3 位玩家連線對戰 AI 紅隊。', '3 人', ['AI 對手', 'FAI', '連線'], 'lan'),
    ('drone_soccer_competition_addadd_lan.html', '連線：3v3 六人對戰', '紅藍兩隊 6 位玩家各用一台裝置對戰。', '6 人', ['連線'], 'lan'),
    ('drone_soccer_competition_addadd_realgame_lan.html', '連線：FAI 賽制六人對戰', 'FAI 正式賽流程，6 位玩家連線對戰。', '6 人', ['FAI', '連線'], 'lan'),
]
# (資料夾, 名稱, 一句話, 需要的設備, 注意事項)
FOLDERS = [
    ('Keyboard', '鍵盤／觸控版', '用鍵盤玩；平板、手機會自動顯示虛擬搖桿',
     '電腦鍵盤，或平板／手機觸控',
     ['任何新版瀏覽器都能玩（Chrome、Edge、Safari、Firefox）',
      '虛擬搖桿的出現時機：用手機、平板（含 iPad）開啟時自動出現在畫面最底部左右兩角（左搖桿：上推上升、下拉下降、左右偏航旋轉；'
      '右搖桿：前後左右移動），同時隱藏底部的飛行數據面板，避免擋住球機；用電腦開啟時（含以滑鼠操作的觸控筆電）不顯示，改用鍵盤操控',
      '虛擬搖桿可在遊戲中切換美國手／日本手：點兩個搖桿中間的「美國手」按鈕即可切換（日本手：左搖桿前後＋偏航、右搖桿升降＋左右），所有遊戲共用',
      '多人同機對戰時，所有玩家共用同一個鍵盤，各用一組按鍵',
      '區網連線版可用手機 App 當伺服器直接開啟，或下載整個資料夾到電腦執行（見下方說明）']),
    ('GamePad', '遊戲手把版', 'USB 或藍牙連線的遊戲手把（Xbox、PS4／PS5、Switch Pro 等）',
     'USB 或藍牙遊戲手把，每位玩家一支',
     ['建議使用 Chrome 或 Edge',
      '瀏覽器最多同時讀 4 支手把；超過 4 位玩家時執行資料夾內「手把橋接／啟動手把橋接.bat」（需要 Python）',
      '從網路開啟本頁時，瀏覽器可能詢問是否允許存取本機網路（手把橋接用），請按允許',
      '手把 R1（RB）起飛、R2（RT）降落，按一下觸發一次，同時按視為沒按',
      '美國手（預設：左搖桿升降＋偏航、右搖桿前後＋左右）／日本手（左搖桿前後＋偏航、右搖桿升降＋左右）在「搖桿設定」（校正）面板切換，所有遊戲共用']),
    ('WebBluetooth', '藍牙控制板版', 'PS2 手把接在控制板上，經藍牙（BLE UART）傳給網頁',
     '控制板（ESP32、HM-10、JDY 等 BLE 透傳模組）＋ PS2 手把',
     ['需使用 Chrome 或 Edge（電腦或 Android）；iPhone／iPad 不支援 Web Bluetooth',
      '控制板經藍牙 UART（BLE 透傳，例如 ESP32 的 Nordic UART 服務、HM-10／JDY 模組的 FFE0／FFE1）送出「左X,左Y,右X,右Y」（0～255）；'
      '每筆可用換行結尾，也可以一次通知送一筆不加換行',
      '可再加送按鍵「,R1,R2,L1,L2」（只認 1 為按下，可不送）：R1 起飛、R2 降落、L1 教練接管，L2 在「多旋翼機術科測驗」當作口誦',
      '只支援 BLE 低功耗藍牙，HC-05／HC-06 這類傳統藍牙模組無法使用',
      '進入遊戲後點「手把」→「連接控制板」選擇裝置',
      'PS2 手把需開啟 ANALOG 類比模式（紅燈亮）',
      '美國手／日本手在「搖桿設定」面板切換：切成日本手時，收到的「左X,左Y,右X,右Y」自動對調成「左X,右Y,右X,左Y」，控制板程式不用改']),
    ('WebSerial', '序列埠控制板版', 'PS2 手把接在控制板上，經 USB 序列埠傳給網頁',
     '控制板（Arduino、ESP32 等，USB 連接電腦）＋ PS2 手把',
     ['需使用電腦版 Chrome 或 Edge',
      '控制板每行送出「左X,左Y,右X,右Y」（0～255），傳輸速率 115200',
      '可再加送按鍵「,R1,R2,L1,L2」（只認 1 為按下，可不送）：R1 起飛、R2 降落、L1 教練接管，L2 在「多旋翼機術科測驗」當作口誦',
      'PS2 手把需開啟 ANALOG 類比模式（紅燈亮）',
      '美國手／日本手在「搖桿設定」面板切換：切成日本手時，收到的「左X,左Y,右X,右Y」自動對調成「左X,右Y,右X,左Y」，控制板程式不用改']),
]
# PS2 控制板範例程式（PS2 資料夾）：(資料夾, 說明, 接腳)
PS2_EXAMPLES = {
    'WebBluetooth': [('PS2/PS2_WebBluetooth/WebBluebooth_PS2_droneSoccer_ESP32/', 'ESP32：藍牙 BLE（Nordic UART，裝置名稱 DroneSoccer）',
                      'DAT 19、CMD 23、SEL 5、CLK 18')],
    'WebSerial': [('PS2/PS2_WebSerial/WebSerial_PS2_droneSoccer_ESP32/', 'ESP32：USB 序列埠 115200', 'DAT 19、CMD 23、SEL 5、CLK 18'),
                  ('PS2/PS2_WebSerial/WebSerial_PS2_droneSoccer_UNO/', 'Arduino UNO：USB 序列埠 115200', 'DAT 12、CMD 11、SEL 10、CLK 13')],
}
PS2_PROMPTS = {'WebBluetooth': 'PS2/PS2_WebBluetooth/Claude 改寫遊戲提示詞.txt', 'WebSerial': 'PS2/PS2_WebSerial/Claude 改寫遊戲提示詞.txt'}
PS2_FILES = '每個範例資料夾內有 .ino（Arduino 程式，需安裝 PS2 資料夾內的 PS2X_lib 函式庫）、.xml（積木程式檔，可匯入積木編輯器）、.png（積木程式截圖）'
DATA_FORMAT = [
    '每筆資料：左X,左Y,右X,右Y,R1,R2,L1,L2（文字，逗號分隔），範例程式每 10 毫秒送一筆；按鍵用 ButtonPressed()，按下的那一筆是 1，其他都是 0',
    'X：0（左）～127（中）～255（右）；Y：0（上）～128（中）～255（下）',
    '控制板一律照實際搖桿送「左X,左Y,右X,右Y」；日本手玩家在遊戲的「搖桿設定」切到日本手，網頁收到後自動對調成「左X,右Y,右X,左Y」',
    '左搖桿：上下控制升降、左右偏航旋轉；右搖桿：前後左右移動',
]
# PS2 無線接收器轉接板 ↔ 開發板接線（PS2/PS2_手把接線對照表.xlsx）
WIRING_FILE = 'PS2/PS2_手把接線對照表.xlsx'
WIRING_HEAD = ['開發板', 'GND', 'VCC', 'DAT (MISO、DATA)', 'CMD (MOSI)', 'CS (SS、ATT)', 'CLK']
WIRING = [
    ['NodeMCU-32S（ESP32）', 'GND', '5V', '19', '23', '5', '18'],
    ['Web:Bit', 'GND', '3V3', 'P14（GPIO19）', 'P15（GPIO23）', 'P16（GPIO5）', 'P13（GPIO18）'],
    ['Arduino UNO', 'GND', '5V', '12', '11', '10', '13'],
    ['Arduino NANO', 'GND', '5V', 'D12 (PB4)', 'D11 (PB3)', 'D10 (PB2)', 'D13 (PB5)'],
    ['Raspberry Pi Pico W', 'GND', '3V3 (OUT)', 'GP16', 'GP19', 'GP17', 'GP18'],
    ['BBC micro:bit', 'GND', '3V', 'P14', 'P15', 'P16（用 MakeCode 擴充時接 P12）', 'P13'],
    ['AMB82-mini', 'GND', 'V_USB', '14', '13', '12', '15'],
    ['HUB 8735 Ultra', 'GND', '5V', '5', '4', '3', '6'],
]
WIRING_PINS = [
    'DAT：手把 → 開發板的資料線（對應 SPI 的 MISO）',
    'CMD：開發板 → 手把的命令線（對應 SPI 的 MOSI）',
    'CS：選取手把（又稱 SS、ATT；範例程式裡叫 PS2_SEL）',
    'CLK：時脈線（對應 SPI 的 SCK）',
    'VCC、GND：電源。VCC 依上表接 5V 或 3.3V（Web:Bit、Pico W、micro:bit 接 3.3V）；GND 一定要接，否則訊號不穩',
    'Web:Bit 的 P13～P16 是金手指上的腳位編號，接到 ESP32 的 GPIO18、19、23、5，與 NodeMCU-32S 是同一組 SPI 腳位；寫 Arduino 程式時要用 GPIO 編號',
    'BBC micro:bit 的預設 SPI 腳位是 P13（SCK）、P14（MISO）、P15（MOSI）；CS 由程式用一般數位腳位控制（拉低代表選取），常用 P16。'
    '下方的 MakeCode 擴充 pxt-ps2-controller 把 CS 固定在 P12，用它時 CS 要接 P12。micro:bit 腳位在金手指邊緣，需搭配擴充板才好接杜邦線',
]
WIRING_STEPS = [
    '開發板先拔掉 USB 斷電，再依上表用杜邦線把轉接板接到開發板，接好後把 PS2 無線接收器插上轉接板',
    'Arduino IDE 安裝 PS2 資料夾內的 PS2X_lib 函式庫（UNO、NANO、NodeMCU-32S、Web:Bit 都用這一套，見上方「各開發板的 PS2 函式庫」），開啟 PS2 資料夾內對應的範例程式（ESP32 或 UNO）',
    '使用其他開發板時，確認程式開頭 PS2_DAT、PS2_CMD、PS2_SEL、PS2_CLK 四行的腳位：NANO 與 UNO 相同、Web:Bit 與 NodeMCU-32S 相同（GPIO 19、23、5、18），範例程式不用改；'
    'Pico W 改寫 GP 後面的數字，並改用上方 Pico W 的函式庫（指令不同，程式要改寫）。'
    'micro:bit 沒有附範例程式，接線照上表，讀取程式需另外撰寫（例如在 MakeCode 加入上方的 pxt-ps2-controller 擴充），送出的資料格式要與下方相同',
    '上傳程式後打開 PS2 手把電源，等手把與接收器配對完成（指示燈由閃爍變恆亮），再按 ANALOG 鍵讓紅燈亮起（類比模式）',
    '打開序列埠監控視窗（115200）確認：出現「連接成功」表示開發板已讀到接收器。序列埠版範例接著會一直送出 8 個數字（4 個搖桿值和 R1、R2、L1、L2），推動搖桿時數字跟著變化，按下按鍵時那一筆會出現 1；'
    '藍牙版範例的搖桿數值只經藍牙送出，監控視窗不會出現數字，直接開遊戲連接即可',
    '確認後關閉序列埠監控視窗（序列埠版遊戲才能開啟同一個序列埠），再開遊戲連接控制板',
]
WIRING_FAQ = [
    '監控視窗一直出現「重啟開發板」：開發板讀不到接收器，檢查 4 條訊號線是否接錯或鬆脫、GND 與 VCC 是否接上',
    '數字都不會變：手把還沒配對，或沒有開啟 ANALOG 類比模式（紅燈沒亮）',
    '序列埠版遊戲顯示序列埠已被開啟：先關閉 Arduino IDE 的序列埠監控視窗或其他開著遊戲的分頁',
    '藍牙版找不到裝置：確認 ESP32 已上傳藍牙版範例（裝置名稱 DroneSoccer），或在連接畫面勾選「顯示所有藍牙裝置」',
]

# 各開發板的 PS2 函式庫（2026-12 查驗連結與說明）
PS2_LIBS = [
    ('Arduino UNO、Arduino NANO、NodeMCU-32S、Web:Bit（ESP32）', 'PS2X_lib（PS2 資料夾內 PS2X_lib.zip）', 'PS2/PS2X_lib.zip',
     '本專案範例程式使用的函式庫，UNO 與 ESP32 範例程式都用這一套。以原版 PS2X_lib v1.8（Bill Porter，GitHub：madsci1016／Arduino-PS2X）為基礎，加上 ESP32 支援，'
     '同一套就能用在 Arduino UNO、NANO 與 ESP32 開發板；Web:Bit 也是 ESP32，腳位用 GPIO 19、23、5、18。'
     '安裝：解壓縮後把 PS2X_lib 資料夾放進 Arduino 的 libraries 資料夾（通常在「文件\\Arduino\\libraries」），重新開啟 Arduino IDE。'
     '若電腦裡已裝過其他同名的 PS2X_lib（例如原版或其他 ESP32 改版），請先移除，避免 Arduino IDE 選錯'),
    ('Raspberry Pi Pico W', 'PsxNewLib（SukkoPera）', 'https://github.com/SukkoPera/PsxNewLib',
     '可用任意腳位的 PsxControllerBitBang；函式庫標示支援所有架構，但專案頁列出的是 Arduino UNO、NANO、Mega 等板子，沒有提到 RP2040，使用前請先實測。'
     '需另裝 DigitalIO 函式庫（作者建議從 GitHub 安裝，程式庫管理員的版本有編譯問題）；指令與 PS2X 不同，範例程式要改寫'
     '。Arduino 開發板套件用 Earle F. Philhower 的 Raspberry Pi Pico/RP2040。注意：原版 PS2X_lib 在 Pico 上雖然能編譯，但它走的是為 PIC32 寫的腳位暫存器程式，設定（SET）與清除（CLR）暫存器位置跟 RP2040 相反，訊號會反相，不建議直接使用'),
    ('BBC micro:bit', 'pxt-ps2-controller（gbraad，MakeCode 擴充）', 'https://github.com/gbraad/pxt-ps2-controller',
     'MakeCode 的「擴充功能」貼上 GitHub 網址即可加入；SPI 用 P13、P14、P15，CS 固定在 P12。這個擴充的提交次數很少、尚有未解決的問題回報，請先實測'),
]
PS2_LIBS_NOTE = 'makerviet 的 Arduino-PS2X-ESP32-Makerbot 分支是為 VIA Makerbot ESP32 板修改，頁面沒有寫支援 ESP32-C3／S3，所以不列入建議'

EXTEND_NOTES = [
    'PS2 範例程式預設送 8 個值「LX,LY,RX,RY,R1,R2,L1,L2」：R1 起飛、R2 降落、L1 教練接管（教練機模式，按一下切換），L2 在「多旋翼機術科測驗」當作口誦（「3、2、1、Go」／「結束」），其他遊戲沒有用到；所有遊戲都已內建',
    '也相容只送 4 個值「LX,LY,RX,RY」或 6 個值「LX,LY,RX,RY,R1,R2」：沒有傳的值不處理，遊戲沒用到的值（例如 L2，或更多的值）直接略過，不會出錯',
    'R1、R2、L1、L2 的值只會是 1（按下）或 0（放開）',
    '按下一次只觸發一次：範例程式用 PS2X 的 ButtonPressed()，按下時只送一次 1；R1、R2 同時為 1 視為沒按',
    '剛連上控制板時，要先收到一次 0 才開始計，避免燒錄程式寫反或按鍵卡住時一連上就自己起飛',
    '多人遊戲中每塊控制板只起降自己那台無人機；區網連線版由玩家電腦送起飛／降落指令給主機',
    '「搖桿設定」面板有「按鍵」狀態燈，可確認控制板有沒有送對；遊戲手把版的 R1、R2、L1（RB、RT、LB）規則相同',
]
EXTEND_ARDUINO = ('// 預設送法：LX,LY,RX,RY,R1,R2,L1,L2（只要搖桿可刪掉後 4 個；只要起降可只送到 R2）\n'
                  'Serial.println(String(ps2x.Analog(PSS_LX)) + String(",") + String(ps2x.Analog(PSS_LY)) + String(",") +\n'
                  '               String(ps2x.Analog(PSS_RX)) + String(",") + String(ps2x.Analog(PSS_RY)) + String(",") +\n'
                  '               String(ps2x.ButtonPressed(PSB_R1)) + String(",") + String(ps2x.ButtonPressed(PSB_R2)) + String(",") +\n'
                  '               String(ps2x.ButtonPressed(PSB_L1)) + String(",") + String(ps2x.ButtonPressed(PSB_L2)));')

# 教練機模式（前鋒機挑戰、防守機挑戰）
COACH_NOTES = [
    '學員與教練在同一台電腦上同時操控同一台無人機，像教練機一樣隨時介入',
    '開啟方式：遊戲手把、藍牙控制板、序列埠控制板版在遊戲開始時的「搖桿設定」面板勾選「教練機模式」，'
    '再分別在「學員設定」「教練設定」兩頁選擇裝置並各自校正，開始前就確定誰是學員、誰是教練（教練裝置可不設定）；'
    '鍵盤版按遊戲上方按鈕列的「教練」按鈕開啟。設定會保留，下次開啟沿用',
    '自動逐軸介入：教練推哪一軸（高度、偏航、前後、左右），那一軸就由教練控制，其他軸仍由學員控制；教練回中 0.4 秒後交還學員',
    '完全接管：四軸全部由教練控制，學員輸入暫停',
    '起飛、降落、馬達、速度檔位兩人都能按',
    '畫面下方顯示目前誰在控制（學員操控／教練介入：哪幾軸／教練接管），教練介入時畫面外框變色；設定面板會統計介入次數與時間',
]
COACH_DEVICES = [
    ('鍵盤／觸控版', '學員用原本鍵位；教練用 G／V 升降、F／B 偏航、U／H 前進後退、Y／J 左右，N 切換接管。開啟教練機模式時，馬達與檔位改按 Shift+B／Shift+G'),
    ('遊戲手把版', '「搖桿設定」的「學員設定」「教練設定」兩頁各選一支手把、各自校正（選到對方的手把會自動對調）；教練 R1／R2（RB／RT）也能起飛／降落，L1（LB）或鍵盤 N 按一下切換接管'),
    ('藍牙控制板版、序列埠控制板版', '學員連一塊控制板；「教練設定」頁再連第二塊控制板（第二台藍牙控制板／第二個序列埠），或改選一支 遊戲手把，各自校正，可一鍵對調學員與教練控制板；'
     '教練的 R1／R2 也能起飛／降落；教練控制板 L1（第 7 個值）、遊戲手把 L1（LB）或鍵盤 N 按一下切換接管'),
]

LAN_NOTES = [
    '最簡單：Android 手機開熱點並開啟「無人機足球主機」App，手機就是伺服器；大家連上熱點後打開 App 上的網址（或掃 QR Code）就能玩，伺服器位址自動填好，不用另外準備電腦（序列埠／藍牙控制板版仍需在電腦開本機檔案）',
    '也可以用電腦當伺服器：下載整個資料夾到每台電腦，在本機開啟網頁；伺服器電腦執行該資料夾內的 start_lan_server.bat（需要 Python 3），其他電腦輸入畫面上顯示的位址',
    '區網連線版不能直接從本網站開啟（瀏覽器會擋下網頁連到區網內的電腦）',
    '手把、藍牙控制板、序列埠控制板三種版本可混在同一場；鍵盤版只能和鍵盤版同一場',
    '同一個區網可同時進行多場比賽，每場用不同的「場地名稱」',
    '詳細步驟請看資料夾內的「連線版使用說明.txt」',
]


def esc(s):
    return html.escape(s, quote=True)


def exists(folder, file):
    return os.path.exists(os.path.join(ROOT, folder, file))


# ============================ index.html ============================
CSS = '''
:root { color-scheme: dark; --bg:#020617; --card:#0f172a; --line:#1e293b; --text:#e2e8f0; --muted:#94a3b8; --dim:#64748b;
  --accent:#34d399; --cyan:#22d3ee; --red:#fb7185; --blue:#60a5fa; --gold:#fbbf24; --violet:#a78bfa; }
* { box-sizing:border-box; }
html { scroll-behavior:smooth; }
body { margin:0; background:radial-gradient(1200px 600px at 50% -200px, rgba(16,185,129,.18), transparent), var(--bg); color:var(--text);
  font-family:system-ui, -apple-system, 'Segoe UI', 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans TC', sans-serif; line-height:1.6; }
a { color:inherit; }
.wrap { max-width:1180px; margin:0 auto; padding:0 20px; }
header.hero { padding:56px 0 28px; text-align:center; }
.hero h1 { margin:0; font-size:clamp(28px, 5vw, 46px); letter-spacing:.04em; background:linear-gradient(90deg, var(--accent), var(--cyan)); -webkit-background-clip:text; background-clip:text; color:transparent; }
.hero p { margin:10px auto 0; max-width:720px; color:var(--muted); }
.hero .by { font-size:13px; color:var(--dim); margin-top:14px; }
.hero .by a { color:var(--cyan); text-decoration:none; }
.mono { font-family:ui-monospace, Consolas, 'Cascadia Mono', Menlo, monospace; }
h2.pick { text-align:center; font-size:15px; font-weight:600; color:var(--muted); margin:28px 0 12px; letter-spacing:.08em; }
.picker { display:grid; grid-template-columns:repeat(5, 1fr); gap:12px; }
@media (max-width:1100px) { .picker { grid-template-columns:repeat(3, 1fr); } }
@media (max-width:760px) { .picker { grid-template-columns:repeat(2, 1fr); } .pick-card { padding:12px 14px; } .pick-card span { font-size:12px; } .pick-card.lan { grid-column:span 2; } }
.pick-card { display:block; text-decoration:none; padding:16px 18px; border-radius:14px; border:1px solid var(--line); background:rgba(15,23,42,.75); transition:.15s; }
.pick-card:hover { border-color:var(--accent); transform:translateY(-2px); box-shadow:0 8px 30px rgba(16,185,129,.15); }
.pick-card .ico { width:30px; height:30px; color:var(--accent); }
.pick-card b { display:block; font-size:17px; margin-top:6px; }
.pick-card span { font-size:13px; color:var(--muted); }
.pick-card.lan .ico { color:var(--violet); } .pick-card.lan:hover { border-color:var(--violet); box-shadow:0 8px 30px rgba(167,139,250,.15); }
.cta-all { display:inline-flex; align-items:center; gap:14px; margin-top:20px; padding:14px 22px 14px 26px; border-radius:999px; text-decoration:none;
  color:var(--text); background:linear-gradient(var(--card), var(--card)) padding-box, linear-gradient(90deg, var(--accent), var(--cyan)) border-box;
  border:2px solid transparent; box-shadow:0 8px 30px rgba(34,211,238,.18); transition:.15s; text-align:left; }
.cta-all:hover { transform:translateY(-2px); box-shadow:0 10px 36px rgba(34,211,238,.32); }
.cta-all b { font-size:20px; letter-spacing:.06em; color:var(--cyan); white-space:nowrap; }
.cta-all span { font-size:14px; color:var(--muted); }
.cta-all i { font-style:normal; font-size:22px; font-weight:700; color:var(--accent); animation:cta-bob 1.6s ease-in-out infinite; }
@keyframes cta-bob { 0%,100% { transform:translateY(0); } 50% { transform:translateY(4px); } }
@media (max-width:560px) { .cta-all { gap:10px; padding:12px 16px 12px 20px; } .cta-all b { font-size:18px; } .cta-all span { font-size:12px; } }
.fab-all { position:fixed; right:18px; bottom:18px; z-index:20; padding:12px 18px; border-radius:999px; text-decoration:none; font-weight:700; font-size:15px;
  color:#022c22; background:linear-gradient(90deg, var(--accent), var(--cyan)); box-shadow:0 6px 24px rgba(0,0,0,.45);
  opacity:0; pointer-events:none; transform:translateY(10px); transition:.2s; }
.fab-all.show { opacity:1; pointer-events:auto; transform:none; }
.all .to-top { float:right; font-size:14px; font-weight:400; color:var(--cyan); text-decoration:none; letter-spacing:0; }
@media (prefers-reduced-motion: reduce) { .cta-all i { animation:none; } }
.all { margin-top:46px; }
.all h2 { font-size:22px; margin:0 0 6px; border-bottom:1px solid var(--line); padding-bottom:10px; }
.all .lead { color:var(--muted); margin:8px 0 14px; }
.tbl-wrap { overflow-x:auto; border:1px solid var(--line); border-radius:12px; background:rgba(15,23,42,.6); }
.all table { width:100%; border-collapse:collapse; font-size:14px; min-width:640px; }
.all th, .all td { padding:8px 12px; border-bottom:1px solid var(--line); text-align:center; }
.all thead th { position:sticky; top:0; background:#0b1324; color:var(--text); font-weight:700; white-space:nowrap; }
.all thead th:first-child, .all td.gname { text-align:left; }
.all td.gname { color:var(--text); font-weight:600; white-space:nowrap; }
.all td.ppl { color:var(--muted); white-space:nowrap; }
.all tr.grp th { text-align:left; background:rgba(52,211,153,.08); color:var(--accent); font-size:13px; letter-spacing:.04em; }
.all tr.grp th span { margin-left:10px; color:var(--dim); font-weight:400; letter-spacing:0; }
.all tbody tr:not(.grp):hover { background:rgba(34,211,238,.06); }
.all td a { display:inline-block; padding:3px 12px; border-radius:999px; border:1px solid rgba(34,211,238,.4); color:var(--cyan); text-decoration:none; font-size:13px; }
.all td a:hover { background:rgba(34,211,238,.15); border-color:var(--cyan); }
.all td.na { color:var(--dim); }
.guide { margin:22px 0 0; padding:14px 18px; border-radius:12px; border:1px dashed #334155; color:var(--muted); font-size:14px; }
.guide b { color:var(--text); }
section.folder { margin-top:56px; scroll-margin-top:16px; }
.folder-head { display:flex; flex-wrap:wrap; align-items:baseline; gap:6px 14px; border-bottom:1px solid var(--line); padding-bottom:10px; }
.folder-head h2 { margin:0; font-size:26px; }
.folder-head .path { color:var(--dim); font-size:13px; }
.folder-head .lead { flex-basis:100%; color:var(--muted); }
.need { margin:12px 0 4px; display:grid; grid-template-columns:auto 1fr; gap:4px 12px; font-size:14px; padding:12px 16px; border-radius:12px; background:rgba(15,23,42,.6); border:1px solid var(--line); }
.need dt { color:var(--gold); font-weight:700; }
.need dd { margin:0; color:var(--muted); }
.need ul { margin:0; padding-left:18px; }
.group { margin-top:22px; }
.group h3 { margin:0; font-size:17px; display:flex; align-items:center; gap:10px; }
.group h3::before { content:''; width:4px; height:18px; border-radius:2px; background:var(--accent); }
.group.lan h3::before { background:var(--violet); } .group.fai h3::before { background:var(--gold); } .group.racing h3::before { background:var(--cyan); }
.group .sub { color:var(--dim); font-size:13px; margin:2px 0 10px 14px; }
.cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:10px; }
.card { display:flex; flex-direction:column; text-decoration:none; padding:14px 16px; border-radius:12px; border:1px solid var(--line); background:var(--card); transition:.15s; }
.card:hover { border-color:var(--accent); background:#111c33; }
.card .t { font-weight:700; font-size:15.5px; }
.card .d { font-size:13.5px; color:var(--muted); margin:4px 0 10px; flex:1; }
.card .tags { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.tag { font-size:12px; padding:1px 8px; border-radius:999px; border:1px solid #334155; color:#cbd5e1; }
.tag.n { border-color:rgba(52,211,153,.5); color:#6ee7b7; }
.tag.ai { border-color:rgba(251,113,133,.45); color:#fda4af; }
.tag.fai { border-color:rgba(251,191,36,.5); color:#fcd34d; }
.tag.lan { border-color:rgba(167,139,250,.5); color:#c4b5fd; }
.tag.coach { border-color:rgba(251,191,36,.5); color:#fbbf24; }
.tag.co { border-color:rgba(96,165,250,.5); color:#93c5fd; }
.tag.time { border-color:rgba(34,211,238,.45); color:#67e8f9; }
.card .f { display:block; margin-top:8px; font-size:11px; color:var(--dim); overflow-wrap:anywhere; }
.lan-note { margin:6px 0 12px; padding:10px 14px; border-radius:10px; background:rgba(167,139,250,.08); border:1px solid rgba(167,139,250,.3); font-size:13.5px; color:#ddd6fe; }
.lan-note ul { margin:0; padding-left:18px; }
.board { margin:10px 0 4px; padding:10px 16px; border-radius:12px; background:rgba(34,211,238,.06); border:1px solid rgba(34,211,238,.28); font-size:14px; color:var(--muted); }
.board summary { cursor:pointer; color:#67e8f9; font-weight:700; }
.board h4 { margin:12px 0 4px; color:var(--gold); font-size:14px; }
.board ul { margin:0; padding-left:18px; }
.board p { margin:6px 0; }
.board a { color:#67e8f9; }
.board ol { margin:0; padding-left:20px; }
.board .tbl { overflow-x:auto; margin:4px 0 8px; }
.board table { border-collapse:collapse; font-size:13px; white-space:nowrap; }
.board th, .board td { border:1px solid var(--line); padding:4px 10px; text-align:center; }
.board th { color:#e2e8f0; background:rgba(2,6,23,.5); }
.board td:first-child { text-align:left; color:#e2e8f0; }
.board pre { margin:4px 0; padding:8px 10px; border-radius:8px; background:rgba(2,6,23,.7); white-space:pre-wrap; word-break:break-all; font-size:12.5px; color:#e2e8f0; }
.top { display:inline-block; margin-top:14px; font-size:13px; color:var(--dim); text-decoration:none; }
.top:hover { color:var(--accent); }
footer { margin:70px 0 30px; padding-top:18px; border-top:1px solid var(--line); text-align:center; color:var(--dim); font-size:13px; }
footer a { color:var(--cyan); text-decoration:none; }
@media (max-width:560px) { .need { grid-template-columns:1fr; } }
'''

ICONS = {   # 簡單線條圖示（currentColor）
    'Keyboard': '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    'GamePad': '<path d="M6 9h4M8 7v4M15 10h.01M18 12h.01"/><path d="M7 5h10a5 5 0 0 1 4.8 6.4l-1.3 4.4a2.5 2.5 0 0 1-4.3.9L14 14h-4l-2.2 2.7a2.5 2.5 0 0 1-4.3-.9l-1.3-4.4A5 5 0 0 1 7 5z"/>',
    'WebBluetooth': '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
    'WebSerial': '<path d="M12 2v13M8 6l4-4 4 4"/><rect x="7" y="15" width="10" height="7" rx="1.5"/><path d="M10 18h.01M14 18h.01"/>',
    'lan': '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>',
}


def icon(key):
    return (f'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[key]}</svg>')


TAG_CLASS = {'測驗': 'fai', '教練機': 'coach', 'AI 對手': 'ai', 'FAI': 'fai', '連線': 'lan', '合作': 'co', '計時': 'time'}


def card(folder, g):
    file, name, desc, n, tags, _ = g
    t = f'<span class="tag n">{esc(n)}</span>' + ''.join(f'<span class="tag {TAG_CLASS.get(x, "")}">{esc(x)}</span>' for x in tags)
    return (f'<a class="card" href="{esc(folder)}/{esc(file)}">'
            f'<span class="t">{esc(name)}</span><span class="d">{esc(desc)}</span>'
            f'<span class="tags">{t}</span><span class="f mono">{esc(file)}</span></a>')


def section(folder):
    key, title, lead, need, notes = folder
    out = [f'<section class="folder" id="{key}">',
           f'<div class="folder-head"><h2>{esc(title)}</h2><span class="path mono">{esc(key)}/</span>'
           f'<span class="lead">{esc(lead)}</span></div>',
           '<dl class="need"><dt>需要</dt><dd>' + esc(need) + '</dd><dt>注意</dt><dd><ul>'
           + ''.join(f'<li>{esc(x)}</li>' for x in notes) + '</ul></dd></dl>']
    if key in PS2_EXAMPLES:
        ex = ''.join(f'<li><a href="{esc(d)}">{esc(t)}</a>（PS2 接腳 {esc(pin)}）</li>' for d, t, pin in PS2_EXAMPLES[key])
        out.append('<details class="board"><summary>控制板範例程式、資料格式與擴充說明</summary>'
                   f'<h4>範例程式（PS2 資料夾）</h4><ul>{ex}</ul><p>{esc(PS2_FILES)}。'
                   f'另附 <a href="{esc(PS2_PROMPTS[key])}">Claude 改寫遊戲提示詞.txt</a>：請 Claude 修改遊戲支援控制板時使用的說明。</p>'
                   f'<h4>PS2 無線接收器轉接板接線（<a href="{esc(WIRING_FILE)}">接線對照表.xlsx</a>）</h4>'
                   '<div class="tbl"><table><tr>' + ''.join(f'<th>{esc(h)}</th>' for h in WIRING_HEAD) + '</tr>'
                   + ''.join('<tr>' + ''.join(f'<td>{esc(c)}</td>' for c in r) + '</tr>' for r in WIRING) + '</table></div>'
                   '<ul>' + ''.join(f'<li>{esc(x)}</li>' for x in WIRING_PINS) + '</ul>'
                   '<h4>各開發板的 PS2 函式庫</h4><ul>'
                   + ''.join(f'<li><b>{esc(b)}</b>：<a href="{esc(u)}">{esc(n)}</a>　{esc(d)}</li>' for b, n, u, d in PS2_LIBS)
                   + f'</ul><p>{esc(PS2_LIBS_NOTE)}</p>'
                   '<h4>接線與測試步驟</h4><ol>' + ''.join(f'<li>{esc(x)}</li>' for x in WIRING_STEPS) + '</ol>'
                   '<h4>常見問題</h4><ul>' + ''.join(f'<li>{esc(x)}</li>' for x in WIRING_FAQ) + '</ul>'
                   '<h4>資料格式</h4><ul>' + ''.join(f'<li>{esc(x)}</li>' for x in DATA_FORMAT) + '</ul>'
                   '<h4>按鍵起降（R1 起飛、R2 降落、L1 教練接管、L2 口誦）</h4><ul>' + ''.join(f'<li>{esc(x)}</li>' for x in EXTEND_NOTES) + '</ul>'
                   f'<p>Arduino 送出範例：</p><pre class="mono">{esc(EXTEND_ARDUINO)}</pre></details>')
    for gid, gname, gsub in GROUPS:
        games = [g for g in GAMES if g[5] == gid and exists(key, g[0])]
        if not games:
            continue
        gid_attr = f' id="{key}-lan"' if gid == 'lan' else ''
        out.append(f'<div class="group {gid}"{gid_attr}><h3>{esc(gname)}</h3><div class="sub">{esc(gsub)}</div>')
        if gid == 'solo':
            out.append('<details class="board coach"><summary>教練機模式（前鋒機挑戰、防守機挑戰）</summary><ul>'
                       + ''.join(f'<li>{esc(x)}</li>' for x in COACH_NOTES) + '</ul><h4>教練用什麼操控</h4><ul>'
                       + ''.join(f'<li><b>{esc(k)}</b>：{esc(v)}</li>' for k, v in [COACH_DEVICES[{'Keyboard': 0, 'GamePad': 1}.get(key, 2)]]) + '</ul></details>')
        if gid == 'lan':
            out.append('<div class="lan-note"><ul>' + ''.join(f'<li>{esc(x)}</li>' for x in LAN_NOTES) + '</ul></div>')
        out.append('<div class="cards">' + ''.join(card(key, g) for g in games) + '</div></div>')
    out.append('<a class="top" href="#">↑ 回到頂端</a></section>')
    return '\n'.join(out)


# 所有遊戲總表：每列一個遊戲、每欄一種操控版本，點選後另開新分頁
SHORT_FOLDER = {'Keyboard': '鍵盤／觸控', 'GamePad': '遊戲手把', 'WebBluetooth': '藍牙控制板', 'WebSerial': '序列埠控制板'}
def all_table():
    head = ''.join(f'<th>{esc(SHORT_FOLDER.get(k, t))}</th>' for k, t, *_ in FOLDERS)
    rows = []
    for gid, gname, gdesc in GROUPS:
        games = [g for g in GAMES if g[5] == gid]
        if not games: continue
        rows.append(f'<tr class="grp"><th colspan="{2 + len(FOLDERS)}">{esc(gname)}<span>{esc(gdesc)}</span></th></tr>')
        for fn, name, desc, people, tags, _ in games:
            cells = ''.join(
                (f'<td><a href="{k}/{fn}" target="_blank" rel="noopener" title="{esc(name)}（{esc(SHORT_FOLDER.get(k, k))}）：在新分頁開啟">開啟</a></td>'
                 if exists(k, fn) else '<td class="na">—</td>') for k, *_ in FOLDERS)
            rows.append(f'<tr><td class="gname" title="{esc(desc)}">{esc(name)}</td><td class="ppl">{esc(people)}</td>{cells}</tr>')
    return (f'<section class="all" id="all-games"><h2>所有遊戲總表<a class="to-top" href="#">↑ 回到上方</a></h2>'
            f'<p class="lead">每個遊戲都有四種操控版本，點「開啟」會在新分頁開始遊戲。區網連線對戰需要先架設伺服器（Android 手機 App 或電腦），請看上方「區網連線對戰」的說明。</p>'
            f'<div class="tbl-wrap"><table><thead><tr><th>遊戲</th><th>人數</th>{head}</tr></thead><tbody>{"".join(rows)}</tbody></table></div></section>')


def build_index():
    picks = ''.join(
        f'<a class="pick-card" href="#{k}">{icon(k)}<b>{esc(t)}</b><span>{esc(lead)}</span></a>' for k, t, lead, _, _ in FOLDERS)
    picks += (f'<a class="pick-card lan" href="#Keyboard-lan">{icon("lan")}<b>區網連線對戰</b>'
              f'<span>每位玩家一台電腦、平板或手機，在同一個區網連線比賽</span></a>')
    count = sum(1 for k, *_ in FOLDERS for g in GAMES if exists(k, g[0]))
    doc = f'''<!DOCTYPE html>
<!--
    作者：{AUTHOR}
    網站：{SITE}
    本頁由 tools/make_index.py 產生，請改該程式後重新產生
-->
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>無人機足球 模擬遊戲</title>
<meta name="description" content="無人機足球 3D 模擬遊戲：練習、AI 對戰、多人對戰、FAI 正式賽制、競速關卡與區網連線對戰，支援鍵盤、觸控、遊戲手把與控制板。">
<style>{CSS}</style>
</head>
<body>
<div class="wrap">
<header class="hero">
  <h1>無人機足球 模擬遊戲</h1>
  <p>在瀏覽器裡練習無人機足球：從自由飛行、AI 對戰、多人同機對戰、FAI 正式賽制，到競速關卡與區網連線比賽。不用安裝，點選下方遊戲即可開始。</p>
  <div class="by">作者：{esc(AUTHOR)}　·　<a href="{SITE}">{SITE.replace("https://", "")}</a>　·　共 {count} 個遊戲網頁</div>
  <a class="cta-all" href="#all-games"><b>所有遊戲總表</b><span>一張表看完全部遊戲與四種操控版本，點一下直接開始</span><i>↓</i></a>
</header>

<h2 class="pick">第一步：選擇你的操控方式</h2>
<nav class="picker">{picks}</nav>

<div class="guide"><b>怎麼挑遊戲？</b>　第一次玩先從「入門練習」開始熟悉操控 → 再到「單人挑戰 AI」 → 和朋友一起玩選「多人同機對戰」或「區網連線對戰」 → 想體驗正式比賽選「FAI 正式賽制」；準備考無人機專業操作證選「術科測驗模擬」。卡片上的標籤標示玩家人數與玩法。每個遊戲都能在地面切換有刷／無刷馬達與 3 段速度檔位（B／G 鍵；鍵盤多人版為 Shift+B／Shift+G），預設有刷、低速。</div>

{chr(10).join(section(f) for f in FOLDERS)}

{all_table()}

<footer>無人機足球 模擬遊戲　·　作者：{esc(AUTHOR)}　·　<a href="{SITE}">{SITE}</a><br>3D 引擎：three.js（MIT 授權）</footer>
</div>
<a class="fab-all" id="fabAll" href="#all-games">所有遊戲總表 ↓</a>
<script>
// 浮動「所有遊戲總表」按鈕：上方大按鈕或總表本身在畫面中時隱藏，其餘時候顯示
(function () {{
  const fab = document.getElementById('fabAll'), cta = document.querySelector('.cta-all'), all = document.getElementById('all-games');
  if (!fab || !cta || !all || !('IntersectionObserver' in window)) return;
  const seen = new Map();
  const io = new IntersectionObserver((es) => {{
    es.forEach(e => seen.set(e.target, e.isIntersecting));
    fab.classList.toggle('show', !seen.get(cta) && !seen.get(all));
  }});
  io.observe(cta); io.observe(all);
}})();
</script>
</body>
</html>
'''
    open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='\n').write(doc)
    return count


# ============================ README.md ============================
def build_readme(count):
    L = ['# 無人機足球 模擬遊戲', '',
         f'作者：{AUTHOR}　', f'網站：{SITE}', '',
         '在瀏覽器裡練習無人機足球的 3D 模擬遊戲：自由飛行、AI 對戰、多人同機對戰、FAI 正式賽制、競速關卡與區網連線對戰。'
         '支援鍵盤、平板／手機觸控、USB 或藍牙連線的遊戲手把，以及接 PS2 手把的藍牙／序列埠控制板。',
         '', f'共 {count} 個遊戲網頁，每個都是獨立的單一 html 檔，不需要安裝。另附「無人機積木飛控（Blockly）」與「FPV 穿越闖關」（見下方說明）。', '',
         '## 開始玩', '',
         f'- **線上**：開啟遊戲選單 {BASE}',
         '- **離線**：下載整個資料夾，用瀏覽器開啟 `index.html`。每個版本資料夾內附 `lib/three`（3D 引擎），沒有網路也能玩；'
         '只拿單一 html 檔時會自動改從網路載入 3D 引擎', '',
         '## 無人機積木飛控（Blockly）', '',
          '拖拉積木寫程式，讓無人機在 3D 場地照著飛。檔案放在本專案的 `Blockly/` 資料夾，跟對戰遊戲在同一個專案裡。', '',
          '### 開始玩', '',
          f'- **線上**：開啟 {BASE}Blockly/index.html',
          '- **離線**：下載整個資料夾，用瀏覽器開啟 `Blockly/index.html`。資料夾內附 `lib/three`（3D 引擎），沒有網路也能玩；'
          '只拿單一 html 檔時會自動改從網路載入 3D 引擎', '',
         '## FPV 穿越闖關', '',
         '獨立網頁：自己設計 FPV 穿越賽道，再用鍵盤、PS2 控制板或遊戲手把（USB 或藍牙）飛行計時。'
         '可從積木飛控模擬器上方的「🏁 FPV 闖關」按鈕開啟。', '',
         f'- **線上**：開啟 {BASE}Blockly/fpv.html', '',
         '## 操控方式（資料夾）', '',
         '| 資料夾 | 版本 | 需要 | 瀏覽器 |', '|---|---|---|---|']
    browsers = {'Keyboard': '任何新版瀏覽器', 'GamePad': 'Chrome／Edge（建議）', 'WebBluetooth': 'Chrome／Edge（電腦、Android）', 'WebSerial': '電腦版 Chrome／Edge'}
    for k, t, lead, need, notes in FOLDERS:
        L.append(f'| [{k}/]({k}/) | {t} | {need} | {browsers[k]} |')
    L += ['', '各版本的注意事項：', '']
    for k, t, lead, need, notes in FOLDERS:
        L.append(f'- **{t}（{k}）**：' + '；'.join(notes))
    L += ['', '## 遊戲列表', '',
          '同一個遊戲在每個資料夾都有一份，只差在操控方式。', '']
    for gid, gname, gsub in GROUPS:
        games = [g for g in GAMES if g[5] == gid]
        L += [f'### {gname}', '', gsub, '']
        L += ['| 遊戲 | 說明 | 人數 | 鍵盤／觸控 | 遊戲手把 | 藍牙控制板 | 序列埠控制板 |', '|---|---|---|---|---|---|---|']
        for file, name, desc, n, tags, _ in games:
            links = ' | '.join(f'[開啟]({BASE}{k}/{file})' if exists(k, file) else '—' for k, *_ in FOLDERS)
            L.append(f'| {name} | {desc} | {n}{"、" + "、".join(tags) if tags else ""} | {links} |')
        if gid == 'lan':
            L += [''] + [f'- {x}' for x in LAN_NOTES]
        L.append('')
    L += ['## 教練機模式', '', '「前鋒機挑戰」與「防守機挑戰」兩個遊戲（四種操控版本都有）可以開啟教練機模式：', ''] + [f'- {x}' for x in COACH_NOTES] + [
          '', '| 版本 | 教練用什麼操控 |', '|---|---|'] + [f'| {k} | {v} |' for k, v in COACH_DEVICES] + ['']
    L += ['## PS2 控制板範例程式（PS2 資料夾）', '',
          '藍牙控制板版與序列埠控制板版需要一塊控制板讀取 PS2 手把，再把搖桿值傳給遊戲網頁。[PS2/](PS2/) 資料夾內附範例程式：', '',
          '| 範例 | 用於 | PS2 接腳 |', '|---|---|---|']
    for k in ('WebBluetooth', 'WebSerial'):
        for d, t, pin in PS2_EXAMPLES[k]:
            L.append(f'| [{d.rstrip("/").split("/")[-1]}]({d.replace(" ", "%20")}) | {t} | {pin} |')
    L += ['', f'- {PS2_FILES}',
          '- 各資料夾另附「Claude 改寫遊戲提示詞.txt」：請 Claude 修改遊戲網頁支援控制板時使用的說明', '',
          f'### PS2 無線接收器轉接板接線', '',
          f'PS2 無線接收器插在轉接板上，轉接板用 6 條線接到開發板（完整表格：[接線對照表.xlsx]({WIRING_FILE.replace(" ", "%20")})）：', '',
          '| ' + ' | '.join(WIRING_HEAD) + ' |', '|' + '---|' * len(WIRING_HEAD)] + [
          '| ' + ' | '.join(r) + ' |' for r in WIRING] + [''] + [f'- {x}' for x in WIRING_PINS] + [
          '', '### 各開發板的 PS2 函式庫', '', '| 開發板 | 函式庫 | 說明 |', '|---|---|---|'] + [
          f'| {b} | [{n}]({u}) | {d} |' for b, n, u, d in PS2_LIBS] + ['', f'> {PS2_LIBS_NOTE}',
          '', '### 接線與測試步驟', ''] + [f'{i}. {x}' for i, x in enumerate(WIRING_STEPS, 1)] + [
          '', '### 常見問題', ''] + [f'- {x}' for x in WIRING_FAQ] + [
          '', '### 資料格式', ''] + [f'- {x}' for x in DATA_FORMAT] + [
          '- 序列埠：傳輸速率 115200，每筆以換行結尾（`Serial.println`）',
          '- 藍牙：BLE UART 以通知（notify）送出，每筆可用換行結尾，也可以一次通知送一筆', '',
          '### 按鍵起降（R1 起飛、R2 降落、L1 教練接管）', ''] + [f'- {x}' for x in EXTEND_NOTES] + [
          '', 'Arduino 送出範例（序列埠版；藍牙版把同樣的字串交給 `characteristicTX->setValue()` 後 `notify()`）：', '',
          '```cpp', EXTEND_ARDUINO, '```', '']
    L += ['## 共通操控（鍵盤）', '',
          '| 按鍵 | 功能 |', '|---|---|',
          '| W／S | 油門上升／下降（放開維持高度） |', '| A／D | 向左／向右偏航旋轉 |', '| 方向鍵 | 前進、後退、左右側滾 |',
          '| T／L | 一鍵起飛／降落 |', '| C | 切換鏡頭視角（追蹤／操控手／座艙／自由） |', '| [ ／ ] | 操控手視野縮小／放大 |',
          '| Ctrl＋Shift＋方向鍵 | 移動操控手站位（單人遊戲；Ctrl＋Shift＋Home 回到預設） |', '| R | 重設 |', '| M | 靜音 |',
          '| B | 切換有刷／無刷馬達（在地面時；預設有刷） |', '| G | 切換速度檔位（低／中／高；預設低速） |', '',
          '遊戲手把、藍牙控制板、序列埠控制板版本也能用電腦鍵盤的 T／L 起飛／降落（多人遊戲為全部無人機一起，與畫面上的起飛／降落按鈕相同）、[ ／ ] 調整視野、Ctrl＋Shift＋方向鍵移動站位（自由練習、前鋒機挑戰、防守機挑戰）、B／G 切換馬達與檔位。', '',
          '### 操控手站位', '',
          '原本的定中、定左、定右三種固定視角合併成一個「操控手」視角，比賽前或比賽中都能依個人習慣自由調整站立位置：', '',
          '- 範圍：左右到場地兩側邊緣（中線左右各 1.5 公尺，等於場地寬度 3 公尺），前後從貼網到網後 1 公尺；眼睛高度固定 1.53 公尺（165 公分身高）',
          '- 預設：前鋒機站在網邊正中央（原本的定中）；防守機站在原本定左／定右的位置（網後 1 公尺、偏離中線 0.9 公尺；雙防守機一左一右）',
          '- 單人遊戲：Ctrl＋Shift＋方向鍵移動（↑ 往網前、↓ 往後、← → 左右），Ctrl＋Shift＋Home 回到預設；鍵盤版按住 Ctrl＋Shift 時暫停下降與方向鍵飛行，建議在起飛前或懸停時調整',
          '- 遊戲手把版：手把十字鍵，比賽中也能邊飛邊調整；多人遊戲中各玩家用自己手把的十字鍵',
          '- 每個畫面鏡頭按鈕旁的「站位」按鈕：按住箭頭移動、「回中」回到預設（多人共用鍵盤、手機平板用）',
          '- 站位只影響自己的畫面（區網連線也不傳給主機），並記在瀏覽器裡，下次開啟沿用', '',
          '### 機尾燈識別', '',
          '每台無人機的護籠顏色代表隊伍，機尾燈則用來分辨前鋒機與防守機：', '',
          '- 防守機：尾燈與本隊同色（紅隊紅燈、藍隊藍燈）',
          '- 前鋒機：尾燈用對手顏色（紅隊前鋒機亮藍燈、藍隊前鋒機亮紅燈），一眼就能找到場上的進攻機', '',
          '### AI 防守機分工', '',
          '有兩台 AI 防守機的遊戲（前鋒機挑戰、玩家隊 vs AI 隊、FAI 賽制 vs AI 隊）採固定分工，動作刻意擬人化（慢半拍、偶爾遲疑或移動過頭、機頭平滑轉向）：', '',
          '- 保守機：在門口不規則游移，不離開門口；前鋒機進到離門約 1.6 公尺內開始注意，約 0.7 公尺內全力攔截',
          '- 積極機：前鋒機進到約 1.5 公尺內才上前盯防，擋在前方保持約 0.8～1.1 公尺；被繞過會從側邊繞回來擋',
          '- 積極機偶爾衝撞：先往後拉蓄力再鎖定方向直衝，看到後拉就變向有機會閃開；撞到會把前鋒機撞退，之後要冷卻數秒',
          '- 只有一台 AI 防守機的遊戲（雙人對戰：前鋒 vs 防守、防守機挑戰），AI 固定當保守機守門，上前盯人由玩家負責', '',
          '| 難度 | 跟隨延遲 | 衝撞前蓄力 | 衝撞速度 | 衝撞冷卻 |', '|---|---|---|---|---|',
          '| 簡單 | 0.40 秒 | 0.45 秒 | 每秒 1.8 公尺 | 7～11 秒 |',
          '| 中等 | 0.28 秒 | 0.32 秒 | 每秒 2.4 公尺 | 6～10 秒 |',
          '| 困難 | 0.22 秒 | 0.20 秒 | 每秒 2.7 公尺 | 5～9 秒 |', '',
          '鍵盤多人同機版每位玩家使用不同的一組按鍵（開始畫面有完整按鍵表），馬達與檔位改用 Shift+B／Shift+G，全隊共用同一設定；'
          '區網連線版每位玩家都用上表的按鍵，馬達與檔位由主機設定。平板、手機會顯示虛擬搖桿。', '',
          '## 資料夾結構', '', '```',
          'index.html       遊戲選單網頁',
          'Keyboard/        鍵盤／觸控版（每個版本資料夾都含區網連線版 *_lan.html、lan_server.py、start_lan_server.bat、連線版使用說明.txt）',
          'GamePad/         遊戲手把版（另含「手把橋接」程式、UsbTreeView）',
          'WebBluetooth/    藍牙控制板版',
          'WebSerial/       序列埠控制板版',
          '  └ lib/three/   每個版本資料夾各一份 three.js r128',
          'Blockly/         無人機積木飛控（Blockly/index.html）與 FPV 穿越闖關（Blockly/fpv.html）',
          'PS2/             PS2 手把控制板範例程式（藍牙 ESP32；序列埠 ESP32、Arduino UNO）、PS2X_lib 函式庫、接線對照表與 Claude 改寫遊戲提示詞',
          'android/         區網主機 Android App（手機開熱點當連線伺服器；建置與使用見 android/App使用說明.md）',
          '.github/         GitHub 自動建置 Android App（APK）的設定',
          'tools/           維護用程式（共用程式同步、圖示、樣式、連線版與本頁產生器）',
          '維護說明.md       開發與維護說明', '```', '',
          '## 使用的第三方程式庫', '',
          '- [three.js](https://threejs.org/) r128（MIT 授權）：3D 繪圖引擎', '',
          '圖示為自製 SVG，字型使用作業系統內建字型。', '']
    open(os.path.join(ROOT, 'README.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L))


if __name__ == '__main__':
    n = build_index()
    build_readme(n)
    print(f'index.html、README.md 已產生（{n} 個遊戲網頁）')
