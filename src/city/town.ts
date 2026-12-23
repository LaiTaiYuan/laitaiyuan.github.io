import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
} from "three";
import type { BufferGeometry, Matrix4, Vector3 } from "three";
import {
  at,
  ball,
  Clay,
  dice,
  drum,
  plate,
  polygon,
  starShape,
  TAU,
  v3,
} from "../worldKit";
import type { Coat } from "../worldKit";
import type { Motorcade } from "./cars";
import { quarters } from "./pack";
import { facade, Walls } from "./facades";
import { makeGreens } from "./greens";
import type { Plant } from "./greens";
import { makeLand } from "./land";
import {
  blockAt,
  centre,
  houses,
  KERB,
  landmarks,
  MILE,
  MILE_END,
  Solids,
} from "./plan";
import { screen, Signs } from "./signs";
import type { SignLook } from "./signs";
import { built, LIGHT, shade, shared } from "./skins";

// LAI CITY, built: houses with their tanks and air conditioners, signs, lamps,
// trees, scooters along the kerb, and the landmarks of the story.

export type Town = {
  group: Group;
  solids: Solids;
  roads: Mesh;
  lamps: { x: number; y: number; z: number }[];
  roof: number; // of the cloud tower
  tick(time: number): void;
  // Small things are only there around this spot
  around(x: number, z: number, reach: number): void;
};

const STEEL = "#a9b0b4";
const CONCRETE = "#8b8a85";
const DARK = "#23262b";
const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const UP = v3(0, 1, 0);
// Posts and wires: straight, from a to b, with no more faces than it takes
const pole = (a: Vector3, b: Vector3, ra: number, rb = ra, sides = 5) => {
  const way = b.clone().sub(a);
  const long = way.length();
  return new CylinderGeometry(rb, ra, long, sides, 1, sides < 8)
    .translate(0, long / 2, 0)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
    .translate(a.x, a.y, a.z);
};

const shops = [
  "珍珠奶茶",
  "牛肉麵",
  "Java 咖啡",
  "滷肉飯",
  "書店",
  "眼鏡行",
  "鹽酥雞",
  "早餐店",
  "唱片行",
  "豆花",
  "水餃",
  "機車行",
  "理髮廳",
  "藥局",
  "火鍋",
  "花店",
  "小吃部",
  "影印",
  "青草茶",
  "五金行",
];
const looks: SignLook[] = [
  { back: "#c8202a", ink: "#fff3c4", edge: "#ffd23c" },
  { back: "#f6c61e", ink: "#b0121c" },
  { back: "#0d57b8", ink: "#ffffff", edge: "#8fd0ff" },
  { back: "#0f7a4a", ink: "#fdf6d8" },
  { back: "#f4f2ea", ink: "#c0181f", edge: "#c0181f" },
  { back: "#161022", ink: "#ff5fae", edge: "#ff5fae" },
  { back: "#101a2a", ink: "#46e0ff", edge: "#46e0ff" },
];
const NAME: SignLook = { back: "#0a3a9e", ink: "#ffffff", edge: "#ffb020" };

