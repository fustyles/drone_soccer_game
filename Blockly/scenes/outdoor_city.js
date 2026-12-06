// ============================================================
// 場外場景：城市街區（白天）
//   只有場地內是粉色系；場外使用寫實、多樣的顏色，方便影像辨識分辨方向。
//   要換場景：照這個檔案的格式另寫一個 js，用 DroneScenes.registerOutdoor() 登錄，
//   再在主網頁加一行 <script src="scenes/你的檔案.js"></script>。
// ============================================================
(function () {
'use strict';
const mulberry32 = DroneScenes.util.mulberry32;
let group = null;      // build() 時由主程式提供的群組；所有物件都加到這裡，切換場景時整組移除

// ============================================================
// 場外城市：寫實、多樣的顏色（只有場地內是粉色系）
//   方位以建築風格與地標區分，方便影像辨識分辨方向：
//   北（場地 +Y、世界 +z）：玻璃帷幕商辦大樓、電視塔
//   南（場地 -Y、世界 -z）：低矮磚造、米色老街與斜屋頂、鳥居與五重塔
//   西（場地 -X、世界 +x）：色彩多樣的商業街、大量 LED 燈條、摩天輪
//   東（場地 +X、世界 -x）：公園綠地（樹多）、石材建築、溫室
// ============================================================
function sideOf(x, z) {
    const a = Math.atan2(x, z);              // 0 ＝ 世界 +z（北）
    if (Math.abs(a) <= Math.PI / 4) return 'north';
    if (Math.abs(a) >= Math.PI * 3 / 4) return 'south';
    return a > 0 ? 'west' : 'east';
}
// 合併同一種材質的幾何
function addMerged(geos, color, opts) {
    if (!geos.length) return null;
    const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(geos), new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.1 }, opts || {})));
    m.castShadow = true;
    group.add(m);
    geos.forEach(g => g.dispose());
    return m;
}
// 幫幾何加上單一頂點色（合併時可保留各自顏色）
function tint(g, hex, jitter, rnd) {
    const c = new THREE.Color(hex);
    if (jitter) c.offsetHSL((rnd() - 0.5) * jitter * 0.05, (rnd() - 0.5) * jitter * 0.2, (rnd() - 0.5) * jitter * 0.12);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) c.toArray(arr, k * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
}
function canvasTex(w, h, draw, repeat) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    t.anisotropy = 4;
    return t;
}
// 三種外牆貼圖（白色部分會乘上大樓顏色）
const FACADE = {
    // 一般開窗：牆面＋深色玻璃窗
    punched: () => canvasTex(64, 64, (g) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
        const gr = g.createLinearGradient(0, 10, 0, 46); gr.addColorStop(0, '#5f7f9c'); gr.addColorStop(1, '#2c3e50');
        g.fillStyle = gr; g.fillRect(14, 10, 36, 34);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(16, 12, 8, 30);
        g.fillStyle = '#d8d8d8'; g.fillRect(12, 44, 40, 3);
    }),
    // 玻璃帷幕：反光玻璃與細框
    curtain: () => canvasTex(64, 64, (g) => {
        const gr = g.createLinearGradient(0, 0, 64, 64); gr.addColorStop(0, '#f2f6fa'); gr.addColorStop(.5, '#c9d6e2'); gr.addColorStop(1, '#eef3f7');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        g.fillStyle = '#7d8a96'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(31, 0, 1, 64);
    }),
    // 帶狀窗：水平長窗
    ribbon: () => canvasTex(64, 64, (g) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
        const gr = g.createLinearGradient(0, 18, 0, 44); gr.addColorStop(0, '#6d8fa8'); gr.addColorStop(1, '#34495e');
        g.fillStyle = gr; g.fillRect(0, 18, 64, 26);
        g.fillStyle = '#9aa5ad'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 18, 2, 26);
    })
};
const DISTRICT = {
    north: { tex: 'curtain', h: [22, 70], w: [6, 12], colors: [0x9fc3e0, 0x6e93ad, 0x3a5468, 0xc5d3df, 0x7fb3aa, 0x8aa0b8, 0x4a6378], led: 0.4, roofs: 0 },
    south: { tex: 'punched', h: [6, 15], w: [5, 9], colors: [0xa0522d, 0xb5651d, 0xd8c3a5, 0xefe6d2, 0xa9a9a9, 0x8b6b4a, 0xc9a27e], led: 0.08, roofs: 0.6 },
    west:  { tex: 'ribbon',  h: [8, 30], w: [5, 10], colors: [0xe8b04b, 0x4f86c6, 0xd9534f, 0x5cb85c, 0xf2f2f2, 0x9b59b6, 0xf39c12, 0x1abc9c, 0xe67e22], led: 0.75, roofs: 0 },
    east:  { tex: 'punched', h: [10, 34], w: [6, 11], colors: [0xc2b280, 0xe0ddd5, 0x8f9aa3, 0xd2b48c, 0xb0a99f, 0xf5f0e6], led: 0.2, roofs: 0 }
};
const LED_COLORS = [0x00e5ff, 0xff2bd6, 0xffb300, 0x39ff14, 0x7c4dff, 0xffffff, 0xff3b30];

