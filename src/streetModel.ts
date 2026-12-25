import {
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import type { Camera, IUniform, Ray, Texture } from "three";
import { HAIRS, hairs, loadStreet } from "./streetParts";
import type { Part, Range, Street } from "./streetParts";
import {
  BODY_FRAGMENT,
  BODY_VERTEX,
  BONES,
  EYE_FRAGMENT,
  EYE_VERTEX,
  HALO_FRAGMENT,
  HALO_VERTEX,
  LIFT_FRAGMENT,
  LIFT_VERTEX,
  LONG,
  STEP,
} from "./streetShaders";
import {
  at,
  ball,
  Clay,
  clamp,
  ease,
  flock,
  limb,
  mix,
  plate,
  polygon,
  pop,
  TAU,
  toy,
  v3,
} from "./worldKit";
import type { Coat, Depot, Hit, Model, Shop } from "./worldKit";

// The toolbox street: four animals and their shops, sculpted and lit offline
// by scripts/street and brought to life here. One draw per shop for the set,
// one for its animal, thin shells of fur on top, eyes that follow the visitor,
// lamps that come on one shop after another. On a wide screen the whole street
// stands on its box; on a narrow one a finger walks along it, shop by shop.

// Bones, in the order of scripts/street/cast.py: one for what never moves,
// four for each animal (body, head, arm, tail), then these
const FLOOR = 17; // the first of the four shops
const REEL = 21;
const PIN = 22;
const EARTH = 23;
const JOINTS = 4;

const WIDE = 10.95; // units across: the whole street
const NARROW = 2.74; // … and one shop
const FLASH = 9; // the "shop" of a lamp that only the camera lights

// --- Building ---------------------------------------------------------------
function build(
  { keep, coarse }: Shop,
  { range, people, halos }: Street,
  parts: Part[],
  tufts: Texture,
) {
  const street = new Group();
  const bones = Array.from({ length: BONES }, () => new Matrix4());
  const gaze = people.map(() => new Vector4());
  const uniforms = {
    uBones: { value: bones },
    uMid: { value: -1000 },
    uTime: { value: 0 },
    uSun: { value: 0 },
    uFlash: { value: 0 },
    uCue: { value: 99 },
    uPower: { value: new Vector4() },
    uAir: { value: new Vector4() },
    uScale: { value: 1 },
  };
  const add = (mesh: Mesh, order: number) => {
    // Bones move it where its own bounds know nothing about
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    street.add(mesh);
    return mesh;
  };

  const slices: { mesh: Mesh; shop: number }[] = [];
  const layers = coarse ? 9 : 14;
  for (const { facts, index, attributes, day, lamps } of parts) {
    const isSet = facts.name === "set";
    const own: Record<string, IUniform> = {
      ...uniforms,
      uDay: { value: day },
      uLamps: { value: lamps },
      uReach: { value: new Vector2(...range) },
      uLow: { value: new Vector3(...facts.low) },
      uSize: { value: new Vector3(...facts.size) },
    };
    const skin = keep(
      new ShaderMaterial({
        vertexShader: BODY_VERTEX,
        fragmentShader: BODY_FRAGMENT,
        defines: isSet ? { BOTH: 1 } : {}, // leaves and awnings
        side: isSet ? DoubleSide : FrontSide,
        uniforms: own,
      }),
    );
    const coat = keep(
      new ShaderMaterial({
        vertexShader: BODY_VERTEX,
        fragmentShader: BODY_FRAGMENT,
        defines: { FUR: 1, LAYERS: `${layers}.0` },
        uniforms: {
          ...own,
          uHairs: { value: tufts },
          uFur: { value: isSet ? 0.075 : 0.05 },
          // So many hairs side by side in one unit
          uTile: { value: ((isSet ? 52 : 86) / HAIRS) * facts.across },
        },
        transparent: true,
        depthWrite: false,
      }),
    );
    const slice = (
      geometry: BufferGeometry,
      [start, count]: Range,
      material: ShaderMaterial,
      which: number,
    ) => {
      if (!count) return;
      for (const [name, attribute] of Object.entries(attributes))
        geometry.setAttribute(name, attribute);
      geometry.setIndex(index);
      geometry.setDrawRange(start, count);
      const mesh = add(
        new Mesh(keep(geometry), material),
        +(material === coat),
      );
      slices.push({ mesh, shop: which });
    };
    facts.groups.forEach((part, i) =>
      slice(new BufferGeometry(), part, skin, i),
    );
    facts.coats.forEach((part, i) => {
      const geometry = new InstancedBufferGeometry();
      geometry.instanceCount = layers;
      slice(geometry, part, coat, i);
    });
  }

  // Many of one shape, told apart by a few numbers each
  const copies = (
    shape: BufferGeometry,
    count: number,
    numbers: Record<string, number[]>,
  ) => {
    const geometry = keep(new InstancedBufferGeometry());
    geometry.setAttribute("position", shape.getAttribute("position"));
    geometry.setIndex(shape.getIndex());
    geometry.instanceCount = count;
    for (const [name, list] of Object.entries(numbers))
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(
          new Float32Array(list),
          list.length / count,
        ),
      );
    return geometry;
  };
  const eyes = people.flatMap(({ eyes, eye, iris, lid }, i) =>
    eyes.map((spot) => ({
      spot: [...spot.slice(0, 3), eye[0]],
      ahead: [...spot.slice(3), eye[1]],
      tint: [...iris, 2 + i * JOINTS],
      lid: [...lid, i],
    })),
  );
  add(
    new Mesh(
      copies(new SphereGeometry(1, 28, 20), eyes.length, {
        spot: eyes.flatMap(({ spot }) => spot),
        ahead: eyes.flatMap(({ ahead }) => ahead),
        tint: eyes.flatMap(({ tint }) => tint),
        lid: eyes.flatMap(({ lid }) => lid),
      }),
      keep(
        new ShaderMaterial({
          vertexShader: EYE_VERTEX,
          fragmentShader: EYE_FRAGMENT,
          uniforms: { ...uniforms, uGaze: { value: gaze } },
        }),
      ),
    ),
    0,
  );

  const [x, y, z] = people[0].neck;
  const lights = [
    ...halos,
    [x + 0.2, y - 0.02, z + 0.62, 2.6, 235, 242, 255, FLASH, 1, 0.5],
  ];
  const glow = {
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  };
  add(
    new Mesh(
      copies(new PlaneGeometry(1, 1), lights.length, {
        spot: lights.flatMap((light) => light.slice(0, 4)),
        tint: lights.flatMap((light) => [
          ...light.slice(4, 7).map((byte) => byte / 255),
          light[7],
        ]),
        hang: lights.flatMap((light) => light.slice(8)),
      }),
      keep(
        new ShaderMaterial({
          vertexShader: HALO_VERTEX,
          fragmentShader: HALO_FRAGMENT,
          uniforms,
          ...glow,
        }),
      ),
    ),
    3,
  );
  const lift = add(
    new Mesh(
      keep(new PlaneGeometry(12.4, 2.6)),
      keep(
        new ShaderMaterial({
          vertexShader: LIFT_VERTEX,
          fragmentShader: LIFT_FRAGMENT,
          uniforms: {
            uColor: { value: new Color("#4aa8ff").convertLinearToSRGB() },
            uSun: uniforms.uSun,
          },
          depthTest: false,
          ...glow,
        }),
      ),
    ),
    -1,
  );
  lift.position.set(0, -0.34, 1.2);
  return { street, bones, gaze, uniforms, slices };
}

