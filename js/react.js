/* =========================================================
 * 成員的反應（data.js 的 reactions）：玩家在 IG 留言、X 回覆、自己發文 → 成員回覆／按讚
 *   { id, on: "igComment"（玩家在 IG 貼文留言）| "xReply"（玩家在 X 回覆）| "igPost"（玩家發 IG 貼文）| "xPost"（玩家發 X 貼文）,
 *     owner: "帳號"   只有在這個帳號的貼文底下留言／回覆才算（igComment、xReply；不寫 = 誰的貼文都算）
 *     keywords: [...] 玩家寫的字裡有其中一個才算（不寫或空 = 寫什麼都算）
 *     if: 條件（好感度、日期…，格式見 js/game.js）
 *     repeat: true    每次都會（不寫 = 只會一次）
 *     by: "成員帳號"  誰回應（IG 寫 IG 帳號、X 寫 X 帳號）
 *     text: "…"       回覆的內容（{name} = 玩家的名字；不寫 = 只按讚）
 *     like: true      順便按讚（IG 留言：留言旁顯示誰按讚；貼文：算進按讚的人）
 *     wait: 20        過幾秒才回（不寫 = 20 秒；離開遊戲的話，下次打開時補上）
 *     effects / flag  回應的時候套用效果、記錄旗標 }
 *   SORT：手機模擬 → IG 或 X → 上方「成員回應」設定
 * ========================================================= */
(function () {
  'use strict';
  var KEY = 'riiiize-react', appliers = {};
  function st() { var s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} s = s || {}; s.used = s.used || {}; s.jobs = s.jobs || []; return s; }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function ok(c) { return !c || !window.GAME || window.GAME.check(c); }
  function name() { try { return (JSON.parse(localStorage.getItem('riiiize-player')) || {}).name || ''; } catch (e) { return ''; } }
  // 玩家做了一件事 → 符合的反應排進待辦（過 wait 秒才出現）；回傳排了幾個
  function fire(on, ctx) {
    var s = st(), text = String(ctx.text || '').toLowerCase(), n = 0;
    ((window.SITE_DATA || {}).reactions || []).forEach(function (r, i) {
      if (!r || r.on !== on) return;
      var id = r.id || on + '_' + i;
      if (!r.repeat && s.used[id]) return;
      if (r.owner && String(r.owner) !== String(ctx.owner || '')) return;
      var kws = [].concat(r.keywords || []).filter(Boolean);
      if (kws.length && !kws.some(function (k) { return text.indexOf(String(k).toLowerCase()) >= 0; })) return;
      if (!ok(r.if)) return;
      s.used[id] = 1;
      s.jobs.push({ on: on, ref: ctx.ref, due: Date.now() + (r.wait != null ? +r.wait : 20) * 1000, by: r.by,
        text: r.text ? String(r.text).replace(/\{name\}/g, name()) : '', like: !!r.like, effects: r.effects, flag: r.flag });
      n++;
    });
    if (n) save(s);
    return n;
  }
  function tick() {
    var s = st(), now = Date.now(), left = [], did = false;
    if (!s.jobs.length) return;
    s.jobs.forEach(function (j) {
      if (j.due > now || !appliers[j.on]) { left.push(j); return; }
      try { appliers[j.on](j); } catch (e) {}
      if (window.GAME) { if (j.effects) window.GAME.apply(j.effects); if (j.flag && window.SOSHO) window.SOSHO.setFlag(j.flag); }
      did = true;
    });
    if (did) { s.jobs = left; save(s); }
  }
  setInterval(tick, 2000);
  window.REACT = { fire: fire, on: function (k, fn) { appliers[k] = fn; }, tick: tick };
})();