function createCity() {
    const rnd = mulberry32(20261206);
    // ---- 地面：草地、廣場鋪面、環狀道路與人行道 ----
    const grassTex = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#6a9a45'; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 2600; k++) { g.fillStyle = ['#5b8a3a', '#79a957', '#6f9f4c', '#88b35f', '#55803a'][k % 5]; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
    }, [90, 90]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; ground.receiveShadow = true;
    group.add(ground);
    const paveTex = canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#cfcac0'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#b3ada2'; g.lineWidth = 2;
        for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    }, [12, 16]);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(12, 16), new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.9 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = -0.02; plaza.receiveShadow = true;
    group.add(plaza);
    const road = new THREE.Mesh(new THREE.RingGeometry(11, 14, 96), new THREE.MeshStandardMaterial({ color: 0x45484d, roughness: 0.92 }));
    road.rotation.x = -Math.PI / 2; road.position.y = -0.03; road.receiveShadow = true;
    group.add(road);
    const walk = new THREE.Mesh(new THREE.RingGeometry(14, 15.5, 96), new THREE.MeshStandardMaterial({ color: 0xbdb8ad, roughness: 0.9 }));
    walk.rotation.x = -Math.PI / 2; walk.position.y = -0.025;
    group.add(walk);
    // 道路中線（虛線）
    const dashes = [];
    for (let k = 0; k < 64; k++) {
        const a = k / 64 * Math.PI * 2, r = 12.5;
        const d = new THREE.PlaneGeometry(0.15, 0.9); d.rotateX(-Math.PI / 2); d.rotateY(-a);
        d.translate(Math.sin(a) * r, -0.02, Math.cos(a) * r); dashes.push(d);
    }
    const dashMesh = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(dashes), new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.8 }));
    group.add(dashMesh); dashes.forEach(g => g.dispose());

    // ---- 大樓 ----
    const byTex = { punched: [], curtain: [], ribbon: [] }, roofs = [], roofTops = [], leds = [];
    const placed = [];
    for (let i = 0; i < 140; i++) {
        const ang = rnd() * Math.PI * 2, r = 19 + rnd() * rnd() * 85 + rnd() * 6;
        const bx = Math.cos(ang) * r, bz = Math.sin(ang) * r, side = sideOf(bx, bz), D = DISTRICT[side];
        if (side === 'east' && r < 40 && rnd() < 0.7) continue;                 // 東側近處是公園
        const w = D.w[0] + rnd() * (D.w[1] - D.w[0]), d = D.w[0] + rnd() * (D.w[1] - D.w[0]);
        const h = D.h[0] + rnd() * rnd() * (D.h[1] - D.h[0]) * (r > 50 ? 1.2 : 1);
        if (placed.some(p => Math.hypot(p[0] - bx, p[1] - bz) < (p[2] + Math.max(w, d)) * 0.55)) continue;
        placed.push([bx, bz, Math.max(w, d)]);
        const rot = rnd() * Math.PI;
        const xf = g => { g.rotateY(rot); g.translate(bx, 0, bz); return g; };
        const g = new THREE.BoxGeometry(w, h, d);
        const uv = g.attributes.uv;
        for (let f = 0; f < 6; f++) {
            const su = (f < 2 ? d : w) / 3.2, sv = (f === 2 || f === 3) ? 0.001 : h / 3.2;
            for (let k = 0; k < 4; k++) { const idx = f * 4 + k; uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv + (f === 2 || f === 3 ? 0.01 : 0)); }
        }
        g.translate(0, h / 2 - 0.04, 0);
        tint(g, D.colors[Math.floor(rnd() * D.colors.length)], 1, rnd);
        byTex[D.tex].push(xf(g));
        // 斜屋頂（南側老街）
        if (rnd() < D.roofs) {
            const rf = new THREE.ConeGeometry(Math.max(w, d) * 0.75, Math.min(w, d) * 0.45, 4);
            rf.rotateY(Math.PI / 4); rf.scale(w / Math.max(w, d), 1, d / Math.max(w, d));
            rf.translate(0, h + Math.min(w, d) * 0.22, 0);
            roofs.push(xf(tint(rf, [0x3b4048, 0x5a3e36, 0x2f4f4f, 0x6b4f3a][Math.floor(rnd() * 4)], 1, rnd)));
        } else if (rnd() < 0.55) {
            // 屋頂設備：水塔、空調箱、天線
            const tank = new THREE.CylinderGeometry(0.8, 0.8, 1.6, 10); tank.translate((rnd() - 0.5) * w * 0.5, h + 0.8, (rnd() - 0.5) * d * 0.5); roofTops.push(xf(tank));
            const ac = new THREE.BoxGeometry(1.6, 0.9, 1.2); ac.translate((rnd() - 0.5) * w * 0.5, h + 0.45, (rnd() - 0.5) * d * 0.5); roofTops.push(xf(ac));
            if (h > 25) { const ant = new THREE.CylinderGeometry(0.06, 0.1, 6, 6); ant.translate(0, h + 3, 0); roofTops.push(xf(ant)); }
        }
        // LED 裝飾燈條：水平環帶或轉角直條
        if (rnd() < D.led) {
            const col = LED_COLORS[Math.floor(rnd() * LED_COLORS.length)];
            if (rnd() < 0.6) {
                const gap = 4 + rnd() * 5;
                for (let y = gap; y < h - 0.5; y += gap) {
                    const band = new THREE.BoxGeometry(w + 0.14, 0.22, d + 0.14); band.translate(0, y, 0);
                    leds.push(xf(tint(band, col)));
                }
                const top = new THREE.BoxGeometry(w + 0.18, 0.3, d + 0.18); top.translate(0, h - 0.1, 0); leds.push(xf(tint(top, col)));
            } else {
                [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
                    const strip = new THREE.BoxGeometry(0.22, h * 0.96, 0.22); strip.translate(sx * w / 2, h * 0.5, sz * d / 2);
                    leds.push(xf(tint(strip, col)));
                });
            }
        }
    }
    Object.keys(byTex).forEach(k => {
        if (!byTex[k].length) return;
        const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(byTex[k]),
            new THREE.MeshStandardMaterial({ map: FACADE[k](), vertexColors: true, roughness: k === 'curtain' ? 0.25 : 0.7, metalness: k === 'curtain' ? 0.35 : 0.05 }));
        group.add(m); byTex[k].forEach(g => g.dispose());
    });
    if (roofs.length) { const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(roofs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true })); group.add(m); roofs.forEach(g => g.dispose()); }
    addMerged(roofTops, 0x9ea3a8, { roughness: 0.7 });
    if (leds.length) {
        const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(leds), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
        group.add(m); leds.forEach(g => g.dispose());
    }

    createTrees(rnd);
    createCars(rnd);
    createStreetLamps();
    createLandmarks();
}

