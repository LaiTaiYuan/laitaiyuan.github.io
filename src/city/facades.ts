import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { House } from "./plan";
import { surface } from "./skins";

// Walls with windows, and rooms behind the windows: one material for every
// building of the city. The rooms are not there; each pixel of a window works
// out which wall, floor or ceiling its line of sight would meet.

export const facade = () =>
  surface(
    { vertexColors: true, roughness: 0.85, envMapIntensity: 1.1 },
    {
      name: "facade",
      vertexHead:
        "attribute vec4 info; varying vec2 vWall; varying vec4 vInfo;",
      world: "vWall = uv; vInfo = info;",
      head: /* glsl */ `
        varying vec2 vWall; varying vec4 vInfo;
        float pane, frame, far, lit; vec3 room, lamp;
        void build() {
          pane = 0.0; frame = 0.0; far = 0.0; lit = 0.0; room = vec3(0.0); lamp = vec3(0.0);
          if (vFace.y > 0.5) return;
          float style = floor(vInfo.x + 0.5), plot = floor(vInfo.y + 0.5);
          bool shop = vWall.y < 4.2 && vInfo.w > 0.5;
          vec2 cell = shop ? vec2(5.0, 4.2) : style < 0.5 ? vec2(3.5, 3.2) : style < 1.5 ? vec2(2.7, 3.6) : style < 2.5 ? vec2(1.7, 3.9) : vec2(4.2, 3.4);
          vec4 hole = shop ? vec4(0.05, 0.03, 0.95, 0.72) : style < 0.5 ? vec4(0.2, 0.3, 0.8, 0.82) : style < 1.5 ? vec4(0.03, 0.28, 0.97, 0.9) : style < 2.5 ? vec4(0.025, 0.02, 0.975, 0.985) : vec4(0.22, 0.24, 0.78, 0.8);
          // A whole number of windows fits on every wall
          cell.x = vInfo.z / max(1.0, floor(vInfo.z / cell.x + 0.5));
          vec2 at = vec2(vWall.x, shop ? vWall.y : vWall.y - (vInfo.w > 0.5 ? 4.2 : 0.0)) / cell;
          vec2 id = floor(at), p = fract(at);
          vec2 soft = fwidth(vWall) / cell + 1e-4;
          far = smoothstep(0.25, 0.75, max(soft.x, soft.y));
          vec2 lo = smoothstep(hole.xy - soft, hole.xy + soft, p), hi = 1.0 - smoothstep(hole.zw - soft, hole.zw + soft, p);
          pane = lo.x * lo.y * hi.x * hi.y;
          float share = (hole.z - hole.x) * (hole.w - hole.y);
          vec2 inner = (p - hole.xy) / (hole.zw - hole.xy);
          // Bars between the panes
          float bars = style > 1.5 && style < 2.5 ? 0.0 : 1.0 - smoothstep(0.012, 0.012 + soft.x * 1.5, abs(fract(inner.x * (shop ? 3.0 : 2.0) + 0.5) - 0.5) / (shop ? 3.0 : 2.0));
          float edge = min(min(inner.x, 1.0 - inner.x) * cell.x, min(inner.y, 1.0 - inner.y) * cell.y);
          frame = max(bars, 1.0 - smoothstep(0.05, 0.08, edge)) * pane * (1.0 - far);
          pane = mix(pane, share, far);
          float seed = hash1(id + plot * 0.37 + (shop ? 71.0 : 0.0));
          float seed2 = hash1(id * 1.7 + plot + 9.0);
          lit = step(seed, shop ? mix(0.55, 0.95, uNight) : mix(0.07, style > 1.5 && style < 2.5 ? 0.42 : 0.56, uNight));
          lit = mix(lit, shop ? 0.8 : mix(0.07, 0.5, uNight), far);
          lamp = mix(mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.85, 0.62), seed2), vec3(0.72, 0.88, 1.0), step(0.72, seed2));
          // The room behind it
          vec3 view = normalize(vWorld - cameraPosition);
          vec3 side = vec3(vFace.z, 0.0, -vFace.x);
          vec3 d = vec3(dot(view, side), view.y, -dot(view, vFace));
          vec3 size = vec3(cell, 4.5);
          vec3 from = vec3(p * cell, 0.0);
          // Never past 0: level with one's eyes that made a wall shine like a lamp
          vec3 away = mix(from, size - from, step(0.0, d)) / max(abs(d), 1e-4);
          float t = min(away.x, min(away.y, away.z));
          vec3 hit = (from + d * t) / size;
          vec3 wall = mix(vec3(0.75, 0.68, 0.58), vec3(0.5, 0.6, 0.66), seed2);
          float thing = 0.0;
          if (t == away.z) {
            // A shelf, a picture or a door on the far wall
            vec2 q = hit.xy - vec2(0.25 + 0.5 * seed, 0.32);
            thing = step(abs(q.x), 0.18) * step(abs(q.y), 0.3) * (0.55 + 0.45 * step(0.5, fract(hit.y * 7.0)));
          }
          room = wall * (t == away.y ? (d.y > 0.0 ? 1.25 : 0.42) : t == away.x ? 0.7 : 0.95) * (1.0 - 0.55 * thing);
          room *= mix(1.15, 0.5, hit.z);
          if (shop) room *= 0.6 + 0.9 * step(0.35, fract(hit.x * 4.0 + seed)) * step(hit.y, 0.55) * vec3(0.6 + seed, 1.2 - seed, 0.5 + seed2);
          // Curtains, drawn a different way at every window
          float drape = step(1.0 - 0.55 * seed2 * seed2, inner.y) + step(inner.x, 0.24 * seed) + step(1.0 - 0.24 * seed, inner.x);
          if (!shop && style != 2.0) room = mix(room, vec3(0.8, 0.76, 0.68) * (0.75 + 0.2 * sin(inner.x * 60.0) * (1.0 - smoothstep(0.02, 0.05, soft.x))), min(drape, 1.0) * 0.85);
          room = mix(room, vec3(0.42), far);
        }`,
      color: /* glsl */ `
        build();
        {
          vec2 w = vFace.y > 0.5 ? vWorld.xz : vWall;
          vec4 n = texture2D(uNoise, w * 0.021 + vInfo.y);
          vec4 fine = texture2D(uNoise, w * 0.35);
          float style = vInfo.x;
          diffuseColor.rgb *= 0.72 + 0.42 * n.r + 0.16 * (fine.g - 0.5);
          // Rain runs down and leaves its mark
          float run = texture2D(uNoise, vec2(w.x * 0.22, w.y * 0.012) + vInfo.y).g;
          diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(0.5, 0.75, run) * step(vFace.y, 0.5);
          if (style < 0.5 && vFace.y < 0.5) {
            vec2 t = fract(w * vec2(5.0, 10.0));
            float grout = step(0.09, t.x) * step(0.12, t.y);
            diffuseColor.rgb *= mix(0.86 + 0.14 * grout, 1.0, smoothstep(0.05, 0.4, fwidth(w.y) * 10.0));
          }
          if (vFace.y > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.2, 0.19), 0.6);
          // Less light reaches the foot of a wall
          diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.5, 9.0, vWorld.y));
          vec3 metal = style > 1.5 && style < 2.5 ? vec3(0.1, 0.13, 0.15) : vec3(0.05, 0.045, 0.04);
          vec3 through = style > 1.5 && style < 2.5 ? vec3(0.045, 0.085, 0.105) : vec3(0.02, 0.026, 0.03);
          diffuseColor.rgb = mix(diffuseColor.rgb, through, pane);
          diffuseColor.rgb = mix(diffuseColor.rgb, metal, frame);
        }`,
      rough: /* glsl */ `
        roughnessFactor = mix(roughnessFactor, vInfo.x > 1.5 && vInfo.x < 2.5 ? 0.07 : 0.1, pane * (1.0 - frame));
        metalnessFactor = mix(0.0, vInfo.x > 1.5 && vInfo.x < 2.5 ? 0.86 : 0.35, pane * (1.0 - frame));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.42, 0.48), metalnessFactor * 0.7);`,
      normal: /* glsl */ `
        // No two panes hang quite straight
        if (pane > 0.5 && far < 0.5) {
          vec2 tip = vec2(hash1(floor(vWall / vec2(1.7, 3.9)) + floor(vInfo.y + 0.5)), hash1(floor(vWall / vec2(1.7, 3.9)) + floor(vInfo.y + 0.5) + 3.0)) - 0.5;
          normal = normalize(normal + vec3(tip * 0.022, 0.0));
        }`,
      emissive: /* glsl */ `
        {
          float clear = pane * (1.0 - frame);
          vec3 inside = room * mix(vec3(0.05, 0.06, 0.07) * (1.0 - uNight * 0.85), lamp * mix(0.5, 1.25, uNight), lit);
          totalEmissiveRadiance += inside * clear * (vInfo.x > 1.5 && vInfo.x < 2.5 ? 0.55 : 1.0);
        }`,
    },
  );

