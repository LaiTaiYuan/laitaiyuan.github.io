import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "vite";
import { codes, sizes } from "./a11y/codes.mjs";
import { moved, pages } from "./i18n-keys.mjs";

for (const route of [
  "index.html",
  "tools/index.html",
  "last-mile/index.html",
  "city/index.html",
  "card/index.html",
]) {
  const html = await readFile(`dist/${route}`, "utf8");
  assert(
    !/noindex|http-equiv="refresh"/i.test(html),
    `${route} must be indexable`,
  );
  assert.match(html, /<h1\b/);
  assert.match(html, /rel="canonical"/);
  assert.match(html, /name="description"/);
  assert.match(html, /<main\b/);
  const json = html.match(
    /<script type="application\/ld\+json">(.*?)<\/script>/s,
  );
  assert(json, `${route} has structured data`);
  const graph = JSON.parse(json[1])["@graph"];
  const person = graph.find((item) => item["@type"] === "Person");
  assert(person, `${route} describes the person`);
  assert.equal(person.name, "賴泰元", `${route} keys the person on 賴泰元`);
  assert(person.alternateName.includes("Leonard Lai"));
  assert(html.length > 15000, `${route} contains real rendered content`);
  // The name people search for must lead the title and description, and
  // appear in the readable body copy, not only in metadata.
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  const description = html.match(
    /<meta\s+name="description"\s+content="(.*?)"/s,
  )[1];
  assert(title.includes("賴泰元"), `${route} title names 賴泰元`);
  assert(
    description.startsWith("賴泰元"),
    `${route} description leads with 賴泰元`,
  );
  const body = html.slice(html.indexOf("<body"));
  assert(
    (body.match(/賴泰元/g) ?? []).length >= 3,
    `${route} body copy names 賴泰元`,
  );
}
const home = await readFile("dist/index.html", "utf8");
assert.match(home, /<title>賴泰元 /, "Homepage title leads with 賴泰元");
assert.match(
  home,
  /name="google-site-verification"/,
  "Homepage keeps the Search Console verification tag",
);
assert(
  (home.match(/賴泰元/g) ?? []).length >= 20,
  "Homepage names 賴泰元 throughout",
);
for (const content of [
  "賴泰元",
  "好理家在",
  "AWS Certified",
  "Aurora in July",
  "eGroupAI",
  "images/lion/base",
  "leonard-it-matters-2025.jpg",
])
  assert(home.includes(content), `Homepage includes ${content}`);
// The LAI islands prerender as readable HTML (map, guide and links); the
// three.js world is a separate chunk that only loads near the section.
assert(home.includes("這片群島"), "Homepage renders the LAI islands");
assert.equal(
  (home.match(/class="isl-entry"/g) ?? []).length,
  4,
  "The island guide lists four islands",
);
assert(!/islandWorld/.test(home), "The 3D islands load lazily");
// The work gallery is readable HTML with every product linked; its 3D sky is
// a separate chunk too.
for (const url of [
  "https://www.familyfinhealth.com/",
  "https://www.egroupai.com/zh-TW",
  "https://www.gooldays.com/",
  "https://lynkyou.com/",
  "https://www.micepass.com/",
])
  assert(home.includes(`href="${url}"`), `Homepage links to ${url}`);
assert(!/universeWorld/.test(home), "The 3D universe loads lazily");
assert(!/three\.module/.test(home), "three.js never blocks the first load");
// The tools street is a still picture with four signs until its model arrives.
assert(home.includes("tool-street-960.webp"), "Homepage shows the street");
assert(!/street\.bin|streetModel/.test(home), "The 3D street loads lazily");
for (const category of ["video", "code", "slides", "map"])
  assert(
    home.includes(`href="/tools/?category=${category}#collection"`),
    `The street's sign leads to the ${category} tools`,
  );
