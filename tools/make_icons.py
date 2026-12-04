# 作者：法蘭斯 (台灣高雄)
# 網站：https://github.com/fustyles
"""產生共用圖示樣式 tools/shared/icons.css（原創 SVG，24×24 格線）。
每個圖示是一個 CSS class：<i class="ic ic-gamepad"></i>，顏色跟著文字顏色（currentColor），大小跟著字級（1em）。
新增圖示：在 ICONS 加一筆 SVG 內容，執行本程式，再執行 tools/sync_shared.py。
"""
import os
import urllib.parse

S = "fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'"   # 線條
F = "fill='black'"
def stroke(w):   # 指定線寬的線條樣式
    return f"fill='none' stroke='black' stroke-width='{w}' stroke-linecap='round' stroke-linejoin='round'"                                                                                   # 實心

ICONS = {
    # 手把：圓角機身、十字鍵、兩顆按鈕
    'gamepad': f"<path {S} d='M7 7h10a5 5 0 0 1 4.9 6l-.8 3.6a2.6 2.6 0 0 1-4.4 1.2L14.5 15h-5l-2.2 2.8a2.6 2.6 0 0 1-4.4-1.2L2.1 13A5 5 0 0 1 7 7z'/>"
               f"<path {S} d='M7.5 10v3M6 11.5h3'/><circle {F} cx='15.5' cy='10.5' r='1.1'/><circle {F} cx='17.5' cy='12.5' r='1.1'/>",
    # 喇叭＋聲波
    'volume-high': f"<path {F} d='M3 9h4l5-4v14l-5-4H3z'/><path {S} d='M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11'/>",
    # 喇叭＋打叉（靜音）
    'volume-xmark': f"<path {F} d='M3 9h4l5-4v14l-5-4H3z'/><path {S} d='M16 9.5l5 5M21 9.5l-5 5'/>",
    # 相機
    'camera': f"<path {S} d='M3 8h4l2-3h6l2 3h4v11H3z'/><circle {S} cx='12' cy='13' r='3.5'/>",
    # 起飛：機身朝右上、地平線
    'plane-departure': f"<path {F} d='M2.5 15.5l2-1 3 1.2 4.6-2.9-5-4.6 2-1 7 3.4 3.2-2c1-.6 2.3-.3 2.6.5.3.8-.2 1.7-1.2 2.2L7 17.6z'/><path {S} d='M3 21h18'/>",
    # 降落：機身朝右下、地平線
    'plane-arrival': f"<g transform='translate(0 23) scale(1 -1)'><path {F} d='M2.5 15.5l2-1 3 1.2 4.6-2.9-5-4.6 2-1 7 3.4 3.2-2c1-.6 2.3-.3 2.6.5.3.8-.2 1.7-1.2 2.2L7 17.6z'/></g><path {S} d='M3 21h18'/>",
    # 雙向循環箭頭（重設）
    'arrows-rotate': f"<path {S} d='M20 11a8 8 0 0 0-14.3-4.6L4 8M4 13a8 8 0 0 0 14.3 4.6L20 16'/><path {S} d='M4 3v5h5M20 21v-5h-5'/>",
    # 單向循環箭頭
    'rotate-right': f"<path {S} d='M20 12a8 8 0 1 1-2.6-5.9L20 8.5'/><path {S} d='M20 3v5.5h-5.5'/>",
    # 開啟資料夾
    'folder-open': f"<path {S} d='M3 19V6a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v2'/><path {S} d='M3 19l3-8h16l-3 8z'/>",
    # 磁碟片（儲存）
    'floppy-disk': f"<path {S} d='M4 4h12l4 4v12H4z'/><path {S} d='M8 4v5h7V4M7 20v-6h10v6'/>",
    # 滑桿（設定）
    'sliders': f"<path {S} d='M4 6h16M4 12h16M4 18h16'/><circle {F} cx='9' cy='6' r='2.4'/><circle {F} cx='15' cy='12' r='2.4'/><circle {F} cx='7' cy='18' r='2.4'/>",
    # 空心圓
    'circle': f"<circle {S} cx='12' cy='12' r='8.5'/>",
    # 疊層
    'layer-group': f"<path {S} d='M12 3l9 5-9 5-9-5z'/><path {S} d='M3 12.5l9 5 9-5'/><path {S} d='M3 17l9 5 9-5'/>",
    # 獎盃
    'trophy': f"<path {S} d='M7 4h10v5a5 5 0 0 1-10 0z'/><path {S} d='M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8'/>",
    # 無線訊號（取代藍牙商標圖示）
    'wireless': f"<circle {F} cx='12' cy='18' r='1.8'/><path {S} d='M8.5 14.5a5 5 0 0 1 7 0M5.5 11.5a9 9 0 0 1 13 0M2.5 8.5a13 13 0 0 1 19 0'/>",
    # 盾牌（左半實心）
    'shield-halved': f"<path {S} d='M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z'/><path {F} d='M12 3v18c-4.6-1-8-4.5-8-9V6z'/>",
    # 方格旗
    'flag-checkered': f"<path {S} d='M5 21V4'/><path {S} d='M5 4h14v10H5'/><path {F} d='M5 4h3.5v3.3H5zM12 4h3.5v3.3H12zM8.5 7.3H12v3.4H8.5zM15.5 7.3H19v3.4h-3.5zM5 10.7h3.5V14H5zM12 10.7h3.5V14H12z'/>",
    # 圓圈打勾
    'circle-check': f"<circle {S} cx='12' cy='12' r='9'/><path {S} d='M7.5 12.5l3 3 6-6.5'/>",
    # 晶片
    'microchip': f"<rect {S} x='6' y='6' width='12' height='12' rx='1.5'/><rect {F} x='9.5' y='9.5' width='5' height='5'/><path {S} d='M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4'/>",
    # 鍵盤
    'keyboard': f"<rect {S} x='2' y='6' width='20' height='12' rx='2'/><path {S} d='M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6'/>",
    # 加號
    'plus': f"<path {stroke(2.6)} d='M12 5v14M5 12h14'/>",
    # 準星
    'crosshairs': f"<circle {S} cx='12' cy='12' r='7'/><path {S} d='M12 2v5M12 17v5M2 12h5M17 12h5'/><circle {F} cx='12' cy='12' r='1.6'/>",
    # 閃電
    'bolt': f"<path {F} d='M13.5 2L4.5 13.5h6L9.5 22l9-12h-6.2z'/>",
    # 警告三角
    'triangle-exclamation': f"<path {S} d='M12 3.5l9.5 16.5h-19z'/><path {S} d='M12 10v4.5'/><circle {F} cx='12' cy='17.3' r='1.2'/>",
    # 碼錶
    'stopwatch': f"<circle {S} cx='12' cy='13.5' r='7.5'/><path {S} d='M12 13.5V9.5M10 2.5h4M12 2.5V6M18.5 6.5l1.5-1.5'/>",
    # 路線：起點、彎曲路徑、終點
    'route': f"<circle {S} cx='6' cy='5' r='2'/><circle {S} cx='18' cy='19' r='2'/><path {S} d='M8 5h8a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8'/>",
    # 插頭
    'plug': f"<path {S} d='M9 2v5M15 2v5M6 7h12v3a6 6 0 0 1-12 0zM12 16v6'/>",
    # 插頭＋打叉（連線中斷）
    'plug-circle-xmark': f"<path {S} d='M7 2v4M13 2v4M4 6h12v3a6 6 0 0 1-6 6v6'/><circle {S} cx='18' cy='17' r='4.5'/><path {stroke(1.6)} d='M16.4 15.4l3.2 3.2M19.6 15.4l-3.2 3.2'/>",
    # 斷開的鏈結
    'link-slash': f"<path {S} d='M9.5 7.5l1.4-1.4a4 4 0 0 1 5.7 5.7L15 13.4M14.5 16.5l-1.4 1.4a4 4 0 0 1-5.7-5.7L9 10.6'/><path {S} d='M3 3l18 18'/>",
    # 快轉
    'forward': f"<path {F} d='M3 5l9 7-9 7zM12 5l9 7-9 7z'/>",
}


def data_uri(inner):
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>{inner}</svg>"
    return 'data:image/svg+xml,' + urllib.parse.quote(svg, safe="/:=' ,.-")


def main():
    out = [
        '/*\n * 作者：法蘭斯 (台灣高雄)\n * 網站：https://github.com/fustyles\n */',
        '/* 共用圖示（原創 SVG）：<i class="ic ic-名稱"></i>；顏色跟著文字顏色、大小跟著字級。由 tools/make_icons.py 產生 */',
        '.ic{display:inline-block;width:1em;height:1em;vertical-align:-0.125em;flex-shrink:0;background-color:currentColor;'
        '-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}',
    ]
    for name, inner in ICONS.items():
        out.append(f'.ic-{name}{{--ic:url("{data_uri(inner)}")}}')
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shared', 'icons.css')
    open(path, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(f'{len(ICONS)} 個圖示 → {path}')


if __name__ == '__main__':
    main()
