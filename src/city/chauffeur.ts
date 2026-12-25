import { clamp, TAU } from "../worldKit";
import type { Make } from "./cars";
import { LINES, lightAhead } from "./plan";
import type { Spot } from "./plan";
import type { Driver } from "./traffic";

// At the wheel when the lion is asked to find his own way: he keeps to the
// right, slows down for corners, stops where the light is red, for whoever
// crosses the street and behind whoever is before him. Like everybody else on
// the road (traffic.ts), but with a real car: he only turns the wheel and steps
// on the pedals.

type Point = Spot & { slow: number }; // how fast one may be there
type Driven = Spot & {
  heading: number;
  ahead: number;
  car: { kind: string; make: Make };
};
const STEP = 2; // metres from one point of the way to the next
const FREE = 99;
const RIGHT = 5.4; // how fast one turns to either side
const LEFT = 7;

// From the middle of the streets to the lane on the right of it, with round
// corners. Nobody comes towards him on the last mile: there he has the middle
function lay(legs: Spot[], lane: number): Point[] {
  const out: Point[] = [];
  const beside = (x: number) => lane * clamp((228 - x) / 24);
  let cut = 0; // what the corner has taken of the way after it
  for (let k = 1; k < legs.length; k++) {
    const [from, to, then] = [legs[k - 1], legs[k], legs[k + 1]];
    const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    // To the right of where he goes is -dz, dx
    const [dx, dz] = [(to.x - from.x) / long, (to.z - from.z) / long];
    let [nx, nz] = [dx, dz]; // and where he goes after that
    if (then) {
      const far = Math.hypot(then.x - to.x, then.z - to.z) || 1;
      [nx, nz] = [(then.x - to.x) / far, (then.z - to.z) / far];
    }
    const side = Math.round(nz * dx - nx * dz); // 1 to the right, -1 to the left
    const w = beside(to.x);
    const r = side > 0 ? 7.3 - w : 8;
    // The two lanes meet before the middle of the crossing, or behind it
    const end = side ? long - side * w - r : long;
    for (let at = cut; at < end; at += STEP) {
      const x = from.x + dx * at;
      const off = beside(x);
      out.push({ x: x - dz * off, z: from.z + dz * at + dx * off, slow: FREE });
    }
    cut = 0;
    if (!side) continue;
    cut = r + side * w;
    const x = to.x - (dz + nz) * w - dx * r;
    const z = to.z + (dx + nx) * w - dz * r;
    const bow = Math.ceil((r * Math.PI) / 2 / STEP);
    for (let n = 0; n <= bow; n++) {
      const a = ((n / bow) * Math.PI) / 2;
      const [across, along] = [r * (1 - Math.cos(a)), r * Math.sin(a)];
      out.push({
        x: x + nx * across + dx * along,
        z: z + nz * across + dz * along,
        slow: side > 0 ? RIGHT : LEFT,
      });
    }
  }
  return out;
}

const near = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const onLine = ({ x, z }: Spot) =>
  LINES.some((line) => Math.abs(x - line) < 0.1 || Math.abs(z - line) < 0.1);

