// ============================================================
// 場外場景：城市街區（白天）
//   只有場地內是粉色系；場外使用寫實、多樣的顏色，方便影像辨識分辨方向。
//   要換場景：照這個檔案的格式另寫一個 js，用 DroneScenes.registerOutdoor() 登錄，
//   再在主網頁加一行 <script src="scenes/你的檔案.js"></script>。
// ============================================================
(function () {
'use strict';
const U = DroneScenes.util, mulberry32 = U.mulberry32;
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
    resetProps();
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
        claim(bx, bz, Math.max(w, d) * 0.72);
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

    createStreetProps(rnd);   // 先放道路設施、車輛、行人，再種稀疏的樹
    createTrees(rnd);
    createLandmarks();
}

// ============================================================
// 街景物件：稀疏的樹、各種車輛、行人、紅綠燈、斑馬線、腳踏車、機車、垃圾桶、長椅、郵筒…
//   所有物件先向「佔位表」登記位置與半徑，彼此保持間距，不會擠在一起
//   網籠周圍（|X| < 3.6、|Y| < 5.4）保持淨空，避免追蹤鏡頭穿進物件
// ============================================================
const occ = [];
function isFree(x, z, r, gap) {
    if (Math.abs(x) < 3.6 + r && Math.abs(z) < 5.4 + r) return false;            // 網籠周圍淨空
    for (const o of occ) if (Math.hypot(o.x - x, o.z - z) < o.r + r + gap) return false;
    return true;
}
function claim(x, z, r) { occ.push({ x, z, r }); }
// 在 gen() 產生的位置中找一個空位；找不到就放棄（寧可少放也不要擠）
function place(gen, r, gap, tries) {
    for (let i = 0; i < (tries || 40); i++) {
        const p = gen();
        if (isFree(p[0], p[1], r, gap)) { claim(p[0], p[1], r); return p; }
    }
    return null;
}
const onRing = (rnd, r0, r1) => () => { const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0); return [Math.sin(a) * r, Math.cos(a) * r, a]; };
const inPlaza = (rnd) => () => [(rnd() - 0.5) * 12, (rnd() - 0.5) * 16];
const onGrassBand = (rnd) => onRing(rnd, 8.6, 10.4);
const onSidewalk = (rnd) => onRing(rnd, 14.3, 15.3);

// 依材質收集幾何，最後各合併成一個網格
const P = { paint: [], dark: [], metal: [], glass: [], white: [], light: [] };
function resetProps() { occ.length = 0; Object.keys(P).forEach(k => { P[k] = []; }); }
function put(list, g, x, z, rot, y) { if (rot) g.rotateY(rot); g.translate(x, y || 0, z); list.push(g); return g; }
function boxAt(w, h, d, px, py, pz) { const g = new THREE.BoxGeometry(w, h, d); g.translate(px, py, pz); return g; }
function cylAt(r0, r1, h, px, py, pz, seg) { const g = new THREE.CylinderGeometry(r0, r1, h, seg || 10); g.translate(px, py, pz); return g; }
// 把一組在本地座標建好的零件旋轉、平移後加到指定材質
function addParts(parts, x, z, rot) { parts.forEach(([list, g]) => put(list, g, x, z, rot)); }

// ---- 樹（稀疏）----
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
        trunks.push(cylAt(0.07 * s, 0.13 * s, th, x, th / 2, z, 6));
        if (t.conifer) {
            for (let k = 0; k < 3; k++) crowns.push(tint(cylAt(0, (1.0 - k * 0.25) * s, 1.4 * s, x, th + (0.5 + k * 0.75) * s, z, 8), col, 1, rnd));
        } else {
            const n = 3 + Math.floor(rnd() * 3);
            for (let k = 0; k < n; k++) {
                const c = new THREE.IcosahedronGeometry((0.55 + rnd() * 0.35) * s, 1);
                c.translate(x + (rnd() - 0.5) * 0.9 * s, th + (0.45 + rnd() * 0.6) * s, z + (rnd() - 0.5) * 0.9 * s);
                crowns.push(tint(c, col, 1.2, rnd));
            }
        }
    }
    const plant = (gen, n, gap) => { for (let i = 0; i < n; i++) { const p = place(gen, 1.2, gap); if (p) tree(p[0], p[1], 0.9 + rnd() * 0.5); } };
    plant(onRing(rnd, 7.0, 9.2), 9, 3.5);                  // 廣場外圍
    plant(onRing(rnd, 16.2, 17.2), 12, 4);                 // 道路外側
    plant(() => [-(18 + rnd() * 24), (rnd() - 0.5) * 36], 16, 3);   // 東側公園（世界 -x）
    plant(onRing(rnd, 18, 60), 10, 5);                     // 零星
    U.merge(group, trunks, new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 }));
    U.merge(group, crowns, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
}

