/* 存照片到遊戲裡的相簿
 *   IG（貼文、限時動態）、X（貼文、回覆的圖片）、KakaoTalk（聊天室的照片）的圖片：
 *     長按（電腦：按右鍵）→ 不跳出瀏覽器本身的選單，改跳「儲存影像」→ 存進遊戲的相簿（時間 = 玩家操作時遊戲裡的日期、時間）
 *   相簿裡的照片照舊：長按是瀏覽器本身的選單（可以存到真的手機）
 *   存過的照片放在瀏覽器的 riiiize-savedphotos（「重新開始」會清掉）；載入時接在 data.js 的相簿照片後面
 *   相簿程式（js/engine/photos.js）是 SORT 的複本，這裡只往相簿資料加照片，不改它 */
(function () {
  'use strict';
  var KEY = 'riiiize-savedphotos';
  // 哪些圖片可以存（影片不行）
  var TARGETS = [
    '#app-ig .ig-car img', '#app-ig #ig-story-media img',
    '#app-x .x-imgs img', '#app-x .x-viewer img',
    '#app-kakao .kk-photo img', '#kakao-overlay .kk-viewer img'
  ].join(',');
  var TXT = { save: '儲存影像', cancel: '取消', saved: '已儲存到相簿' };

  function S() { return window.SOSHO; }
  function D() { return window.SITE_DATA || {}; }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }

  // 載入時：存過的照片接在相簿資料後面
  function inject(item) {
    var P = D().photos; if (!P) return;
    P.photos = P.photos || [];
    P.photos.push({ image: item.image, date: item.date, time: item.time, saved: true });
  }
  load().forEach(inject);

  // 遊戲裡現在的日期、時間（「2025年9月14日」「下午 10:05」）
  function now() {
    var G = window.GAME, d = G && G.date ? G.date(G.day) : new Date(), c = G && G.clock ? G.clock() : new Date(), h = c.getHours();
    return {
      date: d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日',
      time: (h < 12 ? '上午' : '下午') + ' ' + (h % 12 || 12) + ':' + String(c.getMinutes()).padStart(2, '0')
    };
  }
  function save(src) {
    var t = now(), item = { image: src, date: t.date, time: t.time };
    var list = load(); list.push(item); store(list);
    inject(item);
    if (S() && S().toast) S().toast(TXT.saved);
  }

  // 下面滑出的選單（iPhone 風格）
  function sheet(src) {
    var w = document.createElement('div');
    w.className = 'ps-sheet-wrap';
    w.innerHTML = '<div class="ps-sheet-bg" data-ps-close></div><div class="ps-sheet">' +
      '<div class="ps-grp"><button type="button" data-ps-save>' + TXT.save + '</button></div>' +
      '<button type="button" class="ps-cancel" data-ps-close>' + TXT.cancel + '</button></div>';
    document.getElementById('phone').appendChild(w);
    void w.offsetWidth; w.classList.add('show');
    var close = function () { w.classList.remove('show'); setTimeout(function () { w.remove(); }, 250); };
    w.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target.closest('[data-ps-save]')) { close(); save(src); }
      else if (e.target.closest('[data-ps-close]')) close();
    });
  }

  function target(el) { var img = el && el.closest ? el.closest('img') : null; return img && img.matches(TARGETS) ? img : null; }

  // 長按（手指）：0.5 秒不動 → 選單；之後的那一下點擊不算（不會打開／關掉照片）
  var timer = null, start = null, eat = false;
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    var img = target(e.target); if (!img) return;
    start = { x: e.clientX, y: e.clientY };
    clearTimeout(timer);
    timer = setTimeout(function () { timer = null; eat = true; sheet(img.getAttribute('src')); }, 500);
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (timer && start && Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 10) { clearTimeout(timer); timer = null; }
  }, true);
  // 放開手指：長按跳出選單的那一下，接著來的點擊不算（0.4 秒內）；選單裡的按鈕照常
  ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, function () { clearTimeout(timer); timer = null; if (eat) setTimeout(function () { eat = false; }, 400); }, true); });
  document.addEventListener('click', function (e) { if (eat && !(e.target.closest && e.target.closest('.ps-sheet-wrap'))) { e.preventDefault(); e.stopPropagation(); } }, true);
  // 右鍵（電腦）、Android 長按：不出瀏覽器的選單；電腦直接跳「儲存影像」
  document.addEventListener('contextmenu', function (e) {
    var img = target(e.target); if (!img) return;
    e.preventDefault();
    if (!document.querySelector('.ps-sheet-wrap')) sheet(img.getAttribute('src'));
  }, true);
})();
