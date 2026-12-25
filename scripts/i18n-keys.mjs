// Which texts each page needs in translation. Follows the imports from a
// page's entry, dynamic ones included, and collects the first argument of every
// t("…") it meets, plus the Chinese in the JSON that goes through tAll().
//
//   node scripts/i18n-keys.mjs         checks src/locales against the source
//   node scripts/i18n-keys.mjs --list  prints every text once, as JSON
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const chinese = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
const translatedJson = new Set(["toolbox.json", "toolboxReleaseNotes.json"]);

// `updated` and `images` go into the sitemap: change the date when the page's
// content changes.
export const pages = [
  {
    page: "home",
    file: "index.html",
    entry: "src/main.tsx",
    updated: "2026-12-23",
    images: [
      "og-image.png",
      "images/leonard-it-matters-2025.jpg",
      "images/leonard-card-portrait.jpg",
    ],
  },
  {
    page: "tools",
    file: "tools/index.html",
    entry: "src/tools-main.tsx",
    updated: "2026-12-23",
    images: ["og-image.png"],
  },
  {
    page: "lastMile",
    file: "last-mile/index.html",
    entry: "src/last-mile-main.tsx",
    updated: "2026-12-23",
    images: ["og-image.png"],
  },
  {
    page: "city",
    file: "city/index.html",
    entry: "src/city-main.tsx",
    updated: "2026-12-25",
    images: ["images/city/share.jpg", "images/city/poster-1600.webp"],
  },
  {
    page: "card",
    file: "card/index.html",
    entry: "src/card-main.tsx",
    updated: "2026-12-23",
    images: ["og-card.png"],
  },
];

// Languages the site no longer has, and the one that takes their readers in:
// their addresses may still be in a chat, a bookmark or a search result.
export const moved = [{ from: "zh-hans/", to: "", language: "zh-Hant" }];

function jsonTexts(value, texts) {
  if (typeof value === "string") {
    if (chinese.test(value)) texts.add(value);
  } else if (value && typeof value === "object")
    for (const item of Object.values(value)) jsonTexts(item, texts);
}

function find(from, name) {
  const path = resolve(dirname(from), name);
  return [path, `${path}.ts`, `${path}.tsx`].find(
    (file) => /\.(tsx?|json)$/.test(file) && existsSync(file),
  );
}

// The emoji in them, each of which src/emoji.ts has a name for
const emoji = /\p{Emoji_Presentation}|\p{Emoji}\uFE0F/gu;
const emojiUsed = new Set();

export function textsFrom(entry) {
  const texts = new Set();
  const seen = new Set();
  const read = (file) => {
    if (!file || seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    if (file.endsWith(".json")) {
      if (translatedJson.has(file.split(/[\\/]/).pop()))
        jsonTexts(JSON.parse(code), texts);
      return;
    }
    const tree = ts.createSourceFile(
      file,
      code,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const visit = (node) => {
      if (ts.isStringLiteralLike(node) || ts.isJsxText(node))
        for (const [mark] of node.text.matchAll(emoji)) emojiUsed.add(mark);
      if (ts.isImportDeclaration(node))
        read(find(file, node.moduleSpecifier.text));
      if (ts.isCallExpression(node)) {
        const [first] = node.arguments;
        if (first && ts.isStringLiteralLike(first)) {
          if (node.expression.kind === ts.SyntaxKind.ImportKeyword)
            read(find(file, first.text));
          else if (node.expression.getText() === "t") texts.add(first.text);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  };
  read(resolve(root, entry));
  // The curated notes are not imported: the daily sync copies them into the
  // releases the tools page shows.
  if (entry.includes("tools-main"))
    read(resolve(root, "src/data/toolboxReleaseNotes.json"));
  return texts;
}

// The title and descriptions in a page's <head>
const headPattern = /(<title>)([^<]*)(<\/title>)|(content=")([^"]*)(")/g;
export function translateHead(html, translate) {
  return html.replace(headPattern, (all, a, title, b, c, content, d) => {
    const text = title ?? content;
    return chinese.test(text) ? `${a ?? c}${translate(text)}${b ?? d}` : all;
  });
}

export function allTexts() {
  const texts = new Set();
  for (const { file } of pages)
    translateHead(readFileSync(resolve(root, file), "utf8"), (text) => {
      texts.add(text);
      return text;
    });
  for (const { entry } of pages)
    for (const text of textsFrom(entry)) texts.add(text);
  for (const text of textsFrom("src/entry-server.tsx")) texts.add(text);
  return texts;
}

export function readMessages(id) {
  return JSON.parse(
    readFileSync(resolve(root, `src/locales/${id}.json`), "utf8"),
  );
}

// Texts a language may leave empty, because the words before already say them:
// 一點一點 and 拼起來的。 are one phrase in "dot by dot."
const optional = new Set(["拼起來的。"]);

const holes = (text) => [...new Set(text.match(/\{\d\}/g) ?? [])].sort().join();

// Every text translated, none left over, every value still in its sentence
export function problemsIn(messages, texts = allTexts()) {
  const problems = [];
  for (const text of texts) {
    if (messages[text] === "" && optional.has(text)) continue;
    if (!messages[text]) problems.push(`missing: ${text}`);
    else if (holes(text) !== holes(messages[text]))
      problems.push(`values differ: ${text} → ${messages[text]}`);
  }
  for (const text of Object.keys(messages))
    if (!texts.has(text)) problems.push(`no longer used: ${text}`);
  return problems;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const texts = allTexts();
  if (process.argv.includes("--list"))
    console.log(JSON.stringify([...texts], null, 1));
  else {
    const source = readFileSync(resolve(root, "src/languages.ts"), "utf8");
    const ids = [...source.matchAll(/\bid: "([^"]+)"/g)].map(([, id]) => id);
    for (const id of ids.slice(1)) {
      const problems = existsSync(resolve(root, `src/locales/${id}.json`))
        ? problemsIn(readMessages(id), texts)
        : ["no file"];
      if (problems.length) process.exitCode = 1;
      console.log(`${id}: ${problems.length ? problems.join("\n  ") : "ok"}`);
    }
    const named = readFileSync(resolve(root, "src/emoji.ts"), "utf8");
    for (const mark of emojiUsed)
      if (!named.includes(`"${mark}": t(`)) {
        process.exitCode = 1;
        console.log(`src/emoji.ts has no name for ${mark}`);
      }
  }
}
