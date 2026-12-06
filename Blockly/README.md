# 無人機積木飛控（Blockly）

用 Blockly 積木程式控制無人機的單機任務模擬器（three.js）。

## 資料夾結構

```
Blockly/
├── drone_soccer_blockly.html   主網頁
├── README.md
├── lib/                        離線函式庫（不連網也能執行）
│   ├── three/                  three.min.js、OrbitControls.js、BufferGeometryUtils.js（r128）
│   ├── tfjs/                   tf-4.20.0.min.js（AI 積木用）
│   └── blockly/                Blockly 12.3.1（Apache-2.0 授權）
├── plugin/ContinuousToolbox/   連續工具箱外掛（法蘭斯 開發，需 Blockly 12.3.1）
├── png/                        工具箱目錄圖示（檔名＝categorystyle 名稱，192×192）
└── scenes/                     場景模組（可替換）
    ├── scene_registry.js       場景登錄器與共用工具（必須最先載入）
    ├── outdoor_city.js         場外場景：城市街區（白天）
    └── indoor_basic.js         場內布置：基本場地（無布置）
```

## 多腳本同時執行（非同步）

工作區可以放多個「▶ 按下執行程式時」，每個都是獨立的腳本，按下「執行程式」後同時開始、各自執行，不必等另一個腳本的積木做完。例如：腳本 1 讓人物圖片在場景中來回走，腳本 2 同時用 YOLO 偵測人物位置並追蹤（範例 15、16）。

- 變數在各腳本之間共用，可用來傳遞資料。
- 等待、條件等待、圖片物件移動／旋轉、YOLO／Teachable Machine 辨識：各腳本互不影響。
- 飛行指令（起飛、移動、旋轉、懸停、搖桿…）同一時間只有一個生效：後下的指令接手，先前那個積木提前結束（記錄區會註明被哪個腳本取代）。
- 每個腳本各自標示正在執行的積木。按「停止」、撞網失敗或任一腳本出錯時，所有腳本一起停止。

## 清單與函式

- **清單**：建立清單、重複、長度、是否為空、搜尋、取得／設定第幾項、取出子清單、文字拆成清單、排序、反轉，以及「為清單中的每個項目」迴圈。
- **函式**：可自訂有參數、有回傳值的積木。函式裡可以放任何積木（飛行、等待、YOLO 偵測…），呼叫時會等函式做完再往下；函式裡的積木一樣會標示執行位置，按「停止」也會立即中斷。函式定義積木獨立放在工作區即可，所有腳本都能呼叫。
- 範例 17 示範兩者：用兩個清單存航點座標，把「報座標、飛過去、停一下」包成「飛到航點 x, y」函式，用計數迴圈依序呼叫。

## 任務規則與介面

- **撞到護網＝任務失敗**：執行積木程式時，只要撞到四面網牆或頂網，就會立即煞停、終止程式並跳出提示，出問題的積木會保持標示。用鍵盤手動飛行不算失敗。設定在主程式的 `FAIL_ON`（`net` 護網、`obstacle` 場內障礙物、`hardLanding` 重落地）。
- **距離感測**：「[前／後／左／右／上／下／最近] 方向到 [護網／護網或障礙物] 的距離」。機頭正對網牆時＝球機中心到護網的最短距離減去球機半徑（0 表示已貼著）；斜向時是沿該方向還能移動多遠。搭配「主動煞停距離」可在撞網前停下（見範例 6）。
- **圖片物件**：「放置圖片物件」積木可貼入 base64 圖片字串（點積木上的縮圖，或選擇圖檔自動轉換），指定位置、離地高度、寬高（填 0 依比例）、正面朝向與是否碰撞，系統產生扁平立牌；背面經鏡像處理，兩側看都是正的圖，PNG 透明背景自動去背。同名稱再放會取代；勾選「從起飛位置開始」時，每次執行會先清除上次放的圖片物件。適合放真實照片給鏡頭做影像辨識訓練。「移動圖片物件」可在程式執行中讓物件出現在新位置（0 秒＝立即）或平滑移動與轉向（可選擇繼續執行或等到完成，碰撞範圍跟著移動）；「旋轉圖片物件」以物件中心做三軸旋轉（偏航＝正面朝向、俯仰＝上緣往正面倒為正、翻滾＝從正面看順時針為正；可「轉到」指定角度或「再轉」累加），「持續旋轉圖片物件」設定每秒角速度（全 0 停止）；碰撞範圍隨旋轉更新。「圖片物件 的 X／Y／離地高度／偏航／俯仰／翻滾…」可讀取目前狀態做相對移動。
- **版面**：積木區與 3D 畫面中間的分隔線可拖曳調整比例（窄螢幕為上下），雙擊恢復預設。
- **鏡頭畫面**：上方「鏡頭」按鈕或鍵盤 V 切換「前＋下／只有前／只有下／隱藏」。隱藏時不繪製，AI 辨識與截圖仍可使用。

## 函式庫載入方式

所有函式庫都已附在 `lib/`，直接雙擊開啟網頁即可離線執行。three.js 與 TensorFlow.js 若本機檔案遺失，才會改從網路（CDN）下載；Blockly 只用本機：

