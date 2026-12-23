import { pageBase, t } from "../i18n";
import { profile, tracks } from "./profile";
import { works } from "./works";

// What people ask about Leonard, answered on the homepage in plain sentences
// that search engines and AI assistants can quote; entry-server.tsx puts the
// same words in the structured data. Every answer only repeats what the page
// and docs/content-sources.md already say.
export type Faq = {
  question: string;
  answer: string;
  link: { label: string; href: string; external?: boolean };
};

const productNames = works.map((work) => work.name).join(t("、"));

export const faqs: readonly Faq[] = [
  {
    question: t("賴泰元是誰？"),
    answer: t(
      "賴泰元（Leonard Lai）是立足台灣的軟體工程師與音樂創作者，目前在 eGroupAI（益群健康資訊）擔任 AI Technical Program Manager，陪企業把 AI 用進日常流程，也以 LeonardLai 的名字發表音樂。",
    ),
    link: { label: t("更多關於我"), href: "#about" },
  },
  {
    question: t("賴泰元參與過哪些產品？"),
    answer: t(
      "賴泰元和 eGroupAI 團隊一起做了五個上線中的產品：{0}，涵蓋家庭財務健檢、企業地端 AI、客製歌曲、數位名片與活動報到。",
      productNames,
    ),
    link: { label: t("看作品"), href: "#work" },
  },
  {
    question: t("賴泰元有哪些 AI 實務經驗？"),
    answer: t(
      "他參與 AIEC（AI 產品與系統評測中心）的大型語言模型送測，涵蓋準備協調、調校測試與結果分析；為台大癌醫乳房外科團隊提供 AI 應用的專業技術指導；也以 AI 協作推進好理家在的開發與營運，專案獲 2025 IT Matters「AI Selected 社會影響力獎」。",
    ),
    link: { label: t("看送測經驗"), href: "#evaluation-title" },
  },
  {
    question: t("賴泰元的學歷與專業認證是什麼？"),
    answer: t(
      "他是輔仁大學資訊管理學系第 32 屆系友，並持有 AWS Certified Solutions Architect – Associate 認證（2024 年 4 月核發，有效至 2027 年 4 月）。",
    ),
    link: {
      label: t("在 Credly 驗證"),
      href: profile.links.credly,
      external: true,
    },
  },
  {
    question: t("哪裡可以聽賴泰元的音樂？"),
    answer: t(
      "在 Spotify、Apple Music、YouTube Music 或 Amazon Music 搜尋「LeonardLai」就能找到。最新單曲是〈{0}〉。",
      tracks[0].title,
    ),
    link: { label: t("去聽歌"), href: "#music" },
  },
  {
    question: t("要怎麼聯絡賴泰元？"),
    answer: t(
      "打開他的電子名片，就能存進通訊錄、加 LINE，或用 LinkedIn 聯絡。一個想解決的問題、一個還在醞釀的點子，都歡迎分享。",
    ),
    link: { label: t("交換名片"), href: `${pageBase}card/` },
  },
  {
    question: t("這個網站做了哪些無障礙設計？"),
    answer: t(
      "網站以 WCAG 2.2 的 AA 等級設計與測試：每項功能都能只用鍵盤操作，動態效果可以隨時暫停，文字與背景的對比足夠，放大到 400% 也讀得到全部內容，圖片和 3D 內容都有文字說明。哪裡用起來不順，歡迎告訴我。",
    ),
    link: { label: t("交換名片"), href: `${pageBase}card/` },
  },
];
