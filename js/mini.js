/* 型態小遊戲（data.js 的 hub.mini；沒寫就完全不出現）
 *   hub.mini: {
 *     run:   { form: "dog",   bg: "沒有地點背景時用的圖", cost: 30, max: 3, stat: { kind: "vars", id: "close", label: "將太郎親近值" }, cgCost: 50, cgs: ["CG 圖鑑的 id", ...] = 依序換的 CG },
 *            // 狗型態賽跑：地圖點沒有劇情的地點就玩（背景 = 地點的 bg）。點一下跳過長椅、點兩下跳過站牌、按住趴鑽過雲
 *     hide:  { form: "human", bg: "images/bg/street_eve.jpg", npc: "images/hub/m1-walk.png", npcTurn: "回頭時的圖（可省略）", cgs: ["CG 圖鑑的 id", ...] = 跟蹤成功依序拿到的 CG },
 *            // 人類型態不要被發現：一樣從地圖進（沒有劇情的地點）；按住往前走，放開躲到大樓後面
 *     catch: { bg: "images/bg/heaven.png", cost: 20, max: 3 },
 *            // 接住祈願：傾聽祈願沒有祈願時，「沒有人在祈禱」下面出現按鈕（label = 按鈕字）；換「好感度／親密值 +1」（看 hub.people 每個人的 stats）
 *     run／catch 都可加 doneFlag: "旗標" = 能換的數值全部換完時記下這個旗標（例如任務的 done 用）
 *     text: { … }   // 畫面上的字（見 T_DEFAULT；SORT「遊戲裡所有的字」），寫了就蓋掉
 *   }
 *   星星每個遊戲分開存（中途離開也算）。 */
