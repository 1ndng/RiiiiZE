/* =========================================================
 * Reriize 自動測試：改完劇情或程式後跑一次，確認主要流程沒有壞掉
 *
 *   node tools/test.js            全部跑一次（約 2～3 分鐘）
 *   node tools/test.js 結局        只跑名稱裡有「結局」的項目
 *
 * 需要 Node.js 和 Playwright（第一次：npm i -D playwright && npx playwright install chromium）
 * 測試用的是 data.js 現在的內容；測試會在自己的瀏覽器裡跑，不會動到你瀏覽器裡的進度和存檔
 * ========================================================= */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.json': 'application/json' };

// ---------- 小工具 ----------
function serve() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, () => resolve(server));
  });
}
const MONTHS = ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 開一個新頁面；seed = 先放進 localStorage 的進度；title: true = 要看到標題畫面
async function open(browser, base, seed, opt) {
  opt = opt || {};
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(([seed, showTitle]) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.clear();
    Object.keys(seed || {}).forEach(k => localStorage.setItem(k, typeof seed[k] === 'string' ? seed[k] : JSON.stringify(seed[k])));
    if (!showTitle) sessionStorage.setItem('riiiizeSkipTitle', '1');
    if (!seed || !seed.riiiizeNoTrial) localStorage.setItem('riiiizeNoTrial', '1');   // 試玩版的阻擋（game.trialEnd）：測試時關掉，試玩版的測試另外開
  }, [seed, !!opt.title]);
  await page.goto(base + '/#/home');
  await sleep(1200);
  // 暫時隱藏的區塊（data.js 的 game.hideCollect、hidePeopleStats）：測試時打開，才測得到裡面；opt.keepHidden = 照正式設定
  if (!opt.keepHidden) await page.evaluate(() => { if (window.SITE_DATA && SITE_DATA.game) { SITE_DATA.game.hideCollect = false; SITE_DATA.game.hidePeopleStats = false; } });
  // 從星期日晚上開始的測試：先把「自由探索手機」的提醒點掉（等 2 秒的劇情間隔）
  if (opt.keepFreePhone) return page;
  // 只有星期日晚上會出現：等一下它出現，點完它
  const sunNight = await page.evaluate(() => window.GAME && GAME.phase === 'night' && GAME.date(GAME.day).getDay() === 0);
  if (!sunNight) return page;
  let seen = false;
  for (let i = 0; i < 40; i++) {
    // 提醒 = 蓋在鎖定畫面上的劇情框（.vn.over-lock）；不看文字，改了台詞也認得
    if (await page.$('.vn.over-lock')) { seen = true; await page.click('.vn', { timeout: 1000 }).catch(() => {}); await sleep(200); continue; }
    if (seen && !(await page.$('.vn'))) break;
    if (!seen && i > 15) break;
    await sleep(200);
  }
  return page;
}
// 進度的基本設定：已經過了開場
// 9/7 晚上的聊天已經聊完（從 9/7 晚上直接睡覺的測試用）
// 每天的一句話（__narrate）：點掉，回傳現在播的劇情 id
async function curScene(p) {
  return p.evaluate(() => { const s = (window.STORY && STORY.scene && STORY.scene()) || ''; if (s === '__narrate') { const v = document.getElementById('vn-box') || document.querySelector('.vn'); if (v) v.click(); } return s; });
}
// 試玩版的最後一天（data.js 的 game.trialEnd 前一天）：{ day, md }
const TRIAL_LAST = (() => {
  const m = /trialEnd:\s*"(\d\d)-(\d\d)"/.exec(require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'data.js'), 'utf8'));
  const d = new Date(2025, +m[1] - 1, +m[2] - 1), day = Math.round((d - new Date(2025, 8, 1)) / 864e5) + 1;
  return { day, md: String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
})();
const NIGHT7_FLAGS = { alarm_done: 1, intro_done: 1, 'daychat_09-07': 1, daychat_0907_helper: 1 };
function played(extra) {
  return Object.assign({
    'riiiize-player': { name: '測試', birthday: '10-14' },
    'riiiize-flags': { alarm_done: 1, intro_done: 1 },
    'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days: {} }
  }, extra || {});
}
// 每日聊天：遇到選項就選第一個、送出，直到出現「繼續」
async function chatThrough(page, ms) {
  const end = Date.now() + (ms || 40000);
  while (Date.now() < end) {
    if (await page.evaluate(() => !(window.SOSHO_KAKAO && SOSHO_KAKAO.dayChatting()))) return true;   // 聊完了（自動進入下一天）
    const chip = await page.$('#kk-choices .kk-chip:not([data-kdaydone])');
    if (chip) { await chip.click().catch(() => {}); await sleep(200); await page.click('.kk-send').catch(() => {}); }
    await sleep(400);
  }
  return false;
}
// 一直點劇情對話框，直到 until() 成立（或沒有對話框了）
// choose = 遇到選項就點第一個（不寫 = 停在選項）
async function clickStory(page, until, max, choose) {
  for (let i = 0; i < (max || 60); i++) {
    if (until && await until()) return true;
    if (await page.$('[data-vn-choice]')) {
      if (!choose) return !!(until && await until());
      await page.click('[data-vn-choice]', { timeout: 2000 }).catch(() => {}); await sleep(300); continue;
    }
    const vn = await page.$('.vn');
    if (!vn) { if (!until) return true; await sleep(300); continue; }
    await page.click('.vn', { timeout: 2000 }).catch(() => {});
    await sleep(120);
  }
  return until ? await until() : true;
}
async function unlock(page, code) {
  await page.mouse.move(195, 780); await page.mouse.down(); await page.mouse.move(195, 300, { steps: 10 }); await page.mouse.up();
  await sleep(600);
  for (const c of code) { await page.click('[data-lock="' + c + '"]'); await sleep(80); }
  await sleep(1200);
}
const text = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent : null; }, sel);
const game = page => page.evaluate(() => ({ day: GAME.day, phase: GAME.phase, loop: GAME.loop() }));

