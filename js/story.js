/* =========================================================
 * 劇情對話框（視覺小說）
 *   - 背景圖＋對話框（名字、逐字出現的文字），點一下下一句；右上角「紀錄」可以回看
 *   - 劇情寫在 data.js 的 scenes；主線劇情排在 data.js 的 story（第幾天、早上／放學）
 *   - 玩家名字：第一次開始遊戲時輸入；劇情、KakaoTalk、通話裡寫 {name} 會換成玩家的名字
 *
 * 一段劇情 = 一串步驟（scenes.劇情id = [ 步驟, 步驟, … ]），每個步驟可以加 if（條件不成立就跳過）：
 *   { text: "旁白" }                         沒寫 who = 旁白
 *   { who: "m1", text: "台詞" }               who = 成員 id（顯示 cast 的名字）、"me"（玩家的名字）或直接寫名字
 *   { bg: "images/xxx.jpg" }                 換背景；"phone" = 直接看到手機畫面；"phone-dim" = 看得到手機但變暗
 *   { text: "咚！", shake: true }            這句出現時畫面晃動
 *   { text: "頭好痛……", headache: true }     這句出現時畫面模糊（頭痛：想起原本的世界時）
 *   { wait: 1000 }                           停頓（毫秒）：對話框先收起來，時間到自動接下一句
 *   { choices: [ { text, effects, flag, goto, if }, … ] }   選項；goto = 跳到哪個 label（不寫 = 接著往下）
 *   { text: "…", sfx: "message" }          這句出現時播音效（data.js 的 game.sounds）
 *   { music: "anotherlife" } / { music: null }   劇情中換音樂（data.js 的 game.music）／換回原本的；{ music: "none" } = 先不放音樂
 *   { phone: { id, room, time, before, steps } }   回到手機主畫面收到訊息（只能點 KakaoTalk），聊完才往下
 *   { call: { room, from, forced, start, nodes } }   KakaoTalk 來電（格式同 kakao.incoming；forced = 一定要接），講完才往下
 *     keep: true = 講完不掛斷，通話畫面留在後面（配 { bg: "phone" }），之後 { endCall: true } 默認掛斷
 *   { bg: "black" }                           全黑
 *   { media: "images/cg/xx.jpg" 或 ".mp4" }   插入圖片／影片（CG）：蓋住整個畫面，對話框先收起來
 *     next: "auto" = 影片播完（圖片 3 秒後）自動接下一句；不寫 = 停在畫面上，點一下才繼續；sound: true = 播影片本身的聲音
 *   { puzzle: { type, q, answer, … }, fail: "標記" }   謎題（格式寫在 js/engine/kit.js 最上面）：解開才往下；
 *     限時謎題（limit 秒）時間到 → 跳到 fail 那個 label；沒寫 fail = 時間到再試一次；解開記錄旗標 puzzle_謎題id
 *     謎題下面有「放棄」（按兩下確認）：算失敗（旗標 puzzle_謎題id_fail、failEffects），有 fail 跳過去、沒有就接著往下；
 *     noGiveUp: true = 不能放棄
 *   { label: "名稱" }                         標記，給 goto 用
 *   { goto: "名稱" }                          跳過去（常和 if 一起用：條件成立才跳）
 *   { effects: { … } } / { flag: "旗標" }     套用效果、記錄旗標（不會顯示）
 *   { end: true }                            劇情在這裡結束
 *   { ending: "結局id" }                      劇情在這裡結束，進入結局（data.js 的 endings）
 * 播完記錄旗標 scene_劇情id
 * ========================================================= */
