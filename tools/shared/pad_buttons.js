/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// PAD_BUTTONS：手把／控制板按鍵起降（USB 手把、藍牙控制板、序列埠控制板版的每個遊戲）
//   控制板資料：LX,LY,RX,RY[,R1,R2[,L1,L2]]（PS2 範例程式預設送 8 個值）
//     · 第 5 個值以後可有可無（看燒錄的程式），沒有傳就忽略；讀 R1、R2、L1、L2，更多的值直接略過
//     · 值只會是 1（按下）或 0（放開）：只認 '1' 為按下，其他一律算沒按
//     · R1 起飛、R2 降落、L1 教練接管（教練機模式，按一下切換）
//     · L2：只有術科測驗模擬頁使用（口誦「3、2、1、Go」／「結束」），其他遊戲忽略
//   USB 手把：標準配置的 R1（按鍵 5）、R2（按鍵 7）、L1（按鍵 4）、L2（按鍵 6），規則相同
//   共同規則：
//     · 由放開變成按下的那一刻觸發一次，按住不重複（相容 ButtonPressed 只送一次 1，也相容按住一直送 1）
//     · R1、R2 同時按下：捨棄，當作都沒按
//     · 剛連上（或訊號中斷超過 1 秒後恢復）時，要先收到一次「放開」才開始計，避免一連上就自己起飛
//   頁面整合：
//     控制板解析出搖桿值後呼叫 PAD_BUTTONS.boardLine(虛擬手把, line)
//     每格讀手把時呼叫 PAD_BUTTONS.handle(識別名, 手把, 是否生效, (c) => 起飛或降落)，c 為 'takeoff'／'land'
//     多人頁用 PAD_BUTTONS.rigAction(rig, c, triggerTakeoff, triggerLanding)：區網連線的玩家電腦改送指令給主機
// ============================================================
const PAD_BUTTONS = (function () {
    const KEYS = [['r1', 5, 4], ['r2', 7, 5], ['l1', 4, 6], ['l2', 6, 7]];   // [名稱, 標準手把按鍵編號, 控制板欄位（0 起算）]
    let onL2 = null;   // 術科測驗模擬頁：L2 按一下＝口誦
    const RECONNECT_MS = 1000;
    const FLASH_MS = 300;

    // ---- 控制板：解析第 5～7 個值，判斷「新按下」的次數記在 pad._btn.count ----
    function boardLine(pad, line) {
        const now = performance.now();
        const st = pad._btn || (pad._btn = { prev: {}, armed: {}, count: { r1: 0, r2: 0, l1: 0, l2: 0 }, flash: {}, has: {}, lastAt: 0 });
        if (now - st.lastAt > RECONNECT_MS) { st.armed = {}; st.prev = {}; }   // 剛連上：先看到一次放開才開始計
        st.lastAt = now;
        if (line.charCodeAt(line.length - 1) === 13) line = line.slice(0, -1);   // 序列埠 println 的行尾 \r
        const f = line.split(',');
        const v = {};
        KEYS.forEach(([k, , col]) => {
            v[k] = f.length > col ? f[col] === '1' : null;
            if (f.length > col) st.has[k] = true;
        });
        if (v.r1 && v.r2) { v.r1 = false; v.r2 = false; }   // R1、R2 同時按下：捨棄
        if (!pad.buttons) pad.buttons = [];
        KEYS.forEach(([k, b]) => {
            const val = v[k];
            if (val === null) return;
            if (!st.armed[k]) { if (!val) st.armed[k] = true; }
            else if (val && !st.prev[k]) { st.count[k]++; st.flash[k] = now; }
            st.prev[k] = val;
            pad.buttons[b] = { pressed: val, touched: val, value: val ? 1 : 0 };
        });
    }

    // ---- 每格讀一次：回傳這一格「新按下」的 { r1, r2, l1, l2 } ----
    const states = {};
    function poll(key, pad) {
        const out = { r1: false, r2: false, l1: false, l2: false };
        const id = pad ? (pad._btn ? pad._btn : (pad.index + '|' + pad.id)) : null;
        let s = states[key];
        if (!s || s.id !== id) s = states[key] = { id, prev: {}, armed: {}, count: null };
        if (!pad) return out;
        if (pad._btn) {   // 控制板：解析時已判斷好；第一次讀到只記下目前次數
            const c = pad._btn.count;
            if (s.count) KEYS.forEach(([k]) => { if (c[k] > s.count[k]) out[k] = true; });
            s.count = { r1: c.r1, r2: c.r2, l1: c.l1, l2: c.l2 || 0 };
            return out;
        }
        const b = pad.buttons || [];   // USB 手把
        const v = {};
        KEYS.forEach(([k, i]) => { const x = b[i]; v[k] = !!(x && (x.pressed || x.value > 0.5)); });
        if (v.r1 && v.r2) { v.r1 = false; v.r2 = false; }
        KEYS.forEach(([k]) => {
            if (!s.armed[k]) { if (!v[k]) s.armed[k] = true; }
            else if (v[k] && !s.prev[k]) out[k] = true;
            s.prev[k] = v[k];
        });
        return out;
    }
    // 讀按鍵並在生效時起降（設定面板開著時照樣讀，只是不動作，關閉後才不會補觸發）
    function handle(key, pad, active, act) {
        const o = poll(key, pad);
        if (active && act) {
            if (o.r1) act('takeoff');
            if (o.r2) act('land');
        }
        if (active && o.l2 && onL2) onL2();
        return o;
    }
    // 多人頁：起降某位玩家的無人機；區網連線的玩家電腦改送指令給主機（與鍵盤 T／L 相同）
    // takeoff／land：頁面自己的 triggerTakeoff(rig)／triggerLanding(rig)
    function rigAction(rig, c, takeoff, land) {
        const lan = window.__lan;
        if (lan && lan.isClient && lan.isClient()) { if (lan.cmd) lan.cmd(c); return; }
        if (c === 'takeoff') takeoff(rig); else land(rig);
    }

    // ---- 搖桿設定面板：「按鍵」狀態燈（監看器正在看的那支手把／控制板） ----
    const rows = [];
    function initUI() {
        document.querySelectorAll('#psModeDesc').forEach(modeDesc => {
            const modeRow = modeDesc.parentNode;
            if (!modeRow || modeRow.dataset.padBtnDone) return;
            modeRow.dataset.padBtnDone = '1';
            const row = document.createElement('div');
            row.className = modeRow.className;
            const title = modeRow.querySelector('span');
            const pill = (k, t) => `<span data-pb="${k}" style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;` +
                `border:1px solid rgba(148,163,184,.35);font-size:12px;color:#94a3b8"><i style="width:9px;height:9px;border-radius:50%;background:#334155;display:inline-block"></i>${t}</span>`;
            row.innerHTML = `<span class="${title ? title.className : ''}">按鍵</span>` +
                `<div style="display:flex;gap:6px;flex-wrap:wrap">${pill('r1', 'R1 起飛')}${pill('r2', 'R2 降落')}${pill('l1', 'L1 教練接管')}${window.EXAM_PAGE ? pill('l2', 'L2 口誦') : ''}</div>` +
                `<span class="${modeDesc.className}">控制板第 5、6、7${window.EXAM_PAGE ? '、8' : ''} 個值（只認 1 為按下，可不送）或 USB 手把的 R1、R2、L1${window.EXAM_PAGE ? '、L2' : ''}；按下一次觸發一次，R1、R2 同時按視為沒按</span>`;
            const stickRow = modeRow.parentNode.querySelector('[aria-label="搖桿模式"]');
            const after = stickRow ? stickRow.parentNode : modeRow;
            after.parentNode.insertBefore(row, after.nextSibling);
            rows.push(row);
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI); else initUI();
    let monAt = 0;
    function monitor(pad) {
        const now = performance.now();
        if (!rows.length || now - monAt < 50) return;
        monAt = now;
        KEYS.forEach(([k, b]) => {
            let on = false, dim = false;
            if (pad && pad._btn) {
                on = now - (pad._btn.flash[k] || -1e9) < FLASH_MS || !!pad._btn.prev[k];
                dim = !pad._btn.has[k];
            } else if (pad) {
                const x = (pad.buttons || [])[b];
                on = !!(x && (x.pressed || x.value > 0.5));
            } else dim = true;
            rows.forEach(r => {
                const el = r.querySelector(`[data-pb="${k}"]`);
                if (!el) return;   // 這一頁沒有顯示這個按鍵（L2 只在術科測驗模擬頁顯示）
                el.style.opacity = dim ? '.4' : '';
                el.style.color = on ? '#fbbf24' : '#94a3b8';
                el.style.borderColor = on ? 'rgba(251,191,36,.8)' : 'rgba(148,163,184,.35)';
                el.firstChild.style.background = on ? '#fbbf24' : '#334155';
                el.title = dim ? (pad ? '控制板沒有送這個值' : '尚未連接') : '';
            });
        });
    }

    function setL2(fn) { onL2 = fn; }

    return { boardLine, poll, handle, rigAction, monitor, setL2 };
})();