// ---- 樹：多種樹種與顏色，樹冠由數團球體組成 ----
const TREE_TYPES = [
    { w: 34, crown: [0x3f7d2c, 0x4c8c32, 0x5a9a3a, 0x356b25, 0x6aa84f] },   // 一般闊葉樹（各種綠）
    { w: 10, crown: [0xe3b505, 0xf2c94c, 0xd9a400] },                       // 銀杏（黃）
    { w: 9,  crown: [0xc0392b, 0xd35400, 0xe67e22, 0xa93226] },             // 楓樹（紅、橘）
    { w: 5,  crown: [0xf4a7c0, 0xf7c6d6] },                                 // 櫻花（粉）
    { w: 8,  crown: [0x7aa63c, 0x8fbf4a] },                                 // 嫩綠
    { w: 14, conifer: true, crown: [0x1f4d2b, 0x24563a, 0x2e5e33] }         // 針葉樹（深綠）
];
function pickTree(rnd) {
    const tot = TREE_TYPES.reduce((s, t) => s + t.w, 0);
    let r = rnd() * tot;
    for (const t of TREE_TYPES) { r -= t.w; if (r <= 0) return t; }
    return TREE_TYPES[0];
}
function createTrees(rnd) {
    const trunks = [], crowns = [];
    function tree(x, z, s) {
        const t = pickTree(rnd), col = t.crown[Math.floor(rnd() * t.crown.length)];
        const th = (t.conifer ? 0.8 : 1.4) * s;
        const tr = new THREE.CylinderGeometry(0.07 * s, 0.13 * s, th, 6); tr.translate(x, th / 2, z); trunks.push(tr);
        if (t.conifer) {
            for (let k = 0; k < 3; k++) {
                const c = new THREE.ConeGeometry((1.0 - k * 0.25) * s, 1.4 * s, 8); c.translate(x, th + (0.5 + k * 0.75) * s, z);
                crowns.push(tint(c, col, 1, rnd));
            }
        } else {
            const n = 3 + Math.floor(rnd() * 3);
            for (let k = 0; k < n; k++) {
                const r = (0.55 + rnd() * 0.35) * s;
                const c = new THREE.IcosahedronGeometry(r, 1);
                c.translate(x + (rnd() - 0.5) * 0.9 * s, th + (0.45 + rnd() * 0.6) * s, z + (rnd() - 0.5) * 0.9 * s);
                crowns.push(tint(c, col, 1.2, rnd));
            }
        }
    }
    // 廣場外圍一圈行道樹
    for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2 + rnd() * 0.08, r = 7.4 + (i % 2) * 1.5;
        tree(Math.cos(a) * r * 0.9, Math.sin(a) * r * 1.15, 0.85 + rnd() * 0.5);
    }
    // 道路外側人行道樹
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 16.2; tree(Math.cos(a) * r, Math.sin(a) * r, 0.9 + rnd() * 0.5); }
    // 東側公園（世界 -x）：樹林
    for (let i = 0; i < 70; i++) {
        const x = -(17 + rnd() * 26), z = (rnd() - 0.5) * 40;
        if (Math.hypot(x + 30, z) < 10) continue;                    // 溫室位置
        tree(x, z, 0.9 + rnd() * 0.9);
    }
    // 其他方向零星樹
    for (let i = 0; i < 45; i++) {
        const a = rnd() * Math.PI * 2, r = 18 + rnd() * 50;
        tree(Math.cos(a) * r, Math.sin(a) * r, 0.9 + rnd() * 0.7);
    }
    const tm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(trunks), new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 }));
    // 圓錐（有索引）與二十面體（無索引）要統一格式才能合併
    for (let k = 0; k < crowns.length; k++) if (crowns[k].index) { const g = crowns[k].toNonIndexed(); crowns[k].dispose(); crowns[k] = g; }
    const cm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(crowns), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
    tm.castShadow = cm.castShadow = true;
    group.add(tm); group.add(cm);
    trunks.forEach(g => g.dispose()); crowns.forEach(g => g.dispose());
}
// ---- 道路上的汽車（各種常見車色）----
function createCars(rnd) {
    const bodies = [], glass = [], wheels = [];
    const colors = [0xf5f5f5, 0x1c1c1c, 0xb8bcc2, 0xb22222, 0x1f4e9a, 0x6b6e73, 0xf2c200, 0x2e7d32, 0x8b0000, 0xffffff];
    for (let i = 0; i < 22; i++) {
        // 每台車分配不同角度區段，避免重疊
        const lane = i % 2 ? 11.8 : 13.2, dir = lane < 12.5 ? 1 : -1;
        const a = (Math.floor(i / 2) / 11) * Math.PI * 2 + (i % 2) * 0.28 + rnd() * 0.12;
        const x = Math.sin(a) * lane, z = Math.cos(a) * lane, rot = a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const xf = g => { g.rotateY(rot); g.translate(x, 0, z); return g; };
        const big = rnd() < 0.2;                                   // 少數廂型車
        const L = big ? 4.8 : 4.1, Wd = 1.8, H = big ? 1.5 : 0.75;
        const b = new THREE.BoxGeometry(Wd, H, L); b.translate(0, 0.35 + H / 2, 0);
        bodies.push(xf(tint(b, colors[Math.floor(rnd() * colors.length)], 0.3, rnd)));
        if (!big) {
            const top = new THREE.BoxGeometry(Wd * 0.88, 0.55, L * 0.5); top.translate(0, 0.35 + H + 0.27, -0.1);
            glass.push(xf(top));
        } else {
            const win = new THREE.BoxGeometry(Wd + 0.02, 0.45, L * 0.7); win.translate(0, 0.35 + H * 0.72, 0.2); glass.push(xf(win));
        }
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
            const wh = new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10); wh.rotateZ(Math.PI / 2); wh.translate(sx * Wd / 2, 0.33, sz * L * 0.33);
            wheels.push(xf(wh));
        });
    }
    const bm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(bodies), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.5 }));
    bm.castShadow = true; group.add(bm); bodies.forEach(g => g.dispose());
    addMerged(glass, 0x23303b, { roughness: 0.15, metalness: 0.6 });
    addMerged(wheels, 0x161616, { roughness: 0.9 });
}
// ---- 廣場路燈 ----
function createStreetLamps() {
    const poles = [], heads = [];
    for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 6.6, z = Math.sin(a) * 8.6;
        const p = new THREE.CylinderGeometry(0.06, 0.09, 4.2, 8); p.translate(x, 2.1, z); poles.push(p);
        const arm = new THREE.BoxGeometry(0.6, 0.06, 0.06); arm.translate(x - Math.sign(x || 1) * 0.3, 4.15, z); poles.push(arm);
        const h = new THREE.BoxGeometry(0.4, 0.14, 0.24); h.translate(x - Math.sign(x || 1) * 0.55, 4.08, z); heads.push(h);
    }
    addMerged(poles, 0x3d4247, { metalness: 0.6, roughness: 0.4 });
    addMerged(heads, 0xf4f1e8, { emissive: 0xfff6d5, emissiveIntensity: 0.3 });
}
// ---- 地標（寫實配色）----
function createLandmarks() {
    const G = THREE;
    // 北：電視塔（混凝土塔身、金屬觀景台、紅白相間天線）
    {
        const conc = [], metal = [], red = [], white = [];
        const shaft = new G.CylinderGeometry(0.9, 1.7, 34, 16); shaft.translate(0, 17, 34); conc.push(shaft);
        const pod = new G.SphereGeometry(3.4, 24, 16); pod.scale(1, 0.75, 1); pod.translate(0, 25, 34); metal.push(pod);
        const deck = new G.CylinderGeometry(4.4, 4.0, 0.8, 24); deck.translate(0, 24.2, 34); conc.push(deck);
        const pod2 = new G.SphereGeometry(1.5, 16, 12); pod2.translate(0, 32, 34); metal.push(pod2);
        for (let k = 0; k < 6; k++) { const seg = new G.CylinderGeometry(0.22 - k * 0.02, 0.26 - k * 0.02, 1.6, 8); seg.translate(0, 34.6 + k * 1.6, 34); (k % 2 ? white : red).push(seg); }
        addMerged(conc, 0xd6d6d2, { roughness: 0.8 }); addMerged(metal, 0x9fb3c4, { metalness: 0.7, roughness: 0.25 });
        addMerged(red, 0xd62828); addMerged(white, 0xf5f5f5);
    }
    // 南：朱紅鳥居（近）＋木造五重塔（遠）
    {
        const verm = [], black = [], wood = [], roof = [];
        [-3.2, 3.2].forEach(x => { const c = new G.CylinderGeometry(0.32, 0.38, 7, 12); c.translate(x, 3.5, -18); verm.push(c); });
        const beam1 = new G.BoxGeometry(9.5, 0.6, 0.7); beam1.translate(0, 7.0, -18); black.push(beam1);
        const beam1b = new G.BoxGeometry(8.8, 0.45, 0.6); beam1b.translate(0, 6.5, -18); verm.push(beam1b);
        const beam2 = new G.BoxGeometry(7.6, 0.4, 0.45); beam2.translate(0, 5.4, -18); verm.push(beam2);
        for (let t = 0; t < 5; t++) {
            const w = 9 - t * 1.3, y = 3 + t * 5;
            const body = new G.BoxGeometry(w * 0.7, 3.4, w * 0.7); body.translate(0, y, -36); wood.push(body);
            const rf = new G.ConeGeometry(w * 0.85, 1.6, 4); rf.rotateY(Math.PI / 4); rf.translate(0, y + 2.4, -36); roof.push(rf);
        }
        const spire = new G.CylinderGeometry(0.15, 0.25, 6, 8); spire.translate(0, 29, -36); black.push(spire);
        addMerged(verm, 0xd2412b, { roughness: 0.5 }); addMerged(black, 0x222222);
        addMerged(wood, 0x7a4a2a, { roughness: 0.8 }); addMerged(roof, 0x3b4048, { roughness: 0.7 });
    }
    // 西：摩天輪（白色鋼架、彩色車廂）
    {
        const frame = [], cabins = [];
        const cx = 27, cy = 13, R = 10;
        const wheel = new G.TorusGeometry(R, 0.3, 8, 48); wheel.rotateY(Math.PI / 2); wheel.translate(cx, cy, 0); frame.push(wheel);
        const inner = new G.TorusGeometry(R * 0.35, 0.22, 8, 24); inner.rotateY(Math.PI / 2); inner.translate(cx, cy, 0); frame.push(inner);
        const cabCols = [0xe74c3c, 0xf1c40f, 0x2ecc71, 0x3498db, 0xe67e22, 0x9b59b6];
        for (let k = 0; k < 16; k++) {
            const a = k / 16 * Math.PI * 2;
            const sp = new G.BoxGeometry(0.15, R, 0.15); sp.translate(0, R / 2, 0); sp.rotateX(a); sp.translate(cx, cy, 0); frame.push(sp);
            const cab = new G.BoxGeometry(1.2, 1.4, 1.4); cab.translate(cx, cy + Math.cos(a) * R - 1, Math.sin(a) * R);
            cabins.push(tint(cab, cabCols[k % cabCols.length]));
        }
        [1, -1].forEach(sz => { const l = new G.CylinderGeometry(0.35, 0.5, cy / Math.cos(0.35) + 1, 8); l.rotateX(sz * 0.35); l.translate(cx, cy / 2, -sz * cy / 2 * Math.tan(0.35)); frame.push(l); });
        addMerged(frame, 0xf0f0f0, { metalness: 0.4, roughness: 0.35 });
        const cm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(cabins), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
        cm.castShadow = true; group.add(cm);
    }
    // 東：公園溫室（透明玻璃圓頂＋白色骨架）
    {
        const dome = new G.SphereGeometry(8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(-30, 0, 0);
        addMerged([dome], 0xcfe8ef, { transparent: true, opacity: 0.45, metalness: 0.3, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
        const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new G.SphereGeometry(8.05, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)), new THREE.LineBasicMaterial({ color: 0xffffff }));
        wire.position.set(-30, 0, 0); group.add(wire);
        const base = new G.CylinderGeometry(8.3, 8.3, 0.5, 32); base.translate(-30, 0.2, 0);
        addMerged([base], 0xb8b2a6);
    }
}


// 白雲
function createClouds() {
    // 白雲：數團壓扁的球體
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xfff0f6, emissiveIntensity: 0.55, fog: false });
    const rnd = mulberry32(99), parts = [];
    for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2, r = 140 + rnd() * 90, y = 45 + rnd() * 50;
        const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
        for (let k = 0; k < 5; k++) {
            const s = 6 + rnd() * 9;
            const g = new THREE.SphereGeometry(s, 10, 8);
            g.scale(1.6, 0.55, 1);
            g.translate(cx + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 4, cz + (rnd() - 0.5) * 14);
            parts.push(g);
        }
    }
    group.add(new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(parts), cloudMat));
    parts.forEach(g => g.dispose());
}

DroneScenes.registerOutdoor({
    id: 'city',
    name: '城市街區（白天）',
    // 天空、霧、光線（主程式套用）
    environment: {
        background: 0xcfe4f6,
        fog: { color: 0xdbe8f3, near: 45, far: 230 },
        sky: { top: 0x3a8ee0, mid: 0x8cc4f0, horizon: 0xe2edf7 },
        hemi: { sky: 0xd6ecff, ground: 0x8f8a78, intensity: 0.8 },
        ambient: 0.22,
        sun: { color: 0xfff0e4, intensity: 1.3 }
    },
    build(ctx) {
        group = ctx.group;
        createCity();
        createClouds();
        group = null;
    }
});
})();
