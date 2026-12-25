import {
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  Int8BufferAttribute,
  OneFactor,
  Uint8BufferAttribute,
  ZeroFactor,
  Color,
} from "three";
import { surface } from "./skins";

// Bars before the windows of LAI CITY, railings of balconies and fences: flat
// pieces with holes in them. A bar that is thinner than a dot of the screen
// covers a share of it instead of coming and going.

const patterns = ["bars", "grid", "rings", "rail", "mountain", "mesh"] as const;
export type Pattern = (typeof patterns)[number];

export const ironwork = () =>
  surface(
    {
      side: DoubleSide,
      alphaToCoverage: true,
      roughness: 0.5,
      // The fourth number of a dot says how bright it is (skins.ts), and stays
      // that of whatever is behind the bars
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: ZeroFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    },
    {
      name: "ironwork",
      vertexHead:
        "attribute vec4 paint; attribute vec3 info; varying vec2 vWall; varying vec4 vPaint; varying vec3 vInfo;",
      world: "vWall = uv; vInfo = info; vPaint = paint;",
      head: /* glsl */ `
        varying vec2 vWall; varying vec4 vPaint; varying vec3 vInfo;
        vec2 dots;
        // How much of a dot a bar covers, at that distance from its middle
        float bar(float off, float thick, float dot1) {
          float wide = max(thick, dot1 * 0.55);
          return smoothstep(wide * 0.5 + dot1 * 0.5, wide * 0.5 - dot1 * 0.5, abs(off)) * min(thick / wide * 1.25, 1.0);
        }
        float every(float v, float step1) { return (fract(v / step1 + 0.5) - 0.5) * step1; }`,
      color: /* glsl */ `
        {
          dots = max(fwidth(vWall), 1e-4);
          vec2 p = vWall, size = vInfo.yz;
          int kind = int(vInfo.x + 0.5);
          float much = max(max(bar(p.x, 0.05, dots.x), bar(size.x - p.x, 0.05, dots.x)), max(bar(p.y, 0.05, dots.y), bar(size.y - p.y, 0.05, dots.y)));
          vec2 one = size / max(vec2(1.0), floor(size / vec2(0.115, 0.5) + 0.5));
          if (kind == 0) much = max(much, max(bar(every(p.x, one.x), 0.016, dots.x), bar(every(p.y, one.y), 0.022, dots.y)));
          else if (kind == 1) {
            one = size / max(vec2(1.0), floor(size / 0.16 + 0.5));
            much = max(much, max(bar(every(p.x, one.x), 0.014, dots.x), bar(every(p.y, one.y), 0.014, dots.y)));
          } else if (kind == 2) {
            one = size / max(vec2(1.0), floor(size / 0.3 + 0.5));
            vec2 q = vec2(every(p.x - one.x * 0.5, one.x), every(p.y - one.y * 0.5, one.y));
            float d = max(dots.x, dots.y);
            much = max(much, max(bar(length(q) - 0.42 * min(one.x, one.y), 0.016, d), bar(length(q) - 0.17 * min(one.x, one.y), 0.016, d)));
            much = max(much, max(bar(every(p.x, one.x), 0.014, dots.x), bar(every(p.y, one.y), 0.014, dots.y)));
          } else if (kind == 3) much = max(much, max(bar(every(p.x, one.x), 0.018, dots.x), bar(size.y - 0.14 - p.y, 0.025, dots.y)));
          else if (kind == 4) {
            // Hills one behind the other, and a sun over them
            float d = max(dots.x, dots.y), third = size.x / 3.0;
            float a = abs(every(p.x - third * 0.5, third)), b = abs(p.x - size.x * 0.5);
            much = max(much, max(bar((p.y - size.y * 0.2 - (third * 0.5 - a) * 1.1) * 0.7, 0.018, d), bar((p.y - size.y * 0.3 - (size.x * 0.4 - b) * 0.7) * 0.8, 0.018, d) * step(b, size.x * 0.4)));
            much = max(much, bar(length(p - size * vec2(0.76, 0.78)) - 0.13, 0.018, d));
            much = max(much, bar(every(p.x, one.x * 2.0), 0.014, dots.x));
          } else {
            float d = max(dots.x, dots.y);
            much = max(bar(every(p.x + p.y, 0.07), 0.005, d), bar(every(p.x - p.y, 0.07), 0.005, d));
          }
          vec4 n = texture2D(uNoise, p * 0.7 + vWorld.xz * 0.1);
          diffuseColor.rgb = pow(max(vPaint.rgb, 0.0), vec3(2.2)) * (0.6 + 0.6 * n.g);
          // Rust, where the paint has gone
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.06, 0.025) * (0.5 + n.b), smoothstep(0.55, 0.7, n.r + 0.2 * n.g) * (1.0 - vPaint.a));
          diffuseColor.a = much;
          if (much < 0.06) discard;
        }`,
      rough:
        "metalnessFactor = vPaint.a * 0.8; roughnessFactor = mix(0.7, 0.32, vPaint.a);",
    },
  );

export class Irons {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private paint: number[] = [];
  private info: number[] = [];
  private index: number[] = [];

  // Upright, from a to b on the ground, as whoever stands before it sees it.
  // `steel` 1 is stainless, 0 painted
  add(
    a: readonly [number, number],
    b: readonly [number, number],
    low: number,
    top: number,
    pattern: Pattern,
    tint: string,
    steel = 0,
  ) {
    const base = this.position.length / 3;
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const c = new Color(tint).convertLinearToSRGB();
    for (const [[x, z], y, u, v] of [
      [a, low, 0, 0],
      [b, low, wide, 0],
      [b, top, wide, top - low],
      [a, top, 0, top - low],
    ] as const) {
      this.position.push(x, y, z);
      this.normal.push(
        (-(b[1] - a[1]) / wide) * 127,
        0,
        ((b[0] - a[0]) / wide) * 127,
        0,
      );
      this.uv.push(u, v);
      this.paint.push(c.r * 255, c.g * 255, c.b * 255, steel * 255);
      this.info.push(patterns.indexOf(pattern), wide, top - low);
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
    geometry.setAttribute(
      "normal",
      new Int8BufferAttribute(this.normal, 4, true),
    );
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute(
      "paint",
      new Uint8BufferAttribute(this.paint, 4, true),
    );
    geometry.setAttribute("info", new Float32BufferAttribute(this.info, 3));
    geometry.setIndex(this.index);
    return geometry;
  }
}
