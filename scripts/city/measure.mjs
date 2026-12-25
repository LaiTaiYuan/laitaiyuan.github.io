// How smoothly LAI CITY runs, in numbers that do not need a graphics card, and
// what would only go wrong on one.
//
//   npm run dev
//   NODE_PATH=… node scripts/city/measure.mjs [frames | late | sums | ghosts | traffic | pixels | again | entry] [high | low]
//
//   frames  what one frame asks for in five places: milliseconds of the main
//           thread, draws, triangles, kilobytes thrown away
//   late    what is still being prepared once the city is on the screen: every
//           shader, picture or model that is sent then makes a frame late
//   sums    the picture on a machine that is strict about impossible sums. A
//           graphics chip answers pow(-1.0, 2.4) with "not a number", which
//           spreads; the software here forgives it. Fails if any place is dark
//   ghosts  whether everybody is where he is. On the run and at the wheel every
//           picture is painted twice, the way it comes and from scratch; where
//           they differ, something was left over from the moment before, and one
//           sees two of it. Fails if anything of any size does
//   traffic whether everybody on the road stays out of everybody else, and
//           gets on: two minutes in four places. Fails if a car is deep in
//           another one, or stands for longer than a red light
//   pixels  how long the software takes to paint a frame: only to compare one
//           version with another on the same machine
//   again   in and out of the city six times: what stays behind in memory. Fails
//           if every visit leaves something
//   entry   where the time goes from the button to the city, and how fine the
//           pictures are then and twelve seconds later: twice, because the
//           browser keeps the shaders of the first time
//
// Two more are for a computer with a card, in a window that can be seen:
//
//   parts   what the card spends its time on: how much less it takes without the
//           shadows, the mirror, the trees and so on
//   live    plays by itself for a minute (`live all`: some of every mission, four
//           minutes) and tells how long it took to get in, how evenly the frames
//           came and how long the card worked on each. It needs nothing from the
//           dev server, so URL can be the site as it is published
//
//   CHROME="C:/…/chrome.exe" URL=https://… node scripts/city/measure.mjs live
//
// SIZE=1600x900 is the window, FLAGS go to the browser (which card to use, for
// one), OUT is where pictures are put. Playwright or puppeteer-core will do.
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
const real = live || jobs.includes("parts") || Boolean(process.env.CHROME);
// Below 1000 it is the city of a phone, with half of the cars
const size = real
  ? "1600x900"
  : jobs.includes("traffic")
    ? "1024x576"
    : "640x360";
const [wide, high] = (process.env.SIZE ?? size).split("x").map(Number);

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

