import type { Landmark } from "../city/plan";
import { pageBase, t } from "../i18n";
import { profile } from "./profile";
import { works } from "./works";

// LAI CITY (/city/): what each mission of the open world is called, what the
// lion says, and which part of Leonard's story it tells. The game around it is
// made up; everything under `deed` is what the rest of the site already says
// (sources in docs/content-sources.md), most of it in the very same sentences.
// How each one is played is in src/city/missions.ts, in the same order.
export type MissionId =
  | "studio"
  | "campus"
  | "stack"
  | "cloud"
  | "office"
  | "homes"
  | "hospital"
  | "exam"
  | "plaza"
  | "wheel"
  | "expo"
  | "tools"
  | "stage"
  | "mile";

export type Mission = {
  id: MissionId;
  place: Landmark | "mile";
  hour: number; // how late it is in the city (src/city/sky.ts)
  title: string;
  goal: string;
  calm?: string; // the same without a clock, for whoever has switched it off
  hello: string; // what the lion says when it starts
  deed: {
    title: string;
    text: string;
    tags?: string[];
    note?: string;
    links: { text: string; href: string; out?: boolean }[];
  };
};

const work = (id: (typeof works)[number]["id"]) => {
  const { name, kind, headline, text, tags, note, url, host } = works.find(
    (item) => item.id === id,
  )!;
  return {
    title: `${name} · ${kind}`,
    text: `${headline}${/[。.!?]$/.test(headline) ? " " : ""}${text}`,
    tags,
    note,
    links: [{ text: host, href: url, out: true }],
  };
};
const { links } = profile;

