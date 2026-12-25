import {
  BufferGeometry,
  CylinderGeometry,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { Clay, dice, TAU } from "../worldKit";
import { bow, orb, rod, slab, spot, turned, WOOD } from "./kit";
import type { Place } from "./kit";
import { ranges } from "./land";
import { Heap, quarters, twin } from "./pack";
import { ground, KERB, SEA } from "./plan";
import { stays } from "./shadows";
import { built, shade } from "./skins";

// Around LAI CITY: an island that looks like a turtle, wind turbines, boats that
// go out for squid, what keeps the waves off the quay, the railway below the
// hills and the cabins that go up into the tea.

const CONCRETE = { tint: "#b0aca2", gloss: 0.1 };
const PALE = { tint: "#eceae3", gloss: 0.45 };
const STEEL = { tint: "#a9b0b4", gloss: 0.7 };

const one = new Object3D();
// Several of the same, each where `put` says
function many(
  site: Place,
  shape: BufferGeometry,
  count: number,
  { cast = false, moves = false } = {},
) {
  const mesh = new InstancedMesh(shape, built(), count);
  mesh.frustumCulled = false;
  mesh.castShadow = cast;
  mesh.customDepthMaterial = shade.crowd;
  mesh.receiveShadow = true;
  if (moves) mesh.userData.moves = true;
  site.group.add(mesh);
  return mesh;
}
const place = (
  mesh: InstancedMesh,
  k: number,
  x: number,
  y: number,
  z: number,
  [pitch, turn, roll]: [number, number, number] = [0, 0, 0],
  size = 1,
) => {
  one.position.set(x, y, z);
  one.rotation.set(pitch, turn, roll, "YXZ");
  one.scale.setScalar(size);
  one.updateMatrix();
  mesh.setMatrixAt(k, one.matrix);
};
// They are all where they stay, so they need not be drawn when out of sight
const settle = (mesh: InstancedMesh) => {
  mesh.computeBoundingSphere();
  mesh.frustumCulled = true;
};

// --- On the horizon -----------------------------------------------------------------
function island(site: Place) {
  // His shell, his neck and his tail; the head is another mesh, for a reason
  const hump = (
    w: number,
    h: number,
    d: number,
    seed: number,
    steep = 1.35,
  ) => {
    const shape = new SphereGeometry(1, 40, 16, 0, TAU, 0, Math.PI / 2);
    const p = shape.getAttribute("position");
    const roll = dice(seed);
    const waves = Array.from({ length: 6 }, () => [roll() * 9, roll() * 6, roll()]); // prettier-ignore
    for (let k = 0; k < p.count; k++) {
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      let more = 1;
      for (const [a, b, c] of waves)
        more += 0.035 * Math.sin(x * a * 2 + z * b * 2 + c * 7);
      p.setXYZ(k, x * w, y ** steep * h * more, z * d);
    }
    shape.computeVertexNormals();
    return shape;
  };
  const material = ranges();
  const [x, z] = [-1560, 330];
  const shell = new Mesh(hump(250, 122, 235, 4), material);
  shell.position.set(x, SEA - 2, z);
  const tail = new Mesh(hump(120, 20, 95, 9), material);
  tail.position.set(x + 40, SEA - 2, z + 290);
  // His head is round below the water as well, and the eye is shut until he
  // hears somebody at the telescope
  const round = (w: number, h: number, d: number, seed: number) => {
    const shape = new SphereGeometry(1, 36, 22);
    const p = shape.getAttribute("position");
    for (let k = 0; k < p.count; k++) {
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      const more =
        1 +
        0.05 * Math.sin(x * 5 + seed) * Math.sin(y * 6 + seed) +
        0.04 * Math.sin(z * 9 + y * 4);
      p.setXYZ(k, x * w * more, y * h * more, z * d * more);
    }
    shape.computeVertexNormals();
    return shape;
  };
  const head = new Mesh(round(52, 46, 68, 6), material);
  head.position.set(x - 6, SEA + 4, z - 318);
  const neck = new Mesh(round(34, 32, 116, 7), material);
  neck.position.set(x, SEA - 9, z - 240);
  const eye = new Mesh(
    new Clay()
      .add(orb(10, 16, 12), { tint: "#f6f1dc", gloss: 0.6 })
      .add(orb(6, 12, 9).translate(6, 0.5, -1.5), {
        tint: "#14100c",
        gloss: 0.9,
      }) // prettier-ignore
      .add(orb(1.6, 7, 5).translate(11, 3.4, -2.5), {
        tint: "#ffffff",
        glow: 0.6,
      }) // prettier-ignore
      .build(),
    built(),
  );
  eye.position.set(44, 15, -26);
  eye.visible = false;
  head.add(eye);
  for (const mesh of [shell, tail, head, neck]) site.group.add(mesh);
  for (const mesh of [head, neck, eye]) mesh.userData.moves = true;
  let looks = 0;
  site.ticks.push((time) => {
    if (looks <= 0) return;
    // He looks up, thinks about it, and lies down again
    const t = time - looks;
    const up = Math.min(1, t / 3) * Math.min(1, Math.max(0, (13 - t) / 3));
    const ease = up * up * (3 - 2 * up);
    head.position.y = SEA + 4 + ease * 58;
    head.rotation.x = ease * 0.32 + Math.sin(t * 1.6) * 0.08 * ease;
    neck.position.y = SEA - 9 + ease * 26;
    neck.rotation.x = ease * 0.42;
    eye.visible = ease > 0.3;
    // and blinks
    const shut = Math.abs(t - 6.2) < 0.14 || Math.abs(t - 8.4) < 0.14;
    eye.scale.set(1, shut ? 0.08 : ease, 1);
    if (t > 13) looks = 0;
  });
  return (time: number) => {
    looks ||= time;
  };
}

function turbines(site: Place) {
  const spots: [number, number][] = [
    [-760, -420],
    [-860, -250],
    [-960, -80],
    [-820, 60],
    [-1020, 640],
    [-900, 520],
  ];
  const tower = new Clay()
    .add(
      new CylinderGeometry(1.5, 2.6, 88, 12, 1, true).translate(0, 44, 0),
      PALE,
    ) // prettier-ignore
    .add(new CylinderGeometry(3.4, 3.4, 7, 12).translate(0, 1, 0), {
      tint: "#e8b42c",
      gloss: 0.3,
    }) // prettier-ignore
    .add(slab(3.4, 3.4, 9).translate(0, 89.4, -0.6), PALE)
    .build();
  const blades = new Clay();
  for (let k = 0; k < 3; k++) {
    const wing = new CylinderGeometry(0.25, 1.5, 44, 6, 3).scale(1, 1, 0.28);
    wing.translate(0, 23, 0).rotateZ((k / 3) * TAU);
    blades.add(wing, PALE);
  }
  blades.add(orb(1.8, 10, 8), PALE);
  const still = many(site, tower, spots.length);
  const spin = many(site, blades.build(), spots.length, { moves: true });
  const face = Math.PI / 2 - 0.3;
  spots.forEach(([x, z], k) => place(still, k, x, SEA, z, [0, face, 0]));
  settle(still);
  site.ticks.push((time) => {
    spots.forEach(
      ([x, z], k) =>
      place(spin, k, x + Math.sin(face) * 5, SEA + 89.4, z + Math.cos(face) * 5, [0, face, time * (0.85 + (k % 3) * 0.08) + k]), // prettier-ignore
    );
    spin.instanceMatrix.needsUpdate = true;
  });
}

// --- At the quay ---------------------------------------------------------------------
function boats(site: Place) {
  // A hull that rises to its bow, blue over white over red
  const clay = new Heap();
  const LONG = 9.5;
  const [rows, ring] = [11, 5];
  const line = (t: number) => {
    // half width, keel, gunwale
    const w = 1.45 * Math.min(1, ((1 - t) * 2.6) ** 0.62) * (0.86 + 0.14 * Math.min(1, t * 5)); // prettier-ignore
    return [w, -0.55 + 0.5 * Math.max(0, t - 0.7) ** 1.4 * 3, 0.75 + 1.15 * t ** 2.6]; // prettier-ignore
  };
  const hull = (from: number, to: number) => {
    const geometry = new PlaneGeometry(1, 1, ring * 2, rows);
    const p = geometry.getAttribute("position");
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k) * 2; // across, -1 to 1
      const t = p.getY(k) + 0.5;
      const [w, low, high] = line(t);
      const side = Math.sign(u);
      const v = from + (to - from) * Math.abs(u);
      p.setXYZ(
        k,
        side * w * Math.sqrt(Math.min(1, v * 1.35)),
        low + (high - low) * v,
        // Her bow leans out over the waves
        (t - 0.5) * LONG + 1.1 * v * t ** 5,
      );
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  clay.add(hull(0, 0.42), { tint: "#a82a20", gloss: 0.3 });
  clay.add(hull(0.42, 0.52).scale(1.01, 1, 1.002), { tint: "#f2efe6", gloss: 0.4 }); // prettier-ignore
  clay.add(hull(0.5, 1).scale(1.012, 1, 1.003), {
    tint: "#1f68b4",
    gloss: 0.4,
  });
  const deck = new PlaneGeometry(2.5, LONG * 0.78, 1, 1).rotateX(-Math.PI / 2);
  clay.add(deck.translate(0, 0.52, -0.9), { tint: "#9a8f7a", gloss: 0.1 });
  clay.add(slab(1.7, 1.75, 2.3).translate(0, 1.4, -1.7), PALE);
  clay.add(slab(2, 0.12, 2.8).translate(0, 2.32, -1.6), { tint: "#1f68b4", gloss: 0.3 }); // prettier-ignore
  clay.add(slab(1.5, 0.6, 0.05).translate(0, 1.85, -0.53), { tint: "#16242e", gloss: 0.95 }); // prettier-ignore
  for (const e of [-1, 1]) {
    clay.add(slab(0.05, 0.6, 1.5).translate(e * 0.86, 1.85, -1.7), { tint: "#16242e", gloss: 0.95 }); // prettier-ignore
    // Eyes, so that she sees where she goes
    clay.add(orb(0.17, 10, 7).scale(0.4, 1, 1.25).translate(e * 0.98, 1.15, 3.2), "#fbf8ee"); // prettier-ignore
    clay.add(orb(0.085, 8, 6).scale(0.5, 1, 1.2).translate(e * 1.07, 1.15, 3.23), "#14161a"); // prettier-ignore
    // Tyres along her sides
    for (let k = 0; k < 4; k++)
      clay.add(new TorusGeometry(0.26, 0.09, 5, 9).rotateY(Math.PI / 2).translate(e * 1.5, 0.42, -3 + k * 1.6), "#1c1d20"); // prettier-ignore
  }
  // The lamps that call the squid, in two rows
  for (const [x, y, z, h] of [
    [0, 0.5, 2.2, 3.4],
    [0, 0.5, -3.6, 3.6],
  ])
    clay.add(rod(0.06, h, 6).translate(x, y, z), WOOD);
  for (const e of [-1, 1]) {
    clay.add(bow([[e * 0.75, 3.55, 2.2], [e * 0.9, 3.3, -0.7], [e * 0.75, 3.75, -3.6]], 0.02, 8, 4), "#2a2c30"); // prettier-ignore
    clay.add(slab(1.5, 0.05, 0.05).translate(0, 3.6, 2.2), WOOD);
    for (let k = 0; k < 9; k++) {
      const t = (k + 0.5) / 9;
      const y = 3.55 + 0.2 * t * t - 1.2 * t * (1 - t) * 0.6;
      clay.add(orb(0.13, 7, 5).scale(1, 1.25, 1).translate(e * (0.75 + 0.6 * t * (1 - t)), y - 0.2, 2.2 - t * 5.8), { tint: "#fff6da", gloss: 0.9, glow: 1 }); // prettier-ignore
    }
  }
  clay.add(slab(0.02, 0.5, 0.75).translate(0, 4.1, -3.95), "#c0261c");
  const spots: [number, number, number][] = [
    [-128, 231.4, Math.PI / 2],
    [-52, 231.6, -Math.PI / 2],
    [-38, 231.4, -Math.PI / 2],
    [46, 231.5, Math.PI / 2],
    [122, 231.4, -Math.PI / 2],
  ];
  const [shape] = quarters(clay.build(), 1e3);
  // And three that are out at sea
  const out: [number, number, number][] = [
    [-420, 130, 0.5],
    [-520, -60, 2.4],
    [-380, 420, 1.2],
  ];
  for (const all of [spots, out]) {
    const mesh = many(site, twin(shape), all.length, { cast: all === spots, moves: true }); // prettier-ignore
    mesh.userData.sight = Infinity;
    const rock = (time: number) => {
      all.forEach(([x, z, turn], k) =>
        place(mesh, k, x, SEA + 0.1 + 0.1 * Math.sin(time * 0.9 + k * 2), z, [
          0.02 * Math.sin(time * 0.7 + k),
          turn,
          0.035 * Math.sin(time * 1.1 + k * 1.7),
        ]),
      );
      mesh.instanceMatrix.needsUpdate = true;
    };
    rock(0);
    settle(mesh);
    site.ticks.push(rock);
  }
}

function tetrapods(site: Place) {
  const clay = new Clay();
  const ways = [
    new Vector3(0, 1, 0),
    ...[0, 1, 2].map((k) => {
      const a = (k / 3) * TAU;
      return new Vector3(Math.cos(a) * 0.94, -0.33, Math.sin(a) * 0.94);
    }),
  ];
  for (const way of ways) {
    const leg = new CylinderGeometry(0.34, 0.56, 1.35, 7).translate(0, 0.62, 0);
    one.position.set(0, 0, 0);
    one.scale.setScalar(1);
    one.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way);
    one.updateMatrix();
    clay.add(leg.applyMatrix4(one.matrix), CONCRETE);
  }
  const roll = dice(33);
  const spots: [number, number, number][] = [];
  // Along the south quay but for where the boats lie, and at the end of the beach
  for (let x = -230; x < 226; x += 1.7) {
    if (Math.abs(x + 45) < 24 || Math.abs(x + 128) < 11) continue;
    if (Math.abs(x - 46) < 11 || Math.abs(x - 122) < 11) continue;
    spots.push([x + roll(), -1.15 + roll() * 0.5, 229.6 + roll() * 0.8]);
    if (roll() < 0.8)
      spots.push([x + roll(), -1.9 + roll() * 0.4, 231.6 + roll()]);
  }
  for (let k = 0; k < 60; k++)
    spots.push([-240 - roll() * 34, -1.3 + roll() * 1.4 - k * 0.012, 232 + roll() * 7]); // prettier-ignore
  // In stretches of the quay, so that only those in view are drawn
  const shape = clay.build();
  const stretches = new Map<number, typeof spots>();
  for (const spot of spots) {
    const key = Math.round(spot[0] / 60);
    stretches.set(key, [...(stretches.get(key) ?? []), spot]);
  }
  for (const stretch of stretches.values()) {
    const mesh = stays(many(site, shape, stretch.length), true);
    mesh.userData.sight = 1.2; // nobody sees them from the town
    stretch.forEach(
      ([x, y, z], k) =>
      place(mesh, k, x, y, z, [roll() * 6, roll() * 6, roll() * 6], 0.95 + roll() * 0.25), // prettier-ignore
    );
    settle(mesh);
  }
}