const reports = {
  async frames(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const place of places) {
      const [id] = place;
      const all = await page.evaluate(async (place) => {
        const { world, tally } = window;
        await window.playTo(place);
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
      }, place);
      console.log(
        `${kind} ${id.padEnd(7)} step ${middle(all.steps).toFixed(2)} ms  draw ${middle(all.draws).toFixed(2)} ms  longest ${Math.max(...all.steps.map((ms, i) => ms + all.draws[i])).toFixed(1)} ms  ${all.calls.toFixed(0)} draws  ${(all.triangles / 1000).toFixed(0)}k triangles  ${all.waste.toFixed(0)} kB`,
      );
    }
    await browser.close();
  },

  async late(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const place of places) {
      const [id] = place;
      const all = await page.evaluate(async (place) => {
        const { world, tally } = window;
        const before = { ...tally };
        await window.playTo(place);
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
      }, place);
      console.log(
        `${kind} ${id.padEnd(7)} ${all.links} shaders  ${all.pictures} pictures  ${all.models} models (${(all.bytes / 1024).toFixed(0)} kB) sent while playing`,
      );
      if (all.links) process.exitCode = 1;
    }
    await browser.close();
  },

  async sums(kind) {
    const { browser, page } = await enterDev({ quality: kind, strict: true });
    for (const place of places) {
      const [id] = place;
      const all = await page.evaluate(async (place) => {
        await window.playTo(place);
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
      }, place);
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

  async ghosts(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const how of ["run", "drive", "rain"]) {
      const all = await page.evaluate(
        async ([how, kind]) => {
          const { world, game } = window;
          const { renderer, view, input, roadster } = world;
          world.pace.use(kind); // the finest, however slow
          game.roam();
          world.setTarget(null);
          if (how === "drive") {
            Object.assign(roadster, { x: -123.2, z: 60, heading: Math.PI });
            world.enter(roadster);
            roadster.ahead = 18;
          } else world.moveTo(-108, 40, Math.PI / 2);
          if (how === "rain") world.pour(999);
          for (let i = 0; how === "rain" && i < 300; i++) world.step(1 / 30);
          view.yaw = world.at().heading + 0.6;
          const paper = document.createElement("canvas");
          const canvas = renderer.domElement;
          [paper.width, paper.height] = [canvas.width, canvas.height];
          const c = paper.getContext("2d", { willReadFrequently: true });
          // The alpha of a dot says how bright it was, not what is behind it
          c.globalCompositeOperation = "copy";
          const seen = () => {
            world.draw();
            c.drawImage(canvas, 0, 0);
            return c.getImageData(0, 0, paper.width, paper.height).data;
          };
          const move = () => {
            input.y = 1;
            input.run = true;
            world.step(1 / 60);
          };
          for (let i = 0; i < 50; i++) move();
          world.draw();
          world.draw();
          let worst = { share: -1 };
          for (let i = 0; i < 4; i++) {
            move();
            const comes = seen();
            const picture = canvas.toDataURL("image/jpeg", 0.9);
            world.fit(); // nothing it kept is good any more
            const fresh = seen();
            let other = 0;
            for (let k = 0; k < comes.length; k += 4)
              if (
                Math.abs(comes[k] - fresh[k]) +
                  Math.abs(comes[k + 1] - fresh[k + 1]) +
                  Math.abs(comes[k + 2] - fresh[k + 2]) >
                36
              )
                other++;
            const share = (other / comes.length) * 4;
            if (share > worst.share) worst = { share, picture };
          }
          world.leave();
          return worst;
        },
        [how, kind],
      );
      const bad = all.share > 0.0004;
      console.log(
        `${kind} ${how.padEnd(7)} ${bad ? "FAIL" : "ok  "} ${(all.share * 100).toFixed(2)}% of the picture was from the moment before`,
      );
      if (process.env.OUT)
        await writeFile(
          `${process.env.OUT}-${kind}-ghosts-${how}.jpg`,
          Buffer.from(all.picture.split(",")[1], "base64"),
        );
      if (bad) process.exitCode = 1;
    }
    await browser.close();
  },

  async traffic(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    const all = await page.evaluate(async () => {
      const { world, game } = window;
      const { traffic } = world;
      world.draw = () => {};
      game.roam();
      world.setTarget(null);
      // How far a car reaches to either side of its middle on some line, and
      // how deep two of them are in each other
      const lines = ({ car: { root } }) => {
        const [sin, cos] = [
          Math.sin(root.rotation.y),
          Math.cos(root.rotation.y),
        ];
        return [
          [sin, cos],
          [cos, -sin],
        ];
      };
      const half = (one, x, z) => {
        const { length, width } = one.car.make;
        const [[ax, az], [bx, bz]] = lines(one);
        return (
          Math.abs(ax * x + az * z) * length + Math.abs(bx * x + bz * z) * width
        );
      };
      const deep = (a, b) =>
        Math.min(
          ...[...lines(a), ...lines(b)].map(
            ([x, z]) =>
              half(a, x, z) +
              half(b, x, z) -
              Math.abs((a.x - b.x) * x + (a.z - b.z) * z),
          ),
        );
      const stands = traffic.map(() => 0);
      const out = { deepest: 0, who: "", longest: 0, metres: 0, seconds: 0 };
      for (const [x, z] of [
        [-168, 45],
        [126, 130],
        [-42, 30],
        [42, -60],
      ]) {
        world.moveTo(x, z, 0);
        for (let i = 0; i < 900; i++) {
          world.step(1 / 30);
          out.seconds += 1 / 30;
          for (const [k, { speed }] of traffic.entries()) {
            out.metres += speed / 30 / traffic.length;
            stands[k] = speed < 0.2 ? stands[k] + 1 / 30 : 0;
            out.longest = Math.max(out.longest, stands[k]);
          }
          // Whoever has just come along another street has settled by then
          if (i < 60 || i % 5) continue;
          const near = traffic.filter(
            (one) => Math.hypot(one.x - x, one.z - z) < 90,
          );
          for (const [k, a] of near.entries())
            for (const b of near.slice(k + 1)) {
              const now = deep(a, b);
              if (now <= out.deepest) continue;
              out.deepest = now;
              out.who = `${a.car.kind} and ${b.car.kind} at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`;
            }
          if (i % 30 === 0) await new Promise((go) => setTimeout(go));
        }
      }
      return { ...out, cars: traffic.length };
    });
    const bad = all.deepest > 0.5 || all.longest > 40;
    console.log(
      `${kind} traffic ${bad ? "FAIL" : "ok  "} ${all.cars} on the road, ${(all.metres / all.seconds).toFixed(1)} m/s, the longest stand ${all.longest.toFixed(0)} s, the deepest in another ${all.deepest.toFixed(2)} m${all.who && ` (${all.who})`}`,
    );
    if (bad) process.exitCode = 1;
    await browser.close();
  },

  async entry(kind) {
    const { browser, page, until } = await enter({
      quality: chosen.length ? kind : "",
    });
    const steps = [
      ["0.3", "files"],
      ["0.4", "sky"],
      ["0.7", "town"],
      ["0.85", "people"],
      ["0.95", "shaders"],
      ["rehearsed", "rehearsal"],
      ["weighed", "choosing"],
    ];
    for (const time of ["first ", "second"]) {
      await page.waitForSelector(".city-play:not(:disabled)");
      const began = await page.evaluate(() => {
        document.querySelector(".city-play").click();
        return performance.now();
      });
      await until(() => performance.getEntriesByName("city weighed").length);
      const { marks, pixels } = await page.evaluate(() => ({
        marks: performance
          .getEntriesByType("mark")
          .map(({ name, startTime }) => [name, startTime]),
        pixels: [window.tally.gl.canvas.width, window.tally.gl.canvas.height],
      }));
      let last = began;
      const parts = steps.map(([mark, name]) => {
        // In the dev server two are built at once, and the later one stays
        const at = marks.findLast(([it]) => it === `city ${mark}`)[1];
        const took = at - last;
        last = at;
        return `${name} ${took.toFixed(0)}`;
      });
      console.log(
        `${chosen.length ? kind : "auto"} ${time} ${(last - began).toFixed(0)} ms: ${parts.join(", ")}; ${pixels.join("x")}`,
      );
      // It may find out while it runs that there is time for more (pace.ts), and
      // keeps that for the next time when the menu opens
      await until(() => document.querySelector(".city-loading.is-over"));
      const from = await page.evaluate(() => performance.now());
      await new Promise((go) => setTimeout(go, 12000));
      await page.keyboard.press("KeyM");
      await page.waitForSelector(".city-menu");
      const then = await page.evaluate((from) => {
        const { frames, gl } = window.tally;
        const at = frames.map(([now]) => now).filter((now) => now > from);
        const gaps = at.slice(1).map((now, i) => now - at[i]);
        const beat = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
        return {
          pixels: [gl.canvas.width, gl.canvas.height].join("x"),
          late: gaps.filter((gap) => gap > beat * 1.5).length,
          of: gaps.length,
          longest: Math.max(...gaps),
          worn: JSON.parse(localStorage.getItem("lai-city")).worn,
        };
      }, from);
      console.log(
        `            12 seconds later ${then.pixels}, ${then.worn ? `${then.worn.glow ? "with" : "without"} glow and mirror` : "not settled yet"}; ${then.late} of ${then.of} pictures late, the longest wait ${then.longest.toFixed(0)} ms`,
      );
      await page.reload({ waitUntil: "domcontentloaded" });
    }
    await browser.close();
  },

  async again(kind) {
    const { browser, page, until } = await enter({ quality: kind });
    const left = [];
    for (let k = 0; k < 6; k++) {
      await page.click(".city-play:not(:disabled)");
      await until(
        () =>
          document.querySelector(".city-game") &&
          !document.querySelector(".city-loading:not(.is-over)"),
      );
      await new Promise((go) => setTimeout(go, 1500));
      // Out by the last button of the menu
      await page.keyboard.press("KeyM");
      await page.waitForSelector(".city-menu");
      await page.evaluate(() =>
        [...document.querySelectorAll(".city-menu button")].at(-1).click(),
      );
      await until(() => !document.querySelector(".city-game"));
      left.push(
        await page.evaluate(async () => {
          for (let i = 0; i < 4; i++) {
            window.gc();
            await new Promise((go) => setTimeout(go, 100));
          }
          return performance.memory.usedJSHeapSize / 1e6;
        }),
      );
    }
    // The first two bring what is kept for the next time
    const each = (left.at(-1) - left[1]) / 4;
    console.log(
      `${kind} ${each > 4 ? "FAIL" : "ok  "} ${left.map((mb) => mb.toFixed(1)).join(" ")} MB, ${each.toFixed(1)} MB more for each visit`,
    );
    if (each > 4) process.exitCode = 1;
    await browser.close();
  },

  async pixels(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const place of places.slice(0, 4)) {
      const [id] = place;
      const times = await page.evaluate(async (place) => {
        await window.playTo(place);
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
      }, place);
      console.log(
        `${kind} ${id.padEnd(7)} ${middle(times).toFixed(0)} ms a frame, painted in software at ${wide}x${high}`,
      );
    }
    await browser.close();
  },

  async parts(kind) {
    const { browser, page } = await enterDev({ quality: kind });
    for (const place of places) {
      const [id] = place;
      const all = await page.evaluate(
        async ([place, kind]) => {
          await window.playTo(place);
          const { world, tally } = window;
          const { gl } = tally;
          const { scene, renderer, lion, pace } = world;
          pace.use(kind); // the finest, however slow
          const watch = gl.getExtension("EXT_disjoint_timer_query_webgl2");
          const hide = (test) => () => {
            const gone = [];
            scene.traverse((thing) => {
              if (!thing.visible || !thing.material || !test(thing)) return;
              thing.visible = false;
              gone.push(thing);
            });
            return () => gone.forEach((thing) => (thing.visible = true));
          };
          const of =
            (...names) =>
            ({ material }) =>
              names.includes(material.customProgramCacheKey?.());
          const swap = (thing, key, value) => () => {
            const before = thing[key];
            thing[key] = value;
            return () => (thing[key] = before);
          };
          const smaller = (part) => () => {
            const { ratio } = pace.look;
            const to = (next) => {
              pace.look.ratio = next;
              world.fit();
            };
            to(ratio * part);
            return () => to(ratio);
          };
          const variants = {
            everything: () => () => {},
            shadows: swap(renderer.shadowMap, "render", () => {}),
            mirror: swap(pace.look, "mirror", false),
            glow: swap(pace.look, "glow", false),
            fur: () => {
              lion.hair(0);
              return () => lion.hair(pace.look.hair);
            },
            figures: hide(of("sculpted", "fur")),
            cars: hide(of("bodywork", "glass")),
            walls: hide(of("facade")),
            clay: hide(of("built")),
            crowd: hide(of("folk")),
            "small things": hide(of("ironwork", "signals", "painted", "cable")),
            trees: hide(({ material }) =>
              material.customProgramCacheKey?.().startsWith("foliage"),
            ),
            streets: hide(of("street")),
            paving: hide(of("paving")),
            nature: hide(of("lawn", "sand", "water", "woods")),
            sky: hide((thing) => thing.renderOrder === 5),
            lamps: hide((thing) => thing.renderOrder > 5),
            "half the pixels": smaller(Math.SQRT1_2),
            "a quarter of the pixels": smaller(0.5),
            "all of it": swap(scene, "visible", false),
          };
          const took = Object.fromEntries(
            Object.keys(variants).map((name) => [name, []]),
          );
          const dot = new Uint8Array(4);
          const wait = () => new Promise((go) => requestAnimationFrame(go));
          for (let round = 0; round < 7; round++)
            for (const [name, take] of Object.entries(variants)) {
              const back = take();
              world.draw();
              world.draw();
              const query = watch && gl.createQuery();
              const from = performance.now();
              if (query) gl.beginQuery(watch.TIME_ELAPSED_EXT, query);
              else gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
              for (let k = 0; k < 4; k++) world.draw();
              if (query) {
                gl.endQuery(watch.TIME_ELAPSED_EXT);
                gl.flush();
                do await wait();
                while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE));
                took[name].push(
                  gl.getQueryParameter(query, gl.QUERY_RESULT) / 4e6,
                );
                gl.deleteQuery(query);
              } else {
                gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
                took[name].push((performance.now() - from) / 4);
              }
              back();
              if (!watch && round > 1) break;
            }
          const facts = gl.getExtension("WEBGL_debug_renderer_info");
          return {
            card: gl.getParameter(facts.UNMASKED_RENDERER_WEBGL),
            size: [gl.canvas.width, gl.canvas.height].join("x"),
            took,
          };
        },
        [place, kind],
      );
      const whole = middle(all.took.everything);
      console.log(
        `${kind} ${id}: ${whole.toFixed(2)} ms at ${all.size}, ${all.card}\n  without ${Object.entries(
          all.took,
        )
          .slice(1)
          .map(
            ([name, list]) =>
              `${name} ${(middle(list) - whole).toFixed(2).replace("-", "−")}`,
          )
          .join(", ")}`,
      );
    }
    await browser.close();
  },
};

