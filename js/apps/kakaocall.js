/* KakaoTalk 語音通話
 *   打出去：聊天室右上角的電話鍵 → 對方有寫 call 劇本就會接，沒有就「對方未接聽」
 *   群組也可以打（群組寫 call 劇本；lines 的 who 寫好友 id = 那位成員說的話）；好友寫 noCall: true = 沒有電話鍵
 *   打進來：data.js 的 kakao.incoming（達成旗標後過幾秒對方打來，任何畫面都會跳出來；repeat: true = 不同天可以再打來；
 *     missedFx = 沒接的效果；漏接次數記在數值 missed，條件寫 missed: { 聊天室 id: ">=2" } 或 { all: ">=3" }）
 *   通話結束後，聊天室會多一則通話紀錄
 * 劇本格式（call / incoming 共用）：nodes 裡每一段有 lines（逐句字幕）和 choices（選項）
 *   lines：who = "them" / "me"；text = 字幕；sub = 字幕下的小字；ms = 這句停留多久
 *   choices：label；next = 接到哪一段；hangup: true = 直接掛斷；say: false = 不顯示成玩家說的話
 *   段落可寫 flag（走到這段記錄旗標）、effects（走到這段套用效果）；沒有 choices 的段落講完自動掛斷（waitMs、endFlag）
 *   選項可寫 effects（選了就套用）、if（條件不成立就不出現）；劇本、來電都可以寫 if（條件，格式見 js/game.js） */
