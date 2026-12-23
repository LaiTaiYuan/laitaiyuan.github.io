import { renderToString } from "react-dom/server";
import { faqs } from "./data/faq";
import tools from "./data/toolbox.json";
import { language, t } from "./i18n";
import { languages } from "./languages";
import Card from "./Card";
import City from "./City";
import Home from "./Home";
import LastMile from "./LastMile";
import Toolbox from "./Toolbox";
import { mileRests, mileSongs, mileSubtitle } from "./data/lastMile";
import { missions } from "./data/city";
import { works } from "./data/works";
import { businessCard, profile, publicEvidence, tracks } from "./data/profile";

export { languages, t };
export { detectScript } from "./languages";

type Page = "home" | "tools" | "lastMile" | "city" | "card";

const pages = {
  home: Home,
  tools: Toolbox,
  lastMile: LastMile,
  city: City,
  card: Card,
};

export function render(page: Page) {
  const Page = pages[page];
  return renderToString(<Page />);
}

// This language's copy of a page. The person and the site are the same in every
// language, so their @id stays on the root.
const home = `${profile.url}${language.path}`;
const toolsUrl = `${home}tools/`;
const mileUrl = `${home}last-mile/`;
const cityUrl = `${home}city/`;
const cardUrl = `${home}card/`;
const inLanguage = language.id;
const name = `${profile.nameZh} ${profile.name}`;
const toolTitle = t("賴泰元的工具小舖｜影片、簡報、程式碼與地圖的好工具推薦");

function breadcrumb(url: string, page: string) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name, item: home },
      { "@type": "ListItem", position: 2, name: page, item: url },
    ],
  };
}

