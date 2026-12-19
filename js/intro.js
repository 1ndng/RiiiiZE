/* =========================================================
 * 第一次遊玩的開場
 *   1. 輸入名字 → 輸入生日 → 上傳照片（當 App 裡的頭貼；不選就用預設頭貼）→ 是否開始遊戲？
 *   2. 鬧鐘響起 → 滑掉 → 鎖定畫面（密碼 = 玩家生日，例如 10/14 → 1014）
 *   3. 解鎖後：主畫面上直接播 scenes.intro_wake（這時什麼都不能點）
 *   4. 自由探索手機：
 *        點行事曆上成員生日那天 → scenes.intro_bday
 *        打開 IG、相簿、KakaoTalk → scenes.intro_end → 開始 9/1 的主線劇情
 *   開場的劇情、文字都在 data.js（scenes.intro_*、intro）
 * ========================================================= */
(function () {
  'use strict';

  var PKEY = 'riiiize-player';
  function D() { return window.SITE_DATA || {}; }
  function S() { return window.SOSHO; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function player() { return load(PKEY, {}) || {}; }
  function skips(k) { return ((D().intro || {}).skip || []).indexOf(k) >= 0; }
  function T() {
    var t = (D().intro || {}).text || {}, d = {
      photoTitle: '上傳你的照片', photoHint: 'IG以及X的頭貼之後可以更改；\nkakao talk的頭貼無法更改。', pick: '選擇照片', remove: '移除', next: '下一步', change: '換一張',
      blockTitle: '配對禁止！', blockHint: '可以不選，也可以多選。\n之後可以更改。',
      blockMe: '不想配對的人', blockPair: '不想配對的組合',
      startTitle: '準備好遊玩了嗎？', startHint: '確定好資料後，即可進入遊戲。', back: '上一步', start: '開始遊戲'
    };
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }
  var DEFAULT_AVATAR = 'images/default_avatar.png';

  /* ---- 玩家自己的帳號：名字＝輸入的名字、頭貼＝上傳的照片（沒上傳就用預設頭貼）
   *      用在 KakaoTalk、X 自己的帳號、IG 登入中的帳號 ---- */
  // IG、X 可以各自換頭貼（編輯個人檔案）：pl.igAvatar / pl.xAvatar，沒換就用一開始上傳的 pl.avatar
  function applyAvatar() {
    var pl = player(), a = pl.avatar || DEFAULT_AVATAR, n = pl.name || '', d = D();
    if (d.kakao && d.kakao.me) d.kakao.me.avatar = a;
    if (d.x) (d.x.accounts || []).forEach(function (acc) { if (acc.handle === d.x.me) { acc.avatar = pl.xAvatar || a; acc.name = n || acc.name || '我'; } });
    var acc = igMe();
    if (acc) { acc.avatar = pl.igAvatar || a; if (n) acc.name = n; }
  }
  function igMe() {
    var ig = D().instagram; if (!ig) return null;
    var def = ig.defaultAccount;
    return def === ig.username ? ig : (ig.otherAccounts || []).filter(function (x) { return x.username === def; })[0] || null;
  }

  /* ---- 玩家的 IG／X 帳號 id 可以改（編輯個人檔案）：pl.igId / pl.xId
   *      載入時把 data.js 裡原本的 id（briiii1ze._）全部換掉：帳號、追蹤名單、@提到 ---- */
  var BASE_ID = { ig: (D().instagram || {}).defaultAccount, x: (D().x || {}).me };
  function swapIn(o, from, to) {
    if (!o || typeof o !== 'object') return o;
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'string') { if (v === from) o[k] = to; else if (v.indexOf('@' + from) >= 0) o[k] = v.split('@' + from).join('@' + to); }
      else if (v && typeof v === 'object') swapIn(v, from, to);
      if (k === from) { o[to] = o[k]; delete o[k]; }
    });
    return o;
  }
  function applyIds() {
    var pl = player(), d = D();
    if (pl.igId && BASE_ID.ig && pl.igId !== BASE_ID.ig) Object.keys(d).forEach(function (k) { if (k !== 'x' && d[k] && typeof d[k] === 'object') swapIn(d[k], BASE_ID.ig, pl.igId); });
    if (pl.xId && BASE_ID.x && pl.xId !== BASE_ID.x && d.x) swapIn(d.x, BASE_ID.x, pl.xId);
  }
  function myId(app) { var pl = player(); return (app === 'ig' ? pl.igId : pl.xId) || BASE_ID[app]; }
  // 改 id：檢查格式和有沒有跟別人重複 → 把存起來的狀態（追蹤、留言、個人檔案…）裡的舊 id 換成新的 → 重新整理
  // 回傳錯誤訊息（空字串 = 成功）
  function setId(app, v) {
    v = String(v || '').trim().replace(/^@/, '');
    var old = myId(app);
    if (v === old) return '';
    if (!/^[A-Za-z0-9._]{1,30}$/.test(v)) return 'format';
    var d = D(), taken = app === 'ig'
      ? [d.instagram.username].concat((d.instagram.otherAccounts || []).map(function (a) { return a.username; }))
      : (d.x.accounts || []).map(function (a) { return a.handle; });
    if (taken.indexOf(v) >= 0) return 'taken';
    var keys = app === 'ig' ? ['riiiize-ig-accounts-v2', 'riiiize-ig-state'] : ['riiiize-x', 'riiiize-flags'];
    keys.forEach(function (k) {
      var raw = localStorage.getItem(k); if (!raw) return;
      raw = raw.split('"' + old + '"').join('"' + v + '"').split('@' + old).join('@' + v);
      if (app === 'x') raw = raw.split('x_private_' + old + '"').join('x_private_' + v + '"').split('x_public_' + old + '"').join('x_public_' + v + '"');
      try { localStorage.setItem(k, raw); } catch (e) {}
    });
    var pl = player(); pl[app === 'ig' ? 'igId' : 'xId'] = v; store(PKEY, pl);
    try { sessionStorage.setItem('riiiizeSkipTitle', '1'); } catch (e) {}
    location.reload();
    return '';
  }
  function setAppAvatar(app, url) {
    var pl = player(), k = app === 'ig' ? 'igAvatar' : 'xAvatar';
    if (url) pl[k] = url; else delete pl[k];
    store(PKEY, pl); applyAvatar();
  }
  applyIds();
  applyAvatar();

  // 縮成 256×256 的正方形（從中間裁），存成 JPEG（存在瀏覽器裡）
  function toAvatar(file, cb) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var n = 256, c = document.createElement('canvas'), s = Math.min(img.width, img.height);
        c.width = c.height = n;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, n, n);
        cb(c.toDataURL('image/jpeg', .85));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }

  function card(html) {
    var w = document.createElement('div');
    w.className = 'vn-name';
    w.innerHTML = '<form autocomplete="off">' + html + '</form>';
    document.getElementById('phone').appendChild(w);
    return w;
  }
  function askPhoto(done, back) {
    var t = T(), chosen = player().avatar || '';
    var w = card('<b>' + esc(t.photoTitle) + '</b><p>' + esc(t.photoHint).replace(/\n/g, '<br>') + '</p>' +
      '<label class="ob-photo"><img id="ob-av" src="' + esc(chosen || DEFAULT_AVATAR) + '" alt=""><input type="file" accept="image/*" id="ob-file" hidden>' +
      '<span id="ob-pick">' + esc(chosen ? t.change : t.pick) + '</span></label>' +
      // 選了照片之後：「移除」回到預設頭貼
      '<button type="button" class="ob-remove" data-ob-remove' + (chosen ? '' : ' hidden') + '>' + esc(t.remove) + '</button>' +
      (back ? '<div class="ob-btns"><button type="button" data-ob-back>' + esc(t.back) + '</button><button type="submit">' + esc(t.next) + '</button></div>'
            : '<button type="submit">' + esc(t.next) + '</button>'));
    if (back) w.querySelector('[data-ob-back]').addEventListener('click', function () {
      // 上一步：選好的照片先記著，回來時還在
      var pl = player(); if (chosen) pl.avatar = chosen; else delete pl.avatar; store(PKEY, pl);
      w.remove(); back();
    });
    w.querySelector('#ob-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      toAvatar(f, function (url) { chosen = url; paint(); });
    });
    function paint() {
      w.querySelector('#ob-av').src = chosen || DEFAULT_AVATAR;
      w.querySelector('#ob-pick').textContent = chosen ? t.change : t.pick;
      w.querySelector('[data-ob-remove]').hidden = !chosen;
    }
    w.querySelector('[data-ob-remove]').addEventListener('click', function () {
      chosen = ''; w.querySelector('#ob-file').value = ''; paint();
    });
    function finish(keep) {
      var pl = player();
      if (keep && chosen) pl.avatar = chosen; else delete pl.avatar;
      store(PKEY, pl); applyAvatar();
      w.remove(); done();
    }
    w.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); finish(true); });
  }
  /* 不想配對的組合：點一下選、再點一下取消（選了馬上存；設定 → 不想配對 也用這個）
   *   和我：六位成員；成員之間：十五組兩人 */
  function blockUI(el) {
    var t = T(), cs = (D().cast || []), G = window.GAME;
    function nm(c) { return c.short || c.name; }
    function render() {
      var b = G.block(), pairs = [];
      cs.forEach(function (a, i) { cs.slice(i + 1).forEach(function (c) { pairs.push([a, c]); }); });
      el.innerHTML = '<div class="blk-sec">' + esc(t.blockMe) + '</div><div class="blk-me">' +
        cs.map(function (c) {
          var on = b.me.indexOf(c.id) >= 0;
          return '<button type="button" class="blk-chip' + (on ? ' on' : '') + '" data-blk-me="' + esc(c.id) + '"><img src="' + esc(c.avatar || DEFAULT_AVATAR) + '" alt=""><span>' + esc(nm(c)) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="blk-sec">' + esc(t.blockPair) + '</div><div class="blk-pairs">' +
        pairs.map(function (p) {
          var k = [p[0].id, p[1].id].sort().join('-'), on = b.pairs.indexOf(k) >= 0;
          return '<button type="button" class="blk-chip blk-pair' + (on ? ' on' : '') + '" data-blk-pair="' + k + '" title="' + esc(nm(p[0]) + '×' + nm(p[1])) + '">' + esc(p[0].emoji || nm(p[0])) + esc(p[1].emoji || nm(p[1])) + '</button>';   // 按鈕上是兩人的表情符號
        }).join('') + '</div>';
    }
    el.addEventListener('click', function (e) {
      var x = e.target.closest('[data-blk-me], [data-blk-pair]');
      if (!x) return;
      e.preventDefault();
      var b = G.block(), list = x.dataset.blkMe ? b.me : b.pairs, v = x.dataset.blkMe || x.dataset.blkPair, k = list.indexOf(v);
      if (k >= 0) list.splice(k, 1); else list.push(v);
      G.setBlock(b); render();
    });
    render();
  }
  function askBlock(done, back) {
    var t = T();
    var w = card('<b>' + esc(t.blockTitle) + '</b><p>' + esc(t.blockHint).replace(/\n/g, '<br>') + '</p>' +
      '<div class="blk" id="ob-blk"></div>' +
      '<div class="ob-btns"><button type="button" data-ob-back>' + esc(t.back) + '</button><button type="submit">' + esc(t.next) + '</button></div>');
    w.classList.add('vn-name-wide');
    blockUI(w.querySelector('#ob-blk'));
    w.querySelector('[data-ob-back]').addEventListener('click', function () { w.remove(); back(); });
    w.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); w.remove(); done(); });
  }
  // 作者疊甲（data.js 的 intro.notice：{ title, text, ok }；沒寫就跳過）：放在「準備好遊玩了嗎？」前面
  function askNotice(done, back) {
    var n = (D().intro || {}).notice;
    if (!n || !(n.title || n.text)) { done(); return; }
    var w = card((n.title ? '<b>' + esc(n.title) + '</b>' : '') + '<div class="ob-notice">' + esc(n.text || '').replace(/\n/g, '<br>') + '</div>' +
      '<div class="ob-btns"><button type="button" data-ob-back>' + esc(T().back) + '</button><button type="submit">' + esc(n.ok || '確定') + '</button></div>');
    w.classList.add('vn-name-wide', 'ob-notice-card');
    if (n.back === false) w.querySelector('[data-ob-back]').remove();   // back: false = 只有確定按鈕
    else w.querySelector('[data-ob-back]').addEventListener('click', function () { w.remove(); back(); });
    w.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); w.remove(); done(); });
  }
  function askStart(back, go) {
    var t = T(), pl = player(), b = /(\d+)-(\d+)/.exec(pl.birthday || '');
    var w = card('<b>' + esc(t.startTitle) + '</b>' +
      '<div class="ob-sum">' + (skips('photo') ? '' : '<img src="' + esc(pl.avatar || DEFAULT_AVATAR) + '" alt="">') + '<span><strong>' + esc(pl.name || '') + '</strong>' +
      (b ? '<small>' + (+b[1]) + '月' + (+b[2]) + '日</small>' : '') + '</span></div>' +
      '<p>' + esc(t.startHint) + '</p>' +
      '<div class="ob-btns"><button type="button" data-ob-back>' + esc(t.back) + '</button><button type="submit">' + esc(t.start) + '</button></div>');
    w.querySelector('[data-ob-back]').addEventListener('click', function () { w.remove(); back(); });
    w.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); w.remove(); go(); });
  }
  // 1. 名字 → 生日 → 照片 → 不想配對 → 是否開始；每一頁都可以按「上一步」，名字那頁的上一步回到標題畫面
  function setup(done) {
    var t = T(), pl = player();
    // 時間循環的第二輪以後：名字、生日、頭貼都還在 → 直接響鬧鐘
    if (pl.name && (pl.birthday || skips('birthday')) && window.GAME && window.GAME.loop() > 1) { done(); return; }
    // 名字那頁按上一步：清掉填到一半的資料（名字、生日、照片），標題畫面就跟第一次打開一樣
    function toTitle() {
      try { localStorage.removeItem(PKEY); } catch (e) {}
      applyAvatar();
      if (window.TITLE) window.TITLE.show(first); else first();
    }
    // intro.skip：["birthday", "photo"] = 不問生日／不上傳照片（跳過那一頁，上一步也跳過）
    var noB = skips('birthday'), noP = skips('photo');
    // intro.skip 加 "name" = 不問名字（劇情裡的 me 用預設名字，之後可以在設定改）；加 "start" = 不問「準備好遊玩了嗎？」
    function first() { if (skips('name')) (noB ? afterB : bday)(); else name(); }
    function name() { if (skips('name')) { toTitle(); return; } window.STORY.askName(noB ? afterB : bday, toTitle, t.back); }
    function bday() { window.STORY.askBirthday(afterB, name, t.back); }
    function afterB() { if (noP) block(); else photo(); }
    function beforeP() { if (noB) name(); else bday(); }
    function photo() { askPhoto(block, beforeP); }
    function beforeBlock() { if (noP) beforeP(); else photo(); }
    // 作者疊甲（有寫才出現）→ 準備好遊玩了嗎？
    function start(back) {
      var n = (D().intro || {}).notice, has = n && (n.title || n.text);
      askNotice(function () { if (skips('start')) { done(); return; } askStart(function () { if (has) start(back); else back(); }, done); }, back);
    }
    function block() {   // 照片 → 不想配對的組合 → 準備好遊玩了嗎？（配對禁止先不用：照片 → 準備好遊玩了嗎？）
      if (window.GAME && window.GAME.blockOn && !window.GAME.blockOn()) { start(beforeBlock); return; }
      askBlock(function () { start(block); }, beforeBlock);
    }
    first();
  }

  /* ---- 解鎖之後的開場 ---- */
  var exploring = false, nextFn = null;
  function afterUnlock(next) {
    if (S().hasFlag('intro_done')) { next(); return; }
    // 沒有對話框劇情（game.features.story: false）：沒有開場劇情、不用探索，解鎖就開始
    var G = window.GAME;
    if (G && G.feature && !G.feature('story')) {
      S().setFlag('intro_explore'); S().setFlag('intro_done');
      if (G.feature('days') && window.PLAN && window.PLAN.enterDay) { window.PLAN.enterDay(); return; }
      if (window.PLAN && window.PLAN.startDay) window.PLAN.startDay();   // 不分天：直接自由玩手機（不跑一天的流程）
      return;
    }
    nextFn = next;
    if (location.hash !== '#/home') location.hash = '#/home';
    setTimeout(function () {
      window.STORY.play('intro_wake', function () { exploring = true; S().setFlag('intro_explore'); watchSee(); });
    }, 500);
  }
  function endExplore() {
    exploring = false;
    // 開場最後一段：先停 2 秒（data.js 的 intro.endWait；這段時間點什麼都沒反應）→ 播完 → 變黑、顯示 9/1 → 開始 9/1
    var block = document.createElement('div');
    block.className = 'ob-block';
    document.getElementById('phone').appendChild(block);
    setTimeout(function () {
      block.remove();
      window.STORY.play('intro_end', function () {
        S().setFlag('intro_done');
        var n = nextFn; nextFn = null;
        // 畫面漸漸變黑 → 9/1 的日期 → 漸漸進入 9/1 主線（js/plan.js）
        if (window.PLAN && window.PLAN.enterDay) { window.PLAN.enterDay(); return; }
        if (location.hash !== '#/home') location.hash = '#/home';
        setTimeout(function () { n && n(); }, 300);
      });
    }, (D().intro || {}).endWait != null ? D().intro.endWait : 2000);
  }
  /* 探索中「看到成員的照片」超過 1 秒（data.js 的 intro.seeMs）→ 想起來，探索結束
   *   KakaoTalk：一打開就是（好友列表上有成員的大頭照）
   *   IG：點進成員的主頁或成員的貼文（只打開 IG 看到自己的主頁不算）
   *   IG 首頁：動態裡有成員的貼文
   *   X：點進成員的主頁
   *   相簿：相簿裡有寫 cast 的照片（例如 { image: "…", cast: "m4" }）才算 */
  var seeTimer = null;
  function memberIG(name) {
    var ig = D().instagram || {}, all = [ig].concat(ig.otherAccounts || [], ig.searchOnlyAccounts || []);
    return all.some(function (a) { return a.username === name && a.cast; });
  }
  function memberX(handle) { return ((D().x || {}).accounts || []).some(function (a) { return a.handle === handle && a.cast; }); }
  function seesMember() {
    var parts = location.hash.replace(/^#\/?/, '').split('/').map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (parts[0] === 'kakao') return true;
    if (parts[0] === 'ig' && parts[1] === 'u') return memberIG(parts[2]);
    // IG 首頁：動態裡有成員的貼文（照開場那天看得到的）就算看到了
    if (parts[0] === 'ig' && parts[1] === 'home') {
      var ig = D().instagram || {};
      return [ig].concat(ig.otherAccounts || [], ig.searchOnlyAccounts || []).some(function (a) {
        return a.cast && (a.posts || []).some(function (p) { return !window.GAME || window.GAME.unlocked(p); });
      });
    }
    if (parts[0] === 'x' && parts[1] === 'u') return memberX(parts[2]);
    if (parts[0] === 'photos') return ((D().photos || {}).photos || []).some(function (ph) { return ph.cast && (!window.GAME || window.GAME.unlocked(ph)); });
    return false;
  }
  function watchSee() {
    clearTimeout(seeTimer);
    if (!exploring || !seesMember()) return;
    seeTimer = setTimeout(function () { if (exploring && seesMember()) endExplore(); }, (D().intro || {}).seeMs || 1000);
  }
  window.addEventListener('hashchange', watchSee);
  // 行事曆：點到成員生日那天
  function onCalendar(date) {
    if (!exploring || (window.STORY.playing && document.querySelector('.vn'))) return;
    var md = ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2);
    var hit = (D().cast || []).filter(function (c) { var m = /(\d+)\D+(\d+)/.exec(c.birthday || ''); return m && ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) === md; })[0];
    // 只跳出一次（點別的成員也不會再跳）；{member} = 點到的成員的名字
    var steps = (D().scenes || {}).intro_bday;
    if (!hit || !steps || S().hasFlag('intro_bday_seen')) return;
    S().setFlag('intro_bday_seen');
    D().scenes.__intro_bday = steps.map(function (st) {
      var o = {}; Object.keys(st).forEach(function (k) { o[k] = st[k]; });
      if (typeof o.text === 'string') o.text = o.text.replace(/\{member\}/g, hit.short || hit.name);
      return o;
    });
    window.STORY.play('__intro_bday');
  }

  window.INTRO = {
    setup: setup, askBlock: askBlock, afterUnlock: afterUnlock, blockUI: blockUI, onCalendar: onCalendar, applyAvatar: applyAvatar,
    toAvatar: toAvatar, setId: setId, myId: myId, setAppAvatar: setAppAvatar,
    exploring: function () { return exploring; },
    // 鎖定畫面密碼：玩家生日（月月日日）
    skips: skips,
    passcode: function () { var b = player().birthday || ''; return b ? b.replace('-', '') : ''; }
  };
})();
