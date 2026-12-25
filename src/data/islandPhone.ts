// What is on 「島民機」, the residents' phone on 「LAI 群島」 (src/IslandPhone.tsx):
// a feed the animals post to, a collection of 諧音梗 (puns on how words sound)
// and a small test of which resident you are. Leonard asked for Taiwan's
// Threads humour woven into his own stories, and for at least fifty puns
// (2026-12-25). Puns only work in the language they are made in, so the phone
// is on the Traditional Chinese pages alone and nothing here goes through t().
//
// Jokes are jokes; whatever a post says about Leonard is in its `fact`, and
// every fact is in docs/content-sources.md. No invented likes or views.

import type { PlayId } from "./islandPlay";
import type { IslandId } from "./islands";

export type Resident =
  | "guide"
  | "bear"
  | "leopard"
  | "cat"
  | "bunny"
  | "robot"
  | "turtle"
  | "magpie"
  | "host";

export const residents: Record<
  Resident,
  { name: string; handle: string; play: PlayId }
> = {
  guide: { name: "小獅子導遊", handle: "lai_guide", play: "guide" },
  bear: { name: "黑熊店長", handle: "v_neck_bear", play: "bear" },
  leopard: { name: "石虎 DJ", handle: "not_an_orange_cat", play: "leopard" },
  cat: { name: "橘白貓", handle: "liquid_cat", play: "cat" },
  bunny: { name: "小白兔", handle: "pei_bunny", play: "bunny" },
  robot: { name: "醫療 AI 機器人", handle: "beep_beep_doc", play: "robot" },
  turtle: { name: "海龜快遞", handle: "slow_is_fast", play: "turtle" },
  magpie: { name: "台灣藍鵲", handle: "blue_but_happy", play: "magpie" },
  host: { name: "迎賓小獅子", handle: "straw_hat_lion", play: "host" },
};

export type Post = {
  by: Resident;
  text: string;
  replies: readonly (readonly [Resident, string])[];
  // 「我要驗牌」: what is true about it
  fact: string;
  go: { island: IslandId; look: number; name: string };
};

