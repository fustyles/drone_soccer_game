/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// 多旋翼機術科測驗模擬（依民航局 AC 107-005D「遙控無人機術科測驗規範」）
//   exam_core.js：考場場地、考試機外型、飛行手感（姿態／定位模式、風）、視角
//   exam_items.js：測驗項目與自動判定
//   exam_ui.js：選單、檢查表、任務規劃、問答、報告表與流程
// 由 tools/exam/build_exam.py 嵌入四種操控版本（以各資料夾的「自由練習」頁為基礎）。
// 座標：考場圖（紙面）x 向右、y 遠離應考人；世界座標 X = x、Z = -y，起降點 H 在原點。
//   機頭朝外 = 朝 -Z（rotation.y = π），朝內 = 0，朝左 = -π/2，朝右 = π/2；順時針旋轉 = rotation.y 減少。
// ============================================================
window.EXAM_PAGE = true;
var EXAM = window.EXAM = (function () {   // eslint-disable-line no-var
    'use strict';
    const EX = {};
    const D2R = Math.PI / 180;
    const HEAD = { OUT: Math.PI, IN: 0, LEFT: -Math.PI / 2, RIGHT: Math.PI / 2 };
    const HEAD_NAME = { OUT: '朝外', IN: '朝內', LEFT: '朝左', RIGHT: '朝右' };
    EX.HEAD = HEAD; EX.HEAD_NAME = HEAD_NAME;
    EX.ALT_MAX = 40;          // 本頁目標高度上限（公尺），取代足球場的 2.6 公尺
    EX.TAKEOFF_ALT = 1.6;   // 物理座標；離地高度 1.5 公尺     // 一鍵起飛高度（練習模式）

    // 紙面座標 → 世界座標
    function P(x, y, h) { return new THREE.Vector3(x, h || 0, -y); }
    function paper(v) { return { x: v.x, y: -v.z }; }
    EX.P = P; EX.paper = paper;
    function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
    EX.wrap = wrap;

    // ---------------- 考試機 ----------------
    // 依管理規則附件十二：基本級 I 多旋翼考試機對角馬達軸心距離 90～110 公分、起飛重量 4 公斤以上
    //   r：機身含槳的外圍半徑；foot：起落架外緣半徑（判定是否超出降落範圍）；gear：起落架高度
    //   tilt／climb／yaw：最大傾角（度）、升降速率（m/s）、偏航角速度（度/s）；tau：姿態反應時間常數
    //   lin／quad：空氣阻力（決定最高速度與慣性滑行距離）；vmax：定位模式的最高水平速度
    const CRAFTS = {
        mini: {
            label: '未達 2 公斤（小型四軸）', r: 0.24, foot: 0.09, gear: 0.07, model: 0.3, drift: 1.0, chase: [3.6, 1.4],
            tilt: 30, climb: 2.0, yaw: 110, yawRamp: 5.5, tau: 0.11, lin: 0.08, quad: 0.012, vmax: 5,
            spec: {
                type: '無人多旋翼機（四軸 X 型）', model: 'EX-250 練習機', mtow: '0.9 公斤', payload: '無（0 公斤）', cg: '機身幾何中心',
                prop: '7 吋（螺距 3.5 吋）', wheelbase: '30 公分', power: '無刷馬達 1504／2600KV ×4', battery: '3S 11.1V 2250mAh 鋰聚合物電池',
                radio: '2.4 GHz', endurance: '約 25 分鐘'
            }
        },
        big: {
            label: '2 公斤以上（級別 I 考試機）', r: 0.78, foot: 0.26, gear: 0.30, model: 1, drift: 1.4, chase: [7, 2.6],
            tilt: 25, climb: 2.5, yaw: 70, yawRamp: 3.0, tau: 0.22, lin: 0.06, quad: 0.012, vmax: 6,
            spec: {
                type: '無人多旋翼機（四軸 X 型）', model: 'EX-1000 考試機', mtow: '6.5 公斤', payload: '1 公斤', cg: '機身中心（電池置中）',
                prop: '22 吋（螺距 7.4 吋）', wheelbase: '100 公分', power: '無刷馬達 5010／340KV ×4', battery: '6S 22.2V 16000mAh 鋰聚合物電池',
                radio: '2.4 GHz', endurance: '約 20 分鐘'
            }
        },
        // 屆期換證（25 公斤以上）：級別 II（25～150 公斤）、級別 III（150 公斤以上）考試機
        //   外型沿用四軸 X 型，依軸距等比放大；越重傾角越小、反應越慢、慣性越大
        heavy: {
            label: '25～150 公斤（級別 II 考試機）', r: 1.45, foot: 0.48, gear: 0.55, model: 1.8, drift: 2.0, chase: [11, 3.8],
            tilt: 20, climb: 2.2, yaw: 50, yawRamp: 2.2, tau: 0.32, lin: 0.05, quad: 0.011, vmax: 7,
            spec: {
                type: '無人多旋翼機（四軸 X 型）', model: 'EX-1800 重型考試機', mtow: '32 公斤', payload: '10 公斤', cg: '機身中心（電池置中）',
                prop: '36 吋（螺距 11.8 吋）', wheelbase: '180 公分', power: '無刷馬達 X8／100KV ×4', battery: '14S 51.8V 30000mAh 鋰聚合物電池 ×2',
                radio: '2.4 GHz', endurance: '約 15 分鐘'
            }
        },
        xheavy: {
            label: '150 公斤以上（級別 III 考試機）', r: 2.1, foot: 0.7, gear: 0.8, model: 2.6, drift: 2.6, chase: [15, 5],
            tilt: 16, climb: 2.0, yaw: 38, yawRamp: 1.8, tau: 0.42, lin: 0.045, quad: 0.010, vmax: 7,
            spec: {
                type: '無人多旋翼機（四軸 X 型）', model: 'EX-2600 重型考試機', mtow: '160 公斤', payload: '50 公斤', cg: '機身中心（電池置中）',
                prop: '62 吋（螺距 20 吋）', wheelbase: '260 公分', power: '無刷馬達 X15／60KV ×4', battery: '18S 66.6V 60000mAh 鋰電池 ×2',
                radio: '2.4 GHz', endurance: '約 12 分鐘'
            }
        }
    };
    EX.CRAFTS = CRAFTS;
    EX.craftKey = 'mini';
    EX.craft = () => CRAFTS[EX.craftKey];
    EX.isBig = () => EX.craftKey !== 'mini';   // 2 公斤以上（含 25 公斤以上重型機）

    // ---------------- 場地（附錄 6 場地規範） ----------------
    const FIELDS = {
        // 基本級未達 2 公斤：15 m × 15 m（圖 9）
        small: {
            w: 15, top: 8.5, bottom: -6.5, surface: 0x5e8f45, line: 0xffffff,
            pilot: -3.55, helper: -4.15, judge: -4.75, net: -2.95,
            cones: { P1: [-6, 0], P2: [-6, 5], P3: [6, 5], P4: [6, 0] }, coneColor: 0xfacc15, coneH: 0.32,
            rectBands: [[[-7, -1], [7, 6]], [[-5, 1], [5, 4]]]
        },
        // 基本級、高級（未達 25 公斤）：30 m × 23 m，另有 80 m × 20 m 操作空域（圖 10、11）
        large: {
            w: 30, top: 13.7, bottom: -9.3, surface: 0x5d6673, line: 0xffffff,
            pilot: -7.3, helper: -7.9, judge: -8.5, net: -6.7,
            cones: { P1: [-6, 12], P2: [-12, 6], P3: [-6, 0], P4: [0, 6], P5: [6, 12], P6: [12, 6], P7: [6, 0] },
            coneColor: 0xf97316, coneH: 0.45, A: [-13.5, 12.5], B: [13.5, 12.5],
            airspace: { x0: -40, x1: 40, y0: -6.3, y1: 13.7 }, k: 1, hr: 1
        }
    };
    // 25～150 公斤（圖 12）與 150 公斤以上（圖 13）：把未達 25 公斤場地等比放大 1.5 倍、2 倍
    //   45 m × 34 m／60 m × 46 m 場地；8 字圓半徑 9／12 m；矩形航線 18 m／24 m 見方；
    //   操作空域 120 m × 30 m（級別 II）／160 m × 40 m（級別 III）；應考人站位距 H 10.5／14 m
    function scaledField(k, pilot) {
        const L = FIELDS.large, sc = (p) => [p[0] * k, p[1] * k], cones = {};
        Object.entries(L.cones).forEach(([n, p]) => { cones[n] = sc(p); });
        return {
            w: L.w * k, top: L.top * k, bottom: L.bottom * k, surface: L.surface, line: L.line,
            pilot: -pilot, helper: -pilot - 0.6, judge: -pilot - 1.2, net: -pilot + 0.6,
            cones, coneColor: L.coneColor, coneH: 0.45 + 0.2 * (k - 1), A: sc(L.A), B: sc(L.B),
            airspace: { x0: L.airspace.x0 * k, x1: L.airspace.x1 * k, y0: L.airspace.y0 * k, y1: L.airspace.y1 * k }, k, hr: k
        };
    }
    FIELDS.heavy = scaledField(1.5, 10.5);
    FIELDS.xheavy = scaledField(2, 14);
    EX.FIELDS = FIELDS;
    EX.fieldKey = 'small';
    EX.field = () => FIELDS[EX.fieldKey];
    EX.fk = () => EX.field().k || 1;    // 大場地放大倍率（未達 25 公斤＝1）
    EX.hr = () => EX.field().hr || 1;   // 起降點 H 半徑（公尺）
    EX.pilotPos = () => P(0, EX.field().pilot, 1.53);

    let fieldGroup = null, guideGroup = null;
    const groundTex = {};
    function canvasTex(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.anisotropy = 4;
        return t;
    }
    // 地面標線材質。layer：0 白線（跑道、中線、外框）、1 紅線（8 字圈、點位）、2 黃／橘線（矩形航線範圍，畫在最上層）
    //   不同顏色的線常常重疊（例如跑道線與矩形下緣都在 H 前後 2 公尺），若高度與深度偏移相同，
    //   顯示卡分不出誰在上面，會一格白一格黃地閃爍（z-fighting）。每層給不同的高度與偏移，上層永遠蓋住下層。
    function lineMat(color, opacity, layer) {
        const L = layer || 0;
        // toneMapped: false：不受 ACES 色調映射壓暗，白線維持純白、紅黃線維持飽和
        const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity: opacity || 1, toneMapped: false,
            polygonOffset: true, polygonOffsetFactor: -2 - L * 2, polygonOffsetUnits: -4 - L * 6 });
        m.userData.lift = 0.010 + L * 0.004;
        return m;
    }
    // 地面直線（紙面座標，寬 w 公尺）
    function segLine(g, x0, y0, x1, y1, w, mat, lift) {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
        m.position.set((x0 + x1) / 2, lift || mat.userData.lift || 0.012, -(y0 + y1) / 2);
        m.receiveShadow = true;
        g.add(m);
    }
    function rectLine(g, x0, y0, x1, y1, w, mat, lift) {
        segLine(g, x0, y0, x1, y0, w, mat, lift); segLine(g, x1, y0, x1, y1, w, mat, lift);
        segLine(g, x1, y1, x0, y1, w, mat, lift); segLine(g, x0, y1, x0, y0, w, mat, lift);
    }
    function circleLine(g, cx, cy, r, w, mat, lift, a0, a1) {
        const geo = new THREE.RingGeometry(r - w / 2, r + w / 2, 96, 1, a0 || 0, a1 === undefined ? Math.PI * 2 : a1);
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(cx, lift || mat.userData.lift || 0.012, -cy);
        g.add(m);
        return m;
    }
    function groundText(g, text, cx, cy, size, color, lift, rot) {
        const t = canvasTex(256, 256, (c, w, h) => {
            c.clearRect(0, 0, w, h);
            c.fillStyle = color; c.font = 'bold 170px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(text, w / 2, h / 2 + 8);
        });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
            map: t, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -24 }));
        m.rotation.x = -Math.PI / 2;
        if (rot) m.rotation.z = rot;
        m.position.set(cx, lift || 0.02, -cy);
        g.add(m);
    }
    // 起降點／興趣點標示：圓形紅底、白色外圈、白字，整塊一張貼圖
    function padMesh(g, cx, cy, r, text) {
        const t = canvasTex(512, 512, (c, w, h) => {
            c.clearRect(0, 0, w, h);
            c.fillStyle = '#b91c1c'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#ffffff'; c.lineWidth = w * 0.03; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - w * 0.035, 0, Math.PI * 2); c.stroke();
            c.fillStyle = '#ffffff'; c.font = `bold ${Math.round(w * 0.62)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(text, w / 2, h / 2 + w * 0.04);
        });
        t.anisotropy = 8;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshStandardMaterial({
            map: t, alphaTest: 0.5, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2
        }));
        m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI;   // 字的正面朝應考人
        m.position.set(cx, 0.006, -cy);                         // 貼平地面（起落架停在上面，不會被蓋住）
        m.receiveShadow = true;
        g.add(m);
        return m;
    }
    function labelSprite(text, color, scale) {
        const t = canvasTex(256, 128, (c, w, h) => {
            c.clearRect(0, 0, w, h);
            c.font = 'bold 72px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.lineWidth = 10; c.strokeStyle = 'rgba(15,15,18,.75)'; c.strokeText(text, w / 2, h / 2 + 3);
            c.fillStyle = color; c.fillText(text, w / 2, h / 2 + 3);
        });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
        s.scale.set(scale * 2, scale, 1);
        s.renderOrder = 5;
        return s;
    }
    // ---- 程式產生的擬真貼圖（不需外部圖檔） ----
    const rnd = (a, b) => a + Math.random() * (b - a);
    function texOf(key, w, h, draw, rep) {
        if (groundTex[key]) return groundTex[key];
        const t = canvasTex(w, h, draw);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        if (rep) t.repeat.set(rep[0], rep[1]);
        t.anisotropy = 8;
        groundTex[key] = t;
        return t;
    }
    function speckle(c, w, h, amt, alpha) {   // 細顆粒
        const img = c.getImageData(0, 0, w, h), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const n = (Math.random() - 0.5) * amt;
            d[i] += n; d[i + 1] += n; d[i + 2] += n;
        }
        c.putImageData(img, 0, 0);
        for (let k = 0; k < w * h / 900; k++) {   // 小石粒
            c.fillStyle = `rgba(${Math.random() < 0.5 ? '20,20,20' : '235,235,230'},${alpha * rnd(0.3, 1)})`;
            c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.4), rnd(1, 2.4));
        }
    }
    function blotches(c, w, h, n, dark, light) {   // 大面積的深淺斑駁、水漬
        for (let k = 0; k < n; k++) {
            const x = rnd(0, w), y = rnd(0, h), r = rnd(w * 0.05, w * 0.22);
            const gr = c.createRadialGradient(x, y, 0, x, y, r);
            const col = Math.random() < 0.6 ? dark : light;
            gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }
    // 水泥鋪面：一張貼圖＝一塊 5×5 公尺的版塊，四邊是伸縮縫
    function concreteTex(slab) {
        return texOf('concrete', 1024, 1024, (c, w, h) => {
            c.fillStyle = '#8b8e91'; c.fillRect(0, 0, w, h);
            blotches(c, w, h, 26, 'rgba(60,62,66,.18)', 'rgba(200,200,196,.14)');
            speckle(c, w, h, 22, 0.35);
            for (let k = 0; k < 7; k++) {   // 細小裂紋
                c.strokeStyle = 'rgba(40,40,42,.25)'; c.lineWidth = 1;
                c.beginPath(); let x = rnd(0, w), y = rnd(0, h); c.moveTo(x, y);
                for (let j = 0; j < 8; j++) { x += rnd(-25, 25); y += rnd(-25, 25); c.lineTo(x, y); }
                c.stroke();
            }
            c.fillStyle = 'rgba(35,36,38,.75)';   // 伸縮縫
            c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 4, h);
            c.fillStyle = 'rgba(230,230,226,.25)';
            c.fillRect(0, 4, w, 2); c.fillRect(4, 0, 2, h);
        }, null);
    }
    // 人工草皮（小場地鋪面）
    function turfTex() {
        return texOf('turf', 512, 512, (c, w, h) => {
            c.fillStyle = '#4f8a3a'; c.fillRect(0, 0, w, h);
            for (let i = 0; i < 9000; i++) {
                c.strokeStyle = `rgba(${rnd(40, 110)},${rnd(110, 170)},${rnd(30, 70)},.5)`;
                const x = rnd(0, w), y = rnd(0, h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(-2, 2), y - rnd(3, 7)); c.stroke();
            }
            blotches(c, w, h, 10, 'rgba(30,60,25,.15)', 'rgba(150,190,110,.12)');
        }, null);
    }
    // 修剪過的草坪：深淺交錯的割草條紋
    function lawnTex() {
        return texOf('lawn', 512, 512, (c, w, h) => {
            c.fillStyle = '#4a7a31'; c.fillRect(0, 0, w, h / 2);
            c.fillStyle = '#5b8f3b'; c.fillRect(0, h / 2, w, h / 2);
            for (let i = 0; i < 14000; i++) {
                c.strokeStyle = `rgba(${rnd(30, 100)},${rnd(90, 160)},${rnd(25, 60)},.35)`;
                const x = rnd(0, w), y = rnd(0, h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(-1.5, 1.5), y - rnd(2, 5)); c.stroke();
            }
            blotches(c, w, h, 12, 'rgba(25,45,15,.16)', 'rgba(170,190,110,.10)');
        }, null);
    }
    // 碳纖維斜紋編織
    function carbonTex() {
        return texOf('carbon', 256, 256, (c, w, h) => {
            const n = 16, s2 = w / n;
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
                const horiz = ((i + j) >> 1) % 2 === 0;
                const gr = horiz ? c.createLinearGradient(i * s2, j * s2, i * s2, (j + 1) * s2) : c.createLinearGradient(i * s2, j * s2, (i + 1) * s2, j * s2);
                gr.addColorStop(0, '#15171a'); gr.addColorStop(0.5, horiz ? '#3a3e45' : '#2a2d32'); gr.addColorStop(1, '#15171a');
                c.fillStyle = gr; c.fillRect(i * s2, j * s2, s2, s2);
            }
        }, [1, 1]);
    }
    // 外轉子馬達：鋁合金鐘罩上的散熱鏤空
    function motorTex() {
        return texOf('motor', 256, 64, (c, w, h) => {
            const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d9dde2'); gr.addColorStop(0.5, '#aab1b9'); gr.addColorStop(1, '#8d949c');
            c.fillStyle = gr; c.fillRect(0, 0, w, h);
            for (let i = 0; i < 12; i++) { c.fillStyle = '#1b1d21'; const x = i * w / 12 + 4; c.fillRect(x, h * 0.18, w / 12 - 9, h * 0.5); }
            c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, h - 6, w, 6);
        }, [1, 1]);
    }
    // 螺旋槳高速旋轉時的動態模糊圓盤（靠近槳尖較明顯，內側較淡，帶少許扇形明暗）
    function blurTex(front) {
        return texOf('blur' + (front ? 'F' : 'R'), 256, 256, (c, w, h) => {
            const cx = w / 2, R = w / 2;
            c.clearRect(0, 0, w, h);
            for (let k = 0; k < 2; k++) {
                const a0 = k * Math.PI;
                for (let a = 0; a < Math.PI * 0.55; a += 0.02) {
                    const f = 1 - a / (Math.PI * 0.55);
                    const gr = c.createRadialGradient(cx, cx, R * 0.12, cx, cx, R);
                    gr.addColorStop(0, 'rgba(20,20,22,0)');
                    gr.addColorStop(0.35, `rgba(25,25,28,${0.22 * f})`);
                    gr.addColorStop(0.9, `rgba(28,28,32,${0.5 * f})`);
                    gr.addColorStop(0.97, front ? `rgba(255,120,40,${0.55 * f})` : `rgba(235,235,235,${0.45 * f})`);
                    gr.addColorStop(1, 'rgba(0,0,0,0)');
                    c.fillStyle = gr;
                    c.beginPath(); c.moveTo(cx, cx); c.arc(cx, cx, R, a0 - a - 0.02, a0 - a + 0.02); c.closePath(); c.fill();
                }
            }
        }, null);
    }
    // 航行燈的光暈
    function glowTex() {
        return texOf('glow', 128, 128, (c, w, h) => {
            const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
            gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            c.fillStyle = gr; c.fillRect(0, 0, w, h);
        }, null);
    }
    // 機殼貼紙：機頭箭頭與編號
    function decalTex() {
        return texOf('decal', 256, 256, (c, w, h) => {
            c.clearRect(0, 0, w, h);
            c.fillStyle = '#ff6a13';
            c.beginPath(); c.moveTo(w / 2, 18); c.lineTo(w / 2 + 44, 92); c.lineTo(w / 2 + 16, 92); c.lineTo(w / 2 + 16, 128); c.lineTo(w / 2 - 16, 128); c.lineTo(w / 2 - 16, 92); c.lineTo(w / 2 - 44, 92); c.closePath(); c.fill();
            c.fillStyle = 'rgba(255,255,255,.92)'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center';
            c.fillText('EX-01', w / 2, 190);
            c.font = '20px sans-serif'; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('TRAINING', w / 2, 222);
        }, null);
    }

    // 交通錐：黑色方形橡膠底座＋橘色錐身＋兩道反光白帶
    function cone(g, x, y, color, h, label) {
        const grp = new THREE.Group();
        const orange = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
        const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f0, roughness: 0.22, clearcoat: 0.8, emissive: 0x222222 });
        const rubber = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.85 });
        const bw = h * 0.62, bh = h * 0.06;
        const base = roundedBox(bw, bh, bw, bw * 0.12, rubber); base.position.y = bh / 2; grp.add(base);
        const prof = (r0, r1, y0, y1) => [new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)];
        const body = new THREE.LatheGeometry([
            new THREE.Vector2(0, bh), new THREE.Vector2(h * 0.25, bh), new THREE.Vector2(h * 0.235, bh + h * 0.04),
            new THREE.Vector2(h * 0.06, h * 0.96), new THREE.Vector2(h * 0.045, h * 0.99), new THREE.Vector2(0, h)
        ], 32);
        const m = new THREE.Mesh(body, orange); grp.add(m);
        [[0.40, 0.53], [0.62, 0.72]].forEach(([a, b]) => {   // 反光帶：依錐身斜度做成略大一點的圓台
            const r = (t) => h * (0.235 - (0.235 - 0.06) * (t * h - bh - h * 0.04) / (h * 0.96 - bh - h * 0.04)) + 0.002;
            const band = new THREE.Mesh(new THREE.LatheGeometry(prof(r(a), r(b), h * a, h * b), 32, 0, Math.PI * 2), white);
            grp.add(band);
        });
        grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        // 地面紅色點位（規範圖上的紅點）
        const dot = new THREE.Mesh(new THREE.CircleGeometry(h * 0.62, 40), lineMat(0xc62f35, 1, 1));
        dot.rotation.x = -Math.PI / 2; dot.position.y = 0.014; grp.add(dot);
        if (label) { const s = labelSprite(label, '#ff8a1f', 0.36); s.position.set(0, 0.18, h * 0.9); grp.add(s); }
        grp.position.set(x, 0, -y);
        g.add(grp);
        return grp;
    }
    function person(g, x, y, shirt, faceDeg) {
        const grp = new THREE.Group();
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.85, 10), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
        legs.position.y = 0.43; grp.add(legs);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.6, 12), new THREE.MeshStandardMaterial({ color: shirt }));
        body.position.y = 1.15; grp.add(body);
        const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x431407 }));
        vest.position.y = 1.2; grp.add(vest);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), new THREE.MeshStandardMaterial({ color: 0xf1c7a3 }));
        head.position.y = 1.58; grp.add(head);
        const hat = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        hat.position.y = 1.62; grp.add(hat);
        grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
        grp.position.set(x, 0, -y);
        grp.rotation.y = (faceDeg || 0) * D2R;
        g.add(grp);
        return grp;
    }

    let windsock = null, pilotModel = null, coneList = [];
    EX.cones = () => coneList;

    // 移除足球場的燈光與場景，改成白天的室外考場
    //   · 漸層天空（天頂藍、地平線淡白）＋由同一片天空產生的環境反射（烤漆、金屬、碳纖維才有真實的高光）
    //   · 太陽：仰角可在選單調整（低角度時偏暖、影子較長）
    const SKY = { zenith: new THREE.Color(0x2f76c9), horizon: new THREE.Color(0xcfe2f2), ground: new THREE.Color(0x6f7468) };   // 反射用的地面色：偏中性，避免機殼映成綠色
    function skyDome(radius, withSun, forEnv) {
        const geo = new THREE.SphereGeometry(radius, 48, 24);
        const pos = geo.attributes.position, cols = [];
        const c = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i) / radius;
            if (y >= 0) c.copy(SKY.horizon).lerp(SKY.zenith, Math.pow(y, 0.55));
            else if (forEnv) c.copy(SKY.horizon).lerp(SKY.ground, Math.min(1, -y * 6));
            else c.copy(SKY.horizon);   // 畫面上看到的天空：地平線以下與霧同色，不會出現色帶
            cols.push(c.r, c.g, c.b);
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));   // 不經色調映射，天空維持飽滿的藍
        const grp = new THREE.Group(); grp.add(m);
        if (withSun) {
            const sun = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.045, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 28, 24) }));
            sun.position.copy(SUN_DIR).multiplyScalar(radius * 0.9);
            grp.add(sun);
        }
        return grp;
    }
    let skyObj = null, envRT = null;
    function buildEnvironment() {
        if (!renderer || !THREE.PMREMGenerator) return;
        try {
            const pm = new THREE.PMREMGenerator(renderer);
            const envScene = new THREE.Scene();
            envScene.add(skyDome(50, true, true));
            if (envRT) envRT.dispose();
            envRT = pm.fromScene(envScene, 0.03);
            scene.environment = envRT.texture;
            pm.dispose();
        } catch (e) { /* 不支援時只用一般光源 */ }
    }
    function setupDaylight() {
        const rm = [];
        scene.traverse(o => { if (o.isLight) rm.push(o); });
        rm.forEach(o => { if (o.parent && o.parent !== drone.mesh && !isInDrone(o)) o.parent.remove(o); });
        scene.background = SKY.horizon.clone();
        scene.fog = new THREE.Fog(0xcfe2f2, 120, 1800);   // 霧的終點在草地範圍（700 公尺）之外：遠處只是變淡，不會出現一條霧色帶   // 遠處草地慢慢融入地平線
        if (skyObj) scene.remove(skyObj);
        skyObj = skyDome(640, false);
        scene.add(skyObj);
        const hemi = new THREE.HemisphereLight(0xdbeafe, 0x6f7468, 0.35);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.bias = -0.0003;
        sun.shadow.normalBias = 0.015;
        sun.shadow.radius = 2;
        const sc = sun.shadow.camera;
        sc.left = -SHADOW_HALF; sc.right = SHADOW_HALF; sc.top = SHADOW_HALF; sc.bottom = -SHADOW_HALF; sc.near = 10; sc.far = 260;
        sc.updateProjectionMatrix();
        scene.add(sun); scene.add(sun.target);
        EX.lights = { hemi, sun };
        if (renderer) { renderer.toneMappingExposure = 1.0; renderer.physicallyCorrectLights = false; }
        camera.far = 900; camera.near = 0.05; camera.updateProjectionMatrix();
        EX.setSunElevation(EX.sunElev || 60);
    }
    // 太陽方位固定在應考人左後方；仰角（度）可調
    const SUN_AZ = Math.atan2(-0.25, 0.22);
    const SUN_DIR = new THREE.Vector3();
    const SHADOW_HALF = 14;
    EX.SUN_OPTIONS = [[25, '清晨／傍晚（25°）'], [45, '上午／下午（45°）'], [60, '近中午（60°）'], [80, '正午（80°）']];
    EX.setSunElevation = function (deg) {
        EX.sunElev = deg;
        const el = deg * D2R;
        SUN_DIR.set(Math.cos(el) * Math.sin(SUN_AZ), Math.sin(el), Math.cos(el) * Math.cos(SUN_AZ)).normalize();
        const L = EX.lights;
        if (L) {
            const k = Math.sin(el);
            L.sun.intensity = 0.75 + 1.05 * k;
            L.sun.color.setHSL(0.09, 0.9, 0.62 + 0.3 * k);   // 低角度偏暖
            L.hemi.intensity = 0.22 + 0.2 * k;
        }
        buildEnvironment();
        followShadow();
    };
    // 每格把陰影範圍移到無人機影子落點（對齊陰影貼圖格線，移動時影子邊緣不閃爍）
    function followShadow() {
        const L = EX.lights; if (!L || !drone || !drone.position) return;
        // 共用效能模組預設關閉所有陰影（其他遊戲）；術科考場需要太陽影子判斷無人機正下方位置，只開這一盞
        if (!L.sun.castShadow) L.sun.castShadow = true;
        const p = drone.position;
        const lift = Math.min(p.y, 40) / Math.max(0.25, SUN_DIR.y);
        const gx = p.x - SUN_DIR.x * lift * 0.5, gz = p.z - SUN_DIR.z * lift * 0.5;   // 取無人機與影子的中點，兩者都在陰影範圍內
        const texel = (SHADOW_HALF * 2) / L.sun.shadow.mapSize.x;
        const cx = Math.round(gx / texel) * texel, cz = Math.round(gz / texel) * texel;
        L.sun.target.position.set(cx, 0, cz);
        L.sun.position.set(cx + SUN_DIR.x * 120, SUN_DIR.y * 120, cz + SUN_DIR.z * 120);
        L.sun.target.updateMatrixWorld();
    }
    EX.followShadow = followShadow;
    function isInDrone(o) { let p = o; while (p) { if (p === drone.mesh) return true; p = p.parent; } return false; }

    function buildField() {
        if (fieldGroup) { scene.remove(fieldGroup); fieldGroup = null; }
        const F = EX.field(), g = new THREE.Group();
        fieldGroup = g;
        coneList = [];
        // 草地
        const lawn = lawnTex().clone(); lawn.needsUpdate = true; lawn.repeat.set(1400 / 16, 1400 / 16);   // 每 8 公尺一道割草條紋
        const grass = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0xffffff, map: lawn, roughness: 0.95 }));
        grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; grass.receiveShadow = true;
        g.add(grass);
        // 測驗場地鋪面
        const cy = (F.top + F.bottom) / 2, hgt = F.top - F.bottom;
        const big = EX.fieldKey !== 'small', k = F.k || 1;
        const st = (big ? concreteTex() : turfTex()).clone(); st.needsUpdate = true;
        st.repeat.set(F.w / (big ? 5 : 3), hgt / (big ? 5 : 3));   // 水泥：5 公尺一塊版；草皮：3 公尺一片
        st.offset.set(big ? ((F.w / 2) % 5) / 5 : 0, 0);             // 伸縮縫對齊中線
        const surf = new THREE.Mesh(new THREE.PlaneGeometry(F.w, hgt), new THREE.MeshStandardMaterial({
            color: big ? 0xd4d4d4 : 0xc8c8c8, map: st, roughness: big ? 0.88 : 0.95
        }));
        surf.rotation.x = -Math.PI / 2; surf.position.set(0, 0.002, -cy); surf.receiveShadow = true;
        g.add(surf);
        const W = lineMat(0xf8fafc, 1, 0), Y = lineMat(0xfacc15, 1, 2), R = lineMat(0xdc2626, 1, 1), O = lineMat(0xf5b50b, 1, 2);
        rectLine(g, -F.w / 2, F.bottom, F.w / 2, F.top, 0.12, W);
        // 線條依 AC 107-005D 附錄 6 圖 9（小場地）、圖 10／11（大場地）；遇到起降點 H（直徑 2 公尺）就斷開
        const HR = 1.02 * (F.hr || 1);
        if (EX.fieldKey === 'small') {
            segLine(g, 0, F.bottom, 0, -HR, 0.12, W); segLine(g, 0, HR, 0, F.top, 0.12, W);            // 中線
            segLine(g, -F.w / 2, 0, -HR, 0, 0.12, W); segLine(g, HR, 0, F.w / 2, 0, 0.12, W);          // 通過 P1、H、P4 的橫線
            F.rectBands.forEach(([[x0, y0], [x1, y1]]) => rectLine(g, x0, y0, x1, y1, 0.1, Y));         // 矩形航線標示範圍
        } else {
            segLine(g, 0, HR, 0, F.top, 0.12, W); segLine(g, 0, F.bottom, 0, -HR, 0.12, W);            // 中線：場地頂端經 H 到應考人
            segLine(g, -F.w / 2, 2 * k, F.w / 2, 2 * k, 0.12, W); segLine(g, -F.w / 2, -2 * k, F.w / 2, -2 * k, 0.12, W);  // 跑道標線（H 前後各 2 公尺，重型場地等比放大）
            for (let x = -F.w / 2; x < F.w / 2 - 0.1; x += 1.2) {                                       // P3—H—P7 虛線
                const x0 = x, x1 = Math.min(F.w / 2, x + 0.7);
                if (x1 > -HR && x0 < HR) continue;
                segLine(g, x0, 0, x1, 0, 0.1, W);
            }
            // 8 字航線標示範圍：內圈半徑 4；外圈半徑 8 的兩個圓只畫外側輪廓（上方交會成 V 形凹口，下方接到 H）
            //   重型場地（k＝1.5、2）全部等比放大：圓心 ±6k、內圈 4k、外圈 8k
            circleLine(g, -6 * k, 6 * k, 4 * k, 0.12, R); circleLine(g, 6 * k, 6 * k, 4 * k, 0.12, R);
            const meet = Math.atan2(Math.sqrt(64 - 36), 6);             // 兩外圈交點相對圓心的角度（約 41.4°，與倍率無關）
            let trim = 0;                                                // 下方交點落在 H 裡面：從交點往外找到離 H 中心 HR 的位置
            while (trim < 1) {
                const a = -meet - trim, px = (-6 + 8 * Math.cos(a)) * k, py = (6 + 8 * Math.sin(a)) * k;
                if (Math.hypot(px, py) >= HR) break;
                trim += 0.002;
            }
            circleLine(g, -6 * k, 6 * k, 8 * k, 0.12, R, 0, meet, Math.PI * 2 - 2 * meet - trim);             // 左圈：上交點逆時針繞到 H
            circleLine(g, 6 * k, 6 * k, 8 * k, 0.12, R, 0, Math.PI + meet + trim, Math.PI * 2 - 2 * meet - trim); // 右圈：H 逆時針繞到上交點
            // 矩形航線標示範圍（航線 12k m 見方，兩側各 2k m）
            rectLine(g, -8 * k, -2 * k, 8 * k, 14 * k, 0.12, O); rectLine(g, -4 * k, 2 * k, 4 * k, 10 * k, 0.12, O);
            // 興趣點 A、B
            padMesh(g, F.A[0], F.A[1], 1.0, 'A');
            padMesh(g, F.B[0], F.B[1], 1.0, 'B');
            // 操作空域邊界（80 m × 20 m；重型場地 120 × 30／160 × 40）旗桿
            const A = F.airspace;
            [[A.x0, A.y0], [A.x1, A.y0], [A.x0, A.y1], [A.x1, A.y1], [0, A.y1]].forEach(([x, y]) => {
                const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 8), new THREE.MeshStandardMaterial({ color: 0xe5e7eb }));
                pole.position.set(x, 2, -y); g.add(pole);
                const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide }));
                flag.position.set(x + 0.45, 3.65, -y); g.add(flag);
            });
        }
        // 起降點 H（直徑 2 公尺；重型場地等比放大）
        padMesh(g, 0, 0, F.hr || 1, 'H');
        // 角錐
        Object.entries(F.cones).forEach(([k, [x, y]]) => coneList.push({ key: k, x, y, obj: cone(g, x, y, F.coneColor, F.coneH, k) }));
        // 應考人 P、助手 h、監評人員
        const box = (y, w, d, text, color) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat(color, 0.95, 2));   // 壓在白色中線上，放上層
            m.rotation.x = -Math.PI / 2; m.position.set(0, 0.018, -y); g.add(m);
            groundText(g, text, 0, y, Math.min(0.55, d), '#ffffff', 0.024, Math.PI);
        };
        box(F.pilot, 1, 0.6, 'P', 0x1d4ed8);
        box(F.helper, 1, 0.6, 'h', 0x1e40af);
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 0.6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
        table.position.set(0, 0.375, -(F.judge - 0.35)); table.castShadow = true; g.add(table);
        person(g, -0.7, F.judge - 0.9, 0x334155, 180); person(g, 0.7, F.judge - 0.9, 0x334155, 180);
        person(g, 0.5, F.helper, 0x0f766e, 180);
        pilotModel = person(g, 0, F.pilot, 0x0e7490, 180);
        // 風向袋
        windsock = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 5, 8), new THREE.MeshStandardMaterial({ color: 0xd1d5db }));
        pole.position.y = 2.5; windsock.add(pole);
        const sock = new THREE.Group();
        for (let i = 0; i < 5; i++) {
            const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.3 - i * 0.04, 0.34 - i * 0.04, 0.36, 14, 1, true),
                new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0xf97316, side: THREE.DoubleSide }));
            seg.rotation.z = Math.PI / 2; seg.position.x = 0.18 + i * 0.36; sock.add(seg);
        }
        sock.position.y = 4.8; windsock.add(sock); windsock.userData.sock = sock;
        const wx = EX.fieldKey === 'small' ? F.w / 2 + 2 : F.w / 2 + 3;
        windsock.position.set(wx, 0, -1.5);
        g.add(windsock);
        g.traverse(o => { if (o.isMesh && !o.material.transparent) o.receiveShadow = true; });
        scene.add(g);
        if (guideGroup) scene.remove(guideGroup);   // 上一次的練習導引一併移除
        guideGroup = new THREE.Group();
        scene.add(guideGroup);
        EX.guideGroup = guideGroup;
    }
    EX.buildField = buildField;
    EX.setPilotVisible = (v) => { if (pilotModel) pilotModel.visible = v; };

    // ---------------- 考試機外型 ----------------
    // 依規格卡的真實尺寸建模（單位：公尺，機頭為 +Z）
    //   小機：軸距 30 cm、7 吋槳（直徑 17.8 cm）、機身約 16×5×20 cm、短腳架
    //   大機：軸距 100 cm、22 吋槳（直徑 55.9 cm）、中心板約 32×32 cm、碳管機臂、上置電池與 GNSS 天線、T 型腳架
    function roundedBox(w, h, d, r, mat) {
        const sh = new THREE.Shape(), x = -w / 2, z = -d / 2;
        sh.moveTo(x + r, z); sh.lineTo(x + w - r, z); sh.quadraticCurveTo(x + w, z, x + w, z + r);
        sh.lineTo(x + w, z + d - r); sh.quadraticCurveTo(x + w, z + d, x + w - r, z + d);
        sh.lineTo(x + r, z + d); sh.quadraticCurveTo(x, z + d, x, z + d - r);
        sh.lineTo(x, z + r); sh.quadraticCurveTo(x, z, x + r, z);
        const bev = Math.min(h * 0.35, r * 0.6);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, h - bev * 2), bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 6 });
        geo.rotateX(Math.PI / 2);
        geo.translate(0, h / 2 - bev, 0);
        return new THREE.Mesh(geo, mat);
    }
    function bladeGeo(R, chord) {
        // 一片槳葉：根部窄、中段最寬、槳尖收圓
        const sh = new THREE.Shape();
        const r0 = R * 0.12;
        sh.moveTo(r0, -chord * 0.28);
        sh.bezierCurveTo(R * 0.35, -chord * 0.62, R * 0.75, -chord * 0.48, R * 0.97, -chord * 0.16);
        sh.quadraticCurveTo(R * 1.02, 0, R * 0.97, chord * 0.14);
        sh.bezierCurveTo(R * 0.75, chord * 0.32, R * 0.35, chord * 0.38, r0, chord * 0.22);
        sh.lineTo(r0, -chord * 0.28);
        const g = new THREE.ExtrudeGeometry(sh, { depth: chord * 0.05, bevelEnabled: false, curveSegments: 10 });
        g.rotateX(-Math.PI / 2);
        return g;
    }
    // ---------------- 考試機外型（原創設計，依規格卡尺寸） ----------------
    //   以 2～25 公斤級（軸距 100 cm、22 吋槳）為基準建模；小機（軸距 30 cm、7 吋槳）整體等比縮小，腳架高度另外換算
    //   機身：石墨灰烤漆圓頂上殼（清漆層）＋碳纖底板＋橘色飾條；機頭下方三軸雲台（飛行時自穩）；後方 GNSS 天線
    //   機臂：碳纖管＋鋁合金折疊座與紅色鎖環（小機為白色一體成形機臂）；馬達：鋁合金外轉子＋散熱鏤空
    //   螺旋槳：低轉速看得到槳葉，高轉速換成動態模糊圓盤；航行燈有光暈（左紅、右綠、機尾白）
    let craftFx = null;
    function buildCraftModel() {
        const C = EX.craft(), big = EX.isBig();
        const old = drone.mesh;
        if (old) scene.remove(old);
        const S = C.model || (big ? 1 : 0.3);    // 小機等比縮小；重型機依軸距等比放大
        const gh = C.gear / S, gw = C.foot / S;  // 腳架高度、滑橇半寬（換算回基準尺寸）
        const root = new THREE.Group();
        const inner = new THREE.Group();
        const M = {
            shell: new THREE.MeshPhysicalMaterial({ color: big ? 0x454b55 : 0xf3f4f6, metalness: big ? 0.1 : 0.0, roughness: big ? 0.38 : 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }),
            accent: new THREE.MeshPhysicalMaterial({ color: 0xff6a13, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
            white: new THREE.MeshPhysicalMaterial({ color: 0xf1f2f4, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
            carbon: new THREE.MeshStandardMaterial({ color: 0xffffff, map: carbonTex(), metalness: 0.35, roughness: 0.32 }),
            alu: new THREE.MeshStandardMaterial({ color: 0xc3c8ce, metalness: 1, roughness: 0.26 }),
            anod: new THREE.MeshStandardMaterial({ color: 0xc8202b, metalness: 0.85, roughness: 0.3 }),
            dark: new THREE.MeshStandardMaterial({ color: 0x1c1f24, metalness: 0.4, roughness: 0.45 }),
            rubber: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.9 }),
            glass: new THREE.MeshPhysicalMaterial({ color: 0x05070a, metalness: 0.3, roughness: 0.04, clearcoat: 1 }),
            blade: new THREE.MeshPhysicalMaterial({ color: 0x1a1b1e, roughness: 0.28, clearcoat: 0.8, side: THREE.DoubleSide }),
        };
        const add = (mesh, x, y, z) => { mesh.position.set(x || 0, y || 0, z || 0); inner.add(mesh); return mesh; };
        const rod = (a, b, r, mat, seg) => {
            const v = new THREE.Vector3().subVectors(b, a), len = v.length();
            const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 14), mat);
            m.position.copy(a).addScaledVector(v, 0.5);
            m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
            inner.add(m); return m;
        };
        // ===== 機身 =====
        const plate = roundedBox(0.34, 0.014, 0.40, 0.06, M.carbon); add(plate, 0, 0, 0);
        const dome = new THREE.LatheGeometry([
            new THREE.Vector2(0.0, 0.118), new THREE.Vector2(0.05, 0.116), new THREE.Vector2(0.10, 0.105), new THREE.Vector2(0.14, 0.082),
            new THREE.Vector2(0.163, 0.055), new THREE.Vector2(0.173, 0.028), new THREE.Vector2(0.175, 0.012), new THREE.Vector2(0.168, 0.004)
        ], 64);
        const shell = new THREE.Mesh(dome, M.shell); shell.scale.set(0.95, 1, 1.18); add(shell, 0, 0.007, 0);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.1745, 0.0045, 8, 96), M.accent);
        trim.rotation.x = Math.PI / 2; trim.scale.set(0.95, 1.18, 1); add(trim, 0, 0.02, 0);
        // 前方深色視窗（前視感測器）
        const win = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, -0.55, 1.1, 1.05, 0.5), M.glass);
        win.scale.set(0.166, 0.118, 0.207); add(win, 0, 0.007, 0.001);
        // 上方貼紙（機頭箭頭與編號）
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.PI; add(decal, 0, 0.1255, -0.005);
        // 底部電池艙
        const bay = roundedBox(0.15, 0.05, 0.24, 0.02, M.dark); add(bay, 0, -0.032, -0.03);
        // GNSS 天線桿與蘑菇頭
        rod(new THREE.Vector3(0, 0.1, -0.14), new THREE.Vector3(0, 0.25, -0.14), 0.006, M.carbon);
        const gnss = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.028), new THREE.Vector2(0.03, 0.026), new THREE.Vector2(0.045, 0.014), new THREE.Vector2(0.046, 0), new THREE.Vector2(0, 0)], 32), M.white);
        add(gnss, 0, 0.25, -0.14);
        // ===== 三軸雲台相機（自穩） =====
        const gimbal = new THREE.Group(); gimbal.position.set(0, -0.02, 0.12); inner.add(gimbal);
        const gArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 14), M.alu); gArm.position.y = -0.025; gimbal.add(gArm);
        const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 10, 24, Math.PI), M.dark); yoke.rotation.z = Math.PI; yoke.position.y = -0.07; gimbal.add(yoke);
        const pod = new THREE.Mesh(new THREE.SphereGeometry(0.043, 24, 16), M.shell); pod.position.y = -0.09; gimbal.add(pod);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.02, 24), M.glass); lens.rotation.x = Math.PI / 2; lens.position.set(0, -0.09, 0.04); gimbal.add(lens);
        const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.003, 8, 24), M.alu); lensRing.position.set(0, -0.09, 0.049); gimbal.add(lensRing);
        // ===== 機臂、馬達、螺旋槳 =====
        const ARM = 0.5, PROP = 0.279, hubR = 0.15;
        const rotors = [], blurs = [], bladesList = [];
        const corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]];   // 右前、左前、右後、左後（對應原物理的旋轉方向）
        corners.forEach(([sx, sz]) => {
            const ang = Math.atan2(sx, sz), ux = Math.sin(ang), uz = Math.cos(ang), front = sz > 0;
            const mx = ux * ARM, mz = uz * ARM;
            if (big) {
                rod(new THREE.Vector3(ux * hubR, 0.01, uz * hubR), new THREE.Vector3(ux * (ARM - 0.03), 0.01, uz * (ARM - 0.03)), 0.0135, M.carbon, 16);
                // 折疊座（鋁合金）＋紅色鎖環
                const j = roundedBox(0.05, 0.04, 0.05, 0.01, M.alu); j.rotation.y = ang; add(j, ux * (hubR + 0.02), 0.01, uz * (hubR + 0.02));
                const lock = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 20), M.anod); lock.rotation.y = ang; add(lock, ux * (hubR + 0.06), 0.01, uz * (hubR + 0.06));
            } else {
                // 小機：一體成形的白色扁機臂（機身端寬、馬達端窄）
                const len = ARM - hubR + 0.02;
                const shp = new THREE.Shape();
                shp.moveTo(-0.045, 0); shp.lineTo(0.045, 0); shp.lineTo(0.028, len); shp.quadraticCurveTo(0, len + 0.03, -0.028, len); shp.closePath();
                const ag = new THREE.ExtrudeGeometry(shp, { depth: 0.026, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
                ag.rotateX(Math.PI / 2);          // 形狀的長度方向（y）轉到 +Z，厚度朝下
                ag.translate(0, 0.026, 0);        // 厚度置中在機臂高度附近
                const arm = new THREE.Mesh(ag, M.white);
                arm.position.set(0, 0.0, hubR - 0.02);
                const holder = new THREE.Group(); holder.rotation.y = ang; holder.add(arm); inner.add(holder);
            }
            // 馬達座（夾具）
            const clamp = roundedBox(0.07, 0.03, 0.07, 0.015, big ? M.dark : M.white); add(clamp, mx, 0.01, mz);
            // 定子座＋鋁合金外轉子（散熱鏤空）＋上蓋
            add(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.014, 32), M.dark), mx, 0.032, mz);
            const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.036, 32, 1, true), new THREE.MeshStandardMaterial({ map: motorTex(), metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }));
            add(bell, mx, 0.057, mz);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.037, 0.008, 32), front ? M.accent : M.alu); add(cap, mx, 0.079, mz);
            for (let k = 0; k < 4; k++) {   // 上蓋螺絲
                const a = k * Math.PI / 2 + Math.PI / 4;
                add(new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 8), M.dark), mx + Math.cos(a) * 0.018, 0.0845, mz + Math.sin(a) * 0.018);
            }
            // 螺旋槳
            const rg = new THREE.Group(); rg.position.set(mx, 0.092, mz);
            const blades = new THREE.Group();
            const bg = bladeGeo(PROP, 0.052 * 2.4);
            const tipMat = new THREE.MeshStandardMaterial({ color: front ? 0xff6a13 : 0xf1f2f4, roughness: 0.4, side: THREE.DoubleSide });
            [0, Math.PI].forEach(r => {
                const b = new THREE.Mesh(bg, M.blade); b.rotation.y = r; b.rotation.x = 0.1 * (r ? -1 : 1); blades.add(b);
                const tip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.035), tipMat);   // 槳尖色標
                tip.position.set(Math.cos(r) * PROP * 0.9, 0.004, -Math.sin(r) * PROP * 0.9); tip.rotation.y = r; blades.add(tip);
            });
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.016, 20), M.alu); blades.add(hub);
            const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.014, 6), front ? M.accent : M.dark); nut.position.y = 0.014; blades.add(nut);
            rg.add(blades);
            const blur = new THREE.Mesh(new THREE.CircleGeometry(PROP * 1.02, 64), new THREE.MeshBasicMaterial({ map: blurTex(front), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 }));
            blur.rotation.x = -Math.PI / 2; blur.position.y = 0.004; blur.visible = false; blur.renderOrder = 3;
            rg.add(blur);
            inner.add(rg);
            rotors.push(rg); blurs.push(blur); bladesList.push(blades);
            // 航行燈：機臂末端外側，左紅、右綠（前）、機尾白
            const navColor = front ? (sx > 0 ? 0xff2a2a : 0x27ff5a) : 0xffffff;
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), new THREE.MeshBasicMaterial({ color: navColor, toneMapped: false }));
            add(led, ux * (ARM + 0.045), 0.006, uz * (ARM + 0.045));
            const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: navColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
            halo.scale.set(0.09, 0.09, 1); halo.position.copy(led.position); inner.add(halo);
        });
        // ===== 起落架：左右各一組一體彎管＋滑橇（黑色軟墊、端蓋） =====
        const tubeR = 0.011, skidR = 0.013, yb = -gh + skidR;
        const legMat = big ? M.carbon : M.dark;
        const skidLen = Math.max(0.55, gw * 2.2);
        [-1, 1].forEach(side => {
            [-1, 1].forEach(e => {
                const path = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(side * 0.06, -0.005, e * 0.12),
                    new THREE.Vector3(side * 0.11, -0.04, e * 0.125),
                    new THREE.Vector3(side * (gw * 0.82), yb + (gh * 0.45), e * 0.135),
                    new THREE.Vector3(side * gw, yb + skidR * 0.5, e * 0.14)
                ]);
                inner.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, tubeR, 10, false), legMat));
            });
            // 滑橇：兩端微微上翹
            const sk = new THREE.CatmullRomCurve3([
                new THREE.Vector3(side * gw, yb + skidLen * 0.06, -skidLen / 2),
                new THREE.Vector3(side * gw, yb, -skidLen / 2 + skidLen * 0.12),
                new THREE.Vector3(side * gw, yb, skidLen / 2 - skidLen * 0.12),
                new THREE.Vector3(side * gw, yb + skidLen * 0.06, skidLen / 2)
            ]);
            inner.add(new THREE.Mesh(new THREE.TubeGeometry(sk, 32, skidR, 12, false), legMat));
            [-1, 1].forEach(e => {
                const pad = new THREE.Mesh(new THREE.CylinderGeometry(skidR * 1.45, skidR * 1.45, 0.07, 14), M.rubber);
                pad.rotation.x = Math.PI / 2; add(pad, side * gw, yb, e * 0.14);
                const endCap = new THREE.Mesh(new THREE.SphereGeometry(skidR * 1.1, 12, 8), M.rubber);
                add(endCap, side * gw, yb + skidLen * 0.06, e * skidLen / 2);
            });
        });
        // 橫向補強桿
        [-1, 1].forEach(e => rod(new THREE.Vector3(-0.07, -0.01, e * 0.12), new THREE.Vector3(0.07, -0.01, e * 0.12), tubeR * 0.9, legMat));
        inner.traverse(o => {
            if (!o.isMesh) return;
            const tr = o.material && o.material.transparent;
            o.castShadow = !tr; o.receiveShadow = !tr;
        });
        inner.scale.setScalar(S);
        inner.position.y = C.gear - 0.10 + 0.006;   // 物理高度 0.10 時滑橇剛好停在起降點表面上
        root.add(inner);
        root.position.copy(drone.position);
        scene.add(root);
        drone.mesh = root;
        drone.rotors = rotors;
        craftFx = { blurs, bladesList, gimbal, root };
    }
    // 每格：螺旋槳模糊圓盤／槳葉切換、雲台自穩
    const _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
    function updateCraftFx() {
        if (!craftFx || !drone || !drone.input) return;
        const thr = drone.input.throttle || 0;
        const spin = thr > 0.02;
        craftFx.blurs.forEach((b, i) => {
            b.visible = spin;
            b.material.opacity = Math.min(1, 0.7 + thr * 0.5);
            craftFx.bladesList[i].visible = !spin || thr < 0.08;   // 剛啟動低轉速時仍看得到槳葉
        });
        // 雲台：抵消機身俯仰、滾轉，只跟著機頭方向轉
        _q.copy(craftFx.root.quaternion).invert();
        _qy.setFromAxisAngle(_up, drone.rotation.y);
        craftFx.gimbal.quaternion.copy(_q.multiply(_qy));
    }
    EX.buildCraftModel = buildCraftModel;

    // ---------------- 飛行手感 ----------------
    EX.locked = true;           // 檢查、選單、規劃時鎖在地面
    EX.positionMode = false;    // 定位模式：放開搖桿自動煞停懸停
    const hold = { on: false, x: 0, z: 0 };
    EX.tune = function (d) {
        const C = EX.craft(), c = d.constants;
        c.maxTilt = C.tilt * D2R;
        c.yawSpeed = C.yaw * D2R;
        c.yawRampSpeed = C.yawRamp;
        c.climbRate = C.climb;
    };
    EX.attAlpha = (dt) => 1 - Math.exp(-dt / EX.craft().tau);
    EX.attitude = function (d, tp, tr) {
        if (EX.locked) {
            d.targetAltitude = 0.10;
            d.input.yaw = 0; d.currentYawRate = 0;
            d.gpAltArmed = false;   // 手把版手動油門模式：鎖定時不讓油門桿直接控制推力
            d.velocity.set(0, Math.min(0, d.velocity.y), 0);
            return [0, 0];
        }
        if (!EX.positionMode || d.position.y < 0.3) { hold.on = false; return [tp, tr]; }
        // 定位模式：搖桿決定水平速度；回中時煞停並鎖定位置（抵抗風）
        const C = EX.craft(), ip = d.input.pitch || 0, ir = d.input.roll || 0;
        const psi = d.rotation.y;
        const fx = Math.sin(psi), fz = Math.cos(psi), rx = -Math.cos(psi), rz = Math.sin(psi);
        const vx = d.velocity.x, vz = d.velocity.z;
        let ax, az;
        const sticks = Math.abs(ip) > 0.06 || Math.abs(ir) > 0.06;
        if (sticks) {
            hold.on = false;
            const tx = (fx * ip + rx * ir) * C.vmax, tz = (fz * ip + rz * ir) * C.vmax;
            ax = (tx - vx) * 2.2; az = (tz - vz) * 2.2;
        } else {
            if (!hold.on && Math.hypot(vx, vz) < 0.35) { hold.on = true; hold.x = d.position.x; hold.z = d.position.z; }
            ax = -vx * 2.4; az = -vz * 2.4;
            if (hold.on) { ax += (hold.x - d.position.x) * 1.6; az += (hold.z - d.position.z) * 1.6; }
        }
        // GNSS 定位飛控會自動補償風與空氣阻力（相當於積分項），應考人不用自己頂風
        const fd = EX.drag(d), m = d.constants.mass;
        ax -= fd.x / m; az -= fd.z / m;
        const g = 9.8, mt = d.constants.maxTilt;
        const pitch = THREE.MathUtils.clamp(Math.atan2(ax * fx + az * fz, g), -mt, mt);
        const roll = THREE.MathUtils.clamp(Math.atan2(ax * rx + az * rz, g), -mt, mt);
        return [pitch, roll];
    };

    // ---------------- 風 ----------------
    const WIND = { none: { v: 0, label: '無風' }, light: { v: 2, label: '微風（約 2 m/s）' }, moderate: { v: 4, label: '中等風（約 4 m/s）' }, strong: { v: 7.5, label: '強風（平均 7.5 m/s，陣風 10 m/s）' } };
    EX.WIND = WIND;
    const wind = { level: 'light', from: 1, ang: 0, speed: 0, gust: 0, gustT: 0, gustAng: 0, t: 0, vec: new THREE.Vector3(),
        lull: 1, lullT: 20, lullDur: 0, shift: 0, shiftTo: 0, shiftT: 20 };
    // 各風況的細節：陣風偏角上限（度）、風停時剩下的比例
    const WIND_FX = { none: { gustDeg: 0, lullMin: 1, cap: 0, shiftDeg: 0 }, light: { gustDeg: 30, lullMin: 0.3, cap: 5, shiftDeg: 25 }, moderate: { gustDeg: 45, lullMin: 0.12, cap: 8, shiftDeg: 35 }, strong: { gustDeg: 55, lullMin: 0.1, cap: 10, shiftDeg: 40 } };   // cap：瞬間風速上限（強風＝規範安全宣告的陣風 20 節）
    EX.wind = wind;
    EX.setWind = function (level) {
        wind.level = level;
        wind.from = Math.random() < 0.5 ? 1 : -1;              // 風從 +X（右方）或 -X（左方）吹來，大致沿跑道方向
        wind.ang = (Math.random() - 0.5) * 0.6;
        wind.gust = 0; wind.gustT = 2 + Math.random() * 6; wind.gustAng = 0;
        wind.lull = 1; wind.lullT = 15 + Math.random() * 25; wind.lullDur = 0;
        wind.shift = wind.shiftTo = 0; wind.shiftT = 20 + Math.random() * 25;
    };
    EX.windFromText = () => wind.from > 0 ? '右方（東）' : '左方（西）';
    // 擬自然風：平均風＋緩慢起伏＋陣風（方向會偏）＋偶爾風停；高度越高風越強（見 EX.windAt）
    function updateWind(dt) {
        const base = WIND[wind.level].v, fx = WIND_FX[wind.level] || WIND_FX.light;
        wind.t += dt;
        // 陣風：每隔 4～12 秒一次，持續 1～3 秒，方向隨機偏離平均風向
        wind.gustT -= dt;
        if (wind.gustT <= 0) {
            wind.gust = base > 0 ? (wind.level === 'strong' ? 2.5 : base * 0.45) * (0.6 + Math.random() * 0.8) : 0;
            wind.gustAng = (Math.random() * 2 - 1) * fx.gustDeg * D2R;
            wind.gustT = 4 + Math.random() * 8;
            wind.gustDur = 1 + Math.random() * 2;
        }
        if (wind.gustDur > 0) wind.gustDur -= dt; else wind.gust *= Math.exp(-dt * 1.5);
        // 風停：每 15～40 秒可能一次，持續 2～6 秒；約 1.5 秒內減弱，結束時約 0.5 秒內突然恢復
        wind.lullT -= dt;
        if (wind.lullT <= 0 && base > 0) { wind.lullDur = 2 + Math.random() * 4; wind.lullT = wind.lullDur + 15 + Math.random() * 25; }
        if (wind.lullDur > 0) {
            wind.lullDur -= dt;
            wind.lull += (fx.lullMin - wind.lull) * (1 - Math.exp(-dt * 2));
            if (wind.lullDur > 0) wind.gust *= Math.exp(-dt * 3);   // 風停時陣風也停
        } else wind.lull += (1 - wind.lull) * (1 - Math.exp(-dt * 6));
        // 風向轉變：每 20～45 秒，平均風向在約 5 秒內轉到新角度（仍維持從左方或右方吹來）
        wind.shiftT -= dt;
        if (wind.shiftT <= 0) { wind.shiftTo = (Math.random() * 2 - 1) * fx.shiftDeg * D2R; wind.shiftT = 20 + Math.random() * 25; }
        wind.shift += (wind.shiftTo - wind.shift) * (1 - Math.exp(-dt * 0.6));
        // 平均風（風向緩慢擺動）＋陣風（帶偏角）
        const meanSp = base > 0 ? Math.max(0, base * (1 + 0.12 * Math.sin(wind.t * 0.7) + 0.08 * Math.sin(wind.t * 1.9 + 1))) * wind.lull : 0;
        const a = (wind.from > 0 ? Math.PI : 0) + wind.ang + wind.shift + 0.1 * Math.sin(wind.t * 0.23);   // 風「吹向」的方向
        const ga = a + wind.gustAng, gs = wind.gust * wind.lull;
        wind.vec.set(Math.cos(a) * meanSp + Math.cos(ga) * gs, 0, Math.sin(a) * meanSp + Math.sin(ga) * gs);
        if (fx.cap && wind.vec.length() > fx.cap) wind.vec.setLength(fx.cap);
        wind.speed = wind.vec.length();
        const sp = wind.speed;
        if (windsock) {
            const sock = windsock.userData.sock;
            sock.rotation.y = -Math.atan2(wind.vec.z, wind.vec.x);
            sock.rotation.z = -Math.max(0, 1.2 - sp * 0.16) + 0.05 * Math.sin(wind.t * 6);
        }
    }
    // 某高度（離地公尺）的風：貼地較弱（約 1 公尺內從 35% 增加到全風），2 公尺以上依指數律變強（20 公尺約 1.4 倍）
    const _wv = new THREE.Vector3();
    EX.windShear = function (h) {
        if (h < 2) return Math.min(1, h / 1.5 + 0.35);
        return Math.min(1.6, Math.pow(h / 2, 0.14));
    };
    EX.windAt = function (h) { return _wv.copy(wind.vec).multiplyScalar(EX.windShear(Math.max(0, h))); };
    EX.drag = function (d) {
        const C = EX.craft();
        const onGround = d.position.y <= 0.115 && (d.input.throttle || 0) < 0.3;
        const rel = d.velocity.clone();
        if (!onGround) rel.sub(EX.windAt(d.position.y - 0.1));
        return rel.multiplyScalar(-(C.lin + C.quad * rel.length()));
    };

    // ---------------- 邊界、碰撞、重大違失 ----------------
    EX.crashed = false;
    let lastVy = 0;
    EX.bounds = function (d) {
        const C = EX.craft();
        if (d.position.y < 0.10) {
            const impact = -Math.min(lastVy, d.velocity.y);
            const tilt = Math.max(Math.abs(d.currentPitch || 0), Math.abs(d.currentRoll || 0));
            const hs = Math.hypot(d.velocity.x, d.velocity.z);
            if (!EX.crashed && !EX.locked && (impact > 3.2 || (tilt > 35 * D2R && hs > 2.5))) crash(impact > 3.2 ? '墜落（觸地速度過快）' : '翻覆（著地時傾角與速度過大）');
            if (impact > 0.05) EX.lastTouchdown = { v: impact, at: performance.now() };
            d.position.y = 0.10;
            d.velocity.y = 0;
            d.velocity.x *= 0.5; d.velocity.z *= 0.5;
        }
        lastVy = d.velocity.y;
        if (d.position.y > EX.ALT_MAX) { d.position.y = EX.ALT_MAX; d.velocity.y = Math.min(0, d.velocity.y); }
        if (EX.crashed) { d.velocity.set(0, Math.min(0, d.velocity.y), 0); return; }
        // 角錐碰撞
        for (const c of coneList) {
            const dx = d.position.x - c.x, dz = d.position.z + c.y;
            if (Math.hypot(dx, dz) < EX.field().coneH * 0.42 + C.r * 0.55 && d.position.y - 0.10 < EX.field().coneH + 0.05 && d.position.y > 0.12) {
                crash('撞擊角錐 ' + c.key);
                break;
            }
        }
        // 超越應考人後方
        if (!EX.locked && d.position.y > 0.2 && d.position.z > -EX.field().pilot + 0.3) EX.major('behind', '飛越應考人後方');
        // 失控：飛離場地太遠
        if (Math.hypot(d.position.x, d.position.z) > Math.max(110, (EX.field().airspace ? EX.field().airspace.x1 : 0) * 1.4)) EX.major('lost', '失控（飛出操作空域）');
    };
    function crash(msg) {
        EX.crashed = true;
        drone.autoFlightState = 'none';
        drone.targetAltitude = 0.10;
        drone.input.throttle = 0;
        EX.major('crash', msg);
    }
    EX.clearCrash = () => { EX.crashed = false; };
    EX.major = function (kind, msg) { if (EX.onMajor) EX.onMajor(kind, msg); };

    // ---------------- 視角 ----------------
    const VIEWS = [['pilot', '應考人'], ['chase', '追蹤'], ['top', '俯視'], ['free', '自由']];
    EX.view = 'pilot';
    EX.strictView = false;
    const camState = { look: new THREE.Vector3(0, 1, -5), pos: new THREE.Vector3() };
    EX.viewLabel = () => VIEWS.find(v => v[0] === EX.view)[1];
    EX.cycleView = function () {
        if (EX.strictView) { EX.say && EX.say('模擬考只能用應考人目視視角（不得參考螢幕或 FPV）'); return true; }
        const i = VIEWS.findIndex(v => v[0] === EX.view);
        EX.setView(VIEWS[(i + 1) % VIEWS.length][0]);
        return true;
    };
    EX.setView = function (v) {
        EX.view = v;
        if (typeof orbitControls !== 'undefined' && orbitControls) {
            orbitControls.enabled = v === 'free';
            if (v === 'free') { orbitControls.target.copy(drone.position); camera.position.copy(drone.position).add(new THREE.Vector3(6, 5, 8)); }
        }
        EX.setPilotVisible(v !== 'pilot');
        const t = document.getElementById('camText');
        if (t) t.textContent = EX.viewLabel();
        if (EX.say) EX.say('視角：' + EX.viewLabel());
    };
    EX.camera = function (delta) {
        const dp = drone.position;
        const k = 1 - Math.exp(-delta * 6);
        if (EX.view === 'pilot') {
            const eye = EX.pilotPos();
            camera.position.copy(eye);
            const fov = (typeof PILOT_FOV === 'number') ? PILOT_FOV : 50;
            if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
            // 視線：左右跟著無人機；上下盡量把無人機與起降點 H 同時框進畫面
            //   兩者都放得下 → 取中間；放不下（無人機太高或太遠）→ 無人機放在畫面上方約 1/3 處
            const dx = dp.x - eye.x, dz = dp.z - eye.z, horiz = Math.max(0.3, Math.hypot(dx, dz));
            const aDrone = Math.atan2(dp.y - eye.y, horiz);
            const aH = Math.atan2(-eye.y, Math.max(0.3, Math.hypot(eye.x, eye.z)));
            const v = fov * D2R;
            const aim = (aDrone - aH <= v * 0.8) ? (aDrone + aH) / 2 : aDrone - v * 0.3;
            const dist = Math.hypot(horiz, dp.y - eye.y);
            const want = new THREE.Vector3(eye.x + dx / horiz * Math.cos(aim) * dist, eye.y + Math.sin(aim) * dist, eye.z + dz / horiz * Math.cos(aim) * dist);
            camState.look.lerp(want, 1 - Math.exp(-delta * 9));   // 略為平滑，像真人轉頭
            camera.lookAt(camState.look);
            return true;
        }
        if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
        if (EX.view === 'chase') {
            const [back, up] = EX.craft().chase || [7, 2.6];
            const psi = drone.rotation.y;
            const want = new THREE.Vector3(dp.x - Math.sin(psi) * back, dp.y + up, dp.z - Math.cos(psi) * back);
            want.y = Math.max(0.6, want.y);
            camState.pos.lerp(want, k);
            camera.position.copy(camState.pos);
            camera.lookAt(dp.x, dp.y + 0.2, dp.z);
            return true;
        }
        if (EX.view === 'top') {
            const kk = EX.fk();   // 重型場地較大，俯視拉高
            const want = new THREE.Vector3(dp.x * 0.5, Math.max(26 * kk, dp.y + 22 * kk), dp.z + 14 * kk);
            camState.pos.lerp(want, k);
            camera.position.copy(camState.pos);
            camera.lookAt(dp.x * 0.75, 0, dp.z);
            return true;
        }
        // 自由視角：OrbitControls 以無人機為中心
        if (typeof orbitControls !== 'undefined' && orbitControls) {
            orbitControls.target.lerp(dp, k);
            orbitControls.update();
        }
        return true;
    };

    // ---------------- 讀取搖桿（遙控器檢查用） ----------------
    // 頁面主程式的全域 const（keys／gamepadInput）不在 window 上，以全域範圍的間接 eval 取得；不存在時回傳 null
    const globalRef = (name) => { try { return (0, eval)(`typeof ${name} !== 'undefined' ? ${name} : null`); } catch (e) { return null; } };
    EX.sticks = function () {
        let thr = 0, yaw = 0, pit = 0, rol = 0;
        const gamepadInput = globalRef('gamepadInput'), keys = globalRef('keys');
        try {
            if (gamepadInput && gamepadInput.connected) {
                thr = gamepadInput.ly || 0; yaw = gamepadInput.lx || 0; pit = gamepadInput.ry || 0; rol = gamepadInput.rx || 0;
            }
        } catch (e) { /* 鍵盤版沒有手把 */ }
        try {
            if (keys) {
                if (keys.w || keys[' ']) thr = 1; if (keys.s || keys.control) thr = -1;
                if (keys.a) yaw = -1; if (keys.d) yaw = 1;
                if (keys.arrowup) pit = 1; if (keys.arrowdown) pit = -1;
                if (keys.arrowleft) rol = -1; if (keys.arrowright) rol = 1;
            }
        } catch (e) { /* 手把版沒有鍵盤狀態 */ }
        if (drone.touchActiveLeft) { yaw = drone.input.yaw || yaw; thr = drone.touchAltitudeInput || thr; }
        if (drone.touchActive) { pit = drone.input.pitch || pit; rol = drone.input.roll || rol; }
        return { thr, yaw, pit, rol };
    };

    EX.updateCore = function (delta) {
        followShadow(); updateWind(delta); updateCraftFx(); };
    EX.setupDaylight = setupDaylight;
    return EX;
})();
