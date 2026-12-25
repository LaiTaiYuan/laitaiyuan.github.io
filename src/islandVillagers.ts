import {
  Color,
  CylinderGeometry,
  Group,
  Shape,
  TorusGeometry,
  Vector2,
} from "three";
import type { Material, Sprite } from "three";
import {
  ball,
  blink,
  disc,
  lathe,
  lionHead,
  live,
  pill,
  plate,
  put,
  rounded,
  starShape,
  tube,
} from "./islandModels";
import type { Kit, Model } from "./islandModels";

// The residents of 「LAI 群島」: big round heads, short pear-shaped bodies,
// stubby arms and legs, glossy eyes, and clothes that say what each of them
// does there. All of them stand on two legs and are built from the same body,
// so that they look like neighbours; the shapes, faces and clothes are this
// site's own. Each faces +z and stands on y = 0.

const mix = (a: Color, b: Color, t: number) => a.clone().lerp(b, t);

type Look = {
  coat: Color;
  // Hands and feet, where they differ from the coat
  paws?: Color;
  shoes?: Color;
  // A shirt over the body; without one the coat shows
  shirt?: Color;
  hem?: Color;
  stripes?: Color;
  stout?: number;
};
type Villager = {
  group: Group;
  body: Group;
  head: Group;
  arms: Group[];
  legs: Group[];
  tail: Group;
};

// Neck to feet: 0.115 to 0.31, the head sits at 0.46.
function villager(kit: Kit, look: Look): Villager {
  const group = new Group();
  const body = live(put(group, new Group(), 0, 0, 0));
  const coat = kit.paint(look.coat);
  const paws = kit.paint(look.paws ?? look.coat);
  const top = look.shirt ? kit.paint(look.shirt) : coat;
  const wide = look.stout ?? 1;
  const profile = [
    [0, 0],
    [0.078, 0],
    [0.108, 0.026],
    [0.118, 0.07],
    [0.104, 0.13],
    [0.074, 0.182],
    [0.03, 0.202],
    [0, 0.204],
  ] as const;
  const torso = put(body, kit.solid(lathe(profile, 24), top), 0, 0.112, 0);
  torso.scale.set(wide, 1, wide * 0.94);
  const band = (y: number, r: number, thick: number, color: Color) => {
    const ring = new TorusGeometry(r, thick, 7, 26);
    ring.rotateX(Math.PI / 2);
    const mesh = put(body, kit.solid(ring, kit.paint(color)), 0, y, 0);
    mesh.scale.set(wide, 1, wide * 0.94);
  };
  if (look.hem) {
    band(0.134, 0.102, 0.015, look.hem);
    band(0.3, 0.062, 0.014, look.hem);
  }
  if (look.stripes)
    for (const [y, r] of [
      [0.176, 0.117],
      [0.218, 0.11],
      [0.258, 0.092],
    ])
      band(y, r, 0.009, look.stripes);
  const legs = [-1, 1].map((side) => {
    const hip = live(put(body, new Group(), side * 0.054 * wide, 0.14, 0));
    put(hip, kit.solid(pill(0.04, 0.05), coat), 0, -0.06, 0);
    const foot = put(
      hip,
      kit.solid(
        ball(0.05, 14, 10),
        look.shoes ? kit.paint(look.shoes) : paws,
      ),
      0,
      -0.112,
      0.018,
    );
    foot.scale.set(0.98, 0.64, 1.34);
    return hip;
  });
  const arms = [-1, 1].map((side) => {
    const shoulder = live(
      put(body, new Group(), side * 0.09 * wide, 0.272, 0),
    );
    put(shoulder, kit.solid(pill(0.037, 0.06), top), 0, -0.046, 0);
    if (look.hem) {
      const cuff = new TorusGeometry(0.034, 0.009, 6, 16);
      cuff.rotateX(Math.PI / 2);
      put(shoulder, kit.solid(cuff, kit.paint(look.hem)), 0, -0.084, 0);
    }
    put(shoulder, kit.solid(ball(0.043, 12, 10), paws), 0, -0.118, 0.003);
    return shoulder;
  });
  const tail = live(put(body, new Group(), 0, 0.17, -0.1));
  const head = live(put(body, new Group(), 0, 0.455, 0.01));
  return { group, body, head, arms, legs, tail };
}

