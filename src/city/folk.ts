import type { Color, Frustum, Vector3 } from "three";
import { TAU } from "../worldKit";
import type { Crowd, Someone } from "./crowd";
import { HUES, having, settle, someone } from "./crowd";
import type { Animal, Move } from "./cast";
import { blockAt, ground, KERB, lamp, onRoad } from "./plan";
import type { Solids } from "./plan";

// Who is about in LAI CITY. Some walk along the pavements, wait at the corner
// until the little lion turns green, and cross; others sit before a bowl of
// noodles or stand where the town put them. There are only so many of them:
// whoever is too far away to be seen comes round the next corner instead.

// Somebody who stays where he is, or strolls between there and another spot
export type Post = {
  x: number;
  z: number;
  y?: number; // of the floor under his feet
  heading: number;
  move: Move;
  kind?: Animal;
  size?: number;
  things?: number;
  hue?: number;
  to?: readonly [x: number, z: number];
};

type Walker = {
  who: Someone;
  x: number;
  y: number;
  z: number;
  heading: number;
  block: [number, number];
  axis: 0 | 1; // along x or along z
  way: number; // up or down that axis
  side: number; // which side of the block he is on
  p: number; // how far along it, from its middle
  lane: number; // how far that is from the middle of the block
  wanted: number;
  kerb: number; // where he waits
  pace: number;
  crosses: boolean; // or means to
  gait: Move;
  rest: Move; // when he has to wait
  scared: number;
  greets: number;
  met: number; // how long ago he last greeted
  speed: number;
  beside: Walker | null; // whom he goes with
  // What he does about the rain, and what he looks like without it
  rainy: Rainy;
  fair: { things: number; gait: Move; rest: Move; shirt: Color };
  wet: boolean;
  soon: number; // how hard it has to rain for him to do it
};
type Rainy = "shade" | "cape" | "run";
export type Lion = {
  x: number;
  z: number;
  // How fast and which way, if he drives
  ride: { speed: number; heading: number } | null;
};

// Rounds a second of those who do not walk
const beat: Partial<Record<Move, number>> = {
  stand: 0.16,
  scroll: 0.12,
  hold: 0.16,
  chat: 0.14,
  greet: 1.4,
  sit: 0.14,
  eat: 0.32,
  dance: 1,
  drift: 0.09,
  play: 0.3,
  sweep: 0.55,
  lift: 1.2,
  pray: 0.22,
};
const steps = (speed: number, size: number) =>
  (2.6 + (speed / size) * 1.42) / TAU;