(function () {
  'use strict';

  var ICON = {
    call: '<svg viewBox="0 0 24 24"><path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" fill="currentColor"/></svg>',
  };
  ICON.end = ICON.call.replace('<svg viewBox="0 0 24 24">', '<svg viewBox="0 0 24 24" style="transform:rotate(135deg)">');

  function S() { return window.SOSHO; }
  function ok(c) { return !window.GAME || window.GAME.check(c); }   // 條件（if）：js/game.js 的 GAME.check
  function fx(e) { if (window.GAME) window.GAME.apply(e); }           // 效果（effects）：好感度、關係、覺醒度、旗標

  function K() { return S().data.kakao || {}; }
  function TX() {
    var t = K().text || {}, d = {
      voiceTalk: 'KakaoTalk 語音通話', calling: '正在撥號⋯', incoming: '來電中⋯',
      noAnswer: '對方未接聽', ended: '通話結束', end: '結束',
      accept: '接聽', decline: '拒絕'
    };
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }
  function esc(s) { return S().esc(s); }
  function KK() { return window.SOSHO_KAKAO; }

  var call = null;   // 目前的通話 { f, type, out, ov, timer, clock, secs, script, node, line, connected, incoming }

  function fmt(n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }
  function el(id) { return document.getElementById(id); }

  // 通話畫面：對方頭貼放大模糊當背景（和 KakaoTalk 一樣）
  function overlay(f, incoming) {
    var t = TX(), ov = document.createElement('div');
    ov.className = 'kc';
    ov.id = 'kc';
    ov.innerHTML =
      '<div class="kc-bg" style="background-image:url(&quot;' + esc(f.avatar) + '&quot;)"></div>' +
      '<div class="kc-top">' + ICON.call + '<span>' + esc(t.voiceTalk) + '</span></div>' +
      '<div class="kc-who">' +
        (f.group
          // 群組通話：成員的頭貼排成一排
          ? '<span class="kc-group">' + f.members.slice(0, 5).map(function (m) { return '<img src="' + esc(m.avatar) + '" alt="">'; }).join('') + '</span>'
          : '<img src="' + esc(f.avatar) + '" alt="">') +
        '<b>' + esc(f.name) + (f.group ? ' <small>' + (f.members.length + 1) + '</small>' : '') + '</b>' +
        '<span id="kc-status"></span>' +
      '</div>' +
      '<div class="kc-caps" id="kc-caps"></div>' +
      '<div class="kc-choices" id="kc-choices"></div>' +
      (incoming
        ? '<div class="kc-btns kc-in">' +
            '<div><button type="button" class="kc-red" data-kc-decline>' + ICON.end + '</button><span>' + esc(t.decline) + '</span></div>' +
            '<div><button type="button" class="kc-green" data-kc-accept>' + ICON.call + '</button><span>' + esc(t.accept) + '</span></div>' +
          '</div>'
        : controls());
    document.getElementById('phone').appendChild(ov);
    void ov.offsetWidth; ov.classList.add('show');
    S().setDarkStatus(true);
    return ov;
  }
  // 通話中：只有「結束」（靜音、擴音已刪除）
  function controls() {
    var t = TX();
    return '<div class="kc-btns">' +
      '<div><button type="button" class="kc-red" data-kc-end>' + ICON.end + '</button><span>' + esc(t.end) + '</span></div>' +
    '</div>';
  }
  function status(s) { var e = el('kc-status'); if (e) e.textContent = s; }

  // 這個好友目前可以接的劇本：call 可以寫一個，或寫成清單（第一個 flag 達成的那個）
  function scriptOf(f) {
    var c = f.call;
    if (!c) return null;
    var list = [].concat(c);
    return list.filter(function (x) { return (!x.flag || S().hasFlag(x.flag)) && ok(x.if); })[0] || null;
  }

  /* ---- 打出去 ---- */
  function start(id) {
    if (call) return;
    var f = KK().friend(id);
    if (!f || f.self || f.noCall) return;
    var sc = scriptOf(f);
    call = { f: f, out: true, ov: overlay(f, false), secs: 0 };
    status(TX().calling);
    if (sc) {
      call.timer = setTimeout(function () { connect(sc); }, sc.ringMs || 3000);
    } else {
      call.timer = setTimeout(function () {
        status(TX().noAnswer);
        call.timer = setTimeout(function () { finish(); }, 1500);
      }, (K().noAnswerMs || 8000));
    }
  }

  /* ---- 打進來 ---- */
  var IKEY = 'riiiize-kakao-calls';
  function tick() {
    if (!S() || call) return;
    if (document.getElementById('lock')) return;   // 手機還鎖著就等解鎖
    if (window.STORY && window.STORY.playing()) return;   // 劇情進行中：等劇情播完再打來
    var list = K().incoming || [], st = S().load(IKEY, null) || {}, now = Date.now();
    st.fired = st.fired || {}; st.since = st.since || {};
    list.some(function (c) {
      var need = [].concat(c.when || []);
      // repeat: true = 可以重複打來（不同天；配合條件的機率 every 用）：記的是打來的那天
      var today = window.GAME ? window.GAME.day : 0;
      if (st.fired[c.id] && !(c.repeat && st.fired[c.id] !== 1 && st.fired[c.id] < today)) return false;
      if (!need.every(S().hasFlag) || !ok(c.if)) return false;
      if (c.repeat && st.since[c.id] && st.sinceDay && st.sinceDay[c.id] !== today) delete st.since[c.id];
      if (!st.since[c.id]) { st.since[c.id] = now; st.sinceDay = st.sinceDay || {}; st.sinceDay[c.id] = today; S().save(IKEY, st); }
      if (now - st.since[c.id] < (c.delay || 0)) return false;
      st.fired[c.id] = c.repeat ? Math.max(2, today) : 1; S().save(IKEY, st);
      ring(c);
      return true;
    });
  }
  setInterval(tick, 1000);

  function ring(c) {
    var f = KK().friend(c.room);
    if (!f) return;
    call = { f: f, out: false, cfg: c, ov: overlay(f, true), secs: 0, incoming: true };
    call.ov.classList.add('ringing');   // 響鈴中（js/bgm.js 放來電鈴聲）
    status(TX().incoming);
    if (S().buzzRepeat) S().buzzRepeat([400, 200, 400], 1800);   // 來電：一直震到接起來或掛掉
    // 一直不接 → 當作沒接
    call.timer = setTimeout(decline, c.ringFor || 30000);
  }
  function decline() {
    if (!call || !call.incoming || call.forced) return;   // 劇情裡一定要接的電話：拒絕沒反應
    var c = call.cfg;
    S().setFlag(c.declineFlag);
    KK().addCall(call.f.id, { from: themId(), call: 'voice' });   // 未接來電
    // 漏接次數（條件 missed: { 聊天室: ">=2" }、{ all: ">=3" }）；missedFx = 沒接的效果（好感度、自訂數值…）
    if (window.GAME) { window.GAME.addStat('missed', c.room, 1); window.GAME.addStat('missed', 'all', 1); if (c.missedFx) window.GAME.apply(c.missedFx); }
    close();
  }
  function accept() {
    if (!call || !call.incoming) return;
    clearTimeout(call.timer);
    if (S().stopBuzz) S().stopBuzz();
    var c = call.cfg, b = c.branch || {};
    var startNode = b.replied || b.notReplied ? (KK().replied(c.room) ? b.replied : b.notReplied) : (c.start || 'start');
    call.incoming = false;
    call.ov.classList.remove('ringing');
    call.ov.querySelector('.kc-btns').outerHTML = controls();
    connect({ start: startNode, nodes: c.nodes });
  }

  /* ---- 接通後的字幕對話 ---- */
  function connect(sc) {
    if (!call) return;
    call.connected = true;
    call.script = sc;
    call.ov.classList.add('connected');
    status(fmt(0));
    call.clock = setInterval(function () { call.secs++; status(fmt(call.secs)); }, 1000);
    goNode(sc.start || 'start');
  }
  function goNode(id) {
    if (!call) return;
    var node = ((call.script || {}).nodes || {})[id];
    if (!node) { hangUp(); return; }
    call.node = node; call.line = 0;
    if (node.flag) S().setFlag(node.flag);
    fx(node.effects);   // 走到這段 → 套用效果
    el('kc-choices').innerHTML = '';
    nextLine();
  }
  function addCap(who, text, sub) {
    var box = el('kc-caps'), d = document.createElement('div');
    d.className = 'kc-cap ' + (who === 'me' ? 'me' : 'them');
    var F = window.STORY ? window.STORY.fill : function (x) { return x; };
    // 群組通話：who 寫好友 id → 字幕上面顯示是誰在說話
    var m = call.f.group && who !== 'me' && (call.f.members || []).filter(function (x) { return x.id === who; })[0];
    var by = who === 'me' ? 'me' : 'member';   // 成員說的話 {name} = 稱呼；你說的 = 名字
    d.innerHTML = (m ? '<i>' + esc(m.name) + '</i>' : '') + '<div>' + esc(F(text, by)) + '</div>' + (sub ? '<small>' + esc(F(sub, by)) + '</small>' : '');
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
  }
  function nextLine() {
    if (!call || !call.node) return;
    clearTimeout(call.timer);
    var lines = call.node.lines || [];
    if (call.line >= lines.length) { afterLines(); return; }
    var l = lines[call.line++];
    // 玩家說的話（who: "me"）：先跳出選項，點了才說出口
    if (l.who === 'me') {
      el('kc-choices').innerHTML = '<button type="button" data-kc-say>' + esc(window.STORY ? window.STORY.fill(l.text) : l.text) +
        (l.sub && l.sub !== l.text ? '<small>' + esc(l.sub) + '</small>' : '') + '</button>';
      call.say = l;
      var bx = el('kc-caps'); if (bx) bx.scrollTop = bx.scrollHeight;
      return;
    }
    addCap(l.who, l.text, l.sub);
    var len = String(l.text || '').length + String(l.sub || '').length * .5;
    call.timer = setTimeout(nextLine, l.ms || Math.min(4500, 1200 + len * 60));
  }
  function afterLines() {
    var node = call.node;
    if (node.choices && node.choices.length) {
      // 選項可以寫 if：條件不成立的選項不會出現
      el('kc-choices').innerHTML = node.choices.map(function (c, i) {
        if (!ok(c.if)) return '';
        return '<button type="button" data-kc-choice="' + i + '">' + esc(window.STORY ? window.STORY.fill(c.label) : c.label) +
          (c.sub && c.sub !== c.label ? '<small>' + esc(c.sub) + '</small>' : '') + '</button>';
      }).join('');
      var box = el('kc-caps'); box.scrollTop = box.scrollHeight;
      return;
    }
    call.timer = setTimeout(function () {
      if (node.endFlag) S().setFlag(node.endFlag);
      // 劇情電話寫 keep: true：講完不掛斷，通話畫面留在劇情後面，劇情接著往下；之後劇情步驟 { endCall: true } 再默認掛斷
      if (call.cfg && call.cfg.keep && call.done) { var d = call.done; call.done = null; call.kept = true; call.ov.classList.add('kc-kept'); document.getElementById('phone').classList.add('kc-keeping'); d(); return; }
      hangUp();
    }, node.waitMs || 1600);
  }
  // 默認掛斷（keep 的電話）：不出「通話結束」，直接留通話紀錄、收起通話畫面
  function drop() { if (call && call.kept) finish(); }
  function choose(i) {
    if (!call || !call.node) return;
    var c = (call.node.choices || [])[i];
    if (!c) return;
    el('kc-choices').innerHTML = '';
    fx(c.effects);   // 選了這個選項 → 套用效果
    if (c.hangup) { hangUp(); return; }
    if (c.say !== false) addCap('me', c.say || c.label, c.sub);
    call.timer = setTimeout(function () { goNode(c.next); }, 900);
  }
  function hangUp() {
    if (!call) return;
    clearTimeout(call.timer); clearInterval(call.clock);
    status(TX().ended);
    call.timer = setTimeout(finish, 900);
  }
  // 結束：在聊天室留通話紀錄（有接通 = 通話長度；打出去沒接通 = 已取消）
  function finish() {
    if (!call) return;
    var msg = { from: call.out ? 'me' : themId(), call: 'voice' };
    if (call.connected) msg.duration = Math.floor(call.secs / 60) + ':' + String(call.secs % 60).padStart(2, '0');
    else if (call.out) msg.cancelled = true;
    KK().addCall(call.f.id, msg);
    close();
  }
  // 對方：1:1 是 "them"；群組是打來的人（incoming 寫 from: 好友 id，沒寫 = 第一位成員）
  function themId() {
    if (!call.f.group) return 'them';
    return (call.cfg && call.cfg.from) || ((call.f.members || [])[0] || {}).id;
  }
  function close() {
    if (!call) return;
    if (S().stopBuzz) S().stopBuzz();
    clearTimeout(call.timer); clearInterval(call.clock);
    var ov = call.ov, done = call.done;
    call = null;
    document.getElementById('phone').classList.remove('kc-keeping');
    ov.classList.remove('show');
    setTimeout(function () { ov.remove(); }, 250);
    S().setDarkStatus(false);
    if (done) setTimeout(done, 300);   // 劇情裡的電話：講完回到劇情
  }

  /* ---- 劇情裡打來的電話（劇情步驟 { call: {…} }，js/story.js 呼叫）----
   *   和 incoming 一樣寫 room、from、nodes、start；forced: true = 一定要接（拒絕沒反應、一直響到接起來、通話中不能掛斷）
   *   講完（掛斷）之後 done() → 劇情接著往下 */
  function storyCall(c, done) {
    var f = KK().friend(c.room);
    if (call || !f) { if (done) done(); return; }
    call = { f: f, out: false, cfg: c, ov: overlay(f, true), secs: 0, incoming: true, forced: !!c.forced, done: done };
    call.ov.classList.add('ringing', 'kc-story');
    status(TX().incoming);
    if (S().buzzRepeat) S().buzzRepeat([400, 200, 400], 1800);
    if (!c.forced) call.timer = setTimeout(decline, c.ringFor || 30000);
  }

  // 換頁時狀態列會被重設：通話中保持白字
  window.addEventListener('hashchange', function () { if (call) setTimeout(function () { S().setDarkStatus(true); }, 0); });

  document.addEventListener('click', function (e) {
    if (!call || !call.ov.contains(e.target)) return;
    var b;
    if (e.target.closest('[data-kc-end]')) { if (call.forced) return; if (call.connected) hangUp(); else finish(); return; }
    if (e.target.closest('[data-kc-accept]')) { accept(); return; }
    if (e.target.closest('[data-kc-decline]')) { if (call.forced) return; clearTimeout(call.timer); decline(); return; }
    if ((b = e.target.closest('[data-kc-choice]'))) { choose(+b.dataset.kcChoice); return; }
    if (e.target.closest('[data-kc-say]') && call.say) {   // 玩家的台詞選項：點了才說出口，接著下一句
      var l = call.say; call.say = null;
      el('kc-choices').innerHTML = '';
      addCap('me', l.text, l.sub);
      call.timer = setTimeout(nextLine, 900);
      return;
    }
    // 點字幕跳到下一句
    if (e.target.closest('.kc-cap') && call.node && !(call.node.choices && call.line >= (call.node.lines || []).length)) nextLine();
  });

  // 事件規則（js/rules.js 的手機動作 call）：kakao.incoming 裡的某一通現在打來（不看 when）；打不了（通話中、找不到）回傳 false
  function ringNow(id) {
    var c = (K().incoming || []).filter(function (x) { return String(x.id) === String(id); })[0];
    if (!c || call || !KK().friend(c.room)) return false;
    ring(c); return true;
  }
  window.SOSHO_KAKAO_CALL = { start: start, story: storyCall, drop: drop, ring: ringNow, busy: function () { return !!call; } };
})();
