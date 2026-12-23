// Checks the built site against WCAG 2.2 AA in a real browser: every page in
// every language, each of which has its own colours, lettering and pictures.
//
//   npm run build
//   node scripts/a11y/check.mjs [check…] [language…] [page…] [screen…]
//
// The checks, all of them unless some are named:
//
//   axe       axe-core's rules for WCAG 2.2 A and AA, with the language menu
//             closed and open, and its advice on headings and landmarks
//   contrast  text, and controls that are only an icon, against what is behind
//             them on the screen (contrast.mjs)
//   states    the same again with the mouse over everything, and the text of
//             the controls with everything switched on and unfolded
//   world     the same over the 3D world of the homepage and the last mile,
//             drawn in software here: slow
//   sky       every line of the homepage at every height of the screen, over a
//             photo of its 3D sky: what hangs there (a moon, clouds, lanterns)
//             comes past behind each of them as the page scrolls
//   keys      Tab from the first to the last control: each shows its focus,
//             none is hidden under something fixed, the order follows the page
//   reflow    320 px wide, which is 400% on a 1280 px screen, and with the
//             text spacing of 1.4.12: nothing scrolls sideways or is cut off
//   pause     with the button in the corner pressed nothing moves by itself
//             any more, from the top of the page to its end
//
// An error that a page throws on the way counts as a problem as well.
//
// The screens are a desktop and a phone; a tablet, where the layouts change
// over, only when it is named.
//
// With the word 3d, axe, keys and pause go through the 3D version of the
// homepage and the last mile instead of the flat one; it has controls of its
// own.
//
// Needs Playwright and axe-core, which the site itself does not (NODE_PATH).
// DIST=<folder> checks a copy, so that the next build can go on meanwhile.
// STEPS=2 measures the contrast of the first two screens of a page only.
// VERBOSE=1 tells how it goes, and each problem as it is found.
// WORKERS=2 opens two pages at a time instead of four: the 3D takes memory.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createServer, preview } from "vite";
import { compare, lettersOff, nothingOver, readTexts } from "./contrast.mjs";
import { cutOff, differ, tabThrough } from "./use.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../..", import.meta.url));
const pages = { home: "", tools: "tools/", card: "card/", mile: "last-mile/" };
const checks = [
  "axe",
  "contrast",
  "states",
  "sky",
  "world",
  "keys",
  "reflow",
  "pause",
];
const screens = {
  desktop: { width: 1366, height: 768 },
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
};

const asked = process.argv.slice(2);
const live = asked.includes("3d");
const pick = (all) => {
  const named = all.filter((name) => asked.includes(name));
  return named.length ? named : all;
};
const dev = await createServer({
  root,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true },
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
async function open(language, page, screen, world = false, lively = false) {
  const { width, height } = screens[screen] ?? screen;
  const touched = screen === "phone" || screen === "tablet";
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touched,
    isMobile: touched,
    deviceScaleFactor: 1,
    reducedMotion: world || lively ? "no-preference" : "reduce",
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
  tab.on("pageerror", ({ message }) =>
    report("broken", `${language.id} ${page} ${width}px`, message),
  );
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
    await tab.waitForSelector(".uv.is-live, .mile-film.is-solid", {
      timeout: 60000,
    });
    await tab.waitForTimeout(6000);
    // Entrances are over at once from here on (still.ts)
    if (!lively)
      await tab.evaluate(() => {
        document.querySelector(".motion-toggle").click();
      });
  }
  await tab.waitForTimeout(300);
  const desk = await browser.newPage(); // where pictures are compared
  const close = () => Promise.all([desk.close(), context.close()]);
  return { tab, desk, close };
}

const problems = [];
let done = 0;
function report(check, where, what) {
  problems.push({ check, where, what });
  if (process.env.VERBOSE) console.log(`  ${check}  ${where}  ${what}`);
}

// From top to bottom, before the sky in small steps; in 3D from one section to
// the next, for the time it takes. The last mile is one tall section: a stop
// for each of its scenes.
const placesOn = (tab, way) =>
  tab.evaluate((way) => {
    const high = innerHeight;
    const end = document.documentElement.scrollHeight - high;
    const list = [0];
    const add = (y) => y - list.at(-1) > high * 0.4 && list.push(y);
    if (way !== "world") {
      const step = way === "sky" ? 140 : high * 0.88;
      for (let y = step; y < end; y += step) list.push(y);
    } else {
      const film = document.querySelector(".mile-film");
      if (film) {
        const { top, height } = film.getBoundingClientRect();
        const scenes = film.querySelectorAll(".mile-stop").length + 2;
        for (let i = 0; i <= scenes; i++)
          add(top + scrollY + ((height - high) * i) / scenes);
      }
      for (const part of document.querySelectorAll(
        "main section:not(.mile-film), .uv-work, .lp-story-chapter, footer",
      )) {
        const { top, height } = part.getBoundingClientRect();
        add(top + scrollY - Math.max(90, (high - height) / 2));
      }
    }
    if (end - list.at(-1) > 40) list.push(end);
    return list.map((y) => Math.round(Math.min(y, end)));
  }, way);

