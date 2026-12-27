/* =========================================================
 * 玩家主畫面（data.js 的 hub；沒寫 hub.forms 就完全不出現，遊戲照原本的鬧鐘 → 鎖定畫面 → 手機）
 *   標題 → 填資料（名字、作者疊甲…）→ 開場劇情（hub.intro）→ 主畫面
 *   主畫面：背景圖、右上圓鈕（任務、人物、存檔、設定）、左下玩家形象框、框右邊這個型態能做的事＋型態轉換
 *
 *   hub: {
 *     bg: "images/hub/home.jpg",
 *     btnImg: "images/ui/title-btn.png",          // 按鈕圖（照原本比例，不拉長）；沒寫 = 用標題畫面的按鈕圖
 *     intro: "op_01" 或 ["op_01", "op_02"],       // 第一次進主畫面前播的劇情（播過一次就不再播）
 *     introCards: [ { title, lines: [], ok: "OK", toTitle: true = 按完回標題頁 } ],   // 開場劇情播完、第一次進主畫面時依序跳出的說明方塊（按 OK 才換下一張）
 *     forms: [ { id: "human", name: "人類", image: "images/hub/form-human.png",
 *                label: "★ 天使 ★",                              // 形象上面的字（沒寫 = ★ {name}型態）
 *                say: "手機好像有新訊息……" 或 [{ text, if, when: wish|talk|map|phone }],   // 形象下面的一句話（第一個條件成立的）
 *                alert: 條件,                                    // 成立 = 型態轉換、三選一的方塊上出現小紅點
 *                acts: [ { label: "查看手機", sub: "訊息・照片・社群", do: "phone" } ] } ],
 *        act 可加 open: "旗標"（沒成立前按了只跳 closed: "尚未開放"）
 *        act 的 do：phone = 打開手機；app = 打開手機的某個 App（app: "map"）；map = 風格方塊裡的地圖（hub.map）；
 *                   scene = 播劇情（scenes: [{ id, if }]，播第一個條件成立、還沒看過的；都看過 = 顯示 empty）；
 *                   wish = 傾聽祈願（hub.wishes）；people = 人物資訊
 *     tasks: [ { id, title, hint, if: 條件, done: 條件, pin: true = 核心任務（一直置頂）, also: true = 跟當前任務一起顯示 } ],   // 當前任務 = 第一個 if 成立、done 還不成立的
 *     talk: "一行一句" 或 [{ text, if }], talkName: "將太郎",   // 點主畫面背景 → 上面跳出一句（隨機）
 *     map: { places: { p1: { … } } },               // 瀏覽地圖（見 openMap 上面）
 *     people: { m1: { … } },                        // 人物資訊卡＋詳情頁（見 openPeople 上面）
 *     wishes: [ { cast: "m1", text: "希望……", if: 條件, scene: "劇情 id" } ],
 *     text: { … }                                  // 介面上的字（見下面 T()）
 *   }
 * ========================================================= */
