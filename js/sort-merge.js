/* =========================================================
 * SORT 整理的內容 → 併進遊戲資料（SITE_DATA）
 *   js/sort-data.js 是 SORT 網頁自動產生的檔案（window.SORT_ITEMS），不用手改
 *   這個檔案在 data.js 之後、app.js 之前載入
 *
 * 每一筆：{ id, app, account, images, text, status, ... }
 *   app：ig / x / photos / notes
 *   status（遊戲裡的狀態）：
 *     ig      public = 貼文、private = 典藏、trash / draft = 不放進遊戲
 *     x       public = 貼文、trash / draft = 不放進遊戲
 *     photos  public = 圖庫、private = 已隱藏、trash = 最近刪除、draft = 不放進遊戲
 *     notes   public = 一般、private = 上鎖、trash / draft = 不放進遊戲
 * 只用遊戲原本就有的欄位，不改遊戲的畫面；SORT 裡的備註、收藏數、轉發數等只存在 SORT（遊戲有對應欄位的才會帶過去）
 * ========================================================= */
(function () {
  'use strict';
  var D = window.SITE_DATA, items = window.SORT_ITEMS || [];
  if (!D || !items.length) return;

  function num(v) { return v === '' || v == null || isNaN(+v) ? undefined : +v; }
  function clean(o) { Object.keys(o).forEach(function (k) { if (o[k] === undefined || o[k] === '') delete o[k]; }); return o; }
  function igAccount(name) {
    var ig = D.instagram;
    if (!ig) return null;
    if (!name || ig.username === name) return ig;
    return (ig.otherAccounts || []).concat(ig.searchOnlyAccounts || []).filter(function (a) { return a.username === name; })[0] || null;
  }

  // SORT 清單是「新的在前面」；倒著放進去，遊戲裡的順序才會跟 SORT 一樣（最新的在最上面）
  items.slice().reverse().forEach(function (it) {
    if (!it || it.status === 'draft') return;
    try { add(it); } catch (e) { if (window.console) console.warn('SORT：略過一筆', it.id, e); }
  });

  function add(it) {
    var imgs = (it.images || []).filter(Boolean);
    if (it.app === 'ig') {
      if (it.status !== 'public' && it.status !== 'private') return;
      var acc = igAccount(it.account);
      if (!acc || !imgs.length) return;
      var post = clean({
        images: imgs, caption: it.text || '', time: it.time,
        comments: (it.comments || []).filter(function (c) { return c && c.text; }).map(function (c) {
          return clean({ user: c.by, text: c.text, time: c.time });
        }),
        likedBy: it.likedBy ? { name: it.likedBy } : undefined,
        likes: num(it.likes),
        from: it.from, sort: it.id
      });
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
      D.x.tweets.unshift(clean({
        id: 'sort_' + it.id, by: it.account, text: it.text || '', images: imgs.slice(0, 4),
        time: it.time, date: it.date,
        likes: num(it.likes), retweets: num(it.reposts),
        replies: (it.comments || []).filter(function (c) { return c && c.text; }).map(function (c) {
          return clean({ by: c.by, text: c.text, time: c.time });
        }),
        from: it.from
      }));
    } else if (it.app === 'photos') {
      if (!D.photos || !imgs.length) return;
      D.photos.photos = D.photos.photos || [];
      imgs.forEach(function (src) {
        D.photos.photos.push(clean({
          image: src, date: it.date, time: it.time, place: it.place, caption: it.text,
          favorite: it.favorite ? true : undefined,
          hidden: it.status === 'private' ? true : undefined,
          deleted: it.status === 'trash' ? true : undefined,
          deletedDays: it.status === 'trash' ? (num(it.deletedDays) || 30) : undefined,
          from: it.from
        }));
      });
    } else if (it.app === 'notes') {
      if ((it.status !== 'public' && it.status !== 'private') || !D.notes || !it.text) return;
      D.notes.notes = D.notes.notes || [];
      D.notes.notes.push(clean({
        id: 'sort_' + it.id, text: it.text, date: it.date, time: it.time,
        pinned: it.pinned ? true : undefined,
        locked: it.status === 'private' ? true : undefined,
        lockedTitle: it.status === 'private' ? (it.lockedTitle || undefined) : undefined,
        from: it.from
      }));
    }
  }
})();