// Collects boxes with windows into one geometry
export class Walls {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private info: number[] = [];
  private index: number[] = [];
  private tint = new Color();

  private quad(
    corners: number[][],
    n: number[],
    wide: number,
    low: number,
    high: number,
    look: number[],
    shops: number,
  ) {
    const base = this.position.length / 3;
    corners.forEach((corner, i) => {
      this.position.push(...corner);
      this.normal.push(...n);
      this.uv.push(i === 1 || i === 2 ? wide : 0, i > 1 ? high : low);
      this.color.push(this.tint.r, this.tint.g, this.tint.b);
      this.info.push(look[0], look[1], wide, shops);
    });
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Half sizes; `low` is the height it starts at
  add({ x, z, w, d, h, style, tint, seed, low = 0 }: House) {
    this.tint.set(tint);
    const look = [style, seed];
    const shops = low < 1 ? 1 : 0;
    const top = low + h;
    const [a, b, c, e] = [x - w, x + w, z - d, z + d];
    this.quad(
      [
        [a, low, e],
        [b, low, e],
        [b, top, e],
        [a, top, e],
      ],
      [0, 0, 1],
      w * 2,
      0,
      h,
      look,
      shops,
    );
    this.quad(
      [
        [b, low, c],
        [a, low, c],
        [a, top, c],
        [b, top, c],
      ],
      [0, 0, -1],
      w * 2,
      0,
      h,
      look,
      shops,
    );
    this.quad(
      [
        [b, low, e],
        [b, low, c],
        [b, top, c],
        [b, top, e],
      ],
      [1, 0, 0],
      d * 2,
      0,
      h,
      look,
      shops,
    );
    this.quad(
      [
        [a, low, c],
        [a, low, e],
        [a, top, e],
        [a, top, c],
      ],
      [-1, 0, 0],
      d * 2,
      0,
      h,
      look,
      shops,
    );
    this.quad(
      [
        [a, top, e],
        [b, top, e],
        [b, top, c],
        [a, top, c],
      ],
      [0, 1, 0],
      w * 2,
      0,
      d * 2,
      look,
      0,
    );
    return this;
  }

  build() {
    const geometry = new BufferGeometry();
    const set = (name: string, data: number[], width: number) =>
      geometry.setAttribute(name, new Float32BufferAttribute(data, width));
    set("position", this.position, 3);
    set("normal", this.normal, 3);
    set("uv", this.uv, 2);
    set("color", this.color, 3);
    set("info", this.info, 4);
    geometry.setIndex(this.index);
    return geometry;
  }
}
