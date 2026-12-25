// The stage of the LAI islands in every state a visitor can bring it into: its
// buttons, the names of the islands and the residents' phone are there with the
// 3D only (check.mjs islands).
const entry = '.isl-entry[data-island="i"]';
const tour = [
  { state: "from above" },
  { state: "an island", press: `${entry} h3 button` },
  { state: "a landmark", press: `${entry} .isl-zoom` },
  { state: "a landmark, full screen", press: ".isl-full" },
  { state: "an island, full screen", press: ".isl-hud-main .isl-back" },
  { state: "from above, full screen", press: ".isl-hud-main .isl-back" },
];
// It speaks Chinese only (Islands.tsx). `leaves`: as far as it is scrolled
const phone = [
  { state: "the feed", press: ".isl-phone-open", leaves: 5 },
  { state: "a post, checked", press: ".isl-post-acts button:last-child" },
  { state: "puns", press: "#isl-tab-puns", leaves: 5 },
  { state: "a pun, told", press: ".isl-pun-open" },
  { state: "a cold one", press: ".isl-pun-acts button", times: 5 },
  { state: "the test", press: "#isl-tab-test", leaves: 2 },
  { state: "its end", press: ".isl-test button", times: 3, leaves: 2 },
].map((step) => ({ leaves: 1, ...step, part: ".isl-phone" }));

// One after the other, each what comes after the press of a button; without a
// state there is nothing new to see
export function statesOf(language) {
  if (language !== "zh-Hant") return tour;
  const [above, ...others] = tour;
  const away = { press: ".isl-phone-close" };
  const full = phone.map((step) => ({ ...step, state: `${step.state}, full` }));
  return [above, ...phone, away, ...others, ...full];
}

export async function press(tab, selector, times = 1) {
  for (let i = 0; i < times; i++) {
    await tab.waitForSelector(selector, { state: "attached" });
    await tab.evaluate((it) => document.querySelector(it).click(), selector);
    await tab.waitForTimeout(150);
  }
}

// The stage to the middle of the window, where what stands above it may still
// be growing, and the phone to one of its leaves. Was that the last one?
export const turnTo = (tab, leaf) =>
  tab.evaluate(async (leaf) => {
    const stage = document.querySelector(".isl-stage");
    for (let i = 0; i < 3 && stage.dataset.full === undefined; i++) {
      const { top, height } = stage.getBoundingClientRect();
      scrollBy({ top: top - (innerHeight - height) / 2, behavior: "instant" });
      await new Promise((done) => setTimeout(done, 200));
    }
    const page = document.querySelector(".isl-phone-page");
    if (!page) return true;
    page.scrollTop = leaf * page.clientHeight * 0.85;
    await new Promise((done) => setTimeout(done, 200));
    return page.scrollTop + page.clientHeight > page.scrollHeight - 4;
  }, leaf);
