import {
  Color,
  CustomBlending,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  OneFactor,
  PlaneGeometry,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  SrcAlphaFactor,
  TorusGeometry,
  Vector3,
  ZeroFactor,
} from "three";
import type { BufferGeometry } from "three";
import { at, Clay, dice, TAU } from "../worldKit";
import type { Coat } from "../worldKit";
import type { Coast } from "./coast";
import { having } from "./crowd";
import { bow, orb, rod, slab, spot, turned, WOOD } from "./kit";
import type { Egg, Place, Spot } from "./kit";
import { blockAt, centre, KERB, lamp, LINES, works } from "./plan";
import type { Painter } from "./signs";
import { built, shade, shared } from "./skins";

// What there is to find in LAI CITY besides its story (names and lines in
// src/data/city.ts). What belongs to one place is built there; what belongs to
// the whole town is built here.

const DARK = "#23262b";
const STEEL = { tint: "#a9b0b4", gloss: 0.7 };
const BLACK = { tint: "#17181b", gloss: 0.35 };
const one = new Object3D();

const moving = (site: Place, shape: BufferGeometry, cast = true) => {
  const mesh = new Mesh(shape, built());
  mesh.castShadow = cast;
  mesh.userData.moves = true;
  site.group.add(mesh);
  return mesh;
};
const several = (site: Place, shape: BufferGeometry, many: number) => {
  const mesh = new InstancedMesh(shape, built(), many);
  mesh.frustumCulled = false;
  mesh.userData.moves = true;
  mesh.castShadow = true;
  mesh.customDepthMaterial = shade.crowd;
  site.group.add(mesh);
  return mesh;
};

