// 多語系建置工具：把含中文的字串自動包成 L('…')，樣板字串前加 LT 標籤，並列出所有需要翻譯的文字
//   用法：node transform.js <輸入.html|.js> [輸出] [--keys keys.json]
//   · 已經包過的（L(...)、LT`...`）不會重複包
//   · 不包：物件屬性名稱、下拉選單 options 的「值」、RegExp、obj['中文'] 這類屬性存取
//   · 比較運算（=== '中文'）與 switch case 會列在報告中，由人檢查
const fs = require('fs');
const acorn = require('acorn');
const walk = require('acorn-walk');
const MagicString = require('magic-string').default || require('magic-string');

const CJK = /[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;
const HAN = /[\u3400-\u9fff]/;
const args = process.argv.slice(2);
const inFile = args[0], outFile = args[1] && !args[1].startsWith('--') ? args[1] : null;
const ki = args.indexOf('--keys'), keysFile = ki >= 0 ? args[ki + 1] : null;
const ri = args.indexOf('--report'), reportFile = ri >= 0 ? args[ri + 1] : null;

const keys = new Map();      // key -> { kind, where }
const report = [];
const addKey = (k, kind, where) => { if (!keys.has(k)) keys.set(k, { kind, where }); };

function tplKey(quasis) { return quasis.map(q => q.value.cooked).reduce((a, s, i) => i ? a + '{' + (i - 1) + '}' + s : s, ''); }

function transformJS(code, label, lineBase) {
    let ast;
    try { ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowHashBang: true }); }
    catch (e) { throw new Error(`${label}: 無法解析（${e.message}）`); }
    const ms = new MagicString(code);
    const line = n => (n.loc.start.line + lineBase);
    walk.fullAncestor(ast, (node, _st, anc) => {
        const parent = anc[anc.length - 2], gp = anc[anc.length - 3];
        if (node.type === 'Literal' && typeof node.value === 'string' && HAN.test(node.value)) {
            if (parent && parent.type === 'Property' && parent.key === node) return;
            if (parent && parent.type === 'MemberExpression' && parent.property === node) return;
            if (parent && (parent.type === 'CallExpression' || parent.type === 'NewExpression') && parent.callee && (
                (parent.callee.type === 'Identifier' && ['L', 'LX', 'RegExp'].includes(parent.callee.name)))) {
                if (parent.callee.name === 'L' && parent.arguments[0] === node) addKey(node.value, 's', `${label}:${line(node)}`);   // 已經包過：照樣列入翻譯清單
                return;
            }
            if (parent && parent.type === 'ExpressionStatement' && parent.directive) return;
            // options: [['顯示', '值'], …] 的第二個元素是存檔用的值，不翻
            if (parent && parent.type === 'ArrayExpression' && parent.elements.length === 2 && parent.elements[1] === node &&
                gp && gp.type === 'ArrayExpression' && anc[anc.length - 4] && anc[anc.length - 4].type === 'Property' &&
                ((anc[anc.length - 4].key.name || anc[anc.length - 4].key.value) === 'options')) { report.push(`[options 值，未翻] ${label}:${line(node)} ${node.raw}`); return; }
            if (parent && parent.type === 'BinaryExpression' && /^[!=]==?$/.test(parent.operator)) report.push(`[比較] ${label}:${line(node)} ${code.slice(parent.start, parent.end).slice(0, 120)}`);
            if (parent && parent.type === 'SwitchCase') report.push(`[case] ${label}:${line(node)} ${node.raw}`);
            addKey(node.value, 's', `${label}:${line(node)}`);
            ms.appendLeft(node.start, 'L(');
            ms.appendRight(node.end, ')');
        } else if (node.type === 'TemplateLiteral' && node.quasis.some(q => HAN.test(q.value.cooked || ''))) {
            if (parent && parent.type === 'TaggedTemplateExpression') { if (parent.tag.type === 'Identifier' && parent.tag.name === 'LT') addKey(tplKey(node.quasis), 't', `${label}:${line(node)}`); return; }
            addKey(tplKey(node.quasis), 't', `${label}:${line(node)}`);
            ms.appendLeft(node.start, 'LT');
        }
    });
    return ms.toString();
}

// HTML：處理 <script>（沒有 src 的）內容；其他部分收集文字節點與屬性
function transformHTML(html) {
    let out = '', pos = 0;
    const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
    let m;
    const htmlParts = [];
    while ((m = re.exec(html))) {
        const attrs = m[1] || '';
        const bodyStart = m.index + m[0].indexOf('>') + 1;
        htmlParts.push(html.slice(pos, m.index));
        out += html.slice(pos, bodyStart);
        if (/\bsrc=/.test(attrs) || /type=["'](?!text\/javascript)/.test(attrs) || !HAN.test(m[2])) out += m[2];
        else {
            const lineBase = html.slice(0, bodyStart).split('\n').length - 1;
            out += transformJS(m[2], 'index.html', lineBase);
        }
        out += '</script>';
        pos = m.index + m[0].length;
    }
    out += html.slice(pos); htmlParts.push(html.slice(pos));
    // 靜態 HTML 文字（執行時由 I18N.translateDom 依同樣規則替換）
    const norm = s => s.replace(/\s+/g, ' ').trim();
    const stripStyle = s => s.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    htmlParts.map(stripStyle).forEach(part => {
        part.replace(/>([^<>]+)</g, (_, t) => { const k = norm(t); if (HAN.test(k)) addKey(k, 'h', 'html'); return _; });
        part.replace(/\s(title|placeholder|alt|aria-label|value|data-tip)="([^"]*)"/g, (_, a, v) => { const k = norm(v); if (HAN.test(k)) addKey(k, 'h', 'html@' + a); return _; });
    });
    const tm = /<title>([^<]*)<\/title>/.exec(html); if (tm && HAN.test(tm[1])) addKey(norm(tm[1]), 'h', 'title');
    return out;
}

const src = fs.readFileSync(inFile, 'utf8');
const out = /\.html?$/i.test(inFile) ? transformHTML(src) : transformJS(src, require('path').basename(inFile), 0);
if (outFile) fs.writeFileSync(outFile, out);
if (keysFile) {
    let prev = {};
    try { prev = JSON.parse(fs.readFileSync(keysFile, 'utf8')); } catch (e) { }
    keys.forEach((v, k) => { prev[k] = v; });
    fs.writeFileSync(keysFile, JSON.stringify(prev, null, 1));
}
if (reportFile) fs.appendFileSync(reportFile, report.join('\n') + (report.length ? '\n' : ''));
console.log(`${inFile}: ${keys.size} 段文字，報告 ${report.length} 則`);