export const posts: readonly Post[] = [
  {
    by: "bear",
    text: "剛剛有客人說：「拿鐵，去冰，去奶，去咖啡。」\n我給他一個杯子。\n他說謝謝，很好喝。",
    replies: [
      ["leopard", "這杯叫 null"],
      ["cat", "NullPointerException 特調，回購第三次"],
      ["bear", "請去高麗菜那桌坐"],
    ],
    fact: "Java 咖啡館是真的：Java、Spring Boot、RESTful API 是島主的後端本行。",
    go: { island: "l", look: 1, name: "Java 咖啡館" },
  },
  {
    by: "cat",
    text: "他說「這行寫完就睡」。\n\n我已經換了三個睡姿。",
    replies: [
      ["bunny", "第幾次了"],
      ["cat", "第 87 次"],
      ["guide", "這次是真的（再一行就好）"],
    ],
    fact: "書桌前那隻就是島主獅子：在同一張桌子寫程式，也寫歌。",
    go: { island: "i", look: 0, name: "獅子工作桌" },
  },
  {
    by: "robot",
    text: "今天醫生問我會不會累。\n我說我是 AI，不會累。\n醫生說好羨慕。\n\n……破防了。",
    replies: [
      ["bear", "醫生的咖啡，算我的"],
      ["magpie", "嗚嗚，這則留給醫生看"],
      ["robot", "嗶嗶，提醒大家：早點睡"],
    ],
    fact: "島主為台大癌醫乳房外科團隊提供 AI 應用的專業技術指導，團隊獲「AI 賦能健康進行式」銅獎。",
    go: { island: "a", look: 2, name: "醫療 AI" },
  },
  {
    by: "leopard",
    text: "第一百次澄清：\n我不是橘貓。\n我不是花貓。\n我是石虎。\n\n以上，發給隔壁那隻真的橘貓。",
    replies: [
      ["cat", "蛤？我睡著了"],
      ["leopard", "尊嘟假嘟"],
      ["bunny", "很有觸（不要用爪子觸）"],
    ],
    fact: "唱片行放的是 LeonardLai 的歌，封面一點就能聽。石虎是台灣的保育類動物，看到請慢慢開。",
    go: { island: "i", look: 1, name: "唱片行" },
  },
  {
    by: "guide",
    text: "工程師日常，從夯到拉：\n\n夯：備份\n頂級：寫測試\n人上人：準時下班\nNPC：「在我電腦上可以跑」\n拉完了：週五下午部署",
    replies: [
      ["turtle", "週五部署，週一還在路上"],
      ["leopard", "備份夯爆，沒有異議"],
      ["bear", "準時下班是傳說，先不要"],
    ],
    fact: "這座地基是資料庫。底下還有 Full Stack 疊疊樂，看你能疊到第幾層。",
    go: { island: "l", look: 0, name: "資料庫地基" },
  },
  {
    by: "turtle",
    text: "你是否在雪山救過一隻狐狸？\n\n沒有。\n我在沙灘被一個工程師扶正過。\n所以我現在幫他送貨。",
    replies: [
      ["magpie", "這個報恩是終身約嗎"],
      ["turtle", "慢慢還，比較久"],
      ["guide", "老祖宗保佑我的快遞"],
    ],
    fact: "海龜背上馱的是「一起創造」的作品，送往留給你的那座島。扶正海龜是劇情效果。",
    go: { island: "you", look: 0, name: "你的故事" },
  },
  {
    by: "bunny",
    text: "朋友問我島主是 i 人還是 e 人。\n\n我說他是 A 人加 I 人。\n\nAI 人。",
    replies: [
      ["robot", "嗶，同類"],
      ["leopard", "這則我先走了"],
      ["bunny", "他說 AI 放大能力，故事留下溫度，我覺得很可以"],
    ],
    fact: "「AI 放大能力，故事留下溫度」是島主自己的標語。LAI 三個字母，中間那顆星就是 AI 的核心。",
    go: { island: "a", look: 0, name: "AI 核心之星" },
  },
  {
    by: "magpie",
    text: "送信途中看到一朵雲，旁邊貼一張紙：\n「本雲已開機，請記得關。」\n\n我看不懂。\n雲端塔的人看完臉都白了。",
    replies: [
      ["bear", "帳單寄來那天，大家都很安靜"],
      ["cat", "什麼雲那麼貴，鑲金的嗎"],
      ["guide", "關機是一種美德"],
    ],
    fact: "島主有 AWS Certified Solutions Architect – Associate，2024.04 取得，有效至 2027.04，Credly 可以驗。",
    go: { island: "l", look: 2, name: "AWS 雲端塔" },
  },
  {
    by: "robot",
    text: "考試前的 LLM：我什麼都會。\n考試中的 LLM：這題我記得。\n考試後的 LLM：根據我的理解……\n\n質疑考官，理解考官，成為考官。",
    replies: [
      ["leopard", "講得很有自信，答案是錯的，給過"],
      ["guide", "所以才要送測啊"],
      ["robot", "給自己 87 級分"],
    ],
    fact: "島主參與 AIEC 的 LLM 模型送測：準備與協調、調校與測試、分析與檢視。不公開成績。",
    go: { island: "a", look: 3, name: "AIEC 送測站" },
  },
  {
    by: "cat",
    text: "家人三大謊言：\n\n「我快到了。」\n「冰箱還有菜。」\n「這個月沒亂花。」",
    replies: [
      ["bear", "第三句，請拿出證據"],
      ["bunny", "財務健檢做下去，大家都沉默了"],
      ["cat", "罐罐不算亂花"],
    ],
    fact: "好理家在是家庭財務健檢的產品，島主參與開發與營運；專案獲 2025 IT Matters「AI Selected 社會影響力獎」。",
    go: { island: "a", look: 1, name: "好理家在" },
  },
  {
    by: "host",
    text: "【租屋】\n海景第一排，獨棟，附招牌，附一支很大的鉛筆。\n租金：一個故事。\n押金：先不要。\n寵物友善（我就是寵物）。",
    replies: [
      ["magpie", "看屋請搭我，單程，會被風吹"],
      ["turtle", "搬家可以找我，三年內到"],
      ["host", "留友看，認真的"],
    ],
    fact: "這座島真的是空的，留給你。頁面最下面可以找到島主，把你的故事告訴他。",
    go: { island: "you", look: 0, name: "你的故事" },
  },
  {
    by: "guide",
    text: "小時候的夢想：當導演。\n長大以後：當島主。\n\n唸起來一樣，四捨五入算圓夢。",
    replies: [
      ["leopard", "賴島主跟賴導，差一座島"],
      ["cat", "我是男主角嗎"],
      ["guide", "你是液體特效"],
    ],
    fact: "島主小時候真的想當導演，所以 LAI 標誌也會喊 ACTION!",
    go: { island: "i", look: 4, name: "導演椅" },
  },
  {
    by: "magpie",
    text: "整條公路都沒有測速照相。\n因為這條路，慢慢走才對。",
    replies: [
      ["turtle", "終於有人懂我"],
      ["bunny", "聽到寫給小孩的那首，我耳朵都垂下來了"],
      ["magpie", "一次載一首歌，不超載"],
    ],
    fact: "「最後一哩路」是島主一輩子要完成的夢想：把身邊的人、事、物，都做成歌。",
    go: { island: "i", look: 3, name: "最後一哩路" },
  },
  {
    by: "bunny",
    text: "我去工具小舖問：「有沒有一鍵變厲害的工具？」\n\n老闆說有。\n然後給我一本說明書。",
    replies: [
      ["bear", "收藏了等於學會了"],
      ["leopard", "收藏夾是我的第二個大腦，也是沒在用的那個"],
      ["bunny", "說明書很好啃"],
    ],
    fact: "工具小舖收的是島主用過的好工具：做影片、玩簡報、探索程式碼與地圖。",
    go: { island: "i", look: 2, name: "工具小舖" },
  },
  {
    by: "leopard",
    text: "有人把 Full Stack 疊到第九層。\n然後說：「我再 ven 一次。」\n\n倒了。\n再 ven 一次。\n倒了。",
    replies: [
      ["cat", "我只是路過，尾巴有點長"],
      ["robot", "嗶嗶，偵測到貓"],
      ["guide", "倒了就重來，工程師的基本功"],
    ],
    fact: "首頁上真的有「Full Stack 疊疊樂」可以玩，從資料庫一路疊到一起創造。",
    go: { island: "l", look: 3, name: "Full Stack 疊疊樂" },
  },
  {
    by: "bear",
    text: "胸口這個 V，常常被問是不是名牌。\n\n是。\n台灣限定，天生的，不接受代購。",
    replies: [
      ["magpie", "這個 V 有點東西"],
      ["cat", "我也有白肚肚，為什麼沒人問"],
      ["bear", "因為你躺著"],
    ],
    fact: "台灣黑熊胸前有 V 字白毛，是台灣特有亞種。島上每一隻，都是照台灣的動物捏的。",
    go: { island: "l", look: 1, name: "Java 咖啡館" },
  },
];