// Tall glossy eyes with two lights in them, rosy cheeks, brows, a nose and a
// smile, on a head of the given size.
function face(
  kit: Kit,
  head: Group,
  options: {
    at?: number;
    apart?: number;
    size?: number;
    // How far the head comes forward
    front?: number;
    // Round the eyes, for dark coats
    ring?: Color;
    muzzle: Color;
    muzzleSize?: number;
    nose: Color;
    blush: Color;
    brow?: Color;
  },
) {
  const { c } = kit;
  const { at = 0.012, apart = 0.074, size = 1, muzzleSize = 1 } = options;
  const front = options.front ?? 0.148;
  const eyes = live(put(head, new Group(), 0, at, front));
  const ink = kit.paint(mix(c.ink, c.woodDark, 0.18));
  const light = kit.paint(c.white, 0.7);
  for (const side of [-1, 1]) {
    const eye = put(eyes, new Group(), side * apart, 0, -0.004);
    eye.rotation.y = side * 0.34;
    if (options.ring) {
      const ring = put(
        eye,
        kit.solid(ball(0.036 * size, 14, 10), kit.paint(options.ring)),
        0,
        0,
        -0.004,
      );
      ring.scale.set(0.88, 1.16, 0.44);
    }
    const pupil = put(eye, kit.solid(ball(0.029 * size, 14, 11), ink), 0, 0, 0);
    pupil.scale.set(0.8, 1.28, 0.6);
    const shine = put(
      eye,
      kit.solid(ball(0.0105 * size, 8, 6), light),
      -0.006,
      0.015 * size,
      0.0165 * size,
    );
    shine.scale.z = 0.5;
    put(
      eye,
      kit.solid(ball(0.0052 * size, 6, 5), light),
      0.0085,
      -0.013 * size,
      0.0155 * size,
    );
    const cheek = put(
      head,
      kit.solid(ball(0.03, 12, 8), kit.paint(options.blush)),
      side * (apart + 0.046),
      at - 0.05,
      front - 0.027,
    );
    cheek.rotation.y = side * 0.8;
    cheek.scale.set(1.15, 0.72, 0.34);
    if (options.brow) {
      const brow = put(
        head,
        kit.solid(rounded(0.042, 0.012, 0.014, 0.006), kit.paint(options.brow)),
        side * apart,
        at + 0.062 * size,
        front - 0.001,
      );
      brow.rotation.set(-0.3, side * 0.4, side * -0.16);
    }
  }
  const muzzle = put(
    head,
    kit.solid(ball(0.062 * muzzleSize, 18, 12), kit.paint(options.muzzle)),
    0,
    at - 0.058,
    front - 0.006,
  );
  muzzle.scale.set(1.28, 0.84, 0.72);
  const tip = front - 0.006 + 0.062 * muzzleSize * 0.72;
  const nose = put(
    head,
    kit.solid(ball(0.02 * muzzleSize, 12, 8), kit.paint(options.nose)),
    0,
    at - 0.034,
    tip - 0.003,
  );
  nose.scale.set(1.36, 0.86, 0.8);
  const smile = new TorusGeometry(0.019, 0.0042, 5, 12, Math.PI * 0.86);
  smile.rotateZ(Math.PI * 1.07);
  for (const side of [-1, 1])
    put(
      head,
      kit.solid(smile, ink),
      side * 0.0175,
      at - 0.063,
      tip - 0.004,
    ).rotation.x = -0.12;
  return eyes;
}
const skull = (kit: Kit, head: Group, material: Material, r = 0.172) => {
  const mesh = put(head, kit.solid(ball(r, 26, 20), material), 0, 0, 0);
  mesh.scale.set(1.09, 0.95, 0.98);
  return mesh;
};
// Everybody shifts their weight, breathes and looks about.
const idle = (who: Villager, t: number, seed: number) => {
  who.body.scale.y = 1 + Math.sin(t * 2.2 + seed) * 0.012;
  who.body.rotation.z = Math.sin(t * 1.1 + seed) * 0.025;
};

