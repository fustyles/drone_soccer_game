/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// PILOT_POS：操控手站位（取代原本的定中／定左／定右，合併成一個「操控手」視角）
//   操控手站在己方短邊球網後，可依個人習慣自由調整站立位置（眼睛高度固定 1.53 公尺）：
//     · 左右：中線左右各 1.5 公尺（範圍等於場地寬度 3 公尺）
//     · 前後：貼網 0 公尺～網後 1 公尺
//   預設：前鋒機站在網邊正中央（原定中）；防守機站在原本定左／定右的位置（網後 1 公尺、偏離中線 0.9 公尺）
//   調整方式：
//     · 單人頁：Ctrl＋Shift＋方向鍵（↑ 往網前、↓ 往後、← → 左右），Ctrl＋Shift＋Home 回到預設位置
//       （鍵盤版按住 Ctrl＋Shift 時暫停 Ctrl 下降與方向鍵飛行，放開 Shift 後恢復）
//     · USB 手把：十字鍵（標準配置按鍵 12～15），多人頁各玩家用自己手把的十字鍵
//     · 每個畫面鏡頭按鈕旁的「站位」按鈕：按住箭頭移動、「回中」回到預設位置（多人共用鍵盤、手機平板用）
//   站位只影響自己的畫面（區網連線也不傳給主機），並記在瀏覽器裡，下次開啟沿用
// ============================================================
const PILOT_POS = (function () {
    const LAT_MAX = 1.5, BACK_MAX = 1.0;
    const SPEED = 1.0;          // 按住時每秒移動 1 公尺
    const TAP = 0.1;            // 按一下至少移動 10 公分
    const STORE = 'pilotPos2:';
    const PAGE = (location.pathname.split('/').pop() || 'page').replace(/\.html?$/i, '');
    const defs = {}, pos = {}, notifiers = {};
    let cfg = { notify: null, keyboard: null };

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function load(key) {
        if (pos[key]) return pos[key];
        const d = defs[key] || { lat: 0, back: 0 };
        let p = { lat: d.lat, back: d.back };
        try {
            const s = JSON.parse(localStorage.getItem(STORE + key));
            if (s && isFinite(s.lat) && isFinite(s.back)) p = { lat: clamp(+s.lat, -LAT_MAX, LAT_MAX), back: clamp(+s.back, 0, BACK_MAX) };
        } catch (e) {}
        pos[key] = p;
        return p;
    }
    function save(key) { try { localStorage.setItem(STORE + key, JSON.stringify(pos[key])); } catch (e) {} }

    // 設定某個站位的預設值（lat：面向球場時右手邊為正；back：離網距離）
    function define(key, d) { defs[key] = { lat: clamp(d.lat || 0, -LAT_MAX, LAT_MAX), back: clamp(d.back || 0, 0, BACK_MAX) }; }
    function lat(key) { return load(key).lat; }
    function back(key) { return load(key).back; }
    // 世界座標 X：endSign 為操控手所站那一端（+1＝+Z 端，面向 -Z，右手邊是 +X）
    function x(key, endSign) { return load(key).lat * endSign; }
    // 多人頁每位玩家的站位名稱（依網頁分開記）
    function rigKey(id) { return 'm:' + PAGE + ':' + id; }

    function describe(p) {
        const side = Math.abs(p.lat) < 0.05 ? '中線上' : `中線${p.lat < 0 ? '左' : '右'} ${Math.abs(p.lat).toFixed(1)} 公尺`;
        const b = p.back < 0.05 ? '貼網' : `網後 ${p.back.toFixed(1)} 公尺`;
        return `操控手站位：${side}、${b}`;
    }
    let lastMsgAt = 0, msgTimer = null;
    function say(key, force) {
        const n = notifiers[key] || cfg.notify;
        if (!n) return;
        const now = performance.now();
        clearTimeout(msgTimer);
        if (force || now - lastMsgAt > 250) { lastMsgAt = now; n(describe(load(key))); }
        else msgTimer = setTimeout(() => { lastMsgAt = performance.now(); n(describe(load(key))); }, 260);
    }
    function move(key, dLat, dBack) {
        const p = load(key);
        const nl = clamp(p.lat + dLat, -LAT_MAX, LAT_MAX), nb = clamp(p.back + dBack, 0, BACK_MAX);
        if (nl === p.lat && nb === p.back) return;
        p.lat = Math.round(nl * 100) / 100; p.back = Math.round(nb * 100) / 100;
        save(key);
        say(key);
    }
    function reset(key) {
        const d = defs[key] || { lat: 0, back: 0 };
        pos[key] = { lat: d.lat, back: d.back };
        save(key);
        say(key, true);
    }

    // ---- 按住連續移動：dir 為 [左右, 前後]（右＋、往後＋） ----
    const held = new Map();   // 來源 → { key, dl, db, since }
    let rafOn = false, lastT = 0;
    function press(src, key, dl, db) {
        if (held.has(src)) return;
        held.set(src, { key, dl, db, since: performance.now() });
        move(key, dl * TAP, db * TAP);
        if (!rafOn) { rafOn = true; lastT = performance.now(); requestAnimationFrame(tick); }
    }
    function release(src) { held.delete(src); }
    function tick(t) {
        const dt = Math.min(0.1, (t - lastT) / 1000);
        lastT = t;
        held.forEach(h => { if (t - h.since > 300) move(h.key, h.dl * SPEED * dt, h.db * SPEED * dt); });
        if (held.size) requestAnimationFrame(tick); else rafOn = false;
    }
    const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

    // ---- 鍵盤：Ctrl＋Shift＋方向鍵（單人頁） ----
    let ctrlHeldForGame = false;
    function synth(type) {
        const ev = new KeyboardEvent(type, { key: 'Control', code: 'ControlLeft', bubbles: true });
        ev.__pilotSynth = true;
        document.dispatchEvent(ev);
    }
    function keyOf() { return cfg.keyboard ? cfg.keyboard() : null; }
    function onKeyDown(e) {
        if (e.__pilotSynth || !cfg.keyboard) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        if (!(e.ctrlKey && e.shiftKey) || e.altKey || e.metaKey) return;
        const key = keyOf();
        if (!key) return;
        // 剛形成 Ctrl＋Shift：讓遊戲以為 Ctrl 已放開（暫停下降），放開 Shift 後再補回
        if (e.key === 'Shift' || e.key === 'Control') {
            if (e.key === 'Shift' && !ctrlHeldForGame) { ctrlHeldForGame = true; synth('keyup'); }
            if (e.key === 'Control') e.stopImmediatePropagation();
            return;
        }
        if (ARROWS[e.key]) {
            e.preventDefault(); e.stopImmediatePropagation();
            const [dl, db] = ARROWS[e.key];
            press('kb:' + e.key, key, dl, db);
        } else if (e.key === 'Home') {
            e.preventDefault(); e.stopImmediatePropagation();
            reset(key);
        }
    }
    function onKeyUp(e) {
        if (e.__pilotSynth) return;
        if (ARROWS[e.key]) release('kb:' + e.key);
        if ((e.key === 'Shift' || e.key === 'Control') && ctrlHeldForGame) {
            Object.keys(ARROWS).forEach(k => release('kb:' + k));
            ctrlHeldForGame = false;
            if (e.key === 'Shift' && e.ctrlKey) synth('keydown');   // Ctrl 還按著：恢復下降
        }
    }

    // ---- USB 手把十字鍵（標準配置：12 上、13 下、14 左、15 右） ----
    const PAD_DIRS = [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]];
    function pad(key, p, blocked) {
        PAD_DIRS.forEach(([b, dl, db]) => {
            const src = 'pad:' + key + ':' + b;
            const x2 = p && !blocked && p.buttons && p.buttons[b];
            const on = !!(x2 && (x2.pressed || x2.value > 0.5));
            if (on) press(src, key, dl, db); else release(src);
        });
    }

    // ---- 「站位」按鈕：放在鏡頭按鈕旁，點開後按住箭頭移動 ----
    function attachButton(camTextId, keyOrFn, notifier) {
        const keyFn = typeof keyOrFn === 'function' ? keyOrFn : () => keyOrFn;
        const run = () => {
            const camText = document.getElementById(camTextId);
            const camBtn = camText && camText.closest('button');
            if (!camBtn || camBtn.dataset.pilotPosDone) return !!camBtn;
            camBtn.dataset.pilotPosDone = '1';
            if (notifier) notifiers[keyFn()] = notifier;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = camBtn.className;
            btn.style.width = 'auto'; btn.style.paddingLeft = '8px'; btn.style.paddingRight = '8px'; btn.style.whiteSpace = 'nowrap';
            btn.title = '操控手站位：調整站立位置（Ctrl＋Shift＋方向鍵或手把十字鍵也可以）';
            btn.innerHTML = `<span style="font-size:10px;font-weight:600" class="tech-font">站位</span>`;
            camBtn.parentNode.insertBefore(btn, camBtn.nextSibling);
            const panel = document.createElement('div');
            panel.style.cssText = 'position:fixed;z-index:80;display:none;padding:8px;border-radius:12px;background:rgba(2,6,23,.88);' +
                'border:1px solid rgba(103,232,249,.35);box-shadow:0 10px 30px rgba(0,0,0,.45);touch-action:none;user-select:none;-webkit-user-select:none;' +
                "font:600 12px system-ui,'Noto Sans TC','Microsoft JhengHei',sans-serif;color:#e2e8f0";
            const b = (d, t) => `<button type="button" data-pp="${d}" style="width:44px;height:36px;border-radius:9px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;font:inherit;touch-action:none">${t}</button>`;
            panel.innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,44px);gap:5px;justify-items:center">` +
                `<span></span>${b('up', '▲')}<span></span>${b('left', '◀')}${b('home', '回中')}${b('right', '▶')}<span></span>${b('down', '▼')}<span></span></div>` +
                `<div style="margin-top:6px;text-align:center;color:#94a3b8;font-weight:500;font-size:11px">▲ 往網前　▼ 往後</div>`;
            document.body.appendChild(panel);
            const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
            const src = 'ui:' + camTextId;
            panel.addEventListener('pointerdown', (e) => {
                const t = e.target.closest('[data-pp]');
                if (!t) return;
                e.preventDefault();
                const d = t.dataset.pp;
                if (d === 'home') { reset(keyFn()); return; }
                try { t.setPointerCapture(e.pointerId); } catch (er) {}
                press(src, keyFn(), DIRS[d][0], DIRS[d][1]);
            });
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => panel.addEventListener(ev, () => release(src)));
            const place = () => {
                const r = btn.getBoundingClientRect();
                const w = 160, h = 150;
                let left = Math.min(window.innerWidth - w - 6, Math.max(6, r.left + r.width / 2 - w / 2));
                let top = r.bottom + 6;
                if (top + h > window.innerHeight) top = Math.max(6, r.top - h - 6);
                panel.style.left = left + 'px'; panel.style.top = top + 'px';
            };
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const open = panel.style.display === 'none';
                panel.style.display = open ? 'block' : 'none';
                if (open) { place(); say(keyFn(), true); }
                btn.blur();
            });
            document.addEventListener('pointerdown', (e) => {
                if (panel.style.display !== 'none' && !panel.contains(e.target) && e.target !== btn && !btn.contains(e.target)) panel.style.display = 'none';
            }, true);
            return true;
        };
        if (!run()) {
            const retry = () => { if (!run()) setTimeout(run, 800); };
            if (document.readyState === 'complete') setTimeout(retry, 0); else window.addEventListener('load', retry);
        }
    }

    function setup(options) {
        cfg = Object.assign(cfg, options || {});
        if (cfg.keyboard) {
            window.addEventListener('keydown', onKeyDown, true);
            window.addEventListener('keyup', onKeyUp, true);
            window.addEventListener('blur', () => { held.clear(); ctrlHeldForGame = false; });
        }
    }

    return { define, lat, back, x, rigKey, move, reset, pad, attachButton, setup, describe: (k) => describe(load(k)) };
})();