// --- On the beach --------------------------------------------------------------------
function beach(site: Place) {
  const { stage } = site;
  const { solids } = site;
  const sand = (x: number) => ground(x, 0) - 0.03;
  // Out of the sea looks one who has been here longer than the town
  {
    const [x, z] = [-262, -112];
    const p = spot(site, x, z, 0.62, 41);
    const rock = { tint: "#8f8371", gloss: 0.08 };
    const dark = { tint: "#6d6456", gloss: 0.08 };
    const y = sand(x);
    const lump = (
      r: number,
      a: number,
      h: number,
      o: number,
      sx = 1,
      sy = 1,
      sz = 1,
      coat = rock,
    ) => {
      // prettier-ignore
      const shape = new SphereGeometry(r, 14, 10).scale(sx, sy, sz);
      const at = shape.getAttribute("position");
      for (let k = 0; k < at.count; k++) {
        const [px, py, pz] = [at.getX(k), at.getY(k), at.getZ(k)];
        const n = 1 + 0.07 * Math.sin(px * 2.6 + py * 1.9) + 0.06 * Math.sin(pz * 3.1 - py * 2.3 + a); // prettier-ignore
        at.setXYZ(k, px * n, py * n, pz * n);
      }
      shape.computeVertexNormals();
      p.put(shape, coat, a, y + h, o);
    };
    lump(3.4, 0, 1.2, -3.4, 1.05, 0.75, 1.5);
    lump(2.5, 0, 3.2, 0.2, 1, 1.05, 0.95);
    lump(1.5, 0, 2.5, 2.1, 1.05, 0.72, 1);
    lump(0.42, 0, 3.05, 3.3, 1.3, 0.8, 0.8, dark);
    for (const e of [-1, 1]) {
      lump(0.62, e * 1.55, 5.35, -0.1, 0.8, 1, 0.6);
      lump(0.34, e * 0.85, 3.85, 2.25, 1.15, 0.7, 0.6, dark);
      lump(0.8, e * 1.35, 0.6, 2.6, 0.95, 0.8, 1.7);
    }
    for (let k = 0; k < 13; k++) {
      const t = (k / 13) * TAU;
      lump(0.95, Math.sin(t) * 2.35, 3.2 + Math.cos(t) * 2.35, -0.7 + (k % 2) * 0.3, 1, 1, 0.8); // prettier-ignore
    }
    p.solid(0, -2.6, 3.3, 4.6, 3.2);
    p.solid(0, 1.8, 1.7, 1.6, 2.6);
    p.egg("rock", 0, 5, 5.5);
  }
  // Half of a pair that every home here has. Its owner must be large
  {
    const [x, z] = [-256, 44];
    const p = spot(site, x, z, 0.5, 42);
    const y = sand(x) + 0.05;
    const outline = (k: number): [number, number] => {
      const t = (k / 28) * TAU;
      const long = Math.sin(t);
      return [Math.cos(t) * (0.82 + 0.13 * long + 0.1 * Math.cos(t + 0.6)), long * 2]; // prettier-ignore
    };
    const sole = (h: number, low: number, grow: number) => {
      const clay: [number, number][] = Array.from({ length: 28 }, (_, k) => outline(k)); // prettier-ignore
      const shape = new CylinderGeometry(1, 1, h, 28, 1);
      const at = shape.getAttribute("position");
      for (let k = 0; k < at.count; k++) {
        const [px, pz] = [at.getX(k), at.getZ(k)];
        const r = Math.hypot(px, pz);
        const turn = ((Math.atan2(pz, px) / TAU) * 28 + 28) % 28;
        const [a, b] = [clay[Math.floor(turn) % 28], clay[Math.ceil(turn) % 28]]; // prettier-ignore
        const f = turn % 1;
        at.setXYZ(k, (a[0] + (b[0] - a[0]) * f) * r * grow, at.getY(k) + low + h / 2, (a[1] + (b[1] - a[1]) * f) * r * grow); // prettier-ignore
      }
      shape.computeVertexNormals();
      return shape;
    };
    const BIG = 1.6;
    p.put(sole(0.2, 0, BIG), { tint: "#2f6fc0", gloss: 0.3 }, 0, y, 0);
    p.put(sole(0.14, 0.2, BIG * 0.97), { tint: "#f4f3ee", gloss: 0.3 }, 0, y, 0); // prettier-ignore
    for (const [o, w] of [
      [0.15, 0.34],
      [0.62, 0.3],
      [1.05, 0.26],
    ]) {
      const r = 0.93 - Math.abs(o) * 0.12;
      const strap = new CylinderGeometry(1, 1, w, 18, 1, true, -Math.PI / 2, Math.PI); // prettier-ignore
      strap.rotateX(-Math.PI / 2).scale(r * BIG, 1, BIG);
      p.put(strap, { tint: "#2f6fc0", gloss: 0.3 }, 0, y + 0.3, o * BIG);
      const inner = new CylinderGeometry(0.96, 0.96, w, 18, 1, true, -Math.PI / 2, Math.PI); // prettier-ignore
      inner.rotateX(-Math.PI / 2).scale(-r * BIG, 1, BIG);
      p.put(inner, { tint: "#28609f", gloss: 0.3 }, 0, y + 0.3, o * BIG);
    }
    solids.add(x, z, 1.7, 2.4, y + 0.34);
    // Whoever steps on it flies
    p.egg("slipper", 0, 0, 2.6, {
      when: () => !stage.me.fall && stage.me.y > y + 0.2,
      play: () => {
        stage.me.y += 0.1;
        stage.me.fall = 15;
        stage.sound.play("jump");
      },
    });
  }
  // Parasols, towels, a ball, and a castle whose master is known
  const roll = dice(55);
  for (let k = 0; k < 9; k++) {
    const [x, z] = [-243 - roll() * 8, -86 + k * 24 + roll() * 8];
    if (Math.abs(z - 44) < 9) continue;
    const p = spot(site, x, z, Math.PI / 2 + (roll() - 0.5) * 0.5, 60 + k);
    const y = sand(x);
    const tint = ["#d8352a", "#2b7fc0", "#f2b52c", "#2f9a6a"][k % 4];
    p.detail(rod(0.03, 2.2, 5), "#e8e2d4", 0, y, 0);
    for (let n = 0; n < 8; n++) {
      const wedge = new SphereGeometry(1.25, 3, 4, (n / 8) * TAU, TAU / 8, 0, 1.05); // prettier-ignore
      p.put(wedge.scale(1, 0.62, 1), n % 2 ? "#f6f2e6" : tint, 0, y + 1.45, 0);
      const under = new SphereGeometry(1.24, 3, 3, (n / 8) * TAU, TAU / 8, 0, 1.05); // prettier-ignore
      p.detail(under.scale(-1, 0.6, 1), "#b9b2a2", 0, y + 1.45, 0);
    }
    for (const e of [-1, 1])
      p.detail(slab(0.75, 0.03, 1.85), [tint, "#f4e8c8"][e > 0 ? 1 : 0], e * 0.6, y + 0.05, 0.35); // prettier-ignore
    if (k % 2) p.someone(0.6, 0.2, 0, "sit", { y: y - 0.36, things: 0 });
    solids.add(x, z, 0.08, 0.08, y + 2);
  }
  {
    const p = spot(site, -249, 12, 1.2, 71);
    const y = sand(-249);
    const wet = { tint: "#b08a58", gloss: 0.05 };
    p.detail(turned([[1.1, 0], [0.8, 0.24], [0, 0.26]], 14), wet, 0, y, 0); // prettier-ignore
    for (const [a, o, h] of [
      [-0.45, -0.3, 0.55],
      [0.45, -0.3, 0.55],
      [0, 0.1, 0.85],
      [-0.4, 0.42, 0.4],
      [0.4, 0.42, 0.4],
    ]) {
      p.detail(rod(0.17, h, 9, 0.15), wet, a, y + 0.2, o);
      p.detail(rod(0.2, 0.2, 9, 0.02), wet, a, y + 0.2 + h, o);
    }
    p.detail(rod(0.012, 0.4, 3), WOOD, 0, y + 1.2, 0.1);
    p.detail(slab(0.02, 0.14, 0.24), "#f2b52c", 0, y + 1.52, 0.22);
    p.detail(orb(0.26, 12, 9), "#f4f1ea", 1.7, y + 0.24, 0.7);
    p.detail(orb(0.262, 12, 9).scale(1, 1, 0.45), "#d8352a", 1.7, y + 0.24, 0.7); // prettier-ignore
  }
  // The light at the end of the beach
  {
    const [x, z] = [-262, 238];
    const p = spot(site, x, z, 0, 81);
    p.put(rod(3.6, 3.4, 16, 3.2), CONCRETE, 0, -2.4, 0);
    p.put(new CylinderGeometry(3.2, 3.2, 0.1, 16), CONCRETE, 0, 1, 0);
    p.put(rod(1.5, 8.5, 18, 1.02), PALE, 0, 1, 0);
    for (const y of [3.2, 6.6])
      p.put(rod(1.38 - (y - 3.2) * 0.056, 1.3, 18, 1.31 - (y - 3.2) * 0.056), { tint: "#c5301f", gloss: 0.4 }, 0, y, 0); // prettier-ignore
    p.put(rod(1.5, 0.16, 18), "#3a3d42", 0, 9.5, 0);
    p.put(rod(0.8, 1.3, 12), { tint: "#fff0b8", gloss: 0.9, glow: 1 }, 0, 9.6, 0); // prettier-ignore
    p.put(rod(1.05, 0.8, 14, 0.05), { tint: "#c5301f", gloss: 0.4 }, 0, 10.9, 0); // prettier-ignore
  }
}

