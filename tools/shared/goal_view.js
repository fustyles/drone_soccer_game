/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// GOAL_VIEW：避免球門擋住球機的兩個畫面輔助（每個玩家畫面各自計算）
//   1. fade(rings, 鏡頭位置)：鏡頭靠近球門時，整座球門（圓環＋內嵌記分板）逐漸變半透明，
//      越近越透明（最低 FADE_MIN），可透過球門看到球機；reset(rings) 恢復不透明
//   2. xray([[無人機, 隊伍], …])：球機被任何東西（球門、框架、其他球機）擋住時，
//      在被擋住的位置畫出隊伍色的透視輪廓；沒被擋住時完全不顯示（只在「比前方物體更遠」處繪製）
// ============================================================
window.GOAL_VIEW = (function () {
    'use strict';
    const FADE_FAR = 1.4;    // 鏡頭離球門中心這麼近時開始變淡（公尺）
    const FADE_NEAR = 0.6;   // 這麼近時降到最透明
    const FADE_MIN = 0.25;   // 最透明時的不透明度
    const TEAM_XRAY = { red: 0xff5a6e, blue: 0x5aa9ff };
    const XRAY_DEFAULT = 0x67e8f9;
    let xrayGeo = null;

    // 一座球門的所有材質（圓環與記分板外殼、螢幕）；第一次使用時改成可透明（不透明度 1 時外觀不變）
    function goalMaterials(ring) {
        if (ring.__fadeMats) return ring.__fadeMats;
        const list = [];
        const add = (o) => {
            if (!o.material) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                if (list.indexOf(m) < 0) { m.transparent = true; list.push(m); }
            });
        };
        if (ring.mesh) ring.mesh.traverse(add);
        if (ring.display && ring.display.group) ring.display.group.traverse(add);
        ring.__fadeMats = list;
        return list;
    }
    function setGoalOpacity(ring, opacity) {
        goalMaterials(ring).forEach(m => { m.opacity = opacity; });
    }
    function fade(rings, camPos) {
        rings.forEach(ring => {
            const d = camPos.distanceTo(ring.pos);
            const t = Math.min(1, Math.max(0, (d - FADE_NEAR) / (FADE_FAR - FADE_NEAR)));
            setGoalOpacity(ring, FADE_MIN + (1 - FADE_MIN) * t);
        });
    }
    function reset(rings) {
        rings.forEach(ring => setGoalOpacity(ring, 1));
    }

    // 透視輪廓：比球籠略小的球體，只在「被其他物體擋住」的像素繪製（GreaterDepth），永遠畫在最後
    function xray(pairs) {
        if (!xrayGeo) xrayGeo = new THREE.SphereGeometry(0.085, 20, 14);
        pairs.forEach(([ent, team]) => {
            if (!ent || !ent.mesh) return;
            let m = ent.mesh.userData.xray;
            if (!m) {
                const mat = new THREE.MeshBasicMaterial({ color: XRAY_DEFAULT, transparent: true, opacity: 0.55,
                                                          depthFunc: THREE.GreaterDepth,
                                                          depthWrite: false, toneMapped: false });
                m = new THREE.Mesh(xrayGeo, mat);
                m.renderOrder = 999;
                m.castShadow = false; m.receiveShadow = false;
                ent.mesh.add(m);
                ent.mesh.userData.xray = m;
            }
            m.material.color.setHex(TEAM_XRAY[team] || XRAY_DEFAULT);
        });
    }

    return { fade, reset, xray, FADE_FAR, FADE_NEAR, FADE_MIN };
})();
