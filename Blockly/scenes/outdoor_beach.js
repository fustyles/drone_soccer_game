// ============================================================
// 場外場景：海灘度假（白天）
//   無人機足球場架在沙灘的木棧平台上，四周是陽光、沙灘、躺椅與海灘酒吧。
//   場外不放任何人物（SHOW_PEOPLE = false），偵測人物的範例都用這個場景，
//   鏡頭裡只會看到場內的人物圖片，不會被場外遊客干擾。
//   方位以景物區分，方便影像辨識分辨方向：
//   北（場地 +Y、世界 +z）：大海、浪花、帆船、遠方小島、木棧碼頭、救生員瞭望台
//   南（場地 -Y、世界 -z）：海灘酒吧（茅草屋頂、霓虹招牌）、白色度假飯店、綠色山丘
//   西（場地 -X、世界 +x）：一排排躺椅與條紋遮陽傘
//   東（場地 +X、世界 -x）：沙灘排球場、衝浪板、椰子樹林、遠方燈塔
//   照 outdoor_city.js 的格式撰寫；用 DroneScenes.registerOutdoor() 登錄。
// ============================================================
(function () {
'use strict';
const U = DroneScenes.util, mulberry32 = U.mulberry32, tint = U.tint, canvasTex = U.canvasTex;
let group = null;

// ---- 依材質收集幾何，最後各合併成一個網格 ----
const P = { paint: [], glow: [], white: [], wood: [] };
function resetParts() { Object.keys(P).forEach(k => { P[k] = []; }); occ.length = 0; }
function put(list, g, x, z, rot, y) { if (rot) g.rotateY(rot); g.translate(x, y || 0, z); list.push(g); return g; }
function addParts(parts, x, z, rot, y) { parts.forEach(([list, g]) => put(list, g, x, z, rot, y)); }
// 場外不放人物：避免 YOLO／SSD／姿態辨識把場外遊客當成目標，害無人機來回擺動。
// beachgoer() 仍照常呼叫（保持亂數順序、其他景物位置不變），只是不加進場景；要恢復遊客改成 true。
const SHOW_PEOPLE = false;
function addPerson(parts, x, z, rot, y) { if (SHOW_PEOPLE) addParts(parts, x, z, rot, y); }
function boxAt(w, h, d, px, py, pz) { const g = new THREE.BoxGeometry(w, h, d); g.translate(px, py, pz); return g; }
function cylAt(r0, r1, h, px, py, pz, seg) { const g = new THREE.CylinderGeometry(r0, r1, h, seg || 10); g.translate(px, py, pz); return g; }
function sphAt(r, px, py, pz, ws, hs) { const g = new THREE.SphereGeometry(r, ws || 10, hs || 8); g.translate(px, py, pz); return g; }
const C = (g, c) => tint(g, c);

// 佔位：避免物件互相重疊
const occ = [];
function isFree(x, z, r, gap) {
    if (Math.abs(x) < 4.6 + r && Math.abs(z) < 6.6 + r) return false;     // 場地與木棧平台
    return occ.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r + (gap || 0));
}
function claim(x, z, r) { occ.push({ x, z, r }); }
function place(gen, r, gap, tries) {
    for (let i = 0; i < (tries || 40); i++) { const p = gen(); if (isFree(p[0], p[1], r, gap)) { claim(p[0], p[1], r); return p; } }
    return null;
}

// ============================================================
// 地面：沙灘、濕沙、淺水、大海、木棧平台
// ============================================================
const SEA_Z = 17;      // 海岸線（世界 +z＝北）
function createGround(rnd) {
    const sandTex = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#ecd9a8'; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 4200; k++) { g.fillStyle = ['#e3cd95', '#f3e4bd', '#dcc387', '#f7ecd0', '#d6bb7c'][k % 5]; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
        g.strokeStyle = 'rgba(190,160,100,.18)'; g.lineWidth = 2;            // 風吹出的沙紋
        for (let y = 8; y < h; y += 16) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 18 + y) * 3); g.stroke(); }
    }, [80, 80]);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 }));
    sand.rotation.x = -Math.PI / 2; sand.position.y = -0.04; sand.receiveShadow = true;
    group.add(sand);
    // 濕沙帶
    const wet = new THREE.Mesh(new THREE.PlaneGeometry(600, 3), new THREE.MeshStandardMaterial({ color: 0xc9ad74, roughness: 0.6 }));
    wet.rotation.x = -Math.PI / 2; wet.position.set(0, -0.032, SEA_Z - 1.5); wet.receiveShadow = true;
    group.add(wet);
    // 大海：淺水（透明藍綠）＋深海；貼圖慢慢移動，看起來像波浪
    const waveTex = canvasTex(256, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e8f4ff');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2;
        for (let k = 0; k < 70; k++) { const x = Math.random() * w, y = Math.random() * h, l = 10 + Math.random() * 26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
        g.fillStyle = 'rgba(120,170,200,.25)';
        for (let k = 0; k < 140; k++) g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 1.5);
    }, [60, 30]);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshStandardMaterial({ color: 0x1f8fc4, map: waveTex, roughness: 0.18, metalness: 0.15 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.02, SEA_Z + 4 + 150); sea.receiveShadow = true;
    sea.onBeforeRender = () => { const t = performance.now() / 1000; waveTex.offset.set(t * 0.004, t * 0.01); };
    group.add(sea);
    const shallowTex = canvasTex(64, 64, (g, w, h) => {
        const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(120,226,214,.55)'); gr.addColorStop(1, 'rgba(40,170,200,.95)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const shallow = new THREE.Mesh(new THREE.PlaneGeometry(600, 5), new THREE.MeshStandardMaterial({ map: shallowTex, transparent: true, roughness: 0.12, metalness: 0.1, depthWrite: false }));
    shallow.rotation.x = -Math.PI / 2; shallow.position.set(0, -0.025, SEA_Z + 1.6);
    group.add(shallow);
    // 浪花：沿海岸的白色波浪線（隨時間前後拍打）
    const foamGeo = [];
    for (let row = 0; row < 3; row++) {
        const pts = [];
        for (let x = -300; x <= 300; x += 2) pts.push(x, SEA_Z + row * 1.6 + Math.sin(x * 0.35 + row) * 0.25 + Math.sin(x * 0.07) * 0.5);
        for (let k = 0; k < pts.length - 2; k += 2) {
            const g = new THREE.PlaneGeometry(2.05, 0.22 - row * 0.05); g.rotateX(-Math.PI / 2);
            g.rotateY(-Math.atan2(pts[k + 3] - pts[k + 1], 2)); g.translate(pts[k] + 1, -0.012 + row * 0.002, (pts[k + 1] + pts[k + 3]) / 2);
            foamGeo.push(g);
        }
    }
    const foam = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(foamGeo), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    foamGeo.forEach(g => g.dispose());
    foam.onBeforeRender = () => { foam.position.z = Math.sin(performance.now() / 1400) * 0.45; };
    group.add(foam);
    // 場地下方的木棧平台（比場地大一圈）
    const deckTex = canvasTex(128, 128, (g, w, h) => {
        for (let y = 0; y < h; y += 16) { g.fillStyle = ['#b07a4a', '#a56f40', '#ba8656', '#9c6a3e'][(y / 16) % 4]; g.fillRect(0, y, w, 15); g.fillStyle = '#6b4526'; g.fillRect(0, y + 15, w, 1); }
        g.fillStyle = 'rgba(60,35,15,.5)'; for (let k = 0; k < 30; k++) g.fillRect(Math.random() * w, Math.floor(Math.random() * 8) * 16 + 7, 1.5, 1.5);
    }, [3, 5]);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9, 0.12, 13), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.85 }));
    deck.position.y = -0.09; deck.receiveShadow = true;
    group.add(deck);
    // 平台四周的繩欄與木樁
    for (let k = 0; k < 14; k++) {
        const t = k / 14, per = 2 * (9 + 13), d = t * per;
        let x, z;
        if (d < 9) { x = -4.5 + d; z = -6.5; } else if (d < 22) { x = 4.5; z = -6.5 + (d - 9); } else if (d < 31) { x = 4.5 - (d - 22); z = 6.5; } else { x = -4.5; z = 6.5 - (d - 31); }
        P.wood.push(cylAt(0.08, 0.09, 0.7, x, 0.3, z, 8));
        P.wood.push(sphAt(0.1, x, 0.68, z, 8, 6));
    }
    claim(0, 0, 0);
}