// What flies out of each shop when it is touched: play buttons, brackets of
// code, dots of paint, map pins
async function confetti(shop: Depot, street: Group) {
  const candy = shop.keep(toy());
  const swarm =
    (count: number, make: (coat: Coat) => Clay) => async (tint: string) => {
      await shop.breathe();
      const { mesh, ...rest } = flock(
        shop,
        make({ tint, gloss: 0.9, glow: 0.4 }).build(),
        candy,
        count,
      );
      mesh.renderOrder = 2;
      street.add(mesh);
      return rest;
    };
  const play = polygon([
    [-0.5, -0.62],
    [0.66, 0],
    [-0.5, 0.62],
  ]);
  const bracket = (side: number) =>
    swarm(9, (coat) =>
      new Clay()
        .add(limb(v3(side * 0.34, 0.62, 0), v3(side * -0.34, 0, 0), 0.15), coat)
        .add(
          limb(v3(side * -0.34, 0, 0), v3(side * 0.34, -0.62, 0), 0.15),
          coat,
        ),
    );
  const pin = swarm(7, (coat) =>
    new Clay()
      .add(ball(0.5), coat, at(0, 0.3, 0))
      .add(limb(v3(0, 0.12, 0), v3(0, -0.72, 0), 0.4, 0.03), coat)
      .add(ball(0.2), { tint: "#ffffff", glow: 0.4 }, at(0, 0.32, 0.4)),
  );
  const kinds = [
    ["#ff5a48", "#ffc83d"].map(
      swarm(9, (coat) => new Clay().add(plate(play, 0.22, 0.08, 4), coat)),
    ),
    [bracket(1)("#6fe3ff"), bracket(-1)("#ffc83d")],
    ["#2f7bff", "#ff7a2e", "#ffc83d", "#3ccb6c"].map(
      swarm(5, (coat) => new Clay().add(ball(0.55), coat)),
    ),
    ["#ff5a36", "#3d97ff"].map(pin),
  ];
  return Promise.all(kinds.map((swarms) => Promise.all(swarms)));
}