// A Formosan black bear running the Java café: black coat, the white V on
// its chest, a barista's cap and apron, and a cup it keeps sipping from.
export function bearBarista(kit: Kit): Model {
  const { c } = kit;
  const coat = mix(c.bear, c.woodDark, 0.16);
  const who = villager(kit, { coat, paws: mix(coat, c.snout, 0.16), stout: 1.14 });
  const { group, body, head, arms, tail } = who;
  // The V of its kind, above the apron
  const v = new Shape([
    new Vector2(-0.092, 0.046),
    new Vector2(-0.062, 0.058),
    new Vector2(0, -0.012),
    new Vector2(0.062, 0.058),
    new Vector2(0.092, 0.046),
    new Vector2(0, -0.05),
  ]);
  const chest = put(
    body,
    kit.solid(plate(v, 0.012, 0.005), kit.paint(c.white)),
    0,
    0.262,
    0.104,
  );
  chest.rotation.x = -0.42;
  chest.scale.set(0.86, 0.9, 1);
  // The apron wraps round the front, with a pocket and a bean on it
  const apron = lathe(
    [
      [0.128, 0],
      [0.143, 0.03],
      [0.146, 0.075],
      [0.131, 0.122],
      [0.119, 0.122],
      [0.132, 0.075],
      [0.129, 0.03],
      [0.118, 0],
      [0.128, 0],
    ],
    30,
  );
  const cloth = put(body, kit.solid(apron, kit.paint(c.coral)), 0, 0.112, 0);
  cloth.scale.set(1, 1, 0.95);
  const pocket = put(
    body,
    kit.solid(
      rounded(0.092, 0.056, 0.022, 0.01),
      kit.paint(mix(c.coral, c.ink, 0.16)),
    ),
    0,
    0.176,
    0.133,
  );
  pocket.rotation.x = -0.04;
  const bean = put(
    body,
    kit.solid(ball(0.017, 12, 8), kit.paint(c.cream)),
    0,
    0.176,
    0.146,
  );
  bean.scale.set(0.8, 1.15, 0.4);
  bean.rotation.z = 0.5;
  put(tail, kit.solid(ball(0.036, 12, 9), kit.paint(coat)), 0, 0, -0.012);
  const fur = kit.paint(coat);
  skull(kit, head, fur, 0.18);
  for (const side of [-1, 1]) {
    const ear = put(
      head,
      kit.solid(ball(0.058, 16, 12), fur),
      side * 0.135,
      0.13,
      -0.012,
    );
    ear.scale.z = 0.62;
    const inner = put(
      head,
      kit.solid(ball(0.036, 12, 9), kit.paint(c.snout)),
      side * 0.137,
      0.129,
      0.014,
    );
    inner.scale.z = 0.5;
  }
  const eyes = face(kit, head, {
    apart: 0.08,
    size: 1.12,
    front: 0.16,
    ring: mix(coat, c.snout, 0.62),
    muzzle: c.cream,
    muzzleSize: 1.18,
    nose: c.ink,
    blush: mix(c.coral, c.snout, 0.3),
    brow: mix(coat, c.snout, 0.5),
  });
  // The cap, a little to one side
  const cap = put(head, new Group(), 0.03, 0.158, 0);
  cap.rotation.set(-0.12, 0, -0.16);
  const crown = put(
    cap,
    kit.solid(ball(0.092, 20, 12), kit.paint(c.white)),
    0,
    0.022,
    0,
  );
  crown.scale.set(1.05, 0.5, 1.05);
  put(
    cap,
    kit.solid(disc(0.078, 0.03, 24), kit.paint(c.coral)),
    0,
    0.002,
    0,
  );
  // The cup in its right hand
  const cup = put(arms[1], new Group(), 0, -0.13, 0.05);
  cup.rotation.x = 0.5;
  put(
    cup,
    kit.solid(
      lathe(
        [
          [0, 0],
          [0.024, 0],
          [0.034, 0.05],
          [0.028, 0.05],
          [0.026, 0.042],
          [0, 0.042],
        ],
        18,
      ),
      kit.paint(c.white),
    ),
    0,
    0,
    0,
  );
  put(
    cup,
    kit.solid(disc(0.026, 0.004, 16), kit.paint(c.woodDark)),
    0,
    0.043,
    0,
  );
  group.scale.setScalar(1.32);
  const root = new Group();
  root.add(live(group));
  let sipped = -10;
  return {
    group: root,
    height: 0.9,
    poke(t) {
      sipped = t;
    },
    tick(t) {
      idle(who, t, 0.4);
      // A sip every few seconds, and one at once when poked.
      const sip =
        t - sipped < 1.6 ? 0.62 + ((t - sipped) / 1.6) * 0.3 : (t % 5.2) / 5.2;
      const raise =
        sip > 0.62 && sip < 0.92 ? Math.sin(((sip - 0.62) / 0.3) * Math.PI) : 0;
      arms[1].rotation.x = -0.75 - raise * 1.35;
      arms[1].rotation.z = 0.16 - raise * 0.72;
      arms[0].rotation.set(-0.1, 0, -0.42 - Math.sin(t * 2.2) * 0.05);
      head.rotation.x = -raise * 0.16 + Math.sin(t * 1.3) * 0.03;
      head.rotation.y = Math.sin(t * 0.6) * 0.3 * (1 - raise);
      head.rotation.z = Math.sin(t * 0.9) * 0.05;
      eyes.scale.y = raise > 0.5 ? 0.14 : blink(t, 1.1);
    },
  };
}

