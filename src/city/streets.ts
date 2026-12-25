import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { Object3D } from "three";
import { at, dice, TAU, v3 } from "../worldKit";
import type { Coat as Clothes } from "../worldKit";
import type { Site } from "./homes";
import { blockAt, KERB, LAMPS, later, LINES } from "./plan";
import { surface } from "./skins";

// What stands along the streets of LAI CITY: traffic lights and the little
// green lion that shows when to cross, names of streets, letter boxes, cables
// from pole to pole, and what is painted on the asphalt.

const POST = { tint: "#59665f", gloss: 0.35 };
const BLACK = "#1b1d20";
const STEEL = { tint: "#b9c0c4", gloss: 0.9 };

// The names of the streets, from north to south and from west to east
const across = [
  ["山腳路", "Shanjiao Rd."],
  ["好工具街", "Tools St."],
  ["創業路", "Startup Rd."],
  ["辛亥路", "Xinhai Rd."],
  ["同理街", "Empathy St."],
  ["星光路", "Starlight Rd."],
];
const down = [
  ["海邊路", "Haibian Rd."],
  ["校園路", "Campus Rd."],
  ["獅子大道", "Lion Blvd."],
  ["雲端大道", "Cloud Blvd."],
  ["閱卷路", "Exam Rd."],
  ["橋頭路", "Bridge Rd."],
];

const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const rod = (r: number, h: number, sides = 8, to = r) =>
  new CylinderGeometry(to, r, h, sides, 1, sides < 8).translate(0, h / 2, 0);