// ---- 車輛 ----
const CAR_COLORS = [0xf5f5f5, 0x1c1c1c, 0xb8bcc2, 0xb22222, 0x1f4e9a, 0x6b6e73, 0x2e7d32, 0x8b0000, 0xd9d4c5, 0x264653];
function wheel(r, w, px, py, pz) { const g = new THREE.CylinderGeometry(r, r, w, 12); g.rotateZ(Math.PI / 2); g.translate(px, py, pz); return g; }
function vehicle(kind, color, rnd) {
    const parts = [];
    const wheels4 = (W, L, r) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => parts.push([P.dark, wheel(r, 0.25, sx * W / 2, r, sz * L * 0.33)]));
    if (kind === 'sedan' || kind === 'taxi') {
        const c = kind === 'taxi' ? 0xf2c200 : color;
        parts.push([P.paint, tint(boxAt(1.8, 0.7, 4.3, 0, 0.7, 0), c, 0.3, rnd)]);
        parts.push([P.glass, boxAt(1.6, 0.55, 2.1, 0, 1.3, -0.15)]);
        if (kind === 'taxi') parts.push([P.light, tint(boxAt(0.6, 0.2, 0.25, 0, 1.68, -0.15), 0xffffff)]);
        wheels4(1.8, 4.3, 0.33);
    } else if (kind === 'suv') {
        parts.push([P.paint, tint(boxAt(1.9, 1.0, 4.6, 0, 0.85, 0), color, 0.3, rnd)]);
        parts.push([P.glass, boxAt(1.8, 0.6, 2.8, 0, 1.65, -0.3)]);
        parts.push([P.paint, tint(boxAt(1.85, 0.08, 2.9, 0, 1.99, -0.3), color, 0.3, rnd)]);
        wheels4(1.9, 4.6, 0.38);
    } else if (kind === 'van') {
        parts.push([P.paint, tint(boxAt(1.9, 1.9, 4.9, 0, 1.3, 0), color, 0.2, rnd)]);
        parts.push([P.glass, boxAt(1.92, 0.5, 3.6, 0, 1.85, 0.4)]);
        wheels4(1.9, 4.9, 0.35);
    } else if (kind === 'bus') {
        const c = rnd() < 0.5 ? 0x1d4ed8 : 0xb91c1c;
        parts.push([P.paint, tint(boxAt(2.5, 2.6, 10.5, 0, 1.75, 0), 0xf1f1ee)]);
        parts.push([P.paint, tint(boxAt(2.52, 0.6, 10.52, 0, 0.75, 0), c)]);
        parts.push([P.glass, boxAt(2.54, 0.9, 9.8, 0, 2.1, 0)]);
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => parts.push([P.dark, wheel(0.5, 0.3, sx * 1.25, 0.5, sz * 3.6)]));
    } else if (kind === 'truck') {
        parts.push([P.paint, tint(boxAt(2.2, 2.0, 2.0, 0, 1.5, 2.6), color, 0.2, rnd)]);
        parts.push([P.glass, boxAt(2.22, 0.7, 1.0, 0, 1.9, 3.15)]);
        parts.push([P.paint, tint(boxAt(2.3, 2.5, 5.0, 0, 1.85, -1.1), 0xe5e7eb)]);
        [[1, 2.6], [-1, 2.6], [1, -2.2], [-1, -2.2], [1, -0.9], [-1, -0.9]].forEach(([sx, z]) => parts.push([P.dark, wheel(0.48, 0.3, sx * 1.1, 0.48, z)]));
    }
    return parts;
}
function scooter(color, rnd) {
    return [
        [P.paint, tint(boxAt(0.5, 0.45, 1.3, 0, 0.55, 0), color, 0.2, rnd)],
        [P.paint, tint(boxAt(0.5, 0.75, 0.2, 0, 0.85, 0.55), color, 0.2, rnd)],
        [P.dark, boxAt(0.4, 0.12, 0.6, 0, 0.84, -0.2)],
        [P.metal, boxAt(0.6, 0.05, 0.05, 0, 1.25, 0.6)],
        [P.dark, wheel(0.22, 0.12, 0, 0.22, 0.55)], [P.dark, wheel(0.22, 0.12, 0, 0.22, -0.5)]
    ];
}
function bicycle(color, rnd) {
    const parts = [];
    const tube = (x1, y1, z1, x2, y2, z2, r) => {
        const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), len = a.distanceTo(b);
        const g = new THREE.CylinderGeometry(r || 0.022, r || 0.022, len, 6);
        g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1)));
        return g;
    };
    [[0, 0.33, -0.52], [0, 0.33, 0.52]].forEach(([x, y, z]) => { const t = new THREE.TorusGeometry(0.33, 0.03, 6, 20); t.rotateY(Math.PI / 2); t.translate(x, y, z); parts.push([P.dark, t]); });
    [[0, 0.33, -0.52, 0, 0.75, -0.1], [0, 0.75, -0.1, 0, 0.78, 0.42], [0, 0.33, 0.02, 0, 0.75, -0.1], [0, 0.33, 0.02, 0, 0.78, 0.42], [0, 0.33, 0.52, 0, 0.78, 0.42], [0, 0.33, -0.52, 0, 0.33, 0.02]]
        .forEach(a => parts.push([P.paint, tint(tube(...a), color)]));
    parts.push([P.dark, boxAt(0.12, 0.05, 0.25, 0, 0.82, -0.12)]);
    parts.push([P.metal, boxAt(0.5, 0.03, 0.03, 0, 0.92, 0.42)]);
    return parts;
}
// ---- 行人：不同膚色、髮色、衣褲顏色，站立或走路姿勢 ----
const SHIRTS = [0xe63946, 0xf1faee, 0x457b9d, 0x1d3557, 0x2a9d8f, 0xe9c46a, 0xf4a261, 0x6a4c93, 0x111111, 0x8ac926, 0xff70a6, 0x9e9e9e];
const PANTS = [0x1d3557, 0x2b2d42, 0x6c584c, 0x111111, 0x8d99ae, 0x3a5a40, 0xc9ada7, 0x264653];
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const HAIRS = [0x1b1b1b, 0x3b2314, 0x6f4e37, 0xb5895a, 0x8a8a8a, 0xd4a017];
function person(rnd) {
    const pick = a => a[Math.floor(rnd() * a.length)];
    const shirt = pick(SHIRTS), pants = pick(PANTS), skin = pick(SKINS), hair = pick(HAIRS), s = 0.92 + rnd() * 0.16;
    const walk = rnd() < 0.6, swing = walk ? 0.35 : 0, parts = [];
    const limb = (w, h, d, x, topY, ang, col) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, -h / 2, 0); g.rotateX(ang); g.translate(x, topY, 0); return tint(g, col); };
    parts.push([P.paint, limb(0.15, 0.82, 0.17, 0.1, 0.86, swing, pants)]);
    parts.push([P.paint, limb(0.15, 0.82, 0.17, -0.1, 0.86, -swing, pants)]);
    parts.push([P.dark, boxAt(0.15, 0.08, 0.26, 0.1, 0.04 + 0, 0.05 + Math.sin(swing) * 0.4)]);
    parts.push([P.dark, boxAt(0.15, 0.08, 0.26, -0.1, 0.04, 0.05 - Math.sin(swing) * 0.4)]);
    parts.push([P.paint, tint(boxAt(0.42, 0.6, 0.24, 0, 1.15, 0), shirt)]);
    const sleeve = rnd() < 0.5 ? shirt : skin;
    parts.push([P.paint, limb(0.1, 0.6, 0.12, 0.27, 1.43, -swing * 0.8, sleeve)]);
    parts.push([P.paint, limb(0.1, 0.6, 0.12, -0.27, 1.43, swing * 0.8, sleeve)]);
    const head = new THREE.SphereGeometry(0.12, 12, 10); head.translate(0, 1.6, 0); parts.push([P.paint, tint(head, skin)]);
    const hr = new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); hr.translate(0, 1.62, -0.01); parts.push([P.paint, tint(hr, hair)]);
    if (rnd() < 0.35) parts.push([P.paint, tint(boxAt(0.3, 0.38, 0.14, 0, 1.18, -0.19), pick([0x222222, 0xc0392b, 0x2c3e50, 0x16a085]))]);   // 背包
    parts.forEach(([, g]) => g.scale(s, s, s));
    return parts;
}

