import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Shape,
  ShaderMaterial,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  Vector3,
} from "three";
import type { BufferGeometry, Object3D, WebGLRenderer } from "three";
import { brandLogo } from "./data/brandMark";
import type { WorkId } from "./data/works";
import {
  at,
  ball,
  box,
  Clay,
  dressed,
  drum,
  dye,
  limb,
  plate,
  polygon,
  roundedRect,
  starShape,
  TAU,
  v3,
} from "./worldKit";
import type { Coat, Shop, Toy } from "./worldKit";

// The work gallery's 3D parts (src/universeWorld.ts moves them): product
// screens in units of their own width, what floats around each of them, and
// the letters of the LAI mark.

// --- The LAI mark -----------------------------------------------------------
// The letters' outlines, a hundred of the mark's units to one, centred.
const outline = (points: string) =>
  polygon(
    points
      .split(" ")
      .map((pair) => pair.split(",").map(Number))
      .map(([x, y]) => [(x - 111) / 100, (100 - y) / 100] as [number, number]),
  );
export const letters: Record<"l" | "aLeft" | "aRight" | "i", () => Shape> = {
  l: () => outline(brandLogo.l),
  aLeft: () => outline(brandLogo.aLeft),
  aRight: () => outline(brandLogo.aRight),
  i: () => {
    const { x, y, width, height } = brandLogo.i;
    return outline(
      `${x},${y} ${x + width},${y} ${x + width},${y + height} ${x},${y + height}`,
    );
  },
};
export const letterTints = {
  l: "#1b5be0",
  aLeft: "#2e8bff",
  aRight: "#8cc2ff",
  i: "#1b5be0",
};
export const STAR_SPOT = [
  (brandLogo.starCenter[0] - 111) / 100,
  (100 - brandLogo.starCenter[1]) / 100,
] as const;

// --- Screens ----------------------------------------------------------------
// Unit width 1; the 1280×800 screenshot sits under a small browser bar.
const SW = 0.965;
const SH = SW * 0.625;
const BAR = 0.042;

export type Face = {
  accent: string;
  id: WorkId;
  material: ShaderMaterial;
  load(): Promise<void>;
};