const controls = "a, button, summary, label";
async function pose(tab, state) {
  // The buttons on the islands' stage are there with the 3D only
  await tab.evaluate(() => {
    for (const part of document.querySelectorAll(".isl-board, .isl-stage"))
      part.dataset.live = "";
  });
  if (state === "hover") {
    const devtools = await tab.context().newCDPSession(tab);
    await devtools.send("DOM.enable");
    await devtools.send("CSS.enable");
    const { root } = await devtools.send("DOM.getDocument", { depth: 0 });
    const { nodeIds } = await devtools.send("DOM.querySelectorAll", {
      nodeId: root.nodeId,
      selector: "body :not(svg *)",
    });
    await Promise.all(
      nodeIds.map((nodeId) =>
        devtools.send("CSS.forcePseudoState", {
          nodeId,
          forcedPseudoClasses: ["hover"],
        }),
      ),
    );
    return;
  }
  await tab.evaluate(async () => {
    const press = async (name) => {
      document.querySelector(name)?.click();
      await new Promise((done) => setTimeout(done, 150));
    };
    await press('.isl-entry[data-island="i"] h3 button');
    await press('.isl-entry[data-island="i"] .isl-zoom');
    for (const fold of document.querySelectorAll("details:not(.lang)"))
      fold.open = true;
    for (const toggle of document.querySelectorAll("[aria-pressed]"))
      toggle.setAttribute("aria-pressed", "true");
    for (const link of document.querySelectorAll('header nav a[href^="#"]'))
      link.setAttribute("aria-current", "true");
  });
}

// The sky of a country by itself, without what stands in it
async function photo(language, screen) {
  const { tab, close } = await open(language, "home", screen, true);
  await tab.addStyleTag({
    content: `.uv-content, .uv-content *, .lp-header, .motion-toggle
      { visibility: hidden !important }`,
  });
  await tab.evaluate(() => {
    const { top } = document
      .querySelector(".lp-islands")
      .getBoundingClientRect();
    scrollTo({ top: top + scrollY - 60, behavior: "instant" });
  });
  await tab.waitForTimeout(1600);
  const shot = await tab.screenshot({ type: "png", timeout: 60000 });
  await close();
  return shot.toString("base64");
}