export type Pun = { q: string; a: string; real: string };
export const punShelves: readonly { name: string; puns: readonly Pun[] }[] = [
  {
    name: "獅子家族",
    puns: [
      { q: "獅子上班遲到，會怎麼道歉？", a: "獅誤，獅誤。", real: "失誤" },
      { q: "獅子去學校教書，大家叫牠什麼？", a: "老獅。", real: "老師" },
      {
        q: "戴耳機、背包包、走在海邊的獅子，叫什麼？",
        a: "潮獅。",
        real: "潮濕",
      },
      { q: "獅子半夜還在改 code，是得了什麼病？", a: "獅眠。", real: "失眠" },
      {
        q: "一邊寫程式、一邊寫歌的獅子，是什麼職業？",
        a: "獅人。",
        real: "詩人",
      },
      { q: "獅子簽合約之前，要先問誰？", a: "律獅。", real: "律師" },
      {
        q: "獅子的耳機找不到了，要去哪一區找？",
        a: "獅物招領。",
        real: "失物招領",
      },
      { q: "點名的時候，獅子沒出現，叫什麼？", a: "獅蹤。", real: "失蹤" },
      {
        q: "島主姓賴。早餐店阿姨遠遠看到他，會喊什麼？",
        a: "賴了賴了！帥哥今天吃什麼？",
        real: "來了來了",
      },
      {
        q: "為什麼傳 LINE 給島主，一定找得到人？",
        a: "因為他本人就姓賴。",
        real: "LINE",
      },
      {
        q: "肚子上寫著「沛」的小白兔，為什麼大家都聽牠的？",
        a: "因為很沛服牠。",
        real: "佩服",
      },
    ],
  },
  {
    name: "島上鄰居",
    puns: [
      {
        q: "黑熊在路上遇到另一隻黑熊，會怎麼叫牠？",
        a: "熊弟！",
        real: "兄弟",
      },
      {
        q: "黑熊店長做事，為什麼都沒有預告？",
        a: "因為牠都是「熊熊」想到。",
        real: "台語：突然",
      },
      { q: "貓咪看到訊息，多久會回？", a: "喵回。", real: "秒回" },
      {
        q: "貓為什麼突然生氣？",
        a: "沒有為什麼，莫名其喵。",
        real: "莫名其妙",
      },
      { q: "貓去擺攤算命，招牌寫什麼？", a: "神機喵算。", real: "神機妙算" },
      {
        q: "石虎檢查 code，為什麼從來不出錯？",
        a: "因為牠不馬虎。",
        real: "馬、虎都不是",
      },
      {
        q: "小白兔為什麼一開口就停不下來？",
        a: "因為滿肚子兔槽。",
        real: "吐槽",
      },
      { q: "小白兔坐船坐太久，會怎樣？", a: "會兔。", real: "吐" },
      { q: "海龜排隊排到一半走散了，要喊什麼？", a: "龜隊！", real: "歸隊" },
      { q: "海龜島上最重要的東西是什麼？", a: "龜矩。", real: "規矩" },
      {
        q: "海龜打到最後一關，忘記存檔，會怎樣？",
        a: "一切龜零。",
        real: "歸零",
      },
      { q: "藍鵲送信之前，一定會做哪件事？", a: "鵲認地址。", real: "確認" },
      {
        q: "藍鵲講話，為什麼大家都點頭？",
        a: "因為的鵲是這樣。",
        real: "的確",
      },
      {
        q: "海豚家裡，為什麼衛生紙特別多？",
        a: "因為牠愛豚貨。",
        real: "囤貨",
      },
      {
        q: "抽獎抽到大獎的，為什麼都是海鷗？",
        a: "因為牠是鷗皇。",
        real: "歐皇",
      },
      { q: "蝴蝶在群島上最愛玩哪個遊戲？", a: "蝶蝶樂。", real: "疊疊樂" },
      { q: "小老鼠要怎麼告白？", a: "「我鼠於你。」", real: "屬於" },
    ],
  },
  {
    name: "工程師",
    puns: [
      {
        q: "寫 Java 的人，為什麼都要戴眼鏡？",
        a: "因為他們看不到 C#。",
        real: "see sharp",
      },
      { q: "工程師最怕養到哪一種鳥？", a: "八哥。", real: "bug" },
      { q: "工程師結婚，為什麼可以那麼快？", a: "因為有快取。", real: "快娶" },
      { q: "工程師的褲子不見了，要去哪裡查？", a: "資料褲。", real: "資料庫" },
      {
        q: "一句 SQL 走進咖啡館，看到兩張桌子，會問什麼？",
        a: "「我可以 JOIN 你們嗎？」",
        real: "資料表 JOIN",
      },
      {
        q: "寫程式的人放假，為什麼都往海邊跑？",
        a: "因為那裡有碼頭。",
        real: "寫碼的頭",
      },
      { q: "工程師打牌，為什麼都很有把握？", a: "因為他部署。", real: "不輸" },
      {
        q: "工程師去算命，最怕聽到什麼？",
        a: "「你命中有很多變數。」",
        real: "變數",
      },
      { q: "海龜學會寫程式之後，最愛用哪一招？", a: "遞龜。", real: "遞迴" },
      {
        q: "瀏覽器吃那麼多 Cookie，為什麼不會胖？",
        a: "因為都過期了。",
        real: "Cookie 會過期",
      },
      { q: "鍵盤離職那天，會跟大家說什麼？", a: "「再鍵。」", real: "再見" },
      {
        q: "為什麼傳訊息給椅子，都沒有下文？",
        a: "因為它椅讀不回。",
        real: "已讀不回",
      },
    ],
  },
  {
    name: "AI 與雲端",
    puns: [
      {
        q: "機器人寫情書，第一句會寫什麼？",
        a: "「我 AI 上你了。」",
        real: "愛上",
      },
      {
        q: "AI 去滷味攤，為什麼只點鴨頭？",
        a: "因為它靠「頭啃」過活。",
        real: "Token",
      },
      {
        q: "AI 模型的身材，為什麼那麼好？",
        a: "因為每天都在訓練。",
        real: "訓練",
      },
      {
        q: "雲端架構師去抽獎，為什麼常常中？",
        a: "因為雲氣很好。",
        real: "運氣",
      },
      { q: "雲端帳單越來越大張，叫什麼？", a: "漲單。", real: "帳單" },
      {
        q: "機器人看完醫生，為什麼就放心了？",
        a: "因為醫定會好。",
        real: "一定",
      },
      {
        q: "AI 核心之星，為什麼每天都笑咪咪？",
        a: "因為星情很好。",
        real: "心情",
      },
    ],
  },
  {
    name: "店裡店外",
    puns: [
      {
        q: "咖啡館的鐵門，為什麼不見了？",
        a: "因為有客人說要「拿鐵」。",
        real: "拿鐵",
      },
      { q: "兩顆咖啡豆吵架，叫什麼？", a: "豆嘴。", real: "鬥嘴" },
      { q: "工具箱裡，誰最有禮貌？", a: "鉗子，它很鉗虛。", real: "謙虛" },
      { q: "工具箱裡，誰最像主管？", a: "釘子，它整天在釘進度。", real: "盯" },
      {
        q: "唱片行開在這裡，生意為什麼那麼好？",
        a: "因為東西都很唱銷。",
        real: "暢銷",
      },
      { q: "哪一個音，整天都在放空？", a: "Fa，它在 Fa 呆。", real: "發呆" },
      {
        q: "哪兩個音，最值得信任？",
        a: "So 跟 Do，So 到 Do 到。",
        real: "說到做到",
      },
      { q: "哪一個音，吃壞東西了？", a: "La，它 La 肚子。", real: "拉肚子" },
      { q: "樂團裡，誰最會安慰人？", a: "鼓手，他會給你鼓勵。", real: "鼓勵" },
      {
        q: "寫歌寫到一直打噴嚏，是什麼症狀？",
        a: "靈感冒。",
        real: "靈感／感冒",
      },
      {
        q: "片場的底片，為什麼沒人相信它？",
        a: "因為它會片人。",
        real: "騙人",
      },
      {
        q: "家裡的帳都理清楚了，要說哪一句？",
        a: "「好理家在！」",
        real: "台語：好佳在",
      },
      { q: "全家人裡，誰遇到事情最冷靜？", a: "冰箱。", real: "真的很冷" },
      {
        q: "走在最後一哩路上的人，為什麼都很客氣？",
        a: "因為哩多人不怪。",
        real: "禮多人不怪",
      },
    ],
  },
  {
    name: "海邊散步",
    puns: [
      {
        q: "海為什麼是藍色的？",
        a: "因為魚在裡面一直說「blue blue blue」。",
        real: "吐泡泡",
      },
      { q: "沙灘看到有人跌倒，會說什麼？", a: "笑沙。", real: "笑啥／笑死" },
      { q: "海星，今天過得好嗎？", a: "「海星。」", real: "還行" },
      { q: "礁石為什麼睡不好？", a: "因為很礁慮。", real: "焦慮" },
      { q: "貝殼考試前一晚，在做什麼？", a: "貝書。", real: "背書" },
      { q: "海浪到了下班時間，會說什麼？", a: "「浪我回家。」", real: "讓" },
      { q: "螃蟹收到禮物，會說什麼？", a: "「蟹蟹。」", real: "謝謝" },
      {
        q: "鯨魚第一次看到煙火，會說什麼？",
        a: "「太鯨人了！」",
        real: "驚人",
      },
      { q: "椰子樹的阿公，要怎麼稱呼？", a: "椰椰。", real: "爺爺" },
      {
        q: "兩座島談不攏，要找誰出面？",
        a: "找橋，它最會橋事情。",
        real: "喬",
      },
      { q: "群島跨年，大家一起做什麼？", a: "島數。", real: "倒數" },
      { q: "鯊魚吃了綠豆，會變成什麼？", a: "綠豆鯊。", real: "綠豆沙" },
    ],
  },
  {
    name: "草地露營",
    puns: [
      {
        q: "營火晚會的比賽，為什麼主辦都不會輸？",
        a: "因為他們營了。",
        real: "贏",
      },
      { q: "帳篷為什麼越住越貴？", a: "因為一直帳價。", real: "漲價" },
      {
        q: "野餐墊為什麼都不講話？",
        a: "因為它「墊墊」。",
        real: "台語：安靜",
      },
      { q: "路燈想叫月亮慢一點，會說什麼？", a: "「燈我一下。」", real: "等" },
      { q: "籬笆為什麼一直看求職網站？", a: "因為它想籬職。", real: "離職" },
      { q: "草地寫的報告，為什麼被退件？", a: "因為太草率。", real: "草率" },
      { q: "蘋果樹最喜歡哪一天？", a: "蘋安夜。", real: "平安夜" },
      { q: "橘子下棋，為什麼很厲害？", a: "因為它看得懂橘勢。", real: "局勢" },
      { q: "鬱金香為什麼不想出門？", a: "因為它很鬱悶。", real: "鬱悶" },
      { q: "派對上，香菇為什麼站在角落？", a: "因為它很菇單。", real: "孤單" },
      {
        q: "櫻花遲到，為什麼理由特別多？",
        a: "因為它每句都是「櫻為」。",
        real: "因為",
      },
      { q: "松樹為什麼從來不緊張？", a: "因為它很放松。", real: "放鬆" },
    ],
  },
];
export const puns = punShelves.flatMap(({ puns: list }) => list);
// The title a collection earns: from this many on.
export const punTitles: readonly (readonly [number, string])[] = [
  [0, "路過的旅人"],
  [1, "剛被冷到的人"],
  [10, "諧音梗實習生"],
  [25, "諧音梗工程師"],
  [40, "諧音梗架構師"],
  [60, "諧音梗島民代表"],
  [puns.length, "諧音梗島主"],
];

