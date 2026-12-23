// How smoothly LAI CITY runs, in numbers that do not need a graphics card, and
// what would only go wrong on one.
//
//   npm run dev
//   NODE_PATH=… node scripts/city/measure.mjs [frames | late | sums | pixels] [high | low]
//
//   frames  what one frame asks for in five places: milliseconds of the main
//           thread, draws, triangles, kilobytes thrown away
//   late    what is still being prepared once the city is on the screen: every
//           shader, picture or model that is sent then makes a frame late
//   sums    the picture on a machine that is strict about impossible sums. A
//           graphics chip answers pow(-1.0, 2.4) with "not a number", which
//           spreads; the software here forgives it. Fails if any place is dark
//   pixels  how long the software takes to paint a frame: only to compare one
//           version with another on the same machine
//
// With a card, `live` plays by itself for half a minute and reports how evenly
// the frames came; URL=https://… measures the site as it is published:
//
//   CHROME="C:/…/chrome.exe" URL=… node scripts/city/measure.mjs live
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import process from "node:process";

const require = createRequire(import.meta.url);
const words = process.argv.slice(2);
const quality = words.find((word) => /^(high|low)$/.test(word));
const wanted = words.filter((word) => word !== quality);
const jobs = wanted.length ? wanted : ["frames", "late", "sums", "pixels"];
const url = process.env.URL ?? "http://localhost:5173/city/";
const live = jobs.includes("live");
const [wide, high] = (process.env.SIZE ?? (live ? "1600x900" : "640x360"))
  .split("x")
  .map(Number);

// A mission, and how many seconds of it are played before anything is counted
const places = (process.env.PLACES ? JSON.parse(process.env.PLACES) : null) ?? [
  ["studio", 1],
  ["office", 2],
  ["plaza", 2],
  ["stage", 4],
  ["mile", 3],
];

const open = async () => {
  const flags = live
    ? ["--disable-background-timer-throttling"]
    : [
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--enable-precise-memory-info",
        "--js-flags=--expose-gc",
      ];
  const options = {
    headless: !live,
    args: flags,
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  };
  try {
    const browser = await require("playwright").chromium.launch(options);
    const page = await browser.newPage({
      viewport: { width: wide, height: high },
    });
    return { browser, page, before: (run, arg) => page.addInitScript(run, arg) };
  } catch (error) {
    if (!/Cannot find module/.test(error.message)) throw error;
    const browser = await require("puppeteer-core").launch(options);
    const page = await browser.newPage();
    await page.setViewport({ width: wide, height: high });
    return {
      browser,
      page,
      before: (run, arg) => page.evaluateOnNewDocument(run, arg),
    };
  }
};

