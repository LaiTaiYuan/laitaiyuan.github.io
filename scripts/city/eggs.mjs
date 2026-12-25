// Finds every easter egg of LAI CITY the way a visitor has to: first it walks
// the whole city to learn where the lion gets on foot at all, then it puts him
// next to each of them, at the hour and with the look it takes, and presses the
// button where there is one. Nothing is drawn, so it takes about a minute.
//
//   npm run dev            (the game is only within reach on the dev server)
//   NODE_PATH=… node scripts/city/eggs.mjs [egg …]
import { createRequire } from "node:module";
import process from "node:process";

const { chromium } = createRequire(import.meta.url)("playwright");
const url = `${process.env.BASE ?? "http://localhost:5173"}/city/`;
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 480, height: 300 } });
page.on("pageerror", (error) => console.log("error:", error.message));
await page.addInitScript(() =>
  localStorage.setItem(
    "lai-city",
    JSON.stringify({ done: ["studio"], quality: "low" }),
  ),
);
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.click(".city-play:not(:disabled)");
await page.waitForFunction(() => window.world && window.game, null, {
  timeout: 90000,
});
const results = await page.evaluate(async (wanted) => {
  const { world, game } = window;
  world.stop();
  world.start = () => {};
  const [{ fence, ground }, { eggs }] = await Promise.all([
    import("/src/city/plan.ts"),
    import("/src/data/city.ts"),
  ]);
  // Everywhere he gets to on foot from where he starts, half a metre at a time
  const [STEP, WIDE] = [0.5, 1200];
  const cell = (x, z) =>
    (Math.round(z / STEP) + WIDE / 2) * WIDE + Math.round(x / STEP) + WIDE / 2;
  const at = (key) => ({
    x: ((key % WIDE) - WIDE / 2) * STEP,
    z: (Math.floor(key / WIDE) - WIDE / 2) * STEP,
  });
  const open = (x, z) => {
    const spot = { x, y: ground(x, z), z };
    return !world.solids.push(spot, 0.36) && !fence(spot);
  };
  const seen = new Uint8Array(WIDE * WIDE);
  const way = [cell(-108, 47)];
  seen[way[0]] = 1;
  while (way.length) {
    const key = way.pop();
    for (const next of [key - 1, key + 1, key - WIDE, key + WIDE]) {
      if (seen[next]) continue;
      seen[next] = 2;
      const { x, z } = at(next);
      if (!open(x, z)) continue;
      seen[next] = 1;
      way.push(next);
    }
  }
  const near = (egg) => {
    let best = null;
    const reach = Math.min(egg.reach, 20) - 0.15; // the moon is everywhere
    for (let x = egg.x - reach; x <= egg.x + reach; x += STEP)
      for (let z = egg.z - reach; z <= egg.z + reach; z += STEP) {
        const key = cell(x, z);
        const spot = at(key);
        const far = Math.hypot(spot.x - egg.x, spot.z - egg.z);
        if (seen[key] === 1 && far < reach && (!best || far < best.far))
          best = { ...spot, far };
      }
    return best;
  };
  const run = async (seconds, done = () => false) => {
    for (let i = 0; i < seconds * 30; i++) {
      world.step(1 / 30);
      if (i % 10 === 0) await new Promise((go) => setTimeout(go));
      if (done()) return true;
    }
    return done();
  };
  // Three of them come with the rain: one under a roof, one where scooters wait
  // at a red light, and one when it is over, with the sun behind him
  const rained = async (id, found) => {
    game.roam();
    world.setHour(0.3, true);
    let how = "";
    if (id === "shelter") {
      world.pour(60);
      for (let key = 0; key < seen.length && !found(); key++) {
        if (seen[key] !== 1) continue;
        const { x, z } = at(key);
        if (!world.solids.roofed(x, ground(x, z), z)) continue;
        world.moveTo(x, z, 0);
        await run(12, found);
        how = `at ${x}, ${z}`;
        break;
      }
    } else if (id === "raincoats") {
      world.pour(400);
      for (const [x, z] of [
        [-34, -34],
        [50, 50],
        [-118, 50],
        [50, -118],
      ]) {
        world.moveTo(x, z, 0);
        for (let k = 0; k < 70 && !found(); k++) await run(1, found);
        how = `at ${x}, ${z}`;
        if (found()) break;
      }
    } else {
      world.pour(10);
      world.moveTo(-108, 47, 0);
      await run(32);
      for (let k = 0; k < 16 && !found(); k++) {
        world.view.yaw = k * (Math.PI / 8);
        await run(1.5, found);
        how = `after ${k + 1} looks`;
      }
    }
    world.pour(0, true);
    return how;
  };
  const out = [];
  for (const { id, ask } of eggs) {
    if (wanted.length && !wanted.includes(id)) continue;
    const found = () => game.hud.eggs.includes(id);
    if (["shelter", "raincoats", "rainbow"].includes(id)) {
      const how = found() ? "earlier" : await rained(id, found);
      out.push({ id, ok: found(), places: 1, reached: 1, how });
      continue;
    }
    const places = world.town.eggs.filter((egg) => egg.id === id);
    let reached = 0;
    let how = "";
    if (found()) how = "on the way to another one";
    for (const egg of places) {
      const spot = near(egg);
      if (!spot) continue;
      reached++;
      for (const hour of [0, 2]) {
        if (found()) break;
        game.roam();
        world.setHour(hour, true);
        // Whatever moves about may have gone on meanwhile
        const now = near(egg) ?? spot;
        world.moveTo(now.x, now.z, Math.atan2(egg.x - now.x, egg.z - now.z));
        await run(0.6, found);
        if (ask && !found()) {
          await run(2, () => game.hud.button === ask);
          if (game.hud.button === ask) game.act();
        }
        if (found()) how = `hour ${hour}, ${now.far.toFixed(1)} m away`;
      }
      if (found()) break;
    }
    // Some of them come by, and one has to look for others
    if (!found() && reached) {
      world.setHour(2, true);
      const egg = places.find(near);
      for (let k = 0; k < 64 && !found(); k++) {
        const spot = near(egg) ?? { x: egg.x, z: egg.z };
        world.moveTo(spot.x, spot.z, 0);
        world.view.yaw = (k % 16) * (Math.PI / 8);
        world.view.pitch = [-0.2, -0.4][Math.floor(k / 16) % 2];
        await run(1.5, found);
        if (found()) how = `after ${k + 1} looks`;
      }
    }
    out.push({ id, ok: found(), places: places.length, reached, how });
  }
  return { out, count: game.hud.eggs.length, all: eggs.length };
}, process.argv.slice(2));
for (const { id, ok, places, reached, how } of results.out) {
  console.log(
    `${ok && reached ? "ok  " : "FAIL"} ${id.padEnd(12)} ${reached} of ${places} within reach  ${how}`,
  );
  if (!ok || !reached) process.exitCode = 1;
}
console.log(`${results.count} of ${results.all} found`);
await browser.close();
