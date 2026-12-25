import {
  BufferGeometry,
  DepthTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  OrthographicCamera,
  RedFormat,
  ShaderMaterial,
  UnsignedShortType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";
import { dist } from "../worldKit";

// The sun throws its shadows onto two maps. A fine one follows the lion and is
// painted anew for every picture. A wide one has the whole town but nobody in
// it, so it only has to be painted again once he has gone a few streets further
// or the sun has.
//
// Most of what is on the fine one never moves either. That is painted onto a map
// of its own, somewhat larger, and only when he comes near its edge: the fine
// one begins with a piece of it, and then come all those who move

// The layers of what stands on the wide map, and of what does on the still one
export const [TOWN, STILL] = [2, 3];

export function makeShadows(
  scene: Scene,
  renderer: WebGLRenderer,
  sun: DirectionalLight,
  plain: boolean,
) {
  // It gives no light of its own
  const second = new DirectionalLight("#000", 0);
  scene.add(second, second.target);
  const map = (
    light: DirectionalLight,
    size: number,
    reach: number,
    away: number,
  ) => {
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
    shadow.camera.updateProjectionMatrix();
    // As far off the surface as one dot of the map is wide
    shadow.normalBias = (reach / size) * 1.7;
    shadow.bias = -0.0003;
    return { shadow, size, reach, away, dot: (reach * 2) / size };
  };
  type Map = ReturnType<typeof map>;
  for (const light of [sun, second]) {
    light.castShadow = true;
    for (const layer of [1, TOWN, STILL]) light.layers.enable(layer);
  }
  const [size, reach] = plain ? [1024, 24] : [2048, 32];
  const fine = map(sun, size, reach, 260);
  const wide = map(second, plain ? 1536 : 2048, 150, 420);
  const still = map(new DirectionalLight(), size * 1.5, reach * 1.5, 260);
  second.shadow.autoUpdate = false;
  // It is read as it is, and not compared with anything
  const ground = new WebGLRenderTarget(still.size, still.size, {
    format: RedFormat,
    depthTexture: new DepthTexture(still.size, still.size, UnsignedShortType),
  });
  still.shadow.map = ground;

  // Where the middle of a map is: across the light and along it, in whole dots,
  // so that an edge that does not move does not flicker
  const [right, up, middle] = [new Vector3(), new Vector3(), new Vector3()];
  const sides = (way: Vector3) => {
    right.set(way.z, 0, -way.x).normalize();
    up.crossVectors(way, right);
  };
  const place = (
    light: DirectionalLight,
    { dot, away }: Map,
    way: Vector3,
    [a, b, c]: readonly number[],
  ) => {
    light.target.position
      .copy(right)
      .multiplyScalar(a * dot)
      .addScaledVector(up, b * dot)
      .addScaledVector(way, c);
    light.position.copy(light.target.position).addScaledVector(way, away);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
  };
  const spot = ({ dot }: Map, way: Vector3) => [
    Math.round(right.dot(middle) / dot),
    Math.round(up.dot(middle) / dot),
    way.dot(middle),
  ];

  // The piece of the still map that the fine one begins with
  const piece = new ShaderMaterial({
    side: DoubleSide,
    colorWrite: false,
    uniforms: {
      uStill: { value: ground.depthTexture },
      uFrom: { value: new Vector2() }, // its corner, in dots
    },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform highp sampler2D uStill; uniform vec2 uFrom;
      void main() {
        gl_FragDepth = texelFetch(uStill, ivec2(gl_FragCoord.xy + uFrom), 0).r;
      }`,
  });
  const corners = [-1, -1, 0, 3, -1, 0, -1, 3, 0];
  const cover = new Mesh(
    new BufferGeometry().setAttribute(
      "position",
      new Float32BufferAttribute(corners, 3),
    ),
    piece,
  );
  cover.customDepthMaterial = piece;
  cover.castShadow = true;
  // Only the sun sees it, before all others
  cover.intersectsFrustum = (view) => view === fine.shadow.getFrustum();
  cover.parent = scene;
  scene.children.unshift(cover);

  // Looks at nothing: painting for it only paints the shadows
  const blind = new OrthographicCamera(-1, 1, 1, -1, 0.1, 1);
  blind.position.y = 6000;
  blind.updateMatrixWorld();
  const nowhere = new WebGLRenderTarget(1, 1);
  let stands: Object3D[] | null = null;
  const paint = (one: Map, layer: number) => {
    if (!stands) {
      const all: Object3D[] = (stands = []);
      scene.traverse((thing) => {
        if (!(thing instanceof Mesh) || !thing.castShadow) return;
        if (thing.layers.isEnabled(STILL)) all.push(thing);
      });
    }
    for (const thing of stands) thing.castShadow = true;
    blind.layers.set(layer);
    second.shadow = one.shadow;
    second.shadow.needsUpdate = true;
    sun.shadow.autoUpdate = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(nowhere);
    renderer.render(scene, blind);
    renderer.setRenderTarget(before);
    sun.shadow.autoUpdate = true;
    second.shadow = wide.shadow;
    for (const thing of stands) thing.castShadow = false;
  };

  const near = { way: new Vector3(), at: [0, 0, 0] };
  const far = { way: new Vector3(), x: 0, z: 0 };
  let first = true;
  const moved = (way: Vector3, before: Vector3) =>
    way.distanceToSquared(before) > 5e-5;
  return {
    // Before every picture: where he is, and where he looks
    follow(x: number, y: number, z: number, yaw: number, way: Vector3) {
      const high = y > 20 ? y : 0;
      const ahead = fine.reach * 0.5;
      middle.set(x + Math.sin(yaw) * ahead, high, z + Math.cos(yaw) * ahead);
      const spare = (still.size - fine.size) / 2;
      let late = moved(way, near.way);
      if (!late) {
        sides(near.way);
        const [a, b] = spot(fine, near.way);
        late = Math.max(Math.abs(a - near.at[0]), Math.abs(b - near.at[1])) > spare; // prettier-ignore
      }
      if (late) {
        near.way.copy(way);
        sides(way);
        near.at = spot(still, way);
        place(second, still, way, near.at);
        paint(still, STILL);
      }
      const [a, b] = spot(fine, near.way);
      place(sun, fine, near.way, [a, b, near.at[2]]);
      piece.uniforms.uFrom.value.set(
        spare + a - near.at[0],
        spare + b - near.at[1],
      );
      // Never both for one picture
      if (late && !first) return;
      if (dist(x - far.x, z - far.z) < 26 && !moved(way, far.way)) return;
      first = false;
      [far.x, far.z] = [x, z];
      far.way.copy(way);
      middle.set(x, 0, z);
      sides(way);
      place(second, wide, way, spot(wide, way));
      paint(wide, TOWN);
    },
    // Nothing that was kept is good any more
    afresh() {
      first = true;
      near.way.setScalar(0);
      far.way.setScalar(0);
    },
    dispose() {
      nowhere.dispose();
      ground.dispose();
    },
  };
}

// Throws a shadow and stays where it is; what is small does so only near him
export const stays = <T extends Object3D>(thing: T, small = false) => {
  thing.castShadow = true;
  thing.layers.enable(STILL);
  if (!small) thing.layers.enable(TOWN);
  return thing;
};
