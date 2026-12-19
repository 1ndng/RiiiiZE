/* 設定（iPhone「設定」風格）
 *   #/settings         遊戲進度（第幾天）、存檔與讀檔、語言、重新開始
 *   #/settings/saves   存檔與讀檔：每天早上的自動存檔＋好幾格手動存檔（格數 = data.js 的 game.saveSlots）
 *   #/settings/people  人物資訊：六位成員的卡片（大頭照、生日、地點、好感度、關係階段、？？？故事）
 *   #/settings/clues   線索收集：每位成員找到幾個（●●○，不寫內容）
 *   #/settings/replay  劇情回想：看過的劇情分類列出，點一下重看（不改好感、旗標）
 *   #/settings/block   愛情線選擇：不想配對的人／組合（和第一次玩時選的一樣，點一下就存）
 *   #/settings/cg      CG 圖鑑：看過的 CG（目前是六位成員的出場動畫），點一下重看
 *   #/settings/wallpaper  背景圖片：鎖定畫面、主畫面各自換一張自己的照片，或恢復預設
 *   #/settings/stats   數值（開發用）：看、調整隱藏數值、跳天數；data.js 的 game.debug 設成 false 就不會出現
 * 存檔放在 riiiizeSaves，「重新開始」不會清掉 */
(function () {
  'use strict';
  function PT(k, d) { var t = (window.SITE_DATA || {}).phoneText || {}; return t[k] != null ? t[k] : d; }   // 手機共用的字（SORT 設定 → 遊戲裡所有的字）

  var ICON = {
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="#fff" stroke-width="1.8" fill="none"/><path d="M12 11v6" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.3" fill="#fff"/></svg>',
    person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6z" fill="currentColor"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="currentColor"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="currentColor"/><rect x="8" y="3" width="7" height="5" rx="1" fill="#fff"/><rect x="8" y="13" width="8" height="5" rx="1" fill="#fff"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" stroke="#fff" stroke-width="1.6" fill="none"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" fill="#fff"/><path d="M4 10h16" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 3.5v4M15.5 3.5v4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    wrench: '<svg viewBox="0 0 24 24"><path d="M14.5 3.5a5 5 0 0 0-4.7 6.7L3.6 16.4a1.9 1.9 0 0 0 2.7 2.7l6.2-6.2a5 5 0 0 0 6.7-4.7l-2.9 2.9-2.7-.7-.7-2.7z" fill="#fff"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="#fff"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="#fff" stroke-width="1.8" fill="none"/><circle cx="9" cy="10" r="1.7" fill="#fff"/><path d="M4 17l5-5 4 4 2.5-2.5L20 18" stroke="#fff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M5 4.5h5.5a2.5 2.5 0 0 1 2.5 2.5v13a2 2 0 0 0-2-2H5z M19 4.5h-5.5A2.5 2.5 0 0 0 11 7v13a2 2 0 0 1 2-2h6z" stroke="#fff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#fff"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z M10 20.5a2 2 0 0 0 4 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    restart: '<svg viewBox="0 0 24 24"><path d="M5.5 9A7.5 7.5 0 1 1 4.6 14" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 4.5v5h5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function S() { return window.SOSHO; }
  function D() { return S().data; }
  function esc(s) { return S().esc(s); }
  var T_DEFAULT = {
    title: '設定', progress: '遊戲進度', today: '今天', savesTitle: '存檔與讀檔', language: '語言', restart: '重新開始',
    back: '設定', autoSave: '自動存檔', autoNote: '每天早上自動存一次，只能讀取。', manual: '手動存檔', slot: '存檔 {n}', empty: '空的',
    saveHere: '存到這裡', loadThis: '讀取這個存檔', deleteThis: '刪除這個存檔', cancel: '取消', ok: '好', saved: '已存檔',
    overwriteTitle: '要覆蓋這個存檔嗎？', overwriteText: '原本的存檔會被取代。', overwrite: '覆蓋',
    loadTitle: '要讀取這個存檔嗎？', loadText: '目前還沒存的進度會不見。', load: '讀取',
    deleteTitle: '要刪除這個存檔嗎？', deleteText: '刪除之後就沒辦法復原。', del: '刪除',
    restartTitle: '要從頭開始嗎？', restartText: '目前的進度會清除，回到第 1 天。\n存檔會保留。',
    dayLabel: '第 {n} 天', savedAt: '存於 {t}',
    statsTitle: '數值（開發用）', statsNote: '玩家看不到這一頁。正式公開前把 data.js 的 game.debug 改成 false。',
    day: '第幾天', aff: '好感度', awake: '覺醒度（在手機裡找到線索才會增加，到 3 = 覺醒）', pair: '成員之間的關係', flags: '旗標', noFlags: '還沒有旗標',
    buzz: '震動', sound: '音效', on: '開', off: '關',
    langToCn: '要切換成简体中文嗎？', langToTw: '要切換成繁體中文嗎？', langText: '切換後畫面會重新整理一次，遊戲進度不會不見。', langOk: '切換',
    clues: '線索收集', cluesNote: '', cluesDone: '全部找到了',
    collect: '總收集率', secGame: '遊戲', secMe: '個人化', secFunc: '功能',
    replay: '劇情回想', replayNote: '看過的劇情都可以重看（不會改變好感和進度）。「重新開始」不會被清掉。', replayCount: '{n} / {all}',
    cg: 'CG 圖鑑', cgNote: '看過的 CG 會收在這裡，點一下可以重看。「重新開始」不會被清掉。', cgIntro: '{name}登場', cgBox: '對話框', cgBoxOn: '開', cgBoxOff: '關',
    gallery: '結局圖鑑', galleryCount: '已收集 {n} / {all}', locked: '？？？', epilogue: '後日談', mainEndings: '主線結局', dev: '開發者資訊', devName: '開發者', devVer: '版本', devPrev: '前作', devPrevTitle: 'sosho 撿手機解謎', devPrevGo: '前往遊玩',
    galleryNote: '看過的結局和後日談會記在這裡，「重新開始」不會被清掉。', endCard: '製作結局卡',
    visits: '去過幾次（日程）', planNow: '打開這個月的月曆安排',
    scenes: '劇情（播放測試）', playerName: '玩家名字', rename: '改名字', renameTitle: '輸入新的名字',
    myName: '名字', nickName: '稱呼', block: '配對選擇', blockNote: '可以不選，也可以多選。', blockNone: '沒有', nickTitle: '成員要怎麼叫你？\n（六位成員都一樣；留空 = 跟名字一樣）', sameAsName: '跟名字一樣',
    loopSave: '循環前的存檔', loopSaveName: '第 {n} 輪結束時', loopNote: 'DREAM END 之後回到 9/1 之前自動存的檔，只能讀取。讀取後在 8/31 晚上睡覺，就會再次回到 9/1。', loopNo: '第 {n} 輪',
    wallpaper: '背景圖片', wpLock: '鎖定畫面', wpHome: '主畫面', wpChange: '更換', wpDefault: '恢復預設',
    wpNote: '選一張自己的照片當鎖定畫面或主畫面的背景。', wpTooBig: '照片太大了，換一張試試看。',
    people: '人物資訊', pBirthday: '生日', pMeetMe: '遇到你的地點', pMeetWith: '一起出現的成員', pNone: '—',
    pAff: '好感度', pStage: '關係階段', pYou: '你', pStory: '？？？', pTodo: '（還沒寫）',
    stFriend: '友好', stCrush: '心動', stFlirt: '曖昧', stConfess: '告白',
    awoke: '已覺醒', varsTitle: '自訂數值', birthdayOf: '{name}生日', giftAsk: '請{a}送給{b}', nthTime: '第 {n} 次', selfTalk: '跟自己對話', meLabel: '我', nthStage: '第 {n} 段', blockCount: '{n} 組',
    resetStats: '數值全部歸零', resetTitle: '要把數值全部歸零嗎？', resetText: '好感度、關係、覺醒度都會變回 0（旗標和天數不變）。', reset: '歸零'
  };
  function T() {
    var t = (D().game || {}).settingsText || {}, o = {};
    Object.keys(T_DEFAULT).forEach(function (k) { o[k] = t[k] != null ? t[k] : T_DEFAULT[k]; });
    return o;
  }
  function G() { return window.GAME; }

  function row(icon, color, label, value, attrs, chevron) {
    return '<button type="button" class="st-row" ' + (attrs || '') + '>' +
      (icon ? '<span class="st-ico" style="background:' + color + '">' + icon + '</span>' : '') +
      '<span class="st-label">' + label + '</span>' +
      (value ? '<span class="st-val">' + value + '</span>' : '') +
      (chevron ? '<span class="st-arrow">' + ICON.right + '</span>' : '') +
    '</button>';
  }

  /* ---- 設定首頁 ---- */
  function sec(title, extra) { return '<div class="st-sec st-sec-main">' + esc(title) + (extra || '') + '</div>'; }
  function renderMain() {
    var t = T(), g = G();
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<h1 class="st-h1">' + esc(t.title) + '</h1>' +
      sec(t.secGame) +
      '<div class="st-group">' +
        row(ICON.calendar, '#ff3b30', esc(t.progress), esc(g.dateText(null, true)), 'data-st-na disabled', false) +
        row(ICON.save, 'var(--pk-blue,#007aff)', esc(t.savesTitle), '', 'data-st-go="#/settings/saves"', true) +
        row(ICON.person, '#ff6fae', esc(t.people), '', 'data-st-go="#/settings/people"', true) +
      '</div>' +
      // 收集：小標寫總收集率（劇情回想＋CG＋結局＋線索），下面各項顯示收集了幾個
      // data.js 的 game.hideCollect = true：這一區暫時不顯示
      ((D().game || {}).hideCollect ? '' : sec(t.collect, ' <span class="st-collect" data-collect>' + esc(pct(totalStat())) + '</span>') +
      '<div class="st-group">' +
        (window.ENDING ? row(ICON.star, '#ff9500', esc(t.gallery), esc(frac(galleryStat())), 'data-st-go="#/settings/gallery"', true) : '') +
        row(ICON.book, '#af52de', esc(t.replay), esc(frac(replayStat())), 'data-st-go="#/settings/replay"', true) +
        row(ICON.image, '#ff6fae', esc(t.cg), esc(cgCount()), 'data-st-go="#/settings/cg"', true) +
        (cluesOpen() ? row(ICON.star, '#ff2d55', esc(t.clues), esc(clueTotal()), 'data-st-go="#/settings/clues"', true) : '') +
      '</div>') +
      ((D().game || {}).debug ? '<div class="st-group">' + row(ICON.wrench, '#34c759', esc(t.statsTitle), '', 'data-st-go="#/settings/stats"', true) + '</div>' : '') +
      // 個人化：名字（旁白、你說的話、App 的個人資料）／稱呼（成員說的話、傳的訊息）／愛情線選擇／背景圖片
      // data.js 的 game.hideMe = true：個人化這一區不顯示
      ((D().game || {}).hideMe ? '' : sec(t.secMe) +
      '<div class="st-group">' +
        row(ICON.person, 'var(--pk-blue,#007aff)', esc(t.myName), esc(window.STORY ? window.STORY.playerName() || '—' : '—'), 'data-st-myname', true) +
        row(ICON.chat, '#34c759', esc(t.nickName), esc(window.STORY ? window.STORY.playerNick() : '—'), 'data-st-nick', true) +
        (window.INTRO && window.INTRO.blockUI && G().blockOn() ? row(ICON.person, '#ff9500', esc(t.block), esc(blockCount()), 'data-st-go="#/settings/block"', true) : '') +
        row(ICON.image, '#30b0c7', esc(t.wallpaper), '', 'data-st-go="#/settings/wallpaper"', true) +
      '</div>') +
      sec(t.secFunc) +
      '<div class="st-group">' +
        row(ICON.sound, '#ff2d55', esc(t.sound), esc(window.SOSHO_SOUND && window.SOSHO_SOUND.on() ? t.on : t.off), 'data-st-sound', false) +
        row(ICON.bell, '#ff9500', esc(t.buzz), esc(S().buzzOn() ? t.on : t.off), 'data-st-buzz', false) +
        (window.SOSHO_LANG ? row(ICON.globe, '#5856d6', esc(t.language), '<span data-noconv>' + (window.SOSHO_LANG.lang === 'cn' ? '简体中文' : '繁體中文') + '</span>', 'data-st-lang', true) : '') +
        row(ICON.restart, '#8e8e93', '<span class="st-red">' + esc(t.restart) + '</span>', '', 'data-st-restart', false) +
      '</div>' +
      '<div class="st-group">' + row(ICON.info, '#b9729f', esc(t.dev), '', 'data-st-go="#/settings/dev"', true) + '</div>';
  }

  /* ---- 存檔與讀檔 ---- */
  function slotText(slot) {
    var t = T();
    if (!slot) return '<small class="st-empty">' + esc(t.empty) + '</small>';
    var m = slot.meta || {};
    return '<small>' + esc(m.date || '') + '</small>' +
      '<small class="st-dim">' + esc(t.savedAt.replace('{t}', m.savedAt || '')) + '</small>';
  }
  function renderSaves() {
    var t = T(), s = G().saves(), n = G().slots(), rows = '';
    for (var i = 1; i <= n; i++) {
      rows += '<button type="button" class="st-slot" data-slot="' + i + '"><b>' + esc(t.slot.replace('{n}', i)) + '</b>' + slotText(s.slots[i]) + '</button>';
    }
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.savesTitle) + '</h1>' +
      '<div class="st-sec">' + esc(t.autoSave) + '</div>' +
      '<div class="st-group"><button type="button" class="st-slot" data-slot="auto"' + (s.auto ? '' : ' disabled') + '><b>' + esc(t.autoSave) + '</b>' + slotText(s.auto) + '</button></div>' +
      '<div class="st-note">' + esc(t.autoNote) + '</div>' +
      // 時間循環：DREAM END 之後回到 9/1 前自動存的檔（最近一次）
      (s.loop ? '<div class="st-sec">' + esc(t.loopSave) + '</div>' +
        '<div class="st-group"><button type="button" class="st-slot" data-slot="loop"><b>' + esc(t.loopSaveName.replace('{n}', s.loop.meta.loop || 1)) + '</b>' + slotText(s.loop) + '</button></div>' +
        '<div class="st-note">' + esc(t.loopNote) + '</div>' : '') +
      '<div class="st-sec">' + esc(t.manual) + '</div>' +
      '<div class="st-group">' + rows + '</div>';
  }

  // 下方滑出的選單
  function sheet(buttons) {
    var t = T(), w = document.createElement('div');
    w.className = 'st-sheet-wrap';
    w.innerHTML = '<div class="st-sheet-bg" data-sheet-close></div><div class="st-sheet">' +
      '<div class="st-sheet-grp">' + buttons.map(function (b) {
        return '<button type="button" class="' + (b.red ? 'st-red' : '') + '" data-sheet-act="' + b.act + '">' + esc(b.label) + '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="st-sheet-cancel" data-sheet-close>' + esc(t.cancel) + '</button></div>';
    S().$('#settings-overlay').appendChild(w);
    void w.offsetWidth; w.classList.add('show');
    return w;
  }
  // 確認視窗（iPhone 的置中提示框）
  function confirmBox(title, text, okLabel, red, onOk) {
    var t = T(), w = document.createElement('div');
    w.className = 'ios-alert-wrap';
    w.innerHTML = '<div class="ios-alert"><b>' + esc(title) + '</b><p>' + esc(text).replace(/\n/g, '<br>') + '</p>' +   // \n = 換行
      '<div class="ios-alert-btns"><button type="button" data-alert-no>' + esc(t.cancel) + '</button>' +
      '<button type="button" data-alert-yes' + (red ? ' class="st-red"' : '') + '>' + esc(okLabel) + '</button></div></div>';
    S().$('#settings-overlay').appendChild(w);
    w.addEventListener('click', function (e) {
      if (e.target.closest('[data-alert-no]')) w.remove();
      else if (e.target.closest('[data-alert-yes]')) { w.remove(); onOk(); }
    });
  }

  // 手機裡的輸入框（iPhone 的提示框＋文字欄；不用瀏覽器的 prompt）
  function askText(title, value, onOk) {
    var t = T(), w = document.createElement('div');
    w.className = 'ios-alert-wrap';
    w.innerHTML = '<form class="ios-alert" autocomplete="off"><b>' + esc(title) + '</b>' +
      '<input class="st-ask" name="v" value="' + esc(value || '') + '" autocapitalize="off" style="display:block;width:calc(100% - 32px);margin:10px 16px 14px;padding:7px 8px;border:1px solid rgba(0,0,0,.15);border-radius:7px;font-size:15px;box-sizing:border-box">' +
      '<div class="ios-alert-btns"><button type="button" data-alert-no>' + esc(t.cancel) + '</button><button type="submit">' + esc(t.ok) + '</button></div></form>';
    S().$('#settings-overlay').appendChild(w);
    var f = w.querySelector('form'); setTimeout(function () { f.v.focus(); }, 50);
    w.addEventListener('click', function (e) { if (e.target.closest('[data-alert-no]')) w.remove(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = f.v.value; w.remove(); onOk(v); });
  }

  var pickedSlot = null;
  function openSlot(id) {
    var t = T(), s = G().saves(), fixed = id === 'auto' || id === 'loop', has = id === 'auto' ? !!s.auto : id === 'loop' ? !!s.loop : !!s.slots[id];
    pickedSlot = id;
    var acts = [];
    if (!fixed) acts.push({ act: 'save', label: t.saveHere });
    if (has) acts.push({ act: 'load', label: t.loadThis });
    if (has && !fixed) acts.push({ act: 'delete', label: t.deleteThis, red: true });
    sheet(acts);
  }
  function doAct(act) {
    var t = T(), id = pickedSlot, s = G().saves(), has = !!s.slots[id];
    if (act === 'save') {
      var go = function () { G().save(id); S().toast(t.saved); renderSaves(); };
      if (has) confirmBox(t.overwriteTitle, t.overwriteText, t.overwrite, false, go); else go();
    } else if (act === 'load') {
      confirmBox(t.loadTitle, t.loadText, t.load, false, function () { G().load(id); });
    } else if (act === 'delete') {
      confirmBox(t.deleteTitle, t.deleteText, t.del, true, function () { G().remove(id); renderSaves(); });
    }
  }

  /* ---- 數值（開發用） ---- */
  function nameOf(id) { var c = G().cast().filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }
  function stepper(kind, id, label) {
    return '<div class="st-stat"><span>' + label + '</span>' +
      '<button type="button" data-stat="' + kind + '|' + id + '|-1">−</button>' +
      '<b>' + (kind === 'day' ? G().day : G().stat(kind, id)) + '</b>' +
      '<button type="button" data-stat="' + kind + '|' + id + '|1">＋</button></div>';
  }
  function renderStats() {
    var t = T(), g = G(), cast = g.cast(), flags = Object.keys(S().load('riiiize-flags', {}) || {});
    var top = S().$('#settings-scroll').scrollTop;
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.statsTitle) + '</h1>' +
      '<div class="st-note st-note-top">' + esc(t.statsNote) + '</div>' +
      '<div class="st-sec">' + esc(t.day) + '</div>' +
      '<div class="st-group">' + stepper('day', '', esc(g.dateText(null, true) + '（' + t.loopNo.replace('{n}', g.loop ? g.loop() : 1) + '）')) + '</div>' +
      '<div class="st-sec">' + esc(t.aff) + '</div>' +
      '<div class="st-group">' + cast.map(function (c) { return stepper('aff', c.id, '<img class="st-av" src="' + esc(c.avatar || 'images/default_avatar.png') + '" alt="">' + esc(c.name)); }).join('') + '</div>' +
      '<div class="st-sec">' + esc(t.awake) + '</div>' +
      '<div class="st-group">' + cast.map(function (c) { return stepper('awake', c.id, '<img class="st-av" src="' + esc(c.avatar || 'images/default_avatar.png') + '" alt="">' + esc(c.name) + (g.isAwake && g.isAwake(c.id) ? '<small class="st-awoke">' + esc(T().awoke) + '</small>' : '')); }).join('') + '</div>' +
      '<div class="st-sec">' + esc(t.pair) + '</div>' +
      '<div class="st-group">' + g.pairs().map(function (k) {
        var ab = k.split('-');
        return stepper('pair', k, esc(nameOf(ab[0])) + ' × ' + esc(nameOf(ab[1])));
      }).join('') + '</div>' +
      '<div class="st-sec">' + esc(t.visits) + '</div>' +
      '<div class="st-group">' + ((D().plan || {}).activities || []).map(function (a) { return stepper('visits', a.id, esc(a.label)); }).join('') + '</div>' +
      ((D().vars || []).length ? '<div class="st-sec">' + esc(T().varsTitle) + '</div><div class="st-group">' + D().vars.map(function (v) { return stepper('vars', v.id, esc(v.name || v.id)); }).join('') + '</div>' : '') +
      '<div class="st-sec">' + esc(t.flags) + '</div>' +
      '<div class="st-group st-flags">' + (flags.length ? flags.map(function (f) { return '<i>' + esc(f) + '</i>'; }).join('') : '<small>' + esc(t.noFlags) + '</small>') + '</div>' +
      (window.PLAN ? '<div class="st-group">' + row('', '', esc(t.planNow), '', 'data-st-plan', true) + '</div>' : '') +
      '<div class="st-sec">' + esc(t.scenes) + '</div>' +
      '<div class="st-group">' + Object.keys(D().scenes || {}).filter(function (id) { return id.indexOf('__') !== 0; }).map(function (id) {
        return row('', '', esc(id), S().hasFlag('scene_' + id) ? '✓' : '', 'data-st-scene="' + esc(id) + '"', true);
      }).join('') + '</div>' +
      '<div class="st-sec">' + esc(t.playerName) + '</div>' +
      '<div class="st-group">' + row('', '', esc(window.STORY ? window.STORY.playerName() || '—' : '—'), esc(t.rename), 'data-st-rename', true) + '</div>' +
      '<div class="st-group">' + row('', '', '<span class="st-red">' + esc(t.resetStats) + '</span>', '', 'data-st-reset', false) + '</div>';
    S().$('#settings-scroll').scrollTop = top;
  }

  /* ---- 結局圖鑑 ---- */
  /* ---- 劇情回想：看過的劇情分類列出，點一下重看（回想模式：不改好感、旗標，不能存檔） ---- */
  function replayGroups() {
    var d = D(), sc = d.scenes || {}, plan = d.plan || {}, cast = d.cast || [];
    var acts = {}; (plan.activities || []).forEach(function (a) { acts[a.id] = a; });
    acts.home = { label: '回家', bg: plan.homeBg };
    var byId = {}, byNo = {}; cast.forEach(function (c) { byId[c.id] = c; byNo[c.no] = c; });
    var nameOf = function (c) { return c ? c.short || c.name : ''; };
    var md = function (x) { var p = String(x).split('-'); return window.GAME && window.GAME.mdText ? window.GAME.mdText(x, true) : (+p[0]) + '/' + (+p[1]); };
    var ord = function (x) { var m = +String(x).slice(0, 2); return (m >= 9 ? m - 9 : m + 3) * 100 + (+String(x).slice(3, 5)); };
    var first = function (id) { var st = (sc[id] || []).filter(function (x) { return x.text; })[0]; return st ? window.STORY.fill(st.text) : ''; };
    var groups = [];
    var main = (d.story || []).filter(function (e) { return sc[e.scene] && e.scene !== 'final_choice'; }).slice()
      .sort(function (a, b) { return ord(a.date) - ord(b.date) || (a.phase === 'morning' ? -1 : 1); })
      .map(function (e) { return { id: e.scene, label: md(e.date), sub: '', anon: true, bg: e.activity && acts[e.activity] ? acts[e.activity].bg : '' }; });   // 主線：看過只顯示日期；沒看過只有 ？？？
    if (sc.final_choice) main.push({ id: 'final_choice', label: '8/31', sub: '', anon: true });
    groups.push({ title: '主線', items: main });
    var hb = (plan.holidays || []).filter(function (h) { return sc[h.scene]; }).map(function (h) { return { o: ord(h.date), id: h.scene, label: md(h.date), sub: h.title, anon: true }; })
      .concat(cast.filter(function (c) { return sc['birthday_' + c.id]; }).map(function (c) { return { o: ord(c.birthday), id: 'birthday_' + c.id, label: md(c.birthday), sub: T().birthdayOf.replace('{name}', nameOf(c)), anon: true }; }))
      .sort(function (a, b) { return a.o - b.o; });
    if (sc.birthday_me) hb.push({ id: 'birthday_me', label: '', sub: '我的生日', anon: true });
    groups.push({ title: '節日與生日', items: hb });
    // 送禮：自己送（gift_成員）、請成員送（gift_by_送的人_收的人）
    var gf = [];
    Object.keys(sc).forEach(function (k) {
      var m = /^gift_(m\d)$/.exec(k), n = /^gift_by_(m\d)_(m\d)$/.exec(k);
      if (m) gf.push({ o: +m[1].slice(1), id: k, label: '', sub: '送給' + nameOf(byId[m[1]]), who: nameOf(byId[m[1]]) });
      if (n) gf.push({ o: 100 + (+n[1].slice(1)) * 10 + (+n[2].slice(1)), id: k, label: '', sub: T().giftAsk.replace('{a}', nameOf(byId[n[1]])).replace('{b}', nameOf(byId[n[2]])), who: nameOf(byId[n[1]]) + '→' + nameOf(byId[n[2]]) });
    });
    groups.push({ title: '送禮', items: gf.sort(function (a, b) { return a.o - b.o; }) });
    var actOrder = (plan.activities || []).map(function (a) { return a.id; }).concat(['home']);
    var fixed = [], rand = [];
    Object.keys(sc).forEach(function (k) {
      var m = /^act_(\w+?)_(\d+)$/.exec(k), r = /^rand_(\w+?)_(\w+)$/.exec(k);
      if (m && acts[m[1]]) fixed.push({ o: actOrder.indexOf(m[1]) * 1000 + (+m[2]), id: k, label: acts[m[1]].label, sub: T().nthTime.replace('{n}', m[2]), bg: acts[m[1]].bg, who: acts[m[1]].label });   // 鎖住：只顯示地點（不顯示第幾次）
      if (r && acts[r[1]] && ((plan.random || {})[r[1]] || []).map(String).indexOf(r[2]) >= 0) rand.push({ o: actOrder.indexOf(r[1]) * 1000 + (r[2] === 'me' ? 999 : r[2].length * 100 + (+r[2])), id: k, label: acts[r[1]].label,
        sub: r[2] === 'me' ? T().selfTalk : r[2].split('').map(function (n) { var c = byNo[+n]; return c ? (c.emoji || nameOf(c)) : n; }).join(''), bg: acts[r[1]].bg,
        who: acts[r[1]].label + '　' + (r[2] === 'me' ? T().meLabel : r[2].split('').map(function (n) { return nameOf(byNo[+n]); }).join('×')) });
    });
    var by = function (a, b) { return a.o - b.o; };
    // 日程特殊劇情（plan.specials）：地點＋相關的人
    var sp = (plan.specials || []).filter(function (e) { return sc[e.scene] && acts[e.activity]; }).map(function (e) {
      var who = (e.scene.match(/m\d/g) || []).map(function (id) { return nameOf(byId[id]); }).join('、');
      return { o: actOrder.indexOf(e.activity) * 1000 + 500 + who.length, id: e.scene, label: acts[e.activity].label, sub: e.title || who, bg: acts[e.activity].bg, who: acts[e.activity].label + '　' + who.split('、').join('×') };
    });
    // 日程（固定）：第幾次的固定劇情＋特殊劇情（排在同一個地點的固定劇情後面）
    groups.push({ title: '日程（固定）', items: fixed.concat(sp).sort(by) });
    groups.push({ title: '日程（隨機）', items: rand.sort(by) });
    // 愛情線（心動、曖昧、告白）、CP 線
    var lv = [], cp = [], LV = { 1: '心動', 2: '曖昧' }, CPL = { 1: '心動', 2: '曖昧', 3: '告白' };
    Object.keys(sc).forEach(function (k) {
      var l = /^love_(m\d)_(\d)$/.exec(k), c = /^confess_(m\d)$/.exec(k), p = /^cp_(m\d)_(m\d)_(\d)$/.exec(k);
      if (l) lv.push({ o: (+l[1].slice(1)) * 10 + (+l[2]), id: k, label: nameOf(byId[l[1]]), sub: LV[l[2]] || T().nthStage.replace('{n}', l[2]) });
      if (c) lv.push({ o: (+c[1].slice(1)) * 10 + 9, id: k, label: nameOf(byId[c[1]]), sub: '告白' });
      if (p) cp.push({ o: (+p[1].slice(1)) * 100 + (+p[2].slice(1)) * 10 + (+p[3]), id: k, label: nameOf(byId[p[1]]) + '×' + nameOf(byId[p[2]]), sub: CPL[p[3]] || T().nthStage.replace('{n}', p[3]) });
    });
    groups.push({ title: '愛情線', items: lv.sort(by) });
    groups.push({ title: 'CP 線', items: cp.sort(by) });
    var aw = [];
    Object.keys(sc).forEach(function (k) { var m = /^awake_(m\d)_(\d)$/.exec(k); if (m) aw.push({ o: (+m[1].slice(1)) * 10 + (+m[2]), id: k, label: nameOf(byId[m[1]]), sub: '線索 ' + m[2], bg: 'phone-dim' }); });
    groups.push({ title: '？？？', items: aw.sort(by) });
    return groups;
  }
  // 收集率：劇情回想、CG、結局（含後日談）、線索各自的 { got, all }；總收集率 = 全部加起來
  function replayStat() {
    var seen = window.STORY && window.STORY.seenScenes ? window.STORY.seenScenes() : {}, got = 0, all = 0;
    replayGroups().forEach(function (g) { g.items.forEach(function (it) { all++; if (seen[it.id]) got++; }); });
    return { got: got, all: all };
  }
  function cgStat() {
    var seen = window.STORY && window.STORY.cgSeen ? window.STORY.cgSeen() : {}, list = cgList();
    return { got: list.filter(function (c) { return seen[c.id]; }).length, all: list.length };
  }
  function galleryStat() {
    if (!window.ENDING) return { got: 0, all: 0 };
    var all = window.ENDING.list(), g = window.ENDING.gallery(), got = 0, total = 0;
    Object.keys(all).forEach(function (id) {
      total++; if ((g.endings || {})[id]) got++;
      (all[id].epilogues || []).forEach(function (e) { total++; if ((g.epilogues || {})[id + '/' + e.id]) got++; });
    });
    return { got: got, all: total };
  }
  function clueStat() {
    if (!cluesOpen()) return { got: 0, all: 0 };
    var need = clueNeed(), got = 0;
    G().cast().forEach(function (c) { got += Math.min(need, G().stat('awake', c.id)); });
    return { got: got, all: need * G().cast().length };
  }
  function pct(st) { return st.all ? Math.floor(st.got / st.all * 100) + '%' : '0%'; }
  function frac(st) { return st.got + ' / ' + st.all; }
  function totalStat() {
    var o = { got: 0, all: 0 };
    [replayStat(), cgStat(), galleryStat(), clueStat()].forEach(function (x) { o.got += x.got; o.all += x.all; });
    return o;
  }
  // 劇情回想：先選類型（主線、節日、送禮……），再列出那一類的劇情
  //   鎖住（沒看過）的：顯示是誰的劇情（who；沒有 who 就顯示 label），內容是「？？？」；主線、節日與生日（anon）只有「？？？」
  function renderReplay(cat) {
    var t = T(), seen = window.STORY.seenScenes(), groups = replayGroups().filter(function (g) { return g.items.length; }), body = '', head = t.replay, back = '#/settings';
    var g = cat != null ? groups[+cat] : null;
    if (g) {
      head = g.title; back = '#/settings/replay';
      var got = g.items.filter(function (it) { return seen[it.id]; }).length;
      body = '<div class="st-group st-rp">' + g.items.map(function (it) {
        var open = !!seen[it.id], who = it.anon ? '' : it.who || it.label;   // anon = 鎖住時連日期、是誰都不顯示，只有 ？？？
        return '<button type="button" class="st-slot st-rp-item"' + (open ? ' data-rp="' + esc(it.id) + '" data-rpbg="' + esc(it.bg || '') + '"' : ' disabled') + '>' +
          '<b>' + (open ? esc(it.label) + (it.label && it.sub ? '　' : '') + esc(it.sub)
            : (who ? esc(who) + '　' : '') + '<span class="st-dim">' + esc(t.locked) + '</span>') + '</b></button>';
      }).join('') + '</div>';
      S().$('#settings-overlay').innerHTML = '';
      S().$('#settings-scroll').innerHTML =
        '<div class="st-nav"><a href="' + back + '" data-st-back>' + ICON.back + '<span>' + esc(t.replay) + '</span></a></div>' +
        '<h1 class="st-h1 st-h1-s">' + esc(head) + '<span class="st-cg-count">' + esc(got + ' / ' + g.items.length) + '</span></h1>' + body;
      return;
    }
    body = '<div class="st-group">' + groups.map(function (gr, i) {
      var got = gr.items.filter(function (it) { return seen[it.id]; }).length;
      return row('', '', esc(gr.title), esc(got + ' / ' + gr.items.length), 'data-st-go="#/settings/replay/' + i + '"', true);
    }).join('') + '</div>';
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.replay) + '<span class="st-cg-count">' + esc(frac(replayStat()) + '（' + pct(replayStat()) + '）') + '</span></h1>' +
      '<div class="st-note st-note-top">' + esc(t.replayNote) + '</div>' + body;
  }

  /* ---- CG 圖鑑：data.js 的 cg（沒寫就用 introVideos 的出場動畫，照第一次出場的順序）----
   *   每一項 { id, title, video 或 image, thumb, caption }；看過才打開（STORY.cgSeen） */
  function cgList() {
    var d = D(), t = T(), byId = {};
    (d.cast || []).forEach(function (c) { byId[c.id] = c; });
    if (d.cg && d.cg.length) return d.cg;
    var iv = d.introVideos || {}, order = [], sc = d.scenes || {};
    var ord = function (x) { var m = +String(x).slice(0, 2); return (m >= 9 ? m - 9 : m + 3) * 100 + (+String(x).slice(3, 5)); };
    (d.story || []).slice().sort(function (a, b) { return ord(a.date) - ord(b.date); }).forEach(function (e) {
      (sc[e.scene] || []).forEach(function (st) { if (st && st.intro && iv[st.intro] && order.indexOf(st.intro) < 0) order.push(st.intro); });
    });
    Object.keys(iv).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    return order.map(function (k) {
      var c = byId[k] || {};
      return { id: 'intro_' + k, title: t.cgIntro.replace('{name}', c.short || c.name || k), video: iv[k].video, clean: iv[k].clean, caption: iv[k].caption, thumb: 'images/cg/intro_' + k + '.jpg', cleanThumb: iv[k].clean ? 'images/cg/intro_' + k + '_clean.jpg' : '' };
    });
  }
  function cgCount() {
    var seen = window.STORY && window.STORY.cgSeen ? window.STORY.cgSeen() : {}, all = cgList();
    return all.filter(function (c) { return seen[c.id]; }).length + ' / ' + all.length;
  }
  function renderCG() {
    var t = T(), seen = window.STORY.cgSeen();
    var tiles = cgList().map(function (c, i) {
      var open = !!seen[c.id];
      return '<button type="button" class="st-cg"' + (open ? ' data-cg="' + i + '"' : ' disabled') + '>' +
        (open ? '<img src="' + esc((!cgBoxOn() && c.cleanThumb) || c.thumb || c.image || '') + '" alt="" loading="lazy">' + cgCap(c, true) : '<span>' + esc(t.locked) + '</span>') +
        '<b>' + esc(open ? c.title || '' : t.locked) + '</b></button>';
    }).join('');
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.cg) + '<span class="st-cg-count">' + esc(cgCount()) + '</span></h1>' +
      '<div class="st-note st-note-top">' + esc(t.cgNote) + '</div>' +
      // 重看時要不要顯示對話框（關掉 = 播沒有粉紅框的版本，畫面上什麼都不蓋）
      '<div class="st-group st-cg-opt">' + row('', '', esc(t.cgBox), esc(cgBoxOn() ? t.cgBoxOn : t.cgBoxOff), 'data-cg-boxtoggle', false) + '</div>' +
      '<div class="st-cg-grid">' + tiles + '</div>';
  }
  // 重看一張 CG：蓋住整個手機畫面（影片跟劇情裡一樣播，介紹台詞照時間淡入；點一下關掉）
  //   對話框（CG 圖鑑頁上的開關，記在 riiiizeCGBox）關掉：播 clean（沒有粉紅框的版本），台詞、點擊提示都不顯示，畫面上什麼都不蓋
  // 對話框裡的介紹台詞（跟劇情裡一樣的位置和字體）；對話框關掉、或沒有台詞 → 不顯示
  function cgCap(c, shown) {
    var b = (D().introVideo || {}).box || {};
    if (!c.caption || !cgBoxOn()) return '';
    return '<div class="vn-intro-cap' + (shown ? ' on' : '') + '" style="left:' + (b.left || 0) + '%;top:' + (b.top || 0) + '%;width:' + (b.width || 100) + '%;height:' + (b.height || 20) + '%">' +
      esc(window.STORY.fill(c.caption)).replace(/\n/g, '<br>') + '</div>';
  }
  function cgBoxOn() { try { return localStorage.getItem('riiiizeCGBox') !== '0'; } catch (e) { return true; } }
  function viewCG(c) {
    var cfg = D().introVideo || {}, w = document.createElement('div'), on = cgBoxOn();
    w.className = 'vn-intro cg-view' + (on ? '' : ' cg-nobox');
    var cap = cgCap(c, false);
    w.innerHTML = '<div class="vn-intro-frame">' + (c.video ? '<video playsinline webkit-playsinline preload="auto" muted></video>' : '<img src="' + esc(c.image || c.thumb || '') + '" alt="">') +
      cap + (on ? '<i class="vn-intro-tap"></i>' : '') + '</div>';
    document.getElementById('phone').appendChild(w);
    var vid = w.querySelector('video'), capEl = w.querySelector('.vn-intro-cap'), at = cfg.captionAt != null ? cfg.captionAt : 3000, born = Date.now();
    if (vid) {
      vid.src = !on && c.clean ? c.clean : c.video; vid.muted = true;
      vid.addEventListener('timeupdate', function () { if (capEl && vid.currentTime * 1000 >= at) capEl.classList.add('on'); });
      vid.addEventListener('ended', function () { if (capEl) capEl.classList.add('on'); w.classList.add('over'); });   // 播完停在最後一格
      var pr = vid.play(); if (pr && pr.catch) pr.catch(function () { w.classList.add('over'); });
    } else { if (capEl) capEl.classList.add('on'); w.classList.add('over'); }
    void w.offsetWidth; w.classList.add('show');
    w.addEventListener('click', function () {
      if (Date.now() - born < 600) return;   // 剛打開時不小心多點一下：不要馬上關掉
      w.classList.remove('show');
      setTimeout(function () { w.remove(); }, 400);
    });
  }

  /* ---- 不想配對的組合 ---- */
  function blockCount() { var b = G().block(), n = b.me.length + b.pairs.length; return n ? T().blockCount.replace('{n}', n) : T().blockNone; }
  function renderBlock() {
    var t = T();
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.block) + '</h1>' +
      '<div class="st-note st-note-top">' + esc(t.blockNote).replace(/\n/g, '<br>') + '</div>' +
      '<div class="st-group blk blk-st" id="st-blk"></div>';
    window.INTRO.blockUI(S().$('#st-blk'));
  }

  /* ---- 人物資訊：#/settings/people 六位的列表；#/settings/people/m1 一位的卡片 ----
   *   1. 大頭照、名字、生日、會遇到你的地點（plan.meet 的單人）、會一起出現的成員（plan.meet 的兩人組合）
   *   2. 好感度：你 → 這位（aff）、其他成員 ↔ 這位（pair）
   *   3. 關係階段：友好 → 心動 → 曖昧 → 告白（看過的愛情線、CP 線劇情決定）
   *   4. ？？？：data.js 的 profiles，看過指定劇情才解鎖 */
  function castById(id) { return (D().cast || []).filter(function (c) { return c.id === id; })[0]; }
  function seenIt(id) { return window.STORY && window.STORY.seenScenes ? !!window.STORY.seenScenes()[id] : S().hasFlag('scene_' + id); }
  function pairKey(a, b) { return [a, b].sort().join('-'); }
  function stageMe(id) {
    var t = T();
    if (S().hasFlag('confess_' + id)) return t.stConfess;
    if (seenIt('love_' + id + '_2')) return t.stFlirt;
    if (seenIt('love_' + id + '_1')) return t.stCrush;
    return t.stFriend;
  }
  function stagePair(a, b) {
    var t = T(), p = [a, b].sort(), base = 'cp_' + p[0] + '_' + p[1] + '_';
    if (S().hasFlag('couple_' + p[0] + '-' + p[1]) || seenIt(base + 3)) return t.stConfess;
    if (seenIt(base + 2)) return t.stFlirt;
    if (seenIt(base + 1)) return t.stCrush;
    return t.stFriend;
  }
  function meetInfo(c) {
    var plan = D().plan || {}, meet = plan.meet || {}, me = [], withs = [], byNo = {};
    (D().cast || []).forEach(function (x) { byNo[x.no] = x; });
    (plan.activities || []).forEach(function (a) {
      var codes = (meet[a.id] || []).map(String), place = a.place || a.label, mates = [];
      if (codes.indexOf(String(c.no)) >= 0) me.push(place);
      codes.forEach(function (k) {
        if (k.length !== 2 || k.indexOf(String(c.no)) < 0) return;
        var o = byNo[+k.replace(String(c.no), '')]; if (o) mates.push(o.emoji || o.short || o.name);   // 括號裡用成員的代表符號
      });
      if (mates.length) withs.push(place + '（' + mates.join('、') + '）');
    });
    return { me: me, withs: withs };
  }
  function renderPeople() {
    var t = T();
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.people) + '</h1>' +
      '<div class="pf-grid">' + (D().cast || []).map(function (c) {
        return '<button type="button" class="pf-tile" data-st-go="#/settings/people/' + esc(c.id) + '">' +
          '<img src="' + esc(c.avatar || 'images/default_avatar.png') + '" alt=""><b>' + esc(c.short || c.name) + '</b>' +
          ((D().game || {}).hidePeopleStats ? '' : '<small>' + esc(stageMe(c.id)) + '</small>') + '</button>';
      }).join('') + '</div>';
  }
  function renderPerson(id) {
    var t = T(), c = castById(id);
    if (!c) { renderPeople(); return; }
    var info = meetInfo(c), others = (D().cast || []).filter(function (x) { return x.id !== id; });
    var bd = String(c.birthday || '').split('-');
    var line = function (k, v) { return '<div class="pf-line"><span>' + esc(k) + '</span><b>' + v + '</b></div>'; };
    var who = function (x) { return '<img class="st-av" src="' + esc(x ? x.avatar || 'images/default_avatar.png' : ((D().kakao || {}).me || {}).avatar || 'images/default_avatar.png') + '" alt="">' + esc(x ? x.short || x.name : t.pYou); };
    var rel = function (x) {
      return '<div class="pf-rel"><span class="pf-who">' + who(x) + '</span>' +
        '<b class="pf-num">' + (x ? G().stat('pair', pairKey(id, x.id)) : G().stat('aff', id)) + '</b>' +
        '<span class="pf-stage">' + esc(x ? stagePair(id, x.id) : stageMe(id)) + '</span></div>';
    };
    var story = ((D().profiles || {})[id] || []).map(function (it) {
      var open = it.flag ? S().hasFlag(it.flag) : it.scene ? seenIt(it.scene) : false;
      if (!open) return '<div class="pf-story locked"><b>' + esc(t.locked) + '</b></div>';
      return '<div class="pf-story">' + (it.title ? '<b>' + esc(it.title) + '</b>' : '') +
        '<p>' + (it.text ? esc(window.STORY && window.STORY.fill ? window.STORY.fill(it.text) : it.text).replace(/\n/g, '<br>') : esc(t.pTodo)) + '</p></div>';
    }).join('');
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings/people" data-st-back>' + ICON.back + '<span>' + esc(t.people) + '</span></a></div>' +
      '<div class="pf-head"><img src="' + esc(c.avatar || 'images/default_avatar.png') + '" alt=""><h1>' + esc(c.name) + '</h1></div>' +
      '<div class="st-group pf-info">' +
        line(t.pBirthday, esc(bd.length === 2 ? (+bd[0]) + '/' + (+bd[1]) : t.pNone)) +
        line(t.pMeetMe, esc(info.me.join('、') || t.pNone)) +
        line(t.pMeetWith, esc(info.withs.join('、') || t.pNone)) +
      '</div>' +
      (focusStats(c) ||
      // data.js 的 game.hidePeopleStats = true：好感度、關係階段、？？？暫時不顯示
      ((D().game || {}).hidePeopleStats ? '' :
        '<div class="st-sec pf-cols"><span>' + esc(t.pAff) + '</span><span>' + esc(t.pStage) + '</span></div>' +
        '<div class="st-group">' + rel(null) + others.map(rel).join('') + '</div>' +
        (story ? '<div class="st-sec">' + esc(t.pStory) + '</div><div class="st-group">' + story + '</div>' : '')));
  }
  /* 以一個人為中心的數值（data.js 的 game.peopleStats；沒寫 = 照原本的顯示）
   *   { focus: "m1", aff: "好感度", pair: "親密度", note: "對將太郎", close: "close", closeLabel: "和你的親近值" }
   *   其他人的頁面：aff（好感度）＋ focus 和他的 pair（親密度）
   *   focus 的頁面：close 這個自訂數值＋每個人的好感度／親密度 */
  function focusStats(c) {
    var P = (D().game || {}).peopleStats; if (!P || !P.focus) return '';
    var f = castById(P.focus); if (!f) return '';
    var num = function (label, v) { return '<div class="pf-line"><span>' + esc(label) + '</span><b>' + esc(String(v)) + '</b></div>'; };
    var two = function (x) { return num(P.aff || '好感度', G().stat('aff', x.id)) + num(P.pair || '親密度', G().stat('pair', pairKey(P.focus, x.id))); };
    if (c.id !== P.focus) return '<div class="st-sec">' + esc(P.note || f.short || f.name) + '</div><div class="st-group pf-info">' + two(c) + '</div>';
    var out = P.close ? '<div class="st-group pf-info">' + num(P.closeLabel || '親近值', G().stat('vars', P.close)) + '</div>' : '';
    (D().cast || []).forEach(function (x) { if (x.id !== P.focus) out += '<div class="st-sec">' + esc(x.short || x.name) + '</div><div class="st-group pf-info">' + two(x) + '</div>'; });
    return out;
  }

  /* 線索收集：10/1 第一個線索出現之前不顯示（data.js 的 game.cluesFrom，預設 "10-01"） */
  function cluesOpen() {
    var g = G(), from = (D().game || {}).cluesFrom || '10-01';
    return !g || !g.dayOf || g.ended || g.day >= g.dayOf(from);
  }

  /* ---- 線索收集：每位成員找到幾個（只顯示數量，不寫內容）---- */
  function clueNeed() { return ((D().romance || {}).awake || {}).value || 3; }
  function clueTotal() {
    var need = clueNeed(), got = 0;
    G().cast().forEach(function (c) { got += Math.min(need, G().stat('awake', c.id)); });
    return got + ' / ' + need * G().cast().length;
  }
  function renderClues() {
    var t = T(), need = clueNeed();
    var rows = (D().cast || []).map(function (c) {
      var n = Math.min(need, G().stat('awake', c.id)), dots = '';
      for (var i = 0; i < need; i++) dots += '<i class="' + (i < n ? 'on' : '') + '"></i>';
      return '<div class="st-slot st-clue"><b><span class="st-clue-emoji">' + esc(c.emoji || '') + '</span>' + esc(c.short || c.name) + '</b>' +
        '<span class="st-clue-dots">' + dots + '</span>' + (n >= need ? '<small>' + esc(t.cluesDone) + '</small>' : '') + '</div>';
    }).join('');
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.clues) + '</h1>' +
      (t.cluesNote ? '<div class="st-note st-note-top">' + esc(t.cluesNote.replace('{n}', need)) + '</div>' : '') +
      '<div class="st-group">' + rows + '</div>';
  }

  function renderGallery() {
    // 上面：主線結局；下面：每個結局的後日談各一區
    var t = T(), all = window.ENDING.list(), g = window.ENDING.gallery(), got = 0, total = 0, mains = '', eps = '';
    Object.keys(all).forEach(function (id) {
      var en = all[id], has = (g.endings || {})[id];
      total++; if (has) got++;
      mains += '<button type="button" class="st-slot"' + (has && en.scene ? ' data-replay="' + esc(en.scene) + '"' : (has ? '' : ' disabled')) + '>' +
        '<b>' + esc(has ? en.title || id : t.locked) + '</b>' + (has && en.text ? '<small class="st-dim">' + esc(en.text) + '</small>' : '') + '</button>';
      var list = (en.epilogues || []).map(function (e) {
        var k = id + '/' + e.id, open = (g.epilogues || {})[k];
        total++; if (open) got++;
        return '<button type="button" class="st-slot st-ep"' + (open ? ' data-replay="' + esc(e.scene) + '"' : ' disabled') + '>' +
          '<b>' + esc(open ? e.title || e.id : t.locked) + '</b></button>';
      }).join('');
      if (list) eps += '<div class="st-sec">' + esc(t.epilogue) + '・' + esc(has ? en.title || id : t.locked) + '</div><div class="st-group">' + list + '</div>';
    });
    // 看過的結局：可以再做一張結局卡（用現在的進度）
    var seen = Object.keys(all).filter(function (id) { return (g.endings || {})[id]; });
    var cards = seen.length && window.ENDING.shareCard ? '<div class="st-endcards"><span>' + esc(t.endCard) + '</span>' + seen.map(function (id) {
      return '<button type="button" data-endcard="' + esc(id) + '">' + esc(all[id].title || id) + '</button>'; }).join('') + '</div>' : '';
    var body = '<div class="st-sec">' + esc(t.mainEndings) + '</div><div class="st-group">' + mains + '</div>' + cards + eps;
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.gallery) + '<span class="st-cg-count">' + esc(got + ' / ' + total + '（' + pct({ got: got, all: total }) + '）') + '</span></h1>' +
      '<div class="st-note st-note-top">' + esc(t.galleryNote) + '</div>' + body;
  }

  /* ---- 開發者資訊 ---- */
  var PREV_URL = 'https://1ndng.github.io/sosho/';
  function renderDev() {
    var t = T();
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.dev) + '</h1>' +
      '<div class="st-group"><div class="st-slot st-dev"><b>' + esc(t.devName) + '</b><span>dng</span></div>' +
        '<div class="st-slot st-dev"><b>' + esc(t.devVer) + '</b><span>' + esc((D().game || {}).version || '—') + '</span></div></div>' +
      '<div class="st-sec">' + esc(t.devPrev) + '</div>' +
      '<div class="st-group"><a class="st-slot st-dev st-dev-link" href="' + PREV_URL + '" target="_blank" rel="noopener">' +
        '<b>' + esc(t.devPrevTitle) + '</b><span>' + esc(t.devPrevGo) + ' ›</span></a></div>';
  }

  /* ---- 背景圖片 ---- */
  function renderWallpaper() {
    var t = T();
    function card(kind, label) {
      return '<div class="st-wp">' +
        '<div class="st-wp-img ' + kind + '" style="background-image:url(&quot;' + esc(S().wallpaper(kind)) + '&quot;)">' +
          (kind === 'lock' ? '<b>9:41</b>' : '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>') + '</div>' +
        '<span>' + esc(label) + '</span>' +
        '<label class="st-wp-btn">' + esc(t.wpChange) + '<input type="file" accept="image/*" data-wp-file="' + kind + '" hidden></label>' +
        (S().isCustomWallpaper(kind) ? '<button type="button" class="st-wp-reset" data-wp-reset="' + kind + '">' + esc(t.wpDefault) + '</button>' : '') +
      '</div>';
    }
    S().$('#settings-overlay').innerHTML = '';
    S().$('#settings-scroll').innerHTML =
      '<div class="st-nav"><a href="#/settings" data-st-back>' + ICON.back + '<span>' + esc(t.back) + '</span></a></div>' +
      '<h1 class="st-h1 st-h1-s">' + esc(t.wallpaper) + '</h1>' +
      '<div class="st-note st-note-top">' + esc(t.wpNote) + '</div>' +
      '<div class="st-wps">' + card('lock', t.wpLock) + card('home', t.wpHome) + '</div>';
  }
  // 選了照片：縮小（最長邊 1170）存成 JPEG
  function pickWallpaper(kind, file) {
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1170 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        if (!S().setWallpaper(kind, c.toDataURL('image/jpeg', .85)) && S().toast) S().toast(T().wpTooBig);
        renderWallpaper();
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }
  document.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.wpFile;
    if (k && e.target.files && e.target.files[0]) pickWallpaper(k, e.target.files[0]);
  });

  function route(parts) {
    S().$('#settings-scroll').scrollTop = 0;
    if (parts[0] === 'gallery' && window.ENDING) { renderGallery(); return; }
    if (parts[0] === 'replay' && window.STORY) { renderReplay(parts[1]); return; }
    if (parts[0] === 'clues') { if (cluesOpen()) renderClues(); else renderMain(); return; }
    if (parts[0] === 'cg' && window.STORY) { renderCG(); return; }
    if (parts[0] === 'block' && window.INTRO && window.INTRO.blockUI && G().blockOn()) { renderBlock(); return; }
    if (parts[0] === 'people') { if (parts[1]) renderPerson(parts[1]); else renderPeople(); return; }
    if (parts[0] === 'dev') { renderDev(); return; }
    if (parts[0] === 'stats' && (D().game || {}).debug) renderStats();
    else if (parts[0] === 'saves') renderSaves();
    else if (parts[0] === 'wallpaper') renderWallpaper();
    else renderMain();
  }

  document.addEventListener('click', function (e) {
    var app = document.getElementById('app-settings');
    if (!app || !app.contains(e.target)) return;
    var el, t = T();
    if ((el = e.target.closest('[data-st-go]'))) { location.hash = el.dataset.stGo; return; }
    if ((el = e.target.closest('[data-st-back]'))) { e.preventDefault(); S().goBack(el.getAttribute('href')); return; }
    if (e.target.closest('[data-st-sound]')) {   // 音效開關（目前還沒有音效）
      if (window.SOSHO_SOUND) window.SOSHO_SOUND.toggle();
      renderMain(); return;
    }
    if (e.target.closest('[data-st-buzz]')) {   // 震動開關
      try { localStorage.setItem('riiiizeBuzz', S().buzzOn() ? 'off' : 'on'); } catch (err) {}
      if (S().buzzOn()) S().buzz([60]);
      renderMain(); return;
    }
    if (e.target.closest('[data-st-lang]')) {   // 換語言：先確認（轉換後頁面會重新整理）
      var toCn = window.SOSHO_LANG.lang !== 'cn';
      confirmBox(toCn ? t.langToCn : t.langToTw, t.langText, t.langOk, false, function () { window.SOSHO_LANG.toggle(); });
      return;
    }
    if ((el = e.target.closest('[data-wp-reset]'))) { S().setWallpaper(el.dataset.wpReset, null); renderWallpaper(); return; }
    if (e.target.closest('[data-st-restart]')) {
      confirmBox(t.restartTitle, t.restartText, t.restart, true, function () {
        try {
          Object.keys(localStorage).forEach(function (k) { if (k.indexOf('riiiize-') === 0) localStorage.removeItem(k); });
        } catch (err) {}
        try { sessionStorage.setItem('riiiizeSkipTitle', '1'); } catch (err) {}
        location.href = location.pathname;
      });
      return;
    }
    if ((el = e.target.closest('[data-stat]'))) {
      var a = el.dataset.stat.split('|'), d = +a[2];
      if (a[0] === 'day') G().setDay(G().day + d); else G().addStat(a[0], a[1], d);
      renderStats(); return;
    }
    if (e.target.closest('[data-st-plan]')) { window.PLAN.openPlanner(renderStats); return; }
    if (e.target.closest('[data-cg-boxtoggle]')) {   // CG 圖鑑：對話框開關
      try { localStorage.setItem('riiiizeCGBox', cgBoxOn() ? '0' : '1'); } catch (er) {}
      renderCG(); return;
    }
    if ((el = e.target.closest('[data-cg]'))) { viewCG(cgList()[+el.dataset.cg]); return; }   // CG 圖鑑：重看
    if ((el = e.target.closest('[data-endcard]'))) {
      var eid = el.dataset.endcard, gg = window.ENDING.gallery(), en0 = window.ENDING.list()[eid] || {};
      window.ENDING.shareCard(eid, (en0.epilogues || []).filter(function (x) { return (gg.epilogues || {})[eid + '/' + x.id]; }));
      return;
    }
    if ((el = e.target.closest('[data-replay]'))) { window.STORY.replay(el.dataset.replay); return; }   // 結局圖鑑：回想模式
    if ((el = e.target.closest('[data-rp]'))) { window.STORY.replay(el.dataset.rp, null, el.dataset.rpbg || ''); return; }   // 劇情回想
    if ((el = e.target.closest('[data-st-scene]'))) { window.STORY.play(el.dataset.stScene, renderStats); return; }
    if (e.target.closest('[data-st-myname]')) {
      askText(t.renameTitle, window.STORY.playerName(), function (n1) { if (n1 && n1.trim()) { window.STORY.setName(n1.trim()); if (window.INTRO && window.INTRO.applyAvatar) window.INTRO.applyAvatar(); renderMain(); } });
      return;
    }
    if (e.target.closest('[data-st-nick]')) {
      askText(t.nickTitle, window.STORY.playerNick(), function (n2) { window.STORY.setNick(n2); renderMain(); });
      return;
    }
    if (e.target.closest('[data-st-rename]')) {
      askText(t.renameTitle, window.STORY.playerName(), function (n) { if (n && n.trim()) { window.STORY.setName(n.trim()); renderStats(); } });
      return;
    }
    if (e.target.closest('[data-st-reset]')) {
      confirmBox(t.resetTitle, t.resetText, t.reset, true, function () {
        G().cast().forEach(function (c) { G().setStat('aff', c.id, 0); G().setStat('awake', c.id, 0); });
        G().pairs().forEach(function (k) { G().setStat('pair', k, 0); });
        renderStats();
      });
      return;
    }
    if ((el = e.target.closest('[data-slot]'))) { openSlot(el.dataset.slot === 'auto' || el.dataset.slot === 'loop' ? el.dataset.slot : +el.dataset.slot); return; }
    if ((el = e.target.closest('[data-sheet-act]'))) { e.target.closest('.st-sheet-wrap').remove(); doAct(el.dataset.sheetAct); return; }
    if (e.target.closest('[data-sheet-close]')) { e.target.closest('.st-sheet-wrap').remove(); return; }
  });

  (window.SOSHO_APPS = window.SOSHO_APPS || {}).settings = route;
  // 主畫面（js/hub.js）的收藏面板用同一份資料：劇情回想分類、CG 清單、重看 CG、介面的字
  window.SOSHO_COLLECT = { replayGroups: replayGroups, cgList: cgList, viewCG: viewCG, text: T };
})();
