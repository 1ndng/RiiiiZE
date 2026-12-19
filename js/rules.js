/* =========================================================
 * 事件規則（data.js 的 rules）＋效果裡的「手機動作」
 *
 * rules: [{ id, name, when, if, do, delay, repeat, off }]
 *   when（什麼時候）：
 *     { flag: "旗標" }               有了這個旗標（看過網頁 web_id、到過圖釘 map_id、解開謎題 puzzle_id、
 *                                    放棄／失敗 puzzle_id_fail、買了 buy_id、聽了 music_id、看完劇情 scene_key、
 *                                    找到線索 clue_key、打開 App app_id……任何旗標都可以）
 *     { app: "sms" }                 打開某個 App（repeat: true = 每次打開都算）
 *     { stay: "#/browser/p/w1", sec: 10 }   在那個畫面（網址開頭一樣就算）停留幾秒（repeat: true = 每次停留都算）
 *     { cond: true }                 if 的條件成立就做（例如某天晚上、好感度到了）；repeat: true = 每次由不成立變成立都做
 *   if：另外的條件（js/game.js 的格式）；do：效果（js/game.js 的 effects＋下面的手機動作）
 *   delay：等幾秒才做；repeat：可以重複（沒寫 = 只做一次）；off: true = 先關掉
 *   做過的記在 riiiize-rules（重新開始、時間循環會清掉）；做的時候記旗標 rule_id
 *
 * 手機動作（任何 effects 都可以寫：劇情選項、訊息回覆、電話、謎題解開／失敗、購買……）：
 *   give: ["key"] / take: ["key"]                       拿到道具／用掉道具（js/engine/items.js）
 *   kakao: [{ room: "聊天室 id", from, text, image }]   KakaoTalk 傳來訊息
 *   sms: [{ thread: "對話 id", text, image }]          收到簡訊（那個對話還沒出現也會出現）
 *   call: "來電 id"                                     kakao.incoming 的那一通現在打來（不看 when）
 *   recent: [{ who: "聯絡人 id 或號碼", type: "missed", time: "剛剛" }]   電話 App 的通話紀錄多一筆
 *   showApp: ["sms"] / hideApp: ["x"]                   主畫面 App 出現／藏起來（蓋過 hidden、from、if）
 *   notify: [{ title, text, icon, go: "#/browser/p/w1" }]   跳一則通知（點了打開 go）
 *   buzz: true                                          手機震動
 *   wallpaper: "路徑" 或 { home, lock }                  換桌布（玩家之後自己換就用玩家的）
 *   scene: "劇情 key"                                   播一段劇情（等目前的劇情、電話結束、手機解鎖）
 *   go: "#/browser/p/w1"                                打開某個畫面（等手機解鎖、劇情結束）
 *   timer: 1800 / "+60" / "-30" / "stop"                倒數：開始（秒）、加減時間、停止
 *
 * 全域倒數（data.js 的 countdown）：真實時間，關掉網頁也會繼續倒數
 *   countdown: { seconds: 1800, auto: true（玩家開始遊戲就開始倒數；沒寫 = 要用效果 timer 開始）,
 *                label: "離天亮還有"（倒數旁邊的字）, ending: "結局id"（時間到進這個結局）, effects: { 時間到的效果 }, hide: true（不顯示倒數） }
 *   時間到：記旗標 timer_up（事件規則可以用「有了旗標 timer_up」）；條件 timeLeft: "<60"（剩不到 60 秒）
 * ========================================================= */
