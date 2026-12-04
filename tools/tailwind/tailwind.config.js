/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// 編譯共用樣式 tools/shared/tailwind.css 的設定：掃描所有遊戲 html 與共用原始檔，只輸出用到的 class
// 路徑以本設定檔所在位置為準（relative: true），在任何資料夾執行指令都可以
module.exports = {
    content: {
        relative: true,
        files: ['../../Keyboard/*.html', '../../GamePad/*.html', '../../WebBluetooth/*.html', '../../WebSerial/*.html', '../shared/*.js']
    },
    theme: { extend: {} },
    plugins: []
};