// `way`: how the page is looked at. "contrast" flat, "world" in 3D, "sky"
// before the photo of a sky, "hover" or "on" in a state of its controls.
async function contrast(language, page, screen, way) {
  const state = way === "hover" || way === "on";
  const sky = way === "sky" && (await photo(language, screen));
  const world = way === "world";
  const { tab, desk, close } = await open(language, page, screen, world);
  if (state) await pose(tab, way);
  if (sky) {
    // As it is in 3D, with the photo in the place of the canvas
    await tab.evaluate(() =>
      document.querySelector(".uv").classList.add("is-live"),
    );
    await tab.addStyleTag({
      content: `html, body, .is-home, .uv { background: none !important }
        body::before { content: ""; position: fixed; inset: 0; z-index: -1;
          background: url(data:image/png;base64,${sky}) 0 0 / 100% 100% }`,
    });
  }
  const worst = new Map();
  let texts = 0;
  let seen = 0;
  const read = async (y, over) => {
    const list = await tab.evaluate(readTexts, {
      over,
      within: way === "on" ? controls : null,
    });
    if (!list.length) return;
    const take = () =>
      tab.screenshot({ type: "png", timeout: 60000, animations: "disabled" });
    const shot = () => take().catch(take); // a font that is long in coming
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
  const places = await placesOn(tab, way);
  for (const [step, y] of places
    .slice(0, Number(process.env.STEPS) || undefined)
    .entries()) {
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
    await tab.waitForTimeout(sky ? 30 : 180);
    await read(y, false);
    // The header at the top, and as it is further down the page
    if (step < 2 && !sky) await read(y, true);
  }
  await close();
  for (const [name, item] of worst)
    report(
      state ? "states" : way,
      `${language.id} ${page} ${screen}${state ? ` (${way})` : ""}`,
      `${item.ratio.toFixed(2)} (middle ${item.middle.toFixed(1)}, needs ${item.large ? 3 : 4.5}) ×${item.count}  ${name}  “${item.text}”  y ${item.y}  ${item.color}`,
    );
  return `${seen}/${texts} texts`;
}

const axeSource = () =>
  readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
async function axe(language, page, screen) {
  const { tab, close } = await open(language, page, screen, live);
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
  // The menu is over the page, not under what stands on it
  const covered = await tab.evaluate(
    () =>
      [...document.querySelectorAll(".lang li a")].filter((link) => {
        const { left, top, width, height } = link.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        return (
          y < innerHeight && !link.contains(document.elementFromPoint(x, y))
        );
      }).length,
  );
  if (covered)
    report(
      "axe",
      `${language.id} ${page} ${screen} (menu open)`,
      `${covered} languages lie under the page`,
    );
  await close();
  return "";
}

async function states(language, page, screen) {
  // Nothing hovers over a phone
  const all = screen === "desktop" ? ["hover", "on"] : ["on"];
  const notes = [];
  for (const state of all)
    notes.push(await contrast(language, page, screen, state));
  return notes.join(", ");
}

async function keys(language, page, screen) {
  const { tab, desk, close } = await open(language, page, screen, live);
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

// Pictures of each place, some frames apart, until two are the same
async function pause(language, page, screen) {
  const { tab, desk, close } = await open(language, page, screen, live, true);
  const where = `${language.id} ${page} ${screen}`;
  const told = new Set();
  const shot = async () =>
    (await tab.screenshot({ type: "png", timeout: 60000 })).toString("base64");
  // A machine without a graphics card needs its time for a dozen frames
  const wait = async () => {
    await tab.evaluate(
      (left) =>
        new Promise((done) => {
          const next = () => (left-- ? requestAnimationFrame(next) : done());
          next();
        }),
      12,
    );
    await tab.waitForTimeout(1000);
  };
  await tab.click(".motion-toggle");
  const places = await placesOn(tab, live ? "world" : "contrast");
  for (const y of places) {
    await tab.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    // Whatever follows the scroll bar arrives, at its own pace
    let last = await shot();
    let moved;
    for (let time = 0; time < 5; time++) {
      await wait();
      const next = await shot();
      moved = await desk.evaluate(differ, [last, next]);
      if (moved.count <= 40) break;
      last = next;
    }
    if (moved.count > 40)
      report(
        "pause",
        where,
        `${moved.count} pixels moved between ${moved.box.slice(0, 2)} and ${moved.box.slice(2)} at y ${y}`,
      );
    // A short one that is on its way to its end may finish
    const running = await tab.evaluate(() =>
      document
        .getAnimations()
        .filter(
          (one) =>
            one.playState === "running" &&
            one.effect.getComputedTiming().endTime > 5000 &&
            !(one.timeline instanceof (window.ViewTimeline ?? Array)) &&
            !(one.timeline instanceof (window.ScrollTimeline ?? Array)),
        )
        .map(({ effect, animationName, transitionProperty }) => {
          const { target, pseudoElement } = effect;
          return `${animationName ?? transitionProperty} on ${target.localName}.${target.getAttribute("class") ?? ""}${pseudoElement ?? ""}`;
        }),
    );
    for (const one of running)
      if (!told.has(one)) {
        told.add(one);
        report("pause", where, `still running: ${one}`);
      }
  }
  await close();
  return `${places.length} places`;
}

const jobs = [];
const chosen = languages.filter(
  ({ id }) =>
    !languages.some((l) => asked.includes(l.id)) || asked.includes(id),
);
const sizes = Object.keys(screens).filter((name) =>
  asked.some((word) => word in screens)
    ? asked.includes(name)
    : name !== "tablet",
);
for (const check of pick(checks))
  for (const language of chosen)
    for (const page of pick(Object.keys(pages)))
      for (const screen of check === "reflow" ? ["narrow"] : sizes) {
        if ((check === "world" || live) && !["home", "mile"].includes(page))
          continue;
        if (check === "sky" && page !== "home") continue;
        const task = { axe, states, keys, reflow, pause }[check];
        jobs.push({
          label: `${check} ${language.id} ${page} ${screen}`,
          run: () =>
            task
              ? task(language, page, screen)
              : contrast(language, page, screen, check),
        });
      }
const began = Date.now();
await Promise.all(
  Array.from({ length: Number(process.env.WORKERS) || 4 }, async () => {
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