(function () {
  'use strict';
  function PT(k, d) { var t = (window.SITE_DATA || {}).phoneText || {}; return t[k] != null ? t[k] : d; }   // 手機共用的字（SORT 設定 → 遊戲裡所有的字）
  var KEY = 'riiiize-rules';
  function S() { return window.SOSHO; }
  function D() { return (S() && S().data) || window.SITE_DATA || {}; }
  function st() {
    var s = (S() ? S().load(KEY, null) : null) || {};
    s.fired = s.fired || {}; s.pend = s.pend || []; s.q = s.q || []; s.apps = s.apps || {}; s.wall = s.wall || {}; s.notes = s.notes || []; s.timer = s.timer || null;
    return s;
  }
  function save(s) { if (S()) S().save(KEY, s); }
  function rules() { return (D().rules || []).filter(function (r) { return r && r.id && !r.off; }); }
  function ok(c) { return !c || !window.GAME || window.GAME.check(c); }
  function arr(x) { return x == null ? [] : [].concat(x); }
  function hhmm() { var d = window.GAME && window.GAME.clock ? window.GAME.clock() : new Date(); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }
  // 標題畫面、開場動畫時先不做
  function ready() { return !!S() && !document.querySelector('.title-scr'); }
  // 要「空下來」才做的（播劇情、來電、換頁）：手機解鎖、沒有劇情、沒有通話
  function ending() { return !!(window.ENDING && window.ENDING.running && window.ENDING.running()); }
  function free() {
    if (document.getElementById('lock') || ending()) return false;
    if (window.STORY && window.STORY.playing()) return false;
    if (window.SOSHO_KAKAO_CALL && window.SOSHO_KAKAO_CALL.busy()) return false;
    return true;
  }

  /* ---- 規則：觸發 → （等 delay 秒）→ 套用 do ---- */
  var depth = 0, lastOk = {}, stayAt = {}, stayHash = '';
  // 每次都重新讀存檔：做規則的時候（套用效果）存檔可能已經被改過
  function fire(r) {
    var s = st();
    if (!r.repeat && s.fired[r.id]) return;
    s.fired[r.id] = (s.fired[r.id] || 0) + 1;
    if (+r.delay > 0) { s.pend.push({ id: r.id, at: Date.now() + r.delay * 1000 }); save(s); return; }
    save(s); run(r);
  }
  function run(r) {
    if (depth > 8) return;   // 規則互相觸發：最多 8 層，避免無限循環
    depth++;
    try {
      if (S()) S().setFlag('rule_' + r.id);
      if (window.GAME) window.GAME.apply(r.do || {}); else act(r.do || {});
    } finally { depth--; }
  }
  function canFire(r) { return (r.repeat || !st().fired[r.id]) && ok(r.if); }
  // 有了某個旗標
  function onFlag(f) {
    if (!ready()) return;
    rules().forEach(function (r) { if (r.when && r.when.flag === f && !st().fired[r.id] && ok(r.if)) fire(r); });
  }
  // 打開某個 App（js/app.js 換頁時）
  function onApp(id) {
    if (!ready() || !id) return;
    if (S()) S().setFlag('app_' + id);
    rules().forEach(function (r) { if (r.when && r.when.app === id && canFire(r)) fire(r); });
  }
  function tick() {
    if (!ready()) return;
    var s = st(), now = Date.now();
    // 等 delay 的
    var due = s.pend.filter(function (p) { return p.at <= now; });
    // 等的時候條件變了（例如已經拿到道具、倒數停了）就不做；結局播放中先等
    if (due.length && !ending()) { s.pend = s.pend.filter(function (p) { return p.at > now; }); save(s); due.forEach(function (p) { var r = rules().filter(function (x) { return x.id === p.id; })[0]; if (r && ok(r.if)) run(r); }); s = st(); }
    // 排隊等空下來的手機動作
    if (s.q.length && free()) { var a = s.q.shift(); save(s); doNow(a); }
    timerTick(s, now);
    var h = location.hash;
    if (h !== stayHash) { stayHash = h; stayAt = {}; }
    rules().forEach(function (r) {
      var w = r.when || {};
      // 旗標之前就有了（例如規則是後來才加的、讀檔）：只做一次
      if (w.flag) { if (S().hasFlag(w.flag) && !st().fired[r.id] && ok(r.if)) fire(r); return; }
      // 條件：由不成立變成立的那一刻（第一次看到就成立也算）
      if (w.cond) {
        // 上一次看到的成立／不成立存在存檔：重新整理網頁不會因為「第一次看到就成立」又做一次
        var on = ok(r.if), s2 = st(), was = r.id in lastOk ? lastOk[r.id] : !!(s2.last || {})[r.id];
        if (on && !was && (r.repeat || !s2.fired[r.id])) fire(r);
        lastOk[r.id] = on;
        if (!!(s2.last || {})[r.id] !== on) { s2 = st(); s2.last = s2.last || {}; if (on) s2.last[r.id] = 1; else delete s2.last[r.id]; save(s2); }
        return;
      }
      if (w.stay) {
        if (h.indexOf(w.stay) !== 0 || stayAt[r.id] === -1) return;
        if (!stayAt[r.id]) { stayAt[r.id] = now; return; }
        if (now - stayAt[r.id] >= (+w.sec || 0) * 1000 && canFire(r)) { stayAt[r.id] = -1; fire(r); }
      }
    });
  }
  setInterval(tick, 1000);

  /* ---- 全域倒數 ---- */
  function CD() { return D().countdown || null; }
  function timerLeft() { var t = st().timer; return t && t.end ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : null; }
  function timerSet(v) {
    var s = st(), now = Date.now(), m;
    if (v === 'stop' || v === 0 || v === false) { s.timer = null; s.timerOn = 1; }
    else if (typeof v === 'string' && (m = /^\s*([+-])\s*(\d+)\s*$/.exec(v))) { if (s.timer && s.timer.end) s.timer.end += (m[1] === '-' ? -1 : 1) * m[2] * 1000; }
    else if (+v > 0) { s.timer = { end: now + +v * 1000, total: +v }; s.timerDone = 0; s.timerOn = 1; }
    save(s); paintTimer();
  }
  function timerTick(s, now) {
    var c = CD(), G = window.GAME;
    if (G && G.ended) { if (s.timer) { s.timer = null; save(s); } paintTimer(); return; }
    // 自動開始：玩家開始遊戲（看完開場）就開始
    if (c && c.auto && +c.seconds > 0 && !s.timer && !s.timerOn && S().hasFlag('intro_done')) { s.timer = { end: now + c.seconds * 1000, total: +c.seconds }; s.timerOn = 1; save(s); }
    if (s.timer && s.timer.end && now >= s.timer.end) {
      s.timer = null; s.timerDone = 1; save(s);
      S().setFlag('timer_up');
      if (c && c.effects && window.GAME) window.GAME.apply(c.effects);
      if (c && c.ending && window.ENDING && !window.ENDING.running() && !S().hasFlag('ending_' + c.ending)) window.ENDING.run(c.ending);
    }
    paintTimer();
  }
  function paintTimer() {
    var phone = document.getElementById('phone'); if (!phone) return;
    var el = document.getElementById('rz-timer'), left = timerLeft(), c = CD() || {};
    if (left == null || c.hide || document.querySelector('.title-scr')) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'rz-timer'; phone.appendChild(el); }
    var mm = Math.floor(left / 60), ss = left % 60, hh = Math.floor(mm / 60);
    var t = (hh ? hh + ':' + String(mm % 60).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
    el.className = left <= 60 ? 'low' : '';
    el.innerHTML = (c.label ? '<span>' + S().esc(c.label) + '</span>' : '') + '<b>' + t + '</b>';
  }

  /* ---- 手機動作 ---- */
  var ACTS = ['timer', 'give', 'take', 'kakao', 'sms', 'call', 'recent', 'showApp', 'hideApp', 'notify', 'buzz', 'wallpaper', 'scene', 'go'];
  function act(fx) {
    if (!fx || !S()) return;
    if (!ACTS.some(function (k) { return fx[k] != null; })) return;
    if (fx.timer != null) timerSet(fx.timer);
    var s = st(), H = window.PK_HOST, PK = window.PhoneKit;
    // 道具（js/engine/items.js）：give 拿到、take 用掉
    if (PK && PK.items && H) { if (fx.give) PK.items.give(H, arr(fx.give)); if (fx.take) PK.items.take(H, arr(fx.take)); if ((fx.give || fx.take) && location.hash.indexOf('#/items') === 0) rerender('items'); }
    arr(fx.showApp).forEach(function (id) { s.apps[id] = true; });
    arr(fx.hideApp).forEach(function (id) { s.apps[id] = false; });
    if (fx.wallpaper) {
      var w = typeof fx.wallpaper === 'string' ? { home: fx.wallpaper, lock: fx.wallpaper } : fx.wallpaper;
      ['home', 'lock'].forEach(function (k) { if (w[k]) s.wall[k] = w[k]; });
    }
    arr(fx.notify).forEach(function (n) {
      if (!n || !(n.title || n.text)) return;
      var o = { key: 'r|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: n.title || '', text: n.text || '', icon: n.icon || '', go: n.go || '', time: hhmm() };
      s.notes.unshift(o); s.notes = s.notes.slice(0, 30);
      banner(o);
    });
    save(s);
    if (fx.showApp || fx.hideApp) { if (S().paintDots) S().paintDots(); }
    if (fx.wallpaper && S().refreshWallpaper) S().refreshWallpaper();
    arr(fx.kakao).forEach(function (m) { if (m && m.room && window.SOSHO_KAKAO && window.SOSHO_KAKAO.push) window.SOSHO_KAKAO.push(m.room, m); });
    arr(fx.sms).forEach(function (m) {
      if (!m || !m.thread || !PK || !PK.smsPush || !H) return;
      PK.smsPush(H, m.thread, m);
      var th = ((D().sms || {}).threads || []).filter(function (t) { return String(t.id) === String(m.thread); })[0] || {};
      if (S().buzzMessage) S().buzzMessage();
      if (location.hash.indexOf('#/sms') === 0) rerender('sms');
      else banner({ title: th.name || th.number || '', text: m.text || PT('photo', '照片'), icon: appIcon('sms'), go: '#/sms/t/' + encodeURIComponent(m.thread) }, true);
    });
    arr(fx.recent).forEach(function (r) {
      if (!r || !r.who || !PK || !PK.phoneRecent || !H) return;
      PK.phoneRecent(H, { who: r.who, type: r.type || 'missed', time: r.time || hhmm() });
      if (location.hash.indexOf('#/phone') === 0) rerender('phone');
    });
    if (fx.buzz && S().buzz) S().buzz([200, 100, 200]);
    if (fx.call) queue({ call: fx.call });
    if (fx.scene) queue({ scene: fx.scene });
    if (fx.go) queue({ go: fx.go });
  }
  function queue(a) { var s = st(); if (!s.q.length && free()) { doNow(a); return; } s.q.push(a); save(s); }
  function doNow(a) {
    if (a.call) { if (!(window.SOSHO_KAKAO_CALL && window.SOSHO_KAKAO_CALL.ring(a.call))) { var s = st(); s.q.unshift(a); save(s); } return; }
    if (a.scene && window.STORY) { window.STORY.play(a.scene); return; }
    if (a.go) location.hash = a.go;
  }
  function rerender(app) {
    var fn = window.SOSHO_APPS && window.SOSHO_APPS[app]; if (!fn) return;
    fn(location.hash.replace(/^#\/?/, '').split('/').slice(1).map(decodeURIComponent));
  }
  function appIcon(id) {
    var a = (((D().home || {}).icons) || []).filter(function (x) { return x.id === id; })[0];
    return a ? a.icon : '';
  }
  // 橫幅通知（樣式和 KakaoTalk 的一樣）；手機鎖著、劇情進行中就不跳（還是會在通知中心）
  var bTimer = null;
  function banner(n, transient) {
    if (document.getElementById('lock') || (window.STORY && window.STORY.playing() && !(window.STORY.lookup && window.STORY.lookup()))) return;
    var phone = document.getElementById('phone'); if (!phone) return;
    var old = document.getElementById('rl-banner'); if (old) old.remove();
    var esc = S().esc, el = document.createElement('a');
    el.id = 'rl-banner'; el.className = 'kk-banner'; el.href = n.go || '#';
    el.innerHTML = (n.icon ? '<img class="kk-banner-av" src="' + esc(n.icon) + '" alt="">' : '') + '<small class="kk-banner-now">' + esc(PT('now', '現在')) + '</small>' +
      '<span class="kk-banner-txt"><b>' + esc(n.title || '') + '</b><span>' + esc(n.text || '') + '</span></span>';
    phone.appendChild(el); void el.offsetWidth; el.classList.add('show');
    var hide = function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 400); };
    el.addEventListener('click', function (e) { if (!n.go) e.preventDefault(); clearTimeout(bTimer); hide(); if (!transient && n.key) gone(n.key); });
    clearTimeout(bTimer); bTimer = setTimeout(hide, 4500);
  }
  function gone(key) { var s = st(); s.notes = s.notes.filter(function (x) { return x.key !== key; }); save(s); }
  // 打開了通知要去的畫面：那則通知就收起來
  window.addEventListener('hashchange', function () {
    var s = st(), h = location.hash, n0 = s.notes.length;
    s.notes = s.notes.filter(function (x) { return !x.go || h.indexOf(x.go) !== 0; });
    if (s.notes.length !== n0) save(s);
  });

  window.RULES = {
    act: act, onFlag: onFlag, onApp: onApp, tick: tick,
    // 全域倒數：剩幾秒（沒在倒數 = null）
    timeLeft: timerLeft, timer: timerSet,
    // 主畫面 App：true = 一定出現、false = 藏起來、undefined = 照 data.js
    appVis: function (id) { return st().apps[id]; },
    wall: function (kind) { return st().wall[kind] || null; },
    clearWall: function (kind) { var s = st(); delete s.wall[kind]; save(s); },
    // 通知中心、鎖定畫面的通知（js/app.js 的 notifList）
    notes: function () { return st().notes.map(function (n) { return { key: n.key, icon: n.icon || appIcon('settings'), href: n.go || '#/home', title: n.title, text: n.text, time: n.time }; }); }
  };
})();
