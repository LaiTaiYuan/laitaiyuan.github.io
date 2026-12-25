// Nothing that is on the screen of LAI CITY may cover anything else, in any
// language, on phones, tablets and computers: puts on the screen whatever can be
// there together, and measures. Takes about five minutes.
//
//   npm run dev            (the game is only within reach on the dev server)
//   NODE_PATH=… node scripts/city/hud.mjs [language …]
//   SIZES='[[683,384]]' … measures only these; [w, h, true] is a touch screen
//   SPACED=1 …            with lines, words and letters as far apart as whoever
//                         needs it may set them (WCAG 1.4.12)
import { createRequire } from "node:module";
import process from "node:process";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE ?? "http://localhost:5173";
const all = "zh-Hant en ja ko fr de es pt ru ar vi th id".split(" ");
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : all;
const sizes = process.env.SIZES
  ? JSON.parse(process.env.SIZES)
  : [
      [393, 671, true],
      [320, 640, true],
      [734, 343, true],
      [640, 320, true],
      [820, 1180, true],
      [1180, 820, true],
      [1366, 768],
      [1000, 600],
      [1920, 1080],
      [700, 800],
      [683, 384], // a laptop at twice the size
    ];
let failed = 0;

async function look(langs) {
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  for (const lang of langs)
    for (const touch of [true, false]) {
      if (!sizes.some(([, , fingers = false]) => fingers === touch)) continue;
      const context = await browser.newContext({
        viewport: { width: 480, height: 300 },
        deviceScaleFactor: 0.5,
        hasTouch: touch,
        isMobile: touch,
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => {
        failed++;
        console.log(`${lang}: ${error.message}`);
      });
      await page.addInitScript(() =>
        localStorage.setItem(
          "lai-city",
          JSON.stringify({ done: ["studio"], quality: "low", sound: false }),
        ),
      );
      const path = lang === "zh-Hant" ? "" : `${lang}/`;
      await page.goto(`${base}/${path}city/`, {
        waitUntil: "domcontentloaded",
      });
      await page.click(".city-play:not(:disabled)");
      await page.waitForSelector(".city-hud:not([hidden])", { timeout: 90000 });
      if (process.env.SPACED)
        await page.addStyleTag({
          content:
            "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-bottom: 2em !important }",
        });
      await page.evaluate(() => {
        window.world.stop();
        window.world.start = () => {};
        window.world.draw = () => {};
      });
      for (const [width, height, finger] of sizes) {
        if (Boolean(finger) !== touch) continue;
        await page.setViewportSize({ width, height });
        const found = await page.evaluate(
          async ([width, height]) => {
            const { game, world } = window;
            const { missions, eggs, questions } =
              await import("/src/data/city.ts");
            const { t } = await import("/src/i18n.ts");
            const long = (list) =>
              list.reduce((a, b) =>
                (a ?? "").length >= (b ?? "").length ? a : b,
              );
            const bare = {
              mission: "homes",
              goal: "",
              line: "",
              toast: "",
              count: null,
              clock: null,
              meter: null,
              button: "",
              quiz: null,
              beats: null,
              photo: false,
              photos: [],
              card: null,
              failed: "",
            };
            const by = (id) => missions.find((one) => one.id === id);
            const question = questions.reduce((a, b) =>
              a.text.length >= b.text.length ? a : b,
            );
            const why = long(questions.map((one) => one.why));
            const paper = document.createElement("canvas");
            [paper.width, paper.height] = [64, 40]; // as wide as world.photo()
            const dot = paper.toDataURL();
            const beats = {
              now: 0,
              list: [0, 1, 2, 0, 1].map((lane, k) => ({ at: k * 0.5, lane })),
            };
            const states = {
              "about town": {
                mission: null,
                goal: long(missions.map((one) => one.title)),
                button: long(missions.map((one) => t("開始：{0}", one.title))),
                line: long(eggs.map((one) => one.text)),
                toast: long(
                  eggs.map((one, _, { length }) =>
                    t("找到彩蛋 {0}/{1}：{2}", length, length, one.title),
                  ),
                ),
                aimed: true,
              },
              question: {
                mission: "exam",
                goal: by("exam").goal,
                count: [3, 4],
                quiz: { text: question.text, answered: null, right: true },
                line: by("exam").hello,
              },
              answer: {
                mission: "exam",
                goal: by("exam").goal,
                count: [3, 4],
                quiz: { text: question.text, answered: false, right: true },
                line: why,
                button: t("下一題"),
              },
              notes: { mission: "stage", goal: by("stage").goal, beats },
              ...Object.fromEntries(
                missions.map(({ id, goal, calm, hello }) => [
                  id,
                  {
                    mission: id,
                    goal,
                    line: hello,
                    toast: t("找到隱藏星星 {0} / {1}", 20, 20),
                    count: id === "hospital" ? null : [3, 5],
                    clock: calm ? 80 : null,
                    meter: id === "hospital" ? 0.8 : null,
                    button: t("上車"),
                    aimed: true,
                  },
                ]),
              ),
              photo: {
                mission: "wheel",
                goal: by("wheel").goal,
                count: [2, 3],
                photo: true,
                photos: [`${dot}#1`, `${dot}#2`, `${dot}#3`],
                button: t("拍照"),
              },
            };
            const out = [];
            const hud = document.querySelector(".city-hud");
            for (const [name, { aimed, ...part }] of Object.entries(states)) {
              world.setTarget(aimed ? { x: 0, z: 0 } : null);
              for (const tell of world.listeners.tick) tell(0, 0);
              game.tell({ ...bare, ...part });
              await new Promise((go) => setTimeout(go, 40));
              const parts = {
                goal: ".city-goal",
                tools: ".city-tools",
                map: ".city-map",
                toast: ".city-toast",
                quiz: ".city-quiz",
                line: ".city-line",
                roll: ".city-roll",
                notes: ".city-beats",
                stick: ".city-stick",
                button: ".city-acts > .city-key",
                pads: ".city-pads",
                keys: ".city-keys",
              };
              const boxes = Object.entries(parts).flatMap(([part, css]) => {
                const node = hud.querySelector(css);
                if (!node || node.offsetParent === null) {
                  if (!node || getComputedStyle(node).position !== "fixed")
                    return [];
                  if (getComputedStyle(node).display === "none") return [];
                }
                const { left, top, right, bottom } =
                  node.getBoundingClientRect();
                if (right - left < 2 || bottom - top < 2) return [];
                return [{ part, left, top, right, bottom }];
              });
              for (const [k, a] of boxes.entries()) {
                if (
                  a.left < -0.5 ||
                  a.top < -0.5 ||
                  // Not innerWidth: a phone zooms out for what is too wide
                  a.right > width + 0.5 ||
                  a.bottom > height + 0.5
                )
                  out.push(`${name}: ${a.part} leaves the screen`);
                for (const b of boxes.slice(k + 1)) {
                  const wide =
                    Math.min(a.right, b.right) - Math.max(a.left, b.left);
                  const high =
                    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                  if (wide > 1 && high > 1)
                    out.push(
                      `${name}: ${a.part} and ${b.part} share ${Math.round(wide)}×${Math.round(high)}`,
                    );
                }
              }
            }
            return out;
          },
          [width, height],
        );
        failed += found.length;
        for (const line of found)
          console.log(`${lang} ${width}×${height} ${line}`);
      }
      await context.close();
    }
  await browser.close();
}
const hands = Math.min(3, wanted.length);
await Promise.all(
  Array.from({ length: hands }, (_, k) =>
    look(wanted.filter((_, i) => i % hands === k)).catch((error) => {
      failed++;
      console.log(error.message);
    }),
  ),
);
console.log(failed ? `${failed} failed` : "nothing covers anything");
process.exitCode = failed ? 1 : 0;
