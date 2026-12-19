// ============================================================
// 場景模組登錄器（DroneScenes）
//   · 場外場景（outdoor）：場地外的城市、天空、霧與光線
//   · 場內布置（indoor）：放在 3m × 6m 網籠內的物件（可附碰撞盒，撞到會觸發碰撞積木）
//   每個場景是一個獨立的 js 檔，用 DroneScenes.registerOutdoor() / registerIndoor() 登錄，
//   主網頁的「場景」選單會自動列出所有登錄的場景。
//   用一般 <script> 載入（不是 ES module），直接用檔案（file://）開啟網頁也能運作。
// ============================================================
window.DroneScenes = (function () {
    'use strict';
    const outdoor = [], indoor = [];

    // 可重現的亂數（同一個種子每次產生同樣的場景）
    function mulberry32(seed) {
        return function () {
            seed |= 0; seed = seed + 0x6D2B79F5 | 0;
            let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    // 幫幾何加上單一頂點色（合併多個物件時仍保留各自顏色）；jitter 讓顏色略有變化
    function tint(g, hex, jitter, rnd) {
        const c = new THREE.Color(hex);
        if (jitter && rnd) c.offsetHSL((rnd() - 0.5) * jitter * 0.05, (rnd() - 0.5) * jitter * 0.2, (rnd() - 0.5) * jitter * 0.12);
        const n = g.attributes.position.count, arr = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) c.toArray(arr, k * 3);
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        return g;
    }
    // 用 canvas 畫貼圖
    function canvasTex(w, h, draw, repeat) {
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        draw(cv.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(cv);
        if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
        t.anisotropy = 4;
        return t;
    }
    // 把多個幾何合併成一個網格加入群組（減少繪製次數）；有索引／無索引混用時自動統一
    function merge(group, geos, material, opts) {
        if (!geos.length) return null;
        if (geos.some(g => g.index) && geos.some(g => !g.index)) {
            for (let k = 0; k < geos.length; k++) if (geos[k].index) { const g = geos[k].toNonIndexed(); geos[k].dispose(); geos[k] = g; }
        }
        const m = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(geos), material);
        m.castShadow = !opts || opts.castShadow !== false;
        m.receiveShadow = !!(opts && opts.receiveShadow);
        group.add(m);
        geos.forEach(g => g.dispose());
        return m;
    }

    function check(def, kind) {
        // 場內布置可以是程式（build）或場景編輯器匯出的資料（items 物件清單）
        if (!def || !def.id || (typeof def.build !== 'function' && !(kind === 'indoor' && Array.isArray(def.items)))) { console.warn(LT`[DroneScenes] ${kind} 場景需要 id 與 build()（場內布置也可以是 items 物件清單）`, def); return false; }
        return true;
    }
    return {
        outdoor, indoor,
        // def: { id, name, environment?, build(ctx) }
        registerOutdoor(def) { if (check(def, 'outdoor')) outdoor.push(def); },
        // def: { id, name, build(ctx) } 或場景編輯器匯出的 { id, name, editor: 1, items: [...] }；同 id 再登錄一次＝取代
        registerIndoor(def) { if (check(def, 'indoor')) { const k = indoor.findIndex(d => d.id === def.id); if (k >= 0) indoor[k] = def; else indoor.push(def); } },
        util: { mulberry32, tint, canvasTex, merge }
    };
})();
