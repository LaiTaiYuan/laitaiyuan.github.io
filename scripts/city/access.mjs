// Plays LAI CITY the way WCAG 2.2 AA promises it can be played, with real key
// presses: no letters, no time limits, nothing dragged. The lion finds his own
// way, everything else is Tab, Enter, Space, Esc and the arrow keys. On the way
// it looks where the focus is, reads what a screen reader is told, and has
// axe-core look at every kind of screen. Takes about a minute.
//
//   npm run dev            (the game is only within reach on the dev server)
//   NODE_PATH=…:…/axe node scripts/city/access.mjs [rules | mission …]
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import process from "node:process";

const need = createRequire(import.meta.url);
const { chromium } = need("playwright");
const axe = await readFile(need.resolve("axe-core/axe.min.js"), "utf8");
const url = `${process.env.BASE ?? "http://localhost:5173"}/city/`;
const all = [
  "studio",
  "campus",
  "stack",
  "cloud",
  "office",
  "homes",
  "hospital",
  "exam",
  "plaza",
  "wheel",
  "expo",
  "tools",
  "stage",
  "mile",
];
const wanted = process.argv.slice(2);
let failed = 0;
const check = (good, what) => {
  if (good) return;
  failed++;
  console.log(`FAIL ${what}`);
};

async function enter(kept) {
  // One of its own for each: they paint side by side then
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1000, height: 600 },
    deviceScaleFactor: 0.5, // painting is not what this is about
  });
  page.on("pageerror", (error) => check(false, `error: ${error.message}`));
  await page.addInitScript(
    (kept) => localStorage.setItem("lai-city", JSON.stringify(kept)),
    { done: ["studio"], quality: "low", sound: false, ...kept },
  );
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".city-play:not(:disabled)");
  await page.focus(".city-play");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.world && window.game, null, {
    timeout: 90000,
  });
  await page.waitForSelector(".city-hud:not([hidden])");
  page.setDefaultTimeout(8000);
  // Time passes when this script says so
  await page.evaluate(() => {
    window.world.stop();
    window.world.start = () => {};
  });
  return page;
}

// So many seconds in the city, and what is on the screen after them
const live = (page, seconds) =>
  page.evaluate(async (seconds) => {
    const { world, game } = window;
    for (let k = 0; k < seconds * 30; k++) {
      world.step(1 / 30);
      await Promise.resolve();
      if (k % 6 === 5) await new Promise((go) => setTimeout(go));
    }
    await new Promise((go) => setTimeout(go, 20)); // until React has shown it
    const { hud } = game;
    const at = document.activeElement;
    return {
      ...hud,
      card: Boolean(hud.card),
      beats: hud.beats && {
        next: hud.beats.list.find((beat) => !beat.hit) ?? null,
        now: hud.beats.now,
      },
      auto: world.auto,
      target: Boolean(world.target),
      ride: Boolean(world.me.ride),
      near: Boolean(world.nearestRide()),
      focus:
        at === document.body
          ? "nowhere"
          : at.getAttribute("role") || at.textContent,
      spoken: [...document.querySelectorAll('.city-game [role="status"]')]
        .map((part) => part.textContent)
        .filter(Boolean),
    };
  }, seconds);

// Tab until the button is reached, as somebody without a mouse would
async function press(page, name) {
  for (let k = 0; k < 40; k++) {
    const there = await page.evaluate((name) => {
      const at = document.activeElement;
      return at.matches("a, button, summary") && at.textContent.includes(name);
    }, name);
    if (there) return page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
  }
  throw new Error(`no way to "${name}" with the Tab key`);
}

