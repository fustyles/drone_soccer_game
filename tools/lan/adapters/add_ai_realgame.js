// ---- 區網連線：本遊戲的轉接設定（FAI 正式賽流程、AI 難度）----
const LAN_GAME = (() => {
    let lastKey = '';
    return {
        id: 'add_ai_realgame',
        desc: 'FAI 正式賽・3 人對戰 AI：藍隊 3 位玩家各用一台電腦，對戰 AI 紅隊；另一台電腦當主機，負責跑比賽並顯示全場',
        // FAI 正式賽：整個 match 物件（局數、階段、倒數、各局結果、罰球／點球大戰）同步給玩家，
        // 玩家端用遊戲原本的畫面函式重畫記分板、計時與賽事提示面板
        hostState: () => ({ m: LAN.pack(match), b: breakSec, d: redAIDifficulty }),
        applyState(x) {
            const m = LAN.unpack(x.m);
            Object.keys(m).forEach(k => { match[k] = m[k]; });
            breakSec = x.b;
            if (redAIDifficulty !== x.d) { redAIDifficulty = x.d; updateRedAIDifficultyHUD(); }
            // 倒數秒數每格都在變；其他內容（階段、局數、比分紀錄…）有變才重畫提示面板，避免每格重建畫面
            const key = JSON.stringify(x.m, (k, v) => /Left$|Remaining$|Elapsed$/.test(k) ? undefined : v);
            if (key !== lastKey) { lastKey = key; renderFaiOverlay(); updateScoreboard(); }
            updateClockUI();
            updateFaiOverlayTimer();
        },
        fx: {
            // 開賽／結束哨音
            whistle: {
                hook(emit) { const orig = playWhistle; playWhistle = (long) => { orig(long); emit([long]); }; },
                play(a) { playWhistle(a[0]); }
            }
        }
    };
})();
