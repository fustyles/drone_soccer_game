/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// 馬達模組（MOTOR）：有刷／無刷馬達、速度檔位、電池壓降、空氣阻力
// 所有遊戲共用同一份（見 tools/shared/motor.js）。
//   · 單人版：B 鍵切換有刷／無刷（需在地面），G 鍵循環速度檔位
//   · 多人版：全隊共用一個設定；鍵盤版用 Shift+B／Shift+G（B、G 是防守機的飛行鍵），控制器版沒有鍵盤飛行鍵，直接用 B／G
//   · AI 控制的無人機使用自己的運動模型，不受本模組影響
// 數值為同級 20cm 球機的典型估計值，尚未以實機校準：
//   maxThrust      滿油門總推力 (N)；0.3kg × 9.8 = 2.94N，無刷推重比約 4.6、有刷約 1.6（懸停油門約 62%）
//   tauUp/tauDown  馬達加速／減速的時間常數 (秒)
//   tauAttitude    機身傾斜到目標角度的時間常數 (秒)；馬達越慢、傾斜越鈍，煞車也越容易滑過頭
//   batterySag     整場（matchSeconds 秒）電池壓降造成的最大推力衰減比例
//   gears          速度檔位：飛控限制的最大傾角、升降速度、偏航速度
// 空氣阻力 = -(LINEAR_DRAG + QUAD_DRAG × 速度) × 速度向量（單位：牛頓）：
//   LINEAR_DRAG 旋翼阻力：旋翼在水平移動時產生、與速度成正比的阻力，小型四軸的主要減速來源；
//               放開搖桿後靠它在數秒內停下（無刷高速約滑 4.8m／4 秒、有刷低速約 1.9m／3.6 秒）
//   QUAD_DRAG   機身與球籠的空氣阻力（與速度平方成正比），限制極速
//   使無刷高速檔（傾角 55°）極速約 25 km/h、有刷高速檔（30°）約 13 km/h
// ============================================================
window.MOTOR = (function () {
    'use strict';
    const PROFILES = {
        brushless: {
            label: '無刷', maxThrust: 13.5, tauUp: 0.03, tauDown: 0.04,
            tauAttitude: 0.08, yawRampSpeed: 6.0,
            batterySag: 0.08, matchSeconds: 180,
            soundBase: 70, soundRange: 260, soundWave: 'sawtooth',
            gears: [
                { label: '低速', tiltDeg: 25, climb: 0.7, yawDeg: 90 },
                { label: '中速', tiltDeg: 40, climb: 1.5, yawDeg: 180 },
                { label: '高速', tiltDeg: 55, climb: 2.5, yawDeg: 270 }
            ]
        },
        brushed: {
            label: '有刷', maxThrust: 4.7, tauUp: 0.08, tauDown: 0.12,
            tauAttitude: 0.25, yawRampSpeed: 3.5,
            batterySag: 0.22, matchSeconds: 180,
            soundBase: 180, soundRange: 420, soundWave: 'square',
            gears: [
                { label: '低速', tiltDeg: 15, climb: 0.5, yawDeg: 60 },
                { label: '中速', tiltDeg: 22, climb: 0.8, yawDeg: 90 },
                { label: '高速', tiltDeg: 30, climb: 1.2, yawDeg: 120 }
            ]
        }
    };
    const LINEAR_DRAG = 0.36, QUAD_DRAG = 0.035;
    const PHYS_STEP = 1 / 480;   // 物理子步長：馬達延遲加上定高 PD 屬於較「硬」的動態，大步長會震盪

    const state = { type: 'brushed', gear: 0 };     // 預設有刷、低速檔
    const entities = [];                              // 由玩家操控、經過本模組物理的無人機
    let cfg = { mode: 'single', notify: null, shiftKeys: false };

    function profile() { return PROFILES[state.type]; }
    function gear() { return profile().gears[state.gear]; }

    // 每個物理步開頭呼叫：把目前設定寫入該機的飛行常數
    function apply(e) {
        if (e.__motor !== true) {
            e.__motor = true;
            e.motorThrust = 0;
            e.flightTime = 0;
            entities.push(e);
        }
        const p = profile(), g = gear(), c = e.constants;
        c.maxThrottleThrust = p.maxThrust;
        c.maxTilt = g.tiltDeg * Math.PI / 180;
        c.yawSpeed = g.yawDeg * Math.PI / 180;
        c.yawRampSpeed = p.yawRampSpeed;
        c.climbRate = g.climb;
        c.linearDrag = LINEAR_DRAG;
        c.quadDrag = QUAD_DRAG;
    }
    // 電池壓降後的實際最大推力
    function effectiveMax(e) {
        const p = profile();
        return p.maxThrust * (1 - p.batterySag * Math.min(1, (e.flightTime || 0) / p.matchSeconds));
    }
    // 馬達實際輸出推力：以一階延遲追趕油門指令，同時累計電池用量
    function thrust(e, dt) {
        const p = profile();
        const cmd = e.input.throttle * effectiveMax(e);
        const tau = cmd > e.motorThrust ? p.tauUp : p.tauDown;
        e.motorThrust += (cmd - e.motorThrust) * (1 - Math.exp(-dt / tau));
        if (e.input.throttle > 0.02) e.flightTime += dt;
        return e.motorThrust;
    }
    // 姿態追趕係數（一階時間常數）
    function attAlpha(dt) { return 1 - Math.exp(-dt / profile().tauAttitude); }
    // 空氣阻力係數（乘上速度向量即為阻力）
    function dragCoef(e) { return LINEAR_DRAG + QUAD_DRAG * e.velocity.length(); }
    // 子步數
    function subSteps(dt) { return Math.max(1, Math.ceil(dt / PHYS_STEP)); }

    // 引擎音：音高跟著馬達實際輸出走，有刷機音色較尖
    function soundFreq(e) {
        const p = profile();
        return p.soundBase + ((e.motorThrust || 0) / p.maxThrust) * p.soundRange;
    }
    function syncWave(osc) { if (osc && osc.type !== profile().soundWave) osc.type = profile().soundWave; }

    function resetAll() { entities.forEach(e => { e.motorThrust = 0; e.flightTime = 0; }); }

    function say(text) {
        try {
            if (cfg.notify) cfg.notify(text, entities);
        } catch (err) { }
    }

    // 切換有刷／無刷：比照實機，所有玩家的無人機都在地面才能換，切換後視為換上新電池
    function toggleType() {
        const airborne = entities.some(e => e.position.y > 0.15 || (e.autoFlightState && e.autoFlightState !== 'none'));
        if (airborne) { say(cfg.mode === 'multi' ? '全隊降落後才能切換馬達類型' : '請先降落再切換馬達類型'); return; }
        state.type = state.type === 'brushless' ? 'brushed' : 'brushless';
        entities.forEach(e => { e.motorThrust = 0; e.flightTime = 0; });
        const p = profile();
        const tw = (p.maxThrust / (0.30 * 9.8)).toFixed(1);
        say(`${cfg.mode === 'multi' ? '全隊' : ''}已切換為${p.label}馬達：推重比 ${tw}，電池已換新`);
        refreshButtons();
    }
    // 循環切換速度檔位（低 → 中 → 高 → 低）；比照實機遙控器，空中也可以切換
    function cycleGear() {
        state.gear = (state.gear + 1) % profile().gears.length;
        const g = gear();
        say(`${cfg.mode === 'multi' ? '全隊' : ''}速度檔位：${g.label}（最大傾角 ${g.tiltDeg}°）`);
        refreshButtons();
    }

    // ---------------- 介面（執行時建立，只用行內樣式與既有 class）----------------
    const COLORS = { motor: '#fbbf24', gear: '#22d3ee' };
    const buttons = [];
    function keyHint(k) { return cfg.shiftKeys ? 'Shift+' + k : k; }
    function makeButton(templateBtn, kind) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = templateBtn.className;
        b.style.width = 'auto';
        b.style.paddingLeft = '8px';
        b.style.paddingRight = '8px';
        b.style.color = COLORS[kind];
        b.style.whiteSpace = 'nowrap';
        b.title = kind === 'motor' ? `切換有刷／無刷馬達（${keyHint('B')}，需在地面）` : `切換速度檔位（${keyHint('G')}）`;
        b.dataset.motorKind = kind;
        b.addEventListener('click', (ev) => { ev.stopPropagation(); kind === 'motor' ? toggleType() : cycleGear(); b.blur(); });
        buttons.push(b);
        return b;
    }
    function refreshButtons() {
        buttons.forEach(b => {
            const text = b.dataset.motorKind === 'motor' ? profile().label : gear().label;
            const key = b.dataset.motorKind === 'motor' ? keyHint('B') : keyHint('G');
            const html = `<span style="font-size:10px;font-weight:600" class="tech-font">${text}<span class="kb-only"> (${key})</span></span>`;
            if (b.innerHTML !== html) b.innerHTML = html;
        });
    }
    function hintHTML() {
        return `<span style="color:${COLORS.motor};font-weight:700">${keyHint('B')}</span> 切換有刷／無刷馬達（${cfg.mode === 'multi' ? '全隊共用，需全隊在地面' : '需在地面'}）　` +
            `<span style="color:${COLORS.gear};font-weight:700">${keyHint('G')}</span> 切換速度檔位（低／中／高）`;
    }
    function infoBox() {
        const d = document.createElement('div');
        d.className = 'tech-font';
        d.style.cssText = 'margin:8px auto 12px;padding:8px 10px;max-width:640px;text-align:left;font-size:11px;line-height:1.6;color:#94a3b8;' +
            'background:rgba(15,23,42,.8);border:1px solid rgba(245,158,11,.25);border-radius:8px';
        d.innerHTML =
            `<div style="color:${COLORS.motor};font-weight:700;margin-bottom:2px">馬達類型與速度檔位<span class="kb-only">（${keyHint('B')}／${keyHint('G')}）</span>　<span style="color:#94a3b8;font-weight:400">預設：有刷・低速</span></div>` +
            `<div><span style="color:#67e8f9">無刷</span>：推重比約 4.6、加減速快、煞車停得準、整場推力衰減小</div>` +
            `<div><span style="color:#fcd34d">有刷</span>：推重比約 1.6、傾斜慢、煞車易滑過頭、後半場推力明顯下降</div>` +
            `<div style="margin-top:2px"><span style="color:${COLORS.gear};font-weight:700">速度檔位</span>：限制最大傾角與升降速度。無刷 低 25°／中 40°／高 55°，有刷 低 15°／中 22°／高 30°</div>` +
            (cfg.mode === 'multi' ? '<div style="margin-top:2px">多人對戰時全隊共用同一個設定；AI 無人機不受影響。</div>' : '');
        return d;
    }
    function textOf(el) { return (el.textContent || '').replace(/\s+/g, ''); }

    function initUI() {
        // 1. 切換按鈕：多人版放在全域按鈕列（btnMuteAll）旁；單人版放在靜音按鈕旁。
        //    多人分割畫面若只有各面板自己的按鈕列（面板很窄、放不下），不加按鈕，用切換鍵與面板上的狀態標籤
        const anchors = [];
        const muteAll = document.getElementById('btnMuteAll');
        if (muteAll) anchors.push(muteAll);
        else if (cfg.mode === 'single') document.querySelectorAll('[id$="btnSound"]').forEach(el => anchors.push(el));
        anchors.forEach(a => {
            if (!a.parentNode) return;
            a.parentNode.insertBefore(makeButton(a, 'motor'), a);
            a.parentNode.insertBefore(makeButton(a, 'gear'), a);
            const cs = getComputedStyle(a.parentNode);
            if (cs.display === 'flex') a.parentNode.style.flexWrap = 'wrap';
        });
        refreshButtons();

        // 2. 開場說明：在「按任意鍵開始」提示前加上按鍵說明；有開場畫面的再加一塊馬達說明
        const startHints = Array.from(document.querySelectorAll('p.kb-only')).filter(p => /任意鍵/.test(p.textContent));
        startHints.forEach(p => {
            const h = document.createElement('p');
            h.className = 'kb-only tech-font';
            h.style.cssText = 'font-size:10px;color:#94a3b8;margin-top:6px;line-height:1.5';
            h.innerHTML = hintHTML();
            p.parentNode.insertBefore(h, p);
        });
        const launch = document.getElementById('btnLaunch') || document.getElementById('btnStart');
        if (launch && launch.parentNode) launch.parentNode.insertBefore(infoBox(), launch);

        // 3. 按鍵清單：在「靜音切換」那一項後面加上 B／G（開場清單與右下操作指南）
        if (cfg.mode === 'single') {
            document.querySelectorAll('li').forEach(li => {
                if (!/靜音切換/.test(li.textContent) || li.dataset.motorDone) return;
                li.dataset.motorDone = '1';
                [['B', '切換有刷／無刷馬達（需在地面）', COLORS.motor], ['G', '切換速度檔位（低／中／高）', COLORS.gear]].reverse().forEach(([k, t, col]) => {
                    const n = document.createElement('li');
                    const keySpan = li.querySelector('span');
                    n.innerHTML = `<span class="${keySpan ? keySpan.className : ''}" style="color:${col}">${k}</span> ${t}`;
                    li.parentNode.insertBefore(n, li.nextSibling);
                });
            });
            document.querySelectorAll('span').forEach(sp => {
                if (textOf(sp) !== '靜音切換：' || sp.children.length) return;
                const row = sp.parentNode;
                if (!row || row.dataset.motorDone) return;
                row.dataset.motorDone = '1';
                const keyEl = row.querySelectorAll('span')[1];
                [['B', '切換有刷／無刷（需在地面）：', COLORS.motor], ['G', '速度檔位（低／中／高）：', COLORS.gear]].forEach(([k, t, col]) => {
                    const n = row.cloneNode(false);
                    n.innerHTML = `<span>${t}</span><span class="${keyEl ? keyEl.className : ''}" style="color:${col}">${k}</span>`;
                    row.parentNode.insertBefore(n, row);
                });
            });
        }
    }

    // 每格更新：在遙測區旁顯示「無刷 · 中速 · 電量 87%」
    // where = 'before'：放在 anchor 前；'after'：放在 anchor 後
    function hud(e, anchor, where) {
        if (!anchor || !e || !e.__motor) return;   // 只顯示玩家操控（經過本模組物理）的無人機
        let badge = e.__motorBadge;
        if (!badge || !badge.isConnected) {
            badge = document.createElement('span');
            badge.className = 'tech-font';
            badge.style.cssText = 'font-size:9px;padding:1px 6px;border-radius:9999px;white-space:nowrap;margin:0 4px;display:inline-block';
            if (where === 'after') anchor.parentNode.insertBefore(badge, anchor.nextSibling);
            else anchor.parentNode.insertBefore(badge, anchor);
            e.__motorBadge = badge;
        }
        const p = profile();
        const batt = Math.max(0, Math.round(100 * (1 - (e.flightTime || 0) / p.matchSeconds)));
        const text = `${p.label} · ${gear().label} · 電量 ${batt}%`;
        if (badge.textContent !== text) badge.textContent = text;
        const brushed = state.type === 'brushed';
        const col = brushed ? '#fcd34d' : '#67e8f9';
        if (badge.style.color !== col) {
            badge.style.color = col;
            badge.style.background = brushed ? 'rgba(245,158,11,.1)' : 'rgba(6,182,212,.1)';
            badge.style.border = '1px solid ' + (brushed ? 'rgba(245,158,11,.3)' : 'rgba(6,182,212,.3)');
        }
    }

    // ---------------- 鍵盤 ----------------
    function onKey(e) {
        if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        const isB = e.code === 'KeyB', isG = e.code === 'KeyG';
        if (!isB && !isG) return;
        if (cfg.shiftKeys && !e.shiftKey) return;   // 鍵盤多人版：B、G 是防守機飛行鍵，要按 Shift
        if (isB) toggleType(); else cycleGear();
        if (cfg.shiftKeys) { e.preventDefault(); e.stopImmediatePropagation(); }
    }

    // 執行中切換 B／G 是否要按 Shift（單人頁開啟教練機模式時，B、G 是教練飛行鍵）
    function setShiftKeys(on) {
        cfg.shiftKeys = !!on;
        buttons.forEach(b => {
            b.title = b.dataset.motorKind === 'motor' ? `切換有刷／無刷馬達（${keyHint('B')}，需在地面）` : `切換速度檔位（${keyHint('G')}）`;
        });
        refreshButtons();
    }

    function setup(options) {
        cfg = Object.assign(cfg, options || {});
        window.addEventListener('keydown', onKey, true);
        const run = () => setTimeout(initUI, 0);
        if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
    }

    return {
        PROFILES, state, profile, gear, apply, effectiveMax, thrust, attAlpha, dragCoef, subSteps,
        soundFreq, syncWave, resetAll, toggleType, cycleGear, hud, setup, setShiftKeys, entities
    };
})();