(function () {
  'use strict';
  var KEY = 'riiiize-mini';
  var STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.6 L14.8 8.7 L22.4 9.2 L16.6 14.1 L18.4 21.6 L12 17.6 L5.6 21.6 L7.4 14.1 L1.6 9.2 L9.2 8.7 Z" fill="#93f7d6" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/></svg>';
  var DROP = '<svg viewBox="0 0 24 28"><path d="M12 1.6 C9.2 7 4.2 12.6 4.2 18.6 A7.8 7.8 0 0 0 19.8 18.6 C19.8 12.6 14.8 7 12 1.6 Z" fill="#a8dcff" stroke="#fff" stroke-width="1.1"/></svg>';
  var PSTAR = STAR.replace('#93f7d6', '#ffb3d9');   // 蒐集祈願的星星：粉色（和狗型態的綠星星分開）
  var SW = 'fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  var ART = {
    bench: { w: 80, h: 51, svg: '<svg viewBox="0 0 100 64"><rect x="4" y="4" width="92" height="20" rx="3" ' + SW + '/><rect x="2" y="34" width="96" height="10" rx="3" ' + SW + '/><path d="M14 24 V34 M24 24 V34 M76 24 V34 M86 24 V34 M14 44 V62 M24 44 V62 M76 44 V62 M86 44 V62" ' + SW + '/></svg>' },
    bus: { w: 68, h: 153, svg: '<svg viewBox="0 0 80 180"><circle cx="40" cy="40" r="36" ' + SW + '/><path d="M40 76 V180" ' + SW + '/><path fill-rule="evenodd" fill="#fff" stroke="none" d="M22 20 h36 a5 5 0 0 1 5 5 v29 a3 3 0 0 1 -3 3 h-40 a3 3 0 0 1 -3 -3 v-29 a5 5 0 0 1 5 -5 z M25 27 v12 h30 v-12 z M24 46 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 z M50 46 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 z"/><rect x="24" y="56" width="7" height="6" rx="2" fill="#fff" stroke="none"/><rect x="49" y="56" width="7" height="6" rx="2" fill="#fff" stroke="none"/></svg>' },
    cloud: { w: 92, h: 54, up: 66, svg: '<svg viewBox="0 0 110 64"><path d="M22 60 H86 Q106 60 104 44 Q102 30 86 32 Q84 12 64 14 Q56 2 42 6 Q26 10 26 28 Q8 28 6 42 Q4 60 22 60 Z" ' + SW + '/></svg>' }
  };
  var T_DEFAULT = {
    me: '我', drop: '水滴', pause: '暫停中', resume: '繼續', leave: '離開', leaveAsk: '要離開嗎？星星不會不見。', leaveOk: '離開', leaveNo: '再想想',
    go: '開始！', short: '還差 {n} 顆', full: '兌換完畢', got: '兌換完成！', gotOk: 'OK', noYet: '現在還無法兌換喔',
    again: '再玩一次', toMap: '回地圖', toHub: '回主畫面', thisRun: '', have: '共持有', runThisRun: '', runHave: '共持有', pick: '兌換商店', shopTitle: '兌換小舖', shopClose: '關閉',
    runSheet: '這裡暫時沒有人。', runBest: '最高紀錄 {n} m', runGo: '汪！出去跑跑',
    runTitle: '★ {place} ★', runHelp: '點擊「跳起」或「蹲下」避開障礙物，並收集星星。撞到就結束。',
    jump: '跳起', jumpSub: '', duck: '蹲下', duckSub: '', newBest: '新紀錄！',
    runEnd: '★ GAME OVER ★', runLine: '跑了 {n} m（最高紀錄 {best} m）', runStat: '與將太郎的親近值 +1', runStatSub: '{n}/{max}',
    runCg: '將太郎寫真照一張', runCgSub: '還有 {n} 張', cgGotTitle: '★ 獲得寫真照 ★', cgGotLine: '{n}/{max}', hideCgLine: '', runAll: '獎勵已兌換完畢。',
    hideTitle: '★ 跟蹤大作戰 ★', hideHelp: '按住按鈕即可跟著他走，放開自動躲到最近的建築後方\n小心別被將太郎發現！',
    hideSheet: '將太郎好像在這裡⋯⋯要跟蹤他嗎？', hideGo: '偷偷跟蹤他',
    walk: '跟著他走', walkSub: '', seen: '疑心', home: '路程', hidden: '',
    soon: '？', turn: '', caughtMark: '！',
    says: '♪ ~\n好久沒跟成燦單獨出遊了呢。\n等等要把燦榮在我肩上睡著的照片PO出來hhh\n要陪恩奭去吃油SOBA嗎⋯⋯可是臉一定會腫⋯⋯\n是貓咪！拍給元彬看！\n等等要和炤熙玩哪個遊戲呢⋯⋯',
    caught: '★ GAME OVER ★', caughtLines: '將太郎：⋯⋯{me}同學找我有事嗎？\n{me}：（⋯⋯完蛋。）',
    win: '★ 跟蹤成功 ★', winLines: '將太郎完全沒發現你。',
    catchTitle: '★ 蒐集祈願 ★', catchHelp: '左右拖曳移動天使\n接住 ★，不要接到水滴，接到就結束',
    catchTop: '接住 ★，不要接到水滴，接到就結束', catchBottom: '左右拖曳移動天使', faster: 'LEVEL UP！',
    catchEnd: '★ GAME OVER ★', catchPick: '（{n} ★ / +1 數值）', catchAsk: '要兌換與 {name} 的 {stat} +1 嗎？', yes: 'OK', no: '取消',
    catchAll: '獎勵已兌換完畢。'
  };
  function D() { return window.SITE_DATA || {}; }
  function H() { return D().hub || {}; }
  function M() { return H().mini || null; }
  function G() { return window.GAME; }
  function TL(k) { var v = T(k); return Array.isArray(v) ? v : String(v || '').split('\n').filter(function (x) { return x.trim(); }); }   // 好幾行的字（一行一句）
  function T(k) { var t = (M() || {}).text || {}; return t[k] != null && t[k] !== '' ? t[k] : T_DEFAULT[k]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function store(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function bag(game) { var s = load(); return s[game] || {}; }
  function setBag(game, b) { var s = load(); s[game] = b; store(s); }
  function addStars(game, n) { if (!n) return; var b = bag(game); b.stars = (b.stars || 0) + n; setBag(game, b); }
  function phone() { return document.getElementById('phone'); }
  function meName() { var S = window.STORY; try { return (S && S.playerName && S.playerName()) || T('me'); } catch (e) { return T('me'); } }
  function castOf(id) { return (D().cast || []).filter(function (c) { return c.id === id; })[0]; }
  function abs(u) { return u; }

  /* 哪個型態在地圖上玩哪個遊戲 */
  function forForm(formId) {
    var m = M(); if (!m) return null;
    if (m.run && formId === (m.run.form || 'dog')) return 'run';
    if (m.hide && formId === (m.hide.form || 'human')) return 'hide';
    return null;
  }
  function sheet(kind) {
    if (kind === 'hide') return { text: T('hideSheet'), go: T('hideGo') };
    var b = bag('run').best || 0; return { text: T('runSheet') + (b ? '　' + fmt(T('runBest'), { n: b }) : ''), go: T('runGo') };
  }

  /* ---- 共用：一層畫面、方塊、倒數、暫停 ---- */
  function layer(bg) {
    var L = document.createElement('div');
    L.className = 'hub mg-host';
    L.innerHTML = '<div class="mg"><div class="mg-bg"' + (bg ? ' style="background-image:url(&quot;' + esc(bg) + '&quot;)"' : '') + '></div><div class="mg-world"></div><div class="mg-strip"></div><div class="mg-fx"></div><div class="mg-ui"></div></div>';
    phone().appendChild(L);
    return L;
  }
  function card(L, html, cls) {
    var w = document.createElement('div');
    w.className = 'hub-pop-wrap mg-pop';
    w.innerHTML = '<div class="hub-pop hub-card ' + (cls || '') + '">' + html + '</div>';
    L.appendChild(w);
    return w;
  }
  // doneFlag: "旗標" = 這個小遊戲能換的數值全部換完時記下（任務的 done 可以用）
  function doneFlag(cfg) { if (cfg && cfg.doneFlag && window.SOSHO && window.SOSHO.setFlag) window.SOSHO.setFlag(cfg.doneFlag); }
  function SFX(k, rate) { if (window.SOSHO_BGM) window.SOSHO_BGM.sfx(k, 0, rate); }   // 音效（data.js 的 game.sounds；沒寫就不響）
  function toast(L, s, k) {
    if (k) SFX(k);
    var t = document.createElement('div'); t.className = 'mg-toast mg-g'; t.textContent = s;
    L.appendChild(t); setTimeout(function () { t.remove(); }, 1600);
  }
  function wallet(got, have, pre, ic) {
    ic = ic || STAR;   // pre = 'run'：用 runThisRun／runHave（賽跑和蒐集祈願的寫法不同）
    var a = pre ? T(pre + 'ThisRun') : T('thisRun'), h = pre ? T(pre + 'Have') : T('have');
    return '<div class="mg-wal"><span>' + (a ? esc(a) + ' ' : '') + '<b>+' + got + '</b> <span class="mg-ic">' + ic + '</span></span><span>' + esc(h) + ' <b data-mg-have>' + have + '</b> <span class="mg-ic">' + ic + '</span></span></div>';
  }
  function countdown(L, title, lines, done) {
    var ui = L.querySelector('.mg-ui');
    var tip = document.createElement('div'); tip.className = 'mg-tip mg-g mg-help';
    tip.innerHTML = '<b>' + esc(title) + '</b><span>' + [].concat(lines || []).map(function (l) { var h = esc(l); if ((M() || {}).helpMarks) h = h.replace(/★/g, '<b class="mg-pk">★</b>');   // helpMarks: true = 倒數說明裡的 ★ 也上粉紅色
      return h.replace(/💧/g, '<span class="mg-ic mg-ic-d">' + DROP + '</span>'); }).join('<br>') + '</span>';
    var big = document.createElement('div'); big.className = 'mg-big';
    ui.appendChild(tip); ui.appendChild(big);
    var n = 3;
    (function tick() {
      if (!L.isConnected) return;
      big.textContent = n > 0 ? n : T('go');
      if (n >= 0) SFX(n > 0 ? 'count' : 'go');
      if (n < 0) { big.remove(); tip.remove(); done(); return; }
      n--; setTimeout(tick, n < 0 ? 600 : 900);
    })();
  }
  // 暫停：繼續／離開（離開再確認一次）。onLeave = 存星星、回去
  function pauser(L, game) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'mg-pause mg-g'; b.textContent = 'Ⅱ';
    L.querySelector('.mg-hud').appendChild(b);
    b.addEventListener('click', function (e) {
      e.stopPropagation(); if (game.over) return;
      game.paused = true;
      var w = card(L, '<h3>' + esc(T('pause')) + '</h3><button type="button" class="hub-card-ok" data-mg="go">' + esc(T('resume')) + '</button><button type="button" class="mg-sub" data-mg="leave">' + esc(T('leave')) + '</button>');
      w.addEventListener('click', function (ev) {
        var k = ev.target.closest('[data-mg]'); if (!k) return;
        if (k.dataset.mg === 'go') { w.remove(); game.paused = false; game.resume(); }
        if (k.dataset.mg === 'leave') {
          w.querySelector('.hub-pop').innerHTML = '<div class="hub-tk hub-card-lines"><p>' + esc(T('leaveAsk')) + '</p></div><button type="button" class="hub-card-ok" data-mg="out">' + esc(T('leaveOk')) + '</button><button type="button" class="mg-sub" data-mg="go">' + esc(T('leaveNo')) + '</button>';
        }
        if (k.dataset.mg === 'out') { game.over = true; game.quit(); }
      });
    });
  }
  function loop(game, step) {
    var last = 0;
    function f(t) {
      if (game.over || !game.L.isConnected) return;
      if (game.paused) { last = 0; return; }
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      step(dt);
      requestAnimationFrame(f);
    }
    game.resume = function () { last = 0; requestAnimationFrame(f); };
    game.resume();
  }
  function size(L) { var r = L.getBoundingClientRect(); return { w: r.width, h: r.height, floor: Math.round(r.height * 0.12) }; }
  function el(cls, html, parent) { var e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html; parent.appendChild(e); return e; }

  /* ---- 兌換用的列 ---- */
  // 換完：跳出「兌換完成！」方塊，按 OK 關掉
  function gotCard(L) {
    SFX('buy');
    var w = card(L, '<div class="hub-tk hub-card-lines"><p>' + esc(T('got')) + '</p></div><button type="button" class="hub-card-ok" data-mg-ok>' + esc(T('gotOk')) + '</button>');
    w.addEventListener('click', function (e) { if (e.target.closest('[data-mg-ok]')) w.remove(); });
  }
  function row(attr, b, s, cost, off) {
    return '<button type="button" class="hub-row' + (off ? ' mg-off' : '') + '" ' + attr + '><span><b>' + esc(b) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</span><em class="mg-cost">' + cost + ' ★</em></button>';
  }

  /* ================= 狗型態：賽跑 ================= */
  function run(o) {
    var cfg = M().run || {}, L = layer(o.bg || cfg.bg), g = { L: L, stars: 0, dist: 0 };
    var ui = L.querySelector('.mg-ui'), world = L.querySelector('.mg-world'), Z = size(L);
    ui.innerHTML = '<div class="mg-hud"><div class="mg-pill mg-g"><span class="mg-ic">' + STAR + '</span> <span data-s>0</span></div><div class="mg-pill mg-g"><span data-d>0</span> m</div></div>' +
      '<div class="mg-btns"><button type="button" class="mg-btn mg-g" data-jump>' + esc(T('jump')) + (T('jumpSub') ? '<small>' + esc(T('jumpSub')) + '</small>' : '') + '</button><button type="button" class="mg-btn mg-g" data-duck>' + esc(T('duck')) + (T('duckSub') ? '<small>' + esc(T('duckSub')) + '</small>' : '') + '</button></div>';
    var dogW = 96, dogH = Math.round(dogW * 661 / 760);
    var dog = el('mg-pic mg-dog', '<img src="' + esc(dogImg()) + '" alt="">', world);
    dog.style.cssText = 'left:22px;width:' + dogW + 'px;bottom:' + Z.floor + 'px';
    var sEl = ui.querySelector('[data-s]'), dEl = ui.querySelector('[data-d]');
    var y = 0, vy = 0, jumps = 0, duck = false, speed = 260, obs = [], items = [], nextAt = Z.w + 60, best = bag('run').best || 0, toldBest = false;
    var GR = 2000, V1 = 760, V2 = 640;
    function jump() { if (g.over || g.paused || !g.on) return; if (y <= 0.5) { vy = V1; jumps = 1; SFX('jump'); } else if (jumps === 1) { vy = V2; jumps = 2; SFX('jump2'); } }
    var jb = ui.querySelector('[data-jump]'), db = ui.querySelector('[data-duck]');
    jb.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
    function setDuck(v) { if (v && !duck && g.on && !g.over) SFX('duck'); duck = v; db.classList.toggle('on', v); dog.classList.toggle('duck', v); }
    db.addEventListener('pointerdown', function (e) { e.preventDefault(); setDuck(true); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { db.addEventListener(k, function () { setDuck(false); }); });
    function star(x, h, sz) { var e = el('mg-sym mg-item', STAR, world); sz = sz || 30; e.style.width = e.style.height = sz + 'px'; items.push({ e: e, x: x, y: h, s: sz }); }
    function spawn() {
      var r = Math.random(), k = r < 0.42 ? 'bench' : r < 0.74 ? 'cloud' : 'bus', a = ART[k], x = nextAt;
      var e = el('mg-art mg-ob', a.svg, world); e.style.width = a.w + 'px'; e.style.height = a.h + 'px';
      obs.push({ e: e, k: k, x: x, w: a.w, h: a.h, up: a.up || 0 });
      // 星星只放在安全的路線上
      if (k === 'bench') { star(x - 12, 64); star(x + a.w / 2 - 15, 92); star(x + a.w - 18, 64); }
      if (k === 'cloud') { star(x + 14, 10, 26); star(x + a.w - 40, 10, 26); }
      if (k === 'bus') { star(x + a.w / 2 - 15, 178); }
      var gap = 250 + Math.random() * 170 + speed * 0.35;
      if (Math.random() < 0.5) { var n = 2 + Math.floor(Math.random() * 2); for (var i = 0; i < n; i++) star(x + a.w + 70 + i * 40, 10, 26); }
      nextAt = x + a.w + gap;
    }
    function hit(ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; }
    pauser(L, g);
    g.quit = function () { addStars('run', g.stars); saveBest(); L.remove(); o.back && o.back(); };
    function saveBest() { var m = Math.floor(g.dist); var b = bag('run'); if (m > (b.best || 0)) { b.best = m; setBag('run', b); } }
    countdown(L, fmt(T('runTitle'), { place: o.place || '' }), TL('runHelp'), function () {
      g.on = true;
      loop(g, function (dt) {
        speed = Math.min(440, speed + dt * 6);
        var dx = speed * dt; g.dist += dx / 30; nextAt -= dx;
        if (nextAt < Z.w + 40) spawn();
        if (y > 0 || vy > 0) { vy -= GR * dt; y = Math.max(0, y + vy * dt); if (y === 0) { vy = 0; jumps = 0; } }
        dog.style.transform = 'translateY(' + (-y) + 'px)';
        var dh = duck ? dogH * 0.5 : dogH, bx = 22 + 26, bw = dogW - 52, by = y + 6, bh = dh - 16;
        obs = obs.filter(function (b) {
          b.x -= dx; b.e.style.transform = 'translate(' + b.x + 'px,' + (-(Z.floor + b.up)) + 'px)';
          if (b.x < -b.w - 20) { b.e.remove(); return false; }
          var boxes = b.k === 'bus' ? [[b.x + 4, 82, b.w - 8, b.h - 86], [b.x + b.w / 2 - 5, 0, 10, 82]] : b.k === 'cloud' ? [[b.x + 8, b.up + 2, b.w - 16, b.h - 10]] : [[b.x + 12, 0, b.w - 24, b.h - 4]];
          if (boxes.some(function (q) { return hit(bx, by, bw, bh, q[0], q[1], q[2], q[3]); })) crash();
          return true;
        });
        items = items.filter(function (s) {
          s.x -= dx; s.e.style.transform = 'translate(' + s.x + 'px,' + (-(Z.floor + s.y)) + 'px)';
          if (s.x < -40) { s.e.remove(); return false; }
          if (hit(22 + 10, y, dogW - 20, dh, s.x, s.y, s.s, s.s)) { s.e.remove(); g.stars++; sEl.textContent = g.stars; SFX('star'); return false; }
          return true;
        });
        var m = Math.floor(g.dist); dEl.textContent = m;
        if (!toldBest && best && m > best) { toldBest = true; toast(L, T('newBest'), 'best'); }
      });
    });
    function crash() {
      if (g.over) return; g.over = true;
      dog.classList.add('mg-hit'); addStars('run', g.stars); saveBest(); SFX('hit');
      setTimeout(function () { runEnd(L, g, o); }, 700);
    }
  }
  function dogImg() { var f = (H().forms || []).filter(function (x) { return x.id === ((M().run || {}).form || 'dog'); })[0]; return f ? f.image : ''; }
  function runEnd(L, g, o) {
    var cfg = M().run || {}, cost = +cfg.cost || 30, max = cfg.max != null ? +cfg.max : 3, cgCost = +cfg.cgCost || 50, st = cfg.stat || { kind: 'vars', id: 'close' };
    var w = card(L, '');
    function draw() {
      var b = bag('run'), used = b.got || 0, left = max - used, have = b.stars || 0;
      w.querySelector('.hub-pop').innerHTML = (o.shop   // o.shop = 從地圖直接打開兌換小舖（不用先玩）
          ? '<h3>' + esc(T('shopTitle')) + '</h3><div class="mg-wal"><span>' + esc(T('runHave')) + ' <b data-mg-have>' + have + '</b> <span class="mg-ic">' + STAR + '</span></span></div>'
          : '<h3>' + esc(T('runEnd')) + '</h3><div class="hub-tk hub-card-lines"><p>' + esc(fmt(T('runLine'), { n: Math.floor(g.dist), best: b.best || 0 })) + '</p></div>' + wallet(g.stars, have, 'run')) +
        (function () {
          var cgLeft = cfg.cgs && cfg.cgs.length ? Math.max(0, cfg.cgs.length - (b.cg || 0)) : -1;   // cgs：可以換的 CG（還沒做好；沒寫 = 不算張數）
          if (left <= 0 && cgLeft === 0) return '<div class="hub-tk hub-card-lines"><p>' + esc(T('runAll')) + '</p></div>';
          var sub = function (n, ok, x) { return n <= 0 ? T('full') : !ok ? fmt(T('short'), { n: x }) : ''; };
          return (o.shop ? '' : '<p class="hub-h">' + esc(T('pick')) + '</p>') + '<div class="hub-list">' +   // 兌換小舖：標題就是商店，不再多一行
            row('data-mg-x="stat"', T('runStat'), sub(left, have >= cost, cost - have) || fmt(T('runStatSub'), { n: used, max: max }), cost, left <= 0 || have < cost) +
            row('data-mg-x="cg"', T('runCg'), sub(cgLeft < 0 ? 1 : cgLeft, have >= cgCost, cgCost - have) || (cgLeft > 0 ? fmt(T('runCgSub'), { n: cgLeft }) : ''), cgCost, cgLeft === 0 || have < cgCost) + '</div>';
        })() +
        (o.shop ? '<button type="button" class="hub-card-ok" data-mg-x="back">' + esc(T('shopClose')) + '</button>'
          : '<div class="mg-two"><button type="button" class="hub-card-ok" data-mg-x="again">' + esc(T('again')) + '</button><button type="button" class="hub-card-ok" data-mg-x="back">' + esc(T('toMap')) + '</button></div>');
    }
    draw();
    w.addEventListener('click', function (e) {
      var k = e.target.closest('[data-mg-x]'); if (!k) return;
      var x = k.dataset.mgX, b = bag('run'), have = b.stars || 0, used = b.got || 0;
      if (x === 'again') { L.remove(); run(o); return; }
      if (x === 'back') { L.remove(); o.back && o.back(!o.shop); return; }
      if (x === 'cg') {
        // cgs: ["CG 圖鑑裡的 id", ...] = 依序可以換的 CG；沒寫 = 還不能換
        var cl = [].concat(cfg.cgs || []), got = b.cg || 0;
        if (!cl.length) { toast(L, have < cgCost ? fmt(T('short'), { n: cgCost - have }) : T('noYet'), 'no'); return; }
        if (got >= cl.length) { toast(L, T('full'), 'no'); return; }
        if (have < cgCost) { toast(L, fmt(T('short'), { n: cgCost - have }), 'no'); return; }
        var id = cl[got], info = ((window.SITE_DATA || {}).cg || []).filter(function (c) { return c && c.id === id; })[0] || { id: id };
        b.stars = have - cgCost; b.cg = got + 1; setBag('run', b);
        if (window.STORY && window.STORY.markCG) window.STORY.markCG(id);
        draw(); SFX('buy');
        var cw = card(L, '<h3>' + esc(T('cgGotTitle')) + '</h3>' + (info.image ? '<img class="mg-cg" src="' + esc(info.image) + '" alt="" style="display:block;width:100%;max-height:55vh;object-fit:contain;border-radius:10px;margin:6px 0">' : '') +
          '<div class="hub-tk hub-card-lines"><p>' + esc(fmt(T('cgGotLine'), { title: info.title || '', n: got + 1, max: cl.length })) + '</p></div><button type="button" class="hub-card-ok" data-mg-ok>' + esc(T('gotOk')) + '</button>');
        cw.addEventListener('click', function (e) { if (e.target.closest('[data-mg-ok]')) cw.remove(); });
        return;
      }
      if (x === 'stat') {
        if (used >= max) { toast(L, T('full'), 'no'); return; }
        if (have < cost) { toast(L, fmt(T('short'), { n: cost - have }), 'no'); return; }
        b.stars = have - cost; b.got = used + 1; setBag('run', b);
        if (b.got >= max) doneFlag(cfg);
        if (G() && G().addStat) G().addStat(st.kind || 'vars', st.id || 'close', 1);
        draw(); gotCard(L);
      }
    });
  }

  /* ================= 人類型態：不要被發現 ================= */
  function building(w, h, cols, rows) {
    var p = ['M0 0 H' + w + ' V10 H0 Z', 'M4 14 H' + (w - 4) + ' V' + h + ' H4 Z'], gx = (w - 8) / (cols + 1), ww = Math.min(8, gx * 0.55);
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) { var cx = 4 + gx * (c + 1) - ww / 2, cy = 24 + r * 20; p.push('M' + cx.toFixed(1) + ' ' + cy + ' h' + ww.toFixed(1) + ' v13 h-' + ww.toFixed(1) + ' z'); }
    var dw = Math.min(24, w * 0.3); p.push('M' + (w / 2 - dw / 2).toFixed(1) + ' ' + (h - 36) + ' h' + dw.toFixed(1) + ' v36 h-' + dw.toFixed(1) + ' z');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '"><path fill-rule="evenodd" fill="#fff" stroke="none" d="' + p.join(' ') + '"/></svg>';
  }
  var BLD = [[104, 190, 4, 6], [66, 150, 2, 5], [82, 146, 3, 5], [96, 170, 4, 6], [74, 160, 3, 6], [120, 150, 5, 5]];
  function hide(o) {
    var cfg = M().hide || {}, L = layer(o.bg || cfg.bg), g = { L: L };
    var ui = L.querySelector('.mg-ui'), world = L.querySelector('.mg-world'), fx = L.querySelector('.mg-fx'), Z = size(L);
    ui.innerHTML = '<div class="mg-hud"><div class="mg-pill mg-g" style="flex:1">' + esc(T('seen')) + '<div class="mg-bar pink"><u data-seen></u></div></div></div>' +
      '<div class="mg-hud mg-hud2"><div class="mg-pill mg-g" style="flex:1;font-size:12px">' + esc(T('home')) + '<div class="mg-bar"><u data-home></u></div>⌂</div></div>' +
      '<div class="mg-btns"><button type="button" class="mg-btn mg-g" data-walk>' + esc(T('walk')) + (T('walkSub') ? '<small>' + esc(T('walkSub')) + '</small>' : '') + '</button></div>';
    var hf = (H().forms || []).filter(function (x) { return x.id === (cfg.form || 'human'); })[0];
    var pw = 78, ph = Math.round(pw * 760 / 462), px = 40;
    var me = el('mg-pic mg-me', '<img src="' + esc(hf ? hf.image : '') + '" alt="">', world);
    me.style.cssText = 'left:' + px + 'px;width:' + pw + 'px;bottom:' + Z.floor + 'px';
    var bl = [], bx = 0, len = 2600, pos = 0, walking = false, snap = null;
    // 大樓：從玩家腳邊開始排，第一棟剛好蓋住玩家
    (function () {
      var x = px - 14, i = 0;
      while (x < len + Z.w) {
        var d = BLD[i === 0 ? 0 : Math.floor(Math.random() * BLD.length)], e = el('mg-art mg-bld', building(d[0], d[1], d[2], d[3]), world);
        e.style.width = d[0] + 'px'; e.style.height = d[1] + 'px'; e.style.bottom = Z.floor + 'px';
        e.style.transform = 'translateX(' + x + 'px)';
        bl.push({ e: e, x: x, w: d[0] }); x += d[0] + 70 + Math.random() * 110; i++;
      }
    })();
    var npc = el('mg-pic mg-npc', '<img src="' + esc(cfg.npc || '') + '" alt="">', world);
    var npcImg = npc.querySelector('img');   // npcTurn: "圖" = 回頭時換成這張（去背 PNG）；沒寫 = 不換
    function npcPic(t) { if (cfg.npcTurn) npcImg.src = t ? cfg.npcTurn : (cfg.npc || ''); }
    if (cfg.npcTurn) new Image().src = cfg.npcTurn;
    var nh = Math.round(ph * 1.12); npc.style.cssText = 'right:10px;height:' + nh + 'px;bottom:' + Z.floor + 'px';
    var bub = el('mg-tip mg-g mg-say', '', ui); bub.style.bottom = (Z.floor + nh + 14) + 'px'; bub.hidden = true;
    var mark = el('mg-big mg-mark', '', ui); mark.style.bottom = (Z.floor + nh + 6) + 'px'; mark.hidden = true;
    var hid = el('mg-tip mg-g mg-hid', esc(T('hidden')), ui); hid.style.bottom = (Z.floor + ph + 12) + 'px'; hid.hidden = true;
    var turnTip = el('mg-tip mg-g mg-turn', esc(T('turn')), ui); turnTip.hidden = true;
    var seenEl = ui.querySelector('[data-seen]'), homeEl = ui.querySelector('[data-home]'), wb = ui.querySelector('[data-walk]');
    var wasSafe = true, seen = 0, phase = 'walk', ptime = 2.5 + Math.random() * 2.5, sayT = 1.5;
    wb.addEventListener('pointerdown', function (e) { e.preventDefault(); if (g.on && !g.over) { walking = true; snap = null; wb.classList.add('on'); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { wb.addEventListener(k, function () { if (!walking) return; walking = false; wb.classList.remove('on'); hideNear(); }); });
    function covered() { var a = px + 8, b = px + pw - 8; return bl.some(function (q) { var x = q.x - bx; return a >= x && b <= x + q.w; }); }
    // 放開：躲到最近的大樓後面（往前或往後挪一點）
    function hideNear() {
      var best = null;
      bl.forEach(function (q) { var x = q.x - bx, need = (x + q.w / 2) - (px + pw / 2); if (Math.abs(need) < q.w / 2 + pw && (!best || Math.abs(need) < Math.abs(best))) best = need; });
      if (best != null) snap = bx + best;
    }
    pauser(L, g);
    g.quit = function () { L.remove(); o.back && o.back(); };
    countdown(L, T('hideTitle'), TL('hideHelp'), function () {
      g.on = true;
      loop(g, function (dt) {
        if (walking) { var v = 120 * dt; bx += v; pos += v; }
        else if (snap != null) { var d = snap - bx, s = Math.sign(d) * Math.min(Math.abs(d), 260 * dt); bx += s; if (s > 0) pos += s; if (Math.abs(d) < 1) snap = null; }
        bl.forEach(function (q) { q.e.style.transform = 'translateX(' + (q.x - bx) + 'px)'; });
        me.classList.toggle('mg-walking', walking);
        var safe = covered();
        if (!walking && snap == null && safe && !wasSafe) SFX('hidein'); wasSafe = !walking && snap == null && safe;   // 躲好的那一刻
        hid.hidden = !T('hidden') || walking || !safe || phase === 'turned' && !safe;
        if (!walking && safe) hid.style.left = (px + pw / 2) + 'px';
        // 將太郎：走路 → 快回頭 → 回頭
        ptime -= dt;
        if (phase === 'walk') {
          sayT -= dt; if (sayT <= 0) { var ss = TL('says'); bub.textContent = ss[Math.floor(Math.random() * ss.length)]; bub.hidden = false; sayT = 3 + Math.random() * 2; setTimeout(function () { bub.hidden = true; }, 1800); }
          if (ptime <= 0) { phase = 'soon'; ptime = 0.9; bub.hidden = true; mark.textContent = T('soon'); mark.className = 'mg-big mg-mark soon'; mark.hidden = false; SFX('soon'); }
        } else if (phase === 'soon') {
          if (ptime <= 0) { phase = 'turned'; ptime = 1.3 + Math.random() * 0.6; npc.classList.add('turned'); npcPic(true); fx.classList.add('mg-alarm'); turnTip.hidden = !T('turn'); mark.hidden = true; SFX('turn'); }
        } else if (phase === 'turned') {
          if (!safe) { seen = Math.min(100, seen + 85 * dt); mark.textContent = T('caughtMark'); mark.className = 'mg-big mg-mark bad'; mark.hidden = false; } else mark.hidden = true;
          if (ptime <= 0) { phase = 'walk'; ptime = 2.2 + Math.random() * 3; npc.classList.remove('turned'); npcPic(false); fx.classList.remove('mg-alarm'); turnTip.hidden = true; mark.hidden = true; }
        }
        seenEl.style.width = seen + '%'; homeEl.style.width = Math.min(100, pos / len * 100) + '%';
        if (seen >= 100) end(false);
        else if (pos >= len && !walking && phase !== 'turned') end(true);
      });
    });
    function end(win) {
      if (g.over) return; g.over = true;
      var cgHtml = '';
      if (win) {
        var b = bag('hide'); b.wins = (b.wins || 0) + 1;
        // cgs: ["CG 圖鑑裡的 id", ...] = 跟蹤成功時依序拿到的 CG；沒寫 = 沒有
        var cl = [].concat(cfg.cgs || []), got = b.cg || 0;
        if (got < cl.length) {
          var id = cl[got], info = (D().cg || []).filter(function (c) { return c && c.id === id; })[0] || { id: id };
          b.cg = got + 1;
          if (window.STORY && window.STORY.markCG) window.STORY.markCG(id);
          cgHtml = '<h3>' + esc(T('win')) + '</h3>' + (info.image ? '<img class="mg-cg" src="' + esc(info.image) + '" alt="" style="display:block;width:100%;max-height:55vh;object-fit:contain;border-radius:10px;margin:6px 0">' : '') +
            '<div class="hub-tk hub-card-lines"><p>' + esc(fmt(T('hideCgLine') || T('cgGotLine'), { title: info.title || '', got: info.got || '', n: got + 1, max: cl.length })) + '</p></div><button type="button" class="hub-card-ok" data-mg-ok>' + esc(T('gotOk')) + '</button>';   // hideCgLine：跟蹤拿到 CG 的那句（{got} = CG 寫的 got，只在拿到當下顯示，CG 圖鑑不顯示）
        }
        setBag('hide', b);
      }
      SFX(win ? 'win' : 'caught');
      setTimeout(function () {
        var lines = TL(win ? 'winLines' : 'caughtLines').map(function (l) { return '<p>' + esc(fmt(l, { me: meName() })) + '</p>'; }).join('');
        var w = card(L, '<h3>' + esc(T(win ? 'win' : 'caught')) + '</h3><div class="hub-tk hub-card-lines">' + lines + '</div>' +
          '<div class="mg-two"><button type="button" class="hub-card-ok" data-mg-x="again">' + esc(T('again')) + '</button><button type="button" class="hub-card-ok" data-mg-x="back">' + esc(T('toMap')) + '</button></div>');
        w.addEventListener('click', function (e) {
          var k = e.target.closest('[data-mg-x]'); if (!k) return;
          L.remove(); if (k.dataset.mgX === 'again') hide(o); else if (o.back) o.back(true);   // true = 玩完了（地圖可以換地方）
        });
        // 拿到 CG：另外跳出「★ 跟蹤成功 ★／圖／1/3／OK」，按 OK 再看到原本的成功卡片
        // hide.cgNoWin: true = 有拿到 CG 時不再跳「跟蹤成功」那個方塊，按 OK 直接回地圖
        if (cgHtml && cfg.cgNoWin) { w.remove(); var cw0 = card(L, cgHtml); cw0.addEventListener('click', function (e) { if (e.target.closest('[data-mg-ok]')) { L.remove(); if (o.back) o.back(true); } }); return; }
        if (cgHtml) { var cw = card(L, cgHtml); cw.addEventListener('click', function (e) { if (e.target.closest('[data-mg-ok]')) cw.remove(); }); }
      }, 500);
    }
  }

  /* ================= 天使型態：接住祈願 ================= */
  function catcher(o) {
    var cfg = M().catch || {}, L = layer(cfg.bg || 'images/bg/heaven.png'), g = { L: L, stars: 0 };
    var ui = L.querySelector('.mg-ui'), world = L.querySelector('.mg-world'), Z = size(L);
    ui.innerHTML = '<div class="mg-hud"><div class="mg-pill mg-g"><span class="mg-ic">' + PSTAR + '</span> <span data-s>0</span></div></div>' +
      '<div class="mg-tip mg-g mg-top">' + esc(T('catchTop')).replace('★', '<b class="mg-pk">★</b>').replace(esc(T('drop')), '<b class="mg-bl">' + esc(T('drop')) + '</b>').replace('💧', '<span class="mg-ic mg-ic-d">' + DROP + '</span>') + '</div>' +   // 說明字寫 💧 = 換成遊戲裡的水滴圖
      '<div class="mg-btns"><div class="mg-tip mg-g mg-foot">' + esc(T('catchBottom')) + '</div></div>';
    var af = (H().forms || []).filter(function (x) { return x.id === (cfg.form || 'angel'); })[0];
    var aw = 100, ah = Math.round(aw * 760 / 495), ax = Z.w / 2 - aw / 2;
    var an = el('mg-pic mg-angel', '<img src="' + esc(af ? af.image : '') + '" alt="">', world);
    an.style.cssText = 'left:0;width:' + aw + 'px;bottom:' + Z.floor + 'px';
    an.style.transform = 'translateX(' + ax + 'px)';
    var sEl = ui.querySelector('[data-s]'), items = [], t = 0, nextT = 0.6, lvl = 0;
    var host = L.querySelector('.mg');
    function moveTo(cx) { var r = L.getBoundingClientRect(); ax = Math.max(0, Math.min(Z.w - aw, cx - r.left - aw / 2)); }
    var drag = false;
    host.addEventListener('pointerdown', function (e) { if (e.target.closest('button,.mg-pop')) return; drag = true; moveTo(e.clientX); });
    host.addEventListener('pointermove', function (e) { if (drag) moveTo(e.clientX); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { host.addEventListener(k, function () { drag = false; }); });
    pauser(L, g);
    g.quit = function () { addStars('catch', g.stars); L.remove(); o.back && o.back(); };
    countdown(L, T('catchTitle'), TL('catchHelp'), function () {
      g.on = true;
      loop(g, function (dt) {
        t += dt; nextT -= dt;
        var L2 = Math.floor(t / 15); if (L2 > lvl) { lvl = L2; toast(L, T('faster'), 'level'); }
        var sp = 150 + lvl * 35 + t * 1.5;
        if (nextT <= 0) {
          var bad = Math.random() < Math.min(0.45, 0.28 + lvl * 0.04), sz = bad ? 36 : 34, e = el('mg-sym mg-item', bad ? DROP : PSTAR, world);
          e.style.width = sz + 'px'; e.style.height = (bad ? sz * 28 / 24 : sz) + 'px';
          items.push({ e: e, bad: bad, x: 10 + Math.random() * (Z.w - 20 - sz), y: Z.h + 10, s: sz });
          nextT = Math.max(0.32, 0.85 - lvl * 0.1) * (0.7 + Math.random() * 0.6);
        }
        an.style.transform = 'translateX(' + ax + 'px)';
        var top = Z.floor + ah * 0.78;
        items = items.filter(function (s) {
          s.y -= sp * dt; s.e.style.transform = 'translate(' + s.x + 'px,' + (-s.y) + 'px)';
          if (s.y < Z.floor - 10) { s.e.remove(); return false; }
          if (s.y < top && s.y > Z.floor + ah * 0.25 && s.x + s.s > ax + 14 && s.x < ax + aw - 14) {
            s.e.remove();
            if (s.bad) { SFX('drop'); end(); return false; }
            g.stars++; sEl.textContent = g.stars; SFX('star', 1 + Math.min(0.25, (g.stars % 8) * 0.03)); return false;
          }
          return true;
        });
        function end() { if (g.over) return; g.over = true; addStars('catch', g.stars); setTimeout(function () { catchEnd(L, g, o); }, 500); }
      });
    });
  }
  // 可以換的人：hub.people 裡有 aff（好感度）或 pair（親密值）的人
  function catchPeople() {
    var P = H().people || {};
    return (D().cast || []).map(function (c) {
      var st = [].concat((P[c.id] || {}).stats || []).filter(function (x) { return x && (x.kind === 'aff' || x.kind === 'pair'); });
      return st.length ? { c: c, st: st, pic: (P[c.id] || {}).card || c.avatar, y: (P[c.id] || {}).cardY } : null;   // 大頭照 = 人物卡的照片
    }).filter(Boolean);
  }
  function catchEnd(L, g, o) {
    var cfg = M().catch || {}, cost = +cfg.cost || 20, max = cfg.max != null ? +cfg.max : 3;
    if (cfg.noMaxIf != null && G() && G().check && G().check(cfg.noMaxIf)) max = Infinity;   // noMaxIf：這個條件成立時可以無上限兌換（例如看過結局後）
    var w = card(L, '', 'mg-tall');
    function draw() {
      var b = bag('catch'), got = b.got || {}, have = b.stars || 0, ppl = catchPeople();
      var all = ppl.every(function (p) { return p.st.every(function (x) { return (got[p.c.id + '/' + x.kind] || 0) >= max; }); });
      w.querySelector('.hub-pop').innerHTML = '<h3>' + esc(T('catchEnd')) + '</h3>' + wallet(g.stars, have, '', PSTAR) +
        (all ? '<div class="hub-tk hub-card-lines"><p>' + esc(T('catchAll')) + '</p></div>' :
          '<p class="hub-h">' + esc(T('pick')) + esc(fmt(T('catchPick'), { n: cost })).replace('★', '<span class="mg-ic mg-ic-s">' + PSTAR + '</span>') + '</p><div class="hub-list mg-scroll">' + ppl.map(function (p) {
            return '<div class="mg-prow">' + (p.pic ? '<img src="' + esc(p.pic) + '" alt="" style="object-position:50% ' + (p.y != null && p.y !== '' ? +p.y : 30) + '%">' : '') + '<b>' + esc(p.c.short || p.c.name) + '</b>' + p.st.map(function (x) {
              var n = got[p.c.id + '/' + x.kind] || 0;
              return '<button type="button" class="mg-chip' + (n >= max || have < cost ? ' off' : '') + '" data-mg-p="' + esc(p.c.id) + '" data-mg-k="' + esc(x.kind) + '">' + esc(x.label) + ' +1<small>' + n + (max === Infinity ? '' : '/' + max) + '</small></button>';
            }).join('') + '</div>';
          }).join('') + '</div>') +
        '<div class="mg-two"><button type="button" class="hub-card-ok" data-mg-x="again">' + esc(T('again')) + '</button><button type="button" class="hub-card-ok" data-mg-x="back">' + esc(T('toHub')) + '</button></div>';
    }
    draw();
    w.addEventListener('click', function (e) {
      var k = e.target.closest('[data-mg-x],[data-mg-p]'); if (!k) return;
      if (k.dataset.mgX === 'again') { L.remove(); catcher(o); return; }
      if (k.dataset.mgX === 'back') { L.remove(); o.back && o.back(true); return; }
      var id = k.dataset.mgP, kind = k.dataset.mgK, b = bag('catch'), got = b.got || {}, have = b.stars || 0, n = got[id + '/' + kind] || 0;
      if (n >= max) { toast(L, T('full'), 'no'); return; }
      if (have < cost) { toast(L, fmt(T('short'), { n: cost - have }), 'no'); return; }
      var p = catchPeople().filter(function (x) { return x.c.id === id; })[0], sx = p.st.filter(function (x) { return x.kind === kind; })[0], nm = p.c.short || p.c.name;
      var q = card(L, '<div class="hub-tk hub-card-lines"><p>' + esc(fmt(T('catchAsk'), { name: nm, stat: sx.label })) + '</p></div><div class="mg-two"><button type="button" class="hub-card-ok" data-q="y">' + esc(T('yes')) + '</button><button type="button" class="hub-card-ok" data-q="n">' + esc(T('no')) + '</button></div>');
      q.addEventListener('click', function (ev) {
        var a = ev.target.closest('[data-q]'); if (!a) return; q.remove();
        if (a.dataset.q !== 'y') return;
        var b2 = bag('catch'); b2.got = b2.got || {}; b2.stars = (b2.stars || 0) - cost; b2.got[id + '/' + kind] = (b2.got[id + '/' + kind] || 0) + 1; setBag('catch', b2);
        if (G() && G().addStat) G().addStat(kind, sx.id || id, 1);
        var ppl = catchPeople(), g2 = b2.got;
        if (ppl.every(function (p) { return p.st.every(function (x) { return (g2[p.c.id + '/' + x.kind] || 0) >= max; }); })) doneFlag(cfg);
        draw(); gotCard(L);
      });
    });
  }

  function start(kind, o) {
    o = o || {};
    if (!M()) return false;
    if (kind === 'run' && M().run) { run(o); return true; }
    if (kind === 'hide' && M().hide) { hide(o); return true; }
    if (kind === 'catch' && M().catch) { catcher(o); return true; }
    return false;
  }
    // 兌換小舖（地圖還沒選地點時的按鈕，hub.map.shopBtn）：這個型態的小遊戲有兌換的才有（目前是狗型態賽跑）
  function canShop(formId) { return forForm(formId) === 'run'; }
  function shop(formId, o) {
    if (!canShop(formId)) return false;
    var L = document.createElement('div'); L.className = 'hub mg-host mg-shop-host'; phone().appendChild(L);
    runEnd(L, { dist: 0, stars: 0 }, { shop: true, back: (o || {}).back });
    return true;
  }
  window.MINI = { on: function () { return !!M(); }, forForm: forForm, sheet: sheet, start: start, canShop: canShop, shop: shop };
})();
