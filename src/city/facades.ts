import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  ImageBitmapLoader,
  Int8BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  Texture,
  Uint8BufferAttribute,
} from "three";
import { RAW } from "../worldKit";
import { page } from "./grain";
import type { Grain } from "./grain";
import roomsFile from "./rooms.webp?url";
import { surface } from "./skins";

// Walls with windows, and rooms behind the windows: one material for every
// building of the city. A wall is one flat piece that says how large its
// windows are and of which kind; frames, sills and curtains are worked out dot
// by dot. The rooms are pictures (scripts/city/rooms.py), and each dot of a
// window looks up what its line of sight would meet in there.

// What there may be in each square of a wall
const cells = [
  "blank",
  "window",
  "wide", // from one side of the room to the other
  "glass", // nothing but glass
  "strip", // offices
  "front", // of a shop, behind glass
  "open", // of a shop, without a door
  "shutter",
  "door", // onto a balcony
  "arch",
  "small", // of a bathroom
  "gate", // the steel doors every house has
] as const;
export type Cell = (typeof cells)[number];
// How much of its width stays wall on either side; metres of wall below it and
// above it; how deep in the wall it sits
const holes: Record<Cell, [number, number, number, number]> = {
  blank: [0, 0, 0, 0],
  window: [0.17, 0.95, 0.5, 0.12],
  wide: [0.05, 0.85, 0.5, 0.12],
  glass: [0.012, 0.03, 0.03, 0.03],
  strip: [0.015, 0.95, 0.6, 0.16],
  front: [0.02, 0.14, 0.12, 0.07],
  open: [0.02, 0, 0.06, 0.04],
  shutter: [0.03, 0, 0.22, 0.14],
  door: [0.1, 0.06, 0.6, 0.12],
  arch: [0.2, 0.75, 0.42, 0.24],
  small: [0.3, 1.55, 0.62, 0.1],
  gate: [0.09, 0, 0.6, 0.16],
};
// The pictures of the rooms, in the order they are painted in, and how deep
// each is for its width
const rooms = {
  store: 7.5 / 6.2,
  tea: 3.8 / 5,
  noodles: 7.5 / 5.6,
  claws: 7.5 / 6.2,
  garage: 7.5 / 6,
  pharmacy: 6.5 / 5.2,
  books: 7.5 / 5.6,
  salon: 6.5 / 5,
  hardware: 6.5 / 5,
  records: 6.5 / 5.2,
  living: 4.6 / 4.4,
  altar: 4.8 / 4.4,
  bedroom: 4 / 4.2,
  kitchen: 3.4 / 4,
  office: 9 / 5.4,
  meeting: 6.5 / 5.4,
  lobby: 8 / 7,
  classroom: 8.5 / 7.6,
  cafe: 7 / 6.4,
  hall: 11 / 8.6,
  clinic: 8 / 7,
  workshop: 7 / 6.4,
  filmset: 8 / 7.4,
  den: 6.5 / 6,
  atelier: 7 / 7,
  laundry: 6 / 5.6,
  breakfast: 5.5 / 5.4,
  flowers: 6 / 5.2,
} as const;
export type Room = keyof typeof rooms;
const roomNames = Object.keys(rooms) as Room[];
const ROWS = Math.ceil(roomNames.length / 4);
// Nothing is written in these: they may be seen the other way round
const turns: Room[] = [
  ...(["books", "salon", "hardware", "living", "bedroom", "kitchen"] as const),
  ...(["office", "den", "atelier"] as const),
];
// What lies side by side in a house that is more than one shop
const mixes = {
  work: ["lobby", "office", "cafe", "meeting"],
  school: ["classroom", "books", "classroom", "office"],
  care: ["lobby", "clinic", "pharmacy", "clinic"],
  fair: ["hall", "cafe", "hall", "lobby"],
  studio: ["atelier", "records", "atelier", "living"],
  film: ["filmset", "records", "filmset", "cafe"],
  works: ["workshop", "hardware", "workshop", "garage"],
  lessons: ["classroom", "books", "classroom", "flowers"],
  guide: ["den", "books", "den", "cafe"],
} as const satisfies Record<string, readonly [Room, Room, Room, Room]>;
export type Mix = keyof typeof mixes;
const sets = [...roomNames, ...Object.keys(mixes)] as (Room | Mix)[];

