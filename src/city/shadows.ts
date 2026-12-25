import {
  DirectionalLight,
  OrthographicCamera,
  Vector3,
  WebGLRenderTarget,
} from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";

// The sun throws its shadows onto two maps. A fine one follows the lion and is
// painted anew for every picture, with everybody and everything that moves. A
// wide one has the whole town but nobody in it, so it only has to be painted
// again once he has gone a few streets further or the sun has.

export const TOWN = 2; // the layer of what throws a shadow and never moves

type Map = { light: DirectionalLight; reach: number; away: number };

export function makeShadows(
  scene: Scene,
  renderer: WebGLRenderer,
  sun: DirectionalLight,
  coarse: boolean,
) {
  // It gives no light of its own
  const second = new DirectionalLight("#000", 0);
  scene.add(second, second.target);
  const map = (
    light: DirectionalLight,
    size: number,
    reach: number,
    away: number,
  ): Map => {
    light.castShadow = true;
    light.layers.enable(1);
    light.layers.enable(TOWN);
    const { shadow } = light;
    shadow.mapSize.set(size, size);
    Object.assign(shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: away * 2,
    });
    // As far off the surface as one dot of the map is wide
    shadow.normalBias = (reach / size) * 1.7;
    shadow.bias = -0.0003;
    return { light, reach, away };
  };
  const fine = map(sun, coarse ? 1024 : 2048, coarse ? 24 : 32, 260);
  const wide = map(second, coarse ? 1536 : 2048, 150, 420);
  second.shadow.autoUpdate = false;

  const right = new Vector3();
  const up = new Vector3();
  const middle = new Vector3();
  const place = ({ light, reach, away }: Map, way: Vector3) => {
    // In whole dots of the map: an edge that does not move does not flicker
    const dot = (reach * 2) / light.shadow.mapSize.x;
    right.set(way.z, 0, -way.x).normalize();
    up.crossVectors(way, right);
    const [a, b, c] = [right, up, way].map((side) => middle.dot(side));
    light.target.position
      .copy(right)
      .multiplyScalar(Math.round(a / dot) * dot)
      .addScaledVector(up, Math.round(b / dot) * dot)
      .addScaledVector(way, c);
    light.position.copy(light.target.position).addScaledVector(way, away);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
  };

  // Looks at nothing: painting for it only paints the shadows
  const blind = new OrthographicCamera(-1, 1, 1, -1, 0.1, 1);
  blind.position.y = 6000;
  blind.layers.set(TOWN);
  blind.updateMatrixWorld();
  const nowhere = new WebGLRenderTarget(1, 1);
  const last = { x: 1e5, z: 0, way: new Vector3() };
  const renew = () => {
    second.shadow.needsUpdate = true;
    sun.shadow.autoUpdate = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(nowhere);
    renderer.render(scene, blind);
    renderer.setRenderTarget(before);
    sun.shadow.autoUpdate = true;
  };

  return {
    // Before every picture: where he is, and where he looks
    follow(x: number, y: number, z: number, yaw: number, way: Vector3) {
      const high = y > 20 ? y : 0;
      const ahead = fine.reach * 0.5;
      middle.set(x + Math.sin(yaw) * ahead, high, z + Math.cos(yaw) * ahead);
      place(fine, way);
      if (
        Math.hypot(x - last.x, z - last.z) < 26 &&
        way.distanceToSquared(last.way) < 5e-5
      )
        return;
      [last.x, last.z] = [x, z];
      last.way.copy(way);
      middle.set(x, 0, z);
      place(wide, way);
      renew();
    },
    again() {
      last.x = 1e5;
    },
    dispose() {
      nowhere.dispose();
    },
  };
}

// Throws a shadow and stays where it is
export const stays = <T extends Object3D>(thing: T) => {
  thing.castShadow = true;
  thing.layers.enable(TOWN);
  return thing;
};
