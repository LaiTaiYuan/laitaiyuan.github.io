import {
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "three";
import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mileStops } from "../data/lastMile";
import { cheers, eggs, missions, questions } from "../data/city";
import type { EggId, Mission, MissionId } from "../data/city";
import { works } from "../data/works";
import { t } from "../i18n";
import {
  at,
  ball,
  box,
  Clay,
  clamp,
  drum,
  eighthNotes,
  plate,
  starShape,
  TAU,
} from "../worldKit";
import type { Egg } from "./kit";
import { centre, ground, KERB, MILE, MILE_END } from "./plan";
import type { Spot } from "./plan";
import { built, haze } from "./skins";
import type { Person, World } from "./world";

// What there is to do in LAI CITY. Each mission is written as what happens in
// it, one thing after another; leaving it anywhere (a new one, the menu, the
// end of the visit) ends whatever it was waiting for.

export type Beat = {
  at: number;
  lane: number;
  pitch: number;
  hit?: "good" | "miss";
};
export type Hud = {
  mission: MissionId | null;
  goal: string;
  line: string; // what is being said
  toast: string;
  count: [number, number] | null;
  clock: number | null; // seconds left
  meter: number | null; // 0 to 1
  button: string; // what the big button would do now
  quiz: { text: string; answered: boolean | null; right: boolean } | null;
  beats: { list: Beat[]; now: number } | null;
  photo: boolean;
  photos: string[];
  card: { mission: Mission; photos: string[] } | null;
  failed: string;
  rushed: boolean; // it failed for want of time
  fade: boolean;
  done: MissionId[];
  stars: number[];
  eggs: EggId[]; // what he has come across (src/data/city.ts)
};
const blank: Hud = {
  mission: null,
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
  rushed: false,
  fade: false,
  done: [],
  stars: [],
  eggs: [],
};

// Where each one starts
export const starts: Record<MissionId, Spot & { heading: number }> = (() => {
  const by = (
    id: Parameters<typeof centre>[0],
    dx: number,
    dz: number,
    heading: number,
  ) => {
    const { x, z } = centre(id);
    return { x: x + dx, z: z + dz, heading };
  };
  return {
    studio: by("studio", -12, 25, 1.35),
    campus: by("campus", 0, 31, Math.PI),
    stack: by("stack", 3, 31, Math.PI),
    cloud: by("cloud", 0, 26, Math.PI),
    office: by("office", 0, 31, Math.PI),
    homes: by("homes", 0, -31, 0),
    hospital: by("park", 34, 22, Math.PI),
    exam: by("exam", 0, 26, Math.PI),
    plaza: by("plaza", 0, 29, Math.PI),
    wheel: by("wheel", 14, -31, -0.4),
    expo: by("expo", 0, 30, Math.PI),
    tools: by("tools", 0, 31, Math.PI),
    stage: by("stage", 0, -29, 0),
    mile: { x: 204, z: MILE - 9.5, heading: Math.PI / 2 },
  };
})();

// Amber stars for those who like to look around
export const stars: [x: number, y: number, z: number][] = [
  [-252, -0.6, -150],
  [-250, -0.5, 10],
  [-252, -0.6, 175],
  [-231, 1.2, -205],
  [-168, 2.4, -84],
  [-84, 1.2, -118],
  [-119, 1.2, -52],
  [0, 1.2, -118],
  [84, 1.2, -118],
  [118, 1.2, -50],
  [201, 1.2, -118],
  [-118, 1.2, 0],
  [0, 93.4, -4],
  [118, 1.2, 30],
  [-84, 1.2, 84],
  [-201, 1.2, 118],
  [-32, 1.2, 51],
  [118, 1.2, 117],
  [0, 2.8, 183],
  [218, 1.2, 214],
];

const gold = { tint: "#ffb020", gloss: 0.9, glow: 0.55 };
const shapes = {
  book: () =>
    new Clay()
      .add(box(0.62, 0.12, 0.46, 0.03), {
        tint: "#c8402c",
        gloss: 0.4,
        glow: 0.12,
      })
      .add(box(0.58, 0.08, 0.43, 0.01), { tint: "#f4ecd8" }, at(0.03, 0, 0.02))
      .build(),
  doc: () =>
    new Clay()
      .add(box(0.5, 0.66, 0.05, 0.02), { tint: "#f7f8fa", glow: 0.25 })
      .add(
        box(0.34, 0.05, 0.02, 0.01),
        { tint: "#1b5be0", glow: 0.4 },
        at(0, 0.18, 0.03),
      )
      .add(box(0.34, 0.05, 0.02, 0.01), { tint: "#9db4d8" }, at(0, 0.04, 0.03))
      .add(
        box(0.24, 0.05, 0.02, 0.01),
        { tint: "#9db4d8" },
        at(-0.05, -0.1, 0.03),
      )
      .build(),
  star: () =>
    new Clay()
      .add(plate(starShape(), 0.4, 0.05), gold, at(0, 0, -0.2, 0, 0, 0, 0.42))
      .build(),
  note: () =>
    eighthNotes("#ffc21a", 0.7)
      .build()
      .translate(-0.4, 0, 0)
      .scale(1.1, 1.1, 1.1),
  rest: () =>
    new Clay()
      .add(ball(0.22, 0.22, 0.22, 12, 9), { tint: "#9fc4ff", glow: 0.8 })
      .build(),
  ring: () =>
    new Clay()
      .add(new TorusGeometry(6, 0.42, 10, 48), { ...gold, glow: 1 })
      .build(),
  drone: () => {
    const clay = new Clay()
      .add(ball(0.5, 0.3, 0.5, 20, 14), { tint: "#e8ecf0", gloss: 0.8 })
      .add(
        ball(0.2, 0.2, 0.12, 12, 9),
        { tint: "#ff3a2c", glow: 1 },
        at(0, -0.06, 0.46),
      );
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      clay
        .add(
          box(0.62, 0.05, 0.08),
          { tint: "#30343c" },
          at(dx * 0.4, 0.1, dz * 0.4, 0, (dx * dz * Math.PI) / 4),
        )
        .add(
          drum(0.3, 0.04, 18, 0.01),
          { tint: "#7f8894", gloss: 0.6 },
          at(dx * 0.62, 0.16, dz * 0.62),
        );
    return clay.build();
  },
};
type Shape = keyof typeof shapes;

