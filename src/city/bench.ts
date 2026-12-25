import { Camera, Mesh, PlaneGeometry } from "three";
import type { Material, WebGLRenderer, WebGLRenderTarget } from "three";

// The workbench: how the city is built without anybody having to wait for it.

// A graphics chip takes its time to understand a shader, up to seconds. Asked
// early it does so while something else is being built. `target` is what will be
// painted on with it, null for the screen
const nobody = new Camera();
const sheet = new Mesh(new PlaneGeometry());
export const begin = (
  renderer: WebGLRenderer,
  target: WebGLRenderTarget | null,
  material: Material | Material[],
) => {
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  sheet.material = material as Material;
  renderer.compile(sheet, nobody);
  renderer.setRenderTarget(before);
};

// What was only needed to build the city. The browser goes on asking after a
// shader for a while, and complains if it is gone: so it is kept until the city
// stands
const spent: { dispose(): void }[] = [];
export const later = (...things: { dispose(): void }[]) =>
  spent.push(...things);
export const clearAway = () => {
  for (const thing of spent.splice(0)) thing.dispose();
};
