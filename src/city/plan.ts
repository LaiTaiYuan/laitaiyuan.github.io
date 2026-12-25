import { clamp } from "../worldKit";

// The map of LAI CITY: where the streets run, what stands on each block, what
// one bumps into, and the way from one place to another. x is east, z south,
// one unit a metre. Nothing here draws.

export const LINES = [-210, -126, -42, 42, 126, 210] as const;
export const ROAD = 7; // half the width of a street
export const BLOCK = 35; // half a block between the kerbs
export const KERB = 0.16;
export const SEA = -1.5;
export const MILE = 42; // the road to the east, over the sea: the last mile
export const MILE_END = 1000;
export const blockAt = (i: number) => -168 + 84 * i;

// Landmarks have a block of their own: column, row
export const landmarks = {
  studio: [0, 2],
  campus: [1, 1],
  stack: [3, 1],
  cloud: [2, 2],
  office: [3, 2],
  homes: [1, 3],
  hospital: [3, 3],
  exam: [4, 1],
  plaza: [1, 2],
  expo: [2, 3],
  wheel: [0, 3],
  stage: [2, 4],
  tools: [2, 1],
  park: [0, 1],
} as const;
export type Landmark = keyof typeof landmarks;
export const centre = (name: Landmark) => {
  const [i, j] = landmarks[name];
  return { x: blockAt(i), z: blockAt(j) };
};

// --- What is solid ----------------------------------------------------------
export type Solid = {
  x: number;
  z: number;
  w: number;
  d: number;
  top: number;
  low: number;
};
const CELL = 16;
// How far from a to b one gets before one enters it (0 to 1; 1: not at all),
// with some room around it
const enters = (s: Solid, a: Spot, b: Spot, room: number) => {
  let [from, to] = [0, 1];
  for (const [at, by, middle, half] of [
    [a.x, b.x - a.x, s.x, s.w + room],
    [a.z, b.z - a.z, s.z, s.d + room],
  ]) {
    if (Math.abs(by) < 1e-6) {
      if (Math.abs(at - middle) >= half) return 1;
      continue;
    }
    const [one, two] = [(middle - half - at) / by, (middle + half - at) / by];
    from = Math.max(from, Math.min(one, two));
    to = Math.min(to, Math.max(one, two));
  }
  return from < to ? from : 1;
};
const covers = (s: Omit<Solid, "top" | "low">, p: Spot, room: number) =>
  Math.abs(p.x - s.x) < s.w + room && Math.abs(p.z - s.z) < s.d + room;