| 函式庫 | 本機路徑 | 網路備援 |
|---|---|---|
| three.js r128（含 OrbitControls、BufferGeometryUtils） | `lib/three/` | cdnjs／jsDelivr |
| Blockly 12.3.1 | `lib/blockly/`（`blockly_compressed.js`、`blocks_compressed.js`、`javascript_compressed.js`、`msg/zh-hant.js`、`media/`） | 無（只用本機） |
| TensorFlow.js 4.20.0（AI 積木第一次使用時才載入） | `lib/tfjs/tf-4.20.0.min.js` | jsDelivr |

YOLO 與 Teachable Machine 模型一律從遠端網址載入，所以 AI 積木載入模型時仍需要網路；其他功能（飛行、感測、碰撞、圖片物件、存檔／開啟）都可完全離線使用。

`lib/blockly/` 必須是 **12.3.1**（連續工具箱外掛依此版本開發），不會再從網路下載 Blockly。

## 內建圖片

「放置內建圖片物件 [person：男士 ▾]」不用貼 base64，從下拉選單選圖即可放進空間（寬或高填 0 依比例計算）。選單名稱格式為「分類：名稱」，分類就是 YOLO 的物件名稱。目前內建一張：男士全身照（內建 YOLO 可辨識為 person）。新增圖片：在主網頁 `BUILTIN_IMAGES` 加一筆 `{ name: '分類：名稱', data: 'data:image/png;base64,…' }`。

範例 11 用這張照片示範（圖片物件名稱「男士」）：無人機平滑轉向讓人物置中，連續對準後人物換到新位置，共換 5 次。

## YOLO 物件名稱

「內建模型物件 [person（人）▾]」積木列出內建 YOLOv8n 的 80 種物件（英文名稱＋中文），可直接放進「偵測到…的數目」「有偵測到…？」「第 N 個…物件的…」的物件名稱空格；實際代入的是模型輸出的英文名稱。把它拖走後，空格會恢復成文字欄位（留空＝全部物件），自訂模型仍可自己填名稱。

## 工具箱

左側為連續工具箱：所有分類的積木排成一條長清單，點分類會捲到該段，捲動時分類也會跟著標示。「自動關閉」勾選時，拖出積木後清單自動收起。
分類圖示放在 `png/`，檔名就是分類的 `categorystyle`（例如 `drone_fly_category.png`），換圖只要用同名檔案覆蓋。

## 場景

網頁右側「場景」按鈕可切換「場外場景」與「場內布置」，選擇會記在瀏覽器裡。
目前各只有一種；在 `scenes/` 新增檔案，並在主網頁的場景模組區加一行 `<script>`，就會自動出現在選單。

- **場外場景**：網籠外的城市、天空、霧、光線。只有場地內是粉色系，場外使用寫實多樣的顏色，各方位的建築風格與地標不同，方便影像辨識。
- **場內布置**：放在 3m × 6m 網籠內的物件組，可以附碰撞盒；無人機撞到會反彈，並觸發「碰撞」積木（撞到的位置＝物件名稱）。

### 新增場外場景

```js
DroneScenes.registerOutdoor({
    id: 'night',                    // 唯一代號
    name: '夜晚城市',               // 選單顯示名稱
    environment: {                  // 天空、霧、光線（可省略，用預設值）
        background: 0x0b1020,
        fog: { color: 0x0b1020, near: 30, far: 160 },
        sky: { top: 0x020617, mid: 0x0f172a, horizon: 0x1e293b },
        hemi: { sky: 0x334155, ground: 0x111827, intensity: 0.5 },
        ambient: 0.15,
        sun: { color: 0xc7d2fe, intensity: 0.4 }
    },
    build(ctx) {
        // 所有物件加到 ctx.group；切換場景時整組移除並釋放記憶體
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x1f2937 }));
        ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04;
        ctx.group.add(ground);
    }
});
```

### 新增場內布置

座標用場地座標：X 西→東（-1.5～1.5）、Y 南→北（-3～3），單位公尺。

```js
DroneScenes.registerIndoor({
    id: 'pillars',
    name: '柱子障礙',
    build(ctx) {
        ctx.addBox({ x: 0, y: 1, w: 0.6, d: 0.6, h: 1.2, color: 0x3b82f6, name: '藍色柱子' });
        ctx.addBox({ x: -0.8, y: -1, w: 0.4, d: 0.4, h: 0.4, z: 1.6, color: 0xf59e0b, name: '懸空方塊' });
    }
});
```

`ctx` 提供：

| 名稱 | 說明 |
|---|---|
| `ctx.addBox({ x, y, w, d, h, z, color, name, collide, opacity })` | 放方塊並自動加碰撞盒（`collide: false` 只放外觀） |
| `ctx.addCollider({ x, y, w, d, h, z, name })` | 只加碰撞盒，搭配自己做的造型 |
| `ctx.group` | 自己建立的 three.js 物件加到這裡 |
| `ctx.toWorld(x, y)` | 場地座標 → three.js 世界座標 `{ x, z }` |
| `ctx.field` | `{ width: 3, length: 6, height: 3 }` |
| `ctx.util` | `mulberry32`（可重現亂數）、`tint`（頂點色）、`canvasTex`（canvas 貼圖）、`merge`（合併網格） |

程式中也可以呼叫 `SceneManager.setOutdoor(id)`、`SceneManager.setIndoor(id)` 切換場景，之後若要做成積木可直接使用。
