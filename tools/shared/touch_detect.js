/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
        // 觸控裝置偵測（手機、平板；iPadOS 預設以桌面版 UA 開啟，需靠 maxTouchPoints 判斷）
        // 主要指標為手指（pointer: coarse）或無滑鼠懸停能力時視為觸控裝置；觸控筆電以滑鼠為主則維持鍵盤模式
        (function () {
            var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
            var isIPadDesktopUA = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
            var isTouch = mq('(pointer: coarse)') || (mq('(hover: none)') && navigator.maxTouchPoints > 0) || isIPadDesktopUA ||
                /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);
            if (isTouch) document.documentElement.classList.add('touch-device');
        })();
    
