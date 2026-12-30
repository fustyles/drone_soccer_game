# 作者：法蘭斯 (台灣高雄)
# 網站：https://github.com/fustyles
"""
產生「多旋翼機術科測驗模擬」頁面：
  以四個控制版本各自的 drone_soccer_practise.html（自由機）為底，
  移除足球場、網籠與球門，換上考場、考試機、風與 tools/exam/ 下的測驗模組。
用法：python3 -I tools/exam/build_exam.py [--check]
  --check：只檢查產生結果是否與目前檔案相同（不寫檔）
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EXAM = os.path.join(ROOT, 'tools', 'exam')
VERSIONS = ['Keyboard', 'GamePad', 'WebBluetooth', 'WebSerial']
SRC = 'drone_soccer_practise.html'
DST = 'drone_exam_multirotor.html'
TITLE = '多旋翼機術科測驗模擬'


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def once(s, old, new, label):
    n = s.count(old)
    if n != 1:
        raise SystemExit(f'錨點「{label}」出現 {n} 次（應為 1 次）')
    return s.replace(old, new)


def sub_count(s, pattern, repl, want, label, flags=0):
    s2, n = re.subn(pattern, repl, s, flags=flags)
    if n != want:
        raise SystemExit(f'「{label}」替換了 {n} 次（應為 {want} 次）')
    return s2


# 術科考場用不到、移除後也沒有其他地方呼叫的函式
DEAD = ['createSoccerField', 'setupLights', 'buildInflatableCage', 'setupTargetRings', 'checkRingCollisions',
        'playChimeSound', 'buildGoalDisplay', 'createExplosion', 'arcScreenGeometry']


def remove_function(s, name):
    """移除一個頂層函式宣告（含前面緊鄰的註解行）；以括號配對找結尾，略過字串、樣板字串與註解"""
    m = re.search(r'\n([ \t]*)function ' + re.escape(name) + r'\s*\(', s)
    if not m or len(re.findall(r'\bfunction ' + re.escape(name) + r'\s*\(', s)) != 1:
        raise SystemExit(f'找不到唯一的函式 {name}')
    i = s.index('{', m.end())
    depth, j, n = 0, i, len(s)
    while j < n:
        c = s[j]
        if c in '"\'`':
            q = c
            j += 1
            while j < n and s[j] != q:
                if s[j] == '\\':
                    j += 1
                elif q == '`' and s.startswith('${', j):   # 樣板字串內的運算式
                    k, d2 = j + 2, 1
                    while d2:
                        d2 += {'{': 1, '}': -1}.get(s[k], 0)
                        k += 1
                    j = k - 1
                j += 1
        elif s.startswith('//', j):
            j = s.index('\n', j)
            continue
        elif s.startswith('/*', j):
            j = s.index('*/', j) + 1
        elif c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                break
        j += 1
    start = m.start() + 1
    # 一併移除函式上方緊鄰的單行註解
    while True:
        prev = s.rfind('\n', 0, start - 1)
        line = s[prev + 1:start - 1]
        if line.strip().startswith('//'):
            start = prev + 1
        else:
            break
    end = j + 1
    if s[end:end + 1] == '\n':
        end += 1
    return s[:start] + s[end:]


def build(version):
    s = read(os.path.join(ROOT, version, SRC))

    # ---- 標題與開始畫面 ----
    s = once(s, '<title>無人機足球競技場 — 自由機</title>', f'<title>{TITLE}</title>', 'title')
    s = sub_count(s, r'(<h1 class="[^"]*">\s*)無人機足球競技場(\s*</h1>)',
                  r'\1' + TITLE + r'\2', 1, 'h1')
    s = once(s, '<!-- 練習角色選擇：前鋒機／防守機（兩者只差操控手視角） -->\n            <div class="mb-4">',
             '<!-- 術科測驗模擬：不分前鋒／防守（保留元件給原程式使用） -->\n'
             '            <p class="mb-4 text-sm text-slate-300">依民航局 AC 107-005D 術科測驗規範：基本級（未達 2 公斤、級別 I）與高級第一～三組，'
             '含飛行前後檢查、設定飛行任務、各飛行項目自動判定、緊急處置問答與術科測驗報告表。</p>\n'
             '            <div class="mb-4" style="display:none">', 'role div')

    # ---- 開始畫面說明：足球用語換成測驗用語 ----
    if version == 'Keyboard':
        s = once(s, '<li><span class="text-cyan-400 bg-slate-800 px-1.5 py-0.5 rounded font-bold">C</span> : 切換鏡頭視角（追蹤 / 操控手 / 座艙 / 自由；防守機沒有追蹤）</li>',
                 '<li><span class="text-cyan-400 bg-slate-800 px-1.5 py-0.5 rounded font-bold">C</span> : 切換視角（應考人 / 追蹤 / 俯視 / 自由；模擬考固定應考人視角）</li>\n'
                 '                        <li><span class="text-yellow-300 bg-slate-800 px-1.5 py-0.5 rounded font-bold">Enter</span> : 口誦「3、2、1、Go」／「結束」</li>', 'kb help C')
    else:
        s = once(s, '<li>自由練習：從任一方向正向穿越紅、藍球門都會累計次數</li>',
                 '<li>口誦「3、2、1、Go」／「結束」：按 L2 或畫面上的「口誦」按鈕；模擬考固定應考人視角，單項練習可切換追蹤／俯視／自由視角</li>', 'pad help')

    # ---- 左上角：得分面板換成測驗資訊面板（保留隱藏的 #scoreText 給原程式） ----
    s = sub_count(s, r'<div class="glassmorphism rounded-xl px-4 py-3 text-white flex flex-col min-w-\[150px\] shadow-lg">\s*'
                     r'<span[^>]*>穿越得分</span>.*?重複穿越(?:光環累計得分|球門圓環累計次數)\s*</div>\s*</div>',
                  '<div id="examPanel" class="ex-panel"></div>\n            <span id="scoreText" hidden>0</span>', 1, 'score panel', re.S)

    # ---- 場地：不建足球場、網籠與球門 ----
    s = once(s, '            createSoccerField();\n', '', 'createSoccerField')
    s = once(s, '            setupLights();\n', '', 'setupLights')   # 紅藍投光燈與燈柱：考場改用 EXAM.setupDaylight()
    s = once(s, '            buildInflatableCage(); // 充氣柱骨架與防護網\n', '', 'buildInflatableCage')
    s = once(s, '            setupTargetRings();\n', '            goalRings.length = 0; // 術科考場沒有球門\n', 'setupTargetRings')
    s = sub_count(s, r'(\n            bindUIEvents\(\);\n)(            animate\(\);\n)',
                  r'\1            EXAM.init(); // 術科考場、考試機、測驗流程\n\2', 1, 'EXAM.init')

    # ---- 每格更新 ----
    s = once(s, '            updateDronePhysics(delta);\n            checkRingCollisions();\n',
             '            updateDronePhysics(delta);\n            EXAM.update(delta);\n', 'animate physics')
    s = sub_count(s, r'\n            GOAL_VIEW\.fade\(goalRings, camera\.position\);[^\n]*\n            GOAL_VIEW\.xray\(\[\[drone, null\]\]\);[^\n]*',
                  '', 1, 'GOAL_VIEW')

    # ---- 飛行物理 ----
    s = once(s, '            MOTOR.apply(drone);\n',
             '            MOTOR.apply(drone);\n            EXAM.tune(drone); // 考試機的傾角、轉速、升降率\n', 'MOTOR.apply')
    s = once(s, '            const targetPitchAngle = groundIdle ? 0 : drone.input.pitch * drone.constants.maxTilt;\n'
                '            const targetRollAngle = groundIdle ? 0 : drone.input.roll * drone.constants.maxTilt;\n',
             '            let targetPitchAngle = groundIdle ? 0 : drone.input.pitch * drone.constants.maxTilt;\n'
             '            let targetRollAngle = groundIdle ? 0 : drone.input.roll * drone.constants.maxTilt;\n'
             '            [targetPitchAngle, targetRollAngle] = EXAM.attitude(drone, targetPitchAngle, targetRollAngle); // 地面鎖定／定位模式\n',
             'target angles')
    s = sub_count(s, r'MOTOR\.attAlpha\(delta\)', 'EXAM.attAlpha(delta)', 2, 'attAlpha')
    s = once(s, 'const forceDrag = drone.velocity.clone().multiplyScalar(-MOTOR.dragCoef(drone));',
             'const forceDrag = EXAM.drag(drone); // 空氣阻力與風', 'drag')
    s = sub_count(s, r'            // 地板與 6m x 3m 網籠安全邊界彈力碰撞偵測.*?(?=            // ---- 邊界修正完成後)',
                  '            EXAM.bounds(drone); // 地面、角錐碰撞、重大違失（沒有網籠）\n\n', 1, 'bounds', re.S)
    want = 2 if version == 'Keyboard' else 4
    n_alt = 0
    for pat, rep in [(r'(0\.10, )2\.6\)', r'\1EXAM.ALT_MAX)'),
                     (r'(\n\s*)2\.6(\n\s*\);)', r'\1EXAM.ALT_MAX\2'),
                     (r'Math\.min\(2\.6, ', 'Math.min(EXAM.ALT_MAX, ')]:
        s, n = re.subn(pat, rep, s)
        n_alt += n
    if n_alt != want:
        raise SystemExit(f'{version}：高度上限替換 {n_alt} 次（應為 {want} 次）')

    # ---- 起降、重設、開始 ----
    s = once(s, '        function triggerTakeoff() {\n',
             "        function triggerTakeoff() {\n            if (EXAM.blockAuto('takeoff')) return;\n", 'takeoff')
    s = once(s, '        function triggerLanding() {\n',
             "        function triggerLanding() {\n            if (EXAM.blockAuto('landing')) return;\n", 'landing')
    s = once(s, 'drone.targetAltitude = GOAL_HEIGHT;', 'drone.targetAltitude = EXAM.TAKEOFF_ALT;', 'takeoff alt')
    s = sub_count(s, r'攀升至球門中心高度|爬升至球門中心高度', '爬升至 1.5 公尺', 1, 'takeoff msg')
    s = once(s, '        function resetGame() {\n', '        function resetGame() {\n            if (EXAM.blockReset()) return;\n', 'reset')
    s = once(s, '            showSystemNotification("場地已重置 - 微型機正中央安全停靠");\n',
             '            EXAM.onReset();\n            showSystemNotification("考試機已放回起降點 H");\n', 'reset msg')
    s = once(s, '                showSystemNotification("氣壓飛控系統連線 - 6m x 3m 禁區網籠就緒");\n',
             '                showSystemNotification("術科考場就緒");\n                EXAM.onStart();\n', 'start')

    # ---- 視角與 HUD ----
    s = once(s, '        function cycleCameraMode() {\n', '        function cycleCameraMode() {\n            if (EXAM.cycleView()) return;\n', 'cycle')
    s = once(s, '        function updateCamera(delta) {\n            if (!drone.mesh) return;\n',
             '        function updateCamera(delta) {\n            if (!drone.mesh) return;\n            if (EXAM.camera(delta)) return; // 應考人／追蹤／俯視／自由\n', 'camera')
    s = once(s, 'fModeText.innerText = "氣壓定高已開啟";', 'fModeText.innerText = EXAM.modeLabel();', 'mode label')
    s = once(s, "        PILOT_POS.attachButton('camText', () => pilotKey());\n", '', 'attachButton')

    # ---- 移除不再使用的足球場函式 ----
    for name in DEAD:
        s = remove_function(s, name)
    for name in ['GOAL_DISPLAY_SHELL_ARC', 'GOAL_DISPLAY_HALF_T', 'GOAL_DISPLAY_ARC', 'GOAL_DISPLAY_R_IN', 'GOAL_DISPLAY_R_OUT']:
        s = sub_count(s, r'\n[ \t]*const ' + name + r' = [^\n]*', '', 1, name)

    # ---- 嵌入測驗模組 ----
    css = read(os.path.join(EXAM, 'exam.css'))
    js = '\n'.join(read(os.path.join(EXAM, n)) for n in ['exam_core.js', 'exam_items.js', 'exam_ui.js'])
    block = ('<!-- exam:begin（由 tools/exam/build_exam.py 產生，請改 tools/exam/ 下的原始檔） -->\n'
             f'<style>\n{css}</style>\n<script>\n{js}</script>\n<!-- exam:end -->\n')
    s = sub_count(s, r'</body>\s*</html>\s*$', lambda m: block + '</body>\n</html>\n', 1, 'body end')
    if 'GOAL_VIEW.fade(' in s.split('window.GOAL_VIEW')[-1].split('function animate')[-1][:2000]:
        raise SystemExit('animate 內仍有 GOAL_VIEW')
    return s


def main():
    check = '--check' in sys.argv
    bad = 0
    for v in VERSIONS:
        out = build(v)
        p = os.path.join(ROOT, v, DST)
        if check:
            cur = read(p) if os.path.exists(p) else ''
            if cur != out:
                print(f'需要重新產生：{v}/{DST}')
                bad += 1
        else:
            with open(p, 'w', encoding='utf-8') as f:
                f.write(out)
            print(f'已產生 {v}/{DST}')
    if bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
