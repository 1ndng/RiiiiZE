/* =========================================================
 * 網頁上所有「顯示文字」與「圖片路徑」都集中在這個檔案。
 * 目前全部是測試用的佔位內容：照片都先用 images/placeholder.jpg，
 * 之後把文字、圖片路徑換成正式內容即可。
 * - 文字中的換行：在字串裡寫 \n。
 * - 影片：路徑寫 .mp4（限時動態、Kakao 都能放）；同名的 xxx_poster.jpg 會當作封面。
 * ========================================================= */
var PH = "images/placeholder.jpg";   // 佔位照片（全部先用同一張）
// 玩家和六位成員都互相追蹤（IG）／互相跟隨（X）：others("帳號") = 除了自己以外的所有人
var IG_ALL = ["briiii1ze._", "shotaroo0", "seokkkk", "sungchan913", "bin032", "252525252_", "antonnie"];
var X_ALL  = ["briiii1ze._", "shotaroo0", "seokkkk", "sungchan913", "bin032", "252525252_", "antonnie"];
function others(list, me) { return list.filter(function (x) { return x !== me; }); }

window.SITE_DATA = {

  /* ---------- 共用 ---------- */
  notUpdatedText: "尚未更新",   // 點到未開放功能時跳出的文字

  /* ---------- 角色（六位成員） ----------
   * id 用在數值、條件、效果裡（例如 aff: { m1: 2 }、pair: { "m1-m2": 1 }），之後不要改；name 可以隨時換
   * birthday = 生日（"11-25"）：那天會停下來播 scenes.birthday_成員id（行事曆也會顯示）
   * activities = 平日放學在哪些日程會遇到他（月曆安排加好感時，照這個決定誰在場）
   *   club 社團活動（舞室）、volunteer 志工活動（小學）、sports 訓練（體育館）、council 學生會（會辦）、games 打遊戲（網咖）、karaoke 唱歌（KTV）
   * 隱藏數值（玩家看不到）：
   *   aff   好感度：玩家對每位成員
   *   pair  成員之間的關係：每兩位一組（"m1-m2"，順序不拘）
   *   awake 覺醒度：每位成員對「自己其實已經長大」的察覺程度
   *   visits 每個日程去過幾次
   * 效果 effects（選項、訊息回覆、電話段落）：{ aff: { m1: 2 }, pair: { "m1-m2": 1 }, awake: { m3: 1 }, flag: "旗標" }
   * 條件 if（劇情、訊息、電話、行事曆行程、特殊劇情…）：
   *   { date: "12-24" 或 ["10-01", "10-31"], weekday: 0（星期日）～6, month: 9 或 [9, 10],
   *     day: ">=5"（學年第幾天）, phase: "night", flag: "旗標", notFlag: "旗標",
   *     aff: { m1: ">=10" }, pair: { "m1-m2": ">=5" }, awake: { m3: ">=3" }, visits: { council: ">=3" },
   *     pairTop: ["m1-m4", "m1-m5", "m4-m5"]（第一組關係比後面每一組都高；一樣高不算）,
   *     lover: "m1", notLover: "m1", couple: "m1-m2", notCouple: "m1-m2", allAwake: true / false,
   *     any: [條件, 條件]（其中一個成立）, not: 條件（不成立才算） }
   *   比較可寫 ">=10"、">3"、"<=2"、"<5"、"=4"，只寫數字 = 至少這個數字
   */
  // avatar = 大頭照（沒寫就用預設頭貼 images/default_avatar.png）
  // portrait = 劇情對話時，這個人說話會出現在對話框右上方的頭像（粉紅相框，images/portrait/）
  // no = 編號（1 將太郎、2 恩奭、3 成燦、4 元彬、6 炤熙、7 燦榮；隨機劇情的名字 rand_club_14 用這個）
  // short = 劇情對話框裡顯示的名字（只有名、沒有姓）；emoji = 「這週的安排」好感、關係用的符號
  cast: [
    { id: "m1", no: 1, name: "大﨑将太郎", short: "將太郎", emoji: "🧋", birthday: "11-25", activities: ["club", "council", "games"], avatar: "images/cast/m1.jpg", portrait: "images/portrait/m1.webp" },
    { id: "m2", no: 2, name: "宋恩奭", short: "恩奭", emoji: "🪨",     birthday: "03-19", activities: ["volunteer", "council", "games"], avatar: "images/cast/m2.jpg", portrait: "images/portrait/m2.webp" },
    { id: "m3", no: 3, name: "鄭成燦", short: "成燦", emoji: "🦌",     birthday: "09-13", activities: ["council", "sports", "karaoke"], avatar: "images/cast/m3.jpg", portrait: "images/portrait/m3.webp" },
    { id: "m4", no: 4, name: "朴元彬", short: "元彬", emoji: "🎸",     birthday: "03-02", activities: ["club", "council", "sports"], avatar: "images/cast/m4.jpg", portrait: "images/portrait/m4.webp" },
    { id: "m5", no: 6, name: "李炤熙", short: "炤熙", emoji: "💂",     birthday: "11-21", activities: ["club", "council", "karaoke", "games"], avatar: "images/cast/m5.jpg", portrait: "images/portrait/m5.webp" },
    { id: "m6", no: 7, name: "李燦榮", short: "燦榮", emoji: "🦕",     birthday: "03-21", activities: ["volunteer", "council", "sports", "karaoke"], avatar: "images/cast/m6.jpg", portrait: "images/portrait/m6.webp" }
  ],

  /* ---------- 人物資訊（設定 → 人物資訊）最下面的「？？？」故事 ----------
   * 每位成員一串，每段 { scene: "劇情 id", title: "標題", text: "內容" }：看過那段劇情才解鎖，沒看過顯示 ？？？
   *   也可以改寫 flag: "旗標名稱"（有這個旗標就解鎖）；text 裡 \n = 換行
   *   text 還沒寫 = 解鎖後顯示「（還沒寫）」；先暫時綁覺醒線索 awake_成員_1～3，之後可以換成別的劇情
   */
  profiles: {
    m1: [
      { scene: "awake_m1_1", title: "", text: "" },
      { scene: "awake_m1_2", title: "", text: "" },
      { scene: "awake_m1_3", title: "", text: "" },
    ],
    m2: [
      { scene: "awake_m2_1", title: "", text: "" },
      { scene: "awake_m2_2", title: "", text: "" },
      { scene: "awake_m2_3", title: "", text: "" },
    ],
    m3: [
      { scene: "awake_m3_1", title: "", text: "" },
      { scene: "awake_m3_2", title: "", text: "" },
      { scene: "awake_m3_3", title: "", text: "" },
    ],
    m4: [
      { scene: "awake_m4_1", title: "", text: "" },
      { scene: "awake_m4_2", title: "", text: "" },
      { scene: "awake_m4_3", title: "", text: "" },
    ],
    m5: [
      { scene: "awake_m5_1", title: "", text: "" },
      { scene: "awake_m5_2", title: "", text: "" },
      { scene: "awake_m5_3", title: "", text: "" },
    ],
    m6: [
      { scene: "awake_m6_1", title: "", text: "" },
      { scene: "awake_m6_2", title: "", text: "" },
      { scene: "awake_m6_3", title: "", text: "" },
    ]
  },

  /* ---------- 劇情（對話框） ----------
   * scenes：每段劇情是一串步驟，從上往下播（每個步驟都可以加 if：條件不成立就跳過）
   *   { text: "旁白" }                      沒寫 who = 旁白（沒有名字欄）
   *   { who: "m1", text: "台詞" }            who = 成員 id（顯示 cast 的名字）、"me" = 玩家、或直接寫名字（例如 "老師"）
   *   { bg: "images/xxx.jpg" }              換背景
   *   { choices: [ { text, effects, flag, goto, if } ] }   選項；goto = 跳到哪個 label，不寫就接著往下
   *   { label: "名稱" } / { goto: "名稱" }   標記／跳過去（goto 加 if = 條件成立才跳）
   *   { effects: { … } } / { flag: "旗標" }  套用效果、記錄旗標（畫面上不顯示）
   *   { end: true }                         劇情到這裡結束
   *   { ending: "結局id" }                   劇情到這裡結束，進入結局
   *   { hold: 2000 }                        停在手機畫面幾毫秒：對話框、按鈕、變暗都先消失，這段時間點什麼都沒反應
   *   文字裡寫 \n = 同一個對話框裡換行
   *   { intro: "m1" }                       播成員的出場介紹動畫（影片和介紹台詞寫在下面的 introVideos）
   *   文字裡寫 {name} = 玩家的名字（第一次開始遊戲時輸入，接著輸入生日）
   *   播完會記錄旗標 scene_劇情id
   * story：主線劇情。date = 哪一天（"09-01"）、phase = "morning" 早上／"afterschool" 放學
   *   activity = 主線強制日程（那天照這個日程加好感，月曆上不能放方塊）
   *   可以加 if；同一段看過就不會再播（repeat: true 可以重播）
   * 下面「（待寫）」的都是空白劇情，直接把台詞寫進去就好
   */
  // 影片的封面（xxx.mp4 → xxx_poster.jpg）：這裡列出來的遊戲才會用（SORT 上傳影片時自動加）
  posters: ["images/sort/igstory_seokkkk_mx9dgd6r1_poster.jpg", "images/sort/igstory_shotaroo0_mx8uon9w2_poster.jpg", "images/sort/igstory_shotaroo0_mx8uon9w8_poster.jpg"],
  // 成員回應：玩家在 IG 留言、X 回覆、自己發文 → 成員回覆／按讚（格式見 js/react.js；SORT 手機模擬的 IG、X 上方「成員回應」可以設定）
  reactions: [],
  // 標題畫面（js/title.js）：name = 遊戲名稱、subtitle = 副標、bg = 背景（不寫 = 主畫面桌布）
  title: {
    name: "Reriize", subtitle: "拉完子學院",
    bg: "images/ui/title.jpg",   // 標題圖（9:16；圖上已經有遊戲名稱，所以畫面上不再打字）
    // 按鈕放在圖上的粉紅框裡：框在圖上的位置（百分比，從左上角算）；換圖時改這裡
    box: { left: 5.7, top: 28.9, width: 88.5, height: 22.7 }
  },
  // 成員出場介紹動畫（劇情裡寫 { intro: "m1" } 的地方播；js/story.js）
  //   clean = 沒有粉紅對話框的版本（一樣 5 秒）：設定 → CG 圖鑑裡把「對話框」關掉時播這個
  //   影片 9:16、5 秒；播到 captionAt 毫秒時介紹台詞出現在影片的粉紅框裡；播完停在最後一格，玩家點一下畫面，台詞和影片一起消失
  //   box = 粉紅框在影片上的位置（百分比，從左上角算）；caption 用 \n 換行
  //   播放中點畫面沒反應（快轉模式會直接跳過）；音效關掉時影片靜音
  introVideo: { captionAt: 3000, box: { left: 30, top: 65, width: 54.4, height: 13.8 } },
  introVideos: {
    m1: { video: "videos/intro_m1.mp4", clean: "videos/intro_m1_clean.mp4", caption: "生日：11月25日\n出現地點：\n舞室、會辦、網咖" },
    m2: { video: "videos/intro_m2.mp4", clean: "videos/intro_m2_clean.mp4", caption: "生日：3月19日\n出現地點：\n小學、會辦、網咖" },
    m3: { video: "videos/intro_m3.mp4", clean: "videos/intro_m3_clean.mp4", caption: "生日：9月13日\n出現地點：\n會辦、體育館、KTV" },
    m4: { video: "videos/intro_m4.mp4", clean: "videos/intro_m4_clean.mp4", caption: "生日：3月2日\n出現地點：\n舞室、會辦、體育館" },
    m5: { video: "videos/intro_m5.mp4", clean: "videos/intro_m5_clean.mp4", caption: "生日：11月21日\n出現地點：\n舞室、會辦、KTV、網咖" },
    m6: { video: "videos/intro_m6.mp4", clean: "videos/intro_m6_clean.mp4", caption: "生日：3月21日\n出現地點：小學、\n會辦、體育館、KTV" }
  },
  storyGap: 700,                 // 兩段劇情之間至少隔幾毫秒（上一段結束到下一段開始；中間是一片黑，跟換背景的轉場差不多長）
  storySpeed: 22,                // 文字逐字出現的速度（每個字幾毫秒，越小越快）
  storyBg: "images/bg/school.jpg",   // 劇情的預設背景（手機以外的畫面都用這張）；劇情裡寫 { bg: "…" } 可以換，{ bg: "phone" } = 直接看到手機畫面
  // 第一次遊玩的開場（js/intro.js）：打開這些 App 就結束自由探索、開始 9/1
  //   seeMs = 探索時看到成員的照片多久（毫秒）就想起來、結束探索（KakaoTalk 一打開、IG／X 成員主頁、相簿裡寫了 cast 的照片）
  //   dayTime = 開場結束、進入 9/1 時手機上的時間
  //   endWait = 看到成員的照片、觸發探索結束後，到開場最後一段劇情開始前的空白（毫秒；這段時間點什麼都沒反應）
  intro: { seeMs: 1000, dayTime: "7:58", endWait: 2000 },
  // 劇情都搬到 js/story/ 了：每個月一個檔案（2025-09.js…2026-08.js），日程（schedule.js）、星期日（weekend.js）、覺醒反應（awake.js）、結局（ending.js）
  scenes: {




    /* ---- 六人的三階段覺醒線索：找到線索後播的反應（空白樣板，待寫） ----
     *   awake_線索：玩家在手機裡看到寫了 clue: "m3_1" 的東西 1 秒 → 覺醒度 +1 → 播 awake_m3_1（背景是變暗的手機畫面）
     *   1 = 異常察覺、2 = 記憶浮現、3 = 認知與接受；三個線索都找到（覺醒度 3）= 這位成員覺醒
     *   線索要放在手機裡，例如（data.js 對應的 App）：
     *     IG：posts 裡 { images: [...], caption: "…", time: "10月3日", from: "10-03", clue: "m3_1" }
     *     X：tweets 裡 { id: "t1", by: "sungchan913", text: "…", from: "10-03", clue: "m3_1" }
     *     相簿：photos 裡 { image: "…", date: "2025年10月3日", clue: "m3_1" }
     *     備忘錄：notes 裡 { id: "n1", text: "…", clue: "m3_1" }
     *     KakaoTalk：訊息、即時訊息（live）、每日聊天的步驟加 clue: "m3_1"
     *   不寫這段劇情也可以：找到線索照樣 +1，只是沒有反應
     */
    /* ---- 日程劇情（空白樣板，待寫） ----
     *   act_日程_次數：第幾次去的固定劇情（那天停下來播）
     *   rand_日程_編號：隨機劇情（遇到那個人／那兩個人時 30% 觸發，可重複）；配對 14 = 將太郎＋元彬
     */












    // 後日談（endings 的 epilogues）也寫在這裡，例如 ep_xxx: [ … ]
  },
  // 主線排程也在 js/story/ 每個月的檔案裡
  story: [
  ],

  /* ---------- 覺醒線索：找到之後要做的事 ----------
   * key = 線索 id（App 內容寫 clue: "m1_1" 的那個）；1 將太郎 m1、2 恩奭 m2、3 成燦 m3、4 元彬 m4、6 炤熙 m5、7 燦榮 m6
   *   see = 看到幾毫秒才算（不寫 = 1000；0 = 一看到就算）
   *   chat = 強制聊天（格式同 kakao.dayChats：room、steps；玩家要傳的話寫成只有一個選項的 choices = 強制傳送）
   *   comment = 強制 IG 留言 { text: 玩家的留言, reply: { user: 成員帳號, text: 成員回覆 } }
   *   onReply = 玩家在這個聊天室主動回任何話才觸發（after = 要先有的旗標）
   *   deletePhoto: true = 聊完自動打開那張照片（相簿裡寫了這個 clue 的照片），玩家要按垃圾桶刪掉才算；刪掉一週後照片自動消失
   * 做完 → 那位成員覺醒度 +1、記錄旗標 clue_線索 → 播 scenes.awake_線索（沒寫就不播）
   * 第二、第三個線索（1～6 月）是 Claude 草稿，寫在 m6_1 下面
   * 第一個線索（10～12 月）：
   *   m1_1 10/1 置頂備忘錄（備忘錄 n_council）      m2_1 11/1 IG 簡介 ☃️（seokkkk）
   *   m3_1 12/1 行事曆 12/21「球賽」                 m4_1 11/12 IG 新貼文（bin032）
   *   m5_1 10/1 最近刪除的照片                       m6_1 12/7 星期日 燦榮突然傳訊息、玩家回話
   */
  clues: {
    // 1 將太郎（10/1）：置頂備忘錄「學生會：交接」→ 傳給將太郎
    m1_1: { see: 0, chat: { room: "f1", intro: "x_mxbmjkes", steps: [
      { choices: [
        { text: "這是記在我備忘錄裡的 是你需要的嗎？\n\n學生會 會議記錄\n一、交接\n會長：學生會歷年行政相關資料\n副會長：歷年行事曆、歷年會議紀錄\n公關：IG帳號、文案模板\n活動：企劃書、場地申請表\n美宣：海報電子檔、美工耗材\n總務：帳本、各廠商價目表\n器材：器材清單、借用清單\n二、注意事項\n1. 各部門應妥善保存及整理相關文件，並定期備份重要電子檔案。\n2. 社群平台及相關工作帳號應確認登入資訊，避免帳號遺失或權限未移交。\n3. 活動經費支出應保留收據及相關憑證，以利後續核銷。\n4. 活動場地及器材借用應提前申請，並確認歸還時間。\n5. 美工耗材及公用器材使用後應妥善整理、歸還，並定期確認數量及保存狀況。\n6. 各部門應留意活動及行政作業時程，並主動與其他部門溝通協調。\n7. 若有尚未完成之業務，應清楚說明目前進度及後續待辦事項。\n三、臨時動議\n校慶企劃書須於 10 月 15 日前完成並繳交。" }
      ] },
      { text: "原來我們討論過這個嗎......？", wait: 1200 },
      { text: "總之幫大忙了🥺" },
      { text: "正愁打不出來呢ㅎㅎ" }
    ] } },
    // 2 恩奭（11/1）：IG 簡介多了 ☃️ → 傳訊息（依聖誕週 12/22～12/28 前／當週／之後不同）
    m2_1: { see: 0, chat: { room: "f2", steps: [
      { choices: [
        { text: "看來你很想過聖誕節呢kkk這麼快就在IG簡介堆雪人了嗎！", if: { day: "<113" } },
        { text: "好應景啊kkk我也要跟你一樣在IG簡介堆雪人！", if: { day: [113, 119] } },
        { text: "聖誕節都過了你IG簡介上的雪人怎麼還掛著kkk好堅強呀", if: { day: ">119" } }
      ] },
      { text: "我沒改過簡介啊……怎麼回事", wait: 1200 },
      { text: "我跟雪人一樣既堅強又柔軟~" },
      { choices: [ { text: "？" } ] }
    ] } },
    // 3 成燦（12/1）：行事曆 12/21 多了「🦌 球賽 16:00」→ 問他觀賽前要準備什麼
    m3_1: { chat: { room: "f3", steps: [
      { choices: [ { text: "12/21 的球賽，去看之前要準備什麼嗎？" } ] },
      { text: "你怎麼知道的！", wait: 1000 },
      { text: "今天教練才跟我們說" },
      { text: "我也才剛剛知道" },
      { text: "{name}人有到就很好了！", typing: 4500 }
    ] } },
    // 4 元彬（11/12）：IG 新貼文 → 強制留言 → 他回 → 玩家頭痛 → 玩家再回 → 🙄
    m4_1: { see: 0, comment: { steps: [
      { me: "老天下輩子投胎我也想長這樣" },
      { user: "bin032", text: "怎麼感覺你講過好多次……" },
      { scene: "clue_m4_1_ache" },
      { me: "可能吧因為這是真實的我的心願。" },
      { user: "bin032", text: "🙄", wait: 1500 }
    ] } },
    // 6 炤熙（10/1）：最近刪除的照片 → 傳給炤熙「好像忘記傳給你了」
    m5_1: { see: 0, chat: { room: "f5", intro: "x_mxbmghfo", steps: [
      { choices: [ { text: "照片", image: "images/photos/sohee_deleted.jpg" } ] },
      { choices: [ { text: "好像忘記傳給你了" } ] },
      { text: "{name}", wait: 1400 },
      { text: "這是什麼？" },
      { text: "雖然不記得 但這個視角蠻帥的" },
      { choices: [ { text: "ㅇㅋ~" } ] }
    ] } },
    // 7 燦榮（12/7 星期日晚上）：突然傳來「你有看過〈Another Life〉的歌詞嗎？」；玩家主動回話才觸發（不回就沒有反應、不加覺醒度）
    m6_1: { see: 0, onReply: "f6", after: "anton_1207", chat: { room: "f6", steps: [
      { text: "我什麼時候傳的？", wait: 1500 },
      { text: "好像有印象，又好像沒有......" },
      { text: "總之，我很喜歡這首歌呢......" }
    ] } },
    /* ---- 第二個線索（1～3 月）、第三個線索（4～6 月）：Claude 草稿，之後再改 ---- */
    // 1 將太郎②（1/12）：相簿「已隱藏」多了一張白色房間的照片 → 傳給將太郎
    m1_2: { chat: { room: "f1", steps: [
      { choices: [ { text: "照片", image: "images/sort/impphotosh_mx8bf93r1.jpg" } ] },   // 先強制傳線索照片
      { choices: [ { text: "這是什麼……？" } ] },
      { text: "你怎麼會有這張照片？" },
      { choices: [ { text: "剛剛翻相簿看到的……" } ] },
      { text: "……" },
      { text: "看起來是AI製圖吧ㅋㅋ" },
      { text: "上面還寫著2026年底呢" },
      { choices: [ { text: "你真的不知道嗎？" } ] },
      { text: "……" },
      { text: "不知道呢☺️" }
    ] } },
    // 1 將太郎③（4/12）：X 上一則他不記得發過的貼文 → 問他
    m1_3: { chat: { room: "f1", steps: [

    ] } },
    // 2 恩奭②（2 月）：行事曆 2/23 多了「值班 07:00–19:00」→ 問他
    m2_2: { chat: { room: "f2", steps: [
      { choices: [ { text: "我們2/23 7:00-19:00要去小學幫忙嗎？" } ] },
      { choices: [ { text: "我行事曆寄了要……值班？" } ] },
      { choices: [ { text: "是學校安排的嗎 不是的話要請公假" } ] },
      { text: "？" },
      { text: "……" },
      { text: "可能記錯了" },
      { choices: [ { text: "記錯什麼？" } ] },
      { text: "時間。我們17:00才要去。" },
      { text: "值班應該是開玩笑打錯的吧" },
      { choices: [ { text: "是這樣嗎……" } ] }
    ] } },
    // 2 恩奭③（5 月起）：KakaoTalk 關鍵字——跟恩奭聊天時提到「雪人」，他的回覆就是線索（沒有強制動作）
    m2_3: { see: 0 },
    // 3 成燦②（1/19）：X 上一則他沒發過的地鐵貼文 → 問他
    m3_2: { chat: { room: "f3", steps: [

    ] } },
    // 3 成燦③（6 月）：備忘錄多了一張「每週晚餐」（寫著 2032 年）→ 傳給成燦
    m3_3: { see: 0, chat: { room: "f3", steps: [

    ] } },
    // 4 元彬②（2/22 星期日晚上）：他傳了一則又收回，再傳「……沒事」→ 問他
    m4_2: { chat: { room: "f4", steps: [

    ] } },
    // 4 元彬③（6/5）：X「說得出來。」→ 問他
    m4_3: { chat: { room: "f4", steps: [

    ] } },
    // 6 炤熙②（1 月）：上鎖的備忘錄「提案 v12（最終）」→ 傳給炤熙
    m5_2: { see: 0, chat: { room: "f5", steps: [

    ] } },
    // 6 炤熙③（5/28）：IG 新貼文「只給想給的人看。」→ 強制留言
    m5_3: { see: 0, comment: { steps: [
      { me: "我看到了。" },
      { user: "252525252_", text: "@briiii1ze._ 你是第一個。" }
    ] } },
    // 7 燦榮②：相簿裡看到 2027 年的照片 → 強制聊天 → 強制刪掉那張照片（deletePhoto）才算覺醒；一週後照片自動消失
    //   在 SORT 那張照片的「詳細設定」把覺醒線索選成燦榮②（m6_2）
    m6_2: { deletePhoto: true, chat: { room: "f6", steps: [
      { choices: [ { text: "未成年怎麼可以喝酒！" } ] },
      { text: "？" },
      { text: "沒喝酒呀" },
      { choices: [ { text: "影片", video: "images/sort/mx92malpk4uk_mx92q4sk29.mp4" } ] },   // 先強制傳線索影片
      { choices: [ { text: "證據。" } ] },
      { text: "這是……" },
      { text: "我不想……" },
      { choices: [ { text: "？不想什麼" } ] },
      { text: "nothing" },
      { text: "當作沒看到吧{name}" },
      { choices: [ { text: "？" } ] }
    ] } },
    // 7 燦榮③（6 月）：行事曆 6/27 多了「🦕 live house 20:00」→ 問他
    m6_3: { chat: { room: "f6", steps: [

    ] } }
  },


  /* ---------- 每月安排與日程 ----------
   * 9/7 之後（planFrom 那天起）每個月開始時跳出月曆：每週勾三天（星期幾去哪裡固定，見 weekdays）；沒勾的日子直接跳過
   *   星期日、過去的日子、開學週強制日程的日子不能勾
   * 確認後自動往後跳、照安排加好感，停在有事的日子：主線、節日、生日、送禮日（每月 14 日）、有排日程的日子、每個星期日
   *   手機只有星期日能用（鎖定畫面 → 自由使用手機 → 睡覺）；星期日沒有日程、也沒有出遊
   *   其他有事的日子不解鎖手機：在黑底日期畫面上直接播劇情，播完自動往後跳
   * 好感度：每個地點去一次，plan.meet 列的單人好感 +1、兩人組合關係 +1（固定，不是隨機）
   *   有安排日程、沒有劇情的日子會用一句話顯示「去了哪裡、遇到誰」（plan.text.dayLine；活動也可以寫自己的 line，
   *   例如 { id: "council", label: "學生會", line: "{date}\n放學後在學生會辦公室幫忙，{who}也在。" }）
   * specials：特殊劇情 { activity, scene, if, date, title, repeat }
   *   那天安排的是這個日程、而且 if 成立（例如 visits: { council: ">=5" }、aff、pair…）→ 停下來播，那天不加好感
   *   寫 date 就只有那天會觸發；寫 title＋date 會顯示在行事曆上；看過就不再觸發（repeat: true 可以重複）
   * holidays：節日 { date, title, scene }
   * gift：每月 14 日（2/14、3/14 是節日）跳出送禮選單：送給一位 → 好感 +aff；請別人送（先選送禮的人、再選收禮的人）→ 兩人關係 +pair
   */
  /* ---------- 暫時隱藏的劇情（舊草稿）----------
   * 這裡列的劇情遊戲裡不會播（劇情回想也不會出現）；內容還留在 js/story/ 裡
   * 文件裡寫好新版本、換進遊戲之後，就從清單拿掉 */
  hideScenes: [
    // 體育館：第 3 次以外的固定劇情、全部隨機劇情
    "act_sports_5", "act_sports_10", "act_sports_20",
    "rand_sports_4", "rand_sports_7", "rand_sports_34", "rand_sports_37", "rand_sports_47",
    // 會辦：第 3 次以外的固定劇情（隨機劇情都是新版本）
    "act_council_5", "act_council_10", "act_council_20",
    // 網咖：第 3 次以外的固定劇情、恩奭的隨機劇情
    "act_games_5", "act_games_10", "act_games_20", "rand_games_2",
    // KTV：第 3 次以外的固定劇情、全部隨機劇情
    "act_karaoke_5", "act_karaoke_10", "act_karaoke_20",
    "rand_karaoke_3", "rand_karaoke_6", "rand_karaoke_36", "rand_karaoke_37", "rand_karaoke_67"
  ],

  plan: {
    planFrom: "09-08",
    quietUntil: "09-14",   // 這天之前（9/8～9/13）不會遇到日程劇情（固定、隨機、特殊都不播；次數照算、好感照加，剛好到的固定劇情之後第一次去時補播）。之後不需要就刪掉
    quietOpen: ["club", "volunteer"],   // 安靜期間照常播固定、隨機劇情的日程（已經改好文本的）
    // 日程：每個地點去一次，meet 裡列的單人好感 +1、兩人組合關係 +1（固定，不是隨機）
    //   編號：1 將太郎、2 恩奭、3 成燦、4 元彬、6 炤熙、7 燦榮；"13" = 將太郎×成燦
    meet: {
      council:   ["1", "2", "3", "4", "13", "23", "24", "17"],
      volunteer: ["2", "7", "27"],
      sports:    ["3", "4", "7", "34", "47"],
      club:      ["1", "4", "6", "14", "16", "46"],
      games:     ["1", "2", "6", "12", "26"],
      karaoke:   ["3", "6", "7", "36", "37", "67"]
    },
    meetGain: 1,
    // 星期幾去哪裡（固定）：1 週一 … 6 週六；每週要選 perWeek 天
    weekdays: { 1: "council", 2: "volunteer", 3: "sports", 4: "club", 5: "games", 6: "karaoke" },
    perWeek: 3,
    // label = 活動名稱（月曆的日程方塊、每週回顧、行事曆、劇情回想）；place = 地點（「去了舞室，遇到了……」、開場動畫的出現地點、玩法說明）
    // 回家：活動名稱「回家」（plan.text.home）、地點是家
    // cell = 月曆格子裡顯示的名字（"|" = 換行），沒寫就用 label
    // milestones = 第幾次去的時候有固定劇情（scenes.act_日程_次數，例如 act_club_10；那天會停下來播）
    // bg = 這個日程的背景（一句話、特殊劇情、主線強制日程的劇情都用它；劇情裡寫 { bg } 會換掉；沒寫就用 storyBg）
    activities: [
      { id: "club",      label: "社團活動", place: "舞室", cell: "社團|活動", bg: "images/bg/club.jpg", milestones: [3, 5, 10, 20] },
      { id: "volunteer", label: "志工活動", place: "小學", cell: "志工|活動", bg: "images/bg/volunteer.jpg", milestones: [3, 5, 10, 20] },
      { id: "sports",    label: "訓練",     place: "體育館", bg: "images/bg/sports.jpg", milestones: [3, 5, 10, 20] },
      { id: "council",   label: "學生會",   place: "會辦", bg: "images/bg/council.jpg", milestones: [3, 5, 10, 20] },
      { id: "games",     label: "打遊戲",   place: "網咖", cell: "打|遊戲", bg: "images/bg/games.jpg", milestones: [3, 5, 10, 20] },
      { id: "karaoke",   label: "唱歌",     place: "KTV", bg: "images/bg/karaoke.jpg", milestones: [3, 5, 10, 20] }
    ],
    specials: [
      // 例：{ activity: "council", if: { visits: { council: ">=5" } }, scene: "sp_council_5" },
      //     { activity: "sports", if: { pair: { "m3-m4": ">=100" } }, scene: "sp_m3_m4" },
      //     { activity: "club", date: "10-15", title: "社團發表會", scene: "sp_club_show" }
    ],
    // 黑底日期畫面上多顯示一行字的日子
    dayLabels: {},   // 黑底日期畫面上多一行字：例如 { "09-01": "開學日" }（目前不用）
    holidays: [
      { date: "05-05", title: "兒童節",  scene: "h0505" },
      { date: "10-31", title: "萬聖節",  scene: "h1031" },
      { date: "02-17", title: "農曆新年",  scene: "h0217" },
      { date: "12-31", title: "跨年夜",  scene: "d1231" },
      { date: "11-11", title: "PEPERO DAY",  scene: "h1111" },
      { date: "10-06", title: "中秋節", scene: "x_mxaefvnf" },
      { date: "01-01", title: "元旦",       scene: "h0101" },
      { date: "12-24", title: "平安夜",     scene: "h1224" },
      { date: "12-25", title: "聖誕節",     scene: "h1225" },
      { date: "02-14", title: "情人節",     scene: "h0214" },
      { date: "03-14", title: "白色情人節", scene: "h0314" }
    ],
    gift: { aff: 3, pair: 2 },
    /* 友誼線、愛情線（js/plan.js 的 bondFor；劇情在 js/story/bond.js）
     *   好感到 friend → 友誼線 fr_成員（可以好幾條）
     *   到 love1 → 心動 love_成員_1；到 love2 → 曖昧 love_成員_2；到 confess → 告白（從到門檻的人裡選一位；一輪只能一位）
     *   from～until 之間才會觸發；一天最多一段 */
    //   cp = 成員之間的 CP 線：關係到 love1 心動 → love2 曖昧 → confess 告白（在一起，記旗標 couple_m1-m2）；和愛情線一樣三個階段
    //   每位成員最多一對；玩家的戀人、已經在一對裡的人不會進第 2 階段以後；CP 成立的人也不會進玩家的愛情線
    bond: { love1: 50, love2: 85, confess: 130, from: "09-08", until: "08-23",
      cp: { love1: 25, love2: 40, confess: 50 } },   // 專心追一位 → 6 月前告白；專心推一對 → 6 月前在一起；一位＋一對 → 8 月前都可以
    homeBg: "images/bg/home.jpg",   // 回家、星期日待在家的背景
    /* 隨機劇情：去某個日程、遇到某人（或某兩人）時，有 chance 的機率觸發（目前 20%）（一天最多一段：中了就從遇到的人符合的名單裡抽一段；可以重複觸發）
     *   寫編號：單人 "1"、配對 "14"（1 將太郎、2 恩奭、3 成燦、4 元彬、6 炤熙、7 燦榮）；
     *   劇情寫在 scenes.rand_日程_編號（例如 rand_club_14）；沒寫劇情的不會觸發
     *   被跳過的日子觸發的，在「這週的安排」之後依序播 */
    random: {
      chance: 0.2,   // 每次去日程 20% 觸發一段（從那個地點的名單裡抽，看過的也會再出現）
      bonus: 1,      // 單人 = 那位好感 +1；兩人 = 那一對關係 +1
      council:   ["13", "23", "24", "17", "1", "3"],
      volunteer: ["27", "2", "7"],
      sports:    ["34", "47", "4", "7"],
      club:      ["14", "16", "46", "4", "1", "6"],
      games:     ["12", "26", "2"],
      karaoke:   ["36", "67", "37", "3", "6"]
    }
  },

  /* ---------- 戀愛與覺醒的門檻 ----------
   * lover：玩家和成員是戀人 = 好感度到 aff，而且有 flag 旗標（{id} 換成成員 id，例如 confess_m1 = 和大﨑将太郎告白過）
   * couple：兩位成員是一對 = 關係到 pair，而且有 flag 旗標（{pair} 換成 "m1-m2"）
   * awake：六位的覺醒度都到這個數字 = allAwake（才能選「喚醒」）
   * 條件裡可以寫 lover: "m1"、notLover: "m1"、couple: "m1-m2"、notCouple、allAwake: true / false
   * （一年下來的好感度很高，下面的數字是暫定，之後照試玩結果調）
   */
  romance: {
    lover: { aff: 130, flag: "confess_{id}" },   // 告白過（plan.bond.confess）＝戀人
    couple: { pair: 50, flag: "couple_{pair}" },   // CP 線走到「在一起」（plan.bond.cp.confess）＝一對
    // 個人覺醒 = 覺醒度到 value（每人一樣、不會下降）
    //   覺醒度只能靠「在手機裡找到線索」增加：IG 貼文／限動、X 貼文、照片、備忘錄、KakaoTalk 訊息寫 clue: "m3_1"，
    //   玩家看到 1 秒就算找到（覺醒度 +1、記錄旗標 clue_m3_1）；劇情、日程只會有跡象，不會加覺醒度
    //   沒找到線索的玩家會快樂地過完一年 → DREAM END 2 → 回到 9/1
    //   六位都覺醒 → 8/31 可以選 TRUE END／DREAM END 1；有人沒覺醒 → DREAM END 2
    awake: { value: 3 }
  },

  /* ---------- 結局 ----------
   * 主線劇情裡寫 { ending: "結局id" } → 那段劇情結束後進入結局：
   *   播 scene（結局劇情）→ 依序播 epilogues 裡條件成立的後日談 → 結局畫面（END＋title；點一下畫面回到手機，重新開始只能在設定裡選）
   *   after："explore" = 回到手機後只能探索 App、不再換天；"continue" = 照常過日子；
   *         "loop" = 時間循環：自動存一個「循環前的存檔」，回到 2025/9/1 重新過這一年（第二輪起，條件可以寫 loop: ">=2"）
   *   epilogues：[{ id, title（結局畫面、圖鑑顯示的名稱）, scene, if }]；只有 TRUE END 有（DREAM END 會回到 9/1、彼此不記得）
   * 看過的結局、後日談記在「設定 → 結局圖鑑」，重新開始也不會清掉；結局會記錄旗標 ending_結局id
   */
  endings: {
    // 六人都覺醒、選擇喚醒：六人回到成人世界，玩家留在這個世界
    true: {
      title: "TRUE END", text: "即使不確定未來是否幸福，仍願意繼續生活。", scene: "ending_true", after: "explore",
      epilogues: [
        // 玩家（最多一段）：戀人；沒有戀人 → 好感最高的成員的友誼版（怎麼挑見 js/game.js 的 epilogues()）
        { id: "lover_m1", title: "將太郎（戀人）", scene: "ep_true_lover_m1", if: { epLover: "m1" } },
        { id: "lover_m2", title: "恩奭（戀人）", scene: "ep_true_lover_m2", if: { epLover: "m2" } },
        { id: "lover_m3", title: "成燦（戀人）", scene: "ep_true_lover_m3", if: { epLover: "m3" } },
        { id: "lover_m4", title: "元彬（戀人）", scene: "ep_true_lover_m4", if: { epLover: "m4" } },
        { id: "lover_m5", title: "炤熙（戀人）", scene: "ep_true_lover_m5", if: { epLover: "m5" } },
        { id: "lover_m6", title: "燦榮（戀人）", scene: "ep_true_lover_m6", if: { epLover: "m6" } },
        { id: "friend_m1", title: "將太郎（友誼）", scene: "ep_true_friend_m1", if: { epFriend: "m1" } },
        { id: "friend_m2", title: "恩奭（友誼）", scene: "ep_true_friend_m2", if: { epFriend: "m2" } },
        { id: "friend_m3", title: "成燦（友誼）", scene: "ep_true_friend_m3", if: { epFriend: "m3" } },
        { id: "friend_m4", title: "元彬（友誼）", scene: "ep_true_friend_m4", if: { epFriend: "m4" } },
        { id: "friend_m5", title: "炤熙（友誼）", scene: "ep_true_friend_m5", if: { epFriend: "m5" } },
        { id: "friend_m6", title: "燦榮（友誼）", scene: "ep_true_friend_m6", if: { epFriend: "m6" } },
        // 成員之間（不含玩家那段的成員）：在一起的每一對；一對都沒有 → 關係最高的一對的友誼版
        { id: "cp_m1_m2", title: "將太郎 × 恩奭", scene: "ep_true_cp_m1_m2", if: { epCouple: "m1-m2" } },
        { id: "cp_m1_m3", title: "將太郎 × 成燦", scene: "ep_true_cp_m1_m3", if: { epCouple: "m1-m3" } },
        { id: "cp_m1_m4", title: "將太郎 × 元彬", scene: "ep_true_cp_m1_m4", if: { epCouple: "m1-m4" } },
        { id: "cp_m1_m5", title: "將太郎 × 炤熙", scene: "ep_true_cp_m1_m5", if: { epCouple: "m1-m5" } },
        { id: "cp_m1_m6", title: "將太郎 × 燦榮", scene: "ep_true_cp_m1_m6", if: { epCouple: "m1-m6" } },
        { id: "cp_m2_m3", title: "恩奭 × 成燦", scene: "ep_true_cp_m2_m3", if: { epCouple: "m2-m3" } },
        { id: "cp_m2_m4", title: "恩奭 × 元彬", scene: "ep_true_cp_m2_m4", if: { epCouple: "m2-m4" } },
        { id: "cp_m2_m5", title: "恩奭 × 炤熙", scene: "ep_true_cp_m2_m5", if: { epCouple: "m2-m5" } },
        { id: "cp_m2_m6", title: "恩奭 × 燦榮", scene: "ep_true_cp_m2_m6", if: { epCouple: "m2-m6" } },
        { id: "cp_m3_m4", title: "成燦 × 元彬", scene: "ep_true_cp_m3_m4", if: { epCouple: "m3-m4" } },
        { id: "cp_m3_m5", title: "成燦 × 炤熙", scene: "ep_true_cp_m3_m5", if: { epCouple: "m3-m5" } },
        { id: "cp_m3_m6", title: "成燦 × 燦榮", scene: "ep_true_cp_m3_m6", if: { epCouple: "m3-m6" } },
        { id: "cp_m4_m5", title: "元彬 × 炤熙", scene: "ep_true_cp_m4_m5", if: { epCouple: "m4-m5" } },
        { id: "cp_m4_m6", title: "元彬 × 燦榮", scene: "ep_true_cp_m4_m6", if: { epCouple: "m4-m6" } },
        { id: "cp_m5_m6", title: "炤熙 × 燦榮", scene: "ep_true_cp_m5_m6", if: { epCouple: "m5-m6" } },
        { id: "pf_m1_m2", title: "將太郎 × 恩奭（友誼）", scene: "ep_true_pf_m1_m2", if: { epPairFriend: "m1-m2" } },
        { id: "pf_m1_m3", title: "將太郎 × 成燦（友誼）", scene: "ep_true_pf_m1_m3", if: { epPairFriend: "m1-m3" } },
        { id: "pf_m1_m4", title: "將太郎 × 元彬（友誼）", scene: "ep_true_pf_m1_m4", if: { epPairFriend: "m1-m4" } },
        { id: "pf_m1_m5", title: "將太郎 × 炤熙（友誼）", scene: "ep_true_pf_m1_m5", if: { epPairFriend: "m1-m5" } },
        { id: "pf_m1_m6", title: "將太郎 × 燦榮（友誼）", scene: "ep_true_pf_m1_m6", if: { epPairFriend: "m1-m6" } },
        { id: "pf_m2_m3", title: "恩奭 × 成燦（友誼）", scene: "ep_true_pf_m2_m3", if: { epPairFriend: "m2-m3" } },
        { id: "pf_m2_m4", title: "恩奭 × 元彬（友誼）", scene: "ep_true_pf_m2_m4", if: { epPairFriend: "m2-m4" } },
        { id: "pf_m2_m5", title: "恩奭 × 炤熙（友誼）", scene: "ep_true_pf_m2_m5", if: { epPairFriend: "m2-m5" } },
        { id: "pf_m2_m6", title: "恩奭 × 燦榮（友誼）", scene: "ep_true_pf_m2_m6", if: { epPairFriend: "m2-m6" } },
        { id: "pf_m3_m4", title: "成燦 × 元彬（友誼）", scene: "ep_true_pf_m3_m4", if: { epPairFriend: "m3-m4" } },
        { id: "pf_m3_m5", title: "成燦 × 炤熙（友誼）", scene: "ep_true_pf_m3_m5", if: { epPairFriend: "m3-m5" } },
        { id: "pf_m3_m6", title: "成燦 × 燦榮（友誼）", scene: "ep_true_pf_m3_m6", if: { epPairFriend: "m3-m6" } },
        { id: "pf_m4_m5", title: "元彬 × 炤熙（友誼）", scene: "ep_true_pf_m4_m5", if: { epPairFriend: "m4-m5" } },
        { id: "pf_m4_m6", title: "元彬 × 燦榮（友誼）", scene: "ep_true_pf_m4_m6", if: { epPairFriend: "m4-m6" } },
        { id: "pf_m5_m6", title: "炤熙 × 燦榮（友誼）", scene: "ep_true_pf_m5_m6", if: { epPairFriend: "m5-m6" } }
      ]
    },
    // 六人都覺醒、選擇留下：七人繼續留在學院的一年
    dream1: {
      title: "DREAM END 1", text: "七人選擇留在這段美好的時光。", scene: "ending_dream1", after: "loop"
    },
    // 8/31 時有人還沒覺醒：沒有選擇，直接進入這個結局
    dream2: {
      title: "DREAM END 2", text: "還有人沒有醒來。", scene: "ending_dream2", after: "loop"
    }
  },
  // 結局畫面最上面的小字（結局名稱已經有 END，所以留空）
  endingText: { end: "" },

  /* ---------- 遊戲時間與存檔 ----------
   * 一學年：startDate（2025-09-01，星期一）～ endDate（2026-08-31）
   * 有事的日子才會停下來；晚上主畫面出現「睡覺」，睡了就往後跳到下一個有事的日子（並自動存檔）
   * 每天記錄旗標 day_學年第幾天（例如 day_2）
   * saveSlots = 手動存檔的格數（設定 → 存檔與讀檔）
   */
  game: {
    version: "0.1.0",            // 版本號（設定 → 開發者資訊 會顯示；更新遊戲時改這裡）
    // 試玩版：前一天（9/28）晚上可以自由用手機，按「睡覺」→ 顯示「前方施工中」，可以存檔、回到手機畫面、回到標題（之後更新就把 trialEnd 刪掉或改日期）
    trialEnd: "10-20",
    // 配對選擇／配對禁止（第一次玩時的「配對禁止！」、設定 → 配對選擇）：false = 先不用（畫面不出現、以前選過的也不算）；之後要用改成 true
    pairBlock: false,
    trialText: { title: "前方施工中⋯", text: "感謝你玩到這裡！\n10 月 20 日之後的內容還在製作中。", save: "存檔", saved: "已存到「存檔 {n}」", full: "存檔欄位都滿了，請到 設定 → 存檔與讀檔 整理", toPhone: "回到手機畫面", toTitle: "回到標題畫面" },
    // 音樂（什麼時候放哪一首寫在 js/bgm.js 最上面）；volume 0～1
    //   title 標題、main 主線、aff 好感度、home 待在家／自由探索手機、awake 覺醒（線索反應、結局）、alarm 鬧鐘、intro 成員介紹影片
    // title.mp3 從原曲 0:07 開始剪、awake.mp3 從 0:01 開始剪（循環時也從這裡重來）
    music: { title: "audio/title.mp3?v=2", main: "audio/main.mp3", aff: "audio/aff.mp3", home: "audio/home.mp3", awake: "audio/awake.mp3?v=2",
             alarm: "audio/alarm.mp3", intro: "audio/intro.mp3",
             ring: "audio/title.mp3?v=2", ringStart: 99,   // 來電鈴聲 = 標題音樂原曲的 1:46（title.mp3 從 0:07 開始剪，所以是第 99 秒）
             anotherlife: "audio/anotherlife.mp3",   // 9/7 KTV 點的〈Another Life〉（劇情裡寫 { music: "anotherlife" }）
             volume: { title: 0.6, main: 0.45, aff: 0.45, home: 0.45, awake: 0.5, alarm: 0.7, intro: 0.55, ring: 0.6, anotherlife: 0.6 } },
    // 音效：message = KakaoTalk 收到訊息
    sounds: { message: "audio/message.mp3", volume: { message: 0.6 } },
    debug: false,                // true = 設定裡出現「數值（開發用）」（開發時再改回 true）
    hideCollect: true,           // true = 設定首頁暫時不顯示「總收集率」那一區（結局圖鑑、劇情回想、CG 圖鑑、線索收集）
    hidePeopleStats: true,       // true = 人物資訊暫時不顯示好感度、關係階段和最下面的「？？？」故事
    startDate: "2025-09-01",
    endDate: "2026-08-31",
    saveSlots: 10,
    sleepLabel: "睡覺",
    sleepTitle: "要睡覺了嗎？",
    sleepText: "今天就會結束，接著會照安排往後過日子，直到下一個有事的日子。",
    cancelLabel: "取消",
    // 遊戲開頭的鬧鐘：往右滑停止 → 鎖定畫面；稍後提醒 = 過 snoozeMs 毫秒再響一次（時間 +9 分鐘）
    nightTime: "22:00",            // 星期日（能用手機的日子）晚上，手機上的時間從這裡開始走
    alarm: { time: "7:00", label: "鬧鐘", snooze: "稍後提醒", stop: "滑動來停止", snoozeMs: 4000 }
    // 設定 App 的文字可以在 settingsText: { … } 裡改（預設值寫在 js/apps/settings.js 的 T_DEFAULT）
  },

  /* ---------- 手機密碼鎖（每次打開網址都要先輸入；留空 "" = 不鎖） ---------- */
  lock: {
    wallpaper: "images/wallpaper.jpg",   // 鎖定畫面的預設背景（玩家可以在 設定 → 背景圖片 換）
    passcode: "birthday",        // "birthday" = 玩家的生日（月月日日，例如 10/14 → 1014）；也可以直接寫數字
    title: "輸入密碼",
    deleteLabel: "刪除",
    cancelLabel: "取消",
    // 鎖定畫面（輸入密碼前）：上方的字；KakaoTalk 有未讀訊息時會顯示通知，點了解鎖後直接打開那個聊天室
    swipeText: "滑動以解鎖"
  },

  /* ---------- 手機首頁 ---------- */
  home: {
    wallpaper: "images/wallpaper.jpg",   // 主畫面的預設桌布（玩家可以在 設定 → 背景圖片 換）
    // 上方的行事曆小工具：日期、月曆跟著現實的日期走；點月曆上的日期 → 左邊顯示那天的行程
    //   events = 行程：title = 文字、color = 顏色條、textColor = 文字顏色
    //   if = 條件（格式見上面 cast 的說明），不成立就不顯示這個行程
    //   date 可寫 "10-1"（每年 10/1）、"2026-10-1"（只有那天）、"15"（每個月 15 號）、
    //        "星期五" 或 "fri"（每個星期五）；不寫 = 每天都顯示
    //   noEvents = 那天沒有行程時顯示的字（不寫 = 空白）
    //   想改顯示的字：weekdays（星期日～六）、months（一月～十二月）、weekHeads（一～日）
    calendar: {
      events: [
        // 覺醒線索 m3_1（成燦）：12 月起，12/21 多了一個玩家沒加過的行程（球賽）
        { date: "2025-12-21", title: "🦌 球賽 16:00", from: "12-01", clue: "m3_1" },
        // 覺醒線索 m2_2（恩奭②）、m6_3（燦榮③）
        { date: "2026-02-23", title: "值班 07:00–19:00", from: "02-01", clue: "m2_2" },
        { date: "2026-06-27", title: "🦕 live house 20:00", from: "06-01", clue: "m6_3" }
      ]
    },
    // 行事曆下面的 App 圖示（有名稱；一排 4 個，照這裡的順序上到下、左到右排）
    //   hidden: true = 藏起來；from: "10-01" = 那天起才出現；if: { …條件… } = 條件符合才出現（在 SORT 的手機模擬主畫面「主畫面 App」設定）
    icons: [
      { id: "photos", label: "相簿",      icon: "images/icon_photos.png" },
      { id: "notes",  label: "備忘錄",    icon: "images/icon_notes.png" },
      { id: "kakao",  label: "KakaoTalk", icon: "images/icon_kakao.png" },
      { id: "ig",     label: "Instagram", icon: "images/icon_insta.png" },
      { id: "x",      label: "X",         icon: "images/icon_x.png" },
      { id: "forum",  label: "RCARD",     icon: "images/icon_forum.png", hidden: true },   // hidden: true = 先不在主畫面顯示
      { id: "phone",  label: "電話",      icon: "images/icon_phone.png", hidden: true },
      { id: "sms",    label: "訊息",      icon: "images/icon_sms.png", hidden: true },
      { id: "map",    label: "地圖",      icon: "images/icon_map.png", hidden: true },
      { id: "music",  label: "音樂",      icon: "images/icon_music.png", hidden: true },
      { id: "browser", label: "瀏覽器",   icon: "images/icon_browser.png", hidden: true },
      { id: "shop",   label: "購物",      icon: "images/icon_shop.png", hidden: true },
      { id: "items",  label: "道具",      icon: "images/icon_items.png", hidden: true },
      { id: "settings", label: "設定",     icon: "images/icon_settings.png" }
    ]
  },

  /* ---------- Instagram ----------
   * 貼文、限時動態、精選都可以寫 from: "09-15"（那天起才出現）或 if: 條件（例如 { awakened: "m1" }、{ loop: ">=2" }）
   * 限時動態只在限動列出現 24 小時：from 那天的 hm（"21:30"，幾點發的；沒寫 = 00:00）起算；沒寫 from = 遊戲開始前發的（已過期）。過期後在精選（highlights 裡有放的話）和 設定 → 典藏
   * 這一段本身 = 帳號「shotaroo0」，同時放全部帳號共用的文字設定。
   * otherAccounts = 其他帳號（玩家自己的帳號寫在這裡）。
   */
  instagram: {
    defaultAccount: "briiii1ze._",   // 打開 IG 時已經登入的帳號（玩家）
    username: "shotaroo0",
    private: false,                // 公開帳號（true = 非公開：沒追蹤的人看不到貼文、限時、名單；帳號名稱旁邊有鎖頭）
    followersCount: 6583, followingCount: 693,   // 粉絲、追蹤中的數字（成員的數字點不開；只有玩家自己的可以點開看名單）
    name: "SHOTARO",
    cast: "m1",                    // 成員帳號：名字、大頭照用 cast 的（不寫 cast → 用 avatar、name；沒有名字 → 顯示帳號 id）
    // 貼文數、粉絲、追蹤會自動計算；想顯示固定數字就加 postsCount / followersCount / followingCount
    following: others(IG_ALL, "shotaroo0"),
    closeFriendsList: [],
    postsLabel: "貼文",
    followersLabel: "位粉絲",
    followingLabel: "追蹤中",
    bio: [],                       // 簡介（一行一個字串；@帳號 會變成連結）
    // 也可以加：music: { title, artist, file }、highlights（精選動態）、story（限時動態）、saved（已儲存）
    editProfileLabel: "編輯個人檔案",
    shareProfileLabel: "分享個人檔案",
    highlights: [ { label: "ㅌㄹ", image: "images/sort/ighl_shotaroo0_mx8upul81.jpg", stories: [ { image: "images/sort/ighl_shotaroo0_mx8upul81.jpg", time: "7月17日", from: "07-17", hm: "17:18" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w9.jpg", time: "6月23日", from: "06-23", hm: "15:21" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w8.mp4", time: "4月15日", from: "04-15", hm: "10:26" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w7.jpg", time: "2月23日", from: "02-23", hm: "02:35" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w6.jpg", time: "1月29日", from: "01-29", hm: "14:09" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w5.jpg", time: "3月30日", from: "03-30", hm: "20:08" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w4.jpg", time: "8月20日", from: "08-20", hm: "16:51" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w2.mp4", time: "11月25日", from: "11-25", hm: "23:06" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w1.jpg", time: "10月15日", from: "10-15" }, { image: "images/sort/ighl_shotaroo0_mx8xa4qn1.jpg", time: "9月16日", from: "09-16", hm: "23:14" }, { image: "images/sort/mxfrhrun51gn_mxfrjhne3.jpg", time: "8月31日", from: "08-31" } ] } ],
    // 例：{ images: [PH], caption: "內文", time: "1月2日", comments: [{ user: "帳號", text: "留言", time: "1天" }] }
    posts: [],   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
    reposts: [],

    // IG 互動時出現的文字（{user} 會自動換成帳號）
    text: {
      commentsTitle: "留言",
      commentPlaceholder: "為 {user} 新增留言……",
      postButton: "發佈",
      reply: "回覆",
      noComments: "還沒有留言",
      justNow: "剛剛",
      linkCopied: "已複製連結",
      reposted: "已轉發到你的個人檔案",
      unreposted: "已取消轉發",
      savedTitle: "已儲存",
      noSaved: "還沒有儲存任何貼文",
      noReposts: "還沒有轉發任何貼文",
      noTagged: "還沒有被標註的相片",
      storyMessageSent: "訊息已傳送",
      editTitle: "編輯個人檔案",
      nameLabel: "名稱",
      bioLabel: "個人簡介",
      cancelLabel: "取消",
      doneLabel: "完成",
      closeFriendsTitle: "摯友",
      noCloseFriends: "還沒有摯友",
      archiveTitle: "典藏",
      archiveStories: "限時動態",
      archivePosts: "貼文",
      noArchive: "沒有典藏的內容",
      privateTitle: "此帳號不公開",
      privateDesc: "追蹤這個帳號即可查看相片和影片。",
      requestedLabel: "已要求"
    },

    postTitle: "貼文",
    likedBySuffix: "說讚",
    storyMessagePlaceholder: "傳送訊息……",
    followLabel: "追蹤",
    followingButtonLabel: "追蹤中",

    // 右上角三條線 → 設定頁：已儲存、典藏、帳號隱私設定、摯友可以點進去；其他項目顯示「尚未更新」
    settings: {
      title: "設定和動態",
      sections: [
        { title: "功能", items: [
          { icon: "saved",   label: "已儲存" },
          { icon: "archive", label: "典藏" }
        ] },
        { title: "隱私", items: [
          { icon: "lock", label: "帳號隱私設定" },
          { icon: "star", label: "摯友" }
        ] }
      ]
    },

    otherAccounts: [
      // 玩家的帳號（名字＝玩家輸入的名字、頭貼＝玩家上傳的照片）
      {
        username: "briiii1ze._",
        private: true,                                 // 玩家的帳號：預設不公開（設定 → 帳號隱私設定 可以改）
        followersCount: 385, followingCount: 294,      // 顯示的數字；點開名單還是只有六位成員
        following: others(IG_ALL, "briiii1ze._"),
        closeFriendsList: [],
        saved: [],
        archive: { stories: [], posts: [] },
        bio: [],
        story: [],
        highlights: [],
        posts: [],   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
        reposts: []
      }
    ],
    // 其他成員的帳號：只能從名單、搜尋點進去看，不能切換成他們的帳號
    searchOnlyAccounts: [
      { username: "seokkkk",     cast: "m2", name: "BLACK SHADOW", private: true, followersCount: 274, followingCount: 84, following: others(IG_ALL, "seokkkk"),     bio: [ { text: "☃️", from: "11-01", clue: "m2_1" } ],   // 覺醒線索 m2_1：11 月起簡介多了雪人 highlights: [], reposts: [],
        posts: [], highlights: [
          { label: "ㅇ", image: "images/sort/ighl_seokkkk_mx8xid4f1.jpg", stories: [ { image: "images/sort/ighl_seokkkk_mx8xid4f1.jpg", time: "8月6日", from: "08-06", hm: "22:36" }, { image: "images/sort/ighl_seokkkk_mx8xid4f2.jpg", time: "2月13日", from: "02-13", hm: "21:33" }, { image: "images/sort/ighl_seokkkk_mx8xid4f3.jpg", time: "5月28日", from: "05-28", hm: "21:13" }, { image: "images/sort/ighl_seokkkk_mx8xid4f4.jpg", time: "7月10日", from: "07-10", hm: "15:06" }, { image: "images/sort/ighl_seokkkk_mx8xid4f5.jpg", time: "6月5日", from: "06-05", hm: "13:27" }, { image: "images/sort/igstory_seokkkk_mx91jqql1.jpg", time: "3月27日", from: "03-27", hm: "19:34" }, { image: "images/sort/igstory_seokkkk_mx91nf2w1.jpg", time: "10月12日", from: "10-12", hm: "19:00" }, { image: "images/sort/ighl_seokkkk_mx8xid4f8.jpg", time: "10月25日", from: "10-25", hm: "21:40" }, { image: "images/sort/ighl_seokkkk_mx8xid4f9.jpg", time: "1月2日", from: "01-02", hm: "21:11" }, { image: "images/sort/ighl_seokkkk_mx8xid4f10.jpg", time: "12月29日", from: "12-29", hm: "22:20" }, { image: "images/sort/igstory_seokkkk_mx9dgd6r1.mp4", time: "9月28日", hm: "09:22", from: "09-28" }, { image: "images/sort/mxfrhrun51gn_mxfrjhne36.jpg", time: "11月2日", from: "11-02", hm: "18:10" } ] }
        ], story: [
          { image: "images/sort/igstory_seokkkk_mx9dgd6r1.mp4", time: "9月27日", hm: "09:22" },
          { image: "images/sort/mxfrhrun51gn_mxfrjhne36.jpg", time: "10月19日", from: "10-19", hm: "18:10" }
        ] },   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
      { username: "sungchan913", cast: "m3", name: "🦌", private: true, followersCount: 482, followingCount: 134, following: others(IG_ALL, "sungchan913"), bio: [], highlights: [
        { label: "sc!!", image: "images/sort/ighl_sungchan913_mx8yt99z1.jpg", stories: [ { image: "images/sort/ighl_sungchan913_mx8yt99z1.jpg", time: "7月10日", from: "07-10", hm: "23:30" }, { image: "images/sort/ighl_sungchan913_mx8yt99z2.jpg", time: "11月1日", from: "11-01", hm: "20:15" }, { image: "images/sort/ighl_sungchan913_mx8yt99z3.jpg", time: "4月16日", from: "04-16", hm: "02:25" }, { image: "images/sort/ighl_sungchan913_mx8yt99z4.jpg", time: "8月24日", from: "08-24", hm: "14:51" }, { image: "images/sort/ighl_sungchan913_mx8yt99z5.jpg", time: "11月6日", from: "11-06", hm: "23:37" }, { image: "images/sort/ighl_sungchan913_mx8yt99z6.jpg", time: "3月27日", from: "03-27", hm: "00:46" }, { image: "images/sort/ighl_sungchan913_mx8yt99z7.jpg", time: "9月25日", from: "09-25", hm: "17:17" }, { image: "images/sort/ighl_sungchan913_mx8yt99z8.jpg", time: "2月18日", from: "02-18", hm: "18:17" }, { image: "images/sort/ighl_sungchan913_mx8yt99z9.jpg", time: "4月30日", from: "04-30", hm: "19:38" }, { image: "images/sort/ighl_sungchan913_mx8yt99z10.jpg", time: "12月18日", from: "12-18", hm: "19:31" } ] }
      ], reposts: [],
        posts: [] },   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
      { username: "bin032",      cast: "m4", name: "원빈", private: true, followersCount: 239, followingCount: 61, following: others(IG_ALL, "bin032"),      bio: [], highlights: [
        { label: "⭐️", image: "images/sort/ighl_bin032_mx8z2qb41.jpg", stories: [ { image: "images/sort/ighl_bin032_mx8z2qb41.jpg", time: "11月1日", from: "11-01", hm: "11:42" }, { image: "images/sort/ighl_bin032_mx8z2qb42.jpg", time: "4月4日", from: "04-04", hm: "21:22" }, { image: "images/sort/ighl_bin032_mx8z2qb43.jpg", time: "5月19日", from: "05-19", hm: "23:09" }, { image: "images/sort/ighl_bin032_mx8z2qb44.jpg", time: "8月7日", from: "08-07", hm: "03:16" }, { image: "images/sort/ighl_bin032_mx8z2qb45.jpg", time: "11月6日", from: "11-06", hm: "15:53" }, { image: "images/sort/ighl_bin032_mx8z2qb46.jpg", time: "1月11日", from: "01-11", hm: "18:00" }, { image: "images/sort/ighl_bin032_mx8z2qb47.jpg", time: "10月28日", from: "10-28", hm: "18:45" }, { image: "images/sort/ighl_bin032_mx8z2qb48.jpg", time: "3月3日", from: "03-03", hm: "02:47" }, { image: "images/sort/ighl_bin032_mx8z2qb49.jpg", time: "12月22日", hm: "19:01", from: "12-22" }, { image: "images/sort/ighl_bin032_mx8z2qb410.jpg", time: "7月4日", from: "07-04", hm: "18:02" } ] }
      ], reposts: [],
        posts: [] },   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
      { username: "252525252_",  cast: "m5", name: "이소희", private: false, followersCount: 1256, followingCount: 197, following: others(IG_ALL, "252525252_"),  bio: [], highlights: [
        { label: "．.：", image: "images/sort/ighl_252525252__mx8zdsne1.jpg", stories: [ { image: "images/sort/ighl_252525252__mx8zdsne1.jpg", time: "8月7日", from: "08-07", hm: "13:32" }, { image: "images/sort/ighl_252525252__mx8zdsne2.jpg", time: "6月29日", from: "06-29", hm: "01:18" }, { image: "images/sort/ighl_252525252__mx8zdsne4.jpg", time: "1月27日", from: "01-27", hm: "09:08" }, { image: "images/sort/ighl_252525252__mx8zdsne6.jpg", time: "4月9日", from: "04-09", hm: "22:54" }, { image: "images/sort/ighl_252525252__mx8zdsne7.jpg", time: "10月27日", from: "10-27", hm: "13:02" }, { image: "images/sort/ighl_252525252__mx8zdsne8.jpg", time: "3月20日", from: "03-20", hm: "22:56" }, { image: "images/sort/ighl_252525252__mx8zdsne9.jpg", time: "4月3日", from: "04-03", hm: "16:56" }, { image: "images/sort/ighl_252525252__mx8zdsne10.jpg", time: "2月13日", from: "02-13", hm: "12:06" }, { image: "images/sort/ighl_252525252__mx8zdsne11.jpg", time: "12月2日", hm: "15:58", from: "12-02" }, { image: "images/sort/ighl_252525252__mx8zdsne12.jpg", time: "11月15日", from: "11-15", hm: "14:22" }, { image: "images/sort/mxgwqe57csyl_mxgwqinn1.mp4", time: "8月31日", from: "08-31", hm: "19:08" } ] }
      ], reposts: [],
        posts: [], story: [
          { image: "images/sort/mxgwqe57csyl_mxgwqinn1.mp4", time: "8月31日", from: "08-31", hm: "19:08" }
        ] },   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
      { username: "antonnie",    cast: "m6", name: "Anton", private: false, followersCount: 2845, followingCount: 359, following: others(IG_ALL, "antonnie"),    bio: [], highlights: [
        { label: "✌🏻", image: "images/sort/ighl_antonnie_mx8u0x5w1.jpg", stories: [ { image: "images/sort/ighl_antonnie_mx8u0x5w1.jpg", time: "9月2日", from: "09-02", hm: "18:26" }, { image: "images/sort/ighl_antonnie_mx8u7yu11.jpg", time: "9月21日", from: "09-21", hm: "22:26" }, { image: "images/sort/ighl_antonnie_mx8u7yu12.jpg", time: "7月14日", from: "07-14", hm: "19:27" }, { image: "images/sort/ighl_antonnie_mx8u7yu13.jpg", time: "2月28日", from: "02-28", hm: "20:56" }, { image: "images/sort/ighl_antonnie_mx8u7yu14.jpg", time: "5月7日", from: "05-07", hm: "11:43" }, { image: "images/sort/ighl_antonnie_mx8u7yu15.jpg", time: "11月3日", from: "11-03", hm: "13:13" }, { image: "images/sort/ighl_antonnie_mx8u7yu16.jpg", time: "11月6日", hm: "23:29", from: "11-06" }, { image: "images/sort/ighl_antonnie_mx8u7yu18.jpg", time: "4月15日", from: "04-15", hm: "15:34" }, { image: "images/sort/ighl_antonnie_mx8u7yu19.jpg", time: "7月18日", from: "07-18", hm: "14:30" }, { image: "images/sort/ighl_antonnie_mx8u7yu110.jpg", time: "6月24日", from: "06-24", hm: "03:07" } ] }
      ], reposts: [],
        posts: [] }   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
    ], story: [ { image: "images/sort/igstory_shotaroo0_mx8uon9w9.jpg", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w8.mp4", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w7.jpg", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w6.jpg", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w5.jpg", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w4.jpg", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w2.mp4", time: "10月15日", from: "10-15" }, { image: "images/sort/igstory_shotaroo0_mx8uon9w1.jpg", time: "10月15日", from: "10-15" },
    { image: "images/sort/mxfrhrun51gn_mxfrjhne3.jpg", time: "8月31日", from: "08-31" } ]
  },

  /* ---------- 相簿（iPhone「照片」風格） ----------
   * photos：所有照片，照時間「舊 → 新」排（圖庫最下面是最新的）；每張的編號 = 在這個清單的位置（從 0 開始）
   *   image = 圖片或影片路徑（.mp4 = 影片，再寫 duration: "0:15" 顯示長度）
   *   date = "2026年1月1日"（年／月分組用）、time = "下午 3:20"、place = 地點、device = 拍攝裝置、caption = 說明
   *   favorite: true = 預設在「喜好項目」；hidden: true = 只在「已隱藏」相簿
   *   from: "09-15" = 那天起才出現；if: 條件 = 條件成立才出現（例如 { awakened: "m3" }）
   * albums：自己建的相簿（photos 寫照片編號）；cast = 這個相簿固定是哪幾位成員（SORT 照這個算「照片裡有誰」），"many" = 人數不固定（照片自己選）
   * hiddenPasscode：打開「已隱藏」相簿要輸入的密碼（留空 "" = 不鎖）；解開時記錄旗標 photos_hidden_unlocked
   */
  photos: {
    hiddenPasscode: "0904",
    hiddenAlwaysWrong: false,      // true = 不管輸入什麼密碼都算錯
    wrongHint: "？？？？？生日",     // 輸錯 wrongHintAfter 次之後，「輸入密碼來檢視」改成這句提示
    wrongHintAfter: 5,
    photos: [],   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
    albums: [
      { id: "amx87op", name: "🦌別亂撞", cast: ["m3"] },
      { id: "amx87q4", name: "是🐶但能吃🍫", cast: ["m6"] },
      { id: "amx87s8", name: "朝夕與你☀️", cast: ["m5"] },
      { id: "amx87sx", name: "不是笨圓🍪！", cast: ["m4"] },
      { id: "amx87tb", name: "676767", cast: ["m5","m6"] },
      { id: "amx8929", name: "讓🎵傳遍世界", cast: ["m3","m5","m6"] },
      { id: "amx8943", name: "C3H6", cast: ["m4","m5"] },
      { id: "amx894n", name: "人生🪑和🪑綁定", cast: ["m1","m2","m3","m4","m5","m6"] },
      { id: "amx895m", name: "芋奶微微🧋", cast: ["m1"] },
      { id: "amx896a", name: "💃直到末日", cast: ["m1","m4","m5"] },
      { id: "amx896x", name: "89笨蛋duo", cast: ["m4","m6"] },
      { id: "amx897m", name: "饅嘟國國王👑", cast: ["m2"] },
      { id: "amx89ae", name: "靈異事件..", cast: ["m2","m3"] },
      { id: "amx89c9", name: "家有兩萌寵", cast: ["m1","m6"] },
      { id: "amx89cr", name: "考古發現恐龍化石", cast: ["m2","m6"] },
      { id: "amx96o9", name: "中樂透了！", cast: ["m1","m5"] },
      { id: "amx96rx", name: "就要磁一輩子", cast: ["m1","m4"] },
      { id: "amx96sp", name: "一主一貓一狗", cast: ["m1","m4","m6"] },
      { id: "amx96u2", name: "好多人啊.jpg", cast: "many" },
      { id: "amx96vj", name: "我有哥哥你有嗎", cast: ["m1","m2","m3"] },
      { id: "amx99yr", name: "貓咪兄弟", cast: ["m2","m4"] },
      { id: "amx9dd4", name: "不需言說的關係", cast: ["m3","m4","m6"] },
      { id: "amx9ddw", name: "大狗勾們", cast: ["m3","m6"] },
      { id: "amx9dyr", name: "鬧麻麻吉吉", cast: ["m1","m5","m6"] },
      { id: "amx9nxw", name: "有你在很獺石", cast: ["m1","m2"] },
      { id: "amx9tdv", name: "してい", cast: ["m2","m5"] },
      { id: "amxa57k", name: "養貓有訣竅", cast: ["m1","m2","m4"] },
      { id: "amxa5cf", name: "把我當健身工具吧", cast: ["m3","m5"] },
      { id: "amxa5ct", name: "別打了！", cast: ["m1","m2","m5"] },
      { id: "amxprls", name: "醬漬🍊子醬", cast: ["m1","m3"] },
      { id: "amxprlt", name: "誠心向🌠許願", cast: ["m3","m4"] },
      { id: "amxprlu", name: "老狗與人", cast: ["m1","m2","m6"] },
      { id: "amxprlv", name: "換乘戀愛進行式", cast: ["m1","m3","m4"] },
      { id: "amxprlw", name: "找出I人大作戰", cast: ["m1","m3","m5"] },
      { id: "amxprlx", name: "三狗之家", cast: ["m1","m3","m6"] },
      { id: "amxprly", name: "請讓我知曉你們的甜蜜", cast: ["m2","m3","m4"] },
      { id: "amxprlz", name: "原地開設健身房", cast: ["m2","m3","m5"] },
      { id: "amxprm0", name: "欸你們擋到我了", cast: ["m2","m3","m6"] },
      { id: "amxprm1", name: "能起床了嗎", cast: ["m2","m4","m5"] },
      { id: "amxprm2", name: "貓狗貓之巔", cast: ["m2","m4","m6"] },
      { id: "amxprm3", name: "流淌著溫柔和堅定", cast: ["m2","m5","m6"] },
      { id: "amxprm4", name: "只有我不會飆高音", cast: ["m3","m4","m5"] },
      { id: "amxprm5", name: "小孩的事大人別插手", cast: ["m4","m5","m6"] }
    ]                     // 例：{ id: "a1", name: "相簿名稱", photos: [0, 1] }
    // 介面文字可以在 text: { … } 裡改（預設值寫在 js/engine/photos.js 的 T_DEFAULT）
  },

  /* ---------- X ----------
   * me = 玩家用的帳號（左上角頭貼、回覆、發文都是這個帳號）
   * accounts：handle = @後面的 id、name、avatar、banner（封面）、bio、
   *   protected（鎖帳：沒跟隨就看不到貼文，按跟隨會變「已提出要求」）、followed（玩家一開始就有跟隨）、
   *   following / followers（顯示的數字；不寫 = 名單的人數）
   *   followingList / followersList：正在跟隨／跟隨者名單（點數字進去看）；寫 handle = 遊戲裡的帳號，
   *     寫 { handle, name, avatar, bio } = 路人（點不進去）。自己的「正在跟隨」會自動加上玩家跟隨中的帳號
   *   自己的帳號：玩家可以在「編輯個人資料」改名稱、簡介、保護你的貼文（不公開）；改成不公開／公開時記錄旗標
   *     x_private_帳號 / x_public_帳號
   *   likes / retweets：這個帳號按過喜歡／轉推的貼文 id（個人檔案的「喜歡」「轉推」分頁）；
   *   玩家自己的帳號不用寫，會顯示玩家按過的
   * tweets：照時間軸順序（新的在上面）；每則（和回覆）都可以寫 from: "09-15"（那天起才出現）或 if: 條件
   *   id（不要重複）、by（誰發的）、text（@帳號、#標籤 會變藍色）、images（最多 4 張）、
   *   time（時間軸上的「1小時」）、date（內頁的「下午 12:32 · 2026/9/1」）、retweets、likes、
   *   liked / retweeted: true = 玩家一開始就按過、retweetedBy = 顯示「xxx 已轉推」
   *   replies：[{ by, text, time, replyTo, images }]；replyTo = 回覆誰（不寫 = 回覆發文的人），
   *     下一則回覆的是上一則的人時，兩則會用直線連起來（回覆串）
   */
  x: {
    me: "briiii1ze._",              // 玩家的帳號（名字＝玩家輸入的名字、頭貼＝玩家上傳的照片）
    accounts: [
      { handle: "briiii1ze._", bio: "", followersList: others(X_ALL, "briiii1ze._") },
      { handle: "shotaroo0",   cast: "m1", name: "SHOTARO", protected: true, followed: true, bio: "", followingList: others(X_ALL, "shotaroo0"),   followersList: others(X_ALL, "shotaroo0") },
      { handle: "seokkkk",     cast: "m2", name: "BLACK SHADOW", protected: true, followed: true, bio: "", followingList: others(X_ALL, "seokkkk"),     followersList: others(X_ALL, "seokkkk") },
      { handle: "sungchan913", cast: "m3", name: "🦌", protected: true, followed: true, bio: "", followingList: others(X_ALL, "sungchan913"), followersList: others(X_ALL, "sungchan913") },
      { handle: "bin032",      cast: "m4", name: "원빈", protected: true, followed: true, bio: "", followingList: others(X_ALL, "bin032"),      followersList: others(X_ALL, "bin032") },
      { handle: "252525252_",  cast: "m5", name: "이소희", protected: true, followed: true, bio: "", followingList: others(X_ALL, "252525252_"),  followersList: others(X_ALL, "252525252_") },
      { handle: "antonnie",    cast: "m6", name: "Anton", protected: true, followed: true, bio: "", followingList: others(X_ALL, "antonnie"),    followersList: others(X_ALL, "antonnie") }
    ],
    // 例：{ id: "t1", by: "shotaroo0", text: "內容", time: "1小時", date: "下午 12:32 · 2025/9/1" }；from = 那天起才出現
    // X 貼文：在 js/story/ 每個月的檔案裡
    tweets: []   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
    // 介面文字可以在 text: { … } 裡改（預設值寫在 js/apps/x.js 的 T_DEFAULT）
  },

  /* ---------- 備忘錄 ----------
   * notes：第一行 = 標題；date = "2026年1月1日"、time = "下午 3:20"
   *   pinned: true = 放在「已釘選」；locked: true = 要輸入 passcode 才看得到（解開時記錄旗標 note_備忘錄id）
   *   lockedTitle：鎖住時列表上顯示的標題（不寫 = 照樣顯示第一行）
   *   from: "09-15" = 那天起才出現；if: 條件 = 條件成立才出現
   * 玩家可以直接改內容、新增、刪除（存在瀏覽器）
   */
  notes: {
    passcode: "0000",
    notes: []   // 已搬到 SORT 管理（js/sort-data.js），請在 SORT 編輯
  },

  /* ---------- 校園匿名論壇（手機引擎 js/engine/forum.js；格式說明寫在那個檔案最上面）----------
   *   在 SORT：手機模擬 → 論壇 App，點文章、留言直接改；上方的按鈕新增文章、留言、玩家的留言選項
   *   who = 這個匿名其實是誰（玩家點匿名的名字猜對 → whoClue 覺醒線索） */
  forum: {
    name: "RCARD",
    sub: "拉完子學院匿名論壇",
    posts: [
      { id: "rules", pin: true, author: "版主", title: "【版規】發文前請先看", text: "1. 匿名不代表可以亂說話，請互相尊重。\n2. 禁止人身攻擊、肉搜。\n3. 有問題請私訊版主。", comments: [] }
    ], me: "你", color: "#3b6cf6"
  },

  /* ---------- KakaoTalk ---------- */
  kakao: {
    // 「今天」= 遊戲裡的日期（game.startDate 開始，每睡一覺 +1 天）
    // 即時訊息：達成 when 的旗標後，過 delay 毫秒對方傳來（會跳通知橫幅）
    //   when 可寫一個旗標或陣列（全部達成）；unlessReplied: true = 玩家在那個聊天室回過話就不傳
    //   unless = 有這個旗標就不傳；unlessSent = 某則即時訊息已傳過就不傳
    //   if = 條件（好感度、天數…，格式見 cast 的說明），成立才會傳
    //   常用旗標：phone_unlocked（解鎖手機）、chat_聊天室id、locked_帳號
    live: [
      // 覺醒線索 m4_2（元彬②）：2/22 星期日晚上，傳了一則又收回，再傳「……沒事」
      // 客服小精靈：9/14 第一次自由使用手機的星期日，介紹每月 14 日送禮
      { id: "helper_0914_1", when: "phone_unlocked", if: { date: "09-14", phase: "night" }, room: "helper", text: "今天約朋友出門玩得開心嗎~" },
      { id: "helper_0914_2", when: "phone_unlocked", if: { date: "09-14", phase: "night" }, room: "helper", text: "對了對了，你知道每個月 14 號都是情人節嗎？" },
      { id: "helper_0914_3", when: "phone_unlocked", if: { date: "09-14", phase: "night" }, room: "helper", text: "所以呢！每個月的這一天，你都可以自己送禮物給一個人，或是讓朋友送禮物給另一個人。" },
      { id: "helper_0914_4", when: "phone_unlocked", if: { date: "09-14", phase: "night" }, room: "helper", text: "說不定⋯⋯也可能收到回禮，或是目睹有趣的場面喔😳" },
      // 客服小精靈：每個月第一個星期日晚上（解鎖手機後）傳兩句：這個月的提醒＋模糊的提示（Claude 草稿）
      { id: "helper_1005_1", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "helper", text: "十月了！" },
      { id: "helper_1005_qpr00", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "helper", text: "明天開始學生會就要忙起來囉😖", delay: 1500 },
      { id: "helper_1102_1", when: "phone_unlocked", if: { date: "11-02", phase: "night" }, room: "helper", text: "十一月，校慶月！月曆排好了嗎？" },
      { id: "helper_1207_1", when: "phone_unlocked", if: { date: "12-07", phase: "night" }, room: "helper", text: "十二月了，天氣變冷，記得多穿一點。" },
      { id: "helper_0104_1", when: "phone_unlocked", if: { date: "01-04", phase: "night" }, room: "helper", text: "新年快樂！寒假也要好好玩～" },
      { id: "helper_0201_1", when: "phone_unlocked", if: { date: "02-01", phase: "night" }, room: "helper", text: "二月了，寒假還剩一點點。" },
      { id: "helper_0301_1", when: "phone_unlocked", if: { date: "03-01", phase: "night" }, room: "helper", text: "新學期要開始了！" },
      { id: "helper_0405_1", when: "phone_unlocked", if: { date: "04-05", phase: "night" }, room: "helper", text: "四月，運動會的季節！" },
      { id: "helper_0503_1", when: "phone_unlocked", if: { date: "05-03", phase: "night" }, room: "helper", text: "五月了，期末考加油！" },
      { id: "helper_0607_1", when: "phone_unlocked", if: { date: "06-07", phase: "night" }, room: "helper", text: "六月，畢業的季節。" },
      { id: "helper_0705_1", when: "phone_unlocked", if: { date: "07-05", phase: "night" }, room: "helper", text: "暑假開始了！瘋狂玩樂吧！" },
      { id: "helper_0802_1", when: "phone_unlocked", if: { date: "08-02", phase: "night" }, room: "helper", text: "下一學期就要到來了。" },
      // 覺醒線索 m6_1（燦榮）：12/7 星期日晚上突然傳來一句話；玩家回任何話 → 觸發
      { id: "helper_0802_a5at0", when: "phone_unlocked", if: { date: "08-02", phase: "night" }, room: "helper", text: "會到來⋯⋯嗎？", delay: 1500 },
      // 成燦：9/21 星期日晚上傳吃漢堡（玩家可以點選項回覆）
      { id: "f3_0921_1", when: "phone_unlocked", if: { date: "09-21", phase: "night" }, room: "f3", text: "吃🍔ing", delay: 3000 },
      { id: "f3_0921_2", when: "phone_unlocked", if: { date: "09-21", phase: "night" }, room: "f3", image: "images/sort/story_mx91bn7n6.jpg", delay: 1500, flag: "f3_0921_2_sent" },
      // 燦榮：9/28 星期日晚上傳照片＋感謝贈與（玩家回任何話 → 「嘿嘿」，見 f6 的 replies）
      { id: "f6_0928_1", when: "phone_unlocked", if: { date: "09-28", phase: "night" }, room: "f6", image: "images/sort/story_mx90scog5.jpg", delay: 3000 },
      { id: "f6_0928_2", when: "phone_unlocked", if: { date: "09-28", phase: "night" }, room: "f6", text: "感謝贈與ㅠ_ㅜ", delay: 1500 },
      { id: "anton_1207", when: "phone_unlocked", if: { date: "12-07", phase: "night" }, room: "f6", text: "你有看過〈Another Life〉的歌詞嗎？", flag: "anton_1207" },
      { id: "g_council_1005_fcrs0", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f1", text: "明天！記得要開會哦", delay: 3000 },
      { id: "g_council_1005_i2zj0", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f1", text: "目標是確定好主題和各種行政事宜～", delay: 1500 },
      { id: "g_council_1005_i2zj0_ezmv", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f2", delay: 1500, text: "OK" },
      { id: "g_council_1005_i2zj0_ezmv_g51j", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f5", delay: 1500, text: "收~" },
      { id: "g_council_1005_5bf01", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f6", image: "images/sort/mxabwu71h17s_mxabyuj34.jpg", delay: 1500 },
      { id: "g_council_1005_kojn0", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f4", image: "images/sort/mxabwu71h17s_mxabyuj38.jpg", delay: 1500 },
      { id: "g_council_1005_kxcy0", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f4", text: "聽不懂", delay: 1500 },
      { id: "g_council_1005_ljxf0", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f3", text: "ㅠㅠ", delay: 1500 },
      { id: "g_council_1005_m62b0", when: "phone_unlocked", if: { date: "10-05", phase: "night" }, room: "g_council", from: "f1", text: "@{name} 記得喔！", delay: 1500 },
      { id: "f5_0412_08vf0", when: "phone_unlocked", if: { date: "04-12", phase: "night", aff: { m5: "love2" } }, room: "f5", image: "images/sort/story_mx9t08sl1.jpg" },
      { id: "f5_0412_08vf0_19jz", when: "phone_unlocked", if: { date: "04-12", phase: "night", aff: { m5: "love2" } }, room: "f5", delay: 1500, text: "去看了蜘蛛人" },
      { id: "f4_1012_49db0", when: "phone_unlocked", if: { date: "10-12", phase: "night" }, room: "f4", image: "images/sort/story_mx9166zf7.jpg", delay: 3000 },
      { id: "f2_1019_ifwk0", when: "phone_unlocked", if: { date: "10-19", phase: "night" }, room: "f2", image: "images/sort/mxabwu71h17s_mxabyuj31.jpg", flag: "f2_1019_ifwk0_sent" },
      { id: "f2_1019_ifwk0_izq6", when: "phone_unlocked", if: { date: "10-19", phase: "night" }, room: "f2", delay: 1500, text: "看比賽 你來嗎？" },
      { id: "f4_0519_u4b40", when: "phone_unlocked", if: { date: "05-19", phase: "night" }, room: "f4", image: "images/sort/story_mx9166zf1.jpg" }
    ],
    // 來電：達成 when 的旗標後過 delay 毫秒，room 這個好友打來（任何畫面都會跳出來；手機解鎖後才會響）
    //   ringFor = 響多久沒接就算未接（預設 30 秒）
    //   branch：依玩家有沒有在那個聊天室回過話，選開頭段落 { replied: "段落", notReplied: "段落" }；不寫 = 從 start 開始
    //   拒接或沒接 → 記錄 declineFlag，聊天室多一則未接來電
    //   if = 條件，成立才會打來；段落、選項可以寫 effects（套用效果），選項可以寫 if（條件不成立就不出現）
    // 例：{ id: "call1", when: "chat_f2", delay: 10000, room: "f2", declineFlag: "call1_declined",
    //       start: "s", nodes: { s: { lines: [{ who: "them", text: "…" }] } } }
    incoming: [],
    // 每日聊天：那天的主線劇情結束後，自動打開這個聊天室跑一段聊天；聊完才進入下一天（星期日聊完 = 自由使用手機）
    //   room = 好友 id（f1～f6）或群組 id（g_club、g_volunteer、g_council、g_karaoke）
    //   steps（從上往下）：
    //     { text: "訊息" }                 對方傳來（先顯示「輸入中」）；群組要寫 from: "f4" = 誰傳的；image: "圖片" = 傳照片
    //     { choices: [ { text: "玩家要傳的話", effects, flag, reply: ["對方的回覆", { from: "f2", text: "群組裡誰回" }] } ] }
    //                                      玩家點選項 → 按送出 → 對方照 reply 回覆，再接著往下
    //     { wait: 1000 }                   停頓；typing: 毫秒 = 這則「輸入中」顯示多久；每一步都可以加 if
    // 每晚聊天：都在 js/story/ 每個月的檔案裡
    dayChats: [
    ],
    // 相簿分享照片／影片到聊天室：照片裡有那位成員 → 他回這句；沒有 → other
    //   照片裡有誰 = 照片所在相簿的固定成員（相簿成員不固定就看照片自己設的人物）
    shareReplies: { m1: "什麼時候拍的ㅋㅋ", m2: "有一個人很帥", m3: "怎麼了嗎", m4: "你偷拍我！", m5: "好突然啊", m6: "It's me!!", other: "？" },
    noAnswerMs: 8000,              // 打給沒有劇本的好友，響多久後顯示「對方未接聽」
    friends: [
      // 客服小精靈：放提示、進度提醒（不是成員）；之後用 live（即時訊息）或 messages 放內容
      {
        id: "helper",
        name: "客服小精靈",
        noCall: true,                 // 沒有電話鍵
        status: "",
        avatar: "images/default_avatar.png",
        unread: 0,
        messages: [],
        replies: [],
        defaultReply: []
      },
      {
        id: "f1",                     // 不要重複（用於網址）
        cast: "m1",
        name: "Shotaro",   // 預設顯示的名字（玩家可以在個人檔案改成自己的備註）；大頭照用 cast 的
        status: "",
        // 打給將太郎：「想聽你的聲音」第一次選才好感 +1（之後再選不加）
        call: { start: "start", nodes: {
          start: { lines: [
            { who: "them", text: "喂～{name}？" },
            { who: "them", text: "怎麼突然打來了，我剛剛在練舞，現在正好在休息。" }
          ], choices: [
            { label: "想聽你的聲音", next: "voice", if: { notFlag: "call_m1_voice" }, effects: { aff: { m1: 1 } } },
            { label: "想聽你的聲音", next: "voice", if: { flag: "call_m1_voice" } },
            { label: "沒事，打錯了", next: "wrong" }
          ] },
          voice: { flag: "call_m1_voice", lines: [
            { who: "them", text: "欸？" },
            { who: "them", text: "好突然，但是很開心。" },
            { who: "them", text: "……" },
            { who: "them", text: "我有很多事情都想跟你分享～" },
            { who: "them", text: "但我要回去練舞了，等等我再打給你！" },
            { who: "them", text: "那我回去練習了！" },
            { who: "them", text: "{name}希望下次你也可以打給我。" }
          ] },
          wrong: { lines: [
            { who: "them", text: "咦——" },
            { who: "them", text: "那你原本是要打給誰ㅎㅎ" },
            { who: "them", text: "算了。" },
            { who: "them", text: "那你快去打給那個人吧，掰掰～" },
            { who: "them", text: "那我回去練習了！" },
            { who: "them", text: "{name}希望下次你也可以打給我。" }
          ] }
        } },
        unread: 0,
        messages: [],
        replies: [
          // 日常關鍵字（不限條件，排在特殊規則後面）
          { keywords: ["生日快樂", "Happy Birthday", "HBD", "生日粗卡", "生快"], if: { date: "11-25" }, reply: ["謝謝🥺~"] },
          { keywords: ["討厭你", "不喜歡你", "煩你", "不爽你", "hate you", "hate u", "不理你", "不想理你", "不在乎你", "不管你"], exclude: ["不討厭你"], reply: ["為什麼🥺"] },
          { keywords: ["恨你", "滾", "去死"], exclude: ["不恨你"], reply: ["……"] },
          { keywords: ["想你", "想念", "miss you", "miss u"], exclude: ["不想你", "不想念"], reply: ["我也想你🥺"] },
          { keywords: ["愛你", "love you", "love u", "I love you", "사랑해"], exclude: ["不愛你"], reply: ["🫶"] },
          { keywords: ["喜歡你", "like you", "like u", "좋아해"], exclude: ["不喜歡你"], reply: ["我也喜歡你呀ㅎㅎ"] },
          { keywords: ["親親"], reply: ["😳", "只給{name}親ㅎㅎ"] },
          { keywords: ["誇我", "需要誇", "想被誇"], reply: ["光是存在就值得感謝的你~"] },
          { keywords: ["難過", "心情不好", "心情差", "不開心", "傷心", "悲傷", "痛苦", "失落", "沮喪", "低落", "鬱悶", "委屈", "難受", "無力"], reply: ["發生什麼事了？"] },
          { keywords: ["生病", "感冒", "不舒服", "身體不適", "發燒", "喉嚨痛", "咳嗽", "鼻塞", "流鼻水", "頭暈", "身體很重", "身體好重", "下不了床"], reply: ["{name}要好好照顧身體呀 ㅠ"] },
          { keywords: ["睡不著", "失眠", "無法入睡", "睡不下去", "還沒睡", "沒睡意", "難以入眠", "insomnia", "熬夜中"], reply: ["我也是🥺一起熬夜吧ㅎㅎ"] },
          { keywords: ["怎麼辦", "怎辦", "該怎麼做", "焦慮", "著急", "緊張"], reply: ["我們一起想辦法！"] },
          { keywords: ["想看你", "約會", "來找我", "去找你", "想見", "見面", "陪我"], reply: ["什麼時候！"] },
          { keywords: ["晚安", "good night", "goodnight", "gn", "睡了", "睡覺", "好夢", "早點睡", "快點睡", "趕快睡"], reply: ["晚安🌙"] },
          { keywords: ["掰掰", "再見", "拜拜", "bye", "see you", "下次見", "先走了", "要走了", "下線了", "88", "明天見"], reply: ["再見👋"] },
          { keywords: ["加油", "努力", "撐住", "打氣", "Fighting", "화이팅", "파이팅", "你可以的"], reply: ["一起加油💪"] },
          { keywords: ["考試", "期中考", "期末考", "段考", "模擬考", "測驗", "應考", "考卷", "考題", "考完", "備考", "大考"], reply: ["{name}有準備嗎ㅎㅎ"] },
          { keywords: ["你很帥", "你好帥", "帥哥", "帥男", "帥氣", "酷哥"], reply: ["謝謝😳"] },
          { keywords: ["你很可愛", "你好可愛", "你很萌", "你好萌", "你萌", "你可愛", "kiyo", "萌物", "你太可愛", "可愛死", "萌死"], reply: ["你更可愛🥺"] },
          { keywords: ["笨蛋", "傻瓜", "傻子", "笨瓜", "好笨", "呆子", "바보", "pabo", "傻蛋", "呆瓜"], reply: ["我才不是😤"] },
          { keywords: ["累", "疲倦", "疲憊", "好辛苦", "沒力氣", "精疲力盡", "想休息", "身心俱疲", "動不了"], reply: ["辛苦了🥺"] },
          { keywords: ["無聊", "好悶", "悶死了", "沒事做", "沒事幹", "好閒", "打發時間", "能幹嘛"], reply: ["要去看電影嗎~"] },
          { keywords: ["吃飯", "吃了嗎", "吃飽", "吃早餐", "吃午餐", "吃晚餐", "吃宵夜", "吃什麼", "進食", "用餐"], reply: ["吃了零食ㅎㅎ~"] },
          { keywords: ["謝謝", "感謝", "thanks", "thank you", "thank u", "thx"], reply: ["不客氣ㅎㅎ"] },
          { keywords: ["猜猜看", "你猜", "有一件事", "秘密", "偷偷"], reply: ["是什麼呀"] },
          { keywords: ["為什麼", "why", "原因", "理由", "告訴我", "跟我說"], reply: ["因為想這麼做所以做了ㅎㅎ"] },
          { keywords: ["真的嗎", "真假", "真的假的", "really"], reply: ["真的ㅋㅋ"] },
          { keywords: ["在幹嘛", "做什麼", "忙什麼", "忙嗎", "幹什麼", "在嗎", "有空嗎"], reply: ["正在練舞ㅎㅎ"] },
          { keywords: ["哈哈", "笑死", "好笑", "ㅋㅋ"], reply: ["😝"] },
          { keywords: ["寶貝", "寶寶", "心肝"], reply: ["嘿嘿✿"] },
          { keywords: ["自拍", "照片", "看看臉", "想看你"], typing: [1500, 600, 1500], reply: [
            { image: "images/sort/story_mx91szai3.jpg" },
            { image: "images/sort/story_mx91szai5.jpg" },
            { image: "images/sort/story_mx91szai6.jpg" },
            { image: "images/sort/story_mx91szai8.jpg" },
            { image: "images/sort/story_mx91szai9.jpg" }
          ], random: true },
        ],
        defaultReply: ["ㅎㅎ☺️"]
      },
      {
        id: "f2",
        cast: "m2",
        name: "은석",
        status: "",
        unread: 0,
        messages: [],
        // 覺醒線索 m2_3（恩奭③）：5 月起，聊天時提到「雪人」→ 他的回覆就是線索
        replies: [
          { keywords: ["雪人"], if: { day: ">=243" }, typing: [1500, 600, 2000], reply: [
            "……雪人。",
            "我想起來了，{name}。",
            { text: "雪人融化了會變成河。我改變不了很多事，可是可以陪在一個人旁邊。" }
          ] },
          // 日常關鍵字（不限條件，排在特殊規則後面）
          { keywords: ["生日快樂", "Happy Birthday", "HBD", "生日粗卡", "生快"], if: { date: "03-19" }, reply: ["Thank you!"] },
          { keywords: ["討厭你", "不喜歡你", "煩你", "不爽你", "hate you", "hate u", "不理你", "不想理你", "不在乎你", "不管你"], exclude: ["不討厭你"], reply: ["那也是有可能的"] },
          { keywords: ["恨你", "滾", "去死"], exclude: ["不恨你"], reply: ["……我做錯什麼了嗎"] },
          { keywords: ["想你", "想念", "miss you", "miss u"], exclude: ["不想你", "不想念"], reply: ["miss u too~"] },
          { keywords: ["愛你", "love you", "love u", "I love you", "사랑해"], exclude: ["不愛你"], reply: ["love u too~"] },
          { keywords: ["喜歡你", "like you", "like u", "좋아해"], exclude: ["不喜歡你"], reply: ["謝謝你喜歡我"] },
          { keywords: ["親親"], reply: ["你想親哪裡？"] },
          { keywords: ["誇我", "需要誇", "想被誇"], reply: ["我們{name}總是做得很好"] },
          { keywords: ["難過", "心情不好", "心情差", "不開心", "傷心", "悲傷", "痛苦", "失落", "沮喪", "低落", "鬱悶", "委屈", "難受", "無力"], reply: ["嗯 我在"] },
          { keywords: ["生病", "感冒", "不舒服", "身體不適", "發燒", "喉嚨痛", "咳嗽", "鼻塞", "流鼻水", "頭暈", "身體很重", "身體好重", "下不了床"], reply: ["多喝水 早點休息"] },
          { keywords: ["睡不著", "失眠", "無法入睡", "睡不下去", "還沒睡", "沒睡意", "難以入眠", "insomnia", "熬夜中"], reply: ["陪你嗎？"] },
          { keywords: ["怎麼辦", "怎辦", "該怎麼做", "焦慮", "著急", "緊張"], reply: ["沒事的\n我陪你想"] },
          { keywords: ["想看你", "約會", "來找我", "去找你", "想見", "見面", "陪我"], reply: ["我現在有空"] },
          { keywords: ["晚安", "good night", "goodnight", "gn", "睡了", "睡覺", "好夢", "早點睡", "快點睡", "趕快睡"], reply: ["晚安 祝夢到我。"] },
          { keywords: ["掰掰", "再見", "拜拜", "bye", "see you", "下次見", "先走了", "要走了", "下線了", "88", "明天見"], reply: ["嗯 再見"] },
          { keywords: ["加油", "努力", "撐住", "打氣", "Fighting", "화이팅", "파이팅", "你可以的"], reply: ["嗯 你也是"] },
          { keywords: ["考試", "期中考", "期末考", "段考", "模擬考", "測驗", "應考", "考卷", "考題", "考完", "備考", "大考"], reply: ["……聽不懂你在說什麼"] },
          { keywords: ["你很帥", "你好帥", "帥哥", "帥男", "帥氣", "酷哥"], reply: ["i know~"] },
          { keywords: ["你很可愛", "你好可愛", "你很萌", "你好萌", "你萌", "你可愛", "kiyo", "萌物", "你太可愛", "可愛死", "萌死"], reply: ["你比我可愛吧"] },
          { keywords: ["笨蛋", "傻瓜", "傻子", "笨瓜", "好笨", "呆子", "바보", "pabo", "傻蛋", "呆瓜"], reply: ["你朋友"] },
          { keywords: ["累", "疲倦", "疲憊", "好辛苦", "沒力氣", "精疲力盡", "想休息", "身心俱疲", "動不了"], reply: ["別太勉強自己喔"] },
          { keywords: ["無聊", "好悶", "悶死了", "沒事做", "沒事幹", "好閒", "打發時間", "能幹嘛"], reply: ["要不要打遊戲"] },
          { keywords: ["吃飯", "吃了嗎", "吃飽", "吃早餐", "吃午餐", "吃晚餐", "吃宵夜", "吃什麼", "進食", "用餐"], reply: ["進食餃子中.."] },
          { keywords: ["謝謝", "感謝", "thanks", "thank you", "thank u", "thx"], reply: ["👍"] },
          { keywords: ["猜猜看", "你猜", "有一件事", "秘密", "偷偷"], reply: ["激起我的好奇心了呢"] },
          { keywords: ["為什麼", "why", "原因", "理由", "告訴我", "跟我說"], reply: ["命運的安排~"] },
          { keywords: ["真的嗎", "真假", "真的假的", "really"], reply: ["真的"] },
          { keywords: ["在幹嘛", "做什麼", "忙什麼", "忙嗎", "幹什麼", "在嗎", "有空嗎"], reply: ["遊戲正打得火熱"] },
          { keywords: ["哈哈", "笑死", "好笑", "ㅋㅋ"], reply: ["很有趣呢"] },
          { keywords: ["寶貝", "寶寶", "心肝"], reply: ["怎麼了寶貝"] },
          { keywords: ["自拍", "照片", "看看臉", "想看你"], typing: [1500, 600, 1500], reply: [
            { image: "images/sort/story_mx91hcgn1.jpg" },
            { image: "images/sort/story_mx91hcgn2.jpg" },
            { image: "images/sort/story_mx91hcgn3.jpg" },
            { image: "images/sort/story_mx91hcgn5.jpg" },
            { image: "images/sort/story_mx91hcgn6.jpg" }
          ], random: true },
        ],
        defaultReply: ["哦！"],
        choices: [
          { id: "live_f2_1019_ifwk0", if: { flag: "f2_1019_ifwk0_sent" }, options: [ { text: "來", reply: ["等等見"] }, { text: "不來", reply: ["真可惜呢"] } ] }
        ]
      },
      {
        id: "f3",
        cast: "m3",
        name: "성찬",
        status: "",
        unread: 0,
        messages: [],
        replies: [
          // 日常關鍵字（不限條件，排在特殊規則後面）
          { keywords: ["生日快樂", "Happy Birthday", "HBD", "生日粗卡", "生快"], if: { date: "09-13" }, reply: ["謝謝！"] },
          { keywords: ["討厭你", "不喜歡你", "煩你", "不爽你", "hate you", "hate u", "不理你", "不想理你", "不在乎你", "不管你"], exclude: ["不討厭你"], reply: ["什麼呀"] },
          { keywords: ["恨你", "滾", "去死"], exclude: ["不恨你"], reply: [] },  // 不回（沒有回應）
          { keywords: ["想你", "想念", "miss you", "miss u"], exclude: ["不想你", "不想念"], reply: ["你在哪裡 我去找你！"] },
          { keywords: ["愛你", "love you", "love u", "I love you", "사랑해"], exclude: ["不愛你"], reply: ["好突然呀 嘿嘿", "我也是"] },
          { keywords: ["喜歡你", "like you", "like u", "좋아해"], exclude: ["不喜歡你"], reply: ["我也是！"] },
          { keywords: ["親親"], reply: ["嘿嘿 好害羞喔"] },
          { keywords: ["誇我", "需要誇", "想被誇"], reply: ["你真的特別好呀\n感謝你的存在！"] },
          { keywords: ["難過", "心情不好", "心情差", "不開心", "傷心", "悲傷", "痛苦", "失落", "沮喪", "低落", "鬱悶", "委屈", "難受", "無力"], reply: ["我去找你！"] },
          { keywords: ["生病", "感冒", "不舒服", "身體不適", "發燒", "喉嚨痛", "咳嗽", "鼻塞", "流鼻水", "頭暈", "身體很重", "身體好重", "下不了床"], reply: ["我買粥給你！"] },
          { keywords: ["睡不著", "失眠", "無法入睡", "睡不下去", "還沒睡", "沒睡意", "難以入眠", "insomnia", "熬夜中"], reply: ["我也還醒著！"] },
          { keywords: ["怎麼辦", "怎辦", "該怎麼做", "焦慮", "著急", "緊張"], reply: ["別擔心 我在這呢"] },
          { keywords: ["想看你", "約會", "來找我", "去找你", "想見", "見面", "陪我"], reply: ["好！"] },
          { keywords: ["晚安", "good night", "goodnight", "gn", "睡了", "睡覺", "好夢", "早點睡", "快點睡", "趕快睡"], reply: ["晚安！明天見"] },
          { keywords: ["掰掰", "再見", "拜拜", "bye", "see you", "下次見", "先走了", "要走了", "下線了", "88", "明天見"], reply: ["明天見！"] },
          { keywords: ["加油", "努力", "撐住", "打氣", "Fighting", "화이팅", "파이팅", "你可以的"], reply: ["謝謝！你也是", "我會成為你的維他命的"] },
          { keywords: ["考試", "期中考", "期末考", "段考", "模擬考", "測驗", "應考", "考卷", "考題", "考完", "備考", "大考"], reply: ["什麼考試？"] },
          { keywords: ["你很帥", "你好帥", "帥哥", "帥男", "帥氣", "酷哥"], reply: ["我知道^^"] },
          { keywords: ["你很可愛", "你好可愛", "你很萌", "你好萌", "你萌", "你可愛", "kiyo", "萌物", "你太可愛", "可愛死", "萌死"], reply: ["嘿嘿"] },
          { keywords: ["笨蛋", "傻瓜", "傻子", "笨瓜", "好笨", "呆子", "바보", "pabo", "傻蛋", "呆瓜"], reply: ["誰呀"] },
          { keywords: ["累", "疲倦", "疲憊", "好辛苦", "沒力氣", "精疲力盡", "想休息", "身心俱疲", "動不了"], reply: ["你在哪裡！我去找你"] },
          { keywords: ["無聊", "好悶", "悶死了", "沒事做", "沒事幹", "好閒", "打發時間", "能幹嘛"], reply: ["我正好有空嘿嘿"] },
          { keywords: ["吃飯", "吃了嗎", "吃飽", "吃早餐", "吃午餐", "吃晚餐", "吃宵夜", "吃什麼", "進食", "用餐"], reply: ["還在想要吃什麼嘿嘿"] },
          { keywords: ["謝謝", "感謝", "thanks", "thank you", "thank u", "thx"], reply: ["嘿嘿 不客氣^^"] },
          { keywords: ["猜猜看", "你猜", "有一件事", "秘密", "偷偷"], reply: ["跟我有關嗎！"] },
          { keywords: ["為什麼", "why", "原因", "理由", "告訴我", "跟我說"], reply: ["就是想啊！"] },
          { keywords: ["真的嗎", "真假", "真的假的", "really"], reply: ["當然是真的！"] },
          { keywords: ["在幹嘛", "做什麼", "忙什麼", "忙嗎", "幹什麼", "在嗎", "有空嗎"], reply: ["等等要去踢足球"] },
          { keywords: ["哈哈", "笑死", "好笑", "ㅋㅋ"], reply: ["ㅋㅋㅋㅋㅋ"] },
          { keywords: ["寶貝", "寶寶", "心肝"], reply: ["嗯呢！"] },
          { keywords: ["自拍", "照片", "看看臉", "想看你"], typing: [1500, 600, 1500], reply: [
            { image: "images/sort/mxabwu71h17s_mxabyuj311.jpg" },
            { image: "images/sort/story_mx91bn7n1.jpg" },
            { image: "images/sort/story_mx91bn7n2.jpg" },
            { image: "images/sort/story_mx91bn7n5.jpg" },
            { image: "images/sort/story_mx91bn7n7.jpg" }
          ], random: true },
        ],
        choices: [
          { id: "live_f3_0921_2", if: { flag: "f3_0921_2_sent" }, options: [
            { text: "我也想吃……", reply: [ "嘿嘿 下次幫你訂", { from: "me", text: "😳❤️‍🔥" }, { from: "me", text: "漢堡我來惹" } ] },
            { text: "現在都幾點了！", reply: [ "十點呀", "我很克制的只單點了一顆漢堡！", { from: "me", text: "那還真是辛苦你了！" } ] }
          ] }
        ],
        defaultReply: ["해해^^"]
      },
      {
        id: "f4",
        cast: "m4",
        name: "원빈",
        status: "",
        unread: 0,
        messages: [],
        replies: [
          { keywords: ["生日快樂", "Happy Birthday", "HBD", "生日粗卡", "生快"], if: { date: "03-02" }, reply: ["謝謝~"] },
          { keywords: ["討厭你", "不喜歡你", "煩你", "不爽你", "hate you", "hate u", "不理你", "不想理你", "不在乎你", "不管你"], exclude: ["不討厭你"], reply: ["別開這種玩笑", "別討厭我"] },
          { keywords: ["恨你", "滾", "去死"], exclude: ["不恨你"], reply: ["……希望你能跟我說原因"] },
          { keywords: ["想你", "想念", "miss you", "miss u"], exclude: ["不想你", "不想念"], reply: ["明天就會見面啦"] },
          { keywords: ["愛你", "love you", "love u", "I love you", "사랑해"], exclude: ["不愛你"], reply: ["嗯 知道了", "我也愛你"] },
          { keywords: ["喜歡你", "like you", "like u", "좋아해"], exclude: ["不喜歡你"], reply: ["…突然？"] },
          { keywords: ["抱抱"], reply: ["……", "過來"] },
          { keywords: ["誇我", "需要誇", "想被誇"], reply: ["沒人能質疑你的好\n你應該為自己感到驕傲"] },
          { keywords: ["難過", "心情不好", "心情差", "不開心", "傷心", "悲傷", "痛苦", "失落", "沮喪", "低落", "鬱悶", "委屈", "難受", "無力"], reply: ["怎麼了 要陪你嗎"] },
          { keywords: ["生病", "感冒", "不舒服", "身體不適", "發燒", "喉嚨痛", "咳嗽", "鼻塞", "流鼻水", "頭暈", "身體很重", "身體好重", "下不了床"], reply: ["我陪你去看醫生"] },
          { keywords: ["睡不著", "失眠", "無法入睡", "睡不下去", "還沒睡", "沒睡意", "難以入眠", "insomnia", "熬夜中"], reply: ["閉上眼睛就睡得著"] },
          { keywords: ["怎麼辦", "怎辦", "該怎麼做", "焦慮", "著急", "緊張"], reply: ["慢慢來"] },
          { keywords: ["想看你", "約會", "來找我", "去找你", "想見", "見面", "陪我"], reply: ["你在哪"] },
          { keywords: ["晚安", "good night", "goodnight", "gn", "睡了", "睡覺", "好夢", "早點睡", "快點睡", "趕快睡"], reply: ["晚安"] },
          { keywords: ["掰掰", "再見", "拜拜", "bye", "see you", "下次見", "先走了", "要走了", "下線了", "88", "明天見"], reply: ["明天記得來"] },
          { keywords: ["加油", "努力", "撐住", "打氣", "Fighting", "화이팅", "파이팅", "你可以的"], reply: ["🙏"] },
          { keywords: ["考試", "期中考", "期末考", "段考", "模擬考", "測驗", "應考", "考卷", "考題", "考完", "備考", "大考"], reply: ["我打算放飛了嘿嘿"] },
          { keywords: ["你很帥", "你好帥", "帥哥", "帥男", "帥氣", "酷哥"], reply: ["嗯"] },
          { keywords: ["你很可愛", "你好可愛", "你很萌", "你好萌", "你萌", "你可愛", "kiyo", "萌物", "你太可愛", "可愛死", "萌死"], reply: ["什麼可愛"] },
          { keywords: ["笨蛋", "傻瓜", "傻子", "笨瓜", "好笨", "呆子", "바보", "pabo", "傻蛋", "呆瓜"], reply: ["你是笨蛋"] },
          { keywords: ["累", "疲倦", "疲憊", "好辛苦", "沒力氣", "精疲力盡", "想休息", "身心俱疲", "動不了"], reply: ["早點休息"] },
          { keywords: ["無聊", "好悶", "悶死了", "沒事做", "沒事幹", "好閒", "打發時間", "能幹嘛"], reply: ["你幫我寫作業"] },
          { keywords: ["吃飯", "吃了嗎", "吃飽", "吃早餐", "吃午餐", "吃晚餐", "吃宵夜", "吃什麼", "進食", "用餐"], reply: ["吃了 你吃了嗎"] },
          { keywords: ["謝謝", "感謝", "thanks", "thank you", "thank u", "thx"], reply: ["嗯"] },
          { keywords: ["猜猜看", "你猜", "有一件事", "秘密", "偷偷"], reply: ["趕快告訴我"] },
          { keywords: ["為什麼", "why", "原因", "理由", "告訴我", "跟我說"], reply: ["不行嗎"] },
          { keywords: ["真的嗎", "真假", "真的假的", "really"], reply: ["嗯 真的！"] },
          { keywords: ["在幹嘛", "做什麼", "忙什麼", "忙嗎", "幹什麼", "在嗎", "有空嗎"], reply: ["練吉他"] },
          { keywords: ["哈哈", "笑死", "好笑", "ㅋㅋ"], reply: ["什麼呀"] },
          { keywords: ["寶貝", "寶寶", "心肝"], reply: ["什麼啊"] },
          { keywords: ["自拍", "照片", "看看臉", "想看你"], typing: [1500, 600, 1500], reply: [
            { image: "images/sort/mxabwu71h17s_mxabyuj36.jpg" },
            { image: "images/sort/story_mx9166zf4.jpg" },
            { image: "images/sort/story_mx9166zf5.jpg" },
            { image: "images/sort/story_mx9166zf6.jpg" },
            { image: "images/sort/story_mx9166zf8.jpg" }
          ], random: true },
          { keywords: [], if: { date: "10-12", notFlag: "kw_f4_mxcv7m0m" }, typing: [1500, 600, 1500], reply: [ { text: "我傳錯了⋯⋯", flag: "kw_f4_mxcv7m0m" } ] }
        ],
        defaultReply: ["知道了"]
      },
      {
        id: "f5",
        cast: "m5",
        name: "소희",
        status: "",
        unread: 0,
        messages: [],
        replies: [
          { keywords: ["臉", "自拍", "想你", "看你", "看看"], if: { aff: { m5: "love2" }, date: "04-12", notFlag: "kw_f5_mx9tpt28" }, typing: [1500, 600, 1500], reply: [ { image: "images/sort/story_mx9tpszz1.jpg", flag: "kw_f5_mx9tpt28" } ] },
          // 日常關鍵字（不限條件，排在特殊規則後面）
          { keywords: ["生日快樂", "Happy Birthday", "HBD", "生日粗卡", "生快"], if: { date: "11-21" }, reply: ["因為你所以很快樂~"] },
          { keywords: ["討厭你", "不喜歡你", "煩你", "不爽你", "hate you", "hate u", "不理你", "不想理你", "不在乎你", "不管你"], exclude: ["不討厭你"], reply: ["騙人"] },
          { keywords: ["恨你", "滾", "去死"], exclude: ["不恨你"], reply: ["怎麼突然", "要見面談談嗎"] },
          { keywords: ["想你", "想念", "miss you", "miss u"], exclude: ["不想你", "不想念"], reply: ["我知道你一直在想我~"] },
          { keywords: ["愛你", "love you", "love u", "I love you", "사랑해"], exclude: ["不愛你"], reply: ["我更愛你"] },
          { keywords: ["喜歡你", "like you", "like u", "좋아해"], exclude: ["不喜歡你"], reply: ["說點我不知道的"] },
          { keywords: ["抱抱"], reply: ["好突然啊", "明天做好準備吧！"] },
          { keywords: ["誇我", "需要誇", "想被誇"], reply: ["{name}什麼都特別好~"] },
          { keywords: ["難過", "心情不好", "心情差", "不開心", "傷心", "悲傷", "痛苦", "失落", "沮喪", "低落", "鬱悶", "委屈", "難受", "無力"], reply: ["還好嗎", "{name}值得一切幸福喔"] },
          { keywords: ["生病", "感冒", "不舒服", "身體不適", "發燒", "喉嚨痛", "咳嗽", "鼻塞", "流鼻水", "頭暈", "身體很重", "身體好重", "下不了床"], reply: ["要我照顧你嗎"] },
          { keywords: ["睡不著", "失眠", "無法入睡", "睡不下去", "還沒睡", "沒睡意", "難以入眠", "insomnia", "熬夜中"], reply: ["那就想我吧"] },
          { keywords: ["怎麼辦", "怎辦", "該怎麼做", "焦慮", "著急", "緊張"], reply: ["我在\n一起想吧"] },
          { keywords: ["想看你", "約會", "來找我", "去找你", "想見", "見面", "陪我"], reply: ["你想去哪"] },
          { keywords: ["晚安", "good night", "goodnight", "gn", "睡了", "睡覺", "好夢", "早點睡", "快點睡", "趕快睡"], reply: ["good nigth"] },
          { keywords: ["掰掰", "再見", "拜拜", "bye", "see you", "下次見", "先走了", "要走了", "下線了", "88", "明天見"], reply: ["這麼快就要走了？"] },
          { keywords: ["加油", "努力", "撐住", "打氣", "Fighting", "화이팅", "파이팅", "你可以的"], reply: ["你也是~"] },
          { keywords: ["考試", "期中考", "期末考", "段考", "模擬考", "測驗", "應考", "考卷", "考題", "考完", "備考", "大考"], reply: ["別說了.."] },
          { keywords: ["你很帥", "你好帥", "帥哥", "帥男", "帥氣", "酷哥"], reply: ["嗯哼 謝謝~"] },
          { keywords: ["你很可愛", "你好可愛", "你很萌", "你好萌", "你萌", "你可愛", "kiyo", "萌物", "你太可愛", "可愛死", "萌死"], reply: ["知道~"] },
          { keywords: ["笨蛋", "傻瓜", "傻子", "笨瓜", "好笨", "呆子", "바보", "pabo", "傻蛋", "呆瓜"], reply: ["只對你笨~"] },
          { keywords: ["累", "疲倦", "疲憊", "好辛苦", "沒力氣", "精疲力盡", "想休息", "身心俱疲", "動不了"], reply: ["很累的話就想我吧"] },
          { keywords: ["無聊", "好悶", "悶死了", "沒事做", "沒事幹", "好閒", "打發時間", "能幹嘛"], reply: ["去睡一覺嗎"] },
          { keywords: ["吃飯", "吃了嗎", "吃飽", "吃早餐", "吃午餐", "吃晚餐", "吃宵夜", "吃什麼", "進食", "用餐"], reply: ["剛剛吃了泡麵"] },
          { keywords: ["謝謝", "感謝", "thanks", "thank you", "thank u", "thx"], reply: ["不客氣~"] },
          { keywords: ["猜猜看", "你猜", "有一件事", "秘密", "偷偷"], reply: ["很會吊人胃口呢"] },
          { keywords: ["為什麼", "why", "原因", "理由", "告訴我", "跟我說"], reply: ["你猜"] },
          { keywords: ["真的嗎", "真假", "真的假的", "really"], reply: ["不相信我嗎"] },
          { keywords: ["在幹嘛", "做什麼", "忙什麼", "忙嗎", "幹什麼", "在嗎", "有空嗎"], reply: ["當然在等你訊息.."] },
          { keywords: ["哈哈", "笑死", "好笑", "ㅋㅋ"], reply: ["這麼好笑？"] },
          { keywords: ["寶貝", "寶寶", "心肝"], reply: ["在撒嬌嗎~"] },
          { keywords: ["自拍", "照片", "看看臉", "想看你"], typing: [1500, 600, 1500], reply: [
            { image: "images/sort/story_mx911sbb3.jpg" },
            { image: "images/sort/story_mx911sbb4.jpg" },
            { image: "images/sort/story_mx911sbb7.jpg" },
            { image: "images/sort/story_mx911sbb8.jpg" },
            { image: "images/sort/story_mx911sbb10.jpg" }
          ], random: true },
        ],
        defaultReply: ["嗯嗯"]
      },
      {
        id: "f6",
        cast: "m6",
        name: "Anton",
        status: "",
        unread: 0,
        messages: [],
        replies: [
          { keywords: ["自拍", "照片", "看看臉", "想看你"], typing: [1500, 600, 1500], reply: [
            { image: "images/sort/mxabwu71h17s_mxabyuj35.jpg" },
            { image: "images/sort/story_mx90scog3.jpg" },
            { image: "images/sort/story_mx90scog4.jpg" },
            { image: "images/sort/story_mx90yztk1.jpg" },
            { image: "images/sort/story_mx90yztk3.jpg" }
          ], random: true },
          { keywords: [], if: { date: "09-28", notFlag: "kw_f6_mx9udhfk" }, typing: [1500, 600, 1500], reply: [ { text: "嘿嘿", flag: "kw_f6_mx9udhfk" } ] },
          { keywords: ["生日快樂", "Happy Birthday", "HBD", "生日粗卡", "生快"], if: { date: "03-21" }, reply: ["tks~"] },
          { keywords: ["討厭你", "不喜歡你", "煩你", "不爽你", "hate you", "hate u", "不理你", "不想理你", "不在乎你", "不管你"], exclude: ["不討厭你"], reply: ["不相信！"] },
          { keywords: ["恨你", "滾", "去死"], exclude: ["不恨你"], reply: ["🥺"] },
          { keywords: ["想你", "想念", "miss you", "miss u"], exclude: ["不想你", "不想念"], reply: ["想我就來找我呀~"] },
          { keywords: ["愛你", "love you", "love u", "I love you", "사랑해"], exclude: ["不愛你"], reply: ["me too😎"] },
          { keywords: ["喜歡你", "like you", "like u", "좋아해"], exclude: ["不喜歡你"], reply: ["我也喜歡{name}"] },
          { keywords: ["抱抱"], reply: ["🤗"] },
          { keywords: ["誇我", "需要誇", "想被誇"], reply: ["雖然我覺得你的好不需要由我告訴你\n但你真的特別棒！"] },
          { keywords: ["難過", "心情不好", "心情差", "不開心", "傷心", "悲傷", "痛苦", "失落", "沮喪", "低落", "鬱悶", "委屈", "難受", "無力"], reply: ["{name}不要難過🥺"] },
          { keywords: ["生病", "感冒", "不舒服", "身體不適", "發燒", "喉嚨痛", "咳嗽", "鼻塞", "流鼻水", "頭暈", "身體很重", "身體好重", "下不了床"], reply: ["早日康復🥺"] },
          { keywords: ["睡不著", "失眠", "無法入睡", "睡不下去", "還沒睡", "沒睡意", "難以入眠", "insomnia", "熬夜中"], reply: ["一起熬夜吧~"] },
          { keywords: ["怎麼辦", "怎辦", "該怎麼做", "焦慮", "著急", "緊張"], reply: ["u can do it"] },
          { keywords: ["想看你", "約會", "來找我", "去找你", "想見", "見面", "陪我"], reply: ["明天見！"] },
          { keywords: ["晚安", "good night", "goodnight", "gn", "睡了", "睡覺", "好夢", "早點睡", "快點睡", "趕快睡"], reply: ["gn~~"] },
          { keywords: ["掰掰", "再見", "拜拜", "bye", "see you", "下次見", "先走了", "要走了", "下線了", "88", "明天見"], reply: ["bye~"] },
          { keywords: ["加油", "努力", "撐住", "打氣", "Fighting", "화이팅", "파이팅", "你可以的"], reply: ["fighting!!"] },
          { keywords: ["考試", "期中考", "期末考", "段考", "模擬考", "測驗", "應考", "考卷", "考題", "考完", "備考", "大考"], reply: ["不要提考試🙉"] },
          { keywords: ["你很帥", "你好帥", "帥哥", "帥男", "帥氣", "酷哥"], reply: ["當然啦😎"] },
          { keywords: ["你很可愛", "你好可愛", "你很萌", "你好萌", "你萌", "你可愛", "kiyo", "萌物", "你太可愛", "可愛死", "萌死"], reply: ["你也很可愛呀"] },
          { keywords: ["笨蛋", "傻瓜", "傻子", "笨瓜", "好笨", "呆子", "바보", "pabo", "傻蛋", "呆瓜"], reply: ["Not me"] },
          { keywords: ["累", "疲倦", "疲憊", "好辛苦", "沒力氣", "精疲力盡", "想休息", "身心俱疲", "動不了"], reply: ["{name}很努力生活呢"] },
          { keywords: ["無聊", "好悶", "悶死了", "沒事做", "沒事幹", "好閒", "打發時間", "能幹嘛"], reply: ["我等等有空！"] },
          { keywords: ["吃飯", "吃了嗎", "吃飽", "吃早餐", "吃午餐", "吃晚餐", "吃宵夜", "吃什麼", "進食", "用餐"], reply: ["喝了三杯珍奶算嗎......"] },
          { keywords: ["謝謝", "感謝", "thanks", "thank you", "thank u", "thx"], reply: ["^~^"] },
          { keywords: ["猜猜看", "你猜", "有一件事", "秘密", "偷偷"], reply: ["我需要提示🥺"] },
          { keywords: ["為什麼", "why", "原因", "理由", "告訴我", "跟我說"], reply: ["why not~"] },
          { keywords: ["真的嗎", "真假", "真的假的", "really"], reply: ["yes"] },
          { keywords: ["在幹嘛", "做什麼", "忙什麼", "忙嗎", "幹什麼", "在嗎", "有空嗎"], reply: ["{name}現在很無聊嗎？"] },
          { keywords: ["哈哈", "笑死", "好笑", "ㅋㅋ"], reply: ["hehehe"] },
          { keywords: ["寶貝", "寶寶", "心肝"], reply: ["yes baby girl"] }
        ],
        defaultReply: ["什麼呀"]
      }
    ],
    // 群組：activity 寫日程 id = 自動放進那個日程會出現的成員（cast 的 activities）；name = 群組名稱（不寫 = 日程名稱）
    //   也可以不寫 activity，改寫 members（好友 id）；訊息的 from 寫好友 id（或 "me"）；name 留空 = 自動用成員名字
    // replies 的 reply 可以寫 { from: "f3", text: "..." } 指定誰回
    groups: [
      { id: "g_club", name: "放槍的伏地挺身100下", activity: "club", unread: 0, messages: [], replies: [], defaultReply: [] },   // 社團活動
      { id: "g_volunteer", name: "小石頭社分部", activity: "volunteer", unread: 0, messages: [], replies: [], defaultReply: [] },   // 志工活動
      { id: "g_council", name: "重生之我要篡位當會長", activity: "council", unread: 0, messages: [], replies: [], defaultReply: [] },   // 學生會
      { id: "g_karaoke", name: "KKKK歌！", activity: "karaoke", unread: 0, messages: [], replies: [], defaultReply: [] }   // KTV
    ],
    // 介面文字
    text: {
      olderHiddenText: "無法顯示更早的訊息",   // 成員聊天室、群組最上面的提示
      chatsTitle: "聊天",
      inputPlaceholder: "輸入訊息",
      choicePlaceholder: "選擇要回覆的內容",   // 有選項可以選時，輸入框裡的提示字
      ampm: ["上午", "下午"],
      photoLabel: "照片",
      videoLabel: "影片",
      recalledText: "已收回訊息",
      expiredText: "照片已過期",
      expiredVideoText: "影片已過期",
      voiceCall: "語音通話",
      cancelledCall: "已取消",
      missedCall: "未接",
      yesterday: "昨天",
      now: "現在",
      linkNotice: "傳送了一條連結",
      meTag: "我"
    }
  }
};

/* ---- js/story/*.js 用這個把內容併進 SITE_DATA ----
 * RIIIZE_ADD({ story: [...], scenes: {...}, dayChats: [...], tweets: [...], specials: [...] }) */
function RIIIZE_ADD(part) {
  var D = window.SITE_DATA;
  if (part.scenes) Object.keys(part.scenes).forEach(function (k) { D.scenes[k] = part.scenes[k]; });
  if (part.story) D.story = D.story.concat(part.story);
  if (part.dayChats) D.kakao.dayChats = D.kakao.dayChats.concat(part.dayChats);
  if (part.tweets) D.x.tweets = D.x.tweets.concat(part.tweets);
  if (part.specials) D.plan.specials = (D.plan.specials || []).concat(part.specials);   // 日程特殊劇情（目前沒有）
}
// js/story/ 裡的檔案（index.html 照這個順序載入）
var RIIIZE_STORY_FILES = ["2025-09","2025-10","2025-11","2025-12","2026-01","2026-02","2026-03","2026-04","2026-05","2026-06","2026-07","2026-08","schedule","weekend","gift","side-extra","friend-ending","bond","cp","cp-ending","clues","awake","ending","common"];