export const missions: Mission[] = [
  {
    id: "studio",
    place: "studio",
    hour: 0,
    title: t("歡迎來到 LAI CITY"),
    goal: t("走到藍色敞篷車旁邊，上車"),
    hello: t(
      "嗨，我是 Leonard。這座城市的每個路口，都是我做過的一件事。上車，我帶你逛！",
    ),
    deed: {
      title: t("聽故事、寫故事，一起創造故事。"),
      text: t(
        "我是賴泰元 Leonard，在 eGroupAI 陪企業把 AI 用進日常流程；也寫程式、寫歌，把聽見的需要，變成能一起完成的作品。",
      ),
      tags: [t("軟體工程"), t("AI 實作"), t("音樂創作")],
      links: [{ text: t("交換名片"), href: `${pageBase}card/` }],
    },
  },
  {
    id: "campus",
    place: "campus",
    hour: 0.1,
    title: t("輔大的第一堂課"),
    goal: t("撿起校園裡的 5 本書"),
    hello: t("這裡是輔大，我是資管系第 32 屆。糟糕，課本掉了一地！"),
    deed: {
      title: t("輔仁大學資訊管理學系 · 第 32 屆系友"),
      text: t(
        "我以 Java 後端開發為基礎，投入雲端架構與 AI 應用，也以 LeonardLai 的名字發表音樂。聽懂需要之後，用程式把想法做出來，用文字與旋律留下感受，和不同的人一起創造接下來的故事。",
      ),
      links: [{ text: t("閱讀系友報導"), href: links.university, out: true }],
    },
  },
  {
    id: "stack",
    place: "stack",
    hour: 0.25,
    title: t("蓋一棟 Full Stack"),
    goal: t("對準了再放手，疊好 4 層樓"),
    hello: t("後端就像蓋房子，地基歪了，樓上全都歪。這台吊車交給你！"),
    deed: {
      title: t("從後端到雲端"),
      text: t(
        "Java、Spring Boot、RESTful API 與資料庫設計，建立產品背後的系統基礎。",
      ),
      tags: [t("資料庫"), "Java", "Spring Boot", "REST API"],
      links: [{ text: "GitHub", href: links.github, out: true }],
    },
  },
  {
    id: "cloud",
    place: "cloud",
    hour: 0.4,
    title: t("飛越雲端"),
    goal: t("從塔頂起飛，穿過空中的光環"),
    hello: t("雲端架構要看得夠高才看得懂。抓緊滑翔翼，我們從塔頂跳下去！"),
    deed: {
      title: t("取得 AWS 雲端架構認證"),
      text: t("通過 AWS Certified Solutions Architect – Associate 認證。"),
      note: t("雲端架構、安全性、韌性與可擴充性。"),
      links: [{ text: t("在 Credly 驗證證照"), href: links.credly, out: true }],
    },
  },
  {
    id: "office",
    place: "office",
    hour: 0.5,
    title: t("機密文件不出大樓"),
    goal: t("避開巡邏機，收好 6 份文件"),
    hello: t("企業的資料，一張都不能飛出去。別被那些巡邏機看到。"),
    deed: work("egroupai"),
  },
  {
    id: "homes",
    place: "homes",
    hour: 0.6,
    title: t("挨家挨戶找下一步"),
    goal: t("時間到之前，拜訪 4 戶人家"),
    calm: t("拜訪 4 戶人家"),
    hello: t("錢的煩惱，不該一個人扛。走，我們去按門鈴！"),
    deed: work("familyfinhealth"),
  },
  {
    id: "hospital",
    place: "hospital",
    hour: 0.7,
    title: t("慢慢開，車上有機器人"),
    goal: t("把機器人平穩載到醫院，別撞到東西"),
    hello: t("車上這位很怕晃。今天不比快，比誰開得穩。"),
    deed: {
      title: t("讓 AI 走進有溫度的醫療現場"),
      text: t(
        "協助台大癌醫乳房外科團隊探索 AI 智慧機器人應用，提供專業技術指導。團隊榮獲台灣專科護理師學會「AI 賦能健康進行式」銅獎。",
      ),
      links: [{ text: t("閱讀醫院報導"), href: links.hospital, out: true }],
    },
  },
  {
    id: "exam",
    place: "exam",
    hour: 0.8,
    title: t("AI 也要考在地題"),
    goal: t("聽題目，選 O 或 X，答對 3 題"),
    hello: t("AI 說得很有自信，不代表它說對了。今天換你當考官！"),
    deed: {
      title: t("AIEC 大型語言模型送測經驗"),
      text: t(
        "參與 AIEC（AI 產品與系統評測中心）LLM 模型送測，工作涵蓋送測準備與流程協調、模型調校與測試、結果分析、報告整理與檢視。",
      ),
      tags: [t("準備與協調"), t("調校與測試"), t("分析與檢視")],
      links: [{ text: t("了解 AIEC 評測"), href: links.aiec, out: true }],
    },
  },
  {
    id: "plaza",
    place: "plaza",
    hour: 0.9,
    title: t("把名片遞出去"),
    goal: t("時間到之前，跟 5 個人交換名片"),
    calm: t("跟 5 個人交換名片"),
    hello: t("認識一個人，常常只差一張名片。看到人就走過去吧！"),
    deed: work("lynkyou"),
  },
  {
    id: "wheel",
    place: "wheel",
    hour: 1,
    title: t("海邊的三張照片"),
    goal: t("拿起相機，拍下 3 張夕陽"),
    hello: t("這個夕陽不拍下來，回家一定後悔。拍三張，我幫你剪成 MV。"),
    deed: work("gooldays"),
  },
  {
    id: "expo",
    place: "expo",
    hour: 1.3,
    title: t("活動開場前十分鐘"),
    goal: t("帶 5 位來賓走到報到台"),
    hello: t("活動快開始了，來賓卻都還在迷路。快去把他們接過來！"),
    deed: work("micepass"),
  },
  {
    id: "tools",
    place: "tools",
    hour: 1.4,
    title: t("逛逛工具街"),
    goal: t("跟 4 間店的店員打招呼"),
    hello: t("燈籠亮了！好用的工具，我都放在這條街上。"),
    deed: {
      title: t("好工具，一起玩！"),
      text: t("做影片、玩簡報、探索程式碼與地圖，用過的好工具都放在這裡。"),
      tags: [t("影片與動畫"), t("程式與 AI"), t("簡報與表達"), t("地圖與資料")],
      links: [{ text: t("前往工具小舖"), href: `${pageBase}tools/` }],
    },
  },
  {
    id: "stage",
    place: "stage",
    hour: 2,
    title: t("今晚唱自己的歌"),
    goal: t("音符到線上時，按下它的按鈕"),
    hello: t("寫了這麼多程式，晚上換我寫歌。幫我打拍子，好嗎？"),
    deed: {
      title: t("以 LeonardLai 發表音樂"),
      text: t("以 LeonardLai 發表音樂，從旋律到節奏，記錄生活裡想說的故事。"),
      links: [
        { text: t("Spotify 聆聽"), href: links.spotify, out: true },
        { text: t("賴泰元的 YouTube 頻道"), href: links.youtube, out: true },
      ],
    },
  },
  {
    id: "mile",
    place: "mile",
    hour: 3,
    title: t("最後一哩路"),
    goal: t("沿著海上公路，把音符帶到燈塔"),
    hello: t("天快亮了。最後這一段路，我想載著大家的歌一起開。"),
    deed: {
      title: t("把身邊遇到的人、事、物，都寫成歌。"),
      text: t("我希望我做出來的故事與回憶，能成為經典，持續詠唱。"),
      links: [{ text: t("走這一哩路 "), href: `${pageBase}last-mile/` }],
    },
  },
];

