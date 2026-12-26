/* =========================================================
 * 遊戲時間與存檔
 *   - 一學年：data.js 的 game.startDate（預設 2025-09-01）是第 1 天，到 game.endDate（預設 2026-08-31）
 *   - 有事的日子（js/plan.js 決定）：早上 → 放學 → 晚上；晚上在主畫面按「睡覺」，
 *     沒事的日子自動跳過（照月曆安排加好感），停在下一個有事的日子
 *     （早上、放學之後放主線劇情和日程；那個時段沒有內容就自動跳過）
 *   - 存檔：手動存檔好幾格＋每天早上自動存檔一格；存在 riiiizeSaves（「重新開始」不會清掉）
 *   - 進度本身存在 riiiize-game；所有 riiiize- 開頭的資料都算這次遊玩的進度
 * ========================================================= */
(function () {
  'use strict';
  function PT(k, d) { var t = (window.SITE_DATA || {}).phoneText || {}; return t[k] != null ? t[k] : d; }   // 手機共用的字（SORT 設定 → 遊戲裡所有的字）

  var D = window.SITE_DATA || {}, G = D.game || {};
  /* ---- 遊戲類型開關（data.js 的 game.features；沒寫 = 開）：同一套程式做很簡單或很複雜的遊戲
   *   player: 開場輸入名字、生日、照片      alarm: 開場的鬧鐘
   *   story:  對話框劇情（關掉 = 所有劇情直接跳過，只剩手機）
   *   days:   一天一天過（關掉 = 只有一個時間點：一直可以玩手機，沒有睡覺）
   *   plan:   日程（社團、打工…）和 14 日送禮      stats: 好感度、愛情線、人物數值
   * 結束條件（game.finish = { if: {…條件…}, ending: "結局id" }）：條件一成立就進結局（例如找到全部線索），見 js/ending.js */
  var FEAT = G.features || {};
  function feature(k) { return FEAT[k] !== false; }
  if (!feature('stats')) { G.hidePeopleStats = true; G.pairBlock = false; }
  // 暫時隱藏的劇情（data.js 的 hideScenes，舊草稿）：從劇情清單拿掉 = 不會播、劇情回想也不列
  (D.hideScenes || []).forEach(function (id) { if (D.scenes) delete D.scenes[id]; });

  /* ---- KakaoTalk 好友、IG 帳號、X 帳號寫 cast: "m1" = 這個帳號是那位成員：
   *      大頭照一律用 cast 的 avatar；名字沒寫的話用 cast 的 name ---- */
  (function linkCast() {
    var map = {};
    (D.cast || []).forEach(function (c) { map[c.id] = c; });
    function fill(o) {
      var c = o && map[o.cast];
      if (!c) return;
      if (c.avatar) o.avatar = c.avatar;
      if (!o.name) o.name = c.name;
    }
    if (D.kakao) (D.kakao.friends || []).forEach(fill);
    if (D.instagram) [D.instagram].concat(D.instagram.otherAccounts || [], D.instagram.searchOnlyAccounts || []).forEach(fill);
    if (D.x) (D.x.accounts || []).forEach(fill);
    // KakaoTalk 群組寫 activity: "club" = 自動放進這個日程會出現的成員（cast 的 activities），名字用日程名稱
    if (D.kakao) (D.kakao.groups || []).forEach(function (g) {
      if (!g.activity) return;
      var friends = D.kakao.friends || [];
      g.members = (D.cast || []).filter(function (c) { return (c.activities || []).indexOf(g.activity) >= 0; })
        .map(function (c) { return (friends.filter(function (f) { return f.cast === c.id; })[0] || {}).id; }).filter(Boolean);
      if (!g.name) {
        var act = ((D.plan || {}).activities || []).filter(function (x) { return x.id === g.activity; })[0];
        g.name = act ? act.label : g.activity;
      }
    });
  })();
  var KEY = 'riiiize-game', SAVES = 'riiiizeSaves', PREFIX = 'riiiize-';
  /* ---- SORT「從某個狀態試玩」：網址 #sortplay=（JSON）→ 換成那個狀態再開始（存檔、玩家資料不動） ----
   *   { day, phase, stats: { aff, pair, awake, vars }, flags: ["clue_m1_1", …], player: { name, birthday }（沒玩過才用） } */
  (function sortPlay() {
    var m = /[#&]sortplay=([^&]+)/.exec(location.hash || ''); if (!m) return;
    var o; try { o = JSON.parse(decodeURIComponent(m[1])); } catch (e) { return; }
    try {
      var keep = { 'riiiize-player': 1 };
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0 && !keep[k]) localStorage.removeItem(k); });
      var day = Math.max(1, +o.day || 1), fl = {};
      [].concat(o.flags || []).forEach(function (f) { fl[f] = Math.max(1, day - 1); });
      ['intro_explore', 'intro_done', 'phone_unlocked'].forEach(function (f) { fl[f] = 1; });
      for (var d = 1; d <= day; d++) fl['day_' + d] = d;
      localStorage.setItem('riiiize-flags', JSON.stringify(fl));
      localStorage.setItem('riiiize-stats', JSON.stringify(o.stats || {}));
      localStorage.setItem(KEY, JSON.stringify({ day: day, phase: o.phase || 'morning' }));
      if (!localStorage.getItem('riiiize-player')) localStorage.setItem('riiiize-player', JSON.stringify(o.player || { name: '測試', birthday: '2000-01-01' }));
      sessionStorage.setItem('riiiizeSkipTitle', '1');
      history.replaceState(null, '', location.pathname);
    } catch (e) { console.error(e); }
  })();
  var PHASES = ['morning', 'afterschool', 'night'];
  var WEEK = [PT('week0', '星期日'), PT('week1', '星期一'), PT('week2', '星期二'), PT('week3', '星期三'), PT('week4', '星期四'), PT('week5', '星期五'), PT('week6', '星期六')];
  var WEEK_S = [PT('weekS0', '日'), PT('weekS1', '一'), PT('weekS2', '二'), PT('weekS3', '三'), PT('weekS4', '四'), PT('weekS5', '五'), PT('weekS6', '六')];   // 短的（9/21（日））

  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var st = load(KEY, null) || { day: 1, phase: 'morning' };
  function persist() { store(KEY, st); }

  // 第 1 天的日期（"2025-09-01"）
  function parseDate(s) { var m = /(\d{4})\D+(\d+)\D+(\d+)/.exec(s); return new Date(+m[1], m[2] - 1, +m[3]); }
  function startDate() { return parseDate(G.startDate || '2025-09-01'); }
  // 總天數（到 endDate 為止，含當天）
  function totalDays() { return Math.round((parseDate(G.endDate || '2026-08-31') - startDate()) / 864e5) + 1; }
  // "12-24" → 學年裡的第幾天（9～12 月是第一年，1～8 月是隔年）
  function dayOfMD(md) {
    var m = /(\d+)\D+(\d+)/.exec(String(md)); if (!m) return 0;
    var s = startDate(), y = s.getFullYear() + (+m[1] < s.getMonth() + 1 ? 1 : 0);
    return Math.round((new Date(y, m[1] - 1, +m[2]) - s) / 864e5) + 1;
  }
  function mdOf(day) { var d = dateOf(day); return ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dateOf(day) { var d = startDate(); d.setDate(d.getDate() + (day || st.day) - 1); return d; }
  // 短日期：「9月21日」（slash：「9/21」）；不是遊戲裡今年的 → 加年份「2025年9月21日」「2025/9/21」（和真的 IG、X 一樣）
  function shortDate(d, slash) {
    var pre = d.getFullYear() !== dateOf(st.day).getFullYear() ? d.getFullYear() + (slash ? '/' : '年') : '';
    return pre + (d.getMonth() + 1) + (slash ? '/' : '月') + d.getDate() + (slash ? '' : '日');
  }
  function fmt(d, withWeek) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' + (withWeek ? ' ' + WEEK[d.getDay()] : '');
  }

  /* ---- 時段：之後的劇情、日程用 GAME.onPhase('morning', fn) 掛上來；fn(done) 做完呼叫 done() ---- */
  var handlers = { morning: [], afterschool: [], night: [] }, listeners = [], nightFns = [];
  function emit() { listeners.forEach(function (fn) { try { fn(st); } catch (e) { console.error(e); } }); }
  function runPhase() {
    if (st.ended === 'explore') { emit(); return; }   // 喚醒結局之後：只能探索 App，不再換天
    var list = handlers[st.phase] || [], i = 0;
    (function next() {
      if (st.phase === 'night') {   // 晚上：星期日自由使用手機；其他日子由 js/plan.js 直接往後跳
        emit();
        nightFns.forEach(function (fn) { try { fn(st); } catch (e) { console.error(e); } });
        return;
      }
      if (i >= list.length) { advance(); return; }
      var fn = list[i++];
      var called = false;
      fn(function done() { if (!called) { called = true; next(); } }, st);
    })();
  }
  function advance() {
    var k = PHASES.indexOf(st.phase);
    st.phase = PHASES[Math.min(k + 1, PHASES.length - 1)];
    persist(); emit(); runPhase();
  }

  /* ---- 存檔 ---- */
  function snapshot() {
    var data = {};
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0) data[k] = localStorage.getItem(k); }); } catch (e) {}
    // 全域倒數存「還剩幾秒」：讀檔時從讀檔那一刻接著倒，不會因為存檔放久了一讀就時間到
    try { var r = JSON.parse(data['riiiize-rules'] || 'null'); if (r && r.timer && r.timer.end) { r.timer.left = Math.max(0, r.timer.end - Date.now()); delete r.timer.end; data['riiiize-rules'] = JSON.stringify(r); } } catch (e) {}
    return data;
  }
  function saves() { var s = load(SAVES, null) || {}; s.slots = s.slots || {}; return s; }
  function meta() {
    var now = new Date();
    return { day: st.day, date: fmt(dateOf(st.day), true),
      savedAt: now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' + now.getHours() + ':' + String(now.getMinutes()).padStart(2, '0') };
  }
  function writeSlot(id) { var s = saves(); s.slots[id] = { meta: meta(), data: snapshot() }; store(SAVES, s); }
  function restore(data) {
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k); });
      Object.keys(data || {}).forEach(function (k) {
        var v = data[k];
        if (k === 'riiiize-rules') { try { var r = JSON.parse(v); if (r && r.timer && r.timer.left != null) { r.timer.end = Date.now() + r.timer.left; delete r.timer.left; v = JSON.stringify(r); } } catch (e) {} }
        localStorage.setItem(k, v);
      });
    } catch (e) {}
  }

  /* ---- 隱藏數值（玩家看不到；設定 → 數值（開發用）可以檢查） ----
   * aff   = 好感度：玩家對每位成員（data.js 的 cast）
   * pair  = 成員之間的關係：每兩位一組，key 寫 "m1-m2"（順序不拘）
   * awake = 覺醒度：每位成員對「自己其實已經長大」的察覺程度 */
  var SKEY = 'riiiize-stats';
  function cast() { return (D.cast || []); }
  // visits = 每個日程去過幾次（條件可以寫 visits: { council: ">=3" }）
  function stats() { var v = load(SKEY, null) || {}; v.aff = v.aff || {}; v.pair = v.pair || {}; v.awake = v.awake || {}; v.visits = v.visits || {}; v.vars = v.vars || {}; v.missed = v.missed || {}; return v; }
  // "m2-m1" → "m1-m2"（照 cast 的順序排）
  function pairKey(k) {
    var ids = cast().map(function (c) { return c.id; });
    var ab = String(k).split(/\s*[-–,&]\s*/);
    return ab.sort(function (x, y) { return ids.indexOf(x) - ids.indexOf(y); }).join('-');
  }
  function statGet(kind, id) {
    var v = stats()[kind] || {}, k = kind === 'pair' ? pairKey(id) : id;
    if (kind === 'vars' && v[k] == null) return varStart(k);
    return +(v[k] || 0);
  }
  // 自訂數值（data.js 的 vars: [{ id: "v1", name: "拒接次數", start: 0 }]）：效果加減、條件比較
  function varStart(id) { var d = (D.vars || []).filter(function (x) { return x.id === id; })[0]; return d && d.start != null ? +d.start : 0; }
  function statAdd(kind, id, n) {
    var v = stats(), k = kind === 'pair' ? pairKey(id) : id;
    v[kind][k] = (v[kind][k] == null ? statGet(kind, k) : +v[kind][k]) + (+n || 0);
    store(SKEY, v);
  }
  function statSet(kind, id, n) { var v = stats(), k = kind === 'pair' ? pairKey(id) : id; v[kind][k] = +n || 0; store(SKEY, v); }
  // 旗標是第幾天記下的（舊存檔沒記：當作第 1 天）
  function flagDay(f) { var v = (load('riiiize-flags', {}) || {})[f]; return v ? (+v > 1 ? +v : 1) : null; }
  function hasFlag(f) {
    if (window.SOSHO) return window.SOSHO.hasFlag(f);
    return !!(load('riiiize-flags', {}) || {})[f];
  }

  /* ---- 效果：選項、訊息回覆、電話段落都可以寫 effects ----
   *   { aff: { m1: 2 }, pair: { "m1-m2": 1 }, awake: { m3: 1 }, flag: "旗標" 或 ["旗標", …],
   *     vars: { v1: 1 }（自訂數值 +1；"=0" = 設成 0）,
   *     clue: "m3_1" 或 [...]（找到這個覺醒線索：跟在手機裡找到一樣，覺醒度 +1、做 clues 寫的事、播 awake_線索；找過就不再算） } */
  // 套用效果。覺醒度不在這裡加：只能靠在手機裡找到線索（findClue），劇情、日程、訊息寫 awake 都不會生效
  function apply(fx) {
    if (!fx) return;
    ['aff', 'pair'].forEach(function (kind) {
      Object.keys(fx[kind] || {}).forEach(function (id) { statAdd(kind, id, fx[kind][id]); });
    });
    // 自訂數值：vars: { v1: 1 }（加 1）、{ v1: -2 }（減 2）、{ v1: "=0" }（設成 0）
    Object.keys(fx.vars || {}).forEach(function (id) {
      var n = fx.vars[id], m = /^\s*=\s*(-?[\d.]+)\s*$/.exec(String(n));
      if (m) statSet('vars', id, +m[1]); else statAdd('vars', id, +n || 0);
    });
    [].concat(fx.flag || []).forEach(function (f) { if (window.SOSHO) window.SOSHO.setFlag(f); });
    // 跳到某一天：setDate: "02-03"（月-日）；只會往後跳，不會倒回去（主畫面型遊戲用劇情推進日期）
    if (fx.setDate) { var sd = dayOfMD(fx.setDate); if (sd > st.day) { st.day = sd; persist(); emit(); } }
    // 找到線索：等目前的劇情、聊天、電話結束後才開始（js/story.js 的 foundBy）
    [].concat(fx.clue || []).forEach(function (k) {
      if (!k) return;
      setTimeout(function () { if (window.STORY && window.STORY.foundBy) window.STORY.foundBy(k); else window.GAME.findClue(k); }, 0);
    });
    // 手機動作（傳訊息、來電、App 出現、通知、換桌布、播劇情…）：js/rules.js
    if (window.RULES) window.RULES.act(fx);
  }
  /* 機率條件（chance）：用「這一輪的種子 + 條件內容 + 第幾天」算，同一天怎麼重新整理結果都一樣；成立過就記住 */
  function chanceKey(c) { var o = {}; Object.keys(c).forEach(function (k) { o[k] = c[k]; }); return JSON.stringify(o); }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function chanceOk(c) {
    var seed = load('riiiize-seed', null);
    if (seed == null) { seed = Math.floor(Math.random() * 1e9); store('riiiize-seed', seed); }
    var key = String(hash(chanceKey(c))), hit = load('riiiize-chance', {}) || {};
    // every: N = 可以重複：抽中的那天成立；之後至少隔 N 天才再抽（沒寫 every = 抽中後一直成立）
    if (hit[key] != null) {
      if (c.every == null) return true;
      if (hit[key] === st.day) return true;
      if (st.day - hit[key] < Math.max(1, +c.every || 1)) return false;
    }
    var roll = hash(seed + '|' + key + '|' + st.day) % 10000 / 100;
    if (roll >= +c.chance) return false;
    hit[key] = st.day; store('riiiize-chance', hit);
    return true;
  }

  /* ---- 條件：劇情、訊息、電話、日程都可以寫 if ----
   *   { day: ">=5" 或 [3, 7]（第 3～7 天）, phase: "night",
   *     date: "12-24" 或 ["10-01", "10-31"], weekday: 0（星期日）～6, month: 9 或 [9, 10],
   *     visits: { council: ">=3" }（去過某個日程幾次）,
   *     flag: "旗標" 或 ["旗標", …]（全部要有）, notFlag: "旗標" 或 [...]（全部不能有）,
   *     aff: { m1: ">=10" }, pair: { "m1-m2": ">=5" }, awake: { m3: ">=3" },
   *     pairTop: ["m1-m4", "m1-m5", "m4-m5"]（第一組關係比後面每一組都高）,
   *     lover: "m1"（是戀人）, notLover: "m1", couple: "m1-m2"（兩位是一對）, notCouple: "m1-m2",
   *     loop: ">=2"（第幾輪，時間循環）, before: "旗標"（以前某一輪有過）, notBefore: "旗標"（以前的輪都沒有）,
   *     allAwake: true（六位都覺醒）／false, awakened: "m1"（這位已覺醒）, notAwakened: "m1", awakeCount: ">=3",
   *     missed: { f2: ">=2" } 或 { all: ">=3" }（漏接電話幾次）, noReply: { f2: ">=2" }（那個聊天室已讀不回幾天）,
   *     vars: { v1: ">=3" }（自訂數值）, item: "key"（有這個道具）, noItem: "key"（沒有）, since: { 旗標: 3 }（那件事發生後過了至少 3 天；延遲事件）,
   *     chance: 15, every: 7（可以重複：抽中那天成立，之後隔 7 天以上再抽；沒寫 every = 抽中後一直成立）,
   *     chance: 15（機率：其他條件都成立的日子，每天有 15% 機會成立；成立過一次之後就一直算成立，
   *       例如「10/1～10/31 隨機某天打來」= { date: ["10-01", "10-31"], chance: 15 }；每一輪重新抽）,
   *     use: "c1"（命名條件：data.js 的 conds，改一個地方全部跟著變）,
   *     any: [ 條件, 條件 ]（其中一個成立就好）, not: 條件（不成立才算） }
   *   數字比較可寫 ">=10"、">3"、"<=2"、"<5"、"=4"，或只寫數字（= 至少這個數字）
   *   好感度、關係也可以寫門檻的名字（THRESHOLD_NAMES）：">=love2" = 到了曖昧、"<confess" = 還沒到告白
   *     好感度看 plan.bond 的 love1（心動）／love2（曖昧）／confess（告白）；關係看 plan.bond.cp 的同名門檻
   *     之後在 data.js 改門檻數字，用名字寫的條件會跟著變
   *   只寫一個字串 = 有這個旗標 */
  // THRESHOLD_NAMES：門檻的名字 → 數字（好感度：plan.bond；關係：plan.bond.cp）
  function threshold(kind, name) {
    var b = (D.plan || {}).bond || {}, src = kind === 'pair' ? (b.cp || {}) : b;
    return src[name] != null ? +src[name] : null;
  }
  function cmp(val, rule, kind) {
    if (rule == null) return true;
    if (Array.isArray(rule)) return val >= rule[0] && val <= rule[1];
    var t = /^\s*(>=|<=|>|<|==|=|!=)?\s*(love1|love2|confess)\s*$/.exec(String(rule));
    if (t && (kind === 'aff' || kind === 'pair')) { var tv = threshold(kind, t[2]); if (tv == null) return true; rule = (t[1] || '>=') + tv; }
    var m = /^\s*(>=|<=|>|<|==|=|!=)?\s*(-?\d+(?:\.\d+)?)\s*$/.exec(String(rule));
    if (!m) return true;
    var n = +m[2];
    switch (m[1] || '>=') {
      case '>': return val > n; case '<': return val < n; case '<=': return val <= n;
      case '=': case '==': return val === n; case '!=': return val !== n; default: return val >= n;
    }
  }
  /* ---- 戀愛和覺醒：data.js 的 romance ----
   *   lover：玩家和某位成員是戀人 = 好感度到 lover.aff，而且有 lover.flag 旗標（{id} = 成員 id，例如 confess_m1）
   *   couple：兩位成員是一對 = 關係到 couple.pair，而且有 couple.flag 旗標（{pair} = "m1-m2"）
   *   覺醒（個人）：覺醒度到 awake.value（覺醒度只能靠手機線索 findClue 增加）；寫了 awake.flag 的話還要有那個旗標（{id} = 成員 id）
   *   allAwake：六位都覺醒 */
  function R() { return D.romance || {}; }
  function isLover(id) {
    var r = R().lover || {};
    return cmp(statGet('aff', id), r.aff != null ? r.aff : 20) && hasFlag(String(r.flag || 'confess_{id}').replace('{id}', id));
  }
  function isCouple(k) {
    var r = R().couple || {}, key = pairKey(k);
    return cmp(statGet('pair', key), r.pair != null ? r.pair : 10) && hasFlag(String(r.flag || 'couple_{pair}').replace('{pair}', key));
  }
  function isAwake(id) {
    var a = R().awake, need = a != null && typeof a === 'object' ? a.value : a, flag = a && typeof a === 'object' ? a.flag : null;
    if (need == null) need = 10;
    return cmp(statGet('awake', id), need) && (!flag || hasFlag(String(flag).replace('{id}', id)));
  }
  function allAwake() {
    return cast().length > 0 && cast().every(function (c) { return isAwake(c.id); });
  }
  function awakeCount() { return cast().filter(function (c) { return isAwake(c.id); }).length; }
  // 第幾輪（時間循環）：第一次玩 = 1；DREAM END 之後回到 9/1 就 +1（「重新開始」會回到 1）
  function loopNo() { return load('riiiize-loop', 1) || 1; }
  // 以前的輪做過的事（時間循環）：每次 newLoop 把這一輪的旗標（看過的劇情、選擇、線索、謎題…）併進來；條件 before / notBefore 用
  function memory() { return load('riiiize-memory', {}) || {}; }
  // App 裡的內容（貼文、限動、照片、備忘錄…）什麼時候出現：from: "09-15" = 那天起；until: "03-01" = 那天起消失；if = 條件；都沒寫 = 一開始就有
  function unlocked(item) {
    if (!item || typeof item !== 'object') return true;
    if (item.from != null && st.day < dayOfMD(item.from)) return false;
    if (item.until != null && st.day >= dayOfMD(item.until)) return false;   // until: "03-01" = 那天起消失（刪文、帳號清空…）
    return !item.if || check(item.if);
  }
  /* ---- 後日談要播哪些（結局用）----
   *   玩家（最多一段）：有戀人 → 戀人（好感最高的那位）；沒有 → 好感最高、而且沒跟別的成員在一起的成員 → 友誼版
   *   成員之間（不能有玩家那段的成員）：有在一起的 → 每一對都播；一對都沒有 → 關係最高的一對 → 友誼版（不想配對的兩人不算）
   *   回傳 { lover: "m1" 或 null, friend: "m1" 或 null, couples: ["m2-m3", …], pairFriend: "m4-m6" 或 null } */
  function epilogues() {
    var ids = cast().map(function (c) { return c.id; }), byAff = function (x, y) { return statGet('aff', y) - statGet('aff', x); };
    var keys = []; ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) { keys.push(a + '-' + b); }); });
    var inCouple = function (id) { return keys.some(function (k) { return k.split('-').indexOf(id) >= 0 && isCouple(k); }); };
    var lover = ids.filter(isLover).sort(byAff)[0] || null;
    var friend = lover ? null : (ids.filter(function (id) { return !inCouple(id); }).sort(byAff)[0] || null);
    var me = lover || friend;
    var free = keys.filter(function (k) { return k.split('-').indexOf(me) < 0; });
    var couples = free.filter(isCouple);
    var pf = couples.length ? null : (free.filter(function (k) { var p = k.split('-'); return blockOf().pairs.indexOf(blockKey(p[0], p[1])) < 0; })
      .sort(function (x, y) { return statGet('pair', y) - statGet('pair', x); })[0] || null);
    return { lover: lover, friend: friend, couples: couples, pairFriend: pf };
  }
  var useDepth = 0;
  function check(c) {
    if (c == null || c === true) return true;
    if (typeof c === 'string') return hasFlag(c);
    if (Array.isArray(c)) return c.every(check);
    // use: "c1" 或 ["c1", "c2"] = 命名條件（data.js 的 conds: { c1: { name: "第一次覺醒後的晚上", if: {…} } }）；找不到 = 不成立
    if (c.use != null) {
      if (useDepth > 8) return false;
      useDepth++;
      try { if (![].concat(c.use).every(function (id) { var d = (D.conds || {})[id]; return !!d && check(d['if']); })) return false; }
      finally { useDepth--; }
    }
    if (c.day != null && !cmp(st.day, c.day)) return false;
    // 日期：date: "12-24" 或 ["10-01", "10-31"]（範圍）；weekday: 0（日）～6（六）；month: 9 或 [9, 10]
    if (c.date != null) {
      if (Array.isArray(c.date)) { if (st.day < dayOfMD(c.date[0]) || st.day > dayOfMD(c.date[1])) return false; }
      else if (mdOf(st.day) !== String(c.date).replace(/^(\d)-/, '0$1-').replace(/-(\d)$/, '-0$1')) return false;
    }
    if (c.weekday != null && [].concat(c.weekday).indexOf(dateOf(st.day).getDay()) < 0) return false;
    if (c.month != null && [].concat(c.month).indexOf(dateOf(st.day).getMonth() + 1) < 0) return false;
    // missed: { f2: ">=2", all: ">=3" } = 漏接幾次電話；noReply: { f2: ">=2" } = 那個聊天室已讀不回幾天（玩家回了就不成立）
    if (c.missed && !Object.keys(c.missed).every(function (r) { return cmp(statGet('missed', r), c.missed[r]); })) return false;
    if (c.noReply && !Object.keys(c.noReply).every(function (r) { var d = window.SOSHO_KAKAO && window.SOSHO_KAKAO.noReplyDays ? window.SOSHO_KAKAO.noReplyDays(r) : null; return d != null && cmp(d, c.noReply[r]); })) return false;
    if (c.vars && !Object.keys(c.vars).every(function (id) { return cmp(statGet('vars', id), c.vars[id]); })) return false;
    // 全域倒數（js/rules.js）：剩幾秒；沒在倒數就不成立
    if (c.timeLeft != null) { var tl = window.RULES && window.RULES.timeLeft ? window.RULES.timeLeft() : null; if (tl == null || !cmp(tl, c.timeLeft)) return false; }
    // item: "key" 或 ["a", "b"]（背包裡有這些道具，js/engine/items.js）；noItem：都沒有
    if (c.item != null && !(window.PhoneKit && window.PhoneKit.items && window.PhoneKit.items.has(window.PK_HOST, c.item))) return false;
    if (c.noItem != null && window.PhoneKit && window.PhoneKit.items && [].concat(c.noItem).some(function (id) { return window.PhoneKit.items.has(window.PK_HOST, id); })) return false;
    // since: { 旗標: 3 } = 那件事（旗標）發生後過了至少 3 天（">=3"、"<2" 也可以）；還沒發生 = 不成立
    if (c.since && !Object.keys(c.since).every(function (f) { var d = flagDay(f); return d != null && cmp(st.day - d, c.since[f]); })) return false;
    if (c.visits && !Object.keys(c.visits).every(function (id) { return cmp(statGet('visits', id), c.visits[id]); })) return false;
    if (c.phase && [].concat(c.phase).indexOf(st.phase) < 0) return false;
    if (c.flag && ![].concat(c.flag).every(hasFlag)) return false;
    if (c.notFlag && [].concat(c.notFlag).some(hasFlag)) return false;
    var ok = ['aff', 'pair', 'awake'].every(function (kind) {
      return Object.keys(c[kind] || {}).every(function (id) { return cmp(statGet(kind, id), c[kind][id], kind); });
    });
    if (!ok) return false;
    // pairTop: ["m1-m4", "m1-m5", "m4-m5"] = 第一組的關係比後面每一組都高（一樣高不算）
    if (c.pairTop) {
      var pt = [].concat(c.pairTop), top = statGet('pair', pairKey(pt[0]));
      if (!pt.slice(1).every(function (k) { return top > statGet('pair', pairKey(k)); })) return false;
    }
    // 戀愛、覺醒（門檻寫在 data.js 的 romance）
    if (c.lover && ![].concat(c.lover).every(isLover)) return false;
    if (c.notLover && [].concat(c.notLover).some(isLover)) return false;
    if (c.couple && ![].concat(c.couple).every(isCouple)) return false;
    if (c.notCouple && [].concat(c.notCouple).some(isCouple)) return false;
    // 後日談：epLover / epFriend: "m1"、epCouple / epPairFriend: "m1-m2"（照上面 epilogues() 挑出來的才算）
    if (c.epLover || c.epFriend || c.epCouple || c.epPairFriend) {
      var ep = epilogues();
      if (c.epLover && ep.lover !== c.epLover) return false;
      if (c.epFriend && ep.friend !== c.epFriend) return false;
      if (c.epCouple && ep.couples.indexOf(pairKey(c.epCouple)) < 0) return false;
      if (c.epPairFriend && ep.pairFriend !== pairKey(c.epPairFriend)) return false;
    }
    if (c.allAwake != null && !!c.allAwake !== allAwake()) return false;
    if (c.awakened && ![].concat(c.awakened).every(isAwake)) return false;      // awakened: "m1" = 這位已經覺醒
    if (c.notAwakened && [].concat(c.notAwakened).some(isAwake)) return false;
    if (c.awakeCount != null && !cmp(awakeCount(), c.awakeCount)) return false;
    if (c.loop != null && !cmp(loopNo(), c.loop)) return false;
    if (c.viewed) for (var vk in c.viewed) if (!cmp(window.SOSHO && window.SOSHO.viewed ? window.SOSHO.viewed(vk) : 0, c.viewed[vk])) return false;   // viewed: { web_w1: ">=3" } 看了幾次
    if (c.stayed) for (var sk in c.stayed) if (!cmp(window.SOSHO && window.SOSHO.stayed ? window.SOSHO.stayed(sk) : 0, c.stayed[sk])) return false;   // stayed: { photo_p3: ">=10" } 總共停了幾秒
    if (c.before != null && ![].concat(c.before).every(function (f) { return !!memory()[f]; })) return false;      // before: "旗標" = 以前某一輪有過
    if (c.notBefore != null && [].concat(c.notBefore).some(function (f) { return !!memory()[f]; })) return false;                     // loop: ">=2" = 第二輪以後   // awakeCount: ">=3" = 已經覺醒幾位
    // seen: "劇情#標記" 或 ["fest#yes_m2", …] = 這些都看過（劇情回想的紀錄，每一輪一起算；劇情 id 本身 = 整段播完過）
    if (c.seen != null && ![].concat(c.seen).every(function (k) { return !!(window.STORY && window.STORY.seen && window.STORY.seen(k)); })) return false;
    // gotEnding: "end_m1" 或 [...] = 這些結局拿過（結局圖鑑，每一輪一起算）
    if (c.gotEnding != null) { var eg = ((window.ENDING && window.ENDING.gallery ? window.ENDING.gallery() : {}) || {}).endings || {}; if (![].concat(c.gotEnding).every(function (k) { return !!eg[k]; })) return false; }
    if (c.any && !c.any.some(check)) return false;
    if (c.not && check(c.not)) return false;
    if (c.chance != null && !chanceOk(c)) return false;   // 機率放最後：其他條件都成立才抽
    return true;
  }

  /* 不想配對的組合（第一次玩時選、設定裡可以改）：存在 riiiize-player 的 block = { me: ["m4"], pairs: ["m4-m6"] }
   *   me = 不想和玩家配對的成員（愛情線不觸發）；pairs = 不想配對的兩位成員（CP 線、兩人的隨機／特殊／星期日劇情不出現） */
  // data.js 的 game.pairBlock: false = 這個功能先不用：一律當作沒選（以前選過的也不算）
  function blockOn() { return ((window.SITE_DATA || {}).game || {}).pairBlock !== false; }
  function blockOf() { var b = blockOn() ? (load('riiiize-player', {}) || {}).block || {} : {}; return { me: b.me || [], pairs: b.pairs || [] }; }
  function blockKey(a, b) { return [a, b].sort().join("-"); }
  window.GAME = {
    // 每晚聊天（KakaoTalk 的強制聊天）還沒聊完：不能睡覺、不能離開聊天室（js/apps/kakao.js）
    dayChatting: function () { var K = window.SOSHO_KAKAO; return !!(K && K.dayChatting && K.dayChatting()); },
    cast: cast,
    block: blockOf,
    blockOn: blockOn,
    // 重新打開（取消排除）的組合：記 catchup，下一個有事的日子把累積的好感度劇情一次播完（js/plan.js）
    setBlock: function (b) {
      var p = load('riiiize-player', {}) || {}, old = blockOf();
      var reopened = old.me.some(function (x) { return (b.me || []).indexOf(x) < 0; }) || old.pairs.some(function (x) { return (b.pairs || []).indexOf(x) < 0; });
      p.block = { me: (b.me || []).slice(), pairs: (b.pairs || []).slice() };
      if (reopened) p.bondCatchup = true;
      store('riiiize-player', p);
    },
    bondCatchup: function () { return !!(load('riiiize-player', {}) || {}).bondCatchup; },
    clearBondCatchup: function () { var p = load('riiiize-player', {}) || {}; delete p.bondCatchup; store('riiiize-player', p); },
    blockedMe: function (id) { return blockOf().me.indexOf(id) >= 0; },
    epilogues: epilogues,
    blockedPair: function (a, b) { return blockOf().pairs.indexOf(blockKey(a, b)) >= 0; },
    // 一串成員裡有沒有任何一對被排除（隨機、特殊劇情用）
    blockedAny: function (ids) { for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) if (window.GAME.blockedPair(ids[i], ids[j])) return true; return false; },
    pairs: function () {   // 所有兩兩一組：["m1-m2", "m1-m3", …]
      var ids = cast().map(function (c) { return c.id; }), out = [];
      for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) out.push(ids[i] + '-' + ids[j]);
      return out;
    },
    stat: function (kind, id) { return statGet(kind, id); },
    addStat: function (kind, id, n) { statAdd(kind, id, n); },
    setStat: function (kind, id, n) { statSet(kind, id, n); },
    apply: apply,
    check: check,
    feature: feature,
    // 開發用：直接跳到第幾天（設定 → 數值）
    setDay: function (n) { st.day = Math.max(1, n | 0); persist(); emit(); },
    get day() { return st.day; },
    get phase() { return st.phase; },
    get ended() { return st.ended || null; },   // 看完結局後：'explore'（不再換天）或 'continue'（照常過日子）
    setEnded: function (mode) { st.ended = mode; if (mode !== 'explore') delete st.ended; persist(); emit(); },
    allAwake: function () { return allAwake(); },
    isAwake: function (id) { return isAwake(id); },
    awakeCount: function () { return awakeCount(); },
    date: function (day) { return dateOf(day); },
    dateText: function (day, withWeek) { return fmt(dateOf(day), withWeek); },
    weekday: function (d) { return WEEK[(d || dateOf()).getDay()]; },
    weekdayShort: function (d) { return WEEK_S[(d || dateOf()).getDay()]; },
    onChange: function (fn) { listeners.push(fn); },
    onNight: function (fn) { nightFns.push(fn); },
    onPhase: function (phase, fn, first) { var h = (handlers[phase] = handlers[phase] || []); if (first) h.unshift(fn); else h.push(fn); },   // first = 排在最前面
    // 手機上的時鐘（狀態列、鎖定畫面、訊息時間）：setClock("22:00") = 從這個時間開始走；setClock(null) = 用現實時間
    clock: function () {
      var c = load('riiiize-clock', null);
      return c ? new Date(c.at + (Date.now() - c.real)) : new Date();
    },
    setClock: function (hm) {
      var m = /(\d+):(\d+)/.exec(hm || '');
      if (!m) { try { localStorage.removeItem('riiiize-clock'); } catch (e) {} return; }
      var d = new Date(); d.setHours(+m[1], +m[2], 0, 0);
      store('riiiize-clock', { at: d.getTime(), real: Date.now() });
    },
    // 解鎖手機後呼叫：從目前的時段開始跑（早上、放學沒有內容就直接到晚上）
    start: function () { runPhase(); },
    // 進入某一天的早上，並自動存檔（睡覺後由 js/plan.js 決定跳到哪一天）
    goTo: function (day) {
      st.day = day; st.phase = 'morning'; persist();
      if (window.SOSHO) window.SOSHO.setFlag('day_' + st.day);
      var s = saves(); s.auto = { meta: meta(), data: snapshot() }; store(SAVES, s);
      emit();
    },
    sleep: function () { window.GAME.goTo(st.day + 1); },
    totalDays: totalDays,
    shortDate: shortDate,      // Date → 9月21日／2025年9月21日
    mdText: function (md, slash) { return shortDate(dateOf(dayOfMD(md)), slash); },   // "09-21" → 9月21日（不是今年加年份）
    dayOf: dayOfMD,            // "12-24" → 第幾天
    md: mdOf,                  // 第幾天 → "12-24"
    slots: function () { return G.saveSlots || 10; },
    saves: function () { return saves(); },
    save: function (id) { writeSlot(id); },
    remove: function (id) { var s = saves(); delete s.slots[id]; store(SAVES, s); },
    loop: function () { return loopNo(); },
    /* 覺醒線索：手機裡的東西（IG 貼文、限動、X 貼文、照片、備忘錄、KakaoTalk 訊息）寫 clue: "m3_1"
     *   玩家看到它 → 記錄旗標 clue_m3_1、那位成員覺醒度 +1（同一個線索只算一次）；回傳這次是不是第一次找到 */
    findClue: function (key) {
      key = String(key || '');
      var id = key.split('_')[0];
      if (!key || !cast().some(function (c) { return c.id === id; }) || hasFlag('clue_' + key)) return false;
      if (window.SOSHO) window.SOSHO.setFlag('clue_' + key);
      statAdd('awake', id, 1);
      return true;
    },
    unlocked: unlocked,
    /* 時間循環：回到 2025/9/1 重新過這一年（DREAM END 之後）
     *   先把現在的進度存成「循環前的存檔」（設定 → 存檔與讀檔，只能讀取），
     *   再清掉這一輪的進度；保留：玩家的名字、生日、頭貼，輪數 +1，存檔、結局圖鑑、背景圖片 */
    newLoop: function () {
      var s = saves(), n = loopNo();
      var m = meta(); m.loop = n;
      s.loop = { meta: m, data: snapshot() }; store(SAVES, s);
      var player = localStorage.getItem('riiiize-player');
      var mem = memory(); Object.keys(load('riiiize-flags', {}) || {}).forEach(function (f) { mem[f] = mem[f] || n; });   // 記下是第幾輪做的
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k); }); } catch (e) {}
      if (player) localStorage.setItem('riiiize-player', player);
      store('riiiize-memory', mem);
      store('riiiize-loop', n + 1);
      try { sessionStorage.setItem('riiiizeSkipTitle', '1'); } catch (e) {}   // 重新整理後不再顯示標題畫面
      location.href = location.pathname;
    },
    // 讀檔：換成那個存檔的進度後重新整理（回到鎖定畫面）
    load: function (id) {
      var s = saves(), slot = id === 'auto' ? s.auto : id === 'loop' ? s.loop : s.slots[id];
      if (!slot) return;
      restore(slot.data);
      try { sessionStorage.setItem('riiiizeSkipTitle', '1'); } catch (e) {}
      location.href = location.pathname;
    }
  };
})();
