// Checks the built site against WCAG 2.2 AA in a real browser: every page in
// every language, each of which has its own colours, lettering and pictures.
//
//   npm run build
//   node scripts/a11y/check.mjs [check…] [language…] [page…] [screen…]
//
// The checks, all of them unless some are named:
//
//   axe       axe-core's rules for WCAG 2.2 A and AA, with the language menu
//             closed and open, and its advice on headings and landmarks; then
//             what a machine looks for in Taiwan (codes.mjs)
//   contrast  text, and controls that are only an icon, against what is behind
//             them on the screen (contrast.mjs)
//   states    the same again with the mouse over everything, the text of the
//             controls with everything switched on and unfolded, and of what
//             comes over the page: the open passport, a new stamp, an offer
//   widths    the first screen of the homepage in windows from 320 to 1920 px
//             wide: how far the city behind the desk reaches under the words
//             changes with every step. On a phone, where the headline is
//             above it, all that stands there ends below the headline
//   moving    the first screen of the homepage at ten stops on the way down
//             from it, where the lion settles away, and in 3D at ten moments
//             before that: what flies around comes past behind the words, but
//             nothing large behind the headline of a phone. Then the story,
//             while its dots come together from all over the stage and while
//             they swirl from one character into the next
//   gallery   the five works of the homepage in 3D, every fifth of a screen on
//             the way past them: between two works a gate flies towards the
//             reader, right behind the words
//   world     the same over the 3D world of the homepage and the last mile,
//             drawn in software here: slow
//   sky       every line of the homepage at every height of the screen, over a
//             photo of its 3D sky: what hangs there (a moon, clouds, lanterns)
//             comes past behind each of them as the page scrolls
//   keys      Tab from the first to the last control: each shows its focus,
//             none is hidden under something fixed, the order follows the page
//   covered   nothing is painted over a text, no two texts or controls are in
//             one place, words and icons stay inside their buttons and words
//             inside the frame of their card, no control is past the edge of
//             the window, no word, number or name is torn over two lines, and
//             no paragraph stands in a hole far taller than its words: the top
//             of the page with its header, the language menu, then all the way
//             down; flat, and laid out as with the 3D.
//             With 3d every scene of the last mile, between its black bars
//   islands   the stage of the LAI islands on the homepage, in 3D, in each of
//             its states: from above, at an island, at a landmark, on the full
//             screen, and with the residents' phone in Chinese (islands.mjs).
//             axe, contrast and covered again, for what is there
//   reflow    320 px wide, which is 400% on a 1280 px screen, without and with
//             the text spacing of 1.4.12, and a phone with that spacing: nothing
//             scrolls sideways or is cut off
//   pause     with the button in the corner pressed nothing moves by itself
//             any more, from the top of the page to its end
//
// An error that a page throws on the way counts as a problem as well.
//
// The screens are a desktop and a phone; a tablet, where the layouts change
// over, only when it is named. So is any other size: 1024x768.
//
// With the word 3d, axe, keys, pause, covered, widths and moving go through the
// 3D version of the homepage and the last mile instead of the flat one; it has
// controls of its own.
//
// With the word lively, contrast, covered and keys go through the pages of those
// who have not asked for less motion: there the chapters of the story share one
// stage, the last mile is a film, and what follows the scroll is where the
// scroll has it. covered begins with the moment the page opens.
//
// With the word large, all of them go through the pages of those who have set
// letters twice as large in their browser: 32 px instead of 16 (WCAG 1.4.4).
// With the word spacing, through the pages of those who have set more space
// between lines, letters and words (WCAG 1.4.12).
// With the word hyphenless, through the pages in a browser that cannot
// hyphenate, for want of a dictionary: covered finds the words it tears apart.
//
// Needs Playwright and axe-core, which the site itself does not (NODE_PATH).
// DIST=<folder> checks a copy, so that the next build can go on meanwhile.
// STEPS=2 measures the contrast of the first two screens of a page only.
// SHOTS=<folder> keeps a picture of each screen where a text is hard to read,
// and of the islands in all of their states.
// VERBOSE=1 tells how it goes, and each problem as it is found.
// WORKERS=2 opens two pages at a time instead of four: the 3D takes memory.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createServer, preview } from "vite";
import { codes } from "./codes.mjs";
import {
  compare,
  lettersOff,
  nothingBut,
  nothingOver,
  readTexts,
  taken,
} from "./contrast.mjs";
import { overlaps } from "./cover.mjs";
import { press, statesOf, turnTo } from "./islands.mjs";
import { cutOff, differ, spread, tabThrough } from "./use.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../..", import.meta.url));
const pages = {
  home: "",
  tools: "tools/",
  card: "card/",
  mile: "last-mile/",
  city: "city/",
};
const checks = [
  "axe",
  "contrast",
  "states",
  "widths",
  "moving",
  "gallery",
  "sky",
  "world",
  "covered",
  "keys",
  "islands",
  "reflow",
  "pause",
];
const screens = {
  desktop: { width: 1366, height: 768 },
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
};