export function makeChauffeur(drivers: readonly Driver[]) {
  let path: Point[] = [];
  let here = 0; // which point he is beside
  let waits = 0; // for how long he has stood without a red light
  let bold = 0; // seconds for which he goes on all the same
  let stuck = 0;
  const does = { gas: 0, turn: 0, brake: false };
  return {
    // Along the streets; the last steps to a place that is close straight away
    plan(legs: Spot[], scooter: boolean) {
      const streets = legs.filter(onLine);
      path =
        streets.length > 1 ? lay(streets, scooter ? 3.4 : 2.7) : lay(legs, 0);
      here = waits = bold = stuck = 0;
    },
    // Whether he has left the way so far that he needs another one
    lost: ({ x, z }: Spot) =>
      !path[here] || Math.hypot(path[here].x - x, path[here].z - z) > 16,
    drive(
      ride: Driven,
      dt: number,
      time: number,
      crossing: readonly Spot[],
    ): typeof does {
      const { make, kind } = ride.car;
      const v = Math.max(0, ride.ahead);
      const to = (point: Spot) =>
        Math.hypot(point.x - ride.x, point.z - ride.z);
      while (here < path.length - 1 && to(path[here + 1]) <= to(path[here]))
        here++;
      const sees = clamp(4 + v * 0.42, 5, 13);
      let n = here;
      while (n < path.length - 1 && to(path[n]) < sees) n++;
      const aim = path[n];
      const off = near(
        ride.heading,
        Math.atan2(aim.x - ride.x, aim.z - ride.z),
      );
      // From how far to how fast
      let limit = kind === "van" ? 13 : 19;
      const until = (free: number, end = 0, pull = 4) => {
        limit = Math.min(
          limit,
          Math.sqrt(end * end + 2 * pull * Math.max(0, free)),
        );
      };
      if (Math.abs(off) > 0.5) limit = Math.abs(off) > 1.4 ? 4 : 6;
      let left = Infinity; // how far it is to where he turns to the left
      for (let k = here; k < path.length && (k - here) * STEP < 60; k++) {
        const { slow } = path[k];
        if (slow < limit) until((k - here - 1) * STEP, slow);
        if (slow === LEFT) left = Math.min(left, (k - here) * STEP);
      }
      until((path.length - 1 - here) * STEP, 1.2, 2);
      const [s, c] = [Math.sin(ride.heading), Math.cos(ride.heading)];
      const bends = path[here].slow < FREE;
      let red = false;
      const light = bends ? null : lightAhead(ride.x, ride.z, s, c, time);
      if (light && light.lamp !== "green") {
        // Before the box where the scooters wait
        const free = light.to - 17.5 - make.length;
        if (free > -1.5 && (light.lamp === "red" || free > (v * v) / 9)) {
          until(free);
          red = free < 30;
        }
      }
      const before = (x: number, z: number, wide: number, room: number) => {
        const [dx, dz] = [x - ride.x, z - ride.z];
        const ahead = dx * s + dz * c;
        if (ahead > 0 && ahead < (bends ? 6 + room : 34))
          if (Math.abs(dx * c - dz * s) < wide) until(ahead - room);
      };
      if (bold > 0) {
        bold -= dt;
        limit = Math.min(limit, 2.6);
      } else {
        for (const { x, z, heading, speed, car } of drivers) {
          if (Math.abs(x - ride.x) > 40 || Math.abs(z - ride.z) > 40) continue;
          // How long and how wide it lies in his way
          const { width, length } = car.make;
          const sin = Math.abs(Math.sin(heading - ride.heading));
          const cos = Math.abs(Math.cos(heading - ride.heading));
          // Whoever turns to the left lets those pass who come towards him
          if (left < 40 && path[here].slow !== LEFT && speed > 0.5) {
            const [dx, dz] = [x - ride.x, z - ride.z];
            const [far, side] = [dx * s + dz * c, dx * c - dz * s];
            const comes = Math.cos(heading - ride.heading) < -0.7;
            if (comes && side > 1 && side < 9 && far > left - 2)
              if (far < left + 14 + speed * 2.6) until(left + 1);
          }
          before(
            x,
            z,
            make.width + sin * length + cos * width,
            make.length + cos * length + sin * width + 1.3,
          );
        }
        for (const { x, z } of crossing)
          before(x, z, make.width + 0.8, make.length + 1.6);
      }
      // Two who wait for each other would wait for ever
      waits = v < 0.4 && limit < 1 && !red ? waits + dt : 0;
      if (waits > 7) [waits, bold] = [0, 2.5];
      does.brake = limit < 0.6 && v < 2.5;
      does.gas = does.brake
        ? 0
        : v < limit - 0.4
          ? 0.85
          : v > limit + 0.5
            ? -clamp((v - limit) / 4, 0.2, 1)
            : 0;
      does.turn = clamp(-off * 2.4, -1, 1);
      // Against something that does not give way: back onto the street, and on
      stuck = limit > 1 && Math.abs(ride.ahead) < 0.5 ? stuck + dt : 0;
      if (stuck > 2.5) {
        stuck = 0;
        const [from, next] = [1, 2].map(
          (more) => path[Math.min(here + more, path.length - 1)],
        );
        [ride.x, ride.z] = [from.x, from.z];
        if (next !== from)
          ride.heading = Math.atan2(next.x - from.x, next.z - from.z);
      }
      return does;
    },
  };
}
