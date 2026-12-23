// Takes the pictures of the lion abroad that the pages show outside their 3D
// world, after a change to src/worlds, src/studioModel.ts or a theme:
//
//   node scripts/worlds/shoot.mjs [desks|figures|cards|shares] [language…]
//
// writes to public/images/world/, for every language of src/languages.ts:
//
//   desks    <language>-desk-1200.webp and -640.webp, the desk on its island on
//            a transparent ground: in its place on the homepage until the 3D
//            version is ready, and where there is none
//   figures  <language>.webp and <language>-small.webp, the lion from the
//            belt up in its local clothes, on a transparent ground
//   cards    <language>-card.webp, the desk and the landmarks behind it, for
//            the wall of postcards on the homepage
//   shares   <language>-share.jpg, 1200 × 630, the first screen of the
//            homepage, for links that are shared
//
// Needs Playwright, which the site itself does not.
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../..", import.meta.url));
const out = `${root}/public/images/world`;
const kinds = ["desks", "figures", "cards", "shares"];
const asked = process.argv.slice(2);
const wanted = kinds.filter((kind) => asked.includes(kind));
const doing = wanted.length ? wanted : kinds;
const only = asked.filter((word) => !kinds.includes(word));

const server = await createServer({
  root,
  logLevel: "warn",
  server: { port: 5198, host: "127.0.0.1" },
});
await server.listen();
const { languages } = await server.ssrLoadModule("/src/languages.ts");
// Chromium draws WebGL without a graphics card when it is told to
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

// A globe is taller than a city: as much more of the picture above and below
// (src/themes/ru.css puts it in its place, src/Home.tsx knows its height)
const room = { ru: { over: 30, under: 228 } };

async function save(name, bytes) {
  await writeFile(`${out}/${name}`, bytes);
  console.log(`${name}  ${Math.round(bytes.length / 1024)} KB`);
}

async function stage({ id }) {
  const tab = await browser.newPage();
  tab.on("pageerror", (error) => console.error(id, error));
  await tab.goto(`http://127.0.0.1:5198/scripts/worlds/stage.html?lang=${id}`);
  await tab.waitForFunction("window.ready", null, { timeout: 120000 });
  const take = async (name, how, view) => {
    const url = await tab.evaluate(
      ([how, view]) => window[how](view),
      [how, view],
    );
    await save(name, Buffer.from(url.split(",")[1], "base64"));
  };
  // The card first: for the figure everything but the lion is cut away
  if (doing.includes("cards"))
    await take(`${id}-card.webp`, "shot", {
      w: 360,
      h: 450,
      box: 450,
      x: 176,
      y: 268,
      turn: -0.16,
      nod: 0.02,
      ratio: 2,
      out: 1,
      type: "image/webp",
    });
  if (doing.includes("desks")) {
    await take(`${id}-desk-1200.webp`, "desk", { ...room[id] });
    await take(`${id}-desk-640.webp`, "desk", {
      to: 640,
      quality: 0.78,
      ...room[id],
    });
  }
  if (doing.includes("figures")) {
    await take(`${id}.webp`, "lion", {});
    await take(`${id}-small.webp`, "lion", {
      w: 144,
      h: 144,
      size: 5.5,
      x: 0.45,
      y: 3.25,
    });
  }
  await tab.close();
}

// The page as it is, without what only makes sense on a screen
async function share({ id, path }) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 756 },
    deviceScaleFactor: 1200 / 1440,
  });
  await context.addInitScript(() => {
    // The world does not start on a software renderer unless it is told to
    window.__anyRenderer = true;
    try {
      localStorage.setItem("language", "zh-Hant");
    } catch {
      // The page asks which language is meant; nobody will see the answer
    }
  });
  const tab = await context.newPage();
  tab.on("pageerror", (error) => console.error(id, error));
  await tab.goto(`http://127.0.0.1:5198/${path}`);
  await tab.addStyleTag({
    content: `.lp-header, .lp-hero .lp-actions, .lp-where, .lang-landed,
      .lp-art-foot, .motion-toggle { display: none !important }
      .lp-hero-stage, .lp-hero-grid { height: 756px !important;
        min-height: 0 !important; padding-block: 0 !important }
      .lp-hero-grid { align-items: center }
      .lp-hero-art { translate: 0 -24px }`,
  });
  await tab.waitForSelector(".uv.is-live", { timeout: 120000 });
  await tab.waitForTimeout(9000);
  await save(
    `${id}-share.jpg`,
    await tab.screenshot({ type: "jpeg", quality: 84 }),
  );
  await context.close();
}

try {
  await mkdir(out, { recursive: true });
  const jobs = languages
    .filter(({ id }) => !only.length || only.includes(id))
    .flatMap((language) => [
      ...(doing.some((kind) => kind !== "shares")
        ? [() => stage(language)]
        : []),
      ...(doing.includes("shares") ? [() => share(language)] : []),
    ]);
  const work = async () => {
    while (jobs.length) await jobs.shift()();
  };
  await Promise.all([work(), work(), work()]);
} finally {
  await browser.close();
  await server.close();
}