// The business card page: the LynkYou e-card first, the contact file second,
// and no personal phone number or email printed in the public HTML.
const card = await readFile("dist/card/index.html", "utf8");
assert(card.includes("存進通訊錄"), "Card page offers to save the contact");
assert(
  card.includes("egroupai.com/zh-TW/card/leonard-lai/contact.vcf"),
  "Card page links the official contact file",
);
assert(
  card.includes("AI Technical Program Manager"),
  "Card page names the role",
);
assert(
  card.includes('href="https://lynkyou.com/@leonard"') &&
    home.includes('href="https://lynkyou.com/@leonard"'),
  "Homepage and card page link the LynkYou e-card",
);
assert(/class="cd-qr"/.test(card), "Card page draws the QR code");
for (const [route, html] of [
  ["index.html", home],
  ["card/index.html", card],
])
  assert(
    !/09\d{2}-?\d{3}-?\d{3}|\+8869\d{8}|[\w.]+@egroupai\.com/.test(html),
    `${route} keeps the personal phone number and email off the page`,
  );
assert(home.includes('href="/card/"'), "Homepage links to the card page");
const sitemap = await readFile("dist/sitemap.xml", "utf8");
// Every page in every language: its own address, tied to the others.
const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true },
});
const { languages } = await server.ssrLoadModule("/src/languages.ts");
await server.close();
const site = "https://laitaiyuan.github.io/";
const pictures = new Set();
for (const { page: name, file } of pages) {
  const page = file.replace("index.html", "");
  for (const { id, path, dir, display } of languages) {
    const route = `${path}${file}`;
    const url = `${site}${path}${page}`;
    const html = await readFile(`dist/${route}`, "utf8");
    assert(html.includes(`<html lang="${id}"`), `${route} says its language`);
    assert.equal(/<html[^>]*dir="rtl"/.test(html), dir === "rtl", route);
    assert(
      html.includes(`<link rel="canonical" href="${url}"`),
      `${route} is its own canonical`,
    );
    for (const other of languages)
      assert(
        html.includes(
          `hreflang="${other.id}" href="${site}${other.path}${page}"`,
        ),
        `${route} points to ${other.id}`,
      );
    assert(
      html.includes(`hreflang="x-default" href="${site}${page}"`),
      `${route} has a default`,
    );
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${route} h1`);
    assert(html.includes("賴泰元"), `${route} keeps the Chinese name`);
    assert(
      !/noindex|undefined<|\{\d\}/.test(html.slice(html.indexOf("<body"))),
      `${route} renders cleanly`,
    );
    // An iPhone draws these letters as blue emoji: such marks are pictures here
    // (src/Marks.tsx)
    const text = html
      .slice(html.indexOf("<body"))
      .replace(/<(script|style)\b.*?<\/\1>|<[^>]+>/gs, " ");
    assert.doesNotMatch(
      text,
      /(?!\p{Emoji_Presentation}|[\d#*©®™])\p{Emoji}(?![\uFE0E\uFE0F])/u,
      `${route} has no letter that turns into an emoji`,
    );
    // Where a line may end inside a word, only the styles know it (Soft in
    // src/Rows.tsx): the names of buttons and links go by the words alone
    assert.doesNotMatch(
      html.slice(html.indexOf("<body")),
      /<wbr|&shy;|\u200b|\u00ad/,
      `${route} has whole words`,
    );
    JSON.parse(
      html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1],
    );
    assert(
      !/09\d{2}-?\d{3}-?\d{3}|\+8869\d{8}|[\w.]+@egroupai\.com/.test(html),
      `${route} keeps the personal phone number and email off the page`,
    );
    const messages = html.match(/i18n\/[\w.-]+\.js/)?.[0];
    assert.equal(Boolean(messages), id !== "zh-Hant", `${route} translations`);
    if (messages) await readFile(`dist/${messages}`);
    assert(sitemap.includes(`<loc>${url}</loc>`), `Sitemap lists ${url}`);
    // The look of the country: its theme has the last word among the styles,
    // its lettering is asked for, and its lion is what others see of it
    const styles = [...html.matchAll(/<link rel="stylesheet"[^>]*>/g)];
    assert.match(
      styles.at(-1)[0],
      new RegExp(`assets/theme-${id}-[\\w-]+\\.css"`),
      `${route} ends its styles with the theme of ${id}`,
    );
    assert(
      html.includes(`family=${display.split(":")[0].replaceAll(" ", "+")}`),
      `${route} asks for ${display}`,
    );
    if (name !== "card")
      assert.match(
        html,
        new RegExp(
          `property="og:image"\\s+content="${site}images/${route.includes("city/") ? "city/" : `world/${id}-`}share\\.jpg"`,
        ),
        `${route} shares a picture of its own`,
      );
    for (const [picture] of html.matchAll(/images\/world\/[\w-]+\.\w+/g))
      pictures.add(picture);
    // For those who listen to the page: what is in its pictures, and a way
    // past the header (WCAG 1.1.1, 2.4.1)
    assert.deepEqual(codes(html), [], `${route} passes the machine codes`);
    assert(
      html.includes('<a class="toolbox-skip" href="#'),
      `${route} lets people skip the header`,
    );
  }
}
for (const picture of pictures) await readFile(`dist/${picture}`);
// Addresses no longer in use lead on, and nothing sends anybody there
for (const { from, to } of moved) {
  assert(!sitemap.includes(`${site}${from}`), `Sitemap leaves out ${from}`);
  for (const { file } of pages) {
    const html = await readFile(`dist/${from}${file}`, "utf8");
    const address = `${to}${file.replace("index.html", "")}`;
    assert(
      html.includes(`<link rel="canonical" href="${site}${address}"`),
      `${from}${file} says where it is now`,
    );
    for (const way of ["location.replace(", 'content="0; url=', '<a href="'])
      assert(html.includes(way), `${from}${file} leads on`);
  }
}
for (const [, image] of sitemap.matchAll(/<image:loc>(.*?)<\/image:loc>/g))
  await readFile(`dist/${image.replace(site, "")}`);