export async function fetchRooms() {
  const picture = await new ImageBitmapLoader()
    .setOptions({ ...RAW, imageOrientation: "none" })
    .loadAsync(roomsFile);
  const sheet = new Texture(picture);
  sheet.colorSpace = SRGBColorSpace;
  sheet.flipY = false;
  sheet.minFilter = LinearMipmapLinearFilter;
  sheet.magFilter = LinearFilter;
  sheet.needsUpdate = true;
  return sheet;
}

const list = (type: string, all: (string | number)[]) =>
  `${type}[${all.length}](${all.join(", ")})`;

export const facade = (sheet: Texture) =>
  surface(
    {},
    {
      name: "facade",
      uniforms: { uRooms: { value: sheet } },
      defines: { ACROSS: "" },
      vertexHead:
        "attribute vec4 info, paint; varying vec2 vWall; varying vec4 vInfo, vPaint;",
      world: "vWall = uv; vInfo = info; vPaint = paint;",
      head: /* glsl */ `
        varying vec2 vWall; varying vec4 vInfo, vPaint;
        uniform sampler2D uRooms;
        const vec4 HOLES[${cells.length}] = ${list(
          "vec4",
          cells.map((cell) => `vec4(${holes[cell].map((v) => v.toFixed(3))})`),
        )};
        const float DEEP[${roomNames.length}] = ${list(
          "float",
          roomNames.map((name) => rooms[name].toFixed(3)),
        )};
        const bool TURNS[${roomNames.length}] = ${list(
          "bool",
          roomNames.map((name) => String(turns.includes(name))),
        )};
        const ivec4 MIXES[${Object.keys(mixes).length}] = ${list(
          "ivec4",
          Object.values(mixes).map(
            (four) =>
              `ivec4(${four.map((name) => roomNames.indexOf(name)).join(", ")})`,
          ),
        )};
        vec3 unroot(vec3 c) { c = max(c, 0.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
        int kind = 0;
        vec4 grain; vec3 inside = vec3(0.0), bar = vec3(0.0);
        float pane = 0.0, frame = 0.0, reveal = 0.0, far = 0.0, slats = 0.0, sill = 0.0, tip = 0.0; vec2 lean = vec2(0.0);
        // How far inside the edge of an opening
        float within(vec2 p, vec2 lo, vec2 hi) {
          float e = min(min(p.x - lo.x, hi.x - p.x), min(p.y - lo.y, hi.y - p.y));
          if (kind == 9) {
            float r = 0.5 * (hi.x - lo.x), y = hi.y - r;
            if (p.y > y) e = min(e, r - length(p - vec2(lo.x + r, y)));
          }
          return e;
        }
        void build() {
          kind = int(vInfo.x + 0.5);
          if (kind == 0) return;
          vec2 cell = vInfo.zw, at = vWall / cell, id = floor(at), p = (at - id) * cell;
          vec2 dots = max(fwidth(vWall), 1e-4);
          float w = 0.6 * max(dots.x, dots.y);
          far = smoothstep(0.12, 0.42, max(dots.x / cell.x, dots.y / cell.y));
          vec4 hole = HOLES[kind];
          vec2 lo = vec2(hole.x * cell.x, hole.y), hi = vec2((1.0 - hole.x) * cell.x, cell.y - hole.z);
          float code = floor(vInfo.y + 0.5), set = floor(code / 1000.0) - 1.0, plot = code - 1000.0 * (set + 1.0);
          float seed = hash1(id + plot * 0.37), seed2 = hash1(id * 1.7 + plot + 9.0);
          // The line of sight goes on to the pane, which sits back in the wall
          vec3 view = normalize(vWorld - cameraPosition), side = vec3(vFace.z, 0.0, -vFace.x);
          vec3 d = vec3(dot(view, side), view.y, max(-dot(view, vFace), 0.03));
          vec2 q = p + d.xy / d.z * hole.w;
          float open1 = smoothstep(-w, w, within(p, lo, hi)), e = within(q, lo, hi), behind = smoothstep(-w, w, e);
          float share = (hi.x - lo.x) * (hi.y - lo.y) / (cell.x * cell.y);
          reveal = open1 * (1.0 - behind) * (1.0 - far);
          float seen = open1 * behind;
          if (kind != 3) {
            // A sill that sticks out, and what the rain washes off it
            sill = kind < 3 || kind == 9 || kind == 10 ? smoothstep(-w, w, 0.05 - abs(p.y - lo.y + 0.05)) * smoothstep(-w, w, min(p.x - lo.x, hi.x - p.x) + 0.08) * (1.0 - far) : 0.0;
            float beside = min(abs(p.x - lo.x), abs(p.x - hi.x));
            tip = lo.y > 0.5 ? exp(-beside * beside * 40.0) * smoothstep(lo.y - 1.2, lo.y, p.y) * step(p.y, lo.y) * (0.4 + 0.6 * seed) * (1.0 - far) : 0.0;
          }
          if (kind == 7 || kind == 11) {
            // Rolled down, or shut
            slats = mix(seen, share, far);
            float hue = fract(plot * 0.377 + id.x * 0.618);
            bar = kind == 7
              ? (hue < 0.35 ? vec3(0.42, 0.44, 0.44) : hue < 0.55 ? vec3(0.16, 0.28, 0.32) : hue < 0.8 ? vec3(0.44, 0.4, 0.3) : vec3(0.12, 0.24, 0.17))
              : (hue < 0.6 ? vec3(0.27, 0.035, 0.025) : hue < 0.8 ? vec3(0.04, 0.15, 0.13) : vec3(0.3, 0.31, 0.31));
            float near = 1.0 - smoothstep(0.01, 0.04, dots.y);
            if (kind == 7) {
              float turn = q.y * 78.54;
              lean.y = -cos(turn) * 0.45 * near * seen;
              bar *= mix(0.85, 0.75 + 0.3 * sin(turn), near);
            } else {
              // Two leaves with panels, a small door in one of them
              vec2 leaf = vec2(abs(q.x - 0.5 * cell.x), q.y);
              float half1 = 0.5 * (hi.x - lo.x);
              float gap = 1.0 - smoothstep(0.006, 0.006 + w, leaf.x);
              vec2 panel = abs(vec2(leaf.x - half1 * 0.5, fract(leaf.y / 0.92) * 0.92 - 0.46)) - vec2(half1 * 0.34, 0.34);
              float edge1 = max(panel.x, panel.y);
              bar *= (1.0 - 0.8 * gap) * (1.0 - 0.45 * near * smoothstep(0.03, 0.0, abs(edge1)));
              bar += 0.35 * smoothstep(w + 0.02, 0.0, length(leaf - vec2(0.09, 1.05)));
            }
            return;
          }
          pane = mix(seen, share, far);
          // Frames of aluminium, and the bars between the panes
          float many = kind == 2 ? floor((hi.x - lo.x) / 0.95 + 0.5) : kind == 4 ? floor((hi.x - lo.x) / 1.35 + 0.5) : kind == 5 ? floor((hi.x - lo.x) / 1.2 + 0.5) : kind == 3 || kind == 10 ? 1.0 : 2.0;
          float wide = (hi.x - lo.x) / max(many, 1.0);
          float bars = abs(fract((q.x - lo.x) / wide + 0.5) - 0.5) * wide;
          float thick = kind == 3 ? 0.03 : 0.05;
          if (kind != 6) {
            frame = max(1.0 - smoothstep(thick - w, thick + w, e), many > 1.5 ? 1.0 - smoothstep(0.026 - w, 0.026 + w, bars) : 0.0);
            float rung = kind == 5 ? 2.5 : kind == 2 && fract(plot * 0.31) > 0.45 ? lo.y + 0.42 : kind == 9 ? hi.y - 0.5 * (hi.x - lo.x) : -9.0;
            frame = max(frame, 1.0 - smoothstep(0.026 - w, 0.026 + w, abs(q.y - rung)));
            frame *= seen * (1.0 - far);
          }
          float metal = fract(plot * 0.173);
          bar = kind == 3 || metal < 0.3 ? vec3(0.055, 0.058, 0.062) : metal < 0.55 ? vec3(0.13, 0.085, 0.05) : metal < 0.8 ? vec3(0.5, 0.51, 0.51) : vec3(0.72, 0.72, 0.7);
          // Below the floor of an office the glass has something dark behind it
          float dark = kind == 3 ? smoothstep(-w, w, 0.8 - q.y) : 0.0;

          // The room
          bool office = kind == 3 || kind == 4, shop = kind == 5 || kind == 6;
          float span = kind == 3 ? 3.0 : office ? 2.0 : 1.0;
          vec2 unit = vec2(floor(id.x / span), id.y), size = vec2(cell.x * span, cell.y);
          vec2 spot = vec2((id.x - unit.x * span) * cell.x + q.x, q.y) / size;
          float dice1 = hash1(unit * 1.31 + plot * 0.73), dice2 = hash1(unit.yx + plot * 1.9 + 3.0);
          int which = set > -0.5 ? int(set + 0.5) : office ? 14 + int(dice1 * 1.999) : 10 + int(dice1 * 3.999);
          if (which >= ${roomNames.length}) which = MIXES[which - ${roomNames.length}][int(mod(unit.x + unit.y * 2.0 + plot, 4.0))];
          vec3 way = vec3(d.xy / size, d.z / size.x);
          if (TURNS[which] && fract(dice1 * 17.0) > 0.5) { spot.x = 1.0 - spot.x; way.x = -way.x; }
          way.xy += vec2(way.x < 0.0 ? -1e-5 : 1e-5, way.y < 0.0 ? -1e-5 : 1e-5);
          vec2 walls = (step(vec2(0.0), way.xy) - spot) / way.xy;
          float t = max(min(min(walls.x, walls.y), DEEP[which] / way.z), 0.0);
          vec3 hit = vec3(spot, 0.0) + way * t;
          vec2 on = clamp(0.5 + (hit.xy - 0.5) * 0.9 / (0.9 + hit.z), 0.006, 0.994);
          vec2 step1 = min(fwidth(on), dots / size) * vec2(512.0, 320.0);
          float blur = max(log2(max(step1.x, step1.y)), 0.0);
          vec3 room = textureLod(uRooms, (vec2(which % 4, which / 4) + vec2(on.x, 1.0 - on.y)) * vec2(0.25, ${(1 / ROWS).toFixed(6)}), min(blur, 5.0)).rgb;
          float lit = shop ? 1.0 : step(dice2, office ? mix(0.3, 0.6, uNight) : mix(0.05, 0.6, uNight));
          float power = shop ? mix(0.5, 1.3, uNight) : office ? mix(0.22, 0.85, uNight) : mix(0.3, 0.8, uNight);
          vec3 lamp = shop ? vec3(1.0) : office ? vec3(1.0, 0.97, 0.92) : mix(vec3(1.0, 0.72, 0.42), vec3(0.86, 0.95, 1.0), step(0.6, fract(dice2 * 9.0)));
          inside = room * mix(vec3(mix(0.1, 0.012, uNight)), lamp * power, lit);
          if (kind == 1 || kind == 2 || kind == 8 || kind == 9) {
            // Curtains, drawn a different way at every window
            float in1 = (q.x - lo.x) / (hi.x - lo.x);
            float drape = seed2 > 0.8 ? 1.0 : max(step(in1, 0.5 * seed * seed), step(1.0 - 0.45 * seed2 * seed2, in1));
            float folds = 0.78 + 0.22 * sin(q.x * 46.0 + 2.0 * sin(q.x * 9.0 + seed * 9.0)) * (1.0 - smoothstep(0.02, 0.06, dots.x));
            vec3 cloth = (seed < 0.4 ? vec3(0.68, 0.62, 0.5) : seed < 0.6 ? vec3(0.42, 0.5, 0.55) : seed < 0.8 ? vec3(0.62, 0.45, 0.4) : vec3(0.75)) * folds;
            inside = mix(inside, cloth * mix(vec3(mix(0.32, 0.015, uNight)), lamp * power * 0.8, lit), drape);
          } else if (kind == 10) inside = mix(vec3(mix(0.2, 0.01, uNight)), lamp * power * 0.6, lit); // one sees no more than the light
          else if (kind == 4) {
            // Blinds, most of them half down
            float down = hi.y - (hi.y - lo.y) * 0.75 * seed * seed2;
            float strip = 0.7 + 0.3 * step(0.4, fract(q.y * 26.0)) * (1.0 - smoothstep(0.01, 0.03, dots.y));
            if (q.y > down) inside = vec3(0.6, 0.6, 0.57) * strip * mix(vec3(mix(0.3, 0.015, uNight)), lamp * power * 0.7, lit);
          }
          inside *= 1.0 - 0.94 * dark;
          float most = shop ? 1.0 : office ? mix(0.3, 0.6, uNight) : mix(0.05, 0.6, uNight);
          inside = mix(inside, vec3(0.4, 0.37, 0.33) * mix(vec3(mix(0.14, 0.012, uNight)), lamp * power, most), far);
        }`,
      color: /* glsl */ `
        build();
        {
          bool wall = abs(vFace.y) < 0.5;
          float plot = mod(floor(vInfo.y + 0.5), 1000.0);
          grain = grainAt(int(vPaint.a * 255.0 + 0.5), vWall);
          vec4 n = texture2D(uNoise, vWall * 0.021 + plot * 0.137), fine = texture2D(uNoise, vWall * 0.33);
          vec3 c = unroot(vPaint.rgb) * (0.14 + 1.72 * grain.r) * (0.74 + 0.5 * n.r);
          if (wall) {
            // Rain runs down and leaves its mark, and splashes up at the foot
            float run = texture2D(uNoise, vec2(vWall.x * 0.27, vWall.y * 0.013) + plot * 0.311).g;
            c *= 1.0 - 0.42 * smoothstep(0.5, 0.78, run) - 0.3 * tip * (0.5 + fine.g);
            c *= mix(0.6, 1.0, smoothstep(0.1, 1.1, vWorld.y + 0.9 * (fine.g - 0.5)));
          } else if (vFace.y > 0.5) c *= 1.0 - 0.45 * smoothstep(0.42, 0.7, n.g);
          c = mix(c, c * 0.55 + 0.02, reveal);
          c = mix(c, unroot(vPaint.rgb) * 0.9 + 0.05, sill * 0.7);
          c = mix(c, bar * (0.8 + 0.4 * n.r) * (1.0 - 0.35 * smoothstep(0.55, 0.8, fine.g)), max(slats, frame));
          float clear = pane * (1.0 - frame);
          c = mix(c, kind == 3 ? 0.48 * unroot(vPaint.rgb) : vec3(0.0), clear);
          diffuseColor.rgb = c;
        }`,
      rough: /* glsl */ `
        {
          float clear = pane * (1.0 - frame);
          roughnessFactor = mix(mix(grain.a, 0.42, max(slats, frame)), kind == 6 ? 1.0 : 0.05, clear);
          metalnessFactor = mix(0.45 * frame, kind == 3 ? 1.0 : 0.0, clear);
        }`,
      normal: /* glsl */ `
        {
          float solid = (1.0 - pane) * (1.0 - slats);
          vec2 s = (grain.gb * 2.0 - 1.0) * solid + lean;
          vec3 bend = abs(vFace.y) > 0.5 ? vec3(s.x, 0.0, s.y) : vec3(vFace.z, 0.0, -vFace.x) * s.x + vec3(0.0, s.y + sill * 0.8, 0.0);
          // No two panes hang quite straight
          if (pane > 0.5 && far < 0.5) {
            vec2 id = floor(vWall / vInfo.zw);
            bend += (vec3(hash1(id + 0.3), hash1(id + 3.7), hash1(id + 7.1)) - 0.5) * (kind == 3 ? 0.02 : 0.012);
          }
          normal = normalize(normal + mat3(viewMatrix) * bend);
        }`,
      emissive:
        "totalEmissiveRadiance += inside * pane * (1.0 - frame) * (kind == 3 ? 0.62 : 1.0);",
    },
  );

