import {
  Bone,
  DataTexture,
  DataUtils,
  Group,
  HalfFloatType,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RGBAFormat,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import type { BufferGeometry, Material, Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, mix, TAU } from "../worldKit";
import { weld } from "./pack";
import type { Fineness, Pack, Step } from "./pack";
import { growLocks } from "./mane";
import { dressed, fur, LIMIT, locks, sculpted, shade, shared } from "./skins";

// The lion and the others, on their bones: how they stand, walk, run, sit,
// glide and wave. All of it is worked out from a few numbers, so that one way
// of moving always runs over into the next.

export type Animal = "bear" | "cat" | "rabbit";
type Joint =
  | "hips"
  | "spine"
  | "chest"
  | "neck"
  | "head"
  | "armL"
  | "foreL"
  | "handL"
  | "armR"
  | "foreR"
  | "handR"
  | "thighL"
  | "shinL"
  | "footL"
  | "thighR"
  | "shinR"
  | "footR"
  | "tail1"
  | "tail2"
  | "tail3";
type Turn = [x: number, y?: number, z?: number];
type Pose = Partial<Record<Joint, Turn>> & { drop?: number; shift?: number };

export type Body = {
  root: Group; // stands on the ground
  joints: Record<Joint, Object3D>;
  // Called every frame: metres a second along the ground, what it is doing,
  // and where it looks (a turn of the head)
  move(dt: number, speed: number, act: Act, look?: number): void;
  finer(step: Step): void; // how fine a shape: 0 is everything there is
  shake(): void; // the water out of his hair
  dispose(): void;
};
export type Act =
  | "walk"
  | "air"
  | "glide"
  | "drive"
  | "ride"
  | "wave"
  | "dance"
  | "photo"
  | "talk";

const HIPS = 0.95;

const poses: Record<Exclude<Act, "walk" | "dance">, (t: number) => Pose> = {
  air: () => ({
    thighL: [-0.75],
    shinL: [0.9],
    thighR: [0.15],
    shinR: [0.7],
    armL: [-0.5, 0, 0.55],
    armR: [-0.3, 0, -0.55],
    foreL: [-0.6],
    foreR: [-0.6],
    chest: [0.1],
  }),
  glide: (t) => ({
    hips: [0.62],
    chest: [-0.15],
    head: [-0.4],
    thighL: [0.12 + Math.sin(t * 1.7) * 0.06],
    thighR: [0.2 - Math.sin(t * 1.7) * 0.06],
    shinL: [0.35],
    shinR: [0.45],
    armL: [-2.75, 0, -0.1],
    armR: [-2.75, 0, 0.1],
    foreL: [-0.25],
    foreR: [-0.25],
  }),
  drive: () => ({
    drop: 0.42,
    spine: [-0.14],
    chest: [-0.06],
    head: [0.12],
    thighL: [-1.42, 0, 0.1],
    thighR: [-1.42, 0, -0.1],
    shinL: [0.95],
    shinR: [0.95],
    armL: [-0.95, 0, -0.42],
    armR: [-0.95, 0, 0.42],
    foreL: [-0.62],
    foreR: [-0.62],
  }),
  ride: () => ({
    drop: 0.12,
    spine: [0.08],
    chest: [0.1],
    head: [-0.15],
    thighL: [-1.25, 0, 0.12],
    thighR: [-1.25, 0, -0.12],
    shinL: [1.3],
    shinR: [1.3],
    armL: [-0.85, 0, -0.25],
    armR: [-0.85, 0, 0.25],
    foreL: [-0.35],
    foreR: [-0.35],
  }),
  wave: (t) => ({
    armR: [-0.5, 0, -1.9],
    foreR: [-0.3, 0, -0.6 + Math.sin(t * 9) * 0.4],
    armL: [0, 0, -0.22],
    foreL: [-0.2],
    head: [0, 0, 0.08],
  }),
  photo: () => ({
    armL: [-1.25, 0, -0.55],
    armR: [-1.25, 0, 0.55],
    foreL: [-1.05, 0, -0.3],
    foreR: [-1.05, 0, 0.3],
    head: [0.05],
  }),
  talk: (t) => ({
    armL: [-0.25 + Math.sin(t * 2.3) * 0.12, 0, -0.2],
    foreL: [-1.0 + Math.sin(t * 3.1) * 0.3],
    armR: [-0.2 + Math.sin(t * 1.9 + 2) * 0.14, 0, 0.2],
    foreR: [-0.9 + Math.sin(t * 2.7) * 0.35],
    head: [Math.sin(t * 2.2) * 0.05, Math.sin(t * 1.1) * 0.12],
  }),
};

// One stride of a walk or a run; `go` 0 stands, 1 walks, 2 runs
function stride(phase: number, go: number, t: number): Pose {
  const walk = clamp(go);
  const run = clamp(go - 1);
  const swing = walk * mix(0.52, 0.92, run);
  type Bend = [number, number, number];
  const leg = (p: number): [Bend, Bend, Bend] => {
    const s = Math.sin(p);
    const lift = Math.max(0, Math.sin(p - 1.05));
    return [
      [-s * swing - run * 0.12, 0, 0],
      [walk * (0.12 + lift * mix(0.95, 1.75, run)) + run * 0.12, 0, 0],
      [walk * (0.28 * Math.sin(p + 2.2) - 0.05), 0, 0],
    ];
  };
  const [thighL, shinL, footL] = leg(phase);
  const [thighR, shinR, footR] = leg(phase + Math.PI);
  const s = Math.sin(phase);
  const still = 1 - walk;
  const breath = Math.sin(t * 1.6) * 0.018 * still;
  // Nobody stands on both legs alike: the weight goes over from one (1: the
  // left) to the other, and the knee of the free one gives way
  const lean = Math.tanh(3 * Math.sin(t * 0.37)) * still;
  const free = (side: number) => Math.max(0, side * lean);
  thighL[0] -= free(-1) * 0.17;
  shinL[0] += free(-1) * 0.27;
  thighR[0] -= free(1) * 0.17;
  shinR[0] += free(1) * 0.27;
  footL[0] -= free(-1) * 0.1;
  footR[0] -= free(1) * 0.1;
  thighL[2] = thighR[2] = -0.085 * lean;
  footL[2] = footR[2] = 0.04 * lean;
  return {
    drop:
      walk * mix(0.018, 0.05, run) -
      Math.abs(Math.cos(phase)) * walk * mix(0.025, 0.075, run),
    shift: 0.034 * lean,
    hips: [
      0,
      -s * 0.1 * walk + 0.05 * lean,
      Math.cos(phase) * 0.03 * walk + 0.045 * lean,
    ],
    spine: [0.02 + run * 0.12 + breath, s * 0.08 * walk, -0.035 * lean],
    chest: [
      0.02 + run * 0.1 - breath,
      s * 0.14 * walk - 0.04 * lean,
      -0.03 * lean,
    ],
    head: [
      -0.03 - run * 0.18,
      -s * 0.08 * walk + Math.sin(t * 0.5) * 0.12 * still,
      0.03 * lean,
    ],
    armL: [s * swing * 0.85 + 0.07 * still, 0, -0.26 + run * 0.12],
    armR: [-s * swing * 0.85 + 0.07 * still, 0, 0.26 - run * 0.12],
    foreL: [-0.18 - walk * 0.15 - run * 1.05 + Math.min(0, s) * 0.3 * walk],
    foreR: [-0.18 - walk * 0.15 - run * 1.05 - Math.max(0, s) * 0.3 * walk],
    handL: [0, 0, 0.1],
    handR: [0, 0, -0.1],
    thighL,
    shinL,
    footL,
    thighR,
    shinR,
    footR,
  };
}
// What he does while he waits: a hand to the headphones, and he nods along; a
// hand on his hip; a good stretch; both hands into his pockets
const whims: ((t: number) => Pose)[] = [
  (t) => ({
    armR: [-1.78, 0.53, -1.24],
    foreR: [-1.8, 0.29, 0.24],
    handR: [-0.04, 0.09, 0.36],
    head: [0.05 + Math.abs(Math.sin(t * 5.6)) * 0.12, 0, 0.06],
    chest: [0.02 + Math.abs(Math.sin(t * 5.6)) * 0.03],
  }),
  () => ({
    armR: [0.21, -0.25, -0.56],
    foreR: [-0.79, -0.1, 1.49],
    handR: [0.27, 0, 0.39],
  }),
  (t) => ({
    armL: [-2.75, 0, 0.12],
    armR: [-2.75, 0, -0.12],
    foreL: [-0.5 + Math.sin(t * 2) * 0.08, 0, 0.35],
    foreR: [-0.5 + Math.sin(t * 2) * 0.08, 0, -0.35],
    spine: [-0.07],
    chest: [-0.13],
    head: [-0.2],
  }),
  () => ({
    armR: [0.27, -0.17, -0.07],
    foreR: [-0.81, 0.28, 0.81],
    handR: [0.25, -0.1, -0.02],
    armL: [0.27, 0.17, 0.07],
    foreL: [-0.81, -0.28, -0.81],
    handL: [0.25, 0.1, 0.02],
  }),
];
// `much` of one, the rest of the other
const between = (from: Pose, to: Pose, much: number): Pose => {
  const out = { ...from };
  for (const name of Object.keys(to) as Joint[]) {
    const [a, b] = [from[name] ?? [0], to[name]!];
    out[name] = [0, 1, 2].map((k) => mix(a[k] ?? 0, b[k] ?? 0, much)) as Turn;
  }
  return out;
};
const dance = (t: number): Pose => {
  const s = Math.sin(t * 6.3);
  return {
    drop: Math.abs(s) * 0.05,
    hips: [0, s * 0.16, s * 0.08],
    chest: [0, -s * 0.2, -s * 0.06],
    thighL: [-0.12 - s * 0.14],
    shinL: [0.25 + s * 0.2],
    thighR: [-0.12 + s * 0.14],
    shinR: [0.25 - s * 0.2],
    armL: [-1.3 - s * 0.5, 0, 0.7],
    armR: [-1.3 + s * 0.5, 0, -0.7],
    foreL: [-1.3],
    foreR: [-1.3],
    head: [Math.abs(s) * 0.12, 0, s * 0.08],
  };
};

// --- What the crowd does (crowd.ts) -------------------------------------------------
// Each is a round: `at` goes from 0 to 1 and everything is where it was again
const sitting: Pose = {
  drop: 0.37,
  spine: [0.05],
  chest: [0.08],
  thighL: [-1.48, 0, 0.12],
  thighR: [-1.48, 0, -0.12],
  shinL: [1.45],
  shinR: [1.45],
  armL: [-0.35, 0, -0.1],
  armR: [-0.35, 0, 0.1],
  foreL: [-0.85],
  foreR: [-0.85],
};
const upright = (a: number): Pose => ({
  ...stride(0, 0, 0),
  spine: [0.02 + Math.sin(a) * 0.014],
  chest: [0.02 - Math.sin(a) * 0.014],
  hips: [0, 0, Math.sin(a) * 0.02],
  head: [-0.02, Math.sin(a) * 0.32 + Math.sin(a * 2) * 0.12],
  armL: [Math.sin(a) * 0.03, 0, -0.17],
  armR: [-Math.sin(a) * 0.03, 0, 0.17],
});
const rounds = {
  stand: [24, upright],
  walk: [32, (a) => stride(a, 0.86, 0)],
  run: [24, (a) => stride(a, 1.75, 0)],
  // With something in his hands: a phone, a cup
  stare: [
    32,
    (a) => ({
      ...stride(a, 0.7, 0),
      armL: [-0.55, 0, -0.02],
      foreL: [-1.55, 0, -0.35],
      head: [0.38, -0.12],
    }),
  ],
  sip: [
    32,
    (a) => ({
      ...stride(a, 0.82, 0),
      armR: [-0.28, 0, 0.1],
      foreR: [-1.32, 0, 0.25],
    }),
  ],
  scroll: [
    16,
    (a) => ({
      ...upright(a),
      armL: [-0.55, 0, -0.02],
      foreL: [-1.55 + Math.sin(a) * 0.03, 0, -0.35],
      head: [0.4 + Math.sin(a) * 0.03, -0.12],
    }),
  ],
  hold: [
    16,
    (a) => ({
      ...upright(a),
      armR: [-0.28, 0, 0.1],
      foreR: [-1.32, 0, 0.25],
    }),
  ],
  chat: [
    40,
    (a) => ({
      ...upright(a),
      armL: [-0.25 + Math.sin(a * 2) * 0.12, 0, -0.2],
      foreL: [-1.0 + Math.sin(a * 3) * 0.3],
      armR: [-0.2 + Math.sin(a * 2 + 2) * 0.14, 0, 0.2],
      foreR: [-0.9 + Math.sin(a * 3 + 1) * 0.35],
      head: [Math.sin(a * 3) * 0.07, Math.sin(a) * 0.14],
    }),
  ],
  greet: [
    16,
    (a) => ({
      ...upright(0),
      armR: [-0.5, 0, -1.9],
      foreR: [-0.3, 0, -0.6 + Math.sin(a) * 0.42],
      head: [0, 0, 0.08],
    }),
  ],
  sit: [
    24,
    (a) => ({
      ...sitting,
      chest: [0.08 + Math.sin(a) * 0.015],
      head: [0.02, Math.sin(a) * 0.35],
    }),
  ],
  eat: [
    32,
    (a) => {
      const up = Math.max(0, Math.sin(a)) ** 0.6;
      return {
        ...sitting,
        spine: [0.16],
        head: [0.32 - up * 0.2],
        armR: [-0.5 - up * 0.35, 0, 0.1],
        foreR: [-1.15 - up * 0.95, 0, 0.3],
        armL: [-0.5, 0, 0],
        foreL: [-1.25, 0, -0.3],
      };
    },
  ],
  ride: [2, () => poses.ride(0)],
  drive: [2, () => poses.drive(0)],
  dance: [24, (a) => dance(a / 6.3)],
  // What the park does at six in the morning
  drift: [
    64,
    (a) => {
      const [s, c] = [Math.sin(a), Math.cos(a)];
      return {
        drop: 0.09 + 0.03 * s,
        hips: [0, s * 0.35, 0],
        chest: [0, s * 0.3],
        head: [0, -s * 0.3],
        thighL: [-0.35 - s * 0.12, 0, 0.16],
        thighR: [-0.35 + s * 0.12, 0, -0.16],
        shinL: [0.5 + s * 0.12],
        shinR: [0.5 - s * 0.12],
        armL: [-1.1 - c * 0.45, 0, 0.1 + s * 0.4],
        armR: [-1.1 + c * 0.45, 0, -0.1 + s * 0.4],
        foreL: [-0.7 + c * 0.35],
        foreR: [-0.7 - c * 0.35],
      };
    },
  ],
  // At a machine full of toys that never lets go of one
  play: [
    16,
    (a) => ({
      ...upright(a),
      spine: [0.12],
      head: [0.2, Math.sin(a) * 0.1],
      armL: [-0.75, 0, 0],
      foreL: [-0.75],
      armR: [-0.8, 0, 0],
      foreR: [-0.65 + Math.sin(a) * 0.08, 0, Math.cos(a) * 0.1],
    }),
  ],
  sweep: [
    28,
    (a) => {
      const s = Math.sin(a);
      return {
        ...upright(a),
        spine: [0.2, s * 0.2],
        chest: [0.12, s * 0.25],
        head: [0.25],
        armL: [-0.75, 0, 0.1 + s * 0.2],
        armR: [-0.55, 0, 0.1 + s * 0.2],
        foreL: [-0.9],
        foreR: [-0.55],
      };
    },
  ],
  // Under a dancing lion, or whatever else is carried over one's head
  lift: [
    24,
    (a) => ({
      ...stride(a, 0.6, 0),
      drop: 0.06 + Math.abs(Math.sin(a)) * 0.05,
      armL: [-2.5, 0, 0.12],
      armR: [-2.5, 0, -0.12],
      foreL: [-0.5],
      foreR: [-0.5],
    }),
  ],
  pray: [
    40,
    (a) => {
      const bow = Math.max(0, Math.sin(a)) ** 2;
      return {
        ...upright(0),
        spine: [bow * 0.32],
        chest: [bow * 0.22],
        head: [0.12 + bow * 0.2],
        armL: [-0.72, 0, 0.12],
        armR: [-0.72, 0, -0.12],
        foreL: [-1.45, 0, 0.42],
        foreR: [-1.45, 0, -0.42],
      };
    },
  ],
} satisfies Record<string, [frames: number, pose: (a: number) => Pose]>;
export type Move = keyof typeof rounds;

// All of that as a picture: three dots for every bone, a line for every moment.
// `line` says where in it a moment of a round is
export function bakeMoves(pack: Pack) {
  const { root, bones, joints } = skeletonOf(pack);
  const back = bones.map((bone) => bone.matrixWorld.clone().invert());
  const wide = bones.length * 3;
  // One more at either end, so that the last runs over into the first
  const high = Object.values(rounds).reduce((sum, [many]) => sum + many + 2, 0);
  const data = new Uint16Array(wide * high * 4);
  const from = {} as Record<Move, [first: number, many: number]>;
  const m = new Matrix4();
  let y = 0;
  for (const [name, [many, pose]] of Object.entries(rounds) as [
    Move,
    [number, (a: number) => Pose],
  ][]) {
    from[name] = [y + 1, many];
    for (let k = -1; k <= many; k++, y++) {
      const now = pose((((k + many) % many) / many) * TAU);
      for (const joint of Object.keys(joints) as Joint[])
        twist(joints[joint].quaternion, now[joint] ?? [0]);
      joints.hips.position.y = HIPS - (now.drop ?? 0);
      root.updateMatrixWorld(true);
      bones.forEach((bone, i) => {
        const { elements: e } = m.multiplyMatrices(bone.matrixWorld, back[i]);
        for (let row = 0; row < 3; row++)
          for (let column = 0; column < 4; column++)
            data[((y * wide + i * 3 + row) * 4 + column) as number] =
              DataUtils.toHalfFloat(e[column * 4 + row]);
      });
    }
  }
  const texture = new DataTexture(data, wide, high, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    line(move: Move, at: number) {
      const [first, many] = from[move];
      return (first + (at - Math.floor(at)) * many + 0.5) / high;
    },
  };
}

// Everybody of a kind wears the same shape
const shapes = new WeakMap<Pack, Map<string, Fineness>>();
const shape = (
  pack: Pack,
  name: string,
  parts: [shape: string, part: number][],
) => {
  if (!shapes.has(pack)) shapes.set(pack, new Map());
  const known = shapes.get(pack)!;
  if (!known.has(name))
    known.set(
      name,
      weld(parts.map(([each, part]) => [pack.meshes.get(each)!, part])),
    );
  return known.get(name)!;
};

function skeletonOf(pack: Pack) {
  const root = new Group();
  const bones = pack.bones.map((bone) => {
    const joint = new Bone();
    joint.name = bone.name;
    return joint;
  });
  const places = pack.bones.map(({ at }) => new Vector3(...at));
  pack.bones.forEach(({ up }, i) => {
    const parent = pack.bones.findIndex(({ name }) => name === up);
    bones[i].position.copy(places[i]);
    if (parent < 0) return;
    bones[i].position.sub(places[parent]);
    bones[parent].add(bones[i]);
  });
  const joints = Object.fromEntries(
    bones.map((bone) => [bone.name, bone]),
  ) as unknown as Record<Joint, Object3D>;
  root.add(joints.hips);
  root.updateMatrixWorld(true);
  return { root, bones, joints };
}
function assemble(pack: Pack, shape: BufferGeometry, material: Material) {
  const { root, bones, joints } = skeletonOf(pack);
  const skeleton = new Skeleton(bones);
  const wear = (geometry: BufferGeometry, coat: Material) => {
    const mesh = new SkinnedMesh(geometry, coat);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    // Or three bends every point of it once, to know what to draw first
    mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 1.3);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const skin = wear(shape, material);
  skin.castShadow = true;
  skin.customDepthMaterial = shade.body;
  skin.layers.enable(1);
  // The graphics chip only hears of the bones when they have moved
  let moved = true;
  const update = skeleton.update.bind(skeleton);
  skeleton.update = () => {
    if (moved) update();
    moved = false;
  };
  return {
    root,
    joints,
    skeleton,
    skin,
    wear,
    stir: () => void (moved = true),
  };
}

const q = new Quaternion();
const step = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const twist = (out: Quaternion, [x, y = 0, z = 0]: Turn, more = 0) =>
  out
    .setFromAxisAngle(Y, y + more)
    .multiply(step.setFromAxisAngle(X, x))
    .multiply(step.setFromAxisAngle(Z, z));
function animate(
  { root, joints, skeleton, skin, stir }: ReturnType<typeof assemble>,
  shapes: Fineness,
  fidgets = false,
): Body {
  let phase = Math.random() * TAU;
  let time = Math.random() * 20;
  let go = 0;
  let waits = 0; // for how long he has been standing there
  let whim = 0; // how much of what a hand does then one sees
  let which = 0;
  let shakes = 0;
  const names = Object.keys(joints) as Joint[];
  return {
    root,
    joints,
    finer(step) {
      skin.geometry = shapes[step];
    },
    shake() {
      shakes = 1.3;
    },
    move(dt, speed, act, look = 0) {
      stir();
      time += dt;
      const wanted =
        speed < 0.15
          ? 0
          : speed < 2.2
            ? clamp(speed / 1.5)
            : 1 + clamp((speed - 2.2) / 3.4);
      go += (wanted - go) * Math.min(1, dt * 9);
      phase += dt * (speed < 0.15 ? 0 : 2.6 + speed * 1.42);
      const base = stride(
        phase,
        act === "walk" || act === "wave" || act === "talk" ? go : 0,
        time,
      );
      waits = fidgets && act === "walk" && speed < 0.15 ? waits + dt : 0;
      const does = waits > 5 && (waits - 5) % 10 < 5.5;
      if (does && !whim) which = Math.floor((waits - 5) / 10) % whims.length;
      whim = clamp(whim + (does ? dt : -dt) * (act === "walk" ? 2.2 : 9));
      const pose: Pose =
        act === "walk"
          ? whim
            ? between(base, whims[which](time), whim * whim * (3 - 2 * whim))
            : base
          : act === "dance"
            ? dance(time)
            : { ...base, ...poses[act](time) };
      const soon = 1 - Math.exp(-dt * 14);
      for (const name of names) {
        twist(q, pose[name] ?? [0], name === "head" ? look : 0);
        joints[name].quaternion.slerp(q, soon);
      }
      if (shakes > 0) {
        shakes = Math.max(0, shakes - dt);
        const a = Math.sin(time * 44) * Math.sin((shakes / 1.3) * Math.PI);
        joints.head.quaternion.multiply(step.setFromAxisAngle(Y, a * 0.5));
        joints.chest.quaternion.multiply(step.setFromAxisAngle(Y, -a * 0.15));
      }
      // The tail hangs behind the walk by a moment
      const sway = Math.sin(time * 2.1) * 0.16 + Math.sin(phase) * 0.14 * go;
      joints.tail1.rotation.set(-0.18 - 0.3 * clamp(go - 1), 0, sway);
      joints.tail2.rotation.set(-0.12 - 0.35 * clamp(go - 1), 0, sway * 1.3);
      joints.tail3.rotation.set(-0.1, 0, sway * 1.6);
      const { position } = joints.hips;
      position.y += (HIPS - (pose.drop ?? 0) - position.y) * soon;
      position.x += ((pose.shift ?? 0) - position.x) * soon;
    },
    dispose() {
      skeleton.dispose();
    },
  };
}

function shells(geometry: BufferGeometry) {
  const out = new InstancedBufferGeometry();
  out.index = geometry.index;
  for (const [name, attribute] of Object.entries(geometry.attributes))
    out.setAttribute(name, attribute);
  return out;
}

export function makeLion(pack: Pack) {
  const lion = shape(pack, "lion", [
    ["head", 0],
    ["mane", 0],
    ["gear", 0],
    ["tee", 1],
    ["denim", 2],
    ["arms", 0],
    ["tail", 0],
    ["shoes", 3],
  ]);
  const body = assemble(pack, lion[0], dressed());
  const { root, joints, wear } = body;
  // His hair: long on the mane, short everywhere else. Two hairs apart is as
  // good as it gets, so it grows on plainer shapes than the skin under it
  const coats = (
    [
      [["mane"], 0.042, 0.34],
      [["head", "arms", "tail"], 0.05, 0.5],
    ] as const
  ).map(([names, long, share]) => {
    const { material, uShells } = fur(long);
    const [, plainer] = weld(names.map((name) => [pack.meshes.get(name)!, 0]));
    const hair = shells(plainer);
    const mesh = wear(hair, material);
    return (count: number) => {
      hair.instanceCount = uShells.value = Math.round(count * share);
      mesh.visible = count > 0;
    };
  });
  const [mane, gear, head] = ["mane", "gear", "head"].map(
    (name) => pack.meshes.get(name)![0],
  );
  wear(growLocks(mane, [gear, head], 0.022), locks());
  // Eyes: amber, wet, a little shaded by the brow. They blink, and look about
  const uLid = { value: 0 }; // 1 is shut
  const uGaze = { value: new Vector2() };
  const [x, y, z, r] = pack.eye;
  const [, , , , skull] = pack.bones;
  const eye = new MeshStandardMaterial({ roughness: 0.08 });
  eye.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGlare: shared.uGlare, uLid, uGaze });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBall;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBall = normal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vBall; uniform float uGlare, uLid; uniform vec2 uGaze;",
      )
      .replace(
        "#include <color_fragment>",
        `float r = length(vBall.xy - uGaze) / 0.62;
        vec3 iris = mix(vec3(0.95, 0.55, 0.1), vec3(0.32, 0.12, 0.01), smoothstep(0.4, 1.0, r));
        vec3 white = vec3(0.8, 0.74, 0.66);
        diffuseColor.rgb = vBall.z < 0.0 ? white : mix(mix(vec3(0.005), iris, smoothstep(0.36, 0.44, r)), white, smoothstep(0.95, 1.05, r));
        diffuseColor.rgb *= smoothstep(0.75, 0.2, vBall.y);
        // The lid comes down over it, with a dark rim
        float shut = vBall.y - mix(1.2, -0.75, uLid);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.02, 0.01), vec3(0.5, 0.25, 0.07), smoothstep(0.02, 0.14, shut)), step(0.0, shut));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nif (vBall.y > mix(1.2, -0.75, uLid)) roughnessFactor = 0.8;",
      )
      .replace("#include <opaque_fragment>", LIMIT);
  };
  const balls = [-1, 1].map((side) =>
    new SphereGeometry(r, 20, 14)
      .rotateX(Math.PI / 2)
      .translate(side * x - skull.at[0], y - skull.at[1], z - skull.at[2]),
  );
  joints.head.add(new Mesh(mergeGeometries(balls), eye));
  let blinked = 0; // how long ago
  let again = 3; // and when he does next
  let stares = 0;
  const sees = new Vector2();
  const moves = animate(body, lion, true);
  return {
    ...moves,
    root,
    move(dt: number, speed: number, act: Act, look = 0) {
      moves.move(dt, speed, act, look);
      blinked += dt;
      if (blinked > again) {
        blinked = 0;
        again = Math.random() < 0.16 ? 0.3 : 2.2 + Math.random() * 3.6;
      }
      uLid.value =
        blinked < 0.1
          ? clamp(blinked / 0.06)
          : 1 - clamp((blinked - 0.1) / 0.13);
      // Eyes jump from one thing to the next, and are there before the head is
      stares -= dt;
      if (stares < 0) {
        stares = 0.7 + Math.random() * 2.4;
        const away = Math.random() < 0.45 ? 0 : 0.24;
        sees.set(
          (Math.random() - 0.5) * 2 * away,
          (Math.random() - 0.5) * 0.8 * away,
        );
      }
      const { value: gaze } = uGaze;
      const soon = 1 - Math.exp(-dt * 26);
      gaze.x += (sees.x + clamp(look, -0.8, 0.8) * 0.22 - gaze.x) * soon;
      gaze.y += (sees.y - gaze.y) * soon;
    },
    hair: (count: number) => coats.forEach((set) => set(count)),
  };
}

export const skins: Record<Animal, string> = {
  bear: "#4d423c",
  cat: "#b98a55",
  rabbit: "#e8e0d4",
};
export function animalShape(pack: Pack, kind: Animal) {
  // Their necks are shorter than what the lion hides under his mane
  const [face] = pack.meshes.get(kind)!;
  if (!face.userData.low) {
    face.translate(0, -0.1, 0.01);
    face.userData.low = true;
  }
  return shape(pack, kind, [
    [kind, 0],
    ["shirt", 1],
    ["slacks", 2],
    ["limbs", 3],
    ["kicks", 0],
  ]);
}
export function makeAnimal(
  pack: Pack,
  kind: Animal,
  shirt: string,
  slacks: string,
): Body {
  const animal = animalShape(pack, kind);
  return animate(
    assemble(pack, animal[0], sculpted("#fff", shirt, slacks, skins[kind])),
    animal,
  );
}
