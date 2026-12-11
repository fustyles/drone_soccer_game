/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// STICK_MODE：美國手／日本手切換（USB 手把、藍牙控制板、序列埠控制板版的每個遊戲）
//   美國手（預設）：左搖桿 升降＋偏航，右搖桿 前後＋左右
//   日本手：左搖桿 前後＋偏航，右搖桿 升降＋左右
//   控制板送來「左X,左Y,右X,右Y」；切成日本手時，網頁收到資料就自動對調成「左X,右Y,右X,左Y」，
//   之後的校正、飛控都當成美國手處理。USB 手把則在讀出搖桿值後對調兩個 Y 軸，效果相同。
//   設定所有遊戲共用（存在瀏覽器）：手把類在「搖桿設定」（校正）面板的飛行模式下方切換；
//   鍵盤版的觸控虛擬搖桿在遊戲畫面兩個搖桿中間的按鈕切換（STICK_MODE.touchPair 對調兩個搖桿的上下方向）。
// ============================================================
const STICK_MODE = (function () {
    const KEY = 'droneStickMode1';   // 'us'｜'jp'
    let jp = false;
    try { jp = localStorage.getItem(KEY) === 'jp'; } catch (e) {}
    const rows = [];

    // 控制板資料 [左X, 左Y, 右X, 右Y] → 日本手時對調成 [左X, 右Y, 右X, 左Y]
    function board(v) { return jp ? [v[0], v[3], v[2], v[1]] : v; }
    // 搖桿讀值 [左{x,y}, 右{x,y}] → 日本手時對調兩個 Y
    function sticks(s) { return jp ? [{ x: s[0].x, y: s[1].y }, { x: s[1].x, y: s[0].y }] : s; }
    function isJapan() { return jp; }

    function desc() {
        return jp ? '日本手：左搖桿 前後＋偏航，右搖桿 升降＋左右。收到的資料自動對調成「左X,右Y,右X,左Y」，下方監看器顯示對調後（遊戲使用）的功能'
                  : '美國手：左搖桿 升降＋偏航，右搖桿 前後＋左右（控制板資料「左X,左Y,右X,右Y」原樣使用）';
    }
    // ---- 鍵盤版觸控虛擬搖桿：記住左右搖桿位置，日本手時對調兩個 Y 再交給原本的 updateLeftJoy／updateRightJoy ----
    // ent：無人機（drone／rig），用來設定 touchActiveLeft／touchActive（觸控中時，物理不會把該組輸入歸零）
    function touchPair(ent, updL, updR) {
        const st = { L: null, R: null };
        function apply() {
            const L = st.L || [0, 0], R = st.R || [0, 0];
            const any = !!(st.L || st.R);
            // 日本手的升降在右搖桿、前後在左搖桿：任一搖桿按著時，兩組都算觸控中
            ent.touchActiveLeft = any; ent.touchActive = any;
            updL(L[0], R[1]); updR(R[0], L[1]);
        }
        return {
            move(side, x, y) {
                st[side] = [x, y];
                if (jp) apply(); else (side === 'L' ? updL : updR)(x, y);
            },
            // 原本的放開處理（歸零該搖桿）之後呼叫
            end(side) {
                st[side] = null;
                if (!jp) return;
                if (st.L || st.R) { apply(); return; }
                updL(0, 0); updR(0, 0);
                ent.touchActiveLeft = false; ent.touchActive = false;
            },
        };
    }
    const toggles = [];
    function joyLabels() {
        document.querySelectorAll('[id$="joyLeft"] > span, [id$="joyRight"] > span').forEach(sp => {
            if (sp.dataset.stickOrig === undefined) sp.dataset.stickOrig = sp.textContent;
            const left = /joyLeft$/.test(sp.parentNode.id);
            sp.textContent = jp ? (left ? '前後／偏航' : '升降／左右') : sp.dataset.stickOrig;
        });
    }

    function refresh() {
        toggles.forEach(b => { b.textContent = jp ? '日本手' : '美國手'; b.title = '虛擬搖桿：' + (jp ? '日本手（左搖桿 前後＋偏航，右搖桿 升降＋左右）' : '美國手（左搖桿 升降＋偏航，右搖桿 前後＋左右）') + '，點一下切換'; });
        if (toggles.length) joyLabels();
        rows.forEach(r => {
            r.us.setAttribute('aria-pressed', String(!jp));
            r.jp.setAttribute('aria-pressed', String(jp));
            r.desc.textContent = desc();
        });
    }
    function set(mode) {
        jp = mode === 'jp';
        try { localStorage.setItem(KEY, jp ? 'jp' : 'us'); } catch (e) {}
        refresh();
    }

    // 在「搖桿設定」面板的飛行模式那一列下方加上切換列
    function initUI() {
        document.querySelectorAll('#psModeDesc').forEach(modeDesc => {
            const modeRow = modeDesc.parentNode;
            if (!modeRow || modeRow.dataset.stickModeDone) return;
            modeRow.dataset.stickModeDone = '1';
            const row = document.createElement('div');
            row.className = modeRow.className;
            const title = modeRow.querySelector('span');
            const seg = modeRow.querySelector('.ps-seg');
            row.innerHTML =
                `<span class="${title ? title.className : ''}">搖桿模式</span>` +
                `<div class="${seg ? seg.className : 'ps-seg'}" role="group" aria-label="搖桿模式">` +
                `<button type="button" data-stick="us">美國手</button><button type="button" data-stick="jp">日本手</button></div>` +
                `<span class="${modeDesc.className}"></span>`;
            const r = { us: row.querySelector('[data-stick="us"]'), jp: row.querySelector('[data-stick="jp"]'), desc: row.lastElementChild };
            r.us.addEventListener('click', () => set('us'));
            r.jp.addEventListener('click', () => set('jp'));
            rows.push(r);
            modeRow.parentNode.insertBefore(row, modeRow.nextSibling);
        });
        // 鍵盤版（沒有搖桿設定面板）：在每組觸控搖桿中間放一顆切換鈕，只在顯示虛擬搖桿時看得到
        if (!document.getElementById('psModeDesc')) {
            document.querySelectorAll('[id$="touchControls"]').forEach(tc => {
                if (!tc.querySelector('[id$="joyLeft"]') || tc.querySelector('[data-stick-toggle]')) return;
                const b = document.createElement('button');
                b.type = 'button';
                b.dataset.stickToggle = '1';
                b.style.cssText = 'position:absolute;left:50%;bottom:4px;transform:translateX(-50%);pointer-events:auto;z-index:2;' +
                    'padding:4px 12px;border-radius:999px;border:1px solid rgba(148,163,184,.45);background:rgba(2,6,23,.7);color:#e2e8f0;' +
                    "font:600 12px system-ui,'Noto Sans TC','Microsoft JhengHei',sans-serif;white-space:nowrap;touch-action:manipulation";
                b.addEventListener('click', (e) => { e.stopPropagation(); set(jp ? 'us' : 'jp'); b.blur(); });
                tc.appendChild(b);
                toggles.push(b);
            });
        }
        refresh();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI); else initUI();

    return { board, sticks, touchPair, isJapan, set };
})();
