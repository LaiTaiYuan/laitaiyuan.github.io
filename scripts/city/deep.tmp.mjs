// Only for one round of measuring; not meant to stay
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import process from "node:process";

const require = createRequire(import.meta.url);
const words = process.argv.slice(2);
const chosen = words.filter((word) => /^(high|low)$/.test(word));
const [quality] = chosen;
const wanted = words.filter((word) => !chosen.includes(word));
const jobs = wanted.length
  ? wanted
  : ["frames", "late", "sums", "ghosts", "pixels"];
const url = process.env.URL ?? "http://localhost:5173/city/";
const live = jobs.includes("live");
const whole = jobs.includes("all");
// Needs the graphics card itself
const real = live || Boolean(process.env.REAL) || Boolean(process.env.CHROME);
const [wide, high] = (process.env.SIZE ?? (real ? "1600x900" : "640x360"))
  .split("x")
  .map(Number);

// A mission, and how many seconds of it are played before anything is counted;
// or some other place: x, z, which way he looks, the hour, and whether it rains
const places = (process.env.PLACES ? JSON.parse(process.env.PLACES) : null) ?? [
  ["shops", 3, [80, -121, 2.4, 0.35]],
  ["night", 3, [120, -116, -2.4, 2]],
  ["rain", 12, [-108, 47, 1.9, 0.3, true]],
  ["studio", 1],
  ["office", 2],
  ["plaza", 2],
  ["stage", 4],
  ["mile", 3],
];

const open = async () => {
  const flags = real
    ? [
        "--disable-background-timer-throttling",
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--no-first-run",
        "--enable-precise-memory-info",
        "--js-flags=--expose-gc",
        `--window-size=${wide},${high + 90}`,
        ...(process.env.FLAGS ?? "").split(" ").filter(Boolean),
      ]
    : [
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--enable-precise-memory-info",
        "--js-flags=--expose-gc",
      ];
  const options = {
    headless: !real || Boolean(process.env.HEADLESS),
    args: flags,
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  };
  try {
    const browser = await require("playwright").chromium.launch(options);
    const page = await browser.newPage({
      viewport: { width: wide, height: high },
    });
    return {
      browser,
      page,
      before: (run, arg) => page.addInitScript(run, arg),
      until: (run) => page.waitForFunction(run, null, { timeout: 180000 }),
    };
  } catch (error) {
    if (!/Cannot find module/.test(error.message)) throw error;
    const browser = await require("puppeteer-core").launch(options);
    const page = await browser.newPage();
    await page.setViewport({ width: wide, height: high });
    return {
      browser,
      page,
      before: (run, arg) => page.evaluateOnNewDocument(run, arg),
      until: (run) => page.waitForFunction(run, { timeout: 180000 }),
    };
  }
};

