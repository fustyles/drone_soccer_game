# 作者：法蘭斯 (台灣高雄)
# 網站：https://github.com/fustyles
"""把 tools/shared/ 裡的共用原始檔同步到所有遊戲 html。

每個 html 裡的共用區塊都用一對標記框起來：
    <!-- shared:名稱:begin -->
    ……（內容由本程式產生，請勿直接修改）……
    <!-- shared:名稱:end -->
要修改共用功能：改 tools/shared/ 裡對應的檔案 → 執行本程式 → 所有遊戲一起更新。

用法（在遊戲根目錄執行）：
    python tools/sync_shared.py            同步所有資料夾的 html
    python tools/sync_shared.py --check    只檢查是否有 html 的共用區塊與原始檔不一致（不修改）
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHARED = os.path.join(ROOT, 'tools', 'shared')
GAME_DIRS = ['Keyboard', 'GamePad', 'WebBluetooth', 'WebSerial']

# 區塊名稱 → (原始檔, 包裝方式)
BLOCKS = {
    'icons':        ('icons.css',         'style'),
    'three':        ('three.html',        'raw'),
    'touch-detect': ('touch_detect.js',   'script'),
    'touch-solo':   ('touch_solo.css',    'style'),
    'touch-multi':  ('touch_multi.css',   'style'),
    'perf':         ('perf.js',           'script'),
    'motor':        ('motor.js',          'script'),
    'goal-view':    ('goal_view.js',      'script'),
    'coach':        ('coach.js',          'script'),
    'stick-mode':   ('stick_mode.js',     'script'),
    'pad-buttons':  ('pad_buttons.js',    'script'),
    'pilot-pos':    ('pilot_pos.js',      'script'),
    'models':       ('models.js',         'script'),
    'tailwind':     ('tailwind.css',      'style'),
}
AUTHOR_HEADER = re.compile(r'^(?:/\*\s*\n \* 作者：[^\n]*\n \* 網站：[^\n]*\n \*/\n|<!--\s*\n\s*作者：[^\n]*\n\s*網站：[^\n]*\n-->\n)')
NOTICE = '共用區塊（由 tools/sync_shared.py 從 tools/shared/{src} 產生，請勿直接修改）'


def render(name, indent):
    src, kind = BLOCKS[name]
    text = open(os.path.join(SHARED, src), encoding='utf-8').read().rstrip('\n') + '\n'
    text = AUTHOR_HEADER.sub('', text, count=1)   # 原始檔開頭的作者資訊不寫進 html（html 開頭已有一份）
    head = f'{indent}<!-- shared:{name}:begin {NOTICE.format(src=src)} -->\n'
    tail = f'{indent}<!-- shared:{name}:end -->\n'
    if kind == 'raw':
        body = ''.join(indent + line if line.strip() else line for line in text.splitlines(True))
    elif kind == 'script':
        body = f'{indent}<script>\n{text}{indent}</script>\n'
    else:
        body = f'{indent}<style>\n{text}{indent}</style>\n'
    return head + body + tail


PATTERN = re.compile(r'(?m)^([ \t]*)<!-- shared:([\w-]+):begin[^>]*-->\n.*?^[ \t]*<!-- shared:\2:end -->\n', re.S)


def sync_file(path, check_only):
    s = open(path, encoding='utf-8').read()
    unknown = []

    def repl(m):
        indent, name = m.group(1), m.group(2)
        if name not in BLOCKS:
            unknown.append(name)
            return m.group(0)
        return render(name, indent)
    new = PATTERN.sub(repl, s)
    if unknown:
        print(f'  ! {path}: 不認得的共用區塊 {unknown}')
    if new != s:
        if not check_only:
            open(path, 'w', encoding='utf-8', newline='\n').write(new)
        return True
    return False


def main():
    check_only = '--check' in sys.argv
    files = []
    for d in GAME_DIRS:
        files += sorted(glob.glob(os.path.join(ROOT, d, '*.html')))
    changed = [f for f in files if sync_file(f, check_only)]
    verb = '需要同步' if check_only else '已更新'
    print(f'共 {len(files)} 個 html，{verb} {len(changed)} 個')
    for f in changed:
        print('  ' + os.path.relpath(f, ROOT))
    if check_only and changed:
        sys.exit(1)


if __name__ == '__main__':
    main()
