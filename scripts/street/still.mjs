// Takes the still picture of the toolbox street that the homepage shows until
// its 3D version is ready, and instead of it where there is no WebGL:
//
//   node scripts/street/still.mjs
//
// writes public/images/tool-street-{960,1920}.webp, on a transparent ground.
// Run it after scripts/street/build.py or a change to src/street*.ts. Needs
// Playwright, which the site itself does not.
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../..", import.meta.url));
const SIZES = [1920, 960];

const page = /* js */ `
import { Group, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { createStreet } from "/src/streetModel.ts";

const [width, height, sharp] = [1380, Math.round((1380 * 4.1) / 10.95), 2.8];
const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(sharp);
renderer.setSize(width, height);
const model = await createStreet(
  {
    coarse: false,
    keep: (item) => item,
    breathe: async () => {},
    wait: (arrival) => arrival,
    upload: (texture) => renderer.initTexture(texture),
  },
  document.createElement("div"),
);

// Seen as on the page (src/universeWorld.ts), in the middle of a screen
const depth = 450 / Math.tan((21 * Math.PI) / 180);
const camera = new PerspectiveCamera(
  (Math.atan(height / 2 / depth) * 360) / Math.PI, width / height, 10, 9000);
camera.position.z = depth;
camera.updateMatrixWorld();
const scene = new Scene();
const holder = new Group();
holder.add(model.group);
holder.rotation.x = model.pitch;
holder.scale.setScalar(Math.min(width / model.span, height / model.tall));
scene.add(holder);
scene.updateMatrixWorld();
model.enter();
const lean = { x: 0, y: 0 };
for (let time = 0, dt = 1 / 60; time < 4; time += dt)
  model.tick({ time, dt, p: 0, camera, lean, pointer: null });
// The light below the slab would end at the edge of the picture
model.group.traverse((item) => {
  if (item.renderOrder < 0) item.visible = false;
});

// Once over black and once over white: where they differ one sees through.
// Each is the mean of eight, a fraction of a pixel apart: smooth to the hair
const gl = renderer.getContext();
const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
const pixels = new Uint8Array(w * h * 4);
const [dark, light] = ["#000", "#fff"].map((ground) => {
  renderer.setClearColor(ground);
  const mean = new Float32Array(pixels.length);
  for (let i = 0; i < 8; i++) {
    const [right, down] = [(i * 5) % 8, i].map((k) => (k - 3.5) / 8 / sharp);
    camera.setViewOffset(width, height, right, down, width, height);
    renderer.render(scene, camera);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (let k = 0; k < mean.length; k++) mean[k] += pixels[k] / 8;
  }
  return mean;
});
const image = new ImageData(w, h);
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const from = ((h - 1 - y) * w + x) * 4;
    const to = (y * w + x) * 4;
    let through = 0;
    for (let i = 0; i < 3; i++) through += light[from + i] - dark[from + i];
    const solid = 1 - Math.max(through, 0) / 765;
    for (let i = 0; i < 3; i++) image.data[to + i] = dark[from + i] / solid;
    image.data[to + 3] = solid * 255;
  }
const full = new OffscreenCanvas(w, h);
full.getContext("2d").putImageData(image, 0, 0);
window.still = (size) => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = Math.round((size * height) / width);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(full, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.86).split(",")[1];
};
`;

const server = await createServer({
  root,
  configFile: false,
  appType: "custom",
  logLevel: "warn",
  server: { port: 5199 },
  plugins: [
    {
      name: "still",
      resolveId: (id) => (id === "/still.js" ? id : null),
      load: (id) => (id === "/still.js" ? page : null),
      configureServer({ middlewares }) {
        middlewares.use("/street", (_request, answer) => {
          answer.setHeader("content-type", "text/html");
          answer.end('<script type="module" src="/still.js"></script>');
        });
      },
    },
  ],
});
await server.listen();
// Chromium draws WebGL without a graphics card when it is told to
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (error) => console.error(error));
  await tab.goto("http://localhost:5199/street");
  await tab.waitForFunction("window.still", null, { timeout: 600000 });
  for (const size of SIZES) {
    const file = `public/images/tool-street-${size}.webp`;
    const bytes = Buffer.from(
      await tab.evaluate((size) => window.still(size), size),
      "base64",
    );
    await writeFile(`${root}/${file}`, bytes);
    console.log(`${file}  ${Math.round(bytes.length / 1024)} KB`);
  }
} finally {
  await browser.close();
  await server.close();
}