// A slab of a storey with its name on it
function storey(name: string, tint: string) {
  const group = new Group();
  const body = new Clay().add(box(8, 2.3, 5, 0.08), { tint, gloss: 0.35 });
  for (const dx of [-2.7, 0, 2.7])
    body.add(box(1.9, 0.08, 5.1, 0.02), { tint: "#23262b" }, at(dx, 1.12, 0));
  group.add(new Mesh(body.build(), built()));
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.fillStyle = tint;
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = "#fff";
  c.font = '900 76px "Noto Sans TC", sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(name, 256, 68, 480);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const face = new Mesh(
    new PlaneGeometry(6.6, 1.65),
    new MeshBasicMaterial({ map, color: "#b9b9b9" }),
  );
  face.position.z = 2.53;
  group.add(face);
  for (const part of group.children)
    part.castShadow = part.receiveShadow = true;
  return group;
}
class Left extends Error {}
// Did not make it, though with more time one would
class Late extends Error {}

export type Game = ReturnType<typeof makeGame>;

export function makeGame(
  world: World,
  kept: Pick<Hud, "done" | "stars" | "eggs">,
  save: (hud: Hud) => void,
  patient = false, // nothing runs out, and what is said stays to be read
) {
  const { me, sound, view } = world;
  const later = new Set<() => void>();
  let hud: Hud = { ...blank, ...kept };
  const tell = (part: Partial<Hud>) => {
    hud = { ...hud, ...part };
    later.forEach((listen) => listen());
  };
  const metal = built();
  const made = new Map<Shape, BufferGeometry>();
  const thing = (shape: Shape) => {
    if (!made.has(shape)) {
      const geometry = shapes[shape]();
      geometry.userData.kept = true; // for the next one (see remove in world.ts)
      made.set(shape, geometry);
    }
    const mesh = new Mesh(made.get(shape)!, metal);
    mesh.castShadow = true;
    return mesh;
  };
  // One of everything, never seen: it is there for the rehearsal in world.ts
  const samples = new Group();
  samples.visible = false;
  samples.add(
    ...(Object.keys(shapes) as Shape[]).map(thing),
    storey("LAI", "#1b5be0"),
  );
  world.add(samples);

  // --- What a mission leaves in the city, taken away when it ends -------------------
  let leave = new AbortController();
  let props: Group;
  let folk: Person[] = [];
  let ticks: ((dt: number) => void)[] = [];
  let press: (() => void) | null = null;
  let toastFor = 0;
  let lineFor = 0;
  let clockOver: (() => void) | null = null;

  // A column of light where to go, and what it throws on the ground
  const beam = haze("#ffab1a", 0.75, 1.8, 0.16);
  const column = new CylinderGeometry(1.5, 1.5, 14, 40, 1, true);
  const pool = new CircleGeometry(2.6, 40).rotateX(-Math.PI / 2);
  const middle = pool.attributes.position.count;
  for (let k = 0; k < middle; k++)
    pool.attributes.uv.setY(k, k ? 1 : beam.uniforms.uFoot.value);
  [column.translate(0, 7, 0), pool.translate(0, 0.04, 0)].forEach((part, k) =>
    part.setAttribute(
      "lies",
      new Float32BufferAttribute(
        new Array(part.attributes.position.count).fill(k * 1.5),
        1,
      ),
    ),
  );
  const glow = new Mesh(mergeGeometries([column, pool])!, beam);
  glow.renderOrder = 4;
  glow.visible = false;
  world.add(glow);
  const point = (spot: (Spot & { y?: number }) | null, lit = true) => {
    world.setTarget(spot);
    glow.visible = Boolean(spot) && lit;
    if (!spot) return;
    const floor = ground(spot.x, spot.z);
    const { y = floor } = spot;
    glow.position.set(spot.x, y, spot.z);
    // A roof has no room for the light to lie down: there it ends lower instead
    const up = y > floor + 0.5;
    glow.geometry.setDrawRange(0, up ? column.index!.count : Infinity);
    beam.uniforms.uFoot.value = up ? 0.06 : 0.16;
  };

  // On the roof of a car: its light would end in hard lines on the sides
  const pointAt = ({ x, z }: Spot, roof: number) => point({ x, z, y: roof });

  const clean = () => {
    leave.abort();
    leave = new AbortController();
    if (props) world.remove(props);
    props = new Group();
    world.add(props);
    for (const person of folk) world.dropPerson(person);
    folk = [];
    ticks = [];
    press = null;
    clockOver = null;
    view.shot = null;
    view.photo = false;
    view.lights = null;
    me.held = false;
    me.act = null;
    world.setAuto(false);
    point(null);
    if (patient) tell({ toast: "" });
    tell({
      goal: "",
      line: "",
      count: null,
      clock: null,
      meter: null,
      button: "",
      quiz: null,
      beats: null,
      photo: false,
      photos: [],
      failed: "",
      rushed: false,
      fade: false,
    });
  };

  // --- What missions are written with --------------------------------------------------
  const until = <T>(
    watch: (done: (value: T) => void) => (dt: number) => void,
  ) =>
    new Promise<T>((resolve, reject) => {
      const { signal } = leave;
      if (signal.aborted) return reject(new Left());
      let over = false;
      const tick = watch((value) => {
        if (over) return;
        over = true;
        ticks = ticks.filter((item) => item !== tick);
        resolve(value);
      });
      signal.addEventListener("abort", () => reject(new Left()), {
        once: true,
      });
      ticks.push(tick);
    });
  const wait = (seconds: number) =>
    until<void>((done) => (dt) => {
      seconds -= dt;
      if (seconds <= 0) done();
    });
  const say = (
    line: string,
    seconds = 2.2 + line.length * (/[\u3040-\u9fff]/.test(line) ? 0.11 : 0.045),
  ) => {
    lineFor = seconds;
    tell({ line });
    return seconds;
  };
  const toast = (text: string, seconds = 2.6) => {
    toastFor = seconds;
    tell({ toast: text });
  };
  const cheer = () => cheers[Math.floor(Math.random() * cheers.length)];
  const pressed = (label: string) =>
    new Promise<void>((resolve, reject) => {
      const { signal } = leave;
      signal.addEventListener("abort", () => reject(new Left()), {
        once: true,
      });
      press = () => {
        press = null;
        tell({ button: "" });
        resolve();
      };
      tell({ button: label });
    });
  // Time to read what was said; whoever takes his own says when
  const pause = (seconds: number) =>
    patient ? pressed(t("繼續")) : wait(seconds);
  const isAt = (spot: Spot & { y?: number }, near: number) => {
    const who = world.at();
    return (
      Math.hypot(who.x - spot.x, who.z - spot.z) < near &&
      Math.abs(who.y - (spot.y ?? who.y)) < 4
    );
  };
  const reach = (spot: Spot & { y?: number }, near = 2.6) => {
    point(spot);
    return until<void>((done) => () => {
      if (isAt(spot, near)) done();
    });
  };
  const place = (shape: Shape, spot: Spot & { y?: number }) => {
    const mesh = thing(shape);
    mesh.position.set(spot.x, spot.y ?? ground(spot.x, spot.z) + 1, spot.z);
    props.add(mesh);
    return mesh;
  };
  // Floating things to run into, in any order; led to whichever is closest
  const collect = (
    shape: Shape,
    spots: (Spot & { y?: number })[],
    near = 1.7,
    got?: (n: number) => void,
  ) => {
    const left = spots.map((spot) => ({ spot, mesh: place(shape, spot) }));
    let n = 0;
    let time = 0;
    let aimed: (typeof left)[number] | null = null;
    tell({ count: [0, spots.length] });
    return until<void>((done) => (dt) => {
      time += dt;
      const who = world.at();
      const far = ({ spot }: { spot: Spot }) =>
        Math.hypot(who.x - spot.x, who.z - spot.z);
      for (const item of [...left]) {
        item.mesh.rotation.y = time * 1.6;
        item.mesh.position.y =
          (item.spot.y ?? ground(item.spot.x, item.spot.z) + 1) +
          Math.sin(time * 2.4 + item.spot.x) * 0.1;
        if (
          far(item) > near ||
          Math.abs(who.y + 1 - item.mesh.position.y) > 2.6
        )
          continue;
        left.splice(left.indexOf(item), 1);
        props.remove(item.mesh);
        sound.play("pick");
        tell({ count: [++n, spots.length] });
        got?.(n);
      }
      if (!left.length) return done();
      const next = left.reduce((best, item) =>
        far(item) < far(best) ? item : best,
      );
      if (!aimed || !left.includes(aimed) || far(next) < far(aimed) - 6) {
        aimed = next;
        point(next.spot);
      }
    });
  };
  const person = (
    kind: Person["kind"],
    x: number,
    z: number,
    heading: number,
    act: Person["act"] = "talk",
  ) => {
    const body = world.addPerson(kind, x, z, heading, act);
    folk.push(body);
    return body;
  };
  // Seconds on the clock; too late, and it is over
  const limit = (seconds: number) => {
    let last = Math.ceil(seconds);
    return new Promise<never>((_, reject) => {
      leave.signal.addEventListener("abort", () => reject(new Left()), {
        once: true,
      });
      if (patient) return;
      tell({ clock: last });
      const tick = (dt: number) => {
        seconds -= dt;
        const now = Math.max(0, Math.ceil(seconds));
        if (now !== last) {
          last = now;
          tell({ clock: now });
          if (now < 6) sound.play("tick");
        }
        if (seconds <= 0) {
          ticks = ticks.filter((item) => item !== tick);
          reject(new Late(t("時間到了，差一點點！")));
        }
      };
      ticks.push(tick);
      clockOver = () => {
        ticks = ticks.filter((item) => item !== tick);
        tell({ clock: null });
      };
    });
  };
  const facing = (from: Spot, to: Spot) =>
    Math.atan2(to.x - from.x, to.z - from.z);
  // Dark for a moment by the clock on the wall: a machine that manages few
  // frames would otherwise stay dark for as long as it takes to draw them
  const blink = (seconds: number) =>
    Promise.race([
      wait(seconds),
      new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000)),
    ]);
  const dark = async (during: () => void) => {
    const { signal } = leave;
    tell({ fade: true });
    await blink(0.45);
    if (signal.aborted) throw new Left();
    during();
    world.pace.rest(world.draw);
    await blink(0.25);
    if (signal.aborted) throw new Left();
    tell({ fade: false });
  };

  // --- The missions ---------------------------------------------------------------------------
  const play: Record<MissionId, () => Promise<void>> = {
    async studio() {
      const { roadster } = world;
      await until<void>((done) => () => {
        pointAt(roadster, 1.2);
        if (me.ride) done();
      });
      point(null);
      tell({ goal: t("踩油門，沿著海邊兜一圈") });
      say(t("很好！想懶一點，就按「自動前往」，我來開。"));
      const end = { x: -207, z: -70 };
      point(end);
      await until<void>((done) => () => {
        if (isAt(end, 12)) done();
      });
    },

    async campus() {
      const { x, z } = centre("campus");
      await collect(
        "book",
        [
          [-6, 17],
          [9, 6],
          [-9, -2],
          [0, -14],
          [4, 22],
        ].map(([dx, dz]) => ({ x: x + dx, z: z + dz })),
        1.7,
        (n) =>
          n === 3 && say(t("第三本是資料庫。地基打得好，上面蓋什麼都不怕。")),
      );
    },

    async stack() {
      const { x, z } = centre("stack");
      const [px, pz] = [x + 8, z + 13];
      const names = ["資料庫", "JAVA", "SPRING BOOT", "REST API"];
      const tints = ["#0d57b8", "#c8402c", "#2f8a4f", "#d98a1a"];
      me.held = true;
      view.shot = {
        from: new Vector3(px - 5, 9, pz + 25),
        to: new Vector3(px, 6.4, pz),
      };
      const rope = new Mesh(
        new CylinderGeometry(0.05, 0.05, 30, 5).translate(0, 16, 0),
        metal,
      );
      props.add(rope);
      let shift = 0; // how far the storey below is from the middle
      let placed = 0;
      let time = 0;
      // All of them are ready before the first one swings
      const ready = names.map((name, k) => storey(name, tints[k]));
      for (const { map } of ready.map(
        (slab) => (slab.children[1] as Mesh).material as MeshBasicMaterial,
      )) {
        world.renderer.initTexture(map!);
        leave.signal.addEventListener("abort", () => map!.dispose());
      }
      while (placed < 4) {
        tell({ count: [placed, 4] });
        const slab = ready[placed].clone();
        props.add(slab);
        const rest = KERB + 1.15 + placed * 2.3;
        const high = rest + 5.5;
        let dropped = false;
        const drop = pressed(t("放下")).then(() => (dropped = true));
        drop.catch(() => undefined); // left meanwhile: until() says so as well
        await until<void>((done) => (dt) => {
          time += patient ? dt * 0.5 : dt;
          slab.position.set(
            px + Math.sin(time * (1.25 + placed * 0.22)) * 6.2,
            high,
            pz,
          );
          rope.position.copy(slab.position);
          if (dropped) done();
        });
        await drop;
        const off = slab.position.x - px - shift;
        const good = !placed || Math.abs(off) < 2.7;
        let fall = 0;
        await until<void>((done) => (dt) => {
          fall += dt * 22;
          slab.position.y -= fall * dt;
          if (!good) slab.rotation.z -= Math.sign(off) * dt * 1.4;
          if (slab.position.y < (good ? rest : -4)) {
            if (good) slab.position.y = rest;
            else props.remove(slab);
            done();
          }
        });
        if (good) {
          shift = slab.position.x - px;
          if (Math.abs(off) < 0.5) toast(cheer());
          placed++;
          view.shake = 0.2;
          sound.play("land");
          view.shot.to.y += 0.7;
        } else {
          sound.play("crash", 0.5);
          say(t("歪了，拆掉重來。寫程式也常常這樣。"));
        }
      }
      tell({ count: [4, 4] });
      props.remove(rope);
      await wait(1);
    },

    async cloud() {
      const { x, z } = centre("cloud");
      const { roof } = world.town;
      await reach({ x, z: z + 16.5 }, 3);
      await pressed(t("搭電梯到塔頂"));
      await dark(() => world.moveTo(x, z - 3, 0, roof));
      say(t("別往下看。好啦，看一眼就好，很漂亮吧？"));
      await reach({ x, z: z + 7.6, y: roof }, 2.4);
      point(null);
      await pressed(t("起飛"));
      const way = (
        [
          [0, 84, 48],
          [-22, 74, 86],
          [-60, 62, 112],
          [-104, 50, 120],
          [-146, 38, 112],
          [-184, 25, 96],
        ] as const
      ).map(([dx, y, dz]) => ({ x: dx, y, z: dz }));
      const rings = way.map((spot, k) => {
        const ring = place("ring", spot);
        const before = way[k - 1] ?? { x, z: z + 8 };
        ring.rotation.y = facing(before, spot);
        return ring;
      });
      world.setAuto(false);
      me.y += 0.6;
      Object.assign(me, {
        mode: "glide",
        heading: 0,
        speed: 15,
        fall: 1.5,
        z: me.z + 2.4,
      });
      view.yaw = 0;
      sound.play("jump");
      tell({ goal: t("穿過空中的光環") });
      let got = 0;
      let k = 0;
      tell({ count: [0, 6] });
      const landed = () => {
        k = 99;
      };
      world.listeners.land.add(landed);
      leave.signal.addEventListener("abort", () =>
        world.listeners.land.delete(landed),
      );
      point(way[0], false);
      await until<void>((done) => () => {
        if (k > 5) {
          if (me.mode !== "glide") done();
          return;
        }
        const spot = way[k];
        const far = Math.hypot(me.x - spot.x, me.z - spot.z);
        const through = far < 5.5 && Math.abs(me.y + 1 - spot.y) < 7;
        const ahead =
          (spot.x - me.x) * Math.sin(me.heading) +
          (spot.z - me.z) * Math.cos(me.heading);
        if (!through && !(ahead < -6 && far < 45) && me.y > spot.y - 26) return;
        if (through) {
          tell({ count: [++got, 6] });
          sound.play("ring");
          rings[k].scale.setScalar(1.25);
        }
        rings[k].visible = false;
        k++;
        point(way[k] ?? { x: -206, z: 88 }, k > 5);
      });
      world.listeners.land.delete(landed);
      if (got < 3) throw new Error(t("光環太少了，再飛一次吧！"));
    },

    async office() {
      const { x, z } = centre("office");
      const spots = [
        [-24, 6],
        [-9, 21],
        [10, 8],
        [27, -4],
        [-27, -24],
        [17, 24],
      ].map(([dx, dz]) => ({ x: x + dx, z: z + dz }));
      const guards = [
        [-14, 8, 11, 0.55],
        [14, 14, 10, -0.6],
        [0, 11.5, 21, 0.32],
      ].map(([dx, dz, wide, pace], k) => {
        const drone = place("drone", { x: x + dx, z: z + dz });
        drone.scale.setScalar(1.7);
        const light = new Mesh(
          // As long as it is high above the square
          new CylinderGeometry(0.2, 2, 2.5, 24, 1, true).translate(0, -1.25, 0),
          haze("#ff3a2c", 0.8, 0, 0.1),
        );
        drone.add(light);
        return { drone, x: x + dx, z: z + dz, wide, pace, a: k * 2 };
      });
      let safe = 2;
      ticks.push((dt) => {
        safe -= dt;
        for (const guard of guards) {
          guard.a += dt * guard.pace;
          const [gx, gz] = [
            guard.x + Math.sin(guard.a) * guard.wide,
            guard.z + Math.sin(guard.a * 2) * guard.wide * 0.42,
          ];
          guard.drone.rotation.y = facing(guard.drone.position, {
            x: gx,
            z: gz,
          });
          guard.drone.position.set(gx, 4.2 + Math.sin(guard.a * 5) * 0.12, gz);
          if (
            safe < 0 &&
            me.mode === "foot" &&
            Math.hypot(me.x - gx, me.z - gz) < 2.7
          ) {
            safe = 3;
            sound.play("bad");
            view.shake = 0.3;
            const { heading } = starts.office;
            world.moveTo(starts.office.x, starts.office.z, heading);
            say(t("被看到了！先退到門口，再找空檔。"));
          }
        }
      });
      await collect("doc", spots);
    },

    async homes() {
      const { x, z } = centre("homes");
      const work = works[0];
      const kinds = ["bear", "cat", "rabbit", "cat"] as const;
      const doors = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([dx, dz], k) => {
        const spot = { x: x + dx * 10.4, z: z + dz * 18 };
        person(
          kinds[k],
          x + dx * 11.6,
          spot.z + 1.9,
          dx > 0 ? -Math.PI / 2 : Math.PI / 2,
          "talk",
        );
        return spot;
      });
      const late = limit(80);
      const facts = [...work.tags, t("找到下一步")];
      let n = 0;
      tell({ count: [0, 4] });
      const round = (async () => {
        for (const [k, door] of doors.entries()) {
          await reach(door, 2.2);
          folk[k].act = "wave";
          sound.play("ring");
          tell({ count: [++n, 4] });
          toast(facts[k]);
        }
      })();
      await Promise.race([round, late]);
    },

    async hospital() {
      const { van } = world;
      if (me.ride) world.leave();
      Object.assign(van, {
        x: -129.6,
        z: -58,
        y: 0,
        heading: 0,
        ahead: 0,
        side: 0,
      });
      // The van and who is on it look at him
      world.moveTo(-134.6, -53, 2.3);
      const robot = new Group();
      const clay = new Clay()
        .add(
          drum(0.34, 0.8, 24, 0.12),
          { tint: "#f4f8fa", gloss: 0.7 },
          at(0, 0, 0),
        )
        .add(
          ball(0.32, 0.27, 0.3, 20, 14),
          { tint: "#f4f8fa", gloss: 0.7 },
          at(0, 1.02, 0),
        )
        .add(
          ball(0.24, 0.15, 0.1, 16, 10),
          { tint: "#10202c", gloss: 0.9 },
          at(0, 1.03, 0.23),
        )
        .add(
          ball(0.04, 0.05, 0.03),
          { tint: "#5ff0ff", glow: 1 },
          at(-0.09, 1.04, 0.32),
        )
        .add(
          ball(0.04, 0.05, 0.03),
          { tint: "#5ff0ff", glow: 1 },
          at(0.09, 1.04, 0.32),
        )
        .add(
          box(0.2, 0.06, 0.04),
          { tint: "#ff5a6e", glow: 0.6 },
          at(0, 0.52, 0.34),
        )
        .add(
          box(0.06, 0.2, 0.04),
          { tint: "#ff5a6e", glow: 0.6 },
          at(0, 0.52, 0.34),
        );
      robot.add(new Mesh(clay.build(), metal));
      props.add(robot);
      ticks.push(() => {
        // Up on the roof, where one can see it
        const [s, c] = [Math.sin(van.heading), Math.cos(van.heading)];
        robot.position.set(van.x - s * 0.7, van.y + 2.08, van.z - c * 0.7);
        robot.rotation.set(
          -Math.max(0, van.car.brake.value) * 0.08,
          van.heading,
          van.lean * 3,
        );
      });
      await until<void>((done) => () => {
        pointAt(van, 2.4);
        if (me.ride === van) done();
        else if (me.ride) world.leave();
      });
      let calm = 1;
      let lost = () => {};
      tell({ meter: 1 });
      const hit = (power: number) => {
        calm = clamp(calm - power * 0.03);
        tell({ meter: calm });
        if (calm > 0.02) say(t("小心！它快暈車了。"), 1.8);
        else lost();
      };
      world.listeners.hit.add(hit);
      leave.signal.addEventListener("abort", () =>
        world.listeners.hit.delete(hit),
      );
      const { x, z } = centre("hospital");
      const drop = { x: x + 8, z: z + 39.2 };
      const dizzy = new Promise<never>((_, reject) => {
        lost = () => reject(new Error(t("機器人暈車了，我們慢一點再來一次。")));
      });
      await Promise.race([
        (async () => {
          point(drop);
          await until<void>((done) => () => {
            if (isAt(drop, 7) && Math.abs(van.ahead) < 6) done();
          });
        })(),
        dizzy,
      ]);
      world.listeners.hit.delete(hit);
    },

    async exam() {
      const { x, z } = centre("exam");
      world.moveTo(x, z - 4, Math.PI);
      me.held = true;
      // On a phone held upright he stands beside what there is to do, not behind
      const aside = document.dir === "rtl" ? -1 : 1;
      view.shot =
        world.camera.aspect < 0.8
          ? {
              from: new Vector3(x + aside, 2, z - 8.6),
              to: new Vector3(x + aside * 0.8, 0.2, z - 4),
            }
          : {
              from: new Vector3(x + 1.3, 1.9, z - 7.9),
              to: new Vector3(x - 0.1, 0.72, z - 4),
            };
      world.lion.root.rotation.y = Math.PI;
      let right = 0;
      for (const [k, question] of questions.entries()) {
        tell({ count: [k, questions.length] });
        me.act = "talk";
        const answer = await new Promise<boolean>((resolve, reject) => {
          leave.signal.addEventListener("abort", () => reject(new Left()), {
            once: true,
          });
          reply = resolve;
          tell({
            quiz: {
              text: question.text,
              answered: null,
              right: question.right,
            },
          });
        });
        const good = answer === question.right;
        if (good) right++;
        me.act = good ? "dance" : null;
        sound.play(good ? "good" : "bad");
        tell({
          quiz: {
            text: question.text,
            answered: answer,
            right: question.right,
          },
        });
        say(question.why, Infinity);
        await pressed(k < questions.length - 1 ? t("下一題") : t("交卷"));
        tell({ line: "" });
      }
      tell({ quiz: null, count: null });
      if (right < 3) throw new Error(t("答對 {0} 題，再考一次吧！", right));
    },

    async plaza() {
      const { x, z } = centre("plaza");
      const kinds = ["bear", "cat", "rabbit", "bear", "cat"] as const;
      const people = kinds.map((kind, k) => {
        const a = (k / 5) * TAU + 0.5;
        const one = person(
          kind,
          x + Math.sin(a) * 15,
          z + Math.cos(a) * 15,
          0,
          "walk",
        );
        let turn = a;
        one.tick = (dt) => {
          if (one.act !== "walk") return;
          turn += dt * (k % 2 ? 0.075 : -0.075);
          const r = 14.5 + 5 * Math.sin(turn * 3 + k);
          const to = { x: x + Math.sin(turn) * r, z: z + Math.cos(turn) * r };
          one.heading = facing(one, to);
          one.speed = Math.min(
            1.6,
            Math.hypot(to.x - one.x, to.z - one.z) / Math.max(dt, 0.001),
          );
          one.x = to.x;
          one.z = to.z;
        };
        return one;
      });
      const late = limit(75);
      tell({ count: [0, 5] });
      const round = until<void>((done) => () => {
        const left = people.filter((one) => one.act === "walk");
        const who = world.at();
        const far = (one: Spot) => Math.hypot(one.x - who.x, one.z - who.z);
        const next = left.reduce<Person | null>(
          (best, one) => (!best || far(one) < far(best) ? one : best),
          null,
        );
        if (!next) return done();
        if (far(next) < 2.3) {
          next.act = "wave";
          next.speed = 0;
          next.heading = facing(next, who);
          me.act = null;
          sound.play("pick");
          tell({ count: [6 - left.length, 5] });
          toast(cheer(), 1.2);
        } else {
          world.setTarget(next);
          glow.visible = true;
          glow.position.set(next.x, KERB, next.z);
        }
      });
      await Promise.race([round, late]);
    },

    async wheel() {
      const { x, z } = centre("wheel");
      await reach({ x: x + 21, z: z - 6 }, 3);
      point(null);
      world.moveTo(x + 21, z - 6, -Math.PI / 2);
      me.held = true;
      view.photo = true;
      view.yaw = -Math.PI / 2;
      view.pitch = -0.32;
      const photos: string[] = [];
      tell({ photo: true, count: [0, 3] });
      while (photos.length < 3) {
        await pressed(t("拍照"));
        sound.play("shutter");
        const photo = world.photo();
        await wait(0.35);
        photos.push(await photo);
        tell({ photos: [...photos], count: [photos.length, 3] });
      }
      view.photo = false;
      me.held = false;
      tell({ photo: false });
      kept3 = photos;
      await wait(0.4);
    },

    async expo() {
      const { x, z } = centre("expo");
      const kinds = ["cat", "bear", "rabbit", "cat", "bear"] as const;
      const spots = [
        [-27, 20],
        [-16, 27],
        [27, 27],
        [15, 22],
        [-4, 26],
      ];
      const guests = spots.map(([dx, dz], k) =>
        person(kinds[k], x + dx, z + dz, k * 1.7, "talk"),
      );
      const line: Person[] = [];
      const trail: Spot[] = [];
      tell({ count: [0, 5] });
      ticks.push((dt) => {
        const who = world.at();
        const last = trail[0];
        if (!last || Math.hypot(last.x - who.x, last.z - who.z) > 0.3)
          trail.unshift({ x: who.x, z: who.z });
        trail.length = Math.min(trail.length, 90);
        line.forEach((one, k) => {
          const to = trail[Math.min(trail.length - 1, (k + 1) * 5)];
          const far = Math.hypot(to.x - one.x, to.z - one.z);
          const go = Math.min(far, dt * 7.5);
          one.act = "walk";
          one.speed = far > 0.15 ? Math.min(6.6, go / Math.max(dt, 0.001)) : 0;
          if (far > 0.05) {
            one.heading = facing(one, to);
            one.x += ((to.x - one.x) / far) * go;
            one.z += ((to.z - one.z) / far) * go;
          }
        });
      });
      while (line.length < 5) {
        const who = world.at();
        const next = guests
          .filter((one) => !line.includes(one))
          .reduce((best, one) =>
            Math.hypot(one.x - who.x, one.z - who.z) <
            Math.hypot(best.x - who.x, best.z - who.z)
              ? one
              : best,
          );
        await reach(next, 2.3);
        line.push(next);
        sound.play("good");
        tell({ count: [line.length, 5] });
      }
      tell({ goal: t("帶大家到發光的報到台") });
      await reach({ x, z: z + 19.6 }, 2.4);
      for (const one of line) {
        sound.play("ring");
        one.act = "wave";
        await wait(0.3);
      }
      line.length = 0;
      await wait(0.6);
    },

    async tools() {
      const { x, z } = centre("tools");
      const names = [
        [t("貓導演的片場"), t("影片與動畫")],
        [t("海狸工程師的工坊"), t("程式與 AI")],
        [t("鸚鵡老師的教室"), t("簡報與表達")],
        [t("浣熊嚮導的小屋"), t("地圖與資料")],
      ];
      const kinds = ["cat", "bear", "rabbit", "bear"] as const;
      const clerks = names.map((_, k) => {
        const side = k % 2 ? 1 : -1;
        return person(
          kinds[k],
          x + side * 4.6,
          z + (k < 2 ? -13 : 13),
          (-side * Math.PI) / 2,
          "talk",
        );
      });
      const left = new Set(clerks.keys());
      let n = 0;
      tell({ count: [0, 4] });
      while (left.size) {
        const who = world.at();
        const k = [...left].reduce((best, i) =>
          Math.hypot(clerks[i].x - who.x, clerks[i].z - who.z) <
          Math.hypot(clerks[best].x - who.x, clerks[best].z - who.z)
            ? i
            : best,
        );
        await reach(clerks[k], 2.4);
        left.delete(k);
        clerks[k].act = "wave";
        sound.play("ring");
        tell({ count: [++n, 4] });
        toast(`${names[k][0]} · ${names[k][1]}`);
      }
      await pause(1.2);
    },

    async stage() {
      const { x, z } = centre("stage");
      world.moveTo(x, z + 13.5, Math.PI, KERB + 1.5);
      me.held = true;
      // On a phone held upright he stands above the notes, not behind them
      const upright = world.camera.aspect < 0.8;
      view.shot = {
        from: new Vector3(x + 1.2, 2.7, z + 7.4),
        to: new Vector3(x - 0.1, upright ? 0.85 : 2.9, z + 15),
      };
      view.lights = new Vector3(x, 6.6, z + 10.4);
      const kinds = ["bear", "cat", "rabbit"] as const;
      for (let k = 0; k < 9; k++)
        person(
          kinds[k % 3],
          x - 4.7 + k * 1.2,
          z + 9.5 - (k % 2) * 0.3,
          0,
          "dance",
        );
      sound.tune(-1);
      // What he says stays until it is read, and the notes want its place
      if (patient) {
        await pause(0);
        tell({ line: "" });
      }
      // An amber little tune over four chords; the lane is how high it is
      const bpm = 104;
      const unit = 60 / bpm / 2;
      const tune = "0.2.1.2.0.12..1.0.2.1.0.2.1.2.0.12..10210.2.0.";
      const scale = [
        [69, 72, 76],
        [65, 69, 72],
        [67, 72, 76],
        [67, 71, 74],
      ];
      const list: Beat[] = [...tune].flatMap((lane, k) =>
        lane === "."
          ? []
          : [
              {
                at: 3 + k * unit * 1.25,
                lane: Number(lane),
                pitch:
                  scale[Math.floor(k / 8) % 4][Number(lane)] +
                  (k > 23 ? 12 : 0),
              },
            ],
      );
      // Time to read what to do, and to find the keys
      const beats = { list, now: -2.5 };
      tell({ beats });
      me.act = "dance";
      const end = list[list.length - 1].at + 1;
      let drum = 0;
      await until<void>((done) => (dt) => {
        beats.now += dt;
        // For whoever takes his time, the song waits for every note
        const next = patient && list.find((beat) => !beat.hit);
        if (next) beats.now = Math.min(beats.now, next.at);
        if (beats.now > 3 + drum * unit * 2.5 && beats.now < end) {
          sound.drum(0.55);
          drum++;
        }
        for (const beat of list)
          if (!beat.hit && beats.now > beat.at + 0.28) beat.hit = "miss";
        if (beats.now > end) done();
      });
      const good = list.filter((beat) => beat.hit === "good").length;
      tell({ beats: null });
      if (good < list.length * 0.5)
        throw new Late(t("接到 {0} 個音符，再唱一次！", good));
      say(t("謝謝大家！這首還沒有名字，你覺得叫什麼好？"));
      await pause(1.6);
    },

    async mile() {
      const { roadster } = world;
      if (me.ride) world.leave();
      Object.assign(roadster, {
        x: 206,
        z: MILE + 2.8,
        y: 0,
        heading: Math.PI / 2,
        ahead: 0,
        side: 0,
      });
      world.moveTo(204, MILE - 1, Math.PI / 2);
      world.enter(roadster);
      sound.tune(2);
      const from = 262;
      const step = (MILE_END - 60 - from) / mileStops.length;
      const songs = mileStops.reduce((sum, stop) => sum + stop.songs, 0);
      const notes: { x: number; z: number; mesh: Mesh }[] = [];
      mileStops.forEach((stop, k) => {
        const x = from + k * step;
        for (let n = 0; n < Math.max(1, stop.songs); n++) {
          const spot = {
            x: x + 8 + n * 9,
            z: MILE + (n % 2 ? -1 : 1) * (2.4 - (k % 3) * 0.7),
            y: stop.songs ? 1.7 : 1.3,
          };
          const mesh = place(stop.songs ? "note" : "rest", spot);
          if (stop.songs) notes.push({ ...spot, mesh });
        }
      });
      let got = 0;
      let said = -1;
      let time = 0;
      tell({ count: [0, songs] });
      ticks.push((dt) => {
        time += dt;
        const who = world.at();
        for (const note of notes) {
          note.mesh.rotation.y =
            -Math.PI / 2 + Math.sin(time * 1.4 + note.x) * 0.5;
          if (
            note.mesh.visible &&
            Math.abs(who.x - note.x) < 3.4 &&
            Math.abs(who.z - note.z) < 5
          ) {
            note.mesh.visible = false;
            sound.note([72, 74, 76, 79, 81][got % 5]);
            tell({ count: [++got, songs] });
          }
        }
        const k = Math.floor((who.x - from + 14) / step);
        if (k > said && k < mileStops.length) {
          said = k;
          const { who: name, songs: n } = mileStops[k];
          say(
            `${name.replace("\u200b", "")} — ${n ? t("已完成 {0} 首", n) : t("還沒寫，先留一個休止符")}`,
            3.4,
          );
        }
      });
      await reach({ x: MILE_END - 14, z: MILE }, 10);
      me.held = true;
      view.shot = {
        from: new Vector3(MILE_END - 34, 5, MILE - 5),
        to: new Vector3(MILE_END + 10, 9, MILE + 1),
      };
      say(t("願這些歌成為經典，一代一代，持續詠唱。"), 4);
      await pause(4);
    },
  };
  let reply: ((answer: boolean) => void) | null = null;
  let kept3: string[] = [];

  // --- From one to the next ----------------------------------------------------------------------
  const nextOne = () =>
    missions.find(({ id }) => !hud.done.includes(id)) ?? null;
  const open = missions.map((mission) => ({ mission, ...starts[mission.id] }));
  let offered: Mission | null = null;

  // Every few minutes of looking around there is a thunderstorm, and one soon
  // after two of the missions
  let fair = 0; // for how long the sun has been out
  let due = 200;
  const stormy = new Set([4, 10]);
  const weather = (dt: number) => {
    const { rain, bow } = world.weather;
    if (rain > 0 || hud.mission || hud.card || hud.failed) return;
    // He says where to look for it
    if (bow > 0.3 && !told) say(t("雨停了！彩虹在太陽的另一邊。"), 6);
    told = bow > 0.3;
    if ((fair += dt) < due) return;
    [fair, due] = [0, 220 + Math.random() * 90];
    world.pour(55);
    say(t("下雨了！先找個騎樓躲一下。"), 5);
  };
  let told = false;

  // Out in the city, with nothing to do but look around
  const roam = () => {
    clean();
    tell({ mission: null, card: null });
    offered = null;
    if (stormy.delete(hud.done.length)) due = fair + 6;
    const next = nextOne();
    if (next) {
      const { x, z } = starts[next.id];
      point({ x, z });
      tell({ goal: next.title });
    }
  };

  const finish = (mission: Mission, photos: string[]) => {
    const done = hud.done.includes(mission.id)
      ? hud.done
      : [...hud.done, mission.id];
    clean();
    me.held = true;
    me.act = me.ride ? null : "dance";
    sound.play("win");
    tell({ done, card: { mission, photos }, mission: mission.id });
    save(hud);
  };

  const aim = ({ goal, calm }: Mission) => (patient && calm) || goal;

  // "cut" goes there at once, "here" is where he stands already, and "first"
  // is what the loading screen gives way to
  const start = async (
    id: MissionId,
    how: "cut" | "here" | "first" = "cut",
  ) => {
    clean();
    const mission = missions.find((item) => item.id === id)!;
    const spot = starts[id];
    kept3 = [];
    tell({ card: null, mission: id, goal: aim(mission) });
    world.setHour(mission.hour, how !== "here");
    const { signal } = leave;
    try {
      const go = () => {
        world.moveTo(spot.x, spot.z, spot.heading);
        world.pour(0, true);
      };
      world.pour(0);
      if (how === "cut") await dark(go);
      else if (how === "first") go();
      say(mission.hello);
      if (id === "studio" || id === "stage" || id === "exam") await wait(0.5);
      await play[id]();
      if (signal.aborted) return;
      clockOver?.();
      finish(mission, kept3);
    } catch (error) {
      if (error instanceof Left || signal.aborted) return;
      if (!(error instanceof Error)) throw error;
      const { message: failed } = error;
      clean();
      me.held = true;
      sound.play("bad");
      tell({ failed, rushed: error instanceof Late, mission: id });
    }
  };

  // --- Stars --------------------------------------------------------------------------------------------
  const shine = new Group();
  world.add(shine);
  const hung = stars.map(([x, y, z], k) => {
    const mesh = thing("star");
    mesh.position.set(x, y, z);
    mesh.visible = !hud.stars.includes(k);
    shine.add(mesh);
    const light = new Mesh(
      new SphereGeometry(0.75, 12, 9),
      haze("#ffb020", 0.2),
    );
    mesh.add(light);
    return mesh;
  });

  // --- What else there is to find -------------------------------------------------------------------------
  // The places have put it there (src/city/eggs.ts and theirs). Coming close is
  // enough for most of it; for the rest the big button says what one may do
  const about = new Map(eggs.map((egg) => [egg.id, egg]));
  let beside: Egg | null = null; // waits for the button
  let within = new Set<Egg>();
  let rest = 0; // before the button does it once more
  const find = ({ id }: Egg) => {
    const egg = about.get(id)!;
    const news = !hud.eggs.includes(id);
    if (news) {
      tell({ eggs: [...hud.eggs, id] });
      save(hud);
      const { length } = hud.eggs;
      sound.play(length === eggs.length ? "win" : "ring");
      toast(t("找到彩蛋 {0}/{1}：{2}", length, eggs.length, egg.title), 4);
    }
    if (hud.mission || !(news || egg.ask)) return;
    say(egg.text);
    if (news && hud.eggs.length === eggs.length) {
      say(t("彩蛋全部找到了！你比我還熟這座城市。"), 9);
      world.town.eggs.find(({ id }) => id === "fireworks")?.play?.();
    }
  };
  const seek = (who: { x: number; z: number }) => {
    beside = null;
    if (me.held || hud.card || hud.failed) return;
    const now = new Set<Egg>();
    for (const egg of world.town.eggs) {
      if (Math.hypot(egg.x - who.x, egg.z - who.z) > egg.reach) continue;
      if (egg.when && !egg.when()) continue;
      if (about.get(egg.id)!.ask) {
        if (!me.ride && me.mode === "foot") beside ??= egg;
        continue;
      }
      now.add(egg);
      if (within.has(egg)) continue;
      find(egg);
      egg.play?.();
    }
    within = now;
  };

  let turn = 0;
  const tick = (dt: number) => {
    turn += dt;
    rest -= dt;
    for (const each of [...ticks]) each(dt);
    if (!patient) {
      if (toastFor > 0 && (toastFor -= dt) <= 0) tell({ toast: "" });
      if (lineFor > 0 && (lineFor -= dt) <= 0) tell({ line: "" });
    }
    weather(dt);
    const who = world.at();
    // It has shown the way once he is there
    const { x, z } = glow.position;
    beam.uniforms.uStrength.value =
      0.75 * clamp((Math.hypot(who.x - x, who.z - z) - 1.2) / 2.4);
    hung.forEach((mesh, k) => {
      if (!mesh.visible) return;
      mesh.rotation.y = turn * 1.8;
      if (
        Math.hypot(who.x - mesh.position.x, who.z - mesh.position.z) > 2.2 ||
        Math.abs(who.y + 1 - mesh.position.y) > 2.8
      )
        return;
      mesh.visible = false;
      sound.play("ring");
      tell({ stars: [...hud.stars, k] });
      toast(t("找到隱藏星星 {0} / {1}", hud.stars.length, stars.length), 3);
      save(hud);
    });
    seek(who);
    // Beside the start of a mission, the button starts it
    if (!hud.mission) {
      const here =
        open.find((spot) => Math.hypot(spot.x - who.x, spot.z - who.z) < 4.5)
          ?.mission ?? null;
      if (here !== offered) {
        offered = here;
        if (here) sound.play("tick");
      }
    }
    const ride = world.nearestRide();
    const label = press
      ? hud.button
      : !hud.mission && offered
        ? t("開始：{0}", offered.title)
        : me.held || hud.card || hud.failed
          ? ""
          : me.ride
            ? Math.abs(me.ride.ahead) < 4 && hud.mission !== "mile"
              ? t("下車")
              : ""
            : beside
              ? rest > 0
                ? ""
                : about.get(beside.id)!.ask!
              : ride
                ? t("上車")
                : "";
    if (label !== hud.button) tell({ button: label });
  };
  world.listeners.tick.add(tick);
  clean();

  return {
    get hud() {
      return hud;
    },
    tell, // scripts/city/hud.mjs puts anything on the screen with it
    listen(run: () => void) {
      later.add(run);
      return () => void later.delete(run);
    },
    open,
    column: glow,
    next: nextOne,
    start,
    roam,
    // The big button
    act() {
      if (press) press();
      else if (!hud.mission && offered) void start(offered.id, "here");
      else if (me.held || hud.card || hud.failed) return;
      else if (me.ride) {
        if (Math.abs(me.ride.ahead) < 4 && hud.mission !== "mile")
          world.leave();
      } else if (beside) {
        if (rest > 0) return;
        rest = 1.6;
        find(beside);
        beside.play?.();
      } else {
        const ride = world.nearestRide();
        if (ride) world.enter(ride);
      }
    },
    // From now on nothing runs out, or as usual
    take(time: boolean) {
      patient = time;
      if (time) clockOver?.();
      const mission = missions.find(({ id }) => id === hud.mission);
      if (mission?.calm && hud.goal) tell({ goal: aim(mission) });
    },
    answer(yes: boolean) {
      const to = reply;
      reply = null;
      to?.(yes);
    },
    hit(lane: number) {
      const { beats } = hud;
      if (!beats) return false;
      const beat = beats.list.find(
        (item) =>
          !item.hit &&
          item.lane === lane &&
          Math.abs(item.at - beats.now) < 0.24,
      );
      if (!beat) {
        sound.play("tick", 0.4);
        return false;
      }
      beat.hit = "good";
      sound.note(beat.pitch);
      return true;
    },
    // Straight to the story, for whoever would rather read than play
    skip() {
      const mission = missions.find(({ id }) => id === hud.mission);
      if (mission && !hud.card) finish(mission, []);
    },
    dispose() {
      leave.abort();
      world.listeners.tick.delete(tick);
    },
  };
}
