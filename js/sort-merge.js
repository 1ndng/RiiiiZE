/* =========================================================
 * SORT 整理的內容 → 併進遊戲資料（SITE_DATA）
 *   js/sort-data.js 是 SORT 網頁自動產生的檔案（window.SORT_ITEMS），不用手改
 *   這個檔案在 data.js、劇情檔之後，game.js、app.js 之前載入
 *
 * 每一筆：{ id, app, account, images, text, status, ..., raw }
 *   app：ig / x / photos / notes / kakao
 *   raw = 遊戲自己的其他欄位（clue、if、likedBy、原本的 id……），原封不動放進遊戲（只補 SORT 沒設定的欄位）；留言、回覆、訊息也可以有 raw
 *   status（遊戲裡的狀態）：
 *     ig      public = 貼文、private = 典藏、trash / draft = 不放進遊戲
 *     x       public = 貼文、trash / draft = 不放進遊戲
 *     photos  public = 圖庫、private = 已隱藏、trash = 最近刪除、draft = 不放進遊戲
 *     notes   public = 一般、private = 上鎖、trash / draft = 不放進遊戲
 *     kakao   public = 放進聊天室（接在原本的訊息後面，照日期排）、trash / draft = 不放進遊戲
 * 只用遊戲原本就有的欄位，不改遊戲的畫面；SORT 裡的備註、收藏數、轉發數等只存在 SORT
 * IG、X 的時間（含留言、回覆）：有 dateISO 的話，照遊戲裡的「今天」自動換算（3天前、5小時、9月1日…）
 *   time 欄位只是備用（沒有 GAME 時顯示）
 * ========================================================= */