export class Solids {
  all: Solid[] = [];
  // Canvas, tiles and tin over one's head, which nobody bumps into
  roofs: Omit<Solid, "top">[] = [];
  private cells = new Map<number, Solid[]>();
  private key(i: number, j: number) {
    return (i + 512) * 4096 + j + 512;
  }
  // w and d are half sizes
  add(x: number, z: number, w: number, d: number, top: number, low = -9) {
    const solid = { x, z, w, d, top, low };
    this.all.push(solid);
    for (
      let i = Math.floor((x - w) / CELL);
      i <= Math.floor((x + w) / CELL);
      i++
    )
      for (
        let j = Math.floor((z - d) / CELL);
        j <= Math.floor((z + d) / CELL);
        j++
      ) {
        const key = this.key(i, j);
        const list = this.cells.get(key);
        if (list) list.push(solid);
        else this.cells.set(key, [solid]);
      }
    return solid;
  }
  near(x: number, z: number): readonly Solid[] {
    return (
      this.cells.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []
    );
  }
  // Pushes a circle out of whatever stands higher than `step` over its feet.
  // Returns the direction it was pushed in, if it was.
  push(
    spot: { x: number; y: number; z: number },
    radius: number,
    step = 0.45,
    tall = 1.7,
  ) {
    let nx = 0;
    let nz = 0;
    for (let di = -1; di <= 1; di += 2)
      for (let dj = -1; dj <= 1; dj += 2)
        for (const s of this.near(spot.x + di * radius, spot.z + dj * radius)) {
          if (s.top < spot.y + step || s.low > spot.y + tall) continue;
          const dx = spot.x - s.x;
          const dz = spot.z - s.z;
          const px = s.w + radius - Math.abs(dx);
          const pz = s.d + radius - Math.abs(dz);
          if (px <= 0 || pz <= 0) continue;
          // Round the corners
          const cx = Math.abs(dx) - s.w;
          const cz = Math.abs(dz) - s.d;
          if (cx > 0 && cz > 0) {
            const far = Math.hypot(cx, cz);
            if (far >= radius) continue;
            nx = (Math.sign(dx) * cx) / far;
            nz = (Math.sign(dz) * cz) / far;
            spot.x += nx * (radius - far);
            spot.z += nz * (radius - far);
          } else if (px < pz) {
            nx = Math.sign(dx) || 1;
            nz = 0;
            spot.x += nx * px;
          } else {
            nx = 0;
            nz = Math.sign(dz) || 1;
            spot.z += nz * pz;
          }
        }
    return nx || nz ? { x: nx, z: nz } : null;
  }
  // The highest thing one can stand on at a place, from a given height
  floor(x: number, y: number, z: number) {
    let high = ground(x, z);
    for (const s of this.near(x, z))
      if (
        s.top <= y + 0.45 &&
        s.top > high &&
        Math.abs(x - s.x) < s.w &&
        Math.abs(z - s.z) < s.d
      )
        high = s.top;
    return high;
  }
  shelter(x: number, z: number, w: number, d: number, low: number) {
    this.roofs.push({ x, z, w, d, low });
  }
  // Whether something overhead keeps the rain off a place
  roofed(x: number, y: number, z: number) {
    const spot = { x, z };
    return (
      this.near(x, z).some(
        (s) => s.low > y + 1.5 && s.low < y + 9 && covers(s, spot, 0),
      ) || this.roofs.some((s) => s.low > y + 1.5 && covers(s, spot, 0))
    );
  }
  // The first thing that whoever walks from a to b would run into
  private between(a: Spot, b: Spot) {
    let first: Solid | null = null;
    let least = 1;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
    for (let k = 0; k <= steps; k++) {
      const t = k / (steps || 1);
      for (const s of this.near(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) {
        if (s.top < KERB + 0.5 || s.low > 1.7) continue;
        if (covers(s, a, 0.3) || covers(s, b, 0.3)) continue;
        const at = enters(s, a, b, 0.3);
        if (at < least) [first, least] = [s, at];
      }
    }
    return first;
  }
  // The way from a to b on foot: round the corners of what stands in between,
  // the shorter way, one thing after another
  round(a: Spot, b: Spot): Spot[] {
    const way = [a, b];
    for (let i = 0, tries = 0; i < way.length - 1 && tries < 16; tries++) {
      const [from, to] = [way[i], way[i + 1]];
      const wall = this.between(from, to);
      const corners = wall
        ? [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([w, d]) => ({
            x: wall.x + w * (wall.w + 0.8),
            z: wall.z + d * (wall.d + 0.8),
          }))
        : [];
      let best: Spot[] = [];
      let least = Infinity;
      corners.forEach((corner, k) => {
        for (const turn of [0, 1, 3]) {
          const past = turn ? [corner, corners[(k + turn) % 4]] : [corner];
          const legs = [from, ...past, to];
          let long = 0;
          for (let n = 1; n < legs.length; n++)
            long +=
              enters(wall!, legs[n - 1], legs[n], 0.3) < 1
                ? Infinity
                : Math.hypot(
                    legs[n].x - legs[n - 1].x,
                    legs[n].z - legs[n - 1].z,
                  );
          if (long < least) [best, least] = [past, long];
        }
      });
      if (best.length) way.splice(i + 1, 0, ...best);
      else i++;
    }
    return way.slice(1);
  }
  // How far one sees from a to b before something is in the way (0 to 1)
  sight(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
  ) {
    const steps = 14;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const z = az + (bz - az) * t;
      for (const s of this.near(x, z))
        if (
          y < s.top + 0.2 &&
          y > s.low &&
          Math.abs(x - s.x) < s.w + 0.3 &&
          Math.abs(z - s.z) < s.d + 0.3
        )
          return (k - 1) / steps;
    }
    return 1;
  }
}

