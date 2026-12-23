// The hero of the homepage by itself, in any language and from any side, for
// scripts/worlds/shoot.mjs: /scripts/worlds/stage.html?lang=ja
import {
  Color,
  Group,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { languages } from "/src/languages.ts";
import { createLionMind } from "/src/lionMind.ts";
import { createSky } from "/src/sky.ts";
import { createStudio } from "/src/studioModel.ts";
import { Clay, dress, toy, wind } from "/src/worldKit.ts";
import { visit } from "/src/worlds/index.ts";

const query = new URLSearchParams(location.search);
const language = languages.find(({ id }) => id === query.get("lang"));
// The lettering of the signs: every letter in the file that has them
await new Promise((done) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${language.display.replaceAll(" ", "+")}`;
  link.onload = link.onerror = done;
  document.head.append(link);
});
const source = await fetch(`/src/worlds/${language.id}.ts?raw`);
await document.fonts.load(
  `1em "${language.display.split(":")[0]}"`,
  await source.text(),
);
const country = await visit(language);
const shop = {
  coarse: query.has("phone"),
  keep: (item) => item,
  breathe: async () => {},
};
dress(country.look);
const renderer = new WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
document.body.append(renderer.domElement);
renderer.setClearColor(country.look.fog);
const camera = new PerspectiveCamera(42, 1, 10, 9000);
const scene = new Scene();
const sky = createSky(shop, country.sky);
scene.add(sky.group);
const model = await createStudio(shop, createLionMind(), country);
const holder = new Group();
holder.add(model.group);
scene.add(holder);
let gate = null;
if (country.gate) {
  const clay = new Clay();
  country.gate(clay);
  const { Mesh } = await import("three");
  gate = new Mesh(clay.build(), toy());
  gate.visible = false;
  scene.add(gate);
}

let clock = 0;
let triangles = 0;
let calls = 0;
model.enter();
// `w` × `h` is the screen, `box` the width of the hero's place on it, x and y
// its middle; turn and nod as if dragged; `at` seconds after the entrance
window.shot = ({
  w = 1366,
  h = 768,
  box = 664,
  x = 990,
  y = 430,
  turn = 0,
  nod = 0,
  zoom = 1,
  at = 6,
  ratio = 1,
  tints = ["#0a5bff", "#0a7f9a"],
  scroll = 0,
  only = "",
  bare = false,
  out = ratio, // the picture's own; less than ratio makes it smoother
  type = "image/jpeg",
}) => {
  const high = h + 220;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, high);
  const depth = high / 2 / Math.tan((21 * Math.PI) / 180);
  camera.aspect = w / high;
  camera.position.z = depth;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (gate) gate.visible = only === "gate";
  holder.visible = only !== "gate" && only !== "sky";
  sky.group.visible = !bare;
  if (gate?.visible) {
    gate.scale.setScalar(Math.max(w * 0.5, high * 0.62));
    gate.position.z = -depth * 0.9;
    gate.rotation.y = 0.3;
  }
  sky.tints[0].copy(new Color(tints[0]).convertLinearToSRGB());
  sky.tints[1].copy(new Color(tints[1]).convertLinearToSRGB());
  holder.position.set(x - w / 2, high / 2 - y, 0);
  holder.scale.setScalar((box / model.span) * zoom);
  holder.rotation.x = (model.pitch ?? 0) + nod;
  model.group.rotation.y = turn;
  scene.updateMatrixWorld();
  const frame = {
    p: 0,
    camera,
    lean: { x: 0, y: 0 },
    pointer: null,
    pixels: 1,
    narrow: false,
    screen: () => ({ x: 0, y: 0, scale: 1 }),
  };
  if (at < clock) {
    model.enter();
    clock = 0;
  }
  while (clock < at) {
    const dt = Math.min(1 / 20, at - clock);
    clock += dt;
    model.tick({ ...frame, time: clock, dt });
  }
  model.tick({ ...frame, time: clock, dt: 0.0001 });
  wind(clock, ratio);
  sky.tick({
    time: clock + 40,
    travel: scroll,
    stretch: 0,
    ratio,
    width: w,
    height: high,
    offset: -scroll * 0.6,
    depth,
  });
  renderer.info.reset();
  renderer.render(scene, camera);
  triangles = renderer.info.render.triangles;
  calls = renderer.info.render.calls;
  // Only the screen itself, not the margin below it
  const canvas = document.createElement("canvas");
  canvas.width = w * out;
  canvas.height = h * out;
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(
    renderer.domElement,
    0,
    0,
    w * ratio,
    h * ratio,
    0,
    0,
    w * out,
    h * out,
  );
  return canvas.toDataURL(type, 0.86);
};

// What is on the canvas, on a transparent ground: drawn once over black and
// once over white, and where they differ one sees through. `to` is the width
// of the picture.
function clear(w, h, ratio, to, quality, cut = [0, 0, w, h]) {
  const gl = renderer.getContext();
  const [pw, ph] = [w * ratio, h * ratio];
  const [dark, light] = ["#000", "#fff"].map((ground) => {
    renderer.setClearColor(ground);
    renderer.render(scene, camera);
    const pixels = new Uint8Array(pw * ph * 4);
    gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  });
  const image = new ImageData(pw, ph);
  for (let y = 0; y < ph; y++)
    for (let x = 0; x < pw; x++) {
      const from = ((ph - 1 - y) * pw + x) * 4;
      const to = (y * pw + x) * 4;
      let through = 0;
      for (let i = 0; i < 3; i++) through += light[from + i] - dark[from + i];
      const solid = 1 - Math.max(through, 0) / 765;
      for (let i = 0; i < 3; i++) image.data[to + i] = dark[from + i] / solid;
      image.data[to + 3] = solid * 255;
    }
  const full = new OffscreenCanvas(pw, ph);
  full.getContext("2d").putImageData(image, 0, 0);
  const canvas = document.createElement("canvas");
  canvas.width = to;
  canvas.height = Math.round((to * cut[3]) / cut[2]);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(
    full,
    ...cut.map((v) => v * ratio),
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas.toDataURL("image/webp", quality);
}

// The desk and its island as the page shows them, 1.6 times as wide as their
// box on it: the picture in its place until the 3D version is ready. `over` and
// `under` are what a city needs above and below that.
window.desk = ({ to = 1200, quality = 0.8, over = 0, under = 0 } = {}) => {
  const [w, h, box] = [1700, 768, 664];
  window.shot({ w, h, box, x: 1157, y: 430, bare: true, ratio: 1.5 });
  const [high, more] = [h + 220, over + under];
  renderer.setSize(w, high + more);
  camera.setViewOffset(w, high, 0, -over, w, high + more);
  const url = clear(w, high + more, 1.5, to, quality, [
    626,
    0,
    1062,
    800 + more,
  ]);
  camera.clearViewOffset();
  return url;
};

// The lion alone, from the belt up, on a transparent ground: what stands
// around him goes, piece by piece where it is one mesh with his clothes.
let alone = false;
function leaveAlone() {
  if (alone) return;
  alone = true;
  const near = (x, y, z) =>
    Math.abs(x) < 2.2 && y > -0.4 && y < 2.9 && z < -1.55 && z > -4.2;
  // His head, his raised arm and what is on them
  const own = new Set();
  model.group.children.forEach((item) => {
    const { x, y, z } = item.position;
    if (item.isGroup && z < -2 && z > -2.8 && y > 0.9 && Math.abs(x) < 1.5)
      own.add(item);
  });
  model.group.children.forEach((item) => {
    if (own.has(item)) return;
    const { geometry } = item;
    if (!item.isMesh || item.isInstancedMesh || !geometry.getIndex()) {
      item.visible = false;
      return;
    }
    const p = geometry.getAttribute("position");
    const from = geometry.getIndex().array;
    const kept = [];
    for (let i = 0; i < from.length; i += 3) {
      const three = [from[i], from[i + 1], from[i + 2]];
      if (three.every((k) => near(p.getX(k), p.getY(k), p.getZ(k))))
        kept.push(...three);
    }
    geometry.setIndex(kept);
    item.visible = kept.length > 0;
  });
}
window.lion = ({
  w = 560,
  h = 560,
  size = 7.3, // how much of his space is in the picture, and its middle
  x = 0.72,
  y = 3.12,
  turn = -0.2,
  nod = 0,
  at = 6,
} = {}) => {
  window.shot({ w, h, at });
  leaveAlone();
  sky.group.visible = false;
  const ratio = 2;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h);
  const depth = h / 2 / Math.tan((21 * Math.PI) / 180);
  camera.aspect = w / h;
  camera.position.z = depth;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const scale = w / size;
  holder.scale.setScalar(scale);
  holder.rotation.x = 0.05 + nod;
  holder.position.set(-x * scale, -y * scale, 0);
  model.group.rotation.y = turn;
  scene.updateMatrixWorld();
  return clear(w, h, ratio, w, 0.88);
};
window.facts = () => ({
  triangles,
  calls,
  programs: renderer.info.programs.length,
});
window.tap = (i) => {
  const { taps } = window.__show ?? {};
  taps?.[i]?.go?.();
};
window.Vector3 = Vector3;
window.ready = true;
