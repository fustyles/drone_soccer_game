# 多語系建置工具 / i18n build tools

- `transform.js`：把 HTML 內嵌程式與 JS 檔中的中文字串自動包成 `L('…')`、樣板字串加上 `LT`，並列出所有要翻譯的文字。已經包過的不會重複包。
  `node transform.js ../../index.html ../../index.html --keys keys.json --report report.txt`（需 `npm install acorn acorn-walk magic-string`）
- `check.py`：比對 `keys.json` 與 `en_dict.json`，列出缺少的英文（寫入 `missing.txt`）、佔位符（`%1`、`{0}`）不一致的地方，並重新產生 `lang/en.js`（環境變數 `EN_JS` 可指定輸出路徑，例如 `EN_JS=../../lang/en.js python3 check.py`）。
- `en_dict.json`：英文對照表的原始檔（中文 → 英文）。也可以直接編輯 `lang/en.js`。

- `transform.js` wraps Chinese strings in inline scripts and JS files with `L('…')` and tags template strings with `LT`, and lists every string to translate (already-wrapped strings are left alone).
- `check.py` compares `keys.json` with `en_dict.json`, writes missing strings to `missing.txt`, reports placeholder mismatches, and regenerates `lang/en.js` (set `EN_JS` for the output path).
- `en_dict.json` is the source of the English table (Chinese → English); editing `lang/en.js` directly also works.