const widths = [
  320, 360, 393, 412, 430, 480, 540, 600, 660, 744, 761, 800, 860, 920, 980,
  1040, 1101, 1180, 1280, 1440, 1600, 1920,
];

const asked = process.argv.slice(2);
for (const word of asked) {
  const [, width, height] = word.match(/^(\d+)x(\d+)$/) ?? [];
  if (width) screens[word] = { width: Number(width), height: Number(height) };
}
const live = asked.includes("3d");
const lively = asked.includes("lively");
const large = asked.includes("large");
const spacing = asked.includes("spacing");
const hyphenless = asked.includes("hyphenless");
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

// The button in the corner: everything stands, or goes on
const hold = (tab) =>
  tab.evaluate(() => document.querySelector(".motion-toggle").click());

// A visitor who has been everywhere, so that nothing on offer covers the page
const everywhere = JSON.stringify(languages.map(({ id }) => id));
async function open(
  language,
  page,
  screen = "desktop",
  world = false,
  lively = false,
  slow = false,
  { passport = everywhere, reads = language.id } = {},
) {
  const { width, height } = screens[screen] ?? screen;
  const touched = screen === "tablet" || Math.min(width, height) < 500;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touched,
    isMobile: touched,
    deviceScaleFactor: 1,
    reducedMotion: world || lively ? "no-preference" : "reduce",
  });
  await context.addInitScript(
    ([passport, reads, world]) => {
      localStorage.setItem("language", reads);
      localStorage.setItem("passport", passport);
      // Frames come by order: drawn in software they take their time, and
      // nothing may move while a picture is taken
      const next = requestAnimationFrame.bind(window);
      let waiting = [];
      let ahead = 0;
      let last = 0;
      let only = ""; // what is drawn: all, or "nothing", "everything", "sky"
      window.__still = false;
      window.__frames = 0;
      window.requestAnimationFrame = (draw) => {
        if (only) return waiting.push(draw);
        return next((time) => {
          if (window.__still) return waiting.push(draw);
          window.__frames++;
          draw((last = time + ahead));
        });
      };
      window.__go = () => {
        window.__still = false;
        const now = waiting;
        waiting = [];
        now.forEach(window.requestAnimationFrame);
      };
      const step = async (steps, what, time) => {
        for (let i = 0; !waiting.length && i < 100; i++)
          await new Promise((done) => setTimeout(done, 20));
        only = what;
        for (let i = 0; i < steps; i++) {
          last = time();
          const now = waiting;
          waiting = [];
          for (const draw of now) draw(last);
        }
        only = "";
      };
      // Seconds go by at once: everything takes its steps, none is drawn
      window.__skip = (seconds) =>
        step(seconds * 20, "nothing", () => performance.now() + (ahead += 50));
      // The same moment again, with everything or its sky alone. Twice, as a
      // phone at rest leaves out every other picture; on hold, where time
      // stands, there is a new one only now and then (universeWorld.ts).
      window.__again = (what) => {
        const held = document.documentElement.dataset.motion === "off";
        const wait = held ? 300 : 0;
        return step(2, what, () => ((ahead += wait), last + wait));
      };
      if (!world) return;
      for (const kind of [WebGLRenderingContext, WebGL2RenderingContext])
        for (const name of [
          "drawArrays",
          "drawArraysInstanced",
          "drawElements",
          "drawElementsInstanced",
        ]) {
          const draw = kind.prototype[name];
          if (!draw) continue;
          kind.prototype[name] = function (...list) {
            if (only === "nothing") return;
            // The sky is one plane, its stars and petals are points
            const corners = list[name.startsWith("drawArrays") ? 2 : 1];
            if (only === "sky" && list[0] === this.TRIANGLES && corners > 6)
              return;
            draw.apply(this, list);
            // Petals, flakes and lanterns come past behind every word sooner or
            // later (sky.ts): here ten times as many are in the air at once
            if (name !== "drawArrays" || list[0] !== this.POINTS) return;
            const program = this.getParameter(this.CURRENT_PROGRAM);
            const time = this.getUniformLocation(program, "uTime");
            if (!time || !this.getUniformLocation(program, "uDepth")) return;
            const now = this.getUniform(program, time);
            for (let i = 1; i < 10; i++) {
              this.uniform1f(time, now + i * 211.7);
              draw.apply(this, list);
            }
            this.uniform1f(time, now);
          };
        }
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
    [passport, reads, world],
  );
  const tab = await context.newPage();
  tab.on("pageerror", ({ message }) =>
    report("broken", `${language.id} ${page} ${width}px`, message),
  );
  const devtools = await context.newCDPSession(tab);
  if (large)
    await devtools.send("Page.setFontSizes", {
      fontSizes: { standard: 32, fixed: 26 },
    });
  if (slow) {
    await devtools.send("Animation.enable");
    await devtools.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  }
  await tab.goto(`${origin}${language.path}${pages[page]}`, {
    waitUntil: "load",
  });
  if (spacing) await spread(tab);
  if (hyphenless)
    await tab.addStyleTag({ content: "* { hyphens: manual !important }" });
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
    if (!lively) await hold(tab);
  }
  await tab.waitForTimeout(300);
  const desk = await browser.newPage(); // where pictures are compared
  const close = () => Promise.all([desk.close(), context.close()]);
  return { tab, desk, close };
}

