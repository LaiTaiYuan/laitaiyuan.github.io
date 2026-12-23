// Writes every page in every language after `vite build`:
//
//   dist/index.html, dist/tools/…           Traditional Chinese, the original
//   dist/en/index.html, dist/en/tools/…     and so on for src/languages.ts
//   dist/i18n/<language>-<page>.<hash>.js   the texts that page needs
//   dist/assets/theme-<language>.<hash>.css the look of the country (by Vite)
//   dist/sitemap.xml                        all of them, tied by hreflang
//   dist/zh-hans/index.html, …              leads on to where that page is now
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { createServer } from "vite";
import {
  moved,
  pages,
  readMessages,
  textsFrom,
  translateHead,
} from "./i18n-keys.mjs";

const site = "https://laitaiyuan.github.io/";
const base = process.env.PAGES_BASE_PATH || "/";

// Region codes people's browsers and Google also use, and Chinese of any kind
const alsoFor = { "zh-Hant": ["zh-TW", "zh-HK", "zh"] };
// These have their own shapes for the characters Chinese also uses, so their
// font replaces Noto Sans TC instead of joining it.
const ownCharacters = new Set(["ja", "ko"]);
// The lettering of these has thousands of characters: a page asks for just
// the ones it uses. The others are small enough to come whole.
const bigDisplay = new Set(["zh-Hant", ...ownCharacters]);

const escapeHtml = (text) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const inScript = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const addressOf = (file) => file.replace(/index\.html$/, "");
const family = (name) => `family=${name.replaceAll(" ", "+")}`;
const googleFonts = "https://fonts.googleapis.com/css2?";

function alternates(languages, address) {
  return [
    ...languages.flatMap(({ id, path }) =>
      [id, ...(alsoFor[id] ?? [])].map((code) => [code, path]),
    ),
    ["x-default", ""],
  ].map(([code, path]) => [code, `${site}${path}${address}`]);
}

function localizeHead(html, language, languages, address, messages) {
  const url = `${site}${language.path}${address}`;
  let head = html
    .replace(
      /<html lang="[^"]*">/,
      `<html lang="${language.id}"${language.dir ? ` dir="${language.dir}"` : ""}>`,
    )
    .replaceAll(`"${site}${address}"`, `"${url}"`)
    .replace(
      /(<meta property="og:locale" content=")[^"]*(" \/>)/,
      (_, before, after) =>
        [language, ...languages.filter((item) => item !== language)]
          .map((item, index) =>
            index
              ? `<meta property="og:locale:alternate" content="${item.og}" />`
              : `${before}${item.og}${after}`,
          )
          .join("\n    "),
    )
    .replace(/<link rel="canonical"[^>]*>/, (canonical) =>
      [
        canonical,
        ...alternates(languages, address).map(
          ([code, href]) =>
            `<link rel="alternate" hreflang="${code}" href="${href}" />`,
        ),
      ].join("\n    "),
    );
  head = head.replace(
    /family=Noto\+Sans\+TC(:wght@[\d;]+)/g,
    (chinese, weights) =>
      [
        language.font && `${family(language.font)}${weights}`,
        !ownCharacters.has(language.id) && chinese,
        !bigDisplay.has(language.id) && family(language.display),
      ]
        .filter(Boolean)
        .join("&"),
  );
  return messages
    ? translateHead(head, (text) => escapeHtml(messages[text] ?? text))
    : head;
}