// --- Below the hills -----------------------------------------------------------------
const RAIL_Z = -241;
const DECK = 8.2;
const TURN = 58; // seconds from one train to the next
const SPEED = 46;
function railway(site: Place) {
  const p = spot(site, 0, RAIL_Z, 0, 91);
  const [from, to] = [-900, 1300];
  for (let x = from; x < to; x += 60) {
    p.put(slab(60, 1.1, 5.6), CONCRETE, x + 30, DECK - 0.55, 0);
    for (const e of [-1, 1])
      p.put(slab(60, 0.75, 0.18), CONCRETE, x + 30, DECK + 0.36, e * 2.75);
  }
  for (let x = from; x < to; x += 30) {
    p.put(slab(2, DECK + 4, 2.4), CONCRETE, x, (DECK - 4) / 2 - 0.6, 0);
    p.put(slab(2.6, 0.9, 5), CONCRETE, x, DECK - 1.5, 0);
    // The wire it runs under
    if (Math.abs(x) < 460) {
      p.put(rod(0.1, 6.2, 5), STEEL, x, DECK, 2.5);
      p.put(slab(0.08, 0.08, 2.6), STEEL, x, DECK + 5.9, 1.3);
    }
  }
  p.put(slab(920, 0.03, 0.03), "#2a2c30", 0, DECK + 5.4, 0);
  // Eight white cars with a stripe, and a nose at both ends
  const LONG = 20;
  const car = new Clay();
  const white = { tint: "#f3f2ee", gloss: 0.75 };
  const stripe = { tint: "#e8641c", gloss: 0.6 };
  const glass = { tint: "#141a20", gloss: 0.95, glow: 0.12 };
  car.add(slab(LONG - 0.4, 2.7, 3).translate(0, 2.05, 0), white);
  car.add(slab(LONG - 0.4, 0.3, 2.5).translate(0, 3.5, 0), { tint: "#c9ccd0", gloss: 0.5 }); // prettier-ignore
  car.add(slab(LONG - 0.3, 0.28, 3.03).translate(0, 1.1, 0), stripe);
  car.add(slab(LONG - 0.6, 0.6, 2.6).translate(0, 0.5, 0), "#4a4e54");
  for (let k = 0; k < 9; k++)
    car.add(slab(1.25, 0.72, 3.03).translate((k - 4) * 2, 2.35, 0), glass);
  const nose = new Clay();
  const shape = new SphereGeometry(1, 20, 14, 0, TAU);
  const at = shape.getAttribute("position");
  for (let k = 0; k < at.count; k++) {
    const [x, y, z] = [at.getX(k), at.getY(k), at.getZ(k)];
    at.setXYZ(k, x * (x > 0 ? 7 : 1.5), 2.05 + Math.sign(y) * Math.abs(y) ** 0.7 * 1.38 - Math.max(0, x) ** 2 * 0.5, Math.sign(z) * Math.abs(z) ** 0.6 * 1.5); // prettier-ignore
  }
  shape.computeVertexNormals();
  nose.add(shape, white);
  nose.add(new SphereGeometry(1, 12, 8).scale(1.6, 0.42, 1).translate(3.2, 2.75, 0), glass); // prettier-ignore
  nose.add(slab(5.5, 0.26, 2.7).translate(1.6, 1.1, 0), stripe);
  for (const e of [-1, 1])
    nose.add(orb(0.17, 8, 6).translate(6.2, 1.5, e * 0.55), { tint: "#fff6d8", glow: 1 }); // prettier-ignore
  const cars = many(site, car.build(), 8, { moves: true });
  const noses = many(site, nose.build(), 2, { moves: true });
  let here = -1e4;
  site.ticks.push((time) => {
    const t = (time + 34) % TURN;
    const way = Math.floor((time + 34) / TURN) % 2 ? 1 : -1;
    here = way * (t * SPEED - 700);
    const on = Math.abs(here) < 1000;
    cars.visible = noses.visible = on;
    if (!on) return;
    for (let k = 0; k < 8; k++)
      place(cars, k, here + (k - 3.5) * LONG, DECK, RAIL_Z);
    place(noses, 0, here + 4 * LONG - 0.2, DECK, RAIL_Z);
    place(noses, 1, here - 4 * LONG + 0.2, DECK, RAIL_Z, [0, Math.PI, 0]);
    cars.instanceMatrix.needsUpdate = noses.instanceMatrix.needsUpdate = true;
  });
  return () => here;
}

