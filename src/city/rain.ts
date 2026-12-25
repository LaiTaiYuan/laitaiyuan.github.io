import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import { clamp, dice, TAU } from "../worldKit";
import { LIGHT, shared } from "./skins";

// A thunderstorm, as there is one on many a summer afternoon in Taiwan: it comes
// within seconds, pours for a minute, and leaves puddles and a rainbow. The sky
// that goes with it is in sky.ts, the puddles are in land.ts, and who puts up an
// umbrella is in folk.ts.

const [WIDE, HIGH] = [30, 14]; // the box of rain around the camera, in metres

// How hard it rains on a spot: nothing under a roof (Floor.roof), less beneath
// trees. `lit` is what lamps and shops throw there
const OVERHEAD = /* glsl */ `
  uniform sampler2D uOpen, uLit; uniform float uTime, uRain, uNight;
  float falls(vec3 at, out vec3 lit) {
    vec2 on = at.xz / 600.0 + 0.5;
    vec4 here = textureLod(uLit, on, 0.0);
    lit = here.rgb;
    return at.y < 4.4 ? 1.0 - smoothstep(0.3, 0.7, here.a) : 1.0;
  }
  // By day it is as grey as the clouds, by night only what light falls on it
  vec3 grey(vec3 lit) {
    float dark = smoothstep(0.55, 1.0, uNight);
    return mix(vec3(0.62, 0.68, 0.74), vec3(0.14, 0.17, 0.23) + 0.75 * sqrt(max(lit, 0.0)) * dark, dark);
  }`;
const look = {
  ...LIGHT,
  uniforms: {
    uOpen: shared.uOpen,
    uLit: shared.uLit,
    uTime: shared.uTime,
    uRain: shared.uRain,
    uNight: shared.uNight,
  },
} as const;

