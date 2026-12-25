import type { Frustum, Vector3 } from "three";
import { Matrix4 } from "three";
import { clamp, dice, dist, TAU } from "../worldKit";
import type { Car, CarKind, Make, Motorcade } from "./cars";
import { HUES, having, someone } from "./crowd";
import type { Crowd, Someone } from "./crowd";
import { lightAhead, LINES } from "./plan";

// Everybody else on the road. Each goes round and round a few blocks, keeps to
// the right, stops where the light is red and for whoever is before him, and
// goes round what somebody has left in the middle of the street.
// Scooters squeeze past the cars at a red light and wait in the box before
// them, as they do in all of Taiwan.

// Around some blocks, with round corners: how far along, to a place and a heading
type Box = [left: number, top: number, right: number, bottom: number];
type Stand = { x: number; z: number; heading: number; left: number };
function lap(box: Box, r: number, s: number, out: Stand) {
  const left = box[0];
  const top = box[1];
  const right = box[2];
  const bottom = box[3];
  const bow = (Math.PI / 2) * r;
  const all = 2 * (right - left + bottom - top - r * 4) + 4 * bow;
  s = ((s % all) + all) % all;
  // East, south, west and north again
  for (let leg = 0; ; leg = (leg + 1) % 4) {
    const dx = leg % 2 ? 0 : 1 - leg;
    const dz = leg % 2 ? 2 - leg : 0;
    const long = (leg % 2 ? bottom - top : right - left) - r * 2;
    const x = leg < 1 ? left + r : leg < 2 ? right : leg < 3 ? right - r : left;
    const z = leg < 1 ? top : leg < 2 ? top + r : leg < 3 ? bottom : bottom - r;
    out.heading = Math.atan2(dx, dz);
    if (s < long) {
      out.x = x + dx * s;
      out.z = z + dz * s;
      // How far to the next corner; below 0 in one
      out.left = long - s;
      return out;
    }
    s -= long;
    if (s < bow) {
      // The corner turns to the right of where it was going
      const a = s / r;
      const ahead = long + Math.sin(a) * r;
      const right2 = (1 - Math.cos(a)) * r;
      out.x = x + dx * ahead - dz * right2;
      out.z = z + dz * ahead + dx * right2;
      out.heading -= a;
      // How far to its end, below 0
      out.left = s - bow - 0.01;
      return out;
    }
    s -= bow;
  }
}

export type Driver = {
  car: Car;
  box: Box;
  lane: number; // how far from the middle of the street
  s: number;
  speed: number;
  want: number;
  x: number;
  z: number;
  heading: number;
  rolled: number;
  off: number; // to the right of his lane
  goal: number; // and where he wants to be
  yaw: number; // how far he is turned towards it
  sin: number; // of where he points, all in all
  cos: number;
  turns: boolean; // at the next corner
  n: number;
  by: number; // the number of the one he waits for
  waits: number; // where he likes to wait before a light, if he may choose
  stuck: number; // for how long he has stood without a reason
  at: Someone; // at the wheel, or in the saddle
  dry: Pick<Someone, "things" | "shirt">; // and what he wears without rain
  soon: number; // how hard it has to rain before he stops to put on a coat
};

const paints = [
  "#e9b11c",
  "#e9b11c",
  "#e9b11c",
  "#d9dbdc",
  "#23272e",
  "#7c1f22",
  "#44607c",
  "#b9bcc0",
  "#f0efe9",
];
const saddles = [
  "#e9e6dc",
  "#b3202a",
  "#1c4f94",
  "#23262b",
  "#5f8a72",
  "#d99a2b",
];

// How fast one may go at most, to come to a stop in that many metres
const stopIn = (free: number, pull: number) =>
  free > 0 ? Math.sqrt(2 * pull * free) : 0;
