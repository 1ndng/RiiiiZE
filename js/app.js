(function () {
  'use strict';
  function PT(k, d) { var t = (window.SITE_DATA || {}).phoneText || {}; return t[k] != null ? t[k] : d; }   // 手機共用的字（SORT 設定 → 遊戲裡所有的字）

  var D = window.SITE_DATA;
  window.SITE_MEDIA = window.SITE_MEDIA || [];
  ((window.SITE_DATA || {}).posters || []).forEach(function (p) { if (window.SITE_MEDIA.indexOf(p) < 0) window.SITE_MEDIA.push(p); });   // data.js 裡影片的封面
  var $ = function (sel, el) { return (el || document).querySelector(sel); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // 文字換行 \n → <br>
  // 換行 → <br>；[文字](#/map/p/p1) → 連到另一個 App 的那一筆（跨 App 連結，和手機引擎的 kit.rich 一樣）
  function multiline(s) {
    s = String(s == null ? '' : s);
    if (s.indexOf('{') >= 0 && window.STORY && window.STORY.fill) s = window.STORY.fill(s);   // 文字變數
    var out = '', re = /\[([^\]\n]+)\]\((#\/[^)\s]+)\)/g, last = 0, x;
    while ((x = re.exec(s))) { out += esc(s.slice(last, x.index)) + '<a class="pk-link" href="' + esc(x[2]) + '">' + esc(x[1]) + '</a>'; last = re.lastIndex; }
    return (out + esc(s.slice(last))).replace(/\n/g, '<br>');
  }

  /* ---------------- 禁止縮放：兩指放大不會改變畫面大小（連點兩下靠 CSS 的 touch-action） ---------------- */
  document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  ['gesturestart', 'gesturechange'].forEach(function (t) {
    document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
  });

  /* ---------------- 狀態列時間 ---------------- */
  function tick() {
    var d = (window.GAME && window.GAME.clock ? window.GAME.clock() : new Date());   // 遊戲裡的時鐘（星期日晚上從 22:00 開始）
    $('#sb-time').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  tick();
  setInterval(tick, 2000);

  /* ---------------- 列表排序：照字首順序（數字 → 英文 → 韓文／中文，不分大小寫） ---------------- */
  var collator = window.Intl && Intl.Collator ? new Intl.Collator(['en', 'ko', 'zh-Hant'], { sensitivity: 'base', numeric: true }) : null;
  function sortByName(list, key) {
    return list.slice().sort(function (a, b) {
      var x = String(key(a) || ''), y = String(key(b) || '');
      return collator ? collator.compare(x, y) : (x < y ? -1 : x > y ? 1 : 0);
    });
  }

  /* ---------------- 提示框 ---------------- */
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg || D.notUpdatedText;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }

  /* ---------------- 上一頁（自己記錄瀏覽紀錄，避免「上一頁」繞回限時動態） ---------------- */
  var navStack = [];
  var replacing = false;
  function trackNav() {
    var h = location.hash;
    if (replacing) { navStack[navStack.length - 1] = h; replacing = false; return; }
    if (navStack.length > 1 && navStack[navStack.length - 2] === h) navStack.pop();   // 按了上一頁
    else if (navStack[navStack.length - 1] !== h) navStack.push(h);
  }
  // 取代目前這一頁（不會多一筆「上一頁」）
  function replaceHash(h) {
    if (location.hash === h) return;
    replacing = true;
    location.replace(h);
  }
  // 回上一頁；沒有上一頁就到 fallback
  function goBack(fallback) {
    if (navStack.length > 1) history.back();
    else replaceHash(fallback || '#/home');
  }
  function prevHash() { return navStack[navStack.length - 2]; }


  /* ---------------- 首頁 ---------------- */
  /* ---- 背景圖片：玩家在 設定 → 背景圖片 換的（存在 riiiizeWallpaper，「重新開始」不會清掉），沒換就用 data.js 的預設 ---- */
  var WKEY = 'riiiizeWallpaper';
  function myWallpapers() { try { return JSON.parse(localStorage.getItem(WKEY)) || {}; } catch (e) { return {}; } }
  function wallpaperOf(kind) {
    var mine = myWallpapers()[kind];
    if (mine) return mine;
    var byRule = window.RULES && window.RULES.wall(kind);   // 效果 wallpaper 換的（玩家自己換了就用玩家的）
    if (byRule) return byRule;
    return kind === 'lock' ? ((D.lock || {}).wallpaper || (D.home || {}).wallpaper) : (D.home || {}).wallpaper;
  }
  // 上方加一層淡淡的暗色漸層：亮色的背景圖上，白色的時間、狀態列也看得清楚
  function wallBg(kind) { return 'linear-gradient(rgba(0,0,0,.28), rgba(0,0,0,0) 30%), url("' + (phoneMode && phoneMode.wallpaper ? phoneMode.wallpaper : wallpaperOf(kind)) + '")'; }

  /* ---- 手機模式（劇情的「拿手機查」：js/story.js 的 { lookup }） ----
     apps = 只顯示這些 App；owner = 成員 id → 換成那位成員的手機（data.js 的 phones[成員]：
       apps、wallpaper、ig（登入的 IG 帳號）、x（X 帳號）、kakao（{ friends: [...] } 聊天室）；相簿、備忘錄 = SORT 裡「放在他的手機」的照片、備忘錄）
     成員的手機：玩家在裡面的操作（已讀、按讚…）分開存（存檔 key 後面加 @成員），不會混到自己的手機 */
  var phoneMode = null, phoneSaved = null;
  function setPhoneMode(m) {
    if (phoneSaved) { Object.keys(phoneSaved).forEach(function (k) { D[k] = phoneSaved[k]; }); phoneSaved = null; }
    phoneMode = m || null;
    var ph = m && m.owner ? ((D.phones || {})[m.owner] || {}) : null;   // 成員的手機（SORT 還沒設定 = 一支空的手機，不會拿到玩家的內容）
    if (ph) {
      // 個人的 App（KakaoTalk、相簿、備忘錄、電話、簡訊、音樂、購物）換成他自己的；其他 App（IG、X、論壇、地圖…）和玩家同一份
      // SORT 的 js/app.js 的 phoneView 是一樣的規則（改一邊要改另一邊）
      phoneSaved = { kakao: D.kakao, photos: D.photos, notes: D.notes, phone: D.phone, sms: D.sms, music: D.music, shop: D.shop };
      var kk = ph.kakao || {};
      D.kakao = Object.assign({}, phoneSaved.kakao || {}, { friends: [], groups: [], live: [], dayChats: [], incoming: [], me: null, photoReplies: {}, shareReplies: {}, chatPhotos: false }, kk);
      D.kakao.friends = (D.kakao.friends || []).map(function (f) { return Object.assign({ olderHidden: false }, f); });
      linkKakao(m.owner, phoneSaved.kakao || {});
      D.photos = Object.assign({}, phoneSaved.photos || {}, { photos: [], albums: [], hiddenPasscode: undefined }, ph.photos || {});
      D.notes = Object.assign({}, phoneSaved.notes || {}, { notes: [] }, ph.notes || {});
      ['phone', 'sms', 'music', 'shop'].forEach(function (k) { var x = phoneSaved[k] || {}; D[k] = Object.assign({ text: x.text }, k === 'music' || k === 'shop' ? { name: x.name, sub: x.sub, currency: x.currency } : {}, ph[k] || {}); });
      phoneMode.apps = phoneMode.apps && phoneMode.apps.length ? phoneMode.apps : (ph.apps && ph.apps.length ? ph.apps : ['kakao', 'photos', 'notes', 'phone', 'sms', 'ig', 'x']);
      phoneMode.wallpaper = phoneMode.wallpaper || ph.wallpaper;
      phoneMode.ig = ph.ig; phoneMode.x = ph.x;
    }
    var ph0 = document.getElementById('phone'); if (ph0) ph0.classList.toggle('phone-other', !!ph);
    try { if (typeof applyMine === 'function' && D.instagram) applyMine(); } catch (e) {}   // IG：成員帳號自己發的貼文、限動
    if ($('#home')) renderHome();
  }
  // 成員的手機和玩家的手機連動：玩家手機裡「和他的一對一」「有他的群組」，他的手機也有，內容一樣（他說的在右邊）
  //   打開成員手機的那一刻照玩家目前的聊天紀錄（data.js 的訊息＋玩家實際聊到的）產生；只能看，不能打字
  function linkKakao(owner, PK) {
    var pst = {}, pl = {};
    try { pst = JSON.parse(localStorage.getItem('riiiize-kakao')) || {}; } catch (e) {}
    try { pl = JSON.parse(localStorage.getItem('riiiize-player')) || {}; } catch (e) {}
    var pm = pst.msgs || {}, PL = '__player';
    var plF = { id: PL, name: pl.name || ((PK.text || {}).meName) || '我', avatar: pl.avatar || 'images/default_avatar.png' };
    var mine = (PK.friends || []).filter(function (f) { return f.cast === owner; })[0];
    if (!mine) return;
    var nofx = function (x) { var o = Object.assign({}, x); delete o.choices; delete o.effects; delete o.flag; delete o.clue; return o; };
    function flip1(x) { if (!x || x.date || x.system) return x; var o = nofx(x); o.from = x.from === 'me' ? 'them' : 'me'; return o; }
    function flipG(x) { if (!x || x.date || x.system) return x; var o = nofx(x); o.from = x.from === mine.id ? 'me' : x.from === 'me' ? PL : x.from; return o; }
    var have = {}; (D.kakao.friends || []).concat(D.kakao.groups || []).forEach(function (r) { have[r.id] = 1; });
    if (!have[PL]) D.kakao.friends.push({ id: PL, name: plF.name, avatar: plF.avatar, linked: true, noCall: true, olderHidden: mine.olderHidden, unread: 0,
      messages: (mine.messages || []).map(flip1), linkedExtra: (pm[mine.id] || []).map(flip1), replies: [], defaultReply: [] });
    var byId = {}; (PK.friends || []).forEach(function (f) { byId[f.id] = f; });
    (PK.groups || []).forEach(function (g) {
      if (have[g.id] || (g.members || []).indexOf(mine.id) < 0) return;
      var people = {}; people[PL] = plF;
      var mem = (g.members || []).filter(function (id) { return id !== mine.id; }).map(function (id) { if (byId[id]) people[id] = { id: id, name: byId[id].name, avatar: byId[id].avatar, cast: byId[id].cast }; return id; });
      D.kakao.groups = (D.kakao.groups || []).concat([{ id: g.id, name: g.name, members: [PL].concat(mem), people: people, linked: true, noCall: true, olderHidden: g.olderHidden, unread: 0,
        messages: (g.messages || []).map(flipG), linkedExtra: (pm[g.id] || []).map(flipG), replies: [], defaultReply: [] }]);
    });
  }
  // 拿著成員的手機：App 的紀錄（已讀、按讚、看過…）分開存；遊戲本身的進度（事件規則、旗標、背包、謎題、來電排程）不分
  var SHARED_KEYS = { 'riiiize-rules': 1, 'riiiize-flags': 1, 'riiiize-items': 1, 'riiiize-puzzles': 1, 'riiiize-kakao-calls': 1 };
  function modeKey(k) { return phoneMode && phoneMode.owner && !SHARED_KEYS[k] ? k + '@' + phoneMode.owner : k; }
  // 拿著成員的手機做的事（按讚、留言、發文、追蹤…）→ 記號 act_成員_動作（劇情、條件用）
  function actFlag(kind) { if (phoneMode && phoneMode.owner) setFlag('act_' + phoneMode.owner + '_' + kind); }
  function setWallpaper(kind, url) {
    var w = myWallpapers();
    if (url) w[kind] = url; else { delete w[kind]; if (window.RULES) window.RULES.clearWall(kind); }
    try { localStorage.setItem(WKEY, JSON.stringify(w)); } catch (e) { return false; }   // 圖片太大存不下
    if (kind === 'home') $('#home').style.backgroundImage = wallBg('home');
    if (kind === 'lock' && $('#lock')) $('#lock').style.backgroundImage = wallBg('lock');
    return true;
  }

  /* ---- 震動：收到訊息、來電、鬧鐘（設定裡可以關掉；記在 riiiizeBuzz，重新開始不會清掉）----
   * Android：navigator.vibrate（照 pattern 震）
   * iPhone：Safari 不支援震動 API；iOS 18 以上用「開關（switch）切換時的觸覺回饋」代替，只能輕輕「噠」一下，
   *         而且 iOS 可能只在玩家剛點過畫面時才給回饋（例如背景自己傳來的訊息可能不會震） */
  var hapticEl = null, buzzTimer = null, lastBuzz = 0;
  function buzzOn() { try { return localStorage.getItem('riiiizeBuzz') !== 'off'; } catch (e) { return true; } }
  function iosTap() {
    if (!hapticEl) {
      hapticEl = document.createElement('label');
      hapticEl.setAttribute('aria-hidden', 'true');
      hapticEl.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      hapticEl.innerHTML = '<input type="checkbox" switch tabindex="-1">';
      document.body.appendChild(hapticEl);
    }
    hapticEl.click();
  }
  function buzz(pattern) {
    if (!buzzOn()) return;
    pattern = [].concat(pattern || 80);
    try { if (navigator.vibrate && navigator.vibrate(pattern)) return; } catch (e) {}
    var t = 0;   // 沒有震動 API（iPhone）：照 pattern 的每一段「噠」一下
    pattern.forEach(function (ms, i) { if (i % 2 === 0) setTimeout(iosTap, t); t += ms; });
  }
  // 訊息：同一陣子連續傳來的只震一次
  // 收到訊息：震一下＋通知聲（1.5 秒內只算一次）
  function buzzMessage() { var now = Date.now(); if (now - lastBuzz < 1500) return; lastBuzz = now; buzz([90]); if (window.SOSHO_BGM) window.SOSHO_BGM.sfx('message'); }
  // 來電、鬧鐘：一直震到 stopBuzz()
  function buzzRepeat(pattern, every) { stopBuzz(); buzz(pattern); buzzTimer = setInterval(function () { buzz(pattern); }, every || 1600); }
  function stopBuzz() { clearInterval(buzzTimer); buzzTimer = null; try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {} }

  /* ---- App 圖示的紅點：IG、X、相簿、備忘錄出現「後來才有的內容」（寫了 from 或 if、現在看得到），
   *      而且玩家還沒點進那個 App 看過 → 圖示右上角有紅點；點進去就消失。記在 riiiize-newseen（重新開始、時間循環會清掉） */
  // App 圖示右上角的紅點：KakaoTalk（有未讀訊息）、IG、X、論壇（有還沒看過的新內容）；相簿、備忘錄、設定不顯示
  var NEW_APPS = ['kakao', 'ig', 'x', 'forum'], NEW_KEY = 'riiiize-newseen';
  function newSeen() { try { return JSON.parse(localStorage.getItem(NEW_KEY)) || {}; } catch (e) { return {}; } }
  function dynamicKeys(app) {
    var out = [], dyn = function (x) { return x && typeof x === 'object' && (x.from != null || x.until != null || x.if != null) && unlocked(x); };
    if (app === 'ig') {
      var I = D.instagram || {};
      [I].concat(I.otherAccounts || [], I.searchOnlyAccounts || []).forEach(function (a) {
        ['posts', 'bio', 'highlights'].forEach(function (f) {
          (a[f] || []).forEach(function (x, i) { if (dyn(x)) out.push('ig/' + a.username + '/' + f + i); });
        });
      });
    }
    if (app === 'x') ((D.x || {}).tweets || []).forEach(function (t) {
      if (dyn(t)) out.push('x/' + t.id);
      (t.replies || []).forEach(function (r, i) { if (dyn(r)) out.push('x/' + t.id + '/r' + i); });
    });
    if (app === 'photos') ((D.photos || {}).photos || []).forEach(function (p, i) { if (dyn(p)) out.push('ph/' + i); });
    if (app === 'notes') ((D.notes || {}).notes || []).forEach(function (n) { if (dyn(n)) out.push('nt/' + n.id); });
    // 論壇：後來才出現的文章、留言
    if (app === 'forum') ((D.forum || {}).posts || []).forEach(function (p) {
      if (!p || !unlocked(p)) return;
      if (dyn(p)) out.push('fm/' + p.id);
      (p.comments || []).forEach(function (c, i) { if (dyn(c)) out.push('fm/' + p.id + '/c' + i); });
    });
    return out;
  }
  function hasNew(app) {
    if (app === 'kakao') return !!(window.SOSHO_KAKAO && window.SOSHO_KAKAO.unreadList && window.SOSHO_KAKAO.unreadList().length);
    if (app === 'ig' && igUnseen().length) return true;   // IG 有還沒看的通知（被按讚）：打開 IG 通知頁才消失
    var seen = newSeen(); return dynamicKeys(app).some(function (k) { return !seen[k]; }); }
  function markSeen(app) {
    var seen = newSeen(), keys = dynamicKeys(app), changed = false;
    keys.forEach(function (k) { if (!seen[k]) { seen[k] = 1; changed = true; } });
    if (changed) try { localStorage.setItem(NEW_KEY, JSON.stringify(seen)); } catch (e) {}
  }

  // 主畫面的 App 圖示：hidden: true 不顯示；from（"10-01" 那天起）、if（條件）符合才出現（GAME.unlocked）
  function homeIcons() {
    if (phoneMode && phoneMode.apps && phoneMode.apps.length) return ((D.home || {}).icons || []).filter(function (a) { return phoneMode.apps.indexOf(a.id) >= 0; });   // 劇情裡拿手機查：只有選的 App
    return ((D.home || {}).icons || []).filter(function (a) {
      var r = window.RULES ? window.RULES.appVis(a.id) : null;   // 事件規則、效果的 showApp／hideApp 蓋過 data.js
      if (r === true || r === false) return r;
      return !a.hidden && (!window.GAME || window.GAME.unlocked(a));
    });
  }
  var homeKey = '';
  function iconsKey() { return homeIcons().map(function (a) { return a.id; }).join(','); }
  function renderHome() {
    homeKey = iconsKey();
    var h = D.home;
    var home = $('#home');
    home.style.backgroundImage = wallBg('home');
    home.innerHTML =
      // 上方的行事曆小工具（中型）：日期跟著現實走，每天的行程寫在 data.js 的 home.calendar.events
      (h.calendar ? '<div class="cal-widget" id="cal-widget"></div>' : '') +
      // 行事曆下面的 App 圖示（有名稱，一排 4 個，上到下、左到右照 data.js 的 home.icons 排）
      ((h.icons || []).length ? '<div class="home-grid">' + homeIcons().map(function (a) {
        return '<a class="app-icon" href="#/' + esc(a.id === 'ig' ? 'ig/home' : a.id) + '" aria-label="' + esc(a.label) + '">' +   // IG 打開是首頁
          '<img src="' + esc(a.icon) + '" alt="">' + (NEW_APPS.indexOf(a.id) >= 0 && hasNew(a.id) ? '<i class="app-dot"></i>' : '') + '<span>' + esc(a.label) + '</span></a>';
      }).join('') + '</div>' : '') +
      // 晚上才有「睡覺」：結束這一天
      (window.GAME ? '<button type="button" class="home-sleep" id="home-sleep" data-sleep>' + ICON_MOON + '<span>' + esc((D.game || {}).sleepLabel || '睡覺') + '</span></button>' : '');
    renderCalendar();
    paintSleep();
  }
  var ICON_MOON = '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/></svg>';
  function paintSleep() {
    var b = $('#home-sleep');
    var K = window.SOSHO_KAKAO;
    if (b) b.hidden = !window.GAME || window.GAME.phase !== 'night' || window.GAME.ended === 'explore' || !window.GAME.feature('days') || !!(K && K.dayChatting && K.dayChatting());   // 每晚聊天還沒聊完：沒有睡覺按鈕   // 不分天的遊戲沒有睡覺   // 喚醒結局之後不能再睡覺換天
  }
  if (window.GAME) window.GAME.onChange(paintSleep);
  if (window.GAME) window.GAME.onChange(function () { paintDots(); });   // 換天：新內容出現 → 紅點
  setInterval(function () { if ($('#phone') && $('#phone').classList.contains('on-home')) { paintDots(); paintSleep(); } }, 1500);   // 在主畫面時收到新訊息 → 紅點

  /* ---------------- 睡覺：確認 → 畫面變暗、顯示隔天日期 → 鎖定畫面 ---------------- */
  function askSleep() {
    var g = D.game || {}, w = document.createElement('div');
    w.className = 'ios-alert-wrap';
    w.innerHTML = '<div class="ios-alert"><b>' + esc(g.sleepTitle || '要睡覺了嗎？') + '</b>' +
      '<p>' + esc(g.sleepText || '今天就會結束，進入隔天早上。') + '</p>' +
      '<div class="ios-alert-btns"><button type="button" data-alert-no>' + esc(g.cancelLabel || '取消') + '</button>' +
      '<button type="button" data-alert-yes>' + esc(g.sleepLabel || '睡覺') + '</button></div></div>';
    $('#phone').appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target.closest('[data-alert-no]')) w.remove();
      else if (e.target.closest('[data-alert-yes]')) { w.remove(); sleep(); }
    });
  }
  // 睡覺：往後跳到下一個有事的日子（js/plan.js）
  function sleep() {
    if (window.PLAN) { window.PLAN.go(); return; }
    window.GAME.sleep(); renderLock();
  }
  $('#home').addEventListener('click', function (e) { if (e.target.closest('[data-sleep]')) askSleep(); });

  /* ---------------- 行事曆小工具 ----------------
   * 左邊：星期、今天幾號、今天的行程；右邊：這個月的月曆（星期一開頭，週末灰色，今天紅色圓圈）
   * events：{ title, color, date }；date 可寫 "10-1"（每年 10/1）、"2026-10-1"（那一天）、"15"（每個月 15 號）、
   *   "fri" 或 "星期五"（每個星期五），不寫 = 每天
   * 點月曆上的日期 → 左邊換成那天的星期、日期和行程；再點今天（或點左邊）回到今天
   * 日期是遊戲裡的日期（data.js 的 game.startDate 是第 1 天） */
  var calDay = '', calPick = null;   // calPick = 玩家點的那天（幾號），null = 今天
  var calShift = 0, calY = 0, calM = 0;                  // 往前／往後翻了幾個月（0 = 今天這個月；範圍：學年的 9 月～隔年 8 月）
  var WEEKDAYS = [PT('week0', '星期日'), PT('week1', '星期一'), PT('week2', '星期二'), PT('week3', '星期三'), PT('week4', '星期四'), PT('week5', '星期五'), PT('week6', '星期六')];
  var MONTHS = [PT('month1', '一月'), PT('month2', '二月'), PT('month3', '三月'), PT('month4', '四月'), PT('month5', '五月'), PT('month6', '六月'), PT('month7', '七月'), PT('month8', '八月'), PT('month9', '九月'), PT('month10', '十月'), PT('month11', '十一月'), PT('month12', '十二月')];
  var WEEK_EN = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function eventToday(ev, d) {
    var k = String(ev.date || '').trim().toLowerCase();
    if (!k) return true;
    if (/^[a-z]{3}/.test(k)) return WEEK_EN[d.getDay()] === k.slice(0, 3);
    if (/^(星期|週|周)/.test(k)) return '日一二三四五六天'.indexOf(k.slice(-1)) % 7 === d.getDay();
    var n = k.split(/\D+/).filter(Boolean).map(Number);
    if (n.length === 1) return n[0] === d.getDate();
    if (n.length === 3) return n[0] === d.getFullYear() && n[1] === d.getMonth() + 1 && n[2] === d.getDate();
    return n[0] === d.getMonth() + 1 && n[1] === d.getDate();
  }
  function renderCalendar() {
    var box = $('#cal-widget'), c = D.home.calendar;
    if (!box || !c) return;
    var g = gameDate();
    calDay = g.getFullYear() + '-' + g.getMonth() + '-' + g.getDate();
    // 翻到的月份（不能早於學年第一個月、不能晚於最後一個月）
    var first = window.GAME ? window.GAME.date(1) : g, last = window.GAME ? window.GAME.date(window.GAME.totalDays()) : g;
    var mi = function (dt) { return dt.getFullYear() * 12 + dt.getMonth(); };
    var vm = Math.max(mi(first), Math.min(mi(last), mi(g) + calShift));
    calShift = vm - mi(g);
    var y = Math.floor(vm / 12), m = vm % 12, same = calShift === 0;
    calY = y; calM = m;
    var today = same ? g.getDate() : -1;   // 只有翻到這個月才標出今天
    var pd = calPick ? new Date(y, m, calPick) : g, pick = calPick || (same ? today : 0);   // 左邊顯示的那天（沒點 = 今天）
    var wd = c.weekdays || WEEKDAYS, mn = c.months || MONTHS, heads = c.weekHeads || [PT('head1', '一'), PT('head2', '二'), PT('head3', '三'), PT('head4', '四'), PT('head5', '五'), PT('head6', '六'), PT('head0', '日')];
    var events = (c.events || []).filter(function (ev) { return eventToday(ev, pd) && (!window.GAME || window.GAME.unlocked(ev)); });   // from = 那天起才出現
    // 日程的特殊事件（data.js 的 schedule.special）：只顯示名稱，不說要選哪個活動
    function gameDayOf(date) { return window.GAME ? Math.round((date - window.GAME.date(1)) / 864e5) + 1 : 0; }
    // 節日、生日、送禮日、特殊事件、當天的安排（js/plan.js）
    function dayEvents(date) { return window.PLAN ? window.PLAN.eventsOn(gameDayOf(date)) : []; }
    function specials(date) { return dayEvents(date).filter(function (e) { return e.mark; }); }
    events = events.concat(dayEvents(pd));
    // 覺醒線索：行事曆上看到有 clue 的事件（停 1 秒才算，見 STORY.clue）
    events.forEach(function (ev) { if (ev.clue && window.STORY && STORY.clue) STORY.clue(ev.clue); });
    var lead = (new Date(y, m, 1).getDay() + 6) % 7;   // 這個月 1 號前面空幾格（星期一開頭）
    var days = new Date(y, m + 1, 0).getDate(), cells = [];
    for (var i = 0; i < lead; i++) cells.push('<i></i>');
    for (var n = 1; n <= days; n++) {
      var col = (lead + n - 1) % 7;
      cells.push('<i data-calday="' + n + '" class="' + (col >= 5 ? 'we' : '') + (n === today ? ' today' : '') + (n === pick && n !== today ? ' pick' : '') +
        (specials(new Date(y, m, n)).length ? ' has-ev' : '') + '">' + n + '</i>');
    }
    box.innerHTML =
      '<div class="cal-l" data-caltoday>' +
        '<b class="cal-red">' + esc(wd[pd.getDay()]) + (calPick && !same || (!calPick && !same) ? ' · ' + (pd.getMonth() + 1) + '月' : '') + '</b>' +
        '<div class="cal-big">' + pd.getDate() + '</div>' +
        events.map(function (ev) {
          return '<div class="cal-ev"><i style="background:' + esc(ev.color || '#b36ad9') + '"></i>' +
            '<span style="color:' + esc(ev.textColor || ev.color || '#7b3f9e') + '">' + esc(ev.title) + '</span></div>';
        }).join('') +
        (!events.length && c.noEvents ? '<div class="cal-none">' + esc(c.noEvents) + '</div>' : '') +
      '</div>' +
      '<div class="cal-r">' +
        '<div class="cal-mhead"><b class="cal-red">' + esc(mn[m]) + '</b>' +
          '<span class="cal-nav"><button type="button" data-calnav="-1"' + (vm <= mi(first) ? ' disabled' : '') + '>‹</button>' +
          '<button type="button" data-calnav="1"' + (vm >= mi(last) ? ' disabled' : '') + '>›</button></span></div>' +
        '<div class="cal-grid' + (cells.length > 35 ? ' six' : '') + '">' +
          heads.map(function (x, k) { return '<i class="cal-h' + (k >= 5 ? ' we' : '') + '">' + esc(x) + '</i>'; }).join('') +
          cells.join('') +
        '</div>' +
      '</div>';
  }
  // 遊戲裡的「今天」（js/game.js；沒有的話用現實日期）
  function gameDate() { return window.GAME ? window.GAME.date() : new Date(); }
  // 換到隔天（睡覺）→ 行事曆回到今天
  if (window.GAME) window.GAME.onChange(function () {
    var d = gameDate();
    if (d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate() !== calDay) { calPick = null; calShift = 0; renderCalendar(); }
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#cal-widget')) return;
    var day = e.target.closest('[data-calday]');
    var nav = e.target.closest('[data-calnav]');
    if (nav) { calShift += +nav.dataset.calnav; calPick = null; renderCalendar(); return; }   // 翻月份
    if (day) {
      calPick = calShift === 0 && +day.dataset.calday === gameDate().getDate() ? null : +day.dataset.calday; renderCalendar();
      if (window.INTRO) window.INTRO.onCalendar(new Date(calY, calM, +day.dataset.calday));   // 開場：點到成員生日
    }
    else if (e.target.closest('[data-caltoday]') && (calPick || calShift)) { calPick = null; calShift = 0; renderCalendar(); }   // 點左邊 = 回到今天
  });

  /* ---------------- 進度旗標 ---------------- */
  // 進度旗標（給電話來電、Kakao 即時訊息、自動回覆的 when / flag 用）
  // locked_帳號 = 看過那個帳號「此帳號不公開」的頁面；
  // chat_好友id = 打開過某個 Kakao 聊天室；電話對話段落寫 flag: "名稱" → 走到那段就記錄
  var FLAG_KEY = 'riiiize-flags';
  var flags = {};
  try { flags = JSON.parse(localStorage.getItem(FLAG_KEY)) || {}; } catch (e) {}
  function setFlag(name) {
    if (name && VIEW_RE.test(name)) touch(name);
    if (!name || flags[name]) return;
    flags[name] = (window.GAME && window.GAME.day) || 1;   // 記下是第幾天（條件 since：那件事之後過了幾天）
    try { localStorage.setItem(FLAG_KEY, JSON.stringify(flags)); } catch (e) {}
    if (window.RULES) window.RULES.onFlag(name);   // 事件規則（js/rules.js）：「有了這個旗標」就做
  }
  function hasFlag(name) { return !name || !!flags[name]; }
  /* ---- 看了幾次、停了多久（條件 viewed / stayed）：打開網頁、備忘錄、照片、貼文……每次都記一次，離開時加上停留秒數 ----
   *   名字跟旗標一樣：web_id、note_id、sms_id、forum_id、photo_照片key、xpost_推文id、igpost_帳號_第幾篇… 存在 riiiize-touch */
  var TOUCH_KEY = 'riiiize-touch', VIEW_RE = /^(web|map|music|shopitem|order|sms|contact|note|forum|itemview|photo|xpost|igpost)_/, touching = null;
  function touchData() { var t; try { t = JSON.parse(localStorage.getItem(TOUCH_KEY)) || {}; } catch (e) { t = {}; } t.n = t.n || {}; t.s = t.s || {}; return t; }
  function touchEnd() {
    if (!touching) return;
    var sec = Math.round((Date.now() - touching.t) / 1000), t = touchData();
    if (sec > 0) { t.s[touching.name] = (t.s[touching.name] || 0) + Math.min(sec, 3600); try { localStorage.setItem(TOUCH_KEY, JSON.stringify(t)); } catch (e) {} }
    touching = null;
  }
  function touch(name) {
    if (!name) return;
    if (touching && touching.name === name) return;   // 同一個畫面重畫：不多算
    touchEnd();
    var t = touchData(); t.n[name] = (t.n[name] || 0) + 1;
    try { localStorage.setItem(TOUCH_KEY, JSON.stringify(t)); } catch (e) {}
    touching = { name: name, t: Date.now(), hash: location.hash };
  }
  // 只記「看到過」（不算停留時間）：例如收回前看到的 KakaoTalk 訊息 kkmsg_<即時訊息 id>
  function mark(name) { if (!name) return; var t = touchData(); t.n[name] = (t.n[name] || 0) + 1; try { localStorage.setItem(TOUCH_KEY, JSON.stringify(t)); } catch (e) {} }
  function viewed(name) { return touchData().n[name] || 0; }
  function stayed(name) { return (touchData().s[name] || 0) + (touching && touching.name === name ? Math.round((Date.now() - touching.t) / 1000) : 0); }
  window.addEventListener('hashchange', function () { if (touching && location.hash !== touching.hash && !/^#\/photos\/view\//.test(location.hash)) touchEnd(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) touchEnd(); });

  /* ---------------- Instagram ---------------- */
  var ICON = {
    igHome: '<svg viewBox="0 0 24 24"><path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>',
    igPlus: '<svg viewBox="0 0 24 24"><path d="M12 3.5v17M3.5 12h17" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" fill="none"/></svg>',
    igNew: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    igStory: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="3 2.2"/><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#3b6ef5"/><path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M3 5h18M3 12h18M3 19h18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M9.5 8v8M14.5 8v8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    play: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M10 8l6 4-6 4z" fill="currentColor"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="2" y="2" width="5.5" height="5.5" rx="1.3"/><rect x="9.25" y="2" width="5.5" height="5.5" rx="1.3"/><rect x="16.5" y="2" width="5.5" height="5.5" rx="1.3"/><rect x="2" y="9.25" width="5.5" height="5.5" rx="1.3"/><rect x="9.25" y="9.25" width="5.5" height="5.5" rx="1.3"/><rect x="16.5" y="9.25" width="5.5" height="5.5" rx="1.3"/><rect x="2" y="16.5" width="5.5" height="5.5" rx="1.3"/><rect x="9.25" y="16.5" width="5.5" height="5.5" rx="1.3"/><rect x="16.5" y="16.5" width="5.5" height="5.5" rx="1.3"/></g></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-8-4.9-8-11A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8 2.9c0 6.1-8 11-8 11z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>',
    comment: '<svg viewBox="0 0 24 24"><g transform="translate(12 12.6) scale(.8) translate(-12 -12)"><path d="M20.66 17A9.99 9.99 0 1 0 17.07 20.62L22 22z" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linejoin="round"/></g></svg>',
    bookmark: '<svg viewBox="0 0 24 24"><path d="M5.5 3h13v18L12 14.8 5.5 21z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>',
    saved: '<svg viewBox="0 0 24 24"><path d="M5.5 3h13v18L12 14.8 5.5 21z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>',
    archive: '<svg viewBox="0 0 24 24"><path d="M5.9 7.4A8.3 8.3 0 1 1 4.2 10.3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M2.9 7.1 7.6 4.4l.3 5.3z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/><path d="M12.6 8.2v4.6l-2.6 2.4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2.5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
    starFill: '<svg viewBox="0 0 24 24"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor"/></svg>',
    star: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/><path d="m12 6.8 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="currentColor"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    // 多張照片的貼文：白色實心圓角方塊＋右下的 L 形線
    reel: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="#fff"/></svg>',
    multi: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="14.5" height="14.5" rx="3" fill="#fff"/><path d="M21 7.5v10.5a3 3 0 0 1-3 3H7.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-8-4.9-8-11A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8 2.9c0 6.1-8 11-8 11z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    bookmarkFill: '<svg viewBox="0 0 24 24"><path d="M5.5 3h13v18L12 14.8 5.5 21z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };

  // 簡介裡的 @帳號：bioLinks 有寫 → 開外部網址；遊戲裡有這個帳號 → 進它的頁面；其他 → 尚未更新
  function bioLine(s, g) {
    var links = (g && g.bioLinks) || {};
    return esc(s).replace(/(@[\w.]+)/g, function (m) {
      if (links[m]) return '<a class="ig-mention" href="' + esc(links[m]) + '" target="_blank" rel="noopener">' + m + '</a>';
      var acc = profileByName(m.slice(1));
      if (acc) return '<a class="ig-mention" href="' + (acc === currentAccount() ? '#/ig' : '#/ig/u/' + encodeURIComponent(acc.username)) + '">' + m + '</a>';
      return m;   // 沒有這個帳號：純文字
    });
  }

  /* ---- 登入其他帳號（IG／X 共用）：altLogins = { 帳號: "密碼" }、altHints = { 帳號: "忘記密碼的提示" } ----
     opt: { title, logins, hints, onOk(帳號) }；帳號、密碼都對才登入（大小寫不分帳號、密碼要一樣） */
  function loginSheet(opt) {
    var host = document.getElementById('phone') || document.body, w = document.createElement('div');
    w.className = 'acc-login-wrap';
    w.innerHTML = '<form class="acc-login" autocomplete="off"><b>' + esc(opt.title || PT('loginTitle', '登入')) + '</b>' +
      '<input name="u" placeholder="帳號" autocapitalize="off" spellcheck="false"><input name="p" type="password" placeholder="密碼">' +
      '<small class="acc-login-err" hidden>' + esc(PT('loginWrong', '帳號或密碼不對')) + '</small><small class="acc-login-hint" hidden></small>' +
      '<button type="submit">' + esc(PT('loginBtn', '登入')) + '</button><button type="button" class="acc-login-forgot">' + esc(PT('loginForgot', '忘記密碼？')) + '</button><button type="button" class="acc-login-x">' + esc(PT('cancel', '取消')) + '</button></form>';
    host.appendChild(w);
    var f = w.querySelector('form'), find = function (u) { u = String(u || '').trim().replace(/^@/, '').toLowerCase(); return Object.keys(opt.logins || {}).filter(function (k) { return k.toLowerCase() === u; })[0]; };
    f.u.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var k = find(f.u.value);
      if (k && String(opt.logins[k]) === f.p.value) { w.remove(); setFlag('login_' + k); opt.onOk(k); return; }
      setFlag('loginfail'); f.querySelector('.acc-login-err').hidden = false;
    });
    w.querySelector('.acc-login-forgot').onclick = function () {
      var k = find(f.u.value), h = w.querySelector('.acc-login-hint'), hs = opt.hints || {};
      h.textContent = k && hs[k] ? hs[k] : (k ? PT('loginNoHint', '沒有提示') : PT('loginNeedUser', '先輸入帳號')); h.hidden = false;
    };
    w.querySelector('.acc-login-x').onclick = function () { w.remove(); };
    w.addEventListener('click', function (e) { if (e.target === w) w.remove(); });
  }

  /* ---- 帳號：玩家自己的帳號（data.js 的 defaultAccount；目前帳號存在瀏覽器裡） ---- */
  var ACC_KEY = 'riiiize-ig-accounts-v2';   // 換了預設帳號，用新的 key 讓舊的登入狀態重來
  var accState = { current: null };
  try { accState = JSON.parse(localStorage.getItem(ACC_KEY)) || accState; } catch (e) {}
  function saveAcc() {
    try { localStorage.setItem(ACC_KEY, JSON.stringify(accState)); } catch (e) {}
  }
  function otherAccounts() { return D.instagram.otherAccounts || []; }
  function findAccount(username) {
    if (!username) return null;
    if (username === D.instagram.username) return D.instagram;
    return otherAccounts().filter(function (a) { return a.username === username; })[0] || null;
  }
  // 打開 IG 時已經登入的帳號（data.js 的 defaultAccount）
  function startAccount() { return findAccount(D.instagram.defaultAccount) || D.instagram; }
  // 目前帳號；data.js 改過帳號名稱導致找不到時，回到預設帳號
  function currentAccount() { return (phoneMode && phoneMode.ig && findAccount(phoneMode.ig)) || currentOk() || startAccount(); }
  // 帳號清單（切換帳號的選單）：只有玩家自己的帳號
  //   和 SOSHO 一樣：帳號寫了 password（SORT 設定 → Instagram → 登入其他帳號）就能從「新增帳號」登入；登入過的也列出來
  //   沒有任何帳號寫 password → 和原本一樣，只有自己的帳號、沒有「新增帳號」
  function listedAccounts() {
    var first = startAccount();
    return byUsername([first].concat((accState.loggedIn || []).map(findAccount).filter(function (a) {
      return a && a !== first && a.password != null;
    })));
  }
  // 可以用帳密登入的帳號：有寫 password、而且不是預設帳號
  function loginAccounts() {
    return [D.instagram].concat(otherAccounts()).filter(function (a) {
      return a.password != null && a !== startAccount();
    });
  }
  function currentOk() { var a = findAccount(accState.current); return a && listedAccounts().indexOf(a) >= 0 ? a : null; }
  // IG 的列表都照帳號 id 的字首排序
  function byUsername(list) { return sortByName(list, function (a) { return a.username; }); }

  // 看過的限時動態、追蹤狀態（存在瀏覽器裡）
  var STORE_KEY = 'riiiize-ig-state';
  // likes / saves / reposts / commentLikes / storyLikes 的 key 都是「目前帳號|對象」，換帳號各自分開
  var store = { privacy: {}, archivedStories: {}, archived: {}, seen: {}, follows: {}, likes: {}, saves: {}, reposts: {}, comments: {}, commentLikes: {}, storyLikes: {}, profileEdits: {} };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved) Object.keys(store).forEach(function (k) { if (saved[k]) store[k] = saved[k]; });
  } catch (e) {}
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
  }
  // 追蹤是「目前登入的帳號」追蹤「對方」，換帳號登入就各自分開
  function followKey(g) { return currentAccount().username + '>' + g.username; }

  // 非公開帳號：沒追蹤就看不到內容（自己看自己不受影響）
  // 公開／不公開：設定 → 帳號隱私設定 改過的以玩家設定為準，沒改過就照 data.js 的 private
  function isPrivate(g) {
    var v = (store.privacy || {})[g.username];
    return v == null ? !!g.private : !!v;
  }
  function isLocked(g) {
    var me = currentAccount();
    return isPrivate(g) && g !== me && !isFollowing(me, g);
  }
  function isRequested(g) { return store.follows[followKey(g)] === 'req'; }

  // a 有沒有追蹤 b：玩家按過追蹤／取消就以那個為準，否則看 data.js 的 following 名單
  function isFollowing(a, b) {
    var k = a.username + '>' + b.username;
    if (k in store.follows) return store.follows[k] === 1 || store.follows[k] === true;   // 'req' = 已要求，還不算追蹤
    return (a.following || []).indexOf(b.username) >= 0;
  }
  function followingOf(g) {
    return allProfiles().filter(function (b) { return b !== g && isFollowing(g, b); });
  }
  function followersOf(g) {
    return allProfiles().filter(function (a) { return a !== g && isFollowing(a, g); });
  }
  // 數字縮寫（和 IG 一樣）：1000 以上 → 6.5K、100 萬以上 → 1.2M（小數一位、無條件捨去；整數不寫 .0）
  function shortNum(n) {
    n = +n || 0;
    var f = function (x, u) { var v = Math.floor(x * 10) / 10; return (v % 1 ? v.toFixed(1) : String(v)) + u; };
    return n >= 1e6 ? f(n / 1e6, 'M') : n >= 1000 ? f(n / 1000, 'K') : String(n);
  }
  // 有手動填數字就用手動的，沒有就自動計算
  function counts(g) {
    return {
      posts: g.postsCount != null ? g.postsCount : shownPosts(g).length,
      followers: g.followersCount != null ? g.followersCount : g.followersList ? g.followersList.length : followersOf(g).length,
      following: g.followingCount != null ? g.followingCount : g.followingList ? g.followingList.length : followingOf(g).length
    };
  }

  // 遊戲裡所有的 IG 帳號：主帳號 + 可登入帳號 + 只能點進去看的帳號
  function allProfiles() {
    return [D.instagram].concat(otherAccounts(), D.instagram.searchOnlyAccounts || []);
  }
  function profileByName(name) {
    return allProfiles().filter(function (a) { return a.username === name; })[0] || null;
  }
  // 摯友限時動態：只有自己或在 closeFriendsList 裡的帳號看得到
  // 貼文、限動、精選什麼時候出現：寫 from: "09-15"（那天起）或 if（條件）；js/game.js 的 GAME.unlocked
  function unlocked(item) { return !window.GAME || window.GAME.unlocked(item); }
  var CLOSE_FRIENDS = false;   // 摯友功能先關掉（設定的「摯友」、綠色圈圈都不顯示；摯友限動當一般限動）。之後要用改成 true
  function canSee(owner, item) {
    if (!unlocked(item)) return false;
    if (!CLOSE_FRIENDS || !item || !item.closeFriends) return true;
    var me = currentAccount();
    return me === owner || (owner.closeFriendsList || []).indexOf(me.username) >= 0;
  }
  // 玩家從「⋯」典藏的限時動態（用圖片路徑記錄）：從限時動態／精選拿掉，移到 設定 → 典藏
  function storyKey(g, it) { return g.username + '|' + (it.image || ''); }
  function storyArchived(g, it) { return !!store.archivedStories[storyKey(g, it)]; }
  // 限時動態只顯示 24 小時：data.js 的 = from 那天的 hm（幾點發的，沒寫 = 00:00）起 24 小時；沒寫 from = 遊戲開始前發的，已經過期
  // 玩家發的 = 發的時候起 24 小時。過期的：有放精選的在精選裡，全部都在 設定 → 典藏
  function storyAt(it) {
    if (it._at != null) return it._at;
    if (it.from == null || !window.GAME || !window.GAME.dayOf) return null;
    var hm = /^\d{1,2}:\d{2}$/.test(it.hm || '') ? it.hm : '00:00';
    return window.GAME.dayOf(it.from) * 1440 + (+hm.split(':')[0]) * 60 + (+hm.split(':')[1]);
  }
  function storyLive(it) {
    if (!window.GAME) return true;
    var at = storyAt(it); if (at == null) return false;
    var n = nowDH(), now = n.day * 1440 + (+n.hm.slice(0, 2)) * 60 + (+n.hm.slice(3));
    return now >= at && now - at < 1440;
  }
  function storyTime(it) {
    if (it._at != null || it.from == null || !storyLive(it)) return it.time || '';
    var at = storyAt(it), m = at % 1440;
    return relTime(Math.floor(at / 1440), ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2));
  }
  function visibleStory(g) { return (g.story || []).filter(function (it) { return canSee(g, it) && !storyArchived(g, it) && storyLive(it); }); }
  function visibleHighlight(g, h) {
    var items = h.stories && h.stories.length ? h.stories : [{ image: h.image }];
    return hlSort(items.filter(function (it) { return canSee(g, it) && !storyArchived(g, it); }));
  }
  // 精選裡的限動照時間排（舊的在前，和 IG 一樣）：有 from（＋hm）或玩家發的照發的時間；
  // 沒有的看檔名或 time 裡的日期（storyDate）；都沒有的 = 遊戲開始前，放最前面、照原本的順序
  function hlKey(it) {
    var at = storyAt(it);
    if (at != null) return 'B' + ('00000000' + at).slice(-8);
    var d = storyDate(it);
    return d ? 'A' + d : '';
  }
  function hlSort(list) {
    return list.map(function (it, n) { return { it: it, k: hlKey(it), n: n }; })
      .sort(function (a, b) { return a.k === b.k ? a.n - b.n : a.k < b.k ? -1 : 1; })
      .map(function (x) { return x.it; });
  }
  // 典藏頁的限時動態：發過的限時動態都會在這裡（有沒有放精選都算）＋ data.js 的 archive.stories，依日期排（舊的在前）
  // mine = 玩家從「⋯」典藏的（典藏頁的「⋯」可以放回個人檔案）
  function storyDate(it) {
    var m = /_(\d{8}|\d{6})(?:-(\d+))?(?:_\w+)?\.\w+$/.exec(it.image || '');
    if (m) return (m[1].length === 6 ? '20' + m[1] : m[1]) + '-' + ('0' + (m[2] || 1)).slice(-2);
    // 檔名沒有日期（例如影片）→ 看 time「2025年5月24日」／「5月24日」（沒寫年份 = 2026）
    var t = /(?:(\d{4})年)?(\d+)月(\d+)日/.exec(it.time || '');
    return t ? (t[1] || '2026') + ('0' + t[2]).slice(-2) + ('0' + t[3]).slice(-2) + '-01' : '';
  }
  function archivedStories(g) {
    var seen = {}, list = [];
    [].concat.apply(g.story || [], (g.highlights || []).map(function (h) { return h.stories || []; }))
      .concat((g.archive || {}).stories || [])
      .forEach(function (it) {
        var k = storyKey(g, it);
        if (!it.image || seen[k]) return;
        seen[k] = 1;
        list.push({ image: it.image, time: it.time, closeFriends: it.closeFriends, note: it.note, noteBy: it.noteBy, notes: it.notes, pos: it.pos, likedBy: it.likedBy, mine: storyArchived(g, it), n: list.length });
      });
    return list.sort(function (a, b) {
      var da = storyDate(a), db = storyDate(b);
      return da && db && da !== db ? (da < db ? -1 : 1) : a.n - b.n;
    });
  }

  // g = 要顯示的帳號；base = 這個帳號頁面的網址（自己 #/ig，別人 #/ig/u/帳號）
  function renderIG(g, base) {
    var L = D.instagram;          // 共用文字（按鈕、標籤）
    g = g || currentAccount();
    base = base || '#/ig';
    var visitor = base !== '#/ig';   // true = 從搜尋點進去看別人的頁面
    var locked = visitor && isLocked(g);
    if (locked) setFlag('locked_' + g.username);   // 看過這個帳號「此帳號不公開」的頁面（解鎖提示用）
    var vis = locked ? [] : visibleStory(g);   // 非公開又沒追蹤：看不到限時動態
    var showRing = vis.length > 0 || (g.hasStory && !g.story);
    var cf = CLOSE_FRIENDS && vis.some(function (it) { return it.closeFriends; });
    if (locked) showRing = false;
    var ring = showRing ? ' has-story' + (cf ? ' cf' : '') + (store.seen[g.username] ? ' seen' : '') : '';
    var followed = visitor && isFollowing(currentAccount(), g);
    var c = counts(g);
    // 欄位被刪掉或註解掉時也不會整頁空白
    // 簡介每一行可以寫字串，或 { text, from, if, clue }（那天起才出現；clue = 覺醒線索，點進主頁就算）
    var bioRaw = (g.bio || []).filter(function (l) { return unlocked(l); }), posts = g.posts || [];
    var bio = bioRaw.map(function (l) { return typeof l === 'object' ? l.text : l; });
    bioRaw.forEach(function (l) { if (l && l.clue && window.STORY && window.STORY.clue) window.STORY.clue(l.clue); });
    // 精選裡的內容全部看不到（都是摯友限時、又不是摯友）就不顯示這個精選
    var highlights = (g.highlights || []).map(function (h, i) { return { h: h, i: i }; })
      .filter(function (x) { return unlocked(x.h) && visibleHighlight(g, x.h).length; });

    $('#ig-scroll').innerHTML =
      (visitor
        ? '<div class="ig-top">' +
            '<a class="ig-ico" href="#/ig" data-back>' + ICON.back + '</a>' +
            '<span class="ig-user">' + (isPrivate(g) ? '<i class="ig-user-lock">' + ICON.lock + '</i>' : '') + esc(g.username) + '</span>' +   // 不公開帳號：帳號旁邊有鎖頭
            '<span class="ig-top-r"></span>' +
          '</div>'
        : '<div class="ig-top">' +
            '<span></span>' +   // 沒有搜尋功能：只能從粉絲／追蹤中名單找到其他帳號
            '<button class="ig-user" data-sheet>' + (isPrivate(g) ? '<i class="ig-user-lock">' + ICON.lock + '</i>' : '') + esc(g.username) + ICON.chevron + '</button>' +
            '<span class="ig-top-r">' +
              '<a class="ig-ico" href="#/ig/settings">' + ICON.menu + '</a>' +
            '</span>' +
          '</div>') +

      '<div class="ig-profile">' +
        // 有限時動態 → 點頭像進入；沒有 → 尚未更新。看過的限時動態外框變淺灰色
        (vis.length
          ? '<a class="ig-avatar' + ring + '" href="' + base + '/story/me">'
          : (visitor ? '<span class="ig-avatar' + ring + '">' : '<button class="ig-avatar' + ring + '" type="button" data-ig-newstory>')) +
          '<img src="' + esc(g.avatar) + '" alt="">' +
        (vis.length ? '</a>' : visitor ? '</span>' : '</button>') +
        '<div class="ig-right">' +
          '<div class="ig-name">' + esc(g.name || g.username) + '</div>' +
          '<div class="ig-stats">' +
            '<div><b>' + esc(c.posts) + '</b>' + esc(L.postsLabel) + '</div>' +
            // 粉絲／追蹤中：只有玩家自己的帳號可以點開名單（成員的只顯示數字）
            (locked || visitor
              ? '<div><b>' + esc(shortNum(c.followers)) + '</b>' + esc(L.followersLabel) + '</div>' +
                '<div><b>' + esc(shortNum(c.following)) + '</b>' + esc(L.followingLabel) + '</div>'
              : '<a href="' + base + '/follows/followers"><b>' + esc(shortNum(c.followers)) + '</b>' + esc(L.followersLabel) + '</a>' +
                '<a href="' + base + '/follows/following"><b>' + esc(shortNum(c.following)) + '</b>' + esc(L.followingLabel) + '</a>') +
          '</div>' +
        '</div>' +
      '</div>' +

      (bio.length ? '<div class="ig-bio">' + bio.map(function (l) { return '<div>' + bioLine(l, g) + '</div>'; }).join('') + '</div>' : '') +

      (g.music && g.music.title ?
        (g.music.file ? '<button class="ig-music' + (music && music.src.indexOf(g.music.file) !== -1 && !music.paused ? ' playing' : '') + '" data-music="' + esc(g.music.file) + '">' + ICON.play + ICON.pause +
          '<b>' + esc(g.music.title) + '</b><span> · ' + esc(g.music.artist) + '</span></button>'
          : '<span class="ig-music">' + '<b>' + esc(g.music.title) + '</b><span> · ' + esc(g.music.artist) + '</span></span>') : '') +   // 沒有音樂檔 = 只顯示歌名（不會有點了沒反應的播放鍵）

      (visitor
        ? '<div class="ig-btns ig-btns-visit">' +
            (followed
              ? '<button class="ig-following" data-follow>' + esc(L.followingButtonLabel) + ICON.chevron + '</button>'
              : isRequested(g)
                ? '<button class="ig-following" data-follow>' + esc(T().requestedLabel) + '</button>'
                : '<button class="ig-follow" data-follow>' + esc(L.followLabel) + '</button>') +
          '</div>'
        : '<div class="ig-btns">' +
            (g === startAccount() ? '<a class="ig-btn-a" href="#/ig/edit">' + esc(L.editProfileLabel) + '</a>' : '') +
            '<button data-share-profile>' + esc(L.shareProfileLabel) + '</button>' +
          '</div>') +

      (locked
        ? '<div class="ig-private">' +
            '<span class="ig-private-ico">' + ICON.lock + '</span>' +
            '<b>' + esc(T().privateTitle) + '</b>' +
            '<small>' + esc(T().privateDesc) + '</small>' +
          '</div>'
        : '') +

      (locked ? '' : (highlights.length ? '<div class="ig-hl">' + highlights.map(function (x) {
        var h = x.h, i = x.i;
        return '<a class="ig-hl-item" href="' + base + '/story/' + i + '"><span class="ig-hl-img">' + smallImg(h.image) + '</span>' +
          '<span class="ig-hl-label">' + esc(h.label) + '</span></a>';
      }).join('') + '</div>' : '') +

      // 貼文／轉發／被標註 三個分頁，在同一頁切換
      '<div class="ig-tabs">' +
        '<button data-ptab="grid" class="active">' + ICON.grid + '</button>' +

      '</div>' +
      '<div data-pane="grid">' + gridHTML(shownPosts(g).map(function (i) { return { owner: g, idx: i }; }), '') + '</div>' +
      '<div data-pane="reposts" hidden>' + gridHTML(repostsOf(g), T().noReposts) + '</div>' +
      '<div data-pane="tagged" hidden>' + gridHTML(taggedOf(g), T().noTagged) + '</div>');

    if (visitor) { $('#ig-overlay').innerHTML = ''; return; }

    // 切換帳號清單（從下方滑出）
    $('#ig-overlay').innerHTML =
      '<div class="ig-sheet-wrap" id="ig-sheet">' +
        '<div class="ig-sheet-bg" data-close-sheet></div>' +
        '<div class="ig-sheet">' +
          '<div class="ig-sheet-handle" data-close-sheet></div>' +
          '<div class="ig-acc-list">' +
            listedAccounts().map(function (a) {
              return '<button class="ig-acc" data-switch="' + esc(a.username) + '">' +
                '<img src="' + esc(a.avatar) + '" alt="">' +
                '<span class="ig-acc-name">' + esc(a.username) + '</span>' +
                (a === g ? '<span class="ig-acc-check">' + ICON.check + '</span>' : '') +
              '</button>';
            }).join('') +
            (loginAccounts().length ? '<a class="ig-acc" href="#/ig/login">' +
              '<span class="ig-acc-plus">' + ICON.igPlus + '</span>' +
              '<span class="ig-acc-name">' + esc(D.instagram.addAccountLabel || '新增帳號') + '</span>' +
            '</a>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // 登入畫面（和 SOSHO 一樣）：只在網頁內比對 data.js 裡的帳密，不會把輸入送到任何地方
  function renderIGLogin() {
    var l = D.instagram.login || {};
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-login">' +
        '<div class="ig-login-top">' +
          '<a class="ig-login-back" href="#/ig">' + ICON.back + '</a>' +
          (l.logo ? '<img class="ig-login-logo" src="' + esc(l.logo) + '" alt="">' : '') +
        '</div>' +
        '<form class="ig-login-form" autocomplete="off">' +
          '<input type="text" name="u" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="' + esc(l.usernamePlaceholder || '帳號') + '" autocomplete="off">' +
          '<input type="password" name="p" placeholder="' + esc(l.passwordPlaceholder || '密碼') + '" autocomplete="off">' +
          '<button type="submit" class="ig-login-btn">' + esc(l.loginLabel || '登入') + '</button>' +
        '</form>' +
      '</div>';
  }

  // 貼文可以只寫圖片路徑（字串），或寫成 { images: [...], caption, comments, tagged, ... }
  function postObj(p) {
    if (typeof p === 'string') return { images: [p], comments: [], tagged: [] };
    p = p || {};
    return {
      images: p.images && p.images.length ? p.images : [''],
      likes: p.likes, likedBy: p.likedBy, caption: p.caption, time: p.time, myId: p.myId, myLikes: p.myLikes, myLikers: p.myLikers,
      // 留言、回覆也可以寫 from／if（SORT 的留言照留言日期）：還沒到的不顯示
      comments: (p.comments || []).filter(unlocked).map(function (c) {
        return c && c.replies && c.replies.some(function (r) { return !unlocked(r); }) ? Object.assign({}, c, { replies: c.replies.filter(unlocked) }) : c;
      }), tagged: p.tagged || []
    };
  }

  // IG 互動用的固定文字（data.js 的 instagram.text，沒寫就用預設）
  var T_DEFAULT = {
    storyCommentsTitle: '為你推薦', storyCommentAuthor: '作者',
    commentsTitle: '留言', commentPlaceholder: '為 {user} 新增留言……', postButton: '發佈', reply: '回覆', viewReplies: '查看另外 {n} 則回覆', hideReplies: '隱藏回覆',
    noComments: '還沒有留言', justNow: '剛剛',
    linkCopied: '已複製連結',
    reposted: '已轉發到你的個人檔案', unreposted: '已取消轉發',
    savedTitle: '已儲存', noSaved: '還沒有儲存任何貼文', noReposts: '還沒有轉發任何貼文', noTagged: '還沒有被標註的相片',
    storyMessageSent: '訊息已傳送',
    editTitle: '編輯個人檔案', nameLabel: '名稱', bioLabel: '個人簡介', usernameLabel: '用戶名稱', changePhoto: '更換大頭貼照', idFormat: '用戶名稱只能用英文字母、數字、底線和句點（最多 30 個字）。', idTaken: '這個用戶名稱已經有人使用了。', cancelLabel: '取消', doneLabel: '完成',
    closeFriendsTitle: '摯友', noCloseFriends: '還沒有摯友',
    privateTitle: '此帳號不公開', privateDesc: '追蹤這個帳號即可查看相片和影片。', requestedLabel: '已要求',
    soundOn: '開啟聲音', soundOff: '關閉聲音',
    privacyTitle: '帳號隱私設定', privacyLabel: '不公開帳號', privateOn: '不公開', privateOff: '公開',
    privacyNoteOn: '只有你核准的粉絲才能看到你的相片和影片。', privacyNoteOff: '所有人都能看到你的相片和影片。',
    archiveStory: '典藏', unarchiveStory: '在個人檔案顯示', archivedStoryToast: '已典藏限時動態',
    archivePost: '典藏', unarchivePost: '在個人檔案顯示', archivedToast: '已典藏貼文', unarchivedToast: '已在個人檔案顯示',
    archiveTitle: '典藏', archiveStories: '限時動態', archivePosts: '貼文', noArchive: '沒有典藏的內容'
  };
  function T() {
    var t = D.instagram.text || {}, out = {};
    Object.keys(T_DEFAULT).forEach(function (k) { out[k] = t[k] != null ? t[k] : T_DEFAULT[k]; });
    return out;
  }
  function fill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? vars[k] : ''; });
  }

  function postKey(owner, idx) { return owner.username + '/' + idx; }
  // 玩家自己典藏的貼文（從個人頁拿掉、移到 設定 → 典藏）
  function isArchived(owner, idx) { return !!(store.archived || {})[postKey(owner, idx)]; }
  function shownPosts(g) {
    return (g.posts || []).map(function (_, i) { return i; }).filter(function (i) { return !isArchived(g, i) && unlocked(g.posts[i]); });
  }
  function actKey(k) { return currentAccount().username + '|' + k; }
  function postHref(owner, idx) {
    return owner === currentAccount() ? '#/ig/post/' + idx : '#/ig/u/' + encodeURIComponent(owner.username) + '/post/' + idx;
  }
  // k = "帳號/貼文編號" 或 "帳號/圖片檔名"（例如 "252525252_/2_post_20240822.jpg"）
  function refFromKey(k) {
    var cut = k.indexOf('/'), owner = profileByName(k.slice(0, cut)), rest = k.slice(cut + 1), idx = +rest;
    if (owner && !/^\d+$/.test(rest)) {
      idx = (owner.posts || []).map(function (p) { return postObj(p).images[0] || ''; })
        .findIndex(function (src) { return src.split('/').pop() === rest; });
    }
    return owner && idx >= 0 && (owner.posts || [])[idx] != null ? { owner: owner, idx: idx } : null;
  }
  // data.js 裡預先儲存的貼文（換成 "帳號/編號"）
  // 影片的封面圖（GitHub 自動產生的 xxx_poster.jpg；沒有就空白）
  // IG 貼文的照片或影片：grid = 格子縮圖（影片右上角有播放符號）；car = 貼文裡（自動靜音循環播放，點一下開關聲音）
  function isVid(src) { return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(String(src || '')); }
  // 格子用的小圖：SORT 的照片 images/sort/xxx.jpg 另外有 xxx_s.jpg（短邊 360px）；找不到就換回原圖
  function thumbOf(p) { p = String(p || ''); return /(^|\/)images\/sort\/[^?#]+\.(jpe?g|png|webp)$/i.test(p) && !/_s\.jpg$/i.test(p) ? p.replace(/\.\w+$/, '') + '_s.jpg' : ''; }
  function smallImg(src) {
    var th = thumbOf(src);
    return '<img src="' + esc(th || src) + '"' + (th ? ' data-full="' + esc(src) + '" onerror="this.onerror=null;this.src=this.getAttribute(\'data-full\')"' : '') + ' alt="" loading="lazy" decoding="async">';
  }
  function igMedia(src, where) {
    if (!isVid(src)) return where === 'grid' ? smallImg(src) : '<img src="' + esc(src) + '" alt="">';
    var pos = posterOf(src);
    if (where === 'grid' && pos) return smallImg(pos);   // 有封面：格子只放封面的小圖（比較快）
    return where === 'grid' ? '<video src="' + esc(src) + '#t=0.1" muted playsinline preload="metadata"></video>'
      : '<video src="' + esc(src) + '"' + (pos ? ' poster="' + esc(pos) + '"' : '') + ' muted loop autoplay playsinline preload="metadata" data-igvid></video>';
  }
  function gridBadge(po) {
    return isVid(po.images[0]) ? '<span class="ig-multi">' + ICON.reel + '</span>' : po.images.length > 1 ? '<span class="ig-multi">' + ICON.multi + '</span>' : '';
  }
  function posterOf(src) {
    var p = String(src || '').replace(/\.\w+$/, '') + '_poster.jpg';
    return (window.SITE_MEDIA || []).indexOf(p) >= 0 ? p : '';
  }
  function presetSaved(acc) {
    return (acc.saved || []).map(refFromKey).filter(Boolean).map(function (r) { return postKey(r.owner, r.idx); });
  }
  // 這則貼文目前有沒有被儲存：玩家按過就照玩家的；沒按過就看 data.js 有沒有預先儲存
  function isSaved(key) {
    var k = actKey(key);
    if (k in store.saves) return !!store.saves[k];
    return presetSaved(currentAccount()).indexOf(key) >= 0;
  }
  function gridHTML(refs, emptyText) {
    if (!refs.length) return emptyText ? '<div class="ig-empty">' + esc(emptyText) + '</div>' : '';
    return '<div class="ig-grid">' + refs.map(function (r) {
      var po = postObj(r.owner.posts[r.idx]);
      return '<a href="' + postHref(r.owner, r.idx) + '">' + igMedia(po.images[0], 'grid') + gridBadge(po) + '</a>';
    }).join('') + '</div>';
  }
  // 轉發：data.js 的 reposts（"帳號/貼文編號"）＋玩家按的轉發（新的在前）
  function repostsOf(g) {
    var mine = Object.keys(store.reposts).filter(function (k) {
      return store.reposts[k] && k.indexOf(g.username + '|') === 0;
    }).sort(function (x, y) { return store.reposts[y] - store.reposts[x]; }).map(function (k) { return k.slice(g.username.length + 1); });
    var seen = {};
    return mine.concat(g.reposts || []).filter(function (k) { return !seen[k] && (seen[k] = 1); }).map(refFromKey).filter(Boolean);
  }
  // 被標註：任何帳號的貼文裡 tagged 有這個帳號
  function taggedOf(g) {
    var out = [];
    allProfiles().forEach(function (o) {
      (o.posts || []).forEach(function (p, i) {
        if (unlocked(p) && postObj(p).tagged.indexOf(g.username) >= 0) out.push({ owner: o, idx: i });
      });
    });
    return out;
  }
  // 已儲存：玩家按的收藏（新的在前）＋ data.js 的 saved
  function savedOf() {
    var acc = currentAccount(), me = acc.username + '|', seen = {};
    var mine = Object.keys(store.saves).filter(function (k) { return store.saves[k] && k.indexOf(me) === 0; })
      .sort(function (x, y) { return store.saves[y] - store.saves[x]; })
      .map(function (k) { return k.slice(me.length); });
    var preset = presetSaved(acc).filter(function (k) { return !((me + k) in store.saves); });
    return mine.concat(preset).filter(function (k) { return !seen[k] && (seen[k] = 1); })
      .map(refFromKey).filter(Boolean);
  }

  function backBtn(href) {
    return '<a class="ig-round-back" href="' + (href || '#/ig') + '" data-back>' + ICON.back + '</a>';
  }
  // 返回上一頁（從轉發、已儲存點進貼文時回到原本的地方）
  function historyBackBtn(fallback) {
    return '<a class="ig-round-back" href="' + fallback + '" data-back>' + ICON.back + '</a>';
  }

  // 設定和動態（右上角三條線）；「已儲存」會進入已儲存的貼文
  function renderIGSettings() {
    var st = D.instagram.settings || { sections: [] };
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn() + '<div class="ig-pagehead-t"><b>' + esc(st.title) + '</b></div></div>' +
      st.sections.map(function (sec) {
        return '<section class="ig-set-sec">' +
          '<div class="ig-set-title">' + esc(sec.title) + '</div>' +
          (sec.items || []).filter(function (it) { return CLOSE_FRIENDS || it.icon !== 'star'; }).map(function (it) {
            var inner =
              '<span class="ig-set-ico">' + (ICON[it.icon] || '') + '</span>' +
              '<span class="ig-set-label">' + esc(it.label) + '</span>' +
              (it.icon === 'star'
                ? '<span class="ig-set-val">' + (currentAccount().closeFriendsList || []).length + '</span>'
                : it.icon === 'lock'
                ? '<span class="ig-set-val">' + esc(isPrivate(currentAccount()) ? T().privateOn : T().privateOff) + '</span>'
                : it.value != null ? '<span class="ig-set-val">' + esc(it.value) + '</span>' : '') +
              '<span class="ig-set-arrow">' + ICON.right + '</span>';
            var links = { saved: '#/ig/saved', archive: '#/ig/archive', star: '#/ig/closefriends', lock: '#/ig/privacy' };
            return links[it.icon]
              ? '<a class="ig-set-row" href="' + links[it.icon] + '">' + inner + '</a>'
              : it.link ? '<a class="ig-set-row" href="' + esc(it.link) + '">' + inner + '</a>'   // 自己設的連結（跨 App 連結）
              : '<div class="ig-set-row ig-set-static">' + inner.replace(/<span class="ig-set-arrow">[\s\S]*?<\/span>$/, '') + '</div>';   // 沒有連到哪裡：只是一行字（沒有箭頭、不會假裝可以點）
          }).join('') +
        '</section>';
      }).join('');
  }

  // 設定 → 帳號隱私設定：不公開帳號開關
  function renderIGPrivacy() {
    var t = T(), me = currentAccount(), on = isPrivate(me);
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn('#/ig/settings') + '<div class="ig-pagehead-t"><b>' + esc(t.privacyTitle) + '</b></div></div>' +
      '<button class="ig-privacy-card" type="button" data-privacy>' +
        '<span>' + esc(t.privacyLabel) + '</span>' +
        '<span class="ig-switch' + (on ? ' on' : '') + '"><i></i></span>' +
      '</button>' +
      '<p class="ig-privacy-note">' + esc(on ? t.privacyNoteOn : t.privacyNoteOff) + '</p>';
  }

  // 典藏：限時動態（過期）／貼文（下架）兩個分頁
  var archiveTab = 'stories';
  function renderIGArchive() {
    var t = T(), me = currentAccount(), ar = me.archive || {}, st = archivedStories(me);
    // 玩家典藏的貼文排前面，再來是 data.js 寫好的典藏貼文
    var ps = (me.posts || []).map(function (p, i) { return { p: p, href: '#/ig/post/' + i, i: i }; })
      .filter(function (x) { return isArchived(me, x.i); })
      .concat((ar.posts || []).map(function (p, i) { return { p: p, href: '#/ig/archive/post/' + i }; }));
    var body = archiveTab === 'stories'
      ? (st.length ? '<div class="ig-grid ig-arch-grid">' + st.map(function (it, i) {
          var isVideo = /\.(mp4|mov|webm)$/i.test(it.image || '');
          return '<a href="#/ig/story/archive-' + i + '">' +
            (isVideo ? (posterOf(it.image) ? smallImg(posterOf(it.image)) : '<video src="' + esc(it.image) + '" muted playsinline preload="metadata"></video>') : smallImg(it.image)) +
            (it.time ? '<span class="ig-arch-date">' + esc(it.time) + '</span>' : '') + '</a>';
        }).join('') + '</div>' : '<div class="ig-empty">' + esc(t.noArchive) + '</div>')
      : (ps.length ? '<div class="ig-grid">' + ps.map(function (x) {
          var po = postObj(x.p);
          return '<a href="' + x.href + '">' + igMedia(po.images[0], 'grid') + gridBadge(po) + '</a>';
        }).join('') + '</div>' : '<div class="ig-empty">' + esc(t.noArchive) + '</div>');
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn('#/ig/settings') + '<div class="ig-pagehead-t"><b>' + esc(t.archiveTitle) + '</b></div></div>' +
      '<div class="ig-ftabs">' +
        '<a href="#/ig/archive" data-atab="stories"' + (archiveTab === 'stories' ? ' class="on"' : '') + '>' + esc(t.archiveStories) + '</a>' +
        '<a href="#/ig/archive" data-atab="posts"' + (archiveTab === 'posts' ? ' class="on"' : '') + '>' + esc(t.archivePosts) + '</a>' +
      '</div>' + body;
  }

  // 摯友名單（設定 → 摯友）
  function renderIGCloseFriends() {
    var t = T(), me = currentAccount();
    var list = byUsername((me.closeFriendsList || []).map(function (u) {
      var f = fillerInfo(u) || {};
      return profileByName(u) || { username: u, name: f.name || '', avatar: f.avatar || DEFAULT_AVATAR, filler: true };
    }));
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn('#/ig/settings') + '<div class="ig-pagehead-t"><b>' + esc(t.closeFriendsTitle) + '</b></div></div>' +
      (list.length ? list.map(function (a) {
        return personRow(a, '<span class="ig-cf-star">' + ICON.starFill + '</span>');
      }).join('') : '<div class="ig-empty">' + esc(t.noCloseFriends) + '</div>');
  }

  // 名單裡的一列：真的帳號可以點進去；路人（filler）點不進去
  var DEFAULT_AVATAR = 'images/default_avatar.png';
  // 路人的資料：從所有帳號的粉絲／追蹤名單裡找同一個 username 的 { name, avatar }
  function fillerInfo(username) {
    var hit = null;
    allProfiles().forEach(function (a) {
      (a.followersList || []).concat(a.followingList || []).forEach(function (x) {
        if (!hit && x && typeof x === 'object' && x.username === username) hit = x;
      });
    });
    return hit;
  }
  function personRow(a, right) {
    var me = currentAccount();
    var inner = '<img src="' + esc(a.avatar || DEFAULT_AVATAR) + '" alt="">' +
      '<span><b>' + esc(a.username) + '</b>' + (a.name ? '<small>' + esc(a.name) + '</small>' : '') + '</span>';
    var main = a.filler
      ? '<div class="ig-frow-main">' + inner + '</div>'
      : '<a class="ig-frow-main" href="' + (a === me ? '#/ig' : '#/ig/u/' + encodeURIComponent(a.username)) + '">' + inner + '</a>';
    return '<div class="ig-frow">' + main + right + '</div>';
  }

  function renderIGSaved() {
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn('#/ig/settings') + '<div class="ig-pagehead-t"><b>' + esc(T().savedTitle) + '</b></div></div>' +
      gridHTML(savedOf(), T().noSaved);
  }

  /* ---- 貼文頁 ---- */
  var curPost = null;   // { owner, idx, p, key }

  function allComments(cp) {
    var added = store.comments[cp.key] || [];
    return cp.p.comments.concat(added.map(function (c) {
      return { user: c.user, text: c.text, time: T().justNow, mine: true, likedBy: c.likedBy, replies: (c.replies || []).map(function (r) { return { user: r.user, text: r.text, time: T().justNow }; }) };
    }));
  }
  // 玩家留言（加在這則貼文的留言最後面）→ 看 data.js 的 reactions：成員回覆這則留言／按讚
  function addMyComment(text) {
    var key = curPost.key, L = (store.comments[key] = store.comments[key] || []);
    L.push({ user: currentAccount().username, text: text });
    saveStore(); actFlag('comment');
    if (window.REACT && currentAccount() === startAccount()) window.REACT.fire('igComment', { text: text, owner: curPost.owner.username, ref: { key: key, i: L.length - 1, href: location.hash, thumb: (curPost.p.images || [])[0] || '' } });
  }
  if (window.REACT) {
    // 成員回覆玩家的留言
    window.REACT.on('igComment', function (j) {
      var c = (store.comments[j.ref.key] || [])[j.ref.i]; if (!c) return;
      if (j.text) (c.replies = c.replies || []).push({ user: j.by, text: j.text });
      if (j.like) c.likedBy = j.by;
      saveStore();
      if (j.text) openReplies[j.ref.key + '#' + (curPost && curPost.key === j.ref.key ? curPost.p.comments.length + j.ref.i : '')] = true;
      igNotify({ kind: j.text ? 'rep' : 'clike', by: j.by, text: j.text, href: j.ref.href, thumb: j.ref.thumb });
      if (curPost && curPost.key === j.ref.key) { refreshCmts(); }
    });
    // 成員在玩家自己的貼文留言／按讚
    window.REACT.on('igPost', function (j) {
      var m = mine(), x = m.posts.filter(function (y) { return y.id === j.ref.id; })[0]; if (!x) return;
      if (j.text) (x.comments = x.comments || []).push({ user: j.by, text: j.text });
      if (j.like) {
        if (x.likes == null) { x.preLikers = (x.preLikers || []).filter(function (u) { return u !== j.by; }).concat([j.by]); }
        else if ((x.likers || []).indexOf(j.by) < 0) { x.likers = [j.by].concat(x.likers || []); x.likes = (x.likes || 0) + 1; }
      }
      saveMine(m);
      if (j.text) igNotify({ kind: 'cmt', by: j.by, text: j.text, ref: x.id });
      else if (x.likes != null) igNotify({ kind: 'plike', by: j.by, ref: x.id });
      applyMine();
      if (location.hash.indexOf('#/ig') === 0) doRoute();
    });
  }
  // IG 通知：成員回覆留言（rep）、按讚留言（clike）、在玩家貼文留言（cmt）、按讚玩家貼文（plike）
  function igNotify(n) {
    var m = mine(), t = nowDH();
    n.id = 'n' + Date.now() + Math.random().toString(36).slice(2, 6); n.likers = [n.by]; n.n = 1; n.day = t.day; n.hm = t.hm; n.seen = false;
    m.notifs.push(n); saveMine(m);
  }
  function avatarOf(user, fallback) {
    var a = profileByName(user);
    return a ? a.avatar : (fallback || '');
  }

  // 這則貼文目前帳號有沒有按讚：玩家按過就照玩家的；沒按過就看 likedBy 是不是目前帳號
  function postLiked(cp) {
    var k = actKey(cp.key);
    if (k in store.likes) return !!store.likes[k];
    return !cp.archived && !!(cp.p.likedBy && cp.p.likedBy.name === currentAccount().username);
  }
  function postActionsHTML() {
    var cp = curPost, L = D.instagram, t = T();
    var liked = postLiked(cp), saved = isSaved(cp.key), reposted = !!store.reposts[actKey(cp.key)];
    return '<div class="ig-actions">' +
        '<button data-act="like" class="' + (liked ? 'on-like' : '') + '">' + (liked ? ICON.heartFill : ICON.heart) + '</button>' +
        '<button data-act="comments">' + ICON.comment + '</button>' +


        '<button data-act="save" class="ig-act-save">' + (saved ? ICON.bookmarkFill : ICON.bookmark) + '</button>' +
      '</div>' +
      (cp.p.myLikes != null ? likesLine(cp.owner, cp.p, cp.key) : '') +
      (!cp.archived && cp.p.likedBy && cp.p.likedBy.name && (cp.p.likedBy.name !== currentAccount().username || liked) ?
        '<div class="ig-likedby"><img src="' + esc(cp.p.likedBy.avatar || avatarOf(cp.p.likedBy.name)) + '" alt=""><b>' + esc(cp.p.likedBy.name) + '</b>' + esc(L.likedBySuffix) + '</div>' : '') +
      (cp.p.caption ? '<div class="ig-caption"><b>' + esc(cp.owner.username) + '</b> ' + multiline(cp.p.caption) + '</div>' : '') +

      (cp.p.time ? '<div class="ig-time">' + esc(cp.p.time) + '</div>' : '');
  }
  function refreshPostActions() {
    var box = $('#ig-post-actions');
    if (box && curPost) box.innerHTML = postActionsHTML();
  }

  // src = 'archive' 時顯示典藏裡的貼文
  function renderIGPost(idx, g, base, src) {
    var L = D.instagram;
    g = g || currentAccount(); base = base || '#/ig';
    var raw = src === 'archive' ? ((g.archive || {}).posts || [])[idx] : (g.posts || [])[idx];
    if (raw == null) { replaceHash(base); return; }
    if (raw && raw.clue) if (window.STORY && window.STORY.clue) window.STORY.clue(raw.clue);   // 覺醒線索（clue）
    if (src !== 'archive') touch('igpost_' + (raw.id || String(postObj(raw).images[0] || g.username + '_' + idx).split('/').pop().replace(/\.\w+$/, '')));
    var p = postObj(raw), n = p.images.length;
    curPost = { owner: g, idx: idx, p: p, key: src === 'archive' ? g.username + '/archive' + idx : postKey(g, idx),
      archived: src === 'archive' || isArchived(g, idx) };   // 典藏的貼文不顯示「xxx 說讚」
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + historyBackBtn(base) +
        '<div class="ig-pagehead-t"><b>' + esc(L.postTitle) + '</b><small>' + esc(g.username) + '</small></div></div>' +
      '<div class="ig-post-user">' +
        '<a class="ig-post-user-link" href="' + (g === currentAccount() ? '#/ig' : '#/ig/u/' + encodeURIComponent(g.username)) + '">' +
          '<img src="' + esc(g.avatar) + '" alt=""><b>' + esc(g.username) + '</b></a>' +
        (g === currentAccount() && src !== 'archive' ? '<button class="ig-ico" data-post-menu>' + ICON.more + '</button>' : '') +
      '</div>' +
      '<div class="ig-car-wrap">' +
        '<div class="ig-car" id="ig-car">' + p.images.map(function (src) { return igMedia(src, 'car'); }).join('') + '</div>' +
        (n > 1 ? '<span class="ig-car-count" id="ig-car-count">1/' + n + '</span>' : '') +
        '<span class="ig-bigheart" id="ig-bigheart">' + ICON.heartFill + '</span>' +
      '</div>' +
      (n > 1 ? '<div class="ig-dots" id="ig-dots">' + p.images.map(function (_, i) {
        return '<i' + (i ? '' : ' class="on"') + '></i>';
      }).join('') + '</div>' : '<div class="ig-dots"></div>') +
      '<div id="ig-post-actions">' + postActionsHTML() + '</div>' +
      // 留言直接顯示在貼文下面（和留言面板同一份；最下面可以直接留言）
      '<div class="ig-cmt-inline" id="ig-cmt-inline">' + commentsListHTML() + '</div>' +
      '<form class="ig-cmt-form ig-cmt-form-inline" id="ig-cmt-form-inline" autocomplete="off">' +
        '<img src="' + esc(currentAccount().avatar) + '" alt="">' +
        '<input name="c" placeholder="' + esc(fill(T().commentPlaceholder, { user: g.username })) + '" autocomplete="off">' +
        '<button type="submit" disabled>' + esc(T().postButton) + '</button>' +
      '</form>';
    var fi = $('#ig-cmt-form-inline');
    fi.c.addEventListener('input', function () { fi.querySelector('button').disabled = !fi.c.value.trim(); });
    fi.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = fi.c.value.trim();
      if (!text || !curPost) return;
      addMyComment(text);
      fi.c.value = ''; fi.querySelector('button').disabled = true;
      refreshCmts(); refreshPostActions();
    });

    var car = $('#ig-car');
    // 和 IG 一樣：整篇貼文的框照第一張照片的比例（最高 3:4、最寬 1.91:1），其他張填滿同一個框
    var firstImg = car.firstElementChild, isV = firstImg && firstImg.tagName === 'VIDEO';
    function fitRatio() {
      var w = isV ? firstImg.videoWidth : firstImg.naturalWidth, h = isV ? firstImg.videoHeight : firstImg.naturalHeight;
      if (!w) return;
      var r = Math.min(1.91, Math.max(0.75, w / h));
      car.style.setProperty('--ar', r);
    }
    if (firstImg) { if (isV ? firstImg.readyState >= 1 : firstImg.complete) fitRatio(); else firstImg.addEventListener(isV ? 'loadedmetadata' : 'load', fitRatio); }
    if (n > 1) car.addEventListener('scroll', function () {
      var i = Math.round(car.scrollLeft / car.clientWidth);
      $('#ig-car-count').textContent = (i + 1) + '/' + n;
      document.querySelectorAll('#ig-dots i').forEach(function (d, k) { d.classList.toggle('on', k === i); });
    });
    // 圖片點兩下 → 按讚（只會按讚，不會取消）
    var lastTap = 0;
    car.addEventListener('click', function (e) {
      var now = Date.now(), v = e.target.closest && e.target.closest('[data-igvid]');
      if (v) { v.muted = !v.muted; if (v.paused) v.play().catch(function () {}); }   // 影片：點一下開關聲音
      if (now - lastTap < 320) {
        store.likes[actKey(curPost.key)] = 1; saveStore(); refreshPostActions(); actFlag('like');
        var h = $('#ig-bigheart'); h.classList.remove('pop'); void h.offsetWidth; h.classList.add('pop');
        lastTap = 0;
      } else lastTap = now;
    });
  }

  function slideUp() {
    var el = $('#ig-sheet');
    void el.offsetWidth;
    el.classList.add('show');
  }

  /* ---- 強制留言（覺醒線索，data.js 的 clues[線索].comment）----
   * { steps: [ { me: "玩家的留言" }, { user: "成員帳號", text: "成員回覆", wait: 毫秒 }, { scene: "劇情id" }, … ] }
   *   me = 玩家要留的話：留言框直接打好、不能改，按「發佈」才往下
   *   user = 成員回覆；scene = 中間播一段劇情（例如頭痛）
   *   舊寫法 { text, reply: { user, text } } 也可以
   * 全部做完之前留言框不能關、也不能離開這則貼文 */
  var forcedCmt = null;   // { hash, steps, i, done, waiting }
  // who = 'member'：成員的留言 {name} 用稱呼；不寫 = 你自己的留言，用名字
  function fillName(str, who) { return window.STORY && window.STORY.fill ? window.STORY.fill(str, who) : str; }
  function openForcedComment() {
    if (!forcedCmt || !curPost) return;
    openComments();
    var f = $('#ig-cmt-form');
    $('#ig-sheet').classList.add('forced');
    if (!forcedCmt.waiting) { f.style.display = 'none'; return; }
    f.style.display = '';
    f.c.value = fillName(forcedCmt.steps[forcedCmt.i].me); f.c.readOnly = true;
    f.querySelector('button').disabled = false;
  }
  function forceComment(def, done) {
    if (!curPost || location.hash.indexOf('#/ig') !== 0) { done(); return; }
    var steps = def.steps || [{ me: def.text }].concat(def.reply ? [{ user: def.reply.user, text: def.reply.text, wait: def.reply.wait }] : []);
    forcedCmt = { hash: location.hash, steps: steps, i: 0, done: done, waiting: false };
    openForcedComment();
    forcedRun();
  }
  function forcedRun() {
    var fc = forcedCmt;
    if (!fc) return;
    var st = fc.steps[fc.i];
    if (!st) {   // 全部做完：放開
      setTimeout(function () {
        forcedCmt = null;
        var sh = $('#ig-sheet'); if (sh) sh.classList.remove('forced');
        var f = $('#ig-cmt-form'); if (f) { f.style.display = ''; f.c.readOnly = false; f.c.value = ''; }
        fc.done();
      }, 1800);
      return;
    }
    if (st.me != null) { fc.waiting = true; openForcedComment(); return; }   // 等玩家按「發佈」
    if (st.scene && window.STORY) {
      setTimeout(function () {
        window.STORY.play(st.scene, function () { fc.i++; openForcedComment(); forcedRun(); }, null, 'phone-dim');
      }, st.wait != null ? st.wait : 600);
      return;
    }
    setTimeout(function () {
      if (forcedCmt !== fc) return;
      var key = curPost.key;
      (store.comments[key] = store.comments[key] || []).push({ user: st.user, text: fillName(st.text, 'member') });
      saveStore();
      var list = $('#ig-cmt-list'); if (list) { list.innerHTML = commentsListHTML(); list.scrollTop = list.scrollHeight; }
      var il = $('#ig-cmt-inline'); if (il) il.innerHTML = commentsListHTML();
      fc.i++; forcedRun();
    }, st.wait != null ? st.wait : 2200);
  }
  // 玩家按了「發佈」
  function forcedPosted() {
    var fc = forcedCmt;
    fc.waiting = false; fc.i++;
    $('#ig-cmt-form').style.display = 'none';
    setTimeout(forcedRun, 300);
  }
  // 強制留言中：離開這則貼文 → 拉回來
  window.addEventListener('hashchange', function () {
    if (forcedCmt && location.hash !== forcedCmt.hash) { location.hash = forcedCmt.hash; setTimeout(openForcedComment, 400); }
  });

  /* ---- 留言 ---- */
  // 兩個地方都有留言列表：貼文頁下面（#ig-cmt-inline）、留言面板（#ig-cmt-list）→ 一起更新
  function refreshCmts() {
    ['#ig-cmt-list', '#ig-cmt-inline'].forEach(function (sel) {
      var el = $(sel); if (!el) return;
      var top0 = el.scrollTop; el.innerHTML = commentsListHTML(); el.scrollTop = top0;
    });
  }
  // 留言下面的回覆（replies）：和 IG 一樣先收起來，點「查看另外 N 則回覆」才展開
  var openReplies = {};
  function commentsListHTML() {
    var list = allComments(curPost), t = T();
    if (!list.length) return '<div class="ig-empty">' + esc(t.noComments) + '</div>';
    return list.map(function (c, i) {
      var reps = c.replies || [], rk = curPost.key + '#' + i, open = !!openReplies[rk];
      return oneComment(c, String(i), '') + (reps.length ? '<div class="ig-cmt-more"><button data-more="' + esc(rk) + '"><i></i>' +
          esc((open ? t.hideReplies : t.viewReplies).replace('{n}', reps.length)) + '</button></div>' : '') +
        (open ? reps.map(function (r, k) { return oneComment(r, i + 'r' + k, ' ig-cmt-sub'); }).join('') : '');
    }).join('');
  }
  function oneComment(c, i, cls) {
    var t = T();
    {
      var ck = actKey(curPost.key + '#' + i), liked = !!store.commentLikes[ck];
      var href = profileByName(c.user) ? (profileByName(c.user) === currentAccount() ? '#/ig' : '#/ig/u/' + encodeURIComponent(c.user)) : null;
      var av = '<img src="' + esc(avatarOf(c.user, c.avatar)) + '" alt="">';
      return '<div class="ig-cmt' + cls + '">' +
        (href ? '<a href="' + href + '">' + av + '</a>' : av) +
        '<div class="ig-cmt-body">' +
          '<div class="ig-cmt-head"><b>' + esc(c.user) + '</b><span>' + esc(c.time || '') + '</span>' + (c.likedBy ? '<span class="ig-cmt-byliked">♥ ' + esc(c.likedBy) + '</span>' : '') + '</div>' +
          '<div class="ig-cmt-text">' + multiline(c.text) + '</div>' +
          '<button class="ig-cmt-reply" data-reply="' + esc(c.user) + '">' + esc(t.reply) + '</button>' +
        '</div>' +
        '<button class="ig-cmt-like' + (liked ? ' on-like' : '') + '" data-clike="' + i + '">' + (liked ? ICON.heartFill : ICON.heart) + '</button>' +
      '</div>';
    }
  }
  function openComments() {
    var t = T(), me = currentAccount();
    $('#ig-overlay').innerHTML =
      '<div class="ig-sheet-wrap" id="ig-sheet">' +
        '<div class="ig-sheet-bg" data-close-sheet></div>' +
        '<div class="ig-sheet ig-sheet-tall">' +
          '<div class="ig-sheet-handle" data-close-sheet></div>' +
          '<div class="ig-sheet-title">' + esc(t.commentsTitle) + '</div>' +
          '<div class="ig-cmt-list" id="ig-cmt-list">' + commentsListHTML() + '</div>' +
          '<form class="ig-cmt-form" id="ig-cmt-form" autocomplete="off">' +
            '<img src="' + esc(me.avatar) + '" alt="">' +
            '<input name="c" placeholder="' + esc(fill(t.commentPlaceholder, { user: curPost.owner.username })) + '" autocomplete="off">' +
            '<button type="submit" disabled>' + esc(t.postButton) + '</button>' +
          '</form>' +
        '</div>' +
      '</div>';
    slideUp();
    var f = $('#ig-cmt-form');
    f.c.addEventListener('input', function () { f.querySelector('button').disabled = !f.c.value.trim(); });
  }

  // 限時動態 / 精選動態（which = "me" 或精選的編號）
  var storyTimer = null;
  var storyMuted = true;   // 限時動態影片預設靜音（和 IG 一樣），按聲音鍵開啟
  function stopStory() {
    clearTimeout(storyTimer);
    $('#phone').classList.remove('dark-status');
  }
  function renderIGStory(which, g, base) {
    var L = D.instagram, items;
    g = g || currentAccount(); base = base || '#/ig';
    var startAt = 0, fromArchive = /^archive-/.test(String(which));
    if (which === 'me') items = visibleStory(g);
    else if (fromArchive) {
      // 典藏的限時動態：從點的那一則開始播
      items = archivedStories(g);
      startAt = Math.min(items.length - 1, +String(which).slice(8) || 0);
      base = '#/ig/archive';
    } else {
      var h = (g.highlights || [])[which];
      items = h ? visibleHighlight(g, h) : [];
    }
    // 精選動態上方顯示精選的封面和名稱；限時動態／典藏顯示帳號
    var headImg = h ? h.image : g.avatar, headName = h ? h.label : g.username;
    if (!items.length) { replaceHash(base); return; }
    if (which === 'me') { store.seen[g.username] = 1; saveStore(); }
    if (fromArchive) renderIGArchive(); else renderIG(g, base);   // 背後保留原本的頁面，關掉時直接回到這裡
    $('#phone').classList.add('dark-status');
    var i = 0;
    $('#ig-overlay').innerHTML =
      '<div class="ig-story">' +
        '<div class="ig-story-bars">' + items.map(function () { return '<i><b></b></i>'; }).join('') + '</div>' +
        '<div class="ig-story-head">' +
          '<img src="' + esc(headImg) + '" alt="">' +
          '<b>' + esc(headName) + '</b>' +
          '<span class="ig-story-time"></span>' +
          // 摯友標籤：綠色膠囊＋白色星星＋小箭頭（只是標示，不能點）
          '<span class="ig-story-cf" id="ig-story-cf">' + ICON.starFill + ICON.chevron + '</span>' +
          '<button class="ig-ico ig-story-sound" id="ig-story-sound" type="button" aria-label="sound"></button>' +
          (g === currentAccount() ? '<button class="ig-ico" type="button" data-story-menu>' + ICON.more + '</button>' : '') +
          '<button class="ig-ico" type="button" data-story-close>' + ICON.close + '</button>' +
        '</div>' +
        '<div class="ig-story-img" id="ig-story-media"></div>' +
        '<div class="ig-story-tap"><span data-prev></span><span data-next></span></div>' +
        // 帳號主人自己在限動下方的留言（data.js 限動加 note: "文字"）
        '<div class="ig-story-note" id="ig-story-note"><img src="' + esc(g.avatar) + '" alt=""><span></span></div>' +
        '<form class="ig-story-foot" id="ig-story-form" autocomplete="off">' +
          // 下面只有愛心（不能傳訊息）
          '<button type="button" class="ig-ico" id="ig-story-like">' + ICON.heart + '</button>' +
        '</form>' +
      '</div>';

    // 關閉：如果是從原本那頁點進來的，就回上一頁（不會留下一筆「上一頁 = 限時動態」）
    function closeStory() {
      clearTimeout(storyTimer);
      if (prevHash() === base) history.back(); else replaceHash(base);
    }
    $('[data-story-close]').onclick = closeStory;
    var bars = document.querySelectorAll('.ig-story-bars i');
    var startedAt = 0, remaining = 5000;
    function likeKey() { return actKey(g.username + '/story/' + which + '/' + i); }
    // data.js 限動的 likedBy: ["帳號"] = 預設已按讚的人（玩家按過就照玩家的）
    function likedNow() {
      var k = likeKey();
      return k in store.storyLikes ? !!store.storyLikes[k] : (items[i].likedBy || []).indexOf(currentAccount().username) >= 0;
    }
    function paintLike() {
      var on = likedNow(), btn = $('#ig-story-like');
      btn.innerHTML = on ? ICON.heartFill : ICON.heart;
      btn.classList.toggle('on-like', on);
    }
    function video() { return document.querySelector('#ig-story-media video'); }
    // 限動左下角的留言：note / noteBy（一則），或 notes: [{ text, by }]（好幾則：泡泡輪流顯示，點開看全部）
    // by = 留言的人（不寫就是帳號主人自己）
    var noteTimer = null;
    function notesOf(it) {
      return it.notes || (it.note ? [{ text: it.note, by: it.noteBy }] : []);
    }
    function noteAvatar(by) {
      return by ? avatarOf(by, (fillerInfo(by) || {}).avatar || DEFAULT_AVATAR) : g.avatar;
    }
    function paintNotes() {
      clearInterval(noteTimer);
      var list = notesOf(items[i]), note = $('#ig-story-note'), k = 0;
      note.style.display = list.length ? '' : 'none';
      note.classList.toggle('multi', list.length > 1);
      function put() {
        var n = list[k], span = note.querySelector('span');
        note.querySelector('img').src = noteAvatar(n.by);
        span.textContent = n.text;
        span.classList.remove('in'); void span.offsetWidth; span.classList.add('in');
      }
      if (!list.length) return;
      put();
      if (list.length > 1) noteTimer = setInterval(function () {
        if (!document.body.contains(note)) { clearInterval(noteTimer); return; }
        k = (k + 1) % list.length; put();
      }, 1600);   // 幾毫秒換下一則留言
    }
    function openNotes() {
      var list = notesOf(items[i]);
      pause();
      var wrap = document.createElement('div');
      wrap.className = 'ig-sheet-wrap ig-cmt-wrap';
      wrap.innerHTML = '<div class="ig-sheet-bg" data-story-sheet-close></div>' +
        '<div class="ig-sheet ig-cmt-sheet"><div class="ig-sheet-handle" data-story-sheet-close></div>' +
        '<div class="ig-cmt-head">' + esc(T().storyCommentsTitle) + ICON.chevron + '</div>' +
        list.map(function (n) {
          var who = n.by || g.username;
          return '<div class="ig-cmt-row"><img src="' + esc(noteAvatar(n.by)) + '" alt="">' +
            '<div><b>' + esc(who) + '</b>' + (who === g.username ? '<em> · ' + esc(T().storyCommentAuthor) + '</em>' : '') +
            '<p>' + esc(n.text) + '</p><small>' + esc(T().reply) + '</small></div></div>';
        }).join('') + '</div>';
      storyEl.appendChild(wrap); void wrap.offsetWidth; wrap.classList.add('show');
    }
    // 聲音按鈕：只有影片時出現；按一下開／關聲音（整段限時動態期間都記得）
    function paintSound(show) {
      var b = $('#ig-story-sound');
      b.style.display = show ? '' : 'none';
      b.innerHTML = storyMuted ? ICON.soundOff : ICON.soundOn;
    }
    $('#ig-story-sound').onclick = function () {
      storyMuted = !storyMuted;
      var v = video();
      if (v) { v.muted = storyMuted; v.play().catch(function () {}); }
      paintSound(!!v);
    };
    function pause() {
      clearTimeout(storyTimer);
      remaining = Math.max(300, remaining - (Date.now() - startedAt));
      bars[i].firstChild.style.animationPlayState = 'paused';
      if (video()) video().pause();
    }
    function resume() {
      if (!document.body.contains(form)) return;   // 已經離開限時動態
      startedAt = Date.now();
      bars[i].firstChild.style.animationPlayState = 'running';
      if (video()) video().play().catch(function () {});
      clearTimeout(storyTimer);
      storyTimer = setTimeout(function () { show(i + 1); }, remaining);
    }
    function show(k) {
      if (k < 0) k = 0;
      if (k >= items.length) { closeStory(); return; }
      i = k;
      if (items[i] && items[i].clue) if (window.STORY && window.STORY.clue) window.STORY.clue(items[i].clue);   // 覺醒線索（clue）
      // 影片（.mp4 / .mov / .webm）播完才換下一則；圖片 5 秒
      var src = items[i].image || '', isVideo = /\.(mp4|mov|webm)$/i.test(src);
      $('#ig-story-media').innerHTML = isVideo
        ? '<video src="' + esc(src) + '" poster="' + esc(posterOf(src)) + '"' + (storyMuted ? ' muted' : '') + ' playsinline autoplay preload="auto"></video>'
        : '<img src="' + esc(src) + '" alt=""' + (items[i].pos ? ' style="object-position:' + esc(items[i].pos) + '"' : '') + '>';
      paintSound(isVideo);
      $('.ig-story-time').textContent = which === 'me' ? storyTime(items[i]) : (items[i].time || '');
      $('#ig-story-cf').style.display = CLOSE_FRIENDS && items[i].closeFriends ? '' : 'none';
      paintNotes();
      // 典藏頁：只有玩家自己典藏的才有「⋯」（可以放回個人檔案）
      var menu = document.querySelector('[data-story-menu]');
      if (menu && fromArchive) menu.style.visibility = items[i].mine ? '' : 'hidden';
      bars.forEach(function (b, j) {
        b.className = j < i ? 'done' : '';
        b.firstChild.style.animation = 'none';
      });
      void bars[i].offsetWidth;                 // 重新開始進度條動畫
      bars[i].firstChild.style.animation = '';
      bars[i].className = 'run';
      var dur = 5000;
      remaining = dur; startedAt = Date.now();
      bars[i].firstChild.style.animationDuration = '';
      clearTimeout(storyTimer);
      storyTimer = setTimeout(function () { show(i + 1); }, dur);
      if (isVideo) {
        var v = video(), shown = i;
        clearTimeout(storyTimer);                // 等影片長度出來再計時
        bars[i].firstChild.style.animationPlayState = 'paused';
        v.addEventListener('loadedmetadata', function () {
          if (shown !== i) return;
          dur = (isFinite(v.duration) && v.duration > 0 ? v.duration : 15) * 1000;
          remaining = dur; startedAt = Date.now();
          bars[i].firstChild.style.animationDuration = dur + 'ms';
          bars[i].firstChild.style.animationPlayState = 'running';
          storyTimer = setTimeout(function () { show(i + 1); }, dur);
        });
        // 影片播完就換下一則（不循環；載入慢、中途卡住時也不會提早切掉）
        v.addEventListener('ended', function () { if (shown === i) { clearTimeout(storyTimer); show(i + 1); } });
        v.addEventListener('waiting', function () { if (shown === i) { clearTimeout(storyTimer); remaining = Math.max(300, remaining - (Date.now() - startedAt)); bars[i].firstChild.style.animationPlayState = 'paused'; } });
        v.addEventListener('playing', function () { if (shown === i && isFinite(v.duration) && v.duration > 0) { clearTimeout(storyTimer); remaining = Math.max(300, (v.duration - v.currentTime) * 1000 + 400); startedAt = Date.now(); bars[i].firstChild.style.animationPlayState = 'running'; storyTimer = setTimeout(function () { show(i + 1); }, remaining); } });
        // 播不出來（格式不支援）就當作圖片，5 秒後換下一則
        v.addEventListener('error', function () {
          if (shown !== i) return;
          remaining = 5000; startedAt = Date.now();
          bars[i].firstChild.style.animationPlayState = 'running';
          storyTimer = setTimeout(function () { show(i + 1); }, 5000);
        });
        v.play().catch(function () {
          // 瀏覽器不允許有聲自動播放時，改成靜音播放
          if (!v.muted) { v.muted = true; storyMuted = true; paintSound(true); v.play().catch(function () {}); }
        });
      }
      paintLike();
    }
    // 輸入訊息時暫停；送出後顯示「訊息已傳送」
    $('#ig-story-form').addEventListener('submit', function (e) { e.preventDefault(); });
    $('#ig-story-like').onclick = function () {
      var k = likeKey();
      store.storyLikes[k] = likedNow() ? 0 : 1;
      saveStore(); paintLike();
    };
    // 往下滑關閉；只是點一下才換上一則／下一則
    var storyEl = $('.ig-story'), dragY = null, dragDy = 0, dragged = false;
    storyEl.addEventListener('pointerdown', function (e) {
      if (e.target.closest('form, .ig-story-head, .ig-sheet-wrap, .ig-story-note.multi')) return;
      dragY = e.clientY; dragDy = 0; dragged = false;
    });
    storyEl.addEventListener('pointermove', function (e) {
      if (dragY === null) return;
      dragDy = Math.max(0, e.clientY - dragY);
      if (dragDy > 8 && !dragged) { dragged = true; pause(); storyEl.style.transition = 'none'; }
      if (dragged) {
        storyEl.style.transform = 'translateY(' + dragDy + 'px) scale(' + Math.max(.85, 1 - dragDy / 2000) + ')';
        storyEl.style.borderRadius = Math.min(24, dragDy / 4) + 'px';
      }
    });
    function dragEnd() {
      if (dragY === null) return;
      dragY = null;
      if (!dragged) return;
      storyEl.style.transition = '';
      if (dragDy > 110) {
        storyEl.style.transform = 'translateY(100%)';
        setTimeout(closeStory, 180);
      } else {
        storyEl.style.transform = ''; storyEl.style.borderRadius = '';
        resume();
      }
    }
    storyEl.addEventListener('pointerup', dragEnd);
    storyEl.addEventListener('pointercancel', dragEnd);
    // 自己的限時動態右上角「⋯」→ 典藏／在個人檔案顯示（data.js 寫好的典藏沒有這個選項）
    storyEl.addEventListener('click', function (e) {
      if (e.target.closest('.ig-story-note.multi')) { openNotes(); return; }
      if (e.target.closest('[data-story-menu]')) {
        var it = items[i], canToggle = !fromArchive || it.mine;
        if (!canToggle) return;
        pause();
        var wrap = document.createElement('div');
        wrap.className = 'ig-sheet-wrap';
        wrap.innerHTML = '<div class="ig-sheet-bg" data-story-sheet-close></div>' +
          '<div class="ig-sheet"><div class="ig-sheet-handle" data-story-sheet-close></div>' +
          (it.myId ? '<button class="ig-sheet-act" type="button" data-story-hl>' + ICON.igStory + '<span>' + esc(MT.addHighlight) + '</span></button>' : '') +
          '<button class="ig-sheet-act" type="button" data-story-archive>' + ICON.archive +
            '<span>' + esc(fromArchive ? T().unarchiveStory : T().archiveStory) + '</span></button></div>';
        storyEl.appendChild(wrap); void wrap.offsetWidth; wrap.classList.add('show');
      } else if (e.target.closest('[data-story-sheet-close]')) {
        e.target.closest('.ig-sheet-wrap').remove(); resume();
      } else if (e.target.closest('[data-story-hl]')) {
        // 加到精選：選一個自己的精選，或新增一個（打名稱）
        var sh = e.target.closest('.ig-sheet'), m0 = mine(), sid = items[i].myId;
        sh.innerHTML = '<div class="ig-sheet-handle" data-story-sheet-close></div><div class="ig-hl-pick-t">' + esc(MT.addHighlight) + '</div>' +
          m0.highlights.map(function (h) { var on = h.stories.indexOf(sid) >= 0; return '<button class="ig-sheet-act" type="button" data-hl-to="' + esc(h.id) + '"' + (on ? ' disabled' : '') + '><span>' + esc(h.label || MT.highlightDefault) + (on ? ' ✓' : '') + '</span></button>'; }).join('') +
          '<form class="ig-hl-new" data-hl-new><input name="l" maxlength="15" placeholder="' + esc(MT.highlightName) + '" autocomplete="off"><button type="submit">' + esc(MT.highlightAdd) + '</button></form>';
        sh.querySelector('[data-hl-new]').onsubmit = function (ev) {
          ev.preventDefault();
          var m1 = mine(); m1.highlights.push({ id: 'h' + Date.now(), label: this.elements.l.value.trim() || MT.highlightDefault, stories: [sid] });
          saveMine(m1); applyMine(); toast(MT.addedHighlight); closeStory();
        };
      } else if (e.target.closest('[data-hl-to]')) {
        var m2 = mine(), hid = e.target.closest('[data-hl-to]').getAttribute('data-hl-to'), hh = m2.highlights.filter(function (h) { return h.id === hid; })[0];
        if (hh && hh.stories.indexOf(items[i].myId) < 0) hh.stories.push(items[i].myId);
        saveMine(m2); applyMine(); toast(MT.addedHighlight); closeStory();
      } else if (e.target.closest('[data-story-archive]')) {
        var k = storyKey(g, items[i]);
        if (fromArchive) { delete store.archivedStories[k]; toast(T().unarchivedToast); }
        else { store.archivedStories[k] = 1; toast(T().archivedStoryToast); }
        saveStore(); closeStory();
      }
    });
    $('.ig-story-tap').onclick = function (e) {
      if (dragged) return;
      if (e.target.hasAttribute('data-prev')) show(i - 1); else show(i + 1);
    };
    show(startAt);
  }

  // 粉絲／追蹤中名單（tab = "followers" 或 "following"）
  function renderIGFollows(tab, g, base) {
    var L = D.instagram;
    g = g || currentAccount(); base = base || '#/ig';
    var c = counts(g);
    // data.js 有 followersList / followingList 就照它顯示（帳號 id → 真的帳號；{ username, name } → 路人）
    var manual = tab === 'followers' ? g.followersList : g.followingList;
    var list = byUsername(manual
      ? manual.map(function (x) {
          if (typeof x === 'string') {
            var f = fillerInfo(x) || {};
            return profileByName(x) || { username: x, name: f.name, avatar: f.avatar, filler: true };
          }
          return { username: x.username, name: x.name, avatar: x.avatar, filler: true };
        })
      : (tab === 'followers' ? followersOf(g) : followingOf(g)));
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn(base) +
        '<div class="ig-pagehead-t"><b>' + esc(g.username) + '</b></div>' +

      '</div>' +
      '<div class="ig-ftabs">' +
        '<a data-tab href="' + base + '/follows/followers"' + (tab === 'followers' ? ' class="on"' : '') + '>' + esc(shortNum(c.followers)) + ' ' + esc(L.followersLabel) + '</a>' +
        '<a data-tab href="' + base + '/follows/following"' + (tab === 'following' ? ' class="on"' : '') + '>' + esc(shortNum(c.following)) + ' ' + esc(L.followingLabel) + '</a>' +
      '</div>' +
      list.map(function (a) {
        return personRow(a, '');
      }).join('');
  }

  // 編輯個人檔案：改名字和簡介（存在瀏覽器裡，重新開始會清掉）
  function applyEdits() {
    Object.keys(store.profileEdits || {}).forEach(function (u) {
      var a = profileByName(u), ed = store.profileEdits[u];
      if (!a) return;
      if (!a._orig) a._orig = { name: a.name, bio: a.bio };
      if (ed.name != null) a.name = ed.name;
      if (ed.bio) a.bio = ed.bio;
    });
  }
  function renderIGEdit() {
    // 玩家自己的帳號：還可以換大頭貼、改用戶名稱（id）
    var g = currentAccount(), t = T(), I = window.INTRO, mine = !!(I && I.myId && g.username === I.myId('ig')), pic = null;
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<form class="ig-edit" id="ig-edit" autocomplete="off">' +
        '<div class="ig-edit-head">' +
          '<a href="#/ig">' + esc(t.cancelLabel) + '</a>' +
          '<b>' + esc(t.editTitle) + '</b>' +
          '<button type="submit">' + esc(t.doneLabel) + '</button>' +
        '</div>' +
        '<label class="ig-edit-av"><img id="ig-edit-img" src="' + esc(g.avatar) + '" alt="">' +
          (mine ? '<span>' + esc(t.changePhoto) + '</span><input type="file" accept="image/*" id="ig-edit-file" hidden>' : '') + '</label>' +
        '<label class="ig-edit-row"><span>' + esc(t.nameLabel) + '</span><input name="nm" value="' + esc(g.name || '') + '" placeholder="' + esc(g.username) + '"></label>' +
        (mine ? '<label class="ig-edit-row"><span>' + esc(t.usernameLabel) + '</span><input name="uid" maxlength="30" autocapitalize="off" spellcheck="false" value="' + esc(g.username) + '"></label>' +
          '<div class="ig-edit-err" id="ig-edit-err" hidden></div>' : '') +
        '<label class="ig-edit-row"><span>' + esc(t.bioLabel) + '</span><textarea name="bio" rows="4">' + esc((g.bio || []).join('\n')) + '</textarea></label>' +
      '</form>';
    if (mine) $('#ig-edit-file').addEventListener('change', function (e) {
      var fl = e.target.files && e.target.files[0];
      if (fl) I.toAvatar(fl, function (url) { pic = url; $('#ig-edit-img').src = url; });
    });
    $('#ig-edit').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (mine) {
        var uid = f.uid.value.trim().replace(/^@/, '');
        if (uid !== g.username) {
          var bad = /^[A-Za-z0-9._]{1,30}$/.test(uid) ? '' : 'format';
          if (!bad && (findAccount(uid) || uid === D.instagram.username)) bad = 'taken';
          if (bad) { var er = $('#ig-edit-err'); er.textContent = bad === 'taken' ? t.idTaken : t.idFormat; er.hidden = false; return; }
        }
        if (pic) I.setAppAvatar('ig', pic);
      }
      store.profileEdits = store.profileEdits || {};
      store.profileEdits[g.username] = {
        name: f.nm.value.trim(),
        bio: f.bio.value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean)
      };
      saveStore(); applyEdits();
      if (mine && uid !== g.username) { I.setId('ig', uid); return; }   // 改了 id：重新整理後全部換成新的 id
      goBack('#/ig');
    });
  }

  // 分享個人檔案：複製目前網頁的連結
  function copyLink() {
    var url = location.href;
    function done() { toast(T().linkCopied); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove(); done();
    }
  }


  $('#app-ig').addEventListener('click', function (e) {
    var el;
    if (e.target.closest('[data-share-profile]')) { copyLink(); return; }
    if ((el = e.target.closest('[data-back]'))) {
      e.preventDefault();
      goBack(el.getAttribute('href'));
      return;
    }
    if ((el = e.target.closest('[data-atab]'))) {
      e.preventDefault();
      archiveTab = el.dataset.atab; renderIGArchive();
      return;
    }
    if ((el = e.target.closest('[data-ptab]'))) {
      var tab = el.dataset.ptab;
      document.querySelectorAll('.ig-tabs [data-ptab]').forEach(function (b) { b.classList.toggle('active', b === el); });
      document.querySelectorAll('#ig-scroll [data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== tab; });
      return;
    }
    if ((el = e.target.closest('[data-act]')) && curPost) {
      var act = el.dataset.act, k = actKey(curPost.key);
      if (act === 'like') { store.likes[k] = postLiked(curPost) ? 0 : 1; if (store.likes[k]) actFlag('like'); }
      else if (act === 'save') { store.saves[k] = isSaved(curPost.key) ? 0 : Date.now(); }   // 0 = 取消儲存（連預先儲存的也能取消）
      else if (act === 'repost') {
        if (store.reposts[k]) { delete store.reposts[k]; toast(T().unreposted); }
        else { store.reposts[k] = Date.now(); toast(T().reposted); actFlag('repost'); }
      }
      else if (act === 'comments') { openComments(); return; }
      saveStore(); refreshPostActions();
      return;
    }
    if ((el = e.target.closest('[data-clike]'))) {
      var ck = actKey(curPost.key + '#' + el.dataset.clike);
      if (store.commentLikes[ck]) delete store.commentLikes[ck]; else store.commentLikes[ck] = 1;
      saveStore(); refreshCmts();
      return;
    }
    if ((el = e.target.closest('[data-more]'))) {
      openReplies[el.dataset.more] = !openReplies[el.dataset.more];
      refreshCmts();
      return;
    }
    if ((el = e.target.closest('[data-reply]'))) {
      // 回覆：在貼文頁下面按 → 用下面的留言框；在留言面板裡按 → 用面板的留言框
      var inp = (el.closest('#ig-cmt-inline') && $('#ig-cmt-form-inline') ? $('#ig-cmt-form-inline') : $('#ig-cmt-form')).c;
      inp.value = '@' + el.dataset.reply + ' '; inp.focus();
      inp.dispatchEvent(new Event('input'));
      return;
    }
    if (e.target.closest('[data-follow]')) {
      var who = profileByName(decodeURIComponent(location.hash.split('/')[3] || ''));
      if (who) {
        var fk = followKey(who);
        // 追蹤中／已要求 → 再按一次就退追／取消要求；沒追蹤 → 追蹤（非公開帳號只會變「已要求」）
        if (isFollowing(currentAccount(), who) || store.follows[fk] === 'req') store.follows[fk] = 0;
        else { store.follows[fk] = isPrivate(who) ? 'req' : 1; actFlag('follow'); }
        saveStore();
        var top = $('#ig-scroll').scrollTop;
        renderIG(who, '#/ig/u/' + encodeURIComponent(who.username));
        $('#ig-scroll').scrollTop = top;
      }
      return;
    }
    // 粉絲／追蹤中切換分頁：取代目前這頁，返回鍵直接回個人頁
    var tb = e.target.closest('[data-tab]');
    if (tb) { e.preventDefault(); replaceHash(tb.getAttribute('href')); return; }
    // 自己的貼文右上角「⋯」→ 典藏／在個人檔案顯示
    if (e.target.closest('[data-post-menu]') && curPost) {
      var arch = isArchived(curPost.owner, curPost.idx);
      $('#ig-overlay').innerHTML =
        '<div class="ig-sheet-wrap" id="ig-sheet">' +
          '<div class="ig-sheet-bg" data-close-sheet></div>' +
          '<div class="ig-sheet">' +
            '<div class="ig-sheet-handle" data-close-sheet></div>' +
            '<button class="ig-sheet-act" data-archive-post>' + ICON.archive +
              '<span>' + esc(arch ? T().unarchivePost : T().archivePost) + '</span></button>' +
          '</div>' +
        '</div>';
      var sh = $('#ig-sheet'); void sh.offsetWidth; sh.classList.add('show');
      return;
    }
    if (e.target.closest('[data-archive-post]') && curPost) {
      var k = postKey(curPost.owner, curPost.idx), was = !!store.archived[k];
      if (was) delete store.archived[k]; else store.archived[k] = 1;
      saveStore();
      toast(was ? T().unarchivedToast : T().archivedToast);
      goBack(was ? '#/ig/archive' : '#/ig');
      return;
    }
    if (e.target.closest('[data-privacy]')) {
      var me = currentAccount();
      store.privacy[me.username] = !isPrivate(me); saveStore(); renderIGPrivacy();
      return;
    }
    var mu = e.target.closest('[data-music]');
    if (mu) { toggleMusic(mu); return; }
    var sw = e.target.closest('[data-switch]');
    if (sw) {
      accState.current = sw.dataset.switch;
      saveAcc();
      renderIG();
      $('#ig-scroll').scrollTop = 0;
    }
    else if (e.target.closest('[data-sheet]')) $('#ig-sheet').classList.add('show');
    else if (e.target.closest('[data-close-sheet]')) { if (!forcedCmt) $('#ig-sheet').classList.remove('show'); }
    else if (e.target.closest('[data-na]')) toast();
  });
  $('#ig-scroll').addEventListener('submit', function (e) {
    if (!e.target.classList.contains('ig-login-form')) return;   // 只處理登入表單
    e.preventDefault();
    var form = e.target;
    var u = form.u.value.trim(), pw = form.p.value;
    var acc = loginAccounts().filter(function (a) {
      return a.username === u && String(a.password) === pw;
    })[0];
    if (!acc) {
      form.p.value = '';
      setFlag('loginfail');
      toast((D.instagram.login || {}).errorText || '帳號或密碼錯誤');
      return;
    }
    accState.loggedIn = accState.loggedIn || [];
    if (accState.loggedIn.indexOf(acc.username) < 0) accState.loggedIn.push(acc.username);
    setFlag('login_' + acc.username);
    accState.current = acc.username;
    saveAcc();
    form.reset();
    var tt = $('#toast'); if (tt) tt.classList.remove('show');
    replaceHash('#/ig');
  });
  $('#ig-overlay').addEventListener('submit', function (e) {
    if (e.target.id !== 'ig-cmt-form') return;
    e.preventDefault();
    var text = e.target.c.value.trim();
    if (!text || !curPost) return;
    addMyComment(text);
    if (forcedCmt && forcedCmt.waiting) forcedPosted();
    e.target.c.value = '';
    e.target.querySelector('button').disabled = true;
    refreshCmts();
    var list = $('#ig-cmt-list'); if (list) list.scrollTop = list.scrollHeight;
    refreshPostActions();
  });

  /* ---------------- 路由（網址 #/home、#/ig、#/kakao、#/photos、#/x、#/notes） ---------------- */
  var currentApp = null;

  function openApp(name) {
    var el = $('#app-' + name);
    if (currentApp === name) return el;
    document.querySelectorAll('.app.open').forEach(function (a) { a.classList.remove('open'); });
    el.style.transform = '';
    el.classList.add('open');
    currentApp = name;
    $('#phone').classList.remove('on-home');
    $('#phone').setAttribute('data-open', name);   // 狀態列漸層用 App 的底色
    return el;
  }

  // 回到主畫面：重新判斷每個 App 的紅點
  function paintDots() {
    if ($('#home') && iconsKey() !== homeKey) { renderHome(); return; }   // 有 App 到了出現的日子、條件成立 → 重畫主畫面
    document.querySelectorAll('.home-grid .app-icon').forEach(function (a) {
      var id = (a.getAttribute('href') || '').replace('#/', '').split('/')[0], dot = a.querySelector('.app-dot');
      var on = NEW_APPS.indexOf(id) >= 0 && hasNew(id);
      if (on && !dot) { dot = document.createElement('i'); dot.className = 'app-dot'; a.insertBefore(dot, a.querySelector('span')); }
      else if (!on && dot) dot.remove();
    });
  }
  function showHome() {
    paintDots();
    document.querySelectorAll('.app.open').forEach(function (a) {
      a.classList.remove('open');
      a.style.transform = '';
    });
    currentApp = null;
    $('#phone').classList.add('on-home');
    $('#phone').removeAttribute('data-open');
  }

  /* ---------------- IG 個人頁音樂（audio/ 資料夾） ---------------- */
  var music = null;
  function toggleMusic(btn) {
    var src = btn.getAttribute('data-music');
    if (!music) { music = new Audio(); music.loop = true; }
    if (music.src.indexOf(src) === -1) music.src = src;
    if (music.paused) {
      music.play().then(function () { btn.classList.add('playing'); }, function () { toast(); });
    } else { music.pause(); btn.classList.remove('playing'); }
  }
  function stopMusic() { if (music && !music.paused) music.pause(); }

  function route() {
    stopMusic();
    try { doRoute(); } catch (err) {
      console.error(err);
      toast('data.js 有欄位填錯：' + err.message);
    }
  }
  // 其他 App（js/apps/*.js）用 window.SOSHO_APPS 註冊：網址 #/名稱/... → 呼叫它的函式
  var APPS = window.SOSHO_APPS || {};


  /* =========================================================
   * IG：首頁動態（#/ig/home）、通知（#/ig/activity）、玩家發貼文／限時動態
   *   ・底下的分頁列：首頁／新增／通知（愛心）／個人
   *   ・發文、限動的照片從玩家真的手機選（縮小後存在瀏覽器的 IndexedDB，存檔只記編號）
   *   ・發文／限動之後，下一次打開手機（之後的日子）才會有讚：數量隨機（少於粉絲數），顯示的名字是隨機的成員
   *   ・玩家的貼文、限動、通知存在 riiiize-igmine（「重新開始」會清掉）
   * ========================================================= */
  var MINE_KEY = 'riiiize-igmine';
  var MT = {
    home: '首頁', activity: '通知', newTitle: '新增', newPost: '貼文', newStory: '限時動態',
    postTitle: '新貼文', captionPh: '撰寫說明文字……', share: '分享', storyShare: '分享到限時動態', cancel: '取消',
    yourStory: '限時動態', likedOthers: '和其他人都說讚', more: '更多', likedPost: '說你的貼文讚。', likedStory: '說你的限時動態讚。', repliedComment: ' 回覆了你的留言：', likedComment: ' 說你的留言讚。', commentedPost: ' 在你的貼文留言：', andOthers: '和其他 {n} 人',
    likesLine: '{name} 和其他 {n} 人都說讚', likesOnly: '{n} 個讚', noActivity: '還沒有通知', noFeed: '還沒有貼文',
    addHighlight: '加到精選', highlightName: '新精選的名稱', highlightAdd: '新增', highlightDefault: '精選', addedHighlight: '已加到精選',
    tooBig: '照片太大了，換一張試試看。', posted: '已分享', storyPosted: '已分享到限時動態', full: '手機空間不足，存不下這張照片。'
  };
  var MEMBERS_IG = ['shotaroo0', 'seokkkk', 'sungchan913', 'bin032', '252525252_', 'antonnie'];
  // 拿著成員的手機：發的貼文、限動存在 riiiize-igmine@成員（算那個成員帳號的）
  function mine(key) {
    var m; try { m = JSON.parse(localStorage.getItem(key || modeKey(MINE_KEY))); } catch (e) {}
    m = m || {}; m.posts = m.posts || []; m.stories = m.stories || []; m.notifs = m.notifs || []; m.highlights = m.highlights || [];
    return m;
  }
  function saveMine(m) { try { localStorage.setItem(modeKey(MINE_KEY), JSON.stringify(m)); return true; } catch (e) { return false; } }
  // 現在發文的帳號：玩家自己 = 預設帳號；拿著成員的手機 = 那個成員的 IG 帳號
  function mineAccount() { var a = phoneMode && phoneMode.owner && phoneMode.ig && findAccount(phoneMode.ig); return a || startAccount(); }

  // ---- 照片存在 IndexedDB（id → Blob）；載入後換成 blob: 網址 ----
  var imgURL = {};
  function idb(fn) {
    if (!window.indexedDB) return Promise.reject();
    return new Promise(function (ok, no) {
      var r = indexedDB.open('riiiize-media', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('img'); };
      r.onerror = function () { no(r.error); };
      r.onsuccess = function () { fn(r.result, ok, no); };
    });
  }
  function idbPut(id, blob) { return idb(function (db, ok, no) { var tx = db.transaction('img', 'readwrite'); tx.objectStore('img').put(blob, id); tx.oncomplete = function () { ok(); }; tx.onerror = function () { no(tx.error); }; }); }
  function idbGet(id) { return idb(function (db, ok) { var q = db.transaction('img').objectStore('img').get(id); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }
  function loadImages() {
    var m = mine(), ids = [];
    m.posts.forEach(function (p) { ids = ids.concat(p.images || []); });
    m.stories.forEach(function (s) { ids.push(s.image); });
    ids = ids.filter(function (id) { return id && !imgURL[id]; });
    if (!ids.length) return Promise.resolve();
    return Promise.all(ids.map(function (id) { return idbGet(id).then(function (b) { if (b) imgURL[id] = URL.createObjectURL(b); }); })).catch(function () {});
  }
  function src(id) { return imgURL[id] || ''; }

  // 從手機選的照片縮小（長邊 1080）存成 JPEG
  function shrink(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1080, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? ok(b) : no(); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(u); no(); };
      img.src = u;
    });
  }

  // ---- 遊戲裡的現在（第幾天、幾點）----
  function nowDH() {
    var G = window.GAME, c = G && G.clock ? G.clock() : new Date();
    return { day: G ? G.day : 0, hm: ('0' + c.getHours()).slice(-2) + ':' + ('0' + c.getMinutes()).slice(-2) };
  }
  // 「剛剛」「5 分鐘」「3 小時」「2 天」「9月21日」（和 IG 一樣）
  // ago = true：貼文的時間（「3小時前」，和 IG 一樣）；限動、通知 = 「3 小時」
  function relTime(day, hm, ago) {
    var t = relTime0(day, hm);
    return ago && /\d/.test(t) && !/月/.test(t) ? t.replace(/\s+/g, '') + PT('ago', '前') : t;
  }
  function relTime0(day, hm) {
    var n = nowDH(), d = n.day - day;
    if (d <= 0) {
      var mins = (+n.hm.slice(0, 2) * 60 + +n.hm.slice(3)) - (+hm.slice(0, 2) * 60 + +hm.slice(3));
      return mins < 1 ? T().justNow : mins < 60 ? mins + PT('minutes', ' 分鐘') : Math.floor(mins / 60) + PT('hours', ' 小時');
    }
    if (d < 7) return d + PT('days', ' 天');
    var g = window.GAME ? window.GAME.date(day) : new Date();
    return window.GAME && window.GAME.shortDate ? window.GAME.shortDate(g) : (g.getMonth() + 1) + '月' + g.getDate() + '日';   // 不是今年的加年份
  }
  function dateKeyOf(day, hm) {
    var g = window.GAME ? window.GAME.date(day) : new Date();
    return g.getFullYear() + '-' + ('0' + (g.getMonth() + 1)).slice(-2) + '-' + ('0' + g.getDate()).slice(-2) + ' ' + (hm || '00:00');
  }

  // ---- 把玩家的貼文、限動接到玩家帳號（新的在前）----
  var ORIG = {};   // 帳號 → 原本（data.js）的貼文、限動、精選、典藏；套玩家發的之前先還原
  function applyMine() {
    Object.keys(ORIG).forEach(function (u) { var o = ORIG[u], g = o.g; g.posts = o.posts.slice(); g.story = o.story.slice(); g.highlights = o.hl.slice(); g.archive.stories = o.ar.slice(); });
    applyMineTo(startAccount(), mine(MINE_KEY));
    // 拿著成員的手機用他的帳號發的：回到自己的手機也看得到（同一個帳號）
    Object.keys(D.phones || {}).forEach(function (o) { var a = D.phones[o] && D.phones[o].ig && findAccount(D.phones[o].ig); if (a && a !== startAccount()) applyMineTo(a, mine(MINE_KEY + '@' + o)); });
  }
  function applyMineTo(g, m) {
    if (!g) return;
    if (!ORIG[g.username] || ORIG[g.username].g !== g) { g.archive = g.archive || { stories: [], posts: [] }; ORIG[g.username] = { g: g, posts: (g.posts || []).slice(), story: (g.story || []).slice(), ar: (g.archive.stories || []).slice(), hl: (g.highlights || []).slice() }; }
    var o = ORIG[g.username], origPosts = o.posts, origStory = o.story, origArchive = o.ar, origHl = o.hl;
    g.posts = m.posts.slice().reverse().map(function (p) {
      var o = { images: p.images.map(src), caption: p.caption, myId: p.id, myLikes: p.likes, myLikers: p.likers, comments: (p.comments || []).map(function (c) { return { user: c.user, text: c.text, time: T().justNow }; }) };
      Object.defineProperty(o, 'time', { enumerable: true, get: function () { return relTime(p.day, p.hm, true); } });
      return o;
    }).concat(origPosts);
    var mk = function (s) { var o = { image: src(s.image), myId: s.id, _at: s.day * 1440 + (+s.hm.slice(0, 2)) * 60 + (+s.hm.slice(3)) }; Object.defineProperty(o, 'time', { enumerable: true, get: function () { return relTime(s.day, s.hm); } }); return o; };
    g.story = origStory.concat(m.stories.map(mk));   // 限時動態：發了之後 24 小時（visibleStory 判斷）
    // 玩家自己的精選：限動右上角「⋯」→ 加到精選
    var byId = {}; m.stories.forEach(function (s) { byId[s.id] = s; });
    g.highlights = origHl.concat(m.highlights.map(function (h) {
      var sts = h.stories.map(function (id) { return byId[id]; }).filter(Boolean).map(mk);
      return { label: h.label, image: (sts[0] || {}).image || '', stories: sts, myHl: h.id };
    }).filter(function (h) { return h.stories.length; }));
    g.archive.stories = origArchive.concat(m.stories.map(mk));   // 發過的限動都在 設定 → 典藏
  }

  // ---- 下一次打開手機（之後的日子）：發過的貼文、限動有讚了 → 通知 ----
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function settleLikes() {
    var m = mine(), today = nowDH().day, changed = false, F = Math.max(2, +counts(mineAccount()).followers || 2);
    m.posts.concat(m.stories).forEach(function (x) {
      if (x.likes != null || today <= x.day) return;
      var lo = Math.max(1, Math.round(F * 0.15));
      x.likes = lo + Math.floor(Math.random() * Math.max(1, F - lo));   // 少於粉絲數
      x.likers = shuffle(MEMBERS_IG).slice(0, 1 + Math.floor(Math.random() * Math.min(6, x.likes)));
      if (x.preLikers) { x.likers = x.preLikers.concat(x.likers.filter(function (u) { return x.preLikers.indexOf(u) < 0; })); x.likes = Math.max(x.likes, x.likers.length); delete x.preLikers; }   // 成員回應：一定在按讚的人裡
      m.notifs.push({ id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6), kind: x.image ? 'story' : 'post', ref: x.id, n: x.likes, likers: x.likers, day: today, hm: nowDH().hm, seen: false });
      changed = true;
    });
    if (changed) { saveMine(m); applyMine(); }
  }
  // 還沒看過的 IG 通知（鎖定畫面、通知中心用）
  function igUnseen() {
    var m = mine();
    return m.notifs.filter(function (n) { return !n.seen; }).map(function (n) { return { n: n, text: notifText(n), time: relTime(n.day, n.hm) }; }).reverse();
  }
  function nameOfIG(u) { var p = profileByName(u); return p ? p.username : u; }
  function notifText(n) {
    var who = nameOfIG(n.by || (n.likers || [])[0] || '');
    if (n.kind === 'rep') return who + MT.repliedComment + n.text;
    if (n.kind === 'clike') return who + MT.likedComment;
    if (n.kind === 'cmt') return who + MT.commentedPost + n.text;
    if (n.kind === 'plike') return who + MT.likedPost;
    var first = nameOfIG(n.likers[0] || ''), rest = n.n - 1;
    return first + (rest > 0 ? ' ' + MT.andOthers.replace('{n}', rest) : '') + (n.kind === 'story' ? MT.likedStory : MT.likedPost);
  }

  // ---- 分頁列 ----
  function igTabbar(on) {
    var bar = $('#ig-tabbar'), me = currentAccount();   // 首頁、＋、個人主頁（通知在首頁右上角的 ♡）
    if (!bar) return;
    bar.hidden = !on;
    if (!on) { $('#app-ig').classList.remove('ig-has-tabs'); return; }
    $('#app-ig').classList.add('ig-has-tabs');
    bar.innerHTML =
      '<a href="#/ig/home"' + (on === 'home' ? ' class="on"' : '') + ' aria-label="' + esc(MT.home) + '">' + ICON.igHome + '</a>' +
      '<button type="button" data-ig-new aria-label="' + esc(MT.newTitle) + '">' + ICON.igNew + '</button>' +
      '<a href="#/ig"' + (on === 'me' ? ' class="on"' : '') + ' aria-label="me"><img src="' + esc(me.avatar) + '" alt=""></a>';
  }

  // ---- 首頁動態 ----
  function sortKeyOf(owner, p) {
    if (p.myId) { var m = mine().posts.filter(function (x) { return x.id === p.myId; })[0]; return m ? dateKeyOf(m.day, m.hm) : ''; }
    var it = p.sort != null ? (window.SORT_ITEMS || []).filter(function (x) { return x.id === p.sort; })[0] : null;
    if (it && it.dateISO) return it.dateISO + ' ' + (it.timeHM || '00:00');
    var f = /^(\d{1,2})-(\d{1,2})$/.exec(p.from || '');
    if (f) { var y = +String((D.game || {}).startDate || '2025-09-01').slice(0, 4); return (+f[1] >= 9 ? y : y + 1) + '-' + ('0' + f[1]).slice(-2) + '-' + ('0' + f[2]).slice(-2) + ' 00:00'; }
    return '';
  }
  function feedItems() {
    var me = currentAccount(), out = [];
    allProfiles().forEach(function (g) {
      if (g !== me && (isLocked(g) || !isFollowing(me, g))) return;
      shownPosts(g).forEach(function (i) { out.push({ g: g, i: i, k: sortKeyOf(g, g.posts[i]), n: out.length }); });
    });
    return out.sort(function (a, b) { return a.k === b.k ? a.n - b.n : (a.k < b.k ? 1 : -1); });
  }
  function likesLine(owner, p, key) {
    var L = D.instagram, liked = !!store.likes[actKey(key)];
    if (p.myLikes != null) {
      var who = nameOfIG((p.myLikers || [])[0] || '');
      return '<div class="ig-likedby"><b>' + esc(who) + '</b> ' + esc(MT.likesLine.replace('{name}', '').replace('{n}', p.myLikes - 1).trim()) + '</div>';
    }
    if (p.likedBy && p.likedBy.name) return '<div class="ig-likedby"><img src="' + esc(p.likedBy.avatar || avatarOf(p.likedBy.name)) + '" alt=""><b>' + esc(p.likedBy.name) + '</b>' + esc(L.likedBySuffix) + '</div>';
    return liked ? '<div class="ig-likedby"><b>' + esc(currentAccount().username) + '</b>' + esc(L.likedBySuffix) + '</div>' : '';
  }
  function storyRing(g) {
    var vis = visibleStory(g);
    return vis.length ? ' has-story' + (CLOSE_FRIENDS && vis.some(function (it) { return it.closeFriends; }) ? ' cf' : '') + (store.seen[g.username] ? ' seen' : '') : '';
  }
  // 首頁的「XXX 和其他人都說讚」（整行粗體，和 IG 一樣）
  function feedLikes(owner, p, key) {
    if (p.myLikes != null || !(p.likedBy && p.likedBy.name)) return likesLine(owner, p, key);
    return '<div class="ig-likedby"><b>' + esc(p.likedBy.name) + ' ' + esc(MT.likedOthers) + '</b></div>';
  }
  // 首頁的說明文字：太長只顯示一行，後面「… 更多」，點了展開
  function feedCaption(g, cap) {
    // 一行大概放得下：帳號名稱＋15 個中文字寬（英文、數字算半個多一點）
    var first = String(cap).split('\n')[0], room = 15 - String(g.username).length * 0.55, w = 0, cut = first.length;
    for (var ci = 0; ci < first.length; ci++) { w += /[\u2e80-\uffff]/.test(first[ci]) ? 1 : 0.55; if (w > room) { cut = ci; break; } }
    var long = cut < first.length || String(cap).indexOf('\n') >= 0;
    var head = '<b>' + esc(g.username) + '</b> ';
    if (!long) return '<div class="ig-caption">' + head + multiline(cap) + '</div>';
    return '<div class="ig-caption ig-cap-cut">' + head + '<span class="ig-cap-s">' + esc(first.slice(0, cut)) + '… <button type="button" data-cap-more>' + esc(MT.more) + '</button></span><span class="ig-cap-f" hidden>' + multiline(cap) + '</span></div>';
  }
  function renderIGHome() {
    var me = currentAccount(), items = feedItems(), L = D.instagram;
    var others = allProfiles().filter(function (g) { return g !== me && !isLocked(g) && isFollowing(me, g) && visibleStory(g).length; })
      .sort(function (a, b) { return (store.seen[a.username] ? 1 : 0) - (store.seen[b.username] ? 1 : 0); });
    var myVis = visibleStory(me).length;
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-home-top"><button type="button" class="ig-ico" data-ig-new aria-label="' + esc(MT.newTitle) + '">' + ICON.igPlus + '</button><b class="ig-logo">Instagram</b>' +
        '<a class="ig-ico ig-act-ico" href="#/ig/activity" aria-label="' + esc(MT.activity) + '">' + ICON.heart + (mine().notifs.some(function (n) { return !n.seen; }) ? '<i class="ig-tab-dot"></i>' : '') + '</a></div>' +
      '<div class="ig-stories-row">' +
        (myVis
          ? '<a class="ig-sr" href="#/ig/story/me"><span class="ig-avatar' + storyRing(me) + '"><img src="' + esc(me.avatar) + '" alt=""></span><small>' + esc(MT.yourStory) + '</small></a>'
          : '<button type="button" class="ig-sr" data-ig-newstory><span class="ig-avatar"><img src="' + esc(me.avatar) + '" alt=""><i class="ig-sr-plus">+</i></span><small>' + esc(MT.yourStory) + '</small></button>') +
        others.map(function (g) {
          return '<a class="ig-sr" href="#/ig/u/' + encodeURIComponent(g.username) + '/story/me"><span class="ig-avatar' + storyRing(g) + '"><img src="' + esc(g.avatar) + '" alt=""></span><small>' + esc(g.username) + '</small></a>';
        }).join('') +
      '</div>' +
      (items.length ? items.map(function (x) {
        var g = x.g, p = postObj(g.posts[x.i]), key = postKey(g, x.i), href = postHref(g, x.i), liked = !!store.likes[actKey(key)], saved = isSaved(key);
        var prof = g === me ? '#/ig' : '#/ig/u/' + encodeURIComponent(g.username);
        return '<article class="ig-feed-post">' +
          '<div class="ig-post-user"><a class="ig-post-user-link" href="' + prof + '"><span class="ig-fav' + storyRing(g) + '"><img src="' + esc(g.avatar) + '" alt=""></span><b>' + esc(g.username) + '</b></a></div>' +
          '<div class="ig-car-wrap"><div class="ig-car ig-feed-car">' + p.images.map(function (s) { return igMedia(s, 'car'); }).join('') + '</div>' +
            (p.images.length > 1 ? '<span class="ig-car-count">1/' + p.images.length + '</span>' : '') + '</div>' +
          '<div class="ig-actions">' +
            '<button data-feed-like="' + esc(key) + '" class="' + (liked ? 'on-like' : '') + '">' + (liked ? ICON.heartFill : ICON.heart) + '</button>' +
            '<a class="ig-cmt-n" href="' + href + '">' + ICON.comment + (p.comments.length ? '<span>' + p.comments.length + '</span>' : '') + '</a>' +
            '<button data-feed-save="' + esc(key) + '" class="ig-act-save">' + (saved ? ICON.bookmarkFill : ICON.bookmark) + '</button>' +
          '</div>' +
          feedLikes(g, p, key) +
          (p.caption ? feedCaption(g, p.caption) : '') +
          (p.time ? '<div class="ig-time">' + esc(p.time) + '</div>' : '') +
        '</article>';
      }).join('') : '<div class="ig-empty">' + esc(MT.noFeed) + '</div>');
  }

  // ---- 通知（愛心）----
  function renderIGActivity() {
    var m = mine(), me = currentAccount();
    var list = m.notifs.slice().reverse();
    $('#ig-overlay').innerHTML = '';
    $('#ig-scroll').innerHTML =
      '<div class="ig-pagehead">' + backBtn('#/ig/home') + '<div class="ig-pagehead-t"><b>' + esc(MT.activity) + '</b></div></div>' +
      (list.length ? '<div class="ig-acts">' + list.map(function (n) {
        var x = (n.kind === 'story' ? m.stories : m.posts).filter(function (y) { return y.id === n.ref; })[0] || {};
        var thumb = n.thumb != null ? n.thumb : src(n.kind === 'story' ? x.image : (x.images || [])[0]);
        var idx = n.kind === 'post' || n.kind === 'cmt' || n.kind === 'plike' ? m.posts.length - 1 - m.posts.indexOf(x) : -1;
        var avs = n.likers.slice(0, 2).map(function (u) { return '<img src="' + esc(avatarOf(u)) + '" alt="">'; }).join('');
        return '<a class="ig-act' + (n.seen ? '' : ' new') + '" href="' + (n.href ? esc(n.href) : idx >= 0 && x.id ? '#/ig/post/' + idx : '#/ig/archive') + '">' +
          '<span class="ig-act-avs' + (n.likers.length > 1 ? ' two' : '') + '">' + avs + '</span>' +
          '<span class="ig-act-t">' + esc(notifText(n)) + ' <small>' + esc(relTime(n.day, n.hm)) + '</small></span>' +
          (thumb ? '<img class="ig-act-thumb" src="' + esc(thumb) + '" alt="">' : '') +
        '</a>';
      }).join('') + '</div>' : '<div class="ig-empty">' + esc(MT.noActivity) + '</div>');
    // 看過了：通知中心、鎖定畫面、愛心的紅點都拿掉
    if (m.notifs.some(function (n) { return !n.seen; })) { m.notifs.forEach(function (n) { n.seen = true; }); saveMine(m); }
  }

  // ---- 新增：貼文／限時動態（照片從手機選）----
  var pending = null;
  function pickPhotos(kind) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; if (kind === 'post') inp.multiple = true;
    inp.onchange = function () {
      var files = [].slice.call(inp.files || [], 0, 10);
      if (!files.length) return;
      Promise.all(files.map(shrink)).then(function (blobs) {
        pending = { kind: kind, blobs: blobs, urls: blobs.map(function (b) { return URL.createObjectURL(b); }) };
        composer();
      }).catch(function () { toast(MT.tooBig); });
    };
    inp.click();
  }
  function newSheet() {
    var w = document.createElement('div');
    w.className = 'ig-sheet-wrap show'; w.id = 'ig-sheet';
    w.innerHTML = '<div class="ig-sheet-bg" data-close-sheet></div><div class="ig-sheet"><div class="ig-sheet-handle" data-close-sheet></div>' +
      '<div class="ig-sheet-title">' + esc(MT.newTitle) + '</div>' +
      '<button class="ig-new-opt" data-ig-pick="post">' + ICON.igNew + '<span>' + esc(MT.newPost) + '</span></button>' +
      '<button class="ig-new-opt" data-ig-pick="story">' + ICON.igStory + '<span>' + esc(MT.newStory) + '</span></button></div>';
    $('#ig-overlay').innerHTML = ''; $('#ig-overlay').appendChild(w);
  }
  function composer() {
    var p = pending, isStory = p.kind === 'story';
    var w = document.createElement('div');
    w.className = 'ig-compose'; w.id = 'ig-compose';
    w.innerHTML =
      '<div class="ig-compose-head"><button type="button" data-ig-cancel>' + esc(MT.cancel) + '</button>' +
        '<b>' + esc(isStory ? MT.newStory : MT.postTitle) + '</b>' +
        (isStory ? '<span></span>' : '<button type="button" class="ig-share-btn" data-ig-share>' + esc(MT.share) + '</button>') + '</div>' +
      (isStory
        ? '<div class="ig-compose-story"><img src="' + esc(p.urls[0]) + '" alt=""><button type="button" class="ig-story-share" data-ig-share>' + esc(MT.storyShare) + '</button></div>'
        : '<div class="ig-car ig-compose-car">' + p.urls.map(function (u) { return '<img src="' + esc(u) + '" alt="">'; }).join('') + '</div>' +
          '<textarea class="ig-compose-cap" id="ig-compose-cap" placeholder="' + esc(MT.captionPh) + '"></textarea>');
    $('#ig-overlay').innerHTML = ''; $('#ig-overlay').appendChild(w);
  }
  function sharePending() {
    var p = pending; if (!p) return;
    var cap = p.kind === 'post' && $('#ig-compose-cap') ? $('#ig-compose-cap').value.trim() : '';
    var t = nowDH(), base = 'm' + Date.now(), ids = p.blobs.map(function (_, i) { return base + '_' + i; });
    Promise.all(p.blobs.map(function (b, i) { return idbPut(ids[i], b); })).then(function () {
      ids.forEach(function (id, i) { imgURL[id] = p.urls[i]; });
      var m = mine();
      if (p.kind === 'story') m.stories.push({ id: base, image: ids[0], day: t.day, hm: t.hm, likes: null, likers: [] });
      else m.posts.push({ id: base, images: ids, caption: cap, day: t.day, hm: t.hm, likes: null, likers: [] });
      if (!saveMine(m)) { toast(MT.full); return; }
      if (p.kind !== 'story' && window.REACT && !(phoneMode && phoneMode.owner)) window.REACT.fire('igPost', { text: cap, ref: { id: base } });
      pending = null; applyMine(); actFlag(p.kind === 'story' ? 'story' : 'post');
      $('#ig-overlay').innerHTML = '';
      toast(p.kind === 'story' ? MT.storyPosted : MT.posted);
      if (location.hash === (p.kind === 'story' ? '#/ig/home' : '#/ig')) doRoute(); else location.hash = p.kind === 'story' ? '#/ig/home' : '#/ig';
    }).catch(function () { toast(MT.full); });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#app-ig')) return;
    var el;
    if (e.target.closest('[data-ig-new]')) { newSheet(); return; }
    if (e.target.closest('[data-ig-newstory]')) { pickPhotos('story'); return; }
    if ((el = e.target.closest('[data-ig-pick]'))) { $('#ig-overlay').innerHTML = ''; pickPhotos(el.dataset.igPick); return; }
    if (e.target.closest('[data-ig-cancel]')) { pending = null; $('#ig-overlay').innerHTML = ''; return; }
    if (e.target.closest('[data-ig-share]')) { sharePending(); return; }
    if ((el = e.target.closest('[data-feed-like]'))) {
      var k = actKey(el.dataset.feedLike); if (store.likes[k]) delete store.likes[k]; else { store.likes[k] = 1; actFlag('like'); }
      saveStore(); var on = !!store.likes[k]; el.classList.toggle('on-like', on); el.innerHTML = on ? ICON.heartFill : ICON.heart; return;
    }
    if ((el = e.target.closest('[data-cap-more]'))) {
      var cw = el.closest('.ig-caption'); cw.querySelector('.ig-cap-s').hidden = true; cw.querySelector('.ig-cap-f').hidden = false; return;
    }
    if ((el = e.target.closest('[data-feed-save]'))) {
      var sk = actKey(el.dataset.feedSave); store.saves[sk] = isSaved(el.dataset.feedSave) ? 0 : Date.now();
      saveStore(); el.innerHTML = isSaved(el.dataset.feedSave) ? ICON.bookmarkFill : ICON.bookmark; return;
    }
  });
  applyMine();
  loadImages().then(function () { applyMine(); if (/^#\/ig/.test(location.hash) && !document.getElementById('ig-compose')) doRoute(); });

  /* =========================================================
   * 通知：KakaoTalk 未讀訊息＋IG 通知（玩家的貼文、限動被按讚）
   *   ・鎖定畫面：時間下面的通知列表（點了先解鎖，再打開）
   *   ・通知中心：從畫面最上面往下拉（電腦：點最上面）；點通知打開那個 App
   *   看過就消失：KakaoTalk 打開聊天室、IG 打開通知頁
   * ========================================================= */
  function appIcon(id) {
    var hit = (D.home.icons || []).concat(D.home.apps || []).filter(function (a) { return a.id === id; })[0];
    return hit ? hit.icon : '';
  }
  // 往左滑清掉的通知：只是從通知列表拿掉，不算已讀（App 裡還是未讀）。記在 riiiize-ncgone（重新開始會清掉）
  var GONE_KEY = 'riiiize-ncgone';
  function goneList() { try { return JSON.parse(localStorage.getItem(GONE_KEY)) || []; } catch (e) { return []; } }
  function goneAdd(k) { var a = goneList(); if (a.indexOf(k) < 0) a.push(k); try { localStorage.setItem(GONE_KEY, JSON.stringify(a.slice(-300))); } catch (e) {} }
  function notifList() {
    var out = [];
    igUnseen().forEach(function (x) { out.push({ key: 'ig|' + x.n.day + '|' + x.n.hm + '|' + x.text, icon: appIcon('ig'), href: '#/ig/activity', title: 'Instagram', text: x.text, time: x.time }); });
    if (window.SOSHO_KAKAO && window.SOSHO_KAKAO.unreadList) window.SOSHO_KAKAO.unreadList().forEach(function (n) {
      out.push({ key: 'k|' + n.id + '|' + n.time + '|' + n.text, icon: appIcon('kakao') || 'images/icon_kakao.png', href: '#/kakao/chat/' + encodeURIComponent(n.id), title: n.title, text: n.text, time: n.time });
    });
    if (window.RULES) window.RULES.notes().forEach(function (n) { out.push(n); });   // 效果 notify 跳的通知
    var gone = goneList();
    return out.filter(function (n) { return gone.indexOf(n.key) < 0; });
  }
  function notifCards(cls, attr) {
    return notifList().map(function (n) {
      return '<button type="button" class="' + cls + '" ' + attr + '="' + esc(n.href) + '" data-nkey="' + esc(n.key) + '">' +
        '<img src="' + esc(n.icon) + '" alt="">' +
        '<span class="lc-note-t"><b>' + esc(n.title) + '</b><span>' + esc(n.text) + '</span></span>' +
        '<small>' + esc(n.time) + '</small>' +
      '</button>';
    }).join('');
  }
  var NCT = { title: '通知中心', empty: '沒有新通知' };
  function openNC() {
    if (document.getElementById('nc')) return;
    var w = document.createElement('div'), gd = gameDate(), c = window.GAME && window.GAME.clock ? window.GAME.clock() : new Date();
    w.className = 'nc'; w.id = 'nc';
    w.innerHTML = '<div class="nc-in">' +
      '<div class="lc-date">' + (gd.getMonth() + 1) + '月' + gd.getDate() + '日 ' + WEEKDAYS[gd.getDay()] + '</div>' +
      '<div class="lc-time">' + c.getHours() + ':' + String(c.getMinutes()).padStart(2, '0') + '</div>' +
      '<div class="nc-title">' + esc(NCT.title) + '</div>' +
      '<div class="nc-list">' + (notifCards('lc-note', 'data-nc-open') || '<div class="nc-empty">' + esc(NCT.empty) + '</div>') + '</div>' +
      '<div class="nc-handle" data-nc-close></div></div>';
    w.style.backgroundImage = wallBg('lock');
    $('#phone').appendChild(w);
    void w.offsetWidth; w.classList.add('show');
  }
  function closeNC() { var w = document.getElementById('nc'); if (!w) return; w.classList.remove('show'); setTimeout(function () { w.remove(); }, 300); }
  (function () {
    var z = document.createElement('div'); z.className = 'nc-pull'; z.id = 'nc-pull';
    $('#phone').appendChild(z);
    var y0 = null, moved = false;
    z.addEventListener('pointerdown', function (e) { y0 = e.clientY; moved = false; });
    z.addEventListener('pointermove', function (e) { if (y0 != null && e.clientY - y0 > 30 && !moved) { moved = true; openNC(); } });
    z.addEventListener('pointerup', function () { if (y0 != null && !moved) openNC(); y0 = null; });   // 電腦：點一下也能打開
    document.addEventListener('click', function (e) {
      var nc = document.getElementById('nc'); if (!nc || !nc.contains(e.target)) return;
      var b = e.target.closest('[data-nc-open]');
      closeNC();
      if (b) location.hash = b.getAttribute('data-nc-open');
    });
    // 通知（鎖定畫面、通知中心）往左滑 → 清掉這一則
    var sw = null, swallow = false;
    document.addEventListener('pointerdown', function (e) {
      var card = e.target.closest && e.target.closest('.lc-note[data-nkey]');
      sw = card ? { el: card, x: e.clientX, y: e.clientY, dx: 0, on: false } : null;
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (!sw) return;
      var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.on) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }   // 上下滑：交給捲動、解鎖
        if (dx > -10) return;
        sw.on = true; sw.el.style.transition = 'none';
      }
      e.stopPropagation();
      sw.dx = Math.min(0, dx);
      sw.el.style.transform = 'translateX(' + sw.dx + 'px)';
      sw.el.style.opacity = String(Math.max(.2, 1 + sw.dx / sw.el.offsetWidth));
    }, true);
    function swEnd(e) {
      if (!sw) return;
      var s = sw; sw = null;
      if (!s.on) return;
      e.stopPropagation(); swallow = true; setTimeout(function () { swallow = false; }, 350);
      s.el.style.transition = 'transform .2s, opacity .2s, height .2s .15s, margin .2s .15s, padding .2s .15s';
      if (s.dx < -s.el.offsetWidth * 0.3) {
        goneAdd(s.el.getAttribute('data-nkey'));
        s.el.style.transform = 'translateX(-110%)'; s.el.style.opacity = '0';
        s.el.style.height = s.el.offsetHeight + 'px'; void s.el.offsetWidth;
        s.el.style.height = '0'; s.el.style.paddingTop = s.el.style.paddingBottom = '0'; s.el.style.marginTop = '-10px';
        setTimeout(function () {
          var list = s.el.parentNode; s.el.remove();
          if (list && list.classList.contains('nc-list') && !list.querySelector('.lc-note')) list.innerHTML = '<div class="nc-empty">' + esc(NCT.empty) + '</div>';
        }, 380);
      } else { s.el.style.transform = ''; s.el.style.opacity = ''; }
    }
    document.addEventListener('pointerup', swEnd, true);
    document.addEventListener('pointercancel', swEnd, true);
    document.addEventListener('click', function (e) { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);   // 滑完不要當成點開
    // 通知中心往上滑 → 收起來
    var sy = null;
    document.addEventListener('pointerdown', function (e) { if (document.getElementById('nc') && e.target.closest('#nc')) sy = e.clientY; }, true);
    document.addEventListener('pointerup', function (e) { if (sy != null && sy - e.clientY > 40) closeNC(); sy = null; }, true);
  })();

  /* App 的謎題鎖：data.js 的 home.icons 寫 puzzle: { … }（格式見 js/engine/kit.js）→ 打開前要先解開；取消 = 回主畫面
   *   解開過（旗標 puzzle_謎題id）就不再問 */
  var lockBusy = false;
  function lockedApp(id) {
    var ic = ((D.home || {}).icons || []).filter(function (a) { return a.id === id; })[0], PK = window.PhoneKit, H = window.PK_HOST;
    if (!ic || !ic.puzzle || !PK || !PK.puzzle || !H || PK.puzzle.solved(H, ic.puzzle)) return false;
    if (!lockBusy) {
      lockBusy = true;
      var want = location.hash;
      if (currentApp) showHome();
      PK.puzzle.open(H, Object.assign({ title: ic.label }, ic.puzzle)).then(function (ok) {
        lockBusy = false;
        if (ok && location.hash === want) route(); else replaceHash('#/home');
      });
    }
    return true;
  }
  // 單一 App 作品（data.js 的 game.singleApp: "browser"）：整個遊戲只有這個 App，主畫面 = 這個 App
  function singleApp() { return (D.game || {}).singleApp || ''; }
  function doRoute() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var one = singleApp();
    $('#phone').classList.toggle('single-app', !!one);
    if (one && (!parts[0] || parts[0] === 'home')) { replaceHash('#/' + (one === 'ig' ? 'ig/home' : one)); return; }
    stopStory();
    if (lockedApp(parts[0])) return;   // 主畫面 App 有謎題鎖：先解開
    if (window.RULES && parts[0] && parts[0] !== 'home') window.RULES.onApp(parts[0]);   // 事件規則：打開某個 App
    if (NEW_APPS.indexOf(parts[0]) >= 0) markSeen(parts[0]);   // 點進 App：紅點消失
    if (APPS[parts[0]]) {
      openApp(parts[0]);
      APPS[parts[0]](parts.slice(1).map(decodeURIComponent));
    } else if (parts[0] === 'ig') {
      openApp('ig');
      stopStory();
      settleLikes();
      // 分頁列：首頁、通知、自己的個人頁才有
      igTabbar(parts[1] === 'home' ? 'home' : parts[1] === 'activity' ? 'activity' : !parts[1] ? 'me' : '');
      if (parts[1] === 'u') {
        // 別人的頁面：#/ig/u/帳號[/post/編號 | /story/編號]
        var who = profileByName(decodeURIComponent(parts[2] || ''));
        if (!who) { replaceHash('#/ig'); return; }
        if (who === currentAccount()) { replaceHash('#/ig' + (parts[3] ? '/' + parts.slice(3).join('/') : '')); return; }
        var base = '#/ig/u/' + encodeURIComponent(who.username);
        if (parts[3] && isLocked(who)) { replaceHash(base); return; }   // 非公開又沒追蹤：不能看貼文、限時、名單
        if (parts[3] === 'post') renderIGPost(+parts[4], who, base);
        else if (parts[3] === 'follows') replaceHash(base);   // 成員的粉絲／追蹤中名單不開放（只有玩家自己的可以看）
        else if (parts[3] === 'story') renderIGStory(parts[4] === 'me' ? 'me' : +parts[4], who, base);
        else renderIG(who, base);
      }
      else if (parts[1] === 'home') renderIGHome();
      else if (parts[1] === 'activity') renderIGActivity();
      else if (parts[1] === 'login') { if (!loginAccounts().length) { replaceHash('#/ig'); return; } renderIGLogin(); }
      else if (parts[1] === 'edit') { if (currentAccount() !== startAccount()) { replaceHash('#/ig'); return; } renderIGEdit(); }
      else if (parts[1] === 'settings') renderIGSettings();
      else if (parts[1] === 'saved') renderIGSaved();
      else if (parts[1] === 'archive' && parts[2] === 'post') renderIGPost(+parts[3], null, '#/ig/archive', 'archive');
      else if (parts[1] === 'archive') renderIGArchive();
      else if (parts[1] === 'closefriends') renderIGCloseFriends();
      else if (parts[1] === 'privacy') renderIGPrivacy();
      else if (parts[1] === 'post') renderIGPost(+parts[2]);
      else if (parts[1] === 'follows') renderIGFollows(parts[2]);
      else if (parts[1] === 'story') renderIGStory(parts[2] === 'me' || /^archive-/.test(parts[2]) ? parts[2] : +parts[2]);
      else renderIG();
      // 粉絲／追蹤中名單只顯示一頁，不能滑動
      $('#app-ig').classList.remove('ig-noscroll');
      $('#ig-scroll').scrollTop = 0;
    } else {
      showHome();
    }
  }

  /* ---------------- 上滑回首頁 ---------------- */
  (function swipeHome() {
    var zone = $('#home-gesture');
    var startY = null, dy = 0, appEl = null;
    // 強制聊天（KakaoTalk 的每日聊天）進行中：不能滑回首頁
    function stuck() { return !!forcedCmt || !!(window.SOSHO_KAKAO && window.SOSHO_KAKAO.dayChatting && window.SOSHO_KAKAO.dayChatting()); }
    // 加到主畫面時（全螢幕 App）
    if (window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) {
      document.documentElement.classList.add('standalone');
    }

    function drag(y) {
      dy = Math.min(0, y - startY);
      var s = Math.max(0.6, 1 + dy / 900);
      appEl.style.transform = 'translateY(' + dy * 0.6 + 'px) scale(' + s + ')';
      appEl.style.borderRadius = Math.min(40, -dy / 3) + 'px';
    }
    // 手指：從畫面最下面 80px 內往上滑就算（比橫條本身寬鬆），滑超過 45px 放開就回首頁
    var EDGE = 80, touchId = null;
    document.addEventListener('touchstart', function (e) {
      if (!currentApp || e.touches.length !== 1 || stuck()) return;
      var t = e.touches[0], r = $('#phone').getBoundingClientRect();
      if (t.clientY < r.bottom - EDGE) return;
      touchId = t.identifier; startY = t.clientY; dy = 0;
      appEl = $('#app-' + currentApp);
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (touchId === null) return;
      var t = [].filter.call(e.changedTouches, function (x) { return x.identifier === touchId; })[0];
      if (!t) return;
      if (t.clientY - startY < -10) { appEl.classList.add('dragging'); drag(t.clientY); }
    }, { passive: true });
    function touchEnd() {
      if (touchId === null) return;
      touchId = null;
      if (dy < -45) { appEl.style.transform = ''; appEl.style.borderRadius = ''; appEl.classList.remove('dragging'); startY = null; appEl = null; location.hash = '#/home'; return; }
      end();
    }
    document.addEventListener('touchend', touchEnd);
    document.addEventListener('touchcancel', touchEnd);

    // 滑鼠（電腦）：拖橫條
    zone.addEventListener('pointerdown', function (e) {
      if (!currentApp || e.pointerType === 'touch' || stuck()) return;
      startY = e.clientY; dy = 0;
      appEl = $('#app-' + currentApp);
      appEl.classList.add('dragging');
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove', function (e) {
      if (startY === null || touchId !== null) return;
      drag(e.clientY);
    });
    function end() {
      if (startY === null) return;
      appEl.classList.remove('dragging');
      appEl.style.borderRadius = '';
      if (dy < -45) {
        location.hash = '#/home';
      } else {
        appEl.style.transform = '';
      }
      startY = null; appEl = null;
    }
    zone.addEventListener('pointerup', function () { if (touchId === null) end(); });
    zone.addEventListener('pointercancel', function () { if (touchId === null) end(); });
  })();

  /* ---------------- 啟動 ---------------- */
  // 給 js/apps/*.js 用的共用工具
  window.SOSHO = {
    data: D, $: $, esc: esc, multiline: multiline, toast: toast, paintDots: function () { paintDots(); }, setFlag: setFlag, hasFlag: hasFlag, touch: touch, mark: mark, actFlag: actFlag, loginSheet: loginSheet, viewed: viewed, stayed: stayed, forceComment: forceComment, buzz: buzz, buzzMessage: buzzMessage, buzzRepeat: buzzRepeat, stopBuzz: stopBuzz, buzzOn: buzzOn, goBack: goBack, prevHash: prevHash, replaceHash: replaceHash,
    setDarkStatus: function (on) { $('#phone').classList.toggle('dark-status', !!on); },
    lock: function (opt) { renderLock(opt); },
    wallpaper: function (kind) { return wallpaperOf(kind); },               // 'home' / 'lock'
    isCustomWallpaper: function (kind) { return !!myWallpapers()[kind]; },
    setWallpaper: function (kind, url) { return setWallpaper(kind, url); },  // url = null → 回到預設   // opt.time = 鎖定畫面固定顯示的時間（鬧鐘之後用）
    refreshWallpaper: function () { if ($('#home')) $('#home').style.backgroundImage = wallBg('home'); if ($('#lock')) $('#lock').style.backgroundImage = wallBg('lock'); },   // 效果 wallpaper 換了之後
    load: function (key, def) {
      try { var v = JSON.parse(localStorage.getItem(modeKey(key))); return v == null ? def : v; } catch (e) { return def; }
    },
    save: function (key, val) {
      try { localStorage.setItem(modeKey(key), JSON.stringify(val)); } catch (e) {}
    },
    phoneMode: function (m) { if (arguments.length) setPhoneMode(m); return phoneMode; }
  };

  /* ---------------- 手機密碼鎖 ---------------- */
  function renderLock(opt) {
    opt = opt || {};
    var L = D.lock || {}, code = String(L.passcode || ''), typed = '';
    // passcode: "birthday" = 玩家生日（月月日日，例如 10/14 → 1014）
    if (code === 'birthday') code = (window.INTRO && window.INTRO.passcode()) || '0000';
    // 沒設密碼、或遊戲類型關掉鎖定畫面（game.features.lock: false）：不鎖，直接開始（有開場就先播開場）
    if (!code || (((D.game || {}).features || {}).lock === false)) {
      var lk0 = $('#lock'); if (lk0) lk0.remove();
      $('#phone').classList.remove('locked');
      setFlag('phone_unlocked');
      if (opt.onUnlock) opt.onUnlock(function () { if (window.GAME) window.GAME.start(); });
      else if (window.GAME) window.GAME.start();
      return;
    }
    var keys = [['1', ''], ['2', 'A B C'], ['3', 'D E F'], ['4', 'G H I'], ['5', 'J K L'], ['6', 'M N O'],
                ['7', 'P Q R S'], ['8', 'T U V'], ['9', 'W X Y Z'], ['', ''], ['0', ''], ['del', '']];
    var lock = $('#lock');
    if (!lock) {   // 睡覺後再鎖一次：重新放一個鎖定畫面
      lock = document.createElement('div');
      lock.className = 'lock'; lock.id = 'lock';
      $('#phone').insertBefore(lock, $('#toast'));
    }
    lock.style.backgroundImage = wallBg('lock');
    // 先是鎖定畫面（滑動以解鎖、時間、未讀訊息通知），往上滑才出現輸入密碼
    lock.innerHTML =
      '<div class="lock-shade"></div>' +
      '<div class="lock-cover" id="lock-cover">' +
        '<div class="lc-hint"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/></svg>' + esc(L.swipeText || '滑動以解鎖') + '</div>' +
        '<div class="lc-date" id="lc-date"></div>' +
        '<div class="lc-time" id="lc-time"></div>' +
        '<div class="lc-notes" id="lc-notes"></div>' +
      '</div>' +
      '<div class="lock-inner">' +
        '<svg class="lock-ico" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none"/></svg>' +
        '<div class="lock-title">' + esc(L.title) + '</div>' +
        '<div class="lock-dots" id="lock-dots">' + code.split('').map(function () { return '<i></i>'; }).join('') + '</div>' +
        '<div class="lock-keys">' + keys.map(function (k) {
          if (k[0] === '') return '<span></span>';
          if (k[0] === 'del') return '<button class="lock-del" data-lock-del>' + esc(L.deleteLabel) + '</button>';
          return '<button class="lock-key" data-lock="' + k[0] + '"><b>' + k[0] + '</b>' + (k[1] ? '<small>' + k[1] + '</small>' : '') + '</button>';
        }).join('') + '</div>' +
      '</div>';
    var target = null;   // 點了哪則通知：解鎖後直接打開那個聊天室
    var cover = $('#lock-cover');

    // 日期、時間（跟著現實走）：「11月2日 星期一」
    function paintTime() {
      var el = $('#lc-time'), de = $('#lc-date'), d = (window.GAME && window.GAME.clock ? window.GAME.clock() : new Date()), gd = gameDate();
      if (el) el.textContent = opt.time || (d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'));
      if (de) de.textContent = (gd.getMonth() + 1) + '月' + gd.getDate() + '日 ' + WEEKDAYS[gd.getDay()];   // 日期 = 遊戲裡的今天
    }
    // 通知：KakaoTalk 的每一則未讀訊息各一張，分開排（新的在上面）
    function kakaoIcon() {
      var hit = (D.home.icons || []).concat(D.home.apps || []).filter(function (a) { return a.id === 'kakao'; })[0];
      return hit ? hit.icon : 'images/icon_kakao.png';
    }
    function paintNotes() {
      var box = $('#lc-notes');
      if (!box || !window.SOSHO_KAKAO) return;
      var html = notifCards('lc-note', 'data-lock-open');   // KakaoTalk 未讀訊息＋IG 通知（和通知中心一樣）
      if (box.innerHTML !== html) box.innerHTML = html;
    }
    settleLikes();
    paintTime(); paintNotes(); paint();
    var lockTimer = setInterval(function () {
      if (!document.body.contains(lock)) { clearInterval(lockTimer); return; }
      paintTime(); paintNotes();
    }, 2000);

    // 往上滑 → 出現輸入密碼；「取消」回到鎖定畫面
    function showPin() { lock.classList.add('pin'); cover.style.transform = ''; }
    function hidePin() { lock.classList.remove('pin'); typed = ''; paint(); target = null; }
    var y0 = null, dy = 0, moved = false;
    cover.addEventListener('pointerdown', function (e) { y0 = e.clientY; dy = 0; moved = false; cover.style.transition = 'none'; });
    cover.addEventListener('pointermove', function (e) {
      if (y0 === null) return;
      dy = Math.min(0, e.clientY - y0);
      if (dy < -6) moved = true;
      if (moved) cover.style.transform = 'translateY(' + dy + 'px)';
    });
    function endDrag(e) {
      if (y0 === null) return;
      y0 = null; cover.style.transition = '';
      if (dy < -60) {
        showPin();
      } else {
        cover.style.transform = '';
        // 點一下通知（沒有滑動）→ 記住要打開的聊天室，再出現輸入密碼（和 iPhone 一樣要先解鎖）
        var note = !moved && e && e.target && e.target.closest && e.target.closest('[data-lock-open]');
        if (note) { target = note.dataset.lockOpen; showPin(); return; }
        // 在空白處點兩下 → 也會出現輸入密碼
        if (!moved && e) {
          var now = Date.now();
          if (now - lastTap < 350) { lastTap = 0; showPin(); } else lastTap = now;
        }
      }
    }
    var lastTap = 0;
    cover.addEventListener('pointerup', endDrag);
    cover.addEventListener('pointercancel', function () { endDrag(null); });
    $('#phone').classList.add('locked');
    function paint() {
      lock.querySelectorAll('.lock-dots i').forEach(function (d, i) { d.classList.toggle('on', i < typed.length); });
      var del = lock.querySelector('[data-lock-del]');
      if (del) del.textContent = typed ? L.deleteLabel || '刪除' : L.cancelLabel || '取消';
    }
    var wrongs = 0;
    lock.addEventListener('click', function (e) {
      var k = e.target.closest('[data-lock]');
      if (k && typed.length < code.length) {
        typed += k.dataset.lock; paint();
        if (typed.length === code.length) {
          if (typed === code) {
            try { localStorage.removeItem('riiiize-lockwrong'); } catch (er) {}   // 輸對了：錯誤次數歸零
            // 解鎖：往上滑走
            setTimeout(function () {
              lock.classList.add('unlocked');
              setFlag('phone_unlocked');   // 解鎖手機（即時訊息從這裡開始算時間）
              $('#phone').classList.remove('locked');
              if (target) location.hash = target;   // 點通知解鎖 → 打開那個聊天室
              setTimeout(function () { lock.remove(); }, 450);
              // 開始這一天；遊戲開場（opt.onUnlock）會先播完開場再開始
              if (opt.onUnlock) opt.onUnlock(function () { if (window.GAME) window.GAME.start(); });
              else if (window.GAME) window.GAME.start();
            }, 120);
          } else {
            var dots = $('#lock-dots');
            dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
            setTimeout(function () { typed = ''; paint(); }, 450);
            // 連續輸錯 5 次：跳出跟「前方施工中」一樣的粉色卡片，告訴玩家密碼（data.js 的 lock.forgotText，{code} = 密碼）
            wrongs = (+localStorage.getItem('riiiize-lockwrong') || 0) + 1;
            try { localStorage.setItem('riiiize-lockwrong', wrongs >= 5 ? 0 : wrongs); } catch (er) {}
            if (wrongs >= 5) setTimeout(function () {
              var w = document.createElement('div');
              w.className = 'vn-name lock-hint';
              w.innerHTML = '<form autocomplete="off"><p>' + esc(String(L.forgotText || '你的密碼是 {code}。').replace('{code}', code)) + '</p>' +
                '<button type="button" data-lockhint-ok>' + esc(L.forgotOk || '好') + '</button></form>';
              $('#phone').appendChild(w);
              w.addEventListener('click', function (ev) { if (ev.target.closest('[data-lockhint-ok]')) w.remove(); });
            }, 500);
          }
        }
      } else if (e.target.closest('[data-lock-del]')) {
        // 還沒輸入 → 「取消」回到鎖定畫面；有輸入 → 「刪除」一個數字
        if (!typed) hidePin(); else { typed = typed.slice(0, -1); paint(); }
      }
    });
  }

  applyEdits();
  // 能用手機的日子（星期日等）先出現鎖定畫面；其他日子直接開始那天的劇情（js/plan.js）
  // 先顯示標題畫面（js/title.js），按了開始／繼續才進遊戲
  if (window.PLAN && window.GAME) { if (window.TITLE) window.TITLE.show(function () { window.PLAN.boot(); }); else window.PLAN.boot(); }
  else renderLock();
  renderHome();
  if (!location.hash) history.replaceState(null, '', '#/home');  // 一進網頁先到桌面
  navStack.push(location.hash);
  window.addEventListener('hashchange', function () { trackNav(); route(); });
  route();
})();

// 首頁動態的多張貼文：滑動時右上角「1/6」跟著換（scroll 不會冒泡，用 capture 一次接住全部）
document.addEventListener('scroll', function (e) {
  var car = e.target;
  if (!car || !car.classList || !car.classList.contains('ig-feed-car')) return;
  var cnt = car.parentNode.querySelector('.ig-car-count');
  if (!cnt) return;
  var n = car.children.length, i = Math.min(n - 1, Math.round(car.scrollLeft / (car.clientWidth || 1)));
  cnt.textContent = (i + 1) + '/' + n;
}, true);
