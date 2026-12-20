// ---- 區網連線：操控方式轉接（USB 手把／藍牙控制板／序列埠控制板版）----
// 玩家電腦讀自己的手把（或控制板），把左右搖桿數值送給主機；主機寫入該機的 rig.gp，物理照常運算。
// 飛行模式（定高／手動油門）是全場共用設定，由主機決定並同步給玩家。
const LAN_INPUT = {
    gameSuffix: '-pad',      // 手把、藍牙、序列埠三種版本可以混在同一場（輸入方式相同），但不能和鍵盤版混用
    motorKeys: 'B／G',
    waitHelp: `<div>用<b style="color:#67e8f9">手把（或控制板）</b>操控：左搖桿＝油門／偏航，右搖桿＝前後左右</div>
                    <div>畫面上的<b style="color:#67e8f9">「手把」</b>按鈕可選擇手把、對應搖桿軸與校正（只需設定這台電腦的一支手把）</div>
                    <div><kbd>T</kbd>／R1 起飛　<kbd>L</kbd>／R2 降落　<kbd>C</kbd> 切換視角　<kbd>[</kbd><kbd>]</kbd> 視野　<kbd>M</kbd> 靜音</div>`,
    localSetup() { },   // 單機模式：維持原本的手把設定畫面
    hostSetup() {
        // 主機不接手把：各機的搖桿值都來自網路，本機不讀手把（否則會把玩家送來的數值蓋成 0）
        pollGamepad = function () { };
        if (padSetupOpen) closePadSetup();
    },
    clientSetup(rig) {
        // 這台電腦只操控自己的無人機：手把設定只留自己一個位置，沿用單機遊戲的手把設定（第 1 位玩家）
        const mine = padSlots.find(s => s.rig === rig);
        padSlots.length = 0;
        padSlots.push(mine);
        mine.idx = 0;
        mine.padIndex = null;
        mine.cfg = loadPadCfg(0);
        mine.name = rig.label + '（你）';
        const box = document.getElementById('psPlayers');
        if (box) box.innerHTML = '';
        psPlayerRows.length = 0;
        padEditSlot = -1;
        psSelectSlot(0);
        document.querySelectorAll('.js-btn-pad').forEach(b => { delete b.dataset.slot; });
        // 飛行模式由主機決定
        ['psModeHold', 'psModeManual'].forEach(id => {
            const b = document.getElementById(id);
            if (b) { b.disabled = true; b.style.opacity = '.55'; b.style.cursor = 'not-allowed'; b.title = '飛行模式由主機設定'; }
        });
    },
    // 每格讀一次自己的手把；沒接手把時回傳 null
    clientPoll() {
        pollGamepad();
        const s = padSlots[0], g = s && s.rig.gp;
        if (!g || !g.connected) return null;
        const q = (v) => Math.round(v * 100) / 100;
        return [q(g.lx), q(g.ly), q(g.rx), q(g.ry)];
    },
    hostApply(rig, g) {
        const was = rig.gp && rig.gp.connected;
        rig.gp = g ? { connected: true, lx: g[0], ly: g[1], rx: g[2], ry: g[3] } : { ...PAD_IDLE };
        if (!!g !== !!was) {
            padHudDot(rig, !!g);
            if (!g) rig.gpAltArmed = false;
        }
    },
    state: () => (flightModeManual ? 1 : 0),
    applyState(fm) {
        if (fm == null || flightModeManual === !!fm) return;
        flightModeManual = !!fm;
        updateFlightModeUI();
    }
};