(function () {
  'use strict';
  var D = window.SITE_DATA, items = window.SORT_ITEMS || [];
  if (!D || !items.length) return;
  // SORT 上傳影片時自動做的封面（xxx_poster.jpg）→ 讓遊戲知道有這張圖
  var MEDIA = window.SITE_MEDIA = window.SITE_MEDIA || [];
  items.forEach(function (it) { (it.posters || []).forEach(function (p) { if (MEDIA.indexOf(p) < 0) MEDIA.push(p); }); });
  var AT = typeof WeakMap !== 'undefined' ? new WeakMap() : null;   // SORT 貼文的時間（排序用，不會寫進資料）

  // 哪天起看得到：有寫「出現日期」照它；沒寫的貼文、照片、備忘錄 = 發文日期那天（在遊戲期間內才算）
  function fromOf(it) {
    if (it.from || (it.raw || {}).from) return it.from || it.raw.from;
    var G = D.game || {}, d = it.dateISO || '';
    return G.startDate && G.endDate && d > String(G.startDate) && d <= String(G.endDate) ? d.slice(5) : undefined;
  }
  // 留言、回覆：寫了自己的日期、而且比貼文晚 → 那天起才看得到
  function cfrom(iso, it) { return iso && iso > (it.dateISO || '') ? fromOf({ dateISO: iso }) : undefined; }
  function num(v) { return v === '' || v == null || isNaN(+v) ? undefined : +v; }
  // 空的欄位（undefined、''、[]）拿掉，和手寫在 data.js 的一樣
  function clean(o) { Object.keys(o).forEach(function (k) { if (o[k] === undefined || o[k] === '' || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; }); return o; }
  // 遊戲自己的其他欄位：只補 SORT 沒有設定的欄位（在 SORT 改過的不會被蓋掉）；原本的 id 一定用原本的
  function withRaw(o, raw) { if (raw) Object.keys(raw).forEach(function (k) { if (k === 'id' || o[k] === undefined) o[k] = raw[k]; }); return o; }
  /* ---------- 時間：照遊戲裡的現在自動換算 ---------- */
  function gameNow() {
    var G = window.GAME;
    try {
      if (!G || !G.date) return null;
      var d = new Date(G.date().getTime()), c = G.clock ? G.clock() : null;
      if (c) d.setHours(c.getHours(), c.getMinutes(), 0, 0); else d.setHours(21, 30, 0, 0);
      return d;
    } catch (e) { return null; }
  }
  function atOf(iso, hm) {
    var p = String(iso || '').split('-'), t = String(hm || '').split(':');
    if (p.length !== 3) return null;
    return new Date(+p[0], p[1] - 1, +p[2], +t[0] || 0, +t[1] || 0);
  }
  // style：ig = 貼文（3天前）、igc = IG 留言（3天、2週）、x = X 貼文和回覆（5小時、9月1日）
  function relTime(at, now, style) {
    var md = (at.getFullYear() !== now.getFullYear() ? at.getFullYear() + '年' : '') + (at.getMonth() + 1) + '月' + at.getDate() + '日';
    var min = Math.floor((now - at) / 6e4);
    if (min < 0) return style === 'igc' ? '剛剛' : md;
    if (min < 1) return '剛剛';
    var suf = style === 'ig' || style === 'igc' ? '前' : '';   // IG 貼文、留言：「3小時前」
    if (min < 60) return min + '分鐘' + suf;
    var h = Math.floor(min / 60);
    if (h < 24) return h + '小時' + suf;
    var day = Math.floor(h / 24);
    if (style === 'x') return md;
    if (day < 7) return day + '天' + suf;
    return style === 'igc' ? Math.floor(day / 7) + '週前' : md;
  }
  // o.time 改成每次讀的時候現算；fb = 備用的固定文字
  function liveTime(o, iso, hm, style) {
    var at = atOf(iso, hm);
    if (!at) return o;
    var fb = o.time;
    Object.defineProperty(o, 'time', { enumerable: true, configurable: true,
      get: function () { var n = gameNow(); return n ? relTime(at, n, style) : fb; },
      set: function (v) { fb = v; } });
    return o;
  }

  function igAccount(name) {
    var ig = D.instagram;
    if (!ig) return null;
    if (!name || ig.username === name) return ig;
    return (ig.otherAccounts || []).concat(ig.searchOnlyAccounts || []).filter(function (a) { return a.username === name; })[0] || null;
  }

  // SORT 清單是「新的在前面」；倒著放進去，遊戲裡的順序才會跟 SORT 一樣（最新的在最上面）
  var chats = [];
  items.slice().reverse().forEach(function (it) {
    if (!it || it.status === 'draft') return;
    if (it.app === 'kakao') { if (it.status === 'public') chats.push(it); return; }
    try { add(it); } catch (e) { if (window.console) console.warn('SORT：略過一筆', it.id, e); }
  });
  sortPosts();
  // KakaoTalk：照日期（同一天照新增的順序）接在聊天室原本的訊息後面
  chats.sort(function (a, b) {
    var da = a.dateISO || '', db = b.dateISO || '';
    return da === db ? (a.created || 0) - (b.created || 0) : (da < db ? -1 : 1);
  }).forEach(function (it) {
    try { addChat(it); } catch (e) { if (window.console) console.warn('SORT：略過一筆', it.id, e); }
  });

  /* ---------- IG、X 貼文照時間排（新的在前，和真的 App 一樣） ----------
   *   SORT 的用 dateISO＋timeHM；data.js 手寫的用 from（"10-03"）、date 或 time 裡的「10月3日」；都沒有的放最後 */
  // 某個成員手機裡的內容（SORT 的「放在誰的手機」）：放進 D.phones[成員][app]
  function phoneOf(it, app) {
    var o = it.owner || (it.raw && it.raw.owner); if (!o) return null;
    D.phones = D.phones || {}; var P = D.phones[o] = D.phones[o] || {};
    return P[app] = P[app] || {};
  }
  function mark(o, iso, hm) { if (AT && o && iso) AT.set(o, iso + ' ' + (hm || '00:00')); return o; }
  function pad2(n) { return ('0' + n).slice(-2); }
  function y0() { return +String((D.game || {}).startDate || '2025-09-01').slice(0, 4); }
  function keyOf(o) {
    var k = AT && AT.get(o); if (k) return k;
    var f = /^(\d{1,2})-(\d{1,2})$/.exec(o.from || '');
    if (f) return (+f[1] >= 9 ? y0() : y0() + 1) + '-' + pad2(f[1]) + '-' + pad2(f[2]) + ' 00:00';
    var t = /(?:(\d{4})\s*[年\/.-]\s*)?(\d{1,2})\s*[月\/.-]\s*(\d{1,2})/.exec(String(o.date || '') + ' ' + String(o.time || ''));
    if (t) return (t[1] || (+t[2] >= 9 ? y0() : y0() + 1)) + '-' + pad2(t[2]) + '-' + pad2(t[3]) + ' 00:00';
    return '';
  }
  function byTime(list) {
    if (!Array.isArray(list)) return;
    var s = list.map(function (o, i) { return { o: o, i: i, k: o && typeof o === 'object' ? keyOf(o) : '' }; }).sort(function (a, b) {
      if (a.k === b.k) return a.i - b.i;
      if (!a.k) return 1; if (!b.k) return -1;
      return a.k < b.k ? 1 : -1;
    });
    s.forEach(function (x, i) { list[i] = x.o; });
  }
  function sortPosts() {
    var ig = D.instagram;
    if (ig) [ig].concat(ig.otherAccounts || [], ig.searchOnlyAccounts || []).forEach(function (a) { byTime(a.posts); if (a.archive) byTime(a.archive.posts); });
    if (D.x) byTime(D.x.tweets);
  }

  function chatRoom(id) {
    var K = D.kakao;
    if (!K || !id) return null;
    if (id === 'me') return K.me || null;
    return (K.friends || []).concat(K.groups || []).filter(function (r) { return r.id === id; })[0] || null;
  }
  function addChat(it) {
    var room = chatRoom(it.room);
    if (!room) return;
    var list = room.messages = room.messages || [];
    var msgs = (it.messages || []).map(function (m) {
      var k = m.kind || 'text', o = { from: m.from || 'me', time: m.time };
      if (k === 'text') { if (!m.text) return null; o.text = m.text; }
      else if (k === 'image') { if (!m.image) return null; o.image = m.image; }
      else if (k === 'movie') { if (!m.video) return null; o.video = m.video; }
      else if (k === 'recalled') o.recalled = true;
      else if (k === 'expired') o.expired = true;
      else if (k === 'voice' || k === 'video') { o.call = k; o.duration = m.duration; }
      if (m.read && o.from === 'me') o.read = true;
      return withRaw(clean(o), m.raw);
    }).filter(Boolean);
    if (!msgs.length) return;
    // 遊戲期間內的日期：那天起才看得到（showFrom；和貼文的出現日期一樣）
    var sf = fromOf(it);
    if (sf) msgs.forEach(function (m) { m.showFrom = sf; });
    // 日期線：和聊天室最後一條日期線不同才加
    if (it.date) {
      var last = '';
      list.forEach(function (m) { if (m.date) last = m.date; });
      if (last !== it.date) list.push(sf ? { date: it.date, showFrom: sf } : { date: it.date });
    }
    msgs.forEach(function (m) { list.push(m); });
  }

  function add(it) {
    var imgs = (it.images || []).filter(Boolean);
    if (it.app === 'ig') {
      if (it.status !== 'public' && it.status !== 'private') return;
      var acc = igAccount(it.account);
      if (!acc || !imgs.length) return;
      var post = withRaw(clean({
        images: imgs, caption: it.text || '', time: it.time,
        comments: (it.comments || []).filter(function (c) { return c && c.text; }).map(function (c) {
          // replies = 這則留言下面的回覆（縮排）
          var reps = (c.replies || []).filter(function (r) { return r && r.text; }).map(function (r) {
            return liveTime(clean({ user: r.by, text: r.text, time: r.time, from: cfrom(r.dateISO || c.dateISO, it) }), r.dateISO || c.dateISO || it.dateISO, r.dateISO ? r.timeHM : c.dateISO ? c.timeHM : it.timeHM, 'igc');
          });
          return liveTime(withRaw(clean({ user: c.by, text: c.text, time: c.time, replies: reps, from: cfrom(c.dateISO, it) }), c.raw), c.dateISO || it.dateISO, c.dateISO ? c.timeHM : it.timeHM, 'igc');
        }),
        likedBy: it.likedBy ? { name: it.likedBy } : undefined,
        likes: num(it.likes),
        from: fromOf(it), sort: it.id
      }), it.raw);
      liveTime(post, it.dateISO, it.timeHM, 'ig'); mark(post, it.dateISO, it.timeHM);
      if (it.status === 'private') {
        acc.archive = acc.archive || { stories: [], posts: [] };
        acc.archive.posts = acc.archive.posts || [];
        acc.archive.posts.unshift(post);
      } else {
        acc.posts = acc.posts || [];
        acc.posts.unshift(post);
      }
    } else if (it.app === 'x') {
      if (it.status !== 'public' || !D.x) return;
      D.x.tweets = D.x.tweets || [];
      D.x.tweets.unshift(withRaw(clean({
        id: 'sort_' + it.id, by: it.account, text: it.text || '', images: imgs.slice(0, 4),
        time: it.time, date: it.date,
        likes: num(it.likes), retweets: num(it.reposts),
        replies: (it.comments || []).filter(function (c) { return c && c.text; }).map(function (c) {
          // replyTo = 回覆哪個帳號（接在那則回覆下面，用直線連起來）
          return liveTime(withRaw(clean({ by: c.by, text: c.text, time: c.time, replyTo: c.replyTo, from: cfrom(c.dateISO, it) }), c.raw), c.dateISO || it.dateISO, c.dateISO ? c.timeHM : it.timeHM, 'x');
        }),
        from: fromOf(it)
      }), it.raw));
      liveTime(D.x.tweets[0], it.dateISO, it.timeHM, 'x'); mark(D.x.tweets[0], it.dateISO, it.timeHM);
    } else if (it.app === 'photos') {
      var PH = phoneOf(it, 'photos') || D.photos;   // 放在成員手機裡的照片
      if (!PH || !imgs.length) return;
      PH.photos = PH.photos || [];
      imgs.forEach(function (src) {
        PH.photos.push(withRaw(clean({
          image: src, date: it.date, time: it.time, place: it.place, caption: it.text,
          people: it.people,   // 照片裡有誰（相簿分享時成員會不會認出自己）
          favorite: it.favorite ? true : undefined,
          hidden: it.status === 'private' ? true : undefined,
          deleted: it.status === 'trash' ? true : undefined,
          deletedDays: it.status === 'trash' ? (num(it.deletedDays) || 30) : undefined,
          from: fromOf(it)
        }), it.raw));
      });
    } else if (it.app === 'notes') {
      var NT = phoneOf(it, 'notes') || D.notes;
      if ((it.status !== 'public' && it.status !== 'private') || !NT || !it.text) return;
      NT.notes = NT.notes || [];
      NT.notes.push(withRaw(clean({
        id: 'sort_' + it.id, text: it.text, date: it.date, time: it.time,
        pinned: it.pinned ? true : undefined,
        locked: it.status === 'private' ? true : undefined,
        lockedTitle: it.status === 'private' ? (it.lockedTitle || undefined) : undefined,
        from: fromOf(it)
      }), it.raw));
    }
  }
})();
