import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import { languages } from "./src/languages";

const root = fileURLToPath(new URL(".", import.meta.url));

// The dev server has every language too, at the addresses the built site has:
// /en/, /ja/tools/… (there, scripts/prerender.mjs writes the pages).
function devLanguages(): Plugin {
  const of = (url = "") =>
    languages.find(({ path }) => path && url.startsWith(`/${path}`));
  return {
    name: "dev-languages",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, _, next) => {
        const language = of(request.url);
        if (language)
          request.url = request.url!.slice(language.path.length) || "/";
        next();
      });
    },
    transformIndexHtml(html, { originalUrl }) {
      const { id, dir, path, display } = of(originalUrl) ?? languages[0];
      const messages = path
        ? readFileSync(`${root}/src/locales/${id}.json`, "utf8")
        : "{}";
      // The theme is imported after the app, whose styles it dresses up
      return html
        .replace(/<html[^>]*>/, `<html lang="${id}" dir="${dir ?? "ltr"}">`)
        .replace(
          "</head>",
          `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${display.replaceAll(" ", "+")}&display=swap" />
          <script>globalThis.__i18n = { lang: "${id}", messages: ${messages} }</script></head>`,
        )
        .replace(
          "</body>",
          `<script type="module">import "/src/themes/${id}.css";</script></body>`,
        );
    },
  };
}

// The styles are written in px and reach the browser in rem, their breakpoints
// in em: larger letters set in the browser make the whole page larger, exactly
// as zooming does (WCAG 1.4.4; CS2140401C of Taiwan's 網站無障礙規範).
const inEms = (text: string, unit: string) =>
  text.replace(
    /(url\([^)]*\)|"[^"]*"|'[^']*')|(\d*\.?\d+)px\b/g,
    (_, kept, size) => kept ?? `${Number(size) / 16}${unit}`,
  );

export default defineConfig({
  base: process.env.PAGES_BASE_PATH || "/",
  plugins: [react(), devLanguages()],
  css: {
    postcss: {
      plugins: [
        {
          postcssPlugin: "lengths-in-ems",
          Declaration(rule) {
            rule.value = inEms(rule.value, "rem");
          },
          AtRule: {
            media(rule) {
              rule.params = inEms(rule.params, "em");
            },
          },
        },
      ],
    },
  },
  build: {
    // three.js (about 590 kB) is a chunk of its own: the homepage's 3D world
    // asks for it after the first paint, the LAI islands near their section.
    // Every chunk on the initial page load stays far below this.
    chunkSizeWarningLimit: 700,
    // Tells scripts/prerender.mjs where each language's theme went
    manifest: true,
    rollupOptions: {
      input: {
        ...Object.fromEntries(
          languages.map(({ id }) => [
            `theme-${id}`,
            path.join(root, `src/themes/${id}.css`),
          ]),
        ),
        home: path.join(root, "index.html"),
        tools: path.join(root, "tools/index.html"),
        lastMile: path.join(root, "last-mile/index.html"),
        city: path.join(root, "city/index.html"),
        card: path.join(root, "card/index.html"),
      },
    },
  },
});
