/* =========================================================
 * 錯誤紀錄：遊戲出錯（程式錯誤、圖片／影片／音樂讀不到）時記下來
 *   記在 localStorage riiiizeErrors（不是 riiiize- 開頭：不會跟著存檔、重新開始也不清；最多 30 筆，同樣的錯只記一次＋次數）
 *   試玩回報碼會一起帶上，作者在 SORT「試玩回報」看得到是第幾天、哪段劇情、哪個檔案
 *   要最先載入（放在 <head> 最前面）
 * ========================================================= */
(function () {
  'use strict';
  var KEY = 'riiiizeErrors', MAX = 30;
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save(L) { try { localStorage.setItem(KEY, JSON.stringify(L.slice(-MAX))); } catch (e) {} }
  function rel(u) { u = String(u || ''); var b = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''); return u.indexOf(b) === 0 ? u.slice(b.length) : u; }
  function where() {
    var G = window.GAME || {}, S = window.STORY;
    try { return { day: G.day || null, ph: G.phase || null, sc: S && S.scene ? S.scene() : null, st: S && S.step ? S.step() : null, h: location.hash || '' }; } catch (e) { return {}; }
  }
  function add(kind, msg, file, line) {
    var L = load(), k = kind + '|' + msg + '|' + file + '|' + (line || ''), w = where(), old = L.filter(function (x) { return x.k === k; })[0];
    if (old) { old.n = (old.n || 1) + 1; old.at = Date.now(); Object.assign(old, w); L = L.filter(function (x) { return x !== old; }).concat(old); }
    else L.push(Object.assign({ k: k, kind: kind, m: String(msg).slice(0, 300), f: rel(file), l: line || 0, n: 1, at: Date.now() }, w));
    save(L);
    try { window.dispatchEvent(new CustomEvent('rz-error')); } catch (e) {}
  }
  // 程式錯誤＋讀不到的檔案（img/video/audio/script/link 的 error 不會冒泡，要用 capture）
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && t.tagName) {
      var src = t.currentSrc || t.src || t.href || (t.querySelector && t.querySelector('source') ? t.querySelector('source').src : '');
      if (!src || /^data:|^blob:/.test(src)) return;
      var full = t.getAttribute && t.getAttribute('data-full');   // 小圖讀不到會自己換大圖：大圖也讀不到才算
      if (full && rel(src) !== rel(new URL(full, location.href).href)) return;
      add('file', { IMG: '圖片讀不到', VIDEO: '影片讀不到', AUDIO: '音樂讀不到', SOURCE: '影片讀不到', SCRIPT: '程式檔讀不到', LINK: '樣式／字型讀不到' }[t.tagName] || '檔案讀不到', src);
      return;
    }
    add('js', e.message || 'Error', e.filename || '', e.lineno || 0);
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason, m = r && r.message ? r.message : String(r);
    if (/play\(\)|NotAllowedError|AbortError|user didn't interact|interrupted by/i.test(m)) return;   // 自動播放被擋：正常
    add('js', m, r && r.fileName || '', 0);
  });
  // 背景音樂（new Audio，不在畫面上）讀不到
  var A0 = window.Audio;
  if (A0) { window.Audio = function (src) { var a = new A0(src); a.addEventListener('error', function () { if (a.src && !/^data:|^blob:/.test(a.src)) add('file', '音樂讀不到', a.src); }); return a; }; window.Audio.prototype = A0.prototype; }
  window.RZ_ERRORS = { list: load, clear: function () { save([]); }, add: add };
})();
