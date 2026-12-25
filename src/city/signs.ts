import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { AIR, LIMIT, shared } from "./skins";

// Everything written in the city, on one big picture: shop signs, names of
// places. They stay in Chinese and English in every language, as signs do.

const SIZE = 2048; // wide; as tall as it takes
const TALL = 4096;
export type SignLook = {
  back: string;
  ink: string;
  edge?: string;
  font?: string;
};

export class Signs {
  private canvas = document.createElement("canvas");
  private c: CanvasRenderingContext2D;
  private shelf = { x: 0, y: 0, high: 0 };
  private known = new Map<string, number[]>();
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];

  constructor() {
    this.canvas.width = SIZE;
    this.canvas.height = TALL;
    this.c = this.canvas.getContext("2d")!;
    this.c.fillStyle = "#15161a";
    this.c.fillRect(0, 0, SIZE, TALL);
  }

  private draw(text: string, wide: number, high: number, look: SignLook) {
    const key = `${text}/${wide > high}/${look.back}`;
    const before = this.known.get(key);
    if (before) return before;
    const upright = high > wide * 1.6;
    // As sharp as its longer side deserves
    const scale = Math.min(
      upright ? 340 / high : (wide > 6 ? 620 : 440) / wide,
      128 / Math.min(wide, high),
    );
    const w = Math.max(40, Math.round(wide * scale));
    const h = Math.max(40, Math.round(high * scale));
    const { shelf, c } = this;
    if (shelf.x + w > SIZE) {
      shelf.x = 0;
      shelf.y += shelf.high + 4;
      shelf.high = 0;
    }
    const [x, y] = [shelf.x, shelf.y];
    shelf.x += w + 4;
    shelf.high = Math.max(shelf.high, h);
    c.save();
    c.translate(x, y);
    c.fillStyle = look.back;
    c.fillRect(0, 0, w, h);
    const rim = Math.min(w, h) * 0.07;
    if (look.edge) {
      c.strokeStyle = look.edge;
      c.lineWidth = rim * 0.7;
      c.strokeRect(rim, rim, w - rim * 2, h - rim * 2);
    }
    c.fillStyle = look.ink;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const font = (size: number) =>
      `900 ${size}px ${look.font ?? '"Noto Sans TC", "Microsoft JhengHei", sans-serif'}`;
    if (upright) {
      const letters = [...text];
      const size = Math.min(w * 0.74, (h * 0.9) / letters.length);
      c.font = font(size);
      letters.forEach((letter, i) =>
        c.fillText(
          letter,
          w / 2,
          h / 2 + (i - (letters.length - 1) / 2) * size * 1.04,
        ),
      );
    } else {
      const lines = text.split("\n");
      let size = (h * 0.72) / lines.length;
      c.font = font(size);
      const widest = Math.max(
        ...lines.map((line) => c.measureText(line).width),
      );
      if (widest > w * 0.88) c.font = font((size *= (w * 0.88) / widest));
      lines.forEach((line, i) =>
        c.fillText(
          line,
          w / 2,
          h / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.04,
        ),
      );
    }
    c.restore();
    const box = [(x + 0.5) / SIZE, y + h - 0.5, (x + w - 0.5) / SIZE, y + 0.5];
    this.known.set(key, box);
    return box;
  }

  // Stands at x, y, z facing `turn` (0 is south); written on both sides if
  // it hangs out over the street
  add(
    text: string,
    x: number,
    y: number,
    z: number,
    wide: number,
    high: number,
    turn: number,
    look: SignLook,
    both = false,
    deep = 0.12,
  ) {
    const [u0, v0, u1, v1] = this.draw(text, wide, high, look);
    const side = [Math.cos(turn), -Math.sin(turn)];
    const out = [Math.sin(turn), Math.cos(turn)];
    const plate = (sign: number) => {
      const base = this.position.length / 3;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const across = (a * sign * wide) / 2;
        this.position.push(
          x + side[0] * across + out[0] * deep * sign,
          y + (b * high) / 2,
          z + side[1] * across + out[1] * deep * sign,
        );
        this.normal.push(out[0] * sign, 0, out[1] * sign);
        this.uv.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1);
      }
      this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    plate(1);
    if (both) plate(-1);
    return this;
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.position, 3),
    );
    geometry.setAttribute("normal", new Float32BufferAttribute(this.normal, 3));
    const tall = Math.min(
      TALL,
      Math.ceil((this.shelf.y + this.shelf.high) / 128) * 128,
    );
    geometry.setAttribute(
      "uv",
      new Float32BufferAttribute(
        this.uv.map((v, i) => (i % 2 ? 1 - v / tall : v)),
        2,
      ),
    );
    geometry.setIndex(this.index);
    const used = document.createElement("canvas");
    used.width = SIZE;
    used.height = tall;
    used.getContext("2d")!.drawImage(this.canvas, 0, 0);
    this.canvas.width = this.canvas.height = 1;
    const map = new CanvasTexture(used);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return new Mesh(geometry, shining(map, 0.85));
  }
}

// Lit from within once it gets dark
export function shining(
  map: CanvasTexture | ReturnType<TextureLoader["load"]>,
  power: number,
) {
  const material = new MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: "#fff",
    roughness: 0.35,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform float uNight; varying vec3 vWorld;\n${AIR}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(0.12, ${power.toFixed(2)}, uNight);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight = air(outgoingLight, vWorld - cameraPosition);\n${LIMIT}`,
      );
  };
  return material;
}

export function screen(url: string, wide: number, high: number) {
  const map = new TextureLoader().load(url);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const geometry = new BufferGeometry();
  const [w, h] = [wide / 2, high / 2];
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute([-w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0], 3),
  );
  geometry.setAttribute(
    "normal",
    new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3),
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return new Mesh(geometry, shining(map, 0.8));
}
