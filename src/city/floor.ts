import {
  AdditiveBlending,
  Color,
  CustomBlending,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SrcColorFactor,
  WebGLRenderTarget,
  ZeroFactor,
} from "three";
import type { WebGLRenderer } from "three";
import { later } from "./skins";

// Two maps of the ground, painted once from above. One says how much of the sky
// each spot sees: less at the foot of a wall, under a tree, in an arcade (red
// and green), and where petals lie (blue and alpha). The other says what light
// falls there by night, from lamps and shops and signs, and where there is a roof
// that keeps the rain off (alpha).
// Every surface of the city looks itself up in them (skins.ts), so a thousand
// lamps cost as much as one, and nothing stands on the ground as if pasted on.

export const WIDE = 300; // half of what they show, in metres
type Spot = number[];

export class Floor {
  private shades: Spot[] = [];
  private lamps: Spot[] = [];
  private hue = new Color();

  // Something w by d (half sizes) keeps light from the ground, and less and
  // less of it `reach` metres around. `far` for what whole houses keep away
  shade(
    x: number,
    z: number,
    w: number,
    d: number,
    strength: number,
    reach: number,
    far = false,
  ) {
    this.shades.push([
      ...[x, z, w, d],
      ...[0, reach, 0, 0],
      ...(far ? [0, strength, 0, 0] : [strength, 0, 0, 0]),
    ]);
  }
  // Petals under a tree: red ones, or golden
  shed(x: number, z: number, reach: number, golden: boolean) {
    this.shades.push([
      ...[x, z, 0, 0],
      ...[0, reach, 0, 0],
      ...(golden ? [0, 0, 0, 0.8] : [0, 0, 0.8, 0]),
    ]);
  }
  // Light from above, round
  lamp(x: number, z: number, reach: number, color: string, power: number) {
    const { r, g, b } = this.hue.set(color).multiplyScalar(power);
    this.lamps.push([x, z, 0, 0, 0, reach, 0, 0, r, g, b, 0]);
  }
  // Something overhead that keeps off the rain
  roof(x: number, z: number, w: number, d: number) {
    this.lamps.push([x, z, w, d, 0, 0.4, 0, 0, 0, 0, 0, 1]);
  }
  // Light out of a window or off a sign: it begins at a wall, `wide` metres of
  // it (half), and falls into the street that way
  spill(
    x: number,
    z: number,
    wide: number,
    turn: number,
    reach: number,
    color: string,
    power: number,
  ) {
    const { r, g, b } = this.hue.set(color).multiplyScalar(power);
    this.lamps.push([x, z, wide, 0, turn, reach, 1, 0, r, g, b, 0]);
  }

  bake(renderer: WebGLRenderer, size: number) {
    const eye = new OrthographicCamera(-WIDE, WIDE, -WIDE, WIDE, 0, 2);
    const scene = new Scene();
    const paint = (spots: Spot[], light: boolean) => {
      const sheet = new InstancedBufferGeometry();
      sheet.index = new PlaneGeometry(2, 2).index;
      sheet.setAttribute(
        "position",
        new PlaneGeometry(2, 2).getAttribute("position"),
      );
      const all = new Float32Array(spots.flat());
      for (const [name, from, wide] of [
        ["box", 0, 4],
        ["way", 4, 4],
        ["hue", 8, 4],
      ] as const) {
        const part = new Float32Array(spots.length * wide);
        for (let k = 0; k < spots.length; k++)
          for (let i = 0; i < wide; i++)
            part[k * wide + i] = all[k * 12 + from + i];
        sheet.setAttribute(name, new InstancedBufferAttribute(part, wide));
      }
      sheet.instanceCount = spots.length;
      const material = new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        // Light adds up; shade upon shade leaves a share of a share
        ...(light
          ? { blending: AdditiveBlending, blendSrc: OneFactor }
          : {
              blending: CustomBlending,
              blendSrc: ZeroFactor,
              blendDst: SrcColorFactor,
            }),
        premultipliedAlpha: true,
        vertexShader: /* glsl */ `
          attribute vec4 box, way, hue;
          varying vec2 vAt; varying vec4 vWay, vHue; varying vec2 vHalf;
          void main() {
            vHalf = box.zw; vWay = way; vHue = hue;
            vAt = position.xy * (box.zw + way.y);
            float s = sin(way.x), c = cos(way.x);
            // Turned like everything else in the city: 0 looks south
            vec2 at = box.xy + vec2(vAt.x * c + vAt.y * s, -vAt.x * s + vAt.y * c);
            gl_Position = vec4(at / ${WIDE.toFixed(1)}, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vAt; varying vec4 vWay, vHue; varying vec2 vHalf;
          void main() {
            vec2 off = max(abs(vAt) - vHalf, 0.0);
            float near = clamp(1.0 - length(off) / vWay.y, 0.0, 1.0);
            ${
              light
                ? `float light = near * near * (3.0 - 2.0 * near) * near;
            // Out of a window it falls to one side only
            if (vWay.z > 0.5) light = clamp(1.0 - vAt.y / vWay.y, 0.0, 1.0) * near * smoothstep(-0.8, 0.8, vAt.y);
            gl_FragColor = vHue * light;`
                : `gl_FragColor = 1.0 - vHue * near * near;`
            }
          }`,
      });
      const mesh = new Mesh(sheet, material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      const target = new WebGLRenderTarget(size, size, {
        depthBuffer: false,
        ...(light ? { type: HalfFloatType } : {}),
      });
      const before = renderer.getClearColor(new Color());
      const clear = renderer.getClearAlpha();
      renderer.setClearColor(light ? "#000" : "#fff", light ? 0 : 1);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      renderer.setClearColor(before, clear);
      scene.remove(mesh);
      later(sheet, material);
      return target;
    };
    const open = paint(this.shades, false);
    const light = paint(this.lamps, true);
    return {
      uOpen: open.texture,
      uLit: light.texture,
      dispose() {
        open.dispose();
        light.dispose();
      },
    };
  }
}