const spread = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const at = (part) => sorted[Math.floor((sorted.length - 1) * part)] ?? NaN;
  return [at(0.5), at(0.95), at(0.99), at(1)];
};
const rounded = (value) => Math.round(value * 10) / 10;
const pause = (ms) => new Promise((go) => setTimeout(go, ms));

// The rows of the menu, and how many seconds of each
const rounds = whole
  ? "studio campus stack cloud office homes hospital exam plaza wheel expo tools stage mile"
      .split(" ")
      .map((name, i) => [name, i + 1, i ? 14 : 20])
  : [
      ["studio", 1, 14],
      ["office", 5, 8],
      ["plaza", 9, 8],
      ["stage", 13, 8],
      ["mile", 14, 12],
    ];

async function watchLive() {
  const { browser, page, until } = await enter({ quality });
  const report = { url, size: `${wide}x${high}`, flags: process.env.FLAGS };
  report.refresh = await page.evaluate(
    () =>
      new Promise((done) => {
        const times = [];
        const tick = (now) => {
          times.push(now);
          if (times.length < 121) return void requestAnimationFrame(tick);
          const gaps = times.slice(1).map((time, i) => time - times[i]);
          done(1000 / gaps.sort((a, b) => a - b)[60]);
        };
        requestAnimationFrame(tick);
      }),
  );
  const beat = 1000 / report.refresh;
  const picture = async (name) => {
    if (process.env.OUT)
      await page.screenshot({
        path: `${process.env.OUT}-${name}.jpg`,
        type: "jpeg",
        quality: 80,
      });
  };
  // Starts counting again, and tells what was counted since
  const clear = () =>
    page.evaluate(() => {
      const { tally } = window;
      const { links, draws, triangles } = tally;
      Object.assign(tally, { frames: [], card: [] });
      tally.from = { links, draws, triangles, at: performance.now() };
    });
  const count = async (name, skip = 0) => {
    const got = await page.evaluate(() => {
      const { frames, card, links, draws, triangles, lost, from, gl, state } =
        window.tally;
      return {
        frames,
        card,
        links: links - from.links,
        draws: draws - from.draws,
        triangles: triangles - from.triangles,
        lost,
        from: from.at,
        state,
        pixels: [gl.canvas.width, gl.canvas.height].join("x"),
        // Only the dev server lets one see how it chose
        look: window.world?.pace.look,
        trials: window.world?.pace.trials,
      };
    });
    const gaps = got.frames
      .slice(1)
      .map(([at], i) => [at - got.frames[i][0], at]);
    // What came before is only looked at for the longest wait
    const before = gaps.filter(([, at]) => at < got.from + skip);
    const after = gaps.filter(([, at]) => at >= got.from + skip);
    const times = after.map(([ms]) => ms);
    const covered = (at) =>
      got.state.findLast(([since]) => since <= at)?.[1] ?? "page";
    const [wait, when] = before.sort(([a], [b]) => b - a)[0] ?? [];
    return {
      name,
      frames: times.length,
      perSecond: rounded(
        1000 / (times.reduce((a, b) => a + b, 0) / times.length),
      ),
      late: rounded(
        (times.filter((ms) => ms > beat * 1.5).length / times.length) * 100,
      ),
      stops: times.filter((ms) => ms > 50).map(Math.round),
      gap: spread(times).map(rounded),
      page: spread(got.frames.map(([, took]) => took)).map(rounded),
      card: got.card.length
        ? spread(got.card.map(([, took]) => took)).map(rounded)
        : null,
      draws: Math.round(got.draws / got.frames.length),
      triangles: Math.round(got.triangles / got.frames.length),
      links: got.links,
      lost: got.lost,
      pixels: got.pixels,
      look: got.look,
      trials: got.trials,
      change: wait && [Math.round(wait), covered(when - 1)],
    };
  };

  const began = await page.evaluate(() => {
    window.tally.look = true;
    document.querySelector(".city-play").click();
    return performance.now();
  });
  await until(() =>
    window.tally.state.some(([, name]) => /city|message/.test(name)),
  );
  // The first seconds are what everybody sees
  await page.evaluate(() => void (window.tally.look = false));
  await clear();
  await pause(6000);
  report.places = [await count("first")];
  await picture("first");
  await page.evaluate(() => void (window.tally.look = true));
  await pause(2000);
  const start = await page.evaluate(() => {
    const { tally } = window;
    tally.look = false;
    const facts = tally.gl?.getExtension("WEBGL_debug_renderer_info");
    return {
      card: facts && tally.gl.getParameter(facts.UNMASKED_RENDERER_WEBGL),
      smooth: tally.gl?.getContextAttributes()?.antialias,
      state: tally.state,
      seen: tally.seen,
      links: tally.links,
      ask: tally.ask,
    };
  });
  const since = (list) =>
    list.map(([at, what]) => [
      Math.round(at - began),
      typeof what === "number" ? Math.round(what) : what,
    ]);
  Object.assign(report, start, {
    state: since(start.state),
    seen: since(start.seen),
    ask: Math.round(start.ask),
  });
  for (const [name, row, seconds] of rounds) {
    // Through the menu, and from there the lion finds his own way
    // (a mission that ended meanwhile is put away first)
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() =>
        [...document.querySelectorAll(".city-sheet button")].pop()?.click(),
      );
      await pause(200);
    }
    await page.keyboard.press("KeyM");
    await pause(300);
    await clear();
    const there = await page.evaluate((row) => {
      const button = document.querySelector(
        `.city-list li:nth-child(${row}) button`,
      );
      button?.click();
      return Boolean(button);
    }, row);
    if (!there) {
      report.places.push({ name, missing: true });
      continue;
    }
    await pause(1600);
    await page.keyboard.press("KeyG");
    for (let s = 0; s < seconds; s++) {
      await pause(1000);
      if ((name === "studio" && s > 2 && s < 9) || name === "wheel") {
        // Into the car, and the photos from the wheel, as soon as there is a
        // button for it
        const button = await page.evaluate(() =>
          Boolean(document.querySelector(".city-acts > .city-key")),
        );
        if (button) await page.keyboard.press("KeyE");
      }
    }
    report.places.push(await count(name, 1600));
    await picture(name);
  }
  await browser.close();
  if (process.env.OUT)
    await writeFile(`${process.env.OUT}.json`, JSON.stringify(report));
  console.log(`${report.card}\n${report.refresh.toFixed(1)} Hz`);
  console.log(
    "covered by:",
    report.state.map((row) => row.join(" ")).join(", "),
  );
  console.log("light 0-255:", report.seen.map((row) => row[1]).join(" "));
  for (const [look, all] of report.places.at(-1).trials ?? [])
    console.log(
      `tried ${look.glow ? "with" : "without"} mirror and glow, ${look.ratio}: ${all.map((ms) => ms.toFixed(1)).join(" ")} ms`,
    );
  console.log("milliseconds are middle / 95% / 99% / longest");
  for (const one of report.places)
    console.log(
      one.missing
        ? `${one.name}: not there`
        : `${one.name.padEnd(8)} ${one.perSecond} a second, ${one.late}% late, ${one.stops.length} stops over 50 ms (${one.stops.slice(0, 8).join(" ") || "none"}); between frames ${one.gap.join(" / ")}, page ${one.page.join(" / ")}, card ${one.card?.join(" / ") ?? "unknown"}; ${one.pixels}, ${one.draws} draws, ${Math.round(one.triangles / 1000)}k triangles, ${one.links} shaders${one.look ? `, ${one.look.glow ? "with" : "without"} mirror and glow` : ""}${one.change ? `; getting there ${one.change.join(" ms, ")}` : ""}`,
    );
}

if (live) await watchLive();
else
  for (const job of jobs) {
    console.log(`\n${job}`);
    const kinds = job === "entry" ? ["high"] : ["high", "low"];
    for (const kind of chosen.length ? chosen : kinds) await reports[job](kind);
  }
