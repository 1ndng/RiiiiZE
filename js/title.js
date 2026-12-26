/* =========================================================
 * 標題畫面：打開網頁先看到遊戲名稱
 *   有進度：繼續／讀取存檔／從頭開始
 *   沒進度：開始遊戲／讀取存檔（有存檔才出現）
 *   文字、背景在 data.js 的 title
 *   讀檔、時間循環、重新開始之後重新整理的那一次不會再出現（sessionStorage 的 riiiizeSkipTitle）
 * ========================================================= */
(function () {
  'use strict';

  var SKIP = 'riiiizeSkipTitle';
  function D() { return window.SITE_DATA || {}; }
  function G() { return window.GAME; }
  // 小字的位置和顏色：creditBottom（離圖片底部 %）、creditColor（#色碼）
  function creditStyle(t, inArt) {
    var c = [];
    if (inArt && t.creditBottom != null && isFinite(+t.creditBottom)) c.push('bottom:' + (+t.creditBottom) + '%');
    if (/^#[0-9a-f]{3,8}$/i.test(t.creditColor || '')) c.push('color:' + t.creditColor);
    return c.length ? ' style="' + c.join(';') + '"' : '';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T() {
    var t = D().title || {}, d = {
      name: 'Reriize', subtitle: '拉完子學院', bg: '', credit: 'dng',
      start: '開始遊戲', cont: '繼續', load: '讀取存檔', restart: '從頭開始', back: '返回',
      btnStart: '開始', btnCont: '繼續', btnLoad: '讀取', btnLang: '語言', btnSound: '音效', on: '開', off: '關',
      loading: '讀取中', langTitle: '語言', tw: '繁體中文', cn: '简体中文',
      autoSave: '自動存檔', loopSave: '循環前的存檔', slot: '存檔 {n}', noSaves: '還沒有存檔',
      restartTitle: '要從頭開始嗎？', restartText: '目前的進度會清除，回到第 1 天。\n存檔會保留。', ok: '從頭開始', cancel: '取消',
      endAskTitle: '要重新開始嗎？', endAskText: '你已經看過結局了。\n重新開始：從頭玩起，CG 圖鑑和結局紀錄會保留。\n繼續遊玩：回到剛才的進度。', endRestart: '重新開始', endCont: '繼續遊玩'
    };
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }
  // 有進度：遊戲、玩家資料，或旗標、主畫面狀態（不問名字的遊戲，玩過開場就只有旗標）
  function hasProgress() {
    try { return !!(localStorage.getItem('riiiize-game') || localStorage.getItem('riiiize-player') || localStorage.getItem('riiiize-flags') || localStorage.getItem('riiiize-hub')); } catch (e) { return false; }
  }
  /* ---------- 進遊戲前先把要用到的檔案載好（標題畫面的進度條） ----------
   * 載：字型、遊戲裡的圖（頭像、背景、圖示…）、音樂、開場影片
   * SORT 上傳的（images/sort/，很大）只載：IG 每則貼文的第一張、相簿裡的影片、X 貼文的影片，而且只到目前這天＋明天；其他看到的時候才載
   * 載過一次之後手機會留著（瀏覽器快取），下次打開會很快跑完 */
  var preloaded = false;
  function assetList() {
    var out = [], seen = {}, been = new WeakSet();
    function add(u) { if (!seen[u]) { seen[u] = 1; out.push(u); } }
    (function walk(o) {
      if (!o || typeof o !== 'object' || been.has(o)) return;
      been.add(o);
      for (var k in o) {
        var v = o[k];
        if (typeof v === 'string') {
          if (v.length < 400 && /\.(png|jpe?g|gif|webp|svg|mp4|mov|webm|mp3|m4a|wav|ogg)(\?|$)/i.test(v) && !/^(data:|https?:)/.test(v) && v.indexOf('images/sort/') < 0) add(v);
        } else walk(v);
      }
    })(D());
    // SORT 上傳的：IG 貼文第一張、相簿影片、X 貼文影片
    //   跟著遊玩進度：只載到「目前這天＋明天」看得到的（還沒有進度 = 第 1 天）；沒寫 from 的 = 一開始就看得到
    var d = D(), ig = d.instagram || {}, VID = /\.(mp4|mov|webm|m4v)(\?|#|$)/i;
    var g = G(), upTo = (hasProgress() && g ? g.day : 1) + 1;
    function soon(x) { var f = x && (x.from || (x.raw || {}).from); return !f || !g || !g.dayOf || g.dayOf(f) <= upTo; }
    [ig].concat(ig.otherAccounts || [], ig.searchOnlyAccounts || []).forEach(function (a) {
      (a && a.posts || []).forEach(function (po) {
        var u = po && (po.images || [])[0]; if (typeof u !== 'string' || !soon(po)) return;
        add(u);
        if (/images\/sort\/[^?#]+\.(jpe?g|png|webp)$/i.test(u)) add(u.replace(/\.\w+$/, '') + '_s.jpg');   // 個人頁格子用的小圖
      });
    });
    ((d.photos || {}).photos || []).forEach(function (ph) { if (ph && typeof ph.image === 'string' && VID.test(ph.image) && soon(ph)) add(ph.image); });
    ((d.x || {}).tweets || []).forEach(function (t) { if (soon(t)) (t && t.images || []).forEach(function (u) { if (typeof u === 'string' && VID.test(u)) add(u); }); });
    // 外觀（SORT「設定 → 外觀」）：對話框設計圖、各畫面背景、上傳的字型 → 一開始就載好（不然第一次出現時會慢一下）
    (function walkTheme(o) {
      if (!o || typeof o !== 'object') return;
      Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === 'string') { if (/\.(png|jpe?g|gif|webp|woff2?|ttf|otf)(\?|$)/i.test(v) && !/^(data:|https?:)/.test(v)) add(v); } else walkTheme(v); });
    })(d.theme);
    return out;
  }
  function loadOne(u, cb) {
    var fin = false, tm = setTimeout(end, 20000);   // 太久沒回應就跳過，不會卡住
    function end() { if (!fin) { fin = true; clearTimeout(tm); cb(); } }
    if (/\.(mp4|mov|webm|m4v|mp3|m4a|wav|ogg|woff2?|ttf|otf)(\?|#|$)/i.test(u)) {
      if (window.fetch) fetch(u).then(function (r) { return r.blob(); }).then(end, end); else end();
    } else {
      var im = new Image();
      im.onload = im.onerror = end;
      im.src = u;
    }
  }
  /* title.preloadFirst: true = 讀取條只等「一開始就會用到的」：字型、外觀、標題、主畫面（hub 的背景、型態圖）、手機桌面、音效、
   *   標題的音樂（game.music.all，沒有就第一首）、開場劇情（hub.intro）裡的圖和音樂；其他的進標題後在背景慢慢載（同時 2 個）
   *   沒寫 = 跟以前一樣全部載完才進 */
  function firstList(all) {
    var d = D(), keep = {}, mu = (d.game || {}).music || {};
    function walk(o) { if (!o) return; if (typeof o === 'string') { keep[o] = 1; return; } if (typeof o === 'object') for (var k in o) walk(o[k]); }
    walk(d.theme); walk(d.title); walk(d.home); walk((d.game || {}).sounds);
    walk(mu.all || mu[Object.keys(mu)[0]]);
    var h = d.hub || {};
    ['bg', 'preBg', 'btnImg'].forEach(function (k) { walk(h[k]); });
    (h.forms || []).forEach(function (f) { walk(f && f.image); });
    (h.intro || []).forEach(function (id) { walk((d.scenes || {})[id]); });
    return all.filter(function (u) { return keep[u]; });
  }
  var rest = [];
  function loadRest() {
    var next = 0, running = 0;
    (function pump() { while (running < 2 && next < rest.length) { running++; loadOne(rest[next++], function () { running--; pump(); }); } })();
  }
  function preload(onProgress, done) {
    var list = assetList();
    if (T().preloadFirst) { var f0 = firstList(list); rest = list.filter(function (u) { return f0.indexOf(u) < 0; }); list = f0; }
    var total = list.length + 1, n = 0, next = 0, running = 0;
    function tick() { n++; onProgress(Math.min(1, n / total)); if (n >= total) done(); }
    // 字型
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tick, tick); else tick();
    // 同時載 6 個
    function pump() {
      while (running < 6 && next < list.length) {
        running++;
        loadOne(list[next++], function () { running--; tick(); pump(); });
      }
    }
    pump();
  }

  function skipNext() { try { sessionStorage.setItem(SKIP, '1'); } catch (e) {} }

  function show(done) {
    var skip = false;
    try { skip = sessionStorage.getItem(SKIP) === '1'; sessionStorage.removeItem(SKIP); } catch (e) {}
    if (skip) { done(); return; }
    var t = T(), el = document.createElement('div'), phone = document.getElementById('phone');
    var bg = t.bg || (D().home || {}).wallpaper || '', bx = t.box || null;
    // 可選：center（要和 fill 一起勾）= 填滿螢幕、圖上下置中，多的從上下平均裁掉；
    // fill = 標題圖填滿螢幕（上面對齊，多的從下面／兩邊裁掉，不留模糊邊）；stack = 框裡按鈕由上往下排、字橫寫；btnImg = 按鈕用這張圖（去背 PNG）
    el.className = 'title-scr' + (t.fill ? ' title-fill' : '') + (t.fill && t.center ? ' title-center' : '') + (t.stack ? ' title-stack' : '') + (t.loadStyle === 'glass' ? ' title-gload' : '');   // loadStyle: "glass" = 讀取條用方格玻璃風（和主畫面一樣）
    if (t.btnImg) {
      // 寫成完整網址：CSS 變數裡的相對路徑會被當成 css/ 資料夾底下
      var bAbs = String(t.btnImg); try { bAbs = new URL(bAbs, location.href).href; } catch (e) {}
      el.style.setProperty('--tbtn', 'url("' + bAbs.replace(/["\\]/g, '') + '")');
      var bim = new Image(); bim.onload = function () { if (bim.naturalWidth) el.style.setProperty('--tbr', bim.naturalWidth + ' / ' + bim.naturalHeight); }; bim.src = t.btnImg;   // 按鈕長寬照圖
    }
    // 標題圖照 9:16 完整顯示（不裁切）；螢幕比例不同時，旁邊用同一張圖模糊填滿
    // 有 box（圖上的框）→ 按鈕放進框裡、不打遊戲名稱；沒有 box → 跟以前一樣置中顯示名稱和按鈕
    el.innerHTML = '<div class="title-blur" style="background-image:url(\'' + esc(bg) + '\')"></div>' +
      '<div class="title-art" style="background-image:url(\'' + esc(bg) + '\')">' +
        (t.fill ? '<img class="title-ratio" alt="" src="' + esc(bg) + '">' : '') +   // 讀圖的長寬比，框才會對在圖上同一個地方
        (bx ? '<div class="title-box" style="left:' + bx.left + '%;top:' + bx.top + '%;width:' + bx.width + '%;height:' + bx.height + '%"></div>' : '') +
        (t.credit && (!t.fill || t.creditBottom != null) ? '<div class="title-credit"' + creditStyle(t, true) + '>' + esc(t.credit) + '</div>' : '') +   // 最下面粉色花邊上方的小字（creditBottom = 離圖片底部幾 %，放在圖上）
      '</div>' + (t.credit && t.fill && t.creditBottom == null ? '<div class="title-credit title-credit-scr"' + creditStyle(t) + '>' + esc(t.credit) + '</div>' : '') +   // 填滿螢幕：圖會被裁，小字改放在螢幕最下面
      '<div class="title-layer"></div>';
    var box = el.querySelector('.title-box'), layer = el.querySelector('.title-layer');
    var rimg = el.querySelector('.title-ratio');
    if (rimg) { var setR = function () { if (rimg.naturalWidth) rimg.parentNode.style.setProperty('--tr', rimg.naturalWidth + ' / ' + rimg.naturalHeight); }; if (rimg.complete) setR(); else rimg.onload = setR; }
    phone.appendChild(el);
    phone.classList.add('story-full');
    void el.offsetWidth; el.classList.add('show');

    // 第一次打開：按鈕的位置先放進度條，跑完才出現按鈕
    function loading() {
      var bar = '<div class="title-load"><div class="title-load-track"><i></i></div><span>' + esc(t.loading) + ' <b>0%</b></span></div>';
      if (box) { box.innerHTML = bar; layer.innerHTML = ''; }
      else layer.innerHTML = '<div class="title-logo"><b>' + esc(t.name) + '</b><span>' + esc(t.subtitle) + '</span></div>' + bar;
      var fill = el.querySelector('.title-load-track i'), pct = el.querySelector('.title-load b');
      preload(function (f) {
        fill.style.width = (f * 100).toFixed(1) + '%';
        pct.textContent = Math.floor(f * 100) + '%';
      }, function () {
        preloaded = true;
        if (rest.length) setTimeout(loadRest, 600);   // preloadFirst：其他的在背景載
        setTimeout(function () {
          var ld = el.querySelector('.title-load');
          if (ld) ld.classList.add('done');
          setTimeout(main, 350);
        }, 250);
      });
    }

    /* 框裡固定五個直式按鈕：開始、繼續、讀檔、語言、音效
     *   沒有進度：「繼續」變淺色不能按；沒有存檔：「讀檔」變淺色不能按
     *   有進度時按「開始」= 從頭開始（先確認） */
    function main() {
      var saves = G() ? G().saves() : { slots: {} }, any = saves.auto || saves.loop || Object.keys(saves.slots || {}).length;
      var prog = hasProgress(), sound = window.SOSHO_SOUND ? window.SOSHO_SOUND.on() : true;
      var b = function (act, label, enabled, extra) {
        return '<button type="button" class="title-v"' + (enabled ? ' data-t="' + act + '"' : ' disabled') + '>' + esc(label) + (extra ? '<small>' + esc(extra) + '</small>' : '') + '</button>';
      };
      var btns = '<div class="title-btns ' + (t.stack ? 'title-col' : 'title-row') + '">' +
        b(prog ? 'restart' : 'go', t.btnStart, true) +
        b('go', t.btnCont, prog) +
        b('load', t.btnLoad, !!any) +
        b('lang', t.btnLang, !!window.SOSHO_LANG) +
        b('sound', t.btnSound, true, sound ? t.on : t.off) +
      '</div>';
      if (box) { box.innerHTML = btns; layer.innerHTML = ''; }
      else layer.innerHTML = '<div class="title-logo"><b>' + esc(t.name) + '</b><span>' + esc(t.subtitle) + '</span></div>' + btns;
    }
    function langPanel() {
      var cur = window.SOSHO_LANG.lang === 'cn' ? 'cn' : 'tw';
      panel('<div class="title-panel"><b>' + esc(t.langTitle) + '</b><div class="title-btns">' +
        ['tw', 'cn'].map(function (l) {
          return '<button type="button"' + (l === cur ? ' class="on" disabled' : ' data-t="lang-' + l + '"') + '><span data-noconv>' + esc(t[l]) + '</span>' + (l === cur ? ' ✓' : '') + '</button>';
        }).join('') +
        '<button type="button" class="quiet" data-t="back">' + esc(t.back) + '</button></div></div>');
    }
    // 讀檔清單、確認從頭開始：蓋在畫面中間（框裡的按鈕先收起來）
    function panel(html) { if (box) box.innerHTML = ''; layer.innerHTML = html; }
    function loadList() {
      var s = G().saves(), rows = '', n = G().slots();
      function row(id, label, slot) {
        return '<button type="button" data-slot="' + id + '"><b>' + esc(label) + '</b><small>' + esc((D().hub ? slot.meta.savedAt : slot.meta.date) || slot.meta.date || '') + '</small></button>';   // 主畫面型（沒有天數）：顯示存檔的現實時間
      }
      if (s.auto) rows += row('auto', t.autoSave, s.auto);
      if (s.loop) rows += row('loop', t.loopSave, s.loop);
      for (var i = 1; i <= n; i++) if (s.slots[i]) rows += row(i, t.slot.replace('{n}', i), s.slots[i]);
      panel('<div class="title-panel"><b>' + esc(t.load) + '</b>' +
        '<div class="title-list">' + (rows || '<p>' + esc(t.noSaves) + '</p>') + '</div>' +
        '<button type="button" class="quiet" data-t="back">' + esc(t.back) + '</button></div>');
    }
    function confirmRestart() {
      panel('<div class="title-panel"><b>' + esc(t.restartTitle) + '</b><p>' + esc(t.restartText).replace(/\n/g, '<br>') + '</p>' +
        '<div class="title-btns"><button type="button" data-t="restart-ok">' + esc(t.ok) + '</button>' +
        '<button type="button" class="quiet" data-t="back">' + esc(t.cancel) + '</button></div></div>');
    }
    /* title.endAsk: true = 這一輪看過結局（after: "title"）後按「繼續」→ 先問要重新開始還是繼續遊玩
     *   重新開始 = 清掉這一輪的進度（跟「從頭開始」一樣；CG 圖鑑、結局紀錄、存檔不在裡面，會留著）；新的一輪沒看到結局前不會再問 */
    function endAsk() {
      panel('<div class="title-panel"><b>' + esc(t.endAskTitle) + '</b><p>' + esc(t.endAskText).replace(/\n/g, '<br>') + '</p>' +
        '<div class="title-btns"><button type="button" data-t="restart-ok">' + esc(t.endRestart) + '</button>' +
        '<button type="button" data-t="go-on">' + esc(t.endCont) + '</button>' +
        '<button type="button" class="quiet" data-t="back">' + esc(t.cancel) + '</button></div></div>');
    }
    function roundEnded() { try { return !!localStorage.getItem('riiiize-roundend'); } catch (e) { return false; } }
    function close() {
      el.classList.remove('show');
      phone.classList.remove('story-full');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 450);
      done();
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var a = b.getAttribute('data-t'), slot = b.getAttribute('data-slot');
      if (slot) { skipNext(); G().load(slot === 'auto' || slot === 'loop' ? slot : +slot); return; }
      if (a === 'go' && D().title && D().title.endAsk && roundEnded() && hasProgress()) endAsk();
      else if (a === 'go' || a === 'go-on') close();
      else if (a === 'load') loadList();
      else if (a === 'back') main();
      else if (a === 'restart') confirmRestart();
      else if (a === 'lang') langPanel();
      else if (a === 'lang-tw' || a === 'lang-cn') window.SOSHO_LANG.toggle();   // 換語言：重新整理後回到標題畫面
      else if (a === 'sound') { if (window.SOSHO_SOUND) window.SOSHO_SOUND.toggle(); main(); }
      else if (a === 'restart-ok') {
        try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('riiiize-') === 0) localStorage.removeItem(k); }); } catch (err) {}
        skipNext();
        location.href = location.pathname;
      }
    });
    if (preloaded) main(); else loading();
  }

  window.TITLE = { show: show };
})();
