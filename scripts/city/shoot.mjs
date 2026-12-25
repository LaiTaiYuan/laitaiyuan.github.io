// Takes the pictures of /city/ inside the game itself: the poster, the one for
// sharing and one of every mission, into public/images/city. To be run again
// after the city or the lion change.
//
//   npm run dev
//   NODE_PATH=… node scripts/city/shoot.mjs [poster | mission …]
//
// OUT puts them somewhere else, to compare them first. Not for the page but to
// look at, and only with OUT: `starts [mission …]`, what a visitor sees first in
// every mission. Are the signs whole, and is what to do in sight?
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import process from "node:process";

const { chromium } = createRequire(import.meta.url)("playwright");
const out = process.env.OUT ?? "public/images/city";

// Seconds into the mission, played by itself, then where the camera stands and
// what it looks at (relative to the lion with `with`), and its angle
const missions = {
  studio: {
    after: 6.5,
    from: [4.6, 1.3, 1.6],
    to: [-1, 1.5, -0.6],
    with: true,
    angle: 55,
  },
  campus: {
    after: 3.2,
    from: [2.6, 1.6, 3.4],
    to: [-1.2, 2.1, -3],
    with: true,
    angle: 58,
  },
  stack: { after: 3.4 },
  cloud: { after: 7.4 },
  office: {
    after: 1.6,
    from: [80.5, 1.5, 30.4],
    to: [85.4, 4.4, 8],
    angle: 60,
    lion: [79.6, 26.4, 2.5, null],
    fill: [70, 4, 34],
  },
  homes: {
    after: 3.4,
    from: [-90.6, 1.7, 71.6],
    to: [-96, 1.9, 66.4],
    angle: 62,
    lion: [-93.4, 67.4, -1.9, null],
  },
  hospital: {
    after: 12,
    from: [3.6, 2, 6.4],
    to: [-0.6, 1.9, 0],
    with: true,
    angle: 52,
  },
  exam: {
    after: 1.6,
    from: [163.9, 1.5, -78.2],
    to: [168.2, 3.7, -95],
    angle: 60,
    lion: [165.2, -81.6, -0.4, "talk"],
  },
  plaza: {
    after: 5.6,
    from: [-81.8, 1.6, 24.4],
    to: [-84.2, 2.4, 12],
    angle: 58,
    lion: [-83.4, 21.6, 0.5, "wave"],
  },
  wheel: {
    after: 3,
    from: [-153.4, 1.4, 79],
    to: [-166, 5.6, 79.6],
    angle: 58,
    lion: [-156.2, 78.2, 1.4, "wave"],
    fill: [-147.6, 5, 73],
  },
  expo: {
    after: 13,
    from: [3.4, 1.8, 4.6],
    to: [-0.6, 1.8, -2],
    with: true,
    angle: 60,
  },
  tools: {
    after: 1.2,
    from: [0.8, 1.6, -70.5],
    to: [-0.4, 2.7, -84],
    angle: 58,
    lion: [-0.8, -73.6, 0.35, "wave"],
    fill: [4.6, 4.6, -65],
  },
  stage: {
    after: 7,
    from: [1.3, 2.4, 176],
    to: [-0.2, 3.1, 183],
    angle: 62,
  },
  mile: {
    after: 14.5,
    from: [6.4, 1.5, 2],
    to: [-2, 2.2, -0.4],
    with: true,
    angle: 58,
  },
};
const poster = {
  from: [-129.6, 1, 39.2],
  to: [-139.6, 3.1, 44.3],
  angle: 50,
  lion: [-132.6, 39.2, 1.3, "talk"],
  fill: [-125.6, 4.4, 34.8],
};
// For a screen that is held upright: he and the wheel fill the upper third, the
// words lie over the road below
const tall = {
  from: [-128.9, 1.1, 38.3],
  to: [-139.6, -0.1, 44.4],
  angle: 66,
  lion: [-131.7, 39.2, 1.5, "wave"],
  fill: [-125.6, 4.4, 34.8],
};

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
await mkdir(out, { recursive: true });
async function open(width, height, scale) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  page.on("pageerror", (error) => console.log("error:", error.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      "lai-city",
      JSON.stringify({ done: ["studio"], quality: "high" }),
    ),
  );
  await page.goto(`${process.env.BASE ?? "http://localhost:5173"}/city/`, {
    waitUntil: "domcontentloaded",
  });
  await page.click(".city-play:not(:disabled)");
  await page.waitForFunction(() => window.world && window.game, null, {
    timeout: 90000,
  });
  await page.evaluate(() => {
    const { world, game } = window;
    world.stop();
    world.start = () => {};
    world.pace.use("high"); // the finest look, however long it takes to paint
    window.play = async (id, seconds, hands = true) => {
      void game.start(id);
      let pressed = -99;
      for (let i = 0; i < seconds * 30; i++) {
        world.step(1 / 30);
        await Promise.resolve();
        if (i % 4 === 0) await new Promise((go) => setTimeout(go));
        if (!hands) continue;
        const { hud } = game;
        if (world.target && !world.auto) world.setAuto(true);
        if (
          hud.button &&
          i - pressed > 24 &&
          (!world.nearestRide() || ["studio", "hospital"].includes(id)) &&
          !world.me.ride
        ) {
          pressed = i;
          game.act();
        }
        for (const beat of hud.beats?.list ?? [])
          if (!beat.hit && Math.abs(beat.at - hud.beats.now) < 0.1)
            game.hit(beat.lane);
      }
    };
    window.frame = (shot) => {
      world.setTarget(null);
      game.column.visible = false;
      const { me, view, camera } = world;
      const who = world.at();
      const base = shot.with ? [who.x, who.y, who.z] : [0, 0, 0];
      const spot = (to) =>
        camera.position.clone().set(...to.map((v, i) => v + base[i]));
      if (shot.lion) {
        view.photo = false;
        const [x, z, heading, act] = shot.lion;
        world.moveTo(x, z, heading);
        me.held = true;
        me.act = act;
        // Whoever is in the way comes round some other corner
        for (const other of world.folk.walkers)
          if (Math.hypot(other.x - x, other.z - z) < 7) other.x = other.z = 900;
      }
      if (shot.fill) view.lights = spot(shot.fill);
      if (shot.from) {
        view.shot = { from: spot(shot.from), to: spot(shot.to) };
        // Everything holds its pose while the camera gets there
        for (let i = 0; i < (shot.lion ? 60 : 1); i++) {
          if (shot.lion)
            Object.assign(me, {
              x: shot.lion[0],
              z: shot.lion[1],
              heading: shot.lion[2],
            });
          world.step(shot.lion ? 1 / 30 : 0.0001);
        }
        camera.position.copy(view.shot.from);
        camera.lookAt(view.shot.to);
      }
      if (shot.angle) {
        camera.fov = shot.angle;
        camera.updateProjectionMatrix();
      }
    };
    // Drawn, then cut to size
    window.take = (width, height, type, quality) => {
      world.draw();
      world.draw(); // the shadows and the mirror take turns
      const canvas = world.renderer.domElement;
      const paper = document.createElement("canvas");
      paper.width = width;
      paper.height = height;
      const cut = Math.min(canvas.width / width, canvas.height / height);
      const c = paper.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(
        canvas,
        (canvas.width - width * cut) / 2,
        (canvas.height - height * cut) / 2,
        width * cut,
        height * cut,
        0,
        0,
        width,
        height,
      );
      return paper.toDataURL(type, quality).split(",")[1];
    };
  });
  return page;
}
const save = async (
  page,
  name,
  width,
  height,
  type = "image/webp",
  quality = 0.84,
) => {
  const data = await page.evaluate(
    (all) => window.take(...all),
    [width, height, type, quality],
  );
  await writeFile(`${out}/${name}`, Buffer.from(data, "base64"));
  console.log(name);
};