// ============================================================
// 椰子樹
// ============================================================
function palm(rnd, h) {
    const parts = [], lean = (rnd() - 0.5) * 0.5, segs = 9;
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < segs; k++) {                       // 彎曲的樹幹：一節一節往上，稍微往一側彎
        const sh = h / segs, r = 0.22 - k * 0.013;
        const g = new THREE.CylinderGeometry(r * 0.92, r, sh * 1.05, 8); g.rotateZ(-lean * (k / segs)); g.translate(x, y + sh / 2, z);
        parts.push([P.paint, C(g, k % 2 ? 0x8b6b47 : 0x7a5c3b)]);
        x += Math.sin(lean * (k / segs)) * sh; y += sh * Math.cos(lean * (k / segs) * 0.5);
    }
    const top = [x, y, z];
    for (let k = 0; k < 9; k++) {                          // 葉子：往四周下垂的長葉片（兩段）
        const a = k / 9 * Math.PI * 2 + rnd() * 0.4, len = 2.2 + rnd() * 0.8;
        [[0, 0.35, len * 0.55], [1, -0.55, len * 0.5]].forEach(([seg, tilt, l]) => {
            const g = new THREE.BoxGeometry(0.55 - seg * 0.15, 0.04, l); g.translate(0, 0, l / 2);
            g.rotateX(-tilt); if (seg) g.translate(0, Math.sin(0.35) * len * 0.55, Math.cos(0.35) * len * 0.55);
            g.rotateY(a); g.translate(top[0], top[1], top[2]);
            parts.push([P.paint, C(g, [0x2f8f3a, 0x3aa144, 0x26792f][k % 3])]);
        });
    }
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; parts.push([P.paint, C(sphAt(0.13, top[0] + Math.cos(a) * 0.18, top[1] - 0.15, top[2] + Math.sin(a) * 0.18, 8, 6), 0x5b3a1e)]); }
    return parts;
}

