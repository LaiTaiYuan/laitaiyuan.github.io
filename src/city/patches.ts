import {
  CustomBlending,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  OneFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcColorFactor,
  ZeroFactor,
} from "three";
import type { Matrix4, ShaderMaterialParameters } from "three";
import { LIGHT, shared } from "./skins";

// Soft patches, all of one sort drawn at once: a matrix says where each of them
// is, and four numbers (`spread`) what it is like
class Patches {
  mesh: InstancedMesh;
  private spread: InstancedBufferAttribute;
  constructor(most: number, order: number, look: ShaderMaterialParameters) {
    const shape = new PlaneGeometry(2, 2);
    this.spread = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.setAttribute("spread", this.spread);
    this.mesh = new InstancedMesh(
      shape,
      new ShaderMaterial({ depthWrite: false, transparent: true, ...look }),
      most,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.clear();
  }
  clear() {
    this.mesh.count = 0;
  }
  put(place: Matrix4, a: number, b: number, c: number, d: number) {
    const { mesh, spread } = this;
    const k = mesh.count;
    if (k >= spread.count) return;
    place.toArray(mesh.instanceMatrix.array, k * 16);
    spread.setXYZW(k, a, b, c, d);
    mesh.count++;
  }
  send() {
    const { mesh, spread } = this;
    mesh.visible = mesh.count > 0;
    for (const [item, size] of [
      [mesh.instanceMatrix, 16],
      [spread, 4],
    ] as const) {
      item.clearUpdateRanges();
      item.addUpdateRange(0, mesh.count * size);
      item.needsUpdate = true;
    }
  }
}

// What stands on the ground keeps the light of the sky off it. Where there is
// shade already, no other shadow shows that, and a car seems to hover: so there
// is a soft dark patch under each car and each pair of feet. `spread` is half
// its width, half its length, how soft it is and how dark
export class Footing extends Patches {
  constructor(most: number) {
    super(most, -2, {
      // It takes away from what is there, and leaves alone how bright it is
      // beyond white (glow.ts)
      blending: CustomBlending,
      blendSrc: ZeroFactor,
      blendDst: SrcColorFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      vertexShader: /* glsl */ `
        attribute vec4 spread;
        varying vec2 vAt; varying vec4 vSpread;
        void main() {
          vSpread = spread;
          vAt = position.xy * (spread.xy + spread.z);
          vec4 p = modelViewMatrix * instanceMatrix * vec4(vAt.x, 0.015, -vAt.y, 1.0);
          // Fades in the haze like all the rest
          vSpread.w *= clamp(1.4 + p.z * 0.02, 0.0, 1.0);
          p.xyz *= 1.0 - 0.03 / max(length(p.xyz), 0.1);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; varying vec4 vSpread;
        void main() {
          float r = min(vSpread.x, vSpread.y) * 0.8;
          vec2 q = abs(vAt) - vSpread.xy + r;
          float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
          float dark = vSpread.w * (1.0 - smoothstep(-0.7 * vSpread.z, vSpread.z, d));
          gl_FragColor = vec4(vec3(1.0 - dark), 1.0);
        }`,
    });
  }
}

// By night every car throws its light on the road before it, and a little red
// behind. `spread`: how far to the side its lamps are, where along the car, how
// far the light gets, and how strong it is, below 0 for the red one
export class Beams extends Patches {
  constructor(most: number) {
    super(most, -1, {
      ...LIGHT,
      side: DoubleSide,
      forceSinglePass: true,
      uniforms: { uNight: shared.uNight },
      vertexShader: /* glsl */ `
        attribute vec4 spread; uniform float uNight;
        varying vec2 vAt; varying float vSide; varying vec3 vLight;
        void main() {
          float ahead = step(0.0, spread.w), t = position.y * 0.5 + 0.5;
          vSide = spread.x;
          vAt = vec2(position.x * (spread.x + mix(1.3, 2.7, ahead)), t);
          vec4 p = modelViewMatrix * instanceMatrix
            * vec4(vAt.x, 0.03, spread.y + t * spread.z * (ahead * 2.0 - 1.0), 1.0);
          float much = abs(spread.w) * smoothstep(0.35, 0.95, uNight) * clamp(1.8 + p.z * 0.017, 0.0, 1.0);
          vLight = much * mix(vec3(0.8, 0.07, 0.03), vec3(1.0, 0.9, 0.72), ahead);
          p.xyz *= 1.0 - 0.03 / max(length(p.xyz), 0.1);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; varying float vSide; varying vec3 vLight;
        void main() {
          float t = vAt.y, wide = 0.45 + 1.2 * t;
          vec2 off = (vAt.x + vec2(-vSide, vSide)) / wide;
          float across = dot(exp(-2.4 * off * off), vec2(1.0));
          float along = smoothstep(-0.16, 0.14, t) * (1.0 - t) * (1.0 - t);
          gl_FragColor = vec4(vLight * min(across * along, 1.0), 1.0);
        }`,
    });
  }
}

// Their lamps themselves, where the picture has no glow of its own (uGlare):
// the haze around each of them. `spread`: to the side, up, along the car, and
// how strong, below 0 for the red ones
export class Glints extends Patches {
  constructor(most: number) {
    super(most, 8, {
      ...LIGHT,
      uniforms: { uNight: shared.uNight, uGlare: shared.uGlare },
      vertexShader: /* glsl */ `
        attribute vec4 spread; uniform float uNight, uGlare;
        varying vec2 vAt; varying vec3 vLight;
        void main() {
          vAt = position.xy;
          mat4 to = modelViewMatrix * instanceMatrix;
          vec4 p = to * vec4(spread.xyz, 1.0);
          float far = length(p.xyz), white = step(0.0, spread.w);
          // One only sees them from the side they shine to
          float faces = dot(normalize(to[2].xyz) * sign(spread.z), -p.xyz / far);
          float much = abs(spread.w) * uGlare * smoothstep(0.3, 0.9, uNight) * smoothstep(0.0, 0.7, faces) * exp(-far * 0.006);
          vLight = much * mix(vec3(1.0, 0.16, 0.08), vec3(1.0, 0.93, 0.8), white);
          p.xyz *= 1.0 - 0.35 / max(far, 1.0);
          p.xy += position.xy * (much > 0.0 ? mix(0.3, 0.55, white) + 0.008 * far : 0.0);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; varying vec3 vLight;
        void main() {
          float r = max(1.0 - length(vAt), 0.0);
          gl_FragColor = vec4(vLight * (0.3 * r * r + 0.7 * pow(r, 6.0)), 1.0);
        }`,
    });
  }
}
