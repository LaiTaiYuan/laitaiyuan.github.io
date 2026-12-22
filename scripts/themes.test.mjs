// The colours of every country's theme, by the numbers: what is written with
// which on what has to reach WCAG 2.2 AA. This needs no browser, so it runs
// with every `npm test`; what the pages really look like, pictures, patterns
// and 3D included, is measured by scripts/a11y/check.mjs.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url));
const tokensIn = (css) =>
  Object.fromEntries(
    [...String(css).matchAll(/^:root \{([\s\S]*?)^\}/gm)].flatMap(([, block]) =>
      [...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
        name,
        value.trim(),
      ]),
    ),
  );
// In the order the pages load them
const shared = {
  ...tokensIn(read("toolbox.css")),
  ...tokensIn(read("palette.css")),
};

function rgb(tokens, name) {
  let value = tokens[name];
  for (let deep = 0; /^var\(/.test(value) && deep < 9; deep++)
    value = tokens[value.match(/--[\w-]+/)[0]];
  if (value === "white") value = "#ffffff";
  if (/^#[\da-f]{3}$/i.test(value)) value = value.replace(/[\da-f]/gi, "$&$&");
  if (/^#[\da-f]{6}$/i.test(value))
    return [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16));
  assert.match(String(value), /^\d+ \d+ \d+$/, `${name} is a plain colour`);
  return value.split(" ").map(Number);
}
const light = (colour) =>
  colour
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (one, other) => {
  const [low, high] = [light(one), light(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
};

// What is written, on what, and the least it takes: 4.5 for words, 3 for the
// ring around whatever has the focus
const pairs = [
  [["--fg", "--lead", "--pop"], ["--bg"], 4.5],
  [["--ink", "--muted", "--key"], ["--panel", "--panel-low"], 4.5],
  [["--tb-ink", "--tb-muted", "--tb-blue"], ["--tb-paper", "--tb-white"], 4.5],
  [["--tb-ink"], ["--tb-yellow", "--tb-yellow-light", "--tb-sky"], 4.5],
  [["--tb-ink", "--tb-blue"], ["--tb-blue-light"], 4.5],
  [["--tb-white"], ["--tb-blue", "--tb-blue-hover", "--tb-navy"], 4.5],
  [["--tb-focus"], ["--tb-paper", "--tb-white"], 3],
];

const themes = readdirSync(new URL("../src/themes", import.meta.url)).filter(
  (file) => file.endsWith(".css"),
);

test("there is a theme for each of the 14 languages", () => {
  const ids = [...String(read("languages.ts")).matchAll(/^ {4}id: "(.*)"/gm)];
  assert.deepEqual(
    themes.map((file) => file.replace(".css", "")).sort(),
    ids.map(([, id]) => id).sort(),
  );
});

for (const file of themes)
  test(`${file} is readable`, () => {
    const css = String(read(`themes/${file}`));
    const tokens = { ...shared, ...tokensIn(css) };
    const weak = [];
    for (const [words, grounds, least] of pairs)
      for (const word of words)
        for (const ground of grounds) {
          const ratio = contrast(rgb(tokens, word), rgb(tokens, ground));
          if (ratio < least)
            weak.push(`${word} on ${ground}: ${ratio.toFixed(2)} < ${least}`);
        }
    // The last mile is a night in every country, with cream-coloured words
    const night = css.match(/--mile-night: (#[\da-f]{6});/)[1];
    if (contrast(rgb({ night }, "night"), [255, 249, 235]) < 7)
      weak.push(`--mile-night ${night} is no night`);
    assert.deepEqual(weak, []);
  });
