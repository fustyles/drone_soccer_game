"""由遊戲的單機版產生區網連線版（Keyboard/drone_soccer_competition_<遊戲>_lan.html）。

用法（在專案根目錄）：
    python tools/lan/build_lan.py          重新產生全部連線版（單機版改過之後執行）
    python tools/lan/build_lan.py addadd   只產生指定的遊戲

連線核心（lan_core.js）、樣式（lan.css）、開場畫面（lan_overlay.html）三個檔所有連線版共用；
adapters/<遊戲>.js 是各遊戲的轉接設定（要同步給玩家的額外狀態、額外音效）。
新增連線版：在 adapters/ 加一個 <遊戲>.js，單機版檔名須為 Keyboard/drone_soccer_competition_<遊戲>.html。
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
core = open(os.path.join(HERE, 'lan_core.js'), encoding='utf-8').read()
css = open(os.path.join(HERE, 'lan.css'), encoding='utf-8').read()
overlay = open(os.path.join(HERE, 'lan_overlay.html'), encoding='utf-8').read()


def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, (old[:80], n)
    s = s.replace(old, new)


def build(game):
    global s
    src = os.path.join(ROOT, 'Keyboard', f'drone_soccer_competition_{game}.html')
    dst = os.path.join(ROOT, 'Keyboard', f'drone_soccer_competition_{game}_lan.html')
    adapter = open(os.path.join(HERE, 'adapters', game + '.js'), encoding='utf-8').read()
    s = open(src, encoding='utf-8').read()
    rep('<title>', '<title>區網連線｜')

    # 樣式：放在遊戲自訂樣式的 kbd 規則之後（新元素只用這裡的樣式與行內樣式，不需要重新編譯 Tailwind）
    kbd = 'kbd { background:#1e293b; border:1px solid #334155; border-radius:4px; padding:1px 6px; font-weight:700; }'
    rep(kbd, kbd + '\n' + css.rstrip('\n'))

    # 開場：選擇角色
    rep('<body class="w-screen h-screen bg-black">', '<body class="w-screen h-screen bg-black">\n\n' + overlay.rstrip('\n'))

    # 轉接設定與連線核心放進主程式（與遊戲函式在同一個範圍，才能讀寫 RIGS 等狀態）
    rep('// ---------------- 入口啟動 ----------------', adapter.rstrip('\n') + '\n\n' + core.rstrip('\n') + '\n\n// ---------------- 入口啟動 ----------------')

    # 初始化：鍵盤操作在選完角色後才設定（單機模式＝原本的 setupKeyboard；主機／玩家見 LAN 模組）
    rep('    setupMatch();\n    setupKeyboard();\n', '    setupMatch();\n')
    s, n = re.subn(r'(\n    bindUIEvents\(\);\n(?:    updateScoreboard\(\);\n)?)    animate\(\);\n', r'\1    LAN.initUI();\n    animate();\n', s)
    assert n == 1, (game, 'init', n)

    # 主迴圈：拆成 animate（排程）與 gameStep（一格的內容）；主機在背景時由背景計時器呼叫 gameStep
    rep('function animate() {\n    requestAnimationFrame(animate);\n',
        'function animate() {\n    requestAnimationFrame(animate);\n'
        '    if (LAN.role === \'host\' && document.hidden) return;   // 主機在背景時改由 LAN 模組的背景計時器推進比賽\n'
        '    gameStep();\n}\n// 一格的遊戲內容（物理、AI、碰撞、計分、畫面）\nfunction gameStep() {\n')
    rep('    const delta = Math.min(clock.getDelta(), 0.05);\n',
        '    const delta = Math.min(clock.getDelta(), 0.05);\n'
        '    // 區網連線：玩家端不跑物理／AI／計分，只依主機傳來的狀態畫面\n'
        '    if (LAN.isClient()) { LAN.clientFrame(delta); return; }\n')
    s, n = re.subn(r'\n(    PERF\.split\.renderViews\(scene, (?:HUMAN_RIGS|RIGS), prepareRenderFor, restoreViewVisibility\);[^\n]*\n\})',
                   '\n    if (LAN.role === \'host\') {   // 區網連線：主機廣播比賽狀態，畫全場（或各玩家視角）\n'
                   '        LAN.hostAfterFrame(delta);\n        LAN.hostRender();\n        return;\n    }\n\\1', s)
    assert n == 1, (game, 'render', n)

    open(dst, 'w', encoding='utf-8').write(s)
    print('ok', os.path.basename(dst))


if __name__ == '__main__':
    games = sys.argv[1:] or sorted(f[:-3] for f in os.listdir(os.path.join(HERE, 'adapters')) if f.endswith('.js'))
    for g in games:
        build(g)
