/* =========================================================
 * 結局
 *   劇情裡寫 { ending: "結局id" } → 這段劇情結束後進入結局：
 *     1. 播結局劇情（endings.結局id.scene）
 *     2. 依序播所有條件成立的後日談（endings.結局id.epilogues：[{ id, title, scene, if }]）
 *     3. 結局畫面：END＋結局名稱；點一下畫面回到手機（重新開始只能在 設定 裡選）
 *   回到手機之後：after = "continue" → 照常過日子（日程、睡覺都還在）；"explore" → 只能探索 App，不再換天；"title" → 回到標題頁
 *   cg: "CG 圖鑑的 id" → 結局畫面放這張圖，並收進 CG 圖鑑（沒寫 = 沒有圖）
 *   full: true（要有 cg）→ 劇情結束後淡出淡入，CG 填滿全螢幕；過 2 秒才出現 text（沒寫 = 結局名稱）和「點一下」，沒有分享按鈕
 *     titleTop: true（配 full）→ 那一句話改放畫面上方置中，左右有★、有方塊底（「點一下」留在下方）
 *   結局圖鑑（設定 → 結局圖鑑）：看過的結局、後日談會記住，「重新開始」也不會清掉（存在 riiiizeGallery）
 * ========================================================= */
(function () {
  'use strict';

  var GKEY = 'riiiizeGallery';
  function D() { return window.SITE_DATA || {}; }
  function E() { return D().endings || {}; }
  function S() { return window.SOSHO; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem(GKEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(GKEY, JSON.stringify(v)); } catch (e) {} }
  function ok(c) { return !c || !window.GAME || window.GAME.check(c); }
  function T() {
    var t = D().endingText || {}, d = { end: 'END', epilogues: '後日談', tap: '點一下畫面繼續',
      share: '製作結局卡', shareBtn: '分享', saveBtn: '儲存圖片', close: '關閉', saveHint: '長按圖片也可以儲存',
      cardGame: '', cardPlayer: '{name} 的結局', cardLoop: '第 {n} 輪', cardAwake: '覺醒 {n} / {all}', cardClose: '最親近的人', cardDone: '{date} 完成' };
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }

  // 圖鑑：{ endings: { 結局id: 1 }, epilogues: { 結局id/後日談id: 1 } }
  function unlock(kind, key) { var g = load(); g[kind] = g[kind] || {}; g[kind][key] = 1; save(g); }

  function playAll(ids, done) {
    var k = 0;
    (function next() { if (k >= ids.length) { done(); return; } window.STORY.play(ids[k++], next); })();
  }

  var running = false, curMusic = null;   // music: "game.music 的名字" = 結局畫面放這首（只有 music.all 的遊戲用得到；沒寫 = 照原本）
  // done = 按「繼續」之後要做的事（讓這一天接著跑下去）
  function run(id, done, opt) {
    var en = E()[id];
    if (en && opt && opt.after) en = Object.assign({}, en, { after: opt.after });   // 劇情的 ending 步驟寫 after（例如 "hub"）= 這次照這個
    if (!en || running) { done && done(); return; }
    running = true; curMusic = en.music || null;
    if (S()) S().setFlag('ending_' + id);
    unlock('endings', id);
    // 後日談：條件現在就決定（播的過程中數值變了也不影響）
    var eps = (en.epilogues || []).filter(function (e) { return ok(e.if) && (D().scenes || {})[e.scene]; });
    var scenes = (en.scene ? [en.scene] : []).concat(eps.map(function (e) { return e.scene; }));
    playAll(scenes, function () {
      eps.forEach(function (e) { unlock('epilogues', id + '/' + e.id); });
      card(id, en, eps, done);
    });
  }

  // 結局畫面
  function card(id, en, eps, done) {
    var t = T(), el = document.createElement('div');
    el.className = 'end-card';
    var cgi = en.cg ? ((D().cg || []).filter(function (c) { return c && c.id === en.cg; })[0] || null) : null;
    if (en.cg && window.STORY && window.STORY.markCG) window.STORY.markCG(en.cg);
    var full = !!(en.full && cgi && cgi.image);
    if (full) {
      // 全螢幕 CG：先漸黑，再淡入照片；2 秒後才出現一句話和「點一下」，之前點了沒反應
      el.className = 'end-card end-full';
      el.style.cssText = 'padding:0;background:#000;transition:opacity 1s';
      el.innerHTML = '<img src="' + esc(cgi.image) + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">' +
        '<div class="end-full-cap" style="position:absolute;left:0;right:0;bottom:0;padding:90px 28px 46px;background:linear-gradient(transparent,rgba(0,0,0,.72));opacity:0;transition:opacity 1s">' +
          (en.titleTop ? '' : '<p style="margin:0 0 16px;font-size:18px;line-height:1.7;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.6)">' + esc(en.text || en.title || id) + '</p>') +
          '<div class="end-tap" style="opacity:.8">' + esc(t.tap) + '</div></div>' +
        (en.titleTop ? '<div class="end-full-cap end-full-top"><span class="end-full-star">★</span><b>' + esc(en.text || en.title || id) + '</b><span class="end-full-star">★</span></div>' : '');
      var fade = document.createElement('div');
      fade.style.cssText = 'position:absolute;inset:0;z-index:48;background:#000;opacity:0;transition:opacity .9s';
      document.getElementById('phone').appendChild(fade);
      document.getElementById('phone').classList.add('end-nobar');   // 全螢幕 CG 結局：上面不顯示手機狀態列
      void fade.offsetWidth; fade.style.opacity = 1;
      setTimeout(function () {
        document.getElementById('phone').appendChild(el);
        void el.offsetWidth; el.classList.add('show');
        if (S()) S().setDarkStatus(true);
        setTimeout(function () { fade.remove(); }, 1100);
        setTimeout(function () { [].forEach.call(el.querySelectorAll('.end-full-cap'), function (c) { c.style.opacity = 1; }); el.dataset.ready = 1; }, 1000 + 2000);
      }, 950);
      el.addEventListener('click', function () { if (el.dataset.ready) close(); });
      return;
    }
    el.innerHTML = '<div class="end-in">' +
      (cgi && cgi.image ? '<img class="end-cg" src="' + esc(cgi.image) + '" alt="" style="display:block;max-width:82%;max-height:46vh;margin:0 auto 14px;border-radius:10px;object-fit:contain">' : '') +
      (t.end ? '<small>' + esc(t.end) + '</small>' : '') + '<b>' + esc(en.title || id) + '</b>' +
      (en.text ? '<p>' + esc(en.text) + '</p>' : '') +
      (eps.length ? '<div class="end-eps"><i>' + esc(t.epilogues) + '</i>' + eps.map(function (e) { return '<span>' + esc(e.title || e.id) + '</span>'; }).join('') + '</div>' : '') +
      '<button type="button" class="end-share">' + esc(t.share) + '</button>' +
      '<div class="end-tap">' + esc(t.tap) + '</div>' +
    '</div>';
    document.getElementById('phone').appendChild(el);
    void el.offsetWidth; el.classList.add('show');
    if (S()) S().setDarkStatus(true);
    // 點一下畫面 → 回到手機（重新開始只能在 設定 裡選）
    el.addEventListener('click', function (e) {
      if (e.target.closest('.end-share')) { e.stopPropagation(); shareCard(id, eps); return; }
      close();
    });
    function close() {
      if (el.dataset.closing) return;
      el.dataset.closing = 1;
      document.getElementById('phone').classList.remove('end-nobar');
      // after: "loop" = 時間循環：存一個檔，回到 9/1 重新過這一年（js/game.js 的 newLoop）
      if (en.after === 'loop') { running = false; window.GAME.newLoop(); return; }
      if (en.after === 'hub') {   // 回主畫面（結局後的收集：看完結局卡回到主畫面繼續玩）
        if (S()) S().setDarkStatus(false);
        running = false; el.classList.remove('show'); setTimeout(function () { el.remove(); }, 600);
        done && done(); return;
      }
      if (en.after === 'title' && window.TITLE) {   // 回到標題頁；按「繼續」回到主畫面，遊戲照常可以玩（不鎖住）
        try { localStorage.setItem('riiiize-roundend', '1'); } catch (e) {}   // 這一輪看過結局了（title.endAsk 用；重新開始時跟著清掉）
        if (S()) S().setDarkStatus(false);
        running = false;
        if (window.HUB && window.HUB.on && window.HUB.on()) window.HUB.hide();
        window.TITLE.show(function () { if (window.HUB && window.HUB.on && window.HUB.on()) window.HUB.show(); done && done(); });
        setTimeout(function () { el.remove(); }, 600);
        return;
      }
      window.GAME.setEnded(en.after === 'explore' ? 'explore' : 'continue');
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 800);
      if (S()) S().setDarkStatus(false);
      running = false;
      if (location.hash !== '#/home') location.hash = '#/home';
      // 喚醒結局：拿掉黑底日期畫面，回到手機的鎖定畫面（之後只能探索 App）
      if (en.after === 'explore') {
        var stg = document.getElementById('day-stage'); if (stg) stg.remove();
        if (S() && S().lock) S().lock();
      }
      done && done();
    }
  }

  /* ---- 結局卡：一張可以分享的圖（結局名稱、玩家、最親近的人、覺醒、後日談） ----
   *   畫在 canvas 上 → 跳出預覽：「分享」（手機支援就用系統分享）、「儲存圖片」；長按圖片也能存
   *   字可以在 data.js 的 endingText 改（share、cardGame、cardPlayer…，見上面 T()） */
  function img(src) {
    return new Promise(function (res) {
      if (!src) { res(null); return; }
      var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src;
    });
  }
  function wrap(ctx, text, max) {
    var out = [];
    String(text || '').split('\n').forEach(function (para) {
      var line = '';
      Array.from(para).forEach(function (ch) {
        if (ctx.measureText(line + ch).width > max && line) { out.push(line); line = ch; } else line += ch;
      });
      out.push(line);
    });
    return out;
  }
  function fill(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  // 最親近的人：戀人 → 友誼後日談的那位 → 好感度最高的
  function closest() {
    var G = window.GAME, cast = (G && G.cast ? G.cast() : D().cast) || [];
    var ep = G && G.epilogues ? G.epilogues() : {}, id = ep.lover || ep.friend;
    if (!id && G) id = (cast.slice().sort(function (a, b) { return G.stat('aff', b.id) - G.stat('aff', a.id); })[0] || {}).id;
    return cast.filter(function (c) { return c.id === id; })[0] || null;
  }
  function drawCard(id, eps) {
    var en = E()[id] || {}, t = T(), G = window.GAME, W = 1080, H = 1440;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d'), who = closest();
    var player = ''; try { player = (JSON.parse(localStorage.getItem('riiiize-player')) || {}).name || ''; } catch (e) {}
    var serif = '"Noto Serif TC", "Songti TC", serif', sans = '-apple-system, "PingFang TC", "Noto Sans TC", sans-serif';
    var fonts = document.fonts && document.fonts.load ? Promise.all(['700 80px "Noto Serif TC"', '400 40px "Noto Serif TC"'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    return Promise.all([fonts, img(who && (who.portrait || who.avatar)), img(who && who.avatar)]).then(function (r) {
      var bg = r[1], av = r[2];
      ctx.fillStyle = '#0d0b14'; ctx.fillRect(0, 0, W, H);
      // 背景：最親近那位的照片（蓋滿、變暗）
      if (bg) {
        var sc = Math.max(W / bg.width, H / bg.height), w = bg.width * sc, h = bg.height * sc;
        ctx.globalAlpha = .55; ctx.drawImage(bg, (W - w) / 2, (H - h) / 2 * .4, w, h); ctx.globalAlpha = 1;
      }
      var gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, 'rgba(13,11,20,.35)'); gr.addColorStop(.45, 'rgba(13,11,20,.55)'); gr.addColorStop(1, 'rgba(13,11,20,.97)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      // 上面：遊戲名稱
      ctx.font = '600 34px ' + sans; ctx.globalAlpha = .75;
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '14px';
      ctx.fillText(t.cardGame || document.title || '', W / 2, 120);
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px';
      ctx.globalAlpha = 1;
      // 中間偏下：END、結局名稱、說明
      var y = 760;
      if (t.end) { ctx.font = '400 34px ' + serif; ctx.globalAlpha = .6; if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '18px'; ctx.fillText(t.end, W / 2, y); if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px'; ctx.globalAlpha = 1; y += 40; }
      ctx.font = '700 78px ' + serif;
      wrap(ctx, en.title || id, W - 160).forEach(function (l) { y += 96; ctx.fillText(l, W / 2, y); });
      if (en.text) { ctx.font = '400 36px ' + serif; ctx.globalAlpha = .8; y += 20; wrap(ctx, en.text, W - 200).slice(0, 4).forEach(function (l) { y += 54; ctx.fillText(l, W / 2, y); }); ctx.globalAlpha = 1; }
      // 後日談
      if (eps && eps.length) {
        y += 70; ctx.font = '500 28px ' + sans; ctx.globalAlpha = .55; ctx.fillText(t.epilogues, W / 2, y); ctx.globalAlpha = 1;
        ctx.font = '400 36px ' + serif; ctx.fillStyle = '#d9ccff';
        eps.slice(0, 4).forEach(function (e) { y += 52; ctx.fillText(e.title || e.id, W / 2, y); });
        if (eps.length > 4) { y += 46; ctx.fillText('⋯', W / 2, y); }
        ctx.fillStyle = '#fff';
      }
      // 下面：玩家、輪數、覺醒、最親近的人
      var by = H - 250;
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(90, by - 70); ctx.lineTo(W - 90, by - 70); ctx.stroke();
      ctx.textAlign = 'left'; ctx.font = '600 38px ' + sans;
      ctx.fillText(fill(t.cardPlayer, { name: player || '你' }), 90, by);
      ctx.font = '400 30px ' + sans; ctx.globalAlpha = .7;
      var cast = (G && G.cast ? G.cast() : D().cast) || [], bits = [];
      if (G && G.loop && G.loop() > 1) bits.push(fill(t.cardLoop, { n: G.loop() }));
      if (G && G.awakeCount && cast.length) bits.push(fill(t.cardAwake, { n: G.awakeCount(), all: cast.length }));
      ctx.fillText(bits.join('　·　'), 90, by + 56);
      var now = new Date(); ctx.fillText(fill(t.cardDone, { date: now.getFullYear() + '.' + (now.getMonth() + 1) + '.' + now.getDate() }), 90, by + 104);
      ctx.globalAlpha = 1;
      if (who) {
        var cx = W - 90 - 64, cy = by + 20;
        if (av) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 64, 0, Math.PI * 2); ctx.clip(); var s2 = Math.max(128 / av.width, 128 / av.height); ctx.drawImage(av, cx - av.width * s2 / 2, cy - av.height * s2 / 2, av.width * s2, av.height * s2); ctx.restore(); }
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 64, 0, Math.PI * 2); ctx.stroke();
        ctx.textAlign = 'center'; ctx.font = '400 24px ' + sans; ctx.globalAlpha = .6; ctx.fillText(t.cardClose, cx, cy + 110); ctx.globalAlpha = 1;
        ctx.font = '600 30px ' + sans; ctx.fillText(who.short || who.name || '', cx, cy + 150);
      }
      return cv;
    });
  }
  function shareCard(id, eps) {
    var t = T(), ph = document.getElementById('phone');
    var v = document.createElement('div'); v.className = 'end-sharev';
    v.innerHTML = '<div class="end-sharev-in"><div class="end-sharev-img">…</div><div class="end-sharev-hint">' + esc(t.saveHint) + '</div>' +
      '<div class="end-sharev-btns"><button type="button" data-es="share">' + esc(t.shareBtn) + '</button><a data-es="save" download="ending.png">' + esc(t.saveBtn) + '</a><button type="button" data-es="close">' + esc(t.close) + '</button></div></div>';
    ph.appendChild(v);
    var blob = null;
    drawCard(id, eps).then(function (cv) {
      var url = cv.toDataURL('image/png');
      v.querySelector('.end-sharev-img').innerHTML = '<img src="' + url + '" alt="">';
      v.querySelector('[data-es=save]').href = url;
      if (cv.toBlob) cv.toBlob(function (b) { blob = b; });
      var f = null; try { f = new File([new Blob()], 'x.png', { type: 'image/png' }); } catch (e) {}
      if (!(navigator.canShare && f && navigator.canShare({ files: [f] }))) v.querySelector('[data-es=share]').hidden = true;
    });
    v.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-es]'); if (!b) return;
      if (b.dataset.es === 'close') { v.remove(); return; }
      if (b.dataset.es === 'share' && blob && navigator.share) {
        navigator.share({ files: [new File([blob], 'ending.png', { type: 'image/png' })] }).catch(function () {});
      }
    });
  }

  /* ---- 結束條件（data.js 的 game.finish = { if: {…條件…}, ending: "結局id" }）----
   *   沒有劇情的遊戲（像撿到手機的解謎）：條件一成立（例如找到全部線索 { awake: … }、某個旗標）就進結局
   *   每秒檢查一次；劇情、結局播放中不檢查；同一個結局看過了（ending_id 旗標）不會再進 */
  function finishCheck() {
    var f = (D().game || {}).finish, G = window.GAME;
    if (!f || !f.ending || !f.if || running || !G || !S() || G.ended) return;
    if (S().hasFlag('ending_' + f.ending) || (window.STORY && window.STORY.playing && window.STORY.playing()) || document.querySelector('.vn')) return;
    if (!S().hasFlag('intro_done')) return;
    if (G.check(f.if)) run(f.ending);
  }
  setInterval(finishCheck, 1000);

  window.ENDING = {
    shareCard: shareCard,
    run: run,
    running: function () { return running; },
    music: function () { return running ? curMusic : null; },
    gallery: load,
    list: function () { return E(); }
  };
})();
