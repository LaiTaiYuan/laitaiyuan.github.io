import { t } from "../i18n";
import { profile } from "./profile";

// The live products Leonard's team at eGroupAI builds, in the order the 3D
// gallery flies past them. Every line paraphrases the product's own site
// (sources in docs/content-sources.md); screenshots live in
// public/images/works/<id>-<width>.webp.
export type WorkId =
  | "familyfinhealth"
  | "egroupai"
  | "gooldays"
  | "lynkyou"
  | "micepass";

export const works: {
  id: WorkId;
  name: string;
  kind: string;
  host: string;
  url: string;
  headline: string;
  text: string;
  tags: string[];
  note?: string;
  accent: string;
  sky: string; // the two lights in the sky behind it
}[] = [
  {
    id: "familyfinhealth",
    name: t("好理家在"),
    kind: t("財務健檢網"),
    host: "familyfinhealth.com",
    url: profile.links.family,
    headline: t("把財務壓力，整理成下一步。"),
    text: t(
      "從財務探索測驗、台灣貧窮地圖到免費線上諮詢，陪每個家庭看懂自己的狀況，找到可以開始的地方。",
    ),
    tags: [t("財務探索測驗"), t("台灣貧窮地圖"), t("免費諮詢")],
    note: t("2025 IT Matters · AI Selected 社會影響力獎"),
    accent: "#ff5a6e",
    sky: "#c2244a #0a47d8",
  },
  {
    id: "egroupai",
    name: "AI Sandbox",
    kind: t("企業地端 AI 營運平台"),
    host: "egroupai.com",
    url: profile.links.company,
    headline: t("AI 導入企業，資料主權自己掌握。"),
    text: t(
      "部署在企業內網，資料不出公司。結合企業知識與工作流程，讓團隊少找資料、少做重複工作。",
    ),
    tags: [t("企業內網部署"), t("知識整理"), t("流程應用")],
    accent: "#2e8bff",
    sky: "#0a5bff #0630a0",
  },
  {
    id: "gooldays",
    name: "Gooldays",
    kind: t("客製歌曲與照片 MV"),
    host: "gooldays.com",
    url: "https://www.gooldays.com/",
    headline: t("把這一趟，剪成一支 MV。"),
    text: t(
      "照片、影片和故事丟進同一本相簿，先寫成一首歌，再照著節拍剪成你們專屬的 MV。",
    ),
    tags: [t("照片與故事"), t("寫成歌"), t("剪成 MV")],
    accent: "#ffd84a",
    sky: "#a8641a #b82a62",
  },
  {
    id: "lynkyou",
    name: "LynkYou",
    kind: t("數位名片"),
    host: "lynkyou.com",
    url: "https://lynkyou.com/",
    headline: t("讓名片，變成你的人脈資產。"),
    text: t(
      "用連結或 QR Code 就能分享。被開啟、存入通訊錄、轉傳都看得見，見完面，名片繼續替你自我介紹。",
    ),
    tags: [t("QR Code 分享"), t("35 種語言"), t("人脈報告")],
    accent: "#ffb24a",
    sky: "#b0561a #0a8a9a",
  },
  {
    id: "micepass",
    name: "MICEPass",
    kind: t("活動與報到平台"),
    host: "micepass.com",
    url: "https://www.micepass.com/",
    headline: t("活動簡單辦，客戶輕鬆管。"),
    text: t(
      "活動前的邀請通知、現場的人臉辨識與 QR Code 報到，到活動後的問卷與客戶經營，一個平台就搞定。",
    ),
    tags: [t("人臉辨識報到"), t("即時戰情"), t("問卷分析")],
    accent: "#2cc4f0",
    sky: "#0a86b8 #0a47d8",
  },
];