const wanted = process.argv.slice(2);
const starts = wanted.includes("starts") && process.env.OUT;
const some = Object.keys(missions).filter((id) => wanted.includes(id));
const all = some.length ? some : Object.keys(missions);
const todo = starts || (wanted.length && !some.length) ? [] : all;
const jobs = [];
if (starts)
  jobs.push(async () => {
    const page = await open(1280, 720, 1);
    for (const id of all) {
      await page.evaluate((id) => window.play(id, 3, false), id);
      await save(page, `start-${id}.jpg`, 1280, 720, "image/jpeg");
    }
    await page.close();
  });
const stills = async () => {
  if (!todo.length) return;
  const page = await open(960, 600, 1);
  while (todo.length) {
    const id = todo.shift();
    await page.evaluate(
      ([id, seconds]) => window.play(id, seconds),
      [id, missions[id].after],
    );
    await page.evaluate((shot) => window.frame(shot), missions[id]);
    await save(page, `${id}-640.webp`, 640, 400);
  }
  await page.close();
};
jobs.push(stills, stills);
const posters = async (shot, width, height, sizes, name, quality) => {
  const page = await open(width, height, sizes[0] / width);
  await page.evaluate(() => {
    const { world, game } = window;
    game.roam();
    world.setTarget(null);
    world.setHour(0.92, true);
    Object.assign(world.roadster, { x: -138.2, z: 44.8, heading: 0.95 });
  });
  await page.evaluate((shot) => window.frame(shot), shot);
  for (const size of sizes)
    await save(
      page,
      `${name}-${size}.webp`,
      size,
      (size * height) / width,
      "image/webp",
      quality,
    );
  if (shot === poster)
    await save(page, "share.jpg", 1200, 630, "image/jpeg", 0.86);
  await page.close();
};
if (!wanted.length || wanted.includes("poster"))
  jobs.push(
    () => posters(poster, 1600, 900, [2400, 1600, 800], "poster", 0.84),
    () => posters(tall, 800, 1200, [1600, 1200, 800], "poster-tall", 0.72),
  );
// Two at a time: a third city would starve the others of the machine
await Promise.all(
  [0, 1].map(async () => {
    while (jobs.length) await jobs.shift()();
  }),
);
await browser.close();