// Runs in the page before anything else: counts what reaches the graphics chip
const spy = ({ quality, strict }) => {
  if (quality !== undefined)
    localStorage.setItem(
      "lai-city",
      JSON.stringify({ done: ["studio"], ...(quality ? { quality } : {}) }),
    );
  const tally = (window.tally = {
    links: 0,
    pictures: 0,
    models: 0,
    bytes: 0,
    draws: 0,
    triangles: 0,
    skip: false,
    lost: 0,
    gl: null,
  });
  const { prototype } = WebGL2RenderingContext;
  const wrap = (name, run) => {
    const old = prototype[name];
    prototype[name] = function (...given) {
      if (run(...given) === false) return undefined;
      return old.apply(this, given);
    };
  };
  wrap("linkProgram", () => void tally.links++);
  for (const name of ["texImage2D", "texSubImage2D", "texStorage2D"])
    wrap(name, () => void tally.pictures++);
  wrap("bufferData", (_, data) => {
    tally.models++;
    tally.bytes += data?.byteLength ?? 0;
  });
  const drawn = (count, times = 1) => {
    tally.draws++;
    tally.triangles += (count / 3) * times;
    return !tally.skip;
  };
  wrap("drawElements", (_, count) => drawn(count));
  wrap("drawArrays", (_, __, count) => drawn(count));
  wrap("drawElementsInstanced", (_, count, __, ___, n) => drawn(count, n));
  wrap("drawArraysInstanced", (_, __, count, n) => drawn(count, n));
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const context = getContext.call(this, kind, ...rest);
    if (kind === "webgl2" && context) {
      tally.gl = context;
      this.addEventListener("webglcontextlost", () => tally.lost++);
    }
    return context;
  };
  if (!strict) return;
  const none = "uintBitsToFloat(0x7fc00000u)";
  const sums = `
    float pow_(float x, float y) { return x < 0.0 || (x == 0.0 && y <= 0.0) ? ${none} : pow(x, y); }
    vec2 pow_(vec2 x, vec2 y) { return vec2(pow_(x.x, y.x), pow_(x.y, y.y)); }
    vec3 pow_(vec3 x, vec3 y) { return vec3(pow_(x.xy, y.xy), pow_(x.z, y.z)); }
    vec4 pow_(vec4 x, vec4 y) { return vec4(pow_(x.xyz, y.xyz), pow_(x.w, y.w)); }
    vec2 normalize_(vec2 v) { return dot(v, v) == 0.0 ? vec2(${none}) : normalize(v); }
    vec3 normalize_(vec3 v) { return dot(v, v) == 0.0 ? vec3(${none}) : normalize(v); }
    float log2_(float x) { return x < 0.0 ? ${none} : log2(x); }
    vec3 log2_(vec3 v) { return vec3(log2_(v.x), log2_(v.y), log2_(v.z)); }
    float acos_(float x) { return abs(x) > 1.0 ? ${none} : acos(x); }
    float asin_(float x) { return abs(x) > 1.0 ? ${none} : asin(x); }
    #define pow pow_
    #define normalize normalize_
    #define log2 log2_
    #define acos acos_
    #define asin asin_\n`;
  const { shaderSource } = prototype;
  prototype.shaderSource = function (shader, text) {
    if (text.trimStart().startsWith("#version 300")) {
      const at = text.indexOf("\n", text.lastIndexOf("precision ")) + 1;
      text = text.slice(0, at) + sums + text.slice(at);
    }
    return shaderSource.call(this, shader, text);
  };
};

const enter = async (settings) => {
  const { browser, page, before } = await open();
  page.on("pageerror", (error) => console.log("error:", error.message));
  page.on("console", (message) => {
    if (/error/.test(message.type()))
      console.log("error:", message.text().slice(0, 300));
  });
  await before(spy, settings);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".city-play:not(:disabled)");
  return { browser, page };
};
const enterDev = async (settings) => {
  const all = await enter(settings);
  await all.page.click(".city-play");
  await all.page.waitForFunction(() => window.world && window.game, null, {
    timeout: 120000,
  });
  // From here on the clock only moves when it is told to
  await all.page.evaluate(() => {
    const { world, game } = window;
    world.stop();
    world.start = () => {};
    window.playTo = async (id, seconds) => {
      void game.start(id);
      for (let i = 0; i < seconds * 30; i++) {
        world.step(1 / 30);
        await Promise.resolve();
        if (world.target && !world.auto) world.setAuto(true);
        if (i % 6 === 0) await new Promise((go) => setTimeout(go));
      }
    };
  });
  return all;
};
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

