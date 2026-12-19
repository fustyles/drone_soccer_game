// ============================================================
// 場內布置：穿越賽道（關卡 1～5）
//   從南邊的 START 起飛，依序穿過 5 道關卡，最後降落在北邊的 FINISH 停機區。
//   每道關卡都有穿越偵測區（名稱「關卡1」～「關卡5」），可以用積木判斷：
//     「已穿過物件 [關卡1]？」「物件 [關卡1] 的穿越次數」「重設穿越紀錄」
//   門框、牆、圓環、角錐、油桶、木箱都有碰撞盒：撞到會反彈並觸發「碰撞」積木。
//
//   關卡（場地座標：X 西→東 -1.5～1.5、Y 南→北 -3～3，單位公尺）
//     START 起飛區 (0, -2.5)
//     1 紅色方框門   中心 (0, -1.6)       開口寬 0.9、離地 0.4～1.2 公尺
//     2 橘色低空欄杆 中心 (-0.85, -0.3)   開口寬 1.0、離地 0～0.55 公尺（要壓低高度鑽過去）
//     3 綠色高空圓環 中心 (0.8, 0.7)      內徑 0.7，圓心離地 1.6 公尺
//     4 藍色穿牆窗   牆在 Y＝1.5，窗口 X -0.9～-0.1、離地 0.8～1.5 公尺
//     5 紫色終點拱門 中心 (0.5, 2.1)      開口寬 0.9、離地 0～1.3 公尺
//     FINISH 降落區 (0.5, 2.6)
// ============================================================
(function () {
'use strict';

const COL = { 1: 0xef4444, 2: 0xf97316, 3: 0x22c55e, 4: 0x3b82f6, 5: 0xa855f7 };

DroneScenes.registerIndoor({
    id: 'course',
    name: L('穿越賽道（關卡 1～5）'),
    build(ctx) {
        const T = THREE, U = ctx.util, G = ctx.group;
        const W = (x, y) => ctx.toWorld(x, y);
        const mesh = (geo, mat, x, y, z, rotY) => {
            const m = new T.Mesh(geo, mat), w = W(x, y);
            m.position.set(w.x, z, w.z); if (rotY) m.rotation.y = rotY;
            m.castShadow = true; m.receiveShadow = true; G.add(m); return m;
        };
        const box = (o) => ctx.addBox(o);

        // ---- 數字牌：彩色圓牌＋白色大數字，兩面都看得到 ----
        // off：數字牌離中心的前後距離（貼在牆或擋板上時要大於板子厚度的一半，否則會被板子蓋住）
        function numberPlate(n, x, y, z, size, off) {
            const tex = U.canvasTex(256, 256, (g, w, h) => {
                g.clearRect(0, 0, w, h);
                g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
                g.fillStyle = '#' + COL[n].toString(16).padStart(6, '0'); g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 16, 0, Math.PI * 2); g.fill();
                g.fillStyle = '#ffffff'; g.font = 'bold 170px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.fillText(String(n), w / 2, h / 2 + 10);
            });
            const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: T.DoubleSide, toneMapped: false });
            const m = mesh(new T.PlaneGeometry(size || 0.32, size || 0.32), mat, x, y, z);
            m.castShadow = false;
            // 兩面都是正的字：背面再放一片轉 180°
            const d = off || 0.002;
            const back = m.clone(); back.rotation.y = Math.PI; back.position.z -= d; G.add(back);
            m.material.side = T.FrontSide; m.position.z += d;
            return m;
        }
        // ---- 地面貼圖（起點、終點、箭頭），不碰撞 ----
        // dir＝圖案上方指向的航向（0＝朝北、90＝朝東）
        function floorDecal(draw, x, y, w, d, dir) {
            const tex = U.canvasTex(256, Math.round(256 * d / w), (g, cw, ch) => { g.clearRect(0, 0, cw, ch); draw(g, cw, ch); });
            const geo = new T.PlaneGeometry(w, d); geo.rotateX(-Math.PI / 2);
            const m = mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }), x, y, 0.004, Math.PI - (dir || 0) * Math.PI / 180);
            m.castShadow = false; m.receiveShadow = false; m.renderOrder = 1;
            return m;
        }
        const padDraw = (label, c1, c2) => (g, w, h) => {
            const s = w / 8;
            for (let i = 0; i < 8; i++) for (let j = 0; j < Math.round(h / s); j++) { g.fillStyle = (i + j) % 2 ? c1 : c2; g.fillRect(i * s, j * s, s, s); }
            g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(0, h / 2 - h * 0.18, w, h * 0.36);
            g.fillStyle = '#111827'; g.font = `bold ${Math.round(h * 0.24)}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(label, w / 2, h / 2 + 3);
        };
        const arrowDraw = (color) => (g, w, h) => {
            g.fillStyle = color; g.globalAlpha = 0.85;
            g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 8, h * 0.45); g.lineTo(w * 0.66, h * 0.45); g.lineTo(w * 0.66, h - 4);
            g.lineTo(w * 0.34, h - 4); g.lineTo(w * 0.34, h * 0.45); g.lineTo(8, h * 0.45); g.closePath(); g.fill();
        };
        // 箭頭方向：dir＝航向（0＝朝北、90＝朝東）
        const arrow = (x, y, dir, color) => floorDecal(arrowDraw(color), x, y, 0.28, 0.42, dir);

        // ---- 起點與終點 ----
        floorDecal(padDraw('START', '#16a34a', '#ffffff'), 0, -2.5, 0.5, 0.5);
        floorDecal(padDraw('FINISH', '#111827', '#ffffff'), 0.5, 2.6, 0.5, 0.5);
        arrow(0, -2.05, 0, '#ef4444');

        // ============================================================
        // 關卡 1：紅色方框門（開口寬 0.9、離地 0.4～1.2）
        // ============================================================
        {
            const c = COL[1], x = 0, y = -1.6;
            box({ x: x - 0.5, y, w: 0.1, d: 0.1, h: 1.3, color: c, name: L('關卡1 門框') });
            box({ x: x + 0.5, y, w: 0.1, d: 0.1, h: 1.3, color: c, name: L('關卡1 門框') });
            box({ x, y, w: 1.1, d: 0.1, h: 0.1, z: 1.2, color: c, name: L('關卡1 門框') });
            box({ x, y, w: 0.9, d: 0.1, h: 0.08, z: 0.32, color: 0xffffff, name: L('關卡1 門框') });
            box({ x: x - 0.5, y, w: 0.3, d: 0.3, h: 0.04, color: 0x374151, collide: false });
            box({ x: x + 0.5, y, w: 0.3, d: 0.3, h: 0.04, color: 0x374151, collide: false });
            numberPlate(1, x, y, 1.5);
            ctx.addGate({ name: L('關卡1'), x, y, z: 0.4, w: 0.9, h: 0.8, heading: 180 });
            arrow(-0.45, -1.0, -45, '#f97316');
        }
        // ============================================================
        // 關卡 2：橘色低空欄杆（開口寬 1.0、離地 0～0.55，上方是擋板）
        // ============================================================
        {
            const c = COL[2], x = -0.85, y = -0.3;
            box({ x: x - 0.55, y, w: 0.08, d: 0.08, h: 1.45, color: 0x9ca3af, name: L('關卡2 柱子') });
            box({ x: x + 0.55, y, w: 0.08, d: 0.08, h: 1.45, color: 0x9ca3af, name: L('關卡2 柱子') });
            for (let k = 0; k < 5; k++) box({ x: x - 0.4 + k * 0.2, y, w: 0.2, d: 0.06, h: 0.07, z: 0.55, color: k % 2 ? 0xffffff : c, name: L('關卡2 欄杆') });   // 紅白相間橫杆
            box({ x, y, w: 1.02, d: 0.04, h: 0.78, z: 0.67, color: c, opacity: 0.55, name: L('關卡2 擋板') });
            numberPlate(2, x, y, 1.06, 0.36, 0.035);   // 貼在半透明擋板的前後兩面
            ctx.addGate({ name: L('關卡2'), x, y, z: 0, w: 1.0, h: 0.55, heading: 180 });
            arrow(0.1, 0.2, 45, '#22c55e');
        }
        // ============================================================
        // 關卡 3：綠色高空圓環（內徑 0.7，圓心離地 1.6；碰撞盒沿圓環排一圈）
        // ============================================================
        {
            const c = COL[3], x = 0.8, y = 0.7, cz = 1.6, R = 0.41, tube = 0.06;
            const ring = mesh(new T.TorusGeometry(R, tube, 12, 40), new T.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.2 }), x, y, cz);
            void ring;
            for (let k = 0; k < 16; k++) {
                const a = k / 16 * Math.PI * 2, px = x + Math.cos(a) * R, pz = cz + Math.sin(a) * R;
                ctx.addCollider({ x: px, y, w: 0.15, d: 0.12, h: 0.15, z: pz - 0.075, name: L('關卡3 圓環') });
            }
            box({ x, y, w: 0.06, d: 0.06, h: cz - R - tube, color: 0x9ca3af, name: L('關卡3 支架') });
            box({ x, y, w: 0.4, d: 0.4, h: 0.05, color: 0x374151, collide: false });
            numberPlate(3, x, y, cz + R + 0.25);
            ctx.addGate({ name: L('關卡3'), x, y, z: cz - 0.33, w: 0.66, h: 0.66, heading: 180 });
            arrow(0.2, 1.15, -45, '#3b82f6');
        }
        // ============================================================
        // 關卡 4：藍色穿牆窗（牆在 Y＝1.5 橫越整個場地，窗口 X -0.9～-0.1、離地 0.8～1.5）
        // ============================================================
        {
            const c = COL[4], y = 1.5, x0 = -0.9, x1 = -0.1, z0 = 0.8, z1 = 1.5, H = 3, op = 0.5;
            box({ x: (-1.5 + x0) / 2, y, w: x0 + 1.5, d: 0.08, h: H, color: c, opacity: op, name: L('關卡4 牆') });          // 窗口左邊
            box({ x: (x1 + 1.5) / 2, y, w: 1.5 - x1, d: 0.08, h: H, color: c, opacity: op, name: L('關卡4 牆') });            // 窗口右邊
            box({ x: (x0 + x1) / 2, y, w: x1 - x0, d: 0.08, h: z0, color: c, opacity: op, name: L('關卡4 牆') });            // 窗口下方
            box({ x: (x0 + x1) / 2, y, w: x1 - x0, d: 0.08, h: H - z1, z: z1, color: c, opacity: op, name: L('關卡4 牆') });  // 窗口上方
            // 窗框（不透明白邊）
            box({ x: (x0 + x1) / 2, y, w: x1 - x0 + 0.08, d: 0.1, h: 0.04, z: z0 - 0.04, color: 0xffffff, name: L('關卡4 窗框') });
            box({ x: (x0 + x1) / 2, y, w: x1 - x0 + 0.08, d: 0.1, h: 0.04, z: z1, color: 0xffffff, name: L('關卡4 窗框') });
            box({ x: x0 - 0.02, y, w: 0.04, d: 0.1, h: z1 - z0, z: z0, color: 0xffffff, name: L('關卡4 窗框') });
            box({ x: x1 + 0.02, y, w: 0.04, d: 0.1, h: z1 - z0, z: z0, color: 0xffffff, name: L('關卡4 窗框') });
            numberPlate(4, (x0 + x1) / 2, y, z1 + 0.28, 0.34, 0.055);   // 貼在牆的前後兩面
            ctx.addGate({ name: L('關卡4'), x: (x0 + x1) / 2, y, z: z0, w: x1 - x0, h: z1 - z0, heading: 180 });
            arrow(0.05, 1.85, 60, '#a855f7');
        }
        // ============================================================
        // 關卡 5：紫色終點拱門（開口寬 0.9、離地 0～1.3，上方有 FINISH 橫幅）
        // ============================================================
        {
            const c = COL[5], x = 0.5, y = 2.1;
            box({ x: x - 0.5, y, w: 0.1, d: 0.1, h: 1.4, color: c, name: L('關卡5 拱門') });
            box({ x: x + 0.5, y, w: 0.1, d: 0.1, h: 1.4, color: c, name: L('關卡5 拱門') });
            box({ x, y, w: 1.1, d: 0.1, h: 0.1, z: 1.3, color: c, name: L('關卡5 拱門') });
            const ban = U.canvasTex(512, 96, (g, w, h) => {
                const s = 24; for (let i = 0; i < w / s; i++) for (let j = 0; j < h / s; j++) { g.fillStyle = (i + j) % 2 ? '#111827' : '#ffffff'; g.fillRect(i * s, j * s, s, s); }
                g.fillStyle = '#a855f7'; g.fillRect(70, 14, w - 140, h - 28);
                g.fillStyle = '#ffffff'; g.font = 'bold 56px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINISH', w / 2, h / 2 + 3);
            });
            const bm = new T.MeshBasicMaterial({ map: ban, toneMapped: false });
            const b1 = mesh(new T.PlaneGeometry(1.1, 0.21), bm, x, y, 1.53); b1.castShadow = false;
            const b2 = b1.clone(); b2.rotation.y = Math.PI; G.add(b2);
            b1.position.z += 0.051; b2.position.z -= 0.051;   // 南北兩面
            ctx.addCollider({ x, y, w: 1.1, d: 0.1, h: 0.22, z: 1.42, name: L('關卡5 拱門') });
            numberPlate(5, x, y, 1.82);
            ctx.addGate({ name: L('關卡5'), x, y, z: 0, w: 0.9, h: 1.3, heading: 180 });
        }

        // ============================================================
        // 場邊裝飾障礙物（都有碰撞盒）：角錐、油桶、木箱、輪胎、旗桿
        // ============================================================
        const coneMat = new T.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.5 });
        const whiteMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
        function cone(x, y) {
            mesh(new T.ConeGeometry(0.13, 0.45, 16), coneMat, x, y, 0.245);
            mesh(new T.CylinderGeometry(0.075, 0.095, 0.08, 16), whiteMat, x, y, 0.27);
            mesh(new T.BoxGeometry(0.3, 0.03, 0.3), new T.MeshStandardMaterial({ color: 0x1f2937 }), x, y, 0.015);
            ctx.addCollider({ x, y, w: 0.24, d: 0.24, h: 0.47, name: L('角錐') });
        }
        function barrel(x, y, color) {
            mesh(new T.CylinderGeometry(0.16, 0.16, 0.48, 18), new T.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 }), x, y, 0.24);
            [0.12, 0.36].forEach(z => mesh(new T.TorusGeometry(0.162, 0.012, 6, 24).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x374151 }), x, y, z));
            ctx.addCollider({ x, y, w: 0.32, d: 0.32, h: 0.48, name: L('油桶') });
        }
        function crate(x, y, z, s) {
            const tex = U.canvasTex(64, 64, (g) => {
                g.fillStyle = '#c08a4f'; g.fillRect(0, 0, 64, 64);
                g.strokeStyle = '#7c4f22'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
                g.beginPath(); g.moveTo(4, 4); g.lineTo(60, 60); g.stroke();
                g.strokeStyle = 'rgba(124,79,34,.35)'; g.lineWidth = 1; for (let k = 12; k < 64; k += 12) { g.beginPath(); g.moveTo(0, k); g.lineTo(64, k); g.stroke(); }
            });
            mesh(new T.BoxGeometry(s, s, s), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 }), x, y, z + s / 2);
            ctx.addCollider({ x, y, w: s, d: s, h: s, z, name: L('木箱') });
        }
        function tires(x, y, n) {
            for (let k = 0; k < n; k++) mesh(new T.TorusGeometry(0.16, 0.07, 10, 24).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: k % 2 ? 0x111827 : 0x1f2937, roughness: 0.9 }), x, y, 0.07 + k * 0.13);
            ctx.addCollider({ x, y, w: 0.46, d: 0.46, h: 0.13 * n + 0.02, name: L('輪胎') });
        }
        function flagPole(x, y, color) {
            mesh(new T.CylinderGeometry(0.02, 0.02, 1.8, 8), new T.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.6, roughness: 0.3 }), x, y, 0.9);
            const f = mesh(new T.PlaneGeometry(0.4, 0.26), new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.7 }), x, y, 1.65);
            f.rotation.y = Math.PI / 2; f.position.x = W(x + 0.2, y).x;
            ctx.addCollider({ x, y, w: 0.06, d: 0.06, h: 1.8, name: L('旗桿') });
        }
        // 起點兩側的角錐
        cone(-0.55, -2.5); cone(0.55, -2.5); cone(-1.2, -2.0); cone(1.2, -2.0);
        // 東側油桶、西側木箱與輪胎
        barrel(1.25, -0.9, 0xdc2626); barrel(1.25, -0.5, 0x2563eb); barrel(1.0, -0.7, 0xfacc15);
        crate(-1.2, 0.6, 0, 0.36); crate(-1.2, 0.6, 0.36, 0.3); crate(-0.86, 0.62, 0, 0.3);
        tires(1.25, 2.6, 4); tires(-1.25, 2.6, 3);
        flagPole(-1.35, -2.75, 0x16a34a); flagPole(1.35, 2.85, 0x111827);
    }
});
})();
