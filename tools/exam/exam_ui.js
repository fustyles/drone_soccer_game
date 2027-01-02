/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// 多旋翼機術科測驗模擬：選單、任務提示、檢查表、任務規劃、問答、報告表與整體流程
// ============================================================
(function (EX) {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pick = (a) => a[Math.floor(Math.random() * a.length)];

    const LEVELS = {
        b2: { name: '基本級（未達 2 公斤）', short: '基本級 I（未達 2 公斤）', field: 'small', craft: 'mini', notes: ['general', 'position'] },
        b1: { name: '基本級（級別 I，2 公斤以上）', short: '基本級（無人多旋翼機）', field: 'large', craft: 'big', notes: ['general', 'position'] },
        g1: { name: '高級第一組', short: '高級第一組', field: 'large', craft: 'choose', notes: ['general', 'agri', 'fish'] },
        g2: { name: '高級第二組', short: '高級第二組', field: 'large', craft: 'choose', notes: ['general', 'agri', 'fish'] },
        g3: { name: '高級第三組', short: '高級第三組', field: 'large', craft: 'choose', notes: ['general'] },
        // 屆期換證（25 公斤以上）：場地依考試機重量級距（級別 II 用圖 12、級別 III 用圖 13），限手動／姿態模式、15 分鐘
        rn: { name: '屆期換證（25 公斤以上）', short: '屆期換證（無人多旋翼機）', field: 'byCraft', craft: 'heavy', notes: ['general'], limit: 15 },
    };
    const limitMin = (lv) => (LEVELS[lv] && LEVELS[lv].limit) || 30;   // 應考時限（分鐘）
    const NOTES = {
        general: { name: '一般測驗', desc: '手動／姿態模式（不受定位系統輔助維持水平位置）' },
        position: { name: '定位模式（註記）', desc: '全程以定位模式執行；操作證註記「定位模式」' },
        agri: { name: '農用（註記）', desc: '全程以定位模式執行；註記「僅限農務作業使用」' },
        fish: { name: '漁釣（註記）', desc: '全程以定位模式執行，免測設定飛行任務與任務模式飛行' },
    };
    EX.LEVELS = LEVELS;

    // ---------------- 語音、提示 ----------------
    EX.voice = true;
    let zhVoice = null;
    function pickVoice() {
        try {
            const vs = speechSynthesis.getVoices();
            zhVoice = vs.find(v => /zh[-_]TW/i.test(v.lang)) || vs.find(v => /zh/i.test(v.lang)) || null;
        } catch (e) { zhVoice = null; }
    }
    try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch (e) { /* 不支援語音 */ }
    EX.speak = function (text) {
        if (!EX.voice) return;
        try {
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'zh-TW'; if (zhVoice) u.voice = zhVoice; u.rate = 1.05;
            speechSynthesis.speak(u);
        } catch (e) { /* 不支援語音 */ }
    };
    EX.say = function (text) { if (typeof showSystemNotification === 'function') showSystemNotification(text); };
    let bannerT = 0;
    EX.banner = function (text, cls, ms) {
        const b = $('exBanner'); if (!b) return;
        b.textContent = text; b.className = 'show ' + (cls || '');
        clearTimeout(bannerT); bannerT = setTimeout(() => { b.className = ''; }, ms || 2200);
    };
    let hintAt = 0, hintMsg = '';
    EX.hint = function (msg) { if (performance.now() - hintAt > 2500 || msg !== hintMsg) { hintAt = performance.now(); hintMsg = msg; } };

    // ---------------- 口誦 ----------------
    EX.waitCall = null;          // 'go'（3、2、1、Go）或 'end'（結束）
    let pendingCall = false;
    EX.takeCall = function () { if (pendingCall) { pendingCall = false; return true; } return false; };
    EX.call = function () {
        if (anyModalOpen()) return;
        const R = EX.R;
        if (!R) return;
        if (EX.waitCall === 'go') { EX.banner('「3、2、1、Go」', 'good', 1300); EX.speak('3，2，1，Go'); }
        else if (EX.waitCall === 'end') { EX.banner('「結束」', 'good', 1300); EX.speak('結束'); }
        else { EX.banner('（現在不需要口誦）', '', 1000); return; }
        pendingCall = true;
    };

    // ---------------- 執行狀態 ----------------
    EX.R = null;
    EX.addFault = function (msg) {
        const it = EX.R && EX.R.item;
        if (!it || it.faults.includes(msg)) return;
        it.faults.push(msg);
        if (EX.R.mode === 'practice') { EX.say('✗ ' + msg); }
    };
    function anyModalOpen() { return !!document.querySelector('.ex-modal:not([hidden])'); }
    function setLock(on) { EX.locked = on; }

    function placeDrone(airborne) {
        drone.position.set(0, airborne ? 1.6 : 0.10, 0);   // 離地 1.5 公尺
        drone.velocity.set(0, 0, 0);
        drone.rotation.set(0, Math.PI, 0);
        drone.currentPitch = 0; drone.currentRoll = 0; drone.currentYawRate = 0;
        drone.targetAltitude = airborne ? 1.6 : 0.10;
        drone.autoFlightState = 'none';
        drone.gpAltArmed = false;
        const hover = drone.constants.gravity * drone.constants.mass;
        drone.motorThrust = airborne ? hover : 0;
        drone.input.throttle = airborne ? 0.6 : 0;
        if (drone.mesh) { drone.mesh.position.copy(drone.position); drone.mesh.rotation.set(0, Math.PI, 0); }
        EX.clearCrash();
    }

    function startRun(opt) {
        const L = LEVELS[opt.level];
        EX.craftKey = L.craft === 'choose' ? opt.craft : L.craft === 'heavy' ? (opt.craft === 'xheavy' ? 'xheavy' : 'heavy') : L.craft;
        EX.fieldKey = L.field === 'byCraft' ? EX.craftKey : L.field;   // 屆期換證：級別 II → heavy 場地、級別 III → xheavy 場地
        EX.setWind(opt.wind);
        EX.sunElev = opt.sun || 60;
        EX.voice = opt.voice;
        EX.buildField();
        EX.buildCraftModel();
        EX.setSunElevation(EX.sunElev);
        EX.positionMode = opt.flightMode === 'position';
        EX.strictView = opt.mode === 'exam';
        document.body.classList.toggle('ex-strict', opt.mode === 'exam');
        EX.setView('pilot');
        placeDrone(false);
        let items = EX.buildItems(opt.level, opt.note);
        if (opt.mode === 'practice') {
            if (opt.item === 'free') items = [{ key: 'free', kind: 'free', title: '自由飛行（顯示所有航線）' }];
            else items = items.filter(i => i.key === opt.item);
        }
        items.forEach(i => { i.faults = []; i.grade = null; });
        EX.R = {
            mode: opt.mode, level: opt.level, note: opt.note, opt, items, idx: -1, item: null, major: null,
            t0: null, startClock: new Date(), endClock: null, timeUp: false
        };
        if (opt.mode === 'exam') openBrief(); else nextItem();
    }
    EX.startRun = startRun;

    function nextItem() {
        const R = EX.R;
        R.idx++;
        clearGuides();
        if (R.idx >= R.items.length) return finishRun();
        const it = R.items[R.idx];
        R.item = it; it.faults = [];
        if (R.mode === 'exam' && it.kind !== 'check' && !R.t0) R.t0 = performance.now();   // 應考時間自「設定飛行任務」起算
        if (it.exempt) return complete(it, 'N', it.exempt);
        if (it.kind === 'na') return complete(it, 'N', it.naText);
        if (it.kind === 'check') { setLock(true); return openCheck(it); }
        if (it.kind === 'plan') { setLock(true); return openPlan(it); }
        if (it.kind === 'quiz') { setLock(true); return openQuiz(it); }
        if (it.kind === 'free') { setLock(false); placeDrone(false); drawGuides(allGuideSteps()); it.phase = 'free'; return; }
        beginFlight(it);
    }

    function beginFlight(it) {
        const R = EX.R;
        it.steps_ = it.steps();
        it.si = -1; it.st = null; it.phase = 'ready'; it.readyT = 0;
        if (R.mode === 'practice') {
            placeDrone(!it.fromGround && it.key !== 'hover4');
            drawGuides(it.steps_);
        } else if (it.fromGround && drone.position.y > 0.2) {
            EX.say('本項目須自起降點 H 起飛：請先降落於 H 點');
        }
        setLock(false);
        EX.waitCall = 'go';
        EX.speak('請執行，' + it.title.replace(/（.*?）/g, ''));
        if (R.mode === 'exam' && it.emergency) R.emergAt = 6 + Math.random() * 10;
        it.anchor = { x: drone.position.x, z: drone.position.z, y: drone.position.y };
    }
    function nextStep(it) {
        if (it.st && it.steps_[it.si].done) it.steps_[it.si].done();
        it.si++;
        if (it.si >= it.steps_.length) {
            it.phase = 'end'; it.endT = 0; EX.waitCall = 'end';
            EX.speak('請口誦結束');
            return;
        }
        it.st = {};
        it.steps_[it.si].init(it.st);
        highlightGuide(it.si);
    }
    function tickFlight(it, dt) {
        const R = EX.R;
        if (it.phase === 'ready') {
            it.readyT += dt;
            const moved = Math.hypot(drone.position.x - it.anchor.x, drone.position.z - it.anchor.z) > 0.6 || Math.abs(drone.position.y - it.anchor.y) > 0.4;
            if (EX.takeCall()) { it.phase = 'run'; EX.waitCall = null; nextStep(it); return; }
            if (moved) {
                if (R.mode === 'exam') EX.addFault('未口誦「3、2、1、Go」即開始動作');
                it.phase = 'run'; EX.waitCall = null; nextStep(it);
            }
            return;
        }
        if (it.phase === 'run') {
            const step = it.steps_[it.si];
            // 緊急返航：五邊飛行的第二邊以後，隨機時間下達
            if (it.emergency && !it.emergOn && it.si >= 2) {
                it.emergClock = (it.emergClock || 0) + dt;
                if (it.emergClock > (R.emergAt || 8)) {
                    it.emergOn = true;
                    if (step.done) step.done();
                    it.steps_ = it.steps_.slice(0, it.si).concat([EX.emergencyStep()]);
                    it.st = {}; it.steps_[it.si].init(it.st);
                    clearGuides(); return;
                }
            }
            if (step.tick(it.st, dt)) nextStep(it);
            return;
        }
        if (it.phase === 'end') {
            it.endT += dt;
            if (EX.takeCall()) { EX.waitCall = null; return complete(it); }
            if (it.endT > 15) {
                if (R.mode === 'exam') EX.addFault('完成後未口誦「結束」');
                EX.waitCall = null; return complete(it);
            }
        }
    }

    function complete(it, grade, note) {
        const R = EX.R;
        EX.countShow = null; EX.progress = null; EX.waitCall = null;
        it.grade = grade || (it.faults.length ? 'U' : 'S');
        it.note = note || '';
        it.phase = 'done';
        if (R.mode === 'practice') { showResult(it); return; }
        if (it.grade === 'S') EX.banner('本項完成', 'good', 1400);
        else if (it.grade === 'U') EX.banner('本項完成', '', 1400);
        setTimeout(() => { if (EX.R === R && !R.done) nextItem(); }, it.kind === 'flight' ? 1600 : 300);
    }
    function finishRun() {
        const R = EX.R;
        if (R.done) return;
        R.done = true; R.endClock = new Date();
        setLock(true);
        EX.waitCall = null; EX.countShow = null;
        clearGuides();
        if (R.mode === 'exam') openReport(); else openMenu();
    }

    EX.onMajor = function (kind, msg) {
        const R = EX.R;
        if (!R || R.done || R.major) { if (!R || R.mode === 'practice' || !R.major) EX.banner(msg, 'bad', 2500); return; }
        const it = R.item;
        if (!it || (it.kind !== 'flight' && it.kind !== 'free')) return;
        if (it.kind === 'free') { EX.banner(msg, 'bad', 2500); return; }
        R.major = { kind, msg };
        EX.addFault('重大違失：' + msg);
        EX.banner('重大違失：' + msg, 'bad', 3500);
        EX.speak('重大違失');
        if (!EX.crashed) { drone.targetAltitude = 0.10; drone.autoFlightState = 'landing'; }
        setTimeout(() => {
            if (EX.R !== R || R.done) return;
            if (it.phase !== 'done') complete(it, 'U');
            if (R.mode === 'exam') finishRun();
        }, 2500);
    };

    // ---------------- 每格更新 ----------------
    let panelT = 0;
    EX.update = function (delta) {
        EX.updateCore(delta);
        const R = EX.R;
        if (R && !R.done && R.item) {
            const it = R.item;
            if (it.kind === 'flight' && it.phase !== 'done' && !R.major) tickFlight(it, delta);
            if (it.kind === 'free' && EX.takeCall()) { /* 自由飛行不需要口誦 */ }
            // 教練（測驗官）接管：重大違失
            try {
                if (it.kind === 'flight' && it.phase === 'run' && typeof COACH !== 'undefined' && COACH.enabled &&
                    ['pitch', 'roll', 'yaw', 'throttle'].some(a => COACH.owns(a))) EX.major('assist', '需由測驗官從旁協助（教練接管）');
            } catch (e) { /* 沒有教練模組 */ }
            // 應考時限 30 分鐘（設定飛行任務另限 10 分鐘，在規劃畫面計時）
            if (R.mode === 'exam' && R.t0 && !R.timeUp && performance.now() - R.t0 > limitMin(R.level) * 60 * 1000) {
                R.timeUp = true;
                if (R.item) EX.addFault(`超過應考時限 ${limitMin(R.level)} 分鐘`);
                R.items.forEach(i => { if (!i.grade && i !== R.item) { i.grade = 'N'; i.note = '超過應考時限未執行'; } });
                if (R.item && !R.item.grade) R.item.grade = 'U';
                finishRun();
            }
        }
        panelT -= delta;
        if (panelT <= 0) { panelT = 0.12; renderPanel(); }
        renderCount();
        const cb = $('exCall');
        if (cb) cb.classList.toggle('show', !!EX.waitCall && !anyModalOpen());
        if (cb && EX.waitCall) cb.textContent = EX.waitCall === 'go' ? '口誦「3、2、1、Go」（Enter／L2）' : '口誦「結束」（Enter／L2）';
    };
    function fmtTime(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    function renderPanel() {
        const p = $('examPanel'); if (!p) return;
        const R = EX.R;
        if (!R) { p.innerHTML = '<div class="ex-lv">術科測驗模擬</div><div class="ex-item">請選擇測驗級別</div>'; return; }
        const it = R.item;
        let ins = '', sub = '';
        if (R.done) ins = '測驗結束';
        else if (!it) ins = '任務提示中';
        else if (it.kind === 'free') ins = '自由飛行：地面與空中的青色線是各項目的航線，可以隨意練習。';
        else if (it.kind !== 'flight') ins = '請在對話框中作答';
        else if (it.phase === 'ready') ins = `監評：請執行「${it.title}」。準備好後口誦「3、2、1、Go」開始。`;
        else if (it.phase === 'run') ins = it.steps_[it.si].text;
        else if (it.phase === 'end') ins = '完成！請口誦「結束」，靜候監評人員指示。';
        if (EX.countShow) sub = `讀秒：${Math.min(EX.countShow.total, Math.floor(EX.countShow.n))} / ${EX.countShow.total} 秒`;
        else if (EX.progress !== null && EX.progress !== undefined) sub = `盤旋進度 ${Math.round(EX.progress * 100)}%`;
        if (EX.hintText) sub = EX.hintText;
        else if (performance.now() - hintAt < 2500 && hintMsg) sub = hintMsg;
        const w = EX.wind, lv = LEVELS[R.level];
        const timeTxt = R.mode === 'exam' && R.t0 ? `剩餘 ${fmtTime(limitMin(R.level) * 60 * 1000 - (performance.now() - R.t0))}` : (R.mode === 'exam' ? '應考時間尚未起算' : '練習模式');
        const faults = it && it.faults ? it.faults.slice(-3) : [];
        const mode = EX.positionMode ? '定位模式' : '姿態模式';
        p.innerHTML = `<div class="ex-lv">${esc(lv.name)}・${R.mode === 'exam' ? '模擬考' : '單項練習'}・${mode}</div>` +
            `<div class="ex-item">${esc(it ? it.title : '')}</div>` +
            `<div class="ex-ins">${esc(ins)}</div>` + (sub ? `<div class="ex-sub">${esc(sub)}</div>` : '') +
            `<div class="ex-row"><span>${esc(timeTxt)}</span><span>風：${w.speed.toFixed(1)} m/s 從${esc(EX.windFromText())}吹來</span></div>` +
            (faults.length ? `<div class="ex-faults">${faults.map(f => `<div>${esc(f)}</div>`).join('')}</div>` : '') +
            `<div class="ex-btns">` +
            (R.mode === 'practice' && it && !R.done ? `<button class="ex-b" data-ex="retry">重來</button>` : '') +
            `<button class="ex-b" data-ex="call">口誦</button>` +
            `<button class="ex-b ${R.mode === 'exam' ? 'warn' : ''}" data-ex="menu">${R.mode === 'exam' ? '放棄測驗' : '選單'}</button></div>`;
    }
    function renderCount() {
        const el = $('exCount'); if (!el) return;
        if (EX.countShow) {
            el.style.display = 'block';
            el.innerHTML = `${Math.min(EX.countShow.total, Math.floor(EX.countShow.n))}<small>讀秒（需 ${EX.countShow.total} 秒）</small>`;
        } else el.style.display = 'none';
    }
    // 讀秒唸出來（每整秒一次）
    let lastSpoken = -1;
    setInterval(() => {
        if (!EX.countShow) { lastSpoken = -1; return; }
        const n = Math.floor(EX.countShow.n);
        if (n !== lastSpoken && n >= 1 && n <= EX.countShow.total) { lastSpoken = n; EX.speak(String(n)); }
        if (n === 0) lastSpoken = 0;
    }, 100);

    // ---------------- 練習輔助線 ----------------
    const GUIDE_COLOR = 0x22d3ee, GUIDE_ON = 0xfde047;
    let guideObjs = [];
    function clearGuides() {
        const g = EX.guideGroup; if (!g) return;
        while (g.children.length) g.remove(g.children[0]);
        guideObjs = [];
    }
    function tube(points, color) {
        const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0);
        return new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), 0.022, 6, false),   // 細一點，不搶畫面
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }));
    }
    function drawGuides(steps) {
        clearGuides();
        if (!EX.R || EX.R.mode !== 'practice') return;
        const g = EX.guideGroup;
        steps.forEach((s, i) => {
            const gd = s.guide; if (!gd) { guideObjs.push(null); return; }
            let obj = null;
            if (gd.type === 'seg') {
                const a = EX.P(gd.a[0], gd.a[1], gd.alt), b = EX.P(gd.b[0], gd.b[1], gd.alt);
                obj = tube([a, a.clone().lerp(b, 0.5), b], GUIDE_COLOR);
            } else if (gd.type === 'circle') {
                const pts = [];
                for (let k = 0; k <= 48; k++) { const t = k / 48 * Math.PI * 2; pts.push(EX.P(gd.c[0] + Math.cos(t) * gd.R, gd.c[1] + Math.sin(t) * gd.R, gd.alt)); }
                obj = tube(pts, GUIDE_COLOR);
            } else if (gd.type === 'point') {
                obj = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 32), new THREE.MeshBasicMaterial({ color: GUIDE_COLOR, transparent: true, opacity: 0.85 }));
                obj.rotation.x = Math.PI / 2;
                obj.position.copy(EX.P(gd.at[0], gd.at[1], 0.03));   // 懸停點標示貼在地面（浮在 1.5 公尺會跟應考人眼睛同高，排成一條線擋住視線）
            }
            if (obj) g.add(obj);
            guideObjs.push(obj);
        });
    }
    function highlightGuide(i) {
        guideObjs.forEach((o, k) => { if (o) { o.material.color.setHex(k === i ? GUIDE_ON : GUIDE_COLOR); o.material.opacity = k === i ? 0.95 : 0.35; } });
    }
    function allGuideSteps() {
        const out = [];
        EX.buildItems(EX.R.level, EX.R.note).forEach(i => { if (i.kind === 'flight') out.push(...i.steps()); });
        return out;
    }

    // ---------------- 對話框 ----------------
    function modal(id, html) {
        let m = $(id);
        if (!m) { m = document.createElement('div'); m.id = id; m.className = 'ex-modal'; document.body.appendChild(m); }
        m.innerHTML = `<div class="ex-card">${html}</div>`;
        m.hidden = false;
        return m;
    }
    function closeModal(id) { const m = $(id); if (m) m.hidden = true; }

    // ----- 選單 -----
    const menuState = { level: 'b2', note: 'general', mode: 'exam', item: 'hover4', wind: 'light', craft: 'big', hcraft: 'heavy', flightMode: 'attitude', voice: true, sun: 60 };
    try { Object.assign(menuState, JSON.parse(localStorage.getItem('examMenu1') || '{}')); } catch (e) { /* 沒有記錄 */ }
    function openMenu() {
        setLock(true);
        EX.waitCall = null; EX.countShow = null;
        if (!LEVELS[menuState.level]) menuState.level = 'b2';
        const S = menuState, L = LEVELS[S.level];
        if (!L.notes.includes(S.note)) S.note = 'general';
        const items = EX.buildItems(S.level, S.note).filter(i => i.kind !== 'na');
        if (S.item !== 'free' && !items.some(i => i.key === S.item)) S.item = items.find(i => i.kind === 'flight').key;
        const opt = (group, val, title, desc, on, disabled) =>
            `<button class="ex-opt${on ? ' on' : ''}" data-g="${group}" data-v="${val}"${disabled ? ' disabled' : ''}><b>${esc(title)}</b>${desc ? `<span>${esc(desc)}</span>` : ''}</button>`;
        const html =
            `<h2>多旋翼機術科測驗模擬</h2><p class="muted">依交通部民用航空局 AC 107-005D「遙控無人機術科測驗規範」（114 年 3 月 31 日起適用，115 年 1 月 21 日勘誤）。</p>` +
            `<h3>測驗級別</h3><div class="ex-grid">` +
            Object.entries(LEVELS).map(([k, v]) => opt('level', k, v.name, k === 'b2' ? '15 m × 15 m 場地' : k === 'rn' ? '四面停懸、8 字、矩形、五邊；15 分鐘內完成' : '30 m × 23 m 場地＋空域', S.level === k)).join('') + `</div>` +
            (L.craft === 'choose' ? `<h3>考試機重量級距</h3><div class="ex-grid">${opt('craft', 'mini', '未達 2 公斤（Ia2）', '小型機，反應快', S.craft === 'mini')}${opt('craft', 'big', '2～25 公斤（Ia／Ib）', '軸距 100 公分，慣性大', S.craft === 'big')}</div>` : '') +
            (L.craft === 'heavy' ? `<h3>持有操作證的重量級距</h3><div class="ex-grid">${opt('hcraft', 'heavy', '級別 II（25～150 公斤）', '軸距 180 公分；45 m × 34 m 場地、120 m × 30 m 空域', S.hcraft !== 'xheavy')}${opt('hcraft', 'xheavy', '級別 III（150 公斤以上）', '軸距 260 公分；60 m × 46 m 場地、160 m × 40 m 空域', S.hcraft === 'xheavy')}</div>` : '') +
            `<h3>測驗註記</h3><div class="ex-grid">` + L.notes.map(n => opt('note', n, NOTES[n].name, NOTES[n].desc, S.note === n)).join('') + `</div>` +
            `<h3>模式</h3><div class="ex-grid">${opt('mode', 'exam', '模擬考', '依正式順序考完，自動評分並產生報告表', S.mode === 'exam')}${opt('mode', 'practice', '單項練習', '顯示航線、即時提示，可重來', S.mode === 'practice')}</div>` +
            (S.mode === 'practice' ? `<h3>練習項目</h3><div class="ex-grid">` + items.map(i => opt('item', i.key, i.title, '', S.item === i.key)).join('') +
                opt('item', 'free', '自由飛行', '顯示所有航線、不評分', S.item === 'free') + `</div>` +
                (L.limit ? '' : `<h3>飛行模式</h3><div class="ex-grid">${opt('flightMode', 'attitude', '姿態模式', '會定高；放開搖桿會隨風飄、有慣性', S.flightMode === 'attitude')}${opt('flightMode', 'position', '定位模式', '放開搖桿自動煞停懸停', S.flightMode === 'position')}</div>`) : '') +
            `<h3>現場風況</h3><div class="ex-grid">` + Object.entries(EX.WIND).map(([k, v]) => opt('wind', k, v.label, '', S.wind === k)).join('') + `</div>` +
            `<h3>陽光仰角</h3><div class="ex-grid">` + EX.SUN_OPTIONS.map(([d, t]) => opt('sun', String(d), t, d <= 30 ? '陽光偏暖、影子長' : d >= 80 ? '影子幾乎在正下方' : '', +S.sun === d)).join('') + `</div>` +
            `<h3>語音</h3><div class="ex-grid">${opt('voice', '1', '開啟', '監評指示、讀秒、口誦', S.voice)}${opt('voice', '0', '關閉', '', !S.voice)}</div>` +
            `<div class="ex-actions"><button class="ex-b pri" data-ex="go">開始</button></div>`;
        const m = modal('exMenu', html);
        m.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
            const g = b.dataset.g, v = b.dataset.v;
            S[g] = g === 'voice' ? v === '1' : g === 'sun' ? +v : v;
            if (g === 'sun') EX.setSunElevation(+v);   // 選單背後的考場立即換成新的陽光
            try { localStorage.setItem('examMenu1', JSON.stringify(S)); } catch (e) { /* 無法儲存 */ }
            openMenu();
        });
        m.querySelector('[data-ex="go"]').onclick = () => {
            closeModal('exMenu');
            const L2 = LEVELS[S.level];
            // 屆期換證限以手動／姿態模式執行（練習也一樣）
            const fm = (S.mode === 'exam' || L2.limit) ? (S.note === 'general' ? 'attitude' : 'position') : S.flightMode;
            const craft = L2.craft === 'choose' ? S.craft : L2.craft === 'heavy' ? (S.hcraft === 'xheavy' ? 'xheavy' : 'heavy') : L2.craft;
            startRun({ level: S.level, note: S.note, mode: S.mode, item: S.item, wind: S.wind, voice: S.voice, flightMode: fm, craft, sun: +S.sun || 60 });
        };
    }
    EX.openMenu = openMenu;

    // ----- 任務提示（模擬考） -----
    function specTable(spec) {
        const rows = [['載具類型／型式', spec.type + '／' + spec.model], ['最大起飛總重', spec.mtow], ['酬載重量', spec.payload], ['重心位置', spec.cg],
            ['螺旋槳規格', spec.prop], ['軸距', spec.wheelbase], ['動力規格', spec.power], ['電池規格', spec.battery], ['遙控設備與頻率', spec.radio], ['滯空時間', spec.endurance]];
        return `<table class="ex-spec">${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>`;
    }
    function openBrief() {
        const R = EX.R, L = LEVELS[R.level], C = EX.craft();
        const strong = EX.wind.level === 'strong';
        const html = `<h2>任務提示</h2><p class="muted">${esc(L.name)}・${esc(NOTES[R.note].name)}・考試機：${esc(C.label)}</p>` +
            (strong ? `<p class="ng"><b>安全宣告：</b>現場平均風速達 15 節（7.5 m/s）或陣風達 20 節（10 m/s），請自行評估是否繼續測驗。</p>` : '') +
            `<h3>測驗項目（依序執行，各項正式操作以一次為限）</h3><ol>${R.items.map(i => `<li>${esc(i.title)}${i.exempt ? `（${esc(i.exempt)}）` : i.kind === 'na' ? '（第二階段開放）' : ''}</li>`).join('')}</ol>` +
            `<h3>注意事項</h3><ul>` +
            (R.level === 'rn' ? `<li>屆期換證：除飛行前、後檢查外，四個飛行項目須於 15 分鐘內完成；限以手動／姿態模式執行。</li>` :
                `<li>應考時間自「設定飛行任務」起算，除飛行前、後檢查外須於 30 分鐘內完成；設定飛行任務限 10 分鐘。</li>`) +
            `<li>每個飛行項目開始前口誦「3、2、1、Go」，完成後口誦「結束」：按 <b>Enter</b>、畫面上的「口誦」按鈕，或手把／控制板的 <b>L2</b>。</li>` +
            `<li>${EX.positionMode ? '本次以定位模式執行（操作證將註記）。' : '以手動／姿態模式執行：無定位輔助，放開搖桿會受風飄移，需隨時修正。'}模擬考需以搖桿手動起降。</li>` +
            `<li>只能以應考人站位目視操控，不得參考螢幕或 FPV（模擬考隱藏遙測資訊、固定應考人視角，可用 [ ] 調整視野）。</li>` +
            `<li>重大違失（任一項即不合格）：失控、撞擊、墜落或飛越應考人後方；需由測驗官從旁協助；未遵守測驗秩序與程序。</li>` +
            `<li>風況：${esc(EX.WIND[EX.wind.level].label)}，風從${esc(EX.windFromText())}吹來（看右側風向袋）。</li></ul>` +
            `<h3>你的考試機（系統知識填答表）</h3><p class="muted">飛行前檢查會考這些規格，請先看清楚。</p>${specTable(C.spec)}` +
            `<div class="ex-actions"><button class="ex-b" data-ex="back">回選單</button><button class="ex-b pri" data-ex="start">開始測驗</button></div>`;
        const m = modal('exBrief', html);
        m.querySelector('[data-ex="back"]').onclick = () => { closeModal('exBrief'); EX.R = null; openMenu(); };
        m.querySelector('[data-ex="start"]').onclick = () => { closeModal('exBrief'); nextItem(); };
    }

    // ----- 飛行前／後 360 度檢查（附件 1、3） -----
    const CHECK = [
        { st: 0, name: '螺旋槳：目視外觀無裂損', ok: '目視外觀無裂損', bad: ['右前螺旋槳葉尖有裂痕', '左後螺旋槳有缺角'] },
        { st: 0, name: '機臂：外觀確認已固裝妥當', ok: '機臂鎖扣已扣緊、無鬆動', bad: ['左前機臂折疊鎖扣未扣緊'] },
        { st: 1, name: '馬達：確認已固裝妥當及目視外觀無裂損', ok: '馬達固定螺絲無鬆動、外觀正常', bad: ['左後馬達固定螺絲鬆動'] },
        { st: 1, name: '方向性檢查：確認馬達及螺旋槳正／反槳安裝正確', ok: '正反槳安裝位置正確', bad: ['右後螺旋槳正反槳裝反'] },
        { st: 2, name: '電池或油箱：檢查外觀、工作電壓、油量，及確認已固裝妥當', ok: '電池外觀正常、電壓充足、綁帶已固定', bad: ['電池外觀膨脹', '電池綁帶未扣緊'], postBad: ['電池明顯發燙膨脹'] },
        { st: 2, name: '點火系統或電系接頭：外觀確認已固裝妥當', ok: '電源接頭插緊、無燒焦痕跡', bad: ['電源接頭半插未卡緊'] },
        { st: 3, name: '機身及酬載（如適用）：外觀確認已固裝妥當', ok: '機身與酬載固定良好', bad: ['機身外殼有裂縫'] },
        { st: 3, name: '飛控電腦：外觀確認已固裝妥當', ok: '飛控電腦固定良好', bad: ['飛控電腦固定膠墊脫落'] },
        { st: 3, name: 'GNSS 模組：外觀確認已固裝妥當', ok: 'GNSS 模組底座固定良好', bad: ['GNSS 模組底座鬆動'] },
        { st: 4, name: '全系統動態檢查（包含手持操控器，並視機型調整通、斷電程序）', ok: '遙控器電量充足、各舵面與馬達反應正常', bad: ['遙控器電量僅剩 10%'] },
    ];
    const STATIONS = ['機頭（前方）', '左側', '機尾（後方）', '右側', '操控位置'];
    function knowledgeQs() {
        const C = EX.craft().spec, O = EX.CRAFTS[EX.craftKey === 'big' ? 'mini' : 'big'].spec;   // 重型機以 2～25 公斤機的規格當誘答
        const fields = [['最大起飛總重', 'mtow', ['2.5 公斤', '12 公斤', '0.25 公斤']], ['電池規格', 'battery', ['4S 14.8V 5000mAh 鋰聚合物電池', '12S 44.4V 22000mAh 鋰聚合物電池']],
            ['螺旋槳規格', 'prop', ['15 吋（螺距 5 吋）', '5 吋（螺距 4.5 吋）']], ['動力規格', 'power', ['無刷馬達 2306／1900KV ×4', '有刷空心杯馬達 ×4']],
            ['遙控設備頻率', 'radio', ['5.8 GHz', '433 MHz', '915 MHz']], ['滯空時間', 'endurance', ['約 8 分鐘', '約 45 分鐘']], ['軸距', 'wheelbase', ['60 公分', '150 公分']],
            ['重心位置', 'cg', ['機頭前方 10 公分', '機尾電池處']]];
        return shuffle(fields).slice(0, 3).map(([q, k, extra]) => {
            const opts = shuffle([C[k], O[k]].concat(extra).filter((v, i, a) => a.indexOf(v) === i)).slice(0, 4);
            if (!opts.includes(C[k])) opts[0] = C[k];
            return { q: `你的考試機「${q}」是？`, opts: shuffle(opts), ans: C[k] };
        });
    }
    function openCheck(it) {
        const pre = it.phase === 'pre', R = EX.R, practice = R.mode === 'practice';
        const defect = Math.random() < (pre ? 0.4 : 0.3) ? Math.floor(Math.random() * CHECK.length) : -1;
        const obs = CHECK.map((c, i) => i === defect ? pick((!pre && c.postBad) || c.bad) : c.ok);
        const st = { visited: [], marks: {}, order: true, sticks: {}, kq: pre ? knowledgeQs() : [], kans: {} };
        const stickNames = [['thr+', '油門上'], ['thr-', '油門下'], ['yaw-', '偏航左'], ['yaw+', '偏航右'], ['pit+', '俯仰前'], ['pit-', '俯仰後'], ['rol-', '滾轉左'], ['rol+', '滾轉右']];
        function render() {
            const html = `<h2>${pre ? '飛行前檢查' : '飛行後檢查'}</h2><p class="muted">${esc(EX.craft().label)}・依附件${EX.isBig() ? ' 3' : ' 1'}「360 度檢查表」範例</p>` +
                (pre ? `<h3>1. 系統知識</h3>${st.kq.map((q, qi) => `<p>${esc(q.q)}</p><div class="ex-grid">${q.opts.map(o => `<button class="ex-opt${st.kans[qi] === o ? ' on' : ''}" data-k="${qi}" data-v="${esc(o)}"><b>${esc(o)}</b></button>`).join('')}</div>`).join('')}` +
                    `<h3>2. 檢查手持操控器各搖桿及開關功能</h3><p class="muted">把兩支搖桿往每個方向推到底（鍵盤：W S A D ↑ ↓ ← →）。</p><div class="ex-sticks" id="exSticks">${stickNames.map(([k, n]) => `<div data-s="${k}" class="${st.sticks[k] ? 'done' : ''}">${n}</div>`).join('')}</div>` : '') +
                `<h3>${pre ? '3' : '1'}. 依檢查表實施 360 度檢查（以逆時針方向繞行考試機）</h3>` +
                `<div style="display:flex;gap:6px;flex-wrap:wrap">${STATIONS.map((s, i) => `<button class="ex-station${st.visited.includes(i) ? ' done' : ''}" data-st="${i}">${i + 1}. ${s}</button>`).join('')}</div>` +
                `<table style="margin-top:8px"><tr><th>項目</th><th>檢查所見</th><th style="width:110px">${pre ? '飛行前' : '飛行後'}</th></tr>` +
                CHECK.map((c, i) => st.visited.includes(c.st) ? `<tr><td>${esc(c.name)}</td><td class="${i === defect ? 'ng' : ''}">${esc(obs[i])}</td>` +
                    `<td><span class="ex-yn"><button class="y${st.marks[i] === 'y' ? ' on' : ''}" data-m="${i}" data-v="y">是</button><button class="n${st.marks[i] === 'n' ? ' on' : ''}" data-m="${i}" data-v="n">否</button></span></td></tr>`
                    : `<tr><td>${esc(c.name)}</td><td class="na">（走到「${STATIONS[c.st]}」檢查）</td><td></td></tr>`).join('') + `</table>` +
                `<p class="muted">「是」＝檢查正常；發現異常請選「否」，系統會視為已排除後再起飛。</p>` +
                `<div class="ex-actions">${practice ? '<button class="ex-b" data-ex="menu">回選單</button>' : ''}<button class="ex-b pri" data-ex="done">完成檢查</button></div>`;
            const m = modal('exCheck', html);
            m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { st.kans[b.dataset.k] = b.dataset.v; render(); });
            m.querySelectorAll('[data-st]').forEach(b => b.onclick = () => {
                const i = +b.dataset.st;
                if (st.visited.includes(i)) return;
                if (i !== st.visited.length) st.order = false;   // 應依 1→5 逆時針順序繞行
                st.visited.push(i); render();
            });
            m.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.marks[b.dataset.m] = b.dataset.v; render(); });
            m.querySelector('[data-ex="done"]').onclick = finish;
            const mb = m.querySelector('[data-ex="menu"]'); if (mb) mb.onclick = () => { closeModal('exCheck'); EX.R = null; openMenu(); };
        }
        function finish() {
            if (pre) st.kq.forEach((q, i) => { if (st.kans[i] !== q.ans) EX.addFault(`系統知識回答錯誤：${q.q.replace('你的考試機', '').replace('是？', '')}（正確：${q.ans}）`); });
            if (pre && stickNames.some(([k]) => !st.sticks[k])) EX.addFault('未完成手持操控器各搖桿功能檢查');
            if (!st.order || st.visited.length < STATIONS.length) EX.addFault('未依逆時針方向完整繞行考試機實施 360 度檢查');
            CHECK.forEach((c, i) => {
                const m = st.marks[i];
                if (!m) EX.addFault('檢查表未填寫完整：' + c.name.split('：')[0]);
                else if (i === defect && m === 'y') EX.addFault(`未發現異常：${obs[i]}（應判定為「否」並排除後再起飛）`);
                else if (i !== defect && m === 'n') EX.addFault('檢查判斷錯誤：' + c.name.split('：')[0] + '其實正常');
            });
            clearInterval(timer);
            closeModal('exCheck');
            setLock(false);
            complete(it);
        }
        render();
        const timer = setInterval(() => {
            if ($('exCheck').hidden) { clearInterval(timer); return; }
            if (!pre) return;
            const s = EX.sticks(), T = 0.75;
            const hit = { 'thr+': s.thr > T, 'thr-': s.thr < -T, 'yaw-': s.yaw < -T, 'yaw+': s.yaw > T, 'pit+': s.pit > T, 'pit-': s.pit < -T, 'rol-': s.rol < -T, 'rol+': s.rol > T };
            let changed = false;
            Object.entries(hit).forEach(([k, v]) => { if (v && !st.sticks[k]) { st.sticks[k] = true; changed = true; } });
            if (changed) document.querySelectorAll('#exSticks [data-s]').forEach(d => d.classList.toggle('done', !!st.sticks[d.dataset.s]));
        }, 80);
    }

    // ----- 設定飛行任務（附件 2、4、5、6 任務規劃圖卡） -----
    const CARDS = {
        b2: [{ w: 10, h: 10, dir: 'v', gap: 2, alt: 10 }, { w: 10, h: 10, dir: 'h', gap: 2, alt: 10 }],
        g1: [{ w: 40, h: 20, dir: 'v', gap: 4, alt: 10 }, { w: 40, h: 20, dir: 'h', gap: 8, alt: 10 }],
        g2: [{ w: 20, h: 20, dir: 'v', gap: 4, alt: 3 }, { w: 20, h: 20, dir: 'h', gap: 4, alt: 3 }],
        g3: [{ w: 40, h: 20, dir: 'v', gap: 4, alt: 20 }, { w: 40, h: 20, dir: 'h', gap: 8, alt: 20 }],
    };
    const DIR_NAME = { v: '縱向間距（航線左右來回）', h: '橫向間距（航線上下來回）' };
    function lawn(w, h, dir, gap) {   // 回傳航點（以區域左上角為起點）
        const pts = [];
        if (dir === 'v') { let row = 0; for (let y = 0; y <= h + 1e-6; y += gap, row++) { if (row % 2 === 0) pts.push([0, y], [w, y]); else pts.push([w, y], [0, y]); } }
        else { let col = 0; for (let x = 0; x <= w + 1e-6; x += gap, col++) { if (col % 2 === 0) pts.push([x, 0], [x, h]); else pts.push([x, h], [x, 0]); } }
        return pts;
    }
    function cardSvg(c, size) {
        const W = size, Hh = size * 0.72, pad = 12, sx = (W - pad * 2) / Math.max(c.w, c.h * 1.4), ox = (W - c.w * sx) / 2, oy = 14;
        const pts = lawn(c.w, c.h, c.dir, c.gap).map(([x, y]) => `${ox + x * sx},${oy + y * sx}`).join(' ');
        return `<svg viewBox="0 0 ${W} ${Hh + 26}" width="100%"><rect x="${ox}" y="${oy}" width="${c.w * sx}" height="${c.h * sx}" fill="none" stroke="#3b82f6" stroke-width="2"/>` +
            `<polyline points="${pts}" fill="none" stroke="#ef4444" stroke-width="2.4"/><circle cx="${ox}" cy="${oy}" r="5" fill="#22c55e"/>` +
            `<circle cx="${W / 2}" cy="${oy + c.h * sx + 16}" r="8" fill="#dc2626"/><text x="${W / 2}" y="${oy + c.h * sx + 20}" font-size="10" fill="#fff" text-anchor="middle">H</text></svg>`;
    }
    function openPlan(it) {
        const R = EX.R, cards = CARDS[R.level] || CARDS.b2, practice = R.mode === 'practice';
        // 常用預設值：先帶入圖卡一的數值；選了圖卡就自動換成該圖卡的數值，應考人只要核對、微調
        const cardVals = (c) => ({ w: String(c.w), h: String(c.h), dir: c.dir, gap: String(c.gap), alt: String(c.alt) });
        const DEF_SPEED = { b2: '3', g1: '5', g2: '3', g3: '5' }[R.level] || '5';
        const st = { card: null, go: false, f: Object.assign(cardVals(cards[0]), { speed: DEF_SPEED, home: false, fence: false }), uploaded: false, t0: performance.now() };
        const previewHtml = () => {
            const f = st.f;
            return (+f.w > 0 && +f.h > 0 && +f.gap > 0 && f.dir && lawn(+f.w, +f.h, f.dir, +f.gap).length <= 400)
                ? cardSvg({ w: +f.w, h: +f.h, dir: f.dir, gap: +f.gap }, 520) : '<p class="muted" style="text-align:center;padding:30px">填好區域、型式與間距後顯示航線預覽</p>';
        };
        const uploadBtn = () => `${st.uploaded ? '任務已上傳至載具' : '上傳任務'}`;
        function render() {
            const f = st.f;
            const left = Math.max(0, 600 - (performance.now() - st.t0) / 1000);
            const html = `<h2>設定飛行任務</h2><p class="muted">監評人員提示：請視場面狀況從 2 種任務規劃圖卡中擇一，於遙控設備依序設定導航點、歸航點與地理圍欄（如適用），完成後上傳。限時 10 分鐘（剩餘 <span id="exPlanT">${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</span>）。</p>` +
                `<div class="ex-actions" style="justify-content:flex-start;margin-top:6px"><button class="ex-b ${st.go ? 'on' : ''}" data-ex="go">口誦「3、2、1、Go」</button></div>` +
                `<h3>任務規劃圖卡</h3><div class="ex-grid">${cards.map((k, i) => `<button class="ex-opt${st.card === i ? ' on' : ''}" data-card="${i}"><b>圖卡${i ? '二' : '一'}</b><span>規劃區域 ${k.w}×${k.h} 公尺・${k.dir === 'v' ? '縱向' : '橫向'}間距 ${k.gap} 公尺・作業高度 ${k.alt} 公尺</span>${cardSvg(k, 220)}</button>`).join('')}</div>` +
                `<h3>遙控設備（地面站）設定</h3>` +
                `<label class="ex-field">規劃區域 長（公尺）<input type="number" min="1" max="100" data-f="w" value="${esc(f.w)}"></label>` +
                `<label class="ex-field">規劃區域 寬（公尺）<input type="number" min="1" max="100" data-f="h" value="${esc(f.h)}"></label>` +
                `<label class="ex-field">航線型式<select data-f="dir"><option value="v"${f.dir === 'v' ? ' selected' : ''}>${DIR_NAME.v}</option><option value="h"${f.dir === 'h' ? ' selected' : ''}>${DIR_NAME.h}</option></select></label>` +
                `<label class="ex-field">航線間距（公尺）<input type="number" min="1" max="20" step="0.5" data-f="gap" value="${esc(f.gap)}"></label>` +
                `<label class="ex-field">作業高度（公尺）<input type="number" min="1" max="120" data-f="alt" value="${esc(f.alt)}"></label>` +
                `<label class="ex-field">飛行速度（m/s）<input type="number" min="1" max="15" step="0.5" data-f="speed" value="${esc(f.speed)}"></label>` +
                `<label class="ex-field">歸航點<button class="ex-b ${f.home ? 'on' : ''}" data-ex="home">${f.home ? '已設為起降點 H（高度同作業高度）' : '設定為起降點 H'}</button></label>` +
                `<label class="ex-field">使用者定義地理圍欄（如適用）<button class="ex-b ${f.fence ? 'on' : ''}" data-ex="fence">${f.fence ? '已設定（規劃區域外 10 公尺、高度 30 公尺）' : '未設定'}</button></label>` +
                `<div id="exPlanPrev">${previewHtml()}</div>` +
                `<div class="ex-actions">${practice ? '<button class="ex-b" data-ex="menu">回選單</button>' : ''}<button class="ex-b ${st.uploaded ? 'on' : ''}" data-ex="upload">${uploadBtn()}</button><button class="ex-b pri" data-ex="end">口誦「結束」</button></div>`;
            const m = modal('exPlan', html);
            m.querySelectorAll('[data-card]').forEach(b => b.onclick = () => { if (!st.go && !practice) EX.addFault('未口誦「3、2、1、Go」即開始設定'); st.go = true; st.card = +b.dataset.card; Object.assign(st.f, cardVals(cards[st.card])); st.uploaded = false; render(); });
            m.querySelectorAll('[data-f]').forEach(inp => {
                inp.oninput = inp.onchange = () => {
                    st.f[inp.dataset.f] = inp.value; st.uploaded = false;
                    const pv = $('exPlanPrev'); if (pv) pv.innerHTML = previewHtml();
                    const ub = m.querySelector('[data-ex="upload"]'); if (ub) { ub.classList.remove('on'); ub.textContent = uploadBtn(); }
                };
            });
            m.querySelector('[data-ex="go"]').onclick = () => { st.go = true; EX.speak('3，2，1，Go'); render(); };
            m.querySelector('[data-ex="home"]').onclick = () => { st.f.home = !st.f.home; st.uploaded = false; render(); };
            m.querySelector('[data-ex="fence"]').onclick = () => { st.f.fence = !st.f.fence; render(); };
            m.querySelector('[data-ex="upload"]').onclick = () => { st.uploaded = true; EX.say('控制信號鏈路暢通，任務已上傳至載具'); render(); };
            m.querySelector('[data-ex="end"]').onclick = finish;
            const mb = m.querySelector('[data-ex="menu"]'); if (mb) mb.onclick = () => { closeModal('exPlan'); clearInterval(tm); EX.R = null; openMenu(); };
        }
        function finish() {
            const f = st.f, c = st.card !== null ? cards[st.card] : null;
            if (!st.go) EX.addFault('未口誦「3、2、1、Go」');
            if (!c) EX.addFault('未選定任務規劃圖卡');
            else {
                const sameArea = (+f.w === c.w && +f.h === c.h) || (+f.w === c.h && +f.h === c.w);
                if (!sameArea) EX.addFault(`規劃區域與圖卡不符（應為 ${c.w}×${c.h} 公尺）`);
                if (f.dir !== c.dir) EX.addFault(`航線型式與圖卡不符（應為${c.dir === 'v' ? '縱向' : '橫向'}間距）`);
                if (+f.gap !== c.gap) EX.addFault(`航線間距與圖卡不符（應為 ${c.gap} 公尺）`);
                if (+f.alt !== c.alt) EX.addFault(`作業高度與圖卡不符（應為 ${c.alt} 公尺）`);
            }
            if (!(+f.speed >= 1 && +f.speed <= 15)) EX.addFault('未設定合理的飛行速度');
            if (!f.home) EX.addFault('未設定歸航點');
            if (!st.uploaded) EX.addFault('未完成任務設定指令上傳');
            if ((performance.now() - st.t0) / 1000 > 600) EX.addFault('設定飛行任務超過 10 分鐘');
            clearInterval(tm);
            closeModal('exPlan');
            complete(it);
        }
        render();
        const tm = setInterval(() => {
            const el = $('exPlanT'); if (!el) { clearInterval(tm); return; }
            const left = Math.max(0, 600 - (performance.now() - st.t0) / 1000);
            el.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
        }, 500);
    }

    // ----- 緊急處置程序（口頭問答，依附錄 8 異常狀況緊急處置程序參考項目） -----
    // 錯誤選項刻意寫得跟正確答案一樣長、一樣具體，避免「挑最長的就對」
    const QB = {
        power: [{ q: '飛行中遙控設備出現電壓過低警示、機身姿態也不穩定（動力或電力系統異常），第一個動作應該是？',
            a: '暫停飛行任務，穩定無人機姿態',
            w: ['立即關閉馬達，讓無人機自行落地', '加快速度先完成剩下的航點再返航', '切換到任務模式，讓無人機自動處理'] },
            { q: '動力系統異常、姿態穩定之後，返航時應怎麼做？', a: '參考儀表資訊（高度、速度、距離、遙控訊號、電壓、電量），選擇避開人車建築物的安全路徑，穩定返場降落',
                w: ['依照原本規劃的任務航線，以最高速度直線飛回起降點，越快落地越能保住電量，途中經過人車上方也沒關係',
                    '先爬升到最大允許高度，再關閉部分馬達減少耗電，利用滑行慢慢接近起降點後再重新啟動馬達降落',
                    '不論下方是否有人車或建築物，立刻在目前位置垂直降落，並在落地前關閉馬達避免電池過熱起火'] }],
        gnss: [{ q: 'GNSS（衛星導航系統）訊號異常、定位不準、位置飄動時，正確的處置是？',
            a: '暫停任務並穩定姿態，避開遮蔽或干擾源嘗試恢復；無法恢復則選擇安全路徑以姿態模式返航降落',
            w: ['繼續以定位模式執行原本的任務，衛星訊號通常幾秒內就會自動恢復，不需要另外處置或改變飛行模式',
                '立即啟動自動返航（RTH）功能，讓飛控依照記錄的歸航點與衛星定位自行飛回，操作人放開搖桿等待即可',
                '降低高度貼近地面飛行以改善訊號品質，並沿著金屬建築物或高壓電塔旁邊飛行，利用反射增強衛星訊號'] },
            { q: '電子羅盤異常、無法判定機頭方向時，正確的處置是？', a: '暫停任務並穩定姿態，觀察周邊環境、避開磁性干擾源；無法恢復則選擇安全路線返場檢修',
                w: ['刻意靠近金屬建築物或車輛，讓羅盤感測到較強的磁場後自動重新校正，校正完成即可繼續執行任務',
                    '持續執行原本的任務航線，只要目視還看得到無人機就不影響飛行，等任務結束降落後再檢查羅盤',
                    '在空中快速原地旋轉幾圈讓羅盤重新找到方向，旋轉時同時加大油門維持高度，完成後再繼續任務'] },
            { q: '姿態儀無法有效顯示無人機的俯仰角及滾轉角時（視距內），應怎麼做？', a: '停止參考遙控設備的姿態顯示，以目視觀察機身姿態變化，選擇安全返航路線返場檢修',
                w: ['以遙控設備上最後顯示的姿態數值為準，繼續依照儀表飛行，並把機身保持在視線以外避免分心',
                    '立即在空中重新啟動遙控器與飛控電腦，重新連線後姿態儀就會恢復，再繼續完成剩下的任務',
                    '切換成手動模式並加大傾角快速返航，越快回到起降點越安全，降落時不需要特別注意機身姿態'] }],
        other: [{ q: '影像鏈路異常、圖傳畫面無法正常顯示時，正確的處置是？', a: '暫停任務並穩定姿態，參考飛航資訊，調整天線仰角或方位、適當調整高度脫離干擾；無法改善則啟動自動返航或選擇安全路徑返航',
            w: ['立即關閉遙控器再重新開機，讓影像鏈路重新配對；重新開機期間無人機會自動懸停，不需要做其他處置，開機後再繼續原本的任務',
                '依照圖傳畫面中斷前最後看到的位置與方向，繼續以盲飛方式完成剩下的任務航點，任務完成後再返航檢查影像傳輸設備',
                '影像鏈路與飛行控制無關，畫面消失不影響飛行安全，所以維持原本的速度與高度繼續執行任務，等降落後再排除圖傳問題'] },
            { q: '慣性導航（陀螺儀、加速度計）異常、姿態不穩、控制困難時（視距內），應怎麼做？', a: '觀察機體狀態，穩定將無人機返場降落',
                w: ['提高速度讓機體自己穩定下來', '關閉馬達後在空中重新啟動', '改用任務模式交給飛控自動飛'] },
            { q: '發生飛航安全相關事件時，所有人或操作人應如何通報？', a: '於發生或得知消息後 24 小時內，在民航局無人機管理資訊系統填具飛航安全相關事件報告表通報；有人員死傷或重大損害者，應儘速通報運安會值日官',
                w: ['於發生後 7 日內以書面方式郵寄飛航安全相關事件報告表至民航局，只要沒有人員受傷，就不需要另外通報其他機關或填寫系統資料',
                    '只需要通知考場或飛行場地的負責人，由場地負責人自行決定是否通報；沒有人員受傷或財物損害的事件，依規定不需要任何通報',
                    '於發生後 30 日內到所在地警察機關報案備查即可；有人員死傷時，則由保險公司代為向民航局與運安會通報，操作人不需另行處理'] }],
        proc: [{ q: '「迫降航線處置」的要領是？', a: '自行判斷當下高度、距離及航線，安全返場降落於起降場上',
            w: ['以最快速度直線俯衝，盡快回到起降點上方後直接關閉馬達', '原地懸停不動，等待電量耗盡後由失控保護自動降落即可', '先爬升到最大允許高度讓所有人看到，再慢慢飛回起降場'] },
            { q: '「異地迫降處置」的要領是？', a: '參考酬載影像避障，考量風向風速，避開周邊人、車、物，迫降於安全處',
                w: ['選擇最近的道路或停車場迫降，車輛與行人看到無人機會主動閃避', '一定要飛回原本的起降點，規定不可以在起降場以外的地方降落', '降落在人群旁邊，方便現場民眾協助接住無人機並關閉電源開關'] },
            { q: '「空中緊急避障處置」的要領是？', a: '機動改變任務航線，避開障礙物',
                w: ['維持原航線，交給避障感測器', '立即關閉馬達，讓無人機落下', '急速爬升到最高高度後停住'] }],
        fpv: [{ q: '視距外飛行時 GNSS 訊號異常，「第一人稱（FPV）飛行」的處置是？', a: '利用酬載影像及飛航資訊實施操控，飛回視距內後接手目視操控',
            w: ['原地懸停等待 GNSS 訊號自動恢復，恢復之前不要移動任何搖桿', '直接關閉遙控器讓失控保護啟動，由飛控依記錄的航點自動返航', '不看影像，依照記憶中的方向朝起降點全速直線飛行，越快越好'] }],
    };
    function openQuiz(it) {
        const R = EX.R, practice = R.mode === 'practice';
        const req = [pick(QB.power), pick(QB.gnss)];
        const extra = [pick(QB.other)].concat(shuffle(QB.proc).slice(0, 2));
        if (R.level === 'g1' || R.level === 'g3') extra.push(QB.fpv[0]);
        const qs = req.map(q => Object.assign({ req: true }, q)).concat(extra).map(q => Object.assign({}, q, { opts: shuffle([q.a].concat(q.w)) }));
        const st = { i: 0, ans: [] };
        function render() {
            const q = qs[st.i], chosen = st.ans[st.i];
            const html = `<h2>緊急處置程序（口頭問答）</h2><p class="muted">監評人員詢問異常狀況緊急處置程序（*為必考）。第 ${st.i + 1} / ${qs.length} 題</p>` +
                `<h3>${q.req ? '* ' : ''}${esc(q.q)}</h3><div style="display:flex;flex-direction:column;gap:6px">` +
                q.opts.map(o => `<button class="ex-opt${chosen === o ? ' on' : ''}" data-o="${esc(o)}"${chosen && practice ? ' disabled' : ''}><b>${esc(o)}</b></button>`).join('') + `</div>` +
                (chosen && practice ? `<p class="${chosen === q.a ? 'ok' : 'ng'}" style="margin-top:8px">${chosen === q.a ? '✓ 正確' : '✗ 正確答案：' + esc(q.a)}</p>` : '') +
                `<div class="ex-actions">${practice ? '<button class="ex-b" data-ex="menu">回選單</button>' : ''}<button class="ex-b pri" data-ex="next"${chosen ? '' : ' disabled'}>${st.i + 1 < qs.length ? '下一題' : '回答完畢'}</button></div>`;
            const m = modal('exQuiz', html);
            m.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { st.ans[st.i] = b.dataset.o; render(); });
            m.querySelector('[data-ex="next"]').onclick = () => { if (st.i + 1 < qs.length) { st.i++; render(); } else finish(); };
            const mb = m.querySelector('[data-ex="menu"]'); if (mb) mb.onclick = () => { closeModal('exQuiz'); EX.R = null; openMenu(); };
        }
        function finish() {
            let wrongOther = 0;
            qs.forEach((q, i) => {
                if (st.ans[i] === q.a) return;
                if (q.req) EX.addFault('必考題答錯：' + q.q.replace(/，.*$/, '').slice(0, 30));
                else { wrongOther++; it.faults.push('答錯：' + q.q.slice(0, 28)); }
            });
            // 必考題全對、其他題最多錯 1 題算合格
            const failOther = wrongOther > 1;
            const reqWrong = it.faults.some(f => f.startsWith('必考題'));
            closeModal('exQuiz');
            setLock(false);
            complete(it, (reqWrong || failOther) ? 'U' : 'S', (!reqWrong && !failOther && wrongOther) ? '其他題答錯 1 題（容許）' : '');
        }
        render();
    }

    // ----- 練習結果 -----
    function showResult(it) {
        setLock(true);
        const ok = it.grade === 'S';
        const html = `<h2>${esc(it.title)}</h2>` +
            `<p style="font-size:22px;font-weight:900" class="${ok ? 'ok' : it.grade === 'N' ? 'na' : 'ng'}">${ok ? 'S　操作程序正確無誤' : it.grade === 'N' ? 'N　未執行' : 'U　不合格'}</p>` +
            (it.note ? `<p class="muted">${esc(it.note)}</p>` : '') +
            (it.faults.length ? `<h3>扣分原因</h3><ul>${it.faults.map(f => `<li class="ng">${esc(f)}</li>`).join('')}</ul>` : '') +
            `<div class="ex-actions"><button class="ex-b" data-ex="menu">選擇其他項目</button><button class="ex-b pri" data-ex="again">再練一次</button></div>`;
        const m = modal('exResult', html);
        m.querySelector('[data-ex="menu"]').onclick = () => { closeModal('exResult'); EX.R = null; openMenu(); };
        m.querySelector('[data-ex="again"]').onclick = () => { closeModal('exResult'); const o = EX.R.opt; EX.R = null; startRun(o); };
    }

    // ----- 術科測驗報告表（附錄 5） -----
    function openReport() {
        const R = EX.R, L = LEVELS[R.level], C = EX.craft();
        const byKey = {}; R.items.forEach(i => { byKey[i.key] = i; });
        const rows = EX.reportRows(R.level, R.note).map(([title, keys, remark]) => {
            const its = keys.map(k => byKey[k]).filter(Boolean);
            let g = 'N';
            if (its.some(i => i.grade === 'U')) g = 'U';
            else if (its.some(i => i.grade === 'S')) g = 'S';
            const notes = [];
            its.forEach(i => { if (i.grade === 'N' && i.note) notes.push(`${i.title.replace(/^執行飛行任務/, '')}：${i.note}`); if (i.note && i.grade !== 'N') notes.push(i.note); });
            const faults = [].concat(...its.map(i => i.faults));
            return { title, remark, g, notes, faults, phase2: its.some(i => i.kind === 'na') };
        });
        const major = R.major;
        const anyU = rows.some(r => r.g === 'U') || !!major || R.timeUp;
        const phase2 = rows.some(r => r.phase2);
        const verdict = anyU ? '不合格' : (phase2 ? '已執行項目全部通過（含第二階段未開放項目，非完整測驗）' : '合格');
        const mk = (c) => `<td class="c ${c === 'S' ? 'ok' : c === 'U' ? 'ng' : 'na'}">`;
        const box = (on) => on ? '☑' : '□';
        const fmt = (d) => d ? d.toLocaleString('zh-TW', { hour12: false }) : '';
        const level = R.level === 'b2' ? '' : R.level === 'rn' ? `測驗級別：□I　${box(EX.craftKey === 'heavy')}II　${box(EX.craftKey === 'xheavy')}III` : R.level === 'b1' ? `測驗級別：${box(true)}I　${box(false)}II　${box(false)}III` :
            `測驗級別：${box(EX.craftKey === 'mini')}Ia2　${box(EX.craftKey === 'big')}Ia　□Ib　□IIc　□IIId`;
        const noteLine = R.level === 'rn' ? '屆期換證術科測驗（限手動／姿態模式）' : R.level === 'g3' ? '' : R.level.startsWith('g') ?
            `測驗註記：${box(R.note === 'general')}一般測驗　${box(R.note === 'agri')}農用　${box(R.note === 'fish')}漁釣` :
            `${R.level === 'b2' ? '測驗模式' : '測驗註記'}：${box(R.note === 'general')}一般測驗　${box(R.note === 'position')}定位模式`;
        const allFaults = [];
        R.items.forEach(i => i.faults.forEach(f => allFaults.push(`${i.title}：${f}`)));
        const html = `<h2>民用航空局遙控無人機專業操作證術科測驗報告表－${esc(L.short)}</h2>` +
            `<p class="muted">（術科測驗模擬自動評分，僅供練習參考，正式結果以監評人員評定為準）</p>` +
            `<table><tr><th>測驗日期</th><td>${esc(new Date().toLocaleDateString('zh-TW'))}</td><th>無人機構造</th><td>□飛機　□直昇機　☑多旋翼機　□其他</td></tr>` +
            `<tr><th>型式</th><td>${esc(C.spec.model)}（${esc(C.label)}）</td><th>級別／註記</th><td>${esc(level)}<br>${esc(noteLine)}</td></tr></table>` +
            `<table style="margin-top:8px"><tr><th>項目</th><th class="c">S</th><th class="c">U</th><th class="c">N</th><th>備註</th></tr>` +
            rows.map(r => `<tr><td>${esc(r.title)}<span class="muted">${esc(r.remark || '')}</span></td>${mk('S')}${r.g === 'S' ? '✓' : ''}</td>${mk('U')}${r.g === 'U' ? '✓' : ''}</td>${mk('N')}${r.g === 'N' ? '✓' : ''}</td>` +
                `<td>${r.faults.map(f => `<div class="ng">${esc(f)}</div>`).join('')}${r.notes.map(n => `<div class="muted">${esc(n)}</div>`).join('')}</td></tr>`).join('') +
            `<tr><th rowspan="4">重大違失</th><td colspan="3">${box(major && ['crash', 'behind', 'lost'].includes(major.kind))}</td><td>因設備或人為因素，導致考試機失控、撞擊、墜落或超越應考人後方者。</td></tr>` +
            `<tr><td colspan="3">${box(major && major.kind === 'assist')}</td><td>應考人所做的操作或漏忘動作，致需由測驗官從旁協助方能確保飛行安全者。</td></tr>` +
            `<tr><td colspan="3">${box(R.timeUp)}</td><td>未遵守測驗秩序、規定及程序，或有肇生危安事件之虞者。</td></tr>` +
            `<tr><td colspan="3">□</td><td>應考人與申請人身分不符，或涉各類測驗舞弊情事者。</td></tr>` +
            `<tr><th>總評</th><td colspan="4" class="${anyU ? 'ng' : 'ok'}" style="font-weight:900;font-size:16px">${esc(verdict)}</td></tr></table>` +
            `<p class="muted" style="margin-top:6px">評定項目 S：操作程序均正確無誤；U：判定為不合格；N：未執行。任一項目評定為 U 或犯任何一項重大違失，術科即判定為不合格。</p>` +
            `<h3>監評人員評語（自動判定紀錄）</h3>${allFaults.length ? `<ul>${allFaults.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '<p class="ok">各項目操作程序均正確無誤。</p>'}` +
            `<p class="muted">測驗時間：（起）${esc(fmt(R.startClock))}　（迄）${esc(fmt(R.endClock))}　・風況：${esc(EX.WIND[EX.wind.level].label)}</p>` +
            `<div class="ex-actions"><button class="ex-b" data-ex="print">列印</button><button class="ex-b" data-ex="menu">回選單</button><button class="ex-b pri" data-ex="again">再考一次</button></div>`;
        const m = modal('exReport', html);
        m.querySelector('[data-ex="print"]').onclick = () => window.print();
        m.querySelector('[data-ex="menu"]').onclick = () => { closeModal('exReport'); EX.R = null; openMenu(); };
        m.querySelector('[data-ex="again"]').onclick = () => { closeModal('exReport'); const o = R.opt; EX.R = null; startRun(o); };
    }

    // ---------------- 與頁面整合（build_exam.py 在原頁面中呼叫） ----------------
    EX.init = function () {
        EX.sunElev = +menuState.sun || 60;
        EX.setupDaylight();
        EX.buildField();
        EX.buildCraftModel();
        placeDrone(false);
        EX.setView('pilot');
        EX.setWind(menuState.wind || 'light');
        const add = (html) => { const d = document.createElement('div'); d.innerHTML = html; while (d.firstChild) document.body.appendChild(d.firstChild); };
        add('<div id="exCount"></div><div id="exBanner"></div><button id="exCall" type="button">口誦</button>');
        $('exCall').addEventListener('click', (e) => { e.stopPropagation(); EX.call(); });
        // 對話框中打字時，不要觸發遊戲按鍵（R 重設、C 視角、W/S 升降等）
        window.addEventListener('keydown', (e) => {
            const tag = e.target && e.target.tagName;
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { e.stopImmediatePropagation(); return; }
            if ((e.key === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) { e.preventDefault(); EX.call(); }
        }, true);
        document.addEventListener('click', (e) => {
            const b = e.target.closest && e.target.closest('#examPanel [data-ex]');
            if (!b) return;
            e.stopPropagation();
            const a = b.dataset.ex;
            if (a === 'call') EX.call();
            else if (a === 'menu') {
                if (EX.R && EX.R.mode === 'exam' && !EX.R.done && !confirmQuit()) return;
                if (EX.R) EX.R.done = true;
                EX.R = null; clearGuides(); openMenu();
            } else if (a === 'retry' && EX.R) { const o = EX.R.opt; EX.R.done = true; EX.R = null; startRun(o); }
        }, true);
        try { if (typeof PAD_BUTTONS !== 'undefined' && PAD_BUTTONS.setL2) PAD_BUTTONS.setL2(() => EX.call()); } catch (e) { /* 鍵盤版 */ }
        setLock(true);
    };
    let quitArmed = 0;
    function confirmQuit() {
        if (performance.now() - quitArmed < 3000) return true;
        quitArmed = performance.now();
        EX.banner('再按一次「放棄測驗」確認', 'bad', 2500);
        return false;
    }
    EX.onStart = function () { setTimeout(openMenu, 350); };
    EX.onReset = function () {
        placeDrone(false);
        if (EX.R && EX.R.mode === 'practice' && EX.R.item && EX.R.item.kind === 'flight') { const o = EX.R.opt; EX.R.done = true; EX.R = null; startRun(o); }
    };
    EX.blockReset = function () {
        if (EX.R && EX.R.mode === 'exam' && !EX.R.done) { EX.say('模擬考進行中不能重設（可按「放棄測驗」）'); return true; }
        return false;
    };
    EX.blockAuto = function (kind) {
        if (EX.locked) { EX.say('請先完成畫面上的對話框'); return true; }
        if (EX.R && EX.R.mode === 'exam' && !EX.R.done) { EX.say('模擬考請以搖桿手動' + (kind === 'takeoff' ? '起飛' : '降落')); return true; }
        return false;
    };
    EX.modeLabel = function () { return EX.positionMode ? '定位模式（GNSS 輔助懸停）' : '姿態模式（定高、無定位）'; };
})(window.EXAM);