(function () {
  'use strict';

  var KEY = 'riiiize-hub';   // { form, seenTask }
  function D() { return window.SITE_DATA || {}; }
  function H() { return D().hub || {}; }
  function G() { return window.GAME; }
  function S() { return window.SOSHO; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function store(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function ok(c) { return c == null || !G() || !G().check || G().check(c); }
  function hints() { return H().hints !== false; }   // hub.hints: false = 不顯示淺色說明小字
  function on() { var f = H().forms; return !!(f && f.length); }
  function T() {
    var d = {
      task: '任務', people: '人物', save: '存檔', settings: '設定', form: '{name}型態', change: '型態轉換', changeSub: '',
      pick: '要變成哪個型態？', pickHint: '每個型態能做的事不一樣', now: '現在', close: '關閉',
      taskNow: '當前任務', taskCore: '核心任務', taskNone: '目前沒有任務', taskDone: '完成的任務', hint: '提示：',
      wish: '傾聽祈願', wishNone: '現在沒有人在祈禱。', wishAsk: '這是誰的祈願？', wishDunno: '不知道', wishActAsk: '要怎麼做？', wishNothing: '什麼都不做。', wishMore: '還有 {n} 則祈願', wishNext: '繼續聽', wishEnd: '好', wishMemo: '祈願筆記', wishGuessed: '我猜：', wishDid: '我做了：', am: '上午', pm: '下午', peopleTitle: '人物', bday: '{m}月{d}日', memories: '回憶', memTitle: '和{name}的回憶', memLocked: '？？？', memNone: '還沒有回憶。', collectNone: '還沒有收集到。', map: '瀏覽地圖', toTitle: '標題', toTitleRow: '回到標題', mapGo: '過去看看', mapEmpty: '這裡沒有人。',
      saveTitle: '存檔', slot: '存檔 {n}', empty: '空的', saveHere: '存檔', loadHere: '讀檔', saved: '已存檔', overwrite: '要覆蓋這個存檔嗎？', loadAsk: '要讀取這個存檔嗎？目前沒存的進度會不見。',
      setTitle: '設定', secGame: '遊戲', secMe: '個人', secCollect: '收藏', secOther: '其他',
      sound: '音效', buzz: '震動', lang: '文字', langTw: '繁體', langCn: '简体', name: '玩家名字', rename: '改名字',
      replay: '劇情回想', cg: 'CG 圖鑑', gallery: '結局圖鑑', dev: '開發者', version: '版本', restart: '重新開始', restartAsk: '要重新開始嗎？所有進度都會清除（存檔會留著）。',
      back: '主畫面', empty2: '現在沒有可以做的事。'
    }, t = H().text || {};
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function forms() { return H().forms || []; }
  var asForm = null;   // formAlert 用：暫時當作是這個型態（看那個型態的地圖有沒有紅點）
  function form() { if (asForm) return asForm; var id = load().form, f = forms(); return f.filter(function (x) { return x.id === id; })[0] || f[0]; }
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }
  function sayOf(f) {
    var s = f.say;
    if (Array.isArray(s)) { var x = s.filter(function (y) { return y && ok(y.if) && (!y.when || when(y.when, f)); })[0]; return x ? x.text : ''; }
    return s || '';
  }
  /* say 的 when（可不寫）：wish = 有人在祈禱；talk = 這個型態的「播劇情」按鈕有還沒看過的劇情；map = 地圖上有紅點；phone = 手機有未讀訊息 */
  function when(k, f) {
    if (k === 'wish') return wishes().length > 0;
    if (k === 'talk') return (f.acts || []).some(function (a) { return a.do === 'scene' && actScenes(a).length; });
    if (k === 'map') return mapPlaces().some(placeNew);
    if (k === 'phone') { var K = window.SOSHO_KAKAO; return !!(K && K.unreadList && K.unreadList().length); }
    return true;
  }
  function inSet(k) { return [].concat(H().inSettings || []).indexOf(k) >= 0; }   // hub.inSettings: ["save", "title"] = 這些按鈕不放右邊，改放在設定裡
  function setHide(k) { return [].concat(H().settingsHide || []).indexOf(k) >= 0; }   // hub.settingsHide: ["replay", "gallery"] = 設定裡先不顯示這些
  function formOpen(f) { return f.open == null || ok(f.open); }   // 型態寫 open: 條件 = 條件成立才能切換（沒成立：變灰，點了顯示 lockText）
  // hub.tasksEnd: 條件 = 成立後（例如玩到結局）所有任務都算完成；任務寫 fail: 條件 = 完成時打叉（例如核心任務沒達成）
  function tasksOver() { return H().tasksEnd != null && ok(H().tasksEnd); }
  function live(x) { return !tasksOver() && ok(x.if) && !(x.done != null && ok(x.done)); }
  function task() { return (H().tasks || []).filter(function (x) { return !x.pin && live(x); })[0] || null; }
  // also: true = 跟當前任務一起顯示（同時有兩個以上的當前任務）
  function alsoTasks(tk) { return (H().tasks || []).filter(function (x) { return x !== tk && x.also && !x.pin && live(x); }); }
  function pinned() { return (H().tasks || []).filter(function (x) { return x.pin && live(x); }); }   // pin: true = 核心任務，一直置頂
  function doneTasks() {
    if (tasksOver()) { var seenT = {}; return (H().tasks || []).filter(function (x) { if (seenT[x.title]) return false; seenT[x.title] = 1; return true; }); }   // 同名的任務只列一次
    return (H().tasks || []).filter(function (x) { return x.done != null && ok(x.if) && ok(x.done); }); }
  function wishes() { return (H().wishes || []).filter(function (x, i) { return ok(x.if) && !(WG() && S() && S().hasFlag(wishKey(x, i))); }); }
  /* ---- 猜猜是誰的祈願（hub.wishGame，可不寫；沒寫 = 原本的祈願清單）----
   *   wishGame: { right: "猜對的一句", wrong: "猜錯／不知道的一句", dunno: "不知道", ask: "這是誰的祈願？", actAsk: "要怎麼做？",
   *     more: "還有 {n} 則祈願", noMore: true（不顯示還有幾則）, next: "繼續聽", end: "好",
 *     random: true（已開放的祈願隨機出現，不照順序）, buttons: true（人名、動作改成一顆一顆分開的按鈕）,
   *     guess: ["m1", …]（可以猜的人，沒寫 = 所有祈願裡出現的人），
   *     goal: 3（猜對幾次＝完成；goalBy: "answered" = 改算回答了幾則，猜對猜錯都算）, doneFlag: "dog_open"（完成時記下的旗標）, doneCard: { title, lines, ok }（完成時跳出的方塊）, doneScene: "劇情 id"（按 OK 後接著播這段劇情，沒寫 = 不播）,
   *     memo: { title: "祈願筆記" }（聽完記在同一篇備忘錄；沒寫 = 不記）, dot: true（有沒聽過的祈願 → 按鈕、型態轉換出現小紅點） }
   *   wishes 的每一則：{ id, cast: "答案是誰", text: "祈願", if: 條件, hint: "猜完後的暗示句（不公布答案）",
   *     acts: [ { text: "行動", stat: "aff" 或 "pair", n: 1（祈願主人的好感度／親密值加幾）, effects: { … }（其他效果）, result: "結果" } ] }
   *   一次聽一則；做完一個行動才算聽過（之後不再出現），中途按 ✕ 離開 = 下次重新聽這一則 */
  function WG() { return H().wishGame || null; }
  // 小紅點：wishGame.dot = 有還沒聽過的祈願 → 「傾聽祈願」按鈕、有這個按鈕的型態（型態轉換）都有紅點
  function wishDot(a) { return !!(WG() && WG().dot && a && (a.do === 'wish' || a.do === 'menu' && (a.items || []).some(function (x) { return x && x.do === 'wish'; })) && wishes().length); }
  // 選單（do: "menu"）：方塊裡放好幾個按鈕，items: [{ label, sub, do, … }]（do 跟型態按鈕一樣，例：wish 傾聽祈願、catch 蒐集祈願小遊戲）
  function openMenu(a) {
    var its = (a.items || []).filter(function (x) { return x && x.label; });
    // side: true = 按鈕左右並排（跟「離開／再想想」一樣的按鈕），不排成清單
    var w = a.side ? pop('<h3>' + esc(a.title || a.label || '') + '</h3><div class="hub-mrow" style="display:flex;gap:12px;margin-top:6px">' + its.map(function (x, i) {
      return '<button type="button" class="mg-sub" style="flex:1;position:relative" data-hub-mi="' + i + '">' + esc(x.label) + (wishDot(x) ? '<i class="hub-dot"></i>' : '') + '</button>';
    }).join('') + '</div>', 'hub-menu') : pop('<h3>' + esc(a.title || a.label || '') + '</h3><div class="hub-list">' + its.map(function (x, i) {
      return '<button type="button" class="hub-row" data-hub-mi="' + i + '"><span><b>' + esc(x.label) + '</b>' + (x.sub && hints() ? '<small>' + esc(x.sub) + '</small>' : '') + '</span>' + (wishDot(x) ? '<i class="hub-dot"></i>' : '') + '</button>';
    }).join('') + '</div>', 'hub-menu');
    w.addEventListener('click', function (e) { var b = e.target.closest('[data-hub-mi]'); if (!b) return; w.remove(); act(its[+b.dataset.hubMi]); });
  }
  // hub.actDot: true = 「播劇情」按鈕有還沒看過的劇情、「打開地圖」地圖上有紅點 → 按鈕也出現小紅點（型態轉換只看播劇情）
  // hub.phoneDot: true = 手機有 App 紅點（未讀訊息、新貼文）→ 「查看手機」按鈕（和型態轉換）出現小紅點
  var phoneTimer = null;
  function phoneNew() { return !!(H().phoneDot && window.SOSHO && window.SOSHO.anyNew && window.SOSHO.anyNew()); }
  function actDot(a, other) { if (a && a.do === 'phone') return (a.open == null || ok(a.open)) && phoneNew(); if (!H().actDot || !a) return false; if (a.do === 'scene') return actScenes(a).length > 0; if (a.do === 'map' && !other) return mapPlaces().some(placeNew); return false; }
  // hub.formMapDot: true = 別的型態「打開地圖」有紅點（那個型態的小插曲、劇情）→ 型態轉換、選型態的方塊也出現紅點
  function formMapNew(x) { if (!H().formMapDot || !(x.acts || []).some(function (a) { return a && a.do === 'map'; })) return false; asForm = x; try { return mapPlaces().some(placeNew); } finally { asForm = null; } }
  function formAlert(x) { if (!formOpen(x)) return false;   // 還沒開放的型態不會有紅點
    return (x.alert != null && ok(x.alert)) || (x.acts || []).some(wishDot) || (x.acts || []).some(function (a) { return actDot(a, true); }) || formMapNew(x); }
  function wishKey(x, i) { return 'wish_' + (x.id || ('w' + (H().wishes || []).indexOf(x))); }
  function wishAnswered() { var n = 0; (H().wishes || []).forEach(function (x, i) { if (S() && S().hasFlag(wishKey(x, i))) n++; }); return n; }
  function wishRight() { var n = 0; (H().wishes || []).forEach(function (x, i) { if (S() && S().hasFlag(wishKey(x, i) + '_ok')) n++; }); return n; }
  function wishMemo(x, who, act) {
    var m = WG().memo; if (!m || !S()) return;
    memoAdd('wish-memo', m.title || T().wishMemo, '\n\n「' + (x.text || '') + '」\n' + (m.guess || T().wishGuessed) + who + '\n' + (m.did || T().wishDid) + act);
  }
  /* 地點小插曲記進備忘錄：hub.mini.<種類>.memo: { title: "筆記名", place: "地點：", text: "紀錄：" }
   *   miniScenes 裡寫 { id: "劇情 id", memo: "要記的句子" }：看完那則 → 在同一篇備忘錄後面加上「地點：學校／紀錄：句子」 */
  function miniMemo(k, p, sc) {
    var m = ((H().mini || {})[k] || {}).memo; if (!m || !sc || !sc.memo) return;
    memoAdd('mini-memo-' + k, m.title || '', '\n\n' + (m.place != null ? m.place : '') + (p && p.name || '') + '\n' + (m.text != null ? m.text : '') + sc.memo);
  }
  function memoAdd(id, title, add) {
    if (!S()) return;
    var K = 'riiiize-notes', st = S().load(K, null) || {}, t = new Date().getTime();
    st.created = st.created || []; st.edits = st.edits || {}; st.deleted = st.deleted || {};
    var g = G() && G().date ? G().date() : new Date(), date = g.getFullYear() + '年' + (g.getMonth() + 1) + '月' + g.getDate() + '日';
    var c = G() && G().clock ? G().clock() : new Date(), hh = c.getHours(), tm = (hh < 12 ? T().am : T().pm) + ' ' + (hh % 12 || 12) + ':' + String(c.getMinutes()).padStart(2, '0');
    var n = st.created.filter(function (y) { return y.id === id; })[0];
    if (!n || st.deleted[id]) { st.created = st.created.filter(function (y) { return y.id !== id; }); delete st.deleted[id]; delete st.edits[id]; n = { id: id, text: title, date: date, time: tm, ts: t, game: true }; st.created.push(n); }   // game = 遊戲寫的（notes.rich 時照 iPhone 顯示）
    var e = st.edits[id] || n; e.text = (e.text || '') + add; e.ts = t; e.date = date; e.time = tm; n.ts = t;
    S().save(K, st);
  }
  function openWishGame() {
    var t = T(), g = WG();
    function names() {
      var ids = g.guess || (H().wishes || []).map(function (x) { return x.cast; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
      return ids.map(function (id) { var c = castOf(id); return { id: id, name: c ? c.name : id }; });
    }
    function rows(a, cols) {   // wishGame.buttons: true → 一顆一顆分開的按鈕（跟其他按鈕一樣）；cols: 2 = 兩欄（最後一顆單數時佔滿一行）
      if (g.buttons) return '<div class="hub-wbtns' + (cols === 2 ? ' hub-wbtns2' : '') + '">' + a.map(function (r, i) { return '<button type="button" class="mg-sub" data-hub-w="' + i + '">' + esc(r) + '</button>'; }).join('') + '</div>';
      return '<div class="hub-list">' + a.map(function (r, i) { return '<button type="button" class="hub-row" data-hub-w="' + i + '"><span><b>' + esc(r) + '</b></span></button>'; }).join('') + '</div>'; }
    var head = '<h3>' + esc(t.wish) + '</h3>', w = null;
    function box(html, cls, on, noX) {
      if (w) w.remove();
      w = pop(html, cls, noX);
      w.addEventListener('click', function (e) { var b = e.target.closest('[data-hub-w],[data-hub-ok]'); if (b) on(b.dataset.hubW != null ? +b.dataset.hubW : -1); });
    }
    function next() {
      var all = wishes(), ns = names();
      // mustAct: true = 猜完人就一定要選完動作才能離開（選動作時沒有 ✕）；中途關掉遊戲，下次直接回到選動作，不能重猜
      var pend = g.mustAct && all.filter(function (y) { return S() && S().hasFlag(wishKey(y) + '_g'); })[0];
      if (pend) { var pk = ns.filter(function (n) { return S().hasFlag(wishKey(pend) + '_gp_' + n.id); })[0]; act(pend, pk, S().hasFlag(wishKey(pend) + '_gok')); return; }
      var x = g.random ? all[Math.floor(Math.random() * all.length)] : all[0];
      if (!x) { if (w) w.remove(); w = null; if (!wishes().length && !arguments.length) wishNone(); return; }
      SFX('wish');
      box(head + '<div class="hub-tk hub-card-lines"><p>「' + esc(x.text || '') + '」</p></div><p class="hub-h">' + esc(g.ask || t.wishAsk) + '</p>' +
        rows(ns.map(function (n) { return n.name; }).concat([g.dunno || t.wishDunno]), 2), '', function (i) {
        if (i < 0) return;
        var pick = ns[i], right = !!pick && pick.id === x.cast;
        SFX(right ? 'right' : 'wrong');
        if (g.mustAct) { var k0 = wishKey(x); S().setFlag(k0 + '_g'); if (right) S().setFlag(k0 + '_gok'); if (pick) S().setFlag(k0 + '_gp_' + pick.id); }
        act(x, pick, right);
      });
    }
    function act(x, pick, right) {
        var acts = x.acts && x.acts.length ? x.acts : [{ text: g.none || t.wishNothing }];
        box(head + '<div class="hub-tk hub-card-lines"><p>' + esc(right ? (g.right || '') : (g.wrong || '')) + '</p>' + (x.hint ? '<p>' + esc(x.hint) + '</p>' : '') + '</div>' +
          '<p class="hub-h">' + esc(g.actAsk || t.wishActAsk) + '</p>' + rows(acts.map(function (a) { return a.text || ''; })), '', function (j) {
          var a = acts[j]; if (!a) return;
          var k = wishKey(x);
          // stat: "aff"（好感度）／"pair"（和將太郎的親密值，peopleStats.focus）, n: 加幾 = 祈願主人的數值（SORT 用這個寫）；effects = 其他效果
          var fx = a.effects ? JSON.parse(JSON.stringify(a.effects)) : {};
          if (a.stat && +a.n) { var f0 = ((D().game || {}).peopleStats || {}).focus || 'm1', who = a.stat === 'pair' ? f0 + '-' + x.cast : x.cast; fx[a.stat] = fx[a.stat] || {}; fx[a.stat][who] = (+fx[a.stat][who] || 0) + +a.n; }
          if (G() && Object.keys(fx).length) G().apply(fx);
          if (right) S().setFlag(k + '_ok');
          S().setFlag(k);
          wishMemo(x, pick ? pick.name : (g.dunno || t.wishDunno), a.text || '');
          var goal = +g.goal || 0, done = goal && (g.goalBy === 'answered' ? wishAnswered() : wishRight()) >= goal && !(g.doneFlag && S().hasFlag(g.doneFlag)) && !S().hasFlag('wish_done');
          var left = wishes().length;
          function after() {
            if (done) { S().setFlag('wish_done'); if (g.doneFlag) S().setFlag(g.doneFlag); if (w) w.remove(); w = null;
              popCard(g.doneCard || { title: '★', lines: [] }, function () { if (g.doneScene && window.STORY && (D().scenes || {})[g.doneScene]) { window.STORY.play(g.doneScene, function () { render(); }); return; } render(); if (left) next(1); }); SFX('power'); return; }
            if (left) next(1); else { if (w) w.remove(); w = null; render(); }
          }
          if (!a.result) { after(); return; }
          box(head + '<div class="hub-tk hub-card-lines"><p>' + esc(a.result) + '</p></div>' + (left && !g.noMore ? '<p class="hub-h">' + esc(fmt(g.more || t.wishMore, { n: left })) + '</p>' : '') +
            '<button type="button" class="hub-card-ok" data-hub-ok>' + esc(left ? (g.next || t.wishNext) : (g.end || t.wishEnd)) + '</button>', 'hub-card', function () { after(); });
        }, !!g.mustAct);
    }
    next();
  }
  function castOf(id) { return (D().cast || []).filter(function (c) { return c.id === id; })[0]; }

  var ICON = {
    task: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4"/></svg>',
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c3 0 5 2 5 5"/></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M5 5h14v15l-7-4-7 4z"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    title: '<svg viewBox="0 0 24 24"><path d="M10 7L5 12l5 5M5 12h9a5 5 0 0 1 0 10h-2"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/></svg>'
  };

  var el = null;
  function phone() { return document.getElementById('phone'); }
  function render() {
    if (!el) return;
    var t = T(), f = form(), tk = task(), st = load();
    var btn = H().btnImg || (D().title || {}).btnImg;
    if (btn) el.style.setProperty('--hub-btn', 'url("' + abs(btn) + '")');
    if (H().bg) el.style.setProperty('--hub-bg', 'url("' + abs(H().bg) + '")');
    el.classList.toggle('hub-gbar', H().barStyle === 'glass');
    el.classList.toggle('hub-numnear', !!H().barNumNear);   // barNumNear: true = 數值條後面的數字靠近條   // barStyle: "glass" = 人物的數值條用標題頁讀取條的樣子（方格玻璃＋星星）
    var alertOther = forms().some(function (x) { return x !== f && formAlert(x); });
    var say = sayOf(f);
    el.innerHTML =
      '<div class="hub-side">' +
        [['task', t.task, taskNew(st, tk)], ['people', t.people], ['save', t.save], ['settings', t.settings]].concat(H().titleBtn && window.TITLE ? [['title', t.toTitle]] : []).filter(function (b) { return !inSet(b[0]); }).map(function (b) {
          return '<button type="button" class="hub-rb" data-hub="' + b[0] + '">' + ICON[b[0]] + '<span>' + esc(b[1]) + '</span>' + (b[2] ? '<i class="hub-dot"></i>' : '') + '</button>';
        }).join('') +
      '</div>' +
      '<div class="hub-me"><div class="hub-lb">' + (f.label ? esc(f.label).replace(/★/g, '<i>★</i>') : '<i>★</i> ' + esc(fmt(t.form, { name: f.name || '' }))) + '</div>' +
        '<div class="hub-pic">' + (f.image ? '<img src="' + esc(f.image) + '" alt="">' : '') + '</div>' +
        (say ? '<div class="hub-say">' + esc(say) + '</div>' : '') + '</div>' +
      '<div class="hub-acts">' +
        (f.acts || []).map(function (a, i) {
          return '<button type="button" class="hub-btn" data-hub-act="' + i + '"><b>' + esc(a.label || '') + '</b>' + (a.sub && hints() ? '<small>' + esc(a.sub) + '</small>' : '') + (wishDot(a) || actDot(a) ? '<i class="hub-dot"></i>' : '') + '</button>';
        }).join('') +
        (forms().length > 1 ? '<button type="button" class="hub-btn hub-sw" data-hub="change"><b>' + esc(t.change) + '</b>' +
          (hints() ? '<small>' + esc(t.changeSub || forms().map(function (x) { return x.name; }).join('・')) + '</small>' : '') + (alertOther ? '<i class="hub-dot"></i>' : '') + '</button>' : '') +
      '</div>';
    if (H().phoneDot) { clearInterval(phoneTimer); phoneTimer = setInterval(function () {   // 主畫面開著時有新訊息進來 → 紅點跟著出現
      if (!el.isConnected || el.hidden) return;
      [].forEach.call(el.querySelectorAll('[data-hub-act]'), function (b) { var a = (f.acts || [])[+b.dataset.hubAct]; if (!a || a.do !== 'phone') return; var d = b.querySelector('.hub-dot'), on = actDot(a);
        if (on && !d) { d = document.createElement('i'); d.className = 'hub-dot'; b.appendChild(d); } else if (!on && d) d.remove(); }); }, 1500); }
    if (H().gates) setTimeout(gates, 0);
  }
  /* 主畫面開著時：iPhone 從左邊滑（瀏覽器的「上一頁」）不會滑回手機畫面
   * 先多放一筆一樣網址的紀錄；被滑回去就再放一筆，畫面不動（劇情播放中也一樣） */
  var guarded = false;
  function guardBack() {
    if (!guarded) {
      guarded = true;
      window.addEventListener('popstate', function () {
        if (el && el.parentNode && (phone().classList.contains('hub-on') || document.querySelector('.vn.show'))) { try { history.pushState({ hubGuard: 1 }, '', location.href); } catch (e) {} }
      });
    }
    if (!(history.state && history.state.hubGuard)) { try { history.pushState({ hubGuard: 1 }, '', location.href); } catch (e) {} }
  }
  function show() {
    // 劇情播到一半就關掉／存檔：按「繼續」或讀檔後從那一句接著播，播完才回主畫面
    var rs = window.STORY && window.STORY.pending && window.STORY.pending();
    if (rs) { hide(); window.STORY.resume(rs, function () { show(); againIf(); }); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'hub';
      el.addEventListener('click', onClick);
      phone().appendChild(el);
    }
    var lk = document.getElementById('lock'); if (lk) lk.remove();
    phone().classList.remove('locked');
    phone().classList.add('hub-on');
    guardBack();
    phone().classList.toggle('hub-nopull', !!H().noPull);   // noPull: true = 主畫面上往下滑不會拉出手機的通知中心
    el.hidden = false;
    var bk = phone().querySelector('.hub-back'); if (bk) bk.remove();
    render();
  }
  function hide() { if (el) el.hidden = true; phone().classList.remove('hub-on'); }

  /* ---- 彈出的方塊 ---- */
  // 劇情裡跳出的方塊（蓋在劇情上，沒有關閉按鈕）：host = 外層 .hub.hub-float
  function floatPop(html, cls) {
    var host = phone().lastElementChild, w = document.createElement('div');
    w.className = 'hub-pop-wrap';
    w.innerHTML = '<div class="hub-pop ' + (cls || '') + '">' + html + '</div>';
    w.addEventListener('click', function (e) { e.stopPropagation(); });
    host.appendChild(w);
    return w;
  }
  function SFX(k) { if (window.SOSHO_BGM) window.SOSHO_BGM.sfx(k); }   // 音效（data.js 的 game.sounds；沒寫就不響）
  function pop(html, cls, noX) {   // noX: true = 沒有 ✕，點外面也不會關（一定要選一個）
    SFX('pop');
    var w = document.createElement('div');
    w.className = 'hub-pop-wrap';
    if (H().noneCenter && /^<p class="hub-none">[^<]*<\/p>$/.test(html)) cls = (cls || '') + ' hub-solo';   // noneCenter: true = 只有一句話的方塊（例：將太郎睡著了。）字放在方塊正中間
    var xb = noX ? '' : '<button type="button" class="hub-x" data-hub-x aria-label="' + esc(T().close) + '">✕</button>';
    if (H().closeBelow) { w.classList.add('hub-xbelow'); w.innerHTML = '<div class="hub-pop ' + (cls || '') + '">' + html + '</div>' + xb; }   // closeBelow: true = 叉叉放在方塊下方（不擋到右上角的星星）
    else w.innerHTML = '<div class="hub-pop ' + (cls || '') + '">' + xb + html + '</div>';
    w.addEventListener('click', function (e) { if (!noX && (e.target === w || e.target.closest('[data-hub-x]'))) { w.remove(); if (H().gates) setTimeout(gates, 0); } });
    el.appendChild(w);
    return w;
  }
  // fade: 數字（毫秒）= 從地圖進入地點劇情時，畫面先慢慢暗下再亮起（沒寫 = 直接切換）
  function fade(fn) {
    var ms = +H().fade || 0; if (!ms) { fn(); return; }
    var c = document.createElement('div'); c.className = 'hub-fade';
    c.style.transitionDuration = (ms / 2) + 'ms';
    phone().appendChild(c); void c.offsetWidth; c.classList.add('on');
    setTimeout(function () { fn(); phone().appendChild(c); void c.offsetWidth; c.classList.remove('on'); setTimeout(function () { c.remove(); }, ms / 2 + 50); }, ms / 2);
  }
  function openChange() {
    var t = T(), cur = form();
    var w = pop('<h3>' + esc(t.pick) + '</h3>' + (hints() ? '<p class="hub-h">' + esc(t.pickHint) + '</p>' : '') + '<div class="hub-chs">' +
      forms().map(function (f) {
        return '<button type="button" class="hub-ch' + (f === cur ? ' on' : '') + (formOpen(f) ? '' : ' off') + '" data-hub-form="' + esc(f.id) + '">' +
          (f === cur ? '<span class="hub-now">' + esc(t.now) + '</span>' : '') + (f !== cur && formAlert(f) ? '<i class="hub-dot"></i>' : '') +
          '<div>' + (f.image ? '<img src="' + esc(f.image) + '" alt="">' : '') + '</div><b>' + esc(f.name) + '</b>' +
          (hints() ? '<small>' + esc(f.short || (f.acts || []).map(function (a) { return a.label; }).join('・')) + '</small>' : '') + '</button>';
      }).join('') + '</div><p class="hub-lockmsg" hidden></p>', 'hub-pick');
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hub-form]'); if (!b) return;
      var lf = forms().filter(function (x) { return x.id === b.dataset.hubForm; })[0];
      if (lf && !formOpen(lf)) { var m = w.querySelector('.hub-lockmsg'); m.textContent = lf.lockText || ''; m.hidden = !lf.lockText; m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); return; }   // 還沒開放的型態：變灰，點了跳一句 lockText
      var st = load(); st.form = b.dataset.hubForm; store(st);
      w.remove(); render(); SFX('form');
    });
  }
  // 任務的小紅點：現在顯示的任務（當前＋also 一起顯示的）有沒看過的就亮；打開任務 = 全部算看過
  function shownTasks(tk) { return tk ? [tk].concat(alsoTasks(tk)) : []; }
  function taskNew(st, tk) { var sn = st.seenTasks || (st.seenTask ? [st.seenTask] : []); return shownTasks(tk).some(function (x) { return sn.indexOf(x.id) < 0; }); }
  function openTask() {
    var t = T(), tk = task(), dn = doneTasks(), st = load();
    if (tk) { var sn = st.seenTasks || (st.seenTask ? [st.seenTask] : []); shownTasks(tk).forEach(function (x) { if (sn.indexOf(x.id) < 0) sn.push(x.id); }); st.seenTasks = sn; st.seenTask = tk.id; store(st); render(); }
    pop('<h3>' + esc(t.task) + '</h3>' +
      pinned().map(function (x) { return '<div class="hub-tk hub-tk-pin"><small>' + esc(t.taskCore) + '</small><b>' + esc(x.title) + '</b>' + (x.hint ? '<p>' + esc(t.hint + x.hint) + '</p>' : '') + '</div>'; }).join('') +
      (tk ? [tk].concat(alsoTasks(tk)).map(function (x, i) { return '<div class="hub-tk">' + (H().taskPlain && i ? '' : '<small>' + esc(t.taskNow) + '</small>') + '<b>' + esc(x.title) + '</b>' + (x.hint ? '<p>' + esc(t.hint + x.hint) + '</p>' : '') + '</div>'; }).join('')
          : '<p class="hub-none">' + esc(t.taskNone) + '</p>') +
      (dn.length ? '<div class="hub-sec">' + esc(t.taskDone) + '</div><div class="hub-done">' + dn.map(function (x) { var no = x.fail != null && ok(x.fail); return '<div' + (no ? ' class="hub-fail"' : '') + '><span>' + (no ? '✗' : '✓') + '</span>' + esc(x.title) + '</div>'; }).join('') + '</div>' : ''), H().taskPlain ? 'hub-tasks-plain' : '');   // hub.taskPlain: true = 只有核心任務有框，當前任務不包框、「當前任務」只寫一次
  }
  /* ---- 人物（hub.people 有寫 = 資訊卡＋詳情頁；沒寫 = 簡單列表） ----
   *   people: { m1: { card: "圖", cardY: 26, cardZoom: 64, sec: "分組標題", title: "卡片上的名字",
   *                   full: "全名", tags: "二年級、籃球社", intro: "簡介", bg: "詳情頁的圖（沒寫 = 用 card）",
   *                   stats: [ { label: "好感度", kind: "aff" | "pair" | "vars", id: "m2" 或 "m1-m2", max: 100, color: "mint" } ],
   *                   mem: true, memories: ["劇情 id" 或 { scene, title }] } }   // mem = 有「回憶」按鈕；看過的劇情可以重看（回想模式，不改進度）
   */
  function peopleList() {
    var P = H().people || {};
    return (D().cast || []).filter(function (c) { return P[c.id] && !P[c.id].hide; }).map(function (c) { return { c: c, p: P[c.id] }; });
  }
  function statBars(p, cls) {
    var st = p.stats || []; if (!Array.isArray(st)) st = Object.keys(st).sort().map(function (k) { return st[k]; });
    return st.filter(function (x) { return x && x.label; }).map(function (x) {
      var v = G() ? G().stat(x.kind || 'aff', x.id) : 0, mx = +x.max || 100;
      return '<div class="hub-bar' + (x.color === 'mint' ? ' mint' : '') + (cls ? ' ' + cls : '') + '"><span>' + esc(x.label) + '</span><u style="--v:' + Math.max(0, Math.min(100, v / mx * 100)) + '%;--p:' + Math.max(0, Math.min(1, v / mx)) + '"></u><em>' + v + (H().barStyle === 'glass' && x.max ? '/' + mx : '') + '</em></div>';
    }).join('');
  }
  function cardBg(p) {
    if (!p.card) return '';
    var y = p.cardY != null && p.cardY !== '' ? +p.cardY : 30, z = p.cardZoom != null && p.cardZoom !== '' ? +p.cardZoom : 64;
    return ' style="background-image:url(&quot;' + esc(abs(p.card)) + '&quot;);background-size:' + z + '% auto;background-position:right ' + y + '%"';
  }
  function openPeople() {
    if (!peopleList().length) return openPeopleOld();
    var t = T(), sec = null;
    var w = pop('<h3>' + esc(t.peopleTitle) + '</h3><div class="hub-pc-list">' + peopleList().map(function (x) {
      var h = '';
      if ((x.p.sec || '') !== (sec || '')) { sec = x.p.sec || ''; if (sec) h += '<div class="hub-sec">' + esc(sec) + '</div>'; }
      return h + '<button type="button" class="hub-pc' + (x.p.card ? '' : ' plain') + '" data-hub-pc="' + esc(x.c.id) + '"' + cardBg(x.p) + '><span class="hub-pc-t"><b>' +
        esc(x.p.title || x.c.short || x.c.name).replace(/ ?× ?/, '<i>×</i>') + '</b>' + statBars(x.p) + '</span><span class="hub-pc-ar">›</span></button>';
    }).join('') + '</div>', 'hub-tall hub-people');
    w.addEventListener('click', function (e) { var b = e.target.closest('[data-hub-pc]'); if (b) openPerson(b.dataset.hubPc); });
  }
  function bdText(c) { var m = /^(\d{1,2})-(\d{1,2})$/.exec(c.birthday || ''); return m ? fmt(T().bday, { m: +m[1], d: +m[2] }) : ''; }
  function openPerson(id) {
    var t = T(), c = castOf(id), p = (H().people || {})[id]; if (!c || !p) return;
    var tags = [bdText(c)].concat(String(p.tags || '').split(/[、,，\n]+/)).map(function (s) { return s.trim(); }).filter(Boolean);
    var mem = [].concat(p.memories || []).map(function (m) { return typeof m === 'string' ? { scene: m } : m; }).filter(function (m) { return m && (D().scenes || {})[m.scene]; });
    var d = document.createElement('div');
    d.className = 'hub-det';
    var bg = p.bg || p.card;
    d.innerHTML = (bg ? '<div class="hub-det-bg" style="background-image:url(&quot;' + esc(abs(bg)) + '&quot;)"></div>' : '') +
      '<button type="button" class="hub-det-back" data-hub-dback>‹ ' + esc(t.peopleTitle) + '</button>' +
      '<div class="hub-det-card"><h2>' + esc(c.short || c.name) + (p.full ? '<small>' + esc(p.full) + '</small>' : '') + '</h2>' +
      (tags.length ? '<div class="hub-tags">' + tags.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' : '') +
      (p.intro ? '<p class="hub-intro">' + esc(p.intro) + '</p>' : '') + statBars(p, 'big') +
      (p.mem ? '<button type="button" class="hub-mem-btn" data-hub-mem><b>' + esc(t.memories) + '</b><small>' + mem.filter(function (m) { return seen(m.scene); }).length + ' / ' + mem.length + '</small></button>' : '') +
      '</div>';
    d.addEventListener('click', function (e) {
      if (e.target.closest('[data-hub-dback]')) { d.remove(); return; }
      if (e.target.closest('[data-hub-mem]')) openMemories(c, mem);
    });
    el.appendChild(d);
  }
  function openMemories(c, mem) {
    var t = T(), sc = D().scenes || {};
    var first = function (id) { var st = (sc[id] || []).filter(function (x) { return x && x.text; })[0]; return st ? (window.STORY.fill ? window.STORY.fill(st.text) : st.text) : id; };
    var w = pop('<h3>' + esc(fmt(t.memTitle, { name: c.short || c.name })) + '</h3>' + (mem.length ? '<div class="hub-list">' + mem.map(function (m) {
      var s = seen(m.scene);
      return '<button type="button" class="hub-row' + (s ? '' : ' hub-lock') + '"' + (s ? ' data-hub-replay="' + esc(m.scene) + '"' : '') + '><span><b>' + esc(s ? (m.title || first(m.scene)) : t.memLocked) + '</b></span>' + (s ? '<em>›</em>' : '') + '</button>';
    }).join('') + '</div>' : '<p class="hub-none">' + esc(t.memNone) + '</p>'));
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hub-replay]'); if (!b || !window.STORY) return;
      w.remove(); hide();
      window.STORY.replay(b.dataset.hubReplay, function () { show(); });
    });
  }
  function openPeopleOld() {
    var t = T(), ps = (D().game || {}).peopleStats || {}, aff = ps.aff || '好感度';
    var list = (D().cast || []).filter(function (c) { return !c.hideHub; });
    pop('<h3>' + esc(t.peopleTitle) + '</h3><div class="hub-list">' + list.map(function (c) {
      return '<div class="hub-row"><span><b>' + esc(c.name) + '</b>' + (c.bio || c.note ? '<small>' + esc(c.bio || c.note) + '</small>' : '') + '</span>' +
        '<em>' + esc(aff) + ' ' + (G() ? G().stat('aff', c.id) : 0) + '</em></div>';
    }).join('') + '</div>');
  }
  function wishNone() { pop('<p class="hub-none">' + esc(T().wishNone) + '</p>'); }
  function openWish() {
    if (WG()) { openWishGame(); return; }
    var t = T(), ws = wishes();
    var w = pop((!ws.length && H().wishNoTitle ? '' : '<h3>' + esc(t.wish) + '</h3>') + (ws.length ? '<div class="hub-list">' + ws.map(function (x, i) {
      var c = castOf(x.cast);
      return '<button type="button" class="hub-row" data-hub-wish="' + i + '"><span><b>' + esc(c ? c.name : (x.who || '')) + '</b><small>' + esc(x.text || '') + '</small></span>' + (x.scene ? '<em>›</em>' : '') + '</button>';
    }).join('') + '</div>' : '<p class="hub-none">' + esc(t.wishNone) + '</p>'));
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hub-wish]'); if (!b) return;
      var x = ws[+b.dataset.hubWish]; if (!x || !x.scene) return;
      w.remove(); playScene(x.scene);
    });
  }
  function openSave() {
    var t = T(), g = G();
    var w = pop('<h3>' + esc(t.saveTitle) + '</h3><div class="hub-list hub-slots"></div>', 'hub-tall');
    function paint() {
      var s = g.saves(), rows = '';
      for (var i = 1; i <= g.slots(); i++) {
        var sl = s.slots[i], m = sl && sl.meta;
        rows += '<div class="hub-row"><span><b>' + esc(fmt(t.slot, { n: i })) + '</b><small>' + esc(m ? (m.savedAt || m.date || '') : t.empty) + '</small></span>' +
          '<span class="hub-two"><button type="button" data-hub-save="' + i + '">' + esc(t.saveHere) + '</button>' +
          (m ? '<button type="button" data-hub-load="' + i + '">' + esc(t.loadHere) + '</button>' : '') + '</span></div>';
      }
      w.querySelector('.hub-slots').innerHTML = rows;
    }
    paint();
    w.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-hub-save]'))) {
        var id = +b.dataset.hubSave;
        var doSave = function () { g.save(id); if (S() && S().toast) S().toast(t.saved); paint(); };
        if (g.saves().slots[id]) ask(t.overwrite, doSave); else doSave();
        return;
      }
      if ((b = e.target.closest('[data-hub-load]'))) { var li = +b.dataset.hubLoad; ask(t.loadAsk, function () { g.load(li); }); }
    });
  }
  function openSettings() {
    var t = T(), snd = window.SOSHO_SOUND, lang = window.SOSHO_LANG, pl = {};
    try { pl = JSON.parse(localStorage.getItem('riiiize-player')) || {}; } catch (e) {}
    var buzz = S() && S().buzzOn ? S().buzzOn() : true, dev = { name: (D().game || {}).author || 'dng', version: (D().game || {}).version || '' };
    var tg = function (k, v) { return '<button type="button" class="hub-tg' + (v ? ' on' : '') + '" data-hub-set="' + k + '"></button>'; };
    var go = function (k, label, val) { return '<button type="button" class="hub-row" data-hub-set="' + k + '"><span>' + esc(label) + '</span><em>' + esc(val || '') + ' ›</em></button>'; };
    var w = pop('<h3>' + esc(t.setTitle) + '</h3>' +
      '<div class="hub-sec">' + esc(t.secGame) + '</div><div class="hub-list">' +
        (inSet('save') ? go('save', t.save) : '') +
        '<div class="hub-row"><span>' + esc(t.sound) + '</span>' + tg('sound', !snd || snd.on()) + '</div>' +
        '<div class="hub-row"><span>' + esc(t.buzz) + '</span>' + tg('buzz', buzz) + '</div>' +
        (lang ? '<div class="hub-row"><span>' + esc(t.lang) + '</span><span class="hub-seg" data-noconv><button type="button" class="' + (lang.lang !== 'cn' ? 'on' : '') + '" data-hub-set="tw">' + esc(t.langTw) + '</button><button type="button" class="' + (lang.lang === 'cn' ? 'on' : '') + '" data-hub-set="cn">' + esc(t.langCn) + '</button></span></div>' : '') +
      '</div>' +
      '<div class="hub-sec">' + esc(t.secMe) + '</div><div class="hub-list">' + go('name', t.name, pl.name || '') + '</div>' +
      '<div class="hub-sec">' + esc(t.secCollect) + '</div><div class="hub-list">' + (window.SOSHO_COLLECT ? (setHide('replay') ? '' : go('replay', t.replay)) + (setHide('cg') ? '' : go('cg', t.cg)) : '') + (window.ENDING && !setHide('gallery') ? go('gallery', t.gallery) : '') + '</div>' +
      '<div class="hub-sec">' + esc(t.secOther) + '</div><div class="hub-list">' +
        (dev.name ? '<div class="hub-row"><span>' + esc(t.dev) + '</span><em>' + esc(dev.name) + '</em></div>' : '') +
        (dev.version ? '<div class="hub-row"><span>' + esc(t.version) + '</span><em>' + esc(dev.version) + '</em></div>' : '') +
        ((D().game || {}).links || []).filter(function (l) { return l && l.url; }).map(function (l) { return '<a class="hub-row" href="' + esc(l.url) + '" target="_blank" rel="noopener"><span>' + esc(l.label || '') + '</span><em>' + esc(l.text || '') + ' ›</em></a>'; }).join('') +   // game.links: [{ label: "前作", text: "sosho", url }]
        (inSet('title') && window.TITLE ? go('title', t.toTitleRow) : '') +
        '<button type="button" class="hub-row hub-red" data-hub-set="restart"><span>' + esc(t.restart) + '</span></button>' +
      '</div>', 'hub-tall');
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hub-set]'); if (!b) return;
      var k = b.dataset.hubSet;
      if (k === 'sound' && snd) { snd.toggle(); b.classList.toggle('on', snd.on()); if (window.BGM && window.BGM.sync) window.BGM.sync(); return; }
      if (k === 'buzz') { try { localStorage.setItem('riiiizeBuzz', S().buzzOn() ? 'off' : 'on'); } catch (er) {} b.classList.toggle('on', S().buzzOn()); if (S().buzzOn()) S().buzz([60]); return; }
      if ((k === 'tw' || k === 'cn') && lang) { if ((lang.lang === 'cn') !== (k === 'cn')) lang.toggle(); return; }
      if (k === 'name' && window.STORY) { w.remove(); window.STORY.askName(function () { openSettings(); }, function () { openSettings(); }, T().close); return; }
      if (k === 'replay' || k === 'cg' || k === 'gallery') { w.remove(); openCollect(k); return; }
      if (k === 'save') { w.remove(); openSave(); return; }
      if (k === 'title') { w.remove(); hide(); window.TITLE.show(function () { show(); againCards(); }); return; }
      if (k === 'restart') ask(t.restartAsk, function () {
        try { Object.keys(localStorage).forEach(function (x) { if (x.indexOf('riiiize-') === 0) localStorage.removeItem(x); }); } catch (er) {}
        location.href = location.pathname;
      });
    });
  }
  // 確認方塊：hub.askBox: true = 用遊戲裡的方塊（確定／取消），沒寫 = 瀏覽器原本的 confirm
  function ask(text, yes) {
    if (!H().askBox) { if (confirm(text)) yes(); return; }
    var t = T();
    var w = pop('<p class="hub-ask-t">' + esc(text) + '</p><div class="hub-ask-btns"><button type="button" data-hub-ask="1">' + esc(t.askYes || '確定') + '</button><button type="button" class="hub-ask-no" data-hub-ask="0">' + esc(t.askNo || '取消') + '</button></div>', 'hub-card hub-ask');
    var x = w.querySelector('.hub-x'); if (x) x.remove();
    w.addEventListener('click', function (e) { var b = e.target.closest('[data-hub-ask]'); if (!b) return; e.stopImmediatePropagation(); w.remove(); if (b.dataset.hubAsk === '1') yes(); }, true);
  }

  // hub.cgGlass: true = 圖鑑的 CG 用跟劇情「委託人照片」一樣的玻璃框打開，點任意處關掉
  function cgGlass(c) {
    if (!c || !c.image) return;
    var v = document.createElement('div');
    v.className = 'vn-card-photo hub-cgview';
    v.innerHTML = '<div class="vn-card-box vn-card-pic"><img src="' + esc(c.image) + '" alt=""></div>' +
      (c.text ? '<p class="hub-cgtext" style="margin:12px 18px 0;color:#fff;text-align:center;line-height:1.6;text-shadow:0 1px 4px rgba(0,0,0,.6)">' + esc(c.text) + '</p>' : '');   // CG 的 text：圖下面的一句話（沒寫 = 不顯示）
    v.addEventListener('click', function (e) { e.stopPropagation(); v.remove(); });
    phone().appendChild(v);
  }

  /* ---- 收藏：劇情回想、CG、結局（同風格的面板；「‹ 設定」回到設定，不會跑去手機） ---- */
  function openCollect(k, cat) {
    var t = T(), C = window.SOSHO_COLLECT, ct = C && C.text ? C.text() : {}, lk = ct.locked || '？？？', html = '', back = 'settings';
    var seenS = window.STORY && window.STORY.seenScenes ? window.STORY.seenScenes() : {};
    var row = function (attr, b, em, dis) { return '<button type="button" class="hub-row' + (dis ? ' hub-lock' : '') + '"' + (dis ? ' disabled' : ' ' + attr) + '><span><b>' + b + '</b></span><em>' + (em || '') + '</em></button>'; };
    // hub.replayList: [{ title, scene, parts: [["從標記", "到標記"]], seen: "scene#標記" }] = 劇情回想直接列這些（可以只回想劇情裡的一段）
    var RL = H().replayList;
    if (k === 'replay' && RL && RL.length) {
      var rkey = function (it) { return it.seen || (it.parts && it.parts[0] && it.parts[0][0] ? it.scene + '#' + it.parts[0][0] : it.scene); };
      // variants: [{ seen: "scene#標記", parts }] = 同一項有好幾個版本：回想播最近一次看過的那個
      var pickV = function (it) { var best = null; (it.variants || []).forEach(function (v) { var at = +seenS[v.seen] || 0; if (at && (!best || at > best.at)) best = { at: at, v: v }; }); return best && best.v; };
      var rseen = function (it) { return it.variants ? !!pickV(it) : [].concat(rkey(it)).some(function (x) { return seenS[x]; }); };   // seen 可以寫好幾個（任一個看過就打開）
      html = '<h3>' + esc(t.replay) + '</h3><p class="hub-h">' + RL.filter(rseen).length + ' / ' + RL.length + '</p><div class="hub-list hub-scroll">' + RL.map(function (it, i) {
        var open = rseen(it);
        return row('data-hub-rl="' + i + '"', esc(open ? it.title : lk), open ? '›' : '', !open);
      }).join('') + '</div>';
    } else if (k === 'replay' && C) {
      var groups = C.replayGroups().filter(function (g) { return g.items.length; });
      var cnt = function (g) { return g.items.filter(function (it) { return seenS[it.id]; }).length + ' / ' + g.items.length; };
      var g = cat != null ? groups[+cat] : null;
      if (g) {
        back = 'replay';
        html = '<h3>' + esc(g.title) + '</h3><p class="hub-h">' + esc(cnt(g)) + '</p><div class="hub-list hub-scroll">' + g.items.map(function (it) {
          var open = !!seenS[it.id], who = it.anon ? '' : it.who || it.label;
          return row('data-hub-rp="' + esc(it.id) + '" data-hub-rpbg="' + esc(it.bg || '') + '"', open ? esc(it.label) + (it.label && it.sub ? '　' : '') + esc(it.sub) : (who ? esc(who) + '　' : '') + lk, open ? '›' : '', !open);
        }).join('') + '</div>';
      } else {
        html = '<h3>' + esc(t.replay) + '</h3>' + (ct.replayNote && hints() ? '<p class="hub-h">' + esc(ct.replayNote) + '</p>' : '') +
          (groups.length ? '<div class="hub-list hub-scroll">' + groups.map(function (gr, i) { return row('data-hub-rcat="' + i + '"', esc(gr.title), esc(cnt(gr)) + ' ›'); }).join('') + '</div>' : '<p class="hub-none">' + esc(t.collectNone) + '</p>');
      }
    } else if (k === 'cg' && C) {
      var cs = window.STORY && window.STORY.cgSeen ? window.STORY.cgSeen() : {}, list = C.cgList();
      html = '<h3>' + esc(t.cg) + '</h3><p class="hub-h">' + list.filter(function (c) { return cs[c.id]; }).length + ' / ' + list.length + '</p>' +
        (list.length ? '<div class="hub-cg hub-scroll">' + list.map(function (c, i) {
          var open = !!cs[c.id];
          return '<button type="button" class="hub-cg-t"' + (open ? ' data-hub-cg="' + i + '"' : ' disabled') + '>' + (open ? '<img src="' + esc(c.thumb || c.image || '') + '" alt="" loading="lazy">' : '<span>' + esc(lk) + '</span>') + '<b>' + esc(open ? c.title || '' : lk) + '</b></button>';
        }).join('') + '</div>' : '<p class="hub-none">' + esc(t.collectNone) + '</p>');
    } else if (k === 'gallery' && window.ENDING && H().endingGrid && C) {   // hub.endingGrid: true = 結局圖鑑跟 CG 圖鑑一樣排成圖卡（用結局的 cg；沒有 cg 的結局不列）
      var eAll = window.ENDING.list(), eg = window.ENDING.gallery().endings || {}, cl = C.cgList(), eIds = Object.keys(eAll).filter(function (id) { return eAll[id].cg; });
      html = '<h3>' + esc(t.gallery) + '</h3><p class="hub-h">' + eIds.filter(function (id) { return eg[id]; }).length + ' / ' + eIds.length + '</p>' +
        (eIds.length ? '<div class="hub-cg hub-scroll">' + eIds.map(function (id) {
          var en = eAll[id], open = !!eg[id], ci = -1; cl.forEach(function (c, i) { if (c.id === en.cg) ci = i; }); var c = cl[ci] || {};
          return '<button type="button" class="hub-cg-t"' + (open && ci >= 0 ? ' data-hub-cg="' + ci + '"' : ' disabled') + '>' + (open ? '<img src="' + esc(c.thumb || c.image || '') + '" alt="" loading="lazy">' : '<span>' + esc(lk) + '</span>') + '<b>' + esc(open ? en.title || id : lk) + '</b></button>';
        }).join('') + '</div>' : '<p class="hub-none">' + esc(t.collectNone) + '</p>');
    } else if (k === 'gallery' && window.ENDING) {
      var all = window.ENDING.list(), gg = window.ENDING.gallery(), mains = '', eps = '';
      Object.keys(all).forEach(function (id) {
        var en = all[id], has = (gg.endings || {})[id];
        mains += row('data-hub-rp="' + esc(en.scene || '') + '"', esc(has ? en.title || id : lk) + (has && en.text ? '<small>' + esc(en.text) + '</small>' : ''), has && en.scene ? '›' : '', !(has && en.scene));
        var l = (en.epilogues || []).map(function (e) { var open = (gg.epilogues || {})[id + '/' + e.id]; return row('data-hub-rp="' + esc(e.scene || '') + '"', esc(open ? e.title || e.id : lk), open ? '›' : '', !open); }).join('');
        if (l) eps += '<div class="hub-sec">' + esc((ct.epilogue || '後日談') + '・' + (has ? en.title || id : lk)) + '</div><div class="hub-list">' + l + '</div>';
      });
      html = '<h3>' + esc(t.gallery) + '</h3>' + (mains ? '<div class="hub-sec">' + esc(ct.mainEndings || '結局') + '</div><div class="hub-list">' + mains + '</div>' + eps : '<p class="hub-none">' + esc(t.collectNone) + '</p>');
    } else return;
    var w = pop('<button type="button" class="hub-pback" data-hub-pback>‹ ' + esc(back === 'replay' ? t.replay : t.setTitle) + '</button>' + html, 'hub-tall');
    w.addEventListener('click', function (e) {
      var b;
      if (e.target.closest('[data-hub-pback]')) { w.remove(); if (back === 'replay') openCollect('replay'); else openSettings(); return; }
      if ((b = e.target.closest('[data-hub-rl]')) && window.STORY) {
        var it = RL[+b.dataset.hubRl], pv = it.variants && pickV(it); if (pv) it = { scene: it.scene, parts: pv.parts, bg: it.bg }; w.remove(); hide();
        var back2 = function () { show(); openCollect(k); };
        if (it.parts && window.STORY.replayPart) window.STORY.replayPart(it.scene, it.parts, back2, it.bg || ''); else window.STORY.replay(it.scene, back2, it.bg || '');
        return;
      }
      if ((b = e.target.closest('[data-hub-rcat]'))) { w.remove(); openCollect('replay', b.dataset.hubRcat); return; }
      if ((b = e.target.closest('[data-hub-rp]')) && b.dataset.hubRp && window.STORY) {
        var id = b.dataset.hubRp, bg = b.dataset.hubRpbg || '';
        w.remove(); hide(); window.STORY.replay(id, function () { show(); openCollect(k, cat); }, bg); return;
      }
      if ((b = e.target.closest('[data-hub-cg]')) && C) { var cg = C.cgList()[+b.dataset.hubCg]; if (H().cgGlass) cgGlass(cg); else C.viewCG(cg); }
    });
  }

  /* ---- 型態能做的事 ---- */
  function openPhone(hash) {
    hide();
    location.hash = hash || '#/home';
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'hub-back';
    b.innerHTML = ICON.home + '<span>' + esc(T().back) + '</span>';
    // 只在手機主畫面出現（點進 App 就藏起來，回到手機主畫面再出現）
    var sync = function () { b.hidden = !/^#?\/?(home)?$/.test(location.hash); };
    b.addEventListener('click', function () { window.removeEventListener('hashchange', sync); b.remove(); location.hash = '#/home'; show(); });
    window.addEventListener('hashchange', sync);
    phone().appendChild(b);
    sync();
  }
  function playScene(id) {
    if (!window.STORY) return;
    hide();
    window.STORY.play(id, function () { show(); });
  }
  function seen(id) { var s = window.STORY && window.STORY.seenScenes ? window.STORY.seenScenes() : []; return (s.indexOf ? s.indexOf(id) >= 0 : !!s[id]); }
  // 這一輪（這個存檔）看過沒：決定劇情還會不會出現。不能用上面的 seen（那是劇情回想的紀錄，每一輪一起算，讀舊存檔、重新開始後劇情會不出現）
  function seenNow(id) { return !!(S() && S().hasFlag('scene_' + id)); }
  function actScenes(a) {
    return [].concat(a.scenes || a.scene || []).map(function (x) { return typeof x === 'string' ? { id: x } : x; })
      .filter(function (x) { return x && x.id && ok(x.if) && (D().scenes || {})[x.id] && (x.repeat || !seenNow(x.id)); });
  }
  function act(a) {
    var t = T();
    if (a.open && !ok(a.open)) { pop('<p class="hub-none">' + esc(a.closed || '尚未開放') + '</p>'); return; }   // open: 條件（旗標）沒成立前按了只跳 closed 的字
    if (a.do === 'phone') { openPhone('#/home'); return; }
    if (a.do === 'app') { openPhone('#/' + (a.app || 'home')); return; }
    if (a.do === 'map') { openMap(); return; }
    if (a.do === 'wish') { openWish(); return; }
    if (a.do === 'catch') { if (window.MINI) window.MINI.start('catch', { back: function () { render(); } }); return; }   // 蒐集祈願小遊戲（hub.mini.catch；見 js/mini.js）
    if (a.do === 'menu') { openMenu(a); return; }
    if (a.do === 'people') { openPeople(); return; }
    if (a.do === 'scene') {
      var list = actScenes(a);
      if (list.length) { playScene(list[0].id); return; }
      var em = a.empty;
      if (Array.isArray(em)) { if (a._pick == null || a._pick >= em.length) a._pick = Math.floor(Math.random() * em.length); em = em[a._pick]; }   // empty: ["…", "…"] = 隨機一句，重新整理前都是同一句
      pop('<p class="hub-none">' + esc(em || t.empty2) + '</p>');
    }
  }
  function onClick(e) {
    var b;
    if ((b = e.target.closest('[data-hub-act]'))) { var f = form(); act((f.acts || [])[+b.dataset.hubAct] || {}); return; }
    if (!(b = e.target.closest('[data-hub]'))) { if (e.target === el || e.target.classList.contains('hub-talk')) talk(); return; }
    var k = b.dataset.hub;
    if (k === 'change') openChange();
    else if (k === 'title') { hide(); window.TITLE.show(function () { show(); }); }   // 回標題頁：按「繼續」回到主畫面
    else if (k === 'task') openTask();
    else if (k === 'people') openPeople();
    else if (k === 'save') openSave();
    else if (k === 'settings') openSettings();
  }

  /* ---- 點主畫面的背景人物：上面跳出他說的話（hub.talk：一行一句，或 [{ text, if }]；隨機、不連續重複） ---- */
  var lastTalk = -1, talkTimer = null;
  function talkLines() {
    var t = H().talk; if (!t) return [];
    if (typeof t === 'string') t = t.split(/\n+/);
    return t.map(function (x) { return typeof x === 'string' ? { text: x } : x; }).filter(function (x) { return x && String(x.text || '').trim() && ok(x.if); });
  }
  function talk() {
    var L = talkLines(); if (!L.length) return;
    var i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === lastTalk) i = (i + 1) % L.length; lastTalk = i;
    var b = el.querySelector('.hub-talk');
    if (!b) { b = document.createElement('div'); b.className = 'hub-talk'; el.appendChild(b); }
    var who = H().talkName;
    b.innerHTML = (who ? '<span class="hub-talk-who">' + esc(who) + '</span>' : '') + esc(window.STORY && window.STORY.fill ? window.STORY.fill(L[i].text) : L[i].text);
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    clearTimeout(talkTimer); talkTimer = setTimeout(function () { b.classList.remove('on'); }, 3800);
  }

  /* ---- 瀏覽地圖（act do: "map"）：風格方塊裡的地圖 ----
   *   map: { image: "地圖圖（沒放 = 簡單的色塊地圖）", empty: "這裡沒有人。",
   *          places: { p1: { name, x: 50, y: 16（%）, text: "一句描述", if: 條件（不成立 = 不出現）,
   *                          scenes: ["劇情 id" 或 { id, if, repeat }], empty: "沒有劇情時的一句" } } }
   *   紅點 = 那裡有還沒看過、條件成立的劇情；過去看看 → 播第一個；都沒有 → 跳一句 empty */
  var MAPBG = '<svg class="hub-map-svg" viewBox="0 0 320 520" preserveAspectRatio="xMidYMid slice"><rect width="320" height="520" fill="#f4eff1"/><path d="M-10 380 C 60 350, 120 420, 200 390 S 300 340, 340 360 L340 420 C 280 400, 220 450, 150 440 S 40 410, -10 440 Z" fill="#cfe9f1"/><rect x="20" y="40" width="120" height="90" rx="14" fill="#e3f3ea"/><rect x="190" y="60" width="110" height="80" rx="14" fill="#f6e3ea"/><rect x="30" y="200" width="100" height="110" rx="14" fill="#e3f3ea"/><rect x="180" y="210" width="120" height="90" rx="14" fill="#efe8f6"/><path d="M0 170 H320 M160 0 V520 M0 330 H320" stroke="#fff" stroke-width="14"/><path d="M0 170 H320 M160 0 V520 M0 330 H320" stroke="#e2d8de" stroke-width="1.5" stroke-dasharray="6 6"/><g fill="#cfe6d5"><circle cx="60" cy="250" r="14"/><circle cx="90" cy="270" r="11"/><circle cx="70" cy="285" r="9"/></g></svg>';
  function mapPlaces() {
    var P = (H().map || {}).places || [];
    var list = Array.isArray(P) ? P : Object.keys(P).sort(function (a, b) { return a.localeCompare(b, 'en', { numeric: true }); }).map(function (k) { var x = P[k]; if (x && !x.id) x.id = k; return x; });
    return list.filter(function (x) { return x && x.name && ok(x.if); });
  }
  // 地點有還沒看過的東西：條件成立、沒看過的劇情，或還沒打開過的 card
  function placeNew(p) { return !!placeScene(p) || !!(p.card && !(load().cardSeen || {})[p.id]) || !!rollStory(p); }
  // cardOnce: true = card 只跳一次（看過之後這個地點就當作沒東西：這裡沒有人／小遊戲）
  function hasCard(p) { return !!(p.card && !(p.cardOnce && (load().cardSeen || {})[p.id])); }
  function miniKind(p, o) {
    if (o || !p || !window.MINI || !window.MINI.on() || placeScene(p) || hasCard(p)) return null;
    var k = window.MINI.forForm(form().id), c = k && (H().mini || {})[k];
    if (c && c.onePlace && miniAt(k) !== p.id) return null;   // onePlace: true = 一次只出現在一個沒劇情的地點（玩完換地方）
    if (c && +c.sceneSlots && rollAt(k).indexOf(p.id) >= 0) return null;   // 這一輪輪到放小插曲的地點 → 不能玩小遊戲
    return k;
  }
  /* 小遊戲和地點小插曲輪流（hub.mini.<種類>.sceneSlots: 3）：
   *   地點寫 miniScenes: { run: ["劇情 id" 或 { id, if }] } = 這個型態在這裡的小插曲（每次播一則沒看過的，順序隨機）
   *   每一輪隨機挑 sceneSlots 個還有小插曲的地點放小插曲（紅點、按鈕跟有劇情時一樣），其他沒劇情的地點玩小遊戲
   *   看完一則小插曲或玩完一次小遊戲 → 重新抽；小插曲都看完的地點之後只能玩小遊戲 */
  function miniStory(p, k) {
    return [].concat(((p && p.miniScenes) || {})[k] || []).map(function (x) { return typeof x === 'string' ? { id: x } : x; })
      .filter(function (x) { return x && x.id && (D().scenes || {})[x.id] && ok(x.if) && !seenNow(x.id); });
  }
  function rollAt(k, again) {
    var c = (H().mini || {})[k] || {}, n = +c.sceneSlots || 0, st = load(), r = (st.miniRoll || {})[k];
    var cand = mapPlaces().filter(function (p) { return !placeScene(p) && !hasCard(p) && miniStory(p, k).length; }).map(function (p) { return p.id; });
    if (!again && Array.isArray(r)) { r = r.filter(function (id) { return cand.indexOf(id) >= 0; }); if (r.length || !cand.length) return r; }
    var pick = cand.slice(), out = [];
    while (pick.length && out.length < n) out.push(pick.splice(Math.floor(Math.random() * pick.length), 1)[0]);
    st.miniRoll = st.miniRoll || {}; st.miniRoll[k] = out; store(st);
    return out;
  }
  // 現在的型態在這個地點有輪到的小插曲 → { k, sc }
  function rollStory(p, o) {
    if (o || !p || !window.MINI || !window.MINI.on() || placeScene(p) || hasCard(p)) return null;
    var k = window.MINI.forForm(form().id), c = k && (H().mini || {})[k];
    if (!c || !+c.sceneSlots || rollAt(k).indexOf(p.id) < 0) return null;
    var L = miniStory(p, k); if (!L.length) return null;
    return { k: k, sc: L[Math.floor(Math.random() * L.length)] };
  }
  // 小遊戲現在在哪個地點：記在 st.miniAt；那裡不能玩了（有劇情了）或 again = 玩完 → 從其他沒劇情的地點隨機挑一個
  function miniAt(k, again) {
    var st = load(), at = (st.miniAt || {})[k];
    var ok2 = mapPlaces().filter(function (p) { return !placeScene(p) && !hasCard(p); }).map(function (p) { return p.id; });
    if (!again && ok2.indexOf(at) >= 0) return at;
    var pick = ok2.filter(function (id) { return id !== at; }); if (!pick.length) pick = ok2;
    st.miniAt = st.miniAt || {}; st.miniAt[k] = pick.length ? pick[Math.floor(Math.random() * pick.length)] : null; store(st);
    return st.miniAt[k];
  }
  function placeScene(p) {
    return [].concat(p.scenes || []).map(function (x) { return typeof x === 'string' ? { id: x } : x; })
      .filter(function (x) { return x && x.id && (D().scenes || {})[x.id] && ok(x.if) && (x.repeat || !seenNow(x.id)) && (!x.form || [].concat(x.form).indexOf(form().id) >= 0); })[0] || null;   // form: "human" = 只有這個型態去才會播
  }
  /* o（劇情裡用，story.js 的 { pickPlace: { only: ["p7"] } }）：只顯示這些地點（不看 if）、不能關掉，按「過去看看」就回到劇情（o.done） */
  function openMap(o) {
    var t = T(), M = H().map || {}, st = load(), list = mapPlaces();
    if (o && o.only) {
      var P = (H().map || {}).places || {}, ids = [].concat(o.only);
      list = ids.map(function (id) { var x = Array.isArray(P) ? P.filter(function (y) { return y.id === id; })[0] : P[id]; if (x && !x.id) x.id = id; return x; }).filter(Boolean);
    }
    var at = o ? null : list.filter(function (p) { return p.id === st.mapAt; })[0];
    var me = form().image;   // 地圖上的小人 = 現在的型態
    var host = null;
    if (o) { host = document.createElement('div'); host.className = 'hub hub-float'; phone().appendChild(host); }
    var w = (o ? floatPop : pop)('<h3>' + esc(t.map) + '</h3><div class="hub-map">' + (M.image ? '<img class="hub-map-img" src="' + esc(M.image) + '" alt="">' : MAPBG) +
      list.map(function (p, i) {
        return '<button type="button" class="hub-pin" data-hub-pin="' + i + '" style="left:' + (+p.x || 50) + '%;top:' + (+p.y || 50) + '%"><i></i><span>' + esc(p.name) + '</span>' + (placeNew(p) ? '<em class="hub-dot"></em>' : '') + '</button>';
      }).join('') +
      (me ? '<img class="hub-map-me" src="' + esc(me) + '" alt="" style="left:' + (at ? (+at.x || 50) + ((+at.x || 50) > 80 ? -12 : 12) : 50) + '%;top:' + (at ? (+at.y || 50) - 5 : 46) + '%">' : '') +
      (M.sheetBelow ? '' : '<div class="hub-map-sheet" hidden></div>') + '<div class="hub-map-toast" hidden></div></div>' +
      // sheetBelow: true = 地點說明框固定放在地圖下面（地圖變矮、不會擋到地點）；sheetH: 說明框最小高度（px，讓地圖大小不跳）；pick: 還沒選地點時框裡的字
      (M.sheetBelow ? '<div class="hub-map-sheet" style="position:relative;left:auto;right:auto;bottom:auto;flex:none;display:flex;flex-direction:column;margin-top:10px;min-height:' + (+M.sheetH || 0) + 'px;box-sizing:border-box"></div>' : ''), 'hub-tall hub-mappop');
    SFX('map');
    if (!o) w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('[data-hub-x]')) setTimeout(render, 0); });   // 關掉地圖 → 主畫面按鈕的紅點重新算
    var sheet = w.querySelector('.hub-map-sheet'), toast = w.querySelector('.hub-map-toast'), dog = w.querySelector('.hub-map-me'), cur = null;
    // map.shopBtn: "兌換小舖" = 還沒選地點時，下面的框裡多一個按鈕，直接打開這個型態小遊戲的兌換（不用先玩）
    var shopOk = !o && M.shopBtn && window.MINI && window.MINI.canShop && window.MINI.canShop(form().id);
    // map.shopBare: true = 還沒選地點時不顯示下面的框，兌換按鈕直接放在地圖下面、整個方塊變矮（地圖大小不變）
    var mpop = w.querySelector('.hub-mappop'), mapEl = w.querySelector('.hub-map');
    if (M.shopBare && M.sheetBelow && mapEl) { mapEl.style.height = mapEl.getBoundingClientRect().height + 'px'; mapEl.style.flex = 'none'; }
    function bare(on) { if (M.shopBare && M.sheetBelow && mpop) mpop.classList.toggle('hub-map-bare', !!on); }
    function idle() { bare(true); if (M.sheetBelow) { sheet.hidden = false; sheet.innerHTML = '<p>' + esc(M.pick || '') + '</p>' + (shopOk ? '<button type="button" class="hub-map-go" data-hub-shop style="margin-top:auto">' + esc(M.shopBtn) + '</button>' : ''); } }
    idle();
    w.addEventListener('click', function (e) {
      var b;
      if (shopOk && e.target.closest('[data-hub-shop]')) { window.MINI.shop(form().id, {}); return; }
      if ((b = e.target.closest('[data-hub-pin]'))) {
        cur = list[+b.dataset.hubPin];
        [].forEach.call(w.querySelectorAll('.hub-pin'), function (x) { x.classList.toggle('on', x === b); });
        var mk = miniKind(cur, o), ms = mk ? window.MINI.sheet(mk) : null;   // 型態小遊戲（hub.mini）：沒有劇情的地點 → 這個型態的小遊戲
        sheet.innerHTML = '<b>' + esc(cur.name) + '</b>' + (cur.text ? '<p>' + esc(cur.text) + '</p>' : '') + (ms && String(ms.text || '').trim() ? '<p class="hub-map-mini">' + esc(ms.text) + '</p>' : '') + '<button type="button" class="hub-map-go" data-hub-go' + (M.sheetBelow ? ' style="margin-top:auto"' : '') + '>' + esc(ms ? ms.go : t.mapGo) + '</button>';
        bare(false); sheet.hidden = false; toast.hidden = true; return;
      }
      if (e.target.closest('[data-hub-go]') && cur) {
        var p = cur, sc = placeScene(p), s2 = load();
        if (!o) { s2.mapAt = p.id; store(s2); }
        sheet.hidden = true; idle();
        var mk2 = miniKind(p, o);
        if (dog) { dog.style.left = ((+p.x || 50) + ((+p.x || 50) > 80 ? -12 : 12)) + '%'; dog.style.top = ((+p.y || 50) - 5) + '%'; }
        setTimeout(function () {
          if (o) { host.remove(); if (o.done) o.done(p.id); return; }
          if (mk2) { w.remove(); window.MINI.start(mk2, { bg: p.bg, place: p.name, back: function (played) { if (played && ((H().mini || {})[mk2] || {}).onePlace) miniAt(mk2, true); if (played && +((H().mini || {})[mk2] || {}).sceneSlots) rollAt(mk2, true); openMap(); } }); return; }   // played = 玩完（不是中途離開）
          var rs2 = !sc && rollStory(p, o);
          if (rs2 && ((H().mini || {})[rs2.k] || {}).storyCard) { w.remove(); render(); storyCard(rs2.sc.id, function () { miniMemo(rs2.k, p, rs2.sc); rollAt(rs2.k, true); openMap(); }); return; }   // mini.跑跑.storyCard: true = 地點小插曲用置中方塊顯示（不換背景、不用對話框）
          if (rs2) { fade(function () { w.remove(); hide(); if (window.STORY) window.STORY.play(rs2.sc.id, function () { show(); miniMemo(rs2.k, p, rs2.sc); rollAt(rs2.k, true); openMap(); }); }); return; }
          if (sc) { if (p.card) { var s4 = load(); s4.cardSeen = s4.cardSeen || {}; s4.cardSeen[p.id] = 1; store(s4); } fade(function () { w.remove(); hide(); if (window.STORY) window.STORY.play(sc.id, function () { show(); if (againIf()) return; if (sc.thenCard && p.card) popCard(p.card, function () {}); else if (!sc.toHub) openMap(); }); }); return; }   // scenes 裡寫 toHub: true = 劇情結束回主畫面（不再打開地圖）；thenCard: true = 劇情結束跳出這個地點的 card（按 OK 回主畫面）
          if (hasCard(p)) { var s3 = load(); s3.cardSeen = s3.cardSeen || {}; s3.cardSeen[p.id] = 1; store(s3); w.remove(); render(); popCard(p.card, function () { if (p.cardBack === 'map') openMap(); }); return; }   // cardBack: "map" = 按 OK 後回到地圖   // 地點寫 card: { title, lines } = 沒有劇情時跳出說明方塊（按 OK 回主畫面）
          toast.textContent = p.empty || M.empty || t.mapEmpty; toast.hidden = false;
        }, dog ? 650 : 0);
        return;
      }
      if (e.target.closest('.hub-map') && !e.target.closest('.hub-map-sheet')) { sheet.hidden = true; idle(); toast.hidden = true; [].forEach.call(w.querySelectorAll('.hub-pin'), function (x) { x.classList.remove('on'); }); }
    });
  }

  /* 開場劇情播完、第一次進主畫面：依序跳出說明方塊（hub.introCards: [ { title, lines: [...] } ]），點一下換下一張 */
  function cards() {
    var list = [].concat(H().introCards || []).filter(function (c) { return c && (!c.if || ok(c.if)); }), i = 0;
    if (!list.length) return;
    if (S().hasFlag('hub_cards')) { againCards(); return; }
    (function next() {
      if (i >= list.length) { S().setFlag('hub_cards'); return; }
      popCard(list[i++], next);
    })();
  }
  // again: true = 說明方塊跑完之後，每次進主畫面都再跳出這張（例如「施工中」：按 OK 回標題頁，按「繼續」又回到這張）
  // if: 條件 = 條件成立才跳（例如看完某段劇情才出現的「施工中」）；這種卡片在劇情結束回到主畫面時也會跳（onlyIf = 只跳有 if 的）
  function againIf() {
    if (![].concat(H().introCards || []).some(function (c) { return c && c.again && c.if && ok(c.if); })) return false;
    againCards(true); return true;
  }
  function againCards(onlyIf) {
    var list = [].concat(H().introCards || []).filter(function (c) { return c && c.again && (c.if ? ok(c.if) : !onlyIf); }), i = 0;
    (function next() { if (i < list.length) popCard(list[i++], next); })();
  }
  /* hub.gates: [ { id, if: 條件, title, lines: [...], buttons: [ { text, scene: "劇情 id", card: { title, lines } } ] } ]
   *   條件第一次成立時（回到主畫面、沒有別的方塊時）跳出一次（forever: true = 重新開始後也不再跳）；按鈕：scene = 播這段劇情、card = 跳出這個方塊、都沒寫 = 關掉 */
  function gates() {
    if (!el || el.hidden || !S() || phone().querySelector('.hub-pop-wrap')) return;
    // forever: true = 只跳一次（每一輪都算，「重新開始」後也不會再跳；記在 riiiizeGates）
    var gseen = function () { try { return JSON.parse(localStorage.getItem('riiiizeGates')) || {}; } catch (e) { return {}; } };
    var g = [].concat(H().gates || []).filter(function (x) { return x && x.id && !S().hasFlag('gate_' + x.id) && !(x.forever && gseen()[x.id]) && x.if && ok(x.if); })[0];
    if (!g) return;
    S().setFlag('gate_' + g.id);
    if (g.forever) { var gs = gseen(); gs[g.id] = 1; try { localStorage.setItem('riiiizeGates', JSON.stringify(gs)); } catch (e) {} }
    var bs = [].concat(g.buttons || [{ text: 'OK' }]);
    var w = pop((g.title ? '<h3>' + esc(g.title) + '</h3>' : '') + '<div class="hub-tk hub-card-lines">' + [].concat(g.lines || []).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>' +
      bs.map(function (b, i) { return '<button type="button" class="hub-card-ok" data-hub-gate="' + i + '"' + (i ? ' style="margin-top:10px"' : '') + '>' + esc(b.text || 'OK') + '</button>'; }).join(''), 'hub-card', true);
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hub-gate]'); if (!b) return;
      var x = bs[+b.dataset.hubGate] || {}; w.remove();
      if (x.scene && (D().scenes || {})[x.scene] && window.STORY) { fade(function () { hide(); window.STORY.play(x.scene, function () { show(); }); }); return; }
      if (x.card) { popCard(x.card, function () { render(); }); return; }
      render();
    });
  }
  // 劇情用置中方塊顯示：只取有 text 的句子，effects／flag／cg 照樣生效，看完記成看過
  function storyCard(id, next) {
    var steps = (D().scenes || {})[id] || [], St = window.STORY, lines = [];
    steps.forEach(function (st) {
      if (!st) return;
      if (st.text) lines.push(St && St.fill ? St.fill(st.text) : st.text);
      if (st.effects && G() && G().apply) G().apply(st.effects);
      if (st.flag) S().setFlag(st.flag);
      if (st.cg && St && St.markCG) St.markCG(st.cg);
    });
    S().setFlag('scene_' + id);
    popCard({ lines: lines }, next);
  }
  function popCard(c, next) {
    var w = pop((c.title ? '<h3>' + esc(c.title) + '</h3>' : '') + '<div class="hub-tk hub-card-lines">' + [].concat(c.lines || []).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>' +
      '<button type="button" class="hub-card-ok" data-hub-ok>' + esc(c.ok || 'OK') + '</button>', 'hub-card');
    var x = w.querySelector('.hub-x'); if (x) x.remove();
    if (c.bg) { w.classList.add('hub-card-bg'); w.style.backgroundImage = 'url("' + abs(c.bg) + '")'; }   // bg: 方塊後面的整頁背景（例：進到學校的畫面）
    w.addEventListener('click', function (e) { e.stopImmediatePropagation(); if (e.target.closest('[data-hub-ok]')) { w.remove(); if (c.toTitle && window.TITLE) { S().setFlag('hub_cards'); hide(); window.TITLE.show(function () { show(); againCards(); }); return; } next(); } }, true);   // toTitle: true = 按 OK 後回到標題頁   // 一定要按 OK（ok: 按鈕文字）
  }

  /* ---- 開始：填資料 → 開場劇情 → 主畫面 ---- */
  function boot() {
    var lk = document.getElementById('lock'); if (lk) lk.remove();
    phone().classList.remove('locked');
    if (G() && G().setClock) G().setClock((D().intro || {}).dayTime || null);
    function intro() {
      var list = [].concat(H().intro || []).filter(function (id) { return (D().scenes || {})[id]; });
      if (S().hasFlag('hub_intro') || !list.length) { S().setFlag('hub_intro'); show(); againCards(); return; }
      var i = 0, rs = window.STORY.pending && window.STORY.pending(), k = rs ? list.indexOf(rs.scene) : -1;
      if (k >= 0) { i = k + 1; window.STORY.resume(rs, next); }   // 開場劇情播到一半：從那一句接著播
      else next();
      function next() {
        if (i >= list.length) { S().setFlag('hub_intro'); show(); cards(); return; }
        window.STORY.play(list[i++], next);
      }
    }
    var F = function (k) { return !G() || !G().feature || G().feature(k); };
    if (!S().hasFlag('hub_start') && window.INTRO && F('player')) {
      // preBg：填名字那幾步的背景（蓋住後面的手機畫面）；沒寫 = 跟以前一樣看到手機
      var pre = null;
      if (H().preBg) { pre = document.createElement('div'); pre.className = 'hub-pre'; pre.style.backgroundImage = 'url("' + abs(H().preBg) + '")'; phone().appendChild(pre); phone().classList.add('hub-preon'); }
      window.INTRO.setup(function () { if (pre) { pre.remove(); phone().classList.remove('hub-preon'); } S().setFlag('hub_start'); intro(); });
    }
    else { S().setFlag('hub_start'); intro(); }
  }

  /* 劇情裡跳出型態轉換（story.js 的 { pickForm: { only: ["angel"] } }）：only = 只有這些型態能選，其他變灰；不能關掉，選了才接下一句 */
  function pickForm(o, done) {
    o = o || {};
    var t = T(), cur = form(), only = o.only ? [].concat(o.only) : null, host = document.createElement('div');
    host.className = 'hub hub-float';
    host.innerHTML = '<div class="hub-pop-wrap"><div class="hub-pop hub-pick"><h3>' + esc(o.title || t.pick) + '</h3>' + (o.hint ? '<p class="hub-h">' + esc(o.hint) + '</p>' : '') + '<div class="hub-chs">' +
      forms().map(function (f) {
        var off = only && only.indexOf(f.id) < 0;
        return '<button type="button" class="hub-ch' + (f === cur ? ' on' : '') + (off ? ' off' : '') + '" data-hub-form="' + esc(f.id) + '"' + (off ? ' disabled' : '') + '>' +
          (f === cur ? '<span class="hub-now">' + esc(t.now) + '</span>' : '') +
          '<div>' + (f.image ? '<img src="' + esc(f.image) + '" alt="">' : '') + '</div><b>' + esc(f.name) + '</b></button>';
      }).join('') + '</div></div></div>';
    phone().appendChild(host);
    host.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-hub-form]'); if (!b || b.disabled) return;
      var st = load(); st.form = b.dataset.hubForm; store(st);
      host.remove(); render(); SFX('form');
      if (done) done(st.form);
    });
  }

  window.HUB = { on: on, boot: boot, show: show, hide: hide, render: render, pickForm: pickForm, pickPlace: function (o, done) { o = o || {}; o.done = done; openMap(o); } };
})();