// ---------- 測試項目 ----------
const TESTS = [
  ['標題畫面：五個按鈕，沒進度時「繼續」「讀檔」不能按', async (b, base) => {
    const p = await open(b, base, {}, { title: true });
    if (!(await p.$('.title-load')) && !(await p.$('.title-v'))) throw new Error('標題畫面沒有進度條');
    await p.waitForSelector('.title-scr .title-v', { timeout: 60000 });
    if (await p.$('.title-load')) throw new Error('跑完進度條要收起來');
    const btns = await p.$$eval('.title-scr .title-v', a => a.map(x => x.firstChild.textContent + (x.disabled ? '(不能按)' : '')));
    if (btns.join('、') !== '開始、繼續(不能按)、讀取(不能按)、語言、音效') throw new Error('按鈕：' + btns.join('、'));
    await p.click('.title-scr button[data-t="go"]'); await sleep(800);
    if (!(await p.$('.vn-name'))) throw new Error('按了開始沒有出現輸入名字');
    return p;
  }],
  ['第一次遊玩：名字 → 生日 → 照片 → 不想配對 → 開始 → 鬧鐘 → 鎖定畫面 → 開場 → 探索時打開 IG 首頁 → 9/1', async (b, base) => {
    const p = await open(b, base, {});
    await p.fill('.vn-name input', '小明'); await p.click('.vn-name button[type=submit]'); await sleep(500);
    await p.click('.vn-name button[type=submit]'); await sleep(500);   // 生日（預設值）
    await p.click('.vn-name button[type=submit]'); await sleep(500);   // 照片：下一步
    if (await p.evaluate(() => SITE_DATA.game.pairBlock === false)) {
      // 配對禁止先不用（data.js 的 game.pairBlock: false）：照片之後直接是「準備好遊玩了嗎？」
      if (await p.$('[data-blk-me]')) throw new Error('配對禁止要隱藏');
    } else {
      // 不想配對：選元彬（和我）、元彬×燦榮（成員之間），再點一次元彬取消
      await p.click('[data-blk-me=m4]'); await p.click('[data-blk-pair="m4-m6"]'); await p.click('[data-blk-me=m4]');
      const blk = await p.evaluate(() => JSON.stringify(GAME.block()));
      if (blk !== '{"me":[],"pairs":["m4-m6"]}') throw new Error('不想配對沒有存好：' + blk);
      await p.click('.vn-name button[type=submit]'); await sleep(500);   // 不想配對：下一步
    }
    await p.click('.vn-name button[type=submit]'); await sleep(900);   // 開始遊戲
    const knob = await p.$('#alarm-knob'); if (!knob) throw new Error('沒有鬧鐘');
    const bb = await knob.boundingBox();
    await p.mouse.move(bb.x + 10, bb.y + 10); await p.mouse.down(); await p.mouse.move(bb.x + 400, bb.y + 10, { steps: 10 }); await p.mouse.up();
    await sleep(900);
    if (!(await p.$('#lock'))) throw new Error('沒有鎖定畫面');
    const bday = await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-player')).birthday.replace('-', ''));
    await unlock(p, bday);
    if (!(await p.$('.vn'))) throw new Error('解鎖後沒有開場劇情');
    await clickStory(p, async () => p.evaluate(() => INTRO.exploring()), 200);   // 中間有停在手機畫面的 2、2、2 秒
    // 探索時打開 IG（主畫面的 IG = 首頁動態，有成員的貼文）→ 1 秒後想起來，進到 9/1
    await p.evaluate(() => location.hash = '#/ig/home'); await sleep(1500);
    const ok = await clickStory(p, async () => (await text(p, '.vn-text') || '').indexOf('校門') >= 0, 120);
    if (!ok) throw new Error('探索時打開 IG 首頁後沒有進到 9/1');
    return p;
  }],
  ['開學週：9/1 劇情 → 元彬的聊天 → 繼續 → 9/2', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-plan': { months: {}, days: {} } }));
    await clickStory(p, async () => (await p.evaluate(() => location.hash)).indexOf('#/kakao/chat/') === 0, 250);   // 中間有元彬的出場動畫（9 秒）
    if (await p.evaluate(() => location.hash) !== '#/kakao/chat/f4') throw new Error('沒有跳到元彬的聊天室');
    if (!(await chatThrough(p))) throw new Error('每日聊天沒有聊完');
    await sleep(3500);   // 聊完自動進入下一天（沒有「繼續」）
    const g = await game(p); if (g.day !== 2) throw new Error('沒有進入 9/2，現在第 ' + g.day + ' 天');
    return p;
  }],
  ['每天一句話：9/8 先出「9/8（一），你去了舞室。」（不顯示加了多少好感），再播當天的劇情；平日不出卡片', async (b, base) => {
    const days = { '09-08': 'club', '09-09': 'volunteer' };
    const visits = { club: 1, volunteer: 1, home: 1 };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { visits } }));
    await p.evaluate(() => { SITE_DATA.storySpeed = 1; SITE_DATA.plan.random.chance = 0; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    // 監看：黑底日期畫面出現幾次；9/8 的一句話出現之後，對話框有沒有消失過
    await p.evaluate(() => { const w = window.__watch = { date: 0, gap: 0, on: false }; setInterval(() => {
      if (document.querySelector('.day-fade.text')) w.date++;
      const v = document.querySelector('.vn.show'); if (v && /9\/8（一）/.test(v.textContent)) w.on = true;
      if (w.on && !v && !document.querySelector('.vn')) w.gap++;
      if (v && /9\/9（二）/.test(v.textContent)) w.on = false; }, 30); });
    let t = '';
    for (let i = 0; i < 40 && !/9\/8（一），你去了舞室。$/.test(t); i++) { t = await p.evaluate(() => (document.querySelector('.vn') || {}).textContent || ''); await sleep(250); }
    if (!/9\/8（一），你去了舞室。$/.test(t) || /好感度/.test(t)) throw new Error('9/8 的一句話不對：' + t);
    // 點掉 → 自動往下一天（9/9 小學）
    for (let i = 0; i < 60 && !/9\/9（二）/.test(t); i++) { await curScene(p); t = await p.evaluate(() => (document.querySelector('.vn') || {}).textContent || ''); await sleep(250); }
    if (!/9\/9（二），你去了小學。/.test(t)) throw new Error('9/9 的一句話不對：' + t);
    if (await p.$('.wk')) throw new Error('平日不該出現每週卡片');
    const w = await p.evaluate(() => window.__watch);
    if (w.date) throw new Error('只有日程的日子不該出現黑底日期畫面：' + w.date + ' 次');
    if (w.gap) throw new Error('兩句話之間對話框不該消失（應該直接換字）');
    const log = await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-weekpend') || '[]').map(x => x.act).join(','));
    if (log !== 'club,volunteer') throw new Error('這週的紀錄不對：' + log);
    return p;
  }],
  ['一句話接到有其他劇情的日子：漸黑 → 全黑轉場，不出日期畫面', async (b, base) => {
    const days = { '09-08': 'club', '09-09': 'club' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { visits: { club: 5 } } }));
    await p.evaluate(() => {
      SITE_DATA.storySpeed = 1; SITE_DATA.plan.random.chance = 0;
      SITE_DATA.scenes.__hol = [{ text: '測試節日' }];
      SITE_DATA.plan.holidays = (SITE_DATA.plan.holidays || []).concat([{ date: '09-09', title: '測試', scene: '__hol' }]);
      const w = window.__watch = { date: 0 }; setInterval(() => { if (document.querySelector('.day-fade.text')) w.date++; }, 30);
      const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    let t = '';
    for (let i = 0; i < 40 && !/9\/8（一），你去了舞室。$/.test(t); i++) { t = await p.evaluate(() => (document.querySelector('.vn') || {}).textContent || ''); await sleep(250); }
    for (let i = 0; i < 60 && !/測試節日/.test(t); i++) { await curScene(p); t = await p.evaluate(() => (document.querySelector('.vn.show') || {}).textContent || ''); await sleep(250); }
    if (!/測試節日/.test(t)) throw new Error('9/9 沒有播節日：' + t);
    const w = await p.evaluate(() => window.__watch);
    if (w.date) throw new Error('一句話之後不該出日期畫面：' + w.date);
    return p;
  }],
  ['一天的順序（plan.dayOrder）：強制訊息排在劇情前面 → 先聊天，聊完回到黑底播主線、再播節日', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => {
      SITE_DATA.storySpeed = 1;
      SITE_DATA.scenes.__s1 = [{ text: '測試主線' }]; SITE_DATA.scenes.__h = [{ text: '測試節日' }];
      SITE_DATA.story.push({ date: '09-08', scene: '__s1' });
      SITE_DATA.plan.holidays = (SITE_DATA.plan.holidays || []).concat([{ date: '09-08', title: '測試', scene: '__h' }]);
      SITE_DATA.kakao.dayChats.push({ date: '09-08', id: 't_chat', room: 'f1', steps: [{ text: '測試聊天' }, { choices: [{ text: '好' }] }] });
      SITE_DATA.plan.dayOrder = { '09-08': ['chat:t_chat', 'story:__s1', 'holiday:__h'] };
      const log = window.__log = []; setInterval(() => { const s = (STORY.scene && STORY.scene()) || '', h = location.hash; const k = s ? 'scene:' + s + (s === '__s1' && !document.getElementById('day-stage') ? '(沒有黑底)' : '') : h.indexOf('#/kakao/chat/') === 0 ? 'chat' : ''; if (k && log[log.length - 1] !== k) log.push(k); }, 50);
      const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go();
    });
    for (let i = 0; i < 40 && !(await p.evaluate(() => GAME.day === 8)); i++) await sleep(250);
    const order = await p.evaluate(() => PLAN.dayItems());
    if (order.filter(k => k !== 'activity').slice(0, 3).join() !== 'chat:t_chat,story:__s1,holiday:__h' || order.indexOf('activity') !== 2) throw new Error('順序不對：' + order.join());
    for (let i = 0; i < 40 && !(await p.evaluate(() => location.hash.indexOf('#/kakao/chat/') === 0)); i++) { await curScene(p); await sleep(250); }
    if (!(await chatThrough(p, 20000))) throw new Error('聊天沒有結束');
    await clickStory(p, async () => (await p.evaluate(() => window.__log.indexOf('scene:__h'))) >= 0, 80);
    await clickStory(p, null, 20);
    const log = (await p.evaluate(() => window.__log)).filter(k => k === 'chat' || /^scene:__(s1|h)/.test(k));
    if (log.join() !== 'chat,scene:__s1,scene:__h') throw new Error('播放順序：' + log.join());
    return p;
  }],
  ['關鍵字隨機回一則（random）：每次從裡面挑一則，傳過的不再傳；全部傳完就照沒打到關鍵字處理', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepFreePhone: true });
    await p.evaluate(() => {
      const f = SITE_DATA.kakao.friends.find(x => x.id === 'f2');
      f.replies.unshift({ keywords: ['測隨機ㄅ'], random: true, reply: ['自拍A', '自拍B', ['自拍C', '自拍C2']] });
      f.defaultReply = ['預設回覆'];
      const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove()); location.hash = '#/kakao/chat/f2';
    });
    await sleep(800);
    const them = () => p.evaluate(() => ((JSON.parse(localStorage.getItem('riiiize-kakao') || '{}').msgs || {}).f2 || []).filter(m => m.from !== 'me').map(m => m.text));
    const got = [];
    for (let n = 0; n < 4; n++) {
      const before = (await them()).length;
      await p.fill('#kk-form [name=m]', '給我測隨機ㄅ'); await p.evaluate(() => document.querySelector('#kk-form').requestSubmit());
      // 等到回完（連續 2.5 秒沒有新訊息、沒有「輸入中」）
      let last = before, still = 0;
      for (let i = 0; i < 80 && still < 2500; i++) { await sleep(250); const now = (await them()).length; if (now !== last || (await p.$('.kk-typing')) || now === before) { last = now; still = 0; } else still += 250; }
      got.push((await them()).slice(before));
    }
    const firsts = got.slice(0, 3).map(x => x[0]).sort().join();
    if (firsts !== '自拍A,自拍B,自拍C') throw new Error('前三次要各回一則、不重複：' + JSON.stringify(got));
    const c = got.find(x => x[0] === '自拍C'); if (!c || c[1] !== '自拍C2') throw new Error('一個選項是好幾則時要全部傳：' + JSON.stringify(c));
    if ((got[3] || [])[0] !== '預設回覆') throw new Error('全部傳完要照沒打到關鍵字處理：' + JSON.stringify(got[3]));
    return p;
  }],
  ['輸入中：關鍵字回覆、即時訊息傳來之前都會先顯示「輸入中」', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepFreePhone: true });
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove()); location.hash = '#/kakao/chat/f2'; });
    await sleep(800);
    const watch = async (want, ms) => { let typed = false; const end = Date.now() + ms; while (Date.now() < end) { if (await p.$('#kakao-scroll .kk-typing, .kk-typing')) typed = true; const t = await p.evaluate(() => [...document.querySelectorAll('.kk-msg.them')].map(e => e.textContent).join('|')); if (t.indexOf(want) >= 0) return typed; await sleep(100); } throw new Error('沒有收到：' + want); };
    await p.fill('#kk-form [name=m]', '晚安'); await p.evaluate(() => document.querySelector('#kk-form').requestSubmit());
    if (!(await watch('晚安 祝夢到我', 8000))) throw new Error('關鍵字回覆之前沒有「輸入中」');
    await p.evaluate(() => { SITE_DATA.kakao.live.push({ id: 't_live', when: 't_live_go', room: 'f2', text: '測試即時訊息' }); SOSHO.setFlag('t_live_go'); });
    if (!(await watch('測試即時訊息', 8000))) throw new Error('即時訊息之前沒有「輸入中」');
    return p;
  }],
  ['解鎖後過幾秒的即時訊息：手機鎖著不傳，從這次解鎖開始算秒數（不是從第一次解鎖）；通知往左滑清掉（不算已讀）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': Object.assign({ phone_unlocked: 1 }, NIGHT7_FLAGS), 'riiiize-kakao': { since: { phone_unlocked: 1 } } }), { keepFreePhone: true });
    await p.evaluate(() => {
      document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove());
      const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l);
      SITE_DATA.kakao.live.push({ id: 't_unlock3', when: 'phone_unlocked', delay: 3000, room: 'f2', text: '解鎖後三秒' });
      SOSHO.lock({ onUnlock: function () {} });
    });
    const got = () => p.evaluate(() => ((JSON.parse(localStorage.getItem('riiiize-kakao') || '{}').msgs || {}).f2 || []).some(m => m.text === '解鎖後三秒'));
    await sleep(4000);
    if (await got()) throw new Error('手機還鎖著就傳來了');
    await p.mouse.move(195, 780); await p.mouse.down(); await p.mouse.move(195, 300, { steps: 10 }); await p.mouse.up(); await sleep(600);
    for (const c of '1014') { await p.click('[data-lock="' + c + '"]'); await sleep(60); }
    await sleep(1800);
    if (await got()) throw new Error('解鎖後不到 3 秒就傳來了');
    await sleep(3500);
    if (!(await got())) throw new Error('解鎖後 3 秒要傳來');
    // 通知中心：往左滑清掉
    await p.evaluate(() => { location.hash = '#/home'; }); await sleep(300);
    await p.click('#nc-pull'); await sleep(500);
    const card = await p.$('#nc .lc-note[data-nkey*="解鎖後三秒"]');
    if (!card) throw new Error('通知中心沒有這則通知');
    const bx = await card.boundingBox();
    await p.mouse.move(bx.x + bx.width - 20, bx.y + bx.height / 2); await p.mouse.down();
    await p.mouse.move(bx.x + 20, bx.y + bx.height / 2, { steps: 8 }); await p.mouse.up(); await sleep(700);
    if (await p.$('#nc .lc-note[data-nkey*="解鎖後三秒"]')) throw new Error('往左滑沒有清掉');
    if (!(await p.$('#nc'))) throw new Error('滑掉通知不該收起通知中心');
    if ((await p.evaluate(() => location.hash)) !== '#/home') throw new Error('滑掉不該打開聊天室');
    await p.evaluate(() => { const n = document.getElementById('nc'); if (n) n.remove(); }); await sleep(300);
    await p.click('#nc-pull'); await sleep(500);
    if (await p.$('#nc .lc-note[data-nkey*="解鎖後三秒"]')) throw new Error('清掉的通知又出現了');
    if (!(await p.evaluate(() => SOSHO_KAKAO.unreadList().some(n => n.text === '解鎖後三秒')))) throw new Error('清掉通知不該變成已讀');
    return p;
  }],
  ['每週卡片：星期日晚上按睡覺 → 列出這週每天去了哪裡＋這週加了多少好感，之後到星期一', async (b, base) => {
    const wk = [
      { day: 8, act: 'club', met: ['m1', 'm4'], fx: { aff: { m1: 2, m4: 2 }, pair: { 'm1-m4': 15 } }, rnd: [] },
      { day: 9, act: 'home', met: [], fx: null, rnd: [] },
      { day: 13, act: 'sports', met: ['m4'], fx: { aff: { m4: 10 }, pair: {} }, rnd: [] }
    ];
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'night' }, 'riiiize-flags': Object.assign({ freephone_14: 1, 'daychat_09-14': 1 }, NIGHT7_FLAGS), 'riiiize-weekpend': wk, 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days: { '09-15': 'council' } } }));
    await p.evaluate(() => { SITE_DATA.plan.random.chance = 0; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    await p.waitForSelector('.wk', { timeout: 8000 });
    const rows = await p.$$eval('.wk li', a => a.map(x => x.textContent));
    if (rows.length !== 3 || !/9\/13（六）訓練/.test(rows[2])) throw new Error('卡片的列不對：' + rows.join('｜'));
    const gain = await p.$eval('.wk-gain', e => e.textContent);
    if (!/\+12/.test(gain)) throw new Error('元彬這週應該 +12：' + gain);
    await p.click('[data-wk-go]'); await sleep(3500);
    const g = await game(p); if (g.day !== 15) throw new Error('卡片之後應該到 9/15，現在第 ' + g.day + ' 天');
    return p;
  }],
  ['9/8～9/13 沒有日程劇情：第 3 次去體育館也不停，但次數照算，固定劇情記下來之後補播', async (b, base) => {
    const days = { '09-08': 'sports' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { visits: { sports: 2 } } }));
    await p.evaluate(() => { SITE_DATA.plan.random.chance = 1; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    for (let i = 0; i < 40 && !(await p.$('.wk')); i++) { if (await p.evaluate(() => /^(act|rand|sp)_/.test((window.STORY && STORY.scene && STORY.scene()) || ''))) throw new Error('9/8 不該有日程劇情'); await sleep(250); }
    const v = await p.evaluate(() => [GAME.stat('visits', 'sports'), SOSHO.hasFlag('ms_pending_sports_3')].join(','));
    if (v !== '3,true') throw new Error('9/8～9/13 要算次數、記下第 3 次：' + v);
    return p;
  }],
  ['9/8～9/13 舞室照常有劇情（plan.quietOpen）：第 3 次去社團 → 播 act_club_3', async (b, base) => {
    const days = { '09-08': 'club' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { visits: { club: 2 } } }));
    await p.evaluate(() => { SITE_DATA.plan.random.chance = 0; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    let sc = '';
    for (let i = 0; i < 40 && sc !== 'act_club_3'; i++) { sc = await curScene(p); await sleep(250); }
    if (sc !== 'act_club_3') throw new Error('9/8 第 3 次去舞室沒有播 act_club_3：' + sc);
    return p;
  }],
  ['日程規劃：星期日晚上排好下個月的月曆、按確認 → 接著出現自由探索手機（還是同一天）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.filter(m => m !== '2025-10').reduce((o, m) => (o[m] = 1, o), {}), days: {} }, 'riiiize-game': { day: 35, phase: 'night' }, 'riiiize-flags': Object.assign({ plan_tutorial: 1, 'daychat_10-05': 1 }, NIGHT7_FLAGS) }), { keepFreePhone: true });
    await p.waitForSelector('.pl [data-confirm]', { timeout: 8000 });
    const nw = await p.$$eval('.pl-week', a => a.length);
    for (let w = 0; w < nw; w++) for (const wd of [1, 3, 5]) { const s = '[data-wk="' + w + '"][data-wd="' + wd + '"]'; if (await p.$(s)) await p.click(s); }
    await p.click('[data-confirm]');
    let ok = false;
    for (let i = 0; i < 30 && !ok; i++) { ok = !!(await p.$('.vn.over-lock, .fp-ask')); await sleep(200); }
    if (!ok) throw new Error('排完月曆要接著出現自由探索手機');
    if ((await p.evaluate(() => GAME.day)) !== 35 || await p.$('.pl')) throw new Error('要還在 10/5，月曆收起來');
    return p;
  }],
  ['日程規劃：跨月的那週（9/29～10/5）結束的星期日晚上、自由探索手機之前出現 10 月的月曆；每週勾三天，星期日顯示休息，勾滿才能確認', async (b, base) => {
    // 10/5（星期日）晚上：遊戲自己打開 10 月的月曆（plan_tutorial = 說明卡已經看過），確認在自由探索提醒之前；再換成測試自己開的
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.filter(m => m !== '2025-10').reduce((o, m) => (o[m] = 1, o), {}), days: {} }, 'riiiize-game': { day: 35, phase: 'night' }, 'riiiize-flags': Object.assign({ plan_tutorial: 1, 'daychat_10-05': 1 }, NIGHT7_FLAGS) }), { keepFreePhone: true });
    await p.waitForSelector('.pl', { timeout: 8000 });   // 不按睡覺：晚上一開始（自由探索手機之前）就出現
    if (await p.$('.vn.over-lock, .fp-ask')) throw new Error('月曆要在自由探索手機的提醒之前');
    if ((await p.evaluate(() => GAME.day)) !== 35) throw new Error('月曆要在 10/5 星期日晚上出現：' + (await p.evaluate(() => GAME.day)));
    if (!/10月/.test(await text(p, '.pl-title'))) throw new Error('要是 10 月的月曆：' + await text(p, '.pl-title'));
    await p.evaluate(() => { document.querySelectorAll('.pl, .pl-tip').forEach(x => x.remove()); PLAN.openPlanner(); });
    await p.waitForSelector('[data-confirm]', { timeout: 8000 });
    if (!(await p.$eval('[data-confirm]', e => e.disabled))) throw new Error('還沒勾滿不該能確認');
    for (const wd of [3, 4, 5, 6]) await p.click('[data-wk="0"][data-wd="' + wd + '"]');   // 第四個點不上去
    const n0 = await p.$$eval('.pl-week:first-child .pl-wd.on', a => a.length);
    if (n0 !== 3) throw new Error('一週最多三天：' + n0);
    if (await p.$('[data-repeat]')) throw new Error('「每週都一樣」應該刪掉了');
    const sun = await p.$eval('.pl-week:first-child .pl-sun', e => e.disabled && /日/.test(e.textContent) && /休息/.test(e.textContent));
    if (!sun) throw new Error('星期日要顯示「休息」而且不能選');
    // 每週勾滿三天（第一週已勾；其他週勾週一、三、五，10/24 是主線日也能排）
    const nw = await p.$$eval('.pl-week', a => a.length);
    for (let w = 1; w < nw; w++) for (const wd of [1, 3, 5]) { const s = '[data-wk="' + w + '"][data-wd="' + wd + '"]'; if (await p.$(s)) await p.click(s); }
    // 跨月的週：星期一在這個月就整週都在這張月曆（10/27～11/1）；10/1～10/4 已經在 9 月的月曆排過，不出現
    const heads = await p.$$eval('.pl-wk-head span', a => a.map(x => x.textContent));
    if (heads[0] !== '10/6～10/11' || heads[heads.length - 1] !== '10/27～11/1') throw new Error('週的範圍不對：' + heads.join('、'));
    if (await p.$eval('[data-confirm]', e => e.disabled)) throw new Error('勾滿了應該能確認');
    await p.click('[data-confirm]'); await sleep(500);
    const d = await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-plan')).days);
    if (d['10-24'] !== 'games' || d['10-08'] !== 'sports' || d['10-09'] !== 'club' || d['10-13'] !== 'council' || d['10-14'] || d['10-01']) throw new Error('存的不對：' + JSON.stringify(d).slice(0, 200));
    return p;
  }],
  ['日程規劃說明：第一次排日程前出現粉色格紋卡片（跟填名字一樣），按「好」才打開月曆', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.filter(m => m !== '2025-09').reduce((o, m) => (o[m] = 1, o), {}), days: {} }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    await p.waitForSelector('.vn-name.pl-tip [data-tip-ok]', { timeout: 8000 });
    if (process.env.SHOT) { await sleep(800); await p.screenshot({ path: process.env.SHOT }); }
    const t = await p.$eval('.vn-name.pl-tip', e => e.textContent);
    if (!/日程規劃/.test(t) || !/每週勾選三天/.test(t)) throw new Error('卡片內容不對：' + t);
    if (await p.$('.ios-alert-wrap')) throw new Error('不該再出現 iOS 提示框');
    if (await p.$('[data-confirm]')) throw new Error('按「好」之前不該打開月曆');
    await p.click('[data-tip-ok]');
    await p.waitForSelector('[data-confirm]', { timeout: 5000 });
    if (await p.$('.pl-tip')) throw new Error('卡片要消失');
    return p;
  }],
  ['KakaoTalk：好感的愛心照好感填滿（元彬 65 / 告白 130 = 50%）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { aff: { m4: 65 } } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/kakao/chat/f4'; });
    await p.waitForSelector('.kk-chat-head [data-kprof]', { timeout: 8000 });
    await p.click('.kk-chat-head [data-kprof]');
    await p.waitForSelector('.kk-prof .kk-heart', { timeout: 4000 });
    const h = await p.$eval('.kk-prof .kk-heart', e => e.style.getPropertyValue('--h'));
    if (h !== '50%') throw new Error('愛心應該填 50%：' + h);
    return p;
  }],
  ['劇情回想：送禮、愛情線、CP 線看過的才打開；設定首頁有總收集率', async (b, base) => {
    const flags = Object.assign({ scene_gift_m4: 1, scene_d0901: 1, scene_love_m4_1: 1, scene_cp_m4_m6_1: 1 }, NIGHT7_FLAGS);
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': flags }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/settings'; });
    await p.waitForSelector('[data-collect]', { timeout: 8000 });
    const pc = await p.$eval('[data-collect]', e => e.textContent);
    if (!/^\d+%$/.test(pc)) throw new Error('總收集率：' + pc);
    await p.evaluate(() => { location.hash = '#/settings/replay'; });
    await p.waitForSelector('[data-st-go^="#/settings/replay/"]', { timeout: 8000 });
    const cats = await p.$$eval('[data-st-go^="#/settings/replay/"]', a => a.map(x => [x.querySelector('.st-label').textContent, x.dataset.stGo]));
    const openIds = [];
    if (cats.some(x => x[0] === '友誼線')) throw new Error('友誼線已經刪掉了');
    for (const t of ['送禮', '愛情線', 'CP 線']) {
      const c = cats.find(x => x[0] === t); if (!c) throw new Error('回想少了「' + t + '」：' + cats.map(x => x[0]).join('、'));
      await p.evaluate(h => { location.hash = h; }, c[1]); await sleep(400);
      openIds.push(...await p.$$eval('[data-rp]', a => a.map(x => x.dataset.rp)));
      if (t === '愛情線') {
        const lock = await p.$$eval('.st-rp-item[disabled] b', a => a.map(x => x.textContent));
        if (!lock.some(x => /^元彬　？？？$/.test(x))) throw new Error('鎖住的愛情線要顯示是誰：' + lock.slice(0, 3).join('｜'));
      }
    }
    // 主線、節日與生日：鎖住只有 ？？？；主線看過只顯示日期。日程（固定）鎖住只顯示地點
    const want = { '主線': /^？？？$/, '節日與生日': /^？？？$/, '日程（固定）': /^[^第？　]+　？？？$/ };
    for (const t in want) {
      const c = cats.find(x => x[0] === t); if (!c) throw new Error('回想少了「' + t + '」');
      await p.evaluate(h => { location.hash = h; }, c[1]); await sleep(400);
      const lock = await p.$$eval('.st-rp-item[disabled] b', a => a.map(x => x.textContent));
      const bad = lock.filter(x => !want[t].test(x)); if (bad.length) throw new Error(t + ' 鎖住的樣子不對：' + bad.slice(0, 3).join('｜'));
      if (t === '主線') { const op = await p.$$eval('[data-rp] b', a => a.map(x => x.textContent)); if (!op.length || op.some(x => !/^\d+\/\d+$/.test(x))) throw new Error('看過的主線只顯示日期：' + op.slice(0, 3).join('｜')); }
    }
    for (const id of ['gift_m4', 'love_m4_1', 'cp_m4_m6_1']) if (openIds.indexOf(id) < 0) throw new Error(id + ' 應該打開');
    if (openIds.indexOf('love_m4_2') >= 0) throw new Error('沒看過的 love_m4_2 不該打開');
    return p;
  }],
  ['人物資訊：六張卡片；燦榮的生日、地點、好感、關係階段、？？？（看過劇情才解鎖）', async (b, base) => {
    const flags = Object.assign({ scene_love_m6_1: 1, scene_cp_m3_m6_1: 1, scene_cp_m3_m6_2: 1, scene_awake_m6_1: 1 }, NIGHT7_FLAGS);
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': flags, 'riiiize-stats': { aff: { m6: 30 }, pair: { 'm3-m6': 12 }, awake: {}, visits: {} } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/settings'; });
    await p.waitForSelector('[data-st-go="#/settings/people"]', { timeout: 8000 });
    await p.click('[data-st-go="#/settings/people"]');
    await p.waitForSelector('.pf-tile', { timeout: 5000 });
    const n = await p.$$eval('.pf-tile', a => a.length); if (n !== 6) throw new Error('應該有 6 張卡片：' + n);
    await p.click('[data-st-go="#/settings/people/m6"]');
    await p.waitForSelector('.pf-head', { timeout: 5000 });
    const info = await p.$$eval('.pf-line b', a => a.map(x => x.textContent));
    if (info[0] !== '3/21') throw new Error('生日：' + info[0]);
    if (info[1] !== '小學、體育館、KTV') throw new Error('遇到你的地點：' + info[1]);
    if (!/會辦（🧋）/.test(info[2]) || !/KTV（🦌、💂）/.test(info[2])) throw new Error('一起出現：' + info[2]);
    const rel = await p.$$eval('.pf-rel', a => a.map(x => x.querySelector('.pf-who').textContent + '|' + x.querySelector('.pf-num').textContent + '|' + x.querySelector('.pf-stage').textContent));
    if (rel[0] !== '你|30|心動') throw new Error('玩家：' + rel[0]);
    if (!rel.includes('成燦|12|曖昧')) throw new Error('成燦：' + rel.join('、'));
    if (!rel.includes('元彬|0|友好')) throw new Error('元彬：' + rel.join('、'));
    const st = await p.$$eval('.pf-story', a => a.map(x => x.textContent));
    if (st.length !== 3 || st[0] === '？？？' || st[1] !== '？？？') throw new Error('？？？：' + st.join('｜'));
    return p;
  }],
  ['暫時隱藏：設定首頁沒有總收集率那一區；人物資訊沒有好感度、關係階段、？？？；「配對選擇」', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepHidden: true });
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/settings'; });
    await p.waitForSelector('[data-st-go="#/settings/people"]', { timeout: 8000 });
    if (await p.$('[data-collect]') || await p.$('[data-st-go="#/settings/replay"]') || await p.$('[data-st-go="#/settings/cg"]') || await p.$('[data-st-go="#/settings/gallery"]')) throw new Error('總收集率那一區要隱藏');
    const labels = await p.$$eval('.st-label', a => a.map(x => x.textContent));
    if (await p.evaluate(() => SITE_DATA.game.pairBlock === false)) { if (labels.includes('配對選擇')) throw new Error('配對選擇要隱藏'); }
    else if (!labels.includes('配對選擇')) throw new Error('要叫「配對選擇」：' + labels.join('、'));
    await p.evaluate(() => { location.hash = '#/settings/people/m6'; });
    await p.waitForSelector('.pf-head', { timeout: 5000 });
    if (await p.$('.pf-rel') || await p.$('.pf-story') || await p.$('.pf-cols')) throw new Error('好感度、關係階段、？？？要隱藏');
    if ((await p.$$('.pf-line')).length !== 3) throw new Error('生日、地點要留著');
    return p;
  }],
  ['舊草稿隱藏（data.js 的 hideScenes）：不在劇情清單裡；新版本照常在', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    const r = await p.evaluate(() => ({ hid: SITE_DATA.hideScenes.filter(id => SITE_DATA.scenes[id]), keep: ['act_sports_3', 'act_council_3', 'act_games_3', 'act_karaoke_3', 'rand_games_12', 'rand_games_26'].filter(id => !SITE_DATA.scenes[id]) }));
    if (r.hid.length) throw new Error('應該隱藏：' + r.hid.join('、'));
    if (r.keep.length) throw new Error('新版本不該被隱藏：' + r.keep.join('、'));
    if (!(await p.evaluate(() => SITE_DATA.hideScenes.length)) ) throw new Error('清單是空的');
    return p;
  }],
  ['電腦（滑鼠）：左右捲動的選項列可以拖曳、滾輪捲動；拖曳放開不會誤點，單純點一下照常選', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => {
      const box = document.createElement('div'); box.className = 'kk-choices'; box.id = 'dt-test';
      box.style.cssText = 'position:fixed;left:0;top:200px;width:300px;z-index:999';
      for (let i = 0; i < 8; i++) { const bt = document.createElement('button'); bt.className = 'kk-chip'; bt.textContent = '很長的選項 ' + i; bt.style.flex = 'none'; bt.style.width = '140px'; bt.onclick = () => { window.__picked = i; }; box.appendChild(bt); }
      document.body.appendChild(box);
    });
    await p.mouse.move(250, 220); await p.mouse.down(); await p.mouse.move(150, 220, { steps: 5 }); await p.mouse.move(60, 220, { steps: 5 }); await p.mouse.up();
    const r1 = await p.evaluate(() => ({ left: document.getElementById('dt-test').scrollLeft, picked: window.__picked }));
    if (r1.left < 150) throw new Error('拖曳沒有捲動：' + r1.left);
    if (r1.picked != null) throw new Error('拖曳放開不該選到選項');
    await p.evaluate(() => { document.getElementById('dt-test').scrollLeft = 0; });
    await p.mouse.move(100, 220); await p.mouse.wheel(0, 200); await sleep(200);
    const left2 = await p.evaluate(() => document.getElementById('dt-test').scrollLeft);
    if (left2 < 100) throw new Error('滾輪沒有左右捲動：' + left2);
    await p.evaluate(() => { document.getElementById('dt-test').scrollLeft = 0; });
    await p.mouse.click(60, 220);
    if (await p.evaluate(() => window.__picked) !== 0) throw new Error('單純點一下要照常選到');
    return p;
  }],
  ['X：貼文底下的回覆可以按讚（再按取消）、可以回覆某一則回覆（顯示「回覆 @那個人」）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/x/t/x0902'; });
    await p.waitForSelector('[data-xrlike]', { timeout: 8000 });
    await p.click('[data-xrlike] >> nth=0');
    if (!(await p.$eval('[data-xrlike] >> nth=0', e => e.classList.contains('on-like') && e.textContent.trim() === '1'))) throw new Error('回覆按讚後要變紅、數字 1');
    await p.click('[data-xrlike] >> nth=0');
    if (await p.$eval('[data-xrlike] >> nth=0', e => e.classList.contains('on-like'))) throw new Error('再按一次要取消');
    await p.click('[data-xrlike] >> nth=0');
    const who = await p.$eval('[data-xrto] >> nth=0', e => e.dataset.xrto);
    await p.click('[data-xrto] >> nth=0');
    if (!(await p.$eval('#x-replybox input', (e, w) => e.placeholder.indexOf('@' + w) >= 0, who))) throw new Error('輸入框要變成回覆 @' + who);
    await p.fill('#x-replybox input', '測試回覆'); await p.click('#x-replybox button'); await sleep(400);
    const last = await p.$$eval('.x-rep', a => a[a.length - 1].textContent);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    if (!/測試回覆/.test(last) || last.indexOf('@' + who) < 0) throw new Error('回覆要接在 @' + who + ' 底下：' + last);
    await p.evaluate(() => { location.hash = '#/x'; }); await sleep(300);
    await p.evaluate(() => { location.hash = '#/x/t/x0902'; }); await sleep(500);
    if (!(await p.$eval('[data-xrlike] >> nth=0', e => e.classList.contains('on-like')))) throw new Error('按讚要記住');
    return p;
  }],
  ['安靜期間錯過的固定劇情：9/14 之後第一次去那裡時補播', async (b, base) => {
    const days = { '09-15': 'club' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 14, phase: 'night' },
      'riiiize-flags': Object.assign({ ms_pending_club_3: 1, 'daychat_09-14': 1 }, NIGHT7_FLAGS), 'riiiize-stats': { visits: { club: 5 } } }));
    await p.evaluate(() => { SITE_DATA.plan.random.chance = 0; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    let sc = '';
    for (let i = 0; i < 40 && sc !== 'act_club_3'; i++) { sc = await curScene(p); await sleep(250); }
    if (sc !== 'act_club_3') throw new Error('沒有補播社團第 3 次：' + sc);
    return p;
  }],
  ['愛情線選擇：被排除的人不進愛情線、被排除的兩人沒有 CP 線；重新打開會補播', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 40, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const A = (id, v) => GAME.addStat('aff', id, v - GAME.stat('aff', id)), P = (k, v) => GAME.addStat('pair', k, v - GAME.stat('pair', k));
      const q = () => { const x = PLAN.bondFor(GAME.day); return x ? (x.id || x.kind) : '-'; };
      SITE_DATA.game.pairBlock = true;   // 這個功能先隱藏了，測試時打開
      GAME.setBlock({ me: ['m4'], pairs: ['m4-m6'] });
      const out = [];
      A('m4', 310); out.push(q());                        // 元彬好感夠曖昧，但被排除 → 沒有愛情線
      A('m4', 0); P('m4-m6', 300); out.push(q());          // 元彬×燦榮關係夠了，但被排除 → 沒有 CP 線
      out.push(GAME.blockedAny(['m6', 'm4']), GAME.blockedAny(['m4', 'm5']));
      return out.join(',');
    });
    if (r !== '-,-,true,false') throw new Error(r);
    // 重新打開 → 記 catchup（下一個有事的日子補播）
    const r2 = await p.evaluate(() => {
      const o = [];
      GAME.setBlock({ me: [], pairs: [] }); o.push(GAME.bondCatchup());
      GAME.clearBondCatchup();
      GAME.setBlock({ me: ['m1', 'm2', 'm3', 'm5', 'm6'], pairs: [] }); o.push(GAME.bondCatchup());
      return o.join(',');
    });
    if (r2 !== 'true,false') throw new Error('補播：' + r2);
    return p;
  }],
  ['開學週的強制日程也算次數（9/2 學生會 +1，重新整理不會重複算）', async (b, base) => {
    // 9/2 的主線已經看過（直接進放學的日程處理）
    const p = await open(b, base, played({ 'riiiize-game': { day: 2, phase: 'afterschool' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, scene_d0902: 1 } }));
    let v = 0;
    for (let i = 0; i < 40 && !v; i++) { v = await p.evaluate(() => GAME.stat('visits', 'council')); await sleep(250); }
    await p.reload(); await sleep(1500);
    v = await p.evaluate(() => GAME.stat('visits', 'council'));
    if (v !== 1) throw new Error('9/2 學生會應該算 1 次：' + v);
    return p;
  }],
  ['日程固定劇情：第 10 次去社團那天停下來播', async (b, base) => {
    const days = { '09-08': 'club' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { visits: { club: 9 } } }));
    await p.evaluate(() => { SITE_DATA.plan.quietUntil = null; SITE_DATA.plan.random.chance = 0; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    let seen = '';
    const first = await p.evaluate(() => SITE_DATA.scenes.act_club_10.filter(s => s.text)[0].text);
    for (let i = 0; i < 30 && seen.indexOf(first) < 0; i++) { await curScene(p); seen = await p.evaluate(() => (document.querySelector('.vn') || {}).textContent || ''); await sleep(300); }
    if (seen.indexOf(first) < 0) throw new Error('沒有播社團第 10 次的劇情');
    const g = await game(p); if (g.day !== 8) throw new Error('應該停在 9/8，現在第 ' + g.day + ' 天');
    return p;
  }],
  ['隨機劇情：機率 100% → 當天的一句話之後播，而且有加分', async (b, base) => {
    const days = { '09-08': 'club', '09-09': 'club' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS, 'riiiize-stats': { visits: { club: 10 } } }));
    await p.evaluate(() => { SITE_DATA.plan.quietUntil = null; SITE_DATA.storySpeed = 1; SITE_DATA.plan.random.chance = 1; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); PLAN.go(); });
    await p.waitForSelector('.vn', { timeout: 8000 }); await sleep(400);
    let sc = '';
    for (let i = 0; i < 40 && !/^rand_club_/.test(sc); i++) { sc = await curScene(p); await sleep(250); }   // 先點掉當天的一句話
    if (!/^rand_club_/.test(sc || '')) throw new Error('先播的不是隨機劇情：' + sc);
    // 日程固定 +1，隨機劇情再 +1（單人 = 那位好感、兩人 = 那兩人關係）
    const fx = await p.evaluate((sc) => { const code = sc.split('_').pop(), ids = code.split('').map(n => GAME.cast().filter(c => String(c.no) === n)[0].id);
      return ids.length === 1 ? GAME.stat('aff', ids[0]) : GAME.stat('pair', ids.slice().sort().join('-')); }, sc);
    if (fx < 2) throw new Error('日程 +1、隨機劇情 +1 應該至少 2：' + sc + ' = ' + fx);
    return p;
  }],
  ['試玩版：最後一天晚上自由用手機 → 按睡覺出現前方施工中，可以存檔、回到手機畫面', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: TRIAL_LAST.day, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, ['freephone_' + TRIAL_LAST.day]: 1, ['daychat_' + TRIAL_LAST.md]: 1 }, riiiizeNoTrial: '0' }));
    await p.evaluate(() => { localStorage.removeItem('riiiizeNoTrial'); const l = document.getElementById('lock'); if (l) l.remove(); PLAN.go(); });
    await p.waitForSelector('.trial-end', { timeout: 15000 });
    if (await p.evaluate(() => !!document.querySelector('.vn'))) throw new Error('擋住之後還在播劇情');
    await p.click('[data-trial-save]'); await sleep(300);
    const msg = await text(p, '.trial-msg');
    const has = await p.evaluate(() => !!GAME.saves().slots[1]);
    if (!has || !/存檔 1/.test(msg || '')) throw new Error('存檔沒有成功：' + msg);
    await p.click('[data-trial-back]'); await sleep(300);
    const back = await p.evaluate(d => !document.querySelector('.trial-end') && GAME.day === d && GAME.phase === 'night', TRIAL_LAST.day);
    if (!back) throw new Error('回到手機畫面失敗');
    return p;
  }],
  ['試玩版最後一天：先出每週卡片（連點繼續只算一次）→ 前方施工中 → 回到手機畫面，畫面沒有卡住', async (b, base) => {
    const wk = [{ day: 8, act: 'club', met: ['m4'], fx: { aff: { m4: 4 }, pair: {} }, rnd: [] }, { day: 13, act: 'sports', met: ['m4'], fx: { aff: { m4: 10 }, pair: {} }, rnd: [] }];
    const p = await open(b, base, played({ 'riiiize-game': { day: TRIAL_LAST.day, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, ['freephone_' + TRIAL_LAST.day]: 1, ['daychat_' + TRIAL_LAST.md]: 1 }, 'riiiize-weekpend': wk, riiiizeNoTrial: '0' }));
    await p.evaluate(() => { localStorage.removeItem('riiiizeNoTrial'); const l = document.getElementById('lock'); if (l) l.remove(); PLAN.go(); });
    await p.waitForSelector('.wk', { timeout: 8000 });
    await p.evaluate(() => { const g = document.querySelector('[data-wk-go]'); g.click(); g.click(); g.click(); });
    await p.waitForSelector('.trial-end', { timeout: 8000 }); await sleep(800);
    await p.click('[data-trial-back]'); await sleep(1200);
    const r = await p.evaluate(() => ({ tr: document.querySelectorAll('.trial-end').length, stage: !!document.querySelector('#day-stage.show, #day-stage:not([hidden])') && getComputedStyle(document.getElementById('day-stage') || document.body).display !== 'none' && !!document.getElementById('day-stage') }));
    if (r.tr) throw new Error('回到手機畫面之後施工中又跑出來了');
    if (r.stage) throw new Error('回到手機畫面之後還蓋著黑底');
    return p;
  }],
  ['星期日：沒有出遊（不出選人畫面）→ 22:00 鎖定畫面＋自由探索提醒 → 解鎖', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'morning' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    if (await p.evaluate(() => !!(SITE_DATA.plan.weekend || SITE_DATA.plan.activities.some(a => a.id === 'wander') || Object.keys(SITE_DATA.scenes).some(k => /^(wk_|rand_wander|act_wander|rand_home)/.test(k))))) throw new Error('星期日出遊、閒晃應該已經刪掉');
    // 鎖定畫面先出現，「自由探索」提醒蓋在鎖定畫面上；點完提醒才解鎖
    await clickStory(p, async () => { if (await p.$('.sch')) throw new Error('星期日不該出現選人畫面'); return !!(await p.$('#lock')) && /自由探索/.test((await text(p, '#vn-text')) || ''); }, 80, true);
    if (!(await p.$('#lock'))) throw new Error('提醒出現時後面不是鎖定畫面');
    await clickStory(p, async () => !(await p.$('.vn')), 20, true); await sleep(500);
    if (await text(p, '#lc-time') !== '22:00') throw new Error('鎖定畫面時間不是 22:00');
    await unlock(p, '1014');
    if (await p.$('#lock')) throw new Error('沒有解鎖');
    return p;
  }],
  ['星期日（第二次以後）：提醒講完、對話框消失 → 置中的「要做什麼？」卡片；選「睡覺」直接進入下一天，選「玩手機」回到手機', async (b, base) => {
    for (const pick of ['sleep', 'phone']) {
      const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'morning' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1, scene_free_phone: 1 } }), { keepFreePhone: true });
      await p.evaluate(() => { SITE_DATA.storySpeed = 1; });
      for (let i = 0; i < 120 && !(await p.$('.fp-ask')); i++) {
        await p.evaluate(() => { const v = document.querySelector('.vn #vn-box'); if (v) v.click(); });
        await sleep(200);
      }
      if (!(await p.$('.fp-ask'))) throw new Error('沒有出現「要做什麼？」卡片');
      if (process.env.SHOT && pick === 'sleep') await p.screenshot({ path: process.env.SHOT });
      const r = await p.evaluate(() => ({ t: document.querySelector('.fp-ask b').textContent, o: [...document.querySelectorAll('.fp-ask button')].map(x => x.textContent).join('/'), vn: !!document.querySelector('.vn') }));
      if (r.t !== '要做什麼？' || r.o !== '玩手機/睡覺') throw new Error('卡片內容：' + JSON.stringify(r));
      if (r.vn) throw new Error('卡片出現時對話框要已經消失');
      await p.click('[data-fp="' + pick + '"]'); await sleep(1500);
      if (pick === 'sleep') {
        let d = 21; for (let i = 0; i < 30 && d === 21; i++) { d = await p.evaluate(() => GAME.day); await sleep(300); }
        if (d <= 21) throw new Error('選睡覺要直接往後進入下一天：' + d);
      } else {
        if (await p.evaluate(() => GAME.day) !== 21) throw new Error('選玩手機要留在今天');
        if (!(await p.$('#lock')) || await p.$('.fp-ask')) throw new Error('選玩手機要回到手機（鎖定畫面），卡片收起來');
      }
      await p.close();
    }
    return null;
  }],
  ['IG：成員的粉絲／追蹤中是固定數字、點不開；不公開帳號旁邊有鎖頭；玩家的粉絲／追蹤中點開只有六位成員', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    const want = { shotaroo0: ['6.5K', '693', false], seokkkk: ['274', '84', true], sungchan913: ['482', '134', true], bin032: ['239', '61', true], '252525252_': ['1.2K', '197', false], antonnie: ['2.8K', '359', false] };
    for (const u in want) {
      await p.evaluate(u => { location.hash = '#/ig/u/' + u; }, u); await sleep(500);
      const r = await p.evaluate(() => ({ nums: [...document.querySelectorAll('.ig-stats > *')].slice(1).map(x => x.querySelector('b').textContent), links: document.querySelectorAll('.ig-stats a').length, lock: !!document.querySelector('.ig-top .ig-user-lock') }));
      if (r.nums.join('/') !== want[u][0] + '/' + want[u][1]) throw new Error(u + ' 的數字：' + r.nums.join('/'));
      if (r.links) throw new Error(u + ' 的粉絲／追蹤中不該點得開');
      if (r.lock !== want[u][2]) throw new Error(u + (want[u][2] ? ' 是不公開帳號，要有鎖頭' : ' 是公開帳號，不該有鎖頭'));
    }
    await p.evaluate(() => { location.hash = '#/ig'; }); await sleep(500);
    if ((await p.$$('.ig-stats a')).length !== 2) throw new Error('玩家的粉絲／追蹤中要點得開');
    const mine = await p.evaluate(() => ({ n: [...document.querySelectorAll('.ig-stats a b')].map(x => x.textContent).join('/'), lock: !!document.querySelector('.ig-top .ig-user-lock') }));
    if (mine.n !== '385/294') throw new Error('玩家的粉絲／追蹤中數字：' + mine.n);
    if (!mine.lock) throw new Error('玩家是不公開帳號，要有鎖頭');
    for (const tab of ['followers', 'following']) {
      await p.evaluate(t => { location.hash = '#/ig/follows/' + t; }, tab); await sleep(500);
      const names = await p.$$eval('#ig-scroll a[href^="#/ig/u/"]', a => [...new Set(a.map(x => decodeURIComponent(x.getAttribute('href').split('/')[3])))].sort().join(','));
      if (names !== '252525252_,antonnie,bin032,seokkkk,shotaroo0,sungchan913') throw new Error(tab + ' 名單：' + names);
    }
    return p;
  }],
  ['存照片：IG 貼文的照片長按（手指）／右鍵（電腦）→「儲存影像」→ 存進遊戲相簿，日期時間是遊戲裡的現在', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn').forEach(v => v.parentNode.removeChild(v)); });
    // 找一則有照片的 IG 貼文
    const u = await p.evaluate(() => { for (const g of [SITE_DATA.instagram].concat(SITE_DATA.instagram.searchOnlyAccounts)) { if ((g.posts || []).some(x => !/\.(mp4|mov|webm)$/i.test((x.images || [x])[0] || ''))) return g.username; } return null; });
    if (!u) throw new Error('找不到有貼文的 IG 帳號');
    // 找第一則是照片（不是影片）的貼文
    let img = null;
    for (let i = 0; i < 12 && !img; i++) {
      await p.evaluate(([u, i]) => { location.hash = '#/ig/u/' + u + '/post/' + i; }, [u, i]); await sleep(500);
      img = await p.$('#app-ig .ig-car img');
    }
    if (!img) throw new Error('找不到有照片的 IG 貼文');
    const before = await p.evaluate(() => SITE_DATA.photos.photos.length);
    // 手指長按
    await p.evaluate(() => { const i = document.querySelector('#app-ig .ig-car img'), r = i.getBoundingClientRect(); i.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20 })); });
    await sleep(700);
    if (!(await p.$('.ps-sheet-wrap.show [data-ps-save]'))) throw new Error('長按沒有跳出「儲存影像」');
    await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })));
    await p.click('[data-ps-save]'); await sleep(500);
    // 電腦右鍵
    await p.click('#app-ig .ig-car img', { button: 'right' }); await sleep(400);
    if (!(await p.$('.ps-sheet-wrap.show [data-ps-save]'))) throw new Error('右鍵沒有跳出「儲存影像」');
    await p.click('[data-ps-close] >> nth=1'); await sleep(400);
    const r = await p.evaluate(() => ({ n: SITE_DATA.photos.photos.length, last: SITE_DATA.photos.photos[SITE_DATA.photos.photos.length - 1], saved: JSON.parse(localStorage.getItem('riiiize-savedphotos') || '[]').length }));
    if (r.n !== before + 1 || r.saved !== 1) throw new Error('要存一張（取消的不算）：' + JSON.stringify(r));
    if (r.last.date !== '2025年9月7日' || !/^下午 10:\d\d$/.test(r.last.time)) throw new Error('日期時間要是遊戲裡的現在：' + r.last.date + ' ' + r.last.time);
    // 影片：做一則有影片的 X 貼文來試（右鍵 → 儲存影片）；限時動態不能存
    await p.evaluate(() => { location.hash = '#/x'; }); await sleep(600);
    await p.evaluate(() => { const box = document.createElement('div'); box.className = 'x-imgs'; box.innerHTML = '<video src="images/test.mp4#t=0.1" style="width:200px;height:120px;display:block"></video>'; document.getElementById('app-x').appendChild(box); });
    await p.evaluate(() => { const v = document.querySelector('#app-x .x-imgs video[src^="images/test"]'); v.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); });
    await sleep(400);
    if (await text(p, '[data-ps-save]') !== '儲存影片') throw new Error('影片要跳出「儲存影片」');
    await p.click('[data-ps-save]'); await sleep(400);
    const lastV = await p.evaluate(() => SITE_DATA.photos.photos[SITE_DATA.photos.photos.length - 1].image);
    if (lastV !== 'images/test.mp4') throw new Error('影片要存進相簿：' + lastV);
    await p.evaluate(() => { const m = document.createElement('img'); m.src = 'x.jpg'; const d = document.createElement('div'); d.id = 'ig-story-media'; d.appendChild(m); document.getElementById('app-ig').appendChild(d); m.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); });
    await sleep(300);
    if (await p.$('.ps-sheet-wrap.show')) throw new Error('限時動態不能存');
    await p.reload(); await sleep(1500);
    if (await p.evaluate(() => SITE_DATA.photos.photos.filter(x => x.saved).length) !== 2) throw new Error('重新整理之後還要在相簿裡');
    return p;
  }],
  ['IG 首頁、發文、限動、通知：主畫面點 IG → 首頁動態；從手機選照片發文／限動；下週打開手機有讚（少於粉絲數、名字是成員）→ 通知、鎖定畫面、通知中心', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'night' }, 'riiiize-flags': Object.assign({ freephone_14: 1, 'daychat_09-14': 1, giftdone_14: 1, phone_unlocked: 1 }, NIGHT7_FLAGS) }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn').forEach(v => v.parentNode.removeChild(v)); location.hash = '#/home'; });
    await sleep(500);
    const href = await p.$eval('.home-grid a[aria-label="Instagram"]', a => a.getAttribute('href'));
    if (href !== '#/ig/home') throw new Error('主畫面的 IG 要打開首頁：' + href);
    await p.evaluate(() => { location.hash = '#/ig/home'; }); await sleep(700);
    if (!(await p.$('#ig-tabbar:not([hidden])'))) throw new Error('要有分頁列');
    if (!(await p.$$('.ig-feed-post')).length) throw new Error('首頁要有貼文');
    if (!(await p.$('.ig-stories-row [data-ig-newstory]'))) throw new Error('限動列第一個是「你的限動」（＋）');
    // 發文：＋ → 貼文 → 選照片 → 寫說明 → 分享
    await p.click('[data-ig-new]'); await sleep(300);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-ig-pick="post"]')]);
    await fc.setFiles(require('path').join(__dirname, '..', 'images', 'default_avatar.png'));
    await p.waitForSelector('#ig-compose-cap', { timeout: 8000 });
    await p.fill('#ig-compose-cap', '測試發文');
    await p.click('[data-ig-share]'); await sleep(1200);
    if ((await p.evaluate(() => location.hash)) !== '#/ig') throw new Error('發文後到自己的個人頁');
    const first = await p.$eval('#ig-scroll .ig-grid a', a => a.getAttribute('href'));
    if (first !== '#/ig/post/0') throw new Error('新貼文要在第一格：' + first);
    // 限動：首頁「你的限動」＋
    await p.evaluate(() => { location.hash = '#/ig/home'; }); await sleep(500);
    const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-ig-newstory]')]);
    await fc2.setFiles(require('path').join(__dirname, '..', 'images', 'default_avatar.png'));
    await p.waitForSelector('.ig-compose-story', { timeout: 8000 });
    await p.click('[data-ig-share]'); await sleep(1200);
    if (!(await p.$('.ig-stories-row a[href="#/ig/story/me"] .has-story'))) throw new Error('發了限動，「你的限動」要有彩色外框');
    // 當天還沒有讚
    if (await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-igmine')).notifs.length)) throw new Error('當天不該有讚');
    // 下週（第 21 天）打開手機
    await p.evaluate(() => { GAME.setDay(21); location.hash = '#/home'; }); await sleep(300);
    await p.evaluate(() => { location.hash = '#/ig/home'; }); await sleep(800);
    const m = await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-igmine')));
    if (m.notifs.length !== 2) throw new Error('貼文、限動各一則通知：' + m.notifs.length);
    const members = ['shotaroo0', 'seokkkk', 'sungchan913', 'bin032', '252525252_', 'antonnie'];
    for (const x of m.posts.concat(m.stories)) {
      if (!(x.likes > 0 && x.likes < 385)) throw new Error('讚數要少於粉絲數：' + x.likes);
      if (!x.likers.length || x.likers.some(u => members.indexOf(u) < 0)) throw new Error('顯示的人要是成員：' + x.likers);
    }
    if (!(await p.$('.ig-home-top .ig-tab-dot'))) throw new Error('有新通知：首頁右上角的愛心要有紅點');
    await p.evaluate(() => { location.hash = '#/home'; }); await sleep(500);
    if (!(await p.$('.home-grid .app-icon[href="#/ig/home"] .app-dot'))) throw new Error('有 IG 通知：主畫面的 IG 圖示要有紅點');
    await p.evaluate(() => { location.hash = '#/ig/home'; }); await sleep(600);
    if ((await p.$$('#ig-tabbar > a, #ig-tabbar > button')).length !== 3) throw new Error('分頁列只有首頁、＋、個人主頁');
    // 通知中心
    await p.click('#nc-pull'); await sleep(500);
    const nc = await p.$$eval('#nc .lc-note b', a => a.map(x => x.textContent));
    if (nc.filter(x => x === 'Instagram').length !== 2) throw new Error('通知中心要有 IG 通知：' + nc.join('、'));
    await p.click('#nc [data-nc-open]'); await sleep(800);
    if ((await p.evaluate(() => location.hash)) !== '#/ig/activity') throw new Error('點 IG 通知 → IG 通知頁');
    const acts = await p.$$eval('.ig-act-t', a => a.map(x => x.textContent));
    if (acts.length !== 2 || !/說你的貼文讚/.test(acts.join(''))) throw new Error('通知頁：' + acts.join('｜'));
    if (await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-igmine')).notifs.some(n => !n.seen))) throw new Error('打開通知頁之後要算看過');
    await p.evaluate(() => { location.hash = '#/home'; }); await sleep(500);
    if (await p.$('.home-grid .app-icon[href="#/ig/home"] .app-dot')) throw new Error('看過通知之後，主畫面的 IG 圖示紅點要消失');
    // 貼文頁的讚
    await p.evaluate(() => { location.hash = '#/ig/post/0'; }); await sleep(600);
    const liked = await text(p, '#ig-post-actions .ig-likedby');
    if (!/和其他 \d+ 人都說讚/.test(liked || '')) throw new Error('貼文要顯示「XXX 和其他 N 人都說讚」：' + liked);
    return p;
  }],
  ['鎖定畫面：密碼連續輸錯 5 次 → 跳出粉色卡片「你的密碼是 1014。」；按「好」收起來，之後照常解鎖', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); SOSHO.lock({ onUnlock: function () {} }); }); await sleep(600);
    await p.mouse.move(195, 780); await p.mouse.down(); await p.mouse.move(195, 300, { steps: 10 }); await p.mouse.up(); await sleep(600);
    for (let n = 1; n <= 5; n++) {
      for (const c of '0000') { await p.click('[data-lock="' + c + '"]'); await sleep(60); }
      await sleep(700);
      if (n < 5 && await p.$('.lock-hint')) throw new Error('第 ' + n + ' 次就跳出來了');
    }
    await sleep(400);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    const t = await text(p, '.lock-hint p');
    if (t !== '你的密碼是 1014。') throw new Error('卡片內容：' + t);
    await p.click('[data-lockhint-ok]'); await sleep(300);
    if (await p.$('.lock-hint')) throw new Error('按「好」要收起來');
    for (const c of '1014') { await p.click('[data-lock="' + c + '"]'); await sleep(80); }
    await sleep(1200);
    if (await p.$('#lock')) throw new Error('之後要能照常解鎖');
    return p;
  }],
  ['IG 限時動態只顯示 24 小時；玩家的限動可以「⋯」→ 加到精選，過期後在精選和典藏；摯友功能先藏起來', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'night' }, 'riiiize-flags': Object.assign({ freephone_14: 1, 'daychat_09-14': 1, giftdone_14: 1, phone_unlocked: 1 }, NIGHT7_FLAGS) }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn').forEach(v => v.parentNode.removeChild(v));
      // data.js 的限動：成員 9/14 發的、9/10 發的（已過期）
      const a = SITE_DATA.instagram.searchOnlyAccounts.filter(x => x.username === 'antonnie')[0];
      a.story = [{ image: 'images/default_avatar.png', from: '09-14', time: '9月14日' }, { image: 'images/placeholder.jpg', from: '09-10', time: '9月10日' }];
      location.hash = '#/ig/home'; });
    await sleep(700);
    if (!(await p.$('.ig-stories-row a[href*="antonnie"] .has-story'))) throw new Error('成員當天的限動要在限動列');
    // 精選裡照時間排（舊的在前）
    await p.evaluate(() => { const a = SITE_DATA.instagram.searchOnlyAccounts.filter(x => x.username === 'antonnie')[0];
      a.highlights = [{ label: '測試', image: 'images/placeholder.jpg', stories: [{ image: 'images/placeholder.jpg?b', from: '09-12' }, { image: 'images/placeholder.jpg?a', from: '09-05' }, { image: 'images/placeholder.jpg?c', from: '09-05', hm: '20:00' }] }];
      location.hash = '#/ig/u/antonnie/story/0'; });
    await sleep(800);
    const order = [];
    for (let k = 0; k < 3; k++) { order.push(await p.$eval('#ig-story-media img', x => x.getAttribute('src').slice(-1))); await p.click('.ig-story-tap [data-next]'); await sleep(400); }
    if (order.join('') !== 'acb') throw new Error('精選要照時間排：' + order.join(''));
    await p.evaluate(() => { location.hash = '#/ig/home'; }); await sleep(600);
    // 玩家發限動
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-ig-newstory]')]);
    await fc.setFiles(require('path').join(__dirname, '..', 'images', 'default_avatar.png'));
    await p.waitForSelector('.ig-compose-story', { timeout: 8000 });
    await p.click('[data-ig-share]'); await sleep(1200);
    // 「⋯」→ 加到精選 → 新增「日常」
    await p.evaluate(() => { location.hash = '#/ig/story/me'; }); await sleep(800);
    await p.click('[data-story-menu]'); await sleep(400);
    await p.click('[data-story-hl]'); await sleep(300);
    await p.fill('.ig-hl-new input', '日常'); await p.click('.ig-hl-new button'); await sleep(1000);
    // 隔天：限動列沒有了，精選還在、典藏也有
    await p.evaluate(() => { GAME.setDay(16); location.hash = '#/ig/home'; }); await sleep(800);
    if (await p.$('.ig-stories-row .has-story')) throw new Error('過了 24 小時，限動列不該有彩色外框');
    await p.evaluate(() => { location.hash = '#/ig'; }); await sleep(700);
    const hl = await p.$$eval('#ig-scroll .ig-hl-label', a => a.map(x => x.textContent));
    if (hl.indexOf('日常') < 0) throw new Error('精選要有「日常」：' + hl.join('、'));
    await p.evaluate(() => { location.hash = '#/ig/archive'; }); await sleep(600);
    if (!(await p.$$('.ig-arch-grid a')).length) throw new Error('典藏要有發過的限動');
    // 摯友：設定裡沒有
    await p.evaluate(() => { location.hash = '#/ig/settings'; }); await sleep(600);
    if ((await p.$$eval('.ig-set-label', a => a.map(x => x.textContent))).indexOf('摯友') >= 0) throw new Error('設定不該有「摯友」');
    return p;
  }],
  ['IG 貼文頁：留言直接顯示在貼文下面（首頁點留言進來也看得到）；可以按讚、回覆、在下面直接留言', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 365, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn').forEach(v => v.parentNode.removeChild(v));
      // 留言是 SORT 的內容（目前可能沒有）：先幫一則成員的貼文加一則留言
      const g = SITE_DATA.instagram.searchOnlyAccounts.filter(a => (a.posts || []).length)[0]; g.posts[0].comments = [{ user: g.username, text: '測試留言', time: '1天' }];
      location.hash = '#/ig/home'; });
    await sleep(800);
    const link = await p.$('#ig-scroll .ig-cmt-n:has(span)');   // 首頁貼文的留言鍵（有留言數的那則）
    if (!link) throw new Error('首頁要有留言數');
    await link.click(); await sleep(700);
    const n = await p.$$eval('#ig-cmt-inline .ig-cmt:not(.ig-cmt-sub)', a => a.length);
    if (!n) throw new Error('貼文頁要直接顯示留言');
    if (process.env.SHOT) { await p.evaluate(() => { const sc = document.getElementById('ig-scroll'); sc.scrollTop = sc.scrollHeight; }); await sleep(300); await p.screenshot({ path: process.env.SHOT }); }
    await p.click('#ig-cmt-inline [data-clike] >> nth=0'); await sleep(200);
    if (!(await p.$('#ig-cmt-inline [data-clike].on-like'))) throw new Error('貼文頁的留言要能按讚');
    await p.click('#ig-cmt-inline [data-reply] >> nth=0'); await sleep(200);
    if (!/^@/.test(await p.$eval('#ig-cmt-form-inline input', e => e.value))) throw new Error('按回覆要帶入 @帳號');
    await p.fill('#ig-cmt-form-inline input', '貼文頁留言測試'); await p.click('#ig-cmt-form-inline button'); await sleep(300);
    if ((await p.$eval('#ig-cmt-inline', e => e.textContent)).indexOf('貼文頁留言測試') < 0) throw new Error('留言要出現在下面');
    return p;
  }],
  ['節日（10/6 中秋節，星期一）：日程照排照算；晚上不能自由使用手機（直接進入下一天）', async (b, base) => {
    const days = { '10-06': 'council' };
    const p = await open(b, base, played({ 'riiiize-plan': { months: MONTHS.reduce((o, m) => (o[m] = 1, o), {}), days }, 'riiiize-game': { day: 36, phase: 'morning' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, scene_free_phone: 1, plan_tutorial: 1 } }), { keepFreePhone: true });
    await p.evaluate(() => { SITE_DATA.storySpeed = 1; SITE_DATA.plan.random.chance = 0; });
    if (await p.evaluate(() => GAME.date(36).getDay()) !== 1) throw new Error('10/6 應該是星期一');
    for (let i = 0; i < 300 && !(await p.$('.fp-ask')); i++) {
      await p.evaluate(() => {
        const c = document.querySelector('[data-vn-choice]'); if (c) { c.click(); return; }
        const chip = document.querySelector('#kk-choices .kk-chip'); if (chip) { chip.click(); const x = document.querySelector('.kk-send'); if (x) x.click(); return; }
        if (document.getElementById('phone').classList.contains('only-kakao')) { const k = document.querySelector('a.app-icon[href="#/kakao"]'); if (k) k.click(); return; }
        const v = document.querySelector('.vn #vn-box'); if (v) v.click();
      });
      await sleep(150);
      if (await p.evaluate(() => GAME.day) !== 36) break;
    }
    const r = await p.evaluate(() => ({ day: GAME.day, card: !!document.querySelector('.fp-ask'), visits: GAME.stat('visits', 'council') }));
    if (r.day === 36 || r.card) throw new Error('節日晚上不該自由使用手機，要直接進入下一天：' + JSON.stringify(r));
    if (r.visits < 1) throw new Error('放假日的日程要照算：' + JSON.stringify(r));
    return p;
  }],
  ['14 日送禮：請別人送（兩次選擇）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'morning' } }));
    await p.waitForSelector('.sch-col button', { timeout: 8000 });
    await p.click('.sch-col button >> nth=1'); await sleep(400);
    await p.click('.sch-cast button >> nth=0'); await p.click('[data-go]'); await sleep(400);
    const n = await p.$$eval('.sch-cast button', a => a.length);
    if (n !== 5) throw new Error('第二次選人應該少掉送禮的人，現在 ' + n + ' 人');
    await p.click('.sch-cast button >> nth=2'); await p.click('[data-go]'); await sleep(1200);
    const pair = await p.evaluate(() => GAME.stat('pair', 'm1-m4'));
    if (pair !== 2) throw new Error('關係值不對：' + pair);
    // 請將太郎送給元彬 → 播 gift_by_m1_m4
    await sleep(2000);
    const t = await text(p, '#vn-text');
    const exp = await p.evaluate(() => SITE_DATA.scenes.gift_by_m1_m4.filter(s => s.text)[0].text.slice(0, 6));
    if (!(t || '').includes(exp)) throw new Error('送禮劇情：' + t);
    return p;
  }],
  ['14 日送禮：送元彬 → gift_m4，好感 +3', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'morning' } }));
    await p.waitForSelector('.sch-col button', { timeout: 8000 });
    await p.click('.sch-col button >> nth=0'); await sleep(400);
    await p.click('.sch-cast button >> nth=3'); await p.click('[data-go]'); await sleep(2600);
    const t1 = await text(p, '#vn-text');
    const exp1 = await p.evaluate(() => SITE_DATA.scenes.gift_m4.filter(s => s.text)[0].text.slice(0, 6));   // 不寫死台詞：改了劇情也不會壞
    if (!(t1 || '').includes(exp1)) throw new Error('送禮劇情：' + t1);
    if (await p.evaluate(() => GAME.stat('aff', 'm4')) !== 3) throw new Error('好感沒有 +3');
    return p;
  }],
  ['結局：六人都覺醒 → 喚醒 = TRUE END，點一下回到鎖定畫面', async (b, base) => {
    const p = await ending(b, base, true, 0, 'TRUE END');
    await p.click('.end-card'); await sleep(2000);
    const r = await p.evaluate(() => ({ lock: !!document.getElementById('lock'), stage: !!document.getElementById('day-stage'), ended: GAME.ended }));
    if (!r.lock || r.stage || r.ended !== 'explore') throw new Error('結局之後：' + JSON.stringify(r));
    return p;
  }],
  ['結局：六人都覺醒 → 留下 = DREAM END 1，之後回到 9/1（第 2 輪）', async (b, base) => {
    const p = await ending(b, base, true, 1, 'DREAM END 1');
    await p.click('.end-card'); await sleep(2500);
    const g = await game(p);
    if (g.loop !== 2 || g.day !== 1) throw new Error('沒有回到第 2 輪 9/1：' + JSON.stringify(g));
    const hasLoopSave = await p.evaluate(() => !!JSON.parse(localStorage.getItem('riiiizeSaves')).loop);
    if (!hasLoopSave) throw new Error('沒有「循環前的存檔」');
    return p;
  }],
  ['結局：有人沒覺醒 = DREAM END 2', async (b, base) => ending(b, base, false, 0, 'DREAM END 2')],
  ['存檔與讀檔：存在格 1，往後跳，再讀回來', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' } }));
    await p.evaluate(() => GAME.save(1));
    await p.evaluate(() => GAME.setDay(40));
    await p.evaluate(() => GAME.load(1)); await sleep(1800);
    const g = await game(p); if (g.day !== 21) throw new Error('讀檔後不是第 21 天：' + g.day);
    if (await p.$('.title-scr')) throw new Error('讀檔後不該出現標題畫面');
    return p;
  }],
  ['劇情：快轉只跳過看過的台詞', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked');
      SITE_DATA.scenes.__t1 = [{ text: '第一句' }, { text: '第二句' }, { text: '第三句' }];
      window.__d = 0; STORY.play('__t1', () => { window.__d = 1; }); });
    await clickStory(p, async () => p.evaluate(() => window.__d === 1));
    await p.evaluate(() => { SITE_DATA.scenes.__t1.push({ text: '新的第四句' }); window.__d = 0; STORY.play('__t1', () => { window.__d = 1; }); });
    await sleep(300); await p.click('[data-vn-skip]'); await sleep(1200);
    const t = await text(p, '.vn-text');
    if (t !== '新的第四句') throw new Error('快轉應該停在沒看過的句子，現在是：' + t);
    return p;
  }],
  ['覺醒線索：看到 IG 貼文 1 秒 → 覺醒度 +1，劇情加覺醒度無效', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked');
      delete SITE_DATA.clues.m4_2;   // 這個測試只測「看到 1 秒就算」：拿掉 m4_2 的強制聊天
      window.__clueIdx = SITE_DATA.instagram.searchOnlyAccounts.filter(a => a.username === 'bin032')[0].posts.push({ images: ['images/cast/m4.jpg'], caption: '線索', time: '9月20日', clue: 'm4_2' }) - 1;   // 編號照貼文數（SORT 加的貼文會變）
      GAME.apply({ awake: { m4: 5 } }); });
    if (await p.evaluate(() => GAME.stat('awake', 'm4')) !== 0) throw new Error('劇情效果不該加覺醒度');
    await p.evaluate(() => location.hash = '#/ig/u/bin032/post/' + window.__clueIdx); await sleep(1600);
    const r = await p.evaluate(() => ({ awake: GAME.stat('awake', 'm4'), flag: SOSHO.hasFlag('clue_m4_2'), vn: !!document.querySelector('.vn') }));
    if (r.awake !== 1 || !r.flag) throw new Error('沒有算到線索：' + JSON.stringify(r));
    // 覺醒劇情（awake_m4_2）寫了才會播
    if (await p.evaluate(() => !!SITE_DATA.scenes.awake_m4_2)) { if (!r.vn) throw new Error('找到線索後沒有播 awake_m4_2'); await clickStory(p); }
    await p.evaluate(() => location.hash = '#/ig/u/bin032'); await sleep(300);
    await p.evaluate(() => location.hash = '#/ig/u/bin032/post/' + window.__clueIdx); await sleep(1600);
    if (await p.evaluate(() => GAME.stat('awake', 'm4')) !== 1) throw new Error('同一個線索不該算兩次');
    return p;
  }],
  ['覺醒線索後續：置頂備忘錄 → 強制傳給將太郎；元彬貼文 → 強制留言', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 77, phase: 'night' } }));   // 11/16 星期日
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/notes/n/n_council'; });
    // 有開頭劇情（intro）：在觸發的地方（備忘錄）先播，播完才打開聊天室
    if (await p.evaluate(() => !!((SITE_DATA.clues || {}).m1_1 || {}).chat && !!SITE_DATA.clues.m1_1.chat.intro)) {
      await p.waitForSelector('.vn', { timeout: 8000 });
      if ((await p.evaluate(() => location.hash)).indexOf('#/notes/') !== 0) throw new Error('開頭劇情不是在備忘錄（觸發的地方）播');
      await clickStory(p, async () => !!(await p.$('#kk-choices .kk-chip')));
    }
    await p.waitForSelector('#kk-choices .kk-chip', { timeout: 8000 });
    if (await p.evaluate(() => location.hash) !== '#/kakao/chat/f1') throw new Error('沒有打開將太郎的聊天室');
    if (await p.evaluate(() => GAME.stat('awake', 'm1')) !== 0) throw new Error('還沒傳就算了線索');
    await p.click('#kk-choices .kk-chip'); await sleep(200); await p.click('.kk-send');
    // 選項裡的換行要留著（輸入框是單行，不能從輸入框拿文字）
    if (await p.evaluate(() => SITE_DATA.clues.m1_1.chat.steps[0].choices[0].text.indexOf('\n') >= 0)) {
      await sleep(300);
      if (await p.evaluate(() => [...document.querySelectorAll('.kk-msg.me .kk-bubble')].pop().innerText.indexOf('\n') < 0)) throw new Error('傳出去的訊息換行不見了');
    }
    for (let i = 0; i < 80 && !(await p.evaluate(() => GAME.stat('awake', 'm1'))); i++) await sleep(300);
    if (await p.evaluate(() => GAME.stat('awake', 'm1')) !== 1) throw new Error('聊完沒有算線索');
    await clickStory(p);
    await p.evaluate(() => location.hash = '#/ig/u/bin032'); await sleep(500);
    // 元彬寫了 clue m4_1 的貼文（編號照貼文順序，SORT 加的貼文會變）
    const postHash = await p.evaluate(() => '#/ig/u/bin032/post/' + SITE_DATA.instagram.searchOnlyAccounts.filter(a => a.username === 'bin032')[0].posts.findIndex(x => x.clue === 'm4_1'));
    await p.evaluate(h => location.hash = h, postHash);
    await p.waitForSelector('#ig-sheet.forced #ig-cmt-form button:not([disabled])', { timeout: 8000 });
    await p.evaluate(() => location.hash = '#/home'); await sleep(900);
    if (await p.evaluate(() => location.hash) !== postHash) throw new Error('強制留言時可以離開');
    await p.click('#ig-sheet.forced #ig-cmt-form button');
    // 元彬回覆 →（頭痛的劇情 clue_m4_1_ache，寫了才會播）→ 再留一次言 → 🙄
    if (await p.evaluate(() => !!SITE_DATA.scenes.clue_m4_1_ache)) await p.waitForSelector('.vn', { timeout: 8000 }); else await sleep(2500);
    if ((await p.evaluate(() => document.getElementById('ig-cmt-list').textContent)).indexOf('講過好多次') < 0) throw new Error('元彬沒有回覆留言');
    await clickStory(p, async () => !!(await p.$('#ig-sheet.forced #ig-cmt-form button:not([disabled])')));
    await p.waitForSelector('#ig-sheet.forced #ig-cmt-form button:not([disabled])', { timeout: 8000 });
    await p.click('#ig-sheet.forced #ig-cmt-form button');
    for (let i = 0; i < 30 && !(await p.evaluate(() => GAME.stat('awake', 'm4'))); i++) await sleep(300);
    const txt = await p.evaluate(() => document.getElementById('ig-cmt-list').textContent);
    if (txt.indexOf('心願') < 0 || txt.indexOf('🙄') < 0) throw new Error('第二次留言或元彬的 🙄 沒有出現');
    if (await p.evaluate(() => GAME.stat('awake', 'm4')) !== 1) throw new Error('留言後沒有算線索');
    return p;
  }],
  ['相簿「已隱藏」：密碼 data.js 的 hiddenPasscode；輸錯 5 次提示換成 wrongHint；輸對才打開', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); location.hash = '#/photos/album/hidden'; });
    await p.waitForSelector('#pt-lock-dots', { timeout: 8000 });
    const P = await p.evaluate(() => SITE_DATA.photos);
    if (P.hiddenAlwaysWrong) return p;
    const press = async code => { for (const k of code) { await p.click('[data-ppin="' + k + '"]'); await sleep(60); } await sleep(700); };
    const wrong = P.hiddenPasscode === '1111' ? '2222' : '1111';
    for (let i = 0; i < (P.wrongHintAfter || 5) - 1; i++) await press(wrong);
    if (P.wrongHint && (await p.evaluate(() => document.getElementById('pt-lock-hint').textContent)) === P.wrongHint) throw new Error('還沒輸錯夠多次就出現提示');
    await press(wrong);
    if (P.wrongHint && (await p.evaluate(() => document.getElementById('pt-lock-hint').textContent)) !== P.wrongHint) throw new Error('輸錯夠多次沒有出現提示');
    await press(P.hiddenPasscode);
    if (await p.$('#pt-lock-dots')) throw new Error('輸入正確密碼沒有打開');
    if (!(await p.evaluate(() => SOSHO.hasFlag('photos_hidden_unlocked')))) throw new Error('沒有記錄旗標');
    return p;
  }],
  ['打給將太郎：接起來 → 選「想聽你的聲音」第一次好感 +1，第二次不加；「打錯了」也會掛斷', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepFreePhone: true });
    await p.evaluate(() => { SITE_DATA.storySpeed = 1; const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove()); location.hash = '#/kakao/chat/f1'; });
    await sleep(800);
    const talk = async label => {
      await p.click('.kk-chat-head [data-kcall]');
      await p.waitForSelector('[data-kc-choice]', { timeout: 15000 });
      await p.locator('[data-kc-choice]', { hasText: label }).first().click();
      for (let i = 0; i < 120 && (await p.$('.kc')); i++) await sleep(250);
      if (await p.$('.kc')) throw new Error('通話沒有結束');
      return p.evaluate(() => document.body.dataset.lastCaps || '');
    };
    const a0 = await p.evaluate(() => GAME.stat('aff', 'm1'));
    await talk('想聽你的聲音');
    const a1 = await p.evaluate(() => GAME.stat('aff', 'm1'));
    if (a1 !== a0 + 1) throw new Error('第一次沒有 +1：' + a0 + ' → ' + a1);
    await talk('想聽你的聲音');
    if (await p.evaluate(() => GAME.stat('aff', 'm1')) !== a1) throw new Error('第二次不該再加');
    await talk('打錯了');
    return p;
  }],
  ['IG 首頁動態：多張貼文滑到第幾張，右上角數字跟著換', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepFreePhone: true });
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove()); location.hash = '#/ig/home'; });
    await sleep(1200);
    const has = await p.evaluate(() => { const c = [...document.querySelectorAll('.ig-feed-car')].find(x => x.children.length > 1); if (!c) return false; c.id = '__car'; c.scrollIntoView(); return c.children.length; });
    if (!has) return p;   // 目前動態裡沒有多張的貼文
    await p.evaluate(() => { const c = document.getElementById('__car'); c.scrollLeft = c.clientWidth; c.dispatchEvent(new Event('scroll')); });
    await sleep(400);
    const t = await p.evaluate(() => document.getElementById('__car').parentNode.querySelector('.ig-car-count').textContent);
    if (t !== '2/' + has) throw new Error('滑到第 2 張，數字是 ' + t);
    return p;
  }],
  ['IG 限時動態：下面沒有傳訊息的輸入框，只有愛心（按了變紅）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepFreePhone: true });
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove()); location.hash = '#/ig/home'; });
    await sleep(1200);
    // 找一則看得到的精選動態（成員頁面上的）
    let found = false;
    for (const u of ['252525252_', 'bin032', 'sungchan913', 'seokkkk', 'antonnie']) {
      await p.evaluate(h => location.hash = h, '#/ig/u/' + u + '/story/0'); await sleep(700);
      if (await p.$('.ig-story')) { found = true; break; }
    }
    if (!found) throw new Error('找不到看得到的精選動態');
    if (await p.$('.ig-story input, .ig-story-msg')) throw new Error('還有傳訊息的輸入框');
    await p.click('#ig-story-like'); await sleep(200);
    if (!(await p.$('#ig-story-like.on-like'))) throw new Error('愛心按了沒有變紅');
    return p;
  }],
  ['KakaoTalk 影片：關鍵字回覆、即時訊息都可以是影片（聊天室出現影片泡泡、列表顯示「影片」）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }), { keepFreePhone: true });
    await p.evaluate(() => {
      const f = SITE_DATA.kakao.friends.find(x => x.id === 'f2');
      f.replies.unshift({ keywords: ['測影片ㄅ'], reply: [{ video: 'videos/intro_m1.mp4' }] });
      const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); document.querySelectorAll('.vn, .fp-ask').forEach(e => e.remove()); location.hash = '#/kakao/chat/f2';
    });
    await sleep(800);
    await p.fill('#kk-form [name=m]', '測影片ㄅ'); await p.evaluate(() => document.querySelector('#kk-form').requestSubmit());
    await p.waitForSelector('.kk-msg.them .kk-video video', { timeout: 10000 });
    await p.evaluate(() => { SITE_DATA.kakao.live.push({ id: 't_vid', when: 't_vid_go', room: 'f3', video: 'videos/intro_m2.mp4' }); SOSHO.setFlag('t_vid_go'); location.hash = '#/kakao'; });
    for (let i = 0; i < 40; i++) { if (await p.evaluate(() => ((JSON.parse(localStorage.getItem('riiiize-kakao') || '{}').msgs || {}).f3 || []).some(m => m.video))) break; await sleep(250); }
    if (!(await p.evaluate(() => ((JSON.parse(localStorage.getItem('riiiize-kakao') || '{}').msgs || {}).f3 || []).some(m => m.video === 'videos/intro_m2.mp4')))) throw new Error('即時訊息的影片沒有傳來');
    return p;
  }],
  ['配對選擇先不用（pairBlock: false）：以前選過的不想配對也不算', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 40, phase: 'night' } }));
    const r = await p.evaluate(() => { SITE_DATA.game.pairBlock = false; GAME.setBlock({ me: ['m4'], pairs: ['m4-m6'] }); return [GAME.blockedMe('m4'), GAME.blockedPair('m4', 'm6'), GAME.blockedAny(['m4', 'm6'])].join(); });
    if (r !== 'false,false,false') throw new Error(r);
    return p;
  }],
  ['強制聊天：不能離開聊天室', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-plan': { months: {}, days: {} } }));
    await clickStory(p, async () => (await p.evaluate(() => location.hash)).indexOf('#/kakao/chat/') === 0, 250);   // 中間有元彬的出場動畫（9 秒）
    await p.evaluate(() => location.hash = '#/home'); await sleep(500);
    if (await p.evaluate(() => location.hash) !== '#/kakao/chat/f4') throw new Error('離開了聊天室');
    if (await p.$('[data-kback]')) throw new Error('不該有返回鍵');
    return p;
  }],
  ['劇情插入圖片／影片：圖片停住點一下才繼續；影片 next: auto 播完自動接下一句', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await sleep(500);
    await p.evaluate(() => { SITE_DATA.storySpeed = 1; SITE_DATA.scenes.__m = [{ text: '之前' }, { media: 'images/placeholder.jpg' }, { text: '圖片之後' }, { media: 'images/sort/igstory_seokkkk_mx9dgd6r1.mp4', next: 'auto' }, { text: '影片之後' }]; STORY.play('__m'); });
    await sleep(2600); await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (!(await p.$('.vn-media.show img'))) throw new Error('沒有出現圖片');
    await sleep(1500);
    if (!(await p.$('.vn-media'))) throw new Error('圖片沒點就自己消失了');
    await p.evaluate(() => document.querySelector('.vn-media').click()); await sleep(900);
    if (!/圖片之後/.test(await text(p, '#vn-text') || '')) throw new Error('圖片之後的台詞：' + await text(p, '#vn-text'));
    await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (!(await p.$('.vn-media video'))) throw new Error('沒有出現影片');
    const t0 = Date.now();
    while (Date.now() - t0 < 30000 && await p.$('.vn-media')) await sleep(300);
    if (await p.$('.vn-media')) throw new Error('影片播完沒有自動接下一句');
    await sleep(500);
    if (!/影片之後/.test(await text(p, '#vn-text') || '')) throw new Error('影片之後的台詞：' + await text(p, '#vn-text'));
    return p;
  }],
  ['劇情謎題：搜尋關鍵字答錯有提示、答對才往下；限時謎題時間到跳到 fail；放棄（按兩下）跳到 fail、noGiveUp 沒有放棄；解過的謎題不再出現', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await sleep(500);
    await p.evaluate(() => { SITE_DATA.storySpeed = 1; SITE_DATA.scenes.__pz = [{ text: '之前' }, { puzzle: { id: 'tS', type: 'search', q: '找帳號', answer: ['riize'], effects: { flag: 'pz_s_ok' } } }, { text: '搜到了' },
      { puzzle: { id: 'tT', type: 'code', answer: '12', limit: 3 }, fail: 'bad' }, { text: '解開限時' }, { end: true }, { label: 'bad' }, { text: '時間到了' }]; STORY.play('__pz'); });
    await sleep(2600); await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (!(await p.$('.pk-pz .pk-srch'))) throw new Error('沒有出現搜尋謎題');
    if (await p.$('.pk-pz-x')) throw new Error('劇情裡的謎題不能取消');
    const enter = v => p.evaluate(v => { const i = document.querySelector('.pk-srch input'); i.value = v; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, v);
    await enter('abc'); await sleep(400);
    if (!/找不到/.test(await text(p, '.pk-pz-msg'))) throw new Error('答錯要說找不到：' + await text(p, '.pk-pz-msg'));
    await enter('ＲＩＩＺＥ 官方帳號'); await sleep(1600);
    if (await p.$('.pk-pz')) throw new Error('答對後謎題沒有關掉');
    if (!(await p.evaluate(() => SOSHO.hasFlag('puzzle_tS') && SOSHO.hasFlag('pz_s_ok')))) throw new Error('答對要記旗標、套用效果');
    if (!/搜到了/.test(await text(p, '#vn-text') || '')) throw new Error('答對後的台詞：' + await text(p, '#vn-text'));
    await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (!(await p.$('.pk-pz .pk-pz-timer'))) throw new Error('沒有出現限時謎題');
    await sleep(4500);
    if (!/時間到了/.test(await text(p, '#vn-text') || '')) throw new Error('時間到要跳到 fail：' + await text(p, '#vn-text'));
    if (!(await p.evaluate(() => SOSHO.hasFlag('puzzle_tT_fail')))) throw new Error('時間到要記 puzzle_tT_fail');
    // 放棄：按一下變「確定放棄？」，再按一下 = 失敗，跳到 fail
    await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(1500);
    await p.evaluate(() => { SITE_DATA.scenes.__pz3 = [{ text: '一' }, { puzzle: { id: 'tG', type: 'code', answer: '99', failEffects: { flag: 'gave_up' } }, fail: 'gb' }, { text: '沒放棄' }, { end: true }, { label: 'gb' }, { text: '放棄了' }]; STORY.play('__pz3'); });
    await sleep(2600); await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (!(await p.$('.pk-pz [data-pz-give]'))) throw new Error('劇情謎題要有放棄');
    await p.evaluate(() => document.querySelector('[data-pz-give]').click()); await sleep(300);
    if (!(await p.$('.pk-pz')) || !/確定放棄/.test(await text(p, '[data-pz-give]'))) throw new Error('按一下要先問確定放棄');
    await p.evaluate(() => document.querySelector('[data-pz-give]').click()); await sleep(1200);
    if (await p.$('.pk-pz')) throw new Error('放棄後謎題要關掉');
    if (!/放棄了/.test(await text(p, '#vn-text') || '')) throw new Error('放棄要跳到 fail：' + await text(p, '#vn-text'));
    if (!(await p.evaluate(() => SOSHO.hasFlag('puzzle_tG_fail') && SOSHO.hasFlag('gave_up') && !SOSHO.hasFlag('puzzle_tG')))) throw new Error('放棄要記 puzzle_tG_fail、套用 failEffects');
    await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(1500);
    await p.evaluate(() => { SITE_DATA.scenes.__pz4 = [{ text: '一' }, { puzzle: { id: 'tN', type: 'code', answer: '1' }, noGiveUp: true }, { text: '二' }]; STORY.play('__pz4'); });
    await sleep(2600); await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (!(await p.$('.pk-pz')) || await p.$('[data-pz-give]')) throw new Error('noGiveUp 不該有放棄');
    await p.evaluate(() => { [...document.querySelectorAll('.pk-code-keys button')].find(b => b.textContent === '1').click(); }); await sleep(1600);
    // 解過的謎題：再播一次直接跳過
    await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(1500);
    await p.evaluate(() => { SITE_DATA.scenes.__pz2 = [{ text: '一' }, { puzzle: { id: 'tS', type: 'search', answer: ['riize'] } }, { text: '二' }]; STORY.play('__pz2'); });
    await sleep(2600); await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(900);
    if (await p.$('.pk-pz')) throw new Error('解過的謎題不該再出現');
    if (!/二/.test(await text(p, '#vn-text') || '')) throw new Error('解過的謎題要直接往下：' + await text(p, '#vn-text'));
    return p;
  }],
  ['事件規則＋手機動作：有了旗標 → 傳訊息、App 出現、通知、簡訊、通話紀錄、桌布；停留幾秒；等幾秒；打開 App；條件成立；劇情排隊', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await sleep(500);
    await p.evaluate(() => {
      SITE_DATA.sms = { threads: [{ id: 't1', name: '媽媽', number: '0912', msgs: [] }] };
      SITE_DATA.scenes.__rl = [{ text: '規則播的劇情' }, { end: true }];
      SITE_DATA.rules = [
        { id: 'r1', when: { flag: 'rl_go' }, do: { kakao: [{ room: 'f2', text: '規則傳來的訊息' }], showApp: ['sms'], hideApp: ['notes'], notify: [{ title: '通知標題', text: '通知內容', go: '#/sms' }], sms: [{ thread: 't1', text: '回家吃飯' }], recent: [{ who: '0912' }], wallpaper: 'images/placeholder.jpg' } },
        { id: 'r2', when: { stay: '#/photos', sec: 2 }, do: { flag: 'rl_stayed' } },
        { id: 'r3', when: { flag: 'rl_delay' }, delay: 2, do: { flag: 'rl_delayed' } },
        { id: 'r4', when: { app: 'x' }, do: { flag: 'rl_x' } },
        { id: 'r5', when: { cond: true }, if: { flag: 'rl_c' }, do: { flag: 'rl_cond', scene: '__rl' } },
        { id: 'r6', when: { flag: 'rl_go' }, if: { flag: 'nope' }, do: { flag: 'rl_bad' } },
        { id: 'r7', when: { flag: 'rl_go' }, off: true, do: { flag: 'rl_bad' } }
      ];
      SOSHO.setFlag('rl_go');
    });
    await sleep(600);
    const r = await p.evaluate(() => {
      const kk = JSON.parse(localStorage.getItem('riiiize-kakao') || '{}'), sm = JSON.parse(localStorage.getItem('riiiize-sms') || '{}'), ph = JSON.parse(localStorage.getItem('riiiize-phone') || '{}');
      return {
        kakao: ((kk.msgs || {}).f2 || []).some(m => m.text === '規則傳來的訊息'), unread: (kk.unread || {}).f2 > 0,
        sms: (sm.log || {}).t1 && sm.log.t1.some(m => m.text === '回家吃飯'), forced: !!(sm.forced || {}).t1,
        recent: (ph.log || []).some(r => r.who === '0912' && r.type === 'missed'),
        icons: [...document.querySelectorAll('#home .app-icon')].map(a => a.getAttribute('href')).join(),
        wall: SOSHO.wallpaper('home'), note: RULES.notes().some(n => n.title === '通知標題'), flag: SOSHO.hasFlag('rule_r1'),
        bad: SOSHO.hasFlag('rl_bad'), banner: !!document.getElementById('rl-banner') || !!document.querySelector('.kk-banner')
      };
    });
    if (!r.kakao || !r.unread) throw new Error('沒有傳來 KakaoTalk 訊息：' + JSON.stringify(r));
    if (!r.sms || !r.forced) throw new Error('沒有收到簡訊：' + JSON.stringify(r));
    if (!r.recent) throw new Error('通話紀錄沒有多一筆：' + JSON.stringify(r));
    if (r.icons.indexOf('#/sms') < 0 || r.icons.indexOf('#/notes') >= 0) throw new Error('App 出現／藏起來不對：' + r.icons);
    if (r.wall !== 'images/placeholder.jpg') throw new Error('桌布沒有換：' + r.wall);
    if (!r.note || !r.flag || !r.banner) throw new Error('通知、旗標、橫幅：' + JSON.stringify(r));
    if (r.bad) throw new Error('條件不符、關掉的規則不該做');
    // 玩家自己換回預設：規則換的桌布也不用了
    if (await p.evaluate(() => { SOSHO.setWallpaper('home', null); return SOSHO.wallpaper('home'); }) === 'images/placeholder.jpg') throw new Error('玩家換回預設後還是規則的桌布');
    // 只做一次
    await p.evaluate(() => { SOSHO.setFlag('rl_go'); });
    await sleep(300);
    if (await p.evaluate(() => ((JSON.parse(localStorage.getItem('riiiize-kakao')).msgs.f2) || []).filter(m => m.text === '規則傳來的訊息').length) !== 1) throw new Error('沒寫 repeat 只能做一次');
    // 打開通知要去的畫面 → 通知收起來
    await p.evaluate(() => location.hash = '#/sms'); await sleep(800);
    if (await p.evaluate(() => RULES.notes().some(n => n.title === '通知標題'))) throw new Error('打開了通知的畫面，通知要收起來');
    if (!(await p.$('.pk-sms, [class*="sms"]'))) throw new Error('簡訊 App 打不開');
    // 停留幾秒
    await p.evaluate(() => location.hash = '#/photos'); await sleep(3500);
    if (!(await p.evaluate(() => SOSHO.hasFlag('rl_stayed')))) throw new Error('停留 2 秒沒有觸發');
    // 等幾秒
    await p.evaluate(() => SOSHO.setFlag('rl_delay')); await sleep(800);
    if (await p.evaluate(() => SOSHO.hasFlag('rl_delayed'))) throw new Error('delay 2 秒不該馬上做');
    await sleep(2500);
    if (!(await p.evaluate(() => SOSHO.hasFlag('rl_delayed')))) throw new Error('delay 2 秒之後沒有做');
    // 打開 App
    await p.evaluate(() => location.hash = '#/x'); await sleep(800);
    if (!(await p.evaluate(() => SOSHO.hasFlag('rl_x') && SOSHO.hasFlag('app_x')))) throw new Error('打開 App 沒有觸發');
    // 條件成立 → 播劇情
    await p.evaluate(() => { location.hash = '#/home'; SOSHO.setFlag('rl_c'); }); await sleep(2500);
    if (!(await p.evaluate(() => SOSHO.hasFlag('rl_cond')))) throw new Error('條件成立沒有觸發');
    if (!(await p.evaluate(() => STORY.playing()))) throw new Error('scene 沒有播劇情');
    return p;
  }],
  ['跨 App 連結：簡訊、KakaoTalk 文字裡的 [文字](#/…) 點了打開另一個 App', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await sleep(500);
    await p.evaluate(() => { SITE_DATA.sms = { threads: [{ id: 't1', name: '媽媽', messages: [{ who: 'them', text: '去看[備忘錄](#/notes)吧' }] }] }; location.hash = '#/sms/t/t1'; });
    await sleep(1200);
    if (!(await p.$('.sms-m .pk-link'))) throw new Error('簡訊裡沒有連結：' + await p.evaluate(() => (document.querySelector('.sms-m') || {}).innerHTML));
    await p.click('.sms-m .pk-link'); await sleep(800);
    if (await p.evaluate(() => location.hash) !== '#/notes') throw new Error('點了沒有打開備忘錄：' + await p.evaluate(() => location.hash));
    const h = await p.evaluate(() => SOSHO.multiline('a<b>[看<這>](#/map/p/p1)\n[不是連結](http://x)'));
    if (h !== 'a&lt;b&gt;<a class="pk-link" href="#/map/p/p1">看&lt;這&gt;</a><br>[不是連結](http://x)') throw new Error('multiline：' + h);
    return p;
  }],
  ['出場動畫：開口第一句之後播影片，3 秒出現介紹台詞，播完停格，點一下才一起消失、接下一句', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));   // 星期日晚上：不會自己往下一天跑
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await sleep(500);
    await p.evaluate(() => { SITE_DATA.storySpeed = 1; SITE_DATA.scenes.__intro = [{ who: 'm1', text: '嗨' }, { intro: 'm1' }, { text: '影片之後' }]; STORY.play('__intro'); });
    await sleep(2600); await p.evaluate(() => document.getElementById('vn-box').click()); await sleep(800);
    if (!(await p.$('.vn-intro video'))) throw new Error('沒有出現影片');
    const t0 = Date.now(); let capAt = null;
    while (Date.now() - t0 < 15000 && await p.$('.vn-intro') && !(await p.$('.vn-intro.over'))) {
      const r = await p.evaluate(() => { const v = document.querySelector('.vn-intro video'); return v ? { t: v.currentTime, on: document.querySelector('.vn-intro-cap').classList.contains('on') } : null; });
      if (r && r.on && capAt == null) capAt = r.t;
      await sleep(150);
    }
    if (capAt == null || capAt < 2.9 || capAt > 3.6) throw new Error('介紹台詞出現的時間：' + capAt);
    // 播完停在最後一格，點一下才消失
    if (!(await p.$('.vn-intro.over'))) throw new Error('影片播完沒有停在最後一格');
    await sleep(1500);
    if (!(await p.$('.vn-intro'))) throw new Error('沒點就自己消失了');
    await p.evaluate(() => document.querySelector('.vn-intro').click()); await sleep(700);
    if (await p.$('.vn-intro')) throw new Error('點了沒有消失');
    await sleep(300);
    const t = await text(p, '#vn-text');
    if (!/影片之後/.test(t || '')) throw new Error('影片之後的台詞：' + t);
    return p;
  }],
  ['玩家生日許願：選「和一個人更親近」→ 選元彬 → 好感 +5，台詞帶出名字', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'night' },
      'riiiize-flags': { alarm_done: 1, intro_done: 1, plan_tutorial: 1, phone_unlocked: 1, freephone_14: 1, giftdone_14: 1, daychat_0907_helper: 1 } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.remove(); SITE_DATA.storySpeed = 1; STORY.play('birthday_me'); });
    await sleep(2600);
    // 中間會切到手機主畫面：點 KakaoTalk → 元彬的訊息選「方便」→ 回到劇情
    for (let i = 0; i < 200 && !(await p.$('.sch .sch-col button')); i++) {
      await p.evaluate(() => {
        if (document.getElementById('phone').classList.contains('only-kakao')) { const k = document.querySelector('a.app-icon[href="#/kakao"]'); if (k) k.click(); return; }
        const chip = document.querySelector('#kk-choices .kk-chip'); if (chip) { chip.click(); const x = document.querySelector('.kk-send'); if (x) x.click(); return; }
        const v = document.querySelector('.vn:not(.vn-away) #vn-box'); if (v) v.click();
      });
      await sleep(120);
    }
    await p.click('.sch .sch-col button >> nth=0'); await sleep(400);
    await p.click('.sch-cast button >> nth=3'); await p.click('[data-go]'); await sleep(800);
    let t = '';
    for (let i = 0; i < 20 && !/元彬/.test(t); i++) { t = await text(p, '#vn-text') || ''; await p.evaluate(() => { const v = document.getElementById('vn-box'); if (v) v.click(); }); await sleep(150); }
    if (!/元彬/.test(t)) throw new Error('許願後的台詞：' + t);
    const aff = await p.evaluate(() => GAME.stat('aff', 'm4'));
    if (aff !== 5) throw new Error('好感：' + aff);
    return p;
  }],
  ['玩家生日選「不方便」：群組電話沒掛斷就許願（通話畫面在後面）→ 許完願黑屏，電話默認掛斷、留通話紀錄', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'night' },
      'riiiize-flags': { alarm_done: 1, intro_done: 1, plan_tutorial: 1, phone_unlocked: 1, freephone_14: 1, giftdone_14: 1, daychat_0907_helper: 1 } }));
    // 生日那天是黑底日期畫面上播（day-stage）：這裡自己放一個，確認許願時會被通話畫面取代
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); const d = document.createElement('div'); d.id = 'day-stage'; d.className = 'day-stage'; d.innerHTML = '<div><b>9月19日</b></div>'; document.getElementById('phone').appendChild(d); SITE_DATA.storySpeed = 1; STORY.play('birthday_me'); });
    await sleep(2600);
    // 點 KakaoTalk → 元彬的訊息選「不方便」→ 群組來電（一定要接）→ 接起來 → 聽完 → 許願選單
    for (let i = 0; i < 400 && !(await p.$('.sch .sch-col button')); i++) {
      await p.evaluate(() => {
        if (document.getElementById('phone').classList.contains('only-kakao')) { const k = document.querySelector('a.app-icon[href="#/kakao"]'); if (k) k.click(); return; }
        const chips = document.querySelectorAll('#kk-choices .kk-chip'); if (chips.length) { chips[chips.length - 1].click(); const x = document.querySelector('.kk-send'); if (x) x.click(); return; }
        const a = document.querySelector('[data-kc-accept]'); if (a) { a.click(); return; }
        const say = document.querySelector('[data-kc-say]'); if (say) { window.__said = (window.__said || 0) + 1; say.click(); return; }   // 玩家的台詞要先點選項
        if (document.querySelector('.kc:not(.kc-kept)')) return;   // 通話中：等它講完
        const v = document.querySelector('.vn:not(.vn-away) #vn-box'); if (v) v.click();
      });
      await sleep(150);
    }
    if (!(await p.$('.sch .sch-col button'))) { await p.screenshot({ path: '/tmp/claude-0/-home-user/9121dea4-07f1-5946-bc5d-6025df3eb7a7/scratchpad/bd.png' }); throw new Error('沒有出現許願選單：' + await p.evaluate(() => location.hash + '|' + (STORY.scene && STORY.scene()) + '|' + !!document.querySelector('.kc') + '|' + ((document.querySelector('.vn') || {}).textContent || '').slice(-40))); }
    if (process.env.SHOT) { await sleep(600); await p.screenshot({ path: process.env.SHOT }); }
    if (!(await p.$('.kc.kc-kept'))) throw new Error('許願時電話還沒掛，通話畫面要留在後面');
    if (!(await p.evaluate(() => window.__said))) throw new Error('通話中玩家的台詞要先出現選項');
    if (await p.evaluate(() => { const d = document.getElementById('day-stage'); return !!d && getComputedStyle(d).display !== 'none'; })) throw new Error('許願時背景要是通話畫面，不是日期畫面');
    await p.click('.sch .sch-col button >> nth=0'); await sleep(400);
    await p.click('.sch-cast button >> nth=3'); await p.click('[data-go]'); await sleep(800);
    for (let i = 0; i < 40 && await p.$('.kc'); i++) { await p.evaluate(() => { const v = document.getElementById('vn-box'); if (v) v.click(); }); await sleep(200); }
    if (await p.$('.kc')) throw new Error('許完願之後電話要默認掛斷');
    const log = await p.evaluate(() => JSON.stringify(SOSHO_KAKAO.friend('g_council')) + '');
    const calls = await p.evaluate(() => { try { return JSON.stringify(JSON.parse(localStorage.getItem('riiiize-kakao') || '{}')); } catch (e) { return ''; } });
    if (!/"call":"voice"/.test(calls) || !/duration/.test(calls)) throw new Error('要留通話紀錄：' + calls.slice(0, 300) + ' ' + log.slice(0, 80));
    if (await p.evaluate(() => GAME.stat('aff', 'm4')) !== 5) throw new Error('許願要加好感');
    return p;
  }],
  ['設定：CG 圖鑑（看過的出場動畫才打開、點了可以重看）；線索收集 10/1 之前不顯示', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' }, riiiizeCG: { intro_m4: 1 } }));
    await p.evaluate(() => { location.hash = '#/settings'; });
    await sleep(600);
    const rows = await p.evaluate(() => [...document.querySelectorAll('#settings-scroll .st-label')].map(x => x.textContent).join(','));
    if (!/CG 圖鑑/.test(rows)) throw new Error('沒有 CG 圖鑑：' + rows);
    if (/線索收集/.test(rows)) throw new Error('9/10 不該有線索收集：' + rows);
    await p.evaluate(() => { location.hash = '#/settings/cg'; });
    await sleep(500);
    const r = await p.evaluate(() => ({ open: document.querySelectorAll('.st-cg[data-cg]').length, all: document.querySelectorAll('.st-cg').length, first: (document.querySelector('.st-cg[data-cg] b') || {}).textContent }));
    if (r.open !== 1 || r.all !== 6 || !/元彬/.test(r.first)) throw new Error(JSON.stringify(r));
    await p.evaluate(() => document.querySelector('.st-cg[data-cg]').click());   // 這天晚上會蓋著「這週的安排」，直接點
    await sleep(800);
    if (!(await p.$('.cg-view video'))) throw new Error('點了沒有播放');
    // 總覽頁的對話框開關：關掉 → 重看時播沒有框的版本、沒有台詞和提示；再打開 → 換回來
    const box = await p.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), shot = () => { const v = document.querySelector('.cg-view video'); return v.getAttribute('src') + ',' + !!document.querySelector('.cg-view .vn-intro-cap, .cg-view .vn-intro-tap, .cg-view button'); };
      const a = shot(); document.querySelector('.cg-view').remove();
      document.querySelector('[data-cg-boxtoggle]').click(); await w(200);
      const lab = document.querySelector('[data-cg-boxtoggle] .st-val').textContent;
      document.querySelector('.st-cg[data-cg]').click(); await w(800); const b = shot(); document.querySelector('.cg-view').remove();
      document.querySelector('[data-cg-boxtoggle]').click(); await w(200);
      document.querySelector('.st-cg[data-cg]').click(); await w(800);
      return [a, lab, b, shot()].join('|');
    });
    if (box !== 'videos/intro_m4.mp4,true|關|videos/intro_m4_clean.mp4,false|videos/intro_m4.mp4,true') throw new Error('對話框開關：' + box);
    await p.evaluate(() => document.querySelector('.cg-view').click()); await sleep(600);
    if (await p.$('.cg-view')) throw new Error('點了沒有關掉');
    await p.evaluate(() => { GAME.setDay(GAME.dayOf('10-01')); location.hash = '#/home'; });
    await sleep(300);
    await p.evaluate(() => { location.hash = '#/settings'; });
    await sleep(600);
    const rows2 = await p.evaluate(() => [...document.querySelectorAll('#settings-scroll .st-label')].map(x => x.textContent).join(','));
    if (!/線索收集/.test(rows2)) throw new Error('10/1 應該有線索收集：' + rows2);
    return p;
  }],
  ['愛情線：好感 50 心動 → 85 曖昧 → 130 告白（可選多位）→ 有戀人之後其他人沒有愛情線（友誼線已刪除）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 40, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const A = (id, v) => GAME.addStat('aff', id, v - GAME.stat('aff', id)), F = f => SOSHO.setFlag(f), q = () => { const x = PLAN.bondFor(GAME.day); return x ? (x.id || x.kind + ':' + x.ids.join('+')) : '-'; };
      const out = [];
      A('m4', 55); out.push(q()); F('scene_love_m4_1');
      A('m4', 90); out.push(q()); F('scene_love_m4_2');
      out.push(q());   // 好感 90、看過曖昧：沒有別的劇情了（友誼線已刪除）
      A('m4', 135); A('m1', 135); F('scene_love_m1_1'); F('scene_love_m1_2'); out.push(q());
      F('confess_m4'); A('m2', 90); out.push(q()); out.push(GAME.check({ lover: 'm4' }) && !GAME.check({ lover: 'm1' }));
      return out.join(',');
    });
    if (r !== 'love_m4_1,love_m4_2,-,confess:m1+m4,-,true') throw new Error(r);
    return p;
  }],
  ['後日談：玩家最多一段（戀人優先，沒有就好感最高的友誼版）＋成員之間（在一起的每一對；沒有就關係最高一對的友誼版）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 40, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const A = (id, v) => GAME.addStat('aff', id, v - GAME.stat('aff', id)), P = (k, v) => GAME.addStat('pair', k, v - GAME.stat('pair', k)), F = f => SOSHO.setFlag(f);
      const E = () => { const e = GAME.epilogues(); return [e.lover || '', e.friend || '', e.couples.join('+'), e.pairFriend || ''].join('/'); };
      const out = [];
      A('m4', 200); A('m2', 120); P('m4-m6', 400); P('m1-m3', 300);
      out.push(E());                                   // 沒有戀人 → 元彬友誼；沒有在一起的 → 關係最高、又不含元彬的一對（將太郎×成燦）
      A('m2', 460); F('confess_m2'); out.push(E());    // 恩奭是戀人（好感比元彬低也優先）→ 元彬×燦榮變成友誼版
      P('m1-m3', 700); F('couple_m1-m3'); P('m5-m6', 700); F('couple_m5-m6'); out.push(E());   // 兩對在一起 → 兩對都播、沒有友誼版
      out.push(GAME.check({ epCouple: 'm3-m1' }), GAME.check({ epLover: 'm2' }), GAME.check({ epFriend: 'm4' }));
      return out.join(',');
    });
    if (r !== '/m4//m1-m3,m2///m4-m6,m2//m1-m3+m5-m6/,true,true,false') throw new Error(r);
    return p;
  }],
  ['CP 線：心動 → 曖昧 → 告白（在一起），三個階段；已經在一對、或是玩家戀人的人只剩第一段', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 40, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const P = (k, v) => GAME.addStat('pair', k, v - GAME.stat('pair', k)), F = f => SOSHO.setFlag(f), q = () => { const x = PLAN.bondFor(GAME.day); return x ? x.id + (x.couple ? '!' : '') : '-'; };
      const out = [];
      const C = SITE_DATA.plan.bond.cp;
      P('m4-m6', C.love1); out.push(q()); F('scene_cp_m4_m6_1');
      P('m4-m6', C.love2); out.push(q()); F('scene_cp_m4_m6_2');
      P('m4-m6', C.confess); out.push(q()); F('couple_m4-m6'); F('scene_cp_m4_m6_3');
      out.push(GAME.check({ couple: 'm4-m6' }));
      P('m1-m4', C.love1); out.push(q()); F('scene_cp_m1_m4_1'); out.push(q());
      P('m1-m2', C.love1); F('scene_cp_m1_m2_1'); F('confess_m2'); out.push(q());
      return out.join(',');
    });
    if (r !== 'cp_m4_m6_1,cp_m4_m6_2,cp_m4_m6_3!,true,cp_m1_m4_1,-,-') throw new Error(r);
    return p;
  }],
  ['選人畫面：連點兩次「確定」只算一次（9/14 送元彬，好感 +3 不是 +6）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 14, phase: 'morning' } }));
    await p.waitForSelector('.sch-col button', { timeout: 8000 });
    await p.click('.sch-col button >> nth=0'); await sleep(400);
    await p.waitForSelector('.sch-cast [data-meet="m4"]', { timeout: 8000 });
    await p.click('.sch-cast [data-meet="m4"]');
    await p.evaluate(() => { const g = document.querySelector('[data-go]'); g.click(); g.click(); });
    await sleep(1500);
    const a = await p.evaluate(() => GAME.stat('aff', 'm4'));
    if (a !== 3) throw new Error('好感 ' + a);
    return p;
  }],
  ['App 內容：from 日期之前看不到', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const r = await p.evaluate(() => [GAME.unlocked({ from: '09-15' }), GAME.unlocked({ from: '09-05' }), GAME.unlocked({ if: { loop: '>=2' } })]);
    if (r.join() !== 'false,true,false') throw new Error(r.join());
    return p;
  }],
  ['條件 chance（機率）：同一天結果固定；成立過就一直成立；0% 不成立、100% 成立；其他條件不成立不抽', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const out = {};
      out.zero = GAME.check({ chance: 0 });
      out.full = GAME.check({ chance: 100, month: 9 });
      const c = { chance: 50, month: 9, weekday: [0, 1, 2, 3, 4, 5, 6] };
      const a = GAME.check(c), a2 = GAME.check(c);
      out.same = a === a2;
      // 找到第一個成立的天，之後每天都成立
      let hit = -1; for (let d = 1; d <= 30 && hit < 0; d++) { GAME.setDay(d); if (GAME.check({ chance: 20, month: [9, 10] })) hit = d; }
      out.hit = hit;
      GAME.setDay(hit + 3); out.latched = GAME.check({ chance: 20, month: [9, 10] });
      GAME.setDay(10);
      out.noDraw = GAME.check({ chance: 100, month: 12 });
      out.nodrawStore = Object.keys(JSON.parse(localStorage.getItem('riiiize-chance') || '{}')).length;
      return out;
    });
    if (r.zero !== false || r.full !== true || !r.same) throw new Error(JSON.stringify(r));
    if (r.hit < 1 || r.latched !== true) throw new Error('成立過要一直成立：' + JSON.stringify(r));
    if (r.noDraw !== false) throw new Error('月份不對不該成立');
    return p;
  }],
  ['效果 clue：選項找到線索 → 覺醒度 +1、記旗標，同一個線索只算一次', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const key = await p.evaluate(() => { const k = Object.keys(SITE_DATA.clues || {}).find(k => !(SITE_DATA.clues[k] || {}).chat && !(SITE_DATA.clues[k] || {}).comment && !(SITE_DATA.clues[k] || {}).deletePhoto) || 'm1_9'; window.__k = k; window.__a0 = GAME.stat('awake', k.split('_')[0]); GAME.apply({ clue: k }); GAME.apply({ clue: k }); return k; });
    await sleep(1500);
    const r = await p.evaluate(() => ({ d: GAME.stat('awake', __k.split('_')[0]) - __a0, f: SOSHO.hasFlag('clue_' + __k) }));
    if (r.d !== 1 || !r.f) throw new Error(key + ' ' + JSON.stringify(r));
    return p;
  }],
  ['自訂數值 vars：效果加減、設成某數、起始值；條件比較', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const r = await p.evaluate(() => {
      SITE_DATA.vars = [{ id: 'v1', name: '拒接次數' }, { id: 'v2', name: '信任', start: 5 }];
      const o = {};
      o.s0 = GAME.stat('vars', 'v2');
      GAME.apply({ vars: { v1: 1 } }); GAME.apply({ vars: { v1: 2, v2: -1 } });
      o.a = GAME.stat('vars', 'v1'); o.b = GAME.stat('vars', 'v2');
      o.c1 = GAME.check({ vars: { v1: '>=3' } }); o.c2 = GAME.check({ vars: { v1: '>=4' } }); o.c3 = GAME.check({ vars: { v2: '<5' } });
      GAME.apply({ vars: { v1: '=0' } }); o.z = GAME.stat('vars', 'v1');
      return o;
    });
    if (r.s0 !== 5 || r.a !== 3 || r.b !== 4 || !r.c1 || r.c2 || !r.c3 || r.z !== 0) throw new Error(JSON.stringify(r));
    return p;
  }],
  ['條件 since：某件事（旗標）之後過了幾天；還沒發生不成立', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const o = {};
      o.none = GAME.check({ since: { test_x: 3 } });
      SOSHO.setFlag('test_x');
      const d = GAME.day; o.day = JSON.parse(localStorage.getItem('riiiize-flags')).test_x === d;
      o.d0 = GAME.check({ since: { test_x: 3 } });
      GAME.setDay(d + 2); o.d2 = GAME.check({ since: { test_x: 3 } });
      GAME.setDay(d + 3); o.d3 = GAME.check({ since: { test_x: 3 } });
      o.lt = GAME.check({ since: { test_x: '<3' } });
      return o;
    });
    if (r.none || !r.day || r.d0 || r.d2 || !r.d3 || r.lt) throw new Error(JSON.stringify(r));
    return p;
  }],
  ['條件 chance + every：抽中那天成立、隔天不成立，至少隔 N 天才會再中', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const r = await p.evaluate(() => {
      const c = { chance: 100, every: 3 }, o = [];
      for (let d = 1; d <= 10; d++) { GAME.setDay(d); o.push(GAME.check(c) ? 1 : 0); }
      GAME.setDay(10); const again = GAME.check(c);
      return { o: o.join(''), again };
    });
    if (r.o !== '1001001001' || !r.again) throw new Error(JSON.stringify(r));
    return p;
  }],
  ['來電 repeat：同一通電話不同天可以再打來', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': Object.assign({ phone_unlocked: 1 }, NIGHT7_FLAGS) }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked');
      const f = (SITE_DATA.kakao.friends || [])[0];
      SITE_DATA.kakao.incoming = [{ id: 'rep_t', room: f.id, repeat: true, if: { chance: 100, every: 1 }, nodes: { start: { lines: [{ who: 'them', text: '喂' }] } }, start: 'start' }]; });
    await sleep(2500);
    const f1 = await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-kakao-calls') || '{}').fired || {});
    if (!f1.rep_t) throw new Error('第一次沒打來 ' + JSON.stringify(f1) + JSON.stringify(await p.evaluate(() => ({ day: GAME.day, ph: GAME.phase, pl: STORY.playing(), lock: !!document.getElementById('lock'), same: SOSHO.data === SITE_DATA, inc: (SOSHO.data.kakao.incoming || []).length }))));
    await p.evaluate(() => { const b = document.querySelector('[data-kc=decline], .kc-decline, [data-kc-decline]'); if (b) b.click(); });
    await sleep(2500);
    await p.evaluate(() => GAME.setDay(GAME.day + 1));
    await sleep(2500);
    const f2 = await p.evaluate(() => JSON.parse(localStorage.getItem('riiiize-kakao-calls') || '{}').fired || {});
    if (!(f2.rep_t > f1.rep_t)) throw new Error('隔天沒再打來 ' + JSON.stringify(f2));
    return p;
  }],
  ['條件 missed（漏接幾次）、noReply（已讀不回幾天）；沒接的效果 missedFx', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': Object.assign({ phone_unlocked: 1 }, NIGHT7_FLAGS) }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked');
      SITE_DATA.vars = [{ id: 'v1', name: '拒接' }];
      const f = (SITE_DATA.kakao.friends || [])[0]; window.__room = f.id;
      SITE_DATA.kakao.incoming = [{ id: 'miss_t', room: f.id, ringFor: 1500, declineFlag: 'miss_t_missed', missedFx: { vars: { v1: 1 } }, nodes: { start: { lines: [{ who: 'them', text: '喂' }] } }, start: 'start' }]; });
    await sleep(5000);
    const r = await p.evaluate(() => {
      const o = { m1: GAME.check({ missed: { [__room]: 1 } }), m2: GAME.check({ missed: { all: '>=2' } }), v: GAME.stat('vars', 'v1'), fl: SOSHO.hasFlag('miss_t_missed') };
      // 已讀不回：對方今天傳了一則，玩家沒回
      const st = JSON.parse(localStorage.getItem('riiiize-kakao') || '{}'); st.msgs = st.msgs || {}; const rm = 'f_test';
      st.msgs[rm] = [{ from: 'me', text: 'hi', day: GAME.day }, { from: 'them', text: '在嗎', day: GAME.day }]; localStorage.setItem('riiiize-kakao', JSON.stringify(st));
      o.n0 = GAME.check({ noReply: { f_test: 2 } });
      const d = GAME.day; GAME.setDay(d + 2); o.n2 = GAME.check({ noReply: { f_test: 2 } });
      st.msgs[rm].push({ from: 'me', text: '在', day: d + 2 }); localStorage.setItem('riiiize-kakao', JSON.stringify(st));
      o.n3 = GAME.check({ noReply: { f_test: 0 } });
      return o;
    });
    if (!r.m1 || r.m2 || r.v !== 1 || !r.fl || r.n0 || !r.n2 || r.n3) throw new Error(JSON.stringify(r));
    return p;
  }],
  ['條件 use：命名條件（data.js conds）；找不到不成立；可以和其他條件一起用', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 10, phase: 'night' } }));
    const r = await p.evaluate(() => {
      SITE_DATA.conds = { c1: { name: '九月', if: { month: 9 } }, c2: { name: '十二月', if: { month: 12 } }, c3: { name: '套娃', if: { use: 'c1' } } };
      return [GAME.check({ use: 'c1' }), GAME.check({ use: 'c2' }), GAME.check({ use: 'nope' }), GAME.check({ use: ['c1', 'c3'] }), GAME.check({ use: 'c1', month: 10 }), GAME.check({ any: [{ use: 'c2' }, { use: 'c3' }] })].map(x => x ? 1 : 0).join('');
    });
    if (r !== '100101') throw new Error(r);
    return p;
  }],
  ['SORT 試玩網址 #sortplay=：換成那個狀態（天、時段、數值、旗標），存檔和玩家資料不動', async (b, base) => {
    const st = { day: 40, phase: 'afterschool', stats: { aff: { m1: 7 }, vars: { v1: 2 } }, flags: ['clue_m1_1', 'test_y'] };
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
    await p.addInitScript(() => { if (sessionStorage.getItem('__s')) return; sessionStorage.setItem('__s', 1); localStorage.clear(); localStorage.setItem('riiiizeNoTrial', '1'); localStorage.setItem('riiiize-player', JSON.stringify({ name: '原本', birthday: '10-14' })); localStorage.setItem('riiiizeSaves', JSON.stringify({ slots: { 1: { meta: {}, data: {} } } })); localStorage.setItem('riiiize-stats', JSON.stringify({ aff: { m2: 9 } })); });
    await p.goto(base + '/#sortplay=' + encodeURIComponent(JSON.stringify(st)));
    await sleep(1500);
    const r = await p.evaluate(() => ({ day: GAME.day, ph: GAME.phase, a1: GAME.stat('aff', 'm1'), a2: GAME.stat('aff', 'm2'), v: GAME.stat('vars', 'v1'), f: SOSHO.hasFlag('clue_m1_1') && SOSHO.hasFlag('test_y') && SOSHO.hasFlag('intro_done'), pl: JSON.parse(localStorage.getItem('riiiize-player')).name, sv: !!JSON.parse(localStorage.getItem('riiiizeSaves')).slots[1], hash: location.hash, title: !!document.querySelector('.title-screen, #title:not([hidden])') }));
    if (r.day !== 40 || r.a1 !== 7 || r.a2 !== 0 || r.v !== 2 || !r.f || r.pl !== '原本' || !r.sv || /sortplay/.test(r.hash)) throw new Error(JSON.stringify(r));
    return p;
  }],
  ['IG 留言的回覆：縮排在那則留言下面，先收起來，點「查看另外 N 則回覆」才展開', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked');
      const a = [SITE_DATA.instagram].concat(SITE_DATA.instagram.otherAccounts || [], SITE_DATA.instagram.searchOnlyAccounts || []).filter(x => x.username === 'seokkkk')[0];
      a.posts[0].comments = [{ user: 'shotaroo0', text: '好帥', replies: [{ user: 'antonnie', text: '同意' }, { user: 'seokkkk', text: '+1' }] }]; });
    await p.evaluate(() => location.hash = '#/ig/u/seokkkk/post/0'); await sleep(1200);
    if (!(await p.locator('#ig-cmt-list').count())) { await p.locator('[data-act=comments]').first().click(); await sleep(600); }
    const before = await p.evaluate(() => ({ sub: document.querySelectorAll('#ig-cmt-list .ig-cmt-sub').length, more: (document.querySelector('#ig-cmt-list [data-more]') || {}).textContent }));   // 留言面板（貼文頁下面也有一份，會一起展開）
    if (before.sub !== 0 || !/2/.test(before.more || '')) throw new Error('一開始應該收起來：' + JSON.stringify(before));
    await p.locator('#ig-cmt-list [data-more]').click(); await sleep(300);
    const after = await p.evaluate(() => [].map.call(document.querySelectorAll('#ig-cmt-list .ig-cmt-sub .ig-cmt-text'), e => e.textContent));
    if (after.join() !== '同意,+1') throw new Error('展開後的回覆不對：' + after.join());
    return p;
  }],
  ['遊戲類型開關：全部關掉（像撿到手機的解謎）→ 不問名字、沒鬧鐘、沒劇情，解鎖就自由玩手機、沒有睡覺；結束條件成立 → 結局', async (b, base) => {
    const p = await open(b, base, {});
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      d.game.features = { player: false, alarm: false, story: false, days: false, plan: false, stats: false };
      d.game.finish = { if: { flag: 'solved' }, ending: 'true' };
      d.lock.passcode = '0525'; v = d; } }); });
    await p.reload(); await sleep(1500);
    if (await p.$('.vn-name, .ob-card, .alarm')) throw new Error('不該問名字或響鬧鐘');
    if (!(await p.$('#lock'))) throw new Error('要直接到鎖定畫面');
    await unlock(p, '0525'); await sleep(800);
    const st = await p.evaluate(() => ({ lock: !!document.querySelector('#lock'), vn: !!document.querySelector('.vn'), stage: !!document.getElementById('day-stage'), intro: SOSHO.hasFlag('intro_done'), sleep: (document.getElementById('home-sleep') || {}).hidden !== false, bond: PLAN.dayItems().join(',') }));
    if (st.lock || st.vn || st.stage || !st.intro || !st.sleep) throw new Error('解鎖後要直接自由玩手機：' + JSON.stringify(st));
    if (/bond|activity|gift/.test(st.bond)) throw new Error('日程、愛情線要關掉：' + st.bond);
    // 線索在不分天的遊戲一直都算
    await p.evaluate(() => location.hash = '#/kakao'); await sleep(500);
    await p.evaluate(() => SOSHO.setFlag('solved')); await sleep(1800);
    if (!(await p.$('.end-card'))) throw new Error('結束條件成立要進結局卡：' + JSON.stringify(await p.evaluate(() => ({ ck: GAME.check({ flag: 'solved' }), ended: GAME.ended, pl: window.STORY && STORY.playing, run: ENDING.running(), f: SITE_DATA.game.finish, fl: SOSHO.hasFlag('ending_true'), vn: !!document.querySelector('.vn'), it: SOSHO.hasFlag('intro_done'), en: Object.keys(SITE_DATA.endings) }))));
    await p.evaluate(() => document.querySelector('.end-card').click()); await sleep(1200);
    if (await p.$('.end-card')) throw new Error('結局只出現一次');
    return p;
  }],
  ['單一 App 作品：沒有鎖定畫面，開始就在那個 App；回主畫面也回到那個 App', async (b, base) => {
    const p = await open(b, base, {});
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      d.game.features = { player: false, alarm: false, story: false, days: false, plan: false, stats: false, lock: false };
      d.game.singleApp = 'browser';
      d.browser = { pages: [{ id: 'w1', title: '首頁', text: '歡迎' }] };
      (d.home.icons || []).forEach(a => { if (a.id === 'browser') delete a.hidden; }); v = d; } }); });
    await p.reload(); await sleep(1800);
    const st = await p.evaluate(() => ({ h: location.hash, lock: !!document.querySelector('#lock'), locked: document.getElementById('phone').classList.contains('locked'), un: SOSHO.hasFlag('phone_unlocked'), cls: document.getElementById('phone').classList.contains('single-app') }));
    if (st.h.indexOf('#/browser') !== 0 || st.lock || st.locked || !st.un || !st.cls) throw new Error('要直接在瀏覽器：' + JSON.stringify(st));
    await p.evaluate(() => location.hash = '#/home'); await sleep(600);
    if ((await p.evaluate(() => location.hash)).indexOf('#/browser') !== 0) throw new Error('回主畫面要回到那個 App');
    return p;
  }],
  ['道具：效果 give 拿到 → 背包有、條件 item 成立；組合成新道具；用道具開鎖（謎題 type: item，consume 用掉）', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 7, phase: 'night' }, 'riiiize-flags': NIGHT7_FLAGS }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await sleep(500);
    await p.evaluate(() => {
      SITE_DATA.items = { list: [{ id: 'p1', name: '撕破的照片（左）' }, { id: 'p2', name: '撕破的照片（右）' }, { id: 'ph', name: '完整的照片', text: '背面寫著 [0921](#/notes)' }, { id: 'key', name: '鑰匙' }],
        combos: [{ a: 'p2', b: 'p1', make: 'ph', effects: { flag: 'photo_done' } }] };
      GAME.apply({ give: ['p1', 'p2', 'key'] });
    });
    await sleep(300);
    const r1 = await p.evaluate(() => ({ has: GAME.check({ item: ['p1', 'key'] }), no: GAME.check({ item: 'ph' }), noItem: GAME.check({ noItem: 'ph' }), fl: SOSHO.hasFlag('item_key') }));
    if (!r1.has || r1.no || !r1.noItem || !r1.fl) throw new Error('拿到道具：' + JSON.stringify(r1));
    await p.evaluate(() => location.hash = '#/items'); await sleep(800);
    if (await p.$$eval('.it-card', a => a.length) !== 3) throw new Error('背包要有 3 個');
    await p.click('.it-card[href="#/items/i/p1"]'); await sleep(600);
    await p.click('[data-it-combine]'); await sleep(300);
    await p.click('[data-it-with="key"]'); await sleep(400);
    if (!/沒辦法/.test(await text(p, '#it-msg'))) throw new Error('不能組合要說：' + await text(p, '#it-msg'));
    await p.click('[data-it-combine]'); await sleep(300);
    await p.click('[data-it-with="p2"]'); await sleep(800);
    const r2 = await p.evaluate(() => ({ h: location.hash, have: PhoneKit.items.list(PK_HOST).join(), fl: SOSHO.hasFlag('photo_done') && SOSHO.hasFlag('combo_ph'), link: !!document.querySelector('.it-page .pk-link') }));
    if (r2.h !== '#/items/i/ph' || r2.have !== 'key,ph' || !r2.fl || !r2.link) throw new Error('組合：' + JSON.stringify(r2));
    // 用道具開鎖
    await p.evaluate(() => { location.hash = '#/home'; void PhoneKit.puzzle.open(PK_HOST, { id: 'door', type: 'item', item: 'key', consume: true }); }); await sleep(600);
    await p.click('[data-pz-use]'); await sleep(1500);
    const r3 = await p.evaluate(() => ({ ok: SOSHO.hasFlag('puzzle_door'), key: PhoneKit.items.has(PK_HOST, 'key') }));
    if (!r3.ok || r3.key) throw new Error('用鑰匙開鎖、用掉：' + JSON.stringify(r3));
    await p.evaluate(() => { void PhoneKit.puzzle.open(PK_HOST, { id: 'door2', type: 'item', item: 'key' }); }); await sleep(600);
    if (await p.$('[data-pz-use]') || !(await p.$('.pk-pz-need'))) throw new Error('沒有道具不能用');
    return p;
  }],
  ['自訂 App：主畫面出現作者取名的 App；清單 → 一筆；打開記旗標、效果只算一次；謎題鎖；卡片、一路滑下去的樣式', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      d.customApps = [{ id: 'ca1', name: '日記', sub: '他的', list: [{ id: 'e1', title: '9月1日', sub: '晴', text: '今天很開心\n第二行 [看地圖](#/notes)', effects: { vars: { diary: 1 } } },
        { id: 'e2', title: '鎖住的一天', text: '秘密', puzzle: { id: 'dpz', type: 'code', answer: '12' } }, { id: 'e3', title: '還沒到', text: 'x', from: '12-01' }] },
        { id: 'ca2', name: '新聞', style: 'feed', list: [{ id: 'n1', title: '頭條', text: '內容' }] }];
      d.home.icons.push({ id: 'ca1', label: '日記', icon: 'images/icon_items.png' }, { id: 'ca2', label: '新聞', icon: 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E' });
      d.vars = (d.vars || []).concat([{ id: 'diary', name: '看日記', start: 0 }]);
      v = d; } }); });
    await p.reload(); await sleep(1200);
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    if (!(await p.$('.home-grid .app-icon[href="#/ca1"]')) || !(await p.$('.home-grid .app-icon[href="#/ca2"] img[src^="data:image/svg"]'))) throw new Error('主畫面要有兩個自訂 App');
    await p.evaluate(() => location.hash = '#/ca1'); await sleep(700);
    const rows = await p.$$eval('#app-ca1 .ca-row b', a => a.map(x => x.textContent).join(','));
    if (rows !== '9月1日,鎖住的一天') throw new Error('清單：' + rows);
    await p.click('#app-ca1 .ca-row[href="#/ca1/i/e1"]'); await sleep(600);
    if (!/今天很開心/.test(await text(p, '#app-ca1 .ca-page')) || !(await p.$('#app-ca1 .ca-page .pk-link'))) throw new Error('一筆的內容、連結');
    await p.evaluate(() => { location.hash = '#/ca1'; }); await sleep(400);
    await p.evaluate(() => { location.hash = '#/ca1/i/e1'; }); await sleep(400);
    const r = await p.evaluate(() => ({ f: SOSHO.hasFlag('view_ca1_e1'), v: GAME.check({ vars: { diary: 1 } }) && !GAME.check({ vars: { diary: 2 } }) }));
    if (!r.f || !r.v) throw new Error('旗標、效果只算一次：' + JSON.stringify(r));
    await p.evaluate(() => { location.hash = '#/ca1/i/e2'; }); await sleep(700);
    if (!(await p.$('.pk-code-keys'))) throw new Error('鎖住的要先解謎');
    for (const k of '12') await p.click('.pk-code-keys [data-k="' + k + '"]');
    await sleep(1500);
    if (!/秘密/.test(await text(p, '#app-ca1 .ca-page'))) throw new Error('解開後打開');
    await p.evaluate(() => { location.hash = '#/ca2'; }); await sleep(600);
    if (!/內容/.test(await text(p, '#app-ca2 .ca-feed')) || !(await p.evaluate(() => SOSHO.hasFlag('view_ca2_n1')))) throw new Error('一路滑下去的樣式');
    return p;
  }],
  ['全域倒數：效果 timer 開始 → 上方顯示；加時間；條件 timeLeft；時間到記 timer_up、套用效果；auto 開場後自己開始', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    await p.evaluate(() => { SITE_DATA.countdown = { label: '離天亮', effects: { flag: 'boom' } }; GAME.apply({ timer: 3 }); });
    await sleep(300);
    const t1 = await text(p, '#rz-timer');
    if (!/離天亮/.test(t1) || !/0:0[23]/.test(t1)) throw new Error('倒數顯示：' + t1);
    const c1 = await p.evaluate(() => ({ a: GAME.check({ timeLeft: '<10' }), b: GAME.check({ timeLeft: 10 }) }));
    if (!c1.a || c1.b) throw new Error('timeLeft 條件：' + JSON.stringify(c1));
    await p.evaluate(() => GAME.apply({ timer: '+2' })); await sleep(300);
    if (!/0:0[45]/.test(await text(p, '#rz-timer'))) throw new Error('加時間：' + await text(p, '#rz-timer'));
    await sleep(5500);
    const r = await p.evaluate(() => ({ up: SOSHO.hasFlag('timer_up'), boom: SOSHO.hasFlag('boom'), bar: !!document.getElementById('rz-timer'), tl: RULES.timeLeft(), c: GAME.check({ timeLeft: '<10' }) }));
    if (!r.up || !r.boom || r.bar || r.tl !== null || r.c) throw new Error('時間到：' + JSON.stringify(r));
    // 停止
    await p.evaluate(() => GAME.apply({ timer: 100 })); await sleep(300);
    await p.evaluate(() => GAME.apply({ timer: 'stop' })); await sleep(1200);
    if (await p.$('#rz-timer')) throw new Error('停止後不顯示');
    // auto：開場看完（intro_done）就開始
    await p.evaluate(() => { localStorage.removeItem('riiiize-rules'); SITE_DATA.countdown = { seconds: 1800, auto: true }; }); await sleep(1500);
    if (!/^29:5\d$|^30:00$/.test(await text(p, '#rz-timer'))) throw new Error('auto：' + await text(p, '#rz-timer'));
    await p.evaluate(() => GAME.apply({ timer: 'stop' })); await sleep(1500);
    if (await p.$('#rz-timer')) throw new Error('auto 的倒數停止後不會再自己開始');
    return p;
  }],
  ['規則和倒數不打架：存檔放久了讀檔不會一讀就時間到；重新整理不會再做一次「條件成立」的重複規則；延遲規則等完再看一次條件', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    // 存檔裡是「還剩幾秒」
    const sv = await p.evaluate(() => { SITE_DATA.countdown = {}; GAME.apply({ timer: 600 }); GAME.save(3); const r = JSON.parse(GAME.saves().slots[3].data['riiiize-rules']); return r.timer; });
    if (sv.end || !(sv.left > 590000)) throw new Error('存檔的倒數：' + JSON.stringify(sv));
    // 假裝存檔放了 20 分鐘（存的是剩下的時間，跟現在幾點無關）→ 讀檔還剩 ~10 分鐘
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('riiiizeSaves')); localStorage.setItem('riiiizeSaves', JSON.stringify(s)); GAME.apply({ timer: 'stop' }); GAME.load(3); });
    await sleep(2500);
    const after = await p.evaluate(() => ({ tl: RULES.timeLeft(), up: SOSHO.hasFlag('timer_up') }));
    if (!(after.tl > 580 && after.tl <= 600) || after.up) throw new Error('讀檔後的倒數：' + JSON.stringify(after));
    await p.evaluate(() => GAME.apply({ timer: 'stop' }));
    // 「條件成立」的重複規則：重新整理不會再做
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      d.vars = (d.vars || []).concat([{ id: 'v8', name: '計數', start: 0 }]);
      d.rules = [{ id: 'rc', when: { cond: true }, 'if': { flag: 'go_rc' }, repeat: true, 'do': { vars: { v8: '+1' } } },
        { id: 'rd', when: { flag: 'go_rd' }, 'if': { notFlag: 'cancel_rd' }, delay: 2, 'do': { flag: 'rd_done' } }];
      v = d; } }); });
    await p.reload(); await sleep(1500);
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); SOSHO.setFlag('go_rc'); });
    await sleep(1600);
    const n1 = await p.evaluate(() => GAME.stat('vars', 'v8'));
    await p.reload(); await sleep(2500);
    const n2 = await p.evaluate(() => GAME.stat('vars', 'v8'));
    if (n1 !== 1 || n2 !== 1) throw new Error('重複規則：做了 ' + n1 + ' → 重新整理後 ' + n2);
    // 延遲規則：等的時候條件不成立了就不做
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); SOSHO.setFlag('go_rd'); }); await sleep(1300);
    await p.evaluate(() => SOSHO.setFlag('cancel_rd')); await sleep(2500);
    if (await p.evaluate(() => SOSHO.hasFlag('rd_done'))) throw new Error('延遲規則：條件不成立了還是做了');
    return p;
  }],
  ['試玩回報：#tester 打開 → 右上角「回報」→ 寫問題 → 回報碼裡有寫的話、第幾天、畫面、記號；重新開始也還在', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    if (await p.$('#rz-rep-btn')) throw new Error('沒有 #tester 不該有回報按鈕');
    await p.evaluate(() => { location.hash = '#tester'; location.reload(); }); await sleep(2500);
    if (!await p.$('#rz-rep-btn')) throw new Error('#tester 之後要有回報按鈕');
    if (/tester/.test(await p.evaluate(() => location.href))) throw new Error('網址裡的 #tester 要拿掉');
    await p.evaluate(() => { location.hash = '#/sms'; }); await sleep(500);
    await p.click('#rz-rep-btn'); await sleep(300);
    await p.fill('#rz-rep [data-r=t]', '這裡的字打錯了'); await p.fill('#rz-rep [data-r=n]', '小明');
    await p.click('#rz-rep [data-r=go]'); await sleep(300);
    const code = await p.inputValue('#rz-rep .code');
    const o = await p.evaluate(c => JSON.parse(decodeURIComponent(escape(atob(c.slice(5))))), code);
    if (!/^RZR1:/.test(code) || o.t !== '這裡的字打錯了' || o.who !== '小明' || o.day !== 21 || o.ph !== 'night' || o.h !== '#/sms' || o.f.indexOf('alarm_done') < 0) throw new Error('回報碼：' + JSON.stringify(o));
    // 重新開始（清掉 riiiize-*）之後還是試玩模式
    await p.evaluate(() => { Object.keys(localStorage).forEach(k => { if (k.indexOf('riiiize-') === 0) localStorage.removeItem(k); }); location.reload(); }); await sleep(2500);
    if (!await p.$('#rz-rep-btn')) throw new Error('重新開始後回報按鈕要還在');
    return p;
  }],
  ['文字變數：{玩家名字}、{自訂數值}、{好感度:成員}、{道具數}、{倒數}；手機 App 的文字也會換；認不得的原樣留著', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      d.vars = (d.vars || []).concat([{ id: 'v9', name: '拒接次數', start: 0 }]);
      d.items = { list: [{ id: 'k', name: '鑰匙' }] };
      d.customApps = [{ id: 'ca1', name: '日記', list: [{ id: 'e1', title: 't', text: '{玩家名字}拒接了 {拒接次數} 次，拿著 {道具數} 樣東西' }] }];
      d.home.icons.push({ id: 'ca1', label: '日記', icon: 'images/icon_items.png' });
      v = d; } }); });
    await p.reload(); await sleep(1200);
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    const r = await p.evaluate(() => { GAME.apply({ vars: { v9: 3 }, give: ['k'], aff: { [SITE_DATA.cast[0].id]: 5 }, timer: 125 });
      const c = SITE_DATA.cast[0];
      return [STORY.fill('{玩家名字}/{拒接次數}/{v9}/{道具數}/{好感度:' + (c.short || c.name) + '}/{倒數}/{不認得}/{n}'), GAME.stat('aff', c.id)]; });
    const parts = r[0].split('/');
    if (parts[0] !== '測試' || parts[1] !== '3' || parts[2] !== '3' || parts[3] !== '1' || parts[4] !== String(r[1]) || !/^2:0[45]$/.test(parts[5]) || parts[6] !== '{不認得}' || parts[7] !== '{n}') throw new Error('STORY.fill：' + r[0]);
    await p.evaluate(() => location.hash = '#/ca1/i/e1'); await sleep(700);
    const t = await text(p, '#app-ca1 .ca-page .tx');
    if (t !== '測試拒接了 3 次，拿著 1 樣東西') throw new Error('手機 App 的文字：' + t);
    return p;
  }],
  ['主畫面 App：hidden 藏起來；from 那天之前、if 條件不成立不顯示，條件成立後自己出現', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      (d.home.icons || []).forEach(a => { if (a.id === 'forum') { delete a.hidden; a.from = '09-25'; } if (a.id === 'x') a.if = { flag: 'test_x' }; if (a.id === 'notes') a.hidden = true; }); v = d; } }); });
    await p.reload(); await sleep(1200);
    const ids = () => p.$$eval('.home-grid .app-icon', a => a.map(x => x.getAttribute('href')).join(','));
    const a = await ids();
    if (/forum|#\/x|notes/.test(a)) throw new Error('不該出現的 App 出現了：' + a);
    await p.evaluate(() => SOSHO.setFlag('test_x')); await sleep(1800);
    const c = await ids();
    if (!/#\/x/.test(c) || /forum|notes/.test(c)) throw new Error('條件成立後 X 要出現（其他還是不顯示）：' + c);
    return p;
  }],
  ['新 App（電話、訊息、地圖、音樂、瀏覽器、購物）：先隱藏；通話、回簡訊、圖釘、播歌、搜尋、購買；謎題鎖 App 和內容', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    const NEW = ['phone', 'sms', 'map', 'music', 'browser', 'shop'];
    for (const id of NEW) if (await p.$('.home-grid .app-icon[href="#/' + id + '"]')) throw new Error(id + ' 一開始應該藏起來');
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => {
      (d.home.icons || []).forEach(a => { if (['phone', 'sms', 'map', 'music', 'browser', 'shop'].indexOf(a.id) >= 0) delete a.hidden; if (a.id === 'shop') a.puzzle = { id: 'lockshop', type: 'pattern', answer: [1, 2, 3, 6, 9] }; });
      d.phone = { contacts: [{ id: 'c1', name: '媽媽', number: '0912-345-678', call: { start: 's', nodes: { s: { lines: [{ who: 'them', text: '喂？' }], choices: [{ label: '沒事', next: 'b', effects: { flag: 'momcall' } }] }, b: { lines: [{ who: 'them', text: '早點睡' }] } } } },
        { id: 'c2', name: '學長', number: '0987', puzzle: { id: 'pzc', type: 'code', answer: '0412' } }], recents: [{ who: 'c1', type: 'missed', time: '昨天' }] };
      d.sms = { threads: [{ id: 's1', name: '媽媽', contact: 'c1', messages: [{ who: 'them', text: '幾點回家？' }], choices: [{ text: '不回家了', flag: 'smsno', replies: [{ text: '什麼？！', wait: 1 }] }, { text: '馬上回去' }, { text: '之後才有', if: { flag: 'smsno' } }] }] };
      d.map = { image: 'images/wallpaper.jpg', pins: [{ id: 'cafe', x: 30, y: 40, name: '咖啡廳', text: '常去' }, { id: 'roof', x: 60, y: 20, name: '頂樓', puzzle: { id: 'pzo', type: 'order', items: ['A', 'B', 'C'] } }] };
      d.music = { tracks: [{ id: 't1', title: 'Another Life', src: 'audio/anotherlife.mp3' }, { id: 't2', title: '秘密', src: 'audio/aff.mp3', puzzle: { id: 'pzw', type: 'who', options: ['m1', 'm2'], answer: 'm2' } }] };
      d.browser = { pages: [{ id: 'w1', url: 'news.com/a', title: '頂樓的聲音', keywords: ['頂樓'], bookmark: true }, { id: 'w2', url: 'secret.net', title: '秘密網站', secret: true, keywords: ['0412'] }] };
      d.shop = { items: [{ id: 'i1', name: '手環', price: 590, buy: { flag: 'bought1' } }], orders: [{ id: 'o1', date: '2025/09/18', items: [{ name: '玫瑰', price: 300, qty: 2 }] }] };
      v = d; } }); });
    await p.reload(); await sleep(1200);
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked'); });
    for (const id of NEW) if (!(await p.$('.home-grid .app-icon[href="#/' + id + '"]'))) throw new Error(id + ' 拿掉 hidden 後應該出現');
    const go = async (h, ms) => { await p.evaluate(h => location.hash = h, h); await sleep(ms || 600); };
    const tap = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) throw new Error('找不到 ' + sel); e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, sel);
    // 電話：聯絡人 → 撥打 → 選項 → 效果；通話紀錄多一筆
    await go('#/phone/c/c1'); await tap('.ph-ct-btns [data-callc]'); await sleep(5200);
    await tap('.ph-choice'); await sleep(4500);
    if (!(await p.evaluate(() => SOSHO.hasFlag('momcall') && SOSHO.hasFlag('tel_c1')))) throw new Error('通話選項的效果、tel_ 旗標沒有記');
    await go('#/phone/recents');
    if ((await p.$$('.ph-rc')).length !== 2) throw new Error('通話紀錄應該有 2 筆');
    // 內容鎖：數字密碼
    await go('#/phone/c/c2');
    if (!(await p.$('.pk-pz .pk-code-keys'))) throw new Error('鎖住的聯絡人要先出密碼');
    for (const k of '0412') await tap('.pk-code-keys [data-k="' + k + '"]');
    await sleep(1300);
    if (!(await p.$('.ph-ct')) || !(await p.evaluate(() => SOSHO.hasFlag('puzzle_pzc')))) throw new Error('解開後要打開聯絡人');
    // 訊息：選一句 → 對方回 → 其他句不見、條件成立的新句出現
    await go('#/sms/t/s1'); await tap('[data-sms-reply]'); await sleep(200);
    if ((await p.$$eval('[data-sms-pick]', a => a.map(x => x.textContent))).join('|') !== '不回家了|馬上回去') throw new Error('簡訊選項不對');
    await tap('[data-sms-pick="0"]'); await sleep(1600);
    if (!/什麼？！/.test(await text(p, '#sms-msgs'))) throw new Error('對方沒有回');
    await tap('[data-sms-reply]'); await sleep(200);
    if ((await p.$$eval('[data-sms-pick]', a => a.map(x => x.textContent))).join('|') !== '之後才有') throw new Error('選過之後的選項不對');
    // 地圖：圖釘、順序謎題
    await go('#/map'); await tap('[data-pin="cafe"]'); await sleep(500);
    if (await text(p, '.map-card h3') !== '咖啡廳' || !(await p.evaluate(() => SOSHO.hasFlag('map_cafe')))) throw new Error('圖釘沒有打開');
    await go('#/map/p/roof');
    for (const t of ['A', 'B', 'C']) await p.evaluate(t => [...document.querySelectorAll('.pk-ord-pool button')].find(b => b.textContent === t).click(), t);
    await sleep(1300);
    if (!(await p.evaluate(() => SOSHO.hasFlag('puzzle_pzo'))) || await text(p, '.map-card h3') !== '頂樓') throw new Error('排序謎題');
    // 音樂：播放時背景音樂讓開；離開 App 就停；指認謎題
    await go('#/music/p/t1', 1000);
    if (!(await p.evaluate(() => document.documentElement.classList.contains('pk-music-playing') && SOSHO.hasFlag('music_t1')))) throw new Error('沒有開始放歌');
    if (await p.evaluate(() => SOSHO_BGM.want()) !== null) throw new Error('放歌時背景音樂要停');
    await go('#/music/p/t2'); await tap('[data-who="m1"]'); await sleep(300); await tap('[data-who="m2"]'); await sleep(1300);
    if (!(await p.evaluate(() => SOSHO.hasFlag('puzzle_pzw')))) throw new Error('指認謎題');
    await go('#/home');
    if (await p.evaluate(() => document.documentElement.classList.contains('pk-music-playing'))) throw new Error('離開音樂 App 要停');
    // 瀏覽器：關鍵字搜尋、secret 只能用關鍵字或網址找到
    await go('#/browser/s/頂樓'); if ((await p.$$eval('.br-res b', a => a.map(x => x.textContent))).join('|') !== '頂樓的聲音') throw new Error('搜尋結果');
    await go('#/browser/s/秘密'); if ((await p.$$('.br-res')).length) throw new Error('secret 不能用標題搜到');
    await go('#/browser/s/0412'); if ((await p.$$('.br-res')).length !== 1) throw new Error('secret 可以用關鍵字找到');
    await go('#/browser');
    await p.evaluate(() => { const i = document.querySelector('#browser-scroll input'); i.value = 'secret.net'; i.form.requestSubmit(); }); await sleep(500);
    if (await p.evaluate(() => location.hash) !== '#/browser/p/w2' || !(await p.evaluate(() => SOSHO.hasFlag('web_w2')))) throw new Error('打完整網址要直接打開');
    // 購物：App 鎖（圖形解鎖）→ 購買 → 訂單
    await go('#/shop', 800);
    if (!(await p.$('.pk-pat')) || await p.evaluate(() => document.getElementById('app-shop').classList.contains('open'))) throw new Error('購物 App 要先解圖形鎖');
    await p.evaluate(() => { const pad = document.querySelector('.pk-pat'), r = pad.getBoundingClientRect(); const pt = n => [r.left + (40 + ((n - 1) % 3) * 80) * r.width / 240, r.top + (40 + Math.floor((n - 1) / 3) * 80) * r.height / 240];
      const ev = (t, n) => { const [x, y] = pt(n); pad.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, pointerId: 1 })); }; ev('pointerdown', 1); [2, 3, 6, 9].forEach(n => ev('pointermove', n)); ev('pointerup', 9); });
    await sleep(1400);
    if (!(await p.evaluate(() => document.getElementById('app-shop').classList.contains('open')))) throw new Error('解開後要打開購物');
    await go('#/shop/i/i1'); await tap('[data-sh-buy]'); await sleep(200); await tap('[data-sh-yes]'); await sleep(400);
    if (!(await p.evaluate(() => SOSHO.hasFlag('bought1') && SOSHO.hasFlag('buy_i1')))) throw new Error('購買的旗標');
    await go('#/shop/orders'); if ((await p.$$('.sh-ord')).length !== 2) throw new Error('訂單應該有 2 筆（買的＋原本的）');
    await go('#/home'); await go('#/shop', 700);
    if (await p.$('.pk-pz')) throw new Error('解過的 App 鎖不該再問');
    return p;
  }],
  ['論壇（RCARD，主畫面先隱藏）：列表、按讚、選一句留言、過幾秒有人回、猜匿名是誰（猜對找到線索）、後來的文章有紅點', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-flags': { alarm_done: 1, intro_done: 1, 'daychat_09-21': 1 } }));
    // RCARD 在主畫面先藏起來了（hidden: true）：確認看不到，再打開圖示重新載入來測
    if (await p.$('.home-grid .app-icon[href="#/forum"]')) throw new Error('hidden: true 的 App 不應該出現在主畫面');
    await p.addInitScript(() => { sessionStorage.setItem('riiiizeSkipTitle', '1'); let v; Object.defineProperty(window, 'SITE_DATA', { configurable: true, get: () => v, set: d => { (d.home.icons || []).forEach(a => { if (a.id === 'forum') delete a.hidden; }); v = d; } }); });
    await p.reload(); await sleep(1200);
    await p.evaluate(() => { const l = document.getElementById('lock'); if (l) l.parentNode.removeChild(l); document.getElementById('phone').classList.remove('locked');
      SITE_DATA.forum.posts.push({ id: 't1', title: '學生會的人是不是在交往', text: '如題', author: 'B4F2', who: 'm2', whoClue: 'm2_3', likes: 5, from: '09-20',
        comments: [{ by: 'C77A', text: '你想太多', who: 'm1' }, { by: 'Z0', text: '明天才看得到', from: '09-22' }],
        choices: [{ text: '我也覺得！', flag: 'fm_t1', effects: { aff: { m3: 2 } }, replies: [{ by: 'B4F2', text: '對吧', wait: 1 }] }, { text: '看不到的', if: { flag: 'nope' } }] });
      SITE_DATA.forum.posts.push({ id: 't2', title: '未來的文章', text: '', from: '10-01' });
    });
    await p.evaluate(() => location.hash = '#/x'); await sleep(400);
    await p.evaluate(() => location.hash = '#/home'); await sleep(500);
    const dot = await p.evaluate(() => { const a = document.querySelector('.home-grid .app-icon[href="#/forum"]'); return a && !!a.querySelector('.app-dot'); });
    if (!dot) throw new Error('主畫面論壇圖示應該有紅點');
    await p.evaluate(() => location.hash = '#/forum'); await sleep(700);
    const list = await p.$$eval('#forum-scroll .fm-card b', a => a.map(x => x.textContent));
    if (list.join('|') !== '【版規】發文前請先看|學生會的人是不是在交往') throw new Error('列表不對：' + list.join('|'));
    await p.evaluate(() => location.hash = '#/forum/p/t1'); await sleep(600);
    if (!(await p.evaluate(() => SOSHO.hasFlag('forum_t1')))) throw new Error('打開文章要記旗標');
    const cm = await p.$$eval('#forum-scroll .fm-c .fm-ct', a => a.map(x => x.textContent));
    if (cm.join('|') !== '你想太多') throw new Error('留言不對（明天的不該出現）：' + cm.join('|'));
    await p.click('[data-flike]'); await sleep(200);
    if ((await p.textContent('[data-flike]')).trim() !== '6') throw new Error('按讚後應該是 6');
    await p.click('[data-fwrite]'); await sleep(300);
    const opts = await p.$$eval('.fm-sheet [data-fpick]', a => a.map(x => x.textContent));
    if (opts.join('|') !== '我也覺得！|取消') throw new Error('留言選項不對：' + opts.join('|'));
    const a0 = await p.evaluate(() => GAME.stat('aff', 'm3'));
    await p.click('.fm-sheet [data-fpick="0"]'); await sleep(300);
    const mid = await p.evaluate(() => ({ t: [].map.call(document.querySelectorAll('#forum-scroll .fm-c .fm-ct'), x => x.textContent).join('|'), f: SOSHO.hasFlag('fm_t1') && SOSHO.hasFlag('forumc_t1'), a: GAME.stat('aff', 'm3') }));
    if (mid.t !== '你想太多|我也覺得！' || !mid.f || mid.a !== a0 + 2) throw new Error('留言後：' + JSON.stringify(mid));
    await sleep(1800);
    const rep = await p.$$eval('#forum-scroll .fm-c .fm-ct', a => a.map(x => x.textContent).join('|'));
    if (rep !== '你想太多|我也覺得！|@你 對吧') throw new Error('回覆沒出現：' + rep);
    // 猜錯（留言的 C77A 是將太郎，猜成燦）→ 鎖住；猜對文章作者 → 線索
    await p.click('.fm-c [data-fguess="C77A"]'); await sleep(300);
    await p.locator('.fm-sheet [data-fpick]', { hasText: '成燦' }).click(); await sleep(300);
    await p.click('.fm-post [data-fguess="B4F2"]'); await sleep(300);
    const aw = await p.evaluate(() => GAME.stat('awake', 'm2'));
    await p.locator('.fm-sheet [data-fpick]', { hasText: '恩奭' }).click(); await sleep(1500);
    const r = await p.evaluate(() => ({ clue: SOSHO.hasFlag('clue_m2_3'), who: SOSHO.hasFlag('forumwho_t1_B4F2'), aw: GAME.stat('awake', 'm2'), tags: [].map.call(document.querySelectorAll('.fm-who'), x => x.textContent).join('|') }));
    if (!r.clue || !r.who || r.aw !== aw + 1 || !/恩奭？/.test(r.tags) || !/猜錯了/.test(r.tags)) throw new Error('猜身分：' + JSON.stringify(r));
    await p.click('.fm-c [data-fguess="C77A"]'); await sleep(300);
    if (await p.$('.fm-sheet')) throw new Error('猜過的不能再猜');
    await p.evaluate(() => location.hash = '#/home'); await sleep(400);
    const dot2 = await p.evaluate(() => !!document.querySelector('.home-grid .app-icon[href="#/forum"] .app-dot'));
    if (dot2) throw new Error('看過之後紅點要消失');
    return p;
  }],
  ['結局卡：畫出一張圖（結局名稱、最親近的人），可以存；結局圖鑑看過的結局也能做', async (b, base) => {
    const p = await open(b, base, played({ 'riiiize-game': { day: 21, phase: 'night' }, 'riiiize-stats': { aff: { m3: 20 }, pair: {}, awake: { m3: 3 }, visits: {} }, riiiizeGallery: { endings: { true: 1 }, epilogues: {} } }));
    await p.evaluate(() => ENDING.shareCard('true', []));
    await p.waitForSelector('.end-sharev img', { timeout: 10000 });
    const r = await p.evaluate(() => { const i = document.querySelector('.end-sharev img'); return { w: i.naturalWidth, h: i.naturalHeight, save: (document.querySelector('[data-es=save]').getAttribute('href') || '').slice(0, 22) }; });
    if (r.w !== 1080 || r.h !== 1440 || r.save !== 'data:image/png;base64,') throw new Error(JSON.stringify(r));
    await p.$eval('[data-es=close]', e => e.click());
    if (await p.$('.end-sharev')) throw new Error('關閉沒有用');
    await p.evaluate(() => location.hash = '#/settings/gallery'); await sleep(600);
    const chips = await p.$$eval('[data-endcard]', a => a.map(x => x.textContent));
    if (chips.join() !== 'TRUE END') throw new Error('圖鑑的結局卡按鈕：' + chips.join());
    return p;
  }]
];
async function ending(b, base, allAwake, pick, title) {
  const awake = { m1: allAwake ? 3 : 2, m2: 3, m3: 3, m4: 3, m5: 3, m6: 3 };   // 沒全部覺醒：將太郎只找到 2 個線索
  const p = await open(b, base, played({ 'riiiize-stats': { aff: {}, pair: {}, awake, visits: {} }, 'riiiize-game': { day: 365, phase: 'morning' } }));
  await p.evaluate(() => { SITE_DATA.storySpeed = 1; });   // 最後的選擇和結局很長：字直接出現
  for (let i = 0; i < 600 && !(await p.$('.end-card')); i++) {
    if (await p.$('[data-vn-choice]')) { await p.click('[data-vn-choice="' + pick + '"]'); await sleep(300); continue; }
    await p.click('.vn', { timeout: 2000 }).catch(() => {}); await sleep(60);
  }
  await sleep(1200);
  const t = await text(p, '.end-card b');
  if (t !== title) throw new Error('結局是「' + t + '」，應該是「' + title + '」');
  return p;
}

// ---------- 執行 ----------
(async () => {
  const filter = process.argv[2] || '';
  const server = await serve();
  const base = 'http://localhost:' + server.address().port;
  const browser = await chromium.launch();
  let pass = 0, fail = 0;
  for (const [name, fn] of TESTS) {
    if (filter && name.indexOf(filter) < 0) continue;
    const t0 = Date.now();
    let page;
    try {
      page = await fn(browser, base);
      const errs = page && page.errors.length ? '（網頁錯誤：' + page.errors.join(' / ') + '）' : '';
      if (errs) throw new Error(errs);
      pass++; console.log('  通過  ' + name + '  ' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒');
    } catch (e) {
      fail++; console.log('✗ 失敗  ' + name + '\n         ' + e.message);
    }
    if (page) await page.close().catch(() => {});
  }
  await browser.close(); server.close();
  console.log('\n' + pass + ' 項通過' + (fail ? '，' + fail + ' 項失敗' : '，全部通過'));
  process.exit(fail ? 1 : 0);
})();
