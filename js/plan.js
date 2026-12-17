/* =========================================================
 * 每月安排與時間推進（一學年：2025/9/1～2026/8/31）
 *
 * 月曆安排：每個月開始時（9 月是 9/7 之後）跳出那個月的月曆，把日程方塊拖到平日上（一天一個）
 *   沒放 = 回家；週末、已經過去的日子、主線強制日程的日子不能放；按「確認」後開始過日子
 *   點方塊再點日子也可以放；點已經放了方塊的日子 = 拿掉
 *
 * 時間推進：照月曆加好感、自動往後跳，停在「有事的日子」：
 *   主線劇情（story）、特殊劇情（specials 條件成立）、節日（holidays）、生日（cast 的 birthday、玩家生日）、
 *   送禮日（每月 14 日，2/14、3/14 是節日劇情）、每個星期日
 *   有事的日子：早上主線 → 放學（今天的日程／特殊劇情 → 節日、生日 → 送禮 → 星期日選人）
 *   手機只有星期日能用：星期日會出現鎖定畫面，解鎖後可以自由使用手機，晚上按「睡覺」繼續
 *   其他有事的日子：不解鎖手機，在黑底日期畫面上直接播劇情，播完自動往後跳
 *   （最後一天、看完結局之後也可以用手機）
 *
 * 好感度：每個地點去一次，plan.meet 列的單人好感 +1、兩人組合關係 +1（固定）
 *   在場的人 = cast 的 activities 有這個日程的成員
 *   特殊劇情發生的那天不加好感
 * ========================================================= */
