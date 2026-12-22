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
  // The lettering of its theme (src/themes/<id>.css), a Google font: headings
  // and the signs in its 3D world are set in it. After the name, the weight if
  // there is a choice.
  display: string;
  // What the browser paints around the page: the theme's --bg
  color: string;
};

export const languages: readonly Language[] = [
  {
    id: "zh-Hant",
    path: "",
    name: "繁體中文",
    og: "zh_TW",
    display: "Huninn",
    color: "#07113c",
  },
  {
    id: "zh-Hans",
    path: "zh-hans/",
    name: "简体中文",
    og: "zh_CN",
    font: "Noto Sans SC",
    display: "Ma Shan Zheng",
    color: "#eee9dd",
  },
  {
    id: "en",
    path: "en/",
    name: "English",
    og: "en_US",
    display: "Bangers",
    color: "#fff4ce",
  },
  {
    id: "ja",
    path: "ja/",
    name: "日本語",
    og: "ja_JP",
    font: "Noto Sans JP",
    display: "Zen Antique",
    color: "#f5ecd8",
  },
  {
    id: "ko",
    path: "ko/",
    name: "한국어",
    og: "ko_KR",
    font: "Noto Sans KR",
    display: "Black Han Sans",
    color: "#0e082c",
  },
  {
    id: "fr",
    path: "fr/",
    name: "Français",
    og: "fr_FR",
    display: "Limelight",
    color: "#eee2f2",
  },
  {
    id: "de",
    path: "de/",
    name: "Deutsch",
    og: "de_DE",
    display: "Jost:wght@800",
    color: "#f4f0e6",
  },
  {
    id: "es",
    path: "es/",
    name: "Español",
    og: "es_ES",
    display: "Berkshire Swash",
    color: "#dbeaf5",
  },
  {
    id: "pt",
    path: "pt/",
    name: "Português",
    og: "pt_BR",
    display: "Lilita One",
    color: "#bff3ea",
  },
  {
    id: "ru",
    path: "ru/",
    name: "Русский",
    og: "ru_RU",
    display: "Ruslan Display",
    color: "#081234",
  },
  {
    id: "ar",
    path: "ar/",
    name: "العربية",
    og: "ar_AR",
    dir: "rtl",
    font: "Noto Sans Arabic",
    display: "Rakkas",
    color: "#081a3a",
  },
  {
    id: "vi",
    path: "vi/",
    name: "Tiếng Việt",
    og: "vi_VN",
    display: "Lobster",
    color: "#1c0c0e",
  },
  {
    id: "th",
    path: "th/",
    name: "ไทย",
    og: "th_TH",
    font: "Noto Sans Thai",
    display: "Pattaya",
    color: "#24093a",
  },
  {
    id: "id",
    path: "id/",
    name: "Bahasa Indonesia",
    og: "id_ID",
    display: "Merienda:wght@800",
    color: "#f4eed4",
  },
];

// Runs first thing in every page's <head>, before anything is drawn. Works out
// which language suits the visitor: the one they picked here before, else the
// first of their browser's languages the site has, else English. On the
// Chinese pages, which are also the addresses people type and search engines
// list first, a visitor who reads another language goes straight to theirs. A
// language in the address is somebody's choice (a shared link, a search
// result), so those pages stay and LanguageMenu.tsx offers the switch instead.
// Crawlers are never moved: they read each language at its own address.
//
// Two more things have to be known before the first paint: whether the visitor
// put motion on hold (still.ts), and whether they come from another city of
// the lion's (travel.ts), which is when the new page lands on the old one like
// a postcard (travel.css). Any other way in shows the page at once.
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
  var root = document.documentElement, from = "";
  try {
    if (localStorage.getItem("motion") === "off") root.dataset.motion = "off";
    from = sessionStorage.getItem("travel");
    sessionStorage.removeItem("travel");
  } catch (e) {}
  addEventListener("pagereveal", function (event) {
    var way = event.viewTransition;
    if (!way) return;
    if (from && way.types && !root.dataset.motion) return way.types.add("travel");
    way.ready.catch(function () {});
    way.skipTransition();
  });
  if (${JSON.stringify(here)} === "zh-Hant" && best !== "zh-Hant" &&
    !/bot\\b|bot[\\/;_-]|crawl|spider|slurp|inspectiontool|googleother|facebookexternalhit|externalagent|lighthouse|page ?speed|preview|whatsapp|embedly|archiver/i.test(navigator.userAgent))
    location.replace(${JSON.stringify(base)} + paths[best] + ${JSON.stringify(page)} + location.search + location.hash);
})();`;
}