// Runs in the page before anything else: counts what reaches the graphics chip
const spy = ({ quality, strict }) => {
  if (quality !== undefined)
    localStorage.setItem(
      "lai-city",
      JSON.stringify({
        ...JSON.parse(localStorage.getItem("lai-city") ?? "{}"),
        done: ["studio"],
        ...(quality ? { quality } : {}),
      }),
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
    ask: 0, // milliseconds spent waiting for shaders
    frames: [], // when each came, how long the page worked on it
    card: [], // how long the graphics card did
    seen: [], // how light the picture was
    look: false,
    state: [], // what covered the picture, from when
    own: false, // the game times the card itself, and two at once cannot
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
      this.addEventListener("webglcontextlost", () => {
        if (tally.gl === context) tally.lost++;
      });
    }
    return context;
  };
  const { getProgramParameter } = prototype;
  prototype.getProgramParameter = function (...given) {
    const from = performance.now();
    const answer = getProgramParameter.apply(this, given);
    tally.ask += performance.now() - from;
    return answer;
  };
  let mine = false;
  let running = null;
  const { beginQuery, getQueryParameter } = prototype;
  prototype.beginQuery = function (...given) {
    if (!mine) {
      tally.own = true;
      if (running) {
        this.endQuery(given[0]);
        this.deleteQuery(running);
      }
      running = null;
    }
    return beginQuery.apply(this, given);
  };
  prototype.getQueryParameter = function (query, what) {
    const answer = getQueryParameter.call(this, query, what);
    if (!mine && what === this.QUERY_RESULT)
      tally.card.push([performance.now(), answer / 1e6]);
    return answer;
  };
  // Frames are timed around whatever the page does in them
  const { requestAnimationFrame: next } = window;
  const small = document.createElement("canvas");
  [small.width, small.height] = [32, 18];
  let paper;
  let looked = 0;
  let asked = 0;
  let last = "";
  const questions = [];
  const during = (run, now) => {
    const { gl } = tally;
    const watch = gl?.getExtension("EXT_disjoint_timer_query_webgl2");
    mine = true;
    for (const query of [...questions])
      if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
        tally.card.push([
          query.at,
          gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6,
        ]);
        gl.deleteQuery(query);
        questions.splice(questions.indexOf(query), 1);
      }
    const query =
      watch && !tally.own && questions.length < 4 && gl.createQuery();
    if (query) {
      query.at = now;
      gl.beginQuery(watch.TIME_ELAPSED_EXT, query);
      running = query;
    }
    mine = false;
    const draws = tally.draws;
    const from = performance.now();
    run(now);
    const took = performance.now() - from;
    if (running) {
      gl.endQuery(watch.TIME_ELAPSED_EXT);
      questions.push(running);
      running = null;
    }
    if (tally.draws === draws) return;
    tally.frames.push([now, took]);
    if (tally.look && now - looked > 250) {
      looked = now;
      paper ??= small.getContext("2d", { willReadFrequently: true });
      paper.drawImage(gl.canvas, 0, 0, 32, 18);
      const { data } = paper.getImageData(0, 0, 32, 18);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4)
        sum += data[i] + data[i + 1] + data[i + 2];
      tally.seen.push([now, sum / 1728]);
    }
  };
  window.requestAnimationFrame = (run) =>
    next((now) => {
      if (now !== asked) {
        asked = now;
        const has = (name) => document.querySelector(name);
        const state = has(".city-game [role=alert]")
          ? "message"
          : has(".city-loading:not(.is-over)")
            ? "loading"
            : has(".city-fade.is-on")
              ? "dark"
              : has(".city-game")
                ? "city"
                : "page";
        if (state !== last) tally.state.push([now, (last = state)]);
      }
      during(run, now);
    });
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
  const { browser, page, before, until } = await open();
  const wrong = (text) => {
    console.log("error:", text.slice(0, 300));
    process.exitCode = 1;
  };
  page.on("pageerror", (error) => wrong(error.message));
  // What the graphics chip refuses to paint is only a warning to the browser
  page.on("console", (message) => {
    const text = message.text();
    if (/error/.test(message.type()) || /INVALID|GL ERROR/.test(text))
      wrong(text);
  });
  await before(spy, settings);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".city-play:not(:disabled)");
  return { browser, page, until };
};
const enterDev = async (settings) => {
  const all = await enter(settings);
  await all.page.click(".city-play");
  await all.until(() => window.world && window.game);
  // From here on the clock only moves when it is told to
  await all.page.evaluate(() => {
    const { world, game } = window;
    world.stop();
    world.start = () => {};
    window.playTo = async ([id, seconds, spot]) => {
      if (spot) {
        const [x, z, heading, hour, rains] = spot;
        game.roam();
        world.setTarget(null);
        world.setHour(hour, true);
        world.moveTo(x, z, heading);
        world.pour?.(rains ? 999 : 0, !rains);
      } else void game.start(id);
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



const kind = quality ?? "low";
const { browser, page } = await enterDev({ quality: kind });
const mid = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
for (const id of (process.env.AT ?? "stage,plaza,office,studio").split(",")) {
  const place = places.find(([n]) => n === id);
  const all = await page.evaluate(
    async ([place, kind, rounds]) => {
      await window.playTo(place);
      const { world, tally } = window;
      const { gl } = tally;
      const { scene, renderer, lion, pace } = world;
      pace.use(kind);
      const watch = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      const name = ({ material }) => material?.customProgramCacheKey?.() ?? "";
      const hide = (test) => () => {
        const gone = [];
        scene.traverse((thing) => {
          if (thing.isMesh && thing.visible && test(thing)) gone.push(thing);
        });
        for (const thing of gone) thing.visible = false;
        return () => gone.forEach((thing) => (thing.visible = true));
      };
      const full = pace.look.ratio;
      const size = (part) => {
        pace.look.ratio = full * part;
        world.fit();
        for (let i = 0; i < 3; i++) world.draw();
      };
      const canvas = renderer.domElement;
      const variants = {
        everything: () => () => {},
        "one dot": () => {
          renderer.setScissorTest(true);
          renderer.setScissor(0, 0, 1, 1);
          return () => {
            renderer.setScissorTest(false);
          };
        },
        "no painting": () => {
          tally.skip = true;
          return () => (tally.skip = false);
        },
        "no sending": () => {
          gl.bufferSubData = () => {};
          return () => delete gl.bufferSubData;
        },
        "no shadow maps": () => {
          const was = renderer.shadowMap.render;
          renderer.shadowMap.render = () => {};
          return () => (renderer.shadowMap.render = was);
        },
        "no lamps": () => {
          const all = [];
          const seen = new Set();
          scene.traverse((thing) => {
            const m = thing.material;
            if (!m || seen.has(m)) return;
            seen.add(m);
            const u = renderer.properties?.get(m)?.uniforms?.uNight;
            if (u && !all.some(([x]) => x === u)) all.push([u, u.value]);
          });
          for (const [u] of all) u.value = 0;
          return () => all.forEach(([u, v]) => (u.value = v));
        },
        built: hide((t) => name(t) === "built"),
        ground: hide((t) => /^(street|paving|lawn|sand|water)/.test(name(t))),
        facade: hide((t) => name(t) === "facade"),
        figures: hide((t) => /^(sculpted|fur|dressed|locks)/.test(name(t))),
        folk: hide((t) => name(t) === "folk"),
        cars: hide((t) => /^(bodywork|glass)/.test(name(t))),
        trees: hide((t) => /^(foliage|bark)/.test(name(t))),
        nothing: () => {
          scene.visible = false;
          return () => (scene.visible = true);
        },
      };
      const took = {};
      const dot = new Uint8Array(4);
      const wait = () => new Promise((go) => requestAnimationFrame(go));
      const parts = [1, 0.5];
      for (const part of parts) {
        size(part);
        for (let round = 0; round < rounds; round++)
          for (const [key, take] of Object.entries(variants)) {
            const back = take();
            world.draw();
            world.draw();
            const query = watch && gl.createQuery();
            const from = performance.now();
            if (query) gl.beginQuery(watch.TIME_ELAPSED_EXT, query);
            else gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
            for (let k = 0; k < (watch ? 4 : 1); k++) world.draw();
            const list = ((took[key] ??= {})[part] ??= []);
            if (query) {
              gl.endQuery(watch.TIME_ELAPSED_EXT);
              gl.flush();
              do await wait();
              while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE));
              list.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 4e6);
              gl.deleteQuery(query);
            } else {
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
              list.push(performance.now() - from);
              await new Promise((go) => setTimeout(go));
            }
            back();
          }
      }
      size(1);
      return { took, pixels: [canvas.width, canvas.height].join("x"), smooth: gl.getContextAttributes().antialias };
    },
    [place, kind, Number(process.env.ROUNDS ?? 21)],
  );
  console.log(`== ${kind} ${id} ${all.pixels}, smooth edges ${all.smooth}`);
  const base = [1, 0.5].map((part) => mid(all.took.everything[part]));
  for (const [key, lists] of Object.entries(all.took)) {
    const row = [1, 0.5].map((part, i) => {
      const ms = mid(lists[part]);
      return `${ms.toFixed(2)} (${(ms - base[i]).toFixed(2)})`;
    });
    console.log(`  ${key.padEnd(15)} all dots ${row[0]}   a quarter of them ${row[1]}`);
  }
}
await browser.close();
