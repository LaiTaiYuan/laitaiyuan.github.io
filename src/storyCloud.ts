import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Matrix4,
  Points,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";
import { CLEAR, NEAR, wordBoxes } from "./storyWords";
import { clamp, TAU, v3 } from "./worldKit";
import type { Model, Shop } from "./worldKit";

// "Dot by dot, story by story" in 3D: a few thousand little balls that gather
// into one thick character per chapter, swirl into the next as the page
// scrolls, make way for the pointer and for the words around them, and burst on
// a tap. All of it is worked out in the vertex shader; the CPU only says which
// chapter it is and where the words are.

const SIZE = 4; // the character's height in model units
const THICK = 0.62;
const WORDS = [0, 1, 2]; // the boxes with words around it (storyWords.ts)
// The chapters' tones on the dark stage (see --dot-* in portfolio.css)
const TONES = ["#ffc42e", "#ffa287", "#6fd88a"];

// Points spread evenly over the ink of a character, `count` of them, in
// several sheets one behind another
function sample(glyph: string, family: string, count: number, seed: number) {
  const px = 168;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  const set = (size: number) => {
    c.font = `900 ${size}px ${family}`;
    return c.measureText(glyph);
  };
  let m = set(px);
  const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || px;
  const high = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || px;
  m = set(px * Math.min((px * 0.97) / wide, (px * 0.97) / high));
  c.fillText(
    glyph,
    (px - m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 2,
    (px + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
  );
  const data = c.getImageData(0, 0, px, px).data;
  const inside = (x: number, y: number) =>
    data[(Math.floor(y) * px + Math.floor(x)) * 4 + 3] > 110;
  const sheets = 5;
  const perSheet = count / sheets;
  // The grid that puts about the right number of points on the ink
  let area = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 110) area++;
  const step = Math.sqrt(area / perSheet / 0.866);
  const points: [number, number, number][] = [];
  for (let sheet = 0; sheet < sheets; sheet++) {
    const z = (sheet / (sheets - 1) - 0.5) * THICK;
    const shift = ((sheet * 0.5 + seed) % 1) * step;
    let row = 0;
    for (let y = shift * 0.866; y < px; y += step * 0.866, row++)
      for (let x = (row % 2 ? step / 2 : 0) + shift * 0.5; x < px; x += step)
        if (inside(x, y))
          points.push([
            (x / px - 0.5) * SIZE,
            (0.5 - y / px) * SIZE,
            z + (Math.random() - 0.5) * 0.05,
          ]);
  }
  // Whoever is left over orbits the character as dust
  for (let i = points.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [points[i], points[j]] = [points[j], points[i]];
  }
  while (points.length < count) {
    const a = Math.random() * TAU;
    const r = 2.5 + Math.random() * 1.1;
    points.push([
      Math.cos(a) * r,
      (Math.random() - 0.5) * 3.8,
      Math.sin(a) * r,
    ]);
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) out.set(points[i], i * 3);
  return out;
}

export async function story(
  { coarse, keep, breathe }: Shop,
  element: HTMLElement,
): Promise<Model> {
  const group = new Group();
  const glyphs = (element.dataset.glyphs ?? "聽寫創").split("");
  const family = getComputedStyle(element).fontFamily;
  // The page's own heavy type, if it is on its way
  await Promise.race([
    document.fonts
      ?.load(`900 100px ${family}`, glyphs.join(""))
      .catch(() => {}),
    new Promise((done) => setTimeout(done, 1500)),
  ]);
  const count = coarse ? 2100 : 3400;
  const targets: Float32Array[] = [];
  for (const [i, glyph] of glyphs.entries()) {
    targets.push(sample(glyph, family, count, i * 0.37));
    await breathe();
  }
  const geometry = keep(new BufferGeometry());
  geometry.setAttribute("position", new BufferAttribute(targets[0], 3));
  geometry.setAttribute("t1", new BufferAttribute(targets[1], 3));
  geometry.setAttribute("t2", new BufferAttribute(targets[2], 3));
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  geometry.setAttribute("seed", new BufferAttribute(seed, 4));
  const tones = TONES.map((hex) => {
    const color = new Color(hex).convertLinearToSRGB();
    return new Vector3(color.r, color.g, color.b);
  });
  const uniforms = {
    uFrom: { value: 0 },
    uTo: { value: 0 },
    uMorph: { value: 1 },
    uGather: { value: 0 },
    uTime: { value: 0 },
    uPixels: { value: 1000 },
    uBall: { value: coarse ? 0.052 : 0.043 },
    uTouch: { value: v3(0, 0, 99) },
    uFinger: { value: v3(0, 0, 0) },
    uToneA: { value: tones[0].clone() },
    uToneB: { value: tones[0].clone() },
    uWords: { value: WORDS.map(() => new Vector4()) },
  };
  const cloud = new Points(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
          attribute vec3 t1, t2; attribute vec4 seed;
          uniform float uFrom, uTo, uMorph, uGather, uTime, uPixels, uBall;
          uniform vec3 uTouch, uFinger, uToneA, uToneB;
          uniform vec4 uWords[${WORDS.length}];
          varying vec3 vTint; varying float vShade;
          vec3 pick(float i) { return i < 0.5 ? position : i < 1.5 ? t1 : t2; }
          float ease(float t) { return t * t * (3.0 - 2.0 * t); }
          void main() {
            float k = ease(clamp(uMorph * 1.7 - seed.x * 0.7, 0.0, 1.0));
            vec3 p = mix(pick(uFrom), pick(uTo), k);
            // On the way from one character to the next they swirl outwards
            float away = sin(k * 3.14159);
            float turn = away * (1.1 + seed.y * 1.5);
            float c = cos(turn), s = sin(turn);
            p.xz = mat2(c, -s, s, c) * p.xz;
            p += normalize(p + vec3(0.001)) * away * (0.4 + seed.z * 1.5);
            // Coming together out of the dark
            float in_ = ease(clamp(uGather * 1.8 - seed.w * 0.8, 0.0, 1.0));
            float a = seed.y * 6.2832 + (1.0 - in_) * 2.4 + uTime * 0.1;
            vec3 far = vec3(cos(a) * (3.0 + seed.z * 5.0), (seed.x - 0.5) * 8.0, sin(a) * (3.0 + seed.z * 4.0));
            p = mix(far, p, in_);
            p += 0.022 * sin(uTime * (1.0 + seed.x) + seed.yzw * 30.0);
            // The finger parts them, a tap throws them out
            vec2 d = p.xy - uFinger.xy;
            float near = exp(-dot(d, d) * 2.2) * uFinger.z;
            p.xy += normalize(d + 0.0001) * near * 0.42;
            p.z += near * (0.5 + seed.x * 0.7);
            vec2 b = p.xy - uTouch.xy;
            float blast = exp(-dot(b, b) * 0.35) * uTouch.z * 9.0 * exp(-uTouch.z * 3.1);
            p += vec3(normalize(b + 0.0001) * (0.5 + seed.y), (seed.z - 0.2) * 1.8) * blast;
            vec4 view = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * view;
            float unit = length(modelViewMatrix[0].xyz);
            float size = uBall * (0.72 + seed.z * 0.56) * mix(0.6, 1.0, in_);
            gl_PointSize = max(1.5, 2.0 * size * unit * uPixels / -view.z);
            // On the screen a unit of the world is a pixel of the page, at the
            // depth of the character's middle
            vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            vec2 at = view.xy * (middle.z / view.z) - middle.xy;
            float room = ${CLEAR.toFixed(1)};
            for (int i = 0; i < ${WORDS.length}; i++) {
              vec2 off = max(max(uWords[i].xy - at, at - uWords[i].zw), 0.0);
              room = min(room, length(off));
            }
            room = smoothstep(${NEAR.toFixed(1)}, ${CLEAR.toFixed(1)}, room);
            gl_PointSize *= room;
            if (room < 0.05) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
            vTint = mix(uToneA, uToneB, k);
            vTint = seed.w > 0.93 ? vec3(1.0) : seed.w > 0.84 ? vec3(0.42, 0.7, 1.0) : vTint * (0.82 + seed.x * 0.3);
            vShade = 0.55 + 0.45 * smoothstep(-0.9, 0.6, (modelMatrix * vec4(p, 0.0)).z / unit);
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vTint; varying float vShade;
          void main() {
            vec2 q = gl_PointCoord * 2.0 - 1.0;
            float r = dot(q, q);
            if (r > 1.0) discard;
            vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r));
            float key = clamp(dot(n, vec3(-0.436, 0.682, 0.587)) * 0.66 + 0.34, 0.0, 1.0);
            vec3 tint = vTint * vTint;
            vec3 c = tint * (mix(vec3(0.1, 0.13, 0.3), vec3(0.42, 0.48, 0.62), n.y * 0.5 + 0.5) + key * key * 1.15);
            c += smoothstep(0.93, 0.99, dot(n, vec3(-0.25, 0.4, 0.88))) * 0.55;
            gl_FragColor = vec4(sqrt(c) * vShade, 1.0);
          }`,
      }),
    ),
  );
  cloud.frustumCulled = false;
  group.add(cloud);
  // The shader's y goes up, the page's goes down
  const find = () =>
    wordBoxes(element).forEach(([left, top, right, bottom], i) =>
      uniforms.uWords.value[i]?.set(left, -bottom, right, -top),
    );
  const observer = new ResizeObserver(find);
  for (const part of element.parentElement?.children ?? [])
    observer.observe(part);
  keep({ dispose: () => observer.disconnect() });

  const inverse = new Matrix4();
  const o = v3(0, 0, 0);
  const d = v3(0, 0, 0);
  // Where a ray crosses the character's middle sheet
  const cross = (ray: { origin: Vector3; direction: Vector3 }) => {
    inverse.copy(group.matrixWorld).invert();
    o.copy(ray.origin).applyMatrix4(inverse);
    d.copy(ray.direction).transformDirection(inverse);
    return Math.abs(d.z) < 0.05 ? null : o.addScaledVector(d, -o.z / d.z);
  };
  const spot = v3(0, 0, 0);
  let chapter = 0;
  let gathered = false;
  return {
    group,
    span: SIZE * 1.12,
    tall: SIZE * 1.12,
    yaw: -0.24,
    again: true,
    enter() {
      gathered = false;
      uniforms.uGather.value = 0;
    },
    find(ray) {
      const at = cross(ray);
      if (at) spot.copy(at);
      return { part: "dots", key: 0 };
    },
    tap(hit) {
      uniforms.uTouch.value.set(
        hit ? clamp(spot.x, -2, 2) : 0,
        hit ? clamp(spot.y, -2, 2) : 0,
        0,
      );
    },
    tick({ time, dt, p, pixels, pointer }) {
      const next = Number(element.dataset.chapter ?? 0);
      if (next !== chapter && uniforms.uMorph.value >= 1) {
        uniforms.uFrom.value = chapter;
        uniforms.uTo.value = next;
        uniforms.uToneA.value.copy(tones[chapter]);
        uniforms.uToneB.value.copy(tones[next]);
        uniforms.uMorph.value = 0;
        chapter = next;
      }
      uniforms.uMorph.value = Math.min(1, uniforms.uMorph.value + dt * 0.85);
      if (Math.abs(p) < 0.42) gathered = true;
      uniforms.uGather.value = clamp(
        uniforms.uGather.value + (gathered ? dt * 0.65 : 0),
      );
      uniforms.uTime.value = time;
      uniforms.uPixels.value = pixels;
      uniforms.uTouch.value.z += dt;
      const finger = uniforms.uFinger.value;
      const over = pointer && cross(pointer);
      if (over) {
        finger.x += (over.x - finger.x) * Math.min(1, dt * 12);
        finger.y += (over.y - finger.y) * Math.min(1, dt * 12);
      }
      finger.z += ((over ? 1 : 0) - finger.z) * Math.min(1, dt * 6);
    },
  };
}