// --- Fire in the sky ---------------------------------------------------------------------
// Bursts from the tower, each a ball of sparks that the graphics chip moves by
// itself. `start` lights the first of them
const BURSTS = 34;
const SPARKS = 130;
export function fireworks(site: Place, x: number, y: number, z: number) {
  const roll = dice(365);
  const sheet = new PlaneGeometry(2, 2);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(sheet.getIndex());
  geometry.setAttribute("position", sheet.getAttribute("position"));
  const many = BURSTS * SPARKS;
  const [from, way, hue] = [4, 4, 4].map(
    (n) => new InstancedBufferAttribute(new Float32Array(many * n), n),
  );
  const tints = [
    [1, 0.35, 0.2],
    [1, 0.75, 0.25],
    [0.35, 0.8, 1],
    [1, 0.4, 0.8],
    [0.5, 1, 0.5],
    [1, 0.92, 0.75],
  ];
  for (let b = 0; b < BURSTS; b++) {
    const [turn, out] = [roll() * TAU, 8 + roll() * 42];
    const place = [
      x + Math.cos(turn) * out,
      y - 40 + roll() * 78,
      z + Math.sin(turn) * out,
    ];
    const tint = tints[b % tints.length];
    const start = b * 0.52 + roll() * 0.3 + (b > BURSTS - 9 ? -(b - BURSTS + 9) * 0.36 : 0); // prettier-ignore
    const big = 15 + roll() * 13;
    for (let k = 0; k < SPARKS; k++) {
      const n = b * SPARKS + k;
      const h = 1 - ((k + 0.5) / SPARKS) * 2;
      const r = Math.sqrt(1 - h * h);
      const a = k * 2.39996;
      from.setXYZW(n, place[0], place[1], place[2], start);
      const fast = big * (0.92 + roll() * 0.12);
      way.setXYZW(n, Math.cos(a) * r * fast, h * fast, Math.sin(a) * r * fast, roll()); // prettier-ignore
      hue.setXYZW(n, tint[0], tint[1], tint[2], b % 4 === 3 ? 1 : 0);
    }
  }
  geometry.setAttribute("from", from);
  geometry.setAttribute("way", way);
  geometry.setAttribute("hue", hue);
  geometry.instanceCount = many;
  geometry.boundingSphere = new Sphere(new Vector3(x, y, z), 160);
  const uAge = { value: -1 };
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    // The alpha says how bright a dot was (skins.ts): sparks make it brighter
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: SrcAlphaFactor,
    uniforms: { uAge },
    vertexShader: /* glsl */ `
      attribute vec4 from, way, hue; uniform float uAge;
      varying vec2 vAt; varying vec3 vHue;
      void main() {
        float t = uAge - from.w;
        float life = 2.1 + 0.7 * way.w;
        float on = step(0.0, uAge) * step(0.0, t) * step(t, life);
        vec3 p = from.xyz + way.xyz * (1.0 - exp(-2.2 * t)) / 2.2 * 1.25;
        p.y -= 2.3 * t * t;
        float fade = 1.0 - t / life;
        // Some of them crackle before they go out
        fade *= mix(1.0, step(0.45, fract(sin(floor(t * 16.0) + way.w * 91.0) * 43758.5)), hue.w * step(0.9, t));
        vec4 v = viewMatrix * vec4(p, 1.0);
        // Drawn out along the way it goes
        vec2 go = (viewMatrix * vec4(way.xyz * exp(-2.2 * t) * 1.25 - vec3(0.0, 4.6 * t, 0.0), 0.0)).xy;
        float fast = length(go) + 1e-4;
        go /= fast;
        float size = (0.12 + 0.0028 * -v.z) * on;
        v.xy += (go * position.y * (1.0 + 0.34 * fast) + vec2(go.y, -go.x) * position.x) * size;
        vAt = position.xy;
        vHue = mix(vec3(1.0, 0.95, 0.85), hue.rgb, smoothstep(0.0, 0.35, t)) * fade * fade * mix(0.03, 3.4, smoothstep(0.04, 0.45, t));
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt; varying vec3 vHue;
      void main() {
        float r = 1.0 - dot(vAt, vAt);
        if (r <= 0.0) discard;
        gl_FragColor = vec4(vHue * r * r, 1.0 - 0.32 * r * min(1.0, vHue.r + vHue.g + vHue.b));
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 7;
  site.group.add(mesh);
  let begun = -99;
  let next = 0;
  site.ticks.push((time) => {
    const age = time - begun;
    mesh.visible = age >= 0 && age < BURSTS * 0.52 + 4;
    uAge.value = age;
    if (!mesh.visible) return;
    while (next < BURSTS && from.getW(next * SPARKS) < age) {
      site.stage.sound.play("boom", 0.7, site.stage.me);
      next++;
    }
  });
  return () => {
    begun = site.stage.time + 5;
    next = 0;
  };
}

// --- What flies away with a wish ----------------------------------------------------------
function lanterns(site: Place, x: number, z: number) {
  const p = spot(site, x, z, -Math.PI / 2, 301);
  // A cart, lanterns flat on a pile, and one that is ready
  p.block(0, 0, 1.1, 0.42, KERB + 0.3, 1.05, { tint: "#8a5a34", grain: "planks" }); // prettier-ignore
  for (const e of [-1, 1]) {
    p.detail(rod(0.03, 2.5, 5), WOOD, e * 1.05, KERB, 0.35);
    p.detail(new TorusGeometry(0.26, 0.035, 5, 14), DARK, e * 0.7, 0.42, 0.44);
    for (let k = 0; k < 4; k++)
      p.detail(slab(0.5, 0.025, 0.02).rotateZ((k * Math.PI) / 4), "#c9ced1", e * 0.7, 0.42, 0.44); // prettier-ignore
  }
  p.put(slab(2.7, 0.05, 1.5).rotateX(0.14), "#c8261c", 0, 2.62, 0);
  p.board("放天燈", 0, 2.25, 0.62, 1.9, 0.5, { back: "#a3201c", ink: "#ffe9b0", edge: "#ffd23c" }); // prettier-ignore
  p.board("平安・健康・不加班", 0, 0.8, 0.45, 1.8, 0.34, { back: "#f4e8c8", ink: "#8c1a14" }); // prettier-ignore
  for (let k = 0; k < 5; k++)
    p.detail(slab(0.5, 0.03, 0.5), ["#e85a2c", "#f4ece0", "#f2b52c", "#e88aa8", "#d8332a"][k], -0.6, 1.08 + k * 0.035, 0); // prettier-ignore
  p.someone(0.4, -0.75, 0, "hold", { things: having("straw") });
  p.light(0, 0.8, 5, "#ffb060", 1.2);
  const paper = new Clay()
    .add(
      turned(
        [
          [0.3, 0],
          [0.42, 0.35],
          [0.46, 0.75],
          [0.34, 1.02],
          [0, 1.08],
        ],
        12,
      ),
      { tint: "#ff9a4a", to: "#ff6a2c", gloss: 0.1, glow: 0.8 },
    ) // prettier-ignore
    .add(orb(0.09, 7, 5).translate(0, 0.02, 0), { tint: "#fff2c0", glow: 1 })
    .add(new TorusGeometry(0.3, 0.015, 4, 12).rotateX(Math.PI / 2), "#6a4a2a")
    .build();
  const OWN = 6; // his; the others rise over the hills by night
  const MORE = 16;
  const mesh = several(site, paper, OWN + MORE);
  mesh.castShadow = false;
  const born: number[] = Array.from({ length: OWN }, () => -999);
  let n = 0;
  const [sx, sz] = p.s.on(0, 1.5);
  site.ticks.push((time) => {
    const { hour } = site.stage;
    const night = Math.max(0, 1 - Math.abs(hour - 2) * 1.4);
    for (let k = 0; k < OWN + MORE; k++) {
      const mine = k < OWN;
      const age = mine ? time - born[k] : (time * 0.7 + k * 23) % (MORE * 23);
      const alive = mine ? age < 95 : night > 0;
      const rise = 1.5 * age + 0.012 * age * age;
      one.position.set(
        (mine ? sx : -150 + ((k * 97) % 330)) - age * 0.55 + Math.sin(age * 0.6 + k) * 0.9, // prettier-ignore
        (mine ? 1.2 : 26 + ((k * 37) % 30)) + rise * (mine ? 1 : 0.24),
        (mine ? sz : -330 - ((k * 53) % 120)) + Math.cos(age * 0.5 + k) * 0.8,
      );
      one.rotation.set(
        0.08 * Math.sin(age * 1.3 + k),
        k,
        0.08 * Math.cos(age * 1.1),
      );
      one.scale.setScalar(
        alive ? (mine ? Math.min(1, 0.3 + age) : 2.2 * night) : 1e-4,
      );
      one.updateMatrix();
      mesh.setMatrixAt(k, one.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  p.egg("lantern", 0, 1.6, 2.6, {
    play: () => {
      born[n++ % OWN] = site.stage.time;
      site.stage.sound.play("ring", 0.7);
    },
  });
}

// --- He keeps him company for a while ------------------------------------------------------
function dog(site: Place, x: number, z: number) {
  const coat = { tint: "#1f1d1c", gloss: 0.3 };
  const body = new Clay()
    .add(new SphereGeometry(0.17, 14, 10).scale(0.85, 0.95, 1.75).translate(0, 0.46, 0), coat) // prettier-ignore
    .add(new SphereGeometry(0.15, 12, 9).scale(0.9, 1.1, 1).translate(0, 0.5, 0.2), coat) // prettier-ignore
    .add(bow([[0, 0.54, 0.26], [0, 0.68, 0.36], [0, 0.74, 0.4]], (t) => 0.1 - t * 0.02, 5, 8), coat) // prettier-ignore
    .add(orb(0.12, 12, 9).scale(0.95, 0.95, 1.1).translate(0, 0.78, 0.42), coat)
    .add(orb(0.062, 9, 7).scale(1, 0.85, 1.7).translate(0, 0.745, 0.55), { tint: "#2c2826", gloss: 0.3 }) // prettier-ignore
    .add(orb(0.024, 7, 5).translate(0, 0.765, 0.655), { tint: "#0c0b0b", gloss: 0.9 }) // prettier-ignore
    .add(slab(0.05, 0.012, 0.09).rotateX(0.25).translate(0, 0.7, 0.6), "#d8687a")
    .add(new TorusGeometry(0.105, 0.018, 6, 14).rotateX(1.05).translate(0, 0.66, 0.34), { tint: "#c8261c", gloss: 0.5 }); // prettier-ignore
  for (const e of [-1, 1])
    body
      .add(
        rod(0.045, 0.13, 5, 0.008)
          .rotateZ(-e * 0.25)
          .translate(e * 0.075, 0.85, 0.38),
        coat,
      ) // prettier-ignore
      .add(orb(0.017, 6, 5).translate(e * 0.052, 0.805, 0.52), {
        tint: "#3a1c0c",
        gloss: 0.95,
      }) // prettier-ignore
      .add(orb(0.012, 5, 4).translate(e * 0.05, 0.845, 0.515), "#8a5a34");
  const trunk = moving(site, body.build());
  const tail = moving(
    site,
    new Clay()
      .add(
        bow(
          [
            [0, 0, 0],
            [0, 0.16, -0.1],
            [0, 0.28, -0.04],
            [0, 0.3, 0.07],
          ],
          (t) => 0.035 * (1 - t * 0.6),
          8,
          6,
        ),
        coat,
      ) // prettier-ignore
      .build(),
  );
  const legs = several(
    site,
    new Clay()
      .add(rod(0.032, 0.4, 7, 0.048).translate(0, -0.4, 0), coat)
      .add(orb(0.042, 7, 5).scale(1, 0.6, 1.4).translate(0, -0.39, 0.02), coat)
      .build(),
    4,
  );
  const me = {
    x,
    y: 0,
    z,
    heading: 0.4,
    speed: 0,
    gait: 0,
    friend: 0,
    woof: 0,
  };
  const root = new Matrix4();
  site.ticks.push((time, dt) => {
    const lion = site.stage.me;
    const far = Math.hypot(lion.x - me.x, lion.z - me.z);
    const seen = far < 120;
    trunk.visible = tail.visible = legs.visible = seen;
    if (!seen && !me.friend) return;
    me.friend = Math.max(0, me.friend - dt);
    if (lion.ride || far > 45) me.friend = 0;
    // Beside him, or back to where he lies all day
    const to = me.friend
      ? {
          x: lion.x - Math.sin(lion.heading) * 1.3 + Math.cos(lion.heading) * 0.9, // prettier-ignore
          z: lion.z - Math.cos(lion.heading) * 1.3 - Math.sin(lion.heading) * 0.9, // prettier-ignore
        }
      : { x, z };
    const [dx, dz] = [to.x - me.x, to.z - me.z];
    const gap = Math.hypot(dx, dz);
    const want = gap < 0.35 ? 0 : Math.min(me.friend ? 7.4 : 2.4, gap * 2.6);
    me.speed += (want - me.speed) * Math.min(1, dt * 6);
    let face = Math.atan2(dx, dz);
    if (gap < 0.5) face = far < 6 ? Math.atan2(lion.x - me.x, lion.z - me.z) : me.heading; // prettier-ignore
    let d = (face - me.heading) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    me.heading += d * Math.min(1, dt * 7);
    if (gap > 0.02) {
      const go = Math.min(gap, me.speed * dt);
      me.x += (dx / gap) * go;
      me.z += (dz / gap) * go;
    }
    site.solids.push(me, 0.2);
    me.gait += dt * (4 + me.speed * 3.4) * Math.min(1, me.speed);
    me.woof -= dt;
    if (far < 5 && me.woof < 0 && !me.friend) {
      me.woof = 9 + (time % 5);
      site.stage.sound.play("woof", 0.7, me);
    }
    const floor = site.solids.floor(me.x, 0.5, me.z);
    const hop = Math.abs(Math.sin(me.gait)) * 0.04 * Math.min(1, me.speed);
    one.position.set(me.x, floor + hop, me.z);
    one.rotation.set(0, me.heading, 0, "YXZ");
    one.scale.setScalar(1);
    one.updateMatrix();
    root.copy(one.matrix);
    trunk.position.copy(one.position);
    trunk.rotation.set(0.05 * Math.sin(me.gait * 2) * me.speed * 0.2, me.heading, 0, "YXZ"); // prettier-ignore
    tail.position.set(0, 0.55, -0.27).applyMatrix4(root);
    const wag = far < 7 || me.friend ? 0.65 * Math.sin(time * 17) : 0.1 * Math.sin(time * 2); // prettier-ignore
    tail.rotation.set(0, me.heading + wag, 0, "YXZ");
    for (let k = 0; k < 4; k++) {
      const [side, front] = [k % 2 ? 1 : -1, k < 2 ? 1 : -1];
      const swing = Math.sin(me.gait + (side === front ? 0 : Math.PI));
      one.position.set(side * 0.09, 0.42, front * 0.2);
      one.rotation.set(swing * 0.6 * Math.min(1, me.speed * 0.6), 0, 0);
      one.updateMatrix();
      legs.setMatrixAt(k, one.matrix.premultiply(root));
    }
    legs.instanceMatrix.needsUpdate = true;
    egg.x = me.x;
    egg.z = me.z;
  });
  const egg: Egg = {
    ...{ id: "dog", x, z, reach: 1.9 },
    when: () => !me.friend,
    play: () => {
      me.friend = 75;
      site.stage.sound.play("woof", 1);
    },
  };
  site.eggs.push(egg);
}

// --- Two people under one lion -------------------------------------------------------------
function lionDance(site: Place, x: number, z: number) {
  const red = { tint: "#d0241c", gloss: 0.4 };
  const gold = { tint: "#f2b52c", gloss: 0.7 };
  const wool = { tint: "#fbf4e2", gloss: 0.1 };
  const head = new Clay()
    .add(new SphereGeometry(0.52, 18, 13).scale(1.12, 0.92, 1), red)
    .add(
      new SphereGeometry(0.4, 14, 10)
        .scale(1.25, 0.5, 0.85)
        .translate(0, -0.16, 0.42),
      gold,
    ) // prettier-ignore
    .add(
      new SphereGeometry(0.36, 14, 8)
        .scale(1.2, 0.3, 0.7)
        .translate(0, -0.24, 0.5),
      "#6a1410",
    ) // prettier-ignore
    .add(slab(0.62, 0.05, 0.06).translate(0, -0.17, 0.76), wool)
    .add(orb(0.13, 10, 8).translate(0, 0.06, 0.68), {
      tint: "#2f8f5a",
      gloss: 0.6,
    }) // prettier-ignore
    .add(orb(0.1, 10, 8).translate(0, 0.4, 0.42), { tint: "#dfe8ee", gloss: 1 })
    .add(
      rod(0.11, 0.36, 8, 0.02).rotateX(-0.25).translate(0, 0.44, 0.05),
      gold,
    );
  for (const e of [-1, 1]) {
    head
      .add(orb(0.17, 12, 9).translate(e * 0.27, 0.14, 0.44), wool)
      .add(orb(0.085, 9, 7).translate(e * 0.28, 0.15, 0.57), "#14100e")
      .add(orb(0.16, 8, 6).scale(1, 1.3, 0.5).rotateZ(-e * 0.7).translate(e * 0.56, 0.3, 0.02), gold); // prettier-ignore
    for (let k = 0; k < 5; k++) {
      head.add(orb(0.075, 7, 5).translate(e * (0.13 + k * 0.075), 0.35 - (k - 2) ** 2 * 0.014, 0.44 - k * 0.03), wool); // prettier-ignore
      head.add(orb(0.08, 7, 5).translate(e * (0.45 + 0.05 * Math.sin(k)), -0.28 + k * 0.09, 0.3), wool); // prettier-ignore
    }
  }
  for (let k = 0; k < 15; k++) {
    const t = (k / 14 - 0.5) * 3.6;
    head.add(orb(0.13, 7, 5).translate(Math.sin(t) * 0.6, Math.cos(t) * 0.5 + 0.02, -0.12), k % 2 ? wool : gold); // prettier-ignore
  }
  const face = moving(site, head.build());
  // The cloth over both of them, scales in rows, wool along the back
  const cloth = new Clay();
  const LONG = 1.9;
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const hump = 0.16 * Math.sin(t * Math.PI);
    const band = new CylinderGeometry(0.46, 0.5, LONG / 8.2, 14, 1, true, -1.95, 3.9); // prettier-ignore
    band.rotateX(-Math.PI / 2).scale(0.92, 1, 1);
    cloth.add(band.translate(0, 1.0 + hump, -t * LONG), k % 2 ? gold : red);
    cloth.add(orb(0.1, 7, 5).translate(0, 1.5 + hump, -t * LONG), wool);
    for (const e of [-1, 1])
      cloth.add(orb(0.07, 6, 5).translate(e * 0.44, 0.78 + hump, -t * LONG), wool); // prettier-ignore
  }
  cloth.add(new SphereGeometry(0.44, 12, 8).scale(0.92, 0.95, 0.6).translate(0, 1.02, -LONG), red); // prettier-ignore
  cloth.add(bow([[0, 1.2, -LONG - 0.2], [0, 1.4, -LONG - 0.42], [0, 1.72, -LONG - 0.4]], (t) => 0.06 + t * 0.07, 6, 7), wool); // prettier-ignore
  const back = moving(site, cloth.build());
  const leg = new Clay()
    .add(rod(0.085, 0.78, 8, 0.115).translate(0, -0.78, 0), gold)
    .add(orb(0.1, 8, 6).scale(0.9, 0.65, 1.6).translate(0, -0.76, 0.05), "#1c1a1a"); // prettier-ignore
  for (let k = 0; k < 3; k++)
    leg.add(turned([[0.16, 0], [0.11, 0.1]], 9).translate(0, -0.62 + k * 0.2, 0), k % 2 ? wool : red); // prettier-ignore
  const legs = several(site, leg.build(), 4);
  let wild = 0;
  let last = -1;
  const root = new Matrix4();
  site.ticks.push((time, dt, me) => {
    const far = Math.hypot(me.x - x, me.z - z);
    face.visible = back.visible = legs.visible = far < 130;
    if (far > 130) return;
    wild = Math.max(0, wild - dt);
    const fast = wild ? 7.2 : 3.4;
    const beat = time * fast;
    const turn = wild ? Math.sin(time * 1.3) * 1.1 : Math.sin(time * 0.45) * 0.5; // prettier-ignore
    const jump = wild ? Math.max(0, Math.sin(beat * 0.5)) * 0.42 : 0;
    const [cx, cz] = [x + Math.sin(time * 0.6) * 1.5, z + Math.sin(time * 0.43) * 0.9]; // prettier-ignore
    one.position.set(cx, KERB + jump, cz);
    one.rotation.set(-jump * 0.5, turn, 0, "YXZ");
    one.scale.setScalar(1);
    one.updateMatrix();
    root.copy(one.matrix);
    back.position.copy(one.position);
    back.rotation.set(-jump * 0.5, turn + 0.08 * Math.sin(beat * 0.5), 0.05 * Math.sin(beat), "YXZ"); // prettier-ignore
    back.scale.y = 1 + 0.05 * Math.sin(beat);
    face.position
      .set(0.16 * Math.sin(beat * 0.5), 1.42 + 0.14 * Math.sin(beat), 0.42)
      .applyMatrix4(root);
    face.rotation.set(0.24 * Math.sin(beat + 1), turn + 0.42 * Math.sin(beat * 0.5), 0.26 * Math.sin(beat * 0.5 + 0.6), "YXZ"); // prettier-ignore
    for (let k = 0; k < 4; k++) {
      const [e, rear] = [k % 2 ? 1 : -1, k > 1];
      const lift = Math.max(0, Math.sin(beat + (e > 0 ? 0 : Math.PI) + (rear ? 1 : 0))); // prettier-ignore
      one.position.set(e * 0.17, 0.82 + lift * 0.16, rear ? -LONG : -0.05);
      one.rotation.set(-lift * 0.7, 0, 0);
      one.updateMatrix();
      legs.setMatrixAt(k, one.matrix.premultiply(root));
    }
    legs.instanceMatrix.needsUpdate = true;
    // Dong, dong, chang
    const hit = Math.floor(beat / Math.PI);
    if (hit !== last && far < 26 && (wild || hit % 2 === 0)) {
      const loud = (wild ? 0.6 : 0.16) * (1 - far / 26);
      site.stage.sound.play(hit % 4 === 3 ? "gong" : "taiko", loud);
    }
    last = hit;
  });
  const p = spot(site, x, z, 0, 330);
  // The drum on its cart, and those who clap
  const d = { a: 3.6, o: -1.2 };
  p.put(turned([[0.34, 0], [0.52, 0.26], [0.5, 0.56], [0.42, 0.7]], 16), { tint: "#b3201c", gloss: 0.5 }, d.a, 0.6, d.o); // prettier-ignore
  p.put(new CylinderGeometry(0.42, 0.42, 0.02, 16), "#e8dcc0", d.a, 1.31, d.o);
  for (const e of [-1, 1]) p.put(rod(0.04, 0.5, 5), WOOD, d.a + e * 0.32, KERB, d.o); // prettier-ignore
  p.solid(d.a, d.o, 0.5, 0.5, 1.3);
  p.someone(d.a, d.o - 0.85, 0, "play", { kind: "bear" });
  p.someone(d.a + 0.9, d.o + 0.2, -0.6, "lift", { size: 0.72 });
  for (const [a, o, face1] of [
    [-3.6, 1.6, 1.9],
    [-4.2, 0.2, 1.6],
    [-2.8, 3.1, 2.6],
    [2.9, 2.9, -2.5],
  ])
    p.someone(a, o, face1, p.roll() < 0.5 ? "lift" : "greet", { size: p.roll() < 0.4 ? 0.7 : 1 }); // prettier-ignore
  p.egg("liondance", 0, 0.8, 4.2, {
    play: () => {
      wild = 11;
      site.stage.me.act = "dance";
      window.setTimeout(() => {
        if (site.stage.me.act === "dance") site.stage.me.act = null;
      }, 9000);
    },
  });
}

// --- Along the streets ---------------------------------------------------------------------
function streets(site: Place) {
  // Two boxes for letters that the typhoon left like this
  {
    const p = spot(site, centre("plaza").x + 17, 32.2, 0, 340);
    for (const [a, tint] of [
      [-0.34, "#0f7a3f"],
      [0.34, "#c8202a"],
    ] as const) {
      const lean = new Matrix4().makeRotationZ(-0.2);
      const add = (shape: BufferGeometry, coat: Coat | string, x: number, y: number, z: number) => // prettier-ignore
        p.put(shape.applyMatrix4(at(x, y, z)).applyMatrix4(lean), coat, a, KERB, 0); // prettier-ignore
      add(slab(0.5, 0.95, 0.42), { tint, gloss: 0.5 }, 0, 0.72, 0);
      add(new CylinderGeometry(0.25, 0.25, 0.42, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), { tint, gloss: 0.5 }, 0, 1.19, 0); // prettier-ignore
      add(slab(0.34, 0.04, 0.02), "#17181b", 0, 1.02, 0.215);
      add(slab(0.3, 0.16, 0.012), "#f4f2ea", 0, 0.76, 0.215);
      for (const e of [-1, 1]) add(slab(0.06, 0.26, 0.3), "#6d7276", e * 0.18, 0.13, 0); // prettier-ignore
    }
    p.solid(0.1, 0, 0.7, 0.3, 1.4);
    p.egg("mailbox", 0, 0.9, 2.4);
  }
  // Road works, and somebody who never tires of waving
  {
    const p = spot(site, works.x, works.z, 0, 341);
    const [ax, az] = p.s.on(0, 0);
    site.clear.push({ x: ax, z: az, r: 12 });
    for (let k = 0; k < 7; k++) {
      const a = -5.4 + k * 1.8;
      p.put(rod(0.17, 0.62, 10, 0.03), { tint: "#f0581c", gloss: 0.3 }, a, 0.03, 1.5); // prettier-ignore
      p.detail(rod(0.115, 0.14, 10, 0.085), { tint: "#f6f4ee", gloss: 0.5 }, a, 0.26, 1.5); // prettier-ignore
      p.detail(slab(0.4, 0.04, 0.4), DARK, a, 0.02, 1.5);
    }
    // A hole in the road, sand, a sign with an arrow
    p.detail(slab(3.2, 0.03, 1.5), "#17120e", 1.6, 0.015, -0.1);
    p.put(orb(0.9, 12, 7).scale(1.2, 0.55, 0.9), "#a88a5c", 4.6, 0.02, -0.3);
    p.board("施工中", -3.1, 1.05, 0.55, 1.3, 0.8, { back: "#f0a81c", ink: "#17181b", edge: "#17181b", both: true, deep: 0.03 }); // prettier-ignore
    for (const e of [-1, 1]) p.detail(rod(0.03, 1.4, 5), STEEL, -3.1 + e * 0.6, 0, 0.55); // prettier-ignore
    p.board("道路縮減", -3.1, 0.42, 0.55, 1.3, 0.34, { back: "#f0581c", ink: "#ffffff", both: true, deep: 0.03 }); // prettier-ignore
    p.solid(0, 1.5, 5.6, 0.2, 0.7);
    p.solid(-3.1, 0.55, 0.7, 0.1, 1.4);
    // He himself: a helmet, a vest that shines, sunglasses, two flags
    const [dx, dz] = p.s.on(-4.9, 0.5);
    const doll = new Clay()
      .add(slab(0.7, 0.14, 0.5).translate(0, 0.07, 0), "#f0a81c")
      .add(rod(0.17, 0.86, 10, 0.15).translate(0, 0.14, 0), "#1f3a6a")
      .add(
        new SphereGeometry(0.24, 12, 9)
          .scale(1, 1.3, 0.72)
          .translate(0, 1.26, 0),
        { tint: "#f0581c", gloss: 0.4 },
      ) // prettier-ignore
      .add(rod(0.245, 0.07, 12).scale(1, 1, 0.74).translate(0, 1.12, 0), {
        tint: "#f4f4d0",
        gloss: 0.9,
        glow: 0.3,
      }) // prettier-ignore
      .add(rod(0.245, 0.07, 12).scale(1, 1, 0.74).translate(0, 1.32, 0), {
        tint: "#f4f4d0",
        gloss: 0.9,
        glow: 0.3,
      }) // prettier-ignore
      .add(orb(0.15, 12, 9).translate(0, 1.72, 0), "#e8b890")
      .add(
        new SphereGeometry(0.18, 12, 6, 0, TAU, 0, 1.5).translate(
          0,
          1.75,
          -0.01,
        ),
        { tint: "#f2c21c", gloss: 0.7 },
      ) // prettier-ignore
      .add(slab(0.24, 0.06, 0.05).translate(0, 1.73, 0.13), BLACK);
    const man = moving(site, doll.build());
    man.position.set(dx, 0, dz);
    man.rotation.y = Math.PI / 2 + 0.35;
    const arm = new Clay()
      .add(rod(0.055, 0.6, 7, 0.045), { tint: "#f0581c", gloss: 0.4 })
      .add(rod(0.012, 0.75, 4).translate(0, 0.5, 0), WOOD)
      .add(slab(0.46, 0.36, 0.012).translate(0.24, 1.05, 0), { tint: "#d8241c", gloss: 0.3 }); // prettier-ignore
    const arms = several(site, arm.build(), 2);
    site.ticks.push((time, _dt, me) => {
      if (Math.hypot(me.x - dx, me.z - dz) > 120) return;
      man.updateMatrix();
      for (const k of [0, 1]) {
        const e = k ? 1 : -1;
        one.position.set(e * 0.24, 1.44, 0);
        one.rotation.set(0.25, 0, -e * (1.05 + 0.75 * Math.sin(time * 3.1)));
        one.scale.setScalar(1);
        one.updateMatrix();
        arms.setMatrixAt(k, one.matrix.premultiply(man.matrix));
      }
      arms.instanceMatrix.needsUpdate = true;
    });
    p.solid(-4.9, 0.5, 0.35, 0.3, 1.8);
    p.egg("dummy", -4.9, 0.5, 4.2);
  }
  // It has been on its way for a while
  for (const [x, z, turn] of [
    [-117.4, 12, -Math.PI / 2],
    [117.4, -96, Math.PI / 2],
  ] as const) {
    const p = spot(site, x, z, turn, 350);
    const [cx, cz] = p.s.on(0, 6);
    site.clear.push({ x: cx, z: cz, r: 9 });
    for (const a of [-1.9, 1.9]) {
      p.put(slab(0.1, 2.6, 0.1), { tint: "#5a6a70", gloss: 0.5 }, a, 1.46, -0.6); // prettier-ignore
      p.put(slab(0.08, 2.2, 1.3), { tint: "#a8c8d0", gloss: 0.95 }, a, 1.45, 0.05); // prettier-ignore
      p.solid(a, 0, 0.1, 0.65, 2.6);
    }
    p.put(slab(4.1, 0.12, 1.9), { tint: "#eef0ee", gloss: 0.4 }, 0, 2.78, 0.15);
    p.roof(0, 0.15, 2.05, 0.95, 2.7);
    p.put(slab(4, 1.5, 0.05), { tint: "#a8c8d0", gloss: 0.95 }, 0, 1.6, -0.62);
    p.board("busad", 0.75, 1.55, -0.52, 2, 1.25, { back: "#fff", paint: poster, deep: 0.02 }); // prettier-ignore
    p.board("獅城客運　公園站", 0, 3.02, 0.75, 3, 0.4, { back: "#0f5f9e", ink: "#ffffff", deep: 0.05 }); // prettier-ignore
    p.board("將進站 3 分", -1.05, 2.42, 0.9, 1.3, 0.36, { back: "#120a06", ink: "#ff8a1c", both: true, deep: 0.05 }); // prettier-ignore
    p.put(slab(2.4, 0.08, 0.42), WOOD, -0.6, 0.62, -0.3);
    for (const e of [-1, 1]) p.detail(slab(0.08, 0.42, 0.36), STEEL, -0.6 + e, 0.38, -0.3); // prettier-ignore
    p.solid(-0.6, -0.3, 1.2, 0.24, 0.7);
    p.solid(0, -0.62, 2, 0.08, 2.6);
    p.someone(-1.2, -0.24, 0, "sit", { things: having("cap") });
    p.someone(0.6, 0.7, 0.3, "scroll");
    p.someone(1.3, 0.9, -0.5, "stand", { things: having("bag") });
    p.light(0, 0.4, 5, "#e6f0ff", 1);
    p.egg("busstop", 0, 1.1, 2.4);
  }
  // At every crossing, once the little lion turns green
  LINES.slice(1, 5).forEach((x, i) =>
    LINES.slice(1, 5).forEach((z, j) => {
      for (const [dx, dz] of [
        [-8.6, -8.6],
        [8.6, -8.6],
        [8.6, 8.6],
        [-8.6, 8.6],
      ])
        site.eggs.push({
          ...{ id: "greenman", x: x + dx, z: z + dz, reach: 1.7 },
          when: () => {
            const { time } = site.stage;
            return [true, false].some((ns) => {
              const now = lamp(time, i + 1, j + 1, ns);
              return now.lamp === "green" && now.left < 6;
            });
          },
        });
    }),
  );
}
const poster: Painter = (c, w, h) => {
  c.fillStyle = "#ffb020";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#ffd36a";
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    c.beginPath();
    c.moveTo(w * 0.3, h * 0.55);
    c.arc(w * 0.3, h * 0.55, w, a, a + 0.26);
    c.fill();
  }
  c.fillStyle = "#b0541c";
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    c.beginPath();
    c.arc(w * 0.3 + Math.cos(a) * h * 0.27, h * 0.55 + Math.sin(a) * h * 0.27, h * 0.12, 0, TAU); // prettier-ignore
    c.fill();
  }
  c.fillStyle = "#f6cf8a";
  c.beginPath();
  c.arc(w * 0.3, h * 0.55, h * 0.25, 0, TAU);
  c.fill();
  c.fillStyle = "#2a1810";
  for (const e of [-1, 1]) {
    c.beginPath();
    c.arc(w * 0.3 + e * h * 0.1, h * 0.5, h * 0.035, 0, TAU);
    c.fill();
  }
  c.fillRect(w * 0.3 - h * 0.05, h * 0.58, h * 0.1, h * 0.05);
  c.fillStyle = "#7a1c14";
  c.font = `900 ${h * 0.2}px "Noto Sans TC", sans-serif`;
  c.textAlign = "center";
  c.fillText("今天也", w * 0.76, h * 0.42, w * 0.42);
  c.fillText("吼一聲", w * 0.76, h * 0.72, w * 0.42);
};

// --- In the green ---------------------------------------------------------------------------
function creatures(site: Place) {
  const { x, z } = centre("park");
  // The ladies have the square before the pavilion every day
  {
    const p = spot(site, x + 1, z + 15.5, Math.PI, 360);
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 4; k++)
        p.someone((k - 1.5) * 1.7 + r * 0.5, 3 + r * 1.6, Math.PI, "dance", { kind: k % 2 ? "rabbit" : "cat", things: 0, size: 0.93 }); // prettier-ignore
    p.someone(0.2, 0.6, 0, "dance", { kind: "rabbit", things: having("cap") });
    p.put(slab(0.5, 0.72, 0.36), BLACK, 2.6, 0.62, 0.4);
    p.detail(new CylinderGeometry(0.16, 0.16, 0.02, 14).rotateX(Math.PI / 2), "#3a3d42", 2.6, 0.52, 0.59); // prettier-ignore
    p.detail(orb(0.05, 7, 5), { tint: "#5fe4ff", glow: 1 }, 2.6, 0.86, 0.59);
    p.egg("parkdance", 0, 2.6, 4.6, {
      play: () => {
        site.stage.me.act = "dance";
        site.stage.sound.play("win", 0.5);
        window.setTimeout(() => {
          if (site.stage.me.act === "dance") site.stage.me.act = null;
        }, 7000);
      },
    });
  }
  // A bear with a V on his chest, busy with honey
  {
    const p = spot(site, x - 28, z + 26.5, 2.5, 361);
    const fur = { tint: "#1c1918", gloss: 0.25 };
    const y = KERB + 0.04;
    p.put(new SphereGeometry(0.52, 16, 12).scale(1, 1.12, 0.92), fur, 0, y + 0.55, 0); // prettier-ignore
    p.put(new SphereGeometry(0.33, 14, 11).scale(1.05, 0.98, 1), fur, 0, y + 1.32, 0.1); // prettier-ignore
    p.put(orb(0.15, 11, 8).scale(1, 0.8, 1.15), { tint: "#8a6a4a", gloss: 0.2 }, 0, y + 1.24, 0.4); // prettier-ignore
    p.put(orb(0.05, 8, 6).scale(1.3, 0.9, 0.8), { tint: "#0c0a0a", gloss: 0.9 }, 0, y + 1.3, 0.56); // prettier-ignore
    for (const e of [-1, 1]) {
      p.put(orb(0.12, 9, 7).scale(1, 1, 0.55), fur, e * 0.27, y + 1.6, 0.02);
      p.put(orb(0.032, 7, 5), { tint: "#2a1810", gloss: 0.95 }, e * 0.12, y + 1.4, 0.37); // prettier-ignore
      p.put(bow([[e * 0.4, 0.95, 0.1], [e * 0.5, 0.72, 0.42], [e * 0.18, 0.72, 0.6]], (t) => 0.15 - t * 0.03, 7, 8), fur, 0, y, 0); // prettier-ignore
      p.put(orb(0.2, 10, 8).scale(1, 0.85, 1.6), fur, e * 0.36, y + 0.18, 0.5);
      p.put(slab(0.3, 0.07, 0.03).rotateZ(e * 0.72).rotateX(-0.3), "#f4efe2", e * 0.105, y + 0.93, 0.455); // prettier-ignore
    }
    p.put(turned([[0.12, 0], [0.17, 0.1], [0.16, 0.2], [0.1, 0.26], [0.12, 0.3]], 12), { tint: "#d8902c", gloss: 0.7 }, 0, y + 0.62, 0.68); // prettier-ignore
    p.solid(0, 0, 0.6, 0.6, 1.8);
    p.egg("bear", 0, 1.2, 4.4);
    for (const [a, o] of [
      [-2.2, -1.6],
      [1.8, -2],
      [3.1, -0.4],
    ])
      p.plantOf("bamboo", a, o, 0.75);
  }
  // Long tails on the rail of the pavilion
  {
    const p = spot(site, x, z, 0, 362);
    const blue = { tint: "#1f5fc0", gloss: 0.4 };
    for (const [a, o, way] of [
      [3.4, 4.6, 0.6],
      [4.5, 3.4, 1.2],
      [-3.2, 4.9, -0.4],
    ]) {
      const [c, s] = [Math.cos(way), Math.sin(way)];
      const add = (shape: BufferGeometry, coat: Coat | string, y: number, d: number, e = 0) => // prettier-ignore
        p.detail(shape.rotateY(way), coat, a + s * d + c * e, 0.66 + y, o + c * d - s * e); // prettier-ignore
      add(orb(0.12, 11, 8).scale(0.8, 0.9, 1.6), blue, 0.24, 0);
      add(orb(0.078, 10, 7), "#15161c", 0.4, 0.17);
      add(orb(0.07, 8, 6).scale(0.9, 0.9, 1.5), "#15161c", 0.33, 0.11);
      add(rod(0.024, 0.11, 6, 0.005).rotateX(Math.PI / 2), { tint: "#e8361c", gloss: 0.6 }, 0.4, 0.23); // prettier-ignore
      add(orb(0.095, 8, 6).scale(0.85, 0.7, 1.1), "#dfe6ee", 0.17, 0.05);
      add(slab(0.075, 0.016, 0.62).rotateX(0.24), blue, 0.17, -0.44);
      add(slab(0.055, 0.018, 0.09).rotateX(0.24), "#f6f6f2", 0.095, -0.74);
      for (const e of [-1, 1]) {
        add(orb(0.014, 6, 4), { tint: "#ffd23c", gloss: 0.9 }, 0.42, 0.21, e * 0.058); // prettier-ignore
        add(rod(0.009, 0.14, 4), "#e8361c", 0, 0.01, e * 0.035);
      }
    }
    p.egg("magpie", 3.6, 4.4, 3.2);
    p.egg("magpie", -3.2, 5, 3.2);
  }
  // On his way home through the campus
  {
    const campus = centre("campus");
    const p = spot(site, campus.x + 28.5, campus.z + 14, -0.8, 363);
    const coat = { tint: "#a8895a", gloss: 0.2 };
    const y = KERB + 0.05;
    const long = 0.33; // half of him, and how thick he is there
    const thick = (o: number) => 0.13 * Math.sqrt(Math.max(0, 1 - (o / long) ** 2)); // prettier-ignore
    p.put(orb(0.13, 14, 10).scale(1, 1.05, long / 0.13), coat, 0, y + 0.3, 0);
    p.put(orb(0.1, 12, 9).scale(1, 0.94, 1), coat, 0, y + 0.42, 0.37);
    p.put(
      bow(
        [
          [0, 0.3, 0.2],
          [0, 0.4, 0.33],
        ],
        0.085,
        3,
        9,
      ),
      coat,
      0,
      y,
      0,
    );
    p.put(orb(0.045, 9, 7).scale(1.15, 0.8, 1), "#efe6d2", 0, y + 0.385, 0.455);
    p.detail(orb(0.014, 6, 5), "#8a4a3a", 0, y + 0.405, 0.5);
    for (const e of [-1, 1]) {
      p.detail(orb(0.042, 7, 5).scale(1, 1.1, 0.5), "#3a2c1c", e * 0.065, y + 0.51, 0.34); // prettier-ignore
      p.detail(orb(0.017, 6, 5), { tint: "#d8e85a", gloss: 1, glow: 0.7 }, e * 0.04, y + 0.435, 0.455); // prettier-ignore
      p.detail(slab(0.012, 0.09, 0.02).rotateX(-0.6), "#f4eedc", e * 0.022, y + 0.485, 0.43); // prettier-ignore
      p.detail(slab(0.012, 0.09, 0.02).rotateX(-0.6), "#3a2c1c", e * 0.042, y + 0.48, 0.425); // prettier-ignore
      for (const o of [0.2, -0.2]) {
        p.detail(rod(0.026, 0.24, 7, 0.042), coat, e * 0.075, y, o + e * 0.03);
        p.detail(orb(0.034, 7, 5).scale(1, 0.7, 1.4), coat, e * 0.075, y + 0.02, o + e * 0.03 + 0.015); // prettier-ignore
      }
    }
    p.detail(bow([[0, 0.32, -0.28], [0, 0.24, -0.46], [0, 0.3, -0.64], [0, 0.4, -0.7]], 0.032, 9, 7), coat, 0, y, 0); // prettier-ignore
    for (let k = 0; k < 3; k++)
      p.detail(orb(0.036, 7, 5).scale(1, 1, 0.5), "#4a3418", 0, y + 0.25 + k * 0.045, -0.5 - k * 0.075); // prettier-ignore
    // His spots, in rows along his back
    for (const row of [-1.5, -0.95, -0.4, 0.4, 0.95, 1.5])
      for (let k = 0; k < 8; k++) {
        const o = (k - 3.5) * 0.074 + 0.02 * Math.sin(row * 9);
        const r = thick(o);
        p.detail(orb(0.021, 6, 4).scale(0.7, 0.7, 1.45), "#4a3418", Math.sin(row) * r, y + 0.3 + Math.cos(row) * r * 1.05, o); // prettier-ignore
      }
    // A sign for whoever drives past
    const s = spot(site, campus.x + 33.4, campus.z + 22, Math.PI / 2, 364);
    s.detail(rod(0.035, 2.7, 6), STEEL, 0, KERB, 0);
    s.board("wildcat", 0, 2.45, 0.05, 0.95, 0.95, { back: "#f2b52c", paint: wildcat, both: true, deep: 0.02 }); // prettier-ignore
    s.board("石虎出沒", 0, 1.78, 0.05, 0.95, 0.3, { back: "#f2b52c", ink: "#17181b", both: true, deep: 0.02 }); // prettier-ignore
    p.egg("leopardcat", 0, 0.6, 3.6);
  }
}
const wildcat: Painter = (c, w, h) => {
  c.fillStyle = "#f2b52c";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "#17181b";
  c.lineWidth = w * 0.045;
  c.strokeRect(w * 0.06, w * 0.06, w * 0.88, h * 0.88);
  c.fillStyle = "#17181b";
  c.beginPath();
  c.ellipse(w * 0.46, h * 0.56, w * 0.22, h * 0.1, 0, 0, TAU);
  c.ellipse(w * 0.72, h * 0.44, w * 0.1, h * 0.09, 0, 0, TAU);
  c.fill();
  for (const x of [0.29, 0.37, 0.56, 0.64])
    c.fillRect(w * x, h * 0.58, w * 0.045, h * 0.2);
  for (const x of [0.66, 0.76]) {
    c.beginPath();
    c.arc(w * x, h * 0.35, w * 0.03, 0, TAU);
    c.fill();
  }
  c.lineWidth = w * 0.045;
  c.beginPath();
  c.moveTo(w * 0.26, h * 0.54);
  c.quadraticCurveTo(w * 0.12, h * 0.5, w * 0.16, h * 0.3);
  c.stroke();
};

// What keeps every machine in Taiwan running
function guardian(site: Place) {
  const { x, z } = centre("cloud");
  const p = spot(site, x + 10.5, z + 15.4, 0, 370);
  p.block(0, 0, 0.42, 0.42, KERB, 2.1, { tint: "#2a2d33", grain: "iron" });
  p.detail(slab(0.76, 1.84, 0.02), BLACK, 0, 1.12, 0.43);
  const roll = dice(12);
  for (let k = 0; k < 11; k++) {
    p.detail(slab(0.7, 0.11, 0.015), { tint: "#3a3f47", gloss: 0.5 }, 0, 0.36 + k * 0.155, 0.445); // prettier-ignore
    for (let n = 0; n < 4; n++)
      p.detail(orb(0.013, 5, 4), { tint: roll() < 0.8 ? "#4aff8a" : "#ffb020", glow: 1 }, 0.14 + n * 0.055, 0.36 + k * 0.155, 0.457); // prettier-ignore
  }
  // The bag: green, always green
  p.put(new SphereGeometry(0.2, 12, 9).scale(0.95, 1.25, 0.5), { tint: "#1f9a3f", gloss: 0.75 }, 0, 2.4, 0.05); // prettier-ignore
  p.detail(slab(0.38, 0.05, 0.03), { tint: "#1a8a36", gloss: 0.7 }, 0, 2.65, 0.05); // prettier-ignore
  p.board("聽話", 0, 2.42, 0.165, 0.24, 0.2, { back: "#fff6d8", ink: "#c0261c", deep: 0.005 }); // prettier-ignore
  p.board("機房重地　請勿打擾", 0, 0.24, 0.455, 0.7, 0.12, { back: "#f2c21c", ink: "#17181b", deep: 0.01 }); // prettier-ignore
  p.solid(0, 0, 0.45, 0.45, 2.2);
  p.egg("snack", 0, 1, 2.6);
}

function telescope(site: Place, coast: Coast) {
  const p = spot(site, -234.4, 26, -Math.PI / 2, 380);
  p.put(rod(0.1, 1.15, 10, 0.07), { tint: "#5a6a70", gloss: 0.6 }, 0, KERB, 0);
  p.put(slab(0.5, 0.3, 0.44).rotateX(-0.08), { tint: "#2f6fa0", gloss: 0.6 }, 0, 1.45, 0); // prettier-ignore
  for (const e of [-1, 1]) {
    p.put(rod(0.1, 0.32, 12, 0.12).rotateX(Math.PI / 2 - 0.08), { tint: "#2f6fa0", gloss: 0.6 }, e * 0.13, 1.47, 0.16); // prettier-ignore
    p.detail(orb(0.09, 9, 6).scale(1, 1, 0.3), { tint: "#0c1418", gloss: 1 }, e * 0.13, 1.5, 0.47); // prettier-ignore
  }
  p.board("看龜山島", 0, 1.08, -0.13, 0.62, 0.2, { turn: Math.PI, back: "#f4f1e6", ink: "#1f4f7a", deep: 0.02 }); // prettier-ignore
  p.solid(0, 0, 0.25, 0.25, 1.6);
  p.egg("turtle", 0, -0.9, 2, {
    play: () => {
      const { stage } = site;
      coast.look(stage.time + 1.5);
      stage.show(new Vector3(-905, 46, 190), new Vector3(-1560, 66, 160), 14);
    },
  });
}

// Whoever has no garage has chairs
export function placeKept(site: Place, x: number, z: number, turn: number) {
  const p = spot(site, x, z, turn, Math.round(Math.abs(x * 7 + z)));
  const chair = (a: number, o: number, tint: string) => {
    p.put(slab(0.44, 0.05, 0.42), { tint, gloss: 0.45 }, a, 0.44, o);
    p.put(slab(0.44, 0.5, 0.04).rotateX(-0.14), { tint, gloss: 0.45 }, a, 0.72, o - 0.23); // prettier-ignore
    for (const [
      da,
      dz,
    ] of [[-0.18, 0.17], [0.18, 0.17], [-0.18, -0.17], [0.18, -0.17]]) // prettier-ignore
      p.detail(rod(0.022, 0.44, 5), { tint, gloss: 0.4 }, a + da, 0, o + dz);
  };
  chair(-1.4, 0, "#c8261c");
  chair(1.5, 0.1, "#1f6ab8");
  p.put(rod(0.2, 0.34, 11, 0.26), "#8a4a2c", 0.2, 0, 0.1);
  p.detail(orb(0.3, 9, 7).scale(1, 0.9, 1), "#3f7a34", 0.2, 0.5, 0.1);
  p.board("請勿停車", 0.2, 0.86, 0.34, 0.72, 0.28, { back: "#fbf6e6", ink: "#c0261c", both: true, deep: 0.01 }); // prettier-ignore
  p.solid(0, 0, 1.9, 0.35, 0.9);
  p.egg("chair", 0, 0, 3.4);
}

// Popped, and back again once nobody looks
export function balloonWall(site: Place, p: Spot, tints: string[]) {
  const mesh = several(
    site,
    new Clay()
      .add(orb(0.16, 10, 8).scale(1, 1.18, 0.9), {
        tint: "#ffffff",
        gloss: 0.75,
      }) // prettier-ignore
      .build(),
    55,
  );
  mesh.castShadow = false;
  const gone = new Map<number, number>();
  const hang = (k: number) => {
    const [i, j] = [k % 11, Math.floor(k / 11)];
    const [x, z] = p.s.on((i - 5) * 0.4, -2);
    one.position.set(x, 0.95 + j * 0.36, z);
    one.rotation.set(0, p.s.turn, 0);
    one.scale.setScalar(gone.has(k) ? 1e-4 : 1);
    one.updateMatrix();
    mesh.setMatrixAt(k, one.matrix);
  };
  for (let k = 0; k < 55; k++) {
    hang(k);
    mesh.setColorAt(k, new Color(tints[(k * 7 + (k % 11)) % tints.length]));
  }
  site.ticks.push((time) => {
    for (const [k, back] of gone)
      if (time > back) {
        gone.delete(k);
        hang(k);
        mesh.instanceMatrix.needsUpdate = true;
      }
  });
  return () => {
    for (let n = 0; n < 3; n++)
      window.setTimeout(() => {
        const k = Math.floor(Math.random() * 55);
        gone.set(k, site.stage.time + 9);
        hang(k);
        mesh.instanceMatrix.needsUpdate = true;
        site.stage.sound.play("pop");
        site.stage.shake(0.08);
      }, n * 380);
  };
}
export function makeEggs(site: Place, coast: Coast) {
  lanterns(site, -226, -34);
  dog(site, -77.6, -134.6);
  lionDance(site, blockAt(2) + 1.5, blockAt(0) + 21);
  streets(site);
  creatures(site);
  guardian(site);
  telescope(site, coast);
  // By the sea and below the hills: what is only there now and then
  for (let k = -6; k <= 6; k++)
    site.eggs.push({
      ...{ id: "train", x: k * 32, z: -218, reach: 20 },
      when: () => Math.abs(coast.train() - k * 32) < 110,
    });
  for (const x of [-128, -45, 46, 122])
    site.eggs.push({
      ...{ id: "squid", x, z: 224, reach: 15 },
      when: () => Math.abs(site.stage.hour - 2) < 0.5,
    });
  for (const x of [-190, -90, 8, 84, 180])
    site.eggs.push({ id: "tetra", x, z: 224, reach: 5 });
  site.eggs.push({
    ...{ id: "moon", x: 0, z: 0, reach: Infinity },
    when: () => Math.abs(site.stage.hour - 2) < 0.25 && site.stage.sees(),
  });
  // What only the rain brings (rain.ts)
  const { stage, solids } = site;
  site.eggs.push({
    ...{ id: "shelter", x: 0, z: 0, reach: Infinity },
    when() {
      const { x, y, z, ride } = stage.me;
      return stage.weather.rain > 0.5 && !ride && solids.roofed(x, y, z);
    },
  });
  site.eggs.push({
    ...{ id: "raincoats", x: 0, z: 0, reach: Infinity },
    when() {
      if (stage.weather.rain < 0.75) return false;
      const { x, z } = stage.me.ride ?? stage.me;
      const close = (one: { x: number; z: number }) =>
        Math.hypot(one.x - x, one.z - z) < 20;
      return stage.riders.filter(close).length > 1;
    },
  });
  const away = new Vector3(); // from the sun, where the middle of the bow is
  site.eggs.push({
    ...{ id: "rainbow", x: 0, z: 0, reach: Infinity },
    when: () =>
      stage.weather.bow > 0.5 &&
      stage.sees(away.copy(shared.uSunWay.value).negate(), 0.62),
  });
}
