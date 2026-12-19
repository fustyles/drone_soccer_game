# 檢查英文對照：缺少的、佔位符不一致的；並由 i18n/en_dict.json 產生 pkg/Blockly/lang/en.js
import json, re, os, sys
here = os.path.dirname(os.path.abspath(__file__))
keys = json.load(open(os.path.join(here, 'keys.json'), encoding='utf-8'))
dp = os.path.join(here, 'en_dict.json')
d = json.load(open(dp, encoding='utf-8')) if os.path.exists(dp) else {}
missing = [k for k in keys if k not in d]
bad = []
for k, v in d.items():
    if k not in keys: continue
    for pat in (r'%\d', r'\{\d+\}', r'%\{BKY_[A-Z_]+\}'):
        if sorted(re.findall(pat, k)) != sorted(re.findall(pat, v)): bad.append((k, v))
out = os.environ.get('EN_JS', os.path.join(here, '..', 'pkg', 'Blockly', 'lang', 'en.js'))
used = {k: d[k] for k in sorted(d) if k in keys}
with open(out, 'w', encoding='utf-8') as f:
    f.write('// 英文對照表（由 i18n/en_dict.json 產生，請改 en_dict.json 後重新建置）\nwindow.I18N_EN = ')
    json.dump(used, f, ensure_ascii=False, indent=0)
    f.write(';\n')
unused = [k for k in d if k not in keys]
print(f'英文對照：{len(used)}／{len(keys)}，缺 {len(missing)}，佔位符不一致 {len(bad)}，未使用 {len(unused)}')
for k, v in bad[:20]: print('  ✖', k, '→', v)
open(os.path.join(here, 'missing.txt'), 'w', encoding='utf-8').write('\n'.join(missing))
