import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Shape,
  ExtrudeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { nature } from "./islandLand";
import { ball, disc, lathe, pill, put, rounded } from "./islandModels";
import type { Kit } from "./islandModels";

// The things people leave about on 「LAI 群島」 once they feel at home there:
// fences along the cliffs, benches, a campfire, a tent, a picnic, a vegetable
// patch, a parasol and a sand castle on the beach, a rowing boat. Each is
// built like the landmarks (islandModels.ts), faces +z and stands on y = 0;
// islandWorld.ts merges them into their island, so they cost next to nothing
// to draw. None of them links to anything: they are there to be looked at.

const mix = (a: Color, b: Color, t: number) => a.clone().lerp(b, t);
const chip = (w: number, h: number, d: number, r = 0.01) => rounded(w, h, d, r);

export type Prop =
  | "fence"
  | "bench"
  | "campfire"
  | "tent"
  | "picnic"
  | "patch"
  | "logs"
  | "signpost"
  | "parasol"
  | "castle"
  | "surf"
  | "boat"
  | "crates";

// Where each stands, in the logo's coordinates, which way it faces and how
// much room it needs (0: nothing has to make way for it, and the lion may
// walk through). `y` is what it stands on.
export type Furnished = {
  prop: Prop;
  at: readonly [number, number];
  turn: number;
  room: number;
  on: "lawn" | "beach" | "sea";
  island: "l" | "a" | "i" | "you";
  length?: number;
};

const quarter = Math.PI / 2;
export const furniture: readonly Furnished[] = [
  // L
  {
    prop: "fence",
    at: [25.4, 82],
    turn: quarter,
    room: 1.2,
    on: "lawn",
    island: "l",
    length: 2.3,
  },
  {
    prop: "fence",
    at: [25.4, 130],
    turn: quarter,
    room: 1.2,
    on: "lawn",
    island: "l",
    length: 2,
  },
  {
    prop: "bench",
    at: [30.5, 80],
    turn: quarter,
    room: 3.4,
    on: "lawn",
    island: "l",
  },
  {
    prop: "logs",
    at: [29, 131],
    turn: 0.4,
    room: 3.4,
    on: "lawn",
    island: "l",
  },
  {
    prop: "campfire",
    at: [47.5, 158.5],
    turn: 0,
    room: 4.6,
    on: "lawn",
    island: "l",
  },
  {
    prop: "castle",
    at: [49.6, 141.6],
    turn: -0.5,
    room: 0,
    on: "beach",
    island: "l",
  },
  {
    prop: "boat",
    at: [57, 131],
    turn: 0.7,
    room: 0,
    on: "sea",
    island: "l",
  },
  // A
  {
    prop: "picnic",
    at: [119, 125.5],
    turn: 0.2,
    room: 5,
    on: "lawn",
    island: "a",
  },
  {
    prop: "patch",
    at: [87.6, 161.4],
    turn: 0.36,
    room: 4.6,
    on: "lawn",
    island: "a",
  },
  {
    prop: "bench",
    at: [146, 141],
    turn: -0.9,
    room: 3.2,
    on: "lawn",
    island: "a",
  },
  {
    prop: "signpost",
    at: [126, 117.5],
    turn: 0.3,
    room: 1.6,
    on: "lawn",
    island: "a",
  },
  {
    prop: "parasol",
    at: [118, 142.8],
    turn: 0.1,
    room: 0,
    on: "beach",
    island: "a",
  },
  // I
  {
    prop: "tent",
    at: [185.6, 78],
    turn: 0.55,
    room: 4.8,
    on: "lawn",
    island: "i",
  },
  {
    prop: "crates",
    at: [184.4, 113.4],
    turn: 0.3,
    room: 2.6,
    on: "lawn",
    island: "i",
  },
  {
    prop: "logs",
    at: [184.4, 161],
    turn: 1,
    room: 3.4,
    on: "lawn",
    island: "i",
  },
  {
    prop: "fence",
    at: [197, 118],
    turn: quarter,
    room: 1.2,
    on: "lawn",
    island: "i",
    length: 1.7,
  },
  {
    prop: "surf",
    at: [193.4, 169.4],
    turn: -0.2,
    room: 0,
    on: "beach",
    island: "i",
  },
];