// ============================================================
// 遊客：帥哥（海灘褲、打赤膊或背心）、美女（連身或兩件式泳裝、長髮、草帽）
//   pose：'stand'、'walk'、'lie'（躺在躺椅上）、'wave'（舉手打招呼）
// ============================================================
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xd9a066];
const HAIRS = [0x1b1b1b, 0x3b2314, 0x6f4e37, 0xc9a050, 0xe6c27a, 0x8a3b12];
const SWIM = [0xe63946, 0x1d4ed8, 0x0ea5e9, 0xf59e0b, 0x10b981, 0xec4899, 0x7c3aed, 0xffffff, 0x111827, 0xf97316];
const SHORTS = [0x2563eb, 0xef4444, 0x16a34a, 0xf59e0b, 0x0f766e, 0x7c3aed, 0x111827, 0xf472b6, 0x38bdf8];
function beachgoer(rnd, female, pose) {
    const pick = a => a[Math.floor(rnd() * a.length)];
    const skin = pick(SKINS), hair = pick(HAIRS), s = female ? 0.95 + rnd() * 0.08 : 1.0 + rnd() * 0.1;
    const swing = pose === 'walk' ? 0.35 : 0, parts = [];
    const limb = (w, h, d, x, topY, ang, col, side) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, -h / 2, 0); if (side) g.rotateZ(side); g.rotateX(ang); g.translate(x, topY, 0); return C(g, col); };
    const legW = female ? 0.13 : 0.15, hipW = female ? 0.36 : 0.4, shW = female ? 0.38 : 0.46;
    // 腿（皮膚）＋腳
    parts.push([P.paint, limb(legW, 0.84, legW + 0.02, 0.095, 0.86, swing, skin)]);
    parts.push([P.paint, limb(legW, 0.84, legW + 0.02, -0.095, 0.86, -swing, skin)]);
    parts.push([P.paint, C(boxAt(0.12, 0.05, 0.24, 0.095, 0.03, 0.05 + Math.sin(swing) * 0.4), skin)]);
    parts.push([P.paint, C(boxAt(0.12, 0.05, 0.24, -0.095, 0.03, 0.05 - Math.sin(swing) * 0.4), skin)]);
    // 軀幹（皮膚）
    parts.push([P.paint, C(boxAt(shW, 0.62, 0.22, 0, 1.16, 0), skin)]);
    if (female) {
        const sw = pick(SWIM);
        if (rnd() < 0.5) parts.push([P.paint, C(boxAt(shW + 0.02, 0.5, 0.235, 0, 1.08, 0), sw)]);           // 連身泳裝
        else {
            parts.push([P.paint, C(boxAt(shW + 0.02, 0.13, 0.235, 0, 1.3, 0), sw)]);                         // 兩件式：上衣
            parts.push([P.paint, C(boxAt(hipW, 0.15, 0.235, 0, 0.9, 0), sw)]);                                // 兩件式：泳褲
        }
        if (rnd() < 0.4) parts.push([P.paint, C(boxAt(hipW + 0.04, 0.42, 0.25, 0, 0.66, 0), pick([0xfde68a, 0xfbcfe8, 0xbfdbfe, 0xffffff]))]);   // 紗籠裙
        // 長髮（披在背後）
        parts.push([P.paint, C(boxAt(0.26, 0.42, 0.08, 0, 1.45, -0.11), hair)]);
    } else {
        parts.push([P.paint, C(boxAt(hipW + 0.02, 0.32, 0.24, 0, 0.82, 0), pick(SHORTS))]);                   // 海灘褲
        if (rnd() < 0.35) parts.push([P.paint, C(boxAt(shW + 0.02, 0.5, 0.235, 0, 1.2, 0), pick([0xffffff, 0xfacc15, 0x60a5fa, 0xf87171]))]);   // 背心（其餘打赤膊）
    }
    // 手臂
    const armUp = pose === 'wave' ? -2.6 : 0;
    parts.push([P.paint, limb(0.1, 0.6, 0.11, shW / 2 + 0.06, 1.44, armUp || -swing * 0.8, skin, pose === 'wave' ? 0.2 : 0)]);
    parts.push([P.paint, limb(0.1, 0.6, 0.11, -shW / 2 - 0.06, 1.44, swing * 0.8, skin)]);
    // 頭、頭髮
    parts.push([P.paint, C(sphAt(0.12, 0, 1.6, 0, 12, 10), skin)]);
    const hr = new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); hr.translate(0, 1.62, -0.01); parts.push([P.paint, C(hr, hair)]);
    if (rnd() < 0.5) parts.push([P.paint, C(boxAt(0.2, 0.04, 0.03, 0, 1.62, 0.115), 0x111111)]);          // 太陽眼鏡
    if (female && rnd() < 0.5) {                                                                             // 草帽
        parts.push([P.paint, C(cylAt(0.27, 0.27, 0.02, 0, 1.72, 0, 16), 0xe9cf8f)]);
        parts.push([P.paint, C(cylAt(0.12, 0.13, 0.1, 0, 1.77, 0, 14), 0xe9cf8f)]);
        parts.push([P.paint, C(cylAt(0.132, 0.132, 0.03, 0, 1.74, 0, 14), pick([0xe11d48, 0x0ea5e9, 0x111827]))]);
    }
    parts.forEach(([, g]) => {
        g.scale(s, s, s);
        if (pose === 'lie') { g.rotateX(-(Math.PI / 2 - 0.35)); g.rotateY(Math.PI); g.translate(0, 0.44, -0.75); }   // 仰躺在躺椅上，頭靠椅背
    });
    return parts;
}

