import {
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HalfFloatType,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  Scene,
  Sphere,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { MileStop } from "./data/lastMile";
import {
  createBurst,
  createGuide,
  createStatues,
  createStudioLight,
} from "./mileModels";
import type { Statue } from "./mileModels";
import {
  PROLOGUE,
  TITLE,
  scenePosition,
  sceneOfStop,
  sunriseScene,
} from "./mileRoad";
import type { MileRoad } from "./mileRoad";
import {
  GAP,
  createAir,
  createLand,
  createLights,
  createRoad,
  createRoute,
  createSkyDome,
  createWater,
  smooth,
} from "./mileScenery";
import { moves } from "./still";
import { clamp, mix, TAU } from "./worldKit";
import type { Shop } from "./worldKit";

// The last mile in 3D (/last-mile/): the same film as the canvas version in
// mileRoad.ts, which stays as the fallback, and the same contract with the page.
// Scroll is the only timeline; between two scenes the camera rises a little,
// looks down the road and comes to rest beside the next person.
//
// Cost is kept flat for phones: no shadow maps or post-processing. The lake
// mirrors a second, small drawing of whatever stands over it; the pixel ratio
// steps down when frames run long; nothing is drawn off screen.

export type MileWorld = MileRoad & {
  // A finger or the mouse, in client pixels. `press` says which stop is under
  // it, if any; `turn` spins the statue being read about.
  point(x: number, y: number): void;
  press(x: number, y: number): number | null;
  turn(dx: number): void;
  release(): void;
  // Tapped: rings, sparks and circles on the water, for a rest too, and one
  // turn for those who do not drag
  touch(stop: number): void;
};

type Pose = {
  s: number; // along the road
  x: number; // beside it
  y: number;
  dir: Vector3; // where it looks
};

export async function createMileWorld(
  canvas: HTMLCanvasElement,
  stops: readonly MileStop[],
  onLost: () => void,
): Promise<MileWorld | null> {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    return null;
  }
  // Software renderers get the drawn road (same rule as the homepage).
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = `${gl.getParameter(gl.RENDERER)} ${
    debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ""
  }`;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) {
    renderer.dispose();
    return null;
  }
  let ratio = Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 1.75);
  renderer.toneMapping = NeutralToneMapping;

  let dead = false;
  const trash: { dispose(): void }[] = [];
  const shop: Shop = {
    coarse,
    breathe: () => new Promise<void>((done) => setTimeout(done)),
    keep(item) {
      trash.push(item);
      return item;
    },
  };
  const { keep, breathe } = shop;
  const release = () => {
    dead = true;
    trash.forEach((item) => item.dispose());
    renderer.dispose();
  };
  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 900);
  const { air, set: setAir } = createAir();
  const fog = new FogExp2(0x000000, 0.0105);
  scene.fog = fog;
  const route = createRoute(stops.length);
  const sunrise = sunriseScene(stops.length);

  // Whatever the lake mirrors; the sky and the water are drawn around it
  const land = new Group();
  scene.add(land);
  const mirror = keep(new WebGLRenderTarget(8, 8, { type: HalfFloatType }));
  const sky = createSkyDome(shop, air);
  const lake = createWater(shop, air, mirror.texture);
  scene.add(sky.group, lake.water);
  const road = createRoad(shop, air, route);
  land.add(road.road);
  await breathe();
  const hills = await createLand(shop, air, route);
  if (dead) return null;
  const lights = createLights(shop, air, route, hills.windows);
  land.add(hills.group, lights.points);

  const key = new DirectionalLight("#ffffff", 2);
  const fill = new HemisphereLight("#8fb4ff", "#2a1f4a", 0.7);
  const lamp = new PointLight("#ffb45c", 14, 14, 1.8);
  scene.add(key, key.target, fill, lamp);

  const studio = createStudioLight(renderer, shop);
  await breathe();
  const workshop = createStatues(shop, air, studio);
  const side = (stop: number) => (stop % 2 ? 1 : -1);
  type Stand = {
    statue: Statue;
    at: Vector3;
    near: number;
    sangAt: number;
    turn: number;
    speed: number;
  };
  const stands: Stand[] = [];
  for (const [i, stop] of stops.entries()) {
    const statue = workshop.build(stop.songs);
    const s = (i + 1) * GAP;
    const at = new Vector3(route.x(s) + side(i + 1) * 4.1, 0, -s);
    statue.group.position.copy(at);
    land.add(statue.group);
    stands.push({ statue, at, near: 0, sangAt: -99, turn: 0, speed: 0 });
    if (i % 3 === 2) await breathe();
    if (dead) return null;
  }
  const guide = createGuide(shop, workshop.halo);
  const burst = createBurst(shop);
  land.add(guide.group, burst.points);

  // --- Where the camera rests in each scene --------------------------------------
  let width = 1;
  let height = 1;
  let portrait = false;
  let poses: Pose[] = [];
  const eye = new Vector3();
  const aimed = new Vector3();
  function pose(s: number, x: number, y: number, look: Vector3): Pose {
    eye.set(route.x(s) + x, y, -s);
    return { s, x, y, dir: look.clone().sub(eye).normalize() };
  }
  function layout() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    portrait = height > width * 1.1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = portrait ? 52 : 40;
    camera.updateProjectionMatrix();
    const small = coarse ? 0.34 : 0.5;
    mirror.setSize(
      Math.max(8, Math.round(width * ratio * small)),
      Math.max(8, Math.round(height * ratio * small)),
    );
    lake.uniforms.uScreen.value.set(
      Math.round(width * ratio),
      Math.round(height * ratio),
    );
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const point = (s: number, y: number) => new Vector3(route.x(s), y, -s);
    poses = [
      pose(-36, 0, 7.2, point(6, portrait ? 2.6 : 1.4)),
      pose(-17, -1.2, 4, point(18, portrait ? 2.6 : 1.5)),
      ...stands.map(({ at, statue }, i) => {
        // On a wide screen the card is on the other side; on a phone below.
        const back = portrait ? 10.4 : 9.4;
        const s = (i + 1) * GAP - back;
        const over = side(i + 1);
        const x = over * (portrait ? 2.4 : 0.5);
        const reach = Math.hypot(back, at.x - route.x(s) - x);
        const shift = portrait
          ? 0
          : Math.min(0.42 * half * camera.aspect, 0.42) * reach;
        const drop = (portrait ? 0.36 : 0.03) * half * reach;
        return pose(
          s,
          x,
          portrait ? 2.5 : 2.15,
          new Vector3(at.x - over * shift, statue.middle - drop, at.z),
        );
      }),
      pose(
        route.end - 15,
        0,
        portrait ? 3.2 : 2.7,
        point(route.end + 60, portrait ? 14 : 16),
      ),
    ];
  }

  // --- Each frame -------------------------------------------------------------------
  let target = 0; // along the scenes, from the scroll
  let where = 0; // the camera, a little behind it
  let time = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  let held = false; // a finger is turning the statue
  const roadDir = new Vector3();
  const goal = new Vector3();
  const guideAt = new Vector3(route.x(-24), 2, 24);
  const sideways = new Vector3();
  const background = new Color();

  // On hold (still.ts) time stands: only the scroll moves things then, and what
  // would take its time is there at once
  function update(dt: number) {
    const still = !moves();
    if (still) dt = 0;
    time += dt;
    const share = (rate: number) => (still ? 1 : 1 - Math.exp(-dt * rate));
    where += (target - where) * share(3.6);
    if (Math.abs(target - where) < 1e-4) where = target;
    const at = clamp(where, 0, sunrise);
    const i = Math.min(Math.floor(at), sunrise - 1);
    const f = at - i;
    const a = poses[i];
    const b = poses[i + 1];
    const between = Math.sin(Math.PI * f);

    // The hour follows the road; the sun waits for its end
    const hour = clamp(
      0.86 * Math.pow(at / (sunrise - 1), 1.35) +
        0.14 * smooth(sunrise - 0.9, sunrise, at),
      0,
      1,
    );
    setAir(hour, time);
    fog.color.copy(air.uLow.value as Color);
    key.position.copy(air.uLight.value as Vector3).multiplyScalar(20);
    key.color.copy(air.uLand.value as Color);
    sky.stars.uShow.value = 1 - smooth(0.45, 0.88, hour);

    // Camera
    const s = mix(a.s, b.s, f);
    if (!still) {
      lean.x += (lean.tx - lean.x) * share(2.5);
      lean.y += (lean.ty - lean.y) * share(2.5);
    }
    camera.position.set(
      route.x(s) + mix(a.x, b.x, f),
      mix(a.y, b.y, f) + between * 0.55 + Math.sin(time * 0.5) * 0.05,
      -s,
    );
    roadDir
      .set(route.x(s + 16), 1.3, -(s + 16))
      .sub(camera.position)
      .normalize();
    goal.lerpVectors(a.dir, b.dir, f).lerp(roadDir, between * 0.75);
    sideways.set(-goal.z, 0, goal.x).normalize();
    camera.position.addScaledVector(
      sideways,
      lean.x * 0.75 + Math.sin(time * 0.37) * 0.09,
    );
    camera.position.y = Math.max(0.9, camera.position.y - lean.y * 0.4);
    // Look at the same spot from the new place, so leaning turns around it
    aimed
      .set(route.x(s) + mix(a.x, b.x, f), mix(a.y, b.y, f) + between * 0.55, -s)
      .addScaledVector(goal.normalize(), 9.5);
    camera.up.set(0, 1, 0);
    camera.lookAt(aimed);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    lake.water.position.set(camera.position.x, 0, camera.position.z);

    for (const wood of hills.woods)
      wood.trees.visible = wood.to > s - 12 && wood.from < s + 165;

    // Statues
    const pixels = (camera.projectionMatrix.elements[5] * height * ratio) / 2;
    sky.stars.uRatio.value = ratio;
    lights.uniforms.uPixels.value = burst.uniforms.uPixels.value = pixels;
    let nearest = -1;
    stands.forEach((stand, k) => {
      const scene = sceneOfStop(k + 1);
      const near = 1 - smooth(0.12, 0.55, Math.abs(at - scene));
      stand.near += (near - stand.near) * share(4);
      if (near > 0.5) nearest = k;
      if (!held || near < 0.5) {
        stand.turn += stand.speed * dt;
        stand.speed *= Math.exp(-dt * 1.8);
        // Then it settles facing the road again
        const front = Math.round(stand.turn / TAU) * TAU;
        if (Math.abs(stand.speed) < 1.2)
          stand.turn += (front - stand.turn) * share(1.6);
      }
      const ahead = -stand.at.z - s;
      const shown = ahead > -4 && ahead < 150;
      stand.statue.group.visible = shown;
      if (shown)
        stand.statue.tick({
          time: time + k * 1.7,
          dt,
          near: stand.near,
          sang: time - stand.sangAt,
          turn: stand.turn,
        });
    });

    // The guiding light
    const ride = s + mix(13, 11, f);
    goal.set(
      route.x(ride) + Math.sin(time * 0.8) * 0.5,
      route.y(ride) + 1 + Math.sin(time * 1.3) * 0.25,
      -ride,
    );
    if (nearest >= 0) {
      const stand = stands[nearest];
      const round = time * 0.95;
      const close = smooth(0.2, 1, stand.near);
      aimed.set(
        stand.at.x + Math.cos(round) * 2.3,
        stand.statue.middle + Math.sin(time * 0.7) * 0.75,
        stand.at.z + Math.sin(round) * 2.1,
      );
      goal.lerp(aimed, close);
    }
    // At the end it flies on into the sun
    const leave = smooth(sunrise - 0.55, sunrise, at);
    if (leave > 0) {
      aimed.set(0, 6, -(route.end + 60));
      goal.lerp(aimed, leave);
    }
    guideAt.lerp(goal, share(3.2));
    guide.tick(guideAt, camera.position, dt, 1 - leave, time);
    lamp.position.copy(guideAt);
    lamp.intensity = 16 * (1 - leave);
    road.uniforms.uHead.value = -guideAt.z;
    burst.tick(dt);
    lake.uniforms.uDrop.value.z += dt;
  }

  // The world upside down, drawn from the same place, is the reflection.
  function render() {
    sky.group.visible = lake.water.visible = false;
    land.scale.y = -1;
    land.updateMatrixWorld(true);
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(background, 0);
    renderer.clear();
    renderer.render(scene, camera);
    land.scale.y = 1;
    land.updateMatrixWorld(true);
    sky.group.visible = lake.water.visible = true;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  }

  // --- Loop: slow frames lower the resolution, step by step ----------------------
  let raf = 0;
  let running = false;
  let then = 0;
  const pace = { sum: 0, count: 0, first: 0, full: 0, settled: false };
  function judge(mean: number) {
    if (mean < 21 || (pace.settled && mean < 40)) return;
    const floor = coarse ? 0.9 : 0.75;
    if (ratio > floor) {
      if (!pace.first) {
        pace.first = mean;
        pace.full = ratio;
      }
      ratio = Math.max(floor, ratio * 0.8);
      layout();
    } else if (!pace.settled && pace.first && mean > pace.first * 0.9) {
      // Fewer pixels changed nothing: the screen itself is slow
      pace.settled = true;
      ratio = pace.full;
      layout();
    }
  }
  function loop(now: number) {
    raf = 0;
    if (!running || dead || document.hidden) return;
    raf = requestAnimationFrame(loop);
    const gap = then ? now - then : 16;
    // On hold and arrived: the picture stands. Now and then it is drawn again,
    // in case the page around it has changed
    if (!moves(now) && where === target && gap < 250) return;
    then = now;
    if (gap < 200) {
      pace.sum += gap;
      if (++pace.count === 45) {
        judge(pace.sum / 45);
        pace.sum = pace.count = 0;
      }
    }
    update(Math.min(gap, 50) / 1000);
    render();
  }
  function wake() {
    if (!running || raf || dead || document.hidden) return;
    then = 0;
    raf = requestAnimationFrame(loop);
  }

  layout();
  update(0);
  // Every shader before the first frame, so that nothing stutters on the way
  for (const stand of stands) stand.statue.group.visible = true;
  burst.points.visible = true;
  try {
    renderer.setRenderTarget(mirror);
    await renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await renderer.compileAsync(scene, camera);
  } catch {
    // They compile on first use instead.
  }
  if (dead) return null;
  burst.points.visible = false;
  update(0);
  render();

  let timer = 0;
  const resizer = new ResizeObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (dead) return;
      layout();
      update(0);
      render();
    }, 80);
  });
  resizer.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);

  const caster = new Raycaster();
  const ndc = new Vector2();
  const ball = new Sphere();
  const hit = new Vector3();
  const active = () => {
    const stop = Math.round(where) - 1;
    return Math.abs(where - Math.round(where)) < 0.4
      ? stands[stop - 1]
      : undefined;
  };
  function ring(stop: number, loud: boolean) {
    const stand = stands[stop - 1];
    if (!stand) return;
    stand.sangAt = time;
    const written = stops[stop - 1].songs > 0;
    if (written || loud) {
      lake.uniforms.uDrop.value.set(stand.at.x, stand.at.z, 0);
      // Arriving is quiet, a touch throws sparks
      if (loud) burst.fire(stand.at, written);
    }
  }

  return {
    run(on) {
      running = on;
      if (on) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    aim(progress) {
      // Mostly at rest where the page rests, but never quite still under a
      // moving finger
      target = mix(
        scenePosition(progress, stops.length),
        TITLE + progress * sunrise,
        0.14,
      );
    },
    sing(stop) {
      if (where > PROLOGUE - 0.5 && moves()) ring(stop, false);
    },
    point(x, y) {
      const rect = canvas.getBoundingClientRect();
      lean.tx = clamp(((x - rect.left) / rect.width) * 2 - 1, -1, 1);
      lean.ty = clamp(((y - rect.top) / rect.height) * 2 - 1, -1, 1);
    },
    press(x, y) {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((x - rect.left) / rect.width) * 2 - 1,
        1 - ((y - rect.top) / rect.height) * 2,
      );
      caster.setFromCamera(ndc, camera);
      let found: number | null = null;
      let best = 60;
      stands.forEach((stand, k) => {
        if (!stand.statue.group.visible) return;
        ball.center.set(stand.at.x, stand.statue.middle, stand.at.z);
        ball.radius = 1.9;
        if (!caster.ray.intersectSphere(ball, hit)) return;
        const far = hit.distanceTo(camera.position);
        if (far < best) {
          best = far;
          found = k + 1;
        }
      });
      return found;
    },
    turn(dx) {
      const stand = active();
      if (!stand) return;
      held = true;
      stand.turn += dx * 0.011;
      stand.speed = clamp(dx * 0.55, -9, 9);
    },
    release() {
      held = false;
    },
    touch(stop) {
      ring(stop, true);
      const stand = stands[stop - 1];
      if (stand) stand.speed = 9;
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      resizer.disconnect();
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      release();
    },
  };
}
