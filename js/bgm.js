/* =========================================================
 * 背景音樂（檔案寫在 data.js 的 game.music；換曲時淡入淡出、每首都循環播放）
 *   title  標題音樂：標題畫面、第一次玩輸入名字／生日／照片
 *   alarm  鬧鐘聲：鬧鐘響的時候（按「稍後提醒」→ 停，再響時從頭）
 *   ring   KakaoTalk 來電鈴聲：響鈴中（從 ringStart 秒開始放；接起來馬上停）
 *   intro  成員介紹影片的音樂：影片播放中（影片本身的聲音關掉；每次從頭放；開始時馬上出聲，結束時淡出、接下來的音樂淡入）
 *   main   主線音樂：開場（鬧鐘之後）、主線、日程劇情、每週回顧、每月安排、每晚聊天、生日、節日
 *   aff    好感度音樂：星期日白天（開頭、選人、出門）、14 日送禮、友誼線／愛情線／CP 線
 *   home   自由探索手機的時間
 *   all    全部場景都放這首（有寫就蓋過下面幾首；鬧鐘、來電、介紹影片照舊）
 *   awake  覺醒音樂：找到線索後的反應（強制聊天／留言、awake_ 劇情）、結局（最後的選擇、結局、後日談）
 *   音效（game.sounds）：message = KakaoTalk 收到訊息（跟震動一樣，1.5 秒內只響一次）
 *     其他（沒寫檔案就不響）：type 劇情打字、choice 選項出現、card 劇情小卡；pop 主畫面方塊、form 型態轉換、map 地圖、
 *     wish 聽到祈願、right 猜對、wrong 猜錯、power 神力恢復；小遊戲 count／go 倒數、star 星星、jump／jump2 跳、duck 趴、hit 撞到、
 *     drop 接到水滴、level 變難、best 新紀錄、hidein 躲好、soon 他快回頭、turn 回頭了、caught 被發現、win 成功、buy 兌換、no 不行
 *     同一瞬間叫了好幾個音效 → 只放一個：特別的音效優先，其他放最後一個（例：按按鈕的 click、方塊的 pop 會被地圖、祈願的音效取代）
 *   「音效」關掉 → 全部不放；切換頁籤（看不到網頁）→ 暫停；換天的黑畫面 → 不換曲
 * 瀏覽器不讓網頁一打開就自己出聲音：玩家第一次點畫面之後才會開始放
 * Safari（iPhone／iPad）：只有「點畫面當下」開始播的播放器之後才能出聲，而且不能用 volume 調音量 →
 *   第一次點畫面時把固定的三個播放器（兩個放音樂、輪流用來淡入淡出；一個放音效）先「解鎖」，之後換歌只換檔案；
 *   音量用 Web Audio 的 GainNode 調（Safari 也有效）；每次點畫面都會叫醒被系統暫停的音訊
 * ========================================================= */