export type Coat = {
  tint: string;
  grain?: Grain;
  cell?: Cell;
  // Metres; as many as fit are put side by side, and at least one
  wide?: number;
  high?: number;
  seed?: number;
  room?: Room | Mix;
};

// A whole building
export type House = {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number; // half sizes and height
  style: number; // 0 tiled flats, 1 offices, 2 glass, 3 concrete
  tint: string;
  seed: number;
  low?: number;
  // What one sees behind the ground floor, if it is one of glass, and behind the
  // windows over it
  below?: Room | Mix;
  above?: Room | Mix;
};

// Collects walls, floors and roofs into one geometry
export class Walls {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private paint: number[] = [];
  private info: number[] = [];
  private index: number[] = [];
  private known = new Map<string, number[]>();

  private hue(tint: string) {
    let hue = this.known.get(tint);
    if (!hue) {
      const c = new Color(tint).convertLinearToSRGB();
      hue = [c.r, c.g, c.b].map((v) => Math.round(v * 255));
      this.known.set(tint, hue);
    }
    return hue;
  }

  // Four corners, against the clock as one looks at them, and where each of
  // them is on the wall
  quad(
    corners: readonly (readonly number[])[],
    n: readonly number[],
    uv: readonly (readonly number[])[],
    { tint, grain = "plaster", cell = "blank", seed = 0, room, ...coat }: Coat,
  ) {
    const base = this.position.length / 3;
    const [wide, high] = [uv[1][0] - uv[0][0], uv[2][1] - uv[1][1]];
    const across = wide / Math.max(1, Math.round(wide / (coat.wide ?? wide)));
    const up = high / Math.max(1, Math.round(high / (coat.high ?? high)));
    const plot = seed + (room ? 1000 * (sets.indexOf(room) + 1) : 0);
    corners.forEach((corner, i) => {
      this.position.push(corner[0], corner[1], corner[2]);
      this.normal.push(n[0] * 127, n[1] * 127, n[2] * 127, 0);
      this.uv.push(uv[i][0], uv[i][1]);
      this.paint.push(...this.hue(tint), page(grain));
      this.info.push(cells.indexOf(cell), plot, across, up);
    });
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  // From a to b, as whoever stands before it sees it from left to right
  wall(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    low: number,
    top: number,
    coat: Coat,
    from = 0,
  ) {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-3 || top - low < 1e-3) return this;
    return this.quad(
      [
        [ax, low, az],
        [bx, low, bz],
        [bx, top, bz],
        [ax, top, az],
      ],
      [-(bz - az) / long, 0, (bx - ax) / long],
      [
        [from, 0],
        [from + long, 0],
        [from + long, top - low],
        [from, top - low],
      ],
      coat,
    );
  }

