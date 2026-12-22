import { t } from "./i18n";
import {
  BoxGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  QuadraticBezierCurve3,
  Shape,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import type { Ray } from "three";
import hexes from "./data/taiwanHexes.json";
import { letters, letterTints, STAR_SPOT } from "./galleryModels";
import { story } from "./storyCloud";
import { createSynth } from "./synth";
import {
  at,
  ball,
  beam,
  box,
  clamp,
  Clay,
  dice,
  drum,
  ease,
  eighthNotes,
  flock,
  limb,
  paint,
  plate,
  polygon,
  pop,
  roundedRect,
  starShape,
  sweep,
  TAU,
  toy,
  v3,
} from "./worldKit";
import type { Coat, Depot, Hit, Model, Shop } from "./worldKit";

// The homepage's own elements, rebuilt so they can be picked up: what used to
// be an icon, a logo or a picture on the page stands here as an object that
// turns with the scroll, follows a finger and answers a tap. Each is about
// four units wide; src/universeWorld.ts puts it on its box in the layout.

const AMBER = "#ffb020";
const SKY = "#7db8ff";
const BRAND = "#2e8bff";
const CYAN = "#3fdcf2";
const CORAL = "#ff7a5c";
const NAVY = "#0d1f5c";

const starGeometry = (depth = 0.18) =>
  new Clay()
    .add(plate(starShape(), depth, 0.05, 6), {
      tint: AMBER,
      gloss: 0.9,
      glow: 0.5,
    })
    .build();

// A disc of light for things to stand or hover on
function pad({ keep }: Shop, radius: number, color: string, y: number) {
  const time = { value: 0 };
  const mesh = new Mesh(
    keep(new CircleGeometry(radius, 56)),
    keep(
      beam(
        color,
        `vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = atan(p.y, p.x);
         float ring = smoothstep(0.022, 0.0, abs(r - 0.95)) + smoothstep(0.012, 0.0, abs(r - 0.74)) * 0.7;
         float dash = step(0.82, r) * step(r, 0.88) * step(0.45, fract((a + uTime * 0.25) * 7.0028));
         return (ring + dash * 0.7 + pow(max(0.0, 1.0 - r), 1.6) * 0.75) * smoothstep(1.0, 0.98, r);`,
        { uTime: time },
      ),
    ),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 2;
  return { mesh, tick: (t: number) => (time.value = t) };
}

// Springs back to 0 after a kick
function wobble(stiff = 90, damp = 6) {
  const s = { x: 0, v: 0 };
  return {
    kick: (v: number) => (s.v += v),
    step(dt: number) {
      for (let left = dt; left > 1e-6; left -= 1 / 90) {
        const h = Math.min(left, 1 / 90);
        s.v += (-stiff * s.x - damp * s.v) * h;
        s.x += s.v * h;
      }
      return s.x;
    },
  };
}

// --- 好理家在: the site in a window, its award hanging in front ----------------
async function award(shop: Shop): Promise<Model> {
  const { keep, coarse, breathe } = shop;
  const group = new Group();
  const skin = keep(toy({ pops: true }));
  const plain = keep(toy());

  const logo = new Image();
  logo.src = `${import.meta.env.BASE_URL}images/familyfinhealth-logo.svg`;
  await logo.decode().catch(() => {});
  const family = getComputedStyle(document.body).fontFamily;
  const page = keep(
    paint(
      1024,
      720,
      (c) => {
        c.fillStyle = "#ffffff";
        c.fillRect(0, 0, 1024, 720);
        c.fillStyle = "#e8edf8";
        c.fillRect(0, 0, 1024, 84);
        ["#ff6b5e", "#ffc24a", "#5fd06a"].forEach((color, i) => {
          c.fillStyle = color;
          c.beginPath();
          c.arc(48 + i * 36, 42, 11, 0, TAU);
          c.fill();
        });
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.roundRect(190, 20, 640, 44, 22);
        c.fill();
        c.fillStyle = "#5a6175";
        c.font = `500 25px ${family}`;
        c.textBaseline = "middle";
        c.fillText("familyfinhealth.com", 220, 43);
        // The official logo, unmodified (docs/content-sources.md)
        if (logo.naturalWidth) c.drawImage(logo, 252, 130, 520, 251);
        c.textAlign = "center";
        c.fillStyle = "#0d1733";
        c.font = `700 50px ${family}`;
        c.fillText(t("財務健檢網"), 512, 440, 860);
        [t("認識財務現況"), t("找到下一步")].forEach((label, i) => {
          const x = 300 + i * 424;
          c.fillStyle = i ? "#fff0cf" : "#dcebff";
          c.beginPath();
          c.roundRect(x - 186, 520, 372, 84, 42);
          c.fill();
          c.fillStyle = "#0d1733";
          c.font = `700 32px ${family}`;
          c.fillText(label, x, 564, 344);
        });
      },
      true,
    ),
  );
  page.anisotropy = 4;
  await breathe();

  const set = new Clay();
  set.from(0, -1.4, 0, 0);
  set.add(
    plate(roundedRect(4.3, 3.05, 0.2), 0.14, 0.03, 6),
    { tint: "#dfe7f7", gloss: 0.7 },
    at(-0.35, 0.3, 0),
  );
  // Savings, growing
  const coin: Coat = { tint: "#ffc021", gloss: 0.95 };
  [2, 4, 7].forEach((tall, i) => {
    set.from(-2.55 + i * 0.6, -1.5, 0.95, 0.35 + i * 0.12);
    for (let k = 0; k < tall; k++)
      set.add(
        drum(0.27, 0.12, coarse ? 20 : 28, 0.035),
        { ...coin, tint: k % 2 ? "#ffd04a" : "#ffb212" },
        at(-2.55 + i * 0.6 + ((k * 7) % 3) * 0.012, -1.5 + k * 0.128, 0.95),
      );
  });
  // Home
  set.from(1.95, -1.5, 1.0, 0.6);
  const red: Coat = { tint: "#e2354a", gloss: 0.7 };
  set.add(
    box(0.84, 0.62, 0.66, 0.04),
    { tint: "#ffffff", gloss: 0.5 },
    at(1.95, -1.19, 1.0),
  );
  set.add(
    plate(
      polygon([
        [-0.57, 0],
        [0.57, 0],
        [0, 0.5],
      ]),
      0.78,
      0.03,
    ),
    red,
    at(1.95, -0.9, 1.0),
  );
  set.add(box(0.13, 0.34, 0.13, 0.02), red, at(2.2, -0.55, 1.0));
  set.add(box(0.2, 0.36, 0.06, 0.03), red, at(1.76, -1.32, 1.33));
  set.add(
    box(0.23, 0.23, 0.05, 0.02),
    { tint: "#ffd76a", glow: 0.9 },
    at(2.14, -1.14, 1.32),
  );
  group.add(new Mesh(keep(set.build({ pops: true })), skin));
  const face = new Mesh(
    keep(
      new Clay()
        .add(new PlaneGeometry(4.2, 2.95), { tint: "#ffffff", gloss: 0.4 })
        .build({ uv: true }),
    ),
    keep(toy({ picture: page })),
  );
  face.position.set(-0.35, 0.3, 0.108);
  group.add(face);
  await breathe();

  // The medal swings from the window's top edge
  const swing = new Group();
  swing.position.set(1.95, 2.0, 0.34);
  const medal = new Group();
  medal.position.y = -1.5;
  const gold: Coat = { tint: "#ffc12b", gloss: 1 };
  const face2 = new Clay()
    .add(
      drum(0.86, 0.16, coarse ? 36 : 52, 0.05),
      gloss("#ffb514"),
      at(0, 0, -0.08, Math.PI / 2),
    )
    .add(
      new TorusGeometry(0.76, 0.055, 10, coarse ? 36 : 52),
      gold,
      at(0, 0, 0.08),
    )
    .add(
      new TorusGeometry(0.76, 0.055, 10, coarse ? 36 : 52),
      gold,
      at(0, 0, -0.08),
    )
    .add(
      plate(starShape(), 0.09, 0.03, 6),
      { tint: "#fff1c4", gloss: 1, glow: 0.3 },
      at(0, 0.02, 0.11, 0, 0, 0, 0.42, 0.42, 1),
    )
    .add(
      plate(starShape(), 0.09, 0.03, 6),
      { tint: "#fff1c4", gloss: 1, glow: 0.3 },
      at(0, 0.02, -0.11, 0, 0, 0, 0.42, 0.42, 1),
    )
    .add(new TorusGeometry(0.15, 0.04, 8, 18), gold, at(0, 0.94, 0));
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + side * (0.35 + i * 0.36);
      for (const z of [0.1, -0.1])
        face2.add(
          ball(0.1, 0.045, 0.03, 10, 6),
          { tint: "#fff1c4", gloss: 0.9 },
          at(Math.cos(a) * 0.56, Math.sin(a) * 0.56, z, 0, 0, a + side * 1.05),
        );
    }
  medal.add(new Mesh(keep(face2.build()), plain));
  const ribbon = new Clay();
  for (const s of [-1, 1]) {
    ribbon.add(
      box(0.3, 1.2, 0.035, 0.01),
      { tint: s < 0 ? "#1c5cff" : "#e2354a", gloss: 0.3 },
      at(0.2 * s, -0.1, 0.02 * s, 0, 0, 0.3 * s),
    );
    ribbon.add(
      box(0.07, 1.2, 0.04, 0.01),
      { tint: "#ffffff", gloss: 0.3 },
      at(0.2 * s, -0.1, 0.022 * s, 0, 0, 0.3 * s),
    );
  }
  swing.add(new Mesh(keep(ribbon.build()), plain), medal);
  group.add(swing);

  const stage = pad(shop, 2.9, BRAND, -1.56);
  stage.mesh.position.z = 0.4;
  group.add(stage.mesh);
  const stars = flock(shop, starGeometry(), plain, coarse ? 14 : 22);
  group.add(stars.mesh);

  const hang = wobble(26, 1.5);
  let spin = 0;
  let speed = 0;
  let born = -1;
  return {
    group,
    span: 5.7,
    tall: 4.4,
    pitch: 0.12,
    yaw: -0.2,
    enter() {
      born = -1;
      hang.kick(2.6);
    },
    tap() {
      speed += 15;
      hang.kick(2.4);
      stars.throw(v3(1.95, 0.5, 0.7), 12, {
        speed: 1.6,
        up: 2.3,
        size: 0.2,
        long: 1.4,
      });
    },
    tick({ time, dt }) {
      if (born < 0) born = time;
      skin.uniforms.uPop.value = time - born;
      face.visible = time - born > 0.06;
      face.scale.setScalar(Math.max(0.001, pop(time - born)));
      stage.tick(time);
      swing.scale.setScalar(Math.max(0.001, pop(time - born - 0.5)));
      swing.rotation.z = hang.step(dt) * 0.5 + Math.sin(time * 1.2) * 0.04;
      speed *= Math.exp(-dt * 1.5);
      spin += speed * dt;
      // Come to rest facing out
      if (speed < 1.4)
        spin +=
          (Math.round(spin / Math.PI) * Math.PI - spin) * Math.min(1, dt * 4);
      medal.rotation.y = spin + Math.sin(time * 0.9) * 0.22;
      stars.tick(dt, -3.2);
    },
  };
}
const gloss = (tint: string): Coat => ({ tint, gloss: 1 });

// --- 醫療現場: a helper with a stethoscope and a heart ------------------------
function robot(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const skin = keep(toy());
  const shell: Coat = { tint: "#f6f9ff", gloss: 0.85 };
  const trim: Coat = { tint: BRAND, gloss: 0.9 };
  const rig = new Group();
  group.add(rig);

  // Body: an egg with a lit collar
  const body = new Clay()
    .add(ball(0.86, 0.98, 0.76, 26, 18), shell, at(0, -0.92, 0))
    .add(
      new TorusGeometry(0.5, 0.075, 10, 30),
      trim,
      at(0, -0.14, 0, Math.PI / 2),
    )
    .add(
      drum(0.34, 0.22, 20, 0.05),
      { tint: "#c9d6ee", gloss: 0.6 },
      at(0, -0.24, 0),
    )
    .add(
      ball(0.62, 0.2, 0.55, 22, 10),
      { tint: "#c9d6ee", gloss: 0.6 },
      at(0, -1.72, 0),
    );
  // Stethoscope
  body.add(
    sweep(
      new CatmullRomCurve3([
        v3(-0.42, -0.06, 0.1),
        v3(-0.46, -0.36, 0.52),
        v3(-0.24, -0.86, 0.78),
        v3(0.05, -1.08, 0.84),
        v3(0.3, -0.84, 0.78),
        v3(0.47, -0.36, 0.52),
        v3(0.42, -0.06, 0.1),
      ]),
      () => 0.045,
      40,
      7,
    ),
    { tint: "#1b2f78", gloss: 0.8 },
  );
  body.add(
    limb(v3(0.05, -1.08, 0.86), v3(0.12, -1.34, 0.78), 0.045, 0.045, 7),
    { tint: "#1b2f78", gloss: 0.8 },
  );
  body.add(
    drum(0.17, 0.08, 22, 0.03),
    { tint: "#dfe7f7", gloss: 1 },
    at(0.13, -1.42, 0.72, Math.PI / 2 - 0.1),
  );
  rig.add(new Mesh(keep(body.build()), skin));

  const heartShape = new Shape();
  heartShape.moveTo(0, -0.9);
  heartShape.bezierCurveTo(-1.5, 0.1, -0.9, 1.1, 0, 0.42);
  heartShape.bezierCurveTo(0.9, 1.1, 1.5, 0.1, 0, -0.9);
  const heartGeometry = keep(
    new Clay()
      .add(plate(heartShape, 0.3, 0.16, 10), {
        tint: "#ff5b6e",
        gloss: 0.9,
        glow: 0.45,
      })
      .build(),
  );
  const heart = new Mesh(heartGeometry, skin);
  heart.position.set(-0.3, -0.66, 0.72);
  heart.rotation.set(-0.06, -0.35, 0);
  rig.add(heart);

  const head = new Group();
  head.position.y = 0.78;
  const skull = new Clay()
    .add(box(2.5, 1.85, 1.6, 0.6, 4), shell)
    .add(
      box(2.06, 1.32, 0.4, 0.42, 3),
      { tint: "#0b1338", gloss: 1 },
      at(0, -0.02, 0.64),
    )
    .add(limb(v3(0, 0.9, 0), v3(0, 1.28, 0), 0.055, 0.045, 8), {
      tint: "#aebbd8",
      gloss: 0.9,
    });
  for (const s of [-1, 1]) {
    skull.add(
      drum(0.36, 0.2, 24, 0.07),
      trim,
      at(1.2 * s, 0, 0, 0, 0, (-Math.PI / 2) * s),
    );
    skull.add(
      drum(0.21, 0.06, 20, 0.02),
      { tint: CYAN, glow: 0.9 },
      at(1.4 * s, 0, 0, 0, 0, (-Math.PI / 2) * s),
    );
  }
  head.add(new Mesh(keep(skull.build()), skin));
  const lamp = new Mesh(
    keep(
      new Clay()
        .add(ball(0.17, 0.17, 0.17), { tint: AMBER, gloss: 0.9, glow: 0.8 })
        .build(),
    ),
    skin,
  );
  lamp.position.y = 1.42;
  head.add(lamp);
  const eyes = new Group();
  eyes.position.set(0, 0.06, 0.86);
  const eyeGeometry = keep(
    new Clay()
      .add(ball(0.17, 0.25, 0.05, 18, 12), { tint: CYAN, glow: 1 })
      .build(),
  );
  for (const s of [-1, 1]) {
    const eye = new Mesh(eyeGeometry, skin);
    eye.position.x = 0.45 * s;
    eyes.add(eye);
  }
  const smile = new Mesh(
    keep(
      new Clay()
        .add(
          sweep(
            new QuadraticBezierCurve3(
              v3(-0.26, 0, 0),
              v3(0, -0.24, 0.02),
              v3(0.26, 0, 0),
            ),
            () => 0.045,
            12,
            7,
          ),
          { tint: CYAN, glow: 1 },
        )
        .build(),
    ),
    skin,
  );
  smile.position.y = -0.3;
  eyes.add(smile);
  head.add(eyes);
  rig.add(head);

  const armGeometry = keep(
    new Clay()
      .add(ball(0.21, 0.21, 0.21, 14, 10), trim)
      .add(limb(v3(0, 0, 0), v3(0.5, -0.5, 0.12), 0.15, 0.13, 12), shell)
      .add(
        limb(v3(0.5, -0.5, 0.12), v3(0.6, -0.98, 0.3), 0.13, 0.12, 12),
        shell,
      )
      .add(ball(0.22, 0.24, 0.2, 14, 10), trim, at(0.61, -1.1, 0.34))
      .build(),
  );
  const arms = [-1, 1].map((s) => {
    const arm = new Mesh(armGeometry, skin);
    arm.position.set(0.8 * s, -0.5, 0);
    arm.scale.x = s;
    rig.add(arm);
    return arm;
  });

  const stage = pad(shop, 1.9, CYAN, -2.35);
  group.add(stage.mesh);
  const hearts = flock(shop, heartGeometry.clone(), skin, coarse ? 8 : 12);
  group.add(hearts.mesh);

  let wave = 0;
  let blink = 2;
  let beat = 0;
  let born = -1;
  const hop = wobble(120, 7);
  return {
    group,
    span: 4.3,
    tall: 5.1,
    pitch: 0.1,
    yaw: 0.22,
    enter() {
      born = -1;
      wave = 2.2;
    },
    tap() {
      wave = 2.4;
      hop.kick(5);
      hearts.throw(v3(-0.2, -0.3, 1.0), 6, {
        speed: 0.9,
        up: 1.7,
        size: 0.2,
        long: 1.9,
      });
    },
    tick({ time, dt, lean }) {
      if (born < 0) born = time;
      const grown = Math.max(0.001, pop(time - born));
      wave = Math.max(0, wave - dt);
      blink -= dt;
      if (blink < -0.14) blink = 1.6 + Math.random() * 3;
      beat = (beat + dt * (wave > 0 ? 1.9 : 1.1)) % 1;
      const thump =
        Math.exp(-beat * 7) + Math.exp(-Math.abs(beat - 0.22) * 16) * 0.6;
      rig.scale.setScalar(grown);
      rig.position.y = Math.sin(time * 1.5) * 0.08 + hop.step(dt) * 0.5;
      head.rotation.set(
        lean.y * 0.22 + 0.03,
        lean.x * 0.42,
        Math.sin(time * 1.1) * 0.05 +
          (wave > 0 ? Math.sin(time * 7) * 0.05 : 0),
      );
      eyes.position.x = lean.x * 0.12;
      eyes.position.y = 0.06 - lean.y * 0.08;
      eyes.children[0].scale.y = eyes.children[1].scale.y =
        blink < 0 ? 0.12 : 1;
      heart.scale.setScalar(0.24 * (1 + thump * 0.16));
      const up = ease(clamp(wave * 2));
      arms[0].rotation.set(0, 0, -0.12 - Math.sin(time * 1.5) * 0.05);
      arms[1].rotation.set(
        0,
        0,
        0.12 +
          Math.sin(time * 1.5) * 0.05 +
          up * (2.15 + Math.sin(time * 11) * 0.28),
      );
      stage.tick(time);
      hearts.tick(dt, 0.1);
    },
  };
}

// --- 從後端到雲端: code, servers, a cloud --------------------------------------
function code(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const skin = keep(toy({ pops: true }));
  const plain = keep(toy());
  const set = new Clay();
  set.from(0, 0, 0, 0);
  set.add(
    plate(roundedRect(3.3, 2.3, 0.2), 0.18, 0.04, 6),
    { tint: "#0c1a52", gloss: 0.8 },
    at(0.1, -0.1, 0),
  );
  set.add(
    plate(roundedRect(3.3, 0.36, 0.14), 0.04, 0.01, 5),
    { tint: "#2450c8", gloss: 0.7 },
    at(0.1, 0.87, 0.13),
  );
  ["#ff6b5e", "#ffc24a", "#5fd06a"].forEach((tint, i) =>
    set.add(
      ball(0.07, 0.07, 0.04, 12, 8),
      { tint, glow: 0.9 },
      at(-1.35 + i * 0.21, 0.87, 0.17),
    ),
  );
  const lines: [number, number, string][] = [
    [0, 0.7, "#ff9a3d"],
    [0, 1.15, SKY],
    [0.24, 0.9, "#ffffff"],
    [0.24, 1.3, AMBER],
    [0.48, 0.75, CYAN],
    [0.24, 0.55, "#ffffff"],
    [0, 0.34, SKY],
  ];
  lines.forEach(([indent, long, tint], i) => {
    const x = -1.32 + indent;
    set.from(x, 0.52 - i * 0.235, 0.14, 0.3 + i * 0.1);
    set.add(
      box(long, 0.1, 0.07, 0.045, 2),
      { tint, gloss: 0.5, glow: 0.55 },
      at(x + long / 2, 0.52 - i * 0.235, 0.14),
    );
  });
  // Two servers at its foot
  [0, 1].forEach((k) => {
    set.from(1.45, -1.3, 0.85, 0.55 + k * 0.14);
    set.add(
      box(1.25, 0.42, 0.85, 0.09, 2),
      { tint: k ? "#e9f0ff" : "#c4d4f5", gloss: 0.7 },
      at(1.45, -1.26 + k * 0.46, 0.75),
    );
    for (let i = 0; i < 3; i++)
      set.add(
        ball(0.05, 0.05, 0.03, 10, 6),
        { tint: i === 2 ? AMBER : "#38e07b", glow: 1 },
        at(1.05 + i * 0.16, -1.26 + k * 0.46, 1.19),
      );
    set.add(
      box(0.42, 0.05, 0.03, 0.012),
      { tint: BRAND, glow: 0.4 },
      at(1.76, -1.26 + k * 0.46, 1.18),
    );
  });
  group.add(new Mesh(keep(set.build({ pops: true })), skin));
  // </> in front of the page
  const tag = new Group();
  const amber: Coat = { tint: AMBER, gloss: 0.9, glow: 0.4 };
  const thick = 0.1;
  tag.add(
    new Mesh(
      keep(
        new Clay()
          .add(
            limb(v3(-0.42, 0.42, 0), v3(-0.86, 0, 0), thick, thick, 10),
            amber,
          )
          .add(
            limb(v3(-0.86, 0, 0), v3(-0.42, -0.42, 0), thick, thick, 10),
            amber,
          )
          .add(limb(v3(0.42, 0.42, 0), v3(0.86, 0, 0), thick, thick, 10), amber)
          .add(
            limb(v3(0.86, 0, 0), v3(0.42, -0.42, 0), thick, thick, 10),
            amber,
          )
          .add(limb(v3(0.17, 0.58, 0), v3(-0.17, -0.58, 0), thick, thick, 10), {
            tint: "#ffffff",
            gloss: 0.9,
            glow: 0.35,
          })
          .build(),
      ),
      plain,
    ),
  );
  group.add(tag);
  const cloud = new Mesh(
    keep(
      new Clay()
        .add(
          ball(0.42, 0.42, 0.36),
          { tint: "#ffffff", gloss: 0.5 },
          at(0, 0.08, 0),
        )
        .add(
          ball(0.32, 0.31, 0.3),
          { tint: "#ffffff", gloss: 0.5 },
          at(-0.42, -0.05, 0),
        )
        .add(
          ball(0.34, 0.33, 0.3),
          { tint: "#ffffff", gloss: 0.5 },
          at(0.42, -0.04, 0),
        )
        .add(
          box(1.2, 0.34, 0.5, 0.16, 3),
          { tint: "#ffffff", gloss: 0.5 },
          at(0, -0.2, 0),
        )
        .add(limb(v3(0, -0.24, 0.3), v3(0, 0.08, 0.38), 0.05, 0.05, 8), {
          tint: BRAND,
          glow: 0.6,
        })
        .add(limb(v3(-0.13, -0.05, 0.36), v3(0, 0.1, 0.39), 0.05, 0.05, 8), {
          tint: BRAND,
          glow: 0.6,
        })
        .add(limb(v3(0.13, -0.05, 0.36), v3(0, 0.1, 0.39), 0.05, 0.05, 8), {
          tint: BRAND,
          glow: 0.6,
        })
        .build(),
    ),
    plain,
  );
  group.add(cloud);
  const bits = flock(
    shop,
    new Clay()
      .add(box(0.8, 0.8, 0.8, 0.12), { tint: CYAN, gloss: 0.6, glow: 0.7 })
      .build(),
    plain,
    coarse ? 10 : 16,
  );
  group.add(bits.mesh);
  let born = -1;
  let speed = 0;
  let spin = 0;
  return {
    group,
    span: 4.5,
    tall: 3.7,
    pitch: 0.16,
    yaw: -0.32,
    enter() {
      born = -1;
    },
    tap() {
      born = -1;
      speed = 13;
      bits.throw(v3(1.45, -0.6, 0.9), 8, {
        speed: 0.7,
        up: 3,
        size: 0.13,
        long: 1.2,
      });
    },
    tick({ time, dt }) {
      if (born < 0) born = time;
      const age = time - born;
      skin.uniforms.uPop.value = age;
      speed *= Math.exp(-dt * 1.7);
      spin += speed * dt;
      if (speed < 1)
        spin += (Math.round(spin / TAU) * TAU - spin) * Math.min(1, dt * 4);
      tag.position.set(0.88, 0.06 + Math.sin(time * 1.4) * 0.07, 0.8);
      tag.rotation.set(0, spin + Math.sin(time * 0.8) * 0.22, 0);
      tag.scale.setScalar(Math.max(0.001, pop(age - 0.5)) * 0.78);
      cloud.position.set(1.42, 1.3 + Math.sin(time * 1.1 + 1) * 0.08, 0.5);
      cloud.rotation.y = Math.sin(time * 0.7) * 0.25;
      cloud.scale.setScalar(Math.max(0.001, pop(age - 0.75)) * 0.86);
      bits.tick(dt, 0.4);
    },
  };
}

// --- 把 AI 放進流程: the star at the core, work running around it ----------------
function spark(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const skin = keep(toy());
  const core = new Group();
  core.add(
    new Mesh(
      keep(
        new Clay()
          .add(plate(starShape(0.06), 0.34, 0.12, 8), {
            tint: AMBER,
            gloss: 1,
            glow: 0.4,
          })
          .add(
            plate(starShape(0.06), 0.3, 0.1, 8),
            { tint: AMBER, gloss: 1, glow: 0.4 },
            at(0, 0, 0, 0, Math.PI / 2, 0, 0.6, 0.6, 0.7),
          )
          .build(),
      ),
      skin,
    ),
  );
  group.add(core);
  // Three tracks; what runs on them are the steps of a flow
  const tracks = (
    [
      [1.62, 1.12, 0.3, SKY],
      [1.92, 1.05, -0.62, BRAND],
      [2.22, 1.16, 1.05, "#4a6fe8"],
    ] as const
  ).map(([radius, tip, roll, tint], i) => {
    const track = new Group();
    track.rotation.set(tip, 0, roll);
    track.rotation.order = "ZXY";
    const wheel = new Group();
    const clay = new Clay().add(
      new TorusGeometry(radius, 0.022, 6, coarse ? 56 : 84),
      { tint, gloss: 0.4, glow: 0.6 },
    );
    const count = 3 + (i % 2);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU + i;
      const place = at(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      if (k === 0)
        clay.add(
          box(0.36, 0.36, 0.36, 0.08, 2),
          { tint: "#ffffff", gloss: 0.9 },
          place,
        );
      else if (k === 1)
        clay.add(
          new IcosahedronGeometry(0.22, 1),
          { tint: CYAN, gloss: 0.9, glow: 0.3 },
          place,
        );
      else
        clay.add(
          ball(0.17, 0.17, 0.17, 14, 10),
          { tint: k === 2 ? CORAL : AMBER, gloss: 0.9 },
          place,
        );
    }
    wheel.add(new Mesh(keep(clay.build()), skin));
    track.add(wheel);
    group.add(track);
    return wheel;
  });
  const stage = pad(shop, 1.7, BRAND, -1.85);
  group.add(stage.mesh);
  const stars = flock(shop, starGeometry(), skin, coarse ? 12 : 20);
  group.add(stars.mesh);
  const jump = wobble(110, 6);
  let rush = 0;
  let spin = 0;
  let whirl = 0; // what is left of its turns
  let born = -1;
  return {
    group,
    span: 5,
    tall: 4.4,
    pitch: 0.22,
    enter() {
      born = -1;
      rush = 1;
      whirl = TAU;
    },
    tap() {
      rush = 1;
      whirl += TAU;
      jump.kick(7);
      stars.throw(v3(0, 0, 0.3), 12, {
        speed: 2.4,
        up: 1.6,
        size: 0.2,
        long: 1.3,
      });
    },
    tick({ time, dt }) {
      if (born < 0) born = time;
      const age = time - born;
      rush = Math.max(0, rush - dt * 0.55);
      spin += dt * (0.7 + rush * 7);
      whirl *= Math.exp(-dt * 1.7);
      core.rotation.y = Math.sin(time * 0.8) * 0.55 - whirl;
      core.scale.setScalar(
        Math.max(0.001, pop(age)) *
          (1.02 + Math.sin(time * 2.1) * 0.04 + jump.step(dt) * 0.5),
      );
      core.position.y = Math.sin(time * 1.3) * 0.07;
      tracks.forEach((wheel, i) => {
        wheel.rotation.z = spin * (0.55 - i * 0.13) * (i % 2 ? -1 : 1);
        wheel.scale.setScalar(Math.max(0.001, pop(age - 0.18 - i * 0.12)));
      });
      stage.tick(time);
      stars.tick(dt, -1.6);
    },
  };
}

// --- 為日常留下聲音: notes in a ring that keeps the beat --------------------------
function note(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const synth = createSynth(0.1);
  keep({ dispose: synth.close });
  const skin = keep(toy());
  const notes = new Mesh(keep(eighthNotes(CORAL, 0.25).build()), skin);
  group.add(notes);
  const disc = new Group();
  const vinyl = new Clay()
    .add(
      drum(1.22, 0.08, coarse ? 40 : 60, 0.03),
      { tint: "#12182c", gloss: 1 },
      at(0, 0, -0.04, Math.PI / 2),
    )
    .add(
      drum(0.4, 0.1, 28, 0.02),
      { tint: AMBER, gloss: 0.7 },
      at(0, 0, -0.05, Math.PI / 2),
    )
    .add(
      box(0.3, 0.06, 0.12, 0.02),
      { tint: "#ffffff", gloss: 0.6 },
      at(0.2, 0, 0),
    );
  for (const r of [0.62, 0.78, 0.94, 1.1])
    vinyl.add(
      new TorusGeometry(r, 0.012, 4, coarse ? 40 : 60),
      { tint: "#4a5678", gloss: 1 },
      at(0, 0, 0.04),
    );
  disc.add(new Mesh(keep(vinyl.build()), skin));
  disc.position.z = -0.45;
  group.add(disc);
  // Loudness, all the way round
  const count = 36;
  const tones = [BRAND, "#7a6bff", CORAL, AMBER].map((hex) => new Color(hex));
  const barGeometry = keep(
    new Clay()
      .add(box(1, 1, 1, 0.3, 1).translate(0, 0.5, 0), {
        tint: "#ffffff",
        gloss: 0.5,
        glow: 0.45,
      })
      .build(),
  );
  const bars = keep(new InstancedMesh(barGeometry, skin, count));
  bars.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    const t = (i / count) * tones.length;
    const color = tones[Math.floor(t)]
      .clone()
      .lerp(tones[(Math.floor(t) + 1) % tones.length], t % 1);
    // The shader squares its colours on the way in
    bars.setColorAt(i, color.convertLinearToSRGB().multiply(color));
  }
  group.add(bars);
  const small = flock(shop, eighthNotes(AMBER, 0.5).build(), skin, 10);
  group.add(small.mesh);
  const m = new Matrix4();
  const hop = wobble(120, 6);
  let loud = 0.4;
  let beat = 0;
  let born = -1;
  let tune = 0;
  const melody = [
    [523.25, 659.25, 783.99, 987.77],
    [587.33, 698.46, 880, 1046.5],
    [659.25, 783.99, 987.77, 1174.66],
  ];
  return {
    group,
    span: 4.9,
    tall: 4.5,
    pitch: 0.12,
    yaw: 0.28,
    enter() {
      born = -1;
    },
    tap() {
      loud = 1.5;
      hop.kick(6);
      small.throw(v3(0.2, 0.8, 0.5), 5, {
        speed: 1.2,
        up: 1.8,
        size: 0.26,
        long: 1.7,
      });
      melody[tune++ % melody.length].forEach((frequency, i) => {
        synth.note(frequency, i * 0.12, 0.6, "triangle", 0.6);
        synth.note(frequency * 2, i * 0.12, 0.35, "sine", 0.12);
      });
    },
    tick({ time, dt }) {
      if (born < 0) born = time;
      const age = time - born;
      loud += (0.42 - loud) * Math.min(1, dt * 0.9);
      beat += dt * (1.5 + loud);
      const thump = Math.exp(-(beat % 1) * 5);
      notes.scale.setScalar(
        Math.max(0.001, pop(age)) * (1 + thump * 0.06 * (1 + loud)),
      );
      notes.position.set(-0.3, 0.08 + hop.step(dt) * 0.4, 0.34);
      notes.rotation.set(
        0,
        Math.sin(time * 0.9) * 0.3,
        Math.sin(beat * Math.PI) * 0.06,
      );
      disc.rotation.z = -time * 1.6;
      disc.scale.setScalar(Math.max(0.001, pop(age - 0.12)));
      const open = clamp((age - 0.25) * 1.6);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        const wave = Math.abs(
          Math.sin(beat * 2.1 + i * 0.9) * Math.sin(beat * 1.3 - i * 0.47),
        );
        const tall = 0.12 + (wave * 0.62 + thump * 0.16) * loud * 1.5;
        m.makeRotationZ(a - Math.PI / 2)
          .setPosition(Math.cos(a) * 1.5, Math.sin(a) * 1.5, -0.45)
          .multiply(
            at(
              0,
              0,
              0,
              0,
              0,
              0,
              0.13 * open + 0.001,
              tall * open + 0.001,
              0.13 * open + 0.001,
            ),
          );
        bars.setMatrixAt(i, m);
      }
      bars.instanceMatrix.needsUpdate = true;
      small.tick(dt, -0.4);
    },
  };
}