async function play(ids) {
  const page = await enter({ letters: false, patient: true });
  for (const id of ids) {
    const row = all.indexOf(id);
    // Through the menu, like everybody else
    await page.keyboard.press("Escape");
    await page.waitForSelector(".city-menu");
    const title = await page
      .locator(".city-list button")
      .nth(row)
      .locator("span")
      .last()
      .evaluate((part) => part.parentElement.textContent);
    await page.evaluate(
      (row) => document.querySelectorAll(".city-list button")[row].focus(),
      row,
    );
    await page.keyboard.press("Enter");
    let time = 0;
    let tries = 0;
    const told = new Set();
    const lost = [];
    const log = [];
    let now = await live(page, 1.2);
    while (time < 300 && !now.card && !now.failed) {
      if (now.focus === "nowhere") lost.push(`${time.toFixed(0)} s`);
      now.spoken.forEach((line) => told.add(line));
      check(now.clock === null, `${id}: a clock is running`);
      // Getting in and out of whatever stands about would never end
      const useful =
        !now.ride && (!now.near || ["studio", "hospital"].includes(id));
      if (now.quiz && now.quiz.answered === null) {
        // Once with the arrows, once with the buttons
        if (tries++ % 2) await press(page, now.quiz.right ? "O" : "X");
        else
          await page.keyboard.press(
            now.quiz.right ? "ArrowLeft" : "ArrowRight",
          );
      } else if (now.beats) {
        if (now.beats.next && now.beats.next.at - now.beats.now < 0.02)
          await page.keyboard.press(
            ["ArrowLeft", "ArrowDown", "ArrowRight"][now.beats.next.lane],
          );
      } else if (now.target && !now.auto) await press(page, "自動前往");
      else if (now.button && (useful || now.button === "繼續")) {
        log.push(now.button);
        await press(page, now.button);
      }
      const step = now.beats || now.quiz ? 0.1 : 0.34;
      now = await live(page, step);
      time += step;
    }
    check(!lost.length, `${id}: the focus was nowhere at ${lost.join(", ")}`);
    check(now.card, `${id}: ${now.failed || "not finished"} (${now.goal})`);
    check(
      now.focus !== "nowhere",
      `${id}: the focus is nowhere when the story opens`,
    );
    console.log(
      `${now.card ? "ok  " : "FAIL"} ${id} (${title.trim()}) ${time.toFixed(0)} s; pressed ${log.join(", ") || "nothing"}; told: ${[...told].slice(0, 5).join(" / ")}`,
    );
    await page
      .locator(".city-card .city-key", { hasText: /逛逛|跳過/ })
      .last()
      .press("Enter");
    await live(page, 0.2);
  }
  await page.context().browser().close();
}

