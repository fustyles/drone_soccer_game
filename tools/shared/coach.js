/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// COACH：教練機模式（單人挑戰 AI 的前鋒機／防守機頁面）
//   學員與教練在同一台電腦上同時操控同一台無人機，最後輸出由「混控」決定聽誰的：
//   · 自動逐軸優先：教練哪一軸（高度／偏航／前後／左右）離開中位，那一軸就聽教練的；
//     教練回中後再等 GRACE_MS 才交還學員（這段時間該軸為中位，無人機先穩住）
//   · 完全接管：教練按 L1（控制板第 7 個值、USB 手把 LB）或鍵盤 N 切換，四軸全部由教練控制
//   · 起飛、降落、馬達、速度檔位兩人都能按（沿用原本的按鍵與按鈕）
//   鍵盤版：學員用原本鍵位；教練用 G／V 升降、F／B 偏航、U／H 前後、Y／J 左右、N 接管
//           （開啟教練機模式時，馬達／檔位改按 Shift+B／Shift+G，與鍵盤多人版相同）
//   USB 手把版：在「搖桿設定」面板的「教練」頁指定教練手把並校正（可不指定）
//   藍牙控制板、序列埠控制板版：在「搖桿設定」的「教練」頁連第二塊控制板（第二台藍牙／第二個序列埠），或改選 USB 手把；
//           教練的 R1／R2 也能起飛／降落（PAD_BUTTONS），L1 切換接管；各版本都可按鍵盤 N 切換接管
//   遊戲端整合：
//     鍵盤版：COACH.setup({ kind: 'keyboard' })；每個物理步呼叫 COACH.mixKeys(keys, studentKeys)，
//             觸控輸入在 COACH.owns(軸) 為 true 時不生效
//     手把類：COACH.setup({ kind: 'pad' 或 'board', getStudentIndex, setStudentIndex, readSticks(教練裝置), openSetup(角色) })；
//             控制板版另給 board：{ type: 'serial'|'ble', lineRe, student: { get, close, open }, baud, portLabel, bleOptions, bleFindChar, makeFeeder }
//             pollGamepad() 讀完學員搖桿後呼叫 COACH.mixPad(gamepadInput, 是否暫停)
// ============================================================
const COACH = (function () {
    const AXES = ['alt', 'yaw', 'pitch', 'roll'];
    const AXIS_NAME = { alt: '高度', yaw: '偏航', pitch: '前後', roll: '左右' };
    const STORE_KEY = 'droneCoachMode1';
    const GRACE_MS = 400;          // 教練回中後延遲交還學員的時間
    const PAD_ACTIVE = 0.15;       // 教練搖桿超過此量視為介入
    const KEY_MAP = { g: ['alt', 1], v: ['alt', -1], f: ['yaw', -1], b: ['yaw', 1], u: ['pitch', 1], h: ['pitch', -1], y: ['roll', -1], j: ['roll', 1] };
    const TAKEOVER_KEY = 'n';

    let cfg = { kind: 'keyboard', notify: null, getStudentIndex: null, setStudentIndex: null, readSticks: null, openSetup: null, board: null, action: null };
    let enabled = false;
    try { enabled = localStorage.getItem(STORE_KEY) === '1'; } catch (e) {}

    const coach = { alt: 0, yaw: 0, pitch: 0, roll: 0 };   // 教練輸入（-1～+1；高度、前後、右、順時針為正）
    const owner = { alt: false, yaw: false, pitch: false, roll: false };   // true＝該軸目前聽教練的
    const releaseAt = { alt: 0, yaw: 0, pitch: 0, roll: 0 };
    const keyDown = {};
    let keyTakeover = false, takeoverPrev = false;   // 接管：鍵盤 N 或教練 L1 切換
    let coachIndex = null, coachPadName = '', coachPadSeen = false;
    let anyPrev = false, lastT = 0;
    const stats = { count: 0, ms: 0 };

    function notify(t) { if (cfg.notify) cfg.notify(t); }
    function takeover() { return enabled && keyTakeover; }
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
        if (!enabled || e.ctrlKey || e.altKey || e.metaKey || editable(e)) return;
        const k = (e.key || '').toLowerCase();
        if (k === TAKEOVER_KEY && !e.shiftKey) { if (!e.repeat) { keyTakeover = !keyTakeover; update(); } return; }   // 各版本都可用 N 切換接管
        if (cfg.kind !== 'keyboard') return;
        if (e.shiftKey && (k === 'b' || k === 'g')) return;   // Shift+B／Shift+G：馬達與檔位
        if (k in KEY_MAP) { keyDown[k] = true; e.preventDefault(); }
    }
    function onKeyUp(e) {
        const k = (e.key || '').toLowerCase();
        if (k in KEY_MAP) keyDown[k] = false;
    }
    function clearKeys() { for (const k in keyDown) keyDown[k] = false; }

    // ---------------- 手把類：教練手把在「搖桿設定」面板指定（可不指定） ----------------
    const COACH_PAD_KEY = 'droneCoachPad1';
    try { const v = localStorage.getItem(COACH_PAD_KEY); if (v !== null && v !== '') coachIndex = +v; } catch (e) {}
    function padList() {
        try { return navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch (e) { return []; }
    }
    function studentIndex() { return cfg.kind === 'pad' && cfg.getStudentIndex ? cfg.getStudentIndex() : null; }
    // 指定教練手把（null＝不使用）
    function setCoachPad(i) {
        coachIndex = (i === null || i === undefined || i === '') ? null : +i;
        try { localStorage.setItem(COACH_PAD_KEY, coachIndex === null ? '' : String(coachIndex)); } catch (e) {}
        renderPanel();
    }
    function findCoachPad() {
        if (cfg.kind === 'keyboard' || coachIndex === null) { coachPadName = ''; return null; }
        const p = padList()[coachIndex] || null;
        const ok = p && p.connected !== false && p.index !== studentIndex();
        coachPadName = ok ? p.id : '';
        if (ok) coachPadSeen = true;
        return ok ? p : null;
    }
    // 讀教練搖桿：用頁面的 readSticks 套上教練自己的軸對應、校正與死區
    function applySticks(dev) {
        let st = cfg.readSticks ? cfg.readSticks(dev) : [{ x: 0, y: 0 }, { x: 0, y: 0 }];
        // 控制板版的教練若改用 USB 手把：頁面 readSticks 不會對調（控制板資料在收到時已對調），這裡補上美國手／日本手對調
        if (cfg.kind === 'board' && dev !== boardPad && typeof STICK_MODE !== 'undefined') st = STICK_MODE.sticks(st);
        coach.yaw = st[0].x; coach.alt = st[0].y; coach.roll = st[1].x; coach.pitch = st[1].y;
    }
    function readCoachPad(blocked) {
        AXES.forEach(a => { coach[a] = 0; });
        if (!enabled) return null;
        const p = findCoachPad();
        if (!p || blocked) return p;
        applySticks(p);
        return p;
    }
    // ---------------- 控制板版：教練連第二塊控制板（序列埠／藍牙） ----------------
    const BOARD_TIMEOUT_MS = 500;   // 超過 0.5 秒沒收到資料視為訊號中斷，教練輸入歸零
    const BLE_COACH_KEY = 'droneCoachBle1';
    const cb = { port: null, reader: null, loop: null, device: null, ch: null, onValue: null, closing: false, connecting: false,
                 label: '', error: '', raw: null, lastAt: 0, retryTimer: null };
    function bc() { return cfg.board || null; }
    function boardFresh() { return !!(cb.port || cb.device) && cb.lastAt > 0 && performance.now() - cb.lastAt < BOARD_TIMEOUT_MS; }
    // 每行「左X,左Y,右X,右Y[,R1,R2,L1]」（0～255）；R1／R2／L1 交給 PAD_BUTTONS 判斷
    function boardLine(line) {
        const b = bc();
        const m = b && b.lineRe.exec(line);
        if (!m) return;
        let v = [+m[1], +m[2], +m[3], +m[4]];
        if (v.some(n => n > 255)) return;
        if (typeof STICK_MODE !== 'undefined') v = STICK_MODE.board(v);   // 日本手：左X,右Y,右X,左Y
        cb.raw = v;
        cb.lastAt = performance.now();
        if (typeof PAD_BUTTONS !== 'undefined') PAD_BUTTONS.boardLine(boardPad, line);
    }
    // X：0(左)～127(中)～255(右)；Y：0(上)～128(中)～255(下)；換成和學員虛擬手把相同的 -1～+1 原始值，校正由頁面處理
    function bx(v) { return v >= 127 ? (v - 127) / 128 : (v - 127) / 127; }
    function by(v) { return v >= 128 ? (v - 128) / 127 : (v - 128) / 128; }
    const boardPad = { id: '教練控制板', index: -1, axes: [0, 0, 0, 0], buttons: [] };
    function boardOpen() { return !!(cb.port || cb.device); }
    function updateBoardPad() {
        const v = cb.raw && boardFresh() ? cb.raw : [127, 128, 127, 128];
        boardPad.axes[0] = bx(v[0]); boardPad.axes[1] = by(v[1]); boardPad.axes[2] = bx(v[2]); boardPad.axes[3] = by(v[3]);
        boardPad.id = '教練控制板：' + (cb.label || '');
        return boardPad;
    }
    function boardStatus() {
        if (cb.connecting) return '連線中…';
        if (!cb.port && !cb.device) return cb.error || '未連線';
        if (cb.error) return `${cb.label}：${cb.error}`;
        if (!cb.lastAt) return `${cb.label}：已連線，等待搖桿資料…`;
        if (!boardFresh()) return `${cb.label}：訊號中斷（超過 0.5 秒沒收到資料）`;
        return `${cb.label}：收到資料`;
    }
    function boardErr(t) { cb.error = t; renderPanel(); }

    // 序列埠
    async function serialLoop(port) {
        const decoder = new TextDecoder();
        let buf = '';
        while (port.readable && !cb.closing) {
            const reader = port.readable.getReader();
            cb.reader = reader;
            try {
                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    buf += decoder.decode(value, { stream: true });
                    let i;
                    while ((i = buf.indexOf('\n')) >= 0) { boardLine(buf.slice(0, i)); buf = buf.slice(i + 1); }
                    if (buf.length > 256) buf = '';   // 一直沒有換行，多半是鮑率錯誤造成的亂碼
                }
            } catch (e) {
                // 雜訊造成的讀取錯誤可以繼續讀；拔掉 USB 時 port.readable 會變成 null，迴圈自然結束
            } finally {
                try { reader.releaseLock(); } catch (e) {}
                cb.reader = null;
            }
        }
    }
    async function serialOpenCoach(port, quiet) {
        const b = bc();
        if (cb.port || cb.connecting) return false;
        if (port === b.student.get()) { if (!quiet) boardErr('這個序列埠是學員的控制板，請選另一個'); return false; }
        cb.connecting = true; cb.error = ''; renderPanel();
        try { await port.open({ baudRate: b.baud(), bufferSize: 4096 }); }
        catch (e) {
            cb.connecting = false;
            if (!quiet) boardErr(e && e.name === 'InvalidStateError'
                ? '這個序列埠已被開啟（學員控制板、Arduino 序列埠監控視窗或其他分頁正在使用），請選另一個'
                : '無法開啟序列埠：' + (e && e.message ? e.message : e));
            else renderPanel();
            return false;
        }
        cb.port = port; cb.closing = false; cb.connecting = false; cb.lastAt = 0; cb.raw = null; cb.error = '';
        cb.label = b.portLabel ? b.portLabel(port) : '序列埠';
        cb.loop = serialLoop(port).then(async () => {
            if (cb.closing || cb.port !== port) return;
            try { await port.close(); } catch (e) {}
            cb.port = null;
            cb.error = '教練控制板已中斷連線（USB 被拔除？）';
            renderPanel();
        });
        notify('教練控制板序列埠已開啟');
        renderPanel();
        return true;
    }
    async function serialCloseCoach() {
        const port = cb.port;
        if (!port) return;
        cb.closing = true;
        try { if (cb.reader) await cb.reader.cancel(); } catch (e) {}
        try { await cb.loop; } catch (e) {}
        try { await port.close(); } catch (e) {}
        cb.port = null; cb.closing = false; cb.error = ''; cb.lastAt = 0; cb.raw = null;
        renderPanel();
    }
    async function serialRequestCoach() {
        if (!navigator.serial) { boardErr('這個瀏覽器不支援序列埠，請用電腦版 Chrome 或 Edge'); return; }
        let port;
        try { port = await navigator.serial.requestPort(); }
        catch (e) { if (!(e && e.name === 'NotFoundError')) boardErr('無法選擇序列埠：' + (e && e.message ? e.message : e)); return; }
        await serialOpenCoach(port, false);
    }
    // 已授權過、目前沒有被開啟、也不是學員用的序列埠，自動接成教練控制板（學員控制板要先連上）
    function serialAutoCoach() {
        const b = bc();
        if (!enabled || cb.port || cb.connecting || !navigator.serial) return;
        navigator.serial.getPorts().then(ports => {
            const stu = b.student.get();
            if (!stu) return;
            const p = ports.find(q => q !== stu && !q.readable);
            if (p) serialOpenCoach(p, true);
        }).catch(() => {});
    }

    // 藍牙
    async function bleConnectCoach(device) {
        const b = bc();
        cb.connecting = true; renderPanel();
        try {
            const server = await device.gatt.connect();
            const found = await b.bleFindChar(server);
            if (!found) throw new Error('這台裝置沒有支援的藍牙透傳服務');
            if (cb.device !== device || cb.closing) { try { device.gatt.disconnect(); } catch (e) {} return false; }
            const feed = b.makeFeeder(boardLine);
            cb.ch = found.ch;
            cb.onValue = ev => feed(ev.target.value);
            found.ch.addEventListener('characteristicvaluechanged', cb.onValue);
            await found.ch.startNotifications();
            cb.connecting = false; cb.error = ''; cb.lastAt = 0; cb.raw = null;
            renderPanel();
            return true;
        } catch (e) {
            cb.connecting = false;
            cb.error = '連線失敗：' + (e && e.message ? e.message : e);
            renderPanel();
            return false;
        }
    }
    function bleDetachCoach() {
        if (cb.ch && cb.onValue) { try { cb.ch.removeEventListener('characteristicvaluechanged', cb.onValue); } catch (e) {} }
        cb.ch = null; cb.onValue = null;
    }
    function bleRetryCoach(device) {
        clearTimeout(cb.retryTimer);
        cb.retryTimer = setTimeout(async () => {
            if (cb.device !== device || cb.closing || !enabled) return;
            if (!(await bleConnectCoach(device)) && cb.device === device) bleRetryCoach(device);
        }, 2000);
    }
    async function bleAdoptCoach(device, quiet) {
        const b = bc();
        if (cb.device) return false;
        if (device === b.student.get()) { if (!quiet) boardErr('這台是學員的藍牙控制板，請選另一台'); return false; }
        cb.device = device; cb.closing = false; cb.label = device.name || '未命名藍牙裝置';
        if (!device.__droneCoachHooked) {
            device.__droneCoachHooked = true;
            device.addEventListener('gattserverdisconnected', () => {
                if (cb.device !== device || cb.closing) return;
                bleDetachCoach();
                cb.error = '連線中斷，正在自動重新連線…';
                renderPanel();
                bleRetryCoach(device);
            });
        }
        try { localStorage.setItem(BLE_COACH_KEY, device.id); } catch (e) {}
        const ok = await bleConnectCoach(device);
        if (ok) notify('教練藍牙控制板已連線');
        else if (quiet) bleRetryCoach(device);
        else { cb.device = null; renderPanel(); }
        return ok;
    }
    async function bleCloseCoach() {
        const device = cb.device;
        if (!device) return;
        cb.closing = true;
        clearTimeout(cb.retryTimer);
        try { if (cb.ch) await cb.ch.stopNotifications(); } catch (e) {}
        bleDetachCoach();
        try { if (device.gatt.connected) device.gatt.disconnect(); } catch (e) {}
        cb.device = null; cb.closing = false; cb.connecting = false; cb.error = ''; cb.lastAt = 0; cb.raw = null;
        renderPanel();
    }
    async function bleRequestCoach() {
        if (!navigator.bluetooth) { boardErr('這個瀏覽器不支援 Web Bluetooth，請用 Chrome 或 Edge'); return; }
        let device;
        try { device = await navigator.bluetooth.requestDevice(bc().bleOptions()); }
        catch (e) { if (!(e && e.name === 'NotFoundError')) boardErr('無法選擇藍牙裝置：' + (e && e.message ? e.message : e)); return; }
        await bleAdoptCoach(device, false);
    }
    // 開網頁時接回上次的教練藍牙控制板（瀏覽器支援 getDevices 時）
    function bleAutoCoach() {
        if (!enabled || cb.device || !navigator.bluetooth || typeof navigator.bluetooth.getDevices !== 'function') return;
        let last = null;
        try { last = localStorage.getItem(BLE_COACH_KEY); } catch (e) {}
        if (!last) return;
        navigator.bluetooth.getDevices().then(devices => {
            const d = devices.find(x => x.id === last);
            if (d && d !== bc().student.get()) bleAdoptCoach(d, true);
        }).catch(() => {});
    }

    function boardConnect() { const b = bc(); if (!b) return; if (b.type === 'serial') serialRequestCoach(); else bleRequestCoach(); }
    function boardClose() { const b = bc(); if (!b) return Promise.resolve(); return b.type === 'serial' ? serialCloseCoach() : bleCloseCoach(); }
    function boardAuto() { const b = bc(); if (!b) return; if (b.type === 'serial') serialAutoCoach(); else bleAutoCoach(); }
    // 對調學員與教練控制板：兩邊都先中斷，再交換重新連上（不用重新選裝置）
    async function swapBoards() {
        const b = bc();
        const stu = b && b.student.get(), co = b && (b.type === 'serial' ? cb.port : cb.device);
        if (!stu || !co) { notify('需要學員與教練兩塊控制板都連線才能對調'); return; }
        await boardClose();
        await b.student.close();
        await b.student.open(co);
        if (b.type === 'serial') await serialOpenCoach(stu, false); else await bleAdoptCoach(stu, false);
        notify('已對調學員與教練控制板');
    }

    // 讀教練輸入：控制板版優先用教練控制板，沒有時改用 USB 手把
    function readCoach(blocked) {
        let src = null, dev = null;
        if (enabled && cfg.kind === 'board' && boardFresh()) {
            AXES.forEach(a => { coach[a] = 0; });
            if (!blocked) applySticks(updateBoardPad());
            src = 'board'; dev = boardPad;
        } else {
            dev = readCoachPad(blocked);
            src = dev ? 'pad' : null;
        }
        coachButtons(dev, blocked);
        return src;
    }
    // 教練的按鍵：L1 切換接管；R1／R2 起飛／降落（兩人都能按）
    function coachButtons(dev, blocked) {
        if (typeof PAD_BUTTONS === 'undefined') return;
        const o = PAD_BUTTONS.poll('coach', enabled ? dev : null);
        if (blocked || !enabled) return;
        if (o.l1) keyTakeover = !keyTakeover;
        if (o.r1 && cfg.action) cfg.action('takeoff');
        if (o.r2 && cfg.action) cfg.action('land');
    }

    // 搖桿設定面板「教練」頁監看的裝置：教練控制板（有連線時）或指定的教練手把
    function device() {
        if (!enabled) return null;
        if (cfg.kind === 'board' && boardOpen()) return updateBoardPad();
        return findCoachPad();
    }
    function deviceStatus() {
        if (cfg.kind === 'board' && boardOpen()) return '教練控制板 · ' + boardStatus();
        const p = findCoachPad();
        if (p) return '教練手把 · ' + p.id;
        return cfg.kind === 'board' ? '教練：尚未連接控制板或選擇 USB 手把（可不設定）' : '教練：尚未選擇手把（可不設定）';
    }

    // gi：遊戲物理讀取的手把輸入 { connected, lx, ly, rx, ry }（已填入學員搖桿）；blocked：設定面板開啟中
    function mixPad(gi, blocked) {
        const p = readCoach(blocked);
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

    // ---------------- 開關 ----------------
    function setEnabled(on) {
        enabled = !!on;
        try { localStorage.setItem(STORE_KEY, enabled ? '1' : '0'); } catch (e) {}
        keyTakeover = false;
        clearKeys();
        AXES.forEach(a => { coach[a] = 0; owner[a] = false; });
        if (cfg.kind === 'keyboard' && typeof MOTOR !== 'undefined' && MOTOR.setShiftKeys) MOTOR.setShiftKeys(enabled);
        if (cfg.kind === 'board') { if (enabled) boardAuto(); else boardClose(); }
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
        if (cfg.kind !== 'keyboard' && coachIndex === null && !boardFresh())
            return { key: 'wait', text: cfg.kind === 'board' ? '教練機模式 · 未連接教練控制板或手把' : '教練機模式 · 未偵測到教練手把', color: C.muted };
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
            const btnCss = 'margin-top:6px;padding:4px 10px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;cursor:pointer';
            dev = `<div style="margin-top:10px;font-weight:700;color:#e2e8f0">裝置</div>` +
                row('學員', cfg.kind === 'board' ? '控制板（搖桿設定「學員」頁）' : '搖桿設定「學員」頁選的手把') +
                row('教練', `<span data-coach-dev>${enabled ? deviceStatus() : '開啟教練機模式後設定'}</span>`) +
                row('教練接管', (cfg.kind === 'board' ? '教練控制板 L1（第 7 個值）、' : '') + 'USB 手把 L1（LB）或鍵盤 N，按一下切換') +
                row('教練起降', (cfg.kind === 'board' ? '教練控制板 R1／R2（第 5、6 個值）、' : '') + 'USB 手把 R1／R2（RB／RT）') +
                `<div style="margin-top:4px">教練的裝置在「搖桿設定」面板的「教練」頁選擇與校正，也可以不設定（只用鍵盤 N 接管）。</div>` +
                (cfg.openSetup ? `<button type="button" data-coach-setup style="${btnCss}">開啟搖桿設定（教練）</button>` : '');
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
            else if (t.closest('[data-coach-setup]')) { closePanel(); if (cfg.openSetup) cfg.openSetup('coach'); }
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
        window.addEventListener('keydown', onKeyDown, true);
        if (cfg.kind === 'keyboard') {
            window.addEventListener('keyup', onKeyUp, true);
            window.addEventListener('blur', clearKeys);
            if (enabled && typeof MOTOR !== 'undefined' && MOTOR.setShiftKeys) MOTOR.setShiftKeys(true);
        }
        if (cfg.kind === 'board' && cfg.board) {
            // 學員控制板先自動接回，之後才接教練控制板
            setTimeout(boardAuto, 1500);
            if (cfg.board.type === 'serial' && navigator.serial) {
                navigator.serial.addEventListener('connect', () => setTimeout(boardAuto, 600));
            }
        }
        const run = () => setTimeout(initUI, 0);
        if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
    }

    return {
        setup, mixKeys, mixPad, owns, isCoachPad, setEnabled, setCoachPad, device, deviceStatus,
        swapBoards, boardConnect, boardClose, boardOpen, boardStatus, boardLine, padList,
        get coachPadIndex() { return coachIndex; }, get enabled() { return enabled; }, stats,
    };
})();