export function createFaces(
  { keep }: Shop,
  renderer: WebGLRenderer,
  works: { id: WorkId; accent: string; image: string }[],
  alive: () => boolean,
): Face[] {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return works.map(({ id, accent, image: source }) => {
    const texture = keep(new Texture());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = anisotropy;
    const material = keep(
      new ShaderMaterial({
        uniforms: {
          map: { value: texture },
          uSheen: { value: -1 },
          uDim: { value: 0 },
          uReady: { value: 0 },
          uFog: { value: new Color(dressed().fog) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform float uSheen, uDim, uReady; uniform vec3 uFog;
          varying vec2 vUv;
          void main() {
            vec3 color = mix(vec3(0.02, 0.05, 0.16), texture2D(map, vUv).rgb, uReady);
            float band = vUv.x + vUv.y * 0.55 - uSheen;
            color += 0.2 * smoothstep(0.2, 0.0, abs(band)) + 0.14 * smoothstep(0.035, 0.0, abs(band - 0.3));
            gl_FragColor = vec4(mix(color, uFog, uDim), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    let asked = false;
    return {
      id,
      accent,
      material,
      // Decoded off the main thread, uploaded one per call: no long frame
      // while someone is scrolling.
      async load() {
        if (asked) return;
        asked = true;
        const image = new Image();
        image.src = source;
        try {
          await image.decode();
        } catch {
          return;
        }
        if (!alive()) return;
        texture.image = image;
        texture.needsUpdate = true;
        renderer.initTexture(texture);
        material.uniforms.uReady.value = 1;
      },
    };
  });
}

export function createScreens({ keep }: Shop, body: Toy) {
  const frame = keep(
    new Clay()
      .add(plate(roundedRect(1, SH + BAR + 0.035, 0.032), 0.03, 0.006, 5), {
        tint: "#101f4d",
        gloss: 0.7,
      })
      .add(
        ball(0.0066, 0.0066, 0.003, 10, 6),
        { tint: "#ff6b5e", glow: 1 },
        at(-0.455, SH / 2 + 0.004, 0.0215),
      )
      .add(
        ball(0.0066, 0.0066, 0.003, 10, 6),
        { tint: "#ffc24a", glow: 1 },
        at(-0.432, SH / 2 + 0.004, 0.0215),
      )
      .add(
        ball(0.0066, 0.0066, 0.003, 10, 6),
        { tint: "#5fd06a", glow: 1 },
        at(-0.409, SH / 2 + 0.004, 0.0215),
      )
      .build(),
  );
  const pane = keep(new ShapeGeometry(roundedRect(SW, SH, 0.016), 5));
  const position = pane.getAttribute("position");
  const uv = pane.getAttribute("uv");
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / SW + 0.5, position.getY(i) / SH + 0.5);
  return (face: Face, skin: Toy = body) => {
    const group = new Group();
    const front = new Mesh(pane, face.material);
    front.position.set(0, -BAR / 2, 0.0225);
    group.add(new Mesh(frame, skin), front);
    return group;
  };
}

// A soft round light behind things
export function createFlares({ keep }: Shop) {
  const plane = keep(new PlaneGeometry(1, 1));
  return (color: string, power: number) => {
    const material = keep(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: dressed().bright ? NormalBlending : AdditiveBlending,
        uniforms: {
          uColor: { value: new Color(dye(color)).convertLinearToSRGB() },
          uPower: { value: power },
        },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uPower; varying vec2 vUv; void main() { float d = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(uColor, d * d * uPower); }`,
      }),
    );
    const mesh = new Mesh(plane, material);
    mesh.renderOrder = -5;
    return mesh;
  };
}

// --- What floats around each screen, in units of the screen's width ----------
export type Prop = {
  node: Object3D;
  home: Vector3;
  spin: Vector3; // y > 1 and z > 0.5 turn all the way round, the rest sway
  phase: number;
};

export function createProps(
  { coarse, keep }: Shop,
  id: WorkId,
  skin: Toy,
): Prop[] {
  const weld = (clay: Clay) => new Mesh(keep(clay.build()), skin);
  const same = (geometry: BufferGeometry) => new Mesh(geometry, skin);
  const prop = (
    node: Object3D,
    home: [number, number, number],
    spin: [number, number, number],
    phase: number,
  ): Prop => ({
    node,
    home: new Vector3(...home),
    spin: new Vector3(...spin),
    phase,
  });
  const amber: Coat = { tint: "#ffb020", gloss: 0.9 };
  const white: Coat = { tint: "#ffffff", gloss: 0.6 };
  const round = coarse ? 24 : 36;

  if (id === "familyfinhealth") {
    const red: Coat = { tint: "#e2354a", gloss: 0.7 };
    const lit: Coat = { tint: "#ffd76a", gloss: 0.4, glow: 0.85 };
    const house = new Clay()
      .add(box(0.15, 0.11, 0.1, 0.008), white, at(0, -0.02, 0))
      .add(
        plate(
          polygon([
            [-0.1, 0.03],
            [0.1, 0.03],
            [0, 0.115],
          ]),
          0.12,
          0.008,
        ),
        red,
      )
      .add(box(0.022, 0.05, 0.022, 0.004), red, at(0.05, 0.09, 0.01))
      .add(box(0.034, 0.06, 0.012, 0.004), red, at(-0.035, -0.043, 0.05))
      .add(box(0.036, 0.036, 0.01, 0.004), lit, at(0.032, -0.02, 0.05));
    const coin = keep(
      new Clay()
        .add(
          drum(0.046, 0.016, round, 0.004),
          amber,
          at(0, 0, -0.008, Math.PI / 2),
        )
        .add(
          plate(starShape(), 0.02, 0, 6),
          { tint: "#fff3cf", gloss: 0.8 },
          at(0, 0, 0, 0, 0, 0, 0.026, 0.026, 1),
        )
        .build(),
    );
    return [
      prop(weld(house), [-0.47, 0.33, 0.13], [0.1, 0.5, 0], 0),
      prop(same(coin), [0.5, -0.24, 0.2], [0, 1.5, 0], 1),
      prop(same(coin), [0.42, -0.38, 0.1], [0, 1.5, 0], 2.2),
      prop(same(coin), [-0.5, -0.36, -0.14], [0, 1.5, 0], 3.4),
    ];
  }
  if (id === "egroupai") {
    const cube = new Clay();
    const r = 0.085;
    const line: Coat = { tint: "#9fd0ff", gloss: 0.4, glow: 0.8 };
    for (const a of [-r, r])
      for (const b of [-r, r]) {
        cube.add(limb(v3(-r, a, b), v3(r, a, b), 0.0042, 0.0042, 5), line);
        cube.add(limb(v3(a, -r, b), v3(a, r, b), 0.0042, 0.0042, 5), line);
        cube.add(limb(v3(a, b, -r), v3(a, b, r), 0.0042, 0.0042, 5), line);
        for (const c of [-r, r])
          cube.add(ball(0.009, 0.009, 0.009, 8, 6), white, at(a, b, c));
      }
    cube.add(new IcosahedronGeometry(0.05, 1), {
      tint: "#5aa2ff",
      gloss: 0.9,
      glow: 0.4,
    });
    const chip = (tint: string) => {
      const clay = new Clay()
        .add(box(0.1, 0.1, 0.03, 0.01), { tint, gloss: 0.8 })
        .add(
          plate(starShape(), 0.012, 0, 6),
          { tint: "#ffffff", glow: 0.8 },
          at(0, 0, 0.014, 0, 0, 0, 0.032, 0.032, 1),
        );
      for (const s of [-1, 1])
        for (const k of [-0.03, 0, 0.03]) {
          clay.add(
            new BoxGeometry(0.02, 0.008, 0.006),
            amber,
            at(0.056 * s, k, 0),
          );
          clay.add(
            new BoxGeometry(0.008, 0.02, 0.006),
            amber,
            at(k, 0.056 * s, 0),
          );
        }
      return weld(clay);
    };
    return [
      prop(weld(cube), [0.47, 0.3, 0.16], [0.3, 0.6, 0], 0),
      prop(chip("#1c5cff"), [-0.5, -0.3, 0.16], [0.4, 0.5, 0.1], 1.4),
      prop(chip("#3f8dff"), [-0.38, -0.4, 0.06], [0.5, 0.3, 0.2], 2.6),
      prop(chip("#0a2f8f"), [0.53, -0.2, -0.16], [0.3, 0.4, 0.3], 3.7),
    ];
  }
  if (id === "gooldays") {
    const vinyl = (tint: string) => {
      const clay = new Clay()
        .add(
          drum(0.1, 0.01, round + 8, 0.003),
          { tint: "#10131f", gloss: 1 },
          at(0, 0, -0.005, Math.PI / 2),
        )
        .add(
          drum(0.036, 0.013, 24, 0.002),
          { tint, gloss: 0.7 },
          at(0, 0, -0.0065, Math.PI / 2),
        )
        .add(
          drum(0.006, 0.016, 10, 0.001),
          white,
          at(0, 0, -0.008, Math.PI / 2),
        );
      for (const r of [0.056, 0.07, 0.084])
        for (const s of [-1, 1])
          clay.add(
            new TorusGeometry(r, 0.0011, 3, round),
            { tint: "#4a5272", gloss: 1 },
            at(0, 0, 0.005 * s),
          );
      return weld(clay);
    };
    const polaroid = (sky: string, sun: string) =>
      weld(
        new Clay()
          .add(box(0.13, 0.15, 0.006, 0.003), white)
          .add(
            new BoxGeometry(0.108, 0.1, 0.003),
            { tint: sky, gloss: 0.5 },
            at(0, 0.013, 0.003),
          )
          .add(
            drum(0.022, 0.004, 20, 0.001),
            { tint: sun, glow: 0.5 },
            at(0.018, 0.028, 0.003, Math.PI / 2),
          )
          .add(
            ball(0.05, 0.022, 0.002, 14, 8),
            { tint: "#ffffff", gloss: 0.2 },
            at(-0.018, -0.034, 0.004),
          ),
      );
    return [
      prop(vinyl("#ff4b2b"), [-0.49, 0.3, 0.15], [0.12, 0.35, 0.9], 0),
      prop(vinyl("#4a57ff"), [0.5, -0.34, 0.1], [0.12, 0.35, 0.9], 1.3),
      prop(
        polaroid("#ff8a5a", "#ffd84a"),
        [0.52, 0.24, 0.17],
        [0.12, 0.3, 0.1],
        2.1,
      ),
      prop(
        polaroid("#7a8bff", "#ff9ec4"),
        [-0.52, -0.3, -0.1],
        [0.1, 0.3, 0.12],
        3.3,
      ),
    ];
  }
  if (id === "lynkyou") {
    const hoop = () => new TorusGeometry(0.088, 0.012, 12, coarse ? 36 : 56);
    const rings = new Clay()
      .add(
        hoop(),
        { tint: "#ff9d2e", gloss: 0.9, glow: 0.25 },
        at(-0.052, 0, 0, 0, 0.35),
      )
      .add(
        hoop(),
        { tint: "#25cfe0", gloss: 0.9, glow: 0.25 },
        at(0.052, 0, 0, 0, -0.35),
      );
    const card = (tint: string, ink: string) =>
      weld(
        new Clay()
          .add(box(0.2, 0.12, 0.006, 0.003), { tint, gloss: 0.9 })
          .add(
            drum(0.02, 0.003, 18, 0.001),
            { tint: ink, gloss: 0.4 },
            at(-0.062, 0.018, 0.003, Math.PI / 2),
          )
          .add(
            new BoxGeometry(0.08, 0.009, 0.002),
            { tint: ink },
            at(0.018, 0.026, 0.0035),
          )
          .add(
            new BoxGeometry(0.055, 0.006, 0.002),
            { tint: ink },
            at(0.0055, 0.008, 0.0035),
          )
          .add(
            new BoxGeometry(0.15, 0.005, 0.002),
            { tint: ink },
            at(0, -0.03, 0.0035),
          ),
      );
    return [
      prop(weld(rings), [0.45, 0.31, 0.17], [0.12, 0.6, 0.05], 0),
      prop(
        card("#ffb24a", "#7a3f00"),
        [-0.5, -0.33, 0.15],
        [0.2, 0.5, 0.1],
        1.2,
      ),
      prop(
        card("#f4f6ff", "#0a3a9e"),
        [-0.43, -0.41, 0.05],
        [0.2, 0.42, 0.14],
        2.1,
      ),
      prop(
        card("#25cfe0", "#063c52"),
        [0.52, -0.3, -0.14],
        [0.2, 0.4, 0.1],
        3.5,
      ),
    ];
  }
  // micepass
  const ticketShape = roundedRect(0.24, 0.12, 0.014);
  const punch = new Shape();
  punch.absarc(0.045, 0, 0.012, 0, TAU, true);
  ticketShape.holes.push(punch);
  const ticket = new Clay()
    .add(plate(ticketShape, 0.012, 0.003, 6), { tint: "#18b6ea", gloss: 0.8 })
    .add(new BoxGeometry(0.1, 0.012, 0.004), white, at(-0.045, 0.02, 0.01))
    .add(new BoxGeometry(0.065, 0.012, 0.004), white, at(-0.0625, -0.012, 0.01))
    .add(
      plate(starShape(), 0.004, 0, 6),
      { tint: "#fff3cf", glow: 0.7 },
      at(0.088, 0, 0.01, 0, 0, 0, 0.022, 0.022, 1),
    );
  const bars = new Clay();
  [0.45, 0.8, 0.62, 1.15].forEach((tall, i) =>
    bars.add(
      box(0.032, tall * 0.11, 0.03, 0.006),
      i === 3
        ? { ...amber, glow: 0.3 }
        : { tint: "#7fe0ff", gloss: 0.7, glow: 0.2 },
      at(i * 0.044 - 0.066, tall * 0.055 - 0.05, 0),
    ),
  );
  const badge = new Clay()
    .add(new TorusGeometry(0.05, 0.012, 10, coarse ? 28 : 40), white)
    .add(
      ball(0.018, 0.018, 0.012, 12, 8),
      { tint: "#18b6ea", glow: 0.5 },
      at(0, 0.008, 0),
    )
    .add(
      ball(0.03, 0.016, 0.012, 12, 8),
      { tint: "#18b6ea", glow: 0.5 },
      at(0, -0.022, 0),
    );
  return [
    prop(weld(ticket), [-0.47, 0.31, 0.16], [0.15, 0.5, 0.1], 0),
    prop(weld(bars), [0.49, -0.3, 0.17], [0.1, 0.5, 0], 1.4),
    prop(weld(badge), [0.52, 0.3, -0.12], [0.4, 0.6, 0], 2.6),
  ];
}
