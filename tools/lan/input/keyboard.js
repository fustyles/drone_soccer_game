// ---- 區網連線：操控方式轉接（鍵盤／觸控版）----
// 玩家輸入只有按鍵與觸控搖桿，由連線核心直接處理；這裡沒有額外的裝置要同步
const LAN_INPUT = {
    gameSuffix: '',          // 鍵盤版的遊戲代號不加尾碼（主機與玩家必須同為鍵盤版）
    motorKeys: 'Shift+B／G',
    waitHelp: `<div><kbd>W</kbd>／<kbd>S</kbd> 油門上升／下降　<kbd>A</kbd>／<kbd>D</kbd> 偏航左／右</div>
                    <div><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> 前後左右移動</div>
                    <div><kbd>T</kbd> 起飛　<kbd>L</kbd> 降落　<kbd>C</kbd> 切換視角　<kbd>[</kbd><kbd>]</kbd> 視野　<kbd>M</kbd> 靜音</div>`,
    localSetup() { setupKeyboard(); },   // 單機模式：原本的同機多人鍵盤操作
    hostSetup() { },
    clientSetup() { },
    clientPoll: () => null,
    hostApply() { },
    state: () => null,
    applyState() { }
};