  // A floor, or a ceiling if it looks down
  flat(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    coat: Coat,
    down = false,
  ) {
    const corners = [
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
      [x0, y, z0],
    ];
    if (down) corners.reverse();
    return this.quad(
      corners,
      [0, down ? -1 : 1, 0],
      corners.map(([x, , z]) => [x, z]),
      coat,
    );
  }

  // A box around x, z (half sizes) without its underside
  box(
    x: number,
    z: number,
    w: number,
    d: number,
    low: number,
    top: number,
    coat: Coat,
    under = false,
  ) {
    const [a, b, c, e] = [x - w, x + w, z - d, z + d];
    this.wall(a, e, b, e, low, top, coat);
    this.wall(b, e, b, c, low, top, coat);
    this.wall(b, c, a, c, low, top, coat);
    this.wall(a, c, a, e, low, top, coat);
    const plain = { ...coat, cell: "blank" } as const;
    this.flat(a, c, b, e, top, plain);
    if (under) this.flat(a, c, b, e, low, plain, true);
    return this;
  }

  // `low` is the height it starts at
  add({ x, z, w, d, h, style, tint, seed, low = 0, below, above }: House) {
    const [cell, wide, high, grain] = (
      [
        ["window", 3.4, 3.2, "tile"],
        ["strip", 5.6, 3.6, "slab"],
        ["glass", 1.75, 3.9, "slab"],
        ["window", 4.2, 3.4, "plaster"],
      ] as const
    )[style];
    const coat: Coat = { tint, grain, cell, wide, high, seed, room: above };
    // The ground floor is higher, and all glass
    const up = low < 1 && below ? 4.2 : 0;
    if (up)
      this.box(x, z, w, d, low, low + up, {
        ...coat,
        cell: "front",
        wide: 6.4,
        high: up,
        room: below,
      });
    return this.box(x, z, w, d, low + up, low + h, coat);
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
    geometry.setAttribute("info", new Float32BufferAttribute(this.info, 4));
    geometry.setIndex(this.index);
    return geometry;
  }
}