// ============================================================
// 海灘設施
// ============================================================
// 條紋遮陽傘：傘面每一片顏色交錯
function umbrella(rnd, c1, c2) {
    const parts = [[P.white, cylAt(0.03, 0.03, 2.3, 0, 1.15, 0, 6)]];
    const g = new THREE.ConeGeometry(1.15, 0.42, 12, 1, true).toNonIndexed();
    g.translate(0, 2.25, 0);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), a = new THREE.Color(c1), b = new THREE.Color(c2);
    for (let k = 0; k < n; k += 3) { const c = (Math.floor(k / 3 / 2) % 2) ? a : b; for (let j = 0; j < 3; j++) c.toArray(col, (k + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push([P.paint, g]);
    return parts;
}
// 躺椅：白色骨架＋彩色坐墊＋斜靠背
function lounger(cushion) {
    const parts = [];
    [[-0.3, -0.75], [0.3, -0.75], [-0.3, 0.55], [0.3, 0.55]].forEach(([x, z]) => parts.push([P.white, boxAt(0.05, 0.3, 0.05, x, 0.15, z)]));
    parts.push([P.white, boxAt(0.66, 0.05, 1.4, 0, 0.32, -0.1)]);
    parts.push([P.paint, C(boxAt(0.6, 0.06, 1.3, 0, 0.37, -0.1), cushion)]);
    const back = new THREE.BoxGeometry(0.6, 0.07, 0.75); back.translate(0, 0, 0.37); back.rotateX(-0.75); back.translate(0, 0.37, 0.55);
    parts.push([P.paint, C(back, cushion)]);
    return parts;
}
// 海灘毛巾
function towel(c1, c2) {
    const parts = [];
    for (let k = 0; k < 5; k++) parts.push([P.paint, C(boxAt(0.9, 0.012, 0.36, 0, 0.006, -0.72 + k * 0.36), k % 2 ? c1 : c2)]);
    return parts;
}
// 衝浪板（插在沙裡）
function surfboard(color) {
    const g = new THREE.SphereGeometry(1, 16, 10); g.scale(0.28, 1.1, 0.05); g.translate(0, 0.95, 0); g.rotateX(0.12);
    const s = new THREE.BoxGeometry(0.05, 2.0, 0.055); s.translate(0, 0.95, 0.001); s.rotateX(0.12);
    return [[P.paint, C(g, color)], [P.white, s]];
}
// 救生員瞭望台
function lifeguardTower() {
    const parts = [];
    [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([x, z]) => parts.push([P.wood, boxAt(0.12, 2.2, 0.12, x, 1.1, z)]));
    parts.push([P.wood, boxAt(2.2, 0.1, 2.2, 0, 2.2, 0)]);
    parts.push([P.paint, C(boxAt(1.8, 1.4, 1.8, 0, 2.95, -0.1), 0xef4444)]);
    parts.push([P.paint, C(boxAt(1.85, 0.35, 1.85, 0, 2.75, -0.1), 0xffffff)]);
    const roof = new THREE.ConeGeometry(1.6, 0.6, 4); roof.rotateY(Math.PI / 4); roof.translate(0, 3.95, -0.1); parts.push([P.paint, C(roof, 0xffffff)]);
    parts.push([P.paint, C(boxAt(1.2, 0.6, 0.02, 0, 3.1, 0.81), 0x1e293b)]);       // 窗
    for (let k = 0; k < 7; k++) parts.push([P.wood, boxAt(0.6, 0.05, 0.12, 0, 0.3 * k + 0.15, 1.3 - k * 0.12)]);   // 梯子
    parts.push([P.white, cylAt(0.025, 0.025, 1.6, 0.95, 4.2, -0.9, 6)]);
    parts.push([P.paint, C(boxAt(0.02, 0.4, 0.6, 0.95, 4.75, -0.6), 0xfacc15)]);  // 旗子
    return parts;
}
// 排球網
function volleyballNet() {
    const parts = [];
    [-4.5, 4.5].forEach(z => parts.push([P.white, cylAt(0.05, 0.05, 2.5, 0, 1.25, z, 8)]));
    parts.push([P.white, boxAt(0.02, 0.06, 9, 0, 2.43, 0)]);
    parts.push([P.white, boxAt(0.02, 0.06, 9, 0, 1.6, 0)]);
    for (let z = -4.4; z <= 4.4; z += 0.25) parts.push([P.white, boxAt(0.01, 0.83, 0.012, 0, 2.01, z)]);
    for (let y = 1.66; y < 2.42; y += 0.25) parts.push([P.white, boxAt(0.01, 0.012, 9, 0, y, 0)]);
    // 場地邊線（藍色帶子）
    [[0, -4.5, 12, 0.06], [0, 4.5, 12, 0.06]].forEach(([x, z, w, d]) => parts.push([P.paint, C(boxAt(w, 0.01, d, x, 0.005, z), 0x2563eb)]));
    [[-6, 0], [6, 0]].forEach(([x]) => parts.push([P.paint, C(boxAt(0.06, 0.01, 9, x, 0.005, 0), 0x2563eb)]));
    return parts;
}
function beachBall(rnd) {
    const g = new THREE.SphereGeometry(0.2, 12, 8).toNonIndexed(), n = g.attributes.position.count, col = new Float32Array(n * 3);
    const cs = [0xef4444, 0xffffff, 0x2563eb, 0xfacc15, 0xffffff, 0x22c55e].map(c => new THREE.Color(c));
    for (let k = 0; k < n; k += 3) { const x = g.attributes.position.getX(k), z = g.attributes.position.getZ(k), c = cs[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 6) % 6]; for (let j = 0; j < 3; j++) c.toArray(col, (k + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(0, 0.2, 0);
    return [[P.paint, g]];
}
function cooler() { return [[P.paint, C(boxAt(0.55, 0.38, 0.38, 0, 0.19, 0), 0x2563eb)], [P.white, boxAt(0.57, 0.08, 0.4, 0, 0.42, 0)]]; }
function sandcastle() {
    const c = 0xd9bf85, parts = [[P.paint, C(boxAt(0.9, 0.3, 0.9, 0, 0.15, 0), c)]];
    [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].forEach(([x, z]) => { parts.push([P.paint, C(cylAt(0.13, 0.15, 0.5, x, 0.25, z, 10), c)]); parts.push([P.paint, C(new THREE.ConeGeometry(0.15, 0.2, 10).translate(x, 0.6, z), c)]); });
    parts.push([P.paint, C(cylAt(0.2, 0.25, 0.4, 0, 0.5, 0, 12), c)]);
    parts.push([P.white, cylAt(0.01, 0.01, 0.35, 0, 0.85, 0, 4)]);
    parts.push([P.paint, C(boxAt(0.01, 0.1, 0.16, 0, 0.97, 0.08), 0xef4444)]);
    return parts;
}
function tikiTorch() { return [[P.wood, cylAt(0.04, 0.05, 1.8, 0, 0.9, 0, 6)], [P.paint, C(cylAt(0.09, 0.06, 0.22, 0, 1.9, 0, 8), 0x3f2a14)], [P.glow, C(new THREE.ConeGeometry(0.07, 0.25, 8).translate(0, 2.12, 0), 0xffa31a)]]; }

// ============================================================
// 南：海灘酒吧（茅草屋頂、吧檯、高腳椅、霓虹招牌）
// ============================================================
function beachBar(rnd) {
    const X = 0, Z = -12, parts = [];
    parts.push([P.wood, boxAt(8, 0.2, 5, 0, 0.1, 0)]);                                           // 木地板
    [[-3.6, -2.2], [3.6, -2.2], [-3.6, 2.2], [3.6, 2.2]].forEach(([x, z]) => parts.push([P.wood, cylAt(0.13, 0.15, 3.2, x, 1.7, z, 8)]));
    const roof = new THREE.ConeGeometry(5.6, 2.0, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1, 1, 0.72); roof.translate(0, 4.2, 0);
    parts.push([P.paint, C(roof, 0xc9a25a)]);
    const fringe = new THREE.CylinderGeometry(4.2, 4.3, 0.35, 4, 1, true); fringe.rotateY(Math.PI / 4); fringe.scale(1, 1, 0.72); fringe.translate(0, 3.2, 0);
    parts.push([P.paint, C(fringe, 0xb88d47)]);
    // 吧檯（面向北邊的球場）
    parts.push([P.paint, C(boxAt(5.2, 1.1, 0.7, 0, 0.75, 1.3), 0x8b5a2b)]);
    parts.push([P.paint, C(boxAt(5.5, 0.08, 0.9, 0, 1.33, 1.35), 0xdeb887)]);
    for (let k = 0; k < 10; k++) parts.push([P.paint, C(boxAt(0.48, 1.0, 0.04, -2.3 + k * 0.51, 0.75, 1.66), k % 2 ? 0x9c6a3e : 0x7f522a)]);   // 竹片
    // 酒櫃與酒瓶
    parts.push([P.paint, C(boxAt(4.6, 1.8, 0.4, 0, 1.2, -1.9), 0x6b4423)]);
    [1.25, 1.85].forEach(y => { for (let k = 0; k < 14; k++) parts.push([P.paint, C(cylAt(0.05, 0.06, 0.32, -2 + k * 0.3, y, -1.65, 8), [0x16a34a, 0x92400e, 0xfacc15, 0x0ea5e9, 0xdc2626, 0xf8fafc][k % 6])]); });
    // 高腳椅
    for (let k = 0; k < 5; k++) {
        const x = -2 + k;
        parts.push([P.white, cylAt(0.03, 0.03, 0.8, x, 0.6, 2.2, 6)]);
        parts.push([P.paint, C(cylAt(0.2, 0.2, 0.08, x, 1.02, 2.2, 12), [0xef4444, 0x0ea5e9, 0xfacc15, 0x22c55e, 0xec4899][k])]);
    }
    // 雞尾酒杯（吧檯上）
    for (let k = 0; k < 4; k++) { parts.push([P.paint, C(cylAt(0.07, 0.03, 0.12, -1.6 + k * 1.1, 1.45, 1.35, 8), [0xf97316, 0x38bdf8, 0xec4899, 0xfacc15][k])]); parts.push([P.paint, C(sphAt(0.03, -1.55 + k * 1.1, 1.52, 1.35, 6, 4), 0x84cc16)]); }
    addParts(parts, X, Z, 0);
    // 霓虹招牌 BEACH BAR
    const signTex = canvasTex(512, 128, (g, w, h) => {
        g.fillStyle = '#3b2312'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#ffd166'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
        g.font = 'bold 78px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = '#ff4fd8'; g.shadowBlur = 18; g.fillStyle = '#ff7ae0'; g.fillText('BEACH BAR', w / 2, h / 2 + 4);
        g.shadowBlur = 0; g.fillStyle = '#ffe3fa'; g.fillText('BEACH BAR', w / 2, h / 2 + 4);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
    sign.position.set(X, 2.72, Z + 3.0); group.add(sign);                       // 掛在屋簷下、面向球場
    P.wood.push(boxAt(0.05, 0.5, 0.05, X - 1.6, 3.1, Z + 3.0), boxAt(0.05, 0.5, 0.05, X + 1.6, 3.1, Z + 3.0));
    claim(X, Z, 5.2);
    // 酒吧旁的火把
    [[-4.6, 2.4], [4.6, 2.4], [-4.6, -2.4], [4.6, -2.4]].forEach(([x, z]) => addParts(tikiTorch(), X + x, Z + z, 0));
    // 吧檯前的客人與調酒師
    for (let k = 0; k < 4; k++) addPerson(beachgoer(rnd, k % 2 === 0, 'stand'), X - 1.5 + k, Z + 2.65, Math.PI);
    addPerson(beachgoer(rnd, false, 'stand'), X - 0.4, Z + 0.5, 0);
    addPerson(beachgoer(rnd, true, 'wave'), X + 1.2, Z + 0.5, 0);
}

// ============================================================
// 遠景：度假飯店、山丘、小島、帆船、碼頭、燈塔、太陽、白雲
// ============================================================
function createResort(rnd) {
    const balcTex = canvasTex(64, 64, (g) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
        g.fillStyle = '#5aa9d6'; g.fillRect(10, 8, 44, 30);
        g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(12, 10, 10, 26);
        g.fillStyle = '#e5e7eb'; g.fillRect(0, 40, 64, 6);
        g.fillStyle = '#cbd5e1'; for (let x = 4; x < 64; x += 6) g.fillRect(x, 46, 2, 14);
    }, [1, 1]);
    const geos = [];
    [[-34, -45, 26, 14, 10], [0, -52, 30, 22, 12], [34, -46, 24, 16, 10], [-62, -70, 20, 30, 12], [60, -72, 22, 26, 12]].forEach(([x, z, w, h, d]) => {
        const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
        for (let f = 0; f < 6; f++) { const su = (f < 2 ? d : w) / 3.4, sv = (f === 2 || f === 3) ? 0.001 : h / 3.2; for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); } }
        g.translate(x, h / 2, z); geos.push(g);
        P.paint.push(C(boxAt(w + 0.6, 0.6, d + 0.6, x, h + 0.3, z), 0xf59e0b));      // 屋頂飾帶
    });
    const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(geos), new THREE.MeshStandardMaterial({ map: balcTex, roughness: 0.6 }));
    geos.forEach(g => g.dispose()); m.castShadow = true; group.add(m);
    // 山丘（南、東）
    const hills = [];
    for (let k = 0; k < 9; k++) {
        const a = Math.PI + (k - 4) * 0.28, r = 120 + rnd() * 40, s = 30 + rnd() * 30;
        const g = new THREE.SphereGeometry(s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.6, 0.5 + rnd() * 0.3, 1);
        g.translate(Math.sin(a) * r, -2, Math.cos(a) * r); hills.push(C(g, [0x4d7c3a, 0x5b8c45, 0x3f6b31][k % 3]));
    }
    for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.3, r = 110 + rnd() * 30, s = 25 + rnd() * 20;
        const g = new THREE.SphereGeometry(s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.4, 0.45, 1);
        g.translate(Math.sin(a) * r, -2, Math.cos(a) * r); hills.push(C(g, [0xc9b27a, 0x6b8f4a, 0x587a3c][k % 3]));
    }
    const hm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(hills), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    hills.forEach(g => g.dispose()); group.add(hm);
}
function createSeaside(rnd) {
    // 小島（北方海平線）
    const isl = [];
    [[-60, 170, 26], [-25, 190, 16], [70, 160, 20]].forEach(([x, z, s]) => {
        const g = new THREE.SphereGeometry(s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.8, 0.5, 1); g.translate(x, -1, z); isl.push(C(g, 0x3f7d3a));
        const b = new THREE.CylinderGeometry(s * 1.9, s * 2.0, 1, 24); b.scale(1, 1, 0.56); b.translate(x, -0.3, z); isl.push(C(b, 0xe8d39f));
    });
    const im = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(isl), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    isl.forEach(g => g.dispose()); group.add(im);
    // 帆船
    const sailMat = [];
    for (let k = 0; k < 7; k++) {
        const x = -80 + k * 26 + rnd() * 10, z = 45 + rnd() * 90, s = 1 + rnd() * 0.8, rot = rnd() * Math.PI;
        const hull = new THREE.BoxGeometry(1.4 * s, 0.6 * s, 5 * s); hull.translate(0, 0.2 * s, 0);
        const bow = new THREE.ConeGeometry(0.7 * s, 1.6 * s, 4); bow.rotateX(Math.PI / 2); bow.rotateZ(Math.PI / 4); bow.scale(1, 0.45, 1); bow.translate(0, 0.2 * s, 3.3 * s);
        const parts = [[P.paint, C(hull, [0xffffff, 0x1e3a8a, 0xb91c1c][k % 3])], [P.paint, C(bow, [0xffffff, 0x1e3a8a, 0xb91c1c][k % 3])], [P.white, cylAt(0.06 * s, 0.06 * s, 6 * s, 0, 3.3 * s, 0.3 * s, 6)]];
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 5.4 * s); sh.lineTo(2.6 * s, 0.2); sh.lineTo(0, 0);
        const sail = new THREE.ShapeGeometry(sh); sail.rotateY(Math.PI / 2); sail.translate(0, 0.7 * s, 0.2 * s); sailMat.push(C(sail, [0xffffff, 0xfef3c7, 0xfecaca, 0xbfdbfe][k % 4]));
        const sh2 = new THREE.Shape(); sh2.moveTo(0, 0); sh2.lineTo(0, 4.2 * s); sh2.lineTo(-1.8 * s, 0.2); sh2.lineTo(0, 0);
        const jib = new THREE.ShapeGeometry(sh2); jib.rotateY(Math.PI / 2); jib.translate(0, 0.7 * s, 0.6 * s); sailMat.push(C(jib, 0xffffff));
        parts.forEach(([l, g]) => { g.rotateY(rot); g.translate(x, -0.05, z); l.push(g); });
        sailMat.slice(-2).forEach(g => { g.rotateY(rot); g.translate(x, -0.05, z); });
    }
    const sm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(sailMat), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
    sailMat.forEach(g => g.dispose()); sm.castShadow = true; group.add(sm);
    // 浮球繩（游泳區）
    for (let k = 0; k < 28; k++) P.paint.push(C(sphAt(0.18, -14 + k, 0.02, SEA_Z + 12, 8, 6), k % 2 ? 0xf97316 : 0xffffff));
    // 木棧碼頭（北偏西，伸進海裡）
    for (let k = 0; k < 16; k++) {
        const z = SEA_Z - 4 + k * 2;
        P.wood.push(boxAt(2.4, 0.12, 1.9, 13, 0.55, z));
        [-1.1, 1.1].forEach(x => P.wood.push(cylAt(0.1, 0.1, 1.4, 13 + x, 0, z, 6)));
    }
    // 救生員瞭望台與停在岸邊的小艇
    addParts(lifeguardTower(), -7, SEA_Z - 4.5, Math.PI); claim(-7, SEA_Z - 4.5, 1.6);
    addParts([[P.paint, C(boxAt(1.1, 0.4, 3, 0, 0.2, 0), 0xfacc15)], [P.paint, C(new THREE.ConeGeometry(0.55, 1, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.55, 1).translate(0, 0.2, 2), 0xfacc15)]], 4.5, SEA_Z + 2.8, 0.4);
    // 燈塔（東邊遠方岬角）
    const lh = [];
    for (let k = 0; k < 6; k++) lh.push(C(cylAt(2.2 - k * 0.22, 2.4 - k * 0.22, 4, -95, 2 + k * 4 + 14, 45, 16), k % 2 ? 0xffffff : 0xdc2626));
    lh.push(C(cylAt(1.4, 1.4, 2.4, -95, 39.2, 45, 16), 0xfef3c7));
    lh.push(C(new THREE.ConeGeometry(1.8, 2, 16).translate(-95, 41.4, 45), 0x1f2937));
    const cape = new THREE.SphereGeometry(22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); cape.scale(1.3, 0.75, 1); cape.translate(-95, -1, 45); lh.push(C(cape, 0x6b7f4f));
    const lm = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(lh), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    lh.forEach(g => g.dispose()); group.add(lm);
}
function createSky(rnd) {
    // 太陽：亮黃色圓盤＋光暈（不受霧影響）
    const dir = new THREE.Vector3(0.45, 0.42, 0.79).normalize().multiplyScalar(330);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(13, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff7c2, fog: false, toneMapped: false }));
    sun.position.copy(dir); group.add(sun);
    const glowTex = canvasTex(256, 256, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.2, 'rgba(255,236,160,.75)'); gr.addColorStop(0.5, 'rgba(255,220,120,.22)'); gr.addColorStop(1, 'rgba(255,210,100,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, fog: false, depthWrite: false, transparent: true, toneMapped: false }));
    glow.scale.set(130, 130, 1); glow.position.copy(dir); group.add(glow);
    // 白雲（稀疏、晴朗）
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 0.6, fog: false });
    const parts = [];
    for (let i = 0; i < 8; i++) {
        const a = rnd() * Math.PI * 2, r = 150 + rnd() * 90, y = 55 + rnd() * 40, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
        for (let k = 0; k < 4; k++) { const g = new THREE.SphereGeometry(6 + rnd() * 8, 10, 8); g.scale(1.7, 0.5, 1); g.translate(cx + (rnd() - 0.5) * 22, y + (rnd() - 0.5) * 3, cz + (rnd() - 0.5) * 12); parts.push(g); }
    }
    group.add(new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(parts), cloudMat));
    parts.forEach(g => g.dispose());
    // 海鷗（遠處的 V 字）
    for (let k = 0; k < 6; k++) {
        const x = -20 + rnd() * 40, y = 12 + rnd() * 8, z = 20 + rnd() * 30, s = 0.6 + rnd() * 0.3;
        [-1, 1].forEach(sd => { const g = new THREE.BoxGeometry(0.9 * s, 0.04, 0.18 * s); g.translate(sd * 0.42 * s, 0, 0); g.rotateZ(sd * 0.35); g.translate(x, y, z); P.white.push(g); });
    }
}