// For the exam: things anyone from Taiwan would know, and one about AI itself
export const questions: { text: string; right: boolean; why: string }[] = [
  {
    text: t("台灣藍鵲，是只有台灣才有的鳥。"),
    right: true,
    why: t("牠是台灣特有種，野外只有台灣看得到。"),
  },
  {
    text: t("AI 講得很有自信，就一定是對的。"),
    right: false,
    why: t("有自信跟有查證，是兩回事。"),
  },
  {
    text: t("石虎，就是長得比較大隻的橘貓。"),
    right: false,
    why: t("石虎是野生動物，不能抱回家養。"),
  },
  {
    text: t("珍珠奶茶的珍珠，是從海裡撈上來的。"),
    right: false,
    why: t("那是木薯粉做的，海裡撈不到。"),
  },
];

// What he says when nothing special is going on, now and then
export const cheers = [t("漂亮！"), t("太神啦！"), t("就是這樣！")];

// What there is to find in the city besides the story: things everybody in
// Taiwan knows, most of them with a lion in it. `ask` is what the big button
// says there; without one, coming close is enough. Where they are is in
// src/city, in the module of the place they belong to
const at = {
  temple: t("廟口"),
  old: t("老街"),
  market: t("夜市"),
  farm: t("田邊"),
  sea: t("海邊"),
  hills: t("山邊"),
  street: t("街上"),
  park: t("公園"),
  campus: t("校園"),
  sky: t("夜空"),
  day: t("天空"),
};
export type EggId =
  | "cousin"
  | "liondance"
  | "chess"
  | "banquet"
  | "puppet"
  | "wings"
  | "poke"
  | "tofu"
  | "balloon"
  | "goldfish"
  | "bubble"
  | "windlion"
  | "buffalo"
  | "egret"
  | "scarecrow"
  | "earthgod"
  | "rock"
  | "slipper"
  | "turtle"
  | "tetra"
  | "squid"
  | "lantern"
  | "train"
  | "gondola"
  | "teaegg"
  | "claw"
  | "greenman"
  | "mailbox"
  | "garbage"
  | "dummy"
  | "chair"
  | "busstop"
  | "dog"
  | "snack"
  | "fireworks"
  | "parkdance"
  | "bear"
  | "magpie"
  | "leopardcat"
  | "moon"
  | "shelter"
  | "raincoats"
  | "rainbow";
