// Checks the built site against WCAG 2.2 AA in a real browser: every page in
// every language, each of which has its own colours, lettering and pictures.
//
//   npm run build
//   node scripts/a11y/check.mjs [check…] [language…] [page…] [phone|desktop]
//
// The checks, all of them unless some are named:
//
//   axe       axe-core's rules for WCAG 2.2 A and AA, with the language menu
//             closed and open, and its advice on headings and landmarks
//   contrast  text against what is behind it on the screen (contrast.mjs)
//   world     the same over the 3D world of the homepage and the last mile,
//             drawn in software here: slow
//   keys      Tab from the first to the last control: each shows its focus,
//             none is hidden under something fixed, the order follows the page
//   reflow    320 px wide, which is 400% on a 1280 px screen, and with the
//             text spacing of 1.4.12: nothing scrolls sideways or is cut off
//
// Needs Playwright and axe-core, which the site itself does not (NODE_PATH).
// DIST=<folder> checks a copy, so that the next build can go on meanwhile.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createServer, preview } from "vite";
import { compare, lettersOff, nothingOver, readTexts } from "./contrast.mjs";
import { cutOff, tabThrough } from "./use.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../..", import.meta.url));
const pages = { home: "", tools: "tools/", card: "card/", mile: "last-mile/" };
const checks = ["axe", "contrast", "world", "keys", "reflow"];
const screens = {
  desktop: { width: 1366, height: 768 },
  phone: { width: 390, height: 844 },
};

const asked = process.argv.slice(2);
const pick = (all) => {
  const named = all.filter((name) => asked.includes(name));
  return named.length ? named : all;
};
const dev = await createServer({
  root,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});
const { languages } = await dev.ssrLoadModule("/src/languages.ts");
await dev.close();
const site = await preview({
  root,
  logLevel: "error",
  build: { outDir: process.env.DIST ?? "dist" },
  preview: { port: 5196, host: "127.0.0.1" },
});
const [origin] = site.resolvedUrls.local;
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

// A visitor who has been everywhere, so that nothing on offer covers the page
const everywhere = JSON.stringify(languages.map(({ id }) => id));
async function open(language, page, screen, world = false) {
  const { width, height } = screens[screen] ?? screen;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: screen === "phone",
    isMobile: screen === "phone",
    deviceScaleFactor: 1,
    reducedMotion: world ? "no-preference" : "reduce",
  });
  await context.addInitScript(
    ([passport, id, world]) => {
      localStorage.setItem("language", id);
      localStorage.setItem("passport", passport);
      if (!world) return;
      // Frames come by order: drawn in software they take their time, and
      // nothing may move while a picture is taken
      const next = requestAnimationFrame.bind(window);
      let waiting = [];
      window.__still = false;
      window.__frames = 0;
      window.requestAnimationFrame = (draw) =>
        next((time) => {
          if (window.__still) return waiting.push(draw);
          window.__frames++;
          draw(time);
        });
      window.__go = () => {
        window.__still = false;
        for (const draw of waiting) next(draw);
        waiting = [];
      };
      // Lets the 3D start without a graphics card
      for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) {
        const { getParameter } = kind.prototype;
        kind.prototype.getParameter = function (name) {
          const value = getParameter.call(this, name);
          return typeof value === "string" && /swiftshader/i.test(value)
            ? "ANGLE"
            : value;
        };
      }
      const { getContext } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        return getContext.call(
          this,
          kind,
          options && { ...options, failIfMajorPerformanceCaveat: false },
        );
      };
    },
    [everywhere, language.id, world],
  );
  const tab = await context.newPage();
  await tab.goto(`${origin}${language.path}${pages[page]}`, {
    waitUntil: "load",
  });
  // Fonts come from elsewhere, and may never arrive
  await tab.evaluate(() =>
    Promise.race([
      document.fonts.ready.then(() => {}),
      new Promise((done) => setTimeout(done, 8000)),
    ]),
  );
  if (world) {
    if (page === "home")
      await tab.waitForSelector(".uv.is-live", { timeout: 60000 });
    await tab.waitForTimeout(6000);
    // Entrances are over at once from here on (still.ts)
    await tab.evaluate(() => {
      document.documentElement.dataset.motion = "off";
    });
  }
  await tab.waitForTimeout(300);
  return { tab, close: () => context.close() };
}

const problems = [];
let done = 0;
const report = (check, where, what) => problems.push({ check, where, what });

