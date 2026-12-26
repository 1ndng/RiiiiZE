/* KakaoTalk：聊天列表（#/kakao）、聊天室（#/kakao/chat/好友id） */
(function () {
  'use strict';
  function PT(k, d) { var t = (window.SITE_DATA || {}).phoneText || {}; return t[k] != null ? t[k] : d; }   // 手機共用的字（SORT 設定 → 遊戲裡所有的字）

  var KEY = 'riiiize-kakao';    // { msgs: { 好友id: [玩家傳的訊息＋自動回覆] }, unread: { 好友id: 數字 } }
  var openChatId = null;      // 目前開著的聊天室

  var ICON = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    del: '<svg viewBox="0 0 32 22"><path d="M10 1.5h19a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H10L1.5 11z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/><path d="M15.5 7l7 8M22.5 7l-7 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7.8" r="1.1" fill="currentColor"/></svg>',
    video: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="13" height="12" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M15.5 10.5 21 7.5v9l-5.5-3z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.6 3.5c.7-.3 1.5 0 1.9.6l1.6 2.8c.4.7.2 1.5-.4 2l-1.3 1c.9 1.9 2.4 3.4 4.3 4.3l1-1.3c.5-.6 1.3-.8 2-.4l2.8 1.6c.6.4.9 1.2.6 1.9-.6 1.6-2.1 2.6-3.8 2.4C9.6 17.8 5.2 13.4 4.6 7.7c-.2-1.7.8-3.4 2-4.2z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    photo: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="2.5" stroke="currentColor" stroke-width="1.6" fill="none"/><circle cx="8.5" cy="9.5" r="1.6" fill="currentColor"/><path d="M3.5 17l5-5 4 4 3-3 5 5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" stroke="currentColor" stroke-width="1.8"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M12 4C7 4 3 7.2 3 11.2c0 2.5 1.6 4.7 4 6l-.8 3 3.4-2.1c.8.2 1.6.3 2.4.3 5 0 9-3.2 9-7.2S17 4 12 4z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6.5 11.5 12 6l5.5 5.5" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function S() { return window.SOSHO; }
  // {name} → 成員傳的訊息用「成員對你的稱呼」，你自己傳的用你的名字（from = 誰傳的）
  function F(t, from) { return window.STORY ? window.STORY.fill(t, from) : t; }
  function ok(c) { return !window.GAME || window.GAME.check(c); }   // 條件（if）：js/game.js 的 GAME.check
  function fx(e) { if (window.GAME) window.GAME.apply(e); }           // 效果（effects）：好感度、關係、覺醒度、旗標
  // 好感的模糊提示：愛心從下往上慢慢變滿（不顯示數字）。滿 = plan.bond.confess（可以告白的好感）
  var HEART = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 5.3 3.1 1.7-2 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>';
  function affPct(f) {
    if (!f || !f.cast || !window.GAME || !window.GAME.stat) return -1;
    var b = ((window.SITE_DATA || {}).plan || {}).bond || {}, max = b.confess || 450;
    return Math.max(0, Math.min(100, Math.round(window.GAME.stat('aff', f.cast) / max * 100)));
  }
  function heartHTML(f, cls) {
    if (K().noHeart) return '';   // kakao.noHeart = 名字旁不顯示好感愛心
    var p = affPct(f);
    if (p < 0) return '';
    return '<i class="kk-heart ' + (cls || '') + '" style="--h:' + p + '%" aria-hidden="true">' + HEART + HEART + '</i>';
  }

  function K() { var k = S().data.kakao || { friends: [], text: {} }; syncNicks(k); return k; }
  // 好友的備註（玩家在個人檔案改的名字，只有玩家看得到）：存在 riiiize-kakao 的 nick；清空 = 回到 data.js 的 name
  var nickRaw = null, nickK = null;
  function syncNicks(k) {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw === nickRaw && k === nickK) return;
    nickRaw = raw; nickK = k;
    var nick = {};
    try { nick = (JSON.parse(raw) || {}).nick || {}; } catch (e) {}
    (k.friends || []).forEach(function (f) {
      if (!('_name' in f)) f._name = f.name;
      f.name = nick[f.id] || f._name;
    });
  }
  function TX() { return K().text || {}; }
  function esc(s) { return S().esc(s); }
  function state() {
    var st = S().load(KEY, null) || {};
    st.msgs = st.msgs || {}; st.unread = st.unread || {};
    return st;
  }
  function findFriend(id) {
    return (K().friends || []).filter(function (f) { return String(f.id) === String(id); })[0];
  }
  // 群組聊天室：members 寫好友 id；訊息的 from 寫好友 id（或 "me"）
  function groupRoom(g) {
    var members = (g.members || []).map(function (id) { return findFriend(id) || (g.people || {})[id]; }).filter(Boolean);   // people = 成員手機連動來的群組（玩家、不在他好友裡的人）
    return {
      id: g.id, group: true, members: members,
      name: g.name || members.map(function (m) { return m.name; }).join(', '),
      avatar: (members[0] || {}).avatar,
      messages: g.messages || [], replies: g.replies || [], defaultReply: g.defaultReply || [], missReplies: g.missReplies || [], unread: g.unread || 0,
      call: g.call, noCall: g.noCall, olderHidden: g.olderHidden, linked: g.linked, linkedExtra: g.linkedExtra
    };
  }
  function groups() { return (K().groups || []).map(groupRoom); }
  // 나와의 채팅（自己的聊天室）：id 是 "me"，自己傳給自己，沒有未讀、不會自動回覆
  function selfRoom() {
    var me = K().me;
    return me ? { id: 'me', name: me.name, avatar: me.avatar, messages: me.messages || [], self: true, replies: [], defaultReply: [] } : null;
  }
  function friend(id) {
    if (String(id) === 'me') return selfRoom();
    return findFriend(id) || groups().filter(function (g) { return String(g.id) === String(id); })[0];
  }
  // 聊天列表的頭像：群組用成員頭像拼起來
  function AV(a) { return a || 'images/default_avatar.png'; }   // 沒設頭貼 → 預設頭貼（不顯示破圖）
  function roomAvatar(f, cls) {
    if (!f.group) return '<img class="' + cls + '" src="' + esc(AV(f.avatar)) + '" alt="">';
    var ms = f.members.slice(0, 4);
    // 群組頭貼：成員的圓形大頭照疊在一起（2 人斜對角、3 人三角形、4 人田字）
    return '<span class="' + cls + ' kk-gav n' + ms.length + '">' + ms.map(function (m) {
      return '<img src="' + esc(AV(m.avatar)) + '" alt="">';
    }).join('') + '</span>';
  }
  // 最後一則訊息的時間：最後一條日期線＋那則的時間（上午／下午 h:mm）；玩家自己傳過訊息的聊天室算最新
  function lastTime(f) {
    if ((f.linkedExtra || state().msgs[f.id] || []).length) return 9e15;
    var day = 0, mins = 0;
    (f.messages || []).forEach(function (m) {
      var d = m.date && /(\d{4})\s*[年년]\s*(\d+)\s*[月월]\s*(\d+)/.exec(m.date);
      if (d) { day = Date.UTC(+d[1], d[2] - 1, +d[3]); mins = 0; return; }
      var t = /(上午|下午|오전|오후)?\s*(\d{1,2}):(\d{2})/.exec(m.time || '');
      if (t) mins = ((+t[2] % 12) + (/下午|오후/.test(t[1] || '') ? 12 : 0)) * 60 + +t[3];
    });
    return day + mins * 60000;
  }
  // 遊戲裡的「今天」（js/game.js 的日期；沒有的話用 data.js 的 kakao.today）
  //   day = 第幾天（玩家傳的訊息會記住是第幾天傳的）
  function dayText(day) { return window.GAME ? window.GAME.dateText(day) : K().today; }
  function gameDay() { return window.GAME ? window.GAME.day : 0; }
  // 聊天列表右邊的時間（和 KakaoTalk 一樣）：今天 → 時間（h:mm）；昨天 →「昨天」；更早 → 日期
  function listTime(f, last) {
    var tm = /(\d{1,2}:\d{2})/.exec(last.time || ''), hm = tm ? tm[1] : '';
    var day = null;
    messagesOf(f).forEach(function (m) {
      var d = m.date && /(\d{4})\s*[年년]\s*(\d+)\s*[月월]\s*(\d+)/.exec(m.date);
      if (d) day = [+d[1], +d[2], +d[3]];
    });
    var t = /(\d{4})\D+(\d+)\D+(\d+)/.exec(dayText() || '');
    if (!day || !t) return hm;
    var diff = Math.round((Date.UTC(+t[1], t[2] - 1, +t[3]) - Date.UTC(day[0], day[1] - 1, day[2])) / 864e5);
    if (diff <= 0) return hm;
    if (diff === 1) return TX().yesterday || '昨天';
    return day[0] === +t[1] ? day[1] + '月' + day[2] + '日' : day[0] + '/' + day[1] + '/' + day[2];
  }
  // 玩家傳的訊息、即時訊息、通話紀錄：照傳的那天補上日期線
  // SORT 的聊天紀錄寫了 showFrom（那段的日期）：那天之前不顯示
  function shown(m) { return !m || !m.showFrom || !window.GAME || window.GAME.unlocked({ from: m.showFrom }); }
  function messagesOf(f) {
    var base = (f.messages || []).filter(shown), extra = f.linkedExtra || state().msgs[f.id] || [];   // linkedExtra = 成員手機連動：玩家那邊實際聊到的
    if (!extra.length) return base;
    var lastDate = ''; base.forEach(function (m) { if (m.date) lastDate = m.date; });
    var out = base.slice();
    extra.forEach(function (m) {
      var d = dayText(m.day || undefined);   // 舊的紀錄沒有 day → 當作今天
      if (d && d !== lastDate) { out.push({ date: d }); lastDate = d; }
      out.push(m);
    });
    return out;
  }
  function unreadOf(f) {
    if (f.self) return 0;
    var st = state();
    return st.unread[f.id] != null ? st.unread[f.id] : (f.unread || 0);
  }
  function nowTime() {
    var d = (window.GAME && window.GAME.clock ? window.GAME.clock() : new Date()), h = d.getHours(), ap = [PT('am', '上午'), PT('pm', '下午')];   // 手機共用的字（SORT → 遊戲裡所有的字 → 手機共用）
    return ap[h < 12 ? 0 : 1] + ' ' + (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function renderChats() {
    // 所有私聊＋群組（還沒有訊息的也列出來）：有未讀的排最上面，再照最後一則訊息的時間（新的在前）
    var rooms = groups().concat(K().friends || [], selfRoom() || []).filter(function (f) { return f.if == null || ok(f.if); });   // 聊天室寫 if：條件成立才出現（例如之後才解鎖的好友）
    var list = rooms.slice().sort(function (a, b) {
      var ua = unreadOf(a) ? 1 : 0, ub = unreadOf(b) ? 1 : 0;
      return (ub - ua) || (lastTime(b) - lastTime(a));
    });
    S().$('#kakao-scroll').innerHTML =
      '<div class="kk-head"><h1>' + esc(TX().chatsTitle) + '</h1>' +
        '</div>' +
      list.map(function (f) {
        var msgs = messagesOf(f).filter(function (m) { return m.text || m.image || m.video || m.voice || m.expired || m.call || m.link || m.recalled; }), last = msgs[msgs.length - 1] || {}, n = unreadOf(f);
        return '<a class="kk-chatrow" href="#/kakao/chat/' + encodeURIComponent(f.id) + '">' +
          roomAvatar(f, 'kk-chatrow-av') +
          '<span class="kk-chatrow-mid"><b>' + esc(f.name) + heartHTML(f) + (f.group ? '<em class="kk-count">' + (f.members.length + 1) + '</em>' : '') + (f.self ? '<i class="kk-me-tag">' + esc(TX().meTag || '我') + '</i>' : '') + '</b><small>' + esc(F(last.text, last.from) || (last.recalled ? TX().recalledText || '已收回訊息' : '') || (last.link ? linkInfo(last).title : '') || (last.voice ? TX().voiceLabel || '語音訊息' : '') || ((last.video || last.expired === 'video') ? TX().videoLabel || '影片' : (last.image || last.expired) ? TX().photoLabel || '照片' : last.call ? TX().voiceCall || '語音通話' : '')) + '</small></span>' +
          '<span class="kk-chatrow-r"><small>' + esc(listTime(f, last)) + '</small>' + (n ? '<i class="kk-badge">' + n + '</i>' : '') + '</span>' +
        '</a>';
      }).join('');
    S().$('#kakao-overlay').innerHTML = '';
  }

  /* ---- 聊天室 ---- */
  // 訊息內容：文字泡泡或照片
  // 連結訊息：{ from, link: "網址", linkTitle: "標題", linkSite: "小字" }
  function linkInfo(m) {
    return { title: m.linkTitle || m.link, site: m.linkSite || '' };
  }
  function contentHTML(m, first) {
    // 對方正在輸入（三個點）
    if (m.typing) return '<div class="kk-bubble kk-typing' + (first ? ' tail' : '') + '"><i></i><i></i><i></i></div>';
    // 收回的訊息：{ from, recalled: true }（灰色泡泡「已收回訊息」）
    if (m.recalled) {
      return '<div class="kk-bubble kk-recalled' + (first ? ' tail' : '') + '">' + ICON.info + esc(TX().recalledText || '已收回訊息') + '</div>';
    }
    if (m.link) {
      var li = linkInfo(m);
      // 外部網址另開分頁，不會離開遊戲
      return '<a class="kk-bubble kk-link' + (first ? ' tail' : '') + '" href="' + esc(m.link) + '"' +
        (m.link.charAt(0) === '#' ? '' : ' target="_blank" rel="noopener"') + '>' +
        '<small>' + esc(li.site) + '</small><b>' + esc(li.title) + '</b>' +
        '<span>' + esc(m.link) + '</span></a>';
    }
    // 通話紀錄：{ from, call: "voice", duration: "1:02:33" }（沒寫 duration = 未接；cancelled: true = 已取消）
    if (m.call) {
      var t = TX(), label = t.voiceCall || '語音通話';
      // 點通話紀錄 → 再打一次（和 KakaoTalk 一樣）
      return '<button type="button" class="kk-bubble kk-call' + (first ? ' tail' : '') + '" data-kcall>' + ICON.phone +
        '<span><b>' + esc(label) + '</b><small>' + esc(m.duration || (m.cancelled ? t.cancelledCall || '已取消' : t.missedCall || '未接')) + '</small></span></button>';
    }
    // 過期的照片：{ from, expired: true }；過期的影片：{ from, expired: "video" }（灰色方塊，點了沒反應）
    if (m.expired) return m.expired === 'video'
      ? '<div class="kk-expired">' + ICON.video + '<span>' + esc(TX().expiredVideoText || '影片已過期') + '</span></div>'
      : '<div class="kk-expired">' + ICON.photo + '<span>' + esc(TX().expiredText || '照片已過期') + '</span></div>';
    // 影片訊息：{ from, video: "images/xxx.mp4" }（點開全螢幕播放）
    if (m.video) {
      var vp = String(m.video).replace(/\.\w+$/, '') + '_poster.jpg', hasP = (window.SITE_MEDIA || []).indexOf(vp) >= 0;
      return '<button class="kk-photo kk-video" data-video="' + esc(m.video) + '">' +
        '<video src="' + esc(m.video) + '"' + (hasP ? ' poster="' + esc(vp) + '"' : '') + ' muted playsinline preload="metadata"></video>' +
        '<i class="kk-play"></i></button>';
    }
    // 語音訊息：{ from, voice: "audio/xxx.mp3", voiceLen: "0:12"（選填，沒寫 = 自動讀檔案長度）, voiceText: "轉成文字的內容"（選填） }
    //   點一下播放／暫停；聽過 → 條件「看了某個東西幾次」的 voice_<檔名>
    if (m.voice) {
      return '<div class="kk-voicebox"><button type="button" class="kk-bubble kk-voice' + (first ? ' tail' : '') + '" data-voice="' + esc(m.voice) + '">' +
        '<i class="kk-vplay"></i><span class="kk-vwave">' + new Array(15).join('<b></b>') + '</span><small class="kk-vlen">' + esc(m.voiceLen || '') + '</small></button>' +
        (m.voiceText ? '<button type="button" class="kk-vtext" data-vtext>' + esc(TX().voiceToText || '轉成文字') + '</button><div class="kk-vtextbox" hidden>' + S().multiline(F(m.voiceText, m.from)) + '</div>' : '') + '</div>';
    }
    if (m.image) return '<button class="kk-photo" data-photo="' + esc(m.image) + '"><img src="' + esc(m.image) + '" alt=""></button>';
    return '<div class="kk-bubble' + (first ? ' tail' : '') + '">' + S().multiline(F(m.text, m.from)) + '</div>';
  }

  function bubblesHTML(f) {
    var msgs = messagesOf(f), out = '';
    // 對方正在輸入 → 最後面多一個「⋯」泡泡
    if (typing[f.id]) msgs = msgs.concat([{ from: f.group ? (typing[f.id] !== true ? typing[f.id] : (f.members[0] || {}).id) : 'them', typing: true }]);
    msgs.forEach(function (m, i) {
      if (m.date) { out += '<div class="kk-date"><span>' + esc(m.date) + '</span></div>'; return; }
      var prev = msgs[i - 1], next = msgs[i + 1];
      var first = !prev || prev.date || prev.from !== m.from;
      // 同一個人、同一分鐘的連續訊息，只有最後一則顯示時間
      var showTime = !next || next.date || next.from !== m.from || next.time !== m.time;
      if (m.from === 'me') {
        // 對方還沒回 → 顯示未讀數（1:1 是「1」，群組是還沒回話的人數）
        // 只有最後一天（最後一條日期線之後）的訊息會顯示；更早的都當作已讀
        var later = msgs.slice(i + 1), unread = 0;
        var isOld = later.some(function (x) { return x.date; });
        if (m.read !== true && !isOld && !f.self) {
          unread = f.group
            ? f.members.filter(function (mem) { return !later.some(function (x) { return x.from === mem.id; }); }).length
            : (later.some(function (x) { return x.from === 'them'; }) ? 0 : 1);
        }
        out += '<div class="kk-msg me' + (first ? ' first' : '') + '">' +
          '<span class="kk-meta">' + (unread ? '<i>' + unread + '</i>' : '') + (showTime ? '<small>' + esc(m.time || '') + '</small>' : '') + '</span>' +
          contentHTML(m, first) +
        '</div>';
      } else {
        var who = f.group ? (findFriend(m.from) || f.members.filter(function (x) { return String(x.id) === String(m.from); })[0] || { name: m.from, avatar: '' }) : f;   // 群組：照 from 找是誰說的
        out += '<div class="kk-msg them' + (first ? ' first' : '') + '">' +
          (first ? '<img class="kk-av" src="' + esc(AV(who.avatar)) + '" alt=""' + (who.id ? ' data-kprof="' + esc(who.id) + '"' : '') + '>' : '<span class="kk-av"></span>') +
          '<div class="kk-them-col">' +
            (first ? '<div class="kk-name">' + esc(who.name) + (m.time && !m.typing ? '<i class="kk-ntime"> [' + esc(m.time) + ']:</i>' : '') + '</div>' : '') +   // 時間：像素風才顯示
            '<div class="kk-row">' + contentHTML(m, first) +
            (showTime ? '<small class="kk-meta">' + esc(m.time || '') + '</small>' : '') + '</div>' +
          '</div>' +
        '</div>';
      }
    });
    return out;
  }

  // 聊天室最上面的「無法顯示更早的訊息」：成員的聊天室和群組都有（明明很熟，卻沒有以前的紀錄）
  //   好友／群組寫 olderHidden: false 可以拿掉；客服小精靈沒有
  function olderHiddenHTML(f) {
    var on = f.olderHidden != null ? f.olderHidden : (f.group || !!f.cast);
    return on ? '<div class="kk-older"><span>' + esc(TX().olderHiddenText || '無法顯示更早的訊息') + '</span></div>' : '';
  }
  function paintChat() {
    var f = friend(openChatId), box = document.getElementById('kk-msgs');
    if (!f || !box) return;
    box.innerHTML = olderHiddenHTML(f) + bubblesHTML(f);
    markSeen(f);
    box.querySelectorAll('.kk-voice').forEach(function (b) {
      var len = b.querySelector('.kk-vlen'); if (len.textContent) return;
      var au = new Audio(); au.preload = 'metadata'; au.src = b.dataset.voice;
      au.onloadedmetadata = function () { if (isFinite(au.duration)) len.textContent = Math.floor(au.duration / 60) + ':' + String(Math.round(au.duration % 60)).padStart(2, '0'); };
    });
    box.scrollTop = box.scrollHeight;
    // 覺醒線索：聊天室裡有寫 clue 的訊息（data.js 的 messages、即時訊息、每日聊天）
    if (window.STORY && window.STORY.clue) messagesOf(f).forEach(function (m) { if (m.clue) window.STORY.clue(m.clue); });
    // 照片載入後聊天室會變高：玩家還沒往上滑之前，一直停在最新的訊息
    var stick = true;
    box.ontouchstart = box.onwheel = box.onpointerdown = function () { stick = false; };
    box.querySelectorAll('img').forEach(function (img) {
      if (!img.complete) img.addEventListener('load', function () { if (stick) box.scrollTop = box.scrollHeight; });
    });
  }

  function renderChat(id) {
    var f = friend(id);
    if (!f) { S().replaceHash('#/kakao'); return; }
    openChatId = f.id;
    S().setFlag('chat_' + f.id);   // 打開過這個聊天室（進度旗標）
    var st = state(); st.unread[f.id] = 0; S().save(KEY, st);
    renderChats();
    S().$('#kakao-overlay').innerHTML =
      '<div class="kk-chat">' +
        '<div class="kk-chat-head">' +
          ((dc && dc.room === f.id) || (dcAfter && dcRoom === f.id) ? '<span></span>' : '<a href="#/kakao" data-kback>' + ICON.back + '</a>') +   // 每日聊天進行中：不能離開
          '<b' + (f.group || f.self ? '' : ' data-kprof="' + esc(f.id) + '"') + '>' + esc(f.name) + (f.group ? '<em class="kk-count">' + (f.members.length + 1) + '</em>' : '') + (f.self ? '<i class="kk-me-tag">' + esc(TX().meTag || '我') + '</i>' : '') + '</b>' +
          // 右上角：電話鍵（1:1 或群組通話；noCall: true = 沒有）＋群組的選單鍵（看聊天室成員）
          '<span class="kk-head-btns">' +
            (f.self || f.noCall || !window.SOSHO_KAKAO_CALL ? '' : '<button type="button" class="kk-callbtn" data-kcall aria-label="call">' + ICON.phone + '</button>') +
            (f.group ? '<button type="button" class="kk-callbtn" data-kmembers aria-label="members">' + ICON.menu + '</button>' : '') +
          '</span>' +
        '</div>' +
        '<div class="kk-msgs" id="kk-msgs"></div>' +
        '<div class="kk-choices" id="kk-choices"></div>' +
        '<form class="kk-input" id="kk-form" autocomplete="off">' +
          (K().chatPhotos && canSharePhoto(f) ? '<button type="button" class="kk-attach" data-kattach aria-label="photo">' + ICON.photo + '</button>' : '') +   // SORT 打開「聊天室可以傳照片」才有
          '<label class="kk-field"><input name="m" placeholder="' + esc(TX().inputPlaceholder) + '" autocomplete="off"></label>' +
          '<button type="submit" class="kk-send" disabled>' + ICON.send + '</button>' +
        '</form>' +
      '</div>';
    paintChat();
    var form = S().$('#kk-form');
    paintChoices();
    form.m.addEventListener('input', function () { form.querySelector('.kk-send').disabled = !form.m.value.trim(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var chosen = picked, set = activeChoices(f);
      // 選了選項：用選項原本的文字（輸入框是單行，會把換行吃掉）
      var text = chosen ? String(F(chosen.o.text) || '').trim() : form.m.value.trim();
      if (!text) return;
      var mine = { from: 'me', text: text, time: (chosen && chosen.o.time) || nowTime() };   // 選項寫了 time = 用那個時間
      if (chosen && chosen.o.image) mine.image = chosen.o.image;   // 選項可以附一張照片（強制傳送照片）
      if (chosen && chosen.o.video) mine.video = chosen.o.video;   // 選項也可以附一段影片（強制傳送影片）
      push(f.id, mine);
      form.m.value = '';
      form.querySelector('.kk-send').disabled = true;
      if (chosen && set && set.id === '__daychat') { dayChatChose(chosen.o); return; }
      if (chosen && set) {
        // 選項式回覆：這組選項用掉了 → 套用效果、記錄旗標、照這個選項的回覆
        var st = state(); st.usedChoices = st.usedChoices || {}; st.usedChoices[set.id] = chosen.i; S().save(KEY, st);
        fx(chosen.o.effects);
        [].concat(chosen.o.flag || []).forEach(function (fl) { S().setFlag(fl); });
        pick(null);
        paintChat(); paintChoices();
        runReply(f, chosen.o, [].concat(chosen.o.reply || []));
      } else {
        paintChat();
        // 覺醒線索：data.js 的 clues 寫 onReply: "聊天室 id"（＋ after: "旗標"）→ 玩家在那個聊天室主動回話就觸發，不跑關鍵字回覆
        var cl = S().data.clues || {}, hit = Object.keys(cl).filter(function (k) {
          var c = cl[k]; return c.onReply === f.id && S().hasFlag(c.after) && !S().hasFlag('clue_' + k) && ok(c.if);
        })[0];
        if (hit && window.STORY) window.STORY.clue(hit);
        else scheduleReply(f, text);
      }
    });
  }

  /* ---- 選項式回覆 ----
   * data.js 好友（或群組）的 choices：[{ id, if, options: [{ text, effects, flag, reply, read, typing }] }]
   *   從上往下找第一組「還沒用過、if 成立」的選項，顯示在輸入框上面
   *   選項排成一行，太多可以左右滑；點選項 → 文字放進輸入框（不能修改；點別的選項 = 換掉），按送出才傳
   *   有選項時不能自己打字；沒有選項時照舊可以打字（關鍵字回覆） */
  var picked = null;   // { i: 選項編號, o: 選項 }
  function activeChoices(f) {
    if (dc && dc.room === f.id) return dc.ask ? { id: '__daychat', options: dc.ask.choices.filter(function (o) { return ok(o.if); }) } : null;
    var used = state().usedChoices || {};
    return (f.choices || []).filter(function (c) { return c.id && !(c.id in used) && ok(c.if); })[0] || null;
  }
  function paintChoices() {
    var f = friend(openChatId), box = document.getElementById('kk-choices'), form = document.getElementById('kk-form');
    if (!f || !box || !form) return;
    var set = activeChoices(f), t = TX();
    // 每日聊天：聊完 → 等一下自動進入下一天（不能打字、沒有按鈕）；聊天中 → 不能自己打字
    if (dcAfter && dcRoom === f.id) {
      box.hidden = true; box.innerHTML = ''; form.style.display = '';
      form.m.readOnly = true; form.m.placeholder = t.inputPlaceholder;
      return;
    }
    form.style.display = f.linked ? 'none' : ''; box.classList.remove('kk-done-bar');   // 連動來的聊天室：只能看
    if (picked && (!set || set.options[picked.i] !== picked.o)) pick(null);
    box.innerHTML = set ? set.options.map(function (o, i) {
      return '<button type="button" class="kk-chip' + (picked && picked.i === i ? ' on' : '') + '" data-kchoice="' + i + '">' + esc(F(o.text)) + '</button>';
    }).join('') : '';
    box.hidden = !set;
    form.m.readOnly = !!set || !!(dc && dc.room === f.id) || !!f.linked;
    form.m.placeholder = set ? (t.choicePlaceholder || '選擇要回覆的內容') : t.inputPlaceholder;
  }
  function pick(choice) {
    var form = document.getElementById('kk-form');
    picked = choice;
    if (!form) return;
    form.m.value = choice ? F(choice.o.text) : '';
    form.querySelector('.kk-send').disabled = !choice;
    document.querySelectorAll('#kk-choices .kk-chip').forEach(function (b) { b.classList.toggle('on', !!choice && +b.dataset.kchoice === choice.i); });
  }

  // 聊天室的「傳照片」：能傳的聊天室（和相簿分享一樣：成員、有成員的群組）
  function canSharePhoto(f) { return !f.self && window.SOSHO_KAKAO && window.SOSHO_KAKAO.shareTargets().some(function (x) { return String(x.id) === String(f.id); }); }
  function photoPicker() {
    var api = (window.SOSHO_API || {}).photos, list = api && api.library ? api.library().slice().reverse() : [];
    if (dc || dcAfter) return;
    var w = document.createElement('div'); w.className = 'kk-pick';
    w.innerHTML = '<div class="kk-pick-bar"><b>' + esc(TX().pickPhoto || '選擇照片') + '</b><button type="button" data-kpick-x>' + esc(TX().cancel || '取消') + '</button></div>' +
      (list.length ? '<div class="kk-pick-grid">' + list.map(function (p, i) {
        var vid = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(p.image || '');
        return '<button type="button" data-kpick="' + i + '">' + (vid ? '<video src="' + esc(p.image) + '" muted playsinline preload="metadata"></video>' : '<img src="' + esc(p.image) + '" alt="" loading="lazy">') + '</button>';
      }).join('') + '</div>' : '<p class="kk-pick-none">' + esc(TX().noPhotos || '相簿裡沒有照片') + '</p>');
    S().$('#kakao-overlay').appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target.closest('[data-kpick-x]')) { w.remove(); return; }
      var b = e.target.closest('[data-kpick]'); if (!b) return;
      var p = list[+b.dataset.kpick]; w.remove();
      if (p && window.PK_HOST) window.PK_HOST.shareTo(openChatId, p);
      paintChat();
    });
  }
  function push(id, msg) {
    var st = state();
    msg.day = msg.day || gameDay();
    (st.msgs[id] = st.msgs[id] || []).push(msg);
    S().save(KEY, st);
    if (msg.from !== 'me' && S().buzzMessage) S().buzzMessage();   // 收到訊息：震一下
  }

  // 關鍵字自動回覆：訊息包含任一個 keyword → 依序送出 reply
  //   random: true = 從 reply 裡隨機挑一則傳（傳過的不再傳，記在 riiiize-kakao 的 kwUsed；全部傳完就不再觸發）
  var typing = {};   // 正在顯示「輸入中」的聊天室
  // 「輸入中」要顯示多久：看字數（和每晚聊天一樣）
  function typingMs(line) { var t = line && typeof line === 'object' ? line.text : line; return 900 + Math.min(1600, String(t || '').length * 40); }
  function setTyping(id, on) {
    typing[id] = on;
    if (openChatId === id) paintChat();
  }
  function scheduleReply(f, text) {
    var lower = text.toLowerCase(), lines = null, rule = null;
    (f.replies || []).some(function (r) {
      if (r.flag && !S().hasFlag(r.flag)) return false;
      if (!ok(r.if)) return false;
      var kws = r.keywords || [];
      var hit = !kws.length || kws.some(function (k) { return k && lower.indexOf(String(k).toLowerCase()) >= 0; });
      if (hit && (r.exclude || []).some(function (k) { return lower.indexOf(String(k).toLowerCase()) >= 0; })) hit = false;
      if (hit && r.random) {
        // random：從 reply 裡隨機挑一則（傳過的不再傳；全部傳過 → 這條不算，往下找／預設回覆）
        var all = [].concat(r.reply || []), rk = f.id + '|' + [].concat(r.keywords || []).join('/'), st0 = state();
        var used = ((st0.kwUsed = st0.kwUsed || {})[rk] = st0.kwUsed[rk] || []);
        var left = all.map(function (_, j) { return j; }).filter(function (j) { return used.indexOf(j) < 0; });
        if (!left.length) return false;
        var pick = left[Math.floor(Math.random() * left.length)];
        used.push(pick); S().save(KEY, st0);
        rule = r; lines = [].concat(all[pick]); fx(r.effects);   // 一個選項也可以是好幾則：["…", "…"]
        return true;
      }
      if (hit) { rule = r; lines = [].concat(r.reply || []); fx(r.effects); }
      return hit;
    });
    if (!lines) {
      // 預設回覆：同一天（遊戲日）只回一次，之後沒打到關鍵字就不回
      var st = state(), day = gameDay();
      st.defDay = st.defDay || {};
      if (st.defDay[f.id] === day) {
        // 同一天又沒打到：missReplies（SORT「之後再沒打到」）隨機挑一句；沒寫 = 不回（和原本一樣）
        var miss = [].concat(f.missReplies || []);
        if (!miss.length) return;
        lines = [miss[Math.floor(Math.random() * miss.length)]];
        runReply(f, null, lines);
        return;
      }
      lines = [].concat(f.defaultReply || []);
      if (lines.length) { st.defDay[f.id] = day; S().save(KEY, st); }
    }
    runReply(f, rule, lines);
  }
  // 回覆：rule.read = 秒讀、rule.typing = 輸入中的時間；lines = 依序傳來的訊息
  function runReply(f, rule, lines) {
    var wait = 1500;
    if (rule && rule.read) {
      // 秒讀：玩家剛傳的訊息旁的「1」消失
      setTimeout(function () {
        var st = state(), mine = (st.msgs[f.id] || []).filter(function (m) { return m.from === 'me'; });
        if (mine.length) { mine[mine.length - 1].read = true; S().save(KEY, st); }
        if (openChatId === f.id) paintChat();
      }, 400);
      wait = 900;
    }
    if (rule && rule.typing) {
      // 輸入中：照 typing 的時間輪流顯示／消失
      var t = wait;
      rule.typing.forEach(function (ms, k) {
        var on = k % 2 === 0;
        setTimeout(function () { setTyping(f.id, on); }, t);
        t += ms;
      });
      setTimeout(function () { setTyping(f.id, false); }, t);
      wait = t;
    }
    // 每一則傳來之前都先顯示「輸入中」（時間看字數）；rule.typing 寫了 = 第一則照它的時間；玩家自己的（from: "me"）不用
    var k = 0;
    (function nextLine(delay, typed) {
      if (k >= lines.length) return;
      var line = lines[k++];
      var who = line && line.from === 'me' ? 'me' : f.group ? ((line && line.from) || (f.members[0] || {}).id) : 'them';
      setTimeout(function () {
        if (who === 'me' || typed) { deliver(); return; }
        setTyping(f.id, f.group ? who : true);
        setTimeout(function () { setTyping(f.id, false); deliver(); }, typingMs(line));
      }, delay);
      function deliver() {
        // 回覆可以寫字串，或 { from: "好友id", text: "..." }（群組用來指定誰回）
        var from = line && line.from === 'me' ? 'me' : f.group ? ((line && line.from) || (f.members[0] || {}).id) : 'them';   // from: "me" = 玩家自己再說一句
        var msg = { from: from, time: (line && typeof line === 'object' && line.time) || nowTime() };
        if (line && typeof line === 'object') { if (line.image) msg.image = line.image; if (line.video) msg.video = line.video; if (line.voice) { msg.voice = line.voice; msg.voiceLen = line.voiceLen; msg.voiceText = line.voiceText; } if (line.clue) msg.clue = line.clue; msg.text = line.text; } else msg.text = line;
        push(f.id, msg);
        if (line && typeof line === 'object' && line.flag) S().setFlag(line.flag);   // 這句回覆傳來時記錄旗標
        if (openChatId === f.id && location.hash.indexOf('#/kakao/chat/') === 0) { paintChat(); paintChoices(); }
        else {
          var st = state(); st.unread[f.id] = unreadOf(f) + 1; S().save(KEY, st);
          if (location.hash.indexOf('#/kakao') === 0) route(current);
        }
        nextLine(500, false);
      }
    })(wait, !!(rule && rule.typing));
  }

  /* ---- 每日聊天（data.js 的 kakao.dayChats）：那天的主線劇情結束後，自動打開聊天室跑一段聊天 ----
   * 由 js/plan.js 在晚上呼叫；聊天進行中不能離開聊天室；聊完：
   *   不能用手機的日子 → 最後一則出現後自動進入下一天（等 endWait 毫秒，不寫 = 1.5 秒；沒有「繼續」按鈕）
   *   能用手機的日子（星期日）→ 直接自由使用手機
   * 進度存在 riiiize-kakao 的 dayChat（重新整理會從中斷的地方繼續） */
  var dc = null;   // { def, room, i, ask, done, free }
  // 每段聊天的 id：寫了 id 用 id（同一天好幾段時要寫），沒寫用日期
  function dcId(def) { return def.id || def.date; }
  function dayChatKey(def) { return 'daychat_' + dcId(def); }
  var dcStarts = [];   // 除錯用：開始過的每日聊天（id）
  function dayChatStart(def, done, free) {
    dcStarts.push(dcId(def));
    var st = state(); st.dayChat = st.dayChat || {};
    dc = { def: def, room: def.room, i: st.dayChat[dcId(def)] || 0, ask: null, done: done, free: free, last: Date.now() };
    // intro：在觸發的地方（例如正在看的照片）先用劇情對話框播一段（背景 = 變暗的手機畫面），播完才打開聊天室
    if (def.intro && dc.i === 0 && window.STORY && !dc.introDone) {
      var me = dc;
      setTimeout(function () {
        window.STORY.play(def.intro, function () { if (dc !== me) return; me.introDone = true; me.last = Date.now(); dayChatOpen(def); }, null, 'phone-dim');
      }, 300);
      return;
    }
    dayChatOpen(def);
  }
  function dayChatOpen(def) {
    var st = state();
    // before：這天稍早就傳來的訊息（例如早上 10:16 的邀請），打開聊天室時已經在裡面（寫 time，例如 "上午 10:16"）
    if (def.before && !(st.dayBefore || {})[dcId(def)]) {
      var f0 = friend(def.room);
      st.msgs[def.room] = st.msgs[def.room] || [];
      def.before.forEach(function (m) {
        st.msgs[def.room].push({ from: f0 && f0.group ? (m.from || (f0.members[0] || {}).id) : 'them', text: m.text, image: m.image, video: m.video, voice: m.voice, voiceLen: m.voiceLen, voiceText: m.voiceText, time: m.time || nowTime(), day: gameDay() });
      });
      st.dayBefore = st.dayBefore || {}; st.dayBefore[dcId(def)] = 1;
      S().save(KEY, st);
    }
    // dark：先全暗 1 秒，再漸漸亮起來進入這段（例如 9/7 KTV 群組聊完 → 客服小精靈）
    var dark = null;
    if (def.dark && dc.i === 0) {
      dark = document.createElement('div');
      dark.className = 'kk-dark';
      document.getElementById('phone').appendChild(dark);
    }
    // 用「取代」打開聊天室：不留在上一頁的紀錄裡，聊完按返回 = 回到 KakaoTalk 聊天列表（不會回到前一段強制聊天）
    S().replaceHash('#/kakao/chat/' + encodeURIComponent(def.room));
    function lightUp() { if (!dark) return; dark.classList.add('out'); var d = dark; dark = null; setTimeout(function () { d.remove(); }, 900); }
    setTimeout(function () { lightUp(); dayChatNext(); }, def.dark ? 1000 : 800);
  }
  // 保險：訊息都傳完了（包括選項之後的回覆）、超過 8 秒沒有動靜（計時器沒有觸發）→ 直接收尾，避免停在聊天室不換天
  setInterval(function () {
    if (!dc || dc.ask || dc.replying || dc.i < (dc.def.steps || []).length) return;
    if (Date.now() - (dc.last || 0) < 8000) return;
    dayChatEnd();
  }, 1000);
  function dayChatSave() { if (dc) dc.last = Date.now(); var st = state(); st.dayChat = st.dayChat || {}; st.dayChat[dcId(dc.def)] = dc.i; S().save(KEY, st); }
  function dayChatPaint() { if (openChatId === dc.room) { paintChat(); paintChoices(); } }
  function dayChatNext() {
    if (!dc) return;
    var steps = dc.def.steps || [];
    while (dc.i < steps.length) {
      var s = steps[dc.i];
      if (!ok(s.if)) { dc.i++; continue; }
      if (s.choices) { dc.ask = s; dayChatPaint(); return; }   // 等玩家選、按送出
      if (s.effects) fx(s.effects);
      if (s.flag) [].concat(s.flag).forEach(function (fl) { S().setFlag(fl); });
      if (s.text == null && !s.image && !s.video && !s.voice) { dc.i++; dayChatSave(); if (s.wait) { dc.last = Date.now() + s.wait; setTimeout(dayChatNext, s.wait); return; } continue; }
      dayChatIncoming(s, function () { dc.i++; dayChatSave(); setTimeout(dayChatNext, 500); });
      return;
    }
    dayChatEnd();
  }
  // 對方傳來一則：先顯示「輸入中」，再出現訊息
  //   dc.pending = 還沒傳出來的這一則；計時器沒有觸發時，下面的保險會直接把它傳出來（只會傳一次）
  function dayChatIncoming(s, next) {
    dc.last = Date.now();
    var f = friend(dc.room), from = s.from === 'me' ? 'me' : f && f.group ? (s.from || (f.members[0] || {}).id) : 'them', mine = dc, sent = false;
    // 選項的回覆寫 from: "me" = 玩家自己接著再說一句（不顯示「輸入中」，稍等一下就出現）
    if (from === 'me') {
      var pm = { at: Date.now(), go: function () { meGo(); }, ms: s.wait || 700 };
      var meGo = function () {
        if (sent || dc !== mine) return; sent = true;
        if (dc.pending === pm) dc.pending = null;
        var mm = { from: 'me', time: s.time || nowTime() };
        if (s.text != null) mm.text = s.text;
        if (s.image) mm.image = s.image;
        if (s.video) mm.video = s.video;
        if (s.voice) { mm.voice = s.voice; if (s.voiceLen) mm.voiceLen = s.voiceLen; if (s.voiceText) mm.voiceText = s.voiceText; }
        push(dc.room, mm);
        dc.last = Date.now();
        dayChatPaint();
        next();
      };
      dc.pending = pm;
      setTimeout(meGo, s.wait || 700);
      return;
    }
    function deliver() {
      if (sent || dc !== mine) return; sent = true;
      if (dc.pending === pend) dc.pending = null;
      typing[dc.room] = false;
      var msg = { from: from, time: s.time || nowTime() };   // 步驟寫了 time（例如 "下午 9:30"）= 用那個時間
      if (s.text != null) msg.text = s.text;
      if (s.image) msg.image = s.image;
      if (s.video) msg.video = s.video;   // 影片訊息
      if (s.voice) { msg.voice = s.voice; if (s.voiceLen) msg.voiceLen = s.voiceLen; if (s.voiceText) msg.voiceText = s.voiceText; }   // 語音訊息
      if (s.clue) msg.clue = s.clue;
      push(dc.room, msg);
      dc.last = Date.now();
      dayChatPaint();
      next();
    }
    var pend = { at: Date.now(), go: deliver, ms: (s.wait || 300) + (s.typing != null ? s.typing : 900 + Math.min(1600, String(s.text || '').length * 40)) };
    dc.pending = pend;
    setTimeout(function () {
      if (sent || dc !== mine) return;
      setTyping(dc.room, f && f.group ? from : true);
      setTimeout(deliver, s.typing != null ? s.typing : 900 + Math.min(1600, String(s.text || '').length * 40));
    }, s.wait || 300);
  }
  // 保險：聊天途中（不是在等玩家選）超過預定時間 5 秒還沒有動靜 → 直接傳出卡住的那一則／接著跑下一則
  setInterval(function () {
    if (!dc || dc.ask) return;
    var now = Date.now();
    if (dc.pending) { if (now - dc.pending.at > dc.pending.ms + 5000) dc.pending.go(); return; }
    if (dc.replying || dc.i >= (dc.def.steps || []).length) return;
    if (window.STORY && window.STORY.playing && window.STORY.playing()) { dc.last = now; return; }   // 開頭的劇情（intro）還在播
    if (now - (dc.last || 0) > 6000) { dc.last = now; dayChatNext(); }
  }, 1000);
  // 玩家選了一個選項、按了送出：套用效果、旗標，對方照 reply 回覆後接著往下
  function dayChatChose(o) {
    fx(o.effects);
    [].concat(o.flag || []).forEach(function (fl) { S().setFlag(fl); });
    dc.ask = null; dc.i++; dayChatSave();
    pick(null); dayChatPaint();
    var lines = [].concat(o.reply || []).map(function (l) { return typeof l === 'string' ? { text: l } : l; }), k = 0;
    dc.replying = true;   // 回覆還沒傳完：不能收尾
    (function one() {
      if (!dc) return;
      if (k >= lines.length) { dc.replying = false; dc.last = Date.now(); setTimeout(dayChatNext, 400); return; }
      dayChatIncoming(lines[k++], one);
    })();
  }
  function dayChatEnd() {
    var d = dc;
    S().setFlag(dayChatKey(d.def));
    dc = null;
    // 聊完：玩家傳的訊息都變成已讀（「1」、群組的未讀人數消失）；寫 readAtEnd: false 就不會
    if (d.def.readAtEnd !== false) {
      var stR = state();
      (stR.msgs[d.room] || []).forEach(function (m) { if (m.from === 'me') m.read = true; });
      S().save(KEY, stR);
    }
    // 星期日：聊完直接自由使用手機（返回鍵回來了）；其他日子：最後一則出現後等 endWait 毫秒（不寫 = 1.5 秒）自動進入下一天
    if (!d.free) { dcAfter = d.done; dcRoom = d.room; }
    if (openChatId === d.room) renderChat(d.room);
    if (d.free) { d.done(); return; }
    var fn = d.done;
    setTimeout(function () { if (dcAfter !== fn) return; dcAfter = null; dcRoom = null; fn(); }, d.def.endWait != null ? d.def.endWait : 1500);
  }
  var dcAfter = null;
  // 每日聊天進行中：離開聊天室 → 拉回來
  window.addEventListener('hashchange', function () {
    var want = (dc || dcAfter) && '#/kakao/chat/' + encodeURIComponent((dc || {}).room || dcRoom);
    if (want && location.hash !== want) location.hash = want;
  });
  var dcRoom = null;

  /* ---- 即時訊息（data.js 的 kakao.live）：達成某個旗標後，過幾秒對方自己傳訊息來 ----
     { id, when: "旗標", delay: 毫秒, room: "聊天室 id", from: "誰傳", text: "…", unlessReplied: true }
     unlessReplied = 玩家在那個聊天室回過話就不傳
     after: "即時訊息 id", noReplyDays: 2 = 追問：那則傳來之後，玩家過了 2 天（遊戲裡）都沒在這個聊天室回話才傳；回了就不傳 */
  var voiceAu = null, voiceBtn = null;   // 正在播的語音訊息
  window.addEventListener('hashchange', function () { if (voiceAu && location.hash.indexOf('#/kakao/chat/') !== 0) voiceAu.pause(); });
  var liveTyping = {};   // 即時訊息：正在顯示「輸入中」的（id → 開始的時間）
  // 會收回的訊息（即時訊息寫 unsend: 秒數）：傳來後過幾秒變成「已收回訊息」
  //   收回前在聊天室裡看到 → 記「看過」kkmsg_<即時訊息 id>（條件「看了某個東西幾次」）＋旗標 kkseen_<id>
  function unsendTick() {
    var st = state(), now = Date.now(), hit = false;
    Object.keys(st.msgs).forEach(function (room) {
      (st.msgs[room] || []).forEach(function (m) {
        if (!m.unsend || m.recalled || now - (m.at || 0) < m.unsend * 1000) return;
        m.recalled = true; ['text', 'link', 'linkTitle', 'linkSite', 'image', 'video', 'voice', 'voiceLen', 'voiceText'].forEach(function (k) { delete m[k]; });
        hit = room;
      });
    });
    if (hit === false) return;
    S().save(KEY, st);
    if (openChatId != null && location.hash.indexOf('#/kakao/chat/') === 0) paintChat();
    else if (location.hash.indexOf('#/kakao') === 0 && !openChatId) route(current);
  }
  function markSeen(f) {
    if (location.hash.indexOf('#/kakao/chat/') !== 0) return;
    (state().msgs[f.id] || []).forEach(function (m) {
      if (!m.unsend || m.recalled || !m.uid || S().hasFlag('kkseen_' + m.uid)) return;
      S().setFlag('kkseen_' + m.uid);
      if (S().mark) S().mark('kkmsg_' + m.uid);
    });
  }
  // 換天（睡覺）：前一天聊到一半的即時訊息自動放棄——還在等時間、等輸入中的不會再傳；
  // 因為某則即時訊息才出現、還沒回的回覆選項也收掉（聊天室停在玩家回到的地方）。之後新的即時訊息照常出現。
  // 追問（after）本來就是隔幾天才傳，不算在內。
  function dropUnfinished(st) {
    var evs = K().live || [], flags = {};
    st.fired = st.fired || {}; st.usedChoices = st.usedChoices || {};
    evs.forEach(function (ev) {
      if (ev.flag && (st.sent || {})[ev.id]) flags[ev.flag] = 1;
      if (st.fired[ev.id] || ev.after) return;
      var need = ev.when ? [].concat(ev.when) : [], key = need.indexOf('phone_unlocked') >= 0 ? 'u:' + ev.id : need.join('+');
      if ((st.since || {})[key] || liveTyping[ev.id]) { st.fired[ev.id] = 1; delete liveTyping[ev.id]; setTyping(ev.room, false); }
    });
    var fl = Object.keys(flags);
    if (fl.length) (K().friends || []).concat(K().groups || []).forEach(function (f) {
      (f.choices || []).forEach(function (c) {
        if (!c.id || c.id in st.usedChoices || !ok(c.if)) return;
        var js = JSON.stringify(c.if || '');
        if (fl.some(function (x) { return js.indexOf('"' + x + '"') >= 0; })) st.usedChoices[c.id] = -1;   // -1 = 沒回就過了這天
      });
    });
  }
  function liveTick() {
    if (S()) unsendTick();
    if (!S()) return;
    var st = state(), now = Date.now(), changed = false, gd = gameDay();
    if (st.liveDay == null) { st.liveDay = gd; changed = true; }
    else if (gd !== st.liveDay) { if (gd > st.liveDay) dropUnfinished(st); st.liveDay = gd; changed = true; }
    var evs = K().live || [];
    if (!evs.length) { if (changed) S().save(KEY, st); return; }
    st.fired = st.fired || {}; st.since = st.since || {};
    evs.forEach(function (ev) {
      // when 可以寫一個旗標，或好幾個（全部達成才算）；unless = 有這個旗標就不傳
      var need = ev.when ? [].concat(ev.when) : [], key = need.join('+');
      if (st.fired[ev.id] || !need.every(S().hasFlag) || !ok(ev.if)) return;
      if (ev.after) {
        var sa = (st.sentAt || {})[ev.after]; if (!sa) return;   // 前一則還沒傳來
        if ((st.msgs[sa.room] || []).slice(sa.n).some(function (m) { return m.from === 'me'; })) { st.fired[ev.id] = 1; changed = true; return; }   // 玩家回了 → 不追問
        if (gameDay() - sa.day < (ev.noReplyDays || 1)) return;
      }
      // 解鎖手機（phone_unlocked）：手機鎖著就先不算；從這一次解鎖（或在用手機時條件剛成立）那一刻開始算秒數，每一則各自算
      if (need.indexOf('phone_unlocked') >= 0) {
        var ph = document.getElementById('phone');
        if (ph && ph.classList.contains('locked')) return;
        key = 'u:' + ev.id;
      }
      if (!st.since[key]) { st.since[key] = now; changed = true; }
      if (now - st.since[key] < (ev.delay || 0)) return;
      // 正在看那個聊天室：先顯示「輸入中」一下子才傳來（不會傳的就不顯示）
      var willSend = !(ev.unlessReplied && (st.msgs[ev.room] || []).some(function (m) { return m.from === 'me'; })) && !(ev.unless && S().hasFlag(ev.unless)) && !(ev.unlessSent && (st.sent || {})[ev.unlessSent]);
      var looking = openChatId === ev.room && location.hash.indexOf('#/kakao/chat/') === 0;
      if (willSend && (looking || liveTyping[ev.id])) {
        var fr = friend(ev.room);
        if (!liveTyping[ev.id]) { liveTyping[ev.id] = now; setTyping(ev.room, fr && fr.group ? (ev.from || true) : true); return; }
        if (looking && now - liveTyping[ev.id] < typingMs(ev)) return;
        delete liveTyping[ev.id]; setTyping(ev.room, false);
      }
      st.fired[ev.id] = 1; changed = true;
      var replied = (st.msgs[ev.room] || []).some(function (m) { return m.from === 'me'; });
      if (ev.unlessReplied && replied) return;
      if (ev.unless && S().hasFlag(ev.unless)) return;
      st.sent = st.sent || {};
      if (ev.unlessSent && st.sent[ev.unlessSent]) return;   // 某則即時訊息已經傳過就不傳
      st.sent[ev.id] = 1;
      // kakao.dropOldChoices: true = 新的即時訊息傳來時，那個聊天室還沒回的回覆選項收掉（舊的訊息不能再回）
      if (K().dropOldChoices) { st.usedChoices = st.usedChoices || {}; ((friend(ev.room) || {}).choices || []).forEach(function (c) { if (c.id && !(c.id in st.usedChoices) && ok(c.if)) st.usedChoices[c.id] = -1; }); }
      if (ev.flag) S().setFlag(ev.flag);   // 傳來時記錄旗標（例如讓下一組選項出現）
      var msg = { from: ev.from || 'them', time: ev.time || nowTime() };
      ['text', 'link', 'linkTitle', 'linkSite', 'image', 'video', 'voice', 'voiceLen', 'voiceText', 'clue', 'recalled'].forEach(function (k) { if (ev[k]) msg[k] = ev[k]; });   // recalled: true = 收回的訊息
      if (ev.unsend > 0 && !msg.recalled) { msg.unsend = +ev.unsend; msg.uid = ev.id; msg.at = Date.now(); }   // unsend: 幾秒後自動收回
      msg.day = gameDay();
      (st.msgs[ev.room] = st.msgs[ev.room] || []).push(msg);
      st.sentAt = st.sentAt || {}; st.sentAt[ev.id] = { room: ev.room, n: st.msgs[ev.room].length, day: gameDay() };   // 追問用：傳來的時候
      if (S().buzzMessage) S().buzzMessage();   // 即時訊息：震一下
      var viewing = openChatId === ev.room && location.hash.indexOf('#/kakao/chat/') === 0;
      if (!viewing) st.unread[ev.room] = (st.unread[ev.room] != null ? st.unread[ev.room] : ((friend(ev.room) || {}).unread || 0)) + 1;
      S().save(KEY, st);
      if (viewing) { paintChat(); paintChoices(); }   // 這則傳來時記的旗標可能讓回覆選項出現
      else {
        if (location.hash.indexOf('#/kakao') === 0 && !openChatId) route(current);
        banner(friend(ev.room), ev);
      }
      changed = false;
    });
    if (changed) S().save(KEY, st);
  }
  setInterval(liveTick, 1000);
  // 事件規則（js/rules.js 的手機動作 kakao）：對方現在傳一則訊息來（和即時訊息一樣：未讀、震動、橫幅）
  function pushMsg(room, ev) {
    var f = friend(room); if (!f || !ev) return false;
    var st = state(), msg = { from: ev.from || 'them', time: ev.time || nowTime(), day: gameDay() };
    ['text', 'link', 'linkTitle', 'linkSite', 'image', 'video', 'voice', 'voiceLen', 'voiceText'].forEach(function (k) { if (ev[k]) msg[k] = ev[k]; });
    (st.msgs[room] = st.msgs[room] || []).push(msg);
    var viewing = openChatId === room && location.hash.indexOf('#/kakao/chat/') === 0;
    if (!viewing) st.unread[room] = (st.unread[room] != null ? st.unread[room] : (f.unread || 0)) + 1;
    S().save(KEY, st);
    if (S().buzzMessage) S().buzzMessage();
    if (viewing) { paintChat(); paintChoices(); }
    else { if (location.hash.indexOf('#/kakao') === 0 && !openChatId) route(current); banner(f, ev); }
    return true;
  }
  // 給通話（kakaocall.js）用
  window.SOSHO_KAKAO = {
    push: pushMsg,
    // 相簿分享（js/engine-host.js）：可以傳的聊天室（群組在前；不是成員的好友不列）
    shareTargets: function () {
      return groups().filter(function (g) { return g.members.length; }).concat((K().friends || []).filter(function (f) { return f.cast && (f.if == null || ok(f.if)); }))
        .map(function (f) { return { id: f.id, name: f.name, avatar: f.avatar || ((K().castAvatar || {})[f.cast]) || '' }; });
    },
    // 把相簿的照片／影片傳到聊天室；people = 照片裡有誰（成員 id）→ 照 kakao.shareReplies 回覆
    //   單人：照片裡有他 → 他的那句；沒有 → other（？）
    //   群組：照片裡有的成員各回自己那句；一個都沒有 → 第一位成員回 other
    //   照片自己寫了 shareReplies（SORT：相簿那張照片的「傳給成員時的回覆」）→ 先用那張的
    //   傳過 → 記「看過」sendphoto_<照片 id 或檔名>（條件「看了某個東西幾次」→ 傳給成員的照片）＋旗標 sendphoto_<…>_<聊天室>
    shareMedia: function (id, src, people, p) {
      var f = friend(id); if (!f || !src) return false;
      people = people || [];
      var msg = { from: 'me', time: nowTime() };
      if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(src)) msg.video = src; else msg.image = src;
      push(f.id, msg);
      var pk = (p && p.id) || String(src).split('/').pop().replace(/\.\w+$/, '');
      if (S().mark) S().mark('sendphoto_' + pk);
      S().setFlag('sendphoto_' + pk + '_' + f.id);
      var R = Object.assign({}, K().shareReplies || {}, (K().photoReplies || {})[pk] || {}, (p && p.shareReplies) || {}), other = R.other != null ? R.other : '？', has = function (c) { return c && people.indexOf(c) >= 0; }, lines;
      if (f.group) {
        lines = f.members.filter(function (m) { return has(m.cast); }).map(function (m) { return { from: m.id, text: R[m.cast] || other }; });
        if (!lines.length) lines = [{ from: (f.members[0] || {}).id, text: other }];
      } else lines = [has(f.cast) ? (R[f.cast] || other) : other];
      runReply(f, null, lines);
      return true;
    },
    friend: function (id) { return friend(id); },
    // 劇情裡收到訊息（js/story.js 的 { phone }）：直接放進聊天室、算未讀（KakaoTalk 圖示會出現紅點）
    inject: function (room, msgs) {
      var st = state(), f = friend(room);
      if (!f) return;
      st.msgs[room] = st.msgs[room] || [];
      (msgs || []).forEach(function (m) {
        st.msgs[room].push({ from: f.group ? (m.from || (f.members[0] || {}).id) : 'them', text: m.text, image: m.image, video: m.video, voice: m.voice, voiceLen: m.voiceLen, voiceText: m.voiceText, time: m.time || nowTime(), day: gameDay() });
      });
      st.unread[room] = unreadOf(f) + (msgs || []).length;
      S().save(KEY, st);
    },
    // 每日聊天（js/plan.js）：今天有沒有、開始跑
    dayChatFor: function (md) {
      return (K().dayChats || []).filter(function (c) { return c.date === md && ok(c.if) && !S().hasFlag(dayChatKey(c)); })[0] || null;
    },
    dayChat: function (def, done, free) { dayChatStart(def, done, free); },
    dayChatOk: function (def) { return ok(def.if); },   // 這段聊天的條件成立嗎（js/plan.js 一天的順序用）
    dayChatDone: function (def) { return S().hasFlag(dayChatKey(def)); },
    dayChatting: function () { return !!(dc || dcAfter); },
    // 除錯用：每日聊天的內部狀態（自動測試卡住時印出來）
    dayChatDebug: function () { return { dc: dc && { room: dc.room, i: dc.i, ask: !!dc.ask, id: dcId(dc.def), steps: (dc.def.steps || []).length }, after: !!dcAfter, room: dcRoom, starts: dcStarts }; },
    // 鎖定畫面的通知：有未讀的聊天室 → [{ id, title, text, time, count }]（最新的在前）
    // 鎖定畫面的通知：每一則未讀訊息各一張（不疊在一起）→ [{ id, title, text, time }]，新的在前
    unreadList: function () {
      var rooms = groups().concat(K().friends || []).filter(function (f) { return f.if == null || ok(f.if); }), t = TX(), out = [];
      rooms.filter(function (f) { return unreadOf(f) > 0; }).sort(function (a, b) { return lastTime(b) - lastTime(a); }).forEach(function (f) {
        var msgs = messagesOf(f).filter(function (m) { return m.from !== 'me' && !m.date && (m.text || m.image || m.video || m.voice || m.call || m.link || m.expired || m.recalled); });
        msgs.slice(-unreadOf(f)).reverse().forEach(function (m) {   // 這個聊天室的未讀訊息（新的在前）
          var who = f.group ? (findFriend(m.from) || {}).name : '';
          var text = F(m.text, m.from) || (m.link ? linkInfo(m).title : m.call ? (m.duration ? t.voiceCall || '語音通話' : t.missedCall || '未接來電')
            : (m.video || m.expired === 'video') ? t.videoLabel || '影片' : (m.image || m.expired) ? t.photoLabel || '照片' : m.recalled ? t.recalledText || '已收回訊息' : m.voice ? t.voiceLabel || '語音訊息' : '');
          out.push({ id: f.id, title: f.group ? (who ? who + ' · ' : '') + f.name : f.name, text: text, time: m.time || '' });
        });
      });
      return out;
    },
    replied: function (id) { return (state().msgs[id] || []).some(function (m) { return m.from === 'me'; }); },
    // 已讀不回：玩家最後一次回話之後，對方第一則傳來的訊息過了幾天（遊戲裡）；玩家回了（或對方沒傳）= null
    noReplyDays: function (id) {
      var ms = state().msgs[id] || [], i = ms.length - 1;
      while (i >= 0 && ms[i].from !== 'me') i--;
      for (var j = i + 1; j < ms.length; j++) if (ms[j].day) return gameDay() - ms[j].day;
      return null;
    },
    // 通話結束 → 聊天室多一則通話紀錄；對方打來沒接的算未讀
    addCall: function (id, msg) {
      var st = state();
      msg.time = nowTime(); msg.day = gameDay();
      (st.msgs[id] = st.msgs[id] || []).push(msg);
      var viewing = openChatId === id && location.hash.indexOf('#/kakao/chat/') === 0;
      if (msg.from !== 'me' && !msg.duration && !viewing) st.unread[id] = (st.unread[id] != null ? st.unread[id] : ((friend(id) || {}).unread || 0)) + 1;
      S().save(KEY, st);
      if (viewing) paintChat();
      else if (location.hash.indexOf('#/kakao') === 0) route(current);
    }
  };

  // 通知橫幅（和 iPhone 一樣從上面滑下來）：頭貼（群組用群組頭像）＋傳訊息的人＋內容；點了打開聊天室
  var bannerTimer = null;
  function banner(f, ev) {
    if (!f) return;
    if (document.getElementById('lock')) return;   // 手機鎖著：不跳橫幅，直接變成鎖定畫面上的通知
    if (window.STORY && window.STORY.playing() && !(window.STORY.lookup && window.STORY.lookup())) return;   // 劇情進行中：不打斷（訊息照樣收到，變成未讀）
    var phone = document.getElementById('phone'), old = document.getElementById('kk-banner');
    if (!phone) return;
    if (phone.classList.contains('hub-on')) return;   // 主畫面型遊戲停在主畫面：不跳橫幅（進手機才看得到，訊息變成未讀）
    if (old) old.remove();
    var who = f.group ? (findFriend(ev.from) || {}).name || f.name : f.name;
    var el = document.createElement('a');
    el.id = 'kk-banner'; el.className = 'kk-banner';
    el.href = '#/kakao/chat/' + encodeURIComponent(f.id);
    el.innerHTML = roomAvatar(f, 'kk-banner-av') +
      '<small class="kk-banner-now">' + esc(TX().now || '現在') + '</small>' +
      '<span class="kk-banner-txt"><b>' + esc(who) + '</b><span>' + esc(ev.text || (ev.link ? TX().linkNotice || '傳送了一條連結' : ev.voice ? TX().voiceLabel || '語音訊息' : ev.video ? TX().videoLabel || '影片' : ev.image ? TX().photoLabel || '照片' : '')) + '</span></span>';
    phone.appendChild(el);
    void el.offsetWidth; el.classList.add('show');
    function hide() {
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 400);
    }
    el.addEventListener('click', function () { clearTimeout(bannerTimer); hide(); });
    // 往上滑也能收起來
    var y0 = null;
    el.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchmove', function (e) { if (y0 !== null && e.touches[0].clientY - y0 < -15) { y0 = null; clearTimeout(bannerTimer); hide(); } }, { passive: true });
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hide, 4500);
  }

  var current = [];
  function route(parts) {
    current = parts;
    openChatId = null; picked = null;
    if (parts[0] === 'chat' && parts[1]) renderChat(parts[1]);
    else renderChats();
  }

  // 群組的聊天室成員（和 KakaoTalk 一樣從右邊滑出來）：自己在最上面，點成員打開和他的聊天室
  function me() {
    var pl = S().load('riiiize-player', null) || {};
    return { name: pl.name || TX().meName || '我', avatar: pl.avatar || 'images/default_avatar.png' };
  }
  function openMembers(f) {
    var t = TX(), m = me(), d = document.createElement('div');
    d.className = 'kk-drawer';
    d.innerHTML = '<div class="kk-drawer-bg" data-kdclose></div>' +
      '<div class="kk-drawer-panel">' +
        '<div class="kk-drawer-head"><b>' + esc(t.membersTitle || '聊天室成員') + '</b><span>' + (f.members.length + 1) + '</span></div>' +
        '<div class="kk-drawer-list">' +
          '<div class="kk-mem"><img src="' + esc(m.avatar) + '" alt=""><b>' + esc(m.name) + '</b><i class="kk-me-tag">' + esc(t.meTag || '我') + '</i></div>' +
          f.members.map(function (x) {
            return '<button type="button" class="kk-mem" data-kprof="' + esc(x.id) + '"><img src="' + esc(x.avatar) + '" alt=""><b>' + esc(x.name) + '</b></button>';
          }).join('') +
        '</div>' +
      '</div>';
    S().$('#kakao-overlay').appendChild(d);
    void d.offsetWidth; d.classList.add('show');
  }
  function closeMembers() {
    var d = document.querySelector('.kk-drawer');
    if (!d) return;
    d.classList.remove('show');
    setTimeout(function () { d.remove(); }, 250);
  }
  window.addEventListener('hashchange', function () {
    var d = document.querySelector('.kk-drawer'); if (d) d.remove();
    var p = document.querySelector('.kk-prof'); if (p) p.remove();
  });

  /* ---- 好友的個人檔案（和 KakaoTalk 一樣）：大頭照、名字、1:1 聊天、語音通話；名字旁的筆可以改備註 ---- */
  function openProfile(id) {
    var f = findFriend(id);
    if (!f) return;
    var old = document.querySelector('.kk-prof'); if (old) old.remove();
    var t = TX(), p = document.createElement('div');
    p.className = 'kk-prof';
    function paint(editing) {
      p.innerHTML =
        '<div class="kk-prof-bg' + (f.profileBg ? ' own' : '') + '" style="background-image:url(&quot;' + esc(f.profileBg || AV(f.avatar)) + '&quot;)"></div>' +   // profileBg = SORT 換的背景圖；沒有 = 頭貼模糊
        '<button type="button" class="kk-prof-x" data-kpclose aria-label="close">' + ICON.close + '</button>' +
        '<div class="kk-prof-main">' +
          '<img src="' + esc(AV(f.avatar)) + '" alt="">' +
          (editing
            ? '<form class="kk-prof-edit" autocomplete="off"><input name="n" maxlength="20" value="' + esc(f.name) + '" placeholder="' + esc(f._name || '') + '">' +
                '<button type="submit">' + esc(t.nickDone || '完成') + '</button></form>' +
              '<small>' + esc(t.nickHint || '設定的名稱只有你看得到；清空 = 恢復原本的名字') + '</small>'
            : '<b>' + esc(f.name) + (f.noNick ? '' : '<button type="button" class="kk-prof-pen" data-kpedit aria-label="edit">' + ICON.pen + '</button>') + '</b>' +
              heartHTML(f, 'big') +
              (f.status ? '<small>' + esc(F(f.status)) + '</small>' : '')) +
        '</div>' +
        '<div class="kk-prof-acts">' +
          '<a href="#/kakao/chat/' + encodeURIComponent(f.id) + '">' + ICON.chat + '<span>' + esc(t.profileChat || '1:1 聊天') + '</span></a>' +
          (f.noCall || !window.SOSHO_KAKAO_CALL ? '' : '<button type="button" data-kpcall>' + ICON.phone + '<span>' + esc(t.voiceCall || '語音通話') + '</span></button>') +
        '</div>';
      if (editing) {
        var form = p.querySelector('form'), inp = form.n;
        inp.focus(); inp.select();
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var st = state(), v = inp.value.trim();
          st.nick = st.nick || {};
          if (v && v !== f._name) st.nick[f.id] = v; else delete st.nick[f.id];
          S().save(KEY, st);
          K();   // 套用新的備註
          paint(false);
          refresh();
        });
      }
    }
    p.addEventListener('click', function (e) {
      if (e.target.closest('[data-kpclose]')) { p.classList.remove('show'); S().setDarkStatus(false); setTimeout(function () { p.remove(); }, 200); return; }
      if (e.target.closest('[data-kpedit]')) { paint(true); return; }
      if (e.target.closest('[data-kpcall]')) { p.remove(); window.SOSHO_KAKAO_CALL.start(f.id); return; }
    });
    paint(false);
    S().$('#kakao-overlay').appendChild(p);
    void p.offsetWidth; p.classList.add('show');
    S().setDarkStatus(true);
  }
  // 改了備註：重畫目前的畫面（聊天列表或聊天室的名字），個人檔案留著
  function refresh() {
    var p = document.querySelector('.kk-prof'), d = document.querySelector('.kk-drawer');
    if (p) p.remove(); if (d) d.remove();
    route(current);
    if (p) { S().$('#kakao-overlay').appendChild(p); S().setDarkStatus(true); }
  }

  document.addEventListener('click', function (e) {
    var app = document.getElementById('app-kakao');
    if (!app || !app.contains(e.target)) return;
    // 選項式回覆：點選項 → 放進輸入框（點別的就換掉）
    var ch = e.target.closest('[data-kchoice]');
    if (ch) {
      var set = activeChoices(friend(openChatId)), i = +ch.dataset.kchoice;
      if (set) pick({ i: i, o: set.options[i] });
      return;
    }
    // 通話：電話鍵或點通話紀錄 → 語音通話
    var kp = e.target.closest('[data-kprof]');
    if (kp && !e.target.closest('.kk-prof')) { openProfile(kp.dataset.kprof); return; }
    if (e.target.closest('[data-kmembers]') && openChatId) { openMembers(friend(openChatId)); return; }
    if (e.target.closest('[data-kdclose]')) { closeMembers(); return; }
    var kc = e.target.closest('[data-kcall]');
    if (kc && openChatId) { window.SOSHO_KAKAO_CALL.start(openChatId); return; }
    var back = e.target.closest('[data-kback]');
    if (back) {
      // 聊天室的返回：一律回到 KakaoTalk 主頁（聊天列表），不會回到前一個聊天室
      e.preventDefault();
      if (S().prevHash && S().prevHash() === '#/kakao') history.back(); else S().replaceHash('#/kakao');
      return;
    }
    if (e.target.closest('[data-kattach]')) { photoPicker(); return; }
    var vt = e.target.closest('[data-vtext]');
    if (vt) { var tb = vt.nextElementSibling; tb.hidden = !tb.hidden; return; }
    var vc = e.target.closest('[data-voice]');
    if (vc) {
      // 語音訊息：點一下播放，再點暫停；同時只播一則
      if (voiceAu && voiceBtn === vc) { if (voiceAu.paused) voiceAu.play(); else voiceAu.pause(); return; }
      if (voiceAu) { voiceAu.pause(); if (voiceBtn) voiceBtn.classList.remove('on'); }
      voiceAu = new Audio(vc.dataset.voice); voiceBtn = vc;
      voiceAu.onplay = function () { vc.classList.add('on'); }; voiceAu.onpause = voiceAu.onended = function () { vc.classList.remove('on'); };
      voiceAu.play().catch(function () {});
      if (S().mark) S().mark('voice_' + String(vc.dataset.voice).split('/').pop().replace(/\.\w+$/, ''));
      return;
    }
    var vd = e.target.closest('[data-video]');
    if (vd) {
      // 點影片 → 全螢幕播放（有聲音），點一下關閉
      var w = document.createElement('div');
      w.className = 'kk-viewer';
      w.innerHTML = '<video src="' + esc(vd.dataset.video) + '" playsinline autoplay controls></video>';
      w.onclick = function (ev) { if (ev.target.nodeName !== 'VIDEO') { w.remove(); S().setDarkStatus(false); } };
      S().$('#kakao-overlay').appendChild(w);
      S().setDarkStatus(true);
      return;
    }
    var ph = e.target.closest('[data-photo]');
    if (ph) {
      // 點照片 → 全螢幕檢視，點一下關閉
      var v = document.createElement('div');
      v.className = 'kk-viewer';
      v.innerHTML = '<img src="' + esc(ph.dataset.photo) + '" alt="">';
      v.onclick = function () { v.remove(); S().setDarkStatus(false); };
      S().$('#kakao-overlay').appendChild(v);
      S().setDarkStatus(true);
      return;
    }
  });

  (window.SOSHO_APPS = window.SOSHO_APPS || {}).kakao = route;
})();
