// Writes every page in every language after `vite build`:
//
//   dist/index.html, dist/tools/…           Traditional Chinese, the original
//   dist/en/index.html, dist/en/tools/…     and so on for src/languages.ts
//   dist/i18n/<language>-<page>.<hash>.js   the texts that page needs
//   dist/sitemap.xml                        all of them, tied by hreflang
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { createServer } from "vite";
import { pages, readMessages, textsFrom, translateHead } from "./i18n-keys.mjs";

const site = "https://laitaiyuan.github.io/";
const base = process.env.PAGES_BASE_PATH || "/";

// Region codes people's browsers and Google also use for the two scripts
const alsoFor = { "zh-Hant": ["zh-TW", "zh-HK"], "zh-Hans": ["zh-CN"] };
// These have their own shapes for the characters Chinese also uses, so their
// font replaces Noto Sans TC instead of joining it.
const ownCharacters = new Set(["zh-Hans", "ja", "ko"]);

const escapeHtml = (text) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const inScript = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const addressOf = (file) => file.replace(/index\.html$/, "");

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
  if (language.font)
    head = head.replace(
      /family=Noto\+Sans\+TC(:wght@[\d;]+)/g,
      (chinese, weights) => {
        const own = `family=${language.font.replaceAll(" ", "+")}${weights}`;
        return ownCharacters.has(language.id) ? own : `${own}&${chinese}`;
      },
    );
  return messages
    ? translateHead(head, (text) => escapeHtml(messages[text] ?? text))
    : head;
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

async function write(file, content) {
  const path = resolve("dist", file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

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
      html = html.replace(
        '<div id="root"></div>',
        () => `<div id="root">${render(page)}</div>`,
      );
      await write(`${language.path}${file}`, html);
    }
    console.log(`Prerendered /${language.path} (${pages.length} pages)`);
  }
  await write("sitemap.xml", sitemap(languages));
} finally {
  await server.close();
}