// --- Lamps that change ---------------------------------------------------------------
// A small lion that walks, one that stands, and the numbers from 0 to 9, all of
// them made of dots
function sprites() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size * 20;
  canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#000";
  c.fillRect(0, 0, canvas.width, size);
  c.strokeStyle = c.fillStyle = "#fff";
  c.lineCap = c.lineJoin = "round";
  const lion = (x: number, phase: number | null) => {
    c.save();
    c.translate(x + size / 2, 0);
    // The mane, seen from the side it walks to
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      c.beginPath();
      c.arc(Math.cos(a) * 8.5, 15 + Math.sin(a) * 8.5, 4, 0, TAU);
      c.fill();
    }
    c.beginPath();
    c.arc(0, 15, 9, 0, TAU);
    c.fill();
    const limb = (...points: number[]) => {
      c.beginPath();
      c.moveTo(points[0], points[1]);
      for (let k = 2; k < points.length; k += 2)
        c.lineTo(points[k], points[k + 1]);
      c.stroke();
    };
    c.lineWidth = 9;
    limb(0, 28, 0, 39);
    c.lineWidth = 5.5;
    if (phase === null) {
      limb(-3, 40, -4, 59);
      limb(3, 40, 4, 59);
      limb(-5, 28, -10, 42);
      limb(5, 28, 10, 42);
    } else
      for (const side of [0, Math.PI]) {
        const s = Math.sin(phase + side);
        const lift = Math.max(0, Math.cos(phase + side));
        limb(0, 40, 5 + s * 9, 49 - lift * 2, s * 15 - lift * 5, 59 - lift * 6);
        limb(0, 28, -s * 7 - 2, 36, -s * 13 + 3, 41);
      }
    // His tail, held high
    c.lineWidth = 3.5;
    limb(-3, 39, -13, 36, -16, 28);
    c.restore();
  };
  for (let k = 0; k < 8; k++) lion(k * size, (k / 8) * TAU);
  lion(8 * size, null);
  c.font = `900 60px "Noto Sans TC", sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let k = 0; k < 10; k++)
    c.fillText(String(k), (9.5 + k) * size, size / 2 + 4);
  const map = new CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}
const signals = () =>
  surface(
    { roughness: 0.4 },
    {
      name: "signals",
      uniforms: { uLions: { value: sprites() } },
      vertexHead:
        "attribute vec3 lamp; varying vec3 vLamp; varying vec2 vWall;",
      world: "vLamp = lamp; vWall = uv;",
      head: /* glsl */ `
        varying vec3 vLamp; varying vec2 vWall; uniform sampler2D uLions;
        ${LAMPS}
        float shown(float cell, vec2 p) {
          if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0;
          return texture2D(uLions, vec2((cell + clamp(p.x, 0.02, 0.98)) / 20.0, p.y)).g;
        }`,
      color: "diffuseColor.rgb = vec3(0.012);",
      emissive: /* glsl */ `{
        float t = mod(uTime + vLamp.x, ROUND);
        int kind = int(vLamp.y + 0.5);
        if (kind < 3) {
          // Red, yellow, green, made of little lights
          float on = kind == 0 ? step(AMBER, t) : kind == 1 ? step(GREEN, t) * step(t, AMBER) : step(t, GREEN);
          vec3 hue = kind == 0 ? vec3(1.0, 0.06, 0.03) : kind == 1 ? vec3(1.0, 0.5, 0.02) : vec3(0.04, 1.0, 0.5);
          vec2 p = vWall * 2.0 - 1.0;
          float r = length(p), fine = smoothstep(0.35, 0.1, fwidth(p.x) * 6.0);
          vec2 d = fract(p * 6.0) - 0.5;
          float dots = mix(0.7, smoothstep(0.5, 0.15, length(d)) * 1.3, fine) * smoothstep(1.0, 0.93, r);
          if (r > 1.0) discard;
          totalEmissiveRadiance += hue * dots * mix(0.03, 5.0, on);
        } else {
          // For those on foot: how long it lasts above, and the lion below
          bool walk = t < GREEN;
          float left = floor(walk ? GREEN - t : ROUND - t);
          vec2 p = vec2(vWall.x, fract(vWall.y * 2.0));
          bool above = vWall.y > 0.5;
          vec3 hue = walk ? vec3(0.05, 1.0, 0.45) : vec3(1.0, 0.07, 0.04);
          float seen = 0.0;
          if (above) {
            if (walk) seen = max(shown(9.0 + floor(left / 10.0), vec2(p.x * 2.0, p.y)), shown(9.0 + mod(left, 10.0), vec2(p.x * 2.0 - 1.0, p.y)));
            else seen = shown(8.0, p);
          } else if (walk) seen = shown(floor(mod(uTime * (left < 6.0 ? 16.0 : 8.0), 8.0)), p); // it hurries at the end
          vec2 d = fract(p * 32.0) - 0.5;
          float fine = smoothstep(0.4, 0.15, fwidth(p.x) * 32.0);
          seen *= mix(0.75, smoothstep(0.55, 0.2, length(d)) * 1.35, fine);
          totalEmissiveRadiance += hue * smoothstep(0.3, 0.6, seen) * seen * 4.0;
        }
      }`,
    },
  );
class Lamps {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private lamp: number[] = [];
  private index: number[] = [];
  add(
    x: number,
    y: number,
    z: number,
    wide: number,
    high: number,
    turn: number,
    late: number,
    kind: number,
  ) {
    const base = this.position.length / 3;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      this.position.push(
        x + (c * a * wide) / 2,
        y + (b * high) / 2,
        z - (s * a * wide) / 2,
      );
      this.normal.push(s, 0, c);
      this.uv.push((a + 1) / 2, (b + 1) / 2);
      this.lamp.push(late, kind, 0);
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  build() {
    const geometry = new BufferGeometry();
    for (const [name, data, width] of [
      ["position", this.position, 3],
      ["normal", this.normal, 3],
      ["uv", this.uv, 2],
      ["lamp", this.lamp, 3],
    ] as const)
      geometry.setAttribute(name, new Float32BufferAttribute(data, width));
    geometry.setIndex(this.index);
    const mesh = new Mesh(geometry, signals());
    mesh.layers.enable(1);
    return mesh;
  }
}

// --- Painted on the asphalt -----------------------------------------------------------
const CELL = 256;
// Eight pictures side by side in each row
const paints = [
  "slow",
  "forty",
  "ahead",
  "right",
  "scooter",
  "cover",
  "cover2",
  "oil",
  "skid",
  "leaves",
  "bus",
  "paw",
] as const;
type Paint = (typeof paints)[number];
function drawPaints() {
  const canvas = document.createElement("canvas");
  canvas.width = CELL * 8;
  canvas.height = CELL * 2;
  const c = canvas.getContext("2d")!;
  const roll = dice(77);
  const white = "#d9d9d4";
  const draw: Record<Paint, () => void> = {
    slow: () => text("慢", 210),
    forty: () => text("40", 190),
    bus: () => text("公車", 118),
    ahead: () => arrow(false),
    right: () => arrow(true),
    scooter: () => {
      c.lineWidth = 13;
      for (const x of [62, 194]) {
        c.beginPath();
        c.arc(x, 178, 30, 0, TAU);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(62, 178);
      c.lineTo(120, 172);
      c.lineTo(170, 96);
      c.lineTo(194, 178);
      c.moveTo(150, 84);
      c.lineTo(196, 74);
      c.moveTo(60, 128);
      c.lineTo(124, 128);
      c.stroke();
    },
    cover: () => cover(false),
    cover2: () => cover(true),
    oil: () => {
      for (let k = 0; k < 40; k++) blot(10 + roll() * 46, 0.05);
    },
    skid: () => {
      for (const y of [84, 172]) {
        const g = c.createLinearGradient(0, 0, 256, 0);
        g.addColorStop(0, "#0a0a0a00");
        g.addColorStop(0.3, "#0a0a0a99");
        g.addColorStop(0.8, "#0a0a0a66");
        g.addColorStop(1, "#0a0a0a00");
        c.fillStyle = g;
        c.fillRect(0, y - 9, 256, 18);
      }
    },
    leaves: () => {
      for (let k = 0; k < 46; k++) {
        c.save();
        c.translate(128 + (roll() - 0.5) * 220, 128 + (roll() - 0.5) * 220);
        c.rotate(roll() * TAU);
        c.fillStyle = ["#7a5a24", "#8f7a2c", "#5a6b2a", "#6b3f1c"][k % 4];
        c.beginPath();
        c.ellipse(0, 0, 8, 3.6, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    },
    // Somebody walked over it before it was dry
    paw: () => {
      c.beginPath();
      c.ellipse(128, 160, 50, 40, 0, 0, TAU);
      c.fill();
      for (const [x, y] of [
        [62, 100],
        [104, 62],
        [152, 62],
        [194, 100],
      ]) {
        c.beginPath();
        c.ellipse(x, y, 20, 26, (x - 128) * 0.006, 0, TAU);
        c.fill();
      }
    },
  };
  const text = (words: string, size: number) => {
    c.font = `900 ${size}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(words, 128, 138);
  };
  const arrow = (bent: boolean) => {
    c.beginPath();
    if (bent) {
      c.lineWidth = 26;
      c.moveTo(96, 250);
      c.lineTo(96, 120);
      c.quadraticCurveTo(96, 84, 140, 84);
      c.lineTo(170, 84);
      c.stroke();
      c.beginPath();
      c.moveTo(166, 36);
      c.lineTo(236, 84);
      c.lineTo(166, 132);
    } else {
      c.fillRect(115, 96, 26, 154);
      c.moveTo(70, 112);
      c.lineTo(128, 8);
      c.lineTo(186, 112);
    }
    c.fill();
  };
  const blot = (r: number, dark: number) => {
    const [x, y] = [128 + (roll() - 0.5) * 90, 128 + (roll() - 0.5) * 90];
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(6,6,7,${dark * 4})`);
    g.addColorStop(1, "rgba(6,6,7,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  };
  const cover = (square: boolean) => {
    // Cast iron: rings of studs, and what is under it
    c.fillStyle = "#1c1c1d";
    c.beginPath();
    if (square) c.rect(28, 28, 200, 200);
    else c.arc(128, 128, 118, 0, TAU);
    c.fill();
    c.fillStyle = "#4a4846";
    c.beginPath();
    if (square) c.rect(36, 36, 184, 184);
    else c.arc(128, 128, 108, 0, TAU);
    c.fill();
    for (let r = 28; r < 104; r += 15)
      for (let k = 0; k < Math.round(r * 0.42); k++) {
        const a = (k / Math.round(r * 0.42)) * TAU;
        c.fillStyle = "#7d7872";
        c.beginPath();
        c.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3.4, 0, TAU);
        c.fill();
      }
    c.fillStyle = "#34322f";
    c.fillRect(74, 104, 108, 48);
    c.fillStyle = "#a29c92";
    c.font = '900 40px "Noto Sans TC", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(square ? "電力" : "雨水", 128, 131);
  };
  paints.forEach((name, k) => {
    c.save();
    c.translate((k % 8) * CELL, Math.floor(k / 8) * CELL);
    c.beginPath();
    c.rect(1, 1, CELL - 2, CELL - 2);
    c.clip();
    c.fillStyle = c.strokeStyle = white;
    draw[name]();
    c.restore();
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
const painted = () =>
  surface(
    {
      map: drawPaints(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      roughness: 0.75,
    },
    {
      name: "painted",
      color: /* glsl */ `{
        vec4 grit = texture2D(uNoise, vWorld.xz * 0.31);
        diffuseColor.a *= smoothstep(0.24, 0.42, 0.4 + 0.5 * (grit.g - 0.4) + 0.12 * grainAt(1, vWorld.xz).r) * 0.92;
        diffuseColor.rgb *= 0.8;
      }`,
    },
  );
export class Decals {
  private position: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];
  // `long` along where it is read from: from the south if `turn` is 0
  add(
    what: Paint,
    x: number,
    z: number,
    wide: number,
    long: number,
    turn: number,
    y = 0.012,
  ) {
    const k = paints.indexOf(what);
    const base = this.position.length / 3;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    for (const [a, b] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const [p, q] = [(a * wide) / 2, (b * long) / 2];
      this.position.push(x + c * p + s * q, y, z - s * p + c * q);
      this.uv.push(
        ((k % 8) + 0.5 + a * 0.496) / 8,
        1 - (Math.floor(k / 8) + 0.5 + b * 0.496) / 2,
      );
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }
  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.position, 3),
    );
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute(
      "normal",
      new Float32BufferAttribute(
        this.position.map((_, k) => (k % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    geometry.setIndex(this.index);
    const mesh = new Mesh(geometry, painted());
    mesh.receiveShadow = true;
    mesh.renderOrder = 5;
    return mesh;
  }
}

// --- Cables --------------------------------------------------------------------------------
// Never thinner than half a dot of the screen: then they are paler instead
const cable = () =>
  surface(
    {
      side: DoubleSide,
      forceSinglePass: true, // or three prepares both sides anew every time
      transparent: true,
      depthWrite: false,
      roughness: 0.8,
    },
    {
      name: "cable",
      vertexHead:
        "attribute vec4 along; varying float vThick; varying float vSide;",
      vertex: /* glsl */ `{
        vec3 to = normalize(cameraPosition - transformed);
        vec3 wide = normalize(cross(along.xyz, to));
        float dot1 = length(cameraPosition - transformed) * 0.0013;
        float r = abs(along.w);
        float half1 = max(r, dot1 * 0.8);
        vThick = r / half1;
        vSide = sign(along.w);
        transformed += wide * sign(along.w) * (half1 + dot1 * 0.5);
      }`,
      head: "varying float vThick; varying float vSide;",
      color:
        "diffuseColor = vec4(vec3(0.012), vThick * smoothstep(1.0, 0.5, abs(vSide)));",
    },
  );
export class Cables {
  private position: number[] = [];
  private along: number[] = [];
  private index: number[] = [];
  // From a to b, hanging through by `sag` metres
  add(a: Vector3, b: Vector3, sag: number, r = 0.014) {
    const many = Math.max(2, Math.round(a.distanceTo(b) / 3.5));
    const at1 = (t: number) =>
      v3(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t),
        a.z + (b.z - a.z) * t,
      );
    for (let k = 0; k <= many; k++) {
      const p = at1(k / many);
      const way = at1((k + 0.5) / many)
        .sub(at1((k - 0.5) / many))
        .normalize();
      const base = this.position.length / 3;
      for (const side of [-1, 1]) {
        this.position.push(p.x, p.y, p.z);
        this.along.push(way.x, way.y, way.z, side * r);
      }
      if (k < many)
        this.index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    return this;
  }
  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.position, 3),
    );
    geometry.setAttribute(
      "normal",
      new Float32BufferAttribute(
        this.position.map((_, k) => (k % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    geometry.setAttribute("along", new Float32BufferAttribute(this.along, 4));
    geometry.setIndex(this.index);
    const mesh = new Mesh(geometry, cable());
    mesh.renderOrder = 6;
    return mesh;
  }
}

// --- All of it ----------------------------------------------------------------------------------
export function furnish(site: Site, lived: Set<string>): Object3D[] {
  const { clay, bits, signs, solids } = site;
  const roll = dice(606);
  const pick = <T>(all: readonly T[]) => all[Math.floor(roll() * all.length)];
  const lamps = new Lamps();
  const paint = new Decals();
  const cables = new Cables();
  const put = (
    geometry: BufferGeometry,
    coat: Clothes | string,
    x: number,
    y: number,
    z: number,
    turn = 0,
    into = clay,
  ) =>
    into.add(
      geometry,
      typeof coat === "string" ? { tint: coat, gloss: 0.15 } : coat,
      at(x, y, z, 0, turn),
    );

  // --- Crossings ------------------------------------------------------------------
  LINES.forEach((x, i) =>
    LINES.forEach((z, j) => {
      const late = later(i, j);
      const half = 19;
      // One set for each way in: beyond the crossing, on the right
      [0, 1, 2, 3].forEach((k) => {
        // Whoever comes along `go` sees it
        const go = [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ][k];
        const right = [-go[1], go[0]];
        // Not where no street comes from, or none goes on
        const from = [i - go[0], j - go[1]];
        const px = x + go[0] * 7.9 + right[0] * 7.9;
        const pz = z + go[1] * 7.9 + right[1] * 7.9;
        const ns = go[0] === 0;
        const turn = Math.atan2(-go[0], -go[1]);
        if (from.every((v) => v >= 0 && v < 6)) {
          put(rod(0.11, 6.1, 8, 0.085), POST, px, KERB, pz);
          put(rod(0.17, 0.35, 8), POST, px, KERB, pz);
          // Two of the four carry a street lamp too, over their shoulder: the
          // others are too far away to light a crossing
          if (k % 2 === 0) {
            const [ix, iz] = [Math.sign(x - px), Math.sign(z - pz)];
            const way = Math.atan2(ix, iz);
            put(rod(0.085, 2.5, 8, 0.06), POST, px, KERB + 6, pz);
            clay.add(
              rod(0.06, 2.2, 6, 0.045),
              POST,
              at(px, KERB + 8.35, pz, 0, way).multiply(at(0, 0, 0, 1.45)),
            );
            const [lx, lz] = [px + ix * 1.6, pz + iz * 1.6];
            const lit = { tint: "#ffdca8", glow: 1 };
            put(slab(0.34, 0.1, 0.95), lit, lx, 8.72, lz, way);
            site.lamps.push({ x: lx, y: 8.7, z: lz, reach: 19 });
          }
          const reach = 4.9;
          put(
            slab(right[0] ? reach : 0.12, 0.12, right[1] ? reach : 0.12),
            POST,
            px - (right[0] * reach) / 2,
            6,
            pz - (right[1] * reach) / 2,
          );
          // The box: red on the left, green on the right, as in all of Taiwan
          const [bx, bz] = [px - right[0] * 4.1, pz - right[1] * 4.1];
          put(slab(1.3, 0.44, 0.2), BLACK, bx, 5.72, bz, turn);
          put(
            slab(1.44, 0.58, 0.03),
            "#2b2e31",
            bx - go[0] * -0.1,
            5.72,
            bz - go[1] * -0.1,
            turn,
          );
          for (let n = 0; n < 3; n++) {
            const off = (n - 1) * 0.42;
            const [cx, cz] = [
              bx + right[0] * off - go[0] * 0.112,
              bz + right[1] * off - go[1] * 0.112,
            ];
            lamps.add(
              cx,
              5.72,
              cz,
              0.32,
              0.32,
              turn,
              late + (ns ? 0 : half),
              n,
            );
            // The little roof over each lamp
            put(
              new CylinderGeometry(
                0.18,
                0.18,
                0.24,
                10,
                1,
                true,
                Math.PI / 2,
                Math.PI,
              ).rotateX(Math.PI / 2),
              BLACK,
              cx - go[0] * 0.1,
              5.72,
              cz - go[1] * 0.1,
              turn,
              bits,
            );
          }
          solids.add(px, pz, 0.16, 0.16, 6);
        } else put(rod(0.07, 3.2, 6), POST, px, KERB, pz);
        // For those on foot: two ways to cross from here, each with its lamp on
        // the other side, looking back
        for (const [dx, dz, along] of [
          [-Math.sign(px - x), 0, true],
          [0, -Math.sign(pz - z), false],
        ] as const) {
          const face = Math.atan2(dx, dz);
          // Along x one crosses the street that runs north and south
          const [hx, hz] = [px + dx * 0.24, pz + dz * 0.24];
          put(slab(0.4, 0.78, 0.18), BLACK, hx, 2.75, hz, face);
          lamps.add(
            hx + dx * 0.1,
            2.75,
            hz + dz * 0.1,
            0.34,
            0.68,
            face,
            late + (along ? half : 0),
            3,
          );
        }
        // Which streets these are
        if (k % 2 === 0) {
          const green = { back: "#0f6b3f", ink: "#ffffff", edge: "#ffffff" };
          const [a, b] = [across[j], down[i]];
          signs.add(
            `${a[0]}\n${a[1]}`,
            px - Math.sign(px - x) * 0.0,
            3.62,
            pz,
            1.35,
            0.42,
            0,
            green,
            true,
            0.12,
          );
          signs.add(
            `${b[0]}\n${b[1]}`,
            px,
            4.12,
            pz,
            1.35,
            0.42,
            Math.PI / 2,
            green,
            true,
            0.12,
          );
        }
      });

      // --- On the asphalt ---------------------------------------------------------
      if (i < 5)
        paint.add(
          roll() < 0.5 ? "cover" : "cover2",
          x + 24 + roll() * 30,
          z + (roll() - 0.5) * 7,
          0.8,
          0.8,
          roll() * 6,
        );
      if (j < 5)
        paint.add(
          roll() < 0.6 ? "cover" : "cover2",
          x + (roll() - 0.5) * 7,
          z + 24 + roll() * 30,
          0.8,
          0.8,
          roll() * 6,
        );
      for (const [gx, gz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [bi, bj] = [i - gx, j - gz];
        if (bi < 0 || bj < 0 || bi > 5 || bj > 5) continue;
        const right = [-gz, gx];
        const turn = Math.atan2(-gx, -gz);
        const spot = (back: number, off: number) =>
          [
            x - gx * back + right[0] * off,
            z - gz * back + right[1] * off,
          ] as const;
        const [sx, sz] = spot(15, 3.2);
        paint.add("scooter", sx, sz, 1.9, 1.9, turn);
        const [ax, az] = spot(24, 2.7);
        paint.add(roll() < 0.6 ? "ahead" : "right", ax, az, 1.3, 3.4, turn);
        if (roll() < 0.5) {
          const [bx, bz] = spot(36, 2.7);
          paint.add(
            pick(["slow", "forty", "slow"] as const),
            bx,
            bz,
            1.7,
            3.6,
            turn,
          );
        }
        if (roll() < 0.6) {
          const [ox, oz] = spot(19 + roll() * 12, 2.6);
          paint.add("oil", ox, oz, 2.2, 2.6, roll() * 6);
        }
        if (roll() < 0.35) {
          const [ox, oz] = spot(18 + roll() * 8, 2.8);
          paint.add("skid", ox, oz, 9, 1.9, turn + Math.PI / 2);
        }
      }
    }),
  );

  // --- Along the pavements -------------------------------------------------------------
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const [x, z] = [blockAt(i), blockAt(j)];
      const home = lived.has(`${i},${j}`);
      for (let k = 0; k < 4; k++) {
        const turn = (k * Math.PI) / 2;
        const [s, c] = [Math.round(Math.sin(turn)), Math.round(Math.cos(turn))];
        const on = (a: number, out: number) =>
          [x + c * a + s * out, z - s * a + c * out] as const;
        const r = roll();
        if (r < 0.42) {
          // A box full of electricity, painted by somebody who would rather
          // have had a tree there
          const [px, pz] = on(-24 + roll() * 6, 33.7);
          put(slab(1.5, 1.35, 0.7), "#5d7f68", px, KERB + 0.68, pz, turn);
          put(slab(1.56, 0.06, 0.76), "#4a6654", px, KERB + 1.38, pz, turn);
          for (const e of [-1, 1]) {
            const hill = new CylinderGeometry(0.02, 0.36, 0.5, 3, 1).scale(
              1,
              1,
              0.05,
            );
            put(
              hill,
              pick(["#8fb87a", "#7aa8c4", "#e0b04a"]),
              px + c * e * 0.32,
              KERB + 0.6,
              pz - s * e * 0.32 + (c ? c * 0.36 : 0),
              turn,
              bits,
            );
          }
          solids.add(px, pz, s ? 0.4 : 0.8, s ? 0.8 : 0.4, 1.5);
        } else if (r < 0.62) {
          // Two letter boxes: green for the town, red for the world
          const [px, pz] = on(23 + roll() * 4, 33.8);
          for (const e of [-1, 1]) {
            const [qx, qz] = [px + c * e * 0.36, pz - s * e * 0.36];
            letterBox(e < 0 ? "#0f7a3f" : "#c8202a", qx, qz, turn);
          }
          solids.add(px, pz, s ? 0.3 : 0.7, s ? 0.7 : 0.3, 1.5);
        }
        if (roll() < 0.5) {
          // A hydrant
          const [px, pz] = on(-29, 34.2);
          put(
            rod(0.11, 0.62, 10),
            { tint: "#c8202a", gloss: 0.4 },
            px,
            KERB,
            pz,
            0,
            bits,
          );
          put(
            new SphereGeometry(0.13, 10, 6),
            { tint: "#c8202a", gloss: 0.4 },
            px,
            KERB + 0.64,
            pz,
            0,
            bits,
          );
          put(
            slab(0.36, 0.12, 0.12),
            { tint: "#e0b04a", gloss: 0.6 },
            px,
            KERB + 0.42,
            pz,
            turn,
            bits,
          );
        }
        if (roll() < 0.6) {
          // What one must not do here
          const [px, pz] = on(-16 + roll() * 32, 34.3);
          put(rod(0.03, 2.5, 6), STEEL, px, KERB, pz, 0, bits);
          const sign = pick([
            { text: "40", back: "#ffffff", ink: "#1b1d20", edge: "#c8202a" },
            { text: "禁停", back: "#0d57b8", ink: "#ffffff", edge: "#c8202a" },
            { text: "P", back: "#0d57b8", ink: "#ffffff", edge: "#ffffff" },
          ]);
          signs.add(
            sign.text,
            px,
            2.45,
            pz,
            0.56,
            0.56,
            turn + Math.PI / 2,
            sign,
            true,
            0.03,
          );
        }
        if (home && roll() < 0.8) {
          // Poles with cables along the street, and what hangs on them
          const tops: Vector3[] = [];
          for (const a of [-26, -4, 18]) {
            const [px, pz] = on(a, 34.45);
            put(rod(0.16, 9.6, 8, 0.1), "#a5a199", px, KERB, pz);
            put(
              slab(1.7, 0.09, 0.09),
              "#6d7276",
              px,
              9.1,
              pz,
              turn + Math.PI / 2,
            );
            put(
              slab(1.2, 0.09, 0.09),
              "#6d7276",
              px,
              8.3,
              pz,
              turn + Math.PI / 2,
            );
            // Yellow and black, so that nobody walks into it
            for (let n = 0; n < 3; n++)
              put(
                new CylinderGeometry(0.168, 0.168, 0.16, 8, 1, true),
                "#e0b020",
                px,
                0.7 + n * 0.32,
                pz,
                0,
                bits,
              );
            if (a === -4)
              put(
                rod(0.26, 0.8, 10),
                "#9aa0a2",
                px + s * 0.42,
                7.1,
                pz + c * 0.42,
              );
            solids.add(px, pz, 0.18, 0.18, 9);
            tops.push(v3(px, 9.14, pz));
          }
          for (let n = 0; n + 1 < tops.length; n++)
            for (const [off, y] of [
              [-0.75, 0],
              [0, 0],
              [0.75, 0],
              [-0.45, -0.82],
              [0.4, -0.82],
              [0.05, -2.2],
            ])
              cables.add(
                tops[n].clone().add(v3(s * off, y, c * off)),
                tops[n + 1].clone().add(v3(s * off, y, c * off)),
                0.5 + roll() * 0.35,
                y < -2 ? 0.03 : 0.013,
              );
        }
      }
    }
  function letterBox(
    tint: string,
    x: number,
    z: number,
    turn: number,
    tilt = 0,
  ) {
    const place = (y: number, dz = 0) =>
      at(
        x + Math.sin(turn) * dz + Math.sin(tilt) * y * -Math.cos(turn),
        KERB + y,
        z + Math.cos(turn) * dz + Math.sin(tilt) * y * Math.sin(turn),
        0,
        turn,
        tilt,
      );
    clay.add(slab(0.5, 0.95, 0.42), { tint, gloss: 0.5 }, place(0.72));
    clay.add(
      new CylinderGeometry(0.25, 0.25, 0.42, 12, 1, false, 0, Math.PI)
        .rotateX(Math.PI / 2)
        .rotateZ(Math.PI / 2),
      { tint, gloss: 0.5 },
      place(1.19),
    );
    bits.add(slab(0.34, 0.04, 0.02), BLACK, place(1.02, 0.215));
    bits.add(slab(0.3, 0.16, 0.012), "#f4f2ea", place(0.76, 0.215));
    for (const e of [-1, 1])
      bits.add(
        slab(0.06, 0.26, 0.3),
        "#6d7276",
        at(
          x + Math.cos(turn) * e * 0.18,
          KERB + 0.13,
          z - Math.sin(turn) * e * 0.18,
          0,
          turn,
        ),
      );
  }
  return [lamps.build(), paint.build(), cables.build()];
}
