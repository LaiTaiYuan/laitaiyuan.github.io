// What the LAI islands say back when you play with them (src/Islands.tsx and
// src/islandWorld.ts): a click on a landmark or an animal, an animal picked
// up, and the easter eggs hidden around the islands (Leonard asked for more
// to play with, jokes and eggs, 2026-10-24). The lion tells them in its
// bubble, in the same voice as src/data/lionQuips.ts: Taiwanese everyday
// life and engineering humour. They never claim a result, number or
// experience that docs/content-sources.md does not list; the animal facts are
// common knowledge (the leopard cat is protected, the blue magpie and the
// black bear are Taiwan's own, a rabbit thumps its feet when upset). Use
// emoji every system already draws.

import { t } from "../i18n";

export type PlayId =
  | "l0"
  | "l1"
  | "l2"
  | "l3"
  | "a0"
  | "a1"
  | "a2"
  | "a3"
  | "i0"
  | "i1"
  | "i2"
  | "i3"
  | "i4"
  | "you0"
  | "guide"
  | "cat"
  | "bunny"
  | "bear"
  | "leopard"
  | "robot"
  | "host"
  | "cub"
  | "turtle"
  | "magpie"
  | "dolphin"
  | "cloud"
  | "balloon"
  | "view"
  | "konami";

// poke: clicked or tapped; lift: picked up; land: put down on an island;
// wet: dropped in the sea; mad: poked once too often. Without lines of its
// own, an act uses the poke lines. walk: the lion sent somewhere, once.
export type PlayAct = "poke" | "lift" | "land" | "wet" | "mad" | "walk";

type Lines = readonly string[];

export const playLines: Record<
  PlayId,
  { name: string; poke: Lines } & Partial<Record<PlayAct, Lines>>