// ============================================================
// 沙灘上的人與物：西側躺椅區、東側排球場、四處散布的椰子樹
// ============================================================
function createBeachLife(rnd) {
    const pick = a => a[Math.floor(rnd() * a.length)];
    const UMB = [[0xef4444, 0xffffff], [0x2563eb, 0xffffff], [0xfacc15, 0xf97316], [0x10b981, 0xfef3c7], [0xec4899, 0xffffff], [0x0ea5e9, 0xfacc15]];
    const CUSH = [0x0ea5e9, 0xf97316, 0xfacc15, 0x22c55e, 0xec4899, 0xffffff, 0x1d4ed8];
    // 西側（世界 +x）：三排躺椅＋遮陽傘，部分躺著做日光浴的遊客
    for (let row = 0; row < 3; row++) for (let k = 0; k < 6; k++) {
        const x = 7 + row * 3.2, z = -7 + k * 2.9 + (row % 2) * 1.2;
        if (z > SEA_Z - 3) continue;
        const rot = Math.PI / 2 + 0.15;     // 面向海（北）偏一點
        claim(x, z, 1.3);
        if (k % 2 === 0) { const u = pick(UMB); addParts(umbrella(rnd, u[0], u[1]), x + 0.5, z + 0.9, 0); }
        addParts(lounger(pick(CUSH)), x, z, Math.PI);
        if (rnd() < 0.5) addPerson(beachgoer(rnd, rnd() < 0.55, 'lie'), x, z, Math.PI);
        if (rnd() < 0.25) addParts(cooler(), x + 0.6, z - 0.9, 0);
        void rot;
    }
    // 西側：躺在毛巾上的人、沙堡、海灘球
    for (let i = 0; i < 4; i++) { const p = place(() => [6 + rnd() * 12, 8 + rnd() * 6], 1, 1); if (p) { const t = [pick(CUSH), 0xffffff]; addParts(towel(t[0], t[1]), p[0], p[1], rnd() * Math.PI); } }
    { const p = place(() => [-3 + rnd() * 6, SEA_Z - 3 - rnd() * 2], 0.7, 1); if (p) addParts(sandcastle(), p[0], p[1], rnd()); }
    // 東側（世界 -x）：沙灘排球場與球員
    addParts(volleyballNet(), -13, 2, 0); claim(-13, 2, 6.5);
    [[-15.5, 0.5, false], [-16, 3.8, true], [-10.5, 0.2, false], [-10, 3.5, true]].forEach(([x, z, f]) => addPerson(beachgoer(rnd, f, 'wave'), x, z, x < -13 ? -Math.PI / 2 : Math.PI / 2));
    addParts(beachBall(rnd), -13, 2.6, 0, 2.9);
    // 東側：衝浪板（插在沙裡）
    for (let k = 0; k < 5; k++) addParts(surfboard(pick([0xf97316, 0x0ea5e9, 0xfacc15, 0xec4899, 0x10b981, 0xffffff])), -7.2 - k * 0.7, -6 - (k % 2) * 0.3, Math.PI / 2 + 0.1 * k);
    claim(-8.6, -6, 2);
    // 四處走動、聊天的遊客
    for (let i = 0; i < 16; i++) {
        const p = place(() => { const a = rnd() * Math.PI * 2, r = 6 + rnd() * 12; return [Math.sin(a) * r, Math.min(SEA_Z + 1.2, Math.cos(a) * r * 1.2)]; }, 0.45, 1.2);
        if (p) addPerson(beachgoer(rnd, i % 2 === 0, rnd() < 0.55 ? 'walk' : (rnd() < 0.3 ? 'wave' : 'stand')), p[0], p[1], rnd() * Math.PI * 2);
    }
    // 在淺水區玩水的人
    for (let i = 0; i < 5; i++) addPerson(beachgoer(rnd, i % 2 === 1, 'wave'), -10 + i * 4.5 + rnd(), SEA_Z + 2.2 + rnd() * 2, Math.PI + (rnd() - 0.5), -0.55);
    // 椰子樹：酒吧旁、躺椅區後方、東側樹林
    const spots = [[-6, -9], [6, -9], [-8.5, -13], [8, -14], [18, -2], [19, 6], [17, -9], [-19, -3], [-21, 5], [-18, 10], [-23, -10], [-26, 1], [-28, 9], [-24, 14], [22, 12], [-4, -18], [5, -20], [12, -16], [-14, -15], [26, -6]];
    spots.forEach(([x, z]) => { if (isFree(x, z, 0.6, 0.2)) { claim(x, z, 0.6); addParts(palm(rnd, 5 + rnd() * 3), x, z, rnd() * Math.PI * 2); } });
    for (let i = 0; i < 18; i++) { const p = place(() => { const a = rnd() * Math.PI * 2, r = 30 + rnd() * 45; return [Math.sin(a) * r, Math.min(SEA_Z - 4, Math.cos(a) * r)]; }, 0.8, 1); if (p) addParts(palm(rnd, 6 + rnd() * 4), p[0], p[1], rnd() * Math.PI * 2); }
}

function createBeach() {
    const rnd = mulberry32(20261207);
    resetParts();
    createGround(rnd);
    beachBar(rnd);
    createBeachLife(rnd);
    createResort(rnd);
    createSeaside(rnd);
    createSky(rnd);
    U.merge(group, P.paint, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }));
    U.merge(group, P.wood, new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.85 }));
    U.merge(group, P.white, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
    U.merge(group, P.glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { castShadow: false });
}

DroneScenes.registerOutdoor({
    id: 'beach',
    name: L('海灘度假（白天）'),
    environment: {
        background: 0xbfe6fb,
        fog: { color: 0xd6eef9, near: 60, far: 320 },
        sky: { top: 0x1677d6, mid: 0x6cc0f2, horizon: 0xe6f6ff },
        hemi: { sky: 0xe3f4ff, ground: 0xe8d6a8, intensity: 0.9 },
        ambient: 0.26,
        sun: { color: 0xfff1d6, intensity: 1.5 }
    },
    build(ctx) {
        group = ctx.group;
        createBeach();
        group = null;
    }
});
})();