const near = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export function makeTraffic(
  motorcade: Motorcade,
  crowd: Crowd,
  share: number, // of all that there could be
  horn: (x: number, z: number) => void,
) {
  const roll = dice(815);
  const all: Driver[] = [];
  const of = <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)];
  // A few blocks to go round, near a place if there is one
  const lapOf = (driver: Driver, near2?: { x: number; z: number }) => {
    const start = (v?: number) =>
      v === undefined
        ? Math.floor(roll() * 5)
        : clamp(Math.round((v + 168) / 84) + Math.floor(roll() * 3) - 1, 0, 4);
    const [i, j] = [start(near2?.x), start(near2?.z)];
    const [w, h] = [1 + Math.floor(roll() * 2), 1 + Math.floor(roll() * 2)];
    const { lane } = driver;
    driver.box = [
      LINES[i] + lane,
      LINES[j] + lane,
      LINES[Math.min(5, i + w)] - lane,
      LINES[Math.min(5, j + h)] - lane,
    ];
    driver.s = roll() * 900;
  };
  const onLap: Stand = { x: 0, z: 0, heading: 0, left: 0 };
  const bend = (driver: Driver) => 7.3 - driver.lane;
  const toLine = (v: number) =>
    LINES.reduce((least, line) => Math.min(least, Math.abs(v - line)), 99);
  // Somewhere on the road where nobody is, out of sight of the lion and well
  // before the next junction
  const settle = (driver: Driver, me?: { x: number; z: number }) => {
    const { box, s } = driver;
    for (let tries = 0; tries < 20; tries++) {
      lapOf(driver, me);
      const { x, z } = lap(driver.box, bend(driver), driver.s, onLap);
      const far = me ? dist(x - me.x, z - me.z) : 100;
      if (far < 85 || far > 150 || Math.max(toLine(x), toLine(z)) < 26)
        continue;
      let taken = false;
      for (const other of all)
        taken ||=
          other !== driver &&
          dist(x - other.x, z - other.z) <
            driver.car.make.length + other.car.make.length + 3;
      if (taken) continue;
      Object.assign(driver, { x, z, off: 0, goal: 0 });
      return;
    }
    // He asks again a moment later
    if (me) Object.assign(driver, { box, s });
  };
  const add = (kind: CarKind, dye: string) => {
    const scooter = kind === "scooter";
    const at = someone(roll, {
      move: scooter ? "ride" : "drive",
      things: scooter ? having("helmet") : 0,
    });
    if (at.size < 0.85) at.size = 0.95;
    if (scooter && roll() < 0.3) at.things |= having("pack");
    // No black or grey ones: he wants to be seen when it rains
    if (scooter && at.hue % 4 === 3) at.hue -= 1;
    const driver: Driver = {
      car: motorcade.add(kind, dye),
      box: [0, 0, 1, 1],
      lane: scooter ? 4.25 + roll() * 0.35 : 2.7,
      s: 0,
      speed: 0,
      want: scooter
        ? 8 + roll() * 4
        : kind === "taxi"
          ? 8 + roll() * 5
          : 7 + roll() * 2,
      x: 0,
      z: 0,
      heading: 0,
      rolled: 0,
      off: 0,
      goal: 0,
      yaw: 0,
      sin: 0,
      cos: 1,
      turns: false,
      n: all.length,
      by: -1,
      waits: scooter ? 1.1 + roll() * 4 : 0,
      stuck: 0,
      at,
      dry: { things: at.things, shirt: at.shirt },
      soon: 0.2 + roll() * 0.5,
    };
    settle(driver);
    all.push(driver);
  };
  const several = (many: number, kind: CarKind, dye: () => string) => {
    for (let k = 0; k < Math.round(many * share); k++) add(kind, dye());
  };
  several(24, "taxi", () => of(paints));
  several(4, "van", () => "#dfe3e6");
  several(3, "bus", () => of(["#f2f4f2", "#cfe8d8"]));
  several(3, "truck", () => "#1f5fae");
  several(34, "scooter", () => of(saddles));
  // The one that everybody runs after
  add("garbage", "#f0b41c");
  const truck = all[all.length - 1];
  truck.want = 4.6;

  const onExit: Stand = { x: 0, z: 0, heading: 0, left: 0 };
  type Thing = { x: number; z: number };
  type Block = Thing & {
    heading: number;
    stood: number; // for how many seconds
    car: { make: Pick<Make, "length" | "width"> };
  };
  const step = (
    dt: number,
    time: number,
    me: Thing, // the lion, wherever he is
    blocks: readonly Block[], // he himself, and all that he could drive
    crossing: readonly Thing[],
    rain: number,
  ) => {
    for (const driver of all) {
      if (driver.car.kind === "scooter") {
        const { at, dry, soon } = driver;
        const wet = rain > soon;
        const coat = having("cape");
        if (wet !== !!(at.things & coat)) {
          at.things = wet ? (dry.things & ~having("pack")) | coat : dry.things;
          at.shirt = wet ? HUES[at.hue] : dry.shirt;
        }
      }
      const { box, car } = driver;
      const { make, kind } = car;
      const r = bend(driver);
      const scooter = kind === "scooter";
      const turn = lap(box, r, driver.s + 3, onLap).heading;
      const { heading, left } = lap(box, r, driver.s, onLap);
      const s = Math.sin(heading);
      const c = Math.cos(heading);
      // To the right of where he goes is -cos, sin
      const x = onLap.x - c * driver.off;
      const z = onLap.z + s * driver.off;
      if (dist(x - me.x, z - me.z) > 165) {
        // Nobody sees him any more: he comes along another street
        settle(driver, me);
        continue;
      }
      // Before a corner and in it he also looks along the street he turns into:
      // how far it is to there, and how far he himself is on it already
      const turns = left < 14;
      const to = left < 0 ? -left : left + (Math.PI / 2) * r;
      let es = 0;
      let ec = 0;
      let mine = 0;
      if (turns) {
        lap(box, r, driver.s + to + 0.02, onExit);
        es = Math.sin(onExit.heading);
        ec = Math.cos(onExit.heading);
        mine = (x - onExit.x) * es + (z - onExit.z) * ec;
      }
      // How far he may go: to whoever is before him, to a red light, slowly
      // round a corner. From how far to how fast. Everybody looks at everybody
      // here, thousands of times a second: no functions, no lists
      let limit = driver.want;
      const sight = left < 0 ? 7 : 26; // in a corner one sees less far
      let aside = 0;
      let round = false; // something that stands in his way
      let gap = 99; // and how far it is to there
      let shut = false; // for as long as it moves, or has just stopped
      for (const block of blocks) {
        const dx = block.x - onLap.x;
        const dz = block.z - onLap.z;
        if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
        // How long and how wide it lies in his way
        const { width, length } = block.car.make;
        const sin = Math.abs(Math.sin(block.heading - heading));
        const cos = Math.abs(Math.cos(block.heading - heading));
        const room = make.length + cos * length + sin * width;
        const clear = make.width + sin * length + cos * width + 0.3;
        const ahead = dx * s + dz * c;
        const right = dz * s - dx * c;
        if (ahead < -room - 1 || ahead > 28 || Math.abs(right) > clear + 3)
          continue;
        if (left < 0 && ahead > 7 + room) continue;
        const free = ahead - room - 1.1;
        const close = Math.abs(right - driver.off) < clear;
        // Round it, if it is not only waiting: towards the middle of the
        // street as far as nobody comes, or along the kerb
        const over = right - clear;
        const under = right + clear;
        const beside = over > 0 || under < 0;
        const past = beside
          ? 0
          : over > -driver.lane - 0.35
            ? over
            : driver.lane + under + make.width < 6.1
              ? under
              : 0;
        if ((past || beside) && block.stood > 2.5) {
          // Beside where he belongs, but in the way of where he is: back there
          round ||= !!past || (beside && close);
          if (Math.abs(past) > Math.abs(aside)) aside = past;
          if (close && ahead > 0) gap = Math.min(gap, free);
        } else if (close && ahead > 0) {
          limit = Math.min(limit, stopIn(free, 5));
          shut ||= free < 1;
        }
      }
      let held = shut;
      let by = -1; // whom he waits for
      let queues = false; // behind somebody who goes the same way
      let least = -9; // how far to either side there is room
      let most = 9;
      // On his way over his nose is there before him
      const nose = 0.1 + Math.abs(driver.yaw) * make.length * 0.7;
      const swing = (round ? aside : driver.goal) - driver.off;
      let taken = false; // somebody comes towards him there
      const view = round ? 48 : 28;
      for (const other of all) {
        const dx = other.x - x;
        const dz = other.z - z;
        if (Math.abs(dx) > view || Math.abs(dz) > view || other === driver)
          continue;
        const { width, length } = other.car.make;
        // As long and as wide as it lies there
        const along = Math.abs(s * other.sin + c * other.cos);
        const across = Math.abs(s * other.cos - c * other.sin);
        const wide = make.width + along * width + across * length;
        const long = make.length + along * length + across * width;
        const ahead = dx * s + dz * c;
        const right = dz * s - dx * c;
        // Side by side, neither moves over into the other
        if (Math.abs(ahead) < long) {
          if (right > 0)
            most = Math.min(most, driver.off + right - wide - nose);
          else least = Math.max(least, driver.off + right + wide + nose);
        }
        if (turns) {
          // Whoever comes along on his right and goes straight on goes first
          if (
            left > 0 &&
            !other.turns &&
            right > 0.4 &&
            right < wide + 1.2 &&
            ahead < long &&
            ahead > -long - other.speed * 1.2 &&
            along > 0.8
          )
            limit = Math.min(limit, stopIn(left, 5));
          const ex = other.x - onExit.x;
          const ez = other.z - onExit.z;
          const on = ex * es + ez * ec;
          const along2 = Math.abs(es * other.sin + ec * other.cos);
          const across2 = Math.abs(es * other.cos - ec * other.sin);
          const long2 = make.length + along2 * length + across2 * width;
          if (
            on < 16 &&
            on > -24 &&
            Math.abs(ez * es - ex * ec) <
              make.width + along2 * width + across2 * length - 0.12
          ) {
            const same = es * other.sin + ec * other.cos > 0.7;
            if (on > Math.max(mine + 0.5, -long2)) {
              const free = to + on - long2 - (scooter ? 0.35 : 0.9);
              limit = Math.min(limit, stopIn(free, 5));
              if (free < 1) {
                held = true;
                queues ||= same;
              }
            } else if (left > 0 && same && other.speed > 1 && !other.turns)
              // And so does whoever is still on his way across
              limit = Math.min(limit, stopIn(left, 5));
          }
        }
        if (round && ahead > 0 && s * other.sin + c * other.cos < -0.7) {
          // Both go round something, towards the same place: whoever is further
          // over already goes first
          const more = Math.abs(other.off) - Math.abs(driver.off);
          const there = right - other.goal + other.off - swing;
          taken ||=
            Math.abs(there) < wide &&
            (more > 0.2 || (more > -0.2 && other.n < driver.n));
        }
        // In his way, or where he is about to go
        if (
          ahead <= 0 ||
          ahead > 26 ||
          right < Math.min(0, swing) - wide + 0.12 ||
          right > Math.max(0, swing) + wide - 0.12
        )
          continue;
        const free = ahead - long - (scooter ? 0.35 : 0.9);
        if (free > sight) continue;
        if (
          round &&
          Math.abs(right) > wide - 0.12 &&
          s * other.sin + c * other.cos < -0.7
        ) {
          taken = true;
          continue;
        }
        // Where each waits for the other, one of the two has to go
        if (free < 1 && other.by === driver.n && driver.n < other.n) continue;
        limit = Math.min(limit, stopIn(free, 5));
        if (free < 1) {
          by = other.n;
          held = true;
          queues ||= Math.cos(other.heading - heading) > 0.7;
        }
      }
      if (gap < 99) {
        if (taken || aside < least || aside > most) {
          // There is somebody: he waits where he can still go round
          limit = Math.min(
            limit,
            stopIn(gap - Math.abs(aside - driver.off) * 4, 5),
          );
          if (taken) aside = 0;
          queues = true;
        } else
          limit = Math.min(
            limit,
            Math.max(2.4, Math.sqrt(8 * Math.max(0, gap))),
          );
      }
      for (const walker of crossing) {
        const dx = walker.x - x;
        const dz = walker.z - z;
        if (Math.abs(dx) > 28 || Math.abs(dz) > 28) continue;
        if (turns) {
          const ex = walker.x - onExit.x;
          const ez = walker.z - onExit.z;
          const on = ex * es + ez * ec;
          if (
            on > Math.max(mine + 0.5, 0) &&
            on < 12 &&
            Math.abs(ez * es - ex * ec) < make.width + 0.7
          ) {
            const free = to + on - make.length - 1.4;
            limit = Math.min(limit, stopIn(free, 5));
            if (free < 1) held = true;
          }
        }
        const ahead = dx * s + dz * c;
        if (ahead <= 0 || ahead > 26) continue;
        if (Math.abs(dz * s - dx * c) > make.width + 0.7) continue;
        const free = ahead - make.length - 1.4;
        if (free > sight) continue;
        limit = Math.min(limit, stopIn(free, 5));
        if (free < 1) held = true;
      }
      if (shut && driver.speed > 5) horn(x, z);
      let red = false;
      if (left > 0) {
        // About 4.4 m/s in the bend itself
        limit = Math.min(limit, stopIn(left + 3.2, 3));
        const light = lightAhead(x, z, s, c, time);
        if (light) {
          const { to, lamp: now } = light;
          // Cars stop before the box that is for scooters
          const gap =
            to -
            (scooter ? 13.9 + (driver.waits % 1.6) * 1.2 : 17.5 + make.length);
          const brakes = (driver.speed * driver.speed) / 12;
          if (
            now !== "green" &&
            gap > -0.8 &&
            (now === "red" || gap > brakes)
          ) {
            limit = Math.min(limit, stopIn(gap, 4));
            red = gap < 34;
            // Into the box, wherever he likes to wait
            if (!round)
              aside =
                scooter && to < 18.8 ? driver.waits - driver.lane : driver.off;
          }
        }
      }
      const slides = (red && scooter ? 0.55 : 0.24) * driver.speed * dt;
      const slid = clamp(
        aside - driver.off,
        Math.max(-slides, Math.min(0, least - driver.off)),
        Math.min(slides, Math.max(0, most - driver.off)),
      );
      driver.off += slid;
      driver.goal = aside;
      driver.yaw +=
        (-0.8 * Math.atan2(slid, driver.speed * dt + 0.001) - driver.yaw) *
        Math.min(1, dt * 5);
      // Two who wait for each other would wait for ever
      if (driver.speed < 0.3 && !red && !shut && !queues) driver.stuck += dt;
      else driver.stuck = Math.max(0, driver.stuck - dt * 3);
      if (driver.stuck > 7) limit = Math.max(limit, 3);
      if (driver.stuck > 9) driver.stuck = 0;
      if (limit < 0.35) limit = 0;
      driver.speed += clamp(
        limit - driver.speed,
        -14 * dt,
        (scooter ? 5 : 3) * dt,
      );
      driver.speed = Math.max(0, driver.speed);
      driver.s += driver.speed * dt;
      driver.rolled += driver.speed * dt;
      driver.x = x;
      driver.z = z;
      driver.heading = heading;
      driver.turns = left < 24;
      driver.by = by;
      driver.sin = Math.sin(heading + driver.yaw);
      driver.cos = Math.cos(heading + driver.yaw);
      car.root.position.set(x, 0, z);
      const wheel = near(heading, turn);
      car.root.rotation.set(
        0,
        heading + driver.yaw,
        scooter
          ? driver.speed < 0.2
            ? 0
            : clamp(wheel * driver.speed * 0.09, -0.4, 0.4)
          : 0,
      );
      car.brake.value =
        limit < driver.speed - 0.6 ||
        (held && limit < 0.5) ||
        (red && driver.speed < 1)
          ? 1
          : 0;
      car.steer(wheel * 0.8, driver.rolled);
    }
  };

  const seat = new Matrix4();
  const draw = (eye: Vector3, view: Frustum, reach: number, zoom: number) => {
    for (const { car, at, x, z } of all) {
      const scooter = car.kind === "scooter";
      // Behind dark glass one sees them only from close by
      const far = dist(x - eye.x, z - eye.z);
      if (far > (scooter ? reach : 34)) continue;
      car.root.updateMatrix();
      const [sx, sy, sz] = car.make.seat;
      seat.makeScale(at.size, at.size, at.size).setPosition(sx, sy, sz);
      at.place.multiplyMatrices(car.root.matrix, seat);
      crowd.put(at, eye, view, reach, zoom);
    }
  };
  return { all, truck, step, draw };
}
