// ============================================================
// 區網連線對戰模組（LAN）
//   · 主機（另一台電腦，觀戰）：跑完整比賽（物理、AI、碰撞、計分），玩家的按鍵與搖桿改由網路收進來；
//     每秒廣播 30 次比賽狀態；畫面為全場觀戰（V 鍵切換各玩家視角）
//   · 玩家（每人一台電腦）：不跑物理，只送出自己的按鍵、搖桿與起飛／降落指令；收到狀態後做位置內插，
//     全螢幕只畫自己的視角
//   · 各遊戲不同的部分（比賽計時、局數、AI 難度、額外音效）由 LAN_GAME 轉接設定提供
//   · 單機模式：同一台電腦分割畫面（不連線）
// 訊息經 lan_server.py 中繼（預設 ws://<主機IP>:8790）
// ============================================================
const LAN = (function () {
    const PLAYERS = RIGS.filter(r => !r.ai);   // 由真人操控的無人機＝可選的玩家位置
    const ROLE_NAMES = { host: '主機（觀戰）' };
    PLAYERS.forEach(r => { ROLE_NAMES[r.id] = r.label.replace('．', ''); });
    const SNAPSHOT_HZ = 30;          // 主機每秒廣播狀態次數
    const INTERP_DELAY = 80;         // 玩家端畫面比最新狀態晚 80ms 播放，用兩筆狀態內插，畫面才會平順
    const INPUT_HEARTBEAT = 100;     // 玩家端就算按鍵沒變，也每 100ms 補送一次（防止掉封包造成卡鍵）
    const GAME_KEYS = { w: 'w', s: 's', a: 'a', d: 'd', arrowup: 'arrowup', arrowdown: 'arrowdown', arrowleft: 'arrowleft', arrowright: 'arrowright' };

    const st = {
        role: null,           // null（尚未選擇）/ 'local' / 'host' / 玩家無人機的 id（例如 'b-atk'）
        ws: null, url: '', room: '1', connected: false, everConnected: false, fatal: null, hint: null,
        roster: { host: false, players: {} },
        overview: true,       // 主機：全場觀戰（true）或三格玩家視角（false）
        spec: null,           // 主機：全場觀戰用的視窗
        myRig: null,          // 玩家：自己的無人機
        keys: {}, lastKeySend: 0, keysDirty: false,
        snaps: [], lastSnapAt: 0,
        sendAcc: 0,
        rtt: null, lastPing: 0,
        orig: {}
    };
    const $ = (id) => document.getElementById(id);
    function isClient() { return st.role && st.role !== 'host' && st.role !== 'local'; }

    // 含無人機參照的狀態物件 ⇄ 可用 JSON 傳送的資料（無人機換成 '@rig:編號'）
    const isRig = (v) => v && typeof v === 'object' && v.constants && v.input && typeof v.id === 'string';
    function pack(obj) { return JSON.parse(JSON.stringify(obj, (k, v) => isRig(v) ? '@rig:' + v.id : v)); }
    function unpack(v) {
        if (typeof v === 'string' && v.startsWith('@rig:')) return findRig(v.slice(5));
        if (Array.isArray(v)) return v.map(unpack);
        if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = unpack(v[k]); }); return o; }
        return v;
    }

    // ---------------- 連線 ----------------
    function send(obj) {
        if (st.ws && st.ws.readyState === 1) st.ws.send(JSON.stringify(obj));
    }
    // 這個瀏覽器分頁的識別碼（重新整理仍相同）：伺服器靠它分辨「自己重新連線」和「別台電腦搶同一個位置」
    function tabId() {
        let id = '';
        try { id = sessionStorage.getItem('lanCid') || ''; } catch (e) { }
        if (!id) {
            id = Math.random().toString(36).slice(2) + Date.now().toString(36);
            try { sessionStorage.setItem('lanCid', id); } catch (e) { }
        }
        return id;
    }
    const roomTag = () => `場地「${st.room}」`;
    function connect() {
        setStatus(`連線中：${st.url} …`);
        let ws;
        try { ws = new WebSocket(st.url); } catch (e) { setStatus('伺服器位址格式錯誤（範例：ws://192.168.1.10:8790）', true); return; }
        st.ws = ws;
        ws.onopen = () => { ws.send(JSON.stringify({ t: 'hello', role: st.role, game: LAN_GAME.id + LAN_INPUT.gameSuffix, room: st.room, cid: tabId(), name: ROLE_NAMES[st.role], title: document.title.replace('區網連線｜', '').replace(/\s*[—-][^—-]*$/, '') + (LAN_INPUT.gameSuffix ? '（手把／控制板版）' : '（鍵盤／觸控版）') })); };
        ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMessage(m); };
        ws.onclose = () => {
            if (st.ws !== ws) return;
            st.connected = false;
            setStatus(st.everConnected ? '與伺服器斷線，2 秒後自動重新連線…' : '連不上伺服器：請確認手機 App 或主機的 start_lan_server.bat 已啟動、位址正確、防火牆已允許', true);
            if (st.fatal) { setStatus(st.fatal, true); return; }
            if (isClient()) showWait(st.everConnected ? '與伺服器斷線，正在重新連線…' : null);
            setTimeout(() => { if (st.ws === ws) connect(); }, 2000);
        };
        ws.onerror = () => { };
        // 心跳：視窗在背景時畫面迴圈會暫停，仍定時送出，伺服器才不會把這台當成斷線
        if (!st.heartbeat) st.heartbeat = setInterval(() => {
            const now = performance.now();
            if (now - st.lastPing > 4000) { send({ t: 'ping', c: now }); st.lastPing = now; }
        }, 3000);
    }
    function onMessage(m) {
        switch (m.t) {
            case 'welcome':
                st.connected = true; st.everConnected = true;
                setStatus(`已連線（${roomTag()}・${ROLE_NAMES[st.role]}）`);
                if (isClient()) showWait();
                break;
            case 'error':
                setStatus(m.msg, true);
                if (!m.fatal) { st.hint = m.msg; if (isClient()) showWait(); }   // 提醒（例如可能開錯遊戲）：主機連上前持續顯示
                if (m.fatal) { st.fatal = m.msg; st.connected = false; try { st.ws.close(); } catch (e) { } showFatal(m.msg); }
                break;
            case 'roster':
                st.roster = m; renderRoster();
                if (m.host) st.hint = null;
                if (isClient()) showWait();
                break;
            case 'pong':
                st.rtt = performance.now() - m.c;
                break;
            // ---- 主機收到 ----
            case 'in': hostOnInput(m); break;
            case 'cmd': hostOnCommand(m); break;
            case 'join': { const r = findRig(m.from); if (r) notifyLocal(r, '玩家已連線'); break; }
            case 'leave': hostOnLeave(m.from); break;
            // ---- 玩家收到 ----
            case 's': clientOnSnapshot(m); break;
            case 'n': if (st.myRig) notify(st.myRig, m.text); break;
            case 'fx': clientOnFx(m); break;
        }
    }

    // ---------------- 開場：選擇角色 ----------------
    function initUI() {
        let saved = '';
        try { saved = localStorage.getItem('lanServer') || ''; } catch (e) { }
        const q = new URLSearchParams(location.search);
        // 從手機 App（或其他區網伺服器）開啟網頁時，伺服器就是提供網頁的那台：自動填入，不用手打
        // http:// 網頁 → ws://；https:// 網頁（App 的加密連線，實驗）→ wss://（GitHub 網站除外）
        const local = location.host && !/\.github\.io$/i.test(location.hostname);
        const fromServer = local && location.protocol === 'http:' ? 'ws://' + location.host
            : local && location.protocol === 'https:' ? 'wss://' + location.host : '';
        $('lanServer').value = q.get('server') || fromServer || saved || 'ws://127.0.0.1:8790';
        let savedRoom = '';
        try { savedRoom = localStorage.getItem('lanRoom') || ''; } catch (e) { }
        $('lanRoom').value = q.get('room') || savedRoom || '1';
        $('lanGameDesc').textContent = LAN_GAME.desc;
        const hasAI = RIGS.some(r => r.ai);
        if (!hasAI) document.querySelectorAll('[data-ai-only]').forEach(e => e.remove());
        const box = $('lanPlayerRoles');
        PLAYERS.forEach((r, i) => {
            const b = document.createElement('div');
            b.className = 'lan-role ' + r.team;
            b.dataset.lanRole = r.id;
            b.innerHTML = `${ROLE_NAMES[r.id]}<small>玩家 ${i + 1}</small>`;
            box.appendChild(b);
        });
        document.querySelectorAll('[data-lan-role]').forEach(b => b.addEventListener('click', () => choose(b.dataset.lanRole)));
        // 網址參數可直接進入，例如 drone_soccer_competition_add_ai_lan.html?role=b-atk&server=ws://192.168.1.10:8790
        const r = q.get('role');
        if (r && (ROLE_NAMES[r] || r === 'local')) choose(r);
    }
    function choose(role) {
        st.role = role;
        const ov = $('lanOverlay');
        if (role === 'local') {   // 單機模式：同一台電腦分割畫面
            ov.remove();
            LAN_INPUT.localSetup();
            return;
        }
        st.url = $('lanServer').value.trim();
        if (!/^wss?:\/\//.test(st.url)) st.url = 'ws://' + st.url;
        if (!/:\d+(\/|$)/.test(st.url.replace(/^wss?:\/\//, ''))) st.url += st.url.startsWith('wss:') ? ':8791' : ':8790';   // wss 為 App 加密連線的埠號
        try { localStorage.setItem('lanServer', st.url); } catch (e) { }
        st.room = $('lanRoom').value.trim().slice(0, 20) || '1';
        try { localStorage.setItem('lanRoom', st.room); } catch (e) { }
        initAudio();   // 點擊當下啟用音效（瀏覽器規定要有使用者操作才能播放聲音）
        ov.remove();
        document.body.classList.add(role === 'host' ? 'lan-host' : 'lan-client');
        $('lanChip').style.display = 'block';
        if (role === 'host') becomeHost(); else becomeClient(role);
        connect();
    }
    function setStatus(text, warn) {
        const el = $('lanChipText'); if (el) { el.textContent = text; el.style.color = warn ? '#fca5a5' : '#a7f3d0'; }
        const w = $('lanWaitStatus'); if (w) { w.textContent = text; w.style.color = warn ? '#fca5a5' : '#94a3b8'; }
    }
    function renderRoster() {
        const p = st.roster.players || {};
        const html = PLAYERS.map(x => x.id).map(r =>
            `<span style="display:inline-block;margin:2px 6px 2px 0;padding:2px 8px;border-radius:9999px;border:1px solid ${p[r] ? 'rgba(52,211,153,.5)' : 'rgba(100,116,139,.4)'};color:${p[r] ? '#6ee7b7' : '#64748b'}">` +
            `${p[r] ? '●' : '○'} ${ROLE_NAMES[r]}</span>`).join('') +
            `<span style="display:inline-block;margin:2px 0;padding:2px 8px;border-radius:9999px;border:1px solid ${st.roster.host ? 'rgba(250,204,21,.5)' : 'rgba(100,116,139,.4)'};color:${st.roster.host ? '#fde047' : '#64748b'}">${st.roster.host ? '●' : '○'} 主機</span>`;
        document.querySelectorAll('.lan-roster').forEach(el => { el.innerHTML = html; });
    }

    // ============================================================
    // 主機
    // ============================================================
    function becomeHost() {
        LAN_INPUT.hostSetup();
        // 鍵盤：主機不操控無人機，只負責全場指令
        window.addEventListener('keydown', (e) => {
            const tag = e.target && e.target.tagName;
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.altKey || e.metaKey) return;
            const k = e.key.toLowerCase();
            if (e.repeat) return;
            if (k === 't') triggerGlobalTakeoff();
            else if (k === 'l') triggerGlobalLanding();
            else if (k === 'r') resetGame();
            else if (k === 'm') toggleSound();
            else if (k === 'v') toggleOverview();
            else return;
            e.preventDefault();
        });
        // 開場說明：主機用「開始比賽」按鈕開賽，不用任意鍵；並顯示玩家連線狀況
        document.querySelectorAll('#startOverlay p.kb-only').forEach(p => { if (/任意鍵/.test(p.textContent)) p.style.display = 'none'; });
        const btnStart = $('btnStart');
        if (btnStart) {
            const box = document.createElement('div');
            box.style.cssText = 'margin:0 0 10px;padding:8px 10px;border-radius:8px;border:1px solid rgba(16,185,129,.3);background:rgba(15,23,42,.8);font-size:12px;color:#cbd5e1';
            box.innerHTML = `<div style="color:#6ee7b7;font-weight:700;margin-bottom:4px">區網連線：玩家連線狀況（${PLAYERS.length} 個位置）</div><div class="lan-roster tech-font"></div>` +
                '<div style="color:#64748b;font-size:11px;margin-top:4px">玩家不必全部到齊也能開賽；沒有連線的位置不會動作。開賽後按 V 可切換全場／各玩家視角。</div>';
            btnStart.parentNode.insertBefore(box, btnStart);
        }
        // 全場觀戰視窗
        const c = document.createElement('div');
        c.id = 'specView';
        document.body.appendChild(c);
        const cam = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
        cam.position.set(5.2, 3.6, 0.0);
        st.spec = { id: 'spec', camera: cam, hideNetSide: 0 };
        PERF.split.addView(st.spec, c);
        const oc = new THREE.OrbitControls(cam, c);
        oc.target.set(0, 1.1, 0);
        oc.enableDamping = true; oc.dampingFactor = 0.08;
        oc.maxPolarAngle = Math.PI / 2 - 0.02;
        oc.minDistance = 1.5; oc.maxDistance = 12;
        oc.update();
        st.spec.controls = oc;
        applyOverview();
        // 全場觀戰下方的玩家資訊列
        const bar = document.createElement('div');
        bar.id = 'specBar';
        bar.innerHTML = '<div class="lan-roster tech-font"></div><div id="specStats" class="tech-font"></div>' +
            '<div style="color:#64748b">滑鼠拖曳旋轉、滾輪縮放　<b style="color:#94a3b8">V</b> 全場／各玩家視角　<b style="color:#94a3b8">T／L</b> 全體起飛／降落　<b style="color:#94a3b8">R</b> 重設　<b style="color:#94a3b8">' + LAN_INPUT.motorKeys + '</b> 馬達／檔位</div>';
        document.body.appendChild(bar);
        renderRoster();

        // 轉送事件給玩家：通知、特效、音效、球門閃燈
        st.orig = { notify, createExplosion, playChimeSound, playDeniedGoalSound, playCenterLineSound, flashGoalRing };
        notify = function (rig, text) {
            st.orig.notify(rig, text);
            if (rig && !rig.ai) send({ t: 'n', to: rig.id, text });
        };
        createExplosion = function (pos, color) {
            st.orig.createExplosion(pos, color);
            send({ t: 'fx', k: 'ex', p: [r3(pos.x), r3(pos.y), r3(pos.z)], c: color });
        };
        playChimeSound = function () { st.orig.playChimeSound(); send({ t: 'fx', k: 'chime' }); };
        playDeniedGoalSound = function () { st.orig.playDeniedGoalSound(); send({ t: 'fx', k: 'deny' }); };
        playCenterLineSound = function () { st.orig.playCenterLineSound(); send({ t: 'fx', k: 'center' }); };
        flashGoalRing = function (ring, color) { st.orig.flashGoalRing(ring, color); send({ t: 'fx', k: 'flash', team: ring.team, c: color }); };
        Object.entries(LAN_GAME.fx || {}).forEach(([k, f]) => f.hook(args => send({ t: 'fx', k, a: args })));
        setInterval(updateSpecStats, 250);
        // 主機視窗被切到背景或縮小時，瀏覽器會暫停畫面更新（requestAnimationFrame），比賽就會停住。
        // 改用不受背景限制的 Web Worker 計時器繼續推進比賽（背景時只跑比賽、不畫畫面）
        try {
            const tick = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16);'], { type: 'text/javascript' })));
            tick.onmessage = () => { if (document.hidden) gameStep(); };
        } catch (e) {
            setInterval(() => { if (document.hidden) gameStep(); }, 16);
            console.warn('無法建立背景計時器，主機視窗切到背景時比賽可能變慢', e);
        }
    }
    function notifyLocal(rig, text) { (st.orig.notify || notify)(rig, text); }
    function toggleOverview() { st.overview = !st.overview; applyOverview(); }
    function applyOverview() {
        const grid = $('arenaGrid'), spec = $('specView'), bar = $('specBar');
        if (grid) grid.style.display = st.overview ? 'none' : '';
        if (spec) spec.style.display = st.overview ? '' : 'none';
        if (bar) bar.style.display = st.overview ? '' : 'none';
        PERF.split.resize();
    }
    function hostOnInput(m) {
        const rig = findRig(m.from);
        if (!rig || rig.ai || !m.k) return;
        Object.keys(GAME_KEYS).forEach(k => {
            const v = !!m.k[k];
            // 與單機版相同：一按下油門升降鍵就退出自動起飛／降落
            if (v && !rig.keys[k] && (k === 'w' || k === 's')) rig.autoFlightState = 'none';
            rig.keys[k] = v;
        });
        applyRemoteTouch(rig, m.j);
        LAN_INPUT.hostApply(rig, m.g);   // 手把／控制板版：玩家的搖桿數值
        rig.lanSeen = performance.now();
    }
    // 玩家的觸控搖桿：和本機觸控相同，寫入該機的觸控輸入，物理照常運算
    function applyRemoteTouch(rig, j) {
        const L = j && j.l, R = j && j.r;
        rig.touchActiveLeft = !!L;
        rig.input.yaw = L ? L[0] : 0;
        rig.touchAltitudeInput = L ? L[1] : 0;
        rig.touchActive = !!R;
        rig.input.pitch = R ? R[0] : 0;
        rig.input.roll = R ? R[1] : 0;
    }
    function hostOnCommand(m) {
        const rig = findRig(m.from);
        if (!rig || rig.ai) return;
        if (m.c === 'takeoff') triggerTakeoff(rig);
        else if (m.c === 'land') triggerLanding(rig);
    }
    function hostOnLeave(role) {
        const rig = findRig(role);
        if (!rig) return;
        Object.keys(rig.keys).forEach(k => { rig.keys[k] = false; });
        applyRemoteTouch(rig, null);
        LAN_INPUT.hostApply(rig, null);
        if (rig.position.y > 0.15) triggerLanding(rig);   // 玩家斷線：自動降落，等重新連線
        notifyLocal(rig, '玩家已斷線：自動降落');
    }
    const r3 = (v) => Math.round(v * 1000) / 1000;
    function hostAfterFrame(delta) {
        const now = performance.now();
        PLAYERS.forEach(r => {   // 超過 1 秒沒收到某位玩家的按鍵（斷線或卡住），放開該機所有按鍵
            if (r.lanSeen && now - r.lanSeen > 1000) { Object.keys(r.keys).forEach(k => { r.keys[k] = false; }); applyRemoteTouch(r, null); LAN_INPUT.hostApply(r, null); r.lanSeen = 0; }
        });
        if (!st.connected) return;
        st.sendAcc += delta;
        if (st.sendAcc < 1 / SNAPSHOT_HZ) return;
        st.sendAcc = 0;
        const rigs = RIGS.map(r => {
            const m = r.mesh ? r.mesh.rotation : r.rotation;
            return [r.id, r3(r.position.x), r3(r.position.y), r3(r.position.z),
                r3(m.x), r3(m.y), r3(m.z), m.order,
                r3(r.velocity.x), r3(r.velocity.y), r3(r.velocity.z),
                r3(r.input.throttle || 0), r3(r.motorThrust || 0), r.readyToScore ? 1 : 0, r3(r.flightTime || 0), r.autoFlightState || 'none'];
        });
        send({ t: 's', go: matchStarted ? 1 : 0, sc: [scores.red, scores.blue],
            mt: MOTOR.state.type, g: MOTOR.state.gear, fm: LAN_INPUT.state(), x: LAN_GAME.hostState(), r: rigs });
    }
    function updateSpecStats() {
        const el = $('specStats'); if (!el) return;
        el.innerHTML = PLAYERS.map(r =>
            `<span style="margin-right:14px"><b style="color:${r.team === 'red' ? '#fda4af' : '#93c5fd'}">${ROLE_NAMES[r.id]}</b> 高 ${Math.max(0, r.position.y - 0.10).toFixed(2)} m　${(r.velocity.length() * 3.6).toFixed(1)} km/h</span>`).join('');
    }
    function prepareSpec() {
        PLAYERS.forEach(r => { if (r.mesh) r.mesh.visible = true; });
        setEndNetsVisible(0);
        RING_LIST.forEach(r => setGoalVisible(r, true));
        if (st.spec && st.spec.controls) st.spec.controls.update();
    }

    // ============================================================
    // 玩家
    // ============================================================
    function becomeClient(role) {
        st.myRig = findRig(role);
        st.myRig.__motor = true;   // 讓馬達模組在自己的面板顯示「有刷 · 低速 · 電量」標籤
        LAN_INPUT.clientSetup(st.myRig);
        // 開場說明換成「等待主機開賽」畫面
        const so = $('startOverlay'); if (so) so.remove();
        // 只保留自己的面板，全螢幕
        PLAYERS.forEach(r => { const root = $(r.id + '-root'); if (root && r !== st.myRig) root.style.display = 'none'; });
        const grid = $('arenaGrid');
        grid.style.gridTemplateColumns = '1fr'; grid.style.gridTemplateRows = '1fr';
        const lbl = $(role + '-root') && $(role + '-root').querySelector('.tech-font');
        if (lbl) lbl.textContent = st.myRig.label + '（你）';
        PERF.split.resize();
        // 上方按鈕：起飛／降落只控制自己；重設、難度、馬達與檔位由主機決定（隱藏）
        rebind('btnTakeoffAll', () => send({ t: 'cmd', c: 'takeoff' }));
        rebind('btnLandAll', () => send({ t: 'cmd', c: 'land' }));
        ['btnResetAll'].forEach(id => { const b = $(id); if (b) b.style.display = 'none'; });
        const diff = $('btnRedAIDifficulty'); if (diff) { diff.style.pointerEvents = 'none'; diff.title = 'AI 難度由主機設定'; }
        // 鍵盤：每位玩家都用 WASD＋方向鍵操控自己的無人機
        window.addEventListener('keydown', clientKey, true);
        window.addEventListener('keyup', clientKey, true);
        // 視窗失去焦點或切到背景時放開所有按鍵並立即送出（背景時畫面迴圈會暫停，不能等下一格）
        const releaseAll = () => {
            st.keys = {}; st.keysDirty = true;
            const r = st.myRig;
            r.touchActive = r.touchActiveLeft = false;
            r.input.pitch = r.input.roll = r.input.yaw = 0; r.touchAltitudeInput = 0;
            document.querySelectorAll('[id$="knobLeft"],[id$="knobRight"]').forEach(k => { k.style.transform = 'translate(0px, 0px)'; });
            sendInput(performance.now());
        };
        window.addEventListener('blur', releaseAll);
        document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
        showWait();
    }
    function rebind(id, fn) {
        const b = $(id); if (!b) return;
        const n = b.cloneNode(true);   // 複製一份以移除「全體起飛／降落」的事件
        b.parentNode.replaceChild(n, b);
        n.addEventListener('click', (e) => { e.stopPropagation(); fn(); n.blur(); });
    }
    function clientKey(e) {
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        const down = e.type === 'keydown';
        if (GAME_KEYS[k]) {
            if (!!st.keys[k] !== down) { st.keys[k] = down; st.keysDirty = true; }
            e.preventDefault(); e.stopImmediatePropagation();
            return;
        }
        if (!down || e.repeat || e.ctrlKey || e.altKey || e.metaKey) {
            if (e.code === 'KeyB' || e.code === 'KeyG') e.stopImmediatePropagation();
            return;
        }
        if (e.code === 'KeyB' || e.code === 'KeyG') {   // 馬達／檔位由主機決定
            e.stopImmediatePropagation(); e.preventDefault();
            notify(st.myRig, '馬達類型與檔位由主機設定');
            return;
        }
        if (k === 't') send({ t: 'cmd', c: 'takeoff' });
        else if (k === 'l') send({ t: 'cmd', c: 'land' });
        else if (k === 'c') cycleCameraModeFor(st.myRig);
        else if (k === 'm') toggleSound();
        else return;   // 其他按鍵（例如 [ ] 調整視野）交給遊戲本身的處理
        e.preventDefault(); e.stopImmediatePropagation();
    }
    function showFatal(msg) {
        const old = $('lanWait'); if (old) old.remove();
        const box = document.createElement('div');
        box.id = 'lanFatal';
        box.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.92);padding:16px';
        box.innerHTML = `<div class="glassmorphism" style="max-width:480px;width:100%;border-radius:16px;border:1px solid rgba(248,113,113,.45);padding:22px;text-align:center">
            <div style="color:#fca5a5;font-size:18px;font-weight:800;margin-bottom:10px">無法加入</div>
            <div style="color:#e2e8f0;font-size:14px;line-height:1.7;margin-bottom:16px"></div>
            <button type="button" style="padding:8px 18px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-weight:700;cursor:pointer">回到選擇畫面</button></div>`;
        box.querySelector('div > div:nth-child(2)').textContent = msg;
        box.querySelector('button').addEventListener('click', () => {
            const q = new URLSearchParams({ server: st.url, room: st.room });
            location.href = location.pathname + '?' + q.toString();
        });
        document.body.appendChild(box);
    }
    function showWait(msg) {
        if (st.fatal) return;
        let w = $('lanWait');
        const started = matchStarted && st.connected && !msg;
        if (started) { if (w) w.style.display = 'none'; return; }
        if (!w) {
            w = document.createElement('div');
            w.id = 'lanWait';
            w.innerHTML = `<div class="glassmorphism" style="max-width:560px;width:100%;border-radius:16px;border:1px solid rgba(16,185,129,.3);padding:20px;text-align:center">
                <div style="font-size:22px;font-weight:800;color:#93c5fd;margin-bottom:4px">${ROLE_NAMES[st.role]}</div>
                <div id="lanWaitMsg" style="color:#6ee7b7;font-weight:700;margin-bottom:10px"></div>
                <div class="lan-roster tech-font" style="font-size:12px;margin-bottom:12px"></div>
                <div class="tech-font" style="text-align:left;font-size:12px;color:#cbd5e1;line-height:1.9;background:rgba(15,23,42,.8);border:1px solid #1e293b;border-radius:8px;padding:10px 12px">
                    ${LAN_INPUT.waitHelp}
                    <div style="color:#64748b">馬達類型、速度檔位${typeof LAN_INPUT.state() === 'number' ? '、飛行模式' : ''}${RIGS.some(r => r.ai) ? '、AI 難度' : ''}與重設比賽由主機控制</div>
                </div>
                <div id="lanWaitStatus" class="tech-font" style="font-size:11px;margin-top:10px;color:#94a3b8"></div></div>`;
            document.body.appendChild(w);
            renderRoster();
        }
        w.style.display = 'flex';
        $('lanWaitMsg').textContent = msg || st.hint || (st.connected ? (st.roster.host ? '已連線，等待主機開始比賽…' : '已連線，等待主機連上…') : '連線中…');
        $('lanWaitMsg').style.color = !msg && st.hint ? '#fca5a5' : '#6ee7b7';
    }
    // 觸控搖桿（平板／手機）：左搖桿＝偏航＋升降、右搖桿＝前後左右；放開時為 null
    function touchState() {
        const r = st.myRig, q = (v) => Math.round((v || 0) * 100) / 100;
        return {
            l: r.touchActiveLeft ? [q(r.input.yaw), q(r.touchAltitudeInput)] : null,
            r: r.touchActive ? [q(r.input.pitch), q(r.input.roll)] : null
        };
    }
    function sendInput(now) {
        if (!st.connected) return;
        const touch = touchState();
        const pad = LAN_INPUT.clientPoll();   // 手把／控制板版：自己的搖桿數值（沒有則為 null）
        const touchKey = JSON.stringify([touch, pad]);
        // 按鍵變化立即送出；搖桿數值變化最多每 30 毫秒送一次（類比搖桿的微小雜訊不必每格都送）
        if (st.keysDirty || (touchKey !== st.lastTouchKey && now - st.lastKeySend > 30) || now - st.lastKeySend > INPUT_HEARTBEAT) {
            const k = {}; Object.keys(GAME_KEYS).forEach(n => { if (st.keys[n]) k[n] = 1; });
            send({ t: 'in', k, j: touch, g: pad });
            st.keysDirty = false; st.lastKeySend = now; st.lastTouchKey = touchKey;
        }
        if (now - st.lastPing > 2000) { send({ t: 'ping', c: now }); st.lastPing = now; }
    }
    function clientOnSnapshot(m) {
        const now = performance.now();
        st.snaps.push({ at: now, m });
        while (st.snaps.length > 2 && st.snaps[1].at < now - INTERP_DELAY - 200) st.snaps.shift();
        st.lastSnapAt = now;
        // 不需要內插的資料：直接套用最新值
        if (scores.red !== m.sc[0] || scores.blue !== m.sc[1]) { scores.red = m.sc[0]; scores.blue = m.sc[1]; updateScoreboard(); }
        MOTOR.state.type = m.mt; MOTOR.state.gear = m.g;
        LAN_INPUT.applyState(m.fm);
        LAN_GAME.applyState(m.x);
        if (m.go && !matchStarted) {
            matchStarted = true;
            initAudio();
            if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
            RIGS.forEach(rig => { if (!rig.synth) rig.synth = createEngineSynth(); });
            soundEnabled = true;
            showWait();
        } else if (!m.go && matchStarted) {
            matchStarted = false; showWait();
        }
        m.r.forEach(a => {
            const rig = findRig(a[0]); if (!rig) return;
            rig.readyToScore = !!a[13];
            rig.input.throttle = a[11];
            rig.motorThrust = a[12];
            rig.flightTime = a[14];
            rig.autoFlightState = a[15];
        });
    }
    const lerp = (a, b, t) => a + (b - a) * t;
    const lerpAng = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
    function applySnapshots() {
        const n = st.snaps.length;
        if (!n) return;
        const rt = performance.now() - INTERP_DELAY;
        let s0 = st.snaps[n - 1], s1 = s0, t = 0;
        for (let i = n - 1; i > 0; i--) {
            if (st.snaps[i - 1].at <= rt) { s0 = st.snaps[i - 1]; s1 = st.snaps[i]; t = Math.min(1, Math.max(0, (rt - s0.at) / Math.max(1, s1.at - s0.at))); break; }
            if (i === 1) { s0 = s1 = st.snaps[0]; t = 0; }
        }
        const map0 = {}; s0.m.r.forEach(a => { map0[a[0]] = a; });
        s1.m.r.forEach(b => {
            const a = map0[b[0]] || b;
            const rig = findRig(b[0]); if (!rig) return;
            rig.position.set(lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t));
            rig.velocity.set(lerp(a[8], b[8], t), lerp(a[9], b[9], t), lerp(a[10], b[10], t));
            const rx = lerpAng(a[4], b[4], t), ry = lerpAng(a[5], b[5], t), rz = lerpAng(a[6], b[6], t);
            if (rig.mesh) { rig.mesh.position.copy(rig.position); rig.mesh.rotation.set(rx, ry, rz, b[7] || 'XYZ'); }
            if (!rig.ai) { rig.rotation.y = ry; rig.currentPitch = rx; rig.currentRoll = rz; }
        });
    }
    function spinRotors(delta) {
        RIGS.forEach(rig => {
            const thr = rig.ai ? (rig.position.y > 0.12 ? 0.5 : 0) : rig.input.throttle;
            const spin = thr > 0.02 ? 8 + thr * 90 : 0;
            (rig.rotors || []).forEach((r, idx) => { r.rotation.y += ((idx === 0 || idx === 3) ? 1 : -1) * spin * delta; });
        });
    }
    function clientOnFx(m) {
        if (m.k === 'ex') createExplosion(new THREE.Vector3(m.p[0], m.p[1], m.p[2]), m.c);
        else if (m.k === 'chime') playChimeSound();
        else if (m.k === 'deny') playDeniedGoalSound();
        else if (m.k === 'center') playCenterLineSound();
        else if (m.k === 'flash') { const ring = RING_LIST.find(r => r.team === m.team); if (ring) flashGoalRing(ring, m.c); }
        else if (LAN_GAME.fx && LAN_GAME.fx[m.k]) LAN_GAME.fx[m.k].play(m.a || []);
    }
    // 玩家端每格：送按鍵 → 依狀態內插擺放六台無人機 → 鏡頭、音效、面板 → 只畫自己的視角
    function clientFrame(delta) {
        const now = performance.now();
        sendInput(now);
        applySnapshots();
        spinRotors(delta);
        updateParticles(delta);
        updateGoalDisplays();
        updateCameraFor(st.myRig);
        RIGS.forEach(updateDroneSoundFor);
        updateHUDFor(st.myRig);
        RIGS.forEach(rig => updateTailBeacon(rig.tailBeaconMat, rig.tailBeaconLight));
        if (st.connected && st.lastSnapAt && now - st.lastSnapAt > 2000) setStatus('收不到主機的比賽狀態：主機是否已開啟並連線？', true);
        else if (st.connected && st.hint) setStatus(st.hint, true);
        else if (st.connected) setStatus(`已連線（${roomTag()}・${ROLE_NAMES[st.role]}）${st.rtt != null ? '　延遲 ' + Math.round(st.rtt) + ' ms' : ''}`);
        PERF.split.renderViews(scene, [st.myRig], prepareRenderFor, restoreViewVisibility);
    }
    // 主機每格的畫面：全場觀戰或三格玩家視角
    function hostRender() {
        if (document.hidden) return;   // 背景時只跑比賽、不畫畫面
        if (st.overview && st.spec) PERF.split.renderViews(scene, [st.spec], prepareSpec, restoreViewVisibility);
        else PERF.split.renderViews(scene, PLAYERS, prepareRenderFor, restoreViewVisibility);
        if (st.connected) setStatus(`主機・${roomTag()}・已連線玩家 ${Object.values(st.roster.players || {}).filter(Boolean).length}／${PLAYERS.length}`);
    }

    // 除錯用（唯讀）：在瀏覽器主控台輸入 __lan.debug() 可查看連線與各機狀態
    function debug() {
        return { role: st.role, connected: st.connected, roster: st.roster, scores: [scores.red, scores.blue], x: LAN_GAME.hostState(), go: matchStarted,
            rtt: st.rtt, snaps: st.snaps.length, motor: [MOTOR.state.type, MOTOR.state.gear],
            rigs: RIGS.map(r => ({ id: r.id, x: +r.position.x.toFixed(2), y: +r.position.y.toFixed(2), z: +r.position.z.toFixed(2), yaw: +new THREE.Euler().setFromQuaternion((r.mesh || r).quaternion, 'YXZ').y.toFixed(2), gp: r.gp && r.gp.connected ? [r.gp.lx, r.gp.ly, r.gp.rx, r.gp.ry].map(v => +v.toFixed(2)) : null, thr: +(r.input.throttle || 0).toFixed(2), keys: r.ai ? undefined : Object.keys(r.keys).filter(k => r.keys[k]) })) };
    }
    return {
        get role() { return st.role; }, isClient, initUI, clientFrame, hostAfterFrame, hostRender, debug, pack, unpack,
        // 玩家電腦：手把／控制板的 R1、R2 起降，送指令給主機（與鍵盤 T／L 相同）
        cmd(c) { if (isClient() && (c === 'takeoff' || c === 'land')) send({ t: 'cmd', c }); }
    };
})();
window.__lan = LAN;
