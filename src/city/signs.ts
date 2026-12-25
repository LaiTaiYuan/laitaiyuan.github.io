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
  fine?: number; // how much sharper than others, for what one sees close up
};

// Whoever paints a picture himself gets a sheet of w by h dots
export type Painter = (
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;

type Plate = {
  text: string;
  paint?: Painter;
  look: SignLook;
  upright: boolean;
  w: number; // in dots, and where it is on the picture
  h: number;
  x: number;
  y: number;
};

export class Signs {
  private plates = new Map<string, Plate>();
  private position: number[] = [];
  private normal: number[] = [];
  private corner: { plate: Plate; right: boolean; up: boolean }[] = [];
  private index: number[] = [];

  private plate(
    text: string,
    wide: number,
    high: number,
    look: SignLook,
    paint?: Painter,
  ) {
    const upright = high > wide * 1.6;
    const key = `${text}/${upright}/${look.back}`;
    const before = this.plates.get(key);
    if (before) return before;
    // As sharp as its longer side deserves
    const scale =
      (look.fine ?? 1) *
      Math.min(
        upright ? 340 / high : (wide > 6 ? 620 : 440) / wide,
        128 / Math.min(wide, high),
      );
    const w = Math.max(40, Math.round(wide * scale));
    const h = Math.max(40, Math.round(high * scale));
    const plate = { text, paint, look, upright, w, h, x: 0, y: 0 };
    this.plates.set(key, plate);
    return plate;
  }
  // The tallest first, so that every shelf is full
  private shelve(share: number) {
    let [x, y, high] = [0, 0, 0];
    for (const plate of [...this.plates.values()].sort((a, b) => b.h - a.h)) {
      const [w, h] = [Math.ceil(plate.w * share), Math.ceil(plate.h * share)];
      if (x + w > SIZE) [x, y, high] = [0, y + high + 4, 0];
      [plate.x, plate.y] = [x, y];
      x += w + 4;
      high = Math.max(high, h);
    }
    return y + high;
  }

  private draw(c: CanvasRenderingContext2D, plate: Plate, share: number) {
    const { text, look, upright, x, y } = plate;
    const [w, h] = [plate.w * share, plate.h * share];
    c.save();
    c.translate(x, y);
    if (plate.paint) {
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      plate.paint(c, w, h);
      return c.restore();
    }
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
    paint?: Painter,
  ) {
    const written = this.plate(text, wide, high, look, paint);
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
        this.corner.push({ plate: written, right: a > 0, up: b > 0 });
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
    // Smaller letters, if there is no end to them
    let share = 1;
    while (this.shelve(share) > TALL) share *= 0.94;
    const tall = Math.ceil(this.shelve(share) / 128) * 128;
    geometry.setAttribute(
      "uv",
      new Float32BufferAttribute(
        this.corner.flatMap(({ plate: { x, y, w, h }, right, up }) => [
          (right ? x + w * share - 0.5 : x + 0.5) / SIZE,
          1 - (up ? y + 0.5 : y + h * share - 0.5) / tall,
        ]),
        2,
      ),
    );
    geometry.setIndex(this.index);
    const used = document.createElement("canvas");
    used.width = SIZE;
    used.height = tall;
    const c = used.getContext("2d")!;
    c.fillStyle = "#15161a";
    c.fillRect(0, 0, SIZE, tall);
    for (const plate of this.plates.values()) this.draw(c, plate, share);
    const map = new CanvasTexture(used);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return new Mesh(geometry, shining(map, 1.3));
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