const problems = [];
let done = 0;
function report(check, where, what) {
  // A page that is asked again tells the same once more
  const same = (p) => p.check === check && p.where === where && p.what === what;
  if (problems.some(same)) return;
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
// What comes over the page: the open passport, the stamp of someone who is in
// this city for the first time, and an offer to someone who reads another
// language (LanguageMenu.tsx)
const notices = {
  menu: ".lang",
  landed: ".lang-landed.is-on",
  offer: ".lang-offer",
};
const poses = [
  "hover",
  "on",
  ...Object.keys(notices).flatMap((name) => [name, `${name} hover`]),
];
async function pose(tab, state) {
  // The buttons on the islands' stage are there with the 3D only
  await tab.evaluate(() => {
    for (const part of document.querySelectorAll(".isl-board, .isl-stage"))
      part.dataset.live = "";
  });
  const [notice] = state.split(" ");
  if (notice === "menu") {
    await tab.click(".lang summary");
    // Down to its end
    await tab.addStyleTag({
      content: ".lang-book { max-height: none !important }",
    });
  } else if (notice in notices) await tab.waitForSelector(notices[notice]);
  if (state.endsWith("hover")) {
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
  }
  if (state !== "on") return;
  await tab.evaluate(async () => {
    const press = async (name) => {
      document.querySelector(name)?.click();
      await new Promise((done) => setTimeout(done, 150));
    };
    await press('.isl-entry[data-island="i"] h3 button');
    await press('.isl-entry[data-island="i"] .isl-zoom');
    // The lion's bubble stands above the bar, as with the 3D (islandWorld.ts)
    const stage = document.querySelector(".isl-stage");
    const bar = stage?.querySelector(".isl-tour").offsetHeight;
    stage?.style.setProperty("--isl-tour", `${bar}px`);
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

const keep = (picture, name) =>
  process.env.SHOTS &&
  writeFileSync(`${process.env.SHOTS}/${name}.png`, picture);

// Every text and icon in the window, or in a part of the page, against what is
// behind it: `over` those of what lies fixed over the page, or the others
async function legible(tab, desk, over, within) {
  // What plays holds still, or is at its end if it has one. What goes with
  // the scroll stays where the scroll has it, which Playwright would undo.
  await tab.evaluate(() => {
    for (const play of document.getAnimations()) {
      if (!(play.timeline instanceof DocumentTimeline)) continue;
      const { endTime } = play.effect.getComputedTiming();
      if (Number.isFinite(endTime)) play.finish();
      else play.pause();
    }
  });
  const list = await tab.evaluate(readTexts, { over, within });
  if (!list.length) return { found: [] };
  const take = () => tab.screenshot({ type: "png", timeout: 60000 });
  const shot = () => take().catch(take); // a font that is long in coming
  let picture;
  const measure = async () => {
    const cover = over ? null : await tab.addStyleTag({ content: nothingOver });
    picture = await shot();
    const style = await tab.addStyleTag({ content: lettersOff });
    const after = await shot();
    for (const node of [style, cover])
      await node?.evaluate((node) => node.remove());
    return desk.evaluate(compare, [
      picture.toString("base64"),
      after.toString("base64"),
      list,
      1,
    ]);
  };
  const weak = ({ ratio, large }) =>
    ratio !== null && ratio < (large ? 3 : 4.5) - 0.005;
  const first = await measure();
  // Everything stands still: what is hard to read is so in the next pictures
  // as well, or they were taken before the page was painted
  const again = first.some(weak) ? await measure() : first;
  const found = first.map((item, i) => {
    const last = again[i].ratio === null ? item : again[i];
    return { ...last, weak: weak(last) && weak(item) };
  });
  return { found, picture };
}
const asTold = ({ ratio, middle, large, name, text }) =>
  `${ratio.toFixed(2)} (middle ${middle.toFixed(1)}, needs ${large ? 3 : 4.5})  ${name}  “${text}”`;

// `way`: how the page is looked at. "contrast" flat, "world" in 3D, "sky"
// before the photo of a sky, one of the `poses` in a state of its controls,
// "widths" one window after the other, "moving" one moment after the other,
// "gallery" on the way past the five works.
async function contrast(language, page, screen, way) {
  const state = poses.includes(way);
  const [name] = way.split(" ");
  const notice = notices[name];
  // Each language has the offer in another one; the root goes there by itself
  if (name === "offer" && !language.path) return "";
  const sky = way === "sky" && (await photo(language, screen));
  const range = way === "widths";
  const moving = way === "moving";
  const gallery = way === "gallery";
  const world = way === "world" || gallery || ((range || moving) && live);
  const { tab, desk, close } = await open(
    language,
    page,
    screen,
    world,
    moving || gallery || (lively && way === "contrast"),
    false,
    {
      landed: { passport: "[]" },
      offer: { passport: "[]", reads: language.id === "en" ? "ja" : "en" },
    }[name],
  );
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
    const within = notice ?? { on: controls, widths: ".lp-hero" }[way];
    const { found, picture } = await legible(tab, desk, over, within);
    const wide = tab.viewportSize().width;
    texts += found.length;
    for (const item of found) {
      if (item.ratio === null) {
        if (process.env.VERBOSE > 1)
          console.log("  not seen", item.name, item.text);
        continue;
      }
      seen++;
      if (!item.weak) continue;
      keep(picture, `${language.id}-${page}-${way}-${screen ?? wide}-${y}`);
      const known = worst.get(item.name);
      if (!known || known.ratio > item.ratio)
        worst.set(item.name, {
          ...item,
          y: y + item.rects.top,
          wide,
          count: (known?.count ?? 0) + 1,
        });
      else known.count++;
    }
  };
  // The 3D draws what has come into view, then holds still for the pictures
  const drawn = async (frames) => {
    window.__go();
    const from = window.__frames;
    const began = performance.now();
    while (window.__frames < from + frames && performance.now() - began < 2500)
      await new Promise((done) => setTimeout(done, 60));
    window.__still = true;
  };
  const skip = (seconds) =>
    tab.evaluate((seconds) => window.__skip(seconds), seconds);
  const go = async (y) => {
    await tab.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    if (world) await tab.evaluate(drawn, 8);
  };
  // The headline of a phone, against what is there in all of these pictures
  const alone = async (part) => {
    const style = await tab.addStyleTag({ content: nothingBut(part) });
    const shot = await tab.screenshot({ type: "png", omitBackground: true });
    await style.evaluate((node) => node.remove());
    return shot.toString("base64");
  };
  const scene = async () => {
    const photo = async (what) => {
      await tab.evaluate((what) => window.__again(what), what);
      return alone(".uv-canvas");
    };
    const sky = await photo("sky");
    return [await photo("everything"), sky];
  };
  const headline = async (pictures, most, what) => {
    const words = await alone(".lp-hero h1, .lp-hero-statement");
    const share = await desk.evaluate(taken, [words, pictures]);
    if (share > most)
      report(
        way,
        `${language.id} ${page} ${tab.viewportSize().width}px`,
        `${(share * 100).toFixed(1)}% of the headline has something ${what} behind it`,
      );
  };
  for (const width of range ? widths : []) {
    // Beside the words the picture moves up and down with the height as well;
    // below them it takes a second look
    const beside = width > 760;
    const phone = Math.min(1000, Math.round(width * 1.7));
    const heights = beside ? (live ? [768] : [700, 1000]) : [phone];
    for (const height of heights) {
      await tab.setViewportSize({ width, height });
      for (const y of beside ? [0] : [0, Math.round(height * 0.6)]) {
        await go(y);
        await tab.waitForTimeout(250);
        await read(y, false);
        if (beside || y) continue;
        const pictures = world
          ? [await scene()]
          : [[await alone(".lp-hero-figure")]];
        if (world) {
          // Six seconds on, what flies past is somewhere else
          await hold(tab);
          await skip(6);
          await hold(tab);
          pictures.push(await scene());
        }
        await headline(pictures, 0.002, "standing");
      }
    }
  }
  if (moving) {
    const high = await tab.evaluate(
      () => document.querySelector(".lp-hero").offsetHeight,
    );
    await go(0);
    if (world) await skip(12); // to the end of every entrance
    for (let i = world ? -9 : 1; i <= 10; i++) {
      const y = Math.round((Math.max(0, i) * high) / 10);
      if (world) await skip(3.1);
      await go(y);
      await tab.waitForTimeout(250);
      await read(y, false);
      if (i < 1 && tab.viewportSize().width <= 760)
        await headline([await scene()], 0.02, "flying");
      // The header: over the open sky, and further down
      if (i < 1 || i === 3 || i === 6) await read(y, true);
    }
    const [top, travel] = await tab.evaluate(() => {
      const story = document.querySelector(".lp-story");
      const { top, height } = story.getBoundingClientRect();
      return [top + scrollY, height - innerHeight];
    });
    for (const share of [0.1, 0.5]) {
      const y = Math.round(top + travel * share);
      await tab.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      for (let i = 0; i < 6; i++) {
        await tab.evaluate(drawn, 2);
        await read(y, false);
        await skip(0.15);
      }
      await skip(3); // they are all in their places
    }
  }
  if (gallery) {
    const [first, last, high] = await tab.evaluate(() => {
      const { top, bottom } = document
        .querySelector(".uv-works")
        .getBoundingClientRect();
      return [top + scrollY, bottom + scrollY, innerHeight];
    });
    for (let y = first - high / 2; y < last - high / 2; y += high / 5) {
      await tab.evaluate(
        (y) => scrollTo({ top: y, behavior: "instant" }),
        Math.round(y),
      );
      await tab.waitForTimeout(60);
      await skip(1.5); // everything has followed the page to where it belongs
      await tab.evaluate(drawn, 3);
      await read(Math.round(y), false);
    }
  }
  const places =
    range || moving || gallery ? [] : notice ? [0] : await placesOn(tab, way);
  for (const [step, y] of places
    .slice(0, Number(process.env.STEPS) || undefined)
    .entries()) {
    await go(y);
    await tab.waitForTimeout(sky ? 30 : 180);
    await read(y, false);
    // The header at the top, and as it is further down the page
    if (step < 2 && !sky) await read(y, true);
  }
  await close();
  for (const item of worst.values())
    report(
      state ? "states" : way,
      `${language.id} ${page} ${screen ?? `${item.wide}px`}${state ? ` (${way})` : ""}`,
      `${asTold(item)} ×${item.count}  y ${item.y}  ${item.color}`,
    );
  return `${seen}/${texts} texts`;
}

const axeSource = () =>
  readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
// What axe-core finds in a page or a part of it, and a machine in Taiwan in all
// of the page
async function rules(tab, part) {
  const { violations } = await tab.evaluate(
    (part) =>
      window.axe.run(part ?? document, {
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
    part,
  );
  return [
    ...violations.map(
      ({ id, nodes, help }) =>
        `${id}: ${help} ×${nodes.length}  ${nodes[0].target.join(" ")}  ${(nodes[0].failureSummary ?? "").split("\n")[1] ?? ""}`,
    ),
    ...codes(await tab.content()),
  ];
}
async function axe(language, page, screen) {
  const { tab, close } = await open(language, page, screen, live);
  await tab.evaluate(axeSource());
  const run = async (state) => {
    for (const fault of await rules(tab))
      report("axe", `${language.id} ${page} ${screen}${state}`, fault);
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
  const notes = [];
  for (const state of poses)
    // Nothing hovers over a phone
    if (screen === "desktop" || !state.endsWith("hover"))
      notes.push(await contrast(language, page, screen, state));
  return notes.join(", ");
}

async function keys(language, page, screen) {
  const { tab, desk, close } = await open(language, page, screen, live, lively);
  const { stops, faults } = await tabThrough(tab, desk);
  await close();
  for (const fault of faults)
    report("keys", `${language.id} ${page} ${screen}`, fault);
  return `${stops} stops`;
}

async function reflow(language, page) {
  for (const [width, spaced] of [
    [320, false],
    [320, true],
    [390, true],
  ]) {
    const { tab, close } = await open(language, page, { width, height: 700 });
    for (const fault of await cutOff(tab, spaced))
      report(
        "reflow",
        `${language.id} ${page} ${width}${spaced ? " spaced" : ""}`,
        fault,
      );
    await close();
  }
  return "";
}

// Is something open in the window?
const opened = () =>
  [...document.querySelectorAll("details[open], .isl-board, .isl-index")].some(
    (part) => {
      const { top, bottom } = part.getBoundingClientRect();
      return top < innerHeight && bottom > 0;
    },
  );

// What lies on what in a part of the page, and still does in a moment: what has
// just come into the window settles
async function lying(tab, part) {
  const faults = await tab.evaluate(overlaps, part);
  if (!faults.length) return faults;
  await tab.waitForTimeout(700);
  const still = await tab.evaluate(overlaps, part);
  return faults.filter((fault) => still.includes(fault));
}

// Down the page, flat, then with what is there with the 3D only, then with every
// question and an island open; or once, with the 3D itself, which puts the names
// over the islands
async function covered(language, page, screen) {
  const { tab, close } = await open(language, page, screen, live, lively);
  const bare = {
    content: `* { pointer-events: auto !important }
      .w3-turns button { opacity: 1 !important }
      .lp-mark-replay { display: inline-flex !important }`,
  };
  await tab.addStyleTag(bare);
  const found = new Map();
  const note = async (where, part, on = tab) => {
    for (const fault of await lying(on, part))
      if (!found.has(fault)) found.set(fault, where);
  };
  // The first moment of the page, in slow motion: nothing lies on top of
  // something else while it comes in, and a title that is there stays
  if (lively) {
    const first = await open(language, page, screen, false, true, true);
    if (page === "mile")
      await first.tab
        .waitForSelector(".mile-film.is-live", { timeout: 3000 })
        .catch(() => {}); // it does not fit into this window
    await first.tab.addStyleTag(bare);
    await note("as it opens", undefined, first.tab);
    const gone = await first.tab.evaluate(() => {
      const title = document.querySelector(".mile-film.is-live h1");
      return title && Number(getComputedStyle(title).opacity) < 0.9;
    });
    if (gone) found.set("the title goes away as the film starts", "");
    await first.close();
  }
  // The head of the page with its menu, which the rest then passes under
  await note("top");
  await tab.click(".lang summary");
  await tab.waitForTimeout(live ? 900 : 300);
  await note("menu open", ".lang");
  await tab.click(".lang summary");
  await tab.mouse.move(1, 1); // nothing is lifted under the mouse from here on
  await tab.addStyleTag({ content: nothingOver });
  const ways = ["flat", "laid out as in 3D", "all open"];
  for (const way of live ? ["3D"] : lively ? ["moving"] : ways) {
    if (way === "all open") {
      if (!(await tab.$("details:not(.lang)"))) break;
      await pose(tab, "on");
      await tab.waitForTimeout(300);
    }
    if (way === "laid out as in 3D") {
      const more = await tab.evaluate(() => {
        document.querySelector(".uv")?.classList.add("is-live");
        for (const board of document.querySelectorAll(".isl-board, .isl-stage"))
          board.dataset.live = "";
        const things = document.querySelectorAll(".w3");
        for (const thing of things) thing.classList.add("is-3d");
        return things.length;
      });
      if (!more) continue;
      await tab.addStyleTag({
        content: ":is(.isl-tag, .isl-pin) { display: none !important }",
      });
    }
    // The film scene by scene, its title without the header above it as well
    const film = await tab.$(".mile-film.is-live");
    const places = await placesOn(tab, film ? "world" : "contrast");
    if (film)
      places.splice(1, 0, await film.evaluate(({ offsetTop }) => offsetTop));
    for (const y of places) {
      await tab.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      await tab.waitForTimeout(film ? 2000 : live ? 900 : 60);
      if (way === "all open" && !(await tab.evaluate(opened))) continue;
      // The names of the islands come once the camera is up there
      if (live) {
        const up = () => {
          const name = document.querySelector(".isl-tag");
          const { top, bottom } =
            name?.closest(".isl-stage").getBoundingClientRect() ?? {};
          if (!name || bottom < 0 || top > innerHeight) return true;
          return Number(getComputedStyle(name).opacity) > 0.9;
        };
        const late = await tab.evaluate(up);
        await tab.waitForFunction(up, null, { timeout: 30000 });
        if (!late) await tab.waitForTimeout(1500);
      }
      await note(`${way}, y ${y}`);
    }
  }
  for (const [fault, where] of found)
    report("covered", `${language.id} ${page} ${screen}`, `${fault}  ${where}`);
  await close();
  return "";
}

async function islands(language, page, screen) {
  const { tab, desk, close } = await open(language, page, screen, true);
  await tab.evaluate(axeSource());
  await turnTo(tab, 0);
  await tab.waitForSelector(".isl-stage[data-live]", { timeout: 60000 });
  let texts = 0;
  for (const step of statesOf(language.id)) {
    const { state, times, part = ".isl-stage", leaves = 1 } = step;
    if (step.press) await press(tab, step.press, times);
    if (!state) continue;
    const where = `${language.id} ${page} ${screen} (${state})`;
    await turnTo(tab, 0);
    await tab.waitForTimeout(1200); // a machine without a graphics card
    for (const fault of await rules(tab, ".isl-board"))
      report("islands", where, fault);
    for (let leaf = 0; leaf < leaves; leaf++) {
      const last = await turnTo(tab, leaf);
      const bare = await tab.addStyleTag({
        content: `* { pointer-events: auto !important } ${nothingOver}`,
      });
      for (const fault of await lying(tab, part))
        report("islands", where, fault);
      await bare.evaluate((node) => node.remove());
      const over = await tab.evaluate(
        () => document.querySelector(".isl-stage").dataset.full !== undefined,
      );
      const { found, picture } = await legible(tab, desk, over, part);
      if (!found.length) report("islands", where, "nothing to read");
      texts += found.length;
      const name = `${language.id}-${screen}-${state.replaceAll(/\W+/g, "-")}`;
      if (found.length) keep(picture, `${name}-${leaf}`);
      for (const item of found)
        if (item.weak) report("islands", where, asTold(item));
      if (last) break;
    }
  }
  await close();
  return `${texts} texts`;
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
      for (const screen of { reflow: ["narrow"], widths: [undefined] }[check] ??
        sizes) {
        if ((check === "world" || live) && !["home", "mile"].includes(page))
          continue;
        if (
          ["sky", "widths", "moving", "gallery", "islands"].includes(check) &&
          page !== "home"
        )
          continue;
        const task = { axe, states, covered, keys, islands, reflow, pause }[
          check
        ];
        jobs.push({
          label: `${check} ${language.id} ${page} ${screen ?? "all"}`,
          run: () =>
            task
              ? task(language, page, screen)
              : contrast(language, page, screen, check),
        });
      }
// Now and then the browser loses a page, which then never answers: that one is
// asked once more. If it keeps silent it is a fault, not the end of the round.
const minutes = live || asked.includes("islands") ? 30 : 10;
const silence = new Error(`no answer in ${minutes} minutes`);
async function inTime(run) {
  let bell;
  const late = new Promise((_, fail) => {
    bell = setTimeout(() => fail(silence), minutes * 60000);
  });
  try {
    return await Promise.race([run(), late]);
  } finally {
    clearTimeout(bell);
  }
}
const began = Date.now();
await Promise.all(
  Array.from({ length: Number(process.env.WORKERS) || 4 }, async () => {
    while (jobs.length) {
      const { label, run } = jobs.shift();
      try {
        const note = await inTime(run).catch((error) => {
          if (error !== silence) throw error;
          if (process.env.VERBOSE) console.log(`${label} asked again`);
          return inTime(run);
        });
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