// What a page looks like depends on the country: its theme after all other
// styles, its lettering, the colour the browser takes on, and the pictures.
async function dress(html, body, page, language, city) {
  const { id, path, display, color } = language;
  const source = await readFile(`src/themes/${id}.css`, "utf8");
  const theme = manifest[`src/themes/${id}.css`].file;
  const rule = (selector) =>
    source.match(new RegExp(`^\\${selector} \\{([^}]*)`, "m"))?.[1] ?? "";
  const last = (text) => text.match(/#[\da-f]{6}/g)?.at(-1);
  const bar = {
    tools: last(rule(".toolbox-page")) ?? source.match(/--tb-blue: (#.*);/)[1],
    lastMile: source.match(/--mile-night: (#.*);/)[1],
    city: source.match(/--mile-night: (#.*);/)[1],
  };
  const links = [`<link rel="stylesheet" href="${base}${theme}">`];
  if (bigDisplay.has(id)) {
    const signs =
      page === "home" ? await readFile(`src/worlds/${id}.ts`, "utf8") : "";
    const letters = [
      ...body.matchAll(/<(h[1-3])\b.*?<\/\1>/gs),
      ...body.matchAll(
        /class="(?:lp-hero-statement|lang-title)".*?<\/p>|class="toolbox-signature".*?<\/span>/gs,
      ),
      ...signs.matchAll(/"[^"\n]*"/g),
    ].map(([text]) => text.replace(/<[^>]*>/g, ""));
    const used = new Set(
      `${letters.join("")}${city}`.replace(/[\0-\x7f]/g, ""),
    );
    for (let code = 32; code < 127; code++) used.add(String.fromCharCode(code));
    links.unshift(
      `<link rel="stylesheet" href="${googleFonts}${family(display)}&text=${encodeURIComponent([...used].sort().join(""))}&display=swap">`,
    );
  }
  let head = html
    .replace(
      /(<meta name="theme-color" content=")[^"]*/,
      `$1${bar[page] ?? color}`,
    )
    .replace("</head>", () => `  ${links.join("\n    ")}\n  </head>`);
  // The first thing to see is the desk in this city (Home.tsx)
  if (path && page === "home")
    head = head.replace(
      /<link\s+rel="preload"\s+as="image"[^>]*>/,
      `<link rel="preload" as="image" type="image/webp" imagesrcset="${base}images/world/${id}-desk-640.webp 640w, ${base}images/world/${id}-desk-1200.webp 1200w" imagesizes="(max-width: 760px) 160vw, 1062px" fetchpriority="high" />`,
    );
  if (page !== "card")
    head = head.replaceAll(
      `${site}og-image.png`,
      `${site}images/world/${id}-share.jpg`,
    );
  return head;
}

function sitemap(languages) {
  const entries = pages.flatMap(({ file, updated, images }) => {
    const address = addressOf(file);
    const links = alternates(languages, address)
      .map(
        ([code, href]) =>
          `    <xhtml:link rel="alternate" hreflang="${code}" href="${href}"/>`,
      )
      .join("\n");
    const pictures = images
      .map(
        (image) =>
          `    <image:image><image:loc>${site}${image}</image:loc></image:image>`,
      )
      .join("\n");
    return languages.map(
      ({ path }) =>
        `  <url>\n    <loc>${site}${path}${address}</loc>\n    <lastmod>${updated}</lastmod>\n${links}\n${pictures}\n  </url>`,
    );
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join("\n")}
</urlset>
`;
}

// GitHub Pages cannot answer with a redirect, so the page itself goes on at
// once. Whoever opened it asked for that language, so the next page need not
// guess (detectScript in src/languages.ts); without scripts nothing guesses.
function forwarding(address, language) {
  const next = `${base}${address}`;
  return `<!doctype html>
<html lang="${language}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>賴泰元 Leonard Lai</title>
    <link rel="canonical" href="${site}${address}" />
    <script>
      try {
        localStorage.setItem("language", "${language}");
      } catch (e) {}
      location.replace("${next}" + location.search + location.hash);
    </script>
    <noscript><meta http-equiv="refresh" content="0; url=${next}" /></noscript>
  </head>
  <body>
    <p><a href="${next}">前往賴泰元的繁體中文網站</a></p>
  </body>
</html>
`;
}

async function write(file, content) {
  const path = resolve("dist", file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

// What Vite made of the themes; only needed here
const manifest = JSON.parse(await readFile("dist/.vite/manifest.json", "utf8"));
await rm("dist/.vite", { recursive: true });

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
});
try {
  // The built pages are the templates; the Chinese ones overwrite them.
  const templates = new Map();
  for (const { file } of pages)
    templates.set(file, await readFile(resolve("dist", file), "utf8"));

  const { languages, detectScript } =
    await server.ssrLoadModule("/src/languages.ts");
  for (const language of languages) {
    const messages = language.path ? readMessages(language.id) : undefined;
    // Texts are looked up while modules load, so each language starts afresh
    globalThis.__i18n = messages && { lang: language.id, messages };
    server.moduleGraph.invalidateAll();
    const { render, structuredData } = await server.ssrLoadModule(
      "/src/entry-server.tsx",
    );
    const { place } = await server.ssrLoadModule("/src/data/places.ts");
    for (const { page, file, entry } of pages) {
      const address = addressOf(file);
      let html = localizeHead(
        templates.get(file),
        language,
        languages,
        address,
        messages,
      )
        .replace(
          /<meta name="viewport"[^>]*>/,
          (viewport) =>
            `${viewport}\n    <script>${detectScript(base, address, language.id)}</script>`,
        )
        .replace(
          "<!-- structured-data -->",
          () =>
            `<script type="application/ld+json">${inScript(structuredData(page))}</script>`,
        );
      if (messages) {
        const needed = Object.fromEntries(
          [...textsFrom(entry)].map((text) => [text, messages[text] ?? text]),
        );
        const script = `globalThis.__i18n=${inScript({ lang: language.id, messages: needed })};`;
        const hash = createHash("sha256").update(script).digest("hex");
        const name = `i18n/${language.id}-${page}.${hash.slice(0, 8)}.js`;
        await write(name, script);
        // Deferred scripts and modules run in the order they are written
        html = html.replace(
          '<script type="module"',
          `<script defer src="${base}${name}"></script>\n    <script type="module"`,
        );
      }
      const body = render(page);
      html = (await dress(html, body, page, language, place.city)).replace(
        '<div id="root"></div>',
        () => `<div id="root">${body}</div>`,
      );
      await write(`${language.path}${file}`, html);
    }
    console.log(`Prerendered /${language.path} (${pages.length} pages)`);
  }
  await write("sitemap.xml", sitemap(languages));
  for (const { from, to, language } of moved)
    for (const { file } of pages)
      await write(
        `${from}${file}`,
        forwarding(`${to}${addressOf(file)}`, language),
      );
} finally {
  await server.close();
}