const faq = JSON.parse(
  home.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1],
)["@graph"].find((item) => item["@type"] === "FAQPage");
for (const question of faq?.mainEntity ?? [])
  assert(home.includes(question.name), `Homepage shows "${question.name}"`);
assert(sitemap.includes("https://laitaiyuan.github.io/card/"));
assert(sitemap.includes("https://laitaiyuan.github.io/tools/"));
assert(sitemap.includes("https://laitaiyuan.github.io/last-mile/"));
const mile = await readFile("dist/last-mile/index.html", "utf8");
assert(mile.includes("我的人生"), "Last mile page renders its title");
assert(home.includes("last-mile/"), "Homepage links to the last mile page");
// LAI CITY says everything in words; the game and its models are only asked
// for once somebody presses play.
const city = await readFile("dist/city/index.html", "utf8");
assert.equal(
  (city.match(/id="mission-/g) ?? []).length,
  14,
  "The city page tells the story of every mission",
);
assert(home.includes('href="/city/"'), "Homepage links to LAI CITY");
assert(
  !/<(script|link)[^>]*(CityGame|three)/.test(city),
  "The city page does not load the game by itself",
);
const files = await readdir("dist", { recursive: true });
const bundles = await Promise.all(
  files
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFile(`dist/${file}`, "utf8")),
);
assert(
  bundles.some((code) => code.includes("leonardlai.goatcounter.com/count")),
  "Pages count visits on GoatCounter",
);
const lost = await readFile("dist/404.html", "utf8");
assert.deepEqual(codes(lost), [], "404.html passes the machine codes");
const styles = files.filter((file) => file.endsWith(".css"));
for (const [file, css] of [
  ["404.html", lost],
  ...(await Promise.all(
    styles.map(async (file) => [file, await readFile(`dist/${file}`, "utf8")]),
  )),
])
  assert.deepEqual(sizes(css), [], `${file} lets the letters grow`);
const socialImage = await readFile("dist/og-image.png");
assert.equal(socialImage.readUInt32BE(16), 1200, "Share image width");
assert.equal(socialImage.readUInt32BE(20), 630, "Share image height");
assert(
  !files.some((file) =>
    /(^|[/\\])(monthly|asr|technology|research)([/\\]|$)/i.test(file),
  ),
  "Only public site assets are shipped",
);
console.log(
  "Static content, identity, metadata, sitemap and public asset checks passed.",
);
