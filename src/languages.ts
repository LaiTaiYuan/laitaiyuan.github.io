// The languages of the site, the original first. scripts/prerender.mjs reads
// this list for the pages, their hreflang links and the sitemap; the language
// menu (LanguageMenu.tsx) lists it as it is.
export type Language = {
  id: string; // file name in src/locales and BCP 47 tag of the page
  path: string; // where its pages start, after the site's root
  name: string; // in the language itself
  og: string; // og:locale
  dir?: "rtl";
  // Google font for its script, where Noto Sans TC, which has Latin, Cyrillic
  // and Vietnamese letters too, does not do. Fonts for Chinese characters take
  // its place; the others load beside it, for Leonard's Chinese name.
  font?: string;
};

export const languages: readonly Language[] = [
  { id: "zh-Hant", path: "", name: "繁體中文", og: "zh_TW" },
  {
    id: "zh-Hans",
    path: "zh-hans/",
    name: "简体中文",
    og: "zh_CN",
    font: "Noto Sans SC",
  },
  { id: "en", path: "en/", name: "English", og: "en_US" },
  {
    id: "ja",
    path: "ja/",
    name: "日本語",
    og: "ja_JP",
    font: "Noto Sans JP",
  },
  {
    id: "ko",
    path: "ko/",
    name: "한국어",
    og: "ko_KR",
    font: "Noto Sans KR",
  },
  { id: "fr", path: "fr/", name: "Français", og: "fr_FR" },
  { id: "de", path: "de/", name: "Deutsch", og: "de_DE" },
  { id: "es", path: "es/", name: "Español", og: "es_ES" },
  { id: "pt", path: "pt/", name: "Português", og: "pt_BR" },
  { id: "ru", path: "ru/", name: "Русский", og: "ru_RU" },
  {
    id: "ar",
    path: "ar/",
    name: "العربية",
    og: "ar_AR",
    dir: "rtl",
    font: "Noto Sans Arabic",
  },
  { id: "vi", path: "vi/", name: "Tiếng Việt", og: "vi_VN" },
  {
    id: "th",
    path: "th/",
    name: "ไทย",
    og: "th_TH",
    font: "Noto Sans Thai",
  },
  { id: "id", path: "id/", name: "Bahasa Indonesia", og: "id_ID" },
];

// Runs first thing in every page's <head>, before anything is drawn. Works out
// which language suits the visitor: the one they picked here before, else the
// first of their browser's languages the site has, else English. On the
// Chinese pages, which are also the addresses people type and search engines
// list first, a visitor who reads another language goes straight to theirs. A
// language in the address is somebody's choice (a shared link, a search
// result), so those pages stay and LanguageMenu.tsx offers the switch instead.
// Crawlers are never moved: they read each language at its own address.
export const languageStore = "language";

declare global {
  interface Window {
    __bestLanguage?: string;
  }
}

export function detectScript(base: string, page: string, here: string) {
  const paths = Object.fromEntries(
    languages.map((item) => [item.id, item.path]),
  );
  return `(function () {
  var paths = ${JSON.stringify(paths)}, best = "";
  function match(tag) {
    tag = tag.toLowerCase();
    var main = tag.split("-")[0];
    if (/^(zh|yue|nan|hak)$/.test(main))
      return /hant|-(tw|hk|mo)/.test(tag) || (main !== "zh" && !/hans/.test(tag)) ? "zh-Hant" : "zh-Hans";
    if (main === "in") main = "id";
    return paths[main] ? main : "";
  }
  try {
    var saved = localStorage.getItem(${JSON.stringify(languageStore)});
    if (saved in paths) best = saved;
  } catch (e) {}
  var wanted = navigator.languages || [navigator.language || ""];
  for (var i = 0; !best && i < wanted.length; i++) best = match(wanted[i]);
  best = best || "en";
  window.__bestLanguage = best;
  if (${JSON.stringify(here)} === "zh-Hant" && best !== "zh-Hant" &&
    !/bot\\b|bot[\\/;_-]|crawl|spider|slurp|inspectiontool|googleother|facebookexternalhit|externalagent|lighthouse|page ?speed|preview|whatsapp|embedly|archiver/i.test(navigator.userAgent))
    location.replace(${JSON.stringify(base)} + paths[best] + ${JSON.stringify(page)} + location.search + location.hash);
})();`;
}
