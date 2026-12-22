import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  FrontSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
} from "three";
import type { Texture, WebGLRenderer } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HEAD, REST, noteGlyph } from "./mileRoad";
import type { Air } from "./mileScenery";
import { clamp, dice, ease, limb, paint, plate, TAU, v3 } from "./worldKit";
import type { Shop } from "./worldKit";

// What stands beside the last mile (src/mileWorld.ts), solid versions of the
// glyphs in mileRoad.ts: a finished song is a note head of polished gold, a
// song still to be written is a rest of clear crystal with a small light
// waiting inside. Each stands on a slowly turning record on the water.

// A photo studio to be mirrored in the gold: dusk blue all round, one warm
// softbox, a cool strip and a low amber horizon.
export function createStudioLight(renderer: WebGLRenderer, { keep }: Shop) {
  const room = new Scene();
  const trash: { dispose(): void }[] = [];
  const panel = (
    hex: string,
    power: number,
    w: number,
    h: number,
    at: [number, number, number],
  ) => {
    const geometry = new PlaneGeometry(w, h);
    const material = new MeshBasicMaterial({
      color: new Color(hex).multiplyScalar(power),
      side: DoubleSide,
    });
    trash.push(geometry, material);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  const shell = new SphereGeometry(20, 24, 16);
  const tint = new Float32Array(shell.getAttribute("position").count * 3);
  const low = new Color("#5b4a78");
  const high = new Color("#12265f");
  const floor = new Color("#0a1030");
  const c = new Color();
  for (let i = 0; i < tint.length / 3; i++) {
    const y = shell.getAttribute("position").getY(i) / 20;
    if (y > 0) c.lerpColors(low, high, clamp(y * 1.8));
    else c.lerpColors(low, floor, clamp(-y * 4));
    c.toArray(tint, i * 3);
  }
  shell.setAttribute("color", new BufferAttribute(tint, 3));
  const wall = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  trash.push(shell, wall);
  room.add(new Mesh(shell, wall));
  panel("#fff1d8", 9, 7, 4, [-7, 8, 7]);
  panel("#8fc4ff", 6, 1.6, 10, [10, 3, 2]);
  panel("#ffb45c", 3.2, 16, 1.4, [0, 0.8, 12]);
  panel("#c9a8ff", 3, 8, 2, [2, 6, -10]);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.03);
  generator.dispose();
  trash.forEach((item) => item.dispose());
  keep(target);
  return target.texture;
}