export function structuredData(page: Page) {
  const personId = `${profile.url}#person`;
  // Google keys the entity on `name`; the Chinese name people actually search
  // for is primary, with the English, artist and romanized forms as aliases.
  const person = {
    "@type": "Person",
    "@id": personId,
    name: profile.nameZh,
    alternateName: [
      profile.name,
      profile.artistName,
      profile.romanizedName,
      "赖泰元",
      name,
      `${profile.name} ${profile.nameZh}`,
    ],
    givenName: "泰元",
    familyName: "賴",
    additionalName: "Leonard",
    url: profile.url,
    mainEntityOfPage: { "@id": `${profile.url}#profile` },
    image: `${profile.url}images/leonard-it-matters-2025.jpg`,
    description: profile.description,
    // His role at work (from his e-card) and his craft
    jobTitle: [businessCard.title, profile.jobTitle],
    hasOccupation: [
      { "@type": "Occupation", name: businessCard.title },
      { "@type": "Occupation", name: profile.jobTitle },
    ],
    nationality: { "@type": "Country", name: t("台灣") },
    address: { "@type": "PostalAddress", addressCountry: "TW" },
    knowsLanguage: ["zh-Hant", "en"],
    knowsAbout: [
      "Java",
      "Spring Boot",
      "RESTful API",
      "AWS",
      t("AI 應用"),
      t("AIEC 大型語言模型送測"),
      t("大型語言模型調校與評測"),
      t("音樂創作"),
    ],
    alumniOf: { "@type": "CollegeOrUniversity", name: t("輔仁大學") },
    worksFor: {
      "@type": "Organization",
      name: businessCard.company,
      legalName: businessCard.companyLegal,
      alternateName: businessCard.companyZh,
      url: profile.links.company,
    },
    sameAs: [
      profile.links.github,
      profile.links.linkedin,
      profile.links.spotify,
      profile.links.apple,
      profile.links.youtube,
      profile.links.youtubeMusic,
      profile.links.amazon,
      profile.links.credly,
    ],
    subjectOf: publicEvidence.map((source) => ({
      "@type": "CreativeWork",
      name: source.name,
      url: source.url,
      datePublished: source.datePublished,
      publisher: { "@type": "Organization", name: source.publisher },
    })),
    hasCredential: {
      "@type": "EducationalOccupationalCredential",
      name: "AWS Certified Solutions Architect – Associate",
      credentialCategory: "Professional certification",
      url: profile.links.credly,
      recognizedBy: {
        "@type": "Organization",
        name: "Amazon Web Services Training and Certification",
      },
    },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      person,
      {
        "@type": "WebSite",
        "@id": `${profile.url}#website`,
        url: profile.url,
        name,
        alternateName: [
          `${profile.nameZh}的創作基地`,
          `${profile.nameZh}個人網站`,
          `${profile.name} ${profile.nameZh}`,
        ],
        description: profile.description,
        inLanguage: languages.map((item) => item.id),
        author: { "@id": personId },
        publisher: { "@id": personId },
      },
      page === "home"
        ? {
            "@type": "ProfilePage",
            "@id": `${home}#profile`,
            url: home,
            primaryImageOfPage: {
              "@type": "ImageObject",
              url: `${profile.url}images/leonard-it-matters-2025.jpg`,
              caption: t(
                "Leonard Lai 賴泰元於 2025 IT Matters Awards 頒獎典禮現場",
              ),
            },
            name: profile.title,
            description: profile.description,
            abstract: profile.story,
            datePublished: profile.publishedAt,
            dateModified: profile.updatedAt,
            inLanguage,
            mainEntity: { "@id": personId },
            author: { "@id": personId },
            citation: [
              ...publicEvidence.map((source) => source.url),
              profile.links.credly,
            ],
            hasPart: [
              {
                "@type": "WebPageElement",
                "@id": `${home}#values-title`,
                name: t("立足台灣，讓每個故事都有自己的聲音。"),
              },
              {
                "@type": "WebPageElement",
                "@id": `${home}#evaluation-title`,
                name: t("AIEC 大型語言模型送測經驗"),
                description: t(
                  "參與送測準備與流程協調、模型調校與測試、結果分析、報告整理與檢視。",
                ),
              },
              ...works.map((work) => ({
                "@type": "WebSite",
                name: work.name,
                alternateName: work.kind,
                url: work.url,
                description: work.headline,
              })),
              ...tracks.map((track) => {
                const [minutes, seconds] = track.duration.split(":");
                return {
                  "@type": "MusicRecording",
                  name: track.title,
                  url: `https://open.spotify.com/track/${track.id}`,
                  image: track.image,
                  duration: `PT${minutes}M${seconds}S`,
                  byArtist: { "@id": personId },
                  creditText: track.artist,
                };
              }),
            ],
            isPartOf: { "@id": `${profile.url}#website` },
          }
        : page === "card"
          ? {
              "@type": "ContactPage",
              "@id": `${cardUrl}#page`,
              url: cardUrl,
              name: t("{0} {1}｜電子名片", profile.chineseName, profile.name),
              description: t(
                "{0}的電子名片：{1} {2} {3}。{4}。",
                profile.chineseName,
                businessCard.company,
                businessCard.companyZh,
                businessCard.title,
                businessCard.tagline,
              ),
              inLanguage,
              primaryImageOfPage: `${profile.url}images/leonard-card-portrait.jpg`,
              about: { "@id": personId },
              mainEntity: { "@id": personId },
              isPartOf: { "@id": `${profile.url}#website` },
              breadcrumb: { "@id": `${cardUrl}#breadcrumb` },
              relatedLink: [businessCard.url, profile.links.linkedin],
            }
          : page === "lastMile"
            ? {
                "@type": "WebPage",
                "@id": `${mileUrl}#page`,
                url: mileUrl,
                name: t("{0}的人生最後一哩路", profile.chineseName),
                alternativeHeadline: mileSubtitle,
                description: t(
                  "{0}一輩子要完成的夢想：把身邊遇到的人、事、物都寫成歌。已完成 {1} 首，還有 {2} 段故事在路上。",
                  profile.chineseName,
                  mileSongs,
                  mileRests,
                ),
                inLanguage,
                author: { "@id": personId },
                about: { "@id": personId },
                isPartOf: { "@id": `${profile.url}#website` },
                breadcrumb: { "@id": `${mileUrl}#breadcrumb` },
              }
            : page === "city"
              ? {
                  "@type": ["WebPage", "VideoGame"],
                  "@id": `${cityUrl}#page`,
                  url: cityUrl,
                  name: `${t("賴泰元的開放世界")} LAI CITY`,
                  description: t(
                    "跟著獅子走進一座海邊城市。開車、滑翔、上台唱歌，過完每一關，就認識我做過的每一件事。",
                  ),
                  image: `${profile.url}images/city/share.jpg`,
                  genre: "Open world",
                  gamePlatform: "Web browser",
                  isAccessibleForFree: true,
                  inLanguage,
                  author: { "@id": personId },
                  about: { "@id": personId },
                  isPartOf: { "@id": `${profile.url}#website` },
                  breadcrumb: { "@id": `${cityUrl}#breadcrumb` },
                  hasPart: missions.map(({ id, title, deed }) => ({
                    "@type": "WebPageElement",
                    "@id": `${cityUrl}#mission-${id}`,
                    name: title,
                    description: deed.title,
                  })),
                }
              : {
                  "@type": "CollectionPage",
                  "@id": `${toolsUrl}#collection`,
                  url: toolsUrl,
                  name: toolTitle,
                  description: t(
                    "{0}（{1}）分享親自使用的開源與原始碼公開工具、入門資源與版本更新。",
                    profile.chineseName,
                    profile.name,
                  ),
                  inLanguage,
                  author: { "@id": personId },
                  isPartOf: { "@id": `${profile.url}#website` },
                  breadcrumb: { "@id": `${toolsUrl}#breadcrumb` },
                  mainEntity: {
                    "@type": "ItemList",
                    numberOfItems: tools.length,
                    itemListElement: tools.map((tool, index) => ({
                      "@type": "ListItem",
                      position: index + 1,
                      item: {
                        "@type": "SoftwareApplication",
                        name: tool.name,
                        description: t(tool.description),
                        applicationCategory: "DeveloperApplication",
                        url: tool.website,
                        sameAs: `https://github.com/${tool.repository}`,
                        license: tool.licenseUrl,
                      },
                    })),
                  },
                },
      ...(page === "home"
        ? [
            {
              "@type": "FAQPage",
              "@id": `${home}#faq`,
              url: `${home}#faq`,
              inLanguage,
              about: { "@id": personId },
              isPartOf: { "@id": `${profile.url}#website` },
              mainEntity: faqs.map((faq) => ({
                "@type": "Question",
                name: faq.question,
                acceptedAnswer: { "@type": "Answer", text: faq.answer },
              })),
            },
          ]
        : page === "lastMile"
          ? [breadcrumb(mileUrl, t("我的人生最後一哩路"))]
          : page === "city"
            ? [breadcrumb(cityUrl, "LAI CITY")]
            : page === "card"
              ? [breadcrumb(cardUrl, t("電子名片"))]
              : [breadcrumb(toolsUrl, t("工具小舖"))]),
    ],
  };
}