> = {
  l0: {
    name: t("資料庫地基"),
    poke: [
      t("SELECT * FROM 故事 WHERE 結局 = '圓滿';"),
      t("地基打得穩，半夜才睡得著 😴"),
      t("DROP TABLE？不行不行，先備份 🙏"),
      t("沒加索引的查詢，跟塞車一樣久 🚗"),
    ],
  },
  l1: {
    name: t("Java 咖啡館"),
    poke: [
      t("Java 要先煮咖啡，才會開始 compile ☕"),
      t("店長特調：拿鐵配一個 NullPointerException"),
      t("半糖少冰？這裡是咖啡館，不是手搖店啦"),
      t("咖啡因 is all you need ☕"),
    ],
  },
  l2: {
    name: t("AWS 雲端塔"),
    poke: [
      t("下雨了！雲端在跑 batch job 🌧️"),
      t("雲端就是別人的電腦，但很穩 ☁️"),
      t("帳單寄來之前，雲都很美"),
      t("燈塔也要多開幾個 AZ，比較安心"),
    ],
  },
  l3: {
    name: t("Full Stack 疊疊樂"),
    poke: [
      t("別戳！這是 production 環境 😱"),
      t("再疊一層，就是 Full Full Stack 了"),
      t("下面有疊疊樂遊戲，去挑戰最高紀錄 👇"),
    ],
  },
  a0: {
    name: t("AI 核心之星"),
    poke: [
      t("Prompt 寫得好，AI 下班早"),
      t("Temperature 調高一點，星星轉得比較有創意 ✨"),
      t("Token 用完了，明天再聊"),
      t("AI 放大能力，還是要有人把關"),
    ],
  },
  a1: {
    name: t("好理家在"),
    poke: [
      t("家，是最溫暖的 localhost 🏠"),
      t("冰箱有剩菜，記得回家吃飯 🍱"),
      t("這間房子的 uptime，100%"),
    ],
  },
  a2: {
    name: t("醫療 AI"),
    poke: [
      t("嗶嗶！今日提醒：多喝水、早點睡 💧"),
      t("AI 幫忙分擔，醫生還是醫生"),
      t("掛號請排隊，機器人也一樣 🤖"),
    ],
  },
  a3: {
    name: t("AIEC 送測站"),
    poke: [
      t("測試通過 ✅……在我的電腦上"),
      t("送測前很有信心，送測後很有經驗"),
      t("三盞燈全綠，今天準時下班 🟢"),
    ],
  },
  i0: {
    name: t("獅子工作桌"),
    poke: [
      t("噓，我在寫歌，靈感快來了 🎧"),
      t("被戳到靈感了！💡"),
      t("這行寫完就休息……第 87 次"),
      t("桌面很亂？這叫有系統的亂"),
    ],
  },
  i1: {
    name: t("唱片行"),
    poke: [
      t("石虎 DJ 刷碟中，wikka wikka 🎵"),
      t("這首聽完，換你點歌"),
      t("黑膠的沙沙聲，是溫度"),
    ],
  },
  i2: {
    name: t("工具小舖"),
    poke: [
      t("工具買了，就等於學會了吧？🔧"),
      t("這把扳手，專修 bug"),
      t("好用的工具，都擺在這裡了"),
    ],
  },
  i3: {
    name: t("最後一哩路"),
    poke: [
      t("一首歌一個人，慢慢寫，不趕路 🎵"),
      t("MILE 0：每段路都從零開始"),
      t("下一首寫給誰？說不定是你"),
    ],
  },
  // 賴導's film set: the jokes of a small film crew.
  i4: {
    name: t("導演椅"),
    poke: [
      t("Action！……卡！獅子你又看鏡頭了 🎬"),
      t("演員都是動物，片酬是罐罐跟紅蘿蔔 🥕"),
      t("預算只夠拍一座島，其他靠特效 ✨"),
      t("收工！劇組便當在哪？🍱"),
    ],
  },
  you0: {
    name: t("你的故事"),
    poke: [
      t("你的故事，我很想聽 👂"),
      t("寫下第一行，這座島就不空白了"),
      t("最下面有聯絡方式，等你來聊 👇"),
    ],
  },
  // Leonard's lion out exploring: it goes where the visitor points.
  guide: {
    name: t("小獅子導遊"),
    poke: [
      t("嗨！想去哪裡，點一下地面，我走過去 🦁"),
      t("耳機裡在放歌，走路都有節拍 🎧"),
      t("背包裡有筆電、水壺，還有三包餅乾 🎒"),
      t("逛累了嗎？長椅跟帳篷都可以休息 ⛺"),
    ],
    walk: [t("收到，出發！點哪裡我就走到哪裡 🐾")],
    lift: [t("哇，視野真好！上面的空氣不錯 🦁")],
    land: [t("到站！謝謝你的直達車 🐾")],
    wet: [t("噗嚕嚕……獅子是貓科，但我會游泳 💦")],
  },
  cat: {
    name: t("橘白貓"),
    poke: [
      t("喵～（翻譯：再摸一下）"),
      t("呼嚕呼嚕……充電中 🔋"),
      t("鍵盤是我的，窩也是我的"),
      t("貓咪慢慢眨眼，是在說喜歡你 😊"),
    ],
    lift: [
      t("放我下來！我是液體，不是玩具 😾"),
      t("抱起來就越拉越長，貓就是這樣"),
    ],
    land: [t("四腳著地，滿分 10 分 🐾"), t("落地完美，回窩繼續睡")],
    wet: [t("喵嗚！最討厭水了 💦"), t("濕答答的，要吹乾才能睡")],
    mad: [t("哈！摸夠了啦 😾"), t("尾巴甩成這樣，是在生氣喔")],
  },
  bunny: {
    name: t("小白兔"),
    poke: [
      t("鼻子動個不停，是在聞你有沒有帶點心 🥕"),
      t("兩隻耳朵各轉各的，雷達全開 📡"),
      t("開心就跳一下，比 hotfix 上線還開心 🐰"),
      t("紅蘿蔔是點心，牧草才是正餐喔 🌾"),
      t("兔子的門牙會一直長，所以要一直啃"),
    ],
    lift: [t("抱兔子要托住屁股，不能抓耳朵喔 🐰"), t("腳懸空會緊張，抱穩一點")],
    land: [t("安全降落！兔子的後腳很有力 🐾"), t("先聞聞看，這裡是哪裡 👃")],
    wet: [t("兔子不愛泡水，快拿毛巾！🧻"), t("濕答答的兔子，要趕快擦乾")],
    mad: [t("咚咚！跺腳抗議中 😤"), t("轉過身去，用屁股對著你了")],
  },
  bear: {
    name: t("黑熊店長"),
    poke: [
      t("胸前的 V，是 Victory 的 V ✌️"),
      t("店長特調：熊熊醒來拿鐵 ☕"),
      t("台灣黑熊，台灣特有亞種 🐻"),
    ],
    lift: [t("放我下來，咖啡要灑出來了啦 ☕")],
  },
  leopard: {
    name: t("石虎"),
    poke: [
      t("我是石虎，不是橘貓喔 🐾"),
      t("耳朵後面的白斑，是石虎的記號"),
      t("跟著節拍點頭，停不下來 🎵"),
    ],
    lift: [t("我是保育類，要輕輕放喔 🐾")],
  },
  robot: {
    name: t("醫療 AI 機器人"),
    poke: [t("嗶嗶，您好！今天心情如何？🤖"), t("揮手是我唯一的才藝")],
    lift: [t("警告：機器人離地，請放回原位 🤖")],
  },
  host: {
    name: t("迎賓小獅子"),
    poke: [t("嗨！歡迎來到你的島 👋"), t("我在等你的故事喔")],
    lift: [t("抱抱！島主大人好")],
  },
  cub: {
    name: t("小獅子"),
    poke: [t("我在搬 code，別擋路 🦁"), t("這包 code 很重，要走 API 橋")],
    lift: [t("放我下來，code 還沒送到！")],
  },
  turtle: {
    name: t("海龜"),
    poke: [t("慢慢來，比較快 🐢"), t("作品打包好了，正在送貨")],
    lift: [t("被抱起來，四隻腳還在划水")],
    land: [t("我是海龜，不是陸龜啦 🐢")],
  },
  magpie: {
    name: t("台灣藍鵲"),
    poke: [t("嘎嘎！故事送到，請簽收 📬"), t("藍鵲是台灣特有種，很會護巢喔")],
    lift: [t("放開我，還有故事要送！")],
  },
  dolphin: {
    name: t("台灣白海豚"),
    poke: [t("台灣白海豚，其實是粉紅色的喔"), t("跳起來那一下，要眼明手快")],
  },
  cloud: {
    name: t("雲"),
    poke: [t("雲端也會下雨，記得帶傘 ☂️"), t("這朵雲沒在運算，只是想哭一下")],
  },
  balloon: {
    name: t("氣球禮物"),
    poke: [
      t("叮咚，天上掉下來的禮物，免運費 🎁"),
      t("打開一看：是一份還沒寫完的規格書 📄"),
      t("氣球破了，禮物是你的，手感也是你的 🎈"),
    ],
  },
  view: {
    name: t("群島"),
    poke: [t("轉回正面，才讀得到 LAI 喔")],
  },
  konami: {
    name: t("工程師祕技"),
    poke: [t("祕技再按一次，大家再嗨一次 🎉")],
  },
};

