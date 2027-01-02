/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// 多旋翼機術科測驗模擬：測驗項目與自動判定（依 AC 107-005D 附錄 4）
//   每個飛行項目由多個「步驟」組成：懸停（定點讀秒）、飛往某點、繞行圓弧、降落、緊急返航
//   每個步驟同時監看：高度範圍、航線標示範圍、機頭方向、非定點停頓、旋轉方向
//   規範未寫明數值的判定標準（與使用者討論後訂定）：
//     · 機頭方向誤差 ±20°（懸停）；飛行中機頭朝飛行方向 ±35°（圓弧 ±45°）
//     · 「約 1～2 公尺」：0.7～2.5 公尺之間不扣分
//     · 非定點停頓：水平速度低於 0.25 m/s 超過 1.8 秒
//     · 降落：起落架任一處超出標示範圍即不合格
// ============================================================
(function (EX) {
    'use strict';
    const { wrap, HEAD, HEAD_NAME } = EX;
    const D2R = Math.PI / 180;
    const LOW_ALT = [0.7, 2.5];

    function headOf(dx, dy) { return Math.atan2(dx, -dy); }   // 紙面方向 → rotation.y
    function segDist(px, py, ax, ay, bx, by) {
        const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy;
        const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L)) : 0;
        return Math.hypot(px - ax - vx * t, py - ay - vy * t);
    }
    // 目前狀態（紙面座標）
    function ctx() {
        const d = drone;
        return {
            x: d.position.x, y: -d.position.z, h: Math.max(0, d.position.y - 0.10),   // h：離地高度（與遙測顯示相同）
            vx: d.velocity.x, vy: -d.velocity.z, vz: d.velocity.y,
            hs: Math.hypot(d.velocity.x, d.velocity.z), psi: d.rotation.y,
            air: d.position.y > 0.25,   /* 物理座標：離地 0.15 公尺以上算在空中 */ ground: d.position.y <= 0.105 && d.targetAltitude <= 0.2
        };
    }
    EX.ctx = ctx;

    // ---------------- 監看器 ----------------
    function fault(msg) { if (EX.R && EX.R.item) EX.addFault(msg); }
    function monitor(st, cfg, c, dt) {
        if (cfg.alt && c.air) {
            const [lo, hi] = cfg.alt, inb = c.h >= lo && c.h <= hi;
            if (inb) st.altSeen = true;
            if ((st.altSeen || cfg.altStrict) && !inb) {
                st.altBad = (st.altBad || 0) + dt;
                if (st.altBad > (cfg.altStrict ? 2.0 : 1.0)) fault(cfg.altMsg || '高度未維持在約 1～2 公尺');
            } else st.altBad = 0;
        }
        if (cfg.corr && c.air && !cfg.corr(c)) fault(cfg.corrMsg || '偏出航線標示範圍');
        if (cfg.nose && c.air) {
            const want = typeof cfg.nose === 'function' ? cfg.nose(c) : cfg.nose;
            if (want !== null && want !== undefined) {
                const err = Math.abs(wrap(c.psi - want));
                if (err > (cfg.noseTol || 35) * D2R) {
                    st.noseBad = (st.noseBad || 0) + dt;
                    if (st.noseBad > 1.2) fault(cfg.noseMsg || '機頭未朝飛行方向');
                } else st.noseBad = 0;
            }
        }
        if (cfg.noStop && c.air) {
            if (c.hs < 0.25) { st.stop = (st.stop || 0) + dt; if (st.stop > 1.8) fault('於非定點位置停頓'); }
            else st.stop = 0;
        }
        if (cfg.extra) cfg.extra(c, st, dt);
    }

    // ---------------- 步驟 ----------------
    // 懸停讀秒：at 紙面座標；head 機頭方向（OUT/IN/LEFT/RIGHT 或 null）；zone 讀秒範圍半徑
    //   failR：完全偏出標示範圍的距離（H 點：半徑 1 公尺＋機身半徑）；cw：本步驟的轉向必須是順時針
    function hover(o) {
        return {
            kind: 'hover', text: o.text, at: o.at, head: o.head, alt: o.alt, guide: { type: 'point', at: o.at, alt: o.alt ? (o.alt[0] + o.alt[1]) / 2 : 1.5 },
            init(st) { const c = ctx(); st.count = 0; st.yaw = 0; st.prev = c.psi; st.anchor = null; },
            tick(st, dt) {
                const c = ctx(), C = EX.craft();
                st.yaw += wrap(c.psi - st.prev); st.prev = c.psi;
                if (o.cw && st.yaw > 30 * D2R) fault('四面停懸旋轉方向錯誤（應依順時針方向旋轉）');
                const dist = Math.hypot(c.x - o.at[0], c.y - o.at[1]);
                const zone = o.zone || 1.0;
                if (dist <= zone) st.everIn = true;
                if (o.failR && c.air && st.everIn && dist > o.failR + C.r) fault('懸停時完全偏出 H 點標示範圍');
                const headOK = !o.head || Math.abs(wrap(c.psi - HEAD[o.head])) <= 20 * D2R;
                const alt = o.alt || LOW_ALT;
                const altOK = c.h >= alt[0] && c.h <= alt[1];
                const stable = c.hs < 0.45 && Math.abs(c.vz) < 0.5;
                if (c.air && dist <= zone && headOK && altOK && stable) {
                    if (!st.anchor) st.anchor = { x: c.x, y: c.y };
                    st.count += dt;
                    if (Math.hypot(c.x - st.anchor.x, c.y - st.anchor.y) > (EX.craft().drift || 1.0)) fault('懸停時位置不穩定（受風飄移未即時修正）');
                } else if (st.count > 0.3) {
                    st.count = 0; st.anchor = null;
                    EX.hint(!headOK ? `機頭應${HEAD_NAME[o.head]}，重新讀秒` : !altOK ? '高度不在約 1～2 公尺，重新讀秒' : '位置不穩定，重新讀秒');
                }
                EX.countShow = { n: st.count, total: o.secs || 5 };
                if (o.monitor) monitor(st, o.monitor, c, dt);
                return st.count >= (o.secs || 5);
            },
            done() { EX.countShow = null; }
        };
    }
    // 飛往某點：nose 'travel'（機頭朝飛行方向）、機頭方向代號（固定朝向，例如側飛）、或 'any'
    function fly(o) {
        const [ax, ay] = o.from, [bx, by] = o.to;
        const legHead = headOf(bx - ax, by - ay);
        const cfg = {
            alt: o.alt || LOW_ALT, altStrict: o.altStrict, altMsg: o.altMsg,
            corr: o.band ? (c) => (o.corrIf && !o.corrIf(c)) || segDist(c.x, c.y, ax, ay, bx, by) - EX.craft().r <= o.band : null,   // 機身仍有一部分在標示範圍內即可
            corrMsg: o.corrMsg || '偏出航線標示範圍',
            nose: o.nose === 'travel' ? legHead : (o.nose && o.nose !== 'any' ? HEAD[o.nose] : null),
            noseTol: o.nose === 'travel' ? 35 : 25,
            noseMsg: o.nose === 'travel' ? '機頭未朝飛行方向' : `機頭應保持${HEAD_NAME[o.nose] || ''}`,
            noStop: o.noStop !== false, extra: o.extra
        };
        return {
            kind: 'fly', text: o.text, from: o.from, to: o.to, nose: o.nose, alt: o.guideAlt, guide: { type: 'seg', a: o.from, b: o.to, alt: o.guideAlt || 1.5 },
            init(st) { st.t = 0; },
            tick(st, dt) {
                const c = ctx();
                st.t += dt;
                // 剛離開上一個定點時給 1.5 秒轉向與加速；重型機偏航較慢（每秒 50°、38°），依偏航速度等比延長
                if (st.t > 1.5 * Math.max(1, 70 / EX.craft().yaw)) monitor(st, cfg, c, dt);
                else if (cfg.corr && c.air && !cfg.corr(c)) fault(cfg.corrMsg);
                const arrived = Math.hypot(c.x - bx, c.y - by) <= (o.arrive || 1.0);
                if (arrived && o.onArrive) o.onArrive(c);
                return arrived;
            }
        };
    }
    // 8 字圓弧：center 紙面座標；dir +1 逆時針、-1 順時針（由上往下看考場圖）
    function arc(o) {
        const [cx, cy] = o.center, R = o.R, band = o.band;
        const cfg = {
            alt: LOW_ALT,
            corr: (c) => { const r = Math.hypot(c.x - cx, c.y - cy), cr = EX.craft().r; return r - cr <= R + band && r + cr >= R - band; },
            corrMsg: '整機超出 8 字航線標示範圍',
            nose: (c) => { const th = Math.atan2(c.y - cy, c.x - cx); return headOf(-Math.sin(th) * o.dir, Math.cos(th) * o.dir); },
            noseTol: 45, noseMsg: '盤旋時機頭未朝飛行方向', noStop: true
        };
        return {
            kind: 'arc', text: o.text, center: o.center, R, dir: o.dir, guide: { type: 'circle', c: o.center, R, alt: 1.5 },
            init(st) { const c = ctx(); st.prev = Math.atan2(c.y - cy, c.x - cx); st.swept = 0; st.t = 0; },
            tick(st, dt) {
                const c = ctx();
                st.t += dt;
                const th = Math.atan2(c.y - cy, c.x - cx);
                st.swept += wrap(th - st.prev) * o.dir; st.prev = th;
                if (st.swept < -40 * D2R) fault('盤旋方向錯誤');
                if (st.t > 1.0) monitor(st, cfg, c, dt);
                EX.progress = Math.max(0, Math.min(1, st.swept / (Math.PI * 2)));
                const [ex, ey] = o.end;
                return st.swept >= Math.PI * 2 - 0.35 && Math.hypot(c.x - ex, c.y - ey) < 2.5 * EX.fk();
            },
            done() { EX.progress = null; }
        };
    }
    // 降落：at、r 標示範圍半徑；head 降落時的機頭方向
    function land(o) {
        return {
            kind: 'land', text: o.text, at: o.at, head: o.head, guide: { type: 'point', at: o.at, alt: 0.05 },
            init(st) { st.g = 0; },
            tick(st, dt) {
                const c = ctx();
                if (c.ground) st.g += dt; else st.g = 0;
                if (st.g < 0.6) return false;
                const C = EX.craft(), dist = Math.hypot(c.x - o.at[0], c.y - o.at[1]);
                if (dist + C.foot > o.r) fault(o.outMsg || '降落時起落架超出 H 點標示範圍');
                if (o.head && Math.abs(wrap(c.psi - HEAD[o.head])) > 25 * D2R) fault(`降落時機頭應${HEAD_NAME[o.head]}`);
                const td = EX.lastTouchdown;
                if (td && performance.now() - td.at < 4000 && td.v > (o.maxV || 1.6)) fault('落地過猛（下降率過大）');
                return true;
            }
        };
    }

    // ---------------- 項目組合 ----------------
    function fourFaces(text0) {
        const H = [0, 0], hr = EX.hr(), f = { zone: hr, failR: hr };
        return [
            hover(Object.assign({ at: H, head: 'OUT', text: text0 || '機頭朝外，自 H 點起飛至約 1～2 公尺，定點懸停 5 秒' }, f)),
            hover(Object.assign({ at: H, head: 'RIGHT', cw: true, text: '機頭順時針旋轉 90°，側面懸停 5 秒' }, f)),
            hover(Object.assign({ at: H, head: 'IN', cw: true, text: '機頭順時針旋轉 90°，機頭朝內懸停 5 秒' }, f)),
            hover(Object.assign({ at: H, head: 'LEFT', cw: true, text: '機頭順時針旋轉 90°，側面懸停 5 秒' }, f)),
            hover(Object.assign({ at: H, head: 'OUT', cw: true, text: '機頭順時針旋轉 90°，機頭朝外懸停 5 秒' }, f)),
        ];
    }
    // 矩形航線（route：依序經過的點名與座標）
    function rectangle(pts, band, startText) {
        const H = [0, 0], hr = EX.hr(), steps = [hover({ at: H, head: 'OUT', zone: hr, failR: hr, text: startText })];
        const legs = [];
        const go = (a, b, name) => legs.push([a, b, name]);
        // 先往左順時針一圈，回 H 反轉，再往右逆時針一圈
        const [p1, p2, p3, p4] = pts;   // 由 H 左邊開始順時針的四個點
        go(H, p1[1], p1[0]); go(p1[1], p2[1], p2[0]); go(p2[1], p3[1], p3[0]); go(p3[1], p4[1], p4[0]); go(p4[1], H, 'H');
        go(H, p4[1], p4[0]); go(p4[1], p3[1], p3[0]); go(p3[1], p2[1], p2[0]); go(p2[1], p1[1], p1[0]); go(p1[1], H, 'H');
        legs.forEach(([a, b, name], i) => {
            const dir = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? (b[0] > a[0] ? 'RIGHT' : 'LEFT') : (b[1] > a[1] ? 'OUT' : 'IN');
            steps.push(fly({ from: a, to: b, band, nose: 'travel', arrive: band, text: `機頭朝飛行方向（${HEAD_NAME[dir]}），飛往 ${name}${i === 4 ? '，到 H 後反轉往右' : ''}` }));
            if (name !== 'H') steps.push(hover({ at: b, zone: band * 0.8, text: `於 ${name} 定點懸停 5 秒` }));
            // 重型機（偏航每秒 50°以下）在 H 點反轉 180° 需要好幾秒：H 是定點，允許停下來轉向（讀秒 1 秒），再往右飛第二圈
            else if (i === 4 && EX.craft().yaw < 70) steps.push(hover({ at: H, head: 'RIGHT', zone: hr * 1.5, secs: 1, text: '於 H 點停住，反轉機頭朝右（轉好後讀秒 1 秒）' }));
        });
        steps.push(hover({ at: H, head: 'OUT', zone: hr, secs: 3, text: '回到 H 點，機頭朝外並維持等高懸停' }));
        return steps;
    }
    function figure8() {
        const k = EX.fk(), hr = EX.hr(), H = [0, 0], P4 = [0, 6 * k];   // k：重型場地放大倍率
        return [
            hover({ at: H, head: 'OUT', zone: hr, failR: hr, text: '機頭朝外，自 H 點起飛至約 1～2 公尺，定點懸停 5 秒' }),
            fly({ from: H, to: P4, nose: 'OUT', band: 2 * k, arrive: 1.5 * k, noStop: false, text: '機頭朝外，前進至 P4' }),
            arc({ center: [-6 * k, 6 * k], R: 6 * k, band: 2 * k, dir: 1, end: P4, text: '機頭朝飛行方向，向左前方逆時針繞行 P4→P1→P2→P3→P4 一圈' }),
            arc({ center: [6 * k, 6 * k], R: 6 * k, band: 2 * k, dir: -1, end: P4, text: '再向右前方順時針繞行 P4→P5→P6→P7→P4 一圈' }),
            fly({ from: P4, to: H, nose: 'OUT', band: 2 * k, arrive: hr, noStop: false, text: '機頭朝外，後退返航起降點 H' }),
            hover({ at: H, head: 'OUT', zone: hr, secs: 3, text: '機頭朝外，維持等高懸停' }),
        ];
    }
    function sideMoves() {
        const H = [0, 0], P3 = [-6, 0], P7 = [6, 0];
        const corr = 2;   // 跑道標線（P3～P7 連線兩側各 2 公尺）
        const seg = (a, b, head, how, name) => fly({ from: a, to: b, nose: head, band: corr, arrive: 1.0, text: `機頭保持${HEAD_NAME[head]}，${how}飛行至 ${name}` });
        const hv = (at, head, name, secs) => hover({ at, head, zone: 1.2, secs, text: `於 ${name} 上方側面定點懸停 5 秒` });
        return [
            hover({ at: H, head: 'LEFT', zone: 1.0, failR: 1.0, text: '於 H 點上方約 1～2 公尺，轉機頭朝左，側面懸停 5 秒' }),
            seg(H, P3, 'LEFT', '前進', 'P3'), hv(P3, 'LEFT', 'P3'),
            seg(P3, P7, 'LEFT', '後退', 'P7'), hv(P7, 'LEFT', 'P7'),
            seg(P7, H, 'LEFT', '前進', 'H'), hv(H, 'LEFT', 'H'),
            hover({ at: H, head: 'RIGHT', zone: 1.2, text: '定點等高旋轉至機頭朝右，側面懸停 5 秒' }),
            seg(H, P7, 'RIGHT', '前進', 'P7'), hv(P7, 'RIGHT', 'P7'),
            seg(P7, P3, 'RIGHT', '後退', 'P3'), hv(P3, 'RIGHT', 'P3'),
            seg(P3, H, 'RIGHT', '前進', 'H'), hv(H, 'RIGHT', 'H'),
            hover({ at: H, head: 'OUT', zone: 1.2, secs: 3, text: '轉機頭朝外，維持等高懸停' }),
        ];
    }
    // 高度保持五邊飛行（級別 I：最小操作空域 80 m × 20 m、高度約 20 公尺；級別 II／III：120 × 30／160 × 40，水平尺寸等比放大）
    function fiveLegs(s) {
        const k = EX.fk(), H = [0, 0], W1 = [s * 30 * k, 0], W2 = [s * 36 * k, 12 * k], W3 = [-s * 36 * k, 12 * k], W4 = [-s * 30 * k, 0];
        const space = (c) => { if (c.x < -42 * k || c.x > 42 * k || c.y < -7 * k || c.y > 15.5 * k) fault('超出最小操作空域'); };
        const hi = [14, 26], hiMsg = '未保持約 20 公尺等高飛行';
        return [
            fly({ from: H, to: W1, nose: 'travel', band: 3 * k, arrive: 6 * k, alt: [0.7, 26], guideAlt: 12, extra: space,
                corrMsg: '第一邊未準確通過 P3 至 P7 延伸線上方', corrIf: (c) => Math.abs(c.x) <= 26 * k,
                onArrive: (c) => { if (c.h < 14) fault('第一邊結束時未爬升至約 20 公尺'); },
                text: '旋轉機頭朝頂風方向，第一邊：沿跑道爬升至約 20 公尺' }),
            fly({ from: W1, to: W2, nose: 'travel', band: 8 * k, arrive: 6 * k, alt: hi, altStrict: true, altMsg: hiMsg, guideAlt: 20, extra: space, text: '第二邊：轉向外側，保持約 20 公尺等高、等速' }),
            fly({ from: W2, to: W3, nose: 'travel', band: 8 * k, arrive: 6 * k, alt: hi, altStrict: true, altMsg: hiMsg, guideAlt: 20, extra: space, text: '第三邊：與跑道平行飛行，保持等高、等速' }),
            fly({ from: W3, to: W4, nose: 'travel', band: 8 * k, arrive: 3.5 * k, alt: hi, altStrict: true, altMsg: hiMsg, guideAlt: 20, extra: space, text: '第四邊：轉回跑道方向' }),
            fly({ from: W4, to: H, nose: 'travel', band: 3 * k, arrive: 2.0 * k, alt: [0.7, 26], guideAlt: 10, extra: space,
                corrMsg: '第五邊未準確通過 P3 至 P7 延伸線上方', corrIf: (c) => Math.abs(c.x) <= 26 * k, text: '第五邊：沿跑道下降返回 H 點上方' }),
        ];
    }
    // 緊急返航（基本級 F）：五邊飛行途中由監評人員下達，降落於較近一側 8 字內圈
    function emergencyStep() {
        return {
            kind: 'emerg', text: '緊急返航！立即原處懸停，判斷高度、距離與進場航線後返場，降落於較近一側八字內圈',
            guide: { type: 'emerg' },
            init(st) {
                const c = ctx();
                st.t = 0; st.called = false; st.stopped = false; st.g = 0;
                st.center = (Math.hypot(c.x + 6, c.y - 6) <= Math.hypot(c.x - 6, c.y - 6)) ? [-6, 6] : [6, 6];
                st.side = st.center[0] < 0 ? '左側' : '右側';
                EX.emergency = st;
                EX.banner('緊急返航！', 'bad', 3500);
                EX.speak('緊急返航');
                EX.waitCall = 'go';
            },
            tick(st, dt) {
                const c = ctx();
                st.t += dt;
                if (!st.called && EX.takeCall()) { st.called = true; EX.waitCall = null; }
                if (!st.called && st.t > 6) { fault('接獲緊急返航指令後未口誦「3、2、1、Go」'); st.called = true; EX.waitCall = null; }
                if (!st.stopped) {
                    if (c.hs < 1.0) st.stopped = true;
                    else if (st.t > 5) { fault('接獲指令後未立即原處懸停'); st.stopped = true; }
                }
                if (st.t > 150) { fault('未儘速返場降落（超過 150 秒）'); st.t = -1e9; }
                if (c.ground) st.g += dt; else st.g = 0;
                if (st.g < 0.6) { EX.hintText = `降落目標：${st.side}八字內圈（半徑 4 公尺）`; return false; }
                const C = EX.craft(), r = Math.hypot(c.x - st.center[0], c.y - st.center[1]);
                if (r + C.foot > 4.0 - 0.05) fault('未精準降落於較近一側八字內圈（壓到標線或落在圈外）');
                const td = EX.lastTouchdown;
                if (td && performance.now() - td.at < 4000 && td.v > 1.3) fault('落地前未調整下降率（觸地速度過快）');
                return true;
            },
            done() { EX.emergency = null; EX.hintText = null; }
        };
    }

    // ---------------- 各級別的項目表 ----------------
    // kind：check（飛行前／後檢查）、plan（設定飛行任務）、flight（飛行項目）、quiz（緊急處置問答）、na（第二階段開放）
    EX.buildItems = function (level, note) {
        const s = EX.wind.from;   // 第一邊朝頂風方向
        const small = [['P1', [-6, 0]], ['P2', [-6, 5]], ['P3', [6, 5]], ['P4', [6, 0]]];
        const k = EX.fk(), hr = EX.hr();
        const large = [['P3', [-6 * k, 0]], ['P1', [-6 * k, 12 * k]], ['P5', [6 * k, 12 * k]], ['P7', [6 * k, 0]]];
        const pre = { key: 'pre', kind: 'check', phase: 'pre', title: '飛行前檢查' };
        const post = { key: 'post', kind: 'check', phase: 'post', title: '飛行後檢查' };
        // 屆期換證（25 公斤以上，附錄 4 之六）：四個飛行項目，限手動／姿態模式、15 分鐘內完成
        if (level === 'rn') return [
            pre,
            { key: 'hover4', kind: 'flight', title: '定點起降及四面停懸', fromGround: true,
                steps: () => fourFaces().concat([land({ at: [0, 0], r: hr, head: 'OUT', text: '機頭朝外，降落至起降點 H（起落架不得超過圓形範圍）' })]) },
            { key: 'eight', kind: 'flight', title: '8 字水平圓', fromGround: true, steps: figure8 },
            { key: 'rect', kind: 'flight', title: '矩形航線', steps: () => rectangle(large, 2 * k, '機頭朝外，於起降點 H 穩定高度約 1～2 公尺，定點懸停 5 秒') },
            { key: 'five', kind: 'flight', title: '高度保持五邊飛行',
                steps: () => [hover({ at: [0, 0], head: 'OUT', zone: 1.2 * hr, text: '機頭朝外，於 H 點穩定高度約 1～2 公尺，定點懸停 5 秒' })]
                    .concat(fiveLegs(s)).concat([hover({ at: [0, 0], zone: 1.5 * hr, secs: 3, text: '飛回 H 點上方，維持高度約 1～2 公尺懸停' })]) },
            post
        ];
        if (level === 'b2') return [
            pre,
            { key: 'plan', kind: 'plan', title: '設定飛行任務', exempt: note === 'position' ? '以定位模式（註記）執行測驗之應考人免測' : null },
            { key: 'hover4', kind: 'flight', title: '執行飛行任務（a）定點起降及四面停懸', fromGround: true,
                steps: () => fourFaces().concat([land({ at: [0, 0], r: 1.0, head: 'OUT', text: '機頭朝外，降落至起降點 H（起落架不得超出標示範圍）' })]) },
            { key: 'rect', kind: 'flight', title: '執行飛行任務（b）矩形航線', fromGround: true,
                steps: () => rectangle(small, 1.0, '機頭朝外，自 H 點起飛至約 1～2 公尺，定點懸停 5 秒') },
            { key: 'land', kind: 'flight', title: '結束飛行任務（定點精準降落）',
                steps: () => [land({ at: [0, 0], r: 1.0, text: '定點降落於起降點 H，起落架不得超出 H 點標示範圍' })] },
            { key: 'quiz', kind: 'quiz', title: '緊急處置程序（口頭問答）' },
            post
        ];
        if (level === 'b1') return [
            pre,
            { key: 'hover4', kind: 'flight', title: '定點起降及四面停懸', fromGround: true,
                steps: () => fourFaces().concat([land({ at: [0, 0], r: 1.0, head: 'OUT', text: '機頭朝外，定點降落（起落架不得超出圓形範圍）' })]) },
            { key: 'eight', kind: 'flight', title: '8 字水平圓', fromGround: true, steps: figure8 },
            { key: 'side', kind: 'flight', title: '側面懸停及前進、後退', steps: sideMoves },
            { key: 'five', kind: 'flight', title: '高度保持五邊飛行',
                steps: () => [hover({ at: [0, 0], head: 'OUT', zone: 1.2, text: '機頭朝外，於 H 點穩定高度約 1～2 公尺，定點懸停 5 秒' })]
                    .concat(fiveLegs(s)).concat([hover({ at: [0, 0], zone: 1.5, secs: 3, text: '飛回 H 點上方，維持高度約 1～2 公尺懸停' })]) },
            { key: 'emerg', kind: 'flight', title: '緊急處置程序（緊急返航）', emergency: true,
                steps: () => [hover({ at: [0, 0], zone: 1.5, secs: 3, text: '於 H 點上方約 1～2 公尺，準備朝監評人員指示方向執行五邊航線飛行' })]
                    .concat(fiveLegs(s).slice(0, 4)) },
            post
        ];
        // 高級第一、二、三組
        const exemptPlan = note === 'fish' ? '漁釣測驗免測' : null;
        const rectTitle = level === 'g1' ? '執行飛行任務（b）燈號識別矩形航線' : level === 'g2' ? '執行飛行任務（b）精準循跡矩形航線' : '執行飛行任務（b）矩形航線';
        const missionTitle = level === 'g1' ? '執行飛行任務（c）任務模式飛行（儀表飛行＋任務航點）' : level === 'g2' ? '執行飛行任務（c）任務模式飛行（含投放／噴灑）' : '執行飛行任務（c）興趣點飛行';
        return [
            pre,
            { key: 'plan', kind: 'plan', title: '設定飛行任務', exempt: exemptPlan },
            { key: 'hover4', kind: 'flight', title: '正常航線起飛（定點起降及四面停懸）', fromGround: true,
                steps: () => fourFaces().concat([land({ at: [0, 0], r: 1.0, head: 'OUT', text: '機頭朝外，降落至起降點 H（起落架不得超出標示範圍）' })]) },
            { key: 'eight', kind: 'flight', title: '執行飛行任務（a）8 字水平圓', fromGround: true, steps: figure8 },
            { key: 'rect', kind: 'flight', title: rectTitle, steps: () => rectangle(large, 2.0, '機頭朝外，於 H 點穩定高度約 1～2 公尺，定點懸停 5 秒') },
            { key: 'mission', kind: 'na', title: missionTitle, exempt: note === 'fish' && level !== 'g3' ? '漁釣測驗免測' : null,
                naText: '第二階段開放（第一人稱畫面、任務模式、投放與興趣點飛行）' },
            { key: 'land', kind: 'flight', title: '結束飛行任務',
                steps: () => [land({ at: [0, 0], r: 1.0, head: level === 'g1' ? null : 'OUT', text: `返航於起降點 H 降落${level === 'g1' ? '' : '，機頭朝外'}（起落架不得超出標示範圍）` })] },
            { key: 'quiz', kind: 'quiz', title: '緊急處置程序（口頭問答）' },
            post
        ];
    };
    // 報告表的列（附錄 5）
    EX.reportRows = function (level, note) {
        if (level === 'rn') return [
            ['A. 飛行前檢查', ['pre']], ['B. 定點起降及四面停懸', ['hover4']], ['C. 8 字水平圓', ['eight']], ['D. 矩形航線', ['rect']],
            ['E. 高度保持五邊飛行', ['five']], ['F. 飛行後檢查', ['post']]
        ];
        if (level === 'b2') return [
            ['飛行前檢查', ['pre']], ['設定飛行任務', ['plan'], '（直昇機、多旋翼定位模式免測）'], ['執行飛行任務', ['hover4', 'rect']],
            ['結束飛行任務', ['land']], ['緊急程序處置', ['quiz']], ['飛行後檢查', ['post']]
        ];
        if (level === 'b1') return [
            ['飛行前檢查', ['pre']], ['定點起降及四面停懸', ['hover4']], ['8 字水平圓', ['eight']], ['側面停懸及前進、後退', ['side']],
            ['高度保持五邊飛行', ['five']], ['緊急處置程序', ['emerg']], ['飛行後檢查', ['post']]
        ];
        return [
            ['飛行前檢查', ['pre']], ['設定飛行任務', ['plan'], level === 'g3' ? '' : '（漁釣免測）'], ['正常航線起飛', ['hover4']],
            ['執行飛行任務', ['eight', 'rect', 'mission']], ['結束飛行任務', ['land']], ['緊急處置程序', ['quiz']], ['飛行後檢查', ['post']]
        ];
    };
    EX.emergencyStep = emergencyStep;
    EX.hoverStep = hover;
})(window.EXAM);