const reports = {
  async frames(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const [id, seconds] of places) {
      const all = await page.evaluate(
        async ([id, seconds]) => {
          const { world, tally } = window;
          await window.playTo(id, seconds);
          world.draw();
          tally.skip = true; // only the asking is timed, not the painting
          const [steps, draws] = [[], []];
          for (let i = 0; i < 20; i++) {
            world.step(1 / 60);
            world.draw();
          }
          tally.draws = tally.triangles = 0;
          window.gc?.();
          const heap = performance.memory.usedJSHeapSize;
          for (let i = 0; i < 60; i++) {
            const a = performance.now();
            world.step(1 / 60);
            const b = performance.now();
            world.draw();
            steps.push(b - a);
            draws.push(performance.now() - b);
            if (i % 10 === 9) await new Promise((go) => setTimeout(go));
          }
          const waste = (performance.memory.usedJSHeapSize - heap) / 1024 / 60;
          tally.skip = false;
          return {
            steps,
            draws,
            waste,
            calls: tally.draws / 60,
            triangles: tally.triangles / 60,
          };
        },
        [id, seconds],
      );
      console.log(
        `${kind} ${id.padEnd(7)} step ${middle(all.steps).toFixed(2)} ms  draw ${middle(all.draws).toFixed(2)} ms  longest ${Math.max(...all.steps.map((ms, i) => ms + all.draws[i])).toFixed(1)} ms  ${all.calls.toFixed(0)} draws  ${(all.triangles / 1000).toFixed(0)}k triangles  ${all.waste.toFixed(0)} kB`,
      );
    }
    await browser.close();
  },

  async late(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const [id, seconds] of places) {
      const all = await page.evaluate(
        async ([id, seconds]) => {
          const { world, tally } = window;
          const before = { ...tally };
          await window.playTo(id, seconds);
          tally.skip = true;
          for (let i = 0; i < 60; i++) {
            world.step(1 / 60);
            if (i % 10 === 0) world.draw();
          }
          tally.skip = false;
          return Object.fromEntries(
            ["links", "pictures", "models", "bytes"].map((key) => [
              key,
              tally[key] - before[key],
            ]),
          );
        },
        [id, seconds],
      );
      console.log(
        `${kind} ${id.padEnd(7)} ${all.links} shaders  ${all.pictures} pictures  ${all.models} models (${(all.bytes / 1024).toFixed(0)} kB) sent while playing`,
      );
      if (all.links) process.exitCode = 1;
    }
    await browser.close();
  },

  async sums(kind) {
    const { browser, page } = await enterDev({ quality: kind, strict: true });
    for (const [id, seconds] of places) {
      const all = await page.evaluate(
        async ([id, seconds]) => {
          await window.playTo(id, seconds);
          const { world } = window;
          world.draw();
          const small = document.createElement("canvas");
          [small.width, small.height] = [96, 54];
          const c = small.getContext("2d");
          c.drawImage(world.renderer.domElement, 0, 0, 96, 54);
          const { data } = c.getImageData(0, 0, 96, 54);
          let [light, dark, white] = [0, 0, 0];
          for (let i = 0; i < data.length; i += 4) {
            const v = data[i] + data[i + 1] + data[i + 2];
            light += v / 3;
            if (v < 6) dark++;
            if (v > 759) white++;
          }
          const n = data.length / 4;
          return {
            light: light / n,
            dark: dark / n,
            white: white / n,
            picture: world.renderer.domElement.toDataURL("image/jpeg", 0.8),
          };
        },
        [id, seconds],
      );
      const bad = all.dark > 0.25 || all.white > 0.12 || all.light < 8;
      console.log(
        `${kind} ${id.padEnd(7)} ${bad ? "FAIL" : "ok  "} light ${all.light.toFixed(0)}  black ${(all.dark * 100).toFixed(1)}%  white ${(all.white * 100).toFixed(1)}%`,
      );
      if (process.env.OUT)
        await writeFile(
          `${process.env.OUT}-${kind}-${id}.jpg`,
          Buffer.from(all.picture.split(",")[1], "base64"),
        );
      if (bad) process.exitCode = 1;
    }
    await browser.close();
  },

  async pixels(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const [id, seconds] of places.slice(0, 4)) {
      const times = await page.evaluate(
        async ([id, seconds]) => {
          await window.playTo(id, seconds);
          const { world, tally } = window;
          const one = new Uint8Array(4);
          const { gl } = tally;
          const times = [];
          for (let i = 0; i < 7; i++) {
            world.step(1 / 60);
            const from = performance.now();
            world.draw();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
            times.push(performance.now() - from);
            await new Promise((go) => setTimeout(go));
          }
          return times;
        },
        [id, seconds],
      );
      console.log(
        `${kind} ${id.padEnd(7)} ${middle(times).toFixed(0)} ms a frame, painted in software at ${wide}x${high}`,
      );
    }
    await browser.close();
  },
};

if (!live)
  for (const job of jobs) {
    console.log(`\n${job}`);
    for (const kind of quality ? [quality] : ["high", "low"])
      await reports[job](kind);
  }