// A jump with a wind-up: how high, and how tall it is just then
function hop(t: number, height: number): [number, number] {
  if (t < 0 || t > 1.3) return [0, 1];
  if (t < 0.14) return [0, 1 - 0.1 * ease(t / 0.14)];
  if (t < 0.56) {
    const k = (t - 0.14) / 0.42;
    return [height * 4 * k * (1 - k), 1 + 0.07 * Math.sin(Math.PI * k)];
  }
  const k = t - 0.56;
  return [0, 1 - 0.13 * Math.exp(-7 * k) * Math.cos(22 * k)];
}

// --- Life -------------------------------------------------------------------
export async function createStreet(
  shop: Depot,
  element: HTMLElement,
): Promise<Model> {
  const { coarse, breathe, keep } = shop;
  const loaded = await loadStreet(shop);
  const { people, floors, machines } = loaded.street;
  const tufts = await hairs(shop);
  await breathe();
  const { street, bones, gaze, uniforms, slices } = build(
    shop,
    loaded.street,
    loaded.parts,
    tufts,
  );
  const thrown = await confetti(shop, street);
  const group = new Group();
  group.add(street);

  const phone = window.matchMedia("(max-width: 47.5em)");
  const last = people.length - 1;
  const spot = (place: readonly number[]) => new Vector3().fromArray(place);
  const actors = people.map(({ neck, tail, feet, arm, face }, i) => ({
    neck: spot(neck),
    tail: spot(tail),
    feet: spot(feet),
    arm: arm && spot(arm),
    facing: Math.atan2(face[0], face[2]),
    // Where things fly out: the camera, the laptop, the pointer, the pictures
    spout: spot(neck)
      .addScaledVector(spot(face), [0.62, 0.6, 0.2, 0.55][i])
      .add([v3(0, 0, 0), v3(0.2, 0, 0), v3(0.62, 0.3, -0.1), v3(0, 0, 0)][i])
      .multiply(v3(1, 1, 1 / LONG)),
    since: 99, // it was touched so many seconds ago
    yaw: 0,
    pitch: 0,
    blink: 1.5 + i * 0.9, // seconds to the next one
    glance: 0,
    bored: 2 + i,
    wide: 0,
    power: 0,
  }));
  const ground = floors.map(spot);
  // Where to stop in front of a shop so that its owner is in the picture
  const stops = ground.map(({ x }, i) => x + (actors[i].feet.x - x) * 0.3);
  const reel = spot(machines.reel);
  const pin = spot(machines.pin);
  const earth = spot(machines.earth);
  const axle = v3(Math.sin(0.13), 0, Math.cos(0.13)); // its shop's own angle

  let time = 0;
  let born = -1; // when the lights were switched on
  let active = -1; // the shop the visitor is at
  let eye: Camera | null = null;
  let reelTurn = 0;
  let reelSpeed = 0.35;
  let earthTurn = 0;
  let earthSpeed = 0.25;
  // On a narrow screen: the shop in the middle, the one it is going to
  let walk = 0;
  let goal = 0;
  let left = 0; // the one the finger started from
  let pace = 0;
  let guided = 0; // seconds left of the first walk along the street

  // --- Who is under the pointer? Found on the screen, where the long lens
  // has already put everything
  const probe = new Vector3();
  const flatten = (point: Vector3, out: Vector2) => {
    const { elements } = eye!.projectionMatrix;
    point.applyMatrix4(eye!.projectionMatrix);
    return out.set((point.x * elements[5]) / elements[0], point.y);
  };
  const shown = (x: number, y: number, z: number, out: Vector2) => {
    probe
      .set(x, y, z)
      .applyMatrix4(street.matrixWorld)
      .applyMatrix4(eye!.matrixWorldInverse);
    const mid = uniforms.uMid.value;
    probe.z = mid + (probe.z - mid) / LONG;
    return flatten(probe, out);
  };
  const aimed = (ray: Ray, out: Vector2) =>
    flatten(ray.at(1000, probe).applyMatrix4(eye!.matrixWorldInverse), out);
  const aim = new Vector2();
  const a = new Vector2();
  const b = new Vector2();
  function find(ray: Ray): Hit | null {
    if (!eye) return null;
    aimed(ray, aim);
    let best = -1;
    let near = 0.42;
    actors.forEach(({ feet, neck }, i) => {
      const tall = neck.y - feet.y + 0.12;
      shown(feet.x, feet.y + 0.2, feet.z, a);
      shown(neck.x, neck.y + 0.32, neck.z, b).sub(a);
      const unit = b.length() / tall;
      const up = clamp(aim.clone().sub(a).dot(b) / b.lengthSq());
      const far = b.multiplyScalar(up).add(a).distanceTo(aim) / unit;
      if (far < near) {
        near = far;
        best = i;
      }
    });
    if (best >= 0) return { part: people[best].name, key: best };
    const under = ground.findIndex(({ x }) => {
      shown(x - STEP / 2, -0.25, 1.5, a);
      shown(x + STEP / 2, 2.3, -0.2, b);
      return aim.x > a.x && aim.x < b.x && aim.y > a.y && aim.y < b.y;
    });
    return under < 0 ? null : { part: "shop", key: under };
  }

  // The page marks the way to this shop's tools
  function attend(index: number) {
    if (index === active) return;
    active = index;
    element.dataset.shop = `${index}`;
  }

  // Everyone has a number to show
  function perform(index: number) {
    attend(index);
    goal = index;
    actors[index].since = 0;
    if (index === 0) reelSpeed = 9;
    else if (index === 2) uniforms.uCue.value = -0.25;
    else if (index === 3) earthSpeed = 5;
  }
  // … also when the visitor points at the sign of a shop, below the street
  const onCall = (event: Event) => {
    const index = (event as CustomEvent<number>).detail;
    if (born >= 0 && actors[index].since > 1.6) perform(index);
  };
  element.addEventListener("w3call", onCall);
  keep({ dispose: () => element.removeEventListener("w3call", onCall) });

  // --- Moving bones: turned and stretched about a joint, on top of another
  const m = new Matrix4();
  const back = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const s = new Vector3();
  function pose(
    bone: number,
    base: number,
    joint: Vector3,
    turn: readonly [number, number, number] | null,
    up = 0,
    tall = 1,
    wide = tall,
  ) {
    if (turn) q.setFromEuler(e.set(...turn, "YXZ"));
    m.compose(probe.copy(joint).setY(joint.y + up), q, s.set(wide, tall, wide));
    m.multiply(back.makeTranslation(-joint.x, -joint.y, -joint.z));
    bones[bone].multiplyMatrices(bones[base], m);
  }

  return {
    group,
    get span() {
      return phone.matches ? NARROW : WIDE;
    },
    get tall() {
      return phone.matches ? undefined : 3.95;
    },
    get reach() {
      return phone.matches ? 99 : 0.3;
    },
    pitch: 0.2,
    find,
    tap: (hit) => perform(hit ? hit.key : (active + 1) % people.length),
    enter() {
      if (born >= 0) return;
      born = time;
      if (!phone.matches) return;
      walk = 2.4;
      goal = 0;
      guided = 2.6;
    },
    // On a narrow screen a drag walks along the street and ends at a shop
    glide(turn, speed, dt, held) {
      if (!phone.matches) return null;
      const angle = (3.4 / NARROW) * STEP; // of a drag as long as a shop is wide
      if (held) {
        guided = 0;
        const move = -turn / angle - walk;
        walk += move * (walk * move < 0 || (walk - last) * move > 0 ? 0.3 : 1);
        pace = -speed / angle;
        // A flick goes one shop on, a long pull as far as it was pulled
        const here = Math.round(walk);
        const flung = Math.round(walk + pace * 0.22);
        goal = clamp(
          Math.abs(here - left) > 1 ? here : clamp(flung, left - 1, left + 1),
          0,
          last,
        );
      } else {
        left = goal;
        guided -= dt;
        walk += (goal - walk) * (1 - Math.exp(-dt * (guided > 0 ? 2.1 : 8.5)));
      }
      return -walk * angle;
    },
    tick({ time: now, dt, camera, lean, pointer, p }) {
      const narrow = phone.matches;
      time = now;
      eye = camera;
      const age = born < 0 ? 0 : now - born;
      const from = clamp(Math.floor(walk), 0, last - 1);
      const ahead = narrow ? mix(stops[from], stops[from + 1], walk - from) : 0;
      street.position.set(-ahead, narrow ? -1.12 : -1.32, 0);
      if (narrow)
        group.rotation.y = clamp((walk - goal) * 0.12, -0.12, 0.12) - p * 0.1;
      group.updateMatrixWorld(true);
      uniforms.uTime.value = now;
      uniforms.uScale.value = group.matrixWorld.getMaxScaleOnAxis();
      uniforms.uMid.value = probe
        .setFromMatrixPosition(group.matrixWorld)
        .applyMatrix4(camera.matrixWorldInverse).z;
      uniforms.uSun.value = ease(clamp(age * 1.6 + 0.25));
      uniforms.uCue.value += dt;
      const flash = actors[0].since - 0.36;
      uniforms.uFlash.value = flash > 0 ? Math.exp(-flash * 9) * 1.5 : 0;

      for (const { mesh, shop: own } of slices)
        mesh.visible =
          !narrow ||
          own > last ||
          Math.abs(ground[own].x - ahead) < STEP * 1.45;
      const hit = pointer && !narrow ? find(pointer) : null;
      if (narrow) attend(clamp(Math.round(walk), 0, last));
      else if (hit) attend(hit.key);
      if (pointer) aimed(pointer, aim);

      const quick = 1 - Math.exp(-dt * 7);
      actors.forEach((actor, i) => {
        const first = 1 + i * JOINTS;
        const floor = FLOOR + i;
        const { neck, feet, tail, arm, facing } = actor;
        // Shops rise from left to right, then their lamps flicker on: once or
        // twice, far from the three times in a second that can hurt (WCAG 2.3.1)
        const start = narrow ? 0.1 : 0.12 + i * 0.16;
        const lit = clamp((age - start - 0.42) * 5);
        const spark = lit < 1 && Math.sin(age * 44 + i) < 0 ? 0.25 : 1;
        const want = active === i ? 1.25 : active < 0 ? 1 : 0.88;
        actor.power +=
          (lit * spark * want - actor.power) *
          Math.min(1, dt * (lit < 1 ? 40 : 6));
        uniforms.uPower.value.setComponent(i, actor.power);
        pose(
          floor,
          0,
          ground[i],
          [0, 0, 0],
          0,
          pop((age - start) * 0.95) + 1e-3,
        );

        const before = actor.since;
        actor.since += dt;
        const t = actor.since;
        const busy = t < 1.9;
        const go = [0.36, 0.2, 0.3, 0.3][i];
        for (const some of thrown[i]) {
          if (before < go && t >= go)
            some.throw(actor.spout, coarse ? 3 : 4, {
              speed: 0.9,
              up: 2.3,
              size: 0.085,
              long: 1.5,
            });
          some.tick(dt, -3.4);
        }
        const high = i === 1 ? 0.05 : 0.17;
        const [up, squash] = hop(t, high);
        uniforms.uAir.value.setComponent(i, clamp((up / high) * 1.6));
        const breath = Math.sin(now * 1.9 + i * 1.7);
        const tall = squash * (1 + breath * 0.006);
        const sway = Math.sin(now * 0.9 + i) * 0.008;
        pose(first, floor, feet, [0, 0, sway], up, tall, 1 / Math.sqrt(tall));

        // Where it looks: at the pointer, at its work, or about
        actor.bored -= dt;
        if (actor.bored < 0) {
          actor.glance = Math.sin(now * 3.1 + i * 2.3) * 0.5;
          actor.bored = 1.6 + ((now * 1.3 + i) % 2.4);
        }
        let yaw = coarse ? actor.glance : lean.x * 0.5 - facing;
        let pitch = coarse ? 0.02 : lean.y * 0.22;
        if (busy && i === 1) [yaw, pitch] = [0.24, 0.3];
        else if (busy && i === 2) [yaw, pitch] = [0.75, -0.12];
        else if (pointer && !narrow) {
          shown(neck.x, neck.y + 0.25, neck.z, a);
          const unit = shown(neck.x, neck.y + 1.25, neck.z, b).y - a.y;
          yaw = Math.atan2((aim.x - a.x) / unit, 1.5) - facing;
          pitch = -Math.atan2((aim.y - a.y) / unit, 2.2);
        }
        actor.yaw += (clamp(yaw, -0.72, 0.72) - actor.yaw) * quick;
        actor.pitch += (clamp(pitch, -0.3, 0.34) - actor.pitch) * quick;
        const nod = busy && i === 1 ? Math.sin(t * 21) * 0.02 : 0;
        const tilt = Math.sin(now * 1.1 + i * 2) * 0.02 - actor.yaw * 0.06;
        pose(first + 1, first, neck, [
          actor.pitch * 0.75 + nod,
          actor.yaw * 0.72,
          tilt,
        ]);
        if (!arm) bones[first + 2].copy(bones[first]);
        else if (i === 1) {
          // The shoulders hop while the paws stay on the desk, 0.4 ahead and
          // 0.12 below; typing lifts them, never into the keys or the lid
          const drop = 0.12 + up + (tall - 1) * (arm.y - feet.y);
          const turn = Math.atan2(drop, 0.4) - Math.atan2(0.12, 0.4);
          const far = Math.hypot(drop, 0.4) / Math.hypot(0.12, 0.4);
          const long = Math.min(1, far) * 0.97;
          const type = busy ? Math.abs(Math.sin(t * 17)) * 0.07 : 0;
          pose(
            first + 2,
            first,
            arm,
            [turn - type - 0.015, 0, 0],
            0,
            long / tall,
            long * Math.sqrt(tall),
          );
        } else {
          const wave = busy ? Math.exp(-t * 0.65) : 0;
          pose(first + 2, first, arm, [
            0,
            Math.sin(t * 4.4) * 0.16 * wave + breath * 0.012,
            Math.sin(t * 6.6) * 0.1 * wave,
          ]);
        }
        pose(first + 3, first, tail, [
          0,
          busy ? Math.sin(now * 9 + i) * 0.3 : Math.sin(now * 1.6 + i) * 0.12,
          Math.sin(now * 1.2 + i) * 0.05,
        ]);

        // Eyes get there before the head does
        actor.blink -= dt;
        if (actor.blink < -0.17)
          actor.blink = 1.4 + ((now * 3.7 + i * 1.9) % 3.6);
        const lids = Math.sin(clamp(-actor.blink / 0.17) * Math.PI) * 1.15;
        actor.wide += (+busy - actor.wide) * quick;
        gaze[i].set(
          clamp(yaw - actor.yaw * 0.72, -0.5, 0.5) * 0.62,
          clamp(actor.pitch * 0.75 - pitch, -0.3, 0.3) * 0.7,
          Math.min(1, lids),
          actor.wide,
        );
      });

      // The reel runs, the pin hops and whirls, the globe swings round
      reelSpeed += (0.35 - reelSpeed) * Math.min(1, dt * 1.1);
      reelTurn = (reelTurn - reelSpeed * dt) % TAU;
      q.setFromAxisAngle(axle, reelTurn);
      pose(REEL, FLOOR, reel, null);
      const hopping = actors[3].since - 0.12;
      const [up, tall] = hop(hopping, 0.42);
      const float = 0.03 + Math.sin(now * 2.1) * 0.03;
      const whirl = ease(clamp(hopping / 0.8)) * TAU;
      pose(
        PIN,
        FLOOR + 3,
        pin,
        // Its white eye stays in sight: without it, it looks like a balloon
        [0, Math.sin(now * 0.9) * 0.8 + whirl, 0],
        up + float,
        tall,
        1 / Math.sqrt(tall),
      );
      earthSpeed += (0.25 - earthSpeed) * Math.min(1, dt * 0.9);
      earthTurn = (earthTurn + earthSpeed * dt) % TAU;
      pose(EARTH, FLOOR + 3, earth, [0, earthTurn, 0]);
    },
  };
}
