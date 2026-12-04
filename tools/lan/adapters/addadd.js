// ---- 區網連線：本遊戲的轉接設定（比賽計時）----
const LAN_GAME = {
    id: 'addadd',
    desc: '3 對 3 真人對戰：紅藍兩隊 6 位玩家各用一台電腦；另一台電腦當主機，負責跑比賽並顯示全場',
    hostState: () => ({ ms: matchSeconds }),
    applyState(x) {
        if (matchSeconds !== x.ms) { matchSeconds = x.ms; updateMatchClockDisplay(); }
    },
    fx: {}
};