export function createHalo({ keep }: Shop) {
  const texture = keep(
    paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.18, "rgba(255,255,255,0.5)");
      g.addColorStop(0.45, "rgba(255,255,255,0.14)");
      g.addColorStop(0.75, "rgba(255,255,255,0.03)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  );
  return (hex: string, size: number, power: number) => {
    const sprite = new Sprite(
      keep(
        new SpriteMaterial({
          map: texture,
          color: hex,
          opacity: power,
          transparent: true,
          depthWrite: false,
          fog: false,
          blending: AdditiveBlending,
        }),
      ),
    );
    sprite.scale.setScalar(size);
    sprite.renderOrder = 5;
    return sprite;
  };
}

// The rest's SVG path (absolute M, L, Q and Z) as a shape, y up
function restShape() {
  const shape = new Shape();
  for (const [, op, rest] of REST.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (op === "M") shape.moveTo(n[0], -n[1]);
    else if (op === "L") shape.lineTo(n[0], -n[1]);
    else if (op === "Q") shape.quadraticCurveTo(n[0], -n[1], n[2], -n[3]);
    else shape.closePath();
  }
  return shape;
}

const RECORD = 1.95;
const TOP = 0.3; // where the record's face is, over the water

export type Statue = {
  group: Group;
  // What a finger can hit, and turn
  body: Group;
  middle: number;
  tick(state: {
    time: number;
    dt: number;
    near: number; // 0..1, the one being read
    sang: number; // seconds since it was last played
    turn: number; // by hand
  }): void;
};

export function createStatues(shop: Shop, air: Air, studio: Texture) {
  const { keep, coarse } = shop;
  const halo = createHalo(shop);
  const gold = new MeshPhysicalMaterial({
    color: "#ffc843",
    metalness: 0.72,
    roughness: 0.23,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
    envMap: studio,
    envMapIntensity: 1.7,
    emissive: "#ffb020",
    emissiveIntensity: 0.2,
  });
  keep(gold);
  const headGeometry = keep(
    new SphereGeometry(1, coarse ? 26 : 36, coarse ? 18 : 26),
  );
  const recordGeometry = keep(
    new LatheGeometry(
      [
        [0.001, 0],
        [RECORD - 0.03, 0],
        [RECORD, -0.03],
        [RECORD, -0.12],
        [RECORD - 0.05, -0.17],
        [0.001, -0.17],
      ]
        .reverse()
        .map(([x, y]) => new Vector2(x, y)),
      coarse ? 56 : 80,
    ),
  );
  const crystal = keep(
    plate(restShape(), 0.26, 0.09, coarse ? 7 : 10).scale(1.12, 1.12, 1.12),
  );

  const record = (written: boolean) => {
    const uniforms = { ...air, uNear: { value: 0 }, uTurn: { value: 0 } };
    const mesh = new Mesh(
      recordGeometry,
      keep(
        new ShaderMaterial({
          uniforms,
          transparent: !written,
          defines: written ? { WRITTEN: 1 } : {},
          vertexShader: `varying vec3 vL, vP, vN; void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
          fragmentShader: /* glsl */ `
            uniform vec3 uTop, uMid, uLow, uLight, uLand; uniform float uNear, uTurn;
            varying vec3 vL, vP, vN;
            void main() {
              float r = length(vL.xz) / ${RECORD.toFixed(2)};
              vec3 v = normalize(cameraPosition - vP);
              float far = length(cameraPosition - vP);
              vec3 n = normalize(vN);
              float fresnel = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 4.0);
              // Light runs along the grooves: the fan-shaped sheen of vinyl
              vec3 along = normalize(vec3(-vL.z, 0.0, vL.x) + 1e-5);
              vec3 h1 = normalize(v + normalize(uLight * vec3(1.0, 1.4, -1.0)));
              vec3 h2 = normalize(v + normalize(vec3(0.7, 0.7, 0.4)));
              float a1 = dot(along, h1), a2 = dot(along, h2);
              float sheen = pow(max(1.0 - a1 * a1, 0.0), 60.0) + 0.6 * pow(max(1.0 - a2 * a2, 0.0), 90.0);
              float px = fwidth(r) * 70.0;
              float groove = mix(0.5 + 0.5 * sin(r * 440.0), 0.5, smoothstep(0.1, 0.9, px));
              float bands = 0.75 + 0.25 * smoothstep(0.2, 0.8, sin(r * 37.0));
              float angle = atan(vL.z, vL.x) + uTurn;
              float face = step(0.5, n.y);
              float label = smoothstep(0.375, 0.365, r) * face;
              float w = fwidth(r);
              float ring = (smoothstep(0.009 + w, 0.004, abs(r - 0.335)) + smoothstep(0.009 + w, 0.004, abs(r - 0.965))) * min(1.0, 0.014 / max(w, 0.001));
              float mark = smoothstep(0.05, 0.0, abs(sin(angle * 0.5)) - 0.05) * smoothstep(0.02, 0.0, abs(r - 0.27) - 0.015);
              #ifdef WRITTEN
              vec3 c = mix(vec3(0.006, 0.008, 0.02), uTop, 0.25) + uMid * fresnel * 0.9;
              c += (vec3(1.0, 0.85, 0.6) * 0.5 + uLand * 0.4) * sheen * (0.35 + 0.65 * groove) * bands * 0.55 * face;
              vec3 plateC = vec3(0.95, 0.42, 0.04) * (0.5 + 0.35 * uNear) + uLow * 0.12;
              c = mix(c, plateC, label);
              c = mix(c, vec3(0.16, 0.05, 0.0), mark * label);
              c += vec3(1.0, 0.62, 0.16) * ring * face * (0.4 + 0.9 * uNear);
              float alpha = 1.0;
              #else
              vec3 ice = vec3(0.32, 0.66, 1.0);
              vec3 c = ice * (0.12 + 0.12 * label + 0.7 * fresnel + 0.35 * sheen * (0.4 + 0.6 * groove) * face);
              c += ice * ring * face * (0.7 + 0.9 * uNear) + ice * mark * label * 0.6;
              float alpha = clamp(0.42 + fresnel * 0.4 + ring * 0.5 * face + sheen * 0.2 + (1.0 - face) * 0.2, 0.0, 1.0);
              #endif
              c = mix(c, uLow, 1.0 - exp(-pow(far * 0.0085, 1.6)));
              gl_FragColor = vec4(c, alpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      ),
    );
    mesh.position.y = TOP;
    return { mesh, uniforms };
  };

  function written(songs: number): Statue {
    const group = new Group();
    const body = new Group();
    const disc = record(true);
    const { heads } = noteGlyph(songs);
    const count = heads.length;
    const metal = keep(gold.clone());
    const skins = heads.map(() => keep(gold.clone()));
    const K = 1.12;
    const stems = heads.map((head) => head.x + 0.28);
    const top = (x: number) => 2.45 + (x - stems[0]) * 0.1;
    const parts: BufferGeometry[] = heads.map((head, j) =>
      limb(
        v3(stems[j], -head.y, 0),
        v3(stems[j], count > 1 ? top(stems[j]) - 0.05 : 2.42, 0),
        0.068,
        0.068,
        12,
      ),
    );
    const flat = (points: [number, number][]) => {
      const shape = new Shape();
      points.forEach(([x, y], i) =>
        i ? shape.lineTo(x, y) : shape.moveTo(x, y),
      );
      shape.closePath();
      return shape;
    };
    if (count > 1) {
      const a = stems[0] - 0.03;
      const b = stems[count - 1] + 0.03;
      for (const down of count >= 4 ? [0, 0.42] : [0])
        parts.push(
          plate(
            flat([
              [a, top(a) - down],
              [a, top(a) - down - 0.2],
              [b, top(b) - down - 0.2],
              [b, top(b) - down],
            ]),
            0.2,
            0.045,
          ),
        );
    } else {
      const x = stems[0];
      const flag = new Shape();
      flag.moveTo(x, 2.4);
      flag.bezierCurveTo(x + 0.1, 1.95, x + 0.74, 1.82, x + 0.55, 1.06);
      flag.bezierCurveTo(x + 0.5, 1.46, x + 0.24, 1.62, x, 1.7);
      flag.closePath();
      parts.push(plate(flag, 0.09, 0.04, 12));
    }
    // Different builders, one set of attributes
    const even = parts.map((part) => {
      const flatPart = part.index ? part.toNonIndexed() : part;
      for (const name of Object.keys(flatPart.attributes))
        if (name !== "position" && name !== "normal")
          flatPart.deleteAttribute(name);
      return flatPart;
    });
    body.add(new Mesh(keep(mergeGeometries(even)), metal));
    parts.forEach((part) => part.dispose());
    even.forEach((part) => part.dispose());
    const balls = heads.map((head, j) => {
      const ball = new Mesh(headGeometry, skins[j]);
      ball.position.set(head.x, -head.y, 0);
      ball.rotation.z = (-HEAD.tilt * Math.PI) / 180;
      body.add(ball);
      return ball;
    });
    body.scale.setScalar(K);
    body.position.y = TOP + 0.06;
    const glow = halo("#ff9d2e", 7, 0.2);
    glow.position.y = 1.9;
    group.add(disc.mesh, body, glow);
    return {
      group,
      body,
      middle: 1.78,
      tick({ time, near, sang, turn }) {
        disc.mesh.rotation.y = -time * 0.35;
        disc.uniforms.uTurn.value = 0;
        disc.uniforms.uNear.value = near;
        body.rotation.y = Math.sin(time * 0.45) * 0.24 * near + turn;
        body.position.y = TOP + 0.08 + Math.sin(time * 0.9) * 0.035;
        metal.emissiveIntensity = 0.16 + near * 0.12;
        glow.material.opacity = 0.17 + near * 0.13;
        // The heads ring one after another, a song each
        balls.forEach((ball, j) => {
          const age = sang - j * 0.18;
          const ring = age > 0 ? Math.exp(-age * 3.2) : 0;
          const wobble = 1 + ring * 0.2 * Math.cos(age * 15);
          ball.scale.set(0.4 * wobble, 0.29 * wobble, 0.29 * wobble);
          skins[j].emissiveIntensity = 0.18 + near * 0.14 + ring * 1.5;
        });
      },
    };
  }

  function waiting(): Statue {
    const group = new Group();
    const body = new Group();
    const disc = record(false);
    const uniforms = {
      ...air,
      uNear: { value: 0 },
      uWarm: { value: 0 },
    };
    const face = (side: typeof BackSide | typeof FrontSide) =>
      keep(
        new ShaderMaterial({
          uniforms,
          transparent: true,
          depthWrite: false,
          side,
          defines: side === BackSide ? { INSIDE: 1 } : {},
          vertexShader: `varying vec3 vN, vP, vL; void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
          fragmentShader: /* glsl */ `
            uniform vec3 uMid, uLow; uniform float uNear, uWarm, uTime;
            varying vec3 vN, vP, vL;
            void main() {
              vec3 n = normalize(vN);
              vec3 v = normalize(cameraPosition - vP);
              float far = length(cameraPosition - vP);
              float facing = abs(dot(n, v));
              float edge = pow(1.0 - facing, 2.2);
              vec3 r = reflect(-v, n);
              float soft = smoothstep(0.72, 0.95, dot(r, normalize(vec3(-0.5, 0.65, 0.55))));
              float strip = smoothstep(0.9, 0.99, dot(r, normalize(vec3(0.85, 0.2, 0.4))));
              vec3 ice = mix(vec3(0.3, 0.68, 1.0), vec3(1.0, 0.6, 0.14), uWarm);
              // The light inside reaches the glass around it
              float heart = exp(-dot(vL.xy - vec2(-0.1, 1.55), vL.xy - vec2(-0.1, 1.55)) * 1.1) * (0.35 + 0.4 * uNear + uWarm);
              vec3 c = ice * (0.16 + edge * 1.15 + heart * 0.6) + uLow * 0.1 + vec3(1.0) * (soft * 0.55 + strip * 0.7);
              float a = 0.13 + edge * 0.72 + soft * 0.4 + strip * 0.6 + heart * 0.3;
              #ifdef INSIDE
              a *= 0.55;
              #endif
              c = mix(c, uLow, 1.0 - exp(-pow(far * 0.0085, 1.6)));
              gl_FragColor = vec4(c, clamp(a, 0.0, 0.94));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        }),
      );
    const inside = new Mesh(crystal, face(BackSide));
    const outside = new Mesh(crystal, face(FrontSide));
    inside.renderOrder = 2;
    outside.renderOrder = 4;
    const heart = halo("#9fd6ff", 0.9, 0.6);
    heart.renderOrder = 3;
    heart.position.set(-0.1, 1.72, 0);
    body.add(inside, outside, heart);
    body.position.y = TOP + 0.12;
    const glow = halo("#4aa3ff", 6.5, 0.12);
    glow.position.y = 1.9;
    disc.mesh.renderOrder = 1;
    group.add(disc.mesh, body, glow);
    const cold = new Color("#9fd6ff");
    const warm = new Color("#ffc05a");
    const coldGlow = new Color("#4aa3ff");
    return {
      group,
      body,
      middle: 1.85,
      tick({ time, near, sang, turn }) {
        disc.mesh.rotation.y = -time * 0.16;
        disc.uniforms.uNear.value = near;
        // Breathing while it waits; a touch turns it gold for a moment, the
        // song it is going to be
        const breath = 0.5 + 0.5 * Math.sin(time * 1.5);
        const wish =
          ease(clamp(sang * 4)) * (1 - ease(clamp((sang - 1.4) / 1.8)));
        uniforms.uNear.value = near * (0.5 + breath * 0.5);
        uniforms.uWarm.value = wish;
        body.rotation.y = Math.sin(time * 0.4) * 0.32 * near + turn;
        body.position.y = TOP + 0.14 + Math.sin(time * 0.8) * 0.05;
        heart.material.color.lerpColors(cold, warm, wish);
        heart.material.opacity = 0.35 + near * 0.25 * breath + wish * 0.4;
        heart.scale.setScalar(0.8 + breath * 0.25 + wish * 0.9);
        glow.material.color.lerpColors(coldGlow, warm, wish);
        glow.material.opacity = 0.09 + near * 0.07 + wish * 0.2;
      },
    };
  }
  return {
    halo,
    build: (songs: number) => (songs ? written(songs) : waiting()),
  };
}

// The light that knows the way: it flies ahead of the camera along the staff,
// circles whoever is being read about, and leaves a ribbon of light behind it.
export function createGuide(shop: Shop, halo: ReturnType<typeof createHalo>) {
  const { keep } = shop;
  const group = new Group();
  const orb = new Group();
  const core = halo("#fff3d2", 0.55, 1);
  const bloom = halo("#ffab3d", 2.6, 0.55);
  orb.add(core, bloom);
  const N = 44;
  const past = Array.from({ length: N }, () => new Vector3());
  const position = new Float32Array(N * 2 * 3);
  const fade = new Float32Array(N * 2 * 2);
  const index: number[] = [];
  for (let i = 0; i < N; i++) {
    fade.set([i / (N - 1), -1, i / (N - 1), 1], i * 4);
    if (i < N - 1)
      index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = keep(new BufferGeometry());
  const points = new BufferAttribute(position, 3);
  geometry.setAttribute("position", points);
  geometry.setAttribute("fade", new BufferAttribute(fade, 2));
  geometry.setIndex(index);
  const uniforms = { uPower: { value: 1 } };
  const trail = new Mesh(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
        vertexShader: `attribute vec2 fade; varying vec2 vF; void main() { vF = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uPower; varying vec2 vF; void main() { float a = pow(1.0 - vF.x, 1.8) * pow(1.0 - abs(vF.y), 1.5); gl_FragColor = vec4(mix(vec3(1.0, 0.9, 0.66), vec3(1.0, 0.5, 0.12), min(vF.x * 2.0, 1.0)), a * uPower * 0.8);
#include <colorspace_fragment>
}`,
      }),
    ),
  );
  trail.frustumCulled = false;
  trail.renderOrder = 5;
  group.add(orb, trail);
  let first = true;
  let since = 0;
  const along = new Vector3();
  const view = new Vector3();
  return {
    group,
    at: orb.position,
    tick(to: Vector3, eye: Vector3, dt: number, power: number, time: number) {
      // While time stands (still.ts) nothing trails behind it
      if (first || !dt) past.forEach((point) => point.copy(to));
      first = false;
      orb.position.copy(to);
      // A point of the ribbon every 60th of a second, whatever the screen does
      since += dt;
      while (since > 1 / 60) {
        since -= 1 / 60;
        for (let i = N - 1; i > 0; i--) past[i].copy(past[i - 1]);
        past[0].copy(to);
      }
      past[0].copy(to);
      for (let i = 0; i < N; i++) {
        along.subVectors(
          past[Math.max(i - 1, 0)],
          past[Math.min(i + 1, N - 1)],
        );
        view.subVectors(eye, past[i]);
        along
          .cross(view)
          .normalize()
          .multiplyScalar(0.1 * (1 - i / N));
        const p = past[i];
        position.set(
          [
            p.x - along.x,
            p.y - along.y,
            p.z - along.z,
            p.x + along.x,
            p.y + along.y,
            p.z + along.z,
          ],
          i * 6,
        );
      }
      points.needsUpdate = true;
      const beat = 0.9 + 0.1 * Math.sin(time * 5);
      core.material.opacity = power;
      bloom.material.opacity = power * 0.5 * beat;
      uniforms.uPower.value = power;
      group.visible = power > 0.01;
    },
  };
}

// Sparks and small notes thrown up by a touch, one burst at a time
export function createBurst({ keep }: Shop) {
  const roll = dice(5);
  const N = 90;
  const seed = new Float32Array(N * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = roll();
  const geometry = keep(new BufferGeometry());
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(N * 3), 3),
  );
  geometry.setAttribute("seed", new BufferAttribute(seed, 4));
  const notes = keep(
    paint(128, 64, (c) => {
      c.fillStyle = "#fff";
      c.strokeStyle = "#fff";
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 26);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.3, "rgba(255,255,255,0.6)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = "#fff";
      c.beginPath();
      c.ellipse(90, 46, 11, 8, -0.4, 0, TAU);
      c.fill();
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(98.5, 44);
      c.lineTo(98.5, 12);
      c.quadraticCurveTo(102, 24, 113, 28);
      c.stroke();
    }),
  );
  const uniforms = {
    uAge: { value: 99 },
    uPixels: { value: 500 },
    uTint: { value: new Color("#ffc25a") },
    map: { value: notes },
  };
  const points = new Points(
    geometry,
    keep(
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader: /* glsl */ `
          attribute vec4 seed; uniform float uAge, uPixels; varying float vA, vNote;
          void main() {
            float life = 1.4 + seed.w * 1.6;
            float t = uAge / life;
            float a = seed.x * 6.283;
            float out1 = (1.0 - exp(-uAge * 2.6)) * (0.7 + seed.y * 1.7);
            vec3 p = vec3(cos(a) * out1, 0.3 + seed.z * 1.8 + uAge * (0.35 + seed.y * 0.6), sin(a) * out1);
            p.x += sin(uAge * 2.0 + a * 3.0) * 0.16;
            vec4 view = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * view;
            vNote = step(0.82, seed.w);
            vA = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.35, 1.0, t));
            gl_PointSize = (vNote > 0.5 ? 0.44 : 0.13 + seed.z * 0.12) * uPixels / max(-view.z, 0.5);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform vec3 uTint; varying float vA, vNote;
          void main() {
            float ink = texture2D(map, vec2((gl_PointCoord.x + vNote) * 0.5, 1.0 - gl_PointCoord.y)).a;
            gl_FragColor = vec4(uTint, ink * vA * 0.75);
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );
  points.frustumCulled = false;
  points.renderOrder = 7;
  points.visible = false;
  const gold = new Color("#ffc25a");
  const blue = new Color("#8fd0ff");
  return {
    points,
    uniforms,
    fire(at: Vector3, golden: boolean) {
      points.position.copy(at);
      uniforms.uAge.value = 0;
      (uniforms.uTint.value as Color).copy(golden ? gold : blue);
      points.visible = true;
    },
    tick(dt: number) {
      uniforms.uAge.value += dt;
      if (uniforms.uAge.value > 3.2) points.visible = false;
    },
  };
}
