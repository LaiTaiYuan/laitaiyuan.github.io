// Plays every mission of LAI CITY from start to end the way someone does who
// only presses single buttons: the lion finds his own way, the button is
// pressed when there is one. Nothing is drawn, so it takes about a minute.
//
//   npm run dev            (the game is only within reach on the dev server)
//   NODE_PATH=… node scripts/city/play.mjs [mission …]
import { createRequire } from "node:module";
import process from "node:process";

const { chromium } = createRequire(import.meta.url)("playwright");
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
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : all;
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function play(ids) {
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
  for (const id of ids) {
    const result = await page.evaluate(async (id) => {
      const { world, game } = window;
      world.stop();
      world.start = () => {};
      void game.start(id);
      let time = 0;
      let pressed = -9;
      const log = [];
      while (time < 240) {
        world.step(1 / 30);
        time += 1 / 30;
        await Promise.resolve();
        if (Math.round(time * 30) % 6 === 0)
          await new Promise((go) => setTimeout(go));
        const { hud } = game;
        if (hud.card) return { ok: true, time, log };
        if (hud.failed) return { ok: false, time, log: [...log, hud.failed] };
        if (world.target && !world.auto) world.setAuto(true);
        if (hud.quiz && hud.quiz.answered === null) game.answer(hud.quiz.right);
        if (hud.beats)
          for (const beat of hud.beats.list)
            if (!beat.hit && Math.abs(beat.at - hud.beats.now) < 0.1)
              game.hit(beat.lane);
        // Getting in and out of whatever stands about would never end
        const ride = world.nearestRide() || world.me.ride;
        const useful =
          !ride || (world.nearestRide() && ["studio", "hospital"].includes(id));
        if (hud.button && useful && time - pressed > 0.8) {
          log.push(`${time.toFixed(0)}s ${hud.button}`);
          pressed = time;
          game.act();
        }
      }
      const { x, z } = world.at();
      return {
        ok: false,
        time,
        log: [
          ...log,
          `still at ${x.toFixed(0)}, ${z.toFixed(0)}: ${game.hud.goal} ${game.hud.count}`,
        ],
      };
    }, id);
    console.log(
      `${result.ok ? "ok  " : "FAIL"} ${id} ${result.time.toFixed(0)} s  ${result.log.join(" | ")}`,
    );
    if (!result.ok) process.exitCode = 1;
  }
  await page.close();
}
const hands = 3;
await Promise.all(
  Array.from({ length: hands }, (_, k) =>
    play(wanted.filter((_, i) => i % hands === k)),
  ).map((job) =>
    job.catch((error) => {
      console.log(error.message);
      process.exitCode = 1;
    }),
  ),
);
await browser.close();