export function makeFolk(
  crowd: Crowd,
  solids: Solids,
  posts: Post[],
  many: number,
  yelp: (x: number, z: number) => void,
) {
  const roll = Math.random;
  const walkers: Walker[] = [];
  const middle = (walker: Walker, axis: number) =>
    blockAt(walker.block[axis]) as number;
  // Where he should be, by how far he has come
  const aim = { x: 0, z: 0 };
  const spot = (w: Walker) => {
    const along = middle(w, w.axis) + w.p;
    const across = middle(w, 1 - w.axis) + w.side * w.lane;
    [aim.x, aim.z] = w.axis ? [across, along] : [along, across];
    return aim;
  };
  // Somewhere around him, but not right before his eyes
  const arrive = (w: Walker, me: Lion, first = false) => {
    for (let tries = 0; tries < 14; tries++) {
      w.block = [me.x, me.z].map((v) =>
        Math.max(
          0,
          Math.min(4, Math.round((v + 168) / 84) + Math.floor(roll() * 3) - 1),
        ),
      ) as [number, number];
      w.axis = roll() < 0.5 ? 0 : 1;
      w.way = roll() < 0.5 ? 1 : -1;
      w.side = roll() < 0.5 ? 1 : -1;
      w.p = (roll() - 0.5) * 60;
      // Those who come towards each other keep apart
      const clockwise = w.axis ? w.way === w.side : w.way !== w.side;
      w.lane = w.wanted = 32.3 + (clockwise ? 0.42 : -0.42) + roll() * 0.4;
      w.crosses = false;
      spot(w);
      const far = Math.hypot(aim.x - me.x, aim.z - me.z);
      if (far < 96 && (first || far > 58)) break;
    }
    [w.x, w.z] = [aim.x, aim.z];
    w.y = ground(w.x, w.z);
  };
  const add = (beside: Walker | null) => {
    const who = someone(roll);
    const r = roll();
    const gait: Move = r < 0.16 ? "stare" : r < 0.34 ? "sip" : "walk";
    if (gait === "stare") who.things |= having("phone");
    if (gait === "sip")
      who.things = (who.things & ~having("bag")) | having("cup");
    // Against the sun, and against the rain
    if (gait === "walk" && roll() < 0.12)
      who.things = (who.things & ~having("bag")) | having("shade");
    const dry = roll();
    const walker: Walker = {
      who,
      rainy: dry < 0.72 ? "shade" : dry < 0.88 ? "cape" : "run",
      wet: false,
      soon: 0.12 + roll() * 0.6,
      x: 0,
      y: KERB,
      z: 0,
      heading: 0,
      block: [2, 2],
      axis: 0,
      way: 1,
      side: 1,
      p: 0,
      lane: 32.4,
      wanted: 32.4,
      kerb: 33.4 + roll() * 0.9,
      pace: 1 + roll() * 0.55,
      crosses: false,
      gait: "walk",
      rest: "stand",
      scared: 0,
      greets: 0,
      met: 99,
      speed: 0,
      beside,
      fair: {
        things: who.things,
        gait: who.things & having("shade") ? "sip" : gait,
        rest:
          gait === "stare"
            ? "scroll"
            : gait === "sip" || who.things & having("shade")
              ? "hold"
              : "stand",
        shirt: who.shirt,
      },
    };
    dress(walker, false);
    walkers.push(walker);
    return walker;
  };
  // An umbrella goes up, a raincoat goes on, or he had better run
  const dress = (w: Walker, wet: boolean) => {
    const { who, fair, rainy } = w;
    w.wet = wet;
    Object.assign(who, { things: fair.things, shirt: fair.shirt });
    [w.gait, w.rest] = [fair.gait, fair.rest];
    if (!wet) return;
    if (rainy === "shade") {
      const free = ~having("bag", "cup", "phone");
      who.things = (fair.things & free) | having("shade");
      [w.gait, w.rest] = ["sip", "hold"];
    } else if (rainy === "cape") {
      who.things = (fair.things & ~having("pack")) | having("cape");
      who.shirt = HUES[who.hue];
    }
  };
  for (let k = 0; k < many; k++) {
    const last = walkers[walkers.length - 1];
    add(last && !last.beside && roll() < 0.24 ? last : null);
  }
  let settled = false;
  let pours = 0;

  // At a corner: round it, straight on, or over the other street
  const choose = (w: Walker) => {
    const { axis, way, side } = w;
    const other = (1 - axis) as 0 | 1;
    const on = w.block[axis] + way;
    const over = w.block[other] + side;
    const r = roll();
    if (r < 0.3 && on >= 0 && on < 5) w.crosses = true;
    else if (r < 0.58 && over >= 0 && over < 5) {
      Object.assign(w, { axis: other, way: side, side: way });
      w.p = side * w.lane;
      w.crosses = true;
    } else {
      Object.assign(w, { axis: other, way: -side, side: way });
      w.p = side * w.lane;
    }
  };
  const go = (w: Walker, dt: number, time: number) => {
    const fast = w.scared > 0 ? 2.8 : w.wet && w.rainy === "run" ? 2.3 : 1;
    let speed = w.pace * fast;
    const across = w.axis;
    const beyond = Math.abs(w.p) > 35 || onRoad(w.x, w.z);
    if (w.crosses && w.p * w.way > 0) {
      // Still on this side: up to the kerb, and wait for the green lion
      if (w.p * w.way >= w.kerb) {
        speed = 0;
        const at = (axis: number, sign: number) =>
          w.block[axis] + (sign > 0 ? 1 : 0);
        const [i, j] = across
          ? [at(0, w.side), at(1, w.way)]
          : [at(0, w.way), at(1, w.side)];
        const now = lamp(time, i, j, !!across);
        if (now.lamp === "green" && now.left > 20 / (w.pace * 1.45)) {
          w.block[w.axis] += w.way;
          w.p -= 84 * w.way;
        }
      }
    } else if (w.crosses) {
      if (Math.abs(w.p) < w.lane) w.crosses = false;
      else speed *= 1.45;
    } else if (w.p * w.way >= w.lane) choose(w);
    w.speed = speed;
    const here = spot(w);
    // Something is in the way: wait for him to get past it, further out
    if (Math.hypot(here.x - w.x, here.z - w.z) > 1.5) {
      w.lane = Math.min(34.3, w.lane + dt * 1.2);
      if (Math.hypot(here.x - w.x, here.z - w.z) > 7)
        [w.x, w.z] = [here.x, here.z];
    } else {
      w.p += w.way * speed * dt;
      if (!beyond) w.lane += (w.wanted - w.lane) * dt * 0.25;
    }
  };

  const turn = (from: number, to: number, share: number) => {
    let d = (to - from) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return from + d * Math.min(1, share);
  };
  const step = (dt: number, time: number, me: Lion, rain: number) => {
    if (!settled) {
      for (const w of walkers) arrive(w, me, true);
      settled = true;
    }
    pours = rain;
    for (const w of walkers) {
      const { who, beside } = w;
      if (w.wet !== rain > (w.wet ? w.soon * 0.6 : w.soon)) dress(w, !w.wet);
      w.met += dt;
      w.scared = Math.max(0, w.scared - dt);
      if (beside) {
        // At the side of a friend, on the inner side of the pavement
        const [s, c] = [Math.sin(beside.heading), Math.cos(beside.heading)];
        const off = 0.62;
        w.speed = beside.speed;
        w.x += (beside.x + c * off - w.x) * Math.min(1, dt * 5);
        w.z += (beside.z - s * off - w.z) * Math.min(1, dt * 5);
        if (Math.hypot(w.x - beside.x, w.z - beside.z) > 3)
          [w.x, w.z] = [beside.x + c * off, beside.z - s * off];
        w.heading = turn(w.heading, beside.heading, dt * 7);
      } else {
        if (Math.hypot(w.x - me.x, w.z - me.z) > 104) arrive(w, me);
        if (w.greets > 0) w.speed = 0;
        else go(w, dt, time);
        const here = spot(w);
        const [dx, dz] = [here.x - w.x, here.z - w.z];
        const share = Math.min(1, dt * 5);
        w.x += dx * share;
        w.z += dz * share;
        const heading = w.axis
          ? w.way > 0
            ? 0
            : Math.PI
          : (w.way * Math.PI) / 2;
        if (!w.greets) w.heading = turn(w.heading, heading, dt * 6);
      }
      // The lion: some know him, all make room for him, and more for his car
      const [dx, dz] = [w.x - me.x, w.z - me.z];
      const far = Math.hypot(dx, dz) || 1;
      if (me.ride) {
        if (me.ride.speed > 4.5 && far < 9) {
          const ahead =
            (dx * Math.sin(me.ride.heading) + dz * Math.cos(me.ride.heading)) /
            far;
          if (ahead > 0.3 || far < 3) {
            if (!w.scared) yelp(w.x, w.z);
            w.scared = 1.5;
            const side = Math.sign(
              dx * Math.cos(me.ride.heading) - dz * Math.sin(me.ride.heading),
            );
            w.x += Math.cos(me.ride.heading) * (side || 1) * dt * 6;
            w.z -= Math.sin(me.ride.heading) * (side || 1) * dt * 6;
          }
        }
      } else if (far < 0.8) {
        w.x += (dx / far) * (0.8 - far);
        w.z += (dz / far) * (0.8 - far);
      }
      if (w.greets > 0) {
        w.greets = Math.max(0, w.greets - dt);
        w.heading = turn(w.heading, Math.atan2(-dx, -dz), dt * 6);
      } else if (far < 3.6 && w.met > 25 && !me.ride && !onRoad(w.x, w.z)) {
        w.met = 0;
        if (roll() < 0.35) w.greets = 2.4;
      }
      if (far < 60) solids.push(w, 0.24);
      const floor =
        far < 60 ? solids.floor(w.x, w.y + 0.3, w.z) : ground(w.x, w.z);
      w.y += (floor - w.y) * Math.min(1, dt * 12);
      who.move = w.greets
        ? "greet"
        : w.speed < 0.1
          ? w.rest
          : w.scared || (w.wet && w.rainy === "run")
            ? "run"
            : w.gait;
      who.round +=
        dt *
        (w.speed > 0.1 ? steps(w.speed, who.size) : (beat[who.move] ?? 0.2));
      settle(who, w.x, w.y, w.z, w.heading);
    }
  };

  // Those who stay
  const stay = posts.map((post) => {
    const who = someone(roll, { move: post.move });
    if (post.kind) who.kind = post.kind;
    if (post.size) who.size = post.size;
    if (post.hue !== undefined) who.hue = post.hue;
    // Nobody eats with a rucksack on his back
    who.things = post.things ?? who.things & having("cap");
    if (post.move === "scroll") who.things |= having("phone");
    const y = post.y ?? KERB;
    settle(who, post.x, y, post.z, post.heading);
    const { to = [post.x, post.z] } = post;
    // Whoever only stands there puts up an umbrella when it rains; whoever does
    // something out in the open goes on in a raincoat. Children too
    const open = !solids.roofed(post.x, y, post.z);
    const idle = ["stand", "hold", "scroll", "chat", "walk"];
    const rainy: Rainy | null = !open
      ? null
      : post.to || idle.includes(post.move)
        ? "shade"
        : ["dance", "greet", "sweep", "lift", "play"].includes(post.move)
          ? "cape"
          : null;
    const long = Math.hypot(to[0] - post.x, to[1] - post.z);
    return {
      ...{ ...post, y, who, long, greets: 0, met: 99, round: roll() },
      from: [post.x, post.z],
      gone: roll() * long, // of the way there
      sense: roll() < 0.5 ? 1 : -1,
      rainy,
      soon: 0.12 + roll() * 0.6,
      wet: false,
      fair: { things: who.things, move: post.move, shirt: who.shirt },
      rests: 0,
      pace: 0.75 + roll() * 0.4,
    };
  });
  type Stay = (typeof stay)[number];
  // Up and down his street, with a look at the shops now and then
  const stroll = (post: Stay, dt: number) => {
    const { who, from, to, long } = post;
    if (post.rests > 0) {
      post.rests -= dt;
      who.move = who.things & having("cup", "shade") ? "hold" : "stand";
      return;
    }
    post.gone += post.sense * post.pace * dt;
    if (post.gone < 0 || post.gone > long) {
      post.sense = post.gone < 0 ? 1 : -1;
      post.gone = Math.min(long, Math.max(0, post.gone));
    }
    if (roll() < dt * 0.05) {
      // The stalls are on both sides
      post.rests = 2 + roll() * 5;
      post.heading += (roll() < 0.5 ? 1 : -1) * 1.45;
    }
    const [dx, dz] = [(to![0] - from[0]) / long, (to![1] - from[1]) / long];
    const side = post.sense * 0.5; // to the right of whoever comes along
    post.x = from[0] + dx * post.gone - dz * side;
    post.z = from[1] + dz * post.gone + dx * side;
    if (post.rests <= 0)
      post.heading = turn(
        post.heading,
        Math.atan2(dx * post.sense, dz * post.sense),
        dt * 4,
      );
    who.move = who.things & having("cup", "shade") ? "sip" : "walk";
    settle(who, post.x, post.y, post.z, post.heading);
  };
  const draw = (
    eye: Vector3,
    view: Frustum,
    reach: number,
    zoom: number,
    me: Lion,
    dt: number,
  ) => {
    for (const { who } of walkers) crowd.put(who, eye, view, reach, zoom);
    const close = Math.min(reach, 78);
    for (const post of stay) {
      if (Math.abs(post.x - eye.x) > close || Math.abs(post.z - eye.z) > close)
        continue;
      const { who, fair, rainy } = post;
      if (
        rainy &&
        post.wet !== pours > (post.wet ? post.soon * 0.6 : post.soon)
      ) {
        post.wet = !post.wet;
        const { things, shirt } = fair;
        const free = things & ~having("bag", "cup", "phone", "pack");
        who.things = !post.wet ? things : free | having(rainy);
        who.shirt = post.wet && rainy === "cape" ? HUES[who.hue] : shirt;
        post.move = post.wet && rainy === "shade" ? "hold" : fair.move;
        if (!post.to && !post.greets) who.move = post.move;
      }
      if (post.to && !post.greets) stroll(post, dt);
      post.round +=
        dt *
        (post.to && !post.greets && post.rests <= 0
          ? steps(post.pace, who.size)
          : (beat[post.move] ?? 0.2));
      post.met += dt;
      const [dx, dz] = [me.x - post.x, me.z - post.z];
      const far = Math.hypot(dx, dz);
      if (
        far < 3.2 &&
        post.met > 30 &&
        !me.ride &&
        ["stand", "hold", "scroll", "chat", "walk"].includes(post.move)
      ) {
        post.met = 0;
        if (roll() < 0.5) post.greets = 2.4;
      }
      if (post.greets > 0) {
        post.greets -= dt;
        who.move = "greet";
        settle(who, post.x, post.y, post.z, Math.atan2(dx, dz));
        if (post.greets <= 0) {
          post.greets = 0;
          who.move = post.move;
          settle(who, post.x, post.y, post.z, post.heading);
        }
      }
      who.round = post.round * (who.move === "greet" ? 6 : 1);
      crowd.put(who, eye, view, close, zoom);
    }
  };
  return {
    walkers,
    step,
    draw,
    // Those a driver has to stop for
    crossing: () => walkers.filter(({ x, z }) => onRoad(x, z)),
  };
}