// Which resident are you: three either-or questions, eight answers.
export const questions: readonly {
  q: string;
  options: readonly [string, string];
}[] = [
  {
    q: "朋友約你週末上島，你第一個反應是？",
    options: ["揪更多人，還要排行程（e 人）", "好，但我可以先回家嗎（i 人）"],
  },
  {
    q: "上島之後，你會先做什麼？",
    options: ["打開清單，一站一站來", "先不要，看心情走"],
  },
  {
    q: "朋友的程式壞了，你會說？",
    options: ["log 給我看", "辛苦了，先吃飯"],
  },
];
export type Match = {
  by: Resident;
  title: string;
  text: string;
  go: Post["go"];
};
// In the order of the answers, read as a binary number (first option: 0).
export const matches: readonly Match[] = [
  {
    by: "guide",
    title: "小獅子導遊",
    text: "行程排到分鐘，背包裡還有備用的背包。朋友出門不用帶腦，帶你就好。",
    go: { island: "i", look: 0, name: "獅子工作桌" },
  },
  {
    by: "bear",
    title: "黑熊店長",
    text: "你記得每個人的咖啡怎麼喝。看起來很壯，其實心很軟，店裡永遠多一張椅子。",
    go: { island: "l", look: 1, name: "Java 咖啡館" },
  },
  {
    by: "leopard",
    title: "石虎 DJ",
    text: "說走就走，走到哪裡都有節拍。只有一件事很堅持：不要叫錯你的名字。",
    go: { island: "i", look: 1, name: "唱片行" },
  },
  {
    by: "magpie",
    title: "台灣藍鵲",
    text: "群組裡消息最快的那一個。朋友有事，你一定到，而且是用飛的。",
    go: { island: "l", look: 2, name: "AWS 雲端塔" },
  },
  {
    by: "robot",
    title: "醫療 AI 機器人",
    text: "話不多，但每一句都有根據。會默默提醒大家喝水，自己忘記充電。",
    go: { island: "a", look: 2, name: "醫療 AI" },
  },
  {
    by: "turtle",
    title: "海龜快遞",
    text: "不搶快，但答應的事一定送到。朋友不知道該找誰的時候，都會找你。",
    go: { island: "you", look: 0, name: "你的故事" },
  },
  {
    by: "cat",
    title: "橘白貓",
    text: "表面在睡，其實都有在聽。看一眼就知道哪裡有問題，然後繼續睡。",
    go: { island: "l", look: 0, name: "資料庫地基" },
  },
  {
    by: "bunny",
    title: "小白兔",
    text: "安安靜靜，耳朵很大：很會聽故事。熟了之後，會突然開心到跳起來。",
    go: { island: "i", look: 3, name: "最後一哩路" },
  },
];