export const eggs: {
  id: EggId;
  area: string;
  title: string;
  text: string;
  ask?: string;
}[] = [
  {
    id: "cousin",
    area: at.temple,
    title: t("石獅表哥"),
    text: t("他說他站了一百年，腿不會痠，只是有點想下班。"),
  },
  {
    id: "liondance",
    area: at.temple,
    title: t("舞獅"),
    text: t("咚咚鏘！論輩分，我要叫牠一聲學長。"),
    ask: t("一起舞獅"),
  },
  {
    id: "chess",
    area: at.temple,
    title: t("榕樹下的棋局"),
    text: t("牌子上寫著「起手無回大丈夫」。沒有人遵守。"),
  },
  {
    id: "banquet",
    area: at.temple,
    title: t("辦桌"),
    text: t("阿嬤已經準備好塑膠袋了。這叫打包，也叫愛。"),
  },
  {
    id: "puppet",
    area: at.temple,
    title: t("布袋戲"),
    text: t("一口道盡千古事，十指弄成百萬兵。"),
  },
  {
    id: "wings",
    area: at.old,
    title: t("彩繪牆的翅膀"),
    text: t("每條老街都有一對翅膀。站好，幫你拍一張！"),
    ask: t("站過去拍照"),
  },
  {
    id: "poke",
    area: at.old,
    title: t("戳戳樂"),
    text: t("戳破紙洞，抽到一張紙條：「今天的你，也很棒。」"),
    ask: t("戳一個洞"),
  },
  {
    id: "tofu",
    area: at.market,
    title: t("臭豆腐"),
    text: t("聞起來像襪子，吃起來像回家。"),
  },
  {
    id: "balloon",
    area: at.market,
    title: t("射氣球"),
    text: t("砰、砰、砰！老闆說，今天的獎品是快樂。"),
    ask: t("射三發"),
  },
  {
    id: "goldfish",
    area: at.market,
    title: t("撈金魚"),
    text: t("紙網三秒就破，魚都比我冷靜。"),
  },
  {
    id: "bubble",
    area: at.market,
    title: t("珍珠奶茶"),
    text: t("半糖少冰。喝完腳步特別輕，接下來 15 秒跑得更快！"),
    ask: t("來一杯"),
  },
  {
    id: "windlion",
    area: at.farm,
    title: t("風獅爺"),
    text: t("金門來的大前輩，專門管風。別拉他的披風！"),
  },
  {
    id: "buffalo",
    area: at.farm,
    title: t("水牛"),
    text: t("牛背上的小朋友說，這是他家最慢的敞篷車。"),
  },
  {
    id: "egret",
    area: at.farm,
    title: t("白鷺鷥"),
    text: t("牠們不是怕你，是剛好下班。"),
  },
  {
    id: "scarecrow",
    area: at.farm,
    title: t("稻草獅"),
    text: t("麻雀一點也不怕他，還幫他整理鬃毛。"),
  },
  {
    id: "earthgod",
    area: at.farm,
    title: t("土地公廟"),
    text: t("先說謝謝，再說想要什麼。"),
  },
  {
    id: "rock",
    area: at.sea,
    title: t("獅頭岩"),
    text: t("海風雕了很久很久，鼻子還在趕工。"),
  },
  {
    id: "slipper",
    area: at.sea,
    title: t("巨大的藍白拖"),
    text: t("台灣最強的鞋子。踩上去，會飛！"),
  },
  {
    id: "turtle",
    area: at.sea,
    title: t("龜山島"),
    text: t("等等，牠剛剛是不是抬頭了？"),
    ask: t("看望遠鏡"),
  },
  {
    id: "tetra",
    area: at.sea,
    title: t("消波塊"),
    text: t("看起來很好坐，其實很危險。站在岸上欣賞就好！"),
  },
  {
    id: "squid",
    area: at.sea,
    title: t("集魚燈"),
    text: t("天黑以後，漁船的燈一亮，整片海都醒了。"),
  },
  {
    id: "lantern",
    area: at.sea,
    title: t("放天燈"),
    text: t("寫上「上線不出包」，放手，讓它慢慢飛。"),
    ask: t("放一盞天燈"),
  },
  {
    id: "train",
    area: at.hills,
    title: t("咻一聲的列車"),
    text: t("便當還沒打開，就到下一站了。"),
  },
  {
    id: "gondola",
    area: at.hills,
    title: t("茶山纜車"),
    text: t("每一台車廂都有耳朵。對，連纜車都是獅子。"),
  },
  {
    id: "teaegg",
    area: at.street,
    title: t("茶葉蛋"),
    text: t("叮咚！殼裂得最多的那顆，最入味。"),
  },
  {
    id: "claw",
    area: at.street,
    title: t("夾娃娃機"),
    text: t("只差一點點。這句話我已經說了三十次。"),
    ask: t("再夾一次"),
  },
  {
    id: "greenman",
    area: at.street,
    title: t("小綠獅"),
    text: t("別的城市是小綠人，這裡是小獅子。剩幾秒的時候，牠也會用跑的。"),
  },
  {
    id: "mailbox",
    area: at.street,
    title: t("歪腰郵筒"),
    text: t("被颱風吹歪了，照樣收信。"),
  },
  {
    id: "garbage",
    area: at.street,
    title: t("垃圾車來了"),
    text: t("聽到〈給愛麗絲〉，整條街的人都會立刻穿上拖鞋。"),
  },
  {
    id: "dummy",
    area: at.street,
    title: t("電動旗手"),
    text: t("他每天搖旗子，從來沒有請過假。"),
  },
  {
    id: "chair",
    area: at.street,
    title: t("佔車位的椅子"),
    text: t("這張椅子沒有駕照，卻有一個停車位。"),
  },
  {
    id: "busstop",
    area: at.street,
    title: t("公車站"),
    text: t("站牌說還有 3 分鐘。10 分鐘前它也這麼說。"),
  },
  {
    id: "dog",
    area: at.street,
    title: t("小黑"),
    text: t("巷子裡的狗，十隻有八隻叫小黑。牠決定陪你走一段路。"),
    ask: t("摸摸牠"),
  },
  {
    id: "snack",
    area: at.street,
    title: t("機房守護神"),
    text: t("工程師放在伺服器上的綠色餅乾。千萬別吃，尤其是上線那天。"),
  },
  {
    id: "fireworks",
    area: at.street,
    title: t("竹節塔煙火"),
    text: t("新年快樂！今年的第一個願望：準時下班。"),
    ask: t("開始倒數"),
  },
  {
    id: "parkdance",
    area: at.park,
    title: t("公園土風舞"),
    text: t("音響一放，整座公園都是大家的舞台。"),
    ask: t("一起跳舞"),
  },
  {
    id: "bear",
    area: at.park,
    title: t("台灣黑熊"),
    text: t("胸口有一個 V。在山上遇見牠，請慢慢後退，不要跑。"),
  },
  {
    id: "magpie",
    area: at.park,
    title: t("台灣藍鵲"),
    text: t("尾巴比我的待辦清單還長。"),
  },
  {
    id: "leopardcat",
    area: at.campus,
    title: t("石虎"),
    text: t("不是小老虎，是石虎。開車經過請慢一點，牠正在回家。"),
  },
  {
    id: "moon",
    area: at.sky,
    title: t("月亮的鬃毛"),
    text: t("有人說月亮上住著兔子。這座城市的月亮，是一隻獅子。"),
  },
  // Only when it rains, or right after
  {
    id: "shelter",
    area: at.street,
    title: t("騎樓躲雨"),
    text: t("雨說來就來。還好台灣的街有騎樓，走完一整條街都不會淋濕。"),
  },
  {
    id: "raincoats",
    area: at.street,
    title: t("雨衣大軍"),
    text: t("下雨天的紅燈前面最熱鬧，每一台機車都換上顏色。"),
  },
  {
    id: "rainbow",
    area: at.day,
    title: t("雨後的彩虹"),
    text: t("外面還有一道淡淡的，顏色的順序是反過來的。"),
  },
];
