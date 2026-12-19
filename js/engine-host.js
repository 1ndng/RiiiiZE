/* 把 PhoneKit 手機引擎（js/engine/，正本在 SORT 的 engine/）接到這個遊戲
 *   引擎需要的東西（資料、存檔、換頁、遊戲時間、線索……）都從這裡給
 *   要換成新版的引擎：在 SORT 的設定按「更新引擎」（不要直接改 js/engine/ 裡的檔案） */
(function () {
  'use strict';
  function S() { return window.SOSHO; }   // js/app.js 準備好的共用工具（之後才載入，所以用到時才拿）
  var host = {
    doc: document,
    $: function (sel) { return S().$(sel); },
    esc: function (s) { return S().esc(s); },
    toast: function (m) { return S().toast(m); },
    load: function (k, d) { return S().load(k, d); },
    save: function (k, v) { return S().save(k, v); },
    setFlag: function (f) { return S().setFlag(f); },
    // 手機主人做的事（去地圖的地點、買東西）：拿著成員的手機 → 記號 act_成員_…（算成員做的）
    ownFlag: function (f) { var m = S().phoneMode && S().phoneMode(); return S().setFlag(m && m.owner ? 'act_' + m.owner + '_' + f : f); },
    touch: function (n) { return S().touch && S().touch(n); },   // 條件「看了幾次、停多久」（js/app.js）
    hasFlag: function (f) { return S().hasFlag(f); },
    replaceHash: function (h) { return S().replaceHash(h); },
    goBack: function (h) { return S().goBack(h); },
    setDarkStatus: function (on) { return S().setDarkStatus(on); },
    game: function () { return window.GAME || null; },        // js/game.js：遊戲裡的日期、時間、出現條件
    story: function () { return window.STORY || null; },      // js/story.js：覺醒線索
    media: function () { return window.SITE_MEDIA || []; },
    hash: function () { return location.hash; },
    onHash: function (fn) { window.addEventListener('hashchange', fn); },
    storeKey: function (app) { return 'riiiize-' + app; },   // 存在瀏覽器的 key（和以前一樣，玩家的進度不會不見）
    // 相簿的分享鍵：傳到 KakaoTalk 聊天室（照片裡有誰 = 相簿固定成員；相簿不固定就看照片自己的 people）
    shareTargets: function () { var K = window.SOSHO_KAKAO; return K && K.shareTargets ? K.shareTargets() : []; },
    shareTo: function (id, p) {
      var K = window.SOSHO_KAKAO; if (!K || !K.shareMedia || !p) return false;
      var ph = S().data.photos || {}, a = (ph.albums || []).filter(function (x) { return p.album && String(x.id) === String(p.album); })[0];
      var people = a && Array.isArray(a.cast) ? a.cast : (p.people || []);
      return K.shareMedia(id, p.image, people, p);
    }
  };
  Object.defineProperty(host, 'data', { get: function () { return S().data; } });

  window.PK_HOST = host;
  // 文字變數：手機 App 裡的文字也換 {玩家名字}、{自訂數值}…（js/story.js 的 fill）
  if (window.PhoneKit) window.PhoneKit.fill = function (t) { return window.STORY && window.STORY.fill ? window.STORY.fill(t) : t; };   // 劇情（js/story.js 的謎題步驟）、主畫面（App 的謎題鎖）也用這個 host
  var apps = window.SOSHO_APPS = window.SOSHO_APPS || {};
  ['notes', 'photos', 'forum', 'phone', 'sms', 'map', 'music', 'browser', 'shop', 'items'].forEach(function (name) {
    if (window.PhoneKit && window.PhoneKit.apps[name]) { var inst = window.PhoneKit.apps[name](host); apps[name] = inst.route; if (inst.api) (window.SOSHO_API = window.SOSHO_API || {})[name] = inst.api; }
  });
  // 自訂 App（data.js 的 customApps）：每一個都是一個 App，代碼就是網址（#/ca1）
  var PKc = window.PhoneKit;
  if (PKc && PKc.apps.custom && PKc.customIds) PKc.customIds(window.SITE_DATA).forEach(function (id) { if (!apps[id]) apps[id] = PKc.apps.custom(host, id).route; });
})();