// Each drop is a line one hardly sees, as long as it falls while one looks
const drops = (many: number) => {
  const roll = dice(63);
  const [drop, corner]: number[][] = [[], []];
  for (let k = 0; k < many; k++) {
    const one = [roll(), roll(), roll(), k / many];
    for (const at of [
      [-1, 0],
      [1, 0],
      [0, 1],
    ]) {
      drop.push(...one);
      corner.push(at[0], at[1], 0);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(corner, 3));
  shape.setAttribute("drop", new Float32BufferAttribute(drop, 4));
  return new Mesh(
    shape,
    new ShaderMaterial({
      ...look,
      vertexShader: /* glsl */ `
        attribute vec4 drop; varying vec3 vLight;
        ${OVERHEAD}
        void main() {
          vec3 box = vec3(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)}, ${WIDE.toFixed(1)});
          vec3 fall = vec3(1.3, -10.5, 0.7) * (0.85 + 0.3 * fract(drop.w * 91.7));
          vec3 at = mod(drop.xyz * box + fall * uTime - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
          vec3 eye = at - cameraPosition, lit;
          float far = length(eye);
          // The harder it rains, the more of them there are
          float seen = step(drop.w, uRain) * falls(at, lit) * smoothstep(0.7, 2.0, far) * smoothstep(15.0, 10.0, far) * step(0.0, at.y);
          vec3 way = normalize(fall), side = normalize(cross(way, eye));
          vLight = grey(lit) * 0.34 * seen;
          at += side * position.x * max(0.0022, far * 0.0009) - way * position.y * 0.5;
          gl_Position = seen > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vLight;
        void main() { gl_FragColor = vec4(vLight, 1.0); }`,
    }),
  );
};

// Where they hit the ground: a ring that opens, and a crown above it
const splashes = (many: number) => {
  const roll = dice(64);
  const [drop, corner]: number[][] = [[], []];
  for (let k = 0; k < many; k++) {
    const one = [roll(), roll(), roll(), k / many];
    for (const at of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      drop.push(...one);
      corner.push(at[0], at[1], 0);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(corner, 3));
  shape.setAttribute("drop", new Float32BufferAttribute(drop, 4));
  return new Mesh(
    shape,
    new ShaderMaterial({
      ...look,
      vertexShader: /* glsl */ `
        attribute vec4 drop; varying vec2 vAt; varying vec3 vLight; varying float vAge;
        ${OVERHEAD}
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main() {
          float now = uTime * 2.6 + drop.z * 7.0, turn = floor(now);
          vAge = fract(now); vAt = position.xy;
          // Each time somewhere else in front of the camera
          vec2 box = vec2(${WIDE.toFixed(1)}) * 0.8;
          vec2 on = vec2(hash(vec2(drop.x + turn * 0.17, drop.y)), hash(vec2(drop.y - turn * 0.13, drop.x))) * box;
          on = mod(on - cameraPosition.xz + box * 0.5, box) - box * 0.5 + cameraPosition.xz;
          // The street lies lower than the pavements (KERB in plan.ts)
          vec2 q = abs(mod(on + 252.0, 84.0) - 42.0);
          float ground = min(q.x, q.y) < 7.0 ? 0.0 : 0.17;
          vec3 at = vec3(on.x, ground + 0.02, on.y), lit;
          vec3 eye = at - cameraPosition;
          float far = length(eye);
          float town = step(max(abs(on.x), abs(on.y)), 226.0);
          float seen = step(drop.w, uRain) * falls(at, lit) * town * smoothstep(1.2, 2.4, far) * smoothstep(9.6, 6.0, far);
          vLight = grey(lit) * 0.62 * seen * (1.0 - vAge);
          float size = 0.024 + 0.05 * vAge;
          vec3 side = normalize(vec3(-eye.z, 0.0, eye.x));
          at += side * position.x * size + vec3(0.0, position.y * size * 0.62 + size * 0.3, 0.0);
          gl_Position = seen > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; varying vec3 vLight; varying float vAge;
        void main() {
          // Seen from the side: the rim below, and drops that fly off above it
          float rim = smoothstep(0.24, 0.05, abs(length(vAt * vec2(0.9, 2.6) + vec2(0.0, 1.4)) - 0.8));
          vec2 q = vec2(abs(vAt.x) - 0.62 * vAge - 0.12, vAt.y - 1.5 * vAge * (1.0 - vAge) * 2.0 + 0.5);
          float fly = smoothstep(0.2, 0.06, length(q));
          gl_FragColor = vec4(vLight * min(rim + fly, 1.0), 1.0);
        }`,
    }),
  );
};

// What flies off when somebody shakes himself
const flung = () => {
  const roll = dice(65);
  const [way, corner]: number[][] = [[], []];
  for (let k = 0; k < 110; k++) {
    const a = roll() * TAU;
    const fast = 1.2 + roll() * 2.6;
    const one = [Math.sin(a) * fast, roll() * 2.4 - 0.3, Math.cos(a) * fast];
    const late = roll() * 0.8;
    for (const at of [
      [-1, -1],
      [1, -1],
      [0, 1.2],
    ]) {
      way.push(...one, late);
      corner.push(at[0], at[1], 0);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(corner, 3));
  shape.setAttribute("way", new Float32BufferAttribute(way, 4));
  const uniforms = {
    ...look.uniforms,
    uFrom: { value: new Vector3() },
    uSince: { value: 9 },
  };
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      ...look,
      uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 way; uniform vec3 uFrom; uniform float uSince; varying vec3 vLight; varying vec2 vAt;
        ${OVERHEAD}
        void main() {
          float t = uSince - way.w;
          vec3 lit, at = uFrom + way.xyz * (0.12 + t) + vec3(0.0, -4.9 * t * t, 0.0);
          falls(at, lit);
          vLight = grey(lit) * 0.7 * smoothstep(0.9, 0.5, t);
          vAt = position.xy;
          vec4 p = viewMatrix * vec4(at, 1.0);
          // Drawn out the way it flies
          vec2 along = (viewMatrix * vec4(way.x, way.y - 9.8 * t, way.z, 0.0)).xy;
          along = normalize(along + vec2(1e-4, 0.0));
          p.xy += along * position.y * 0.017 + vec2(-along.y, along.x) * position.x * 0.006;
          gl_Position = t > 0.0 && t < 0.9 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vLight; varying vec2 vAt;
        void main() { gl_FragColor = vec4(vLight * smoothstep(0.55, 0.2, length(vAt)), 1.0); }`,
    }),
  );
  return { mesh, uniforms };
};

export type Weather = {
  rain: number; // 0 dry, 1 it pours
  damp: number; // how wet the streets are: they dry slowly
  bow: number; // the rainbow
  flash: number; // lightning, far away behind the clouds
};

export function makeRain(
  coarse: boolean,
  still: boolean, // for whoever wants nothing to flash or to rush past
  thunder: (far: number) => void,
) {
  const group = new Group();
  for (const mesh of [
    drops(coarse ? 1500 : 3600),
    splashes(coarse ? 260 : 520),
  ]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    group.add(mesh);
  }
  group.visible = false;
  const spray = flung();
  spray.mesh.frustumCulled = false;
  spray.mesh.renderOrder = 9;
  spray.mesh.visible = false;
  const now: Weather = { rain: 0, damp: 0, bow: 0, flash: 0 };
  const told = { ...now };
  let left = 0; // seconds that it goes on
  let bolt = 6; // and until the next lightning
  let bright = 0; // how far the clouds are to light up with it
  let after = 0; // since it stopped
  return {
    group,
    spray: spray.mesh,
    now,
    fling(x: number, y: number, z: number) {
      spray.uniforms.uFrom.value.set(x, y, z);
      spray.uniforms.uSince.value = 0;
    },
    // Rains for so long from now on, or not any more. "At once" is for when
    // nobody looks: then the clouds are gone, and nothing reminds of them
    pour(seconds: number, once = false) {
      left = seconds;
      if (once) Object.assign(now, { rain: 0, damp: 0, bow: 0, flash: 0 });
    },
    // True if the sky is not what it was the last time
    step(dt: number, sunny: boolean) {
      left = Math.max(0, left - dt);
      now.rain = clamp(now.rain + (left > 0 ? dt / 7 : -dt / 9));
      now.damp = clamp(Math.max(now.rain, now.damp - dt / 75));
      if (now.rain > 0.5) after = 0;
      else after += dt;
      // It stands there as long as the air is still wet
      const shows = sunny && now.damp > 0.05 && now.rain < 0.35 && after < 60;
      now.bow = clamp(now.bow + (shows ? dt / 6 : -dt / 9));
      // One single light behind the clouds, long before the next: three in a
      // second would harm some people. For whoever wants it calm it swells and
      // fades slowly, so that one still sees that there is thunder
      now.flash = clamp(now.flash + (bright > 0 ? dt * (still ? 0.4 : 9) : -dt * (still ? 0.3 : 1.7))); // prettier-ignore
      if (now.flash >= bright) bright = 0;
      if (now.rain > 0.8 && (bolt -= dt) < 0) {
        bolt = 11 + Math.random() * 14;
        bright = still ? 0.35 : 1;
        thunder(Math.random());
      }
      shared.uRain.value = now.rain;
      group.visible = now.rain > 0.01 && !still;
      spray.uniforms.uSince.value += dt;
      spray.mesh.visible = spray.uniforms.uSince.value < 1.8;
      let [moved, done] = [0, true];
      for (const key of ["rain", "damp", "bow", "flash"] as const) {
        moved = Math.max(moved, Math.abs(now[key] - told[key]));
        done &&= now[key] === 0 || now[key] === 1;
      }
      if (!moved || (moved < 0.006 && !done)) return false;
      Object.assign(told, now);
      return true;
    },
  };
}