export function makeTown(fleet: Motorcade, coarse: boolean): Town {
  const group = new Group();
  const solids = new Solids();
  const roll = dice(2024);
  const signs = new Signs();
  const walls = new Walls();
  const clay = new Clay();
  const bits = new Clay(); // what nobody sees from afar
  const plants: Plant[] = [];
  const lamps: Town["lamps"] = [];
  const material = built();
  const { group: land, roads } = makeLand();
  group.add(land);
  const put = (
    geometry: BufferGeometry,
    coat: Coat | string,
    place?: Matrix4,
    into = clay,
  ) =>
    into.add(
      geometry,
      typeof coat === "string" ? { tint: coat, gloss: 0.15 } : coat,
      place,
    );
  const detail = (
    geometry: BufferGeometry,
    coat: Coat | string,
    place?: Matrix4,
  ) => put(geometry, coat, place, bits);
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    coat: Coat | string,
    solid = true,
  ) => {
    put(slab(w, h, d), coat, at(x, y + h / 2, z));
    if (solid) solids.add(x, z, w / 2, d / 2, y + h, y);
  };
  const post = (x: number, z: number, r = 0.16, top = 6) =>
    solids.add(x, z, r, r, top);
  const house = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    style: number,
    tint: string,
    low = 0,
  ) => {
    walls.add({
      x,
      z,
      w,
      d,
      h,
      style,
      tint,
      seed: Math.floor(roll() * 997),
      low,
    });
    solids.add(x, z, w, d, low + h, low - 0.5);
  };

  // --- Ordinary houses ----------------------------------------------------------
  for (const h of houses()) {
    walls.add(h);
    solids.add(h.x, h.z, h.w, h.d, h.h);
    // A rim around the roof
    for (const [dx, dz, w, d] of [
      [0, h.d - 0.12, h.w * 2, 0.24],
      [0, -h.d + 0.12, h.w * 2, 0.24],
      [h.w - 0.12, 0, 0.24, h.d * 2],
      [-h.w + 0.12, 0, 0.24, h.d * 2],
    ])
      put(slab(w, 0.9, d), h.tint, at(h.x + dx, h.h + 0.45, h.z + dz));
    if (h.style === 2 || h.h > 40) {
      // Towers step back near the top
      const [w, d] = [h.w * 0.66, h.d * 0.66];
      const more = 7 + roll() * 9;
      walls.add({ ...h, w, d, h: more, low: h.h });
      put(
        slab(w * 1.2, 1.6, d * 1.2),
        DARK,
        at(h.x, h.h + more + 0.5, h.z, 0, 0, 0, 0.6),
      );
      if (roll() < 0.6) {
        put(
          pole(v3(h.x, h.h + 8, h.z), v3(h.x, h.h + 28, h.z), 0.22, 0.05),
          STEEL,
        );
        put(
          ball(0.35, 0.35, 0.35, 8, 6),
          { tint: "#ff2a1c", glow: 1 },
          at(h.x, h.h + 28, h.z),
        );
      }
    } else {
      // Tanks of steel, a shed of corrugated iron, a vent or two
      for (let k = 0; k < 2; k++) {
        const [x, z] = [h.x + (roll() - 0.5) * h.w, h.z + (roll() - 0.5) * h.d];
        detail(slab(1.3, 0.8, 1.3), CONCRETE, at(x, h.h + 0.4, z));
        detail(
          new CylinderGeometry(0.62, 0.62, 1.7, 10).translate(0, 0.85, 0),
          { tint: STEEL, gloss: 1 },
          at(x, h.h + 0.8, z),
        );
      }
      if (roll() < 0.6)
        put(
          slab(h.w * 0.9, 2.5, h.d * 0.8),
          roll() < 0.5 ? "#4f7f73" : "#8c4a3a",
          at(h.x - h.w * 0.3, h.h + 1.25, h.z + h.d * 0.3),
        );
    }
    // Which sides look at a street
    const [bx, bz] = [
      blockAt(Math.round((h.x + 168) / 84)),
      blockAt(Math.round((h.z + 168) / 84)),
    ];
    const sides = (
      [
        [0, h.z + h.d > bz + 27],
        [Math.PI / 2, h.x + h.w > bx + 27],
        [Math.PI, h.z - h.d < bz - 27],
        [-Math.PI / 2, h.x - h.w < bx - 27],
      ] as const
    )
      .filter(([, open]) => open)
      .map(([turn]) => turn);
    for (const turn of sides) {
      const [ox, oz] = [Math.round(Math.sin(turn)), Math.round(Math.cos(turn))];
      const reach = ox ? h.w : h.d;
      const half = ox ? h.d : h.w;
      const on = (along: number, out: number) => [
        h.x + ox * (reach + out) + (oz ? along : 0),
        h.z + oz * (reach + out) + (ox ? along : 0),
      ];
      // Over the shops: an awning, and their names
      const wide = half * 2 - 0.8;
      {
        const [x, z] = on(0, 0.65);
        put(
          slab(ox ? 1.3 : wide, 0.12, ox ? wide : 1.3),
          ["#b5362c", "#e8e2d2", "#1f5c8f", "#3d7a52"][Math.floor(roll() * 4)],
          at(x, 3.25, z, oz * 0.16, 0, -ox * 0.16),
        );
      }
      const count = Math.max(1, Math.round(wide / 6));
      for (let k = 0; k < count; k++) {
        const along = ((k + 0.5) / count - 0.5) * wide;
        const [x, z] = on(along, 0.12);
        const which = Math.floor(roll() * shops.length);
        signs.add(
          shops[which],
          x,
          3.9,
          z,
          Math.min(5, wide / count - 0.5),
          0.95,
          turn,
          looks[which % looks.length],
        );
      }
      if (h.style !== 2 && roll() < 0.85) {
        // One that hangs out over the pavement, to be read along the street
        const high = 3.2 + roll() * 2.6;
        const [x, z] = on((roll() - 0.5) * wide * 0.8, 0.85);
        const y = 5.6 + high / 2 + roll() * 1.4;
        const which = Math.floor(roll() * shops.length);
        signs.add(
          shops[which],
          x,
          y,
          z,
          1.15,
          high,
          turn + Math.PI / 2,
          looks[(which + 3) % looks.length],
          true,
          0.14,
        );
        put(
          slab(ox ? 1.2 : 0.24, high + 0.1, ox ? 0.24 : 1.2),
          DARK,
          at(x, y, z),
        );
      }
      if (h.style === 0)
        for (let floor = 1; floor * 3.2 + 4.2 < h.h; floor++) {
          const y = 4.2 + floor * 3.2 - 3.2;
          const n = Math.max(1, Math.round((half * 2) / 3.5));
          for (let k = 0; k < n; k++) {
            const [x, z] = on(((k + 0.5) / n - 0.5) * half * 2, 0.28);
            const r = roll();
            if (r < 0.32) {
              // A balcony with an iron rail, or an air conditioner on its shelf
              const [bx2, bz2] = on(((k + 0.5) / n - 0.5) * half * 2, 0.5);
              put(
                slab(ox ? 1 : 2.7, 0.14, ox ? 2.7 : 1),
                "#b8b2a6",
                at(bx2, y + 0.4, bz2),
              );
              const [rx, rz] = on(((k + 0.5) / n - 0.5) * half * 2, 0.97);
              for (let b = 0; b < 3; b++)
                detail(
                  slab(ox ? 0.05 : 2.7, 0.05, ox ? 2.7 : 0.05),
                  "#4a5a56",
                  at(rx, y + 0.72 + b * 0.32, rz),
                );
            } else if (r < 0.62)
              detail(
                slab(ox ? 0.42 : 0.85, 0.58, ox ? 0.85 : 0.42),
                "#d3d1c8",
                at(x, y + 0.42, z),
              );
          }
        }
    }
  }

  // --- Streets: lamps, trees, scooters ----------------------------------------------
  const rows: [number, number, number][] = [];
  const free = new Set(
    ["studio", "wheel", "stage", "exam", "plaza"].map((name) =>
      landmarks[name as "studio"].join(),
    ),
  );
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const [x, z] = [blockAt(i), blockAt(j)];
      for (const [dx, dz] of [-0.45, 0.45].flatMap((t) => [
        [-1, t],
        [1, t],
        [t, -1],
        [t, 1],
      ])) {
        const [px, pz] = [x + dx * 33.9, z + dz * 33.9];
        lamps.push({
          x: px + Math.trunc(dx) * 2.2,
          y: 7.2,
          z: pz + Math.trunc(dz) * 2.2,
        });
        detail(drum(0.16, 0.7, 10), DARK, at(px, KERB, pz));
        put(pole(v3(px, KERB, pz), v3(px, 7, pz), 0.09, 0.06, 6), DARK);
        const [ox, oz] = [Math.trunc(dx), Math.trunc(dz)];
        put(
          pole(
            v3(px, 6.9, pz),
            v3(px + ox * 2.3, 7.3, pz + oz * 2.3),
            0.06,
            0.05,
          ),
          DARK,
        );
        put(
          slab(ox ? 0.9 : 0.32, 0.1, oz ? 0.9 : 0.32),
          { tint: "#ffdca8", glow: 1 },
          at(px + ox * 2.2, 7.2, pz + oz * 2.2),
        );
        post(px, pz, 0.14, 7);
      }
      for (let k = 0; k < 4; k++)
        for (const t of [-0.72, -0.12, 0.2, 0.74]) {
          if (roll() < 0.3) continue;
          const [dx, dz] =
            k === 0 ? [t, -1] : k === 1 ? [1, t] : k === 2 ? [-t, 1] : [-1, -t];
          const [px, pz] = [x + dx * 32.6, z + dz * 32.6];
          plants.push({
            x: px,
            y: KERB,
            z: pz,
            size: 0.95 + roll() * 0.35,
            kind: i === 0 ? "palm" : "tree",
          });
          post(px, pz, 0.22, 3);
        }
      if (!free.has(`${i},${j}`)) {
        const side = roll() < 0.5 ? 1 : -1;
        rows.push([x - 12 * side, z + 33.4 * side, side > 0 ? 0 : Math.PI]);
        if (roll() < 0.6)
          rows.push([x + 33.4 * side, z + 10 * side, (side * Math.PI) / 2]);
      }
    }
  for (let z = -206; z < 215; z += 13.5) {
    plants.push({
      x: -234 + roll(),
      y: KERB,
      z: z + roll() * 2,
      size: 1.15,
      kind: "palm",
    });
    post(-233.5, z + 1, 0.3, 5);
    if (roll() < 0.7)
      plants.push({ x: -221.5, y: KERB, z: z + 6, size: 1, kind: "palm" });
  }
  // Benches along the promenade, looking at the sea
  for (let z = -190; z < 200; z += 27) {
    block(-231, KERB, z, 0.55, 0.5, 2.2, "#7a5334");
    put(
      slab(0.1, 0.55, 2.2),
      "#7a5334",
      at(-230.7, KERB + 0.75, z, 0, 0, -0.15),
    );
  }
  // A railing along the quays
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const long = Math.hypot(x1 - x0, z1 - z0);
    for (const y of [0.55, 1.05])
      put(pole(v3(x0, KERB + y, z0), v3(x1, KERB + y, z1), 0.035), STEEL);
    for (let k = 0; k <= long / 3; k++) {
      const t = (k * 3) / long;
      detail(
        new CylinderGeometry(0.04, 0.04, 1.1, 5, 1, true),
        STEEL,
        at(x0 + (x1 - x0) * t, KERB + 0.55, z0 + (z1 - z0) * t),
      );
    }
  };
  rail(-236, 226.5, 226, 226.5);
  rail(226.5, -226, 226.5, MILE - 9);
  rail(226.5, MILE + 9, 226.5, 226);
  // Scooters, side by side as everywhere in Taiwan
  const place = new Object3D();
  const paints = [
    "#e9e6dc",
    "#b3202a",
    "#1c4f94",
    "#23262b",
    "#5f8a72",
    "#d99a2b",
    "#8a8f94",
  ];
  let stood = 0;
  for (const [x, z, turn] of rows) {
    const row: Parameters<Motorcade["park"]>[0] = [];
    for (let k = 0; k < 9; k++) {
      if (roll() >= 0.8) continue;
      place.position.set(
        x + Math.cos(turn) * (k - 4) * 0.78,
        KERB,
        z - Math.sin(turn) * (k - 4) * 0.78,
      );
      place.rotation.set(0, turn + 0.12 + roll() * 0.1, 0.09);
      place.updateMatrix();
      row.push({
        place: place.matrix.clone(),
        dye: new Color(paints[(stood++ * 5) % paints.length]),
      });
    }
    if (row.length) fleet.park(row);
  }
  for (const [x, z, turn] of rows)
    solids.add(
      x,
      z,
      Math.abs(Math.cos(turn)) * 3.4 + 0.5,
      Math.abs(Math.sin(turn)) * 3.4 + 0.5,
      1,
    );

  // --- Landmarks ---------------------------------------------------------------------
  const screens: [string, number, number, number, number][] = []; // work, x, y, z, turn
  {
    // The lion's studio: a house by the beach with his mark on the roof
    const { x, z } = centre("studio");
    house(x + 8, z - 6, 14, 10, 7.6, 3, "#ece7dc");
    house(x + 14, z - 6, 8, 10, 4.2, 3, "#ece7dc", 7.6);
    block(x + 8, 7.6, z + 4.4, 28.6, 0.35, 2.4, "#c9955c", false);
    block(x - 14, KERB, z + 12, 12, 0.3, 9, "#a8713f");
    // L A I, and the star in the middle
    const mark = { tint: "#1b5be0", gloss: 0.7, glow: 0.5 };
    const y = 8;
    put(
      plate(
        polygon([
          [0, 0],
          [2.6, 0],
          [2, 0.95],
          [1, 0.95],
          [1, 4],
          [0, 4],
        ]),
        0.5,
        0.05,
      ),
      mark,
      at(x - 5, y, z + 3),
    );
    put(
      plate(
        polygon([
          [0, 0],
          [1.75, 4],
          [1.75, 0],
        ]),
        0.5,
        0.05,
      ),
      { ...mark, tint: "#2e8bff" },
      at(x - 1.8, y, z + 3),
    );
    put(
      plate(
        polygon([
          [0, 0],
          [0, 4],
          [1.75, 0],
        ]),
        0.5,
        0.05,
      ),
      { ...mark, tint: "#7db8ff" },
      at(x, y, z + 3),
    );
    put(
      plate(starShape(), 0.7, 0.05),
      { tint: "#ffb020", gloss: 0.8, glow: 1 },
      at(x - 0.05, y + 1.35, z + 3.1, 0, 0, 0, 0.75),
    );
    put(
      plate(
        polygon([
          [0, 0],
          [1, 0],
          [1, 4],
          [0, 4],
        ]),
        0.5,
        0.05,
      ),
      mark,
      at(x + 2.6, y, z + 3),
    );
    signs.add("LEONARD'S STUDIO", x + 2, 5.4, z + 4.1, 8, 1.1, 0, {
      back: "#10131c",
      ink: "#ffcf6b",
      edge: "#ffcf6b",
    });
  }
  {
    // Fu Jen: two brick halls, a clock tower and the gate
    const { x, z } = centre("campus");
    house(x - 18, z - 14, 7, 12, 14, 1, "#9c4a36");
    house(x + 18, z - 14, 7, 12, 14, 1, "#9c4a36");
    house(x, z - 22, 4, 4, 27, 3, "#a5533d");
    put(
      new CylinderGeometry(0, 6.2, 6, 4),
      "#4a5f5a",
      at(x, 30, z - 22, 0, Math.PI / 4),
    );
    for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
      const [ox, oz] = [Math.sin(turn), Math.cos(turn)];
      put(
        new CylinderGeometry(1.7, 1.7, 0.2, 28),
        { tint: "#fff6dc", glow: 0.6 },
        at(x + ox * 4.1, 23, z - 22 + oz * 4.1, Math.PI / 2, 0, -turn),
      );
      put(
        slab(0.14, 1.3, 0.1),
        DARK,
        at(x + ox * 4.25, 23.5, z - 22 + oz * 4.25, 0, turn),
      );
      put(
        slab(1, 0.14, 0.1),
        DARK,
        at(
          x + ox * 4.25 + oz * 0.45,
          23,
          z - 22 + oz * 4.25 - ox * 0.45,
          0,
          turn,
        ),
      );
    }
    for (const side of [-1, 1])
      block(x + side * 7.5, KERB, z + 28, 1.8, 6, 1.8, "#9c4a36");
    block(x, KERB + 5.4, z + 28, 17.4, 1.7, 1.4, "#9c4a36", false);
    signs.add("輔仁大學 資訊管理學系", x, 6.4, z + 28.75, 13, 1.25, 0, {
      back: "#2b2422",
      ink: "#f7e7b8",
    });
  }
  {
    // Full stack: floors still going up, a crane, and what each floor is made of
    const { x, z } = centre("stack");
    const names = ["資料庫", "JAVA", "SPRING BOOT", "REST API"];
    names.forEach((name, k) => {
      const y = KERB + k * 4.4;
      block(x + 8, y, z - 12, 24, 0.45, 20, CONCRETE);
      for (const dx of [-10.5, 0, 10.5])
        for (const dz of [-8.5, 8.5])
          block(x + 8 + dx, y, z - 12 + dz, 0.8, 4.4, 0.8, CONCRETE);
      signs.add(
        name,
        x + 8,
        y + 3.4,
        z - 1.9,
        15,
        1.5,
        0,
        looks[[2, 0, 3, 1][k]],
      );
    });
    block(x + 8, KERB + 17.6, z - 12, 24, 0.45, 20, CONCRETE);
    // The crane
    const [cx, cz] = [x - 15, z - 14];
    const yellow = { tint: "#f0a81c", gloss: 0.4 };
    for (const dx of [-0.8, 0.8])
      for (const dz of [-0.8, 0.8])
        put(
          pole(v3(cx + dx, 0, cz + dz), v3(cx + dx, 42, cz + dz), 0.12),
          yellow,
        );
    for (let y = 1; y < 41; y += 2.4) {
      put(
        pole(
          v3(cx - 0.8, y, cz + 0.8),
          v3(cx + 0.8, y + 2.2, cz + 0.8),
          0.07,
          0.07,
          4,
        ),
        yellow,
      );
      put(
        pole(
          v3(cx + 0.8, y, cz - 0.8),
          v3(cx + 0.8, y + 2.2, cz + 0.8),
          0.07,
          0.07,
          4,
        ),
        yellow,
      );
    }
    put(slab(46, 0.9, 1.2), yellow, at(cx + 14, 43, cz));
    put(slab(3, 2.6, 2.6), CONCRETE, at(cx - 7, 41.4, cz));
    put(pole(v3(cx, 43, cz), v3(cx, 50, cz), 0.3, 0.1), yellow);
    put(pole(v3(cx, 50, cz), v3(cx + 34, 43.4, cz), 0.06, 0.06, 4), DARK);
    put(pole(v3(cx + 25, 43, cz), v3(cx + 25, 24, cz), 0.05, 0.05, 4), DARK);
    solids.add(cx, cz, 1.2, 1.2, 40);
    for (let k = 0; k < 4; k++)
      block(x - 22 + k * 7, KERB, z + 24, 5.8, 2.5, 2.4, {
        tint: ["#b8402c", "#1f5f9e", "#2f7d56", "#d99a2b"][k],
        gloss: 0.3,
      });
  }
  const roof = 92;
  {
    // The cloud tower: glass in three steps, a cloud around its head
    const { x, z } = centre("cloud");
    house(x, z, 14, 14, 30, 2, "#9fb4c4");
    house(x, z, 11.5, 11.5, 32, 2, "#9fb4c4", 30);
    house(x, z, 9, 9, roof - 62, 2, "#9fb4c4", 62);
    for (const [y, w] of [
      [30, 14.3],
      [62, 11.8],
      [roof, 9.3],
    ] as const)
      for (const [dx, dz] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ])
        put(
          slab(dx ? 0.35 : w * 2, 0.5, dz ? 0.35 : w * 2),
          { tint: "#ffb64a", glow: 0.9 },
          at(x + dx * w, y - 0.1, z + dz * w),
        );
    for (const [turn, dx, dz] of [
      [0, 0, 1],
      [Math.PI / 2, 1, 0],
      [Math.PI, 0, -1],
      [-Math.PI / 2, -1, 0],
    ] as const)
      signs.add("AWS", x + dx * 9.05, 84, z + dz * 9.05, 11, 5, turn, {
        back: "#10202c",
        ink: "#ffb64a",
      });
    const puff = { tint: "#f4f7ff", gloss: 0.1, glow: 0.28 };
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * TAU;
      const r = 17 + 3.5 * Math.sin(k * 2.3);
      put(
        ball(4.6 + 1.8 * Math.sin(k * 1.7), 2.2, 4.2, 12, 9),
        puff,
        at(
          x + Math.cos(a) * r,
          76 + 1.4 * Math.sin(k * 3.1),
          z + Math.sin(a) * r,
        ),
      );
    }
    // Where he takes off
    block(x, roof, z + 7, 3, 0.25, 4, { tint: "#ffb020", glow: 0.5 });
  }
  {
    const { x, z } = centre("office");
    house(x, z - 13, 17, 11, 37, 2, "#9aa8b6");
    house(x - 8, z - 13, 7, 9, 8, 2, "#9aa8b6", 37);
    signs.add("eGroupAI", x, 34.4, z - 1.95, 17, 3.4, 0, {
      back: "#0d2a52",
      ink: "#ffffff",
    });
    signs.add(
      "辛亥路二段",
      x - 24,
      3,
      z + 33,
      2.6,
      0.7,
      0,
      { back: "#0f6b3f", ink: "#ffffff", edge: "#ffffff" },
      true,
      0.03,
    );
    put(pole(v3(x - 24, 0, z + 33), v3(x - 24, 3.4, z + 33), 0.05), STEEL);
    screens.push(["egroupai", x + 22, 8, z + 8, -0.6]);
  }
  {
    // Homes with pitched roofs, one in each corner, a garden between them
    const { x, z } = centre("homes");
    const colours = ["#e6d3b1", "#c9d6cf", "#e0b9a0", "#d6d0de"];
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([dx, dz], k) => {
      const [hx, hz] = [x + dx * 19, z + dz * 18];
      house(hx, hz, 6.5, 6, 7.4, 3, colours[k]);
      put(
        plate(
          polygon([
            [-7.6, 0],
            [7.6, 0],
            [0, 4.4],
          ]),
          13.4,
          0.05,
        ),
        "#8a3d2c",
        at(hx, 7.4, hz),
      );
      // The way in: a step, a door in its frame, a roof over it and a lamp
      block(hx - dx * 7.5, KERB, hz, 2.2, 0.25, 2.6, CONCRETE);
      put(slab(0.24, 2.6, 1.7), "#efe6d6", at(hx - dx * 6.5, 1.65, hz));
      put(slab(0.1, 2.3, 1.2), "#6d3f24", at(hx - dx * 6.62, 1.52, hz));
      put(
        ball(0.05),
        { tint: "#e0b050", gloss: 0.9 },
        at(hx - dx * 6.72, 1.4, hz + 0.45),
      );
      put(slab(1.7, 0.12, 2.6), "#8a3d2c", at(hx - dx * 7.2, 3.05, hz));
      put(
        ball(0.16, 0.16, 0.16, 14, 10),
        { tint: "#ffcf7a", glow: 1 },
        at(hx - dx * 6.8, 2.5, hz + 1.1),
      );
      plants.push({
        x: hx - dx * 9,
        y: KERB,
        z: hz + dz * 8,
        size: 0.8,
        kind: "tree",
      });
    });
    signs.add(
      "好理家在",
      x,
      4.6,
      z - 29.8,
      7,
      1.6,
      Math.PI,
      { back: "#ffffff", ink: "#c8323c", edge: "#c8323c" },
      true,
    );
    for (const side of [-1, 1])
      block(x + side * 3.2, KERB, z - 30, 0.3, 5.2, 0.3, DARK);
    screens.push(["familyfinhealth", x, 6.5, z + 12, 0]);
  }
  {
    const { x, z } = centre("hospital");
    house(x, z - 11, 23, 11, 23, 1, "#e8ecec");
    house(x - 14, z + 9, 8, 9, 11, 1, "#e8ecec");
    block(x + 8, 4.2, z + 5, 15, 0.5, 9, "#dfe6e6", false);
    for (const dx of [1.5, 14.5])
      block(x + dx, KERB, z + 8.6, 0.5, 4, 0.5, STEEL);
    const cross = { tint: "#e4313c", glow: 0.9 };
    put(slab(4.6, 1.5, 0.4), cross, at(x + 17, 19, z + 0.3));
    put(slab(1.5, 4.6, 0.4), cross, at(x + 17, 19, z + 0.3));
    signs.add("台大癌醫中心醫院", x - 2, 19, z + 0.2, 22, 2.8, 0, {
      back: "#f4f8f8",
      ink: "#0a6a6a",
    });
  }
  {
    // The exam hall, and the track beside it
    const { x, z } = centre("exam");
    house(x, z - 20, 24, 8, 10, 2, "#93a6ae");
    signs.add("AIEC 送測站", x, 7.2, z - 11.9, 15, 2.2, 0, NAME);
    for (const [k, glow] of ["#37d06a", "#37d06a", "#37d06a"].entries())
      put(
        ball(0.7, 0.7, 0.4, 14, 10),
        { tint: glow, glow: 1 },
        at(x + 10 + k * 2, 9.2, z - 11.8),
      );
  }
  {
    // Two rings that hold each other, over a round pool
    const { x, z } = centre("plaza");
    put(drum(9, 0.7, 40, 0.1), "#b9b2a4", at(x, KERB, z));
    put(
      new CylinderGeometry(8.2, 8.2, 0.1, 40),
      { tint: "#2f7f8c", gloss: 0.93 },
      at(x, KERB + 0.7, z),
    );
    solids.add(x, z, 6.6, 6.6, 0.86);
    solids.add(x, z, 8.6, 4, 0.86);
    solids.add(x, z, 4, 8.6, 0.86);
    put(
      new TorusGeometry(2.7, 0.38, 14, 44),
      { tint: "#ffb24a", gloss: 1, glow: 0.12 },
      at(x - 1.6, 5.2, z, 0.3, 0.5),
    );
    put(
      new TorusGeometry(2.7, 0.38, 14, 44),
      { tint: "#2cc4d0", gloss: 1, glow: 0.12 },
      at(x + 1.6, 5.2, z, -0.3, -0.6),
    );
    put(drum(0.8, 2.2, 16), "#b9b2a4", at(x, KERB, z));
    solids.add(x, z, 1.2, 1.2, 8);
    screens.push(["lynkyou", x, 7, z - 27, 0]);
    for (const [dx, dz] of [
      [-16, 0],
      [16, 0],
      [0, 17],
    ])
      block(x + dx, KERB, z + dz, 2.6, 0.5, 0.7, "#8a5f3a");
  }
  {
    // The hall: a long roof like a wave
    const { x, z } = centre("expo");
    house(x, z - 6, 27, 17, 11, 2, "#a9b4ba");
    for (let k = 0; k < 9; k++) {
      const t = (k - 4) / 4;
      put(
        slab(7.2, 0.5, 40),
        { tint: "#dfe3e4", gloss: 0.5 },
        at(x + t * 27, 14.6 - t * t * 3.2, z - 6, 0, 0, -t * 0.24),
      );
    }
    signs.add("MICEPass", x, 9, z + 11.1, 18, 2.6, 0, {
      back: "#0b5f86",
      ink: "#ffffff",
    });
    for (let k = 0; k < 5; k++) {
      const gx = x - 8 + k * 4;
      block(gx, KERB, z + 17, 0.5, 1.2, 2, {
        tint: "#2cc4f0",
        gloss: 0.6,
        glow: 0.4,
      });
    }
    screens.push(["micepass", x + 24, 7, z + 21, -0.3]);
  }
  let wheel: Group | null = null;
  {
    // The wheel by the sea
    const { x, z } = centre("wheel");
    const [cx, cy, cz] = [x - 8, 24, z];
    for (const side of [-1, 1])
      for (const dx of [-1, 1]) {
        put(
          pole(
            v3(cx + side * 2.8, cy, cz),
            v3(cx + side * 4.5, 0, cz + dx * 11),
            0.32,
            0.5,
            10,
          ),
          "#e9e4d8",
        );
        solids.add(cx + side * 4.5, cz + dx * 11, 0.6, 0.6, 6);
      }
    wheel = new Group();
    const spin = new Clay();
    const steel = { tint: "#f0ece2", gloss: 0.5 };
    for (const side of [-1, 1]) {
      spin.add(
        new TorusGeometry(19.5, 0.22, 6, 72).rotateY(Math.PI / 2),
        steel,
        at(side * 1.7, 0, 0),
      );
      spin.add(
        new TorusGeometry(17.4, 0.12, 5, 72).rotateY(Math.PI / 2),
        { tint: "#ff5fae", glow: 1 },
        at(side * 1.7, 0, 0),
      );
    }
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      const [y, w] = [Math.cos(a) * 19.5, Math.sin(a) * 19.5];
      for (const side of [-1, 1])
        spin.add(
          pole(v3(side * 2.4, 0, 0), v3(side * 1.7, y, w), 0.09),
          k % 2 ? steel : { tint: "#46e0ff", glow: 0.9 },
        );
      spin.add(pole(v3(-1.7, y, w), v3(1.7, y, w), 0.1), steel);
    }
    spin.add(
      drum(1.4, 5.2, 20).rotateZ(Math.PI / 2),
      { tint: "#ffb020", gloss: 0.7 },
      at(2.6, 0, 0),
    );
    const mesh = new Mesh(spin.build(), material);
    mesh.castShadow = true;
    wheel.add(mesh);
    const cabin = new Clay()
      .add(
        ball(1.25, 1.35, 1.25, 16, 12),
        { tint: "#ffffff", gloss: 0.8 },
        at(0, -1.5, 0),
      )
      .add(
        new CylinderGeometry(1.27, 1.27, 0.9, 16, 1, true),
        { tint: "#14202c", gloss: 0.92, glow: 0.2 },
        at(0, -1.3, 0),
      );
    const cabins = new InstancedMesh(cabin.build(), built(), 18);
    for (let k = 0; k < 18; k++)
      cabins.setColorAt(
        k,
        new Color(
          ["#ff5a6e", "#ffd84a", "#2cc4f0", "#f4f0e6", "#8fd08a", "#ff9a4a"][
            k % 6
          ],
        ),
      );
    cabins.castShadow = true;
    cabins.customDepthMaterial = shade.crowd;
    cabins.frustumCulled = false;
    wheel.add(cabins);
    wheel.position.set(cx, cy, cz);
    wheel.userData.cabins = cabins;
    group.add(wheel);
    screens.push(["gooldays", x + 20, 7, z + 24, -0.2]);
    signs.add(
      "GOOLDAYS 海邊摩天輪",
      x + 12,
      3.6,
      z - 21,
      9,
      1.3,
      Math.PI,
      { back: "#161022", ink: "#ffd84a", edge: "#ff5fae" },
      true,
    );
    for (const side of [-1, 1])
      block(x + 12 + side * 4.2, KERB, z - 21, 0.2, 4.2, 0.2, DARK);
  }
  {
    // The open-air stage, looking north into the town
    const { x, z } = centre("stage");
    block(x, KERB, z + 18, 34, 1.5, 16, "#1b1c22");
    for (const dx of [-17.5, 17.5])
      for (const dz of [10, 26])
        block(x + dx, KERB, z + dz, 0.8, 14, 0.8, STEEL);
    block(x, 13.6, z + 18, 37, 1, 17, "#24262e", false);
    put(
      slab(30, 9.4, 0.4),
      { tint: "#0c0f1a", gloss: 0.9 },
      at(x, 7.2, z + 25.6),
    );
    signs.add("LEONARDLAI", x, 7.6, z + 25.3, 28, 7.4, Math.PI, {
      back: "#1a0a3a",
      ink: "#ffc44d",
      edge: "#ff5fae",
    });
    for (const side of [-1, 1]) {
      block(x + side * 14, KERB + 1.5, z + 12, 2.4, 5.5, 2, "#121317");
      for (let k = 0; k < 4; k++)
        put(
          new CylinderGeometry(0.75, 0.75, 0.12, 20),
          "#34363d",
          at(x + side * 14, 2.6 + k * 1.3, z + 10.95, Math.PI / 2),
        );
    }
    for (let k = 0; k < 10; k++)
      put(
        drum(0.3, 0.6, 10),
        { tint: ["#ff5fae", "#46e0ff", "#ffd84a"][k % 3], glow: 1 },
        at(x - 15 + k * 3.4, 13, z + 10.2),
      );
    // A microphone waits, low enough to see who sings
    const floor = KERB + 1.5;
    put(drum(0.17, 0.03, 20), DARK, at(x, floor, z + 12.9));
    put(pole(v3(x, floor, z + 12.9), v3(x, 2.94, z + 12.9), 0.014), STEEL);
    put(
      pole(v3(x, 2.9, z + 12.86), v3(x, 3.03, z + 13.02), 0.016, 0.026, 10),
      DARK,
    );
    put(ball(0.045, 0.045, 0.045, 16, 12), "#ff8a2a", at(x, 3.06, z + 13.05));
  }
  {
    // The street of tools: four shops of the animals from the homepage
    const { x, z } = centre("tools");
    const four = [
      ["貓導演的片場", "#f0862a"],
      ["海狸工程師工坊", "#e0b030"],
      ["鸚鵡老師的教室", "#39a27c"],
      ["浣熊嚮導小屋", "#5470a8"],
    ] as const;
    four.forEach(([name, tint], k) => {
      const side = k % 2 ? 1 : -1;
      const [sx, sz] = [x + side * 14, z + (k < 2 ? -13 : 13)];
      house(sx, sz, 8, 9, 6.4, 3, "#d8cbb4");
      put(
        slab(2.2, 0.14, 17),
        tint,
        at(sx - side * 9, 3.6, sz, 0, 0, side * 0.2),
      );
      signs.add(name, sx - side * 8.1, 5, sz, 11, 1.5, (-side * Math.PI) / 2, {
        back: tint,
        ink: "#fff8e6",
        edge: "#fff8e6",
      });
    });
    for (let k = 0; k < 9; k++) {
      const lz = z - 26 + k * 6.5;
      detail(pole(v3(x - 6, 5.6, lz), v3(x + 6, 5.6, lz), 0.02, 0.02, 4), DARK);
      for (const dx of [-3.6, 0, 3.6])
        for (const [shape, coat, y] of [
          [ball(0.38, 0.48, 0.38, 16, 11), { tint: "#e8402c", glow: 0.6 }, 0],
          [drum(0.17, 0.12, 12), { tint: "#d8a04a", gloss: 0.5 }, 0.42],
          [drum(0.17, 0.12, 12), { tint: "#d8a04a", gloss: 0.5 }, -0.54],
        ] as const)
          put(shape, coat, at(x + dx, 5.05 + y, lz));
    }
  }
  {
    // The park: a pavilion with a curved roof and old trees
    const { x, z } = centre("park");
    put(drum(6, 0.5, 6, 0.05), "#a7a199", at(x, KERB, z));
    solids.add(x, z, 5, 5, KERB + 0.5);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      put(
        pole(
          v3(x + Math.cos(a) * 4.4, 0.5, z + Math.sin(a) * 4.4),
          v3(x + Math.cos(a) * 4.4, 4.4, z + Math.sin(a) * 4.4),
          0.2,
          0.2,
          10,
        ),
        "#8f2a20",
      );
      solids.add(x + Math.cos(a) * 4.4, z + Math.sin(a) * 4.4, 0.3, 0.3, 5);
    }
    for (const [r, y, h] of [
      [6.6, 4.4, 1.6],
      [3.6, 6, 1.8],
    ])
      put(
        new CylinderGeometry(r * 0.45, r, h, 6, 1),
        { tint: "#2f6b5c", gloss: 0.5 },
        at(x, y + h / 2, z),
      );
    put(
      ball(0.45, 0.7, 0.45, 10, 8),
      { tint: "#ffb020", gloss: 0.9 },
      at(x, 8.2, z),
    );
    for (const [dx, dz] of [
      [-18, -18],
      [18, -18],
      [18, 18],
      [-18, 18],
      [-24, 0],
      [24, 2],
      [0, 25],
      [1, -25],
    ]) {
      plants.push({ x: x + dx, y: KERB, z: z + dz, size: 1.55, kind: "tree" });
      post(x + dx, z + dz, 0.35, 4);
    }
  }
  // The last mile: lamps, cables and a lighthouse where it ends
  for (let x = 250; x < MILE_END; x += 34) {
    const side = Math.round(x / 34) % 2 ? 1 : -1;
    const z = MILE + side * 7.6;
    put(pole(v3(x, 0, z), v3(x, 8, z), 0.12, 0.08, 6), "#dcd8ce");
    put(pole(v3(x, 8, z), v3(x, 8.3, z - side * 2.4), 0.07, 0.05), "#dcd8ce");
    put(
      slab(0.4, 0.12, 0.9),
      { tint: "#ffdca8", glow: 1 },
      at(x, 8.2, z - side * 2.2),
    );
    lamps.push({ x, y: 8, z: z - side * 2.2 });
    if (Math.round(x / 34) % 2)
      put(new CylinderGeometry(1.6, 2, 7, 10), CONCRETE, at(x, -4.2, MILE));
  }
  for (const x of [420, 640]) {
    for (const side of [-1, 1]) {
      put(
        pole(
          v3(x, -5, MILE + side * 9),
          v3(x, 46, MILE + side * 2.4),
          1.1,
          0.7,
          10,
        ),
        "#ece8df",
      );
      for (let k = 1; k < 9; k++)
        for (const way of [-1, 1])
          put(
            pole(
              v3(x, 46 - k * 2.6, MILE + side * (2.4 + k * 0.33)),
              v3(x + way * k * 11.5, 0.7, MILE + side * 7.5),
              0.05,
              0.05,
              4,
            ),
            "#f4f1ea",
          );
    }
    put(slab(1.6, 1.6, 9), "#ece8df", at(x, 22, MILE));
  }
  {
    const [x, z] = [MILE_END + 16, MILE];
    put(drum(24, 5, 24, 1), "#6f6a5e", at(x, -4.4, z));
    put(new CylinderGeometry(2.4, 3.6, 22, 24), "#f2eee4", at(x + 4, 11, z));
    for (const y of [5, 12, 19])
      put(
        new CylinderGeometry(3.5 - y * 0.055, 3.62 - y * 0.055, 2.6, 24),
        "#c8323c",
        at(x + 4, y, z),
      );
    put(
      new CylinderGeometry(1.8, 1.8, 2.6, 16),
      { tint: "#ffe9b0", glow: 1 },
      at(x + 4, 23.4, z),
    );
    put(new CylinderGeometry(0, 2.4, 1.8, 16), "#c8323c", at(x + 4, 25.6, z));
  }

  // --- Put together --------------------------------------------------------------------
  // What is cheap to paint comes first and hides what is not (`order`), and the
  // wet street mirrors only what stands high enough to be seen in it (layer 1)
  const add = (mesh: Mesh, order: number, cast = true, mirrored = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.renderOrder = order;
    if (mirrored) mesh.layers.enable(1);
    group.add(mesh);
    return mesh;
  };
  const front = facade();
  for (const part of quarters(walls.build(), 84)) add(new Mesh(part, front), 2);
  for (const part of quarters(clay.build(), 84))
    add(new Mesh(part, material), 1);
  const small = quarters(bits.build(), 84).map((part) =>
    add(new Mesh(part, material), 1, !coarse, false),
  );
  add(signs.build(), 2, false);
  for (const [work, x, y, z, turn] of screens) {
    const picture = screen(
      `${import.meta.env.BASE_URL}images/works/${work}-${coarse ? 768 : 1280}.webp`,
      9.6,
      6,
    );
    picture.position.set(
      x + Math.sin(turn) * 0.36,
      y,
      z + Math.cos(turn) * 0.36,
    );
    picture.rotation.y = turn;
    add(picture, 2, false);
    // Whoever comes from behind sees the frame that holds it
    const frame = { tint: DARK, gloss: 0.3 };
    const back = new Clay()
      .add(slab(10, 6.4, 0.4), frame, at(0, 0, 0.1))
      .add(
        slab(9.7, 6.1, 0.1),
        { tint: "#79828a", gloss: 0.35 },
        at(0, 0, -0.1),
      );
    for (const dx of [-4.8, -2.4, 0, 2.4, 4.8])
      back.add(slab(0.16, 6.4, 0.2), frame, at(dx, 0, -0.2));
    for (const dy of [-3.1, -1, 1, 3.1])
      back.add(slab(10, 0.16, 0.16), frame, at(0, dy, -0.2));
    for (const dx of [-3.4, 3.4])
      back.add(slab(0.4, y - 3, 0.4), frame, at(dx, -3 - (y - 3) / 2, 0));
    const stand = add(new Mesh(back.build(), material), 1);
    stand.position.set(x, y, z);
    stand.rotation.y = turn;
    solids.add(
      x,
      z,
      Math.abs(Math.cos(turn)) * 3.6 + 0.3,
      Math.abs(Math.sin(turn)) * 3.6 + 0.3,
      y + 3,
    );
  }
  group.add(makeGreens(plants, built()));

  // Pools of lamplight on the ground
  const glow = document.createElement("canvas");
  glow.width = glow.height = 128;
  const c = glow.getContext("2d")!;
  const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#ffffff");
  fade.addColorStop(0.35, "#7a7a7a");
  fade.addColorStop(1, "#000000");
  c.fillStyle = fade;
  c.fillRect(0, 0, 128, 128);
  const pool = new MeshBasicMaterial({
    ...LIGHT,
    map: new CanvasTexture(glow),
    color: "#ffb566",
  });
  const pools = new InstancedMesh(
    new PlaneGeometry(23, 23).rotateX(-Math.PI / 2),
    pool,
    lamps.length,
  );
  lamps.forEach(({ x, z }, k) => {
    place.position.set(x, KERB + 0.04, z);
    place.rotation.set(0, 0, 0);
    place.updateMatrix();
    pools.setMatrixAt(k, place.matrix);
  });
  pools.renderOrder = 6;
  group.add(pools);
  // And the air around every lamp
  const halos = new InstancedMesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      ...LIGHT,
      uniforms: { uNight: shared.uNight },
      vertexShader: /* glsl */ `
        varying vec2 vAt; varying float vFar;
        void main() {
          vAt = position.xy;
          vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
          vFar = -p.z;
          p.xyz *= 1.0 - 0.6 / max(vFar, 1.0);
          p.xy += position.xy * (1.5 + 0.012 * vFar);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying vec2 vAt; varying float vFar;
        void main() {
          float r = max(1.0 - length(vAt), 0.0);
          float light = (0.3 * r * r + 0.75 * pow(r, 7.0)) * smoothstep(0.3, 0.9, uNight) * smoothstep(1.0, 6.0, vFar) * exp(-vFar * 0.004);
          gl_FragColor = vec4(vec3(1.0, 0.72, 0.4) * light, 1.0);
        }`,
    }),
    lamps.length,
  );
  lamps.forEach(({ x, y, z }, k) => {
    place.position.set(x, y - 0.1, z);
    place.updateMatrix();
    halos.setMatrixAt(k, place.matrix);
  });
  halos.frustumCulled = false;
  halos.renderOrder = 7;
  group.add(halos);
  // None of it moves
  group.updateMatrixWorld(true);
  group.traverse((thing) => {
    if (thing !== wheel && thing.parent !== wheel)
      thing.matrixAutoUpdate = false;
  });

  const cabins = wheel.userData.cabins as InstancedMesh;
  return {
    group,
    solids,
    roads,
    lamps,
    roof,
    around(x, z, reach) {
      for (const mesh of small) {
        const { center, radius } = mesh.geometry.boundingSphere!;
        mesh.visible =
          Math.hypot(center.x - x, center.z - z) - radius * 0.8 < reach;
      }
    },
    tick(time) {
      const spin = time * 0.045;
      wheel.children[0].rotation.x = spin;
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * TAU + spin;
        place.position.set(0, Math.cos(a) * 19.5, Math.sin(a) * 19.5);
        place.rotation.set(0, 0, 0);
        place.updateMatrix();
        cabins.setMatrixAt(k, place.matrix);
      }
      cabins.instanceMatrix.needsUpdate = true;
      const on = Math.max(0, shared.uNight.value - 0.3);
      pool.opacity = on * 0.75;
      pools.visible = on > 0.02;
      halos.visible = pools.visible && shared.uGlare.value > 0;
    },
  };
}
