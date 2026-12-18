/* =========================================================
 * 試玩回報：朋友用「試玩連結」（網址後面加 #tester）打開遊戲 → 右上角出現「回報」
 *   寫下哪裡怪怪的 → 產生一段回報碼（RZR1:…）→ 複製或分享給作者 → 作者貼進 SORT（設定 → 工具 → 試玩回報）
 *   回報碼裡有：寫的話、第幾天、時段、目前的畫面、正在播的劇情和第幾句、記號、數值（作者可以從那個狀態試玩）
 *   遊戲記到錯誤（errlog.js）時「回報」按鈕會有黃點，回報碼會帶上最近 10 個錯誤
 *   開過一次 #tester 就會記住（riiiizeTester，重新開始遊戲也不會清掉）
 * ========================================================= */
(function () {
  'use strict';
  var KEY = 'riiiizeTester', NAME = 'riiiizeTesterName';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  if (/[#&?]tester\b/.test(location.hash + location.search)) {
    set(KEY, '1');
    try { history.replaceState(null, '', location.pathname + location.hash.replace(/[#&]tester\b/, '').replace(/^#$/, '')); } catch (e) {}
  }
  if (get(KEY) !== '1') return;
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function errs() { return window.RZ_ERRORS ? window.RZ_ERRORS.list() : []; }
  function encode(o) { return 'RZR1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
  function snapshot(text, who) {
    var G = window.GAME || {}, S = window.STORY, fl = json('riiiize-flags') || {};
    return { t: text, who: who || '', at: Date.now(), day: G.day || null, ph: G.phase || null, h: location.hash || '',
      sc: S && S.scene ? S.scene() : null, st: S && S.step ? S.step() : null,
      f: Object.keys(fl), s: json('riiiize-stats') || {}, w: Math.round(innerWidth) + 'x' + Math.round(innerHeight),
      e: errs().slice(-10).map(function (x) { return { kind: x.kind, m: x.m, f: x.f, l: x.l, n: x.n, at: x.at, day: x.day, ph: x.ph, sc: x.sc, st: x.st }; }) };
  }
  var css = '#rz-rep-btn{position:fixed;top:calc(env(safe-area-inset-top,0px) + 6px);right:6px;z-index:2147483000;border:0;border-radius:16px;padding:6px 11px;font:600 13px system-ui,sans-serif;background:rgba(230,57,70,.92);color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:pointer}' +
    '#rz-rep{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.5 system-ui,sans-serif}' +
    '#rz-rep .c{background:#fff;color:#111;border-radius:16px;padding:16px;width:100%;max-width:380px;max-height:90vh;overflow:auto}#rz-rep h3{margin:0 0 8px;font-size:17px}#rz-rep p{margin:4px 0 8px;color:#666;font-size:13px}' +
    '#rz-rep textarea,#rz-rep input{width:100%;box-sizing:border-box;border:1px solid #ccc;border-radius:10px;padding:8px;font:inherit;margin-bottom:8px}#rz-rep textarea{min-height:110px}#rz-rep .code{font:12px/1.4 ui-monospace,monospace;min-height:90px;word-break:break-all}' +
    '#rz-rep-btn.err::after{content:"";position:absolute;top:-2px;right:-2px;width:10px;height:10px;border-radius:50%;background:#ffd400;border:2px solid #fff}' +
    '#rz-rep .b{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}#rz-rep button{border:0;border-radius:10px;padding:9px 14px;font:600 15px system-ui,sans-serif;cursor:pointer;background:#eee;color:#111}#rz-rep button.p{background:#111;color:#fff}';
  function close() { var o = document.getElementById('rz-rep'); if (o) o.remove(); }
  function open() {
    close();
    var o = document.createElement('div'); o.id = 'rz-rep';
    o.innerHTML = '<div class="c"><h3>回報問題</h3><p>哪裡怪怪的？例：字打錯、按了沒反應、卡住、看不懂。會一起記下你現在在遊戲的哪裡。</p>' +
      (errs().length ? '<p style="color:#c0392b">遊戲記到 ' + errs().length + ' 個錯誤，會一起附上（沒寫也可以直接送）</p>' : '') +
      '<textarea data-r="t" placeholder="發生了什麼事"></textarea><input data-r="n" placeholder="你的名字（可以不寫）" value="' + esc(get(NAME) || '') + '">' +
      '<div class="b"><button data-r="x">取消</button><button class="p" data-r="go">產生回報碼</button></div></div>';
    document.body.appendChild(o);
    setTimeout(function () { var t = o.querySelector('[data-r=t]'); if (t) t.focus(); }, 50);
    o.addEventListener('click', function (e) {
      var b = e.target.closest('[data-r]'); if (e.target === o) { close(); return; } if (!b || b.tagName !== 'BUTTON') return;
      var r = b.getAttribute('data-r');
      if (r === 'x') { close(); return; }
      if (r === 'go') {
        var t = o.querySelector('[data-r=t]').value.trim(), n = o.querySelector('[data-r=n]').value.trim();
        if (!t && errs().length) t = '（遊戲自己記到的錯誤）';
        if (!t) { o.querySelector('[data-r=t]').focus(); return; }
        set(NAME, n);
        var code = encode(snapshot(t, n));
        o.querySelector('.c').innerHTML = '<h3>回報碼產生好了</h3><p>複製下面整段，用 LINE 或訊息傳給作者就好。</p><textarea class="code" readonly>' + esc(code) + '</textarea>' +
          '<div class="b"><button data-r="x">關閉</button>' + (navigator.share ? '<button data-r="share">分享</button>' : '') + '<button class="p" data-r="copy">複製</button></div>';
        o._code = code; if (window.RZ_ERRORS) window.RZ_ERRORS.clear(); dot(); return;
      }
      if (r === 'copy') {
        var ta = o.querySelector('.code'); ta.select();
        var done = function () { b.textContent = '已複製 ✓'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(o._code).then(done, function () { try { document.execCommand('copy'); done(); } catch (er) {} });
        else { try { document.execCommand('copy'); done(); } catch (er) {} }
        return;
      }
      if (r === 'share') { navigator.share({ text: o._code }).catch(function () {}); }
    });
  }
  function mount() {
    if (document.getElementById('rz-rep-btn')) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var b = document.createElement('button'); b.id = 'rz-rep-btn'; b.type = 'button'; b.textContent = '回報'; b.addEventListener('click', open);
    document.body.appendChild(b); dot();
  }
  function dot() { var b = document.getElementById('rz-rep-btn'); if (b) b.classList.toggle('err', errs().length > 0); }
  window.addEventListener('rz-error', dot);
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  window.RZ_TESTER = { open: open, snapshot: snapshot, encode: encode };
})();