// A Taiwan leopard cat (石虎), the islands' DJ: white stripes up the forehead,
// spots, white patches behind round ears, and headphones round its neck.
export function leopardCat(kit: Kit): Model {
  const { c } = kit;
  const coat = mix(c.cat, c.cream, 0.3);
  const mark = mix(c.catSpot, c.ink, 0.25);
  const who = villager(kit, {
    coat,
    paws: c.cream,
    shirt: mix(c.blue, c.ink, 0.28),
    hem: c.yellow,
  });
  const { group, body, head, arms, tail } = who;
  const star = put(
    body,
    kit.solid(plate(starShape(0.052), 0.012), kit.paint(c.yellow, 0.1)),
    0,
    0.208,
    0.106,
  );
  star.rotation.x = -0.2;
  const fur = kit.paint(coat);
  const dark = kit.paint(mark);
  const white = kit.paint(c.white);
  skull(kit, head, fur);
  const on = (x: number, y: number, lift = 0.99) => {
    // On the front of the head, at (x, y)
    const [a, b, d] = [0.172 * 1.09, 0.172 * 0.95, 0.172 * 0.98];
    return Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2)) * d * lift;
  };
  for (const side of [-1, 1]) {
    const ear = put(
      head,
      kit.solid(ball(0.056, 16, 12), fur),
      side * 0.112,
      0.142,
      -0.02,
    );
    ear.scale.set(0.92, 1.18, 0.5);
    ear.rotation.z = side * -0.3;
    const inner = put(
      head,
      kit.solid(ball(0.034, 12, 9), kit.paint(c.blush)),
      side * 0.112,
      0.142,
      0.002,
    );
    inner.scale.set(0.9, 1.15, 0.4);
    inner.rotation.z = side * -0.3;
    const patch = put(
      head,
      kit.solid(ball(0.03, 12, 9), white),
      side * 0.114,
      0.146,
      -0.044,
    );
    patch.scale.set(1, 1, 0.4);
    // The stripes of its kind: white beside the nose, dark next to it
    for (const [x, paint, w] of [
      [0.022, white, 0.019],
      [0.05, dark, 0.015],
    ] as const)
      for (const [y, lean] of [
        [0.082, 0.62],
        [0.118, 0.94],
      ]) {
        const line = put(
          head,
          kit.solid(rounded(w, 0.05, 0.012, 0.006), paint),
          side * x,
          y,
          on(side * x, y),
        );
        line.rotation.set(-lean, side * x * 5, side * 0.06);
      }
    // Cheek stripes
    for (const [y, turn] of [
      [-0.012, 0.2],
      [-0.046, -0.06],
    ]) {
      const line = put(
        head,
        kit.solid(rounded(0.045, 0.012, 0.012, 0.006), dark),
        side * 0.158,
        y,
        0.078,
      );
      line.rotation.set(0, side * 1.06, side * turn);
    }
  }
  const eyes = face(kit, head, {
    at: 0.004,
    size: 1.08,
    ring: c.white,
    muzzle: c.white,
    nose: c.nose,
    blush: mix(c.coral, coat, 0.42),
  });
  // Headphones, over the head
  const band = new TorusGeometry(0.192, 0.017, 9, 28, Math.PI);
  put(head, kit.solid(band, kit.paint(c.coral)), 0, 0.012, -0.012);
  for (const side of [-1, 1]) {
    const cup = disc(0.05, 0.045, 20);
    cup.rotateZ(Math.PI / 2);
    put(head, kit.solid(cup, kit.paint(c.coral)), side * 0.192, 0, -0.012);
    const cap = disc(0.032, 0.05, 16);
    cap.rotateZ(Math.PI / 2);
    put(head, kit.solid(cap, white), side * 0.197, 0, -0.012);
  }
  // A thick tail with rings and a dark tip
  put(
    tail,
    kit.solid(
      tube(
        [
          [0, 0, 0],
          [0.05, -0.05, -0.09],
          [0.13, -0.02, -0.13],
          [0.17, 0.08, -0.12],
        ],
        0.027,
      ),
      fur,
    ),
    0,
    0,
    0,
  );
  for (const [x, y, z, r] of [
    [0.17, 0.085, -0.12, 0.031],
    [0.163, 0.04, -0.126, 0.03],
    [0.115, -0.03, -0.126, 0.03],
  ]) {
    const ring = put(tail, kit.solid(ball(r, 12, 9), dark), x, y, z);
    ring.scale.y = y > 0.06 ? 1.1 : 0.42;
  }
  for (const [x, y] of [
    [-0.036, 0.004],
    [0.03, -0.016],
  ])
    for (const arm of arms)
      put(arm, kit.solid(ball(0.011, 8, 6), dark), x, -0.106 + y, 0.012);
  group.scale.setScalar(0.92);
  const root = new Group();
  root.add(live(group));
  let grooved = -10;
  return {
    group: root,
    height: 0.62,
    poke(t) {
      grooved = t;
    },
    tick(t) {
      // Bobs to the record with one hand up; a poke gets it dancing.
      const hype = t - grooved < 2.4 ? 1 : 0;
      const beat = t * (4.2 + hype * 4.2);
      const bob = Math.abs(Math.sin(beat));
      body.position.y = bob * (0.008 + hype * 0.035);
      body.rotation.z = Math.sin(beat) * (0.05 + hype * 0.07);
      body.rotation.y = Math.sin(t * 0.7) * 0.2;
      head.rotation.z = Math.sin(beat) * (0.12 + hype * 0.1);
      head.rotation.x = bob * (0.08 + hype * 0.1);
      arms[0].rotation.set(-0.7 + bob * 0.25, 0, -0.35);
      arms[1].rotation.set(-0.2, 0, 2.35 + Math.sin(beat * 2) * 0.28);
      tail.rotation.y = Math.sin(t * (1.6 + hype * 6)) * 0.35;
      eyes.scale.y = hype ? 0.16 : blink(t, 2.6);
    },
  };
}