const offLine = (v: number) => {
  let best = 1e9;
  for (const line of LINES)
    if (Math.abs(v - line) < Math.abs(best)) best = v - line;
  return best;
};
export const onRoad = (x: number, z: number) =>
  x > 217
    ? Math.abs(z - MILE) < ROAD
    : Math.abs(x) < 217 &&
      Math.abs(z) < 217 &&
      (Math.abs(offLine(x)) < ROAD || Math.abs(offLine(z)) < ROAD);

export function ground(x: number, z: number) {
  if (x > 228) return 0;
  if (x < -236) return Math.max(-3.4, (x + 236) * 0.062);
  return onRoad(x, z) ? 0 : KERB;
}
// Keeps people and cars on the island, and between the rails of the bridge. Out
// of the corner between the two it is the shorter way, so nobody hops
export function fence(spot: { x: number; z: number }, margin = 0) {
  const { x, z } = spot;
  const shore = 224 - margin;
  const rail = ROAD - margin;
  if (x > shore && x - shore > Math.abs(z - MILE) - rail) {
    spot.x = Math.min(x, MILE_END - 8);
    spot.z = clamp(z, MILE - rail, MILE + rail);
  } else {
    spot.x = clamp(x, -263, shore);
    spot.z = clamp(z, -222 + margin, shore);
  }
  return spot.x !== x || spot.z !== z;
}

// --- The way there: along the streets, for the map and for whoever is driven --
export type Spot = { x: number; z: number };
export function route(from: Spot, to: Spot): Spot[] {
  if (Math.hypot(from.x - to.x, from.z - to.z) < 34) return [from, to];
  // Get onto the nearest street, go along it to a crossing, and so on; with a
  // grid the shortest way is one turn or two.
  const snap = (p: Spot) => {
    if (p.x > 217) return { x: p.x, z: MILE, along: "x" as const };
    const dx = offLine(p.x);
    const dz = offLine(p.z);
    return Math.abs(dx) < Math.abs(dz)
      ? {
          x: p.x - dx,
          z: Math.max(-210, Math.min(210, p.z)),
          along: "z" as const,
        }
      : {
          x: Math.max(-210, Math.min(210, p.x)),
          z: p.z - dz,
          along: "x" as const,
        };
  };
  const a = snap(from);
  const b = snap(to);
  const way: Spot[] = [from, { x: a.x, z: a.z }];
  if (a.along === "x" && b.along === "x") {
    if (Math.abs(a.z - b.z) > 1) {
      const cross = nearestLine(
        (a.x + b.x) / 2,
        Math.min(a.x, b.x),
        Math.max(a.x, b.x),
      );
      way.push({ x: cross, z: a.z }, { x: cross, z: b.z });
    }
  } else if (a.along === "z" && b.along === "z") {
    if (Math.abs(a.x - b.x) > 1) {
      const cross = nearestLine(
        (a.z + b.z) / 2,
        Math.min(a.z, b.z),
        Math.max(a.z, b.z),
      );
      way.push({ x: a.x, z: cross }, { x: b.x, z: cross });
    }
  } else way.push(a.along === "x" ? { x: b.x, z: a.z } : { x: a.x, z: b.z });
  way.push({ x: b.x, z: b.z }, to);
  return way.filter(
    (p, i) => !i || Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) > 0.5,
  );
}
function nearestLine(v: number, lo: number, hi: number) {
  const inside = LINES.filter((line) => line >= lo - 1 && line <= hi + 1);
  return (inside.length ? inside : [...LINES]).reduce((best, line) =>
    Math.abs(line - v) < Math.abs(best - v) ? line : best,
  );
}