// What the rules ask for, one by one
async function rules() {
  const page = await enter({ letters: true, patient: false });
  const look = async (where) => {
    await page.addScriptTag({ content: axe });
    const found = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      }),
    );
    for (const { id, nodes } of found.violations)
      check(false, `${where}: ${id} ${nodes[0].html.slice(0, 160)}`);
    console.log(
      `${where}: axe-core, ${found.passes.length} rules kept, ${found.violations.length} broken`,
    );
  };
  const state = () =>
    page.evaluate(() => {
      const { world, game } = window;
      const { x, z } = world.at();
      return {
        x,
        z,
        yaw: world.view.yaw,
        pitch: world.view.pitch,
        auto: world.auto,
        menu: Boolean(document.querySelector(".city-menu")),
        clock: game.hud.clock,
        focus: document.activeElement.getAttribute("role"),
      };
    });
  const start = (id) => page.evaluate((id) => void window.game.start(id), id);
  await live(page, 1);
  await page.waitForTimeout(800);
  await look("in the streets");

  // 2.5.7 One press on the picture does what dragging does
  const before = await state();
  await page.mouse.click(850, 200);
  await live(page, 1.2);
  const after = await state();
  check(before.yaw - after.yaw > 0.3, "a click to the right turns the view");
  check(before.pitch - after.pitch > 0.05, "a click above looks up");
  // 2.1.1 and so do keys
  for (const [key, part, more] of [
    ["End", "yaw", -1],
    ["Home", "yaw", 1],
    ["PageUp", "pitch", -1],
    ["PageDown", "pitch", 1],
    ["x", "yaw", -1],
    ["z", "yaw", 1],
  ]) {
    const from = await state();
    await page.keyboard.down(key);
    await live(page, 0.2);
    await page.keyboard.up(key);
    const to = await state();
    check((to[part] - from[part]) * more > 0.05, `${key} turns the view`);
  }

  // 2.1.4 Letters, and none of them once they are switched off
  const menu = async (name) => {
    await page.keyboard.press("Escape");
    await page.waitForSelector(".city-menu");
    await press(page, name);
    const on = await page
      .locator(".city-switch", { hasText: name })
      .getAttribute("aria-checked");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".city-menu", { state: "detached" });
    return on;
  };
  const type = async () => {
    const from = await state();
    await page.keyboard.down("w");
    await live(page, 0.5);
    await page.keyboard.up("w");
    await page.keyboard.press("g");
    await live(page, 0.1);
    const { auto, x, z } = await state();
    if (auto) await page.keyboard.press("g");
    await page.keyboard.press("m");
    await live(page, 0.1);
    const { menu } = await state();
    if (menu) await page.keyboard.press("m");
    await live(page, 0.1);
    return { moved: Math.hypot(x - from.x, z - from.z) > 0.3, auto, menu };
  };
  const letters = await type();
  check(
    letters.moved && letters.auto && letters.menu,
    `letters work: ${JSON.stringify(letters)}`,
  );
  check((await menu("字母鍵")) === "false", "letters can be switched off");
  const none = await type();
  check(
    !none.moved && !none.auto && !none.menu,
    `letters do nothing: ${JSON.stringify(none)}`,
  );
  check((await state()).focus === "application", "after the menu: in the city");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".city-menu");
  await page.locator(".city-fold summary").first().press("Enter");
  await look("menu");
  await page.keyboard.press("Escape");

  // 2.2.1 Time: there is a clock, and it can be taken away while it runs
  await start("homes");
  await live(page, 1.5);
  check((await state()).clock > 70, "somebody in a hurry has a clock");
  await look("with a clock");
  check((await menu("不限時間")) === "true", "time limits can be switched off");
  await live(page, 0.2);
  check((await state()).clock === null, "then the clock is gone");
  await live(page, 85);
  check(
    await page.evaluate(() => !window.game.hud.failed),
    "and nobody is too late",
  );
  await menu("不限時間");
  await start("homes");
  await live(page, 84);
  await page.waitForSelector(".city-card");
  await look("too late");
  await press(page, "不限時間");
  await live(page, 1.5);
  check(
    (await state()).clock === null &&
      (await page.evaluate(() => window.game.hud.mission)) === "homes",
    "whoever was too late may take his time",
  );

  // 1.4.1 Right and wrong in words, 4.1.2 what is a meter says how full it is
  await start("exam");
  await live(page, 1.5);
  await look("question");
  await page.keyboard.press("ArrowLeft");
  await live(page, 0.3);
  check(
    /答對了|答錯了/.test(await page.textContent(".city-quiz")),
    "right or wrong in words",
  );
  await look("answer");
  await page.evaluate(() => window.game.skip());
  await live(page, 0.2);
  await look("story");
  await start("hospital");
  await live(page, 1);
  for (let k = 0; k < 40; k++) {
    if (await page.evaluate(() => window.game.hud.meter !== null)) break;
    await page.evaluate(() => {
      const { world, game } = window;
      if (world.target && !world.auto) world.setAuto(true);
      if (world.nearestRide()) game.act();
    });
    await live(page, 0.3);
  }
  check(
    Number(
      await page.locator('[role="meter"]').getAttribute("aria-valuenow"),
    ) === 100,
    "the meter has a value",
  );
  await look("in the van");
  await start("stage");
  await live(page, 1.5);
  await look("notes");
  await start("wheel");
  await live(page, 1);
  await page.evaluate(() => {
    const { world } = window;
    world.moveTo(world.target.x, world.target.z, 0);
  });
  await live(page, 0.5);
  const framed = await state();
  await page.mouse.click(300, 300);
  await live(page, 1);
  check((await state()).yaw - framed.yaw > 0.15, "a click frames the photo");
  await look("photo");
  await page.context().browser().close();
}

const jobs = [];
if (!wanted.length || wanted.includes("rules")) jobs.push(rules());
const ids = all.filter((id) => !wanted.length || wanted.includes(id));
const hands = Math.min(3 - jobs.length, ids.length);
for (let k = 0; k < hands; k++)
  jobs.push(play(ids.filter((_, i) => i % hands === k)));
await Promise.all(
  jobs.map((job) => job.catch((error) => check(false, error.message))),
);
console.log(failed ? `${failed} failed` : "everything kept");
process.exit(failed ? 1 : 0);