export type Cub = Model & {
  // Pose for walking (step phase) or waving hello.
  walk(t: number, moving: boolean): void;
};

// A lion cub on two legs: carrying a parcel of code over its head from island
// to island, or, in a straw hat and a flower garland, greeting the visitor.
export function lionCub(kit: Kit, carry?: "code"): Cub {
  const { c } = kit;
  const who = villager(kit, {
    coat: c.fur,
    paws: c.cream,
    shoes: carry ? c.blue : undefined,
    shirt: carry ? c.white : mix(c.green, c.leaf, 0.5),
    hem: carry ? c.coral : c.yellowLight,
    stripes: carry ? c.coral : undefined,
  });
  const { group, body, head, arms, legs, tail } = who;
  const lion = lionHead(kit, {});
  lion.group.scale.setScalar(0.62);
  head.add(lion.group);
  put(
    tail,
    kit.solid(
      tube(
        [
          [0, 0, 0],
          [0.03, -0.03, -0.08],
          [0.05, 0.05, -0.13],
          [0.04, 0.14, -0.13],
        ],
        0.014,
      ),
      kit.paint(c.fur),
    ),
    0,
    0,
    0,
  );
  put(
    tail,
    kit.solid(ball(0.036, 10, 8), kit.paint(c.mane)),
    0.038,
    0.16,
    -0.13,
  ).scale.y = 1.25;
  let sign: Sprite | null = null;
  if (carry) {
    // The parcel, tied with a ribbon
    const parcel = put(body, new Group(), 0, 0.735, 0.02);
    put(
      parcel,
      kit.solid(rounded(0.25, 0.15, 0.19, 0.022), kit.paint(c.wood)),
      0,
      0,
      0,
    );
    put(
      parcel,
      kit.solid(rounded(0.034, 0.156, 0.196, 0.006), kit.paint(c.coral)),
      0,
      0,
      0,
    );
    put(
      parcel,
      kit.solid(rounded(0.256, 0.034, 0.196, 0.006), kit.paint(c.coral)),
      0,
      0,
      0,
    );
    sign = live(put(body, kit.icon(carry, 0.32), 0, 0.98, 0.02));
  } else {
    // The straw hat
    const hat = put(head, new Group(), 0, 0.15, -0.015);
    hat.scale.setScalar(1.16);
    hat.rotation.set(-0.16, 0, 0.08);
    put(
      hat,
      kit.solid(
        lathe(
          [
            [0, 0.105],
            [0.07, 0.1],
            [0.098, 0.07],
            [0.108, 0.012],
            [0.2, -0.012],
            [0.206, -0.002],
            [0.112, 0.024],
            [0, 0.03],
          ].reverse() as [number, number][],
          30,
        ),
        kit.paint(c.sand),
      ),
      0,
      0,
      0,
    );
    const ribbon = new CylinderGeometry(0.106, 0.112, 0.026, 28, 1, true);
    put(hat, kit.solid(ribbon, kit.paint(c.coral)), 0, 0.028, 0);
    // The garland
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * Math.PI * 2;
      put(
        body,
        kit.solid(
          ball(0.021, 9, 7),
          kit.paint([c.coral, c.yellow, c.white][k % 3]),
        ),
        Math.sin(a) * 0.088,
        0.283 - Math.cos(a) * 0.022,
        Math.cos(a) * 0.088,
      );
    }
  }
  const root = new Group();
  root.add(live(group));
  group.scale.setScalar(carry ? 0.84 : 1);
  const seed = Math.random() * 10;
  let cheered = -10;
  const see = (t: number) => {
    for (const [k, eye] of lion.eyes.entries())
      eye.scale.y = blink(t, seed + k * 0.05);
  };
  return {
    group: root,
    height: 0.75,
    poke(t) {
      cheered = t;
    },
    walk(t, moving) {
      const step = t * 9 + seed;
      const swing = Math.sin(step);
      body.position.y = moving ? Math.abs(Math.cos(step)) * 0.032 : 0;
      body.rotation.z = moving ? swing * 0.06 : 0;
      legs.forEach((leg, k) => {
        leg.rotation.x = moving ? (k ? -swing : swing) * 0.8 : 0;
      });
      arms.forEach((arm, k) => {
        arm.rotation.z = (k ? 1 : -1) * (carry ? 2.95 : 0.4);
        arm.rotation.x = carry ? 0 : (k ? swing : -swing) * 0.8;
        // Long enough to hold the parcel up beside the mane
        arm.scale.y = carry ? 2.3 : 1;
        if (carry) arm.position.x = (k ? 1 : -1) * 0.13;
      });
      tail.rotation.y = Math.sin(t * 4 + seed) * 0.45;
      head.rotation.y = Math.sin(t * 0.9 + seed) * 0.2;
      see(t);
      if (sign) sign.position.y = 0.98 + Math.abs(swing) * 0.02;
    },
    tick(t) {
      // Waves the visitor over; a poke gets it jumping with both arms up.
      const cheer = t - cheered < 2.2 ? 1 : 0;
      idle(who, t, 2);
      body.position.y = Math.abs(Math.sin(t * 7)) * 0.07 * cheer;
      arms[1].rotation.z = 2.35 + Math.sin(t * (cheer ? 14 : 7)) * 0.32;
      arms[0].rotation.z = cheer
        ? -2.35 - Math.sin(t * 14) * 0.32
        : -0.4 - Math.sin(t * 2.2) * 0.05;
      tail.rotation.y = Math.sin(t * 5) * 0.55;
      head.rotation.z = Math.sin(t * 2.2) * 0.1;
      head.rotation.y = Math.sin(t * 0.7) * 0.2;
      see(t);
    },
  };
}