// Cloth in stripes: a half-cone or a plane cut in gores.
const stripes = (k: number, a: Color, b: Color) => (k % 2 ? a : b);

const builders: Record<Prop, (kit: Kit, group: Group, length: number) => void> =
  {
    fence(kit, group, length) {
      const wood = kit.paint(mix(nature.trunk, nature.sand, 0.5));
      const count = Math.round(length / 0.27);
      const step = length / count;
      for (let k = 0; k <= count; k++) {
        const x = -length / 2 + k * step;
        const tall = 0.24 + (k % 2) * 0.012;
        const post = put(
          group,
          kit.solid(new CylinderGeometry(0.026, 0.031, tall, 10), wood),
          x,
          tall / 2,
          0,
        );
        post.rotation.z = Math.sin(k * 2.7) * 0.05;
        put(
          group,
          kit.solid(ball(0.027, 10, 6), kit.paint(nature.sand)),
          x,
          tall,
          0,
        ).scale.y = 0.5;
        if (k === count) continue;
        for (const y of [0.09, 0.175]) {
          const rail = pill(0.015, step * 0.95);
          rail.rotateZ(Math.PI / 2 + Math.sin(k * 3.1 + y * 40) * 0.05);
          put(group, kit.solid(rail, wood), x + step / 2, y, 0.022);
        }
      }
    },
    bench(kit, group) {
      const { c } = kit;
      const wood = kit.paint(c.wood);
      const iron = kit.paint(mix(c.ink, c.blue, 0.25));
      for (const [y, z, turn] of [
        [0.165, 0.06, 0],
        [0.165, 0, 0],
        [0.165, -0.06, 0],
        [0.235, -0.105, 1.35],
        [0.3, -0.12, 1.35],
      ] as const)
        put(
          group,
          kit.solid(chip(0.5, 0.022, 0.052), wood),
          0,
          y,
          z,
        ).rotation.x = turn;
      for (const side of [-1, 1]) {
        for (const z of [-0.075, 0.07])
          put(
            group,
            kit.solid(disc(0.013, 0.16, 8), iron),
            side * 0.21,
            0.08,
            z,
          );
        put(
          group,
          kit.solid(disc(0.012, 0.2, 8), iron),
          side * 0.21,
          0.24,
          -0.125,
        ).rotation.x = -0.2;
        const arm = new TorusGeometry(0.05, 0.011, 6, 12, Math.PI);
        arm.rotateY(Math.PI / 2);
        put(group, kit.solid(arm, iron), side * 0.24, 0.2, 0.01);
      }
    },
    campfire(kit, group) {
      const { c } = kit;
      put(
        group,
        kit.solid(disc(0.15, 0.016, 24), kit.paint(mix(c.ink, c.wood, 0.3))),
        0,
        0.008,
        0,
      );
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const stone = put(
          group,
          kit.solid(
            ball(0.046, 10, 8),
            kit.paint(k % 3 ? nature.stone : nature.stoneDark),
          ),
          Math.cos(a) * 0.165,
          0.02,
          Math.sin(a) * 0.165,
        );
        stone.scale.set(1.1, 0.8, 0.9);
        stone.rotation.y = -a;
      }
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const log = put(
          group,
          kit.solid(pill(0.02, 0.15), kit.paint(nature.trunk)),
          Math.cos(a) * 0.045,
          0.07,
          Math.sin(a) * 0.045,
        );
        log.rotation.set(Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75);
      }
      // The flames are lamps, so they glow by night; the halo flickers with
      // the others.
      for (const [r, h, x, color] of [
        [0.062, 0.19, 0, c.coral],
        [0.044, 0.14, 0.012, c.amber],
        [0.025, 0.09, 0.02, c.yellowLight],
      ] as const)
        put(
          group,
          kit.solid(
            lathe(
              [
                [0, 0],
                [r * 0.8, h * 0.12],
                [r, h * 0.3],
                [r * 0.62, h * 0.62],
                [r * 0.18, h * 0.9],
                [0, h],
              ],
              12,
            ),
            kit.lamp(color, color),
          ),
          x,
          0.05,
          x * 2,
        );
      put(group, kit.halo(c.amber, 0.62, 0.14, 0.95), 0, 0.24, 0);
      // Stools sawn from a trunk, and marshmallows
      for (const [a, r] of [
        [0.5, 0.36],
        [2.5, 0.35],
        [4.4, 0.36],
      ] as const)
        stump(kit, group, Math.cos(a) * r, Math.sin(a) * r, 1);
      const stick = put(
        group,
        kit.solid(disc(0.006, 0.34, 6), kit.paint(nature.trunk)),
        0.2,
        0.15,
        0.12,
      );
      stick.rotation.set(-0.5, 0, 0.95);
      put(
        group,
        kit.solid(pill(0.019, 0.014), kit.paint(c.white)),
        0.075,
        0.235,
        0.045,
      );
    },
    tent(kit, group) {
      const { c } = kit;
      // A bell tent: gores in two colours, an open door and a pennant
      const gores = 12;
      for (let k = 0; k < gores; k++) {
        const turn = (k / gores) * Math.PI * 2;
        const door = k === 0;
        if (door) continue;
        for (const [top, bottom, y, h] of [
          [0.018, 0.36, 0.3, 0.34],
          [0.36, 0.385, 0.075, 0.11],
        ] as const) {
          const gore = new CylinderGeometry(
            top,
            bottom,
            h,
            3,
            3,
            true,
            turn - Math.PI / gores,
            (Math.PI * 2) / gores,
          );
          // The cloth sags between the pole and the pegs
          const at = gore.getAttribute("position");
          for (let n = 0; n < at.count; n++) {
            const u = at.getY(n) / h + 0.5;
            const sag = 1 - Math.sin(u * Math.PI) * (h > 0.2 ? 0.13 : 0);
            at.setXYZ(n, at.getX(n) * sag, at.getY(n), at.getZ(n) * sag);
          }
          gore.computeVertexNormals();
          put(
            group,
            kit.solid(gore, kit.paint(stripes(k, c.coral, c.cream))),
            0,
            y,
            0,
          );
        }
      }
      // Scallops round the eaves
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.2) continue;
        put(
          group,
          kit.solid(ball(0.036, 8, 6), kit.paint(stripes(k, c.white, c.amber))),
          Math.sin(a) * 0.364,
          0.128,
          Math.cos(a) * 0.364,
        ).scale.set(1, 0.7, 1);
      }
      // Inside: dark, with a cushion and a lantern in the doorway
      put(
        group,
        kit.solid(
          new CylinderGeometry(0.02, 0.31, 0.36, 16),
          kit.paint(mix(c.woodDark, c.ink, 0.4)),
        ),
        0,
        0.19,
        -0.015,
      );
      put(
        group,
        kit.solid(rounded(0.26, 0.02, 0.24, 0.01), kit.paint(c.sky)),
        0,
        0.012,
        0.4,
      );
      put(
        group,
        kit.solid(rounded(0.13, 0.06, 0.1, 0.028), kit.paint(c.yellow)),
        -0.05,
        0.045,
        0.37,
      ).rotation.y = 0.3;
      const lantern = put(group, new Group(), 0.2, 0, 0.42);
      const brass = kit.paint(c.woodDark);
      put(lantern, kit.solid(disc(0.034, 0.02, 12), brass), 0, 0.01, 0);
      put(
        lantern,
        kit.solid(pill(0.024, 0.03), kit.lamp(c.yellowLight, c.yellow)),
        0,
        0.052,
        0,
      );
      put(lantern, kit.solid(disc(0.03, 0.016, 12), brass), 0, 0.094, 0);
      put(lantern, kit.halo(c.yellow, 0.36, 0, 0.9), 0, 0.09, 0);
      put(group, kit.solid(disc(0.012, 0.17, 8), brass), 0, 0.53, 0);
      const pennant = new ConeGeometry(0.04, 0.13, 3).rotateZ(-Math.PI / 2);
      pennant.scale(1, 1, 0.16);
      put(group, kit.solid(pennant, kit.paint(c.blue)), 0.07, 0.58, 0);
      put(group, kit.solid(ball(0.018, 8, 6), kit.paint(c.amber)), 0, 0.62, 0);
      for (let k = 1; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        put(
          group,
          kit.solid(disc(0.009, 0.07, 6), kit.paint(nature.trunk)),
          Math.sin(a) * 0.46,
          0.025,
          Math.cos(a) * 0.46,
        ).rotation.set(Math.cos(a) * 0.4, 0, Math.sin(a) * -0.4);
      }
    },
    picnic(kit, group) {
      const { c } = kit;
      // A gingham blanket, one corner turned up
      const n = 7;
      const size = 0.72;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          put(
            group,
            kit.solid(
              rounded(size / n + 0.002, 0.014, size / n + 0.002, 0.003),
              kit.paint(
                i % 2 && j % 2
                  ? c.coral
                  : i % 2 || j % 2
                    ? mix(c.coral, c.white, 0.55)
                    : c.white,
              ),
            ),
            ((i + 0.5) / n - 0.5) * size,
            0.009,
            ((j + 0.5) / n - 0.5) * size,
          );
      const basket = put(group, new Group(), -0.17, 0.016, -0.14);
      basket.rotation.y = 0.5;
      const cane = kit.paint(c.wood);
      put(
        basket,
        kit.solid(
          lathe(
            [
              [0, 0],
              [0.08, 0],
              [0.1, 0.05],
              [0.106, 0.1],
              [0, 0.1],
            ],
            18,
          ),
          cane,
        ),
        0,
        0,
        0,
      );
      for (const y of [0.025, 0.06, 0.1]) {
        const weave = new TorusGeometry(0.088 + y * 0.18, 0.011, 6, 22);
        weave.rotateX(Math.PI / 2);
        put(basket, kit.solid(weave, kit.paint(c.woodDark)), 0, y, 0);
      }
      const handle = new TorusGeometry(0.098, 0.011, 6, 20, Math.PI);
      put(basket, kit.solid(handle, kit.paint(c.woodDark)), 0, 0.1, 0);
      put(
        basket,
        kit.solid(rounded(0.14, 0.03, 0.12, 0.014), kit.paint(c.white)),
        0.03,
        0.105,
        0.02,
      ).rotation.z = -0.25;
      // Sandwiches, a watermelon, a teapot and two cups
      const plate = lathe(
        [
          [0, 0],
          [0.05, 0],
          [0.072, 0.014],
          [0.068, 0.017],
          [0, 0.008],
        ],
        20,
      );
      for (const [x, z] of [
        [0.14, -0.12],
        [0.02, 0.17],
      ] as const)
        put(group, kit.solid(plate, kit.paint(c.white)), x, 0.016, z);
      for (let k = 0; k < 3; k++) {
        const bread = new CylinderGeometry(0.046, 0.046, 0.024, 3);
        bread.rotateX(Math.PI / 2);
        const slice = put(group, new Group(), 0.12 + k * 0.022, 0.05, -0.12);
        slice.rotation.y = Math.PI / 2 - 0.3;
        put(
          slice,
          kit.solid(bread, kit.paint(k % 2 ? c.leaf : c.cream)),
          0,
          0,
          0,
        );
      }
      for (const [dx, turn] of [
        [-0.02, 0.4],
        [0.035, -0.5],
      ] as const) {
        const melon = put(group, new Group(), 0.02 + dx, 0.028, 0.17);
        melon.rotation.y = turn;
        for (const [r, color] of [
          [0.05, c.leafDeep],
          [0.044, c.white],
          [0.039, c.coral],
        ] as const) {
          const half = new CylinderGeometry(
            r,
            r,
            0.02 + (0.05 - r) * 0.4,
            16,
            1,
            false,
            Math.PI / 2,
            Math.PI,
          );
          half.rotateX(-Math.PI / 2);
          put(melon, kit.solid(half, kit.paint(color)), 0, 0, 0);
        }
      }
      const pot = put(group, new Group(), 0.22, 0.016, 0.12);
      const china = kit.paint(c.sky);
      put(pot, kit.solid(ball(0.055, 16, 12), china), 0, 0.05, 0).scale.y =
        0.86;
      put(pot, kit.solid(ball(0.014, 8, 6), kit.paint(c.yellow)), 0, 0.105, 0);
      const spout = pill(0.012, 0.045);
      spout.rotateZ(-0.8);
      put(pot, kit.solid(spout, china), 0.066, 0.058, 0);
      const grip = new TorusGeometry(0.027, 0.008, 6, 14);
      put(pot, kit.solid(grip, china), -0.062, 0.055, 0);
      for (const [x, z] of [
        [0.24, -0.01],
        [0.13, 0.24],
      ] as const) {
        put(
          group,
          kit.solid(
            lathe(
              [
                [0, 0],
                [0.018, 0],
                [0.028, 0.034],
                [0.022, 0.034],
                [0, 0.02],
              ],
              14,
            ),
            kit.paint(c.white),
          ),
          x,
          0.018,
          z,
        );
      }
    },
    patch(kit, group) {
      const { c } = kit;
      // Three beds of earth behind a low edge: carrots, cabbages, pumpkins
      const earth = kit.paint(mix(c.woodDark, c.ink, 0.12));
      for (let row = 0; row < 3; row++) {
        const z = (row - 1) * 0.2;
        const ridge = pill(0.07, 0.52);
        ridge.rotateZ(Math.PI / 2);
        put(group, kit.solid(ridge, earth), 0, -0.012, z).scale.y = 0.62;
        for (let k = 0; k < 5; k++) {
          const x = -0.24 + k * 0.12;
          if (row === 0) {
            put(
              group,
              kit.solid(ball(0.026, 10, 8), kit.paint(nature.orange)),
              x,
              0.036,
              z,
            );
            for (let n = 0; n < 4; n++) {
              const leaf = put(
                group,
                kit.solid(pill(0.007, 0.055), kit.paint(nature.leaf)),
                x + Math.cos(n * 1.57) * 0.012,
                0.082,
                z + Math.sin(n * 1.57) * 0.012,
              );
              leaf.rotation.set(
                Math.sin(n * 1.57) * 0.45,
                0,
                Math.cos(n * 1.57) * -0.45,
              );
            }
          } else if (row === 1) {
            for (let n = 0; n < 6; n++) {
              const leaf = put(
                group,
                kit.solid(
                  ball(0.036, 10, 7),
                  kit.paint(n % 2 ? nature.leafLight : nature.leaf),
                ),
                x + Math.cos(n * 1.05) * 0.026,
                0.052,
                z + Math.sin(n * 1.05) * 0.026,
              );
              leaf.scale.set(1, 0.7, 1);
            }
            put(
              group,
              kit.solid(ball(0.034, 12, 9), kit.paint(nature.grassPale)),
              x,
              0.07,
              z,
            );
          } else if (k % 2 === 0) {
            for (let n = 0; n < 7; n++)
              put(
                group,
                kit.solid(
                  ball(0.034, 9, 8),
                  kit.paint(n % 2 ? nature.orange : mix(c.amber, c.coral, 0.3)),
                ),
                x + Math.cos(n * 0.9) * 0.028,
                0.056,
                z + Math.sin(n * 0.9) * 0.028,
              ).scale.y = 1.15;
            put(
              group,
              kit.solid(disc(0.009, 0.035, 6), kit.paint(nature.leafDeep)),
              x,
              0.108,
              z,
            ).rotation.z = 0.3;
          } else
            for (const dx of [-0.02, 0.025])
              put(
                group,
                kit.solid(ball(0.034, 9, 6), kit.paint(nature.leaf)),
                x + dx,
                0.042,
                z + dx,
              ).scale.set(1.2, 0.3, 1);
        }
      }
      // A watering can at the end of a row
      const can = put(group, new Group(), 0.42, 0, 0.12);
      can.rotation.y = 2.5;
      const tin = kit.paint(mix(c.sky, c.blue, 0.2));
      put(
        can,
        kit.solid(new CylinderGeometry(0.045, 0.055, 0.1, 18), tin),
        0,
        0.052,
        0,
      );
      const nose = new CylinderGeometry(0.01, 0.014, 0.12, 8);
      nose.rotateZ(-0.95);
      put(can, kit.solid(nose, tin), 0.085, 0.085, 0);
      const rose = new CylinderGeometry(0.026, 0.014, 0.02, 12);
      rose.rotateZ(-0.95);
      put(can, kit.solid(rose, tin), 0.137, 0.12, 0);
      const loop = new TorusGeometry(0.044, 0.009, 6, 16, Math.PI * 1.2);
      loop.rotateZ(0.9);
      put(can, kit.solid(loop, tin), -0.035, 0.105, 0);
    },
    logs(kit, group) {
      const { c } = kit;
      stump(kit, group, 0.1, 0.12, 1.25);
      // An axe-free woodpile: three logs with a mushroom growing on them
      for (const [y, z, turn] of [
        [0.055, -0.14, 0.02],
        [0.055, -0.03, -0.03],
        [0.145, -0.085, 0.05],
      ] as const) {
        const log = put(group, new Group(), -0.06, y, z);
        log.rotation.y = turn;
        const bark = new CylinderGeometry(0.054, 0.054, 0.34, 14);
        bark.rotateZ(Math.PI / 2);
        put(log, kit.solid(bark, kit.paint(nature.trunk)), 0, 0, 0);
        for (const [r, x, color] of [
          [0.047, 0.171, nature.sand],
          [0.03, 0.173, nature.cliffLight],
          [0.017, 0.175, nature.sand],
        ] as const) {
          const cut = new CylinderGeometry(r, r, x * 2, 14);
          cut.rotateZ(Math.PI / 2);
          put(log, kit.solid(cut, kit.paint(color)), 0, 0, 0);
        }
      }
      for (const [x, y, z, size] of [
        [-0.13, 0.19, -0.08, 1],
        [-0.075, 0.19, -0.1, 0.7],
        [0.2, 0, -0.02, 1.1],
      ] as const) {
        const cap = put(group, new Group(), x, y, z);
        cap.scale.setScalar(size);
        put(cap, kit.solid(pill(0.013, 0.03), kit.paint(c.cream)), 0, 0.024, 0);
        const hat = new SphereGeometry(
          0.042,
          14,
          7,
          0,
          Math.PI * 2,
          0,
          Math.PI / 2,
        );
        put(cap, kit.solid(hat, kit.paint(c.coral)), 0, 0.042, 0);
        for (let k = 0; k < 5; k++)
          put(
            cap,
            kit.solid(ball(0.008, 6, 5), kit.paint(c.white)),
            Math.cos(k * 1.3) * 0.028,
            0.07,
            Math.sin(k * 1.3) * 0.028,
          );
      }
    },
    signpost(kit, group) {
      const { c } = kit;
      put(
        group,
        kit.solid(
          new CylinderGeometry(0.02, 0.027, 0.56, 10),
          kit.paint(nature.trunk),
        ),
        0,
        0.28,
        0,
      );
      put(group, kit.solid(ball(0.028, 10, 8), kit.paint(c.amber)), 0, 0.57, 0);
      // Arrows to the other islands
      const arrow = new Shape(
        [
          [-0.13, -0.036],
          [0.08, -0.036],
          [0.135, 0],
          [0.08, 0.036],
          [-0.13, 0.036],
        ].map(([x, y]) => new Vector2(x, y)),
      );
      const board = new ExtrudeGeometry(arrow, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.005,
        bevelSegments: 2,
      });
      for (const [y, turn, color] of [
        [0.48, 0, c.sky],
        [0.39, Math.PI - 0.25, c.yellow],
        [0.3, -0.5, c.white],
      ] as const) {
        const pointer = put(group, new Group(), 0, y, 0);
        pointer.rotation.y = turn;
        put(
          pointer,
          kit.solid(board, kit.paint(color)),
          0.03,
          0,
          Math.abs(turn) > 2 ? -0.04 : 0.02,
        );
      }
      for (let k = 0; k < 5; k++)
        put(
          group,
          kit.solid(ball(0.03, 9, 7), kit.paint(k % 2 ? c.leaf : c.leafLight)),
          Math.cos(k * 1.3) * 0.05,
          0.015,
          Math.sin(k * 1.3) * 0.05,
        );
    },
    parasol(kit, group) {
      const { c } = kit;
      const top = put(group, new Group(), 0, 0.52, 0);
      top.rotation.z = 0.2;
      const gores = 10;
      for (let k = 0; k < gores; k++)
        put(
          top,
          kit.solid(
            new SphereGeometry(
              0.42,
              3,
              6,
              (k / gores) * Math.PI * 2,
              (Math.PI * 2) / gores,
              0,
              Math.PI * 0.36,
            ),
            kit.paint(stripes(k, c.coral, c.white)),
          ),
          0,
          -0.3,
          0,
        ).scale.y = 0.72;
      put(top, kit.solid(ball(0.02, 8, 6), kit.paint(c.amber)), 0, 0.015, 0);
      put(
        group,
        kit.solid(disc(0.012, 0.56, 8), kit.paint(c.white)),
        0.045,
        0.25,
        0,
      ).rotation.z = 0.2;
      // A towel, a beach ball and a bucket
      for (let k = 0; k < 6; k++)
        put(
          group,
          kit.solid(
            rounded(0.2, 0.012, 0.068, 0.004),
            kit.paint(stripes(k, c.sky, c.white)),
          ),
          -0.16,
          0.012,
          -0.06 + k * 0.066,
        );
      put(
        group,
        kit.solid(rounded(0.15, 0.035, 0.07, 0.016), kit.paint(c.yellow)),
        -0.16,
        0.03,
        -0.05,
      );
      const toy = put(group, new Group(), 0.2, 0.075, 0.2);
      toy.rotation.set(0.5, 0.3, 0.4);
      [c.coral, c.white, c.yellow, c.white, c.sky, c.white].forEach(
        (color, k) =>
          put(
            toy,
            kit.solid(
              new SphereGeometry(
                0.075,
                4,
                12,
                (k / 6) * Math.PI * 2,
                Math.PI / 3,
              ),
              kit.paint(color),
            ),
            0,
            0,
            0,
          ),
      );
    },
    castle(kit, group) {
      const { c } = kit;
      const sand = kit.paint(mix(nature.sandWet, nature.sand, 0.35));
      const tower = (x: number, z: number, h: number, r: number) => {
        put(
          group,
          kit.solid(new CylinderGeometry(r * 0.86, r, h, 14), sand),
          x,
          h / 2,
          z,
        );
        for (let k = 0; k < 6; k++)
          put(
            group,
            kit.solid(rounded(r * 0.42, r * 0.4, r * 0.3, 0.006), sand),
            x + Math.cos((k / 6) * Math.PI * 2) * r * 0.72,
            h + r * 0.14,
            z + Math.sin((k / 6) * Math.PI * 2) * r * 0.72,
          ).rotation.y = -(k / 6) * Math.PI * 2 + Math.PI / 2;
      };
      put(group, kit.solid(rounded(0.3, 0.1, 0.24, 0.03), sand), 0, 0.045, 0);
      for (const x of [-0.14, 0.14])
        for (const z of [-0.11, 0.11]) tower(x, z, 0.14, 0.05);
      tower(0, -0.02, 0.22, 0.062);
      put(
        group,
        kit.solid(disc(0.006, 0.12, 6), kit.paint(c.white)),
        0,
        0.28,
        -0.02,
      );
      put(
        group,
        kit.solid(rounded(0.075, 0.045, 0.008, 0.003), kit.paint(c.coral)),
        0.04,
        0.315,
        -0.02,
      );
      const pail = put(group, new Group(), 0.3, 0, 0.08);
      put(
        pail,
        kit.solid(
          new CylinderGeometry(0.05, 0.038, 0.08, 16),
          kit.paint(c.yellow),
        ),
        0,
        0.04,
        0,
      );
      const rim = new TorusGeometry(0.05, 0.007, 6, 18);
      rim.rotateX(Math.PI / 2);
      put(pail, kit.solid(rim, kit.paint(c.coral)), 0, 0.08, 0);
    },
    surf(kit, group) {
      const { c } = kit;
      // Two boards stuck in the sand
      for (const [x, turn, a, b] of [
        [-0.08, 0.12, c.sky, c.yellow],
        [0.1, -0.1, c.coral, c.white],
      ] as const) {
        const board = put(group, new Group(), x, 0.29, 0);
        board.rotation.set(-0.12, turn * 2, turn);
        const deck = ball(0.33, 18, 16);
        put(board, kit.solid(deck, kit.paint(a)), 0, 0, 0).scale.set(
          0.27,
          1,
          0.055,
        );
        put(
          board,
          kit.solid(rounded(0.03, 0.6, 0.04, 0.012), kit.paint(b)),
          0,
          0,
          0,
        );
      }
    },
    boat(kit, group) {
      const { c } = kit;
      // A rowing boat: a half shell with a rim, two thwarts and the oars in
      const hull = new SphereGeometry(
        0.3,
        24,
        10,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      );
      put(group, kit.solid(hull, kit.paint(c.white)), 0, 0.12, 0).scale.set(
        0.62,
        0.62,
        1.25,
      );
      put(
        group,
        kit.solid(
          new CylinderGeometry(0.27, 0.27, 0.01, 24),
          kit.paint(c.wood),
        ),
        0,
        0.07,
        0,
      ).scale.set(0.6, 1, 1.22);
      const gunwale = new TorusGeometry(0.3, 0.022, 8, 32);
      gunwale.rotateX(Math.PI / 2);
      put(group, kit.solid(gunwale, kit.paint(c.coral)), 0, 0.125, 0).scale.set(
        0.62,
        1,
        1.25,
      );
      for (const z of [-0.14, 0.1])
        put(
          group,
          kit.solid(rounded(0.34, 0.022, 0.08, 0.008), kit.paint(c.woodDark)),
          0,
          0.112,
          z,
        );
      for (const side of [-1, 1]) {
        const oar = put(group, new Group(), side * 0.1, 0.15, 0.02);
        oar.rotation.set(Math.PI / 2 - 0.08, 0, side * 0.12);
        put(oar, kit.solid(disc(0.01, 0.56, 8), kit.paint(c.wood)), 0, 0, 0);
        put(
          oar,
          kit.solid(rounded(0.06, 0.13, 0.014, 0.006), kit.paint(c.yellow)),
          0,
          0.3,
          0,
        );
      }
    },
    crates(kit, group) {
      const { c } = kit;
      const box = (x: number, y: number, z: number, turn: number) => {
        const crate = put(group, new Group(), x, y, z);
        crate.rotation.y = turn;
        put(
          crate,
          kit.solid(rounded(0.18, 0.16, 0.18, 0.012), kit.paint(c.wood)),
          0,
          0.08,
          0,
        );
        const slat = kit.paint(c.woodDark);
        for (const side of [-1, 1])
          for (const along of [-1, 1]) {
            put(
              crate,
              kit.solid(chip(0.028, 0.164, 0.012, 0.004), slat),
              along * 0.078,
              0.08,
              side * 0.09,
            );
            put(
              crate,
              kit.solid(chip(0.012, 0.164, 0.028, 0.004), slat),
              side * 0.09,
              0.08,
              along * 0.078,
            );
          }
      };
      box(0, 0, 0, 0.2);
      box(0.01, 0.16, 0.005, -0.3);
      box(-0.02, 0, 0.21, 0.5);
      for (let k = 0; k < 5; k++)
        put(
          group,
          kit.solid(ball(0.038, 12, 9), kit.paint(k % 2 ? c.coral : c.amber)),
          -0.02 + Math.cos(k * 1.26) * 0.048,
          0.182,
          0.21 + Math.sin(k * 1.26) * 0.048,
        );
    },
  };

function stump(kit: Kit, group: Group, x: number, z: number, size: number) {
  const at = put(group, new Group(), x, 0, z);
  at.scale.setScalar(size);
  put(
    at,
    kit.solid(
      lathe(
        [
          [0, 0],
          [0.088, 0],
          [0.07, 0.03],
          [0.066, 0.098],
          [0.056, 0.106],
          [0, 0.106],
        ],
        16,
      ),
      kit.paint(nature.trunk),
    ),
    0,
    0,
    0,
  );
  for (const [r, y, color] of [
    [0.056, 0.106, nature.sand],
    [0.038, 0.108, nature.cliffLight],
    [0.03, 0.11, nature.sand],
    [0.013, 0.112, nature.cliffLight],
  ] as const)
    put(at, kit.solid(disc(r, 0.006, 16), kit.paint(color)), 0, y, 0);
}

export function furnish(kit: Kit, item: Furnished) {
  const group = new Group();
  builders[item.prop](kit, group, item.length ?? 1);
  group.rotation.y = item.turn;
  return group;
}