(function () {
  'use strict';
  function PT(k, d) { var t = (window.SITE_DATA || {}).phoneText || {}; return t[k] != null ? t[k] : d; }   // 手機共用的字（SORT 設定 → 遊戲裡所有的字）

  var PKEY = 'riiiize-player';
  function S() { return window.SOSHO; }
  function D() { return window.SITE_DATA || {}; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function T() {
    var t = (D().storyText || {}), d = {
      log: '紀錄', auto: '自動', skip: '快轉', close: '關閉', save: '存檔', saveTitle: '存檔', back: '返回劇情', slot: '存檔 {n}', empty: '空的',
      dayLabel: '第 {n} 天', saved: '已存檔', overwrite: '要覆蓋這個存檔嗎？', overwriteOk: '覆蓋', cancel: '取消',
      saveNote: '讀取這個存檔時，會從現在這句話繼續。', nameTitle: '你的名字是？', nameHint: '之後可以更改。', bdayTitle: '你的生日是？', bdayHint: '你的手機密碼，之後不可更改。\n生日那天會發生特別的事。', month: '月', dayUnit: '日', namePlaceholder: '輸入名字', nameOk: '確定',
      defaultName: '轉學生', logEmpty: '還沒有對話'
    };
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }

  /* ---- 玩家名字 ---- */
  function playerName() { return (load(PKEY, {}) || {}).name || ''; }
  // 成員對玩家的稱呼（設定裡可以改；沒設定 = 跟名字一樣）
  function playerNick() { var pl = load(PKEY, {}) || {}; return pl.nick || pl.name || ''; }
  // 是不是成員在說話：cast 的 id（m1）或 KakaoTalk 的成員 id（f1）、"them"、"member"
  function isMember(who) {
    if (!who || who === 'me') return false;
    if (who === 'member' || who === 'them') return true;
    if ((D().cast || []).some(function (c) { return c.id === who; })) return true;
    return /^f\d+$/.test(who);
  }
  /* 文字裡的名字：
   *   {name} = 成員說的話 → 成員對你的稱呼；其他（旁白、你自己說的話、名字欄）→ 你的名字
   *   {nick} = 一定是稱呼；{myname} = 一定是名字
   *   who = 誰在說（劇情的 who、聊天訊息的 from），不寫 = 當作不是成員 */
  function fill(s, who) {
    var n = playerName() || T().defaultName, k = playerNick() || n;
    s = String(s == null ? '' : s);
    if (s.indexOf('{') < 0) return s;
    return fillVars(s.replace(/\{name\}/g, isMember(who) ? k : n).replace(/\{nick\}/g, k).replace(/\{myname\}/g, n), n);
  }
  /* 文字變數：{玩家名字}、{自訂數值的名字或代碼}、{好感度:成員}、{覺醒值:成員}、{道具數}、{倒數}、{第幾天}
   *   認不得的 {…} 原樣留著 */
  function fillVars(s, n) {
    var D0 = window.SITE_DATA || {}, G = window.GAME;
    var who = function (x) { x = String(x || '').trim(); var c = (D0.cast || []).filter(function (m) { return m.id === x || m.name === x || m.short === x; })[0]; return c ? c.id : x; };
    return s.replace(/\{([^{}\n:]{1,20})(?::([^{}\n]{1,20}))?\}/g, function (m, a, b) {
      a = a.trim();
      if (a === '玩家名字' || a === '名字') return n;
      if (!G || !G.stat) return m;
      if (b != null && (a === '好感度' || a === 'aff')) return String(G.stat('aff', who(b)) || 0);
      if (b != null && (a === '覺醒值' || a === 'awake')) return String(G.stat('awake', who(b)) || 0);
      if (b != null) return m;
      if (a === '道具數') return String(window.PhoneKit && window.PhoneKit.items && window.PK_HOST ? window.PhoneKit.items.list(window.PK_HOST).length : 0);
      if (a === '倒數') { var t = window.RULES && window.RULES.timeLeft ? window.RULES.timeLeft() : null; return t == null ? '' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
      if (a === '第幾天') return String(G.day || '');
      var v = (D0.vars || []).filter(function (x) { return x && (x.id === a || x.name === a); })[0];
      return v ? String(G.stat('vars', v.id)) : m;
    });
  }
  /* 第一次玩：輸入名字。back（可不給）= 「上一步」按鈕要做的事；backLabel = 按鈕文字
   *   填過的名字會先帶入（從生日那頁按上一步回來時） */
  function backBtns(back, backLabel, ok, disabled) {
    return back
      ? '<div class="ob-btns"><button type="button" data-ob-back>' + esc(backLabel || '上一步') + '</button><button type="submit"' + (disabled ? ' disabled' : '') + '>' + esc(ok) + '</button></div>'
      : '<button type="submit"' + (disabled ? ' disabled' : '') + '>' + esc(ok) + '</button>';
  }
  function askName(done, back, backLabel) {
    var t = T(), w = document.createElement('div'), old = (load(PKEY, {}) || {}).name || '';
    w.className = 'vn-name';
    w.innerHTML = '<form autocomplete="off"><b>' + esc(t.nameTitle) + '</b><p>' + esc(t.nameHint) + '</p>' +
      '<input name="n" maxlength="12" placeholder="' + esc(t.namePlaceholder) + '" autocomplete="off" value="' + esc(old) + '">' +
      backBtns(back, backLabel, t.nameOk, !old) + '</form>';
    document.getElementById('phone').appendChild(w);
    var f = w.querySelector('form');
    f.n.focus();
    f.n.addEventListener('input', function () { f.querySelector('button[type=submit]').disabled = !f.n.value.trim(); });
    if (back) w.querySelector('[data-ob-back]').addEventListener('click', function () { w.remove(); back(); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = f.n.value.trim();
      if (!v) return;
      var pl = load(PKEY, {}) || {}; pl.name = v; store(PKEY, pl);
      w.remove();
      done && done();
    });
  }

  // 玩家生日（月、日）：生日那天會停下來播 scenes.birthday_me
  function askBirthday(done, back, backLabel) {
    var t = T(), old = /(\d+)-(\d+)/.exec((load(PKEY, {}) || {}).birthday || ''), w = document.createElement('div'), opts = function (n) { var o = ''; for (var i = 1; i <= n; i++) o += '<option value="' + i + '">' + i + '</option>'; return o; };
    w.className = 'vn-name';
    w.innerHTML = '<form autocomplete="off"><b>' + esc(t.bdayTitle) + '</b><p>' + esc(t.bdayHint).replace(/\n/g, '<br>') + '</p>' +
      '<div class="vn-bday"><select name="m">' + opts(12) + '</select><span>' + esc(t.month) + '</span>' +
      '<select name="d">' + opts(31) + '</select><span>' + esc(t.dayUnit) + '</span></div>' +
      backBtns(back, backLabel, t.nameOk) + '</form>';
    document.getElementById('phone').appendChild(w);
    var f = w.querySelector('form');
    if (back) w.querySelector('[data-ob-back]').addEventListener('click', function () { w.remove(); back(); });
    // 每個月的天數（2 月算 29 天）
    f.m.addEventListener('change', function () {
      var max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][f.m.value - 1], cur = +f.d.value;
      f.d.innerHTML = opts(max); f.d.value = Math.min(cur, max);
    });
    if (old) { f.m.value = +old[1]; f.m.dispatchEvent(new Event('change')); f.d.value = +old[2]; }   // 從照片那頁回來：帶入填過的生日
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var pl = load(PKEY, {}) || {};
      pl.birthday = ('0' + f.m.value).slice(-2) + '-' + ('0' + f.d.value).slice(-2);
      store(PKEY, pl);
      w.remove();
      done && done();
    });
  }

  /* ---- 播放一段劇情 ---- */
  var cur = null;   // { id, steps, i, el, log, typing, full, timer, done }
  function nameOf(who) {
    if (!who) return '';
    if (who === 'me') return playerName() || T().defaultName;
    var c = (D().cast || []).filter(function (x) { return x.id === who; })[0];
    return c ? (c.short || c.name) : fill(who);   // 劇情裡只顯示名字（cast 的 short）；直接寫名字的可以用 {name}
  }
  function ok(c) { return !c || !window.GAME || window.GAME.check(c); }

  // resume = 讀取劇情中的存檔時，從存檔的那一句繼續：{ at, bg, log, steps }
  // bg = 這段劇情的預設背景（例如日程的背景）；沒給就用 data.js 的 storyBg；劇情裡寫 { bg } 會換掉
  // 看過的劇情（給「劇情回想」用）：記在 riiiizeReplay，重新開始、時間循環都不會清掉
  var REPLAY_KEY = 'riiiizeReplay';   // 不能叫 RKEY：下面「劇情中存檔」也有一個 RKEY，會蓋掉這個
  /* part：借別段劇情的一部分來播（不用複製台詞）
   *   { "part": ["fest", "confess_m2", "after_m2"], "if": 條件, "at": { "yes_m2": [步驟…] }, "noFlags": true }
   *   = 播 fest 從標記 confess_m2 到 after_m2 之前；if 不成立就跳過；at = 經過那個標記後多做的步驟；noFlags = 不記原本的旗標
   *   標記會改名（同一段借兩次也不會撞名），劇情回想照原本那段劇情的標記記 */
  var partNo = 0;
  function expandParts(steps) {
    var out = [];
    steps.forEach(function (st) {
      if (!st || !st.part) { out.push(st); return; }
      var pt = [].concat(st.part), src = pt[0], all = (D().scenes || {})[src] || [], n = ++partNo, pre = 'p' + n + ':';
      var lb = function (nm, d) { if (nm == null) return d; for (var k = 0; k < all.length; k++) if (all[k].label === nm) return k; return d; };
      var seg = all.slice(lb(pt[1], 0), lb(pt[2], all.length)), names = {};
      seg.forEach(function (x) { if (x && x.label != null) names[x.label] = 1; });
      if (pt[2] != null) names[pt[2]] = 1;
      var rn = function (g) { return g != null && names[g] ? pre + g : g; };
      var skip = pre + '__skip';
      if (st['if'] != null) out.push({ 'if': { not: st['if'] }, goto: skip });
      seg.forEach(function (x) {
        var y = JSON.parse(JSON.stringify(x));
        if (y.label != null) { y._lbl = y.label; y._src = src; y.label = pre + y.label; }
        if (y.goto) y.goto = rn(y.goto);
        if (y.choices) y.choices.forEach(function (c) { if (c.goto) c.goto = rn(c.goto); if (st.noFlags) delete c.flag; });
        if (st.noFlags) delete y.flag;
        if (y.ending) return;
        out.push(y);
        if (x.label != null && st.at && st.at[x.label]) [].concat(st.at[x.label]).forEach(function (a) { out.push(a); });
      });
      if (pt[2] != null) out.push({ label: pre + pt[2], _lbl: pt[2], _src: src });
      out.push({ label: skip });
    });
    return out;
  }
  function remembered() { try { return JSON.parse(localStorage.getItem(REPLAY_KEY)) || {}; } catch (e) { return {}; } }
  function rememberAt(k) { var r = remembered(); r[k] = Date.now(); try { localStorage.setItem(REPLAY_KEY, JSON.stringify(r)); } catch (e) {} }   // 標記：記最後一次經過的時間（回想時可以挑最近看過的版本）
  function remember(id) { var r = remembered(); if (r[id]) return; r[id] = 1; try { localStorage.setItem(REPLAY_KEY, JSON.stringify(r)); } catch (e) {} }
  // 兩段劇情之間至少隔 storyGap 毫秒（data.js，預設 2000）：上一段結束到下一段開始
  var lastEnd = 0, waitingPlay = false;
  // opts.hold = 結束後對話框先留在畫面上（只有一句話的日子）；下一段用 opts.reuse 播 → 直接換字，不轉場
  var held = null;
  function dropHeld(fast) {
    var h = held; held = null;
    if (!h) return;
    if (fast) { h.remove(); return; }
    h.classList.remove('show'); setTimeout(function () { h.remove(); }, 400);
    if (S()) S().setDarkStatus(false);
  }
  // opts.replay = 回想：不套用效果、不記旗標、不能存檔、遇到結局就停（設定 → 劇情回想、結局圖鑑）
  function play(id, done, resume, bg, opts) {
    var steps = (resume && resume.steps) || (opts && opts.steps) || (D().scenes || {})[id];
    if (!(resume && resume.steps) && steps && steps.some(function (st) { return st && st.part; })) steps = expandParts(steps);   // opts.steps = 回想一段（replayPart）
    var replay = !!(opts && opts.replay);
    if (!steps || !steps.length || cur) { done && done(); return; }
    // 沒有對話框劇情的遊戲（game.features.story: false）：所有劇情直接跳過
    if (window.GAME && window.GAME.feature && !window.GAME.feature('story')) { if (done) setTimeout(done, 0); return; }
    var reuse = !!(held && opts && opts.reuse);
    if (held && !reuse) dropHeld();
    var gap = (D().storyGap != null ? D().storyGap : 2000) - (Date.now() - lastEnd);
    // opts.noGap = 不等兩段劇情之間的間隔（例如自由探索的提醒要馬上跳出來）
    if (gap > 0 && !resume && !replay && !reuse && !(opts && opts.noGap)) { waitingPlay = true; setTimeout(function () { waitingPlay = false; play(id, done, resume, bg, opts); }, gap); return; }
    var t = T(), el = document.createElement('div');
    el.className = 'vn' + (opts && opts.overLock ? ' over-lock' : '');   // overLock = 蓋在鎖定畫面上（自由探索的提醒）
    el.innerHTML =
      '<div class="vn-bg" id="vn-bg"></div><div class="vn-black"></div>' +
      // 右上角：紀錄、存檔（結局進行中不能存檔）
      // 自動：一句講完自己接下一句；快轉：看過的台詞直接跳過（遇到沒看過的、或要選擇時停下）
      '<div class="vn-tools"><button type="button" data-vn-auto' + (mode === 'auto' ? ' class="on"' : '') + '>' + esc(t.auto) + '</button>' +
        '<button type="button" data-vn-skip' + (mode === 'skip' ? ' class="on"' : '') + '>' + esc(t.skip) + '</button>' +
        '<button type="button" data-vn-log>' + esc(t.log) + '</button>' +
        ((window.ENDING && window.ENDING.running()) || replay ? '' : '<button type="button" data-vn-save>' + esc(t.save) + '</button>') + '</div>' +
      '<div class="vn-choices" id="vn-choices"></div>' +
      '<div class="vn-box" id="vn-box"><img class="vn-face" id="vn-face" alt="" hidden><div class="vn-who" id="vn-who"></div><div class="vn-text" id="vn-text"></div><i class="vn-next"></i></div>';
    if (reuse) el.classList.add('instant', 'show');   // 接在留著的對話框上：一下子換過去（看起來只是換字）
    document.getElementById('phone').appendChild(el);
    if (reuse) { dropHeld(true); setTimeout(function () { el.classList.remove('instant'); }, 50); }
    else { void el.offsetWidth; el.classList.add('show'); }
    if (S()) S().setDarkStatus(true);
    cur = { id: id, steps: steps, i: 0, el: el, log: [], done: done, replay: replay, hold: !!(opts && opts.hold) };
    // title.preloadFirst（讀取條只載一開始用到的）：劇情一開始就先載這段裡的圖，換背景、CG 時不會慢一下才出現
    if ((D().title || {}).preloadFirst) steps.forEach(function (st) { [st && st.bg, st && st.image].forEach(function (u) { if (typeof u === 'string' && /\.(png|jpe?g|gif|webp)(\s|\?|$)/i.test(u)) { var im = new Image(); im.src = u.split(/\s/)[0]; } }); });
    setBg(bg || D().storyBg || '');   // 預設背景：日程的背景 → data.js 的 storyBg；劇情裡寫 { bg } 會換掉
    if (resume) {
      cur.i = resume.at || 0; cur.log = resume.log || []; cur.resuming = true;
      if (resume.bg) setBg(resume.bg);
    }
    step();
  }

  function findLabel(name) {
    for (var k = 0; k < cur.steps.length; k++) if (cur.steps[k].label === name) return k;
    return -1;
  }
  /* ---- 自動、快轉 ----
   * 看過的台詞記在 riiiizeSeen（劇情 id＋那句話；「重新開始」、時間循環都不會清掉，所以第二輪看過的可以快轉） */
  var mode = null, SEEN_KEY = 'riiiizeSeen', seen = load(SEEN_KEY, {}) || {}, seenDirty = false;
  function seenKey(text) { return cur.id + '|' + text; }
  function markSeen(k) { if (!seen[k]) { seen[k] = 1; seenDirty = true; } }
  setInterval(function () { if (seenDirty) { seenDirty = false; store(SEEN_KEY, seen); } }, 2000);
  window.addEventListener('pagehide', function () { if (seenDirty) store(SEEN_KEY, seen); });
  function setMode(m) {
    mode = m;
    if (!cur) return;
    var a = cur.el.querySelector('[data-vn-auto]'), k = cur.el.querySelector('[data-vn-skip]');
    if (a) a.classList.toggle('on', mode === 'auto');
    if (k) k.classList.toggle('on', mode === 'skip');
    clearTimeout(cur.autoTimer);
    if (mode && !cur.choices && !cur.waiting) {
      if (cur.typing) { if (mode === 'skip' && cur.seen) finishTyping(); }
      else afterLine();
    }
  }
  // 一句顯示完之後：自動 → 等一下接下一句；快轉 → 馬上接下一句
  function afterLine() {
    if (!cur || cur.choices || cur.waiting) return;
    clearTimeout(cur.autoTimer);
    if (mode === 'skip') cur.autoTimer = setTimeout(step, 70);
    else if (mode === 'auto') cur.autoTimer = setTimeout(step, 1100 + Array.from(cur.full || '').length * 45);
  }

  function step() {
    if (!cur) return;
    clearTimeout(cur.autoTimer);
    while (cur.i < cur.steps.length) {
      var s = cur.steps[cur.i++], resumed = cur.resuming;
      cur.resuming = false;   // 從存檔繼續的那一句：效果、旗標存檔時已經套用過，不重複
      if (!resumed && !ok(s.if)) continue;
      if (s.wishIs && s.wishIs !== cur.wishKind) continue;   // 許願之後：wishIs: "aff" / "pair" = 只在選了那種願望時播
      if (s.end) break;
      if (s.ending) { if (!cur.replay) { cur.ending = s.ending; cur.endingAfter = s.after || null; } break; }   // after: "hub" = 結局卡看完回主畫面（不回標題）   // 進入結局（js/ending.js）；回想時只停下來
      if (s.label != null && s.text == null) { if (!cur.replay && !resumed) rememberAt((s._src || cur.id) + '#' + (s._lbl || s.label)); continue; }   // 經過的標記也記起來（劇情回想可以只列一段：hub.replayList）
      // 劇情中換音樂：{ music: "anotherlife" }（data.js 的 game.music 裡的名字）；{ music: null } = 換回原本的背景音樂（劇情結束也會自動換回）
      if ('music' in s) { cur.music = s.music; if (s.text == null && !s.choices && !s.bg && !s.wait) continue; }
      // 劇情中畫面中間淡入一張圖（{ figure: "圖", figureGlow: true = 用主畫面型態圖的描邊效果 }；{ figure: null } = 淡出）
      if (s.cg) markCG(s.cg);   // cg: "cg1" = 看到這裡就把 data.js 的 cg 裡那張解鎖進 CG 圖鑑
      if ('figure' in s) { setFigure(s.figure, s.figureGlow); if (s.text == null && !s.choices && !s.wait && !s.pickForm) continue; }
      // 劇情中跳出型態轉換（主畫面 js/hub.js）：{ pickForm: { only: ["angel"] } }，選完接下一句
      if (s.pickForm && window.HUB && window.HUB.pickForm && !cur.replay) {
        var mp = cur, pb = cur.el.querySelector('#vn-box');
        if (mode) setMode(null);
        cur.waiting = true; if (pb) pb.classList.add('hide');
        window.HUB.pickForm(s.pickForm === true ? {} : s.pickForm, function () { if (cur !== mp) return; cur.waiting = false; if (pb) pb.classList.remove('hide'); step(); });
        return;
      }
      // 劇情中跳出地圖（主畫面的地圖方塊）：{ pickPlace: { only: ["p7"] } }，按「過去看看」接下一句
      if (s.pickPlace && window.HUB && window.HUB.pickPlace && !cur.replay) {
        var mq = cur, qb = cur.el.querySelector('#vn-box');
        if (mode) setMode(null);
        cur.waiting = true; if (qb) qb.classList.add('hide');
        window.HUB.pickPlace(s.pickPlace === true ? {} : s.pickPlace, function () { if (cur !== mq) return; cur.waiting = false; if (qb) qb.classList.remove('hide'); step(); });
        return;
      }
      if (s.tools != null) cur.el.classList.toggle('vn-notools', !s.tools);   // tools: false = 先藏起右上角的按鈕（自動、快轉…）；tools: true = 再出現
      if (s.bg != null) {
        // 劇情中途換場景：先漸黑（對話框收起來）→ 換背景 → 再漸亮，接著出現下一句（約 1 秒）
        if (cur.said && (s.bg !== cur.bg || s.cut) && cur.cutAt !== cur.i - 1) { cut(s.bg, cur.i - 1); return; }   // cut: true = 同一張背景也轉場（例：一個接一個告白）   // 劇情開頭（還沒有台詞）的背景直接換，不轉場
        setBg(s.bg);
      }
      if (!resumed && !cur.replay && s.effects && window.GAME) window.GAME.apply(s.effects);
      if (!resumed && !cur.replay && s.flag && S()) [].concat(s.flag).forEach(function (f) { S().setFlag(f); });
      if (s.goto && s.text == null && !s.choices) { var k = findLabel(s.goto); if (k >= 0) cur.i = k; continue; }
      if (s.wait && s.text == null) { pause(s.wait); return; }
      if (s.hold && s.text == null) { hold(s.hold); return; }
      cur.at = cur.i - 1;   // 現在畫面上這一步（存檔用）
      track();
      if (s.sfx && !resumed && window.SOSHO_BGM) window.SOSHO_BGM.sfx(s.sfx);   // 音效（data.js 的 game.sounds，例如 "message"）
      // 手機：回到主畫面、收到 KakaoTalk 訊息（只能點 KakaoTalk）→ 點進去聊完才接著往下
      if (s.phone && window.SOSHO_KAKAO && !cur.replay) { phoneScene(s.phone); return; }
      // 拿手機查：劇情停下來、玩家自由用手機（可以只開放某些 App、換成成員的手機），按「回到劇情」接著往下
      if (s.lookup && S() && !cur.replay) { lookupScene(s.lookup); return; }
      // 電話：KakaoTalk 來電（js/apps/kakaocall.js），講完才接著往下
      if (s.call && window.SOSHO_KAKAO_CALL && !cur.replay) {
        var mc = cur; cur.waiting = true; cur.el.classList.add('vn-hold');
        window.SOSHO_KAKAO_CALL.story(s.call, function () {
          if (cur !== mc) return;
          cur.waiting = false; cur.el.classList.remove('vn-hold');
          step();
        });
        return;
      }
      if (s.endCall) { if (window.SOSHO_KAKAO_CALL && window.SOSHO_KAKAO_CALL.drop) window.SOSHO_KAKAO_CALL.drop(); continue; }
      if (s.intro) { if (introVideo(s.intro)) return; continue; }
      if (s.media) { if (showMedia(s)) return; continue; }
      if (s.puzzle && !cur.replay) { if (showPuzzle(s)) return; continue; }
      if (s.card) { if (showCard(s.card)) return; continue; }
      // 劇情中問玩家名字（{ askName: true }）：對話框收起來，跳出取名方塊，取完接下一句
      if (s.askName && !cur.replay) {
        var mn = cur, nb = cur.el.querySelector('#vn-box');
        if (mode) setMode(null);
        cur.waiting = true; if (nb) nb.classList.add('hide'); cur.el.classList.add('vn-asking'); document.getElementById('phone').classList.add('hub-preon');
        askName(function () { if (cur !== mn) return; cur.waiting = false; cur.el.classList.remove('vn-asking'); document.getElementById('phone').classList.remove('hub-preon'); if (nb) nb.classList.remove('hide'); step(); });
        return;
      }
      // 玩家生日許願：選單蓋在劇情上，選完接著往下；{wish} = 許願的對象（例如「元彬」「將太郎和恩奭」）
      if (s.wish && window.PLAN && window.PLAN.wish) {
        var mine = cur; cur.waiting = true; cur.el.classList.add('vn-hold');
        window.PLAN.wish(s.wish, function (r) {
          if (cur !== mine) return;
          cur.wishText = r.ids.map(function (id) { return nameOf(id); }).join(T().wishAnd || '和');
          cur.wishKind = r.kind;
          cur.waiting = false; cur.el.classList.remove('vn-hold');
          step();
        }, cur.replay);
        return;
      }
      if (s.choices) { showChoices(s.choices, s.title); return; }
      if (s.shake) shake();
      if (s.headache) headache();
      cur.center = !!s.center;   // center: true = 這句不用對話框，文字放在畫面正中間（例如黑屏的獨白）
      if (s.text != null) { say(s.who, s.text, resumed); return; }
    }
    finish();
  }
  /* 成員出場介紹動畫（data.js 的 introVideo、introVideos）：對話框收起來，影片蓋在畫面上；
   *   播到 captionAt 時介紹台詞淡入粉紅框；播完停在最後一格，玩家點一下畫面，影片和台詞一起淡出，接下一句。播放中點畫面沒反應 */
  function introVideo(id) {
    var v = (D().introVideos || {})[id], cfg = D().introVideo || {}, b = cfg.box || {};
    if (!v || !v.video || mode === 'skip') return false;   // 沒有影片、快轉中：跳過
    markCG('intro_' + id);   // CG 圖鑑：看過這段出場動畫
    var mine = cur, box = cur.el.querySelector('#vn-box'), done = false;
    cur.waiting = true; box.classList.add('hide');
    var w = document.createElement('div');
    w.className = 'vn-intro';
    w.innerHTML = '<div class="vn-intro-frame"><video playsinline webkit-playsinline preload="auto"></video>' +
      '<div class="vn-intro-cap" style="left:' + (b.left || 0) + '%;top:' + (b.top || 0) + '%;width:' + (b.width || 100) + '%;height:' + (b.height || 20) + '%">' +
      esc(fill(v.caption || '')).replace(/\n/g, '<br>') + '</div><i class="vn-intro-tap"></i></div>';
    cur.el.appendChild(w);
    var vid = w.querySelector('video'), cap = w.querySelector('.vn-intro-cap'), at = cfg.captionAt != null ? cfg.captionAt : 3000;
    vid.src = v.video;
    vid.muted = true;   // 影片本身不出聲：改放 data.js 的 game.music.intro（js/bgm.js）
    void w.offsetWidth; w.classList.add('show');
    function end() {
      if (done) return; done = true;
      w.classList.remove('show');   // 影片和台詞一起淡出
      setTimeout(function () {
        w.remove();
        if (cur !== mine) return;
        cur.waiting = false; box.classList.remove('hide');
        step();
      }, 400);
    }
    vid.addEventListener('timeupdate', function () { if (vid.currentTime * 1000 >= at) cap.classList.add('on'); });
    // 播完：停在最後一格（台詞也留著），玩家點一下畫面才回到劇情
    var over = false;
    vid.addEventListener('ended', function () { over = true; cap.classList.add('on'); w.classList.add('over'); });
    w.addEventListener('click', function (e) { e.stopPropagation(); if (over) end(); });
    vid.addEventListener('error', end);
    var p = vid.play();
    // 靜音影片可以自動播；還是不行就跳過
    if (p && p.catch) p.catch(end);
    setTimeout(function () { if (!done && vid.currentTime === 0) end(); }, 15000);   // 影片載不出來：不要卡住
    return true;
  }
  /* 插入圖片／影片（{ media }）：對話框收起來，圖片或影片蓋住整個畫面
   *   影片：播完停在最後一格；圖片：馬上可以點。點一下（或 next: "auto" 自動）淡出，接下一句。快轉中直接跳過 */
  function showMedia(s) {
    if (mode === 'skip') return false;
    var src = s.media, isV = /\.(mp4|mov|webm|m4v)$/i.test(src), auto = s.next === 'auto';
    markCG('media:' + src);
    var mine = cur, box = cur.el.querySelector('#vn-box'), done = false, ready = !isV;
    cur.waiting = true; if (box) box.classList.add('hide');
    var w = document.createElement('div');
    w.className = 'vn-media';
    w.innerHTML = isV ? '<video playsinline webkit-playsinline preload="auto"></video><i class="vn-intro-tap"></i>' : '<img alt=""><i class="vn-intro-tap"></i>';
    cur.el.appendChild(w);
    var m = w.firstChild;
    function end() {
      if (done) return; done = true;
      w.classList.remove('show');
      setTimeout(function () {
        w.remove();
        if (cur !== mine) return;
        cur.waiting = false; if (box) box.classList.remove('hide');
        step();
      }, 400);
    }
    function over() { ready = true; w.classList.add('over'); if (auto) setTimeout(end, isV ? 200 : 0); }
    w.addEventListener('click', function (e) { e.stopPropagation(); if (ready) end(); });
    if (isV) {
      m.muted = !s.sound;
      m.addEventListener('ended', over);
      m.addEventListener('error', end);
      m.src = src;
      var pl = m.play(); if (pl && pl.catch) pl.catch(function () { m.muted = true; var p2 = m.play(); if (p2 && p2.catch) p2.catch(end); });
      setTimeout(function () { if (!done && m.currentTime === 0) end(); }, 15000);   // 載不出來：不要卡住
    } else {
      m.onerror = end;
      m.src = src;
      if (auto) setTimeout(function () { if (!done) end(); }, 3000); else w.classList.add('over');
    }
    void w.offsetWidth; w.classList.add('show');
    return true;
  }
  /* 方塊（{ card: { title, lines: [...], photo, photoLabel } }）：對話框收起來，畫面中間跳出一個方塊（跟主畫面任務方塊同一種樣子）
   *   photo = 方塊裡加一行可以點的字（photoLabel，沒寫 = 「照片」），點了跳出那張圖；點其他任何地方 → 圖和方塊一起消失，接下一句 */
  function showCard(c) {
    if (mode === 'skip') setMode(null);
    var mine = cur, box = cur.el.querySelector('#vn-box'), done = false, ready = false, viewed = false;
    cur.waiting = true; if (box) box.classList.add('hide');
    SFX('card');
    var w = document.createElement('div');
    w.className = 'vn-card';
    w.innerHTML = '<div class="vn-card-box">' + (c.title ? '<h3>' + esc(fill(c.title)) + '</h3>' : '') +
      '<div class="vn-card-lines">' + [].concat(c.lines || []).map(function (l) { return '<p>' + esc(fill(l)) + '</p>'; }).join('') +
      (c.photo ? '<p><button type="button" class="vn-card-link">' + esc(fill(c.photoLabel || '照片')) + '</button></p>' : '') + '</div></div>' +
      (c.photo ? '<div class="vn-card-photo" hidden><div class="vn-card-box vn-card-pic"><img alt=""></div></div>' : '');
    cur.el.appendChild(w);
    if (c.photo) markCG('media:' + c.photo);
    function end() {
      if (done) return; done = true;
      w.classList.remove('show');
      setTimeout(function () {
        w.remove();
        if (cur !== mine) return;
        cur.waiting = false; if (box) box.classList.remove('hide');
        step();
      }, 300);
    }
    w.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!ready) return;
      if (e.target.closest('.vn-card-link')) {
        var ph = w.querySelector('.vn-card-photo');
        ph.querySelector('img').src = c.photo; ph.hidden = false; viewed = true; return;
      }
      if (c.mustPhoto && c.photo && !viewed) {   // mustPhoto: true = 一定要先點開照片才能繼續（點別處時照片連結會晃一下提示）
        var lk = w.querySelector('.vn-card-link'); if (lk) { lk.classList.remove('nudge'); void lk.offsetWidth; lk.classList.add('nudge'); }
        return;
      }
      end();
    });
    setTimeout(function () { ready = true; }, 450);   // 剛跳出來不要被連點關掉
    void w.offsetWidth; w.classList.add('show');
    return true;
  }
  /* 謎題（{ puzzle: { … }, fail: "標記" }）：對話框收起來，謎題蓋在畫面上（手機引擎 js/engine/kit.js 的謎題元件）
   *   解開才往下；限時謎題時間到 → 跳到 fail 那個 label（沒寫 fail = 時間到可以再試一次）；解過的謎題直接跳過 */
  function showPuzzle(s) {
    var PK = window.PhoneKit, H = window.PK_HOST;
    if (!PK || !PK.puzzle || !H || PK.puzzle.solved(H, s.puzzle)) return false;
    var mine = cur, box = cur.el.querySelector('#vn-box');
    cur.waiting = true; cur.el.classList.add('vn-hold'); if (box) box.classList.add('hide');
    PK.puzzle.open(H, s.puzzle, { cancel: false, root: cur.el, failGo: !!s.fail, giveUp: !s.noGiveUp }).then(function (ok) {
      if (cur !== mine) return;
      cur.waiting = false; cur.el.classList.remove('vn-hold'); if (box) box.classList.remove('hide');
      if (!ok && s.fail) { var k = findLabel(s.fail); if (k >= 0) cur.i = k; }
      step();
    });
    return true;
  }
  /* CG 圖鑑（設定 → CG 圖鑑）：看過的 CG 記在 riiiizeCG，「重新開始」、時間循環都不會清掉 */
  var CG_KEY = 'riiiizeCG';
  function markCG(k) { var c = load(CG_KEY, {}) || {}; if (!c[k]) { c[k] = 1; store(CG_KEY, c); } }
  // 畫面晃動
  function shake() {
    var el = cur.el;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    setTimeout(function () { el.classList.remove('shake'); }, 600);
  }
  // 頭痛：背景（或後面的手機畫面）一陣一陣地模糊，再慢慢恢復
  function headache() {
    var el = cur.el, b = el.querySelector('.vn-ache');
    if (!b) { b = document.createElement('div'); b.className = 'vn-ache'; el.insertBefore(b, el.querySelector('.vn-choices')); }
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    setTimeout(function () { b.classList.remove('on'); }, 2600);
  }
  // 停頓：對話框收起來，這段時間點畫面沒反應
  function pause(ms) {
    var box = cur.el.querySelector('#vn-box'), mine = cur;
    cur.waiting = true; box.classList.add('hide');
    if (mode === 'skip') ms = 60;   // 快轉：停頓也縮短
    setTimeout(function () {
      if (cur !== mine) return;
      cur.waiting = false; box.classList.remove('hide');
      step();
    }, ms);
  }
  // 停在手機畫面：整個劇情畫面（對話框、按鈕、變暗）先消失，這段時間點什麼都沒反應，時間到再出現
  function hold(ms) {
    var mine = cur;
    cur.waiting = true; cur.el.classList.add('vn-hold');
    if (S()) S().setDarkStatus(false);
    if (mode === 'skip') ms = 60;
    setTimeout(function () {
      if (cur !== mine) return;
      cur.waiting = false; cur.el.classList.remove('vn-hold');
      if (S()) S().setDarkStatus(true);
      step();
    }, ms);
  }
  // 背景：寫圖片路徑；"phone" = 不放背景，直接看到後面的手機畫面；"phone-dim" = 手機畫面變暗
  /* ---- 劇情裡的手機畫面：{ phone: { id, room, time, before: [訊息], steps: [每日聊天的格式] } } ----
   *   劇情先收起來 → 主畫面（時間 = time）、收到 before 的訊息（通知聲＋紅點）；只能點 KakaoTalk
   *   點了 → 打開 room 的聊天室，照 steps 聊（選項可以寫 flag，之後的劇情用 if 分支）→ 聊完回到劇情 */
  function phoneScene(o) {
    var mine = cur, ph = document.getElementById('phone'), K = window.SOSHO_KAKAO;
    cur.waiting = true; cur.el.classList.add('vn-away');
    ph.classList.add('phone-scene', 'only-kakao'); ph.classList.remove('story-full');
    if (S() && S().setDarkStatus) S().setDarkStatus(false);
    // 手機上的時間：寫的時間已經過了（例如開學週聊完天已經 22:00）→ 改成現在的兩分鐘後，訊息時間也跟著改
    var before = (o.before || []).map(function (m) { var c = {}; Object.keys(m).forEach(function (k) { c[k] = m[k]; }); return c; });
    if (o.time && window.GAME && window.GAME.setClock) {
      var tm = /(\d+):(\d+)/.exec(o.time), want = tm ? +tm[1] * 60 + +tm[2] : 0, now = window.GAME.clock ? window.GAME.clock() : null;
      var nowMin = now ? now.getHours() * 60 + now.getMinutes() : 0;
      if (now && nowMin > want && window.GAME.phase === 'night') {
        want = Math.min(nowMin + 2, 23 * 60 + 58);
        var h = Math.floor(want / 60), mi = ('0' + want % 60).slice(-2);
        before.forEach(function (m) { m.time = (h < 12 ? PT('am', '上午') : PT('pm', '下午')) + ' ' + (h % 12 || 12) + ':' + mi; });
      }
      window.GAME.setClock(Math.floor(want / 60) + ':' + ('0' + want % 60).slice(-2));
    }
    if (location.hash !== '#/home') location.hash = '#/home';
    setTimeout(function () {
      K.inject(o.room, before);
      if (S() && S().paintDots) S().paintDots();   // KakaoTalk 圖示的紅點馬上出現
      if (S() && S().buzzMessage) S().buzzMessage();   // 通知聲＋震動
    }, o.delay != null ? o.delay : 1200);
    function onHash() {
      if (location.hash.indexOf('#/kakao') !== 0) return;
      window.removeEventListener('hashchange', onHash);
      ph.classList.remove('only-kakao');
      K.dayChat({ id: o.id || ('phone_' + mine.id), room: o.room, steps: o.steps || [] }, function () {
        setTimeout(function () {
          ph.classList.remove('phone-scene');
          if (location.hash !== '#/home') location.hash = '#/home';
          if (cur !== mine) return;
          cur.el.classList.remove('vn-away'); cur.waiting = false;
          setBg(cur.bg);   // 回到劇情原本的背景（狀態列、全螢幕）
          step();
        }, o.endWait != null ? o.endWait : 1500);
      }, true);
    }
    window.addEventListener('hashchange', onHash);
  }
  /* ---- 拿手機查：{ lookup: { hint: "上方提示", apps: ["ig", "photos"]（只開這些；不寫 = 全部）, owner: "m1"（成員的手機；不寫 = 自己的）,
       open: "#/ig"（一開始打開哪裡，選填）, until: 條件（成立了才能回到劇情；不寫 = 隨時可以回）, button: "回到劇情" } } ---- */
  var lookingUp = false;   // 劇情「拿手機查」中：玩家自由用手機（通知、來電照常跳出來）
  function lookupScene(o) {
    var mine = cur, ph = document.getElementById('phone'), t = T();
    cur.waiting = true; cur.el.classList.add('vn-away');
    ph.classList.add('phone-scene', 'phone-lookup'); ph.classList.remove('story-full');
    if (S().setDarkStatus) S().setDarkStatus(false);
    if (S().phoneMode) S().phoneMode({ apps: o.apps, owner: o.owner });
    location.hash = o.open || '#/home';
    var bar = document.createElement('div');
    bar.className = 'lk-bar';
    bar.innerHTML = (o.hint ? '<div class="lk-hint">' + S().esc(fill(o.hint)) + '</div>' : '') +
      '<button type="button" class="lk-back">' + S().esc(o.button || t.lookupBack || '回到劇情') + '</button>';
    ph.appendChild(bar);
    var btn = bar.querySelector('.lk-back');
    memberLock(o.owner, ph, bar);
    // 查的時候發生的事（events: [{ after: 秒, do: { kakao, sms, call, notify, buzz… } }]）：時間從拿到手機（解開密碼）開始算
    lookingUp = true;
    var evTimers = (o.events || []).map(function (ev) {
      return setTimeout(function fire() {
        if (cur !== mine || !lookingUp) return;
        if (ph.querySelector('.member-lock')) { evTimers.push(setTimeout(fire, 1000)); return; }   // 還沒解開密碼：解開後才算
        var fx = Object.assign({}, ev['do'] || {}), c = fx.call; delete fx.call;
        if (window.GAME && window.GAME.apply) window.GAME.apply(fx);
        if (c && window.SOSHO_KAKAO_CALL) window.SOSHO_KAKAO_CALL.ring(c);
      }, Math.max(0, +ev.after || 0) * 1000);
    });
    function can() { return ok(o.until); }
    function paint() { btn.classList.toggle('off', !can()); }
    paint();
    var tick = setInterval(paint, 800);
    btn.onclick = function () {
      if (window.SOSHO_KAKAO_CALL && window.SOSHO_KAKAO_CALL.busy()) { if (S().toast) S().toast(t.lookupInCall || '先講完電話'); return; }
      if (!can()) { if (S().toast) S().toast(o.notYet || t.lookupNotYet || '還沒找到要找的東西'); return; }
      clearInterval(tick); bar.remove(); lookingUp = false; evTimers.forEach(clearTimeout);
      var ml = ph.querySelector('.member-lock'); if (ml) ml.remove();
      if (S().phoneMode) S().phoneMode(null);
      ph.classList.remove('phone-scene', 'phone-lookup');
      if (location.hash !== '#/home') location.hash = '#/home';
      if (cur !== mine) return;
      cur.el.classList.remove('vn-away'); cur.waiting = false;
      setBg(cur.bg);
      step();
    };
  }
  /* ---- 成員的手機上鎖：SORT「成員的手機」寫了 lock {code, hint, hintAfter, clue} 而且還沒解開（旗標 unlock_成員）
   *   → 先出現 iPhone 的輸入密碼畫面；輸錯 hintAfter 次（預設 3）之後跳出提示；輸對 → 旗標 unlock_成員（＋線索） */
  function memberLock(owner, ph, bar) {
    var P = (D().phones || {})[owner], L = P && P.lock, code = L && String(L.code || '').replace(/\D/g, '');
    if (!code || (S().hasFlag && S().hasFlag('unlock_' + owner))) return;
    var t = T(), esc = S().esc, typed = '', wrongs = 0;
    var keys = [['1', ''], ['2', 'A B C'], ['3', 'D E F'], ['4', 'G H I'], ['5', 'J K L'], ['6', 'M N O'],
      ['7', 'P Q R S'], ['8', 'T U V'], ['9', 'W X Y Z'], ['', ''], ['0', ''], ['del', '']];
    var lk = document.createElement('div');
    lk.className = 'lock pin member-lock';
    lk.style.backgroundImage = 'url("' + (P.wallpaper || '') + '")';
    lk.innerHTML = '<div class="lock-shade"></div><div class="lock-inner">' +
      '<svg class="lock-ico" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/></svg>' +
      '<div class="lock-title">' + esc(L.title || t.memberLockTitle || '輸入密碼') + '</div>' +
      '<div class="lock-dots">' + code.split('').map(function () { return '<i></i>'; }).join('') + '</div>' +
      '<div class="lock-keys">' + keys.map(function (k) {
        if (k[0] === '') return '<span></span>';
        if (k[0] === 'del') return '<button type="button" class="lock-del" data-ml-del></button>';
        return '<button type="button" class="lock-key" data-ml="' + k[0] + '"><b>' + k[0] + '</b>' + (k[1] ? '<small>' + k[1] + '</small>' : '') + '</button>';
      }).join('') + '</div><div class="ml-hint"></div></div>';
    ph.insertBefore(lk, bar);
    function paint() {
      lk.querySelectorAll('.lock-dots i').forEach(function (d, i) { d.classList.toggle('on', i < typed.length); });
      lk.querySelector('[data-ml-del]').textContent = typed ? (t.deleteLabel || '刪除') : '';
    }
    paint();
    lk.addEventListener('click', function (e) {
      var k = e.target.closest('[data-ml]');
      if (k && typed.length < code.length) {
        typed += k.dataset.ml; paint();
        if (typed.length < code.length) return;
        if (typed === code) {
          if (S().setFlag) S().setFlag('unlock_' + owner);
          setTimeout(function () {
            lk.classList.add('unlocked');
            setTimeout(function () { lk.remove(); }, 450);
            if (L.clue) clue(L.clue, true);
          }, 120);
        } else {
          var dots = lk.querySelector('.lock-dots');
          dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
          setTimeout(function () { typed = ''; paint(); }, 450);
          wrongs++;
          if (L.hint && wrongs >= (+L.hintAfter || 3)) lk.querySelector('.ml-hint').textContent = L.hint;
        }
      } else if (e.target.closest('[data-ml-del]') && typed) { typed = typed.slice(0, -1); paint(); }
    });
  }
  function cut(src, at) {
    var mine = cur;
    cur.waiting = true; cur.el.classList.add('vn-cut', 'vn-nobox');
    setTimeout(function () {
      if (cur !== mine) return;
      setBg(src);
      cur.el.classList.remove('vn-cut');
      setTimeout(function () {
        if (cur !== mine) return;
        cur.waiting = false; cur.cutAt = at; cur.i = at;   // 回到這一步，接著往下（這次不會再轉場）
        cur.el.classList.remove('vn-nobox');
        step();
      }, 500);
    }, 550);
  }
  function setFigure(src, glow) {
    var f = cur.el.querySelector('.vn-fig');
    if (!src) { if (f) { f.classList.remove('show'); setTimeout(function () { f.remove(); }, 800); } return; }
    if (f) f.remove();
    f = document.createElement('div');
    f.className = 'vn-fig' + (glow ? ' vn-fig-glow' : '');
    f.innerHTML = '<img alt="">';
    f.firstChild.src = src;
    cur.el.insertBefore(f, cur.el.querySelector('#vn-box'));
    void f.offsetWidth; f.classList.add('show');
  }
  var bgBox = null;
  function fitBox() {
    var b = bgBox; if (!b) return;
    var im = new Image();
    im.onload = function () {
      if (bgBox !== b) return;
      var W = b.el.clientWidth, H = b.el.clientHeight, x = b.box[0], y = b.box[1], w = b.box[2], h = b.box[3];
      if (!W || !H || !w || !h) return;
      var k = Math.max(W / w, H / h);
      b.el.style.backgroundSize = (im.naturalWidth * k) + 'px ' + (im.naturalHeight * k) + 'px';
      b.el.style.backgroundPosition = (W / 2 - (x + w / 2) * k) + 'px ' + (H / 2 - (y + h / 2) * k) + 'px';
    };
    im.src = b.src;
  }
  window.addEventListener('resize', function () { fitBox(); });
  function setBg(src) {
    var bg = cur.el.querySelector('#vn-bg'), orig = src;
    if (mode === 'skip' && cur.bgSet && src !== cur.bg) setMode(null);   // 快轉：劇情中途換場景就取消
    cur.bgSet = true;
    cur.el.classList.toggle('see-phone', src === 'phone' || src === 'phone-dim');
    cur.el.classList.toggle('dim', src === 'phone-dim');
    // 背景不是手機畫面：上面的狀態列（時間、電量）不顯示
    document.getElementById('phone').classList.toggle('story-full', src !== 'phone' && src !== 'phone-dim');
    if (src === 'phone' || src === 'phone-dim' || src === 'black') src = '';
    bg.classList.remove('in'); void bg.offsetWidth;
    // bg: "圖片 152,0,568,1009" = 只用照片的這一塊（左,上,寬,高，照片原本的像素）當背景，任何尺寸的畫面看起來都跟裁好的圖一樣（跟圖鑑共用同一張照片時用）
    var box = null, m = src && /^(\S+)\s+(\d+),(\d+),(\d+),(\d+)$/.exec(src); if (m) { src = m[1]; box = [+m[2], +m[3], +m[4], +m[5]]; }
    bgBox = box ? { el: bg, src: src, box: box } : null; bg.style.backgroundSize = ''; bg.style.backgroundPosition = '';
    if (box) fitBox();
    bg.style.backgroundImage = src ? 'url("' + src + '")' : 'none';
    cur.bg = orig;   // 存檔用（記原本寫的，例如 "phone-dim"）
    bg.classList.add('in');
  }
  // 逐字出現：點一下 → 整句顯示；再點 → 下一句
  // 成員的對話頭像先載入（第一次說話時不會晚一下才出現）
  setTimeout(function () { (D().cast || []).forEach(function (c) { if (c.portrait) { var im = new Image(); im.src = c.portrait; } }); }, 1500);
  function SFX(k, gap, rate) { if (window.SOSHO_BGM) window.SOSHO_BGM.sfx(k, gap, rate); }   // 音效（data.js 的 game.sounds；沒寫就不響）
  function say(who, text, resumed) {
    var name = nameOf(who), full = fill(text, who).replace(/\{wish\}/g, cur.wishText || '');
    cur.said = true;   // 這段劇情已經出現過台詞（之後換背景才用漸黑轉場）
    if (!resumed || !cur.log.length) cur.log.push({ who: name, text: full });   // 從存檔繼續：這句已經在紀錄裡
    var k = seenKey(full);
    cur.seen = !!seen[k]; markSeen(k);
    if (mode === 'skip' && !cur.seen) setMode(null);   // 快轉遇到沒看過的台詞：停下來
    var box = cur.el.querySelector('#vn-box'), w = cur.el.querySelector('#vn-who'), tx = cur.el.querySelector('#vn-text');
    box.classList.toggle('narration', !name);
    box.classList.toggle('vn-center', !!cur.center);
    box.classList.remove('done');
    w.textContent = name;
    w.hidden = !name;
    // 說話的是成員：對話框右上方顯示他的頭像（data.js 的 cast[].portrait）
    var face = cur.el.querySelector('#vn-face'), pc = (D().cast || []).filter(function (c) { return c.id === who; })[0], src = pc && pc.portrait;
    if (src) { if (face.getAttribute('src') !== src) face.setAttribute('src', src); face.hidden = false; } else face.hidden = true;
    tx.style.width = '';
    // 置中台詞：先量好整句的寬度固定住，逐字出現時文字才不會左右飄
    if (cur.center) { tx.textContent = full; tx.style.width = Math.ceil(tx.getBoundingClientRect().width) + 'px'; }
    tx.textContent = '';
    cur.full = full; cur.typing = true;
    if (mode === 'skip') { finishTyping(); return; }
    var chars = Array.from(full), n = 0;
    clearInterval(cur.timer);
    cur.timer = setInterval(function () {
      n++;
      if (n % 2 === 1 && /\S/.test(chars[n - 1] || '')) SFX('type');   // 打字聲（game.sounds.type；每兩個字一聲）
      tx.textContent = chars.slice(0, n).join('');
      if (n >= chars.length) finishTyping();
    }, (D().storySpeed || 38));
  }
  function finishTyping() {
    if (!cur) return;
    clearInterval(cur.timer);
    cur.typing = false;
    cur.el.querySelector('#vn-text').textContent = cur.full;
    cur.el.querySelector('#vn-box').classList.add('done');
    afterLine();
  }
  // title = 選項上面的問題（例如「要做什麼？」）
  var lastPick = null;
  function showChoices(list, title) {
    var box = cur.el.querySelector('#vn-choices');
    if (mode === 'skip') setMode(null);   // 要選擇：快轉停下來（自動會在選完後繼續）
    cur.choices = list.filter(function (c) { return ok(c.if); });
    box.innerHTML = (title ? '<p class="vn-ch-title">' + esc(fill(title)) + '</p>' : '') + cur.choices.map(function (c, i) {
      return '<button type="button" data-vn-choice="' + i + '">' + chText(fill(c.text)) + '</button>';
    }).join('');
    box.classList.add('show');
    SFX('choice');
  }
  // 選項用圖且 theme.choice.wrap：字太長時在最靠近中間的標點後面換行（沒有標點就照原本自動換行）
  function chText(t) {
    var ch = (D().theme || {}).choice || {};
    if (!ch.wrap || !ch.image || t.length <= (+ch.wrapAt || 13)) return esc(t);
    var best = -1, mid = t.length / 2;
    for (var k = 1; k < t.length - 2; k++) if (/[，、；：！？,]/.test(t[k]) && (best < 0 || Math.abs(k - mid) < Math.abs(best - mid))) best = k;
    return best < 0 ? esc(t) : esc(t.slice(0, best + 1)) + '<br>' + esc(t.slice(best + 1));
  }
  function choose(i) {
    var c = cur.choices[i];
    if (!c) return;
    cur.choices = null;
    lastPick = c;   // 最後選的選項（STORY.lastPick()，例如星期日選「睡覺」）
    var box = cur.el.querySelector('#vn-choices');
    box.classList.remove('show'); box.innerHTML = '';
    cur.log.push({ choice: true, text: fill(c.text) });
    if (window.GAME && !cur.replay) window.GAME.apply(c.effects);
    if (c.flag && S() && !cur.replay) [].concat(c.flag).forEach(function (f) { S().setFlag(f); });
    if (c.goto) { var k = findLabel(c.goto); if (k >= 0) cur.i = k; }
    step();
  }
  function finish() {
    if (tracking() && cur && !cur.replay) try { localStorage.removeItem(RKEY); } catch (e) {}   // 這段播完了：不用再接
    if (!cur) return;
    if (mode === 'skip') setMode(null);   // 快轉：一段劇情結束（換場景、換天）就取消
    clearInterval(cur.timer);
    var c = cur;
    cur = null;
    lastEnd = Date.now();
    // 同一天的下一段劇情之前：黑底日期畫面不再顯示日期，只是一片黑（跟劇情中換背景的轉場一樣）；換天時 plan.js 的 stage() 會把日期放回來
    var ds = document.getElementById('day-stage'); if (ds) ds.classList.add('blank');
    // 黑幕中間：狀態列也藏起來（下一段劇情、或換天時 plan.js 的 stage() 再決定要不要顯示）
    if (!ds) document.getElementById('phone').classList.remove('story-full');
    if (S() && !c.replay) { S().setFlag('scene_' + c.id); remember(c.id); }
    if (c.hold && !c.ending) { held = c.el; c.done && c.done(); return; }   // 對話框留著，等下一句（或被收起來）
    c.el.classList.remove('show');
    setTimeout(function () { c.el.remove(); }, 400);
    if (S()) S().setDarkStatus(false);
    // 這段劇情進入結局 → 結局播完、玩家按「繼續」後才接著往下
    if (c.ending && window.ENDING) { window.ENDING.run(c.ending, c.done, c.endingAfter ? { after: c.endingAfter } : null); return; }
    c.done && c.done();
  }

  // 對話紀錄
  function openLog() {
    var t = T(), w = document.createElement('div');
    w.className = 'vn-log';
    w.innerHTML = '<div class="vn-log-head"><b>' + esc(t.log) + '</b><button type="button" data-vn-logclose>' + esc(t.close) + '</button></div>' +
      '<div class="vn-log-list">' + (cur.log.length ? cur.log.map(function (l) {
        return l.choice ? '<div class="vn-log-choice">▸ ' + esc(l.text) + '</div>'
          : '<div class="vn-log-line">' + (l.who ? '<b>' + esc(l.who) + '</b>' : '') + '<p>' + esc(l.text) + '</p></div>';
      }).join('') : '<p class="vn-log-empty">' + esc(t.logEmpty) + '</p>') + '</div>';
    cur.el.appendChild(w);
    var list = w.querySelector('.vn-log-list'); list.scrollTop = list.scrollHeight;
  }

  /* ---- 劇情中存檔：存檔頁面蓋在劇情上，存完或按返回就回到劇情 ----
   * 存檔時另外記下「現在播到哪一句」（riiiize-resume），讀檔後從這一句繼續 */
  var RKEY = 'riiiize-resume';
  // 主畫面型的遊戲（data.js 有 hub）：播劇情時隨時記下播到哪一句，關掉再開、按「繼續」或讀檔都從這一句接著播
  function tracking() { return !!D().hub; }
  function here() {
    var G = window.GAME || {};
    return { scene: cur.id, at: cur.at || 0, bg: cur.bg || '', log: cur.log, day: G.day, phase: G.phase,
      steps: cur.id.indexOf('__') === 0 ? cur.steps : null };
  }
  function track() { if (tracking() && cur && !cur.replay && cur.id) store(RKEY, here()); }
  function openSave() {
    var t = T(), G = window.GAME, w = document.createElement('div');
    w.className = 'vn-save';
    function paint() {
      var s = G.saves(), rows = '';
      for (var i = 1; i <= G.slots(); i++) {
        var sl = s.slots[i], m = sl && sl.meta;
        rows += '<button type="button" data-vn-slot="' + i + '"><b>' + esc(t.slot.replace('{n}', i)) + '</b>' +
          (m ? (tracking() ? '' : '<small>' + esc(m.date || '') + '</small>') + '<small class="dim">' + esc(m.savedAt || '') + '</small>'
             : '<small class="dim">' + esc(t.empty) + '</small>') + '</button>';
      }
      w.innerHTML = '<div class="vn-save-head"><button type="button" data-vn-saveclose>‹ ' + esc(t.back) + '</button><b>' + esc(t.saveTitle) + '</b><span></span></div>' +
        '<p class="vn-save-note">' + esc(t.saveNote) + '</p><div class="vn-save-list">' + rows + '</div>';
    }
    paint();
    cur.el.appendChild(w);
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vn-slot]');
      if (e.target.closest('[data-vn-saveclose]')) { w.remove(); return; }
      if (!b) return;
      var id = +b.dataset.vnSlot;
      function doSave() {
        // 記下現在這一句，存進存檔裡，再拿掉（目前的進度不需要它）
        store(RKEY, here());
        G.save(id);
        if (!tracking()) try { localStorage.removeItem(RKEY); } catch (err) {}
        if (S()) S().toast(t.saved);
        w.remove();   // 存完回到劇情
      }
      if (G.saves().slots[id] && !confirm(t.overwrite)) return;
      doSave();
    });
  }
  // 讀檔後：如果存檔時正在播劇情，從那一句繼續
  var resumedPhase = null;
  function takeResume(phase) {
    var r = load(RKEY, null);
    try { localStorage.removeItem(RKEY); } catch (e) {}
    if (!r || !window.GAME || r.day !== window.GAME.day || r.phase !== phase) return null;
    return r;
  }

  document.addEventListener('click', function (e) {
    if (!cur || !cur.el.contains(e.target)) return;
    if (cur.el.classList.contains('vn-hold')) return;   // 停在手機畫面的時間：點什麼都沒反應
    var b;
    if (e.target.closest('.vn-save')) return;
    if (e.target.closest('[data-vn-save]')) { openSave(); return; }
    if (e.target.closest('[data-vn-logclose]')) { e.target.closest('.vn-log').remove(); return; }
    if (e.target.closest('.vn-log')) return;
    if (e.target.closest('[data-vn-log]')) { openLog(); return; }
    if (e.target.closest('[data-vn-auto]')) { setMode(mode === 'auto' ? null : 'auto'); return; }
    if (e.target.closest('[data-vn-skip]')) { setMode(mode === 'skip' ? null : 'skip'); return; }
    if ((b = e.target.closest('[data-vn-choice]'))) { choose(+b.dataset.vnChoice); return; }
    if (cur.choices || cur.waiting) return;   // 等玩家選／停頓中
    if (cur.typing) finishTyping(); else step();
  });

  /* ---- 主線劇情：data.js 的 story = [{ day, phase: "morning" / "afterschool", scene, if }] ----
   * 到了那天的那個時段就自動播；同一個時段有好幾段就依序播 */
  function storyFor(phase) {
    var g = window.GAME;
    return (D().story || []).filter(function (s) {
      // date: "09-01"（學年裡的那一天）或 day: 第幾天
      var onDay = s.date ? g.dayOf(s.date) === g.day : (s.day == null || +s.day === g.day);
      return (s.phase || 'morning') === phase && onDay && ok(s.if) &&
        !(S() && S().hasFlag('scene_' + s.scene) && !s.repeat);
    });
  }
  // 日程的背景（data.js 的 plan.activities 的 bg）
  function actBg(act) {
    var a = (((D().plan || {}).activities) || []).filter(function (x) { return x.id === act; })[0];
    return a && a.bg;
  }
  function playList(list, done) {
    var k = 0;
    (function next() { if (k >= list.length) { done(); return; } var e = list[k++]; play(e.scene, next, null, e.bg || actBg(e.activity)); })();
  }
  if (window.GAME) {
    // 第一次開始：先輸入名字
    window.GAME.onPhase('morning', function (done) {
      var noB = window.INTRO && window.INTRO.skips && window.INTRO.skips('birthday');   // intro.skip 有 birthday：不問生日
      if (!playerName()) askName(function () { if (noB || (load(PKEY, {}) || {}).birthday) done(); else askBirthday(done); });
      else if (!noB && !(load(PKEY, {}) || {}).birthday) askBirthday(done);
      else done();
    });
    ['morning', 'afterschool'].forEach(function (ph) {
      window.GAME.onPhase(ph, function (done) {
        var r = takeResume(ph);
        if (r) {   // 讀檔：先把存檔時那段劇情播完，再接這個時段剩下的主線
          resumedPhase = ph;
          if (location.hash !== '#/home') location.hash = '#/home';
          setTimeout(function () {
            play(r.scene, function () {
              // 舊存檔（還沒有一天的順序）：照舊接著播這個時段剩下的主線；新的：剩下的交給 js/plan.js 照順序播
              var rest = window.PLAN && window.PLAN.dayItems ? [] : storyFor(ph);
              if (rest.length) playList(rest, done); else done();
            }, r);
          }, 300);
          return;
        }
        // 主線劇情不分時段了：js/plan.js 把當天的主線、節日、生日、聊天、日程排成一列依序播（data.js 的 plan.dayOrder）
        if (window.PLAN && window.PLAN.dayItems) { done(); return; }
        var list = storyFor(ph);
        if (!list.length) { done(); return; }
        if (location.hash !== '#/home') location.hash = '#/home';   // 劇情開始前先回主畫面
        setTimeout(function () { playList(list, done); }, 300);
      });
    });
  }

  /* ---- 覺醒線索：手機裡看到寫了 clue 的東西 → js/game.js 的 findClue（覺醒度 +1）
   *   有 scenes.awake_線索（例如 awake_m3_1）就在找到後播（背景是變暗的手機畫面；劇情或強制聊天進行中就等結束再播） */
  /* 覺醒線索：找到 → 做 data.js 的 clues[線索] 寫的事（強制聊天 chat／強制留言 comment）→ 覺醒度 +1 → 播 awake_線索
   *   沒寫 clues 的線索 = 直接算找到、播 awake_線索 */
  var clueRunning = {};
  function clueDef(key) { return (D().clues || {})[key] || null; }

  /* ---- 線索寫 deletePhoto: true：強制聊天完 → 自動打開那張照片（相簿裡寫了這個 clue 的照片），
   *   只能按垃圾桶刪掉（不能離開、不能滑到別張、其他按鈕藏起來）→ 刪掉才算覺醒
   *   刪掉的那天起過一週（遊戲裡 7 天）→ 照片自動消失（最近刪除裡也找不到） */
  var PHOTO_KEY = 'riiiize-photos', GONE_KEY = 'riiiize-cluegone', delLock = null;
  function photoIdx(key) {
    var L = (D().photos || {}).photos || [];
    for (var i = 0; i < L.length; i++) if (L[i] && L[i].clue === key) return i;
    return -1;
  }
  function photoState() { var st = load(PHOTO_KEY, null) || {}; st.deleted = st.deleted || {}; st.gone = st.gone || {}; return st; }
  function forceDelete(key, done) {
    var i = photoIdx(key);
    if (i < 0 || photoState().deleted[i] || photoState().gone[i]) { delGone(key, i); done(); return; }
    var want = '#/photos/view/all/' + i, ph = document.getElementById('phone');
    delLock = want;
    ph.classList.add('clue-lock');
    if (location.hash !== want) location.hash = want;
    var t = setInterval(function () {
      if (!photoState().deleted[i]) return;
      clearInterval(t);
      delLock = null; ph.classList.remove('clue-lock');
      delGone(key, i);
      done();
    }, 400);
  }
  // 記下刪掉的那天（一週後消失）
  function delGone(key, i) {
    if (i < 0 || !window.GAME) return;
    var g = load(GONE_KEY, {}) || {};
    if (!g[key]) { g[key] = { i: i, day: window.GAME.day }; store(GONE_KEY, g); }
  }
  function sweepGone() {
    if (!window.GAME) return;
    var g = load(GONE_KEY, {}) || {}, st = null;
    Object.keys(g).forEach(function (k) {
      if (window.GAME.day >= g[k].day + 7) { st = st || photoState(); if (!st.gone[g[k].i]) { st.gone[g[k].i] = 1; delete st.deleted[g[k].i]; } }
    });
    if (st) store(PHOTO_KEY, st);
  }
  // 強制刪照片的時候：離開那張照片 → 拉回來；打開相簿前先把過了一週的照片清掉
  window.addEventListener('hashchange', function () {
    if (delLock && location.hash !== delLock) { location.replace(delLock); return; }
    if (location.hash.indexOf('#/photos') === 0) sweepGone();
  });
  sweepGone();
  function freePhone() {
    var G = window.GAME, P = window.PLAN;
    if (!G || !P || !P.phoneDay) return true;
    if (G.feature && !G.feature('days')) return true;   // 不分天：一直都是自由玩手機的時間
    return (P.phoneDay() && G.phase === 'night') || !!G.ended;
  }
  function clue(c, force) {
    if (!c || !window.GAME) return;
    var key = typeof c === 'object' ? c.id : c, def = clueDef(key) || {};
    if (clueRunning[key] || (window.SOSHO && window.SOSHO.hasFlag('clue_' + key))) return;
    clueRunning[key] = true;
    function busy() { return cur || (window.GAME && window.GAME.dayChatting()) || (window.SOSHO_KAKAO_CALL && window.SOSHO_KAKAO_CALL.busy()); }
    function found() {
      clueRunning[key] = false;
      if (!window.GAME.findClue(key)) return;
      var id = 'awake_' + key;
      if (!(D().scenes || {})[id]) return;
      (function tryPlay(n) {
        if (busy()) { if (n < 600) setTimeout(function () { tryPlay(n + 1); }, 1000); return; }
        play(id, null, null, 'phone-dim');
      })(0);
    }
    (function start(n) {
      if (busy()) { if (n < 600) setTimeout(function () { start(n + 1); }, 1000); else clueRunning[key] = false; return; }
      if (!force && !freePhone()) { clueRunning[key] = false; return; }   // 等的時候換天了：這次不算（選項給的線索不管）
      // deletePhoto：聊完（聊過就記住，重新整理後再看到照片直接進到刪照片）→ 強制刪照片 → 才算找到
      var after = def.deletePhoto ? function () { if (window.SOSHO) window.SOSHO.setFlag('cluechat_' + key); setTimeout(function () { forceDelete(key, found); }, 500); } : found;
      if (def.deletePhoto && window.SOSHO && window.SOSHO.hasFlag('cluechat_' + key)) { forceDelete(key, found); return; }
      if (def.chat && window.SOSHO_KAKAO) {
        var ch = {}; Object.keys(def.chat).forEach(function (k) { ch[k] = def.chat[k]; }); ch.id = 'clue_' + key;
        setTimeout(function () { window.SOSHO_KAKAO.dayChat(ch, after, true); }, def.delay != null ? def.delay : 600);
      } else if (def.comment && window.SOSHO && window.SOSHO.forceComment) {
        setTimeout(function () { window.SOSHO.forceComment(def.comment, found); }, def.delay != null ? def.delay : 600);
      } else after();
    })(0);
  }

  window.STORY = {
    // 看到幾秒後才算（clues[線索].see 毫秒，不寫 = 1 秒；0 = 一看到就算）；時間到之前離開那一頁就不算
    clue: function (c) {
      if (!c) return;
      // 線索只有在能自由用手機的時候才算（星期日晚上、結局後）：平日被強制打開聊天室時看到的不算，之後再看到才算
      if (!freePhone()) return;
      var key = typeof c === 'object' ? c.id : c, def = clueDef(key) || {}, ms = def.see != null ? def.see : 1000, h = location.hash;
      if (!ms) { clue(c); return; }
      setTimeout(function () { if (location.hash === h) clue(c); }, ms);
    },
    // 劇情、訊息、電話的選項寫 effects.clue：不管現在能不能自由用手機都算（等劇情、聊天結束再做）
    foundBy: function (key) { clue(key, true); },
    held: function () { return !!held; }, dropHeld: dropHeld,
    lastPick: function () { return lastPick; },
    play: play, fill: fill, playerName: playerName, playerNick: playerNick,
    // 現在正在播的劇情 id（沒有 = null；背景音樂用）；clueBusy = 找到線索後的強制聊天／留言進行中
    scene: function () { return cur ? cur.id : null; },
    step: function () { return cur ? cur.i : null; },   // 現在播到第幾句（試玩回報用）
    music: function () { return cur ? cur.music || null : null; },
    clueBusy: function () { return Object.keys(clueRunning).some(function (k) { return clueRunning[k]; }); },
    // 設定：改名字、改稱呼（稱呼寫空的 = 跟名字一樣）
    setNick: function (v) { var pl = load(PKEY, {}) || {}; v = String(v || '').trim(); if (v && v !== pl.name) pl.nick = v; else delete pl.nick; store(PKEY, pl); },
    // 回想：replay(劇情id, 播完, 背景)；seenScenes() = 看過的劇情 { id: 1 }（包含這一輪的 scene_ 旗標）
    seen: function (k) { return !!remembered()[k] || (!/#/.test(k) && !!(window.SOSHO && window.SOSHO.hasFlag && window.SOSHO.hasFlag('scene_' + k))); },
    replay: function (id, done, bg) { play(id, done, null, bg, { replay: true }); },
    // 回想一段：parts = [["從哪個標記", "到哪個標記（不含）"], ...]（null = 開頭／結尾）；段落裡的「條件跳轉」拿掉（已經選好哪一段），跳到段落外 = 結束
    replayPart: function (id, parts, done, bg) {
      var all = (D().scenes || {})[id] || [], out = [], lb = function (n, d) { if (n == null) return d; for (var k = 0; k < all.length; k++) if (all[k].label === n) return k; return d; };
      var first = lb((parts[0] || [])[0], 0), music, bg0;
      for (var k = 0; k < first; k++) { if (all[k].bg) bg0 = all[k].bg; if ('music' in all[k]) music = all[k].music; }   // 從中間開始：沿用前面最後的背景、音樂
      if (bg0) out.push({ bg: bg0 }); if (music !== undefined) out.push({ music: music });
      parts.forEach(function (pt) { all.slice(lb(pt[0], 0), lb(pt[1], all.length)).forEach(function (st) { if (!(st.goto && st.if && st.text == null && !st.choices) && !st.ending) out.push(st); }); });
      var has = {}; out.forEach(function (st) { if (st.label != null) has[st.label] = 1; });
      out.push({ end: true });
      var need = {}; out.forEach(function (st) { if (st.goto) need[st.goto] = 1; (st.choices || []).forEach(function (c) { if (c && c.goto) need[c.goto] = 1; }); });
      Object.keys(need).forEach(function (n) { if (!has[n]) out.push({ label: n }, { end: true }); });
      play(id, done, null, bg, { replay: true, steps: out });
    },
    seenScenes: function () {
      var r = remembered();
      try { Object.keys(JSON.parse(localStorage.getItem('riiiize-flags')) || {}).forEach(function (k) { if (k.indexOf('scene_') === 0) r[k.slice(6)] = 1; }); } catch (e) {}
      return r;
    },
    askName: askName,
    askBirthday: askBirthday,
    // CG 圖鑑：看過的 CG { intro_m1: 1 }；以前看過有出場動畫的劇情也算（這個功能做之前就玩過的人）
    cgSeen: function () {
      var c = load(CG_KEY, {}) || {}, seenS = this.seenScenes(), sc = D().scenes || {};
      Object.keys(seenS).forEach(function (id) { (sc[id] || []).forEach(function (st) { if (st && st.intro) c['intro_' + st.intro] = 1; }); });
      // cg 裡寫 allCG: true = 其他 CG 全部看過才打開（全收集特別 CG）
      var L = D().cg || [], rest = L.filter(function (x) { return x && !x.allCG; });
      if (rest.length && rest.every(function (x) { return c[x.id]; })) L.forEach(function (x) { if (x && x.allCG) c[x.id] = 1; });
      return c;
    },
    markCG: markCG,
    playerBirthday: function () { return (load(PKEY, {}) || {}).birthday || ''; },
    // 劇情、輸入名字、日程選單、結局畫面進行中（KakaoTalk 橫幅、來電會等這些結束）
    lookup: function () { return lookingUp; },
    playing: function () { return !!cur || waitingPlay || !!document.querySelector('.vn-name, .sch, .end-card, .day-stage, .pl, .alarm, .wk, .title-scr'); },
    setName: function (n) { var pl = load(PKEY, {}) || {}; pl.name = n; store(PKEY, pl); },
    // 這個時段有沒有主線劇情（日程用：放學有主線就不能選日程）
    hasStory: function (phase) { return storyFor(phase).length > 0; },
    // 這個時段是讀檔後接著播的劇情（日程用：放學的活動劇情已經播完，就不再跳選單）
    // 主畫面型：有沒有播到一半的劇情（{ scene, at, … }），沒有 = null；resume(r, done) 從那一句接著播
    pending: function () {
      if (!tracking() || cur) return null;
      var r = load(RKEY, null);
      if (!r || !r.scene || !(r.steps || (D().scenes || {})[r.scene])) return null;
      return r;
    },
    resume: function (r, done) { play(r.scene, done, r); },
    resumed: function (phase) { var r = resumedPhase === phase; if (r) resumedPhase = null; return r; }
  };
})();