// --- 立足台灣: the island in hexagons, a voice under every one -------------------
function taiwan(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const land = keep(toy({ wave: true }));
  const skin = keep(toy());
  const map = new Group();
  group.add(map);
  // The island leans back; a hexagon is one unit wide in the data
  const S = 0.21;
  map.scale.setScalar(S);
  const cells = hexes as [number, number, number][];
  const prism = new CylinderGeometry(0.5, 0.545, 1, 6, 1).translate(0, 0.5, 0);
  const field = keep(
    new InstancedMesh(
      keep(
        new Clay()
          .add(prism.toNonIndexed(), { tint: "#ffffff", gloss: 0.35 })
          .build(),
      ),
      land,
      cells.length,
    ),
  );
  const low = new Color("#15a084");
  const mid = new Color("#6fdc7c");
  const high = new Color("#fff0b0");
  const color = new Color();
  const m = new Matrix4();
  cells.forEach(([x, y, h], i) => {
    m.makeScale(1, h * 1.45 + 0.25, 1).setPosition(x, 0, -y);
    field.setMatrixAt(i, m);
    const t = clamp((h - 0.18) / 1.7);
    color
      .copy(t < 0.5 ? low : mid)
      .lerp(t < 0.5 ? mid : high, t < 0.5 ? t * 2 : t * 2 - 1);
    // Every cell a shade of its own
    color.offsetHSL(0, 0, (((i * 37) % 17) / 17 - 0.5) * 0.05);
    field.setColorAt(i, color);
  });
  field.frustumCulled = false;
  map.add(field);

  const time0 = { value: 0 };
  const sea = new Mesh(
    keep(new CircleGeometry(21, 64)),
    keep(
      beam(
        CYAN,
        `vec2 p = (vUv - 0.5) * 2.0; float r = length(p * vec2(1.35, 1.0));
         float rings = pow(0.5 + 0.5 * sin(r * 34.0 - uTime * 1.3), 9.0) * smoothstep(1.0, 0.35, r) * 0.5;
         return rings + smoothstep(1.0, 0.0, r) * 0.42;`,
        { uTime: time0 },
      ),
    ),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.02;
  sea.renderOrder = 2;
  map.add(sea);

  // Voices: speech bubbles over the island
  const bubbleShape = roundedRect(1.5, 1, 0.32);
  const bubble = (tint: string) =>
    new Clay()
      .add(plate(bubbleShape, 0.22, 0.06, 6), { tint, gloss: 0.8, glow: 0.25 })
      .add(
        plate(
          polygon([
            [-0.32, -0.42],
            [0.06, -0.42],
            [-0.3, -0.86],
          ]),
          0.2,
          0.04,
        ),
        { tint, gloss: 0.8, glow: 0.25 },
      )
      .add(ball(0.1, 0.1, 0.06, 10, 6), { tint: NAVY }, at(-0.36, 0, 0.17))
      .add(ball(0.1, 0.1, 0.06, 10, 6), { tint: NAVY }, at(0, 0, 0.17))
      .add(ball(0.1, 0.1, 0.06, 10, 6), { tint: NAVY }, at(0.36, 0, 0.17));
  const colours = ["#ffffff", AMBER, "#8cc2ff", "#ff9d86"];
  const voices = colours.map((tint) => {
    const mesh = new Mesh(keep(bubble(tint).build()), skin);
    mesh.visible = false;
    map.add(mesh);
    return { mesh, from: new Vector3(), life: 0 };
  });
  let nextVoice = 0;
  const speak = (cell: number) => {
    const [x, y, h] = cells[cell];
    const voice = voices[nextVoice++ % voices.length];
    voice.from.set(x, h * 1.45 + 0.4, -y);
    voice.life = 3.4;
  };
  const wave = land.uniforms.uWave.value as Vector3;
  const roll = dice(11);
  const inverse = new Matrix4();
  const origin = v3(0, 0, 0);
  const direction = v3(0, 0, 0);
  function find(ray: Ray): Hit | null {
    inverse.copy(map.matrixWorld).invert();
    origin.copy(ray.origin).applyMatrix4(inverse);
    direction.copy(ray.direction).transformDirection(inverse);
    if (direction.y > -0.05) return null;
    const t = (0.8 - origin.y) / direction.y;
    const x = origin.x + direction.x * t;
    const z = origin.z + direction.z * t;
    let best = -1;
    let near = 1.4;
    cells.forEach(([cx, cy], i) => {
      const far = Math.hypot(cx - x, -cy - z);
      if (far < near) {
        near = far;
        best = i;
      }
    });
    return best < 0 ? null : { part: "land", key: best };
  }
  let quiet = 1.4;
  let born = -1;
  return {
    group,
    span: 5.2,
    tall: 6.3,
    pitch: 0.95,
    yaw: -0.12,
    find,
    enter() {
      born = -1;
      wave.set(3, -14, 0);
    },
    tap(hit) {
      const cell = hit ? hit.key : Math.floor(Math.random() * cells.length);
      wave.set(cells[cell][0], -cells[cell][1], 0);
      quiet = 2;
      speak(cell);
    },
    tick({ time, dt }) {
      if (born < 0) born = time;
      wave.z += dt;
      land.uniforms.uTide.value = time;
      time0.value = time;
      map.scale.setScalar(S * Math.max(0.001, pop((time - born) * 0.8)));
      quiet -= dt;
      if (quiet < 0) {
        quiet = 1.1 + roll() * 0.9;
        speak(Math.floor(roll() * (cells.length - 9)));
      }
      for (const voice of voices) {
        voice.life = Math.max(0, voice.life - dt);
        voice.mesh.visible = voice.life > 0;
        if (!voice.mesh.visible) continue;
        const t = 3.4 - voice.life;
        voice.mesh.position.copy(voice.from);
        voice.mesh.position.y += 1.5 + t * 0.35;
        voice.mesh.rotation.set(-0.85, Math.sin(time + voice.from.x) * 0.2, 0);
        voice.mesh.scale.setScalar(
          (coarse ? 2.1 : 1.8) *
            Math.max(0.001, pop(t * 1.4)) *
            clamp(voice.life * 3),
        );
      }
    },
  };
}

// --- The LAI mark, put together in front of you ----------------------------------
function mark(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const skin = keep(toy());
  const parts = (["l", "aLeft", "aRight", "i"] as const).map((name) => {
    const mesh = new Mesh(
      keep(
        new Clay()
          .add(plate(letters[name](), 0.34, 0.03, 6), {
            tint: letterTints[name],
            gloss: 0.9,
          })
          .build(),
      ),
      skin,
    );
    group.add(mesh);
    return mesh;
  });
  const [L, left, right, I] = parts;
  const star = new Mesh(
    keep(
      new Clay()
        .add(plate(starShape(), 0.3, 0.1, 8), {
          tint: AMBER,
          gloss: 1,
          glow: 0.55,
        })
        .build(),
    ),
    skin,
  );
  const behind = new Mesh(star.geometry, skin);
  group.add(star, behind);
  const stage = pad(shop, 1.75, AMBER, -0.86);
  group.add(stage.mesh);
  const stars = flock(shop, starGeometry(), skin, coarse ? 18 : 28);
  group.add(stars.mesh);
  const squash = wobble(150, 7);
  let born = -1;
  let clapped = false;
  let lit = false;
  // 0 → 1 with a landing that overshoots a little
  const land = (t: number) => {
    const x = clamp(t);
    return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
  };
  return {
    group,
    span: 2.5,
    tall: 2.15,
    pitch: 0.1,
    yaw: -0.28,
    again: true,
    enter() {
      born = -1;
    },
    tap() {
      born = -1;
    },
    tick({ time, dt }) {
      if (born < 0) {
        born = time;
        clapped = lit = false;
      }
      const age = time - born;
      const l = land((age - 0.1) / 0.75);
      const a = land((age - 0.75) / 0.5);
      const i = land((age - 1.25) / 0.7);
      const s = pop(age - 1.95);
      if (!clapped && age > 1.02) {
        clapped = true;
        squash.kick(-4.2);
      }
      if (!lit && age > 2.0) {
        lit = true;
        squash.kick(3);
        stars.throw(v3(STAR_SPOT[0], STAR_SPOT[1], 0.3), coarse ? 14 : 22, {
          speed: 1.5,
          up: 1.2,
          size: 0.09,
          long: 1.5,
        });
      }
      const bounce = squash.step(dt);
      L.position.set((l - 1) * 3.4, 0, (1 - l) * 1.2);
      L.rotation.set(0, (1 - l) * -2.6, (1 - l) * 0.9);
      left.position.set((a - 1) * 2.6, (1 - a) * 1.7, (1 - a) * 1.4);
      left.rotation.set((1 - a) * 1.4, 0, (1 - a) * 1.2);
      right.position.set((1 - a) * 2.6, (1 - a) * 1.7, (1 - a) * 1.4);
      right.rotation.set((1 - a) * -1.4, 0, (a - 1) * 1.2);
      I.position.set((1 - i) * 1.2, (1 - i) * 3, 0);
      I.rotation.set((1 - i) * 2.4, 0, 0);
      for (const part of parts)
        part.scale.set(1 - bounce * 0.22, 1 + bounce * 0.4, 1);
      L.visible = age > 0.1;
      left.visible = right.visible = age > 0.75;
      I.visible = age > 1.25;
      star.visible = s > 0;
      star.position.set(
        STAR_SPOT[0],
        STAR_SPOT[1],
        0.3 + Math.sin(time * 1.6) * 0.03,
      );
      star.scale.setScalar(
        Math.max(0.001, s) * 0.21 * (1 + Math.sin(time * 2.4) * 0.05),
      );
      star.rotation.set(
        Math.sin(time * 1.1) * 0.12,
        Math.sin(time * 0.9) * 0.45,
        0,
      );
      behind.visible = star.visible;
      behind.position.set(STAR_SPOT[0], STAR_SPOT[1], -star.position.z);
      behind.scale.copy(star.scale);
      behind.rotation.copy(star.rotation);
      stage.tick(time);
      stars.tick(dt, -1.8);
    },
  };
}

// --- A floor of sound under the records -------------------------------------------
function bars(shop: Shop): Model {
  const { keep, coarse } = shop;
  const group = new Group();
  const columns = coarse ? 26 : 44;
  const rows = coarse ? 7 : 9;
  const material = keep(
    new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTouch: { value: new Vector3(0, 0, 99) },
        uOn: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uOn; uniform vec3 uTouch;
        varying float vUp, vSide, vX, vFar;
        void main() {
          vec2 c = instanceMatrix[3].xz;
          float beat = exp(-fract(uTime * 1.6) * 4.0);
          float h = 0.25 + 2.3 * abs(sin(c.x * 0.8 + uTime * 1.1) * sin(c.x * 0.33 - uTime * 1.7 + c.y * 0.6));
          h += beat * 0.8 * (0.5 + 0.5 * sin(c.x * 2.0 + c.y));
          float ring = distance(c, uTouch.xy) - uTouch.z * 9.0;
          h += 4.5 * exp(-ring * ring * 0.4) * exp(-uTouch.z * 1.1);
          vec3 p = position;
          p.y *= h * uOn + 0.02;
          vUp = position.y * h; vSide = normal.y > 0.5 ? 1.0 : normal.z > 0.5 ? 0.62 : 0.4;
          vX = c.x / ${(columns / 2).toFixed(1)};
          vec4 view = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
          vFar = smoothstep(${(rows * 0.5).toFixed(1)}, ${(-rows * 0.5).toFixed(1)}, c.y);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        varying float vUp, vSide, vX, vFar;
        void main() {
          float t = vX * 0.5 + 0.5;
          vec3 c = mix(vec3(0.18, 0.55, 1.0), vec3(0.55, 0.36, 1.0), smoothstep(0.0, 0.4, t));
          c = mix(c, vec3(1.0, 0.42, 0.42), smoothstep(0.35, 0.72, t));
          c = mix(c, vec3(1.0, 0.72, 0.16), smoothstep(0.7, 1.0, t));
          c *= vSide * (0.35 + 1.05 * smoothstep(0.0, 2.6, vUp));
          gl_FragColor = vec4(mix(c, vec3(0.03, 0.085, 0.24), vFar * 0.55), 1.0);
        }`,
    }),
  );
  const field = keep(
    new InstancedMesh(
      keep(new BoxGeometry(0.74, 1, 0.74).translate(0, 0.5, 0)),
      material,
      columns * rows,
    ),
  );
  field.frustumCulled = false;
  const m = new Matrix4();
  for (let i = 0; i < columns; i++)
    for (let k = 0; k < rows; k++)
      field.setMatrixAt(
        i * rows + k,
        m.makeTranslation(i - (columns - 1) / 2, 0, k - (rows - 1) / 2),
      );
  group.add(field);
  const touch = material.uniforms.uTouch.value as Vector3;
  const inverse = new Matrix4();
  return {
    group,
    span: columns * (coarse ? 0.86 : 0.98),
    pitch: 0.42,
    reach: 0.25,
    find(ray) {
      inverse.copy(group.matrixWorld).invert();
      const o = ray.origin.clone().applyMatrix4(inverse);
      const d = ray.direction.clone().transformDirection(inverse);
      const t = d.y < 0 ? -o.y / d.y : 0;
      return {
        part: "floor",
        key: Math.round((o.x + d.x * t) * 100),
      };
    },
    tap(hit) {
      touch.set(hit ? hit.key / 100 : 0, 0, 0);
    },
    tick({ time, dt, p }) {
      material.uniforms.uTime.value = time;
      material.uniforms.uOn.value +=
        (clamp(1.4 - Math.abs(p) * 1.2) - material.uniforms.uOn.value) *
        Math.min(1, dt * 4);
      touch.z += dt;
    },
  };
}

export type ExhibitName =
  | "award"
  | "robot"
  | "code"
  | "spark"
  | "note"
  | "taiwan"
  | "mark"
  | "story"
  | "bars"
  | "street";
export const exhibits: Record<
  ExhibitName,
  (shop: Depot, element: HTMLElement) => Model | Promise<Model>
> = {
  award,
  robot,
  code,
  spark,
  note,
  taiwan,
  mark,
  story,
  bars,
  // The largest of them: its code comes when it is needed, like its pictures
  street: async (shop, element) =>
    (await import("./streetModel")).createStreet(shop, element),
};
