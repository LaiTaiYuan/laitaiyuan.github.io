// Turns Taiwan's outline into the hexagons of the 3D map on the homepage
// (src/exhibitModels.ts, "taiwan"): node scripts/build-taiwan-hexes.mjs <file>
//
// <file> is nation-10t.json from the MIT-licensed npm package taiwan-atlas,
// which redistributes the boundaries of Taiwan's Ministry of the Interior
// (Open Government Data License 1.0, see docs/content-sources.md). It is only
// read here, never shipped: the page gets one [x, y, height] per hexagon, in
// hexagon widths from the middle of the island. Heights are drawn, not
// surveyed: they rise towards the line of the Central Mountain Range.
import { readFileSync, writeFileSync } from "node:fs";

const KM = 11.5; // width of a hexagon
const MIDDLE = [120.95, 23.65];
const toKm = ([lon, lat]) => [
  (lon - MIDDLE[0]) * 111.32 * Math.cos((MIDDLE[1] * Math.PI) / 180),
  (lat - MIDDLE[1]) * 110.57,
];
const ridge = [
  [121.72, 24.62],
  [121.38, 24.2],
  [121.12, 23.72],
  [120.96, 23.47],
  [120.86, 22.95],
  [120.76, 22.42],
].map(toKm);
// Too small for the grid, too dear to leave out. Kinmen and Matsu stand
// closer to the main island than they are, as on most printed maps.
const islands = [
  [119.57, 23.56], // Penghu
  [119.67, 23.66],
  [121.49, 22.66], // Green Island
  [121.55, 22.04], // Orchid Island
  [120.37, 22.34], // Liuqiu
  [119.3, 24.55], // Kinmen
  [119.42, 24.6],
  [120.05, 25.35], // Matsu
];

const topology = JSON.parse(readFileSync(process.argv[2], "utf8"));
const { scale, translate } = topology.transform;
const arcs = topology.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return toKm([x * scale[0] + translate[0], y * scale[1] + translate[1]]);
  });
});
const ring = (indexes) =>
  indexes.flatMap((i, k) => {
    const points = i < 0 ? [...arcs[~i]].reverse() : arcs[i];
    return k ? points.slice(1) : points;
  });
const rings = topology.objects.nation.geometries.flatMap((geometry) =>
  (geometry.type === "Polygon" ? [geometry.arcs] : geometry.arcs).map(
    (polygon) => ring(polygon[0]),
  ),
);
const mainland = rings.reduce((a, b) => (a.length > b.length ? a : b));
const inside = ([x, y]) => {
  let odd = false;
  for (let i = 0, j = mainland.length - 1; i < mainland.length; j = i++) {
    const [ax, ay] = mainland[i];
    const [bx, by] = mainland[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      odd = !odd;
  }
  return odd;
};
const toRidge = ([x, y]) => {
  let best = Infinity;
  for (let i = 1; i < ridge.length; i++) {
    const [ax, ay] = ridge[i - 1];
    const [bx, by] = ridge[i];
    const t = Math.max(
      0,
      Math.min(
        1,
        ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) /
          ((bx - ax) ** 2 + (by - ay) ** 2),
      ),
    );
    best = Math.min(
      best,
      Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)),
    );
  }
  return best;
};

const rowStep = KM * 0.866;
const cells = new Map();
const put = (row, column, height) =>
  cells.set(`${row},${column}`, [
    column + (row % 2 ? 0.5 : 0),
    row * 0.866,
    height,
  ]);
for (let row = -24; row <= 24; row++)
  for (let column = -14; column <= 14; column++) {
    const x = (column + (row % 2 ? 0.5 : 0)) * KM;
    const y = row * rowStep;
    // A hexagon belongs to the island when most of it does.
    const probes = [[0, 0]];
    for (let k = 0; k < 6; k++)
      probes.push([
        Math.cos((k * Math.PI) / 3) * KM * 0.36,
        Math.sin((k * Math.PI) / 3) * KM * 0.36,
      ]);
    const land = probes.filter(([dx, dy]) => inside([x + dx, y + dy])).length;
    if (land < 4) continue;
    const near = Math.max(0, 1 - toRidge([x, y]) / 52);
    put(row, column, 0.18 + near * near * 1.9);
  }
for (const place of islands) {
  const [x, y] = toKm(place);
  const row = Math.round(y / rowStep);
  const column = Math.round(x / KM - (row % 2 ? 0.5 : 0));
  if (!cells.has(`${row},${column}`)) put(row, column, 0.18);
}
const list = [...cells.values()].map((cell) =>
  cell.map((value) => Math.round(value * 100) / 100),
);
writeFileSync(
  new URL("../src/data/taiwanHexes.json", import.meta.url),
  `${JSON.stringify(list)}\n`,
);
console.log(`${list.length} hexagons`);
