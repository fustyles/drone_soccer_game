/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// COACH：教練機模式（單人挑戰 AI 的前鋒機／防守機頁面）
//   學員與教練在同一台電腦上同時操控同一台無人機，最後輸出由「混控」決定聽誰的：
//   · 自動逐軸優先：教練哪一軸（高度／偏航／前後／左右）離開中位，那一軸就聽教練的；
//     教練回中後再等 GRACE_MS 才交還學員（這段時間該軸為中位，無人機先穩住）
//   · 完全接管：教練手把按住 LB／RB／LT／RT 任一鍵（鍵盤版按 N 切換），四軸全部由教練控制
//   · 起飛、降落、馬達、速度檔位兩人都能按（沿用原本的按鍵與按鈕）
//   鍵盤版：學員用原本鍵位；教練用 G／V 升降、F／B 偏航、U／H 前後、Y／J 左右、N 接管
//           （開啟教練機模式時，馬達／檔位改按 Shift+B／Shift+G，與鍵盤多人版相同）
//   手把、藍牙控制板、序列埠控制板版：教練用第二支 USB 手把
//   遊戲端整合：
//     鍵盤版：COACH.setup({ kind: 'keyboard' })；每個物理步呼叫 COACH.mixKeys(keys, studentKeys)，
//             觸控輸入在 COACH.owns(軸) 為 true 時不生效
//     手把類：COACH.setup({ kind: 'pad' 或 'board', getStudentIndex, setStudentIndex, coachMap })；
//             pollGamepad() 讀完學員搖桿後呼叫 COACH.mixPad(gamepadInput, 是否暫停)
// ============================================================
const COACH = (function () {
    const AXES = ['alt', 'yaw', 'pitch', 'roll'];
    const AXIS_NAME = { alt: '高度', yaw: '偏航', pitch: '前後', roll: '左右' };
    const STORE_KEY = 'droneCoachMode1';
    const GRACE_MS = 400;          // 教練回中後延遲交還學員的時間
    const PAD_DZ = 0.12;           // 教練手把死區
    const PAD_ACTIVE = 0.15;       // 教練搖桿超過此量視為介入
    const TAKEOVER_BUTTONS = [4, 5, 6, 7];   // 標準配置：LB、RB、LT、RT
    const KEY_MAP = { g: ['alt', 1], v: ['alt', -1], f: ['yaw', -1], b: ['yaw', 1], u: ['pitch', 1], h: ['pitch', -1], y: ['roll', -1], j: ['roll', 1] };
    const TAKEOVER_KEY = 'n';

    let cfg = { kind: 'keyboard', notify: null, getStudentIndex: null, setStudentIndex: null, coachMap: null };
    let enabled = false;
    try { enabled = localStorage.getItem(STORE_KEY) === '1'; } catch (e) {}

    const coach = { alt: 0, yaw: 0, pitch: 0, roll: 0 };   // 教練輸入（-1～+1；高度、前後、右、順時針為正）
    const owner = { alt: false, yaw: false, pitch: false, roll: false };   // true＝該軸目前聽教練的
    const releaseAt = { alt: 0, yaw: 0, pitch: 0, roll: 0 };
    const keyDown = {};
    let keyTakeover = false, padTakeover = false, takeoverPrev = false;
    let coachIndex = null, coachPadName = '', coachPadSeen = false;
    let anyPrev = false, lastT = 0;
    const stats = { count: 0, ms: 0 };

    function notify(t) { if (cfg.notify) cfg.notify(t); }
    function takeover() { return enabled && (keyTakeover || padTakeover); }
    function owns(a) { return enabled && owner[a]; }

    // ---------------- 混控：決定每一軸聽誰的 ----------------
    function update() {
        const now = performance.now();
        const to = takeover();
        const thr = cfg.kind === 'keyboard' ? 0.5 : PAD_ACTIVE;
        let any = false;
        AXES.forEach(a => {
            if (!enabled) { owner[a] = false; return; }
            if (to || Math.abs(coach[a]) > thr) { owner[a] = true; releaseAt[a] = now + GRACE_MS; }
            else if (owner[a] && now >= releaseAt[a]) owner[a] = false;
            if (owner[a]) any = true;
        });
        if (any && !anyPrev) stats.count++;
        if (any && lastT) stats.ms += Math.min(100, now - lastT);
        anyPrev = any; lastT = now;
        if (to !== takeoverPrev) {
            takeoverPrev = to;
            notify(to ? '教練接管：四軸由教練操控，學員輸入暫停' : '教練放開接管，回中後交還學員操控');
        }
        renderBadge();
    }

    // ---------------- 鍵盤版 ----------------
    function readKeyboardCoach() {
        AXES.forEach(a => { coach[a] = 0; });
        if (!enabled) return;
        for (const k in KEY_MAP) if (keyDown[k]) coach[KEY_MAP[k][0]] += KEY_MAP[k][1];
    }
    // eff：遊戲物理讀取的按鍵狀態；stu：學員實際按下的按鍵
    function mixKeys(eff, stu) {
        readKeyboardCoach();
        update();
        for (const k in stu) eff[k] = stu[k];
        if (!enabled) return;
        if (owner.alt) { eff.w = coach.alt > 0; eff.s = coach.alt < 0; eff[' '] = false; eff.control = false; }
        if (owner.yaw) { eff.d = coach.yaw > 0; eff.a = coach.yaw < 0; }
        if (owner.pitch) { eff.arrowup = coach.pitch > 0; eff.arrowdown = coach.pitch < 0; }
        if (owner.roll) { eff.arrowright = coach.roll > 0; eff.arrowleft = coach.roll < 0; }
    }
    function editable(e) {
        const tag = e.target && e.target.tagName;
        return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    }
    function onKeyDown(e) {
        if (!enabled || cfg.kind !== 'keyboard' || e.ctrlKey || e.altKey || e.metaKey || editable(e)) return;
        const k = (e.key || '').toLowerCase();
        if (e.shiftKey && (k === 'b' || k === 'g')) return;   // Shift+B／Shift+G：馬達與檔位
        if (k in KEY_MAP) { keyDown[k] = true; e.preventDefault(); }
        else if (k === TAKEOVER_KEY && !e.repeat) { keyTakeover = !keyTakeover; update(); }
    }
    function onKeyUp(e) {
        const k = (e.key || '').toLowerCase();
        if (k in KEY_MAP) keyDown[k] = false;
    }
    function clearKeys() { for (const k in keyDown) keyDown[k] = false; }

    // ---------------- 手把類：教練用第二支 USB 手把 ----------------
    function axis(p, i, inv) {
        let v = (p.axes && p.axes[i]) || 0;
        const m = Math.abs(v);
        v = m < PAD_DZ ? 0 : Math.sign(v) * Math.min(1, (m - PAD_DZ) / (1 - PAD_DZ));
        return inv ? -v : v;
    }
    function padList() {
        try { return navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch (e) { return []; }
    }
    function studentIndex() { return cfg.kind === 'pad' && cfg.getStudentIndex ? cfg.getStudentIndex() : null; }
    function findCoachPad() {
        if (cfg.kind === 'keyboard') return null;
        const list = padList(), stu = studentIndex();
        let p = coachIndex !== null ? list[coachIndex] : null;
        if (p && (p.index === stu || p.connected === false)) p = null;
        if (!p) for (const q of list) { if (q && q.connected !== false && q.index !== stu) { p = q; break; } }
        coachIndex = p ? p.index : null;
        coachPadName = p ? p.id : '';
        if (p) coachPadSeen = true;
        return p;
    }
    function readCoachPad(blocked) {
        AXES.forEach(a => { coach[a] = 0; });
        padTakeover = false;
        if (!enabled) return null;
        const p = findCoachPad();
        if (!p || blocked) return p;
        let L, R;
        if (p.mapping === 'standard' || !cfg.coachMap) {
            L = { x: axis(p, 0), y: -axis(p, 1) }; R = { x: axis(p, 2), y: -axis(p, 3) };
        } else {
            const m = cfg.coachMap();
            L = { x: axis(p, m[0].x, m[0].xi), y: -axis(p, m[0].y, m[0].yi) };
            R = { x: axis(p, m[1].x, m[1].xi), y: -axis(p, m[1].y, m[1].yi) };
        }
        coach.yaw = L.x; coach.alt = L.y; coach.roll = R.x; coach.pitch = R.y;
        padTakeover = TAKEOVER_BUTTONS.some(b => p.buttons[b] && (p.buttons[b].pressed || p.buttons[b].value > 0.5));
        return p;
    }
    // gi：遊戲物理讀取的手把輸入 { connected, lx, ly, rx, ry }（已填入學員搖桿）；blocked：設定面板開啟中
    function mixPad(gi, blocked) {
        const p = readCoachPad(blocked);
        update();
        if (!enabled) return;
        if (owner.alt) gi.ly = coach.alt;
        if (owner.yaw) gi.lx = coach.yaw;
        if (owner.pitch) gi.ry = coach.pitch;
        if (owner.roll) gi.rx = coach.roll;
        if (p && !blocked) gi.connected = true;
    }
    // 學員手把自動挑選時，略過教練手把
    function isCoachPad(q) { return enabled && cfg.kind === 'pad' && q && q.index === coachIndex; }
    function swapPads() {
        if (cfg.kind !== 'pad' || !cfg.setStudentIndex) return;
        const stu = studentIndex();
        if (coachIndex === null || stu === null) { notify('需要接上兩支手把才能對調'); return; }
        const c = coachIndex;
        coachIndex = stu;
        cfg.setStudentIndex(c);
        notify('已對調學員與教練手把');
        renderPanel();
    }

    // ---------------- 開關 ----------------
    function setEnabled(on) {
        enabled = !!on;
        try { localStorage.setItem(STORE_KEY, enabled ? '1' : '0'); } catch (e) {}
        keyTakeover = padTakeover = false;
        clearKeys();
        AXES.forEach(a => { coach[a] = 0; owner[a] = false; });
        if (cfg.kind === 'keyboard' && typeof MOTOR !== 'undefined' && MOTOR.setShiftKeys) MOTOR.setShiftKeys(enabled);
        update();
        refreshButton();
        renderPanel();
        notify(enabled ? '教練機模式：開啟' : '教練機模式：關閉');
    }

    // ---------------- 介面：按鈕、設定面板、狀態標籤、介入外框 ----------------
    let btn = null, panel = null, badge = null, frame = null, badgeKey = '';
    const C = { coach: '#fbbf24', take: '#f87171', ok: '#34d399', muted: '#94a3b8' };
    function refreshButton() {
        if (!btn) return;
        btn.style.color = enabled ? C.coach : C.muted;
        const html = `<span style="font-size:10px;font-weight:600" class="tech-font">教練${enabled ? '：開' : ''}</span>`;
        if (btn.innerHTML !== html) btn.innerHTML = html;
    }
    function state() {
        if (!enabled) return { key: 'off' };
        if (cfg.kind !== 'keyboard' && coachIndex === null) return { key: 'wait', text: '教練機模式 · 未偵測到教練手把', color: C.muted };
        if (takeover()) return { key: 'take', text: '教練接管', color: C.take };
        const ax = AXES.filter(a => owner[a]);
        if (ax.length) return { key: 'axes' + ax.join(), text: '教練介入：' + ax.map(a => AXIS_NAME[a]).join('、'), color: C.coach };
        return { key: 'student', text: '學員操控 · 教練待命', color: C.ok };
    }
    function renderBadge() {
        if (!badge) return;
        const s = state();
        if (s.key === badgeKey) return;
        badgeKey = s.key;
        if (s.key === 'off') { badge.style.display = 'none'; frame.style.display = 'none'; return; }
        badge.style.display = '';
        badge.textContent = s.text;
        badge.style.color = s.color;
        badge.style.borderColor = s.color;
        const hot = s.key === 'take' || s.key.startsWith('axes');
        frame.style.display = hot ? '' : 'none';
        frame.style.boxShadow = `inset 0 0 0 4px ${s.color}, inset 0 0 40px ${s.color}55`;
    }
    function row(k, v) { return `<div style="display:flex;gap:10px;margin:2px 0"><span style="min-width:92px;color:${C.coach};font-weight:700">${k}</span><span>${v}</span></div>`; }
    function fmtTime(ms) { const s = Math.round(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s} 秒`; }
    function renderPanel() {
        if (!panel || panel.style.display === 'none') return;
        const body = panel.querySelector('[data-coach-body]');
        let dev;
        if (cfg.kind === 'keyboard') {
            dev = `<div style="margin-top:10px;font-weight:700;color:#e2e8f0">鍵盤分配</div>` +
                row('學員', 'W／S 升降、A／D 偏航、方向鍵 前後左右（原本鍵位）') +
                row('教練', 'G／V 升降、F／B 偏航、U／H 前進後退、Y／J 左右') +
                row('教練接管', 'N 切換（再按一次放開）') +
                row('馬達／檔位', enabled ? 'Shift+B／Shift+G（B、G 是教練鍵）' : 'B／G（開啟教練機模式後改為 Shift+B／Shift+G）');
        } else {
            const list = padList(), stu = studentIndex();
            const name = (p) => p ? p.id.replace(/\s*\(.*$/, '').slice(0, 40) : '';
            const sp = cfg.kind === 'pad' ? (stu !== null && list[stu] ? name(list[stu]) : '未連線') : (cfg.kind === 'board' ? '控制板（藍牙／序列埠）' : '');
            const cp = coachIndex !== null && list[coachIndex] ? name(list[coachIndex]) : '未偵測到：接上第二支 USB 手把後按任一按鍵';
            dev = `<div style="margin-top:10px;font-weight:700;color:#e2e8f0">裝置分配</div>` +
                row('學員', sp) + row('教練手把', cp) +
                row('教練接管', '按住 LB／RB／LT／RT 任一鍵') +
                (cfg.kind === 'pad' ? `<button type="button" data-coach-swap style="margin-top:6px;padding:4px 10px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer">對調學員／教練手把</button>` : '');
        }
        const s = state();
        const html =
            `<label style="display:flex;align-items:center;gap:8px;font-weight:700;color:#e2e8f0;cursor:pointer">` +
            `<input type="checkbox" data-coach-on ${enabled ? 'checked' : ''} style="width:18px;height:18px;accent-color:${C.coach}">開啟教練機模式</label>` +
            `<div style="margin-top:8px">學員與教練同時操控同一台無人機：</div>` +
            `<ul style="margin:4px 0 0;padding-left:20px;list-style:disc">` +
            `<li>教練推哪一軸（高度、偏航、前後、左右），那一軸就由教練控制，其他軸仍由學員控制</li>` +
            `<li>教練回中 ${GRACE_MS / 1000} 秒後交還學員；回中的這段時間無人機先穩住</li>` +
            `<li>教練接管時四軸全部由教練控制，學員輸入暫停</li>` +
            `<li>起飛、降落、馬達、速度檔位兩人都能按</li></ul>` + dev +
            `<div style="margin-top:10px;font-weight:700;color:#e2e8f0">目前狀態</div>` +
            `<div style="color:${s.color || C.muted}">${s.text || '教練機模式未開啟'}</div>` +
            `<div style="margin-top:4px">教練介入 ${stats.count} 次，共 ${fmtTime(stats.ms)} ` +
            `<button type="button" data-coach-reset style="margin-left:6px;padding:2px 8px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#94a3b8;cursor:pointer">歸零</button></div>`;
        if (body.innerHTML !== html) body.innerHTML = html;
    }
    let panelTimer = null;
    function openPanel() {
        panel.style.display = 'flex';
        renderPanel();
        clearInterval(panelTimer);
        panelTimer = setInterval(() => { if (cfg.kind !== 'keyboard' && enabled) findCoachPad(); renderPanel(); }, 300);
    }
    function closePanel() { panel.style.display = 'none'; clearInterval(panelTimer); }

    function initUI() {
        const anchor = document.getElementById('btnSound');
        if (anchor && anchor.parentNode) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = anchor.className;
            btn.style.width = 'auto'; btn.style.paddingLeft = '8px'; btn.style.paddingRight = '8px'; btn.style.whiteSpace = 'nowrap';
            btn.title = '教練機模式：學員與教練同時操控同一台無人機';
            btn.addEventListener('click', (ev) => { ev.stopPropagation(); openPanel(); btn.blur(); });
            anchor.parentNode.insertBefore(btn, anchor);
            refreshButton();
        }
        panel = document.createElement('div');
        panel.style.cssText = 'position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;background:rgba(2,6,23,.6)';
        panel.innerHTML =
            `<div style="width:min(520px,92vw);max-height:88vh;overflow:auto;padding:16px 18px;border-radius:14px;background:#0b1220;border:1px solid rgba(251,191,36,.35);` +
            `color:${C.muted};font-size:13px;line-height:1.6;font-family:system-ui,'Noto Sans TC','Microsoft JhengHei',sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)">` +
            `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">` +
            `<b style="color:${C.coach};font-size:16px">教練機模式</b>` +
            `<button type="button" data-coach-close style="padding:4px 12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer">關閉</button></div>` +
            `<div data-coach-body></div></div>`;
        panel.addEventListener('click', (ev) => {
            const t = ev.target;
            if (t === panel || t.closest('[data-coach-close]')) closePanel();
            else if (t.closest('[data-coach-swap]')) swapPads();
            else if (t.closest('[data-coach-reset]')) { stats.count = 0; stats.ms = 0; renderPanel(); }
            ev.stopPropagation();
        });
        panel.addEventListener('change', (ev) => { if (ev.target.matches('[data-coach-on]')) setEnabled(ev.target.checked); });
        panel.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closePanel(); });
        document.body.appendChild(panel);

        badge = document.createElement('div');
        badge.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom, 0px));transform:translateX(-50%);z-index:45;display:none;' +
            'padding:4px 14px;border-radius:999px;border:1px solid;background:rgba(2,6,23,.78);font-size:13px;font-weight:700;pointer-events:none;' +
            "font-family:system-ui,'Noto Sans TC','Microsoft JhengHei',sans-serif;white-space:nowrap";
        frame = document.createElement('div');
        frame.style.cssText = 'position:fixed;inset:0;z-index:44;pointer-events:none;display:none';
        document.body.appendChild(frame);
        document.body.appendChild(badge);
        badgeKey = '';
        renderBadge();
    }

    function setup(options) {
        cfg = Object.assign(cfg, options || {});
        if (cfg.kind === 'keyboard') {
            window.addEventListener('keydown', onKeyDown, true);
            window.addEventListener('keyup', onKeyUp, true);
            window.addEventListener('blur', clearKeys);
            if (enabled && typeof MOTOR !== 'undefined' && MOTOR.setShiftKeys) MOTOR.setShiftKeys(true);
        }
        const run = () => setTimeout(initUI, 0);
        if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
    }

    return { setup, mixKeys, mixPad, owns, isCoachPad, setEnabled, swapPads, get enabled() { return enabled; }, stats };
})();