// ---- 路邊設施 ----
function trashBin(color) {
    return [[P.paint, tint(cylAt(0.28, 0.25, 0.85, 0, 0.43, 0, 14), color)], [P.paint, tint(cylAt(0.3, 0.3, 0.08, 0, 0.9, 0, 14), 0x374151)]];
}
function bench() {
    const wood = 0x9c6b3f, parts = [];
    for (let k = 0; k < 3; k++) parts.push([P.paint, tint(boxAt(1.6, 0.05, 0.12, 0, 0.45, -0.18 + k * 0.15), wood)]);
    for (let k = 0; k < 2; k++) parts.push([P.paint, tint(boxAt(1.6, 0.1, 0.04, 0, 0.62 + k * 0.15, -0.27), wood)]);
    [-0.7, 0.7].forEach(x => { parts.push([P.metal, boxAt(0.05, 0.45, 0.4, x, 0.22, -0.05)]); parts.push([P.metal, boxAt(0.05, 0.4, 0.05, x, 0.65, -0.28)]); });
    return parts;
}
function mailboxes() {   // 台灣郵筒：紅（限時、航空）綠（平信）
    const one = (x, c) => {
        const top = new THREE.CylinderGeometry(0.2, 0.2, 0.4, 14); top.rotateX(Math.PI / 2); top.translate(x, 0.9, 0);   // 圓弧頂
        return [[P.paint, tint(boxAt(0.4, 0.9, 0.4, x, 0.45, 0), c)], [P.paint, tint(top, c)], [P.dark, boxAt(0.26, 0.04, 0.02, x, 0.72, 0.21)]];
    };
    return one(-0.27, 0xc0392b).concat(one(0.27, 0x1e8449));
}
function hydrant() {
    const nz = new THREE.CylinderGeometry(0.06, 0.06, 0.38, 8); nz.rotateZ(Math.PI / 2); nz.translate(0, 0.42, 0);   // 側邊出水口
    return [[P.paint, tint(cylAt(0.13, 0.15, 0.6, 0, 0.3, 0, 12), 0xd62828)], [P.paint, tint(cylAt(0.05, 0.13, 0.12, 0, 0.66, 0, 12), 0xd62828)], [P.paint, tint(nz, 0xd62828)]];
}
function cone() {
    return [[P.paint, tint(cylAt(0.03, 0.18, 0.6, 0, 0.32, 0, 14), 0xff6d00)], [P.white, cylAt(0.09, 0.12, 0.1, 0, 0.36, 0, 14)], [P.dark, boxAt(0.42, 0.04, 0.42, 0, 0.02, 0)]];
}
function busStop() {
    const parts = [];
    parts.push([P.metal, boxAt(3.2, 0.08, 1.4, 0, 2.5, 0)]);
    [-1.5, 1.5].forEach(x => parts.push([P.metal, boxAt(0.08, 2.5, 0.08, x, 1.25, -0.6)]));
    parts.push([P.glass, boxAt(3.0, 1.8, 0.04, 0, 1.4, -0.65)]);
    parts.push([P.paint, tint(boxAt(2.6, 0.06, 0.4, 0, 0.45, -0.4), 0x9c6b3f)]);
    parts.push([P.paint, tint(boxAt(0.8, 1.3, 0.06, 1.2, 1.4, -0.6), 0x2563eb)]);   // 站牌
    return parts;
}
function trafficLight(state) {
    const lit = { red: 0xff2a2a, yellow: 0xffc400, green: 0x22ff66 }, off = 0x2b2b2b, parts = [];
    parts.push([P.metal, cylAt(0.07, 0.09, 3.2, 0, 1.6, 0, 8)]);
    parts.push([P.dark, boxAt(0.32, 0.95, 0.28, 0, 3.0, 0)]);
    ['red', 'yellow', 'green'].forEach((c, k) => {
        const g = new THREE.SphereGeometry(0.09, 10, 8); g.translate(0, 3.3 - k * 0.3, 0.15);
        parts.push(c === state ? [P.light, tint(g, lit[c])] : [P.paint, tint(g, off)]);
    });
    return parts;
}
function lamp() {
    return [[P.metal, cylAt(0.06, 0.09, 4.2, 0, 2.1, 0, 8)], [P.metal, boxAt(0.06, 0.06, 0.6, 0, 4.15, 0.3)], [P.white, boxAt(0.24, 0.14, 0.4, 0, 4.08, 0.55)]];
}

