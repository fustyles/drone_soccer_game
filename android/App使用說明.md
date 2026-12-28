作者：法蘭斯 (台灣高雄)
網站：https://github.com/fustyles

# 無人機足球主機（Android App）

手機開熱點後打開這個 App，這支手機就是區網連線對戰的伺服器，不用另外準備電腦。

- App 內建所有遊戲網頁，玩家連上熱點後，用瀏覽器打開 App 上顯示的網址（或掃 QR Code）就能玩，不用事先下載遊戲資料夾。
- 連線版遊戲的「伺服器位址」會自動填好。
- 通訊方式和電腦版的 start_lan_server.bat 完全相同，可以互相替換。
- 支援 Android 7.0 以上。

## 一、取得安裝檔（APK）

### 方法 A：用 GitHub 自動建置（不用安裝任何軟體）

1. 把整個遊戲資料夾上傳到 GitHub，要包含 `android` 資料夾和 `.github/workflows/android-apk.yml`。
   - `.github` 是隱藏資料夾，用網頁拖曳上傳時可能被略過。如果被略過：到 GitHub 專案的 **Actions → New workflow → set up a workflow yourself**，檔名填 `android-apk.yml`，把這個檔案的內容貼上後按 Commit。
2. 上傳後 GitHub 會自動開始建置，約 3～5 分鐘。也可以到 **Actions → 建置 Android App → Run workflow** 手動建置。
3. 建置完成（綠色勾勾）後，安裝檔會放在固定的下載網址，任何人都能下載，可以直接分享給學生：
   `https://github.com/fustyles/drone_soccer_game/releases/download/android-latest/DroneSoccerHost.apk`
   （也可以在專案首頁右側的 **Releases**，或該次執行頁面最下方的 **Artifacts** 下載）
4. 之後遊戲有更新並上傳，App 也會自動重新建置，裡面的遊戲一起更新。

### 方法 B：用 Android Studio 建置

1. 用 Android Studio 開啟 `android` 資料夾。第一次開啟會自動下載需要的元件。
2. 選單 **Build → Build App Bundle(s) / APK(s) → Build APK(s)**。
3. 產生的檔案在 `android/app/build/outputs/apk/`。

> `android` 資料夾必須放在遊戲資料夾裡（和 index.html 同一層）。建置時會自動把 index.html、Keyboard、GamePad、WebBluetooth、WebSerial、PS2 複製進 App。

## 二、安裝到手機

1. 把 APK 傳到手機，例如用 LINE、雲端硬碟或 USB 線，點一下安裝。
2. 第一次安裝時手機會詢問是否允許「安裝不明來源的應用程式」，請允許。
3. 開啟 App 時如果詢問通知權限，建議允許。通知列會顯示伺服器運作中，也能從那裡停止伺服器。
4. App 用固定的簽署金鑰（`android/app/signing.keystore`），新版可以直接覆蓋安裝舊版。

## 三、比賽時怎麼用

1. 開啟手機熱點，再開啟 App。
   - 畫面會顯示連線網址與 QR Code，例如 `http://192.168.43.1:8790/`。
   - 每次開熱點的網址可能不同，以 App 畫面為準。
2. 主機與玩家都連上這支手機的熱點。
3. 依操控版本開啟遊戲：

| 版本 | 怎麼開 |
|---|---|
| 鍵盤／觸控版 | 瀏覽器打開 App 上的網址 → 遊戲選單 → 連線版 → 選位置（位址自動填好） |
| USB 手把版 | 同上。若瀏覽器讀不到手把，改用下一列的方式 |
| 序列埠／藍牙控制板版 | 瀏覽器規定控制板只能在本機檔案或 https 網頁使用，請在電腦開啟下載的資料夾裡的連線版網頁，伺服器位址填 App 上顯示的 `ws://…:8790` |

4. 主機（觀戰兼跑比賽）有兩種選擇：
   - 用一台筆電或平板打開同一個網址，選「主機」。
   - 在 App 按「在這支手機開啟遊戲選單」，直接用這支手機當主機。這樣較耗電、較燙，建議接上充電。
