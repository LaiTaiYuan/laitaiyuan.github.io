import { t } from "../i18n";

export const profile = {
  name: "Leonard Lai",
  chineseName: t("賴泰元"),
  // The one spelling search engines key him on, in every language
  nameZh: "賴泰元",
  artistName: "LeonardLai",
  romanizedName: "Lai Tai-Yuan",
  jobTitle: t("軟體工程師"),
  story: t("聽故事、寫故事，一起創造故事。"),
  publishedAt: "2026-09-18T08:52:59Z",
  updatedAt: "2026-12-22T14:00:00Z",
  url: "https://laitaiyuan.github.io/",
  title: t("賴泰元 Leonard Lai｜軟體工程師、AI 應用與音樂創作"),
  description: t(
    "賴泰元（Leonard Lai）是立足台灣的軟體工程師與音樂創作者，喜歡聽故事、寫故事、創造故事。分享 AI 應用、AIEC LLM 送測經驗、AWS 雲端認證與實作作品，邀你一起聊聊自己的故事。",
  ),
  links: {
    github: "https://github.com/LaiTaiYuan",
    linkedin:
      "https://www.linkedin.com/in/%E6%B3%B0%E5%85%83-%E8%B3%B4-a5a594379/",
    spotify: "https://open.spotify.com/artist/4Spm3n5CXCuQGDG1Gg76QG",
    apple: "https://music.apple.com/tw/artist/leonardlai/1741625275",
    amazon: "https://music.amazon.in/artists/B0D1W2MFNP/leonardlai",
    youtube: "https://www.youtube.com/@%E8%B3%B4%E6%B3%B0%E5%85%83-l9j",
    youtubeMusic: "https://www.youtube.com/channel/UCWZX3VDdDFLlFQTJWGzFdCg",
    company: "https://www.egroupai.com/zh-TW",
    aiec: "https://www.aiec.org.tw/",
    credly:
      "https://www.credly.com/badges/2c818479-99cf-4a50-a270-5c01c69c908d",
    family: "https://www.familyfinhealth.com/",
    award: "https://www.familyfinhealth.com/news/1",
    university: "https://www.instagram.com/p/DSEMGJgD8Nz/",
    facebook: "https://www.facebook.com/FJUIM/posts/1316354283624666",
    hospital: "https://www.ntucc.gov.tw/nurse/news/68/1199",
  },
};

// Leonard's business card: since 2026-12-22 his e-card is the one on LynkYou;
// the contact file still comes from the official eGroupAI e-card. His phone
// number and email stay on those: this public site links to them instead of
// printing them, so crawlers cannot harvest them. Sources in
// docs/content-sources.md.
export const businessCard = {
  title: "AI Technical Program Manager",
  company: "eGroupAI",
  companyZh: t("益群健康資訊"),
  companyLegal: t("益群健康資訊股份有限公司"),
  tagline: t("讓 AI 走進每一個流程"),
  greeting: t(
    "您好，我是泰元，在 eGroupAI 陪企業把 AI 用進日常流程。從一個流程開始，今天就用得上；有我幫得上的地方，歡迎隨時找我。",
  ),
  url: "https://lynkyou.com/@leonard",
  vcard: "https://www.egroupai.com/zh-TW/card/leonard-lai/contact.vcf",
  line: "https://line.me/ti/p/126R_09-tT",
  companySite: "https://www.egroupai.com/zh-TW",
  companyAbout: "https://www.egroupai.com/zh-TW/company/about",
  companyAddress: t("台北市大安區辛亥路二段\u200b47號1樓"), // a line may end there
  companyMap:
    "https://www.google.com/maps/search/?api=1&query=%E5%8F%B0%E5%8C%97%E5%B8%82%E5%A4%A7%E5%AE%89%E5%8D%80%E8%BE%9B%E4%BA%A5%E8%B7%AF%E4%BA%8C%E6%AE%B547%E8%99%9F1%E6%A8%93",
  companyPhone: "02-2362-2508",
  companyTel: "tel:+886223622508",
  pageUrl: "https://laitaiyuan.github.io/card/",
};

export const publicEvidence = [
  {
    name: "輔大資管系：好理家在開發與獲獎報導",
    url: profile.links.university,
    publisher: "輔仁大學資訊管理學系",
    datePublished: "2025-12-10",
  },
  {
    name: "台大癌醫：乳房外科團隊 AI 應用與技術指導紀錄",
    url: profile.links.hospital,
    publisher: "國立臺灣大學醫學院附設醫院癌醫中心分院",
    datePublished: "2026-04-23",
  },
];

export const tracks = [
  {
    title: "展翅 - 高98甲，我們巔峰見",
    year: "2026",
    duration: "4:26",
    artist: "LeonardLai",
    id: "22Fpw1Q7pde6E2y2zI4zur",
    image:
      "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02d3dba6dce4b5fd9bf108bbda",
  },
  {
    title: "Aurora in July",
    year: "2026",
    duration: "4:59",
    artist: "LeonardLai",
    id: "2pHF6UjP8W1mpDPQYy5ANf",
    image:
      "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e021504d1ee23a5c8e00b76f328",
  },
  {
    title: "Baby RAP",
    year: "2025",
    duration: "1:45",
    artist: "LeonardLai, LAI, TAI-YUAN",
    id: "79q6xBDEgICbNbXbIfgvaq",
    image:
      "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02ce0c551c310e93b3520b41e5",
  },
  {
    title: "賴沛小蘋果",
    year: "2025",
    duration: "4:04",
    artist: "LeonardLai, LAI, TAI-YUAN",
    id: "3JCf3ctN0RhShEcbdNlEgA",
    image:
      "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e0271cd41d2f4495a80f4ddc645",
  },
  {
    title: "歡迎光臨，小孩",
    year: "2024",
    duration: "3:47",
    artist: "Pinhsu, LeonardLai",
    id: "3Kmu174w8EJIkEscGYhB7J",
    image:
      "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e020d80499fd0548398a5b4e2e7",
  },
];