function createStreetProps(rnd) {
    const pick = a => a[Math.floor(rnd() * a.length)];
    // 斑馬線與紅綠燈：四個方位各一處
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((a, i) => {
        for (let k = 0; k < 6; k++) {
            const r = 11.25 + k * 0.5, g = new THREE.PlaneGeometry(2.8, 0.28);
            g.rotateX(-Math.PI / 2); put(P.white, g, Math.sin(a) * r, Math.cos(a) * r, a, -0.015);   // 白線沿車流方向（切線），橫跨整個路寬
        }
        claim(Math.sin(a) * 12.5, Math.cos(a) * 12.5, 2.2);
        [[10.5, 1.6], [14.5, -1.6]].forEach(([r, side], j) => {
            const ox = Math.sin(a) * r + Math.cos(a) * side, oz = Math.cos(a) * r - Math.sin(a) * side;
            claim(ox, oz, 0.4);
            addParts(trafficLight((i + j) % 2 ? 'red' : 'green'), ox, oz, a + (j ? 0 : Math.PI));
        });
    });
    // 車輛：沿環狀道路兩個車道，彼此保持距離
    const kinds = ['sedan', 'sedan', 'sedan', 'taxi', 'taxi', 'suv', 'suv', 'van', 'bus', 'truck'];
    kinds.forEach(kind => {
        const lane = rnd() < 0.5 ? 11.8 : 13.2, len = kind === 'bus' ? 10.5 : kind === 'truck' ? 6.5 : 4.8;
        const p = place(() => { const a = rnd() * Math.PI * 2; return [Math.sin(a) * lane, Math.cos(a) * lane, a]; }, len / 2, 2.5);
        if (p) addParts(vehicle(kind, pick(CAR_COLORS), rnd), p[0], p[1], p[2] + (lane < 12.5 ? Math.PI / 2 : -Math.PI / 2));
    });
    // 機車（停在人行道邊）
    for (let i = 0; i < 4; i++) { const p = place(onSidewalk(rnd), 0.8, 2.5); if (p) addParts(scooter(pick([0xffffff, 0x111111, 0xc0392b, 0x2980b9, 0x95a5a6, 0xf1c40f]), rnd), p[0], p[1], p[2]); }
    // 腳踏車
    for (let i = 0; i < 5; i++) { const p = place(rnd() < 0.5 ? onSidewalk(rnd) : onGrassBand(rnd), 0.7, 2.5); if (p) addParts(bicycle(pick([0xe63946, 0x1d3557, 0x2a9d8f, 0xf4a261, 0x111111, 0xf1f1f1]), rnd), p[0], p[1], rnd() * Math.PI * 2); }
    // 行人：廣場、草地、人行道
    for (let i = 0; i < 18; i++) {
        const gen = [inPlaza(rnd), onGrassBand(rnd), onSidewalk(rnd)][i % 3];
        const p = place(gen, 0.4, 2.2);
        if (p) addParts(person(rnd), p[0], p[1], rnd() * Math.PI * 2);
    }
    // 垃圾桶、長椅、郵筒、消防栓、交通錐、公車亭、路燈
    for (let i = 0; i < 6; i++) { const p = place(rnd() < 0.5 ? onSidewalk(rnd) : inPlaza(rnd), 0.4, 3); if (p) addParts(trashBin(pick([0x2e7d32, 0x1565c0, 0x6d6d6d, 0xf9a825])), p[0], p[1], 0); }
    for (let i = 0; i < 5; i++) { const p = place(rnd() < 0.5 ? onGrassBand(rnd) : inPlaza(rnd), 1.0, 3); if (p) addParts(bench(), p[0], p[1], Math.atan2(p[0], p[1]) + Math.PI); }
    for (let i = 0; i < 2; i++) { const p = place(onSidewalk(rnd), 0.7, 4); if (p) addParts(mailboxes(), p[0], p[1], p[2] + Math.PI); }
    for (let i = 0; i < 3; i++) { const p = place(onSidewalk(rnd), 0.3, 4); if (p) addParts(hydrant(), p[0], p[1], 0); }
    for (let i = 0; i < 4; i++) { const p = place(inPlaza(rnd), 0.3, 2.5); if (p) addParts(cone(), p[0], p[1], 0); }
    { const p = place(onSidewalk(rnd), 1.8, 3); if (p) addParts(busStop(), p[0], p[1], p[2] + Math.PI); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2, x = Math.sin(a) * 6.8, z = Math.cos(a) * 8.8; if (isFree(x, z, 0.3, 1)) { claim(x, z, 0.3); addParts(lamp(), x, z, a + Math.PI); } }

    U.merge(group, P.paint, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }));
    U.merge(group, P.dark, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 }));
    U.merge(group, P.metal, new THREE.MeshStandardMaterial({ color: 0x8a9097, roughness: 0.4, metalness: 0.6 }));
    U.merge(group, P.glass, new THREE.MeshStandardMaterial({ color: 0x23303b, roughness: 0.15, metalness: 0.6 }));
    U.merge(group, P.white, new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.8 }), { castShadow: false });
    U.merge(group, P.light, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { castShadow: false });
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
    name: L('城市街區（白天）'),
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