(function () {
  'use strict';
  function cfg() { return ((window.SITE_DATA || {}).game || {}).music || {}; }
  var SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACAAAA/oAR0dHR0dHR0dHR0dHYmJiYmJiYmJiYmJifHx8fHx8fHx8fHx8fJaWlpaWlpaWlpaWlrGxsbGxsbGxsbGxsbHLy8vLy8vLy8vLy8vl5eXl5eXl5eXl5eXl////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC1AAAAAAAAAP6yysejgAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';
  var now, unlocked = false, ctx = null, pos = {};   // pos = 每首離開時放到第幾秒（之後回來接著放）
  // 播放器：decks = 兩個放音樂（換曲時一個淡出、一個淡入）；fx = 放音效
  function mk(loop) { var el = new Audio(); el.preload = 'auto'; el.loop = loop; el.setAttribute('playsinline', ''); return { el: el, k: null, v: 0, node: null }; }
  var decks = [mk(true), mk(true)], fx = mk(false), active = null;
  function setV(d, v) { d.v = v; if (d.node) d.node.gain.value = v; else d.el.volume = Math.max(0, Math.min(1, v)); }
  // 接到 Web Audio（音量用 GainNode 調，Safari 才有效）
  function wire(d) {
    if (!ctx || d.node) return;
    try { var src = ctx.createMediaElementSource(d.el), g = ctx.createGain(); src.connect(g); g.connect(ctx.destination); d.node = g; g.gain.value = d.v; d.el.volume = 1; } catch (e) {}
  }
  // 重新整理前放的那首、放到第幾秒（sessionStorage）：重新整理後同一首從那裡接著放，不會從頭重放
  var resumeAt = null;
  try { resumeAt = JSON.parse(sessionStorage.getItem('riiiizeBgmAt')); sessionStorage.removeItem('riiiizeBgmAt'); } catch (e) {}
  window.addEventListener('pagehide', function () {
    if (active && active.k && !active.el.paused && !INSTANT[active.k]) try { sessionStorage.setItem('riiiizeBgmAt', JSON.stringify({ k: active.k, t: active.el.currentTime })); } catch (e) {}
  });
  function seek(d, t) {
    if (d.el.readyState >= 1) { try { d.el.currentTime = t; } catch (e) {} }
    else d.el.addEventListener('loadedmetadata', function () { try { d.el.currentTime = t; } catch (e) {} }, { once: true });
  }
  // 把 k 這首放進播放器 d（換掉原本的那首，記下原本的放到哪裡）
  function load(d, k) {
    if (d.k === k) return;
    if (d.k && !INSTANT[d.k]) pos[d.k] = d.el.currentTime;
    d.el.pause(); d.k = k; d.el.src = cfg()[k]; setV(d, 0);
    if (INSTANT[k]) return;
    if (resumeAt && resumeAt.k === k) { seek(d, resumeAt.t); d.resume = true; resumeAt = null; }
    else if (pos[k]) seek(d, pos[k]);
  }
  function soundOn() { return window.SOSHO_SOUND ? window.SOSHO_SOUND.on() : true; }
  // 劇情 id → 哪一首
  function byScene(id) {
    if (/^awake_/.test(id)) return 'awake';
    if (/^(final_choice|ending_|ep_)/.test(id)) return 'awake';
    if (id === 'free_phone') return 'home';
    if (id === '__gift' || /^gift_/.test(id) || /^(fr|love|confess|cp)_/.test(id)) return 'aff';
    return 'main';
  }
  var awakeUntil = 0, INSTANT = { alarm: 1, intro: 1, ring: 1 }, STOPNOW = { alarm: 1, ring: 1 };
  // 現在該放哪一首（null = 安靜）
  function want() {
    if (!soundOn() || document.hidden) return null;
    if (document.documentElement.classList.contains('pk-music-playing')) return null;   // 手機裡的「音樂」App 正在放歌（js/engine/music.js）
    // 劇情寫 { music: "none" }：這段先不放音樂（例如開頭黑屏），{ music: null } 再放回來
    if (window.STORY && window.STORY.music && window.STORY.music() === 'none') return null;
    // hub.phoneMusic: false = 從主畫面「查看手機」進去手機時不放音樂
    if (((window.SITE_DATA || {}).hub || {}).phoneMusic === false && document.querySelector('.hub-back')) return null;
    // music.all 的遊戲：劇情指定的音樂（{ music: "名字" }）和結局的 music 還是優先
    if (cfg().all) { var St0 = window.STORY, E0 = window.ENDING, m0 = St0 && St0.music && St0.music(); if (m0 && cfg()[m0]) return m0;
      var e0 = E0 && E0.music && E0.music(); if (e0 && cfg()[e0]) return e0; }
    // music.all：整個遊戲（標題頁開始、所有場景）都放同一首；鬧鐘、來電、介紹影片照舊
    if (cfg().all && !document.querySelector('.alarm:not(.sleeping), #kc.ringing, .vn-intro')) return 'all';
    if (document.querySelector('.title-scr, .vn-name')) return 'title';
    var al = document.querySelector('.alarm');
    if (al) return al.classList.contains('sleeping') ? null : 'alarm';
    if (document.querySelector('#kc.ringing')) return 'ring';   // KakaoTalk 來電響鈴中
    if (document.querySelector('.vn-intro')) return 'intro';
    var G = window.GAME, P = window.PLAN, K = window.SOSHO_KAKAO, St = window.STORY, E = window.ENDING;
    var mo = St && St.music && St.music();
    if (mo && cfg()[mo]) return mo;   // 劇情指定的音樂（例如 9/7 KTV 的〈Another Life〉；還沒放檔案就照原本的）
    if (E && E.running && E.running() || document.querySelector('.end-card')) return 'awake';
    // 線索：強制聊天／留言 → 反應劇情之間的空檔也維持覺醒音樂（3 秒）
    if (St && St.clueBusy && St.clueBusy()) { awakeUntil = Date.now() + 3000; return 'awake'; }
    var id = St && St.scene && St.scene();
    if (id) { var k = byScene(id); if (k === 'awake') awakeUntil = Date.now() + 3000; return k; }
    if (Date.now() < awakeUntil) return 'awake';
    if (document.querySelector('.day-fade')) return now === undefined ? 'main' : now;   // 換天的黑畫面：不換曲
    if (window.GAME && window.GAME.dayChatting()) return 'main';
    if (!G) return 'main';
    if (P && P.phoneDay && G.phase === 'night' && P.phoneDay()) return 'home';   // 自由探索手機
    if (G.ended) return 'home';
    var sunday = G.date(G.day).getDay() === 0, gift = /-14$/.test(G.md(G.day));
    var planFrom = G.dayOf ? G.dayOf((((window.SITE_DATA || {}).plan || {}).planFrom) || '09-08') : 0;
    if (sunday && G.phase !== 'night' && G.day >= planFrom) return 'aff';   // 開學週的星期日（9/7）有主線：照主線音樂
    if (gift && document.querySelector('.sch')) return 'aff';
    return 'main';
  }
  // 還沒有檔案的（例如好感度音樂）先用主線音樂
  function resolve(k) { return k && !cfg()[k] ? (cfg().main ? 'main' : null) : k; }
  function target(k) { var v = (cfg().volume || {})[k]; return v != null ? v : .5; }
  // 每 0.1 秒：目前這首慢慢變大聲，另一個播放器慢慢變小聲，變到 0 就暫停（換曲時淡入淡出）
  function tick() {
    var w = resolve(want());
    if (w !== now) {
      now = w;
      if (w) {
        var d = decks.filter(function (x) { return x.k === w; })[0] || (decks[0] === active ? decks[1] : decks[0]);
        load(d, w); active = d;
        if (INSTANT[w]) {   // 鬧鐘、介紹影片：每次從頭、馬上出聲；另一個播放器馬上停（不淡出）
          seek(d, w === 'ring' ? (cfg().ringStart || 0) : 0); setV(d, target(w));
          decks.forEach(function (x) { if (x !== d) { setV(x, 0); x.el.pause(); } });
        }
        if (d.el.paused) tryPlay(d.el);
      } else active = null;
    }
    decks.forEach(function (d) {
      var goal = d === active && now ? target(now) : 0;
      if (STOPNOW[d.k] && goal === 0) { if (d.v) setV(d, 0); if (!d.el.paused) d.el.pause(); return; }   // 鬧鐘、來電鈴聲停：馬上停
      if (goal > 0 && d.el.paused) tryPlay(d.el);
      if (d.resume && goal > 0 && !d.el.paused) { setV(d, goal); d.resume = false; }   // 重新整理後接著放：不用再淡入
      if (d.v !== goal) setV(d, Math.max(0, Math.min(1, d.v + Math.max(-0.05, Math.min(0.05, goal - d.v)))));
      if (goal === 0 && d.v <= 0.001 && !d.el.paused) d.el.pause();
    });
  }
  // 播放：還沒點過畫面時也先試（重新整理後有些瀏覽器允許），被擋就等玩家點畫面；每秒最多試一次
  function tryPlay(el) {
    var t = Date.now(); if (!unlocked && t - (el._tried || 0) < 1000) return; el._tried = t;
    var q = el.play(); if (q && q.catch) q.catch(function () {});
  }
  // 點畫面：第一次 → 建立 Web Audio、解鎖三個播放器；之後每次 → 叫醒被系統暫停的音訊
  function unlock() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && AC) { try { ctx = new AC(); } catch (e) {} }
    if (ctx && ctx.state !== 'running' && ctx.resume) { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); }
    var cs = ((window.SITE_DATA || {}).game || {}).sounds || {};
    Object.keys(cs).forEach(function (k) { if (typeof cs[k] === 'string') loadBuf(k, cs[k]); });   // 音效先解碼好（之後放不會慢半拍）
    if (unlocked) return;
    unlocked = true;
    decks.concat([fx]).forEach(function (d) {
      wire(d);
      if (d === active) return;   // 現在這首：下面的 tick 會在這次點擊裡播放（也就解鎖了）
      if (!d.k) d.el.src = SILENT;
      d.el.muted = true;   // 靜音播一下再停 = 解鎖這個播放器
      var q = d.el.play(), done = function () { if (d !== active || !d.k) d.el.pause(); d.el.muted = false; };
      if (q && q.then) q.then(done, done); else done();
    });
    now = undefined; tick();
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { capture: true, passive: true }); });
  setInterval(tick, 100);
  // 音效：用固定的音效播放器，每次從頭放
  var lastSfx = {}, bufs = {};
  function loadBuf(k, src) {
    if (!ctx || bufs[k] || !window.fetch) return;
    bufs[k] = 1;   // 載入中
    fetch(src).then(function (r) { return r.arrayBuffer(); }).then(function (a) {
      return new Promise(function (ok, no) { var p = ctx.decodeAudioData(a, ok, no); if (p && p.then) p.then(ok, no); });
    }).then(function (buf) { bufs[k] = buf; }, function () { bufs[k] = 0; });
  }
  // 同一瞬間叫了好幾個：只放最後一個；rate = 音高（1 = 原本）
  var pend = null, LOW = { click: 1, pop: 1 };
  function sfx(k, gap, rate) {
    if (!pend) setTimeout(function () { var p = pend; pend = null; if (p) play(p[0], p[1], p[2]); }, 0);
    if (pend && LOW[k] && !LOW[pend[0]]) return;   // click、pop 這種一般的聲音不蓋過特別的音效
    pend = [k, gap, rate];
  }
  function play(k, gap, rate) {
    var S = ((window.SITE_DATA || {}).game || {}).sounds || {}, src = S[k];
    if (!src || !soundOn() || !unlocked) return;
    var t = Date.now(); if (gap && t - (lastSfx[k] || 0) < gap) return; lastSfx[k] = t;
    // 短音效改用 Web Audio 直接播（解碼好的聲音每次新開一個來源）：連點、手機上都不會時有時無
    var vol = (S.volume || {})[k] != null ? S.volume[k] : .7, b = bufs[k];
    if (ctx && b && b !== 1) {
      try { var bs = ctx.createBufferSource(), g = ctx.createGain(); bs.buffer = b; if (rate) bs.playbackRate.value = rate; g.gain.value = vol; bs.connect(g); g.connect(ctx.destination); bs.start(0); return; } catch (e) {}
    }
    loadBuf(k, src);
    if (fx.k !== k) { fx.k = k; fx.el.src = src; }
    setV(fx, (S.volume || {})[k] != null ? S.volume[k] : .7);
    try { fx.el.currentTime = 0; } catch (e) {}
    var q = fx.el.play(); if (q && q.catch) q.catch(function () {});
  }
  // 點擊音效（game.sounds.click）：遊戲本身的按鈕（標題頁、主畫面、劇情、填資料）；手機裡的 App 不放
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest || !(((window.SITE_DATA || {}).game || {}).sounds || {}).click) return;
    var b = t.closest('button, a, [role="button"]'); if (!b || b.disabled) return;
    if (!b.closest('.hub, .title-scr, .vn, .vn-name, .end-card, .day-stage')) return;
    sfx('click');
  }, true);
  window.SOSHO_BGM = { now: function () { return now; }, want: want, sfx: sfx };
})();
