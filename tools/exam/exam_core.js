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
    EX.TAKEOFF_ALT = 1.5;     // 一鍵起飛高度（練習模式）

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
            label: '未達 2 公斤（小型四軸）', r: 0.20, foot: 0.10, gear: 0.05,
            tilt: 30, climb: 2.0, yaw: 110, yawRamp: 5.5, tau: 0.11, lin: 0.08, quad: 0.012, vmax: 5,
            spec: {
                type: '無人多旋翼機（四軸 X 型）', model: 'EX-250 練習機', mtow: '0.9 公斤', payload: '無（0 公斤）', cg: '機身幾何中心',
                prop: '7 吋（螺距 3.5 吋）', wheelbase: '30 公分', power: '無刷馬達 1504／2600KV ×4', battery: '3S 11.1V 2250mAh 鋰聚合物電池',
                radio: '2.4 GHz', endurance: '約 25 分鐘'
            }
        },
        big: {
            label: '2 公斤以上（級別 I 考試機）', r: 0.80, foot: 0.32, gear: 0.34,
            tilt: 25, climb: 2.5, yaw: 70, yawRamp: 3.0, tau: 0.22, lin: 0.06, quad: 0.012, vmax: 6,
            spec: {
                type: '無人多旋翼機（四軸 X 型）', model: 'EX-1000 考試機', mtow: '6.5 公斤', payload: '1 公斤', cg: '機身中心（電池置中）',
                prop: '22 吋（螺距 7.4 吋）', wheelbase: '100 公分', power: '無刷馬達 5010／340KV ×4', battery: '6S 22.2V 16000mAh 鋰聚合物電池',
                radio: '2.4 GHz', endurance: '約 20 分鐘'
            }
        }
    };
    EX.CRAFTS = CRAFTS;
    EX.craftKey = 'mini';
    EX.craft = () => CRAFTS[EX.craftKey];

    // ---------------- 場地（附錄 6 場地規範） ----------------
    const FIELDS = {
        // 基本級未達 2 公斤：15 m × 15 m（圖 9）
        small: {
            w: 15, top: 8.5, bottom: -6.5, surface: 0x7aa95a, line: 0xffffff,
            pilot: -3.55, helper: -4.15, judge: -4.75, net: -2.95,
            cones: { P1: [-6, 0], P2: [-6, 5], P3: [6, 5], P4: [6, 0] }, coneColor: 0xfacc15, coneH: 0.28,
            rectBands: [[[-7, -1], [7, 6]], [[-5, 1], [5, 4]]]
        },
        // 基本級、高級（未達 25 公斤）：30 m × 23 m，另有 80 m × 20 m 操作空域（圖 10、11）
        large: {
            w: 30, top: 13.7, bottom: -9.3, surface: 0x8d939b, line: 0xffffff,
            pilot: -7.3, helper: -7.9, judge: -8.5, net: -6.7,
            cones: { P1: [-6, 12], P2: [-12, 6], P3: [-6, 0], P4: [0, 6], P5: [6, 12], P6: [12, 6], P7: [6, 0] },
            coneColor: 0xef4444, coneH: 0.32, A: [-12.6, 12.4], B: [12.6, 12.4],
            airspace: { x0: -40, x1: 40, y0: -6.3, y1: 13.7 }
        }
    };
    EX.FIELDS = FIELDS;
    EX.fieldKey = 'small';
    EX.field = () => FIELDS[EX.fieldKey];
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
    function noiseTex(base, spread, rep) {
        const key = base + ':' + spread;
        if (groundTex[key]) return groundTex[key];
        const t = canvasTex(256, 256, (g, w, h) => {
            const r = (base >> 16) & 255, gg = (base >> 8) & 255, b = base & 255;
            const img = g.createImageData(w, h);
            for (let i = 0; i < w * h; i++) {
                const n = (Math.random() - 0.5) * spread;
                img.data[i * 4] = r + n; img.data[i * 4 + 1] = gg + n; img.data[i * 4 + 2] = b + n * 0.6; img.data[i * 4 + 3] = 255;
            }
            g.putImageData(img, 0, 0);
        });
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rep, rep);
        groundTex[key] = t;
        return t;
    }
    function lineMat(color, opacity) {
        return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity: opacity || 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    }
    // 地面直線（紙面座標，寬 w 公尺）
    function segLine(g, x0, y0, x1, y1, w, mat, lift) {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
        m.position.set((x0 + x1) / 2, lift || 0.012, -(y0 + y1) / 2);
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
        m.position.set(cx, lift || 0.012, -cy);
        g.add(m);
        return m;
    }
    function discMesh(g, cx, cy, r, color, lift) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), lineMat(color, 1));
        m.rotation.x = -Math.PI / 2;
        m.position.set(cx, lift || 0.011, -cy);
        g.add(m);
        return m;
    }
    function groundText(g, text, cx, cy, size, color, lift, rot) {
        const t = canvasTex(256, 256, (c, w, h) => {
            c.clearRect(0, 0, w, h);
            c.fillStyle = color; c.font = 'bold 170px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(text, w / 2, h / 2 + 8);
        });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        if (rot) m.rotation.z = rot;
        m.position.set(cx, lift || 0.02, -cy);
        g.add(m);
    }
    function labelSprite(text, color, scale) {
        const t = canvasTex(256, 128, (c, w, h) => {
            c.fillStyle = 'rgba(2,6,23,.72)';
            c.beginPath(); c.roundRect ? c.roundRect(8, 16, w - 16, h - 32, 26) : c.rect(8, 16, w - 16, h - 32); c.fill();
            c.fillStyle = color; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(text, w / 2, h / 2 + 3);
        });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
        s.scale.set(scale * 2, scale, 1);
        s.renderOrder = 5;
        return s;
    }
    function cone(g, x, y, color, h, label) {
        const grp = new THREE.Group();
        const m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.42, h, 20), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
        m.position.y = h / 2;
        m.castShadow = true;
        grp.add(m);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.24, h * 0.3, h * 0.16, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
        band.position.y = h * 0.55;
        grp.add(band);
        const base = new THREE.Mesh(new THREE.BoxGeometry(h * 1.0, 0.03, h * 1.0), new THREE.MeshStandardMaterial({ color: 0x1f2937 }));
        base.position.y = 0.015;
        grp.add(base);
        if (label) { const s = labelSprite(label, '#fde68a', 0.42); s.position.y = h + 0.45; grp.add(s); }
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
    function setupDaylight() {
        const rm = [];
        scene.traverse(o => { if (o.isLight) rm.push(o); });
        rm.forEach(o => { if (o.parent && o.parent !== drone.mesh && !isInDrone(o)) o.parent.remove(o); });
        scene.background = new THREE.Color(0xa7cdee);
        scene.fog = new THREE.Fog(0xa7cdee, 140, 520);
        const hemi = new THREE.HemisphereLight(0xdbeafe, 0x55703a, 0.95);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight(0xfff7e6, 1.15);
        sun.position.set(-30, 60, 25);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const sc = sun.shadow.camera;
        sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 160;
        sun.target.position.set(0, 0, -4);
        scene.add(sun); scene.add(sun.target);
        EX.lights = { hemi, sun };
        if (renderer) { renderer.toneMappingExposure = 1.0; }
        camera.far = 700; camera.near = 0.05; camera.updateProjectionMatrix();
    }
    function isInDrone(o) { let p = o; while (p) { if (p === drone.mesh) return true; p = p.parent; } return false; }

    function buildField() {
        if (fieldGroup) { scene.remove(fieldGroup); fieldGroup = null; }
        const F = EX.field(), g = new THREE.Group();
        fieldGroup = g;
        coneList = [];
        // 草地
        const grass = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color: 0xffffff, map: noiseTex(0x5f8f3e, 26, 90), roughness: 1 }));
        grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; grass.receiveShadow = true;
        g.add(grass);
        // 測驗場地鋪面
        const cy = (F.top + F.bottom) / 2, hgt = F.top - F.bottom;
        const surf = new THREE.Mesh(new THREE.PlaneGeometry(F.w, hgt), new THREE.MeshStandardMaterial({
            color: 0xffffff, map: noiseTex(F.surface, EX.fieldKey === 'large' ? 18 : 22, 6), roughness: 0.95
        }));
        surf.rotation.x = -Math.PI / 2; surf.position.set(0, 0.002, -cy); surf.receiveShadow = true;
        g.add(surf);
        const W = lineMat(0xffffff, 0.95), Y = lineMat(0xfacc15, 0.95), R = lineMat(0xdc2626, 0.92), O = lineMat(0xf59e0b, 0.95);
        rectLine(g, -F.w / 2, F.bottom, F.w / 2, F.top, 0.12, W);
        if (EX.fieldKey === 'small') {
            segLine(g, 0, F.bottom, 0, F.top, 0.08, W);               // 中線
            segLine(g, -F.w / 2, 0, F.w / 2, 0, 0.08, W);             // 起降點橫線
            F.rectBands.forEach(([[x0, y0], [x1, y1]]) => rectLine(g, x0, y0, x1, y1, 0.08, Y));
        } else {
            for (let y = F.bottom; y < F.top; y += 1.6) segLine(g, 0, y, 0, Math.min(F.top, y + 0.9), 0.08, W);   // 中線（虛線）
            segLine(g, -F.w / 2, 2, F.w / 2, 2, 0.1, W); segLine(g, -F.w / 2, -2, F.w / 2, -2, 0.1, W);        // 跑道標線
            // 8 字航線標示範圍（內圈半徑 4、外圈半徑 8；8 字航線半徑 6）
            circleLine(g, -6, 6, 4, 0.1, R); circleLine(g, 6, 6, 4, 0.1, R);
            circleLine(g, -6, 6, 8, 0.1, R, 0.012, -Math.PI * 0.06, Math.PI * 1.75);
            circleLine(g, 6, 6, 8, 0.1, R, 0.012, Math.PI * 1.31, Math.PI * 1.75);
            circleLine(g, -6, 6, 6, 0.05, lineMat(0xffffff, 0.35)); circleLine(g, 6, 6, 6, 0.05, lineMat(0xffffff, 0.35));
            // 矩形航線標示範圍（12 m × 12 m，±2 m）
            rectLine(g, -8, -2, 8, 14, 0.1, O); rectLine(g, -4, 2, 4, 10, 0.1, O);
            // 興趣點 A、B
            discMesh(g, F.A[0], F.A[1], 1.0, 0xb91c1c, 0.013); groundText(g, 'A', F.A[0], F.A[1], 1.6, '#ffffff', 0.02, Math.PI);
            discMesh(g, F.B[0], F.B[1], 1.0, 0xb91c1c, 0.013); groundText(g, 'B', F.B[0], F.B[1], 1.6, '#ffffff', 0.02, Math.PI);
            // 操作空域邊界（80 m × 20 m）旗桿
            const A = F.airspace;
            [[A.x0, A.y0], [A.x1, A.y0], [A.x0, A.y1], [A.x1, A.y1], [0, A.y1]].forEach(([x, y]) => {
                const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 8), new THREE.MeshStandardMaterial({ color: 0xe5e7eb }));
                pole.position.set(x, 2, -y); g.add(pole);
                const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide }));
                flag.position.set(x + 0.45, 3.65, -y); g.add(flag);
            });
            segLine(g, A.x0, A.y0, A.x1, A.y0, 0.06, lineMat(0x38bdf8, 0.5), 0.004);
            segLine(g, A.x0, A.y1, A.x1, A.y1, 0.06, lineMat(0x38bdf8, 0.5), 0.004);
            segLine(g, A.x0, A.y0, A.x0, A.y1, 0.06, lineMat(0x38bdf8, 0.5), 0.004);
            segLine(g, A.x1, A.y0, A.x1, A.y1, 0.06, lineMat(0x38bdf8, 0.5), 0.004);
        }
        // 起降點 H（直徑 2 公尺）
        discMesh(g, 0, 0, 1.0, 0xb91c1c, 0.014);
        circleLine(g, 0, 0, 0.96, 0.06, lineMat(0xffffff, 1), 0.016);
        groundText(g, 'H', 0, 0, 1.5, '#ffffff', 0.02, Math.PI);
        // 角錐
        Object.entries(F.cones).forEach(([k, [x, y]]) => coneList.push({ key: k, x, y, obj: cone(g, x, y, F.coneColor, F.coneH, k) }));
        // 應考人 P、助手 h、監評人員
        const box = (y, w, d, text, color) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat(color, 0.95));
            m.rotation.x = -Math.PI / 2; m.position.set(0, 0.013, -y); g.add(m);
            groundText(g, text, 0, y, Math.min(0.55, d), '#ffffff', 0.02, Math.PI);
        };
        box(F.pilot, 1, 0.6, 'P', 0x1d4ed8);
        box(F.helper, 1, 0.6, 'h', 0x1e40af);
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 0.6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
        table.position.set(0, 0.375, -(F.judge - 0.35)); table.castShadow = true; g.add(table);
        person(g, -0.7, F.judge - 0.9, 0x334155, 180); person(g, 0.7, F.judge - 0.9, 0x334155, 180);
        person(g, 0.5, F.helper, 0x0f766e, 180);
        pilotModel = person(g, 0, F.pilot, 0x0e7490, 180);
        // 應考人前方防護網
        const netTex = canvasTex(128, 128, (c, w, h) => {
            c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(30,41,59,.42)'; c.lineWidth = 1.2;
            for (let i = 0; i <= w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
        });
        netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(12, 7);
        const net = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.4), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
        net.position.set(0, 1.2, -F.net); g.add(net);
        [-2.5, 2.5].forEach(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), new THREE.MeshStandardMaterial({ color: 0x475569 })); p.position.set(x, 1.25, -F.net); g.add(p); });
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
        // 遠方樹木
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f2a }), leafMat = new THREE.MeshStandardMaterial({ color: 0x2f5d2a });
        for (let i = 0; i < 70; i++) {
            const a = Math.random() * Math.PI * 2, d = 75 + Math.random() * 120, s = 0.7 + Math.random() * 1.1;
            const t = new THREE.Group();
            const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 3 * s, 6), trunkMat); tr.position.y = 1.5 * s; t.add(tr);
            const lf = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 6 * s, 8), leafMat); lf.position.y = 5.5 * s; t.add(lf);
            t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 5);
            g.add(t);
        }
        g.traverse(o => { if (o.isMesh && !o.material.transparent) o.receiveShadow = true; });
        scene.add(g);
        guideGroup = new THREE.Group();
        scene.add(guideGroup);
        EX.guideGroup = guideGroup;
    }
    EX.buildField = buildField;
    EX.setPilotVisible = (v) => { if (pilotModel) pilotModel.visible = v; };

    // ---------------- 考試機外型 ----------------
    function buildCraftModel() {
        const C = EX.craft(), big = EX.craftKey === 'big';
        const old = drone.mesh;
        if (old) scene.remove(old);
        const root = new THREE.Group();
        const inner = new THREE.Group();
        const s = big ? 1 : 0.32;                       // 外型比例：大機軸距 100 公分、小機 30 公分
        const arm = 0.5 * s * (big ? 1 : 1.0);
        const bodyMat = new THREE.MeshStandardMaterial({ color: big ? 0x1f2937 : 0x374151, roughness: 0.45, metalness: 0.3 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s * (big ? 1 : 1.5), 0.12 * s * (big ? 1 : 1.6), 0.42 * s * (big ? 1 : 1.5)), bodyMat);
        body.castShadow = true; inner.add(body);
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s * (big ? 1 : 1.4), 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: big ? 0xe5e7eb : 0xf97316, roughness: 0.35 }));
        shell.scale.set(1, 0.55, 1.25); shell.position.y = 0.05 * s; shell.castShadow = true; inner.add(shell);
        // 機頭方向標示（前方亮橘色燈條）
        const nose = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s * 1.6, 0.04 * s * 1.6, 0.04 * s * 1.6), new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 0.7 }));
        nose.position.set(0, 0.02 * s, 0.24 * s * (big ? 1 : 1.5)); inner.add(nose);
        const rotors = [];
        const armMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.4 });
        // 順序：右前、左前、右後、左後（對應原本物理的旋轉方向）；機頭為 +Z
        const corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
        corners.forEach(([sx, sz], i) => {
            const ang = Math.atan2(sx, sz);
            const a = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * s * 1.5, 0.022 * s * 1.5, arm, 8), armMat);
            a.rotation.z = Math.PI / 2; a.rotation.y = ang - Math.PI / 2;   // 機臂由機身中心指向馬達
            a.position.set(Math.sin(ang) * arm / 2, 0, Math.cos(ang) * arm / 2);
            a.castShadow = true; inner.add(a);
            const mx = Math.sin(ang) * arm, mz = Math.cos(ang) * arm;
            const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s * 1.4, 0.045 * s * 1.4, 0.07 * s * 1.6, 14), new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.3 }));
            motor.position.set(mx, 0.03 * s, mz); motor.castShadow = true; inner.add(motor);
            const rg = new THREE.Group();
            rg.position.set(mx, 0.08 * s * 1.3, mz);
            const front = sz > 0;
            const pr = big ? 0.28 : 0.095;
            const blade = new THREE.Mesh(new THREE.BoxGeometry(pr * 2, 0.006, pr * 0.16), new THREE.MeshStandardMaterial({ color: front ? 0xf97316 : 0x111827, roughness: 0.5 }));
            blade.castShadow = true; rg.add(blade);
            const disc = new THREE.Mesh(new THREE.CircleGeometry(pr, 28), new THREE.MeshBasicMaterial({ color: front ? 0xfb923c : 0x334155, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
            disc.rotation.x = -Math.PI / 2; rg.add(disc);
            inner.add(rg);
            rotors.push(rg);
            // 航行燈：左紅右綠、機尾白（高級第一組燈號識別使用，白天也看得到小燈點）
            const navColor = front ? (sx > 0 ? 0xff2020 : 0x20ff40) : 0xffffff;
            const nav = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.035 : 0.018, 8, 8), new THREE.MeshBasicMaterial({ color: navColor }));
            nav.position.set(mx, -0.02 * s, mz); inner.add(nav);
        });
        // 起落架
        const gearMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
        const gh = C.gear, gw = C.foot;
        [-1, 1].forEach(side => {
            const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * (big ? 1.4 : 0.8), 0.014 * (big ? 1.4 : 0.8), gw * 2.1, 8), gearMat);
            skid.rotation.x = Math.PI / 2; skid.position.set(side * gw, -gh, 0); inner.add(skid);
            [-1, 1].forEach(fz => {
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * (big ? 1.4 : 0.8), 0.012 * (big ? 1.4 : 0.8), gh, 6), gearMat);
                leg.position.set(side * gw * 0.85, -gh / 2, fz * gw * 0.55); leg.rotation.z = side * 0.15; inner.add(leg);
            });
        });
        if (big) {   // 電池與 GNSS 天線
            const bat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.3), new THREE.MeshStandardMaterial({ color: 0x1e40af }));
            bat.position.set(0, 0.13, -0.02); inner.add(bat);
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), armMat); mast.position.set(0, 0.25, -0.12); inner.add(mast);
            const gnss = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0xe5e7eb })); gnss.position.set(0, 0.36, -0.12); inner.add(gnss);
        }
        inner.position.y = gh - 0.10;   // 物理高度 0.10 時起落架剛好著地
        inner.traverse(o => { if (o.isMesh) o.castShadow = true; });
        root.add(inner);
        root.position.copy(drone.position);
        scene.add(root);
        drone.mesh = root;
        drone.rotors = rotors;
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
    const wind = { level: 'light', from: 1, ang: 0, speed: 0, gust: 0, gustT: 0, t: 0, vec: new THREE.Vector3() };
    EX.wind = wind;
    EX.setWind = function (level) {
        wind.level = level;
        wind.from = Math.random() < 0.5 ? 1 : -1;              // 風從 +X（右方）或 -X（左方）吹來，大致沿跑道方向
        wind.ang = (Math.random() - 0.5) * 0.6;
        wind.gust = 0; wind.gustT = 2 + Math.random() * 6;
    };
    EX.windFromText = () => wind.from > 0 ? '右方（東）' : '左方（西）';
    function updateWind(dt) {
        const base = WIND[wind.level].v;
        wind.t += dt;
        wind.gustT -= dt;
        if (wind.gustT <= 0) {   // 陣風：每隔數秒一次，持續 1～3 秒
            wind.gust = base > 0 ? (wind.level === 'strong' ? 2.5 : base * 0.45) * (0.6 + Math.random() * 0.8) : 0;
            wind.gustT = 4 + Math.random() * 8;
            wind.gustDur = 1 + Math.random() * 2;
        }
        if (wind.gustDur > 0) wind.gustDur -= dt; else wind.gust *= Math.exp(-dt * 1.5);
        const sp = base > 0 ? Math.max(0, base * (1 + 0.12 * Math.sin(wind.t * 0.7) + 0.08 * Math.sin(wind.t * 1.9 + 1)) + wind.gust) : 0;
        wind.speed = sp;
        const a = (wind.from > 0 ? Math.PI : 0) + wind.ang + 0.15 * Math.sin(wind.t * 0.23);   // 風「吹向」的方向
        wind.vec.set(Math.cos(a) * sp, 0, Math.sin(a) * sp);
        if (windsock) {
            const sock = windsock.userData.sock;
            sock.rotation.y = -Math.atan2(wind.vec.z, wind.vec.x);
            sock.rotation.z = -Math.max(0, 1.2 - sp * 0.16) + 0.05 * Math.sin(wind.t * 6);
        }
    }
    EX.drag = function (d) {
        const C = EX.craft();
        const onGround = d.position.y <= 0.115 && (d.input.throttle || 0) < 0.3;
        const rel = d.velocity.clone();
        if (!onGround) rel.sub(wind.vec.clone().multiplyScalar(Math.min(1, (d.position.y - 0.1) / 1.5 + 0.35)));   // 貼地時風較弱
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
        if (Math.hypot(d.position.x, d.position.z) > 110) EX.major('lost', '失控（飛出操作空域）');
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
            // 頭部跟著無人機轉動（略為平滑，像真人轉頭）
            camState.look.lerp(dp, 1 - Math.exp(-delta * 9));
            camera.lookAt(camState.look);
            const fov = (typeof PILOT_FOV === 'number') ? PILOT_FOV : 50;
            if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
            return true;
        }
        if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
        if (EX.view === 'chase') {
            const big = EX.craftKey === 'big';
            const back = big ? 7 : 3.6, up = big ? 2.6 : 1.4;
            const psi = drone.rotation.y;
            const want = new THREE.Vector3(dp.x - Math.sin(psi) * back, dp.y + up, dp.z - Math.cos(psi) * back);
            want.y = Math.max(0.6, want.y);
            camState.pos.lerp(want, k);
            camera.position.copy(camState.pos);
            camera.lookAt(dp.x, dp.y + 0.2, dp.z);
            return true;
        }
        if (EX.view === 'top') {
            const want = new THREE.Vector3(dp.x * 0.5, Math.max(26, dp.y + 22), dp.z + 14);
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

    EX.updateCore = function (delta) { updateWind(delta); };
    EX.setupDaylight = setupDaylight;
    return EX;
})();