// --- Traffic lights ---------------------------------------------------------------
// Every crossing has the same round, some a little later than others: green for
// those who go north and south, then for those who go east and west
export const ROUND = 38;
const GREEN = 15;
const YELLOW = 2.5;
export const later = (i: number, j: number) => ((i * 7 + j * 12) % 19) * 2;
export type Lamp = "green" | "yellow" | "red";
// What is lit for whoever goes that way over the crossing of line i and line j,
// and for how many seconds more
export function lamp(
  time: number,
  i: number,
  j: number,
  northSouth: boolean,
): { lamp: Lamp; left: number } {
  const t = (time + later(i, j) + (northSouth ? 0 : ROUND / 2)) % ROUND;
  return t < GREEN
    ? { lamp: "green", left: GREEN - t }
    : t < GREEN + YELLOW
      ? { lamp: "yellow", left: GREEN + YELLOW - t }
      : { lamp: "red", left: ROUND - t };
}
// The next light before somebody who goes along a street, and how far it is to
// the middle of its crossing. s and c are the sine and cosine of where he goes
const light = { to: 0, lamp: "green" as Lamp };
export function lightAhead(
  x: number,
  z: number,
  s: number,
  c: number,
  time: number,
) {
  const ns = Math.abs(c) > Math.abs(s);
  const dir = Math.sign(ns ? c : s);
  const [p, q] = ns ? [z, x] : [x, z];
  let next = -1;
  let mine = 0;
  LINES.forEach((line, k) => {
    const to = (line - p) * dir;
    if (to > 11.5 && to < 84) [next, light.to] = [k, to];
    if (Math.abs(line - q) < Math.abs(LINES[mine] - q)) mine = k;
  });
  if (next < 0) return null;
  light.lamp = ns
    ? lamp(time, mine, next, true).lamp
    : lamp(time, next, mine, false).lamp;
  return light;
}
// The same for the shaders: seconds into the round of a lamp
export const LAMPS = /* glsl */ `
  const float ROUND = ${ROUND.toFixed(1)}, GREEN = ${GREEN.toFixed(1)}, AMBER = ${(GREEN + YELLOW).toFixed(1)};`;

// --- Road works -------------------------------------------------------------------
// Half a lane of the street is shut there (eggs.ts); everybody goes round it
export const works = {
  x: 101,
  z: -47.9,
  heading: Math.PI / 2,
  stood: 99,
  car: { make: { length: 5.9, width: 1.7 } },
};

// --- Where one may park -------------------------------------------------------------
// White boxes along the kerb, six metres each, on a third of all sides (drawn by
// the street itself, land.ts): the middle of each, and which way it runs
export function bays() {
  const all: { x: number; z: number; northSouth: boolean; side: number }[] = [];
  LINES.forEach((line, street) => {
    for (let part = 0; part < 5; part++)
      for (const side of [-1, 1])
        for (const northSouth of [true, false]) {
          const rule =
            street * 2 +
            part * 3 +
            (side > 0 ? 1 : 0) +
            (northSouth ? 0 : 1) +
            Math.floor(part / 2);
          if (rule % 3) continue;
          for (let k = 0; k < 8; k++) {
            // Up to four from either crossing
            const on = 21 + (k % 4) * 6;
            const along = -210 + 84 * part + (k < 4 ? on : 84 - on);
            const across = line + side * 5.98;
            all.push(
              northSouth
                ? { x: across, z: along, northSouth, side }
                : { x: along, z: across, northSouth, side },
            );
          }
        }
  });
  return all;
}
