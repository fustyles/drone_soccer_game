// ---- 區網連線：本遊戲的轉接設定（比賽計時、AI 難度）----
const LAN_GAME = {
    id: 'add_ai',
    desc: '3 人對戰 AI：藍隊 3 位玩家各用一台電腦，對戰 AI 紅隊；另一台電腦當主機，負責跑比賽並顯示全場',
    hostState: () => ({ ms: matchSeconds, d: redAIDifficulty }),
    applyState(x) {
        if (matchSeconds !== x.ms) { matchSeconds = x.ms; updateMatchClockDisplay(); }
        if (redAIDifficulty !== x.d) { redAIDifficulty = x.d; updateRedAIDifficultyHUD(); }
    },
    fx: {}
};