5. 切到其他 App 或關掉螢幕時，伺服器會繼續運作。要停止時，按 App 下方的「停止伺服器並關閉 App」，或通知列的「停止伺服器」。

小提醒：

- 手機熱點通常最多連 8～10 台，6 位玩家加 1 台主機足夠。
- 不需要行動數據，也不需要網際網路。熱點沒有連上網際網路也能用。
- 手機也可以不開熱點，改連上場地的 Wi-Fi 路由器。App 會顯示手機在那個網路的網址。
- 在 App 裡的遊戲中按手機的「返回」，可以回到控制畫面。

## 四、加密連線（實驗）

控制畫面有一個「加密連線（實驗）」開關。打開後，除了原本的一般網址，App 會另外提供加密網址 `https://手機IP:8791/`，遊戲連線改用 `wss://`。

- **目的**：測試序列埠／藍牙控制板版能不能直接從網址開啟、不必下載資料夾。瀏覽器規定控制板只能在本機檔案或 https 網頁使用。
- **憑證從哪來**：
  - 第一次打開開關時，App 會在手機上自己產生一張憑證，約需 1～2 秒。不用購買，也不需要網路。
  - 私鑰只存在這支手機的 App 私有資料夾，之後沿用同一張。
  - 控制畫面會顯示憑證指紋的開頭，可以和瀏覽器看到的憑證比對。
- **第一次連線會出現警告**：瀏覽器不認識手機自己簽的憑證，會顯示「你的連線不是私人連線」。
  - Chrome／Edge：按「進階」→「繼續前往」。
  - Safari：按「顯示詳細資訊」→「瀏覽此網站」。
  - 熱點網址改變、或瀏覽器忘記這個選擇時，需要再按一次。
- **測試方法**：開關打開後，在控制畫面切到「加密連線（https，實驗）」，用 QR Code 或網址開啟「序列埠控制板」或「藍牙控制板」的連線版，選好位置後按控制板的「連線」。
  - 能選到控制板：這個瀏覽器在加密網址下可以用控制板。
  - 按了沒反應或沒有裝置清單：這個瀏覽器不允許，請照舊使用本機檔案。
- 開關會被記住，下次開 App 自動沿用。原本的一般網址（http）一直都可以用，不受影響。

## 五、檔案說明（維護用）

```
android/
  app/src/main/java/tw/fustyles/dronesoccer/
    MainActivity.java      主畫面（全螢幕瀏覽器，顯示控制畫面或遊戲）
    ServerService.java     前景服務：讓伺服器在背景、關螢幕時繼續運作
    AssetSource.java       從 App 內讀取網頁檔案
    server/LanServer.java  伺服器本體：網頁＋WebSocket 中繼（通訊協定與 lan_server.py 相同）
    server/Json.java       JSON 解析／輸出
    server/CertUtil.java   加密連線（實驗）用的自簽憑證產生器
  app/src/main/assets/app/
    control.html           App 控制畫面（連線網址、QR Code、進行中的場地、連線紀錄）
    qrcode.js              QR Code 產生器（Kazuhiko Arase，MIT 授權）
  app/build.gradle         建置設定（自動複製遊戲檔案、簽署金鑰）
  server-test/DesktopMain.java  在電腦上直接執行同一份伺服器程式（測試用，不會打包進 App）
```

- 伺服器網址：
  - `/`：遊戲選單。
  - `/__app/`：控制畫面。
  - `/__info`：狀態資料（JSON）。
  - `/__status`：狀態頁。
  - WebSocket 與網頁共用 8790 埠。
  - 加密連線（實驗）開啟時，另外在 8791 埠提供 https:// 與 wss://。
- 修改 `lan_server.py` 的通訊規則時，`LanServer.java` 也要同步修改。
- 要升級版本號時，修改 `app/build.gradle` 的 `versionCode`（每次加 1）與 `versionName`。
