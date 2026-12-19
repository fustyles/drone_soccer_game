// 多語系（繁體中文／English）
//   · 語言：網址 ?lang=zh 或 ?lang=en ＞ 上次選的（localStorage）＞ 瀏覽器語言（中文 → zh，其他 → en）
//   · 程式中的中文字串在建置時自動包成 L('中文')、樣板字串加上 LT 標籤；英文對照在 lang/en.js（以中文原文為鍵）
//   · LX('中文', 'English')：同一句中文在不同地方需要不同英文時，直接寫在原處
//   · 靜態 HTML 文字在 DOMContentLoaded 時依 lang/en.js 替換（文字節點、title、placeholder、alt、aria-label、value）
(function () {
    var KEY = 'droneSoccerLang';
    var q = null;
    try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { }
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { }
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'zh';
    var lang = (q === 'zh' || q === 'en') ? q : (saved === 'zh' || saved === 'en') ? saved : (/^zh/i.test(nav) ? 'zh' : 'en');
    if (q === 'zh' || q === 'en') { try { localStorage.setItem(KEY, q); } catch (e) { } }
    window.LANG = lang;
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
    var missing = window.I18N_MISSING = {};
    function dict() { return window.I18N_EN || {}; }
    function tr(s) {
        if (lang !== 'en' || typeof s !== 'string') return s;
        var d = dict(), v = d[s];
        if (v != null) return v;
        missing[s] = 1;
        return s;
    }
    window.L = tr;
    window.LX = function (zh, en) { return lang === 'en' ? en : zh; };
    // 樣板字串：鍵是把 ${…} 換成 {0}、{1}… 的原文
    window.LT = function (strings) {
        var vals = Array.prototype.slice.call(arguments, 1), out = '';
        if (lang !== 'en') { for (var i = 0; i < strings.length; i++) out += strings[i] + (i < vals.length ? vals[i] : ''); return out; }
        var key = '';
        for (var j = 0; j < strings.length; j++) key += strings[j] + (j < vals.length ? '{' + j + '}' : '');
        var t = dict()[key];
        if (t == null) { missing[key] = 1; t = key; }
        return t.replace(/\{(\d+)\}/g, function (m, n) { n = +n; return n < vals.length ? String(vals[n]) : m; });
    };
    // 切換語言：存好工作區後重新載入
    window.I18N = {
        lang: lang,
        set: function (l) {
            if (l === lang) return;
            try { localStorage.setItem(KEY, l); } catch (e) { }
            if (typeof window.__beforeLangSwitch === 'function') { try { window.__beforeLangSwitch(); } catch (e) { } }
            var u = new URL(location.href); u.searchParams.set('lang', l);
            location.href = u.toString();
        },
        translateDom: function (root) {
            if (lang !== 'en') return;
            var d = dict(), norm = function (s) { return s.replace(/\s+/g, ' ').trim(); }, HAN = /[\u3400-\u9fff]/;
            var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, null), n, list = [];
            while ((n = w.nextNode())) list.push(n);
            list.forEach(function (t) {
                var p = t.parentNode; if (!p || /^(SCRIPT|STYLE)$/.test(p.nodeName)) return;
                var raw = t.nodeValue; if (!HAN.test(raw)) return;
                var k = norm(raw), v = d[k];
                if (v == null) { missing[k] = 1; return; }
                var lead = raw.match(/^\s*/)[0], tail = raw.match(/\s*$/)[0];
                t.nodeValue = lead + v + tail;
            });
            (root || document.body).querySelectorAll('[title],[placeholder],[alt],[aria-label],input[value],[data-tip]').forEach(function (el) {
                ['title', 'placeholder', 'alt', 'aria-label', 'value', 'data-tip'].forEach(function (a) {
                    var v0 = el.getAttribute(a); if (!v0 || !HAN.test(v0)) return;
                    var v = d[norm(v0)]; if (v != null) el.setAttribute(a, v); else missing[norm(v0)] = 1;
                });
            });
            var tt = d[norm(document.title)]; if (tt) document.title = tt;
        }
    };
    document.addEventListener('DOMContentLoaded', function () { I18N.translateDom(document.body); });
})();