(function () {
  'use strict';

  var PKEY = 'riiiize-plan';
  function D() { return window.SITE_DATA || {}; }
  function C() { return D().plan || {}; }
  function G() { return window.GAME; }
  function S() { return window.SOSHO; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ok(c) { return !c || G().check(c); }
  function seen(id) { return S() && S().hasFlag('scene_' + id); }
  function scene(id) { return (D().scenes || {})[id]; }
  function T() {
    var t = C().text || {}, d = {
      planTitle: '{m}月的日程規劃', planHint: '每週選三天。每天能去的地方是固定的。', confirm: '確認', weekend: '週日', mainDay: '主線', home: '回家',
      askTitle: '要做什麼？', askPhone: '玩手機', askSleep: '睡覺',
      tutorialTitle: '日程規劃', tutorialText: '每個月開始前的星期日晚上，可以規劃那個月的日程。\n每週勾選三天，確認後不可更改。',
      ok: '好', clear: '清除', sunRest: '休息', weekPick: '已選 {n} / {need}',
      giftTitle: '{m}月14日', giftHint: '要送禮物嗎？', giftMe: '要', giftAsk: '有人要', giftNo: '不要',
      giftPickOne: '要送給誰？', giftPickGiver: '誰送？', giftPickTo: '送給誰？', giftOk: '確定', back: '返回', next: '下一步', giftFrom: '送禮的人：{a}',
      giftMeText: '你把禮物送給了{a}。', giftAskText: '{a}把禮物送給了{b}。', birthday: '{name}生日', myBirthday: '我的生日', giftDay: '送禮日',
      skipped: '{from} ～ {to}',
      dayLine: '{date}\n去了{place}，遇到了{who}。',   // {place} = 地點（舞室、小學…）、{act} = 活動名稱（社團活動、訓練…）
      dayShort: '{date}，{what}。{gain}', gainLabel: '好感度', goPlace: '你去了{place}', stayHomeLine: '你回家了',
      weekTitle: '這週的安排', weekGo: '繼續', weekNobody: '沒遇到人', home: '回家', weekMet: '這幾天見到了{who}。', weekAff: '好感', weekPair: '關係', weekNoGain: '這幾天沒有遇到人。'
    };
    Object.keys(t).forEach(function (k) { d[k] = t[k]; });
    return d;
  }
  function cast() { return D().cast || []; }
  function nameOf(id) { var c = cast().filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }
  function F(k) { return !G() || !G().feature || G().feature(k); }   // 遊戲類型開關（js/game.js 的 feature）
  function acts() { return F('plan') ? C().activities || [] : []; }
  // 月曆格子裡的名字：data.js 的 cell（"|" = 換行）；沒寫就用 label
  function cellOf(id) { var a = actOf(id); return esc(a.cell || a.label).replace(/\|/g, '<br>'); }
  function actOf(id) { return acts().filter(function (a) { return a.id === id; })[0] || { id: id, label: id }; }
  function dateOf(day) { return G().date(day); }
  // 只有星期日是假日（星期六可以排日程）
  function isWeekend(day) { return dateOf(day).getDay() === 0; }
  // 這天能不能用手機：星期日、最後一天、看完結局之後
  function phoneDay(day) { return dateOf(day).getDay() === 0 || day >= G().totalDays() || !!G().ended || trialLast(day); }
  // 試玩版的最後一天（game.trialEnd 的前一天）：晚上也能自由用手機，按「睡覺」→ 前方施工中
  function trialOn() { var e = (D().game || {}).trialEnd, off = false; try { off = localStorage.getItem('riiiizeNoTrial') === '1'; } catch (er) {} return !!e && !off; }
  function trialLast(day) { return trialOn() && day === G().dayOf((D().game || {}).trialEnd) - 1; }
  function ym(day) { var d = dateOf(day); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function plans() { return load(PKEY, null) || { months: {}, days: {} }; }

  /* ---- 這天有什麼 ---- */
  function storyOn(day) {
    return (D().story || []).filter(function (s) { return (s.date ? G().dayOf(s.date) : +s.day) === day; });
  }
  function forcedOn(day) { return storyOn(day).filter(function (s) { return s.activity; })[0] || null; }
  function holidaysOn(day) { return (C().holidays || []).filter(function (h) { return G().dayOf(h.date) === day; }); }
  function birthdaysOn(day) {
    var md = G().md(day), out = cast().filter(function (c) { return c.birthday && normMD(c.birthday) === md; })
      .map(function (c) { return { id: c.id, name: c.name, scene: 'birthday_' + c.id }; });
    var pb = window.STORY && window.STORY.playerBirthday();
    if (pb && normMD(pb) === md) out.push({ id: 'me', name: window.STORY.playerName(), scene: 'birthday_me', me: true });
    return out;
  }
  function normMD(s) { var m = /(\d+)\D+(\d+)/.exec(String(s)); return m ? ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) : ''; }
  // 送禮日：每月 14 日，但有節日劇情的 14 日（2/14、3/14）不算
  // 每月 14 日送禮（data.js 的 plan.gift: false = 這個遊戲沒有送禮，例如短篇）
  function isGiftDay(day) { return F('plan') && C().gift !== false && dateOf(day).getDate() === 14 && !holidaysOn(day).length; }
  function plannedOn(day) { var a = forcedOn(day) ? null : plans().days[G().md(day)] || null; return a && acts().some(function (x) { return x.id === a; }) ? a : null; }   // 已經刪掉的日程（例如閒晃）= 沒安排
  // 今天這個日程會觸發的特殊劇情（specials：{ activity, if, scene, date }；看過就不再觸發，repeat: true 可以重複）
  function specialFor(day, act) {
    if (!act || quiet(day)) return null;   // 安靜期間（9/8～9/13）也沒有特殊劇情
    return (C().specials || []).filter(function (e) {
      return e.activity === act && (!e.date || G().dayOf(e.date) === day) && ok(e.if) && (e.repeat || !seen(e.scene)) && scene(e.scene) &&
        !G().blockedAny(e.scene.match(/m\d/g) || []);   // 不想配對的兩人的特殊劇情不觸發
    })[0] || null;
  }
  /* ---- 日程劇情 ----
   * 固定：第幾次去某個日程（plan.activities 的 milestones）→ scenes.act_日程_次數，那天停下來播
   * 隨機：plan.random（一天 chance 機率有一段：從遇到的人符合的名單裡抽一段，可重複）→ scenes.rand_日程_編號 */
  function bgOf(act) { return act === 'home' ? C().homeBg : actOf(act).bg; }
  // 暫時沒有日程劇情的日子（data.js 的 plan.quietUntil 之前，例如 9/8～9/13）：不播固定、隨機、特殊劇情（次數照算、好感照加）
  //   這段期間剛好到第幾次的固定劇情 → 記成「還沒播」（旗標 ms_pending_日程_次數），之後第一次再去那裡時補播
  //   plan.quietOpen 裡的日程（例如已經改好文本的 club）不受影響，照常播固定和隨機劇情（特殊劇情一樣不播）
  function quiet(day, act) { var q = C().quietUntil; return !!q && (day == null ? G().day : day) < G().dayOf(q) && !(act && (C().quietOpen || []).indexOf(act) >= 0); }
  function msList(act) { return actOf(act).milestones || []; }
  function milestoneOf(act, n) {
    if (quiet(null, act)) return null;
    var id = 'act_' + act + '_' + n;
    if (msList(act).indexOf(n) >= 0 && scene(id)) return id;
    // 安靜期間錯過的固定劇情：補播（一次一段，看過就不再補）
    var miss = msList(act).filter(function (m) { var k = 'act_' + act + '_' + m; return S() && S().hasFlag('ms_pending_' + act + '_' + m) && !seen(k) && scene(k); })[0];
    return miss ? 'act_' + act + '_' + miss : null;
  }
  // 次數 +1（開學週的強制日程、安靜期間也算）；安靜期間剛好到固定劇情的次數 → 記下來之後補播
  function countVisit(act) {
    G().addStat('visits', act, 1);
    var n = G().stat('visits', act);
    var early = quiet(null, act) || (C().planFrom && G().day < G().dayOf(C().planFrom));   // 開學週的強制日程也不播，之後補
    if (early && msList(act).indexOf(n) >= 0 && scene('act_' + act + '_' + n) && S()) S().setFlag('ms_pending_' + act + '_' + n);
  }
  function idsOf(key) {   // "14" → ["m1", "m4"]（cast 的 no）
    return String(key).split('').map(function (d) { var c = cast().filter(function (x) { return String(x.no) === d; })[0]; return c ? c.id : null; });
  }
  function randomFor(act, met) {
    if (quiet(null, act)) return [];
    var r = C().random || {}, chance = r.chance != null ? r.chance : 0.2;
    // 名單裡的組合（有寫劇情、不是「配對禁止」的）都可能出現；看過的也會再出現
    var list = (r[act] || []).filter(function (k) { return scene('rand_' + act + '_' + k) && !G().blockedAny(idsOf(k)); });
    if (!list.length || Math.random() >= chance) return [];
    return ['rand_' + act + '_' + list[Math.floor(Math.random() * list.length)]];
  }
  /* 日程隨機劇情播的時候加分（data.js 的 plan.random.bonus，預設 1）：單人 = 那位成員的好感 +1；兩人 = 那兩人的關係 +1 */
  function chanceFx(ids) {
    var n = C().random && C().random.bonus != null ? C().random.bonus : 1, fx = { aff: {}, pair: {} };
    ids = (ids || []).filter(Boolean);
    if (ids.length === 1) fx.aff[ids[0]] = n;
    else if (ids.length === 2) fx.pair[ids.slice().sort().join('-')] = n;
    else return;
    G().apply(fx);
  }
  function playRandom(id, next, bg) {
    var code = String(id).split('_').pop();
    if (code !== 'me') chanceFx(idsOf(code));
    window.STORY.play(id, next, null, bg);
  }
  // 回家（平日沒安排）：開學週（planFrom 之前）不算

  /* ---- 愛情線（data.js 的 plan.bond；劇情在 js/story/bond.js）；友誼只在後日談出現 ----
   *   好感到 love1 → love_成員_1（心動）；到 love2 → love_成員_2（曖昧）；到 confess → 告白（讓玩家從到門檻的人裡選一位）
   *   一輪只能有一位戀人：告白之後，其他人的愛情線就停在原地
   *   一天最多一段；from～until 之間才會觸發（開學週、最後一週不會） */
  function B() { return C().bond || null; }
  function aff(id) { return G().stat('aff', id); }
  function hasLover() { return cast().some(function (c) { return S() && S().hasFlag('confess_' + c.id); }); }
  function bondFor(day) {
    var b = B();
    if (!b || !S()) return null;
    if (day < G().dayOf(b.from || '09-08') || day > G().dayOf(b.until || '08-23')) return null;
    var byAff = cast().map(function (c) { return c.id; }).sort(function (x, y) { return aff(y) - aff(x); });
    var lover = hasLover(), love1 = b.love1, love2 = b.love2, conf = b.confess;   // 門檻不管愛情線選擇怎麼選都一樣
    if (!lover) {
      var loveIds = byAff.filter(function (id) { return !inCouple(id) && !G().blockedMe(id); });   // 已經跟別的成員在一起的人、玩家選了「不想配對」的人，不會進玩家的愛情線
      var can = loveIds.filter(function (id) { return aff(id) >= conf && seen('love_' + id + '_2'); });
      if (can.length && !S().hasFlag('confess_wait_' + ym(day))) return { kind: 'confess', ids: can };
      var l2 = loveIds.filter(function (id) { return aff(id) >= love2 && seen('love_' + id + '_1') && !seen('love_' + id + '_2') && scene('love_' + id + '_2'); })[0];
      if (l2) return { kind: 'scene', id: 'love_' + l2 + '_2' };
      var l1 = loveIds.filter(function (id) { return aff(id) >= love1 && !seen('love_' + id + '_1') && scene('love_' + id + '_1'); })[0];
      if (l1) return { kind: 'scene', id: 'love_' + l1 + '_1' };
    }
    // 成員之間的 CP 線（plan.bond.cp）：關係到 love1 心動 → love2 曖昧 → confess 告白（在一起，記旗標 couple_a-b）
    //   每位成員最多一對；玩家的戀人不會進 CP 的第 2 階段以後；已經在一對裡的人也不會
    var cp = cpFor();
    if (cp) return cp;
    return null;
  }
  function pairs() { var ids = cast().map(function (c) { return c.id; }), out = []; ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) { out.push([a, b]); }); }); return out; }
  function inCouple(id) { return pairs().some(function (p) { return p.indexOf(id) >= 0 && S().hasFlag('couple_' + p[0] + '-' + p[1]); }); }
  function cpFor() {
    var c = (B() || {}).cp;
    if (!c) return null;
    var steps = [c.love1, c.love2, c.confess];   // 心動 → 曖昧 → 告白（在一起）
    var list = pairs().map(function (p) { return { p: p, key: p[0] + '-' + p[1], v: G().stat('pair', p[0] + '-' + p[1]) }; })
      .sort(function (x, y) { return y.v - x.v; });
    for (var i = 0; i < list.length; i++) {
      var it = list[i], base = 'cp_' + it.p[0] + '_' + it.p[1] + '_';
      if (S().hasFlag('couple_' + it.key) || G().blockedPair(it.p[0], it.p[1])) continue;   // 玩家選了「不想配對」的兩人：CP 線不觸發
      // 第幾段還沒看過
      var n = 1; while (n <= 3 && seen(base + n)) n++;
      if (n > 3 || it.v < steps[n - 1] || !scene(base + n)) continue;
      // 第 2 段以後：兩個人都不能是玩家的戀人、也不能已經在別的一對裡
      if (n >= 2 && it.p.some(function (id) { return S().hasFlag('confess_' + id) || inCouple(id); })) continue;
      return { kind: 'scene', id: base + n, couple: n === 3 ? it.key : null };
    }
    return null;
  }
  // 告白：先播 confess_intro，再選一位（或「還不是時候」= 這個月不再問）
  function confess(ids, done) {
    var t = T();
    playIf('confess_intro', function () {
      chooser({ title: t.confessTitle || '你想告白的人是——', hint: t.confessHint || '一輪只能選一位', max: 1, min: 1,
        exclude: cast().map(function (c) { return c.id; }).filter(function (id) { return ids.indexOf(id) < 0; }),
        goLabel: t.confessGo || '告白', altLabel: t.confessWait || '還不是時候',
        onAlt: function () { S().setFlag('confess_wait_' + ym(G().day)); playIf('confess_wait', done); },
        onGo: function (pick) { S().setFlag('confess_' + pick[0]); playIf('confess_' + pick[0], done); } });
    });
  }

  // 有事的日子 = 要停下來（可以使用手機）
  function isStop(day) {
    if (trialLast(day)) return true;   // 試玩版最後一天一定停下來（晚上自由用手機）
    if (storyOn(day).length || holidaysOn(day).length || birthdaysOn(day).length || isGiftDay(day)) return true;
    if (bondFor(day)) return true;   // 愛情線、CP 線的劇情
    if (dateOf(day).getDay() === 0) return true;   // 星期日：夜間自由使用手機
    if (day >= G().totalDays()) return true;
    if (!isWeekend(day) && !forcedOn(day)) {   // 這次去剛好是第幾次的固定劇情
      var a = plannedOn(day);
      if (a && !quiet(day, a) && milestoneOf(a, G().stat('visits', a) + 1)) return true;
    }
    if (!isWeekend(day) && !forcedOn(day) && plannedOn(day)) return true;   // 有排日程的日子停下來（先一句話，再播當天的劇情）
    return !isWeekend(day) && !!specialFor(day, plannedOn(day));
  }

  /* ---- 好感度：日程每次的總量平分給在場的人 ---- */
  // 這次去會遇到誰：從會出現在這個日程的成員裡隨機挑 1 位～全部（每次都重新抽）
  // 這次去會遇到誰：data.js 的 plan.meet（固定）
  function meetOf(act) { return ((C().meet || {})[act] || []).map(String); }
  function membersOf(act) {
    // 名單裡的單人＋組合裡的人都算「遇到」（每週卡片、一句話顯示用）；加分只照名單（meetFx）
    var ids = []; meetOf(act).forEach(function (k) { idsOf(k).forEach(function (id) { if (id && ids.indexOf(id) < 0) ids.push(id); }); });
    return cast().map(function (c) { return c.id; }).filter(function (id) { return ids.indexOf(id) >= 0; });   // 照 cast 的順序
  }
  // 日程的加分：plan.meet 裡列的單人好感、兩人組合關係各 +meetGain
  function meetFx(act) {
    var n = C().meetGain != null ? C().meetGain : 1, fx = { aff: {}, pair: {} };
    meetOf(act).forEach(function (k) {
      var ids = idsOf(k).filter(Boolean);
      if (ids.length === 1) fx.aff[ids[0]] = n;
      else if (ids.length === 2) fx.pair[ids.slice().sort().join('-')] = n;
    });
    return fx;
  }
  // 回傳這次遇到的人（日程的一句話用）
  function doActivity(act) {
    if (!act) return [];
    var ids = membersOf(act);
    countVisit(act);
    if (S()) S().setFlag('act_' + act);
    G().apply(meetFx(act));
    return ids;
  }
  // 「9月8日（星期一）\n去了會辦，遇到了鄭成燦和李炤熙。」（plan.text.dayLine 可以改；活動可以寫自己的 line）
  function joinNames(ids) {
    var n = ids.map(nameOf);
    return n.length <= 1 ? (n[0] || '') : n.slice(0, -1).join('、') + '和' + n[n.length - 1];
  }
  function dayLine(day, act, ids) {
    var t = T(), d = dateOf(day), a = actOf(act);
    return (a.line || t.dayLine)
      .replace('{date}', (d.getMonth() + 1) + '月' + d.getDate() + '日（' + G().weekday(d) + '）')
      .replace('{act}', a.label).replace('{place}', a.place || a.label).replace('{who}', joinNames(ids));
  }

  // 每天的一句話：「9/16（二）　去舞室　將太郎 +2、元彬 +2」（回家：「9/16（二）　回家」）
  function gainText(fx) {
    // 「（好感度：將太郎 +2、元彬 +2、將太郎×元彬 +15）」：先每個人的好感，再兩人的關係
    if (!fx || !fx.aff) return '';
    var order = cast().map(function (c) { return c.id; });
    var sh = function (id) { var c = cast().filter(function (x) { return x.id === id; })[0] || {}; return c.short || c.name || id; };
    var parts = order.filter(function (id) { return fx.aff[id]; }).map(function (id) { return sh(id) + ' +' + fx.aff[id]; })
      .concat(Object.keys(fx.pair || {}).filter(function (k) { return fx.pair[k]; }).map(function (k) { var p = k.split('-'); return sh(p[0]) + '×' + sh(p[1]) + ' +' + fx.pair[k]; }));
    return parts.length ? '（' + T().gainLabel + '：' + parts.join('、') + '）' : '';
  }
  function shortDate(day) { var d = dateOf(day); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + G().weekday(d).replace('星期', '') + '）'; }
  function shortLine(day, act, fx) {
    var t = T(), what = act === 'home' ? t.stayHomeLine : t.goPlace.replace('{place}', actOf(act).place || actOf(act).label);
    return t.dayShort.replace('{date}', shortDate(day)).replace('{what}', what).replace('{gain}', gainText(fx));
  }

  /* ---- 一句話帶過（用對話框） ---- */
  // bg = 這句話的背景（日程、回家…）；沒給就用 plan.narrateBg → storyBg
  function narrate(text, done, bg, opts) {
    D().scenes = D().scenes || {};
    D().scenes.__narrate = [{ bg: bg || C().narrateBg || D().storyBg || (D().home || {}).wallpaper || '' }, { text: text }];
    window.STORY.play('__narrate', done, null, null, opts);
  }
  // 只有日程的日子（沒有主線、節日、生日、送禮、愛情線、聊天，也不是星期日）：不出黑底日期畫面，一句話之間直接換字
  function plainDay(day) {
    if (isWeekend(day) || forcedOn(day) || phoneDay(day) || day >= G().totalDays()) return false;
    if (storyOn(day).length || holidaysOn(day).length || birthdaysOn(day).length || isGiftDay(day) || bondFor(day)) return false;
    if (window.SOSHO_KAKAO && window.SOSHO_KAKAO.dayChatFor(G().md(day))) return false;
    if (specialFor(day, plannedOn(day))) return false;
    return !!plannedOn(day);
  }
  function held() { return !!(window.STORY && window.STORY.held && window.STORY.held()); }
  function dropHeld(fast) { if (window.STORY && window.STORY.dropHeld) window.STORY.dropHeld(fast); }
  function playIf(id, done, bg) { if (id && scene(id)) window.STORY.play(id, done, null, bg); else done(); }
  function series(fns, done) { var i = 0; (function next() { if (i >= fns.length) { done(); return; } fns[i++](next); })(); }

  /* ---- 選人的畫面（星期日、送禮）---- */
  function chooser(opt, done) {
    var t = T(), el = document.createElement('div'), picked = [];
    el.className = 'sch';
    function render() {
      el.innerHTML = '<div class="sch-in"><small>' + esc(G().dateText(null, true)) + '</small><b>' + esc(opt.title) + '</b>' +
        (opt.hint ? '<p>' + esc(opt.hint) + '</p>' : '') +
        (opt.buttons ? '<div class="sch-col' + (opt.same ? ' same' : '') + '">' + opt.buttons.map(function (b, i) { return '<button type="button" data-btn="' + i + '">' + esc(b.label) + '</button>'; }).join('') + '</div>'
          : '<div class="sch-cast">' + cast().filter(function (c) { return (opt.exclude || []).indexOf(c.id) < 0; }).map(function (c) {
              var k = picked.indexOf(c.id);
              return '<button type="button" data-meet="' + esc(c.id) + '"' + (k >= 0 ? ' class="on"' : '') + '><img src="' + esc(c.avatar || 'images/default_avatar.png') + '" alt=""><span>' + esc(c.name) + '</span>' +
                (opt.max === 2 && opt.ordered && k >= 0 ? '<i>' + (k === 0 ? 'A' : 'B') + '</i>' : '') + '</button>';
            }).join('') + '</div>' +
            '<div class="sch-actions"><button type="button" class="sch-home" data-alt>' + esc(opt.altLabel) + '</button>' +
            '<button type="button" class="sch-go" data-go' + (picked.length < (opt.min || 1) ? ' disabled' : '') + '>' + esc(opt.goLabel) + '</button></div>') +
        '</div>';
    }
    render();
    document.getElementById('phone').appendChild(el);
    void el.offsetWidth; el.classList.add('show');
    // 關閉中（淡出的 0.25 秒）再點不算：避免連點兩次「確定」執行兩次
    var closing = false;
    function close(fn) { if (closing) return; closing = true; el.classList.remove('show'); setTimeout(function () { el.remove(); fn(); }, 250); }
    el.addEventListener('click', function (e) {
      if (closing) return;
      var b;
      if ((b = e.target.closest('[data-btn]'))) { var bt = opt.buttons[+b.dataset.btn]; close(function () { bt.run(); }); return; }
      if ((b = e.target.closest('[data-meet]'))) {
        var id = b.dataset.meet, k = picked.indexOf(id);
        if (k >= 0) picked.splice(k, 1);
        else { if (picked.length >= opt.max) picked.shift(); picked.push(id); }
        render(); return;
      }
      if (e.target.closest('[data-go]') && picked.length >= (opt.min || 1)) { var ids = picked.slice(); close(function () { opt.onGo(ids); }); return; }
      if (e.target.closest('[data-alt]')) { close(function () { opt.onAlt(); }); return; }
    });
  }

  /* 送禮的劇情（js/story/gift.js）：names = 依序找的劇情 id，第一個有寫的就播；都沒寫 → fallback（一句旁白）
   *   劇情裡 who: "{b}" = 收禮的人、文字裡 {a} = 送禮的人、{b} = 收禮的人的名字 */
  function giftScene(names, a, b, fallback, done) {
    var id = names.filter(function (n) { return n && scene(n); })[0];
    if (!id) { fallback(); return; }
    var short = function (x) { var c = cast().filter(function (y) { return y.id === x; })[0]; return c ? (c.short || c.name) : x; };
    D().scenes.__gift = scene(id).map(function (st) {
      var o = {}; Object.keys(st).forEach(function (k) { o[k] = st[k]; });
      if (o.who === '{b}') o.who = b; else if (o.who === '{a}') o.who = a;
      if (typeof o.text === 'string') o.text = o.text.replace(/\{a\}/g, a ? short(a) : '').replace(/\{b\}/g, b ? short(b) : '');
      return o;
    });
    window.STORY.play('__gift', done, null, C().giftBg || C().narrateBg || D().storyBg);
  }
  // 14 日：送禮
  function gift(done) {
    var g = C().gift || {}, t = T(), m = dateOf(G().day).getMonth() + 1;
    chooser({ title: t.giftTitle.replace('{m}', m), hint: t.giftHint, buttons: [
      { label: t.giftMe, run: function () {
        chooser({ title: t.giftPickOne, max: 1, min: 1, goLabel: t.giftOk, altLabel: t.back,
          onAlt: function () { gift(done); },
          onGo: function (ids) {
            var fx = { aff: {} }; fx.aff[ids[0]] = g.aff != null ? g.aff : 6; G().apply(fx);
            if (S()) S().setFlag('gift_' + G().md(G().day) + '_' + ids[0]);
            giftScene(['gift_' + ids[0]], null, ids[0],
              function () { narrate(t.giftMeText.replace('{a}', nameOf(ids[0])), done); }, done);
          } });
      } },
      // 請別人送：先選送禮的人，再選收禮的人（不能選同一個人）
      { label: t.giftAsk, run: function askGiver() {
        chooser({ title: t.giftPickGiver, max: 1, min: 1, goLabel: t.next || '下一步', altLabel: t.back,
          onAlt: function () { gift(done); },
          onGo: function (a) {
            chooser({ title: t.giftPickTo, hint: t.giftFrom.replace('{a}', nameOf(a[0])), max: 1, min: 1, exclude: a, goLabel: t.giftOk, altLabel: t.back,
              onAlt: askGiver,
              onGo: function (b) {
                var fx = { pair: {} }; fx.pair[a[0] + '-' + b[0]] = g.pair != null ? g.pair : 15; G().apply(fx);
                giftScene(['gift_by_' + a[0] + '_' + b[0], 'gift_by_' + a[0]], a[0], b[0],
                  function () { narrate(t.giftAskText.replace('{a}', nameOf(a[0])).replace('{b}', nameOf(b[0])), done); }, done);
              } });
          } });
      } },
      { label: t.giftNo, run: done }
    ] }, done);
  }

  /* 玩家生日許願（劇情步驟 { wish: { aff: 6, pair: 15 } }，js/story.js 呼叫）：
   *   和一個人更親近 → 那位好感 +aff；讓兩個人感情更好 → 那一對關係 +pair
   *   done({ kind: 'aff' | 'pair', ids }）；noFx = 回想，不加數值 */
  function wish(opt, done, noFx) {
    var t = T(), aff = opt.aff != null ? opt.aff : 6, pair = opt.pair != null ? opt.pair : 15;
    chooser({ title: t.wishTitle || '許一個願望', hint: t.wishHint != null ? t.wishHint : '這是一個增加好感度的好機會。', same: true, buttons: [
      { label: t.wishAff || '希望和一個人更親近', run: function () {
        chooser({ title: t.wishPickOne || '和誰？', max: 1, min: 1, goLabel: t.giftOk, altLabel: t.back,
          onAlt: function () { wish(opt, done, noFx); },
          onGo: function (ids) {
            if (!noFx) { var fx = { aff: {} }; fx.aff[ids[0]] = aff; G().apply(fx); if (S()) S().setFlag('wish_aff_' + ids[0]); }
            done({ kind: 'aff', ids: ids });
          } });
      } },
      { label: t.wishPair || '希望有兩個人感情更好', run: function () {
        chooser({ title: t.wishPickTwo || '哪兩個人？', hint: t.wishPickTwoHint || '', max: 2, min: 2, goLabel: t.giftOk, altLabel: t.back,
          onAlt: function () { wish(opt, done, noFx); },
          onGo: function (ids) {
            var key = ids.slice().sort().join('-');
            if (!noFx) { var fx = { pair: {} }; fx.pair[key] = pair; G().apply(fx); if (S()) S().setFlag('wish_pair_' + key); }
            done({ kind: 'pair', ids: ids });
          } });
      } }
    ] }, function () {});
  }

  /* ---- 一天裡的每一格（照預設順序；plan.dayOrder 有寫那天就照它排）---- */
  var dayEndChat = false;   // 這天最後一格是聊天（星期日聊完要漸黑再出現鎖定畫面）
  function dayItems(day) {
    var md = G().md(day), K = window.SOSHO_KAKAO, out = [], forced = forcedOn(day);
    var chats = ((D().kakao || {}).dayChats || []).filter(function (c) { return c.date === md; });
    if (isGiftDay(day)) out.push({ key: 'gift', kind: 'gift' });
    var st = storyOn(day).map(function (s, i) { return { s: s, i: i }; })
      .sort(function (a, b) { return ((a.s.phase || 'morning') === 'morning' ? 0 : 1) - ((b.s.phase || 'morning') === 'morning' ? 0 : 1) || a.i - b.i; });
    st.forEach(function (x) {
      var s = x.s;
      out.push({ key: 'story:' + s.scene, kind: 'story', run: function (next) {
        if (!ok(s.if) || (seen(s.scene) && !s.repeat)) { next(); return; }
        window.STORY.play(s.scene, next, null, s.bg || bgOf(s.activity));
      } });
    });
    if (F('plan') && !forced && !isWeekend(day)) out.push({ key: 'activity', kind: 'activity', run: function (next) { activityDay(day, next); } });
    holidaysOn(day).forEach(function (h) { out.push({ key: 'holiday:' + (h.scene || h.date), kind: 'holiday', run: function (next) { playIf(h.scene, next); } }); });
    var meLate = null;
    birthdaysOn(day).forEach(function (b) {
      var it = { key: 'bday:' + b.id, kind: 'bday', run: function (next) { playIf(b.scene, next); } };
      if (b.me && chats.length) meLate = it; else out.push(it);   // 玩家生日剛好有每晚聊天（開學週）：預設排在聊天之後
    });
    if (F('stats')) out.push({ key: 'bond', kind: 'bond', run: function (next) { bondRun(next); } });
    chats.forEach(function (c) { out.push({ key: 'chat:' + (c.id || c.date), kind: 'chat', def: c }); });
    if (meLate) out.push(meLate);
    // SORT 月曆排的順序：寫在裡面的照它排；沒寫到的（之後新加的）放在預設順序裡前一格的後面
    var want = (C().dayOrder || {})[md];
    if (!want || !want.length) return out;
    var byKey = {}; out.forEach(function (x) { byKey[x.key] = x; });
    var res = want.filter(function (k) { return byKey[k]; }).map(function (k) { return byKey[k]; });
    out.forEach(function (x, n) {
      if (res.indexOf(x) >= 0) return;
      var at = 0;
      for (var j = n - 1; j >= 0; j--) { var q = res.indexOf(out[j]); if (q >= 0) { at = q + 1; break; } }
      res.splice(at, 0, x);
    });
    return res;
  }
  // 日程：那天的一句話 → 特殊劇情 或 第幾次的固定劇情 → 隨機劇情（符合的都播）；背景 = 那個日程的 bg；特殊劇情那天不加好感
  function activityDay(day, done) {
    var act = plannedOn(day);
    if (!act) { done(); return; }
    var sp = specialFor(day, act), steps = [], met, fx = null;
    if (sp) { countVisit(act); met = membersOf(act); }
    else { met = doActivity(act); fx = meetFx(act); }
    var txt = shortLine(day, act, fx);
    pendWeek({ day: day, act: act, met: met || [], fx: fx });   // 記進這週的紀錄（星期日結束後的卡片用）
    steps.push(function (next) { narrate(txt, next, bgOf(act), { hold: true, reuse: true }); });   // 對話框留著：明天也只有一句話 → 直接換字
    if (sp) steps.push(function (next) { window.STORY.play(sp.scene, next, null, sp.bg || actOf(act).bg); });
    var ms = milestoneOf(act, G().stat('visits', act));
    if (ms) steps.push(function (next) { window.STORY.play(ms, next, null, bgOf(act)); });
    randomFor(act, met).forEach(function (id) { steps.push(function (next) { playRandom(id, next, bgOf(act)); }); });
    series(steps, done);
  }
  // 愛情線、CP 線：一天最多一段（判斷放到那時候，才會算進今天加的好感）
  //   重新打開「愛情線選擇」裡排除的組合之後（GAME.bondCatchup）：這一天把累積到的好感度劇情一段接一段播完
  function bondRun(done) {
    var runs = 0;
    (function bondStep() {
      var bd = bondFor(G().day), more = G().bondCatchup && G().bondCatchup() && runs < 30;
      if (!bd) { if (G().clearBondCatchup) G().clearBondCatchup(); done(); return; }
      runs++;
      var after = function () { if (more) bondStep(); else done(); };
      if (bd.kind === 'confess') confess(bd.ids, after);
      else { if (bd.couple && S()) S().setFlag('couple_' + bd.couple); playIf(bd.id, after); }
    })();
  }

  /* ---- 有事的日子的放學 ---- */
  if (window.GAME) {
    /* 一天的順序：主線劇情、節日、生日、14 日送禮、每晚聊天（強制訊息）、日程、愛情線／CP 線，全部排成一列依序播
     *   預設：送禮 → 主線（早上的在前）→ 日程（一句話、特殊／固定／隨機劇情）→ 節日 → 生日 → 愛情線／CP → 每晚聊天 → 玩家生日（那天有聊天的話）
     *   data.js 的 plan.dayOrder 寫了那天（SORT 月曆拖曳排的）就照它：{ "09-01": ["story:d0901", "chat:09-01", …] }
     *   每一格開始時記下旗標（di_第幾天_格子），重新整理、讀檔不會重播；日程不會重複加好感 */
    G().onPhase('afterschool', function (done) {
      var day = G().day, md = G().md(day), K = window.SOSHO_KAKAO;
      var resumed = window.STORY && window.STORY.resumed('afterschool');
      if (resumed && !(S() && S().hasFlag('di_' + day + '_start'))) { done(); return; }   // 舊存檔：放學的劇情剛剛已經接著播完
      if (S()) S().setFlag('di_' + day + '_start');
      if (location.hash !== '#/home') location.hash = '#/home';
      var forced = forcedOn(day);
      // 開學週的強制日程：不加好感，但算次數（同一天只算一次，重新整理也不會重複算）
      if (forced && S()) {
        S().setFlag('act_' + forced.activity);
        if (!S().hasFlag('visit_forced_' + day)) { S().setFlag('visit_forced_' + day); countVisit(forced.activity); }
      }
      var items = dayItems(day), phoneOpen = false;
      dayEndChat = false;
      function begun(k) { return S() && S().hasFlag('di_' + day + '_' + k); }
      function mark(k) { if (S()) S().setFlag('di_' + day + '_' + k); }
      // 從聊天室回到劇情：漸黑 → 黑底日期畫面
      function backToStage(fn) { if (!phoneOpen) { fn(); return; } phoneOpen = false; blackCut(function () { S().replaceHash('#/home'); stage(day); fn(); }); }
      var steps = [];
      items.forEach(function (it, n) {
        steps.push(function (next) {
          if (it.kind === 'chat') {
            if (!K || !K.dayChatDone || K.dayChatDone(it.def) || !K.dayChatOk(it.def)) { next(); return; }
            var lastOne = !items.slice(n + 1).some(function (x) { return x.kind !== 'chat' || (K.dayChatOk(x.def) && !K.dayChatDone(x.def)); });
            dropHeld(); stage(null);
            G().setClock((D().game || {}).nightTime || '22:00');
            var lk = document.getElementById('lock'); if (lk) lk.remove();
            document.getElementById('phone').classList.remove('locked');
            phoneOpen = true; chaining = true;
            dayEndChat = lastOne;
            // 最後一格、不能用手機的日子：照舊等一下（endWait）再進入下一天；其他：聊完馬上接下一格
            K.dayChat(it.def, function () { chaining = false; setTimeout(next, 400); }, phoneDay(day) || !lastOne);
            return;
          }
          if (it.kind === 'gift') {
            var gk = 'giftdone_' + day;
            if (S() && S().hasFlag(gk)) { next(); return; }
            backToStage(function () { setTimeout(function () { gift(function () { if (S()) S().setFlag(gk); next(); }); }, 300); });
            return;
          }
          if (begun(it.key)) { next(); return; }
          backToStage(function () { mark(it.key); it.run(next); });
        });
      });
      setTimeout(function () { series(steps, done); }, steps.length ? 300 : 0);
    });
  }

  /* ---- 月曆安排 ---- */
  // 每週（星期一～日）算在星期一所在的月份：跨月的那週已經在上個月排過，新的月份從第一個星期一開始要排
  function weekMon(day) { return day - (dateOf(day).getDay() + 6) % 7; }
  function needPlan(day) {
    var from = G().dayOf(C().planFrom || '09-08');
    return day >= from && !plans().months[ym(Math.max(1, weekMon(day)))];
  }
  // 打開月曆（第一次先出說明卡）
  function openPlan(day, done) {
    var open = function () { planner(day, done); };
    if (!S().hasFlag('plan_tutorial')) { S().setFlag('plan_tutorial'); tutorial(open); } else open();
  }
  /* 月曆（一個月排一次）：每週一列，勾選三天；星期幾去哪裡是固定的（data.js 的 plan.weekdays）
   *   過去的日子、開學週的強制日程不能勾；跨月的那週整週在星期一所在的月份排；那週能勾的不到三天就全部勾；星期日 = 休息（顯示但不能勾） */
  function weekdayAct(wd) { return (C().weekdays || {})[wd] || null; }
  function planner(day, done) {
    var t = T(), d0 = dateOf(Math.max(1, weekMon(day))), y = d0.getFullYear(), m = d0.getMonth(), p = plans(), per = C().perWeek || 3;   // 這週星期一所在的月份
    var el = document.createElement('div');
    el.className = 'pl pl-wk';
    function dayIdx(dt) { return Math.round((dt - G().date(1)) / 864e5) + 1; }
    function pad(x) { return ('0' + x).slice(-2); }
    function mdOf(dt) { return pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); }
    // 這個月的每一週（星期一開頭）：星期一在這個月的週，整週都在這張月曆排（跨到下個月的日子也能勾）
    //   星期一在上個月的那週（月初的幾天）已經在上個月的月曆排過了 → 不再出現
    //   { cells: [星期一～六：{ d: 日期, key: "MM-DD", ok }] }
    var weeks = [], mon = new Date(y, m, 1);
    while (mon.getDay() !== 1) mon.setDate(mon.getDate() + 1);
    for (; mon.getMonth() === m; mon.setDate(mon.getDate() + 7)) {
      var w = { cells: {} };
      for (var wd = 1; wd <= 6; wd++) {
        var dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + wd - 1), di = dayIdx(dt);
        if (di > G().totalDays()) continue;
        w.cells[wd] = { d: dt, key: mdOf(dt), ok: di >= day && !forcedOn(di) && !!weekdayAct(wd) };
      }
      weeks.push(w);
    }
    weeks = weeks.filter(function (w) { return Object.keys(w.cells).some(function (k) { return w.cells[k].ok; }); });
    function need(w) { return Math.min(per, Object.keys(w.cells).filter(function (k) { return w.cells[k].ok; }).length); }
    function picked(w) { return Object.keys(w.cells).filter(function (k) { return w.cells[k].ok && p.days[w.cells[k].key]; }).length; }
    function ready() { return weeks.every(function (w) { return picked(w) === need(w); }); }
    function render() {
      el.innerHTML = '<div class="pl-in"><b class="pl-title">' + esc(t.planTitle.replace('{m}', m + 1)) + '</b><p>' + esc(t.planHint) + '</p>' +
        '<div class="pl-weeks">' + weeks.map(function (w, wi) {
          var ks = Object.keys(w.cells).map(Number).sort(function (a, b) { return a - b; }), f = w.cells[ks[0]].d, l = w.cells[ks[ks.length - 1]].d;
          return '<div class="pl-week"><div class="pl-wk-head"><span>' + (f.getMonth() + 1) + '/' + f.getDate() + '～' + (l.getMonth() + 1) + '/' + l.getDate() + '</span>' +
            '<em' + (picked(w) === need(w) ? ' class="done"' : '') + '>' + esc(t.weekPick.replace('{n}', picked(w)).replace('{need}', need(w))) + '</em></div><div class="pl-wds">' +
            [1, 2, 3, 4, 5, 6, 0].map(function (wd) {
              if (wd === 0) return '<button type="button" class="pl-wd pl-sun" disabled><b>日</b><i>' + esc(t.sunRest) + '</i></button>';   // 星期日：休息（不能選）
              var c = w.cells[wd], a = weekdayAct(wd), on = c && c.ok && p.days[c.key];
              return '<button type="button" class="pl-wd' + (on ? ' on' : '') + '"' + (c && c.ok ? ' data-wk="' + wi + '" data-wd="' + wd + '"' : ' disabled') + '>' +
                '<b>' + '一二三四五六'[wd - 1] + '</b><i>' + esc(a ? (actOf(a).place || actOf(a).label) : '') + '</i></button>';
            }).join('') + '</div></div>';
        }).join('') + '</div>' +
        '<div class="pl-actions"><button type="button" class="pl-clear" data-clear>' + esc(t.clear) + '</button>' +
          '<button type="button" class="pl-ok" data-confirm' + (ready() ? '' : ' disabled') + '>' + esc(t.confirm) + '</button></div></div>';
    }
    function setCell(w, wd, on) { var c = w.cells[wd]; if (!c || !c.ok) return; if (on) p.days[c.key] = weekdayAct(wd); else delete p.days[c.key]; }
    render();
    document.getElementById('phone').appendChild(el);
    void el.offsetWidth; el.classList.add('show');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wk]');
      if (b) {
        var w = weeks[+b.dataset.wk], wd = +b.dataset.wd, c = w.cells[wd];
        if (p.days[c.key]) setCell(w, wd, false);
        else if (picked(w) < need(w)) setCell(w, wd, true);   // 一週最多三天
        render(); return;
      }
      if (e.target.closest('[data-clear]')) {
        weeks.forEach(function (w) { Object.keys(w.cells).forEach(function (k) { setCell(w, +k, false); }); });
        render(); return;
      }
      if (e.target.closest('[data-confirm]') && ready()) {
        var mk = ym(Math.max(1, weekMon(day)));
        p.months[mk] = 1; store(PKEY, p);
        if (S()) S().setFlag('planned_' + mk);
        el.classList.remove('show');
        setTimeout(function () { el.remove(); done(); }, 250);
      }
    });
  }
  // 第一次排日程之前的說明：跟開場填名字、前方施工中一樣的粉色格紋卡片（文字 = plan.text 的 tutorialTitle、tutorialText）
  function tutorial(done) {
    var t = T(), w = document.createElement('div');
    w.className = 'vn-name pl-tip';
    w.innerHTML = '<form autocomplete="off"><b>' + esc(t.tutorialTitle) + '</b><p>' + esc(t.tutorialText).replace(/\n/g, '<br>') + '</p>' +
      '<button type="button" data-tip-ok>' + esc(t.ok) + '</button></form>';
    document.getElementById('phone').appendChild(w);
    w.addEventListener('click', function (e) { if (e.target.closest('[data-tip-ok]')) { w.remove(); done(); } });
  }

  /* ---- 睡覺：往後跳到下一個有事的日子（沒事的日子照月曆加好感） ----
   * cb({ from, to })：from = 跳過的第一天，to = 停下來的那天 */
  // onLine(day, text, next)：有安排日程、沒有劇情的日子，用一句話告訴玩家今天和誰做了什麼
  // 跳過去的日子（有安排日程、沒有劇情）先收集起來，停下來之前用「這週的安排」一次顯示（onWeek）
  //   之後想在每週回顧裡加隨機事件、小劇情，就在 go() 的 onWeek 這裡加
  // 停下來的日子（有生日、節日等劇情）排的日程：存起來，下一次的「這週的安排」卡片一起列出
  var WKEY = 'riiiize-weekpend';
  function pendWeek(w) { var l = load(WKEY, []) || []; if (!l.some(function (x) { return x.day === w.day; })) { w.rnd = []; l.push(w); store(WKEY, l); } }
  // 星期日結束（星期日晚上按睡覺）→ 這週的卡片（週一～週日）
  function weekLog() { return load(WKEY, []) || []; }
  function sleep(cb, onWeek) {
    // 這週的紀錄（每天的一句話記下來的）：星期日結束（星期日晚上睡覺）才拿出來做成卡片；其他日子留著繼續記
    var day = G().day + 1, from = day, week = [];
    if (dateOf(G().day).getDay() === 0) { week = weekLog(); try { localStorage.removeItem(WKEY); } catch (e) {} }
    function flush(next) { if (!week.length || !onWeek) { next(); return; } var w = week; week = []; onWeek(w, next); }
    (function loop() {
      while (day <= G().totalDays()) {
        if (needPlan(day)) {   // 平常在星期日晚上就排好了；沒排到（例如讀檔）才在這裡補
          dropHeld();
          flush(function () { openPlan(day, loop); });
          return;
        }
        if (isStop(day)) break;
        if (S()) S().setFlag('day_' + day);
        var act = !isWeekend(day) && plannedOn(day);
        if (act) {   // 有安排：加好感，記進這週的回顧（可能觸發隨機劇情）
          G().setDay(day);
          var met = doActivity(act);
          pendWeek({ day: day, act: act, met: met, fx: meetFx(act) });
        }
        day++;
      }
      day = Math.min(day, G().totalDays());
      flush(function () {
        G().goTo(day);
        cb && cb({ from: from, to: day });
      });
    })();
  }

  // 行事曆小工具用：某一天要顯示的事件（節日、生日、送禮日、特殊事件名稱、當天的安排）
  function eventsOn(day) {
    var t = T(), out = [];
    holidaysOn(day).forEach(function (h) { out.push({ title: h.title, color: h.color || '#ff3b30', mark: true }); });
    birthdaysOn(day).forEach(function (b) { out.push({ title: b.me ? t.myBirthday : t.birthday.replace('{name}', b.name), color: '#ff9500', mark: true }); });
    // 送禮日（14 日）不標在行事曆上
    (C().specials || []).forEach(function (e) { if (e.date && e.title && G().dayOf(e.date) === day && ok(e.if)) out.push({ title: e.title, color: e.color || '#ff9500', mark: true }); });
    // 日程（開學週的強制日程、自己排的）不列在行事曆上：只列生日和節日
    return out;
  }

  /* ---- 一天一天的流程 ----
   * go()：畫面變暗 → 往後跳到下一個有事的日子 →
   *   每一天都在黑底日期畫面上直接開始（不用解鎖）
   *   星期日（能用手機的日子）：劇情都結束 → 鎖定畫面，解鎖後自由使用手機
   *   其他日子：晚上自動再往後跳 */
  var going = false;
  function fadeEl() {
    var f = document.createElement('div');
    f.className = 'day-fade';
    document.getElementById('phone').appendChild(f);
    void f.offsetWidth; f.classList.add('show');
    return f;
  }
  // 黑底日期畫面：日期、星期；plan.dayLabels 有寫的日子多一行（例如 9/1「開學日」）
  function dateHTML(day) {
    var d = dateOf(day), key = ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), label = (C().dayLabels || {})[key];
    return '<div><b>' + (d.getMonth() + 1) + '月' + d.getDate() + '日</b><span>' + esc(G().weekday(d)) + '</span>' + (label ? '<em class="day-label">' + esc(label) + '</em>' : '') + '</div>';
  }
  // 不能用手機的日子：蓋在主畫面上的黑底日期畫面（劇情在它上面播）
  // plain = 只有日程的日子：一片黑、不顯示日期（對話框直接換字）
  function stage(day, plain) {
    var el = document.getElementById('day-stage');
    if (!plain) document.getElementById('phone').classList.remove('story-full');   // 劇情之間藏起來的狀態列：換天、回到手機時放回來
    if (day == null) { if (el) el.remove(); if (S()) S().setDarkStatus(false); return; }
    if (!el) { el = document.createElement('div'); el.id = 'day-stage'; el.className = 'day-stage'; document.getElementById('phone').appendChild(el); }
    el.innerHTML = dateHTML(day); el.classList.toggle('blank', !!plain);
    if (S()) S().setDarkStatus(true);
  }
  /* ---- 試玩版：到 game.trialEnd 那天開始前停下來（後面還在製作中），可以存檔、回到標題畫面 ---- */
  // 開發測試時想繼續玩下去：瀏覽器的 localStorage 設 riiiizeNoTrial = 1（自動測試也用這個）
  function trialBlocked() { return trialOn() && G().day >= G().dayOf((D().game || {}).trialEnd) && !G().ended; }
  // canBack = 從最後一天晚上按睡覺來的：可以「回到手機畫面」繼續探索
  function trialBlock(canBack) {
    if (document.querySelector('.trial-end')) return;
    var t = (D().game || {}).trialText || {}, w = document.createElement('div');
    if (!canBack) { stage(null); var lk = document.getElementById('lock'); if (lk) lk.remove(); }
    w.className = 'vn-name trial-end';   // 用和開場輸入名字一樣的粉紅卡片（js/bgm.js 會放標題音樂）
    w.innerHTML = '<form autocomplete="off"><b>' + esc(t.title || '前方施工中⋯') + '</b>' +
      '<p>' + esc(t.text || '後面的內容還在製作中。').replace(/\n/g, '<br>') + '</p>' +
      '<button type="button" data-trial-save>' + esc(t.save || '存檔') + '</button>' +
      (canBack ? '<button type="button" class="ob-remove" data-trial-back>' + esc(t.toPhone || '回到手機畫面') + '</button>' : '') +
      '<button type="button" class="ob-remove" data-trial-title>' + esc(t.toTitle || '回到標題畫面') + '</button>' +
      '<p class="trial-msg" hidden></p></form>';
    document.getElementById('phone').appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target.closest('[data-trial-title]')) { location.reload(); return; }
      if (e.target.closest('[data-trial-back]')) { w.remove(); return; }
      if (!e.target.closest('[data-trial-save]')) return;
      // 存到第一個空的存檔欄位（自動存檔也會保留）
      var s = G().saves(), n = G().slots(), id = null;
      for (var i = 1; i <= n; i++) if (!s.slots[i]) { id = i; break; }
      var msg = w.querySelector('.trial-msg');
      if (id == null) { msg.textContent = t.full || '存檔欄位都滿了'; msg.hidden = false; return; }
      G().save(id);
      msg.textContent = (t.saved || '已存到「存檔 {n}」').replace('{n}', id); msg.hidden = false;
    });
  }
  function startDay(plain) {
    var day = G().day;
    if (trialBlocked()) { trialBlock(); return; }
    // 不分天（game.features.days: false）：沒有日期畫面、劇情、睡覺，一直可以玩手機
    if (!F('days')) {
      var lk0 = document.getElementById('lock'); if (lk0) lk0.remove();
      document.getElementById('phone').classList.remove('locked');
      G().setClock((D().intro || {}).dayTime || null);
      return;
    }
    if (location.hash !== '#/home') location.hash = '#/home';
    // 手機上的時間：9/1（第 1 天）開場後從 data.js 的 intro.dayTime 開始走；其他日子用現實時間
    if (G().phase !== 'night') G().setClock(day === 1 ? ((D().intro || {}).dayTime || null) : null);
    // 喚醒結局之後（只能探索 App）：直接鎖定畫面
    if (G().ended === 'explore') { stage(null); if (S() && S().lock) S().lock(); }
    // 其他日子（包括星期日）：黑底日期畫面上先跑完今天的劇情；能用手機的日子到晚上才出現鎖定畫面（onNight）
    else {
      var lk = document.getElementById('lock');   // 頁面上原本放鎖定畫面的空位：不用鎖的日子拿掉
      if (lk) lk.remove();
      document.getElementById('phone').classList.remove('locked');
      stage(day, plain); G().start();
    }
  }
  var chaining = false;
  function go() {
    if (going) return;
    if (trialLast(G().day) && !(window.SOSHO_KAKAO && window.SOSHO_KAKAO.dayChatting && window.SOSHO_KAKAO.dayChatting())) {   // 試玩版：最後一天按睡覺 → （星期日：先出這週的卡片）→ 前方施工中
      var wl = dateOf(G().day).getDay() === 0 ? weekLog() : [];
      dropHeld();
      if (wl.length && !going) { going = true; try { localStorage.removeItem(WKEY); } catch (e) {} stage(wl[wl.length - 1].day); showWeekCard(wl, function () { going = false; stage(null); trialBlock(true); }); }   // 卡片的黑底拿掉，「回到手機畫面」才看得到手機
      else trialBlock(true);
      return;
    }
    // 每日聊天還沒聊完（包括兩段之間的空檔）：不能睡覺
    if (chaining || (window.SOSHO_KAKAO && window.SOSHO_KAKAO.dayChatting && window.SOSHO_KAKAO.dayChatting())) return;
    // 8/31 晚上睡覺 = 一年結束 → 時間循環，回到 9/1（例如讀了「循環前的存檔」之後）
    if (G().day >= G().totalDays() && !G().ended) { dropHeld(); going = true; G().newLoop(); return; }
    going = true;
    // 前一天只有一句話（對話框還留著）：先不變暗，看下一天是不是也只有一句話
    var keep = held(), f = keep ? null : fadeEl();
    setTimeout(function () {
      sleep(function () {
        if (plainDay(G().day)) {   // 只有日程：不出日期畫面，直接開始（對話框留著 → 直接換字）
          going = false;
          startDay(true);
          if (f) { var of = f; of.classList.remove('show'); setTimeout(function () { of.remove(); }, 700); }
          return;
        }
        var show = function () { f.innerHTML = dateHTML(G().day); f.classList.add('text'); startDayAfter(f); };
        if (keep) {   // 前一天只有一句話：漸黑 → 收起對話框 → 全黑一下就開始（跟換背景的轉場一樣，不出日期畫面）
          var k = fadeEl();
          setTimeout(function () {
            dropHeld(true); going = false; startDay(true);
            setTimeout(function () { k.classList.remove('show'); setTimeout(function () { k.remove(); }, 700); }, 500);
          }, 600);
          return;
        }
        if (!f || !f.parentNode) f = fadeEl();
        show();
      }, function (week, next) {
        // 這週的安排：黑底日期畫面上一次列出這幾天去了哪裡、遇到誰
        dropHeld();
        if (f && f.parentNode) { f.classList.remove('show'); var old = f; setTimeout(function () { old.remove(); }, 600); }
        var lk = document.getElementById('lock'); if (lk) lk.remove();
        document.getElementById('phone').classList.remove('locked');
        stage(week[week.length - 1].day);
        weekCard(week, next);
      });
    }, keep ? 0 : 600);
  }
  // 「這週的安排」卡片：每天一行（日期、日程、遇到誰的大頭照），點「繼續」往下；這幾天的隨機劇情會先播完，卡片最後才出現
  function weekCard(week, next) {
    // 這幾天觸發的隨機劇情先依序播完，最後才出現「這週的安排」卡片
    var evs = [];
    week.forEach(function (w) { w.rnd.forEach(function (id) { evs.push(function (n) { playRandom(id, n, bgOf(w.act)); }); }); });
    series(evs, function () { showWeekCard(week, next); });
  }
  function showWeekCard(week, next) {
    var t = T(), el = document.createElement('div'), d0 = dateOf(week[0].day), d1 = dateOf(week[week.length - 1].day);
    var md = function (d) { return (d.getMonth() + 1) + '月' + d.getDate() + '日'; };
    el.className = 'wk';
    el.innerHTML = '<div class="wk-in">' +
      '<small>' + esc(week.length > 1 ? md(d0) + '～' + md(d1) : md(d0)) + '</small>' +
      '<b>' + esc(t.weekTitle) + '</b>' +
      '<ul>' + week.map(function (w) {
        var d = dateOf(w.day), a = w.act === 'home' ? { label: t.home } : actOf(w.act);
        return '<li><span class="wk-d">' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + esc(G().weekday(d).replace('星期', '')) + '）</span>' +
          '<span class="wk-a">' + esc(a.label) + '</span>' +
          '<span class="wk-m">' + (w.met.length ? w.met.map(function (id) {
            var c = cast().filter(function (x) { return x.id === id; })[0] || {};
            return '<i title="' + esc(c.name || id) + '"><img src="' + esc(c.avatar || 'images/default_avatar.png') + '" alt=""></i>';
          }).join('') : (w.act === 'home' ? '' : '<em>' + esc(t.weekNobody) + '</em>')) + '</span></li>';
      }).join('') + '</ul>' +
      gainsHTML(week) +
      '<button type="button" data-wk-go>' + esc(t.weekGo) + '</button>' +
    '</div>';
    document.getElementById('phone').appendChild(el);
    document.getElementById('phone').classList.add('story-full');   // 不顯示上面的狀態列
    void el.offsetWidth; el.classList.add('show');
    var clicked = false;
    el.querySelector('[data-wk-go]').addEventListener('click', function () {
      if (clicked) return;   // 連點兩下只算一次（不然後面的流程會跑兩次）
      clicked = true;
      document.getElementById('phone').classList.remove('story-full');
      el.classList.remove('show');
      setTimeout(function () { el.remove(); next(); }, 250);
    });
  }
  // 這幾天每個人、每一對加了多少（照 doActivity 的算法：每次的總量平分給遇到的人）
  function gainsHTML(week) {
    var t = T(), aff = {}, pair = {};
    week.forEach(function (w) {
      var fx = w.fx !== undefined ? w.fx : (w.act && w.act !== 'home' ? meetFx(w.act) : null);   // 記下來的實際加分（特殊劇情那天不加）
      if (!fx) return;
      Object.keys(fx.aff || {}).forEach(function (k) { aff[k] = (aff[k] || 0) + fx.aff[k]; });
      Object.keys(fx.pair || {}).forEach(function (k) { pair[k] = (pair[k] || 0) + fx.pair[k]; });
    });
    var num = function (x) { return '+' + (Math.round(x * 10) / 10); };
    // 用成員的 emoji 表示（cast 的 emoji；沒寫就用名字）
    var short = function (id) { var c = cast().filter(function (x) { return x.id === id; })[0] || {}; return c.emoji || c.short || c.name || id; };
    var order = cast().map(function (c) { return c.id; });
    var a = order.filter(function (id) { return aff[id]; }).map(function (id) { return '<span>' + esc(short(id)) + ' <b>' + num(aff[id]) + '</b></span>'; });
    var pr = Object.keys(pair).sort(function (x, y) { return pair[y] - pair[x]; }).map(function (k) {
      var ab = k.split('-'); return '<span>' + esc(short(ab[0])) + esc(short(ab[1])) + ' <b>' + num(pair[k]) + '</b></span>';
    });
    if (!a.length) return '<p>' + esc(t.weekNoGain) + '</p>';
    return '<div class="wk-gain"><i>' + esc(t.weekAff) + '</i>' + a.join('') + '</div>' +
      (pr.length ? '<div class="wk-gain"><i>' + esc(t.weekPair) + '</i>' + pr.join('') + '</div>' : '');
  }
  function startDayAfter(f) {
    setTimeout(function () {
      going = false;
      startDay();
      f.classList.remove('show');
      setTimeout(function () { f.remove(); }, 700);
    }, 1500);
  }
  /* ---- 遊戲開頭：鬧鐘響起（data.js 的 game.alarm）----
   * 新遊戲（第 1 天早上、還沒響過）才會出現：
   *   往右滑「滑動來停止」→ 鎖定畫面（時間顯示鬧鐘的時間）→ 解鎖後開始第 1 天
   *   「稍後提醒」→ 畫面暗掉，過幾秒再響一次（時間 +9 分鐘） */
  function boot() {
    var fresh = G().day === 1 && G().phase === 'morning' && S();
    if (fresh && !S().hasFlag('alarm_done')) {   // 新遊戲：名字、生日、照片、是否開始 → 鬧鐘
      // 開關：player 關掉 = 不問名字生日照片；alarm 關掉 = 沒有鬧鐘，直接到鎖定畫面
      var wake = F('alarm') ? alarm : function () {
        S().setFlag('alarm_done');
        if (S().lock) S().lock({ time: ((D().game || {}).alarm || {}).time, onUnlock: window.INTRO ? window.INTRO.afterUnlock : null });
      };
      if (window.INTRO && F('player')) window.INTRO.setup(wake); else wake();
    } else if (fresh && window.INTRO && !S().hasFlag('intro_done')) {   // 開場還沒結束就重新整理：回到鎖定畫面
      if (S().lock) S().lock({ time: ((D().game || {}).alarm || {}).time, onUnlock: window.INTRO.afterUnlock });
    } else startDay();
  }
  function alarm() {
    var a = (D().game || {}).alarm || {}, base = a.time || '7:00', snoozes = 0;
    var lk = document.getElementById('lock'); if (lk) lk.remove();
    var el = document.createElement('div');
    el.className = 'alarm';
    document.getElementById('phone').appendChild(el);
    document.getElementById('phone').classList.add('locked', 'alarming');
    function timeNow() { var m = /(\d+):(\d+)/.exec(base), t = +m[1] * 60 + +m[2] + snoozes * 9; return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
    function render() {
      el.innerHTML =
        '<div class="alarm-top"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="currentColor"/><path d="M12 9v4.2l2.6 1.6" stroke="#000" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M4.5 6.5 7.5 3.8M19.5 6.5l-3-2.7M7 20l-1.4 1.6M17 20l1.4 1.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>' + esc(a.label || '鬧鐘') + '</span></div>' +
        '<div class="alarm-time">' + esc(timeNow()) + '</div>' +
        '<button type="button" class="alarm-snooze" data-snooze>' + esc(a.snooze || '稍後提醒') + '</button>' +
        '<div class="alarm-slide" id="alarm-slide"><span class="alarm-knob" id="alarm-knob"><i></i></span><b>' + esc(a.stop || '滑動來停止') + '</b></div>';
      bindSlide();
    }
    function stop() {
      if (S().stopBuzz) S().stopBuzz();
      S().setFlag('alarm_done');
      G().setClock(timeNow());   // 手機上的時間從鬧鐘的時間開始走
      el.classList.add('off');
      setTimeout(function () { el.remove(); }, 400);
      document.getElementById('phone').classList.remove('alarming');
      // 鎖定畫面的時間 = 鬧鐘的時間；解鎖後先播開場（js/intro.js），再開始第 1 天
      if (S().lock) S().lock({ time: timeNow(), onUnlock: window.INTRO ? window.INTRO.afterUnlock : null });
    }
    function bindSlide() {
      var track = el.querySelector('#alarm-slide'), knob = el.querySelector('#alarm-knob'), x0 = null, dx = 0;
      function max() { return track.clientWidth - knob.offsetWidth - 8; }
      knob.addEventListener('pointerdown', function (e) { x0 = e.clientX; dx = 0; knob.setPointerCapture(e.pointerId); knob.style.transition = 'none'; e.preventDefault(); });
      knob.addEventListener('pointermove', function (e) {
        if (x0 === null) return;
        dx = Math.max(0, Math.min(max(), e.clientX - x0));
        knob.style.transform = 'translateX(' + dx + 'px)';
        track.querySelector('b').style.opacity = 1 - dx / max();
      });
      function end() {
        if (x0 === null) return;
        x0 = null; knob.style.transition = '';
        if (dx > max() * .7) { knob.style.transform = 'translateX(' + max() + 'px)'; setTimeout(stop, 150); }   // 滑到底 → 停止
        else { knob.style.transform = ''; track.querySelector('b').style.opacity = ''; }
      }
      knob.addEventListener('pointerup', end);
      knob.addEventListener('pointercancel', end);
    }
    el.addEventListener('click', function (e) {
      if (!e.target.closest('[data-snooze]')) return;
      snoozes++;
      if (S().stopBuzz) S().stopBuzz();
      el.classList.add('sleeping');   // 稍後提醒：暗掉，過一下再響
      setTimeout(function () { render(); el.classList.remove('sleeping'); if (S().buzzRepeat) S().buzzRepeat([500, 300, 500], 1600); }, a.snoozeMs || 4000);
    });
    render();
    if (S().buzzRepeat) S().buzzRepeat([500, 300, 500], 1600);   // 鬧鐘：一直震到停止
  }

  /* 開始自由使用手機：回到主畫面、鎖定畫面 → 星期日馬上在鎖定畫面上跳劇情框提醒（scenes.free_phone，一天一次，不等劇情間隔）→ 自己解鎖
   *   解鎖後就是主畫面；有每晚聊天的星期日也一樣（聊完才跳） */
  // 跟劇情中換背景一樣的轉場：漸黑（0.55 秒）→ 執行 fn → 0.5 秒後亮回來
  function blackCut(fn) {
    var b = document.createElement('div');
    b.className = 'day-fade cut-fade';
    document.getElementById('phone').appendChild(b);
    void b.offsetWidth; b.classList.add('show');
    setTimeout(function () {
      fn();
      setTimeout(function () { b.classList.remove('show'); setTimeout(function () { b.remove(); }, 600); }, 500);
    }, 550);
  }
  function freePhone() {
    if (location.hash !== '#/home') S().replaceHash('#/home');
    // 星期日晚上、下週一開始是新的月份（還沒排）：先排日程，再自由探索手機
    if (dateOf(G().day).getDay() === 0 && G().day < G().totalDays() && !G().ended && needPlan(G().day + 1) && !document.querySelector('.pl, .pl-tip')) {
      openPlan(G().day + 1, freePhone); return;
    }
    var lockNow = function () { if (S() && S().lock && !document.getElementById('lock')) S().lock({ onUnlock: function () {} }); };
    var fpKey = 'freephone_' + G().day;   // 一天只提醒一次（重新整理不會再跳）
    // 先出現鎖定畫面，提醒蓋在鎖定畫面上（背景就是輸入密碼前的那一頁），看完再自己解鎖
    lockNow();
    if ((dateOf(G().day).getDay() === 0 || trialLast(G().day)) && scene('free_phone') && window.STORY && !(S() && S().hasFlag(fpKey))) {
      if (S()) S().setFlag(fpKey);
      // 第一次：free_phone（說明怎麼睡覺）；之後：free_phone_ask（選「玩手機」= 回到手機；「睡覺」= 直接進入下一天）
      var ask = S() && S().hasFlag('scene_free_phone') && scene('free_phone_ask');
      window.STORY.play(ask ? 'free_phone_ask' : 'free_phone', function () { if (ask) setTimeout(askCard, 500); /* 等對話框淡出、消失之後才出現卡片 */ }, null, 'phone-dim', { noGap: true, overLock: true });
    }
  }
  // 星期日（第二次以後）：「要做什麼？」卡片（和前方施工中一樣的粉色格紋卡片，選項在卡片裡）
  //   玩手機 = 收起卡片，回到手機（鎖定畫面）；睡覺 = 直接進入下一天
  function askCard() {
    var t = T(), w = document.createElement('div');
    w.className = 'vn-name fp-ask';
    w.innerHTML = '<form autocomplete="off"><b>' + esc(t.askTitle) + '</b>' +
      '<button type="button" data-fp="phone">' + esc(t.askPhone) + '</button>' +
      '<button type="button" data-fp="sleep">' + esc(t.askSleep) + '</button></form>';
    document.getElementById('phone').appendChild(w);
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fp]');
      if (!b) return;
      w.remove();
      if (b.dataset.fp !== 'sleep') return;
      var lk = document.getElementById('lock'); if (lk) lk.remove();
      document.getElementById('phone').classList.remove('locked');
      go();
    });
  }
  // 晚上：不能用手機的日子 → 直接往後跳
  if (window.GAME) G().onNight(function () {
    // 今天有每日聊天（data.js 的 kakao.dayChats）：主線劇情結束 → 打開手機、自動進入聊天室
    var K = window.SOSHO_KAKAO, chat = K && K.dayChatFor(G().md(G().day));
    if (chat || phoneDay(G().day)) dropHeld();
    if (chat) {
      var free = phoneDay(G().day);
      G().setClock((D().game || {}).nightTime || '22:00');
      stage(null);
      var lk = document.getElementById('lock'); if (lk) lk.remove();
      document.getElementById('phone').classList.remove('locked');
      // 同一天可以有好幾段（照 data.js 的順序）；最後一段聊完：能用手機的日子 → 直接自由使用手機（不用再解鎖）；其他日子 → 進入下一天
      var md = G().md(G().day);
      chaining = true;   // 一段接一段聊完之前不能睡覺（兩段之間的空檔也不行）
      (function run(c) {
        var last = (D().kakao.dayChats || []).filter(function (x) { return x.date === md; }).slice(-1)[0] === c;
        K.dayChat(c, function () {
          var next = K.dayChatFor(md);
          if (next) setTimeout(function () { run(next); }, 400);
          else {
            chaining = false;
            var after = function () { if (!free) setTimeout(go, 300); else blackCut(freePhone); };   // 聊完 → 跟換背景一樣漸黑再亮起來 → 鎖定畫面＋自由探索提醒
            // 玩家生日延到聊天之後：現在播
            var bk = 'bday_after_chat_' + G().day;
            if (S() && S().hasFlag(bk) && !S().hasFlag(bk + '_done')) { S().setFlag(bk + '_done'); setTimeout(function () { playIf('birthday_me', after); }, 600); }
            else after();
          }   // 能用手機的日子：聊完 → 提醒 → 鎖定畫面
        }, free || !last);
      })(chat);
      return;
    }
    // 能用手機的日子（星期日、最後一天、結局後）：劇情都結束 → 提醒 → 鎖定畫面，解鎖後從主畫面自由使用手機
    if (phoneDay(G().day)) { G().setClock((D().game || {}).nightTime || '22:00'); stage(null); if (dayEndChat) { dayEndChat = false; blackCut(freePhone); } else freePhone(); return; }   // 最後一格是聊天：聊完漸黑再出現鎖定畫面
    setTimeout(go, 400);
  });

  window.PLAN = {
    dayItems: function (d) { return dayItems(d || G().day).map(function (x) { return x.key; }); },   // 這天的順序（除錯、測試用）
    sleep: sleep, go: go, wish: wish, trialLast: function (d) { return trialLast(d == null ? G().day : d); }, bondFor: bondFor, eventsOn: eventsOn, phoneDay: function (d) { return phoneDay(d || G().day); },
    // 打開網頁時：新遊戲 → 先響鬧鐘；能用手機的日子 → 鎖定畫面；不能 → 直接開始這一天
    boot: boot,
    startDay: function () { startDay(); },
    // 開場結束 → 畫面變黑、顯示今天的日期 → 開始這一天（js/intro.js）
    enterDay: function () {
      if (going) return;
      going = true;
      var f = fadeEl();
      setTimeout(function () { f.innerHTML = dateHTML(G().day); f.classList.add('text'); startDayAfter(f); }, 700);
    },
    openPlanner: function (done) { var d = G().day; if (dateOf(d).getDay() === 0 && d < G().totalDays()) d++; planner(d, done || function () {}); }   // 星期日：這週結束了 → 看下週那個月的
  };
})();