// Cabins on a rope, from the quay up into the tea
function gondola(site: Place) {
  const p = spot(site, 60, -221.5, 0, 101);
  // The house below
  p.block(0, 0, 6.5, 3.6, KERB, 0.5, { tint: "#a8a49a", grain: "slab" });
  for (const a of [-6, -2, 2, 6])
    for (const o of [-3, 3]) {
      p.put(rod(0.16, 4, 8), { tint: "#d8352a", gloss: 0.4 }, a, 0.5, o);
      p.solid(a, o, 0.2, 0.2, 4);
    }
  p.put(slab(14, 0.3, 8.4), { tint: "#eceae3", gloss: 0.3 }, 0, 4.7, 0);
  p.put(slab(14.2, 0.22, 8.6), { tint: "#d8352a", gloss: 0.4 }, 0, 4.92, 0);
  p.board("茶山纜車", 0, 5.65, 4.05, 6.4, 1.15, { back: "#2f7d3a", ink: "#fff8e0", edge: "#fff8e0" }); // prettier-ignore
  p.light(0, 2, 10, "#ffe6b8", 1);
  const [a, b] = [new Vector3(60, 4, -224), new Vector3(150, 118, -640)];
  const on = (t: number, side: number, out: Vector3) => {
    out.lerpVectors(a, b, t);
    // The rope hangs through between its towers
    const part = (t * 5) % 1;
    out.y += 14 * Math.sin(t * Math.PI) - 5 * part * (1 - part) * 2;
    out.x += side * 2.2;
    return out;
  };
  const [u, v] = [new Vector3(), new Vector3()];
  for (const side of [-1, 1])
    for (let k = 0; k < 40; k++) {
      on(k / 40, side, u);
      on((k + 1) / 40, side, v);
      const long = u.distanceTo(v);
      const wire = new CylinderGeometry(0.05, 0.05, long, 3, 1, true).translate(0, long / 2, 0); // prettier-ignore
      one.position.copy(u);
      one.scale.setScalar(1);
      one.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), v.clone().sub(u).normalize()); // prettier-ignore
      one.updateMatrix();
      site.clay.add(wire, "#2a2c30", one.matrix.clone());
    }
  for (let k = 1; k < 5; k++) {
    on(k / 5, 0, u);
    site.clay.add(new CylinderGeometry(0.4, 0.7, u.y + 6, 8, 1, true).translate(u.x, (u.y - 6) / 2 + 0.4, u.z), STEEL); // prettier-ignore
    site.clay.add(slab(5.6, 0.4, 0.5).translate(u.x, u.y + 0.4, u.z), STEEL);
  }
  const cabin = new Clay();
  cabin.add(slab(1.5, 1.7, 1.9).translate(0, -2.6, 0), { tint: "#ffffff", gloss: 0.6 }); // prettier-ignore
  cabin.add(slab(1.53, 0.85, 1.5).translate(0, -2.35, 0), { tint: "#16242e", gloss: 0.95 }); // prettier-ignore
  cabin.add(slab(1.2, 0.85, 1.93).translate(0, -2.35, 0), { tint: "#16242e", gloss: 0.95 }); // prettier-ignore
  cabin.add(slab(1.6, 0.14, 2).translate(0, -1.7, 0), { tint: "#ffb020", gloss: 0.5 }); // prettier-ignore
  // Ears: even these are lions
  for (const e of [-1, 1])
    cabin.add(orb(0.24, 9, 7).scale(1, 1, 0.5).translate(e * 0.5, -1.55, 0.75), { tint: "#ffb020", gloss: 0.4 }); // prettier-ignore
  cabin.add(rod(0.05, 1.7, 5).translate(0, -1.7, 0), STEEL);
  const MANY = 14;
  const cabins = many(site, cabin.build(), MANY, { moves: true });
  site.ticks.push((time) => {
    for (let k = 0; k < MANY; k++) {
      const t = (k / MANY + time * 0.0075) % 1;
      const up = t < 0.5;
      on(up ? t * 2 : 2 - t * 2, up ? 1 : -1, u);
      place(cabins, k, u.x, u.y, u.z, [0, 0.21, 0.03 * Math.sin(time + k)]);
    }
    cabins.instanceMatrix.needsUpdate = true;
  });
  p.egg("gondola", 0, 3.5, 5);
}

export type Coast = { look(time: number): void; train(): number };
export function makeCoast(site: Place): Coast {
  const look = island(site);
  turbines(site);
  boats(site);
  tetrapods(site);
  beach(site);
  const train = railway(site);
  gondola(site);
  return { look, train };
}