export type EggId =
  | "cat-pet"
  | "cat-liquid"
  | "cat-water"
  | "cat-night"
  | "bunny-binky"
  | "bunny-thump"
  | "bunny-friends"
  | "bunny-dusk"
  | "star-dizzy"
  | "tower-fall"
  | "director-take"
  | "cloud-rain"
  | "balloon"
  | "turtle-land"
  | "cub-air"
  | "dolphin"
  | "back-view"
  | "konami";

// The easter eggs: the counter in the corner of the stage shows how many
// this browser has found, and gives a hint for the next one.
export const islandEggs: readonly {
  id: EggId;
  name: string;
  // Said by the lion the first time the egg is found.
  line: string;
  hint: string;
}[] = [
  {
    id: "cat-pet",
    name: t("摸摸橘白貓"),
    line: t("橘白貓對你慢慢眨眼，這是貓咪說喜歡你的方式 😊"),
    hint: t("獅子桌邊的貓窩，有人在等你摸摸"),
  },
  {
    id: "cat-liquid",
    name: t("貓是液體"),
    line: t("抱起來越拉越長，貓果然是液體 🐱"),
    hint: t("把貓咪抱起來，看看會變多長"),
  },
  {
    id: "cat-water",
    name: t("落水貓"),
    line: t("喵嗚！貓咪最討厭水了，抖一抖就回窩 💦"),
    hint: t("貓咪最怕的東西，海裡就有"),
  },
  {
    id: "cat-night",
    name: t("夜貓子"),
    line: t("夜貓子出沒！眼睛亮得跟車燈一樣 🌙"),
    hint: t("天黑之後去摸摸貓，牠的眼睛會發光"),
  },
  {
    id: "bunny-binky",
    name: t("開心跳 binky"),
    line: t("小白兔開心到跳起來扭一下，這叫 binky ✨"),
    hint: t("摸摸桌前肚子上寫著「沛」的小白兔"),
  },
  {
    id: "bunny-thump",
    name: t("兔子跺腳"),
    line: t("咚咚！兔子用後腳跺地，是在說「我不高興了」😤"),
    hint: t("小白兔被摸太多次，會怎麼抗議？"),
  },
  {
    id: "bunny-friends",
    name: t("貓兔好朋友"),
    line: t("小白兔跑去找貓咪，兩個都冒出愛心了 💕"),
    hint: t("把小白兔抱到貓咪旁邊放下"),
  },
  {
    id: "bunny-dusk",
    name: t("晨昏兔"),
    line: t("兔子在清晨跟黃昏最有精神，連跳三下！🌅"),
    hint: t("天剛亮或快天黑的時候，找小白兔玩"),
  },
  {
    id: "star-dizzy",
    name: t("AI 轉暈了"),
    line: t("AI 轉暈了，開始一本正經地胡說八道 💫"),
    hint: t("AI 核心之星連戳五下，會發生什麼事？"),
  },
  {
    id: "tower-fall",
    name: t("疊疊樂倒了"),
    line: t("倒了……沒關係，重新疊就好 🧱"),
    hint: t("疊疊樂最怕被連續戳"),
  },
  {
    id: "director-take",
    name: t("賴導開拍"),
    line: t("小時候的導演夢，今天在賴島開拍：Action！……卡！這顆 OK 🎬"),
    hint: t("導演椅旁的場記板，連拍三下就開拍"),
  },
  {
    id: "cloud-rain",
    name: t("雲端下雨"),
    line: t("雲端下雨了，先 git push 再收衣服 ☂️"),
    hint: t("飛在天空的時候多按幾次「戳一下」，會戳到一朵雲"),
  },
  {
    id: "balloon",
    name: t("天上的禮物"),
    line: t("打中了！上線前的好消息，都是這樣從天而降的 🎁"),
    hint: t("抬頭看看，偶爾有禮物綁著氣球飄過去"),
  },
  {
    id: "turtle-land",
    name: t("海龜上岸"),
    line: t("我是海龜，不是陸龜啦！四隻腳只會划水 🐢"),
    hint: t("把海龜抱到島上試試看"),
  },
  {
    id: "cub-air",
    name: t("空中散步"),
    line: t("被抱起來腳還在走，責任感很重的小獅子 🦁"),
    hint: t("搬 code 的小獅子，抱起來腳還會走嗎？"),
  },
  {
    id: "dolphin",
    name: t("抓到白海豚"),
    line: t("抓到了！再翻一圈給你看 🐬"),
    hint: t("外海跳起來的粉紅色身影，點得到嗎？"),
  },
  {
    id: "back-view",
    name: t("從背面看"),
    line: t("從背面看，LAI 變成 IAL 了 🤔"),
    hint: t("按箭頭把群島轉到背面，名字還是 LAI 嗎？"),
  },
  {
    id: "konami",
    name: t("工程師祕技"),
    line: t("↑↑↓↓←→←→BA！全島開趴 🎉"),
    hint: t("工程師都知道的那組祕技：↑↑↓↓←→←→……"),
  },
];

export const allEggsLine = t(
  "{0} 個彩蛋全找到了！群島大師就是你 👑",
  islandEggs.length,
);