const desk = await browser.newPage(); // where pictures are compared
async function contrast(language, page, screen, world) {
  const { tab, close } = await open(language, page, screen, world);
  const worst = new Map();
  let texts = 0;
  let seen = 0;
  const read = async (y, over) => {
    const list = await tab.evaluate(readTexts, over);
    if (!list.length) return;
    const shot = () =>
      tab.screenshot({ type: "png", timeout: 60000, animations: "disabled" });
    const cover = over ? null : await tab.addStyleTag({ content: nothingOver });
    const before = await shot();
    const style = await tab.addStyleTag({ content: lettersOff });
    const after = await shot();
    for (const node of [style, cover])
      await node?.evaluate((node) => node.remove());
    const found = await desk.evaluate(compare, [
      before.toString("base64"),
      after.toString("base64"),
      list,
      1,
    ]);
    for (const item of found) {
      texts++;
      if (item.ratio === null) {
        if (process.env.VERBOSE > 1)
          console.log("  not seen", item.name, item.text);
        continue;
      }
      seen++;
      const least = item.large ? 3 : 4.5;
      if (item.ratio >= least - 0.005) continue;
      const known = worst.get(item.name);
      if (!known || known.ratio > item.ratio)
        worst.set(item.name, {
          ...item,
          y: y + item.rects.top,
          count: (known?.count ?? 0) + 1,
        });
      else known.count++;
    }
  };
  // From top to bottom; in 3D from one section to the next, for the time it takes
  const places = await tab.evaluate((world) => {
    const high = innerHeight;
    const end = document.documentElement.scrollHeight - high;
    const list = [0];
    if (world)
      for (const part of document.querySelectorAll(
        "main section, .uv-work, .lp-story-chapter, .mile-stop, footer",
      )) {
        const { top, height } = part.getBoundingClientRect();
        const y = top + scrollY - Math.max(90, (high - height) / 2);
        if (y - list.at(-1) > high * 0.4) list.push(y);
      }
    else for (let y = high * 0.88; y < end; y += high * 0.88) list.push(y);
    if (end - list.at(-1) > 40) list.push(end);
    return list.map((y) => Math.round(Math.min(y, end)));
  }, world);
  for (const [step, y] of places.entries()) {
    await tab.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    if (world) {
      await tab.evaluate(async () => {
        window.__go();
        const from = window.__frames;
        const began = performance.now();
        while (window.__frames < from + 8 && performance.now() - began < 2500)
          await new Promise((done) => setTimeout(done, 60));
        window.__still = true;
      });
    }
    await tab.waitForTimeout(180);
    await read(y, false);
    // The header at the top, and as it is further down the page
    if (step < 2) await read(y, true);
  }
  await close();
  for (const [name, item] of worst)
    report(
      world ? "world" : "contrast",
      `${language.id} ${page} ${screen}`,
      `${item.ratio.toFixed(2)} (middle ${item.middle.toFixed(1)}, needs ${item.large ? 3 : 4.5}) ×${item.count}  ${name}  “${item.text}”  y ${item.y}  ${item.color}`,
    );
  return `${seen}/${texts} texts`;
}

const axeSource = () =>
  readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
async function axe(language, page, screen) {
  const { tab, close } = await open(language, page, screen);
  await tab.evaluate(axeSource());
  const run = async (state) => {
    const { violations } = await tab.evaluate(() =>
      window.axe.run(document, {
        runOnly: [
          "wcag2a",
          "wcag2aa",
          "wcag21a",
          "wcag21aa",
          "wcag22aa",
          "best-practice",
        ],
        // Measured on the screen instead (contrast.mjs)
        rules: { "color-contrast": { enabled: false } },
      }),
    );
    for (const { id, nodes, help } of violations)
      report(
        "axe",
        `${language.id} ${page} ${screen}${state}`,
        `${id}: ${help} ×${nodes.length}  ${nodes[0].target.join(" ")}  ${(nodes[0].failureSummary ?? "").split("\n")[1] ?? ""}`,
      );
  };
  await run("");
  await tab.click(".lang summary");
  await tab.waitForTimeout(200);
  await run(" (menu open)");
  await close();
  return "";
}

async function keys(language, page, screen) {
  const { tab, close } = await open(language, page, screen);
  const { stops, faults } = await tabThrough(tab, desk);
  await close();
  for (const fault of faults)
    report("keys", `${language.id} ${page} ${screen}`, fault);
  return `${stops} stops`;
}

async function reflow(language, page) {
  for (const spaced of [false, true]) {
    const { tab, close } = await open(language, page, {
      width: spaced ? 390 : 320,
      height: 700,
    });
    for (const fault of await cutOff(tab, spaced))
      report(
        "reflow",
        `${language.id} ${page} ${spaced ? "390 spaced" : "320"}`,
        fault,
      );
    await close();
  }
  return "";
}

const jobs = [];
const chosen = languages.filter(
  ({ id }) =>
    !languages.some((l) => asked.includes(l.id)) || asked.includes(id),
);
for (const check of pick(checks))
  for (const language of chosen)
    for (const page of pick(Object.keys(pages)))
      for (const screen of check === "reflow"
        ? ["narrow"]
        : pick(Object.keys(screens))) {
        if (check === "world" && !["home", "mile"].includes(page)) continue;
        const task = { axe, contrast, keys, reflow }[check];
        jobs.push({
          label: `${check} ${language.id} ${page} ${screen}`,
          run: () =>
            check === "world"
              ? contrast(language, page, screen, true)
              : task(language, page, screen),
        });
      }
const began = Date.now();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (jobs.length) {
      const { label, run } = jobs.shift();
      try {
        const note = await run();
        done++;
        if (process.env.VERBOSE) console.log(label, note);
      } catch (error) {
        report("broken", label, String(error).split("\n")[0]);
      }
    }
  }),
);
await browser.close();
await new Promise((ended) => site.httpServer.close(ended));
for (const { check, where, what } of problems)
  console.log(`${check}  ${where}  ${what}`);
console.log(
  `${done} checks in ${Math.round((Date.now() - began) / 1000)} s, ${problems.length} problems`,
);
process.exit(problems.length ? 1 : 0);
