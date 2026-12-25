import {
  CatmullRomCurve3,
  Color,
  ConstantAlphaFactor,
  CustomBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  OneMinusConstantAlphaFactor,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Texture,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Object3D } from "three";
import type { WorkId } from "./data/works";
import { exhibits } from "./exhibitModels";
import type { ExhibitName } from "./exhibitModels";
import {
  createFaces,
  createFlares,
  createProps,
  createScreens,
  letters,
  letterTints,
  STAR_SPOT,
} from "./galleryModels";
import type { Face, Prop } from "./galleryModels";
import type { LionMind } from "./lionMind";
import { createSky } from "./sky";
import { moves } from "./still";
import { createStudio } from "./studioModel";
import {
  clamp,
  Clay,
  dress,
  ease,
  mix,
  plate,
  RAW,
  starShape,
  TAU,
  toy,
  wind,
} from "./worldKit";
import type { Depot, Frame, Hit, Model, Toy } from "./worldKit";
import type { Country } from "./worlds/stage";

// The 3D world behind the whole homepage (src/Universe.tsx): one WebGL canvas
// under one page that scrolls natively. One world unit is one CSS pixel at
// z = 0, so every 3D thing sits exactly on its box in the layout, marked with
// data-w3; scroll position is the only timeline, nothing hijacks the scroll.
//
// The canvas is a little taller than the screen and is carried along inside
// the page: between two drawn frames the browser scrolls it together with the
// text, so on a phone the objects stay glued to the page however fast the
// thumb is, and a late frame shows as stars standing still, not as a desk
// sliding off its spot.
//
// Cost is kept flat for phones: everything painted shares a few small shaders
// (src/worldKit.ts), there are no shadow maps or post-processing, models are
// built one at a time shortly before they are needed, only what is on screen
// is drawn, and the pixel ratio steps down when frames run long.

export type WorldOptions = {
  works: { id: WorkId; accent: string; image: string; url: string }[];
  mind: LionMind;
  country: Country; // where in the world the page is (src/worlds)
  onLost(): void;
};
export type World = { run(on: boolean): void; destroy(): void };

const FOV = 42;
const OVER = 110; // how far the canvas reaches past either end of the screen

type Spot = { x: number; y: number; w: number; h: number };
// A box of the page with something three-dimensional on it
type Stand = {
  element: HTMLElement;
  name: string;
  spot: Spot;
  // Inside a pinned (sticky) stage: where its track starts, how long it is
  pin: { start: number; travel: number } | null;
  holder: Group;
  model: Model | null;
  asked: boolean;
  met: boolean; // has been on screen
  here: boolean; // is on screen
  away: number; // 1: gone, its flat version is wanted (data-flat)
  turn: number; // by hand, radians
  speed: number;
  nod: number;
  since: number; // seconds since it was last touched
};

const breathe = () => new Promise<void>((done) => setTimeout(done));

export async function createWorld(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  { works, mind, country, onLost }: WorldOptions,
): Promise<World | null> {
  const { look } = country;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  // scripts/worlds/shoot.mjs takes its pictures without a graphics card
  const patient = import.meta.env.DEV && "__anyRenderer" in window;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: !patient,
    });
  } catch {
    return null;
  }
  // Software renderers get the flat page (same rule as the islands).
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = `${gl.getParameter(gl.RENDERER)} ${
    debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ""
  }`;
  if (
    !patient &&
    /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)
  ) {
    renderer.dispose();
    return null;
  }

  // Asking how a shader turned out makes the page wait for the answer
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  let ratio = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  renderer.setClearColor(look.fog);

  dress(look);
  let dead = false;
  // Everything created here is released together in destroy().
  const trash: { dispose(): void }[] = [];
  const shop: Depot = {
    coarse,
    breathe,
    keep(item) {
      trash.push(item);
      return item;
    },
    async wait(arrival) {
      building = false;
      try {
        return await arrival;
      } finally {
        while (building) await breathe();
        building = true;
      }
    },
    // In strips: everything would wait for a large picture in one piece
    async upload(texture) {
      const { image, source } = texture;
      const { width, height } = image as { width: number; height: number };
      const rows = 256;
      const large = height > rows && "ImageBitmap" in window;
      if (!large || !(image instanceof ImageBitmap)) {
        renderer.initTexture(texture);
        return;
      }
      source.dataReady = false; // room for it first, …
      renderer.initTexture(texture);
      for (let y = 0; y < height; y += rows) {
        await breathe();
        const tall = Math.min(rows, height - y);
        const strip = await createImageBitmap(image, 0, y, width, tall, RAW);
        if (dead) return;
        const part = new Texture(strip);
        texture.generateMipmaps = y + rows >= height; // … small sizes last
        renderer.copyTextureToTexture(part, texture, null, new Vector2(0, y));
        strip.close();
      }
      source.dataReady = true;
    },
  };
  const { keep } = shop;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 10, 9000);
  const sky = createSky(shop, country.sky);
  scene.add(sky.group);
  const flare = createFlares(shop);
  const skin = keep(toy());
  const plain = (color: string, opacity: number) =>
    keep(
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
  await breathe();

  // --- The gallery: product screens with their props ---------------------------
  const faces = createFaces(shop, renderer, works, () => !dead);
  const buildScreen = createScreens(shop, skin);
  const shows: { face: Face; group: Group; around: Prop[]; skin: Toy }[] = [];
  for (const face of faces) {
    await breathe();
    const group = new Group();
    // Its own skin, so it can come out of the dark by itself
    const own = keep(toy());
    const back = flare(face.accent, 0.5);
    back.position.z = -0.25;
    back.scale.set(2.3, 1.7, 1);
    const around = createProps(shop, face.id, own);
    group.add(back, buildScreen(face, own), ...around.map((prop) => prop.node));
    group.visible = false;
    scene.add(group);
    shows.push({ face, group, around, skin: own });
  }

  // Outlines of the brand star, flown through between works, or something of
  // that shape from the country
  const outline = starShape(0.18)
    .getPoints(coarse ? 14 : 22)
    .slice(0, -1)
    .map((point) => new Vector3(point.x, point.y, 0));
  const gateGeometry = keep(
    new TubeGeometry(
      new CatmullRomCurve3(outline, true, "catmullrom", 0.1),
      coarse ? 100 : 180,
      0.012,
      6,
      true,
    ),
  );
  const gateSkin = keep(toy());
  // As it comes past it dissolves: close by it would cover the work before it
  gateSkin.transparent = true;
  gateSkin.blending = CustomBlending;
  gateSkin.blendSrc = ConstantAlphaFactor;
  gateSkin.blendDst = OneMinusConstantAlphaFactor;
  const gateModel = new Clay();
  country.gate?.(gateModel);
  const ownGate = country.gate && keep(gateModel.build());
  const gates = Array.from({ length: works.length + 1 }, (_, i) => {
    const material = plain(
      i === 0 ? "#ffb020" : faces[Math.min(i, faces.length - 1)].accent,
      0.9,
    );
    const gate = ownGate
      ? new Mesh(ownGate, gateSkin)
      : new Mesh(gateGeometry, material);
    gate.visible = false;
    scene.add(gate);
    return { gate, material };
  });

  // Finale: every screen in one ring
  const ring = new Group();
  const ringScreens = faces.map((face, i) => {
    const pivot = new Group();
    pivot.rotation.y = (i / faces.length) * TAU;
    const screen = buildScreen(face);
    pivot.add(screen);
    ring.add(pivot);
    return screen;
  });
  const starGeometry = keep(
    new Clay()
      .add(plate(starShape(), 0.22, 0.08, 8), {
        tint: "#ffb020",
        gloss: 1,
        glow: 0.5,
      })
      .build(),
  );
  const ringCore = new Mesh(starGeometry, skin);
  const ringFlare = flare("#2e8bff", 0.6);
  ring.add(ringCore);
  ring.visible = ringFlare.visible = false;
  scene.add(ring, ringFlare);
  await breathe();

  // --- The hero: LAI as a monument, products in orbit around the desk ----------
  const mark = new Group();
  const markSkin = keep(toy());
  const letter = (names: (keyof typeof letters)[]) => {
    const clay = new Clay();
    for (const name of names)
      clay.add(plate(letters[name](), 0.3, 0.018, 6), {
        tint: letterTints[name],
        gloss: 0.9,
      });
    const mesh = new Mesh(keep(clay.build()), markSkin);
    mark.add(mesh);
    return mesh;
  };
  const letterL = letter(["l"]);
  const letterA = letter(["aLeft", "aRight"]);
  const letterI = letter(["i"]);
  const core = new Group();
  const coreStar = new Mesh(starGeometry, skin);
  const coreFlare = flare("#ffb020", 0.75);
  coreFlare.scale.setScalar(6);
  core.add(coreStar, coreFlare);
  const orbit = new Group();
  const trackLine = plain("#7db8ff", 0.34);
  orbit.add(
    new Mesh(
      keep(new TorusGeometry(1, 0.0022, 4, coarse ? 90 : 150)),
      trackLine,
    ),
    new Mesh(
      keep(new TorusGeometry(1.14, 0.0014, 4, coarse ? 90 : 150)),
      trackLine,
    ),
  );
  const moons = faces.map((face) => {
    const moon = buildScreen(face);
    scene.add(moon);
    return moon;
  });
  scene.add(mark, core, orbit);

  // --- Stands: every box marked data-w3, and the gallery's own -----------------
  const newStand = (element: HTMLElement, name: string): Stand => {
    const holder = new Group();
    holder.visible = false;
    scene.add(holder);
    return {
      element,
      name,
      spot: { x: 0, y: 0, w: 1, h: 1 },
      pin: null,
      holder,
      model: null,
      asked: false,
      met: false,
      here: false,
      away: 0,
      turn: 0,
      speed: 0,
      nod: 0,
      since: 99,
    };
  };
  // The visitor asked for its flat version instead
  const isFlat = (element: HTMLElement) => element.dataset.flat !== undefined;
  const stands = [...root.querySelectorAll<HTMLElement>("[data-w3]")].map(
    (element) => newStand(element, element.dataset.w3 ?? ""),
  );
  const named = (name: string) => stands.find((stand) => stand.name === name);
  const desk = named("studio");
  const wheel = named("ring");
  const screens = stands.filter((stand) => stand.name === "screen");
  const others = stands.filter(
    (stand) => stand.name in exhibits || stand === desk,
  );
  const hero = desk?.element.closest<HTMLElement>("section") ?? null;

  // What was just built meets the graphics chip piece by piece, one in each
  // frame, before anybody sees it: all at once would hold up the scrolling
  const fresh: Mesh[] = [];
  function introduce(piece: Mesh) {
    const { visible, frustumCulled, geometry } = piece;
    const { start, count } = geometry.drawRange;
    piece.visible = true;
    piece.frustumCulled = false;
    geometry.setDrawRange(start, 3);
    renderer.render(piece, camera); // the frame itself is drawn over it
    geometry.setDrawRange(start, count);
    piece.visible = visible;
    piece.frustumCulled = frustumCulled;
  }

  // A model is built when its box comes near, one at a time. Its flat version
  // steps aside after the next frame, not before the 3D can be seen.
  const built: HTMLElement[] = [];
  let building = false;
  async function build(stand: Stand) {
    if (stand.asked || building || dead) return;
    stand.asked = building = true;
    try {
      await breathe(); // not inside a frame
      const model =
        stand === desk
          ? await createStudio(shop, mind, country)
          : await exhibits[stand.name as ExhibitName](shop, stand.element);
      if (dead) return;
      stand.holder.add(model.group);
      await renderer.compileAsync(stand.holder, camera, scene);
      model.group.traverse((node) => {
        if ((node as Mesh).geometry) fresh.push(node as Mesh);
      });
      while (fresh.length && raf && !dead) await breathe();
      if (dead) return;
      stand.model = model;
      built.push(stand.element);
    } catch {
      // Its flat version stays on the page.
    } finally {
      building = false;
    }
  }

  // --- Layout --------------------------------------------------------------------
  let width = 1;
  let height = 1; // of the canvas: the screen and a margin
  let view = 1; // of the screen
  let depth = 1000; // camera distance: one unit = one CSS pixel at z = 0
  let rootTop = 0;
  let rootHeight = 1;
  let heroHeight = 1;
  let words = 0; // from the middle of the desk to the words beside it, or 0
  let skies: { from: number; to: number; a: Color; b: Color }[] = [];
  let guests: { from: number; to: number }[] = []; // they draw 3D themselves
  // Layout boxes, not getBoundingClientRect: entrance and scroll animations
  // move things with transforms, and those must not leak into the anchors.
  function offset(element: HTMLElement, until: HTMLElement) {
    let x = 0;
    let y = 0;
    for (
      let node: HTMLElement | null = element;
      node && node !== until;
      node = node.offsetParent as HTMLElement | null
    ) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return [x, y];
  }
  function locate(stand: Stand) {
    const { element } = stand;
    const w = element.offsetWidth;
    const h = element.offsetHeight;
    const stage = element.closest<HTMLElement>("[data-w3-pin]");
    const track = stage?.parentElement;
    let x: number;
    let y: number;
    if (stage && track) {
      const start = offset(track, root)[1];
      stand.pin = { start, travel: track.offsetHeight - stage.offsetHeight };
      const inside = offset(element, stage);
      x = offset(track, root)[0] + inside[0];
      y = start + inside[1];
    } else {
      stand.pin = null;
      [x, y] = offset(element, root);
    }
    stand.spot = { x: x + w / 2, y: y + h / 2, w, h };
  }
  function measure() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    if (w !== width || h !== height) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      depth = h / 2 / Math.tan((FOV * Math.PI) / 360);
      camera.aspect = w / h;
      camera.position.z = depth;
      camera.updateProjectionMatrix();
    }
    view = window.innerHeight;
    rootTop = root.getBoundingClientRect().top + window.scrollY;
    rootHeight = root.offsetHeight;
    heroHeight = hero?.offsetHeight ?? view;
    stands.forEach(locate);
    const copy = hero?.querySelector<HTMLElement>(".lp-hero-copy");
    words = 0;
    if (desk && copy && width > 760) {
      // They end to its left, or in Arabic begin to its right
      const from = offset(copy, root)[0] - desk.spot.x;
      words = from > 0 ? from : from + copy.offsetWidth;
    }
    skies = [...root.querySelectorAll<HTMLElement>("[data-sky]")].map(
      (element) => {
        const from = offset(element, root)[1];
        const [a, b] = (element.dataset.sky ?? "")
          .split(" ")
          .map((hex) => new Color(hex).convertLinearToSRGB());
        return { from, to: from + element.offsetHeight, a, b: b ?? a };
      },
    );
    guests = [...root.querySelectorAll<HTMLElement>("[data-own-gl]")].map(
      (element) => {
        const from = offset(element, root)[1];
        return { from, to: from + element.offsetHeight };
      },
    );
  }
  // The boxes themselves too: one that appears in room its section already had
  // (the ring) changes no other size
  const observer = new ResizeObserver(measure);
  for (const element of [root, canvas, ...stands.map((item) => item.element)])
    observer.observe(element);

  // --- Hands ----------------------------------------------------------------------
  // The mouse (or, where the browser gives it without a prompt, the phone's own
  // tilt) leans the scene a little; a drag turns what is under it, sideways
  // only on touch so that a vertical swipe always scrolls the page; a tap goes
  // to whatever a ray from that point hits first.
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const mouse = { x: 0, y: 0, over: null as Stand | null };
  const hand = {
    id: -1,
    stand: null as Stand | null,
    x: 0,
    y: 0,
    fromX: 0,
    fromY: 0,
    at: 0,
    moved: false,
  };
  let dragged = -Infinity; // when the last drag ended: its click is not a click
  const caster = new Raycaster();
  const ndc = new Vector2();
  let canvasTop = 0; // where the drawn canvas is, in pixels of the root
  function rayAt(x: number, y: number) {
    const box = canvas.getBoundingClientRect();
    ndc.set(((x - box.left) / width) * 2 - 1, 1 - ((y - box.top) / height) * 2);
    caster.setFromCamera(ndc, camera);
    return caster.ray;
  }
  const standOf = (target: EventTarget | null) => {
    const element = (target as Element | null)?.closest?.<HTMLElement>(
      "[data-w3]",
    );
    if (!element || isFlat(element)) return null;
    // Links and buttons that merely live in the box are their own
    const control = (target as Element).closest("a, button");
    if (
      control &&
      control !== element &&
      element.contains(control) &&
      !control.matches(".w3-touch")
    )
      return null;
    return stands.find((stand) => stand.element === element) ?? null;
  };
  const say = (stand: Stand, hit: Hit | null) =>
    stand.element.dispatchEvent(new CustomEvent("w3tap", { detail: hit }));

  const onDown = (event: PointerEvent) => {
    if (event.button || hand.stand) return;
    const stand = standOf(event.target);
    if (!stand || (!stand.model && stand !== wheel && stand.name !== "screen"))
      return;
    Object.assign(hand, {
      id: event.pointerId,
      stand,
      x: event.clientX,
      y: event.clientY,
      fromX: event.clientX,
      fromY: event.clientY,
      at: event.timeStamp,
      moved: false,
    });
    stand.speed = 0;
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "mouse") {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      lean.tx = (event.clientX / window.innerWidth) * 2 - 1;
      lean.ty = (event.clientY / window.innerHeight) * 2 - 1;
    }
    const { stand } = hand;
    if (!stand || event.pointerId !== hand.id) {
      if (event.pointerType === "mouse") hover(event.target);
      return;
    }
    const dx = event.clientX - hand.x;
    const dy = event.clientY - hand.y;
    if (!hand.moved) {
      const far = Math.hypot(
        event.clientX - hand.fromX,
        event.clientY - hand.fromY,
      );
      if (far < 7) return;
      hand.moved = true;
      try {
        stand.element.setPointerCapture(event.pointerId);
      } catch {
        // The pointer is already gone.
      }
    }
    hand.x = event.clientX;
    hand.y = event.clientY;
    const grip = 3.4 / Math.max(260, Math.min(stand.spot.w, 760));
    const reach = stand.model?.reach ?? (stand.name === "screen" ? 0.9 : 99);
    // Past its reach it gets heavier and heavier
    const slack = clamp(1.35 - Math.abs(stand.turn) / reach, 0.05, 1);
    const push = dx * grip * (stand.turn * dx > 0 ? slack : 1);
    stand.turn += push;
    stand.speed = mix(stand.speed, push * 60, 0.5);
    if (event.pointerType === "mouse")
      stand.nod = clamp(stand.nod + dy * grip * 0.5, -0.4, 0.4);
    stand.since = 0;
  };
  const release = (event: PointerEvent) => {
    const { stand } = hand;
    if (!stand || event.pointerId !== hand.id) return;
    hand.stand = null;
    if (hand.moved) {
      dragged = event.timeStamp;
      return;
    }
    stand.speed = 0;
    if (event.type !== "pointerup" || event.timeStamp - hand.at > 700) return;
    const ray = rayAt(event.clientX, event.clientY);
    if (stand === wheel) {
      const index = ringUnder();
      if (index >= 0)
        window.open(works[index].url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!stand.model) return;
    const hit = stand.model.find
      ? stand.model.find(ray)
      : { part: stand.name, key: 0 };
    if (!hit) return;
    stand.model.tap?.(hit);
    say(stand, hit);
  };
  // A drag that started on a link must not open it.
  const onClick = (event: MouseEvent) => {
    if (event.timeStamp - dragged < 350) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.detail !== 0) return;
    const touch = (event.target as Element | null)?.closest?.(".w3-touch");
    const stand = touch && standOf(touch);
    if (!stand?.model) return;
    const hit = stand.model.next?.() ?? null;
    stand.model.tap?.(hit);
    say(stand, hit);
  };
  // A push from the buttons beside it, for those who do not drag
  const onTurn = (event: Event) => {
    const box = (event.target as Element | null)?.closest?.("[data-w3]");
    const stand = stands.find((item) => item.element === box);
    if (!stand) return;
    stand.speed = (event as CustomEvent<number>).detail * 3.4;
    stand.since = 0;
  };
  // "Again, please": from the page's own buttons
  const onPlay = (event: Event) => {
    const stand = stands.find((item) => item.element === event.target);
    stand?.model?.enter?.();
  };
  function hover(target: EventTarget | null) {
    const stand = standOf(target);
    mouse.over = stand;
    if (!stand) return;
    let hot = false;
    if (stand === wheel) {
      rayAt(mouse.x, mouse.y);
      hot = ringUnder() >= 0;
    } else if (stand.model?.find)
      hot = !!stand.model.find(rayAt(mouse.x, mouse.y));
    else if (stand.model) hot = true;
    const { dataset } = stand.element;
    const badge = hot ? dataset.hot : dataset.turn;
    if (badge && dataset.cursor !== badge) dataset.cursor = badge;
    stand.element.classList.toggle("is-hot", hot);
  }
  const probe = new Vector3();
  // Which screen of the ring the caster's ray goes through, nearest first
  function ringUnder() {
    let best = -1;
    let near = Infinity;
    ringScreens.forEach((screen, i) => {
      screen.getWorldPosition(probe);
      const size = screen.scale.x;
      const far = probe.distanceTo(caster.ray.origin);
      if (caster.ray.distanceToPoint(probe) < size * 0.4 && far < near) {
        near = far;
        best = i;
      }
    });
    return best;
  }
  let level: number | null = null;
  const onTilt = (event: DeviceOrientationEvent) => {
    if (event.gamma === null || event.beta === null) return;
    level = level === null ? event.beta : mix(level, event.beta, 0.02);
    lean.tx = clamp(event.gamma / 26, -1, 1);
    lean.ty = clamp((event.beta - level) / 22, -1, 1);
  };
  root.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  root.addEventListener("click", onClick, true);
  root.addEventListener("w3play", onPlay, true);
  root.addEventListener("w3turn", onTurn, true);
  if (coarse) window.addEventListener("deviceorientation", onTilt);

  // --- Drawing ----------------------------------------------------------------------
  let time = 0;
  let speed = 0;
  let lastScroll = window.scrollY;

  // Puts a node so that it appears at (x, y) in canvas pixels whatever its
  // depth; returns the factor its size must grow by to look unchanged.
  function place(node: Object3D, x: number, y: number, z: number) {
    const k = (depth - z) / depth;
    node.position.set((x - width / 2) * k, (height / 2 - y) * k, z);
    return k;
  }
  const bob = (phase: number, rate = 0.9) => Math.sin(time * rate + phase);
  // Turned by hand: it keeps some of the swing, then comes back to face out
  function coast(stand: Stand, dt: number, reach: number) {
    stand.since += dt;
    const held = hand.stand === stand && hand.moved;
    const slid = stand.model?.glide?.(stand.turn, stand.speed, dt, held);
    if (typeof slid === "number") {
      stand.turn = slid;
      if (!held) stand.speed = 0;
      return;
    }
    if (held) return;
    stand.turn += stand.speed * dt;
    stand.speed *= Math.exp(-dt * 2.4);
    const over = Math.abs(stand.turn) - reach;
    if (over > 0) stand.speed -= Math.sign(stand.turn) * over * 60 * dt;
    const home = reach < 9 ? 0 : Math.round(stand.turn / TAU) * TAU;
    if (stand.since > 2.6)
      stand.turn += (home - stand.turn) * Math.min(1, dt * 1.6);
    stand.nod *= Math.exp(-dt * (stand.since > 2.6 ? 1.6 : 0.2));
  }
  const onScreen = (point: Vector3) => {
    const deep = depth - point.z;
    probe.copy(point).project(camera);
    return {
      x: ((probe.x + 1) / 2) * width,
      y: ((1 - probe.y) / 2) * height + canvasTop + rootTop - lastScroll,
      scale: depth / Math.max(1, deep),
    };
  };
  const frame: Frame = {
    time: 0,
    dt: 0,
    p: 0,
    camera,
    lean,
    pointer: null,
    pixels: 1,
    narrow: false,
    screen: onScreen,
  };

  // `dt` is 0 while motion is on hold (still.ts): only the scroll moves things
  // then, and what would take its time is there at once.
  function draw(dt: number) {
    time += dt;
    const scroll = window.scrollY;
    const velocity = Math.abs(scroll - lastScroll) / Math.max(dt, 0.008);
    lastScroll = scroll;
    if (dt) speed += (clamp(velocity, 0, 5200) - speed) * Math.min(1, dt * 6);
    else speed = 0;
    lean.x += (lean.tx - lean.x) * Math.min(1, dt * 4);
    lean.y += (lean.ty - lean.y) * Math.min(1, dt * 4);

    const inside = scroll - rootTop; // pixels of the root above the screen
    canvasTop = Math.round(
      clamp(inside - OVER, 0, Math.max(0, rootHeight - height)),
    );
    canvas.style.transform = `translate3d(0, ${canvasTop}px, 0)`;
    camera.position.x = lean.x * 22;
    camera.position.y = -lean.y * 15;
    camera.lookAt(0, 0, -depth);
    camera.updateMatrixWorld();
    frame.time = time;
    frame.narrow = width < 761;
    frame.dt = dt;
    frame.pixels = (camera.projectionMatrix.elements[5] * height * ratio) / 2;

    const q = clamp(inside / Math.max(1, heroHeight)); // hero → gallery
    const middle = inside + view / 2;
    const here = skies.find(({ from, to }) => middle >= from && middle < to);
    if (here) {
      const k = dt ? Math.min(1, dt * 1.6) : 1;
      sky.tints[0].lerp(here.a, k);
      sky.tints[1].lerp(here.b, k);
    }
    sky.tick({
      time,
      shine: 1 - ease(q),
      travel: inside * 1.05 + time * 26,
      stretch: Math.min(
        1500,
        speed * 0.32 + ease(clamp(q * 2)) * (1 - ease(clamp(q * 2 - 1))) * 260,
      ),
      ratio,
      width,
      height,
      offset: -canvasTop * 0.6,
      depth,
    });
    wind(time, ratio);

    drawHero(q);
    drawGallery(inside, dt);
    drawStands(inside, dt);
    const piece = fresh.shift();
    if (piece) introduce(piece);
    renderer.render(scene, camera);
    while (built.length) built.pop()?.classList.add("is-3d");
  }

  // The letters part and the star flies out over the reader's head.
  function drawHero(q: number) {
    const on = q < 0.999 && !!desk;
    mark.visible = core.visible = orbit.visible = on;
    for (const moon of moons) moon.visible = on;
    if (!on || !desk) return;
    const { spot } = desk;
    const go = ease(clamp(q * 1.25));
    const narrow = width < 761;
    const mx = spot.x;
    const my = spot.y - canvasTop - spot.h * (narrow ? 0.28 : 0.3);
    const z = mix(-760, depth * 0.72, go);
    const rise = ease(clamp(q * 2.4));
    const out = ease(clamp(q * 2.6 - 0.95));
    const k = place(
      mark,
      mix(mx, width * 0.6, go),
      mix(mix(my, height * 0.34, rise), -height * 0.55, out),
      z,
    );
    const size = spot.w * (narrow ? 0.46 : 0.42);
    mark.scale.setScalar(size * mix(k, 1.5, go));
    mark.rotation.set(lean.y * 0.12, bob(0, 0.35) * 0.3 + lean.x * 0.2, 0);
    markSkin.uniforms.uDim.value = (country.haze ?? 0.42) * (1 - go);
    const part = go * 1.7;
    letterL.position.set(-part, bob(1) * 0.02, 0);
    letterA.position.set(0, bob(2) * 0.02 + part * 0.9, 0);
    letterI.position.set(part, bob(3) * 0.02, 0);
    core.position.copy(mark.position);
    core.rotation.copy(mark.rotation);
    core.scale.setScalar(mark.scale.x * 0.18);
    core.translateZ(0.3 * mark.scale.x);
    core.translateX(STAR_SPOT[0] * mark.scale.x);
    core.translateY((STAR_SPOT[1] + bob(2) * 0.02 + part * 0.1) * mark.scale.x);
    coreStar.rotation.y = time * 0.9;
    coreFlare.material.uniforms.uPower.value = 0.6 + bob(0, 2.2) * 0.12;

    const rx = spot.w * (narrow ? 0.52 : 0.6);
    place(orbit, spot.x, spot.y - canvasTop, 0);
    const spread = 1 + go * 2.4;
    const pitch = 1.24 + lean.y * 0.08;
    const roll = -0.16 + lean.x * 0.05;
    const turn = desk.turn * 0.8;
    orbit.scale.setScalar(rx * spread);
    orbit.rotation.set(-pitch, 0, roll, "ZXY");
    trackLine.opacity = 0.34 * (1 - go);
    moons.forEach((moon, i) => {
      const a = (i / moons.length) * TAU + time * 0.13 + go * 1.6 - turn;
      const ux = Math.cos(a) * rx * spread;
      const uy = Math.sin(a) * rx * spread;
      const py = uy * Math.cos(pitch);
      const pz = -uy * Math.sin(pitch);
      const dx = ux * Math.cos(roll) - py * Math.sin(roll);
      moon.position.set(
        orbit.position.x + dx,
        orbit.position.y + ux * Math.sin(roll) + py * Math.cos(roll),
        pz - go * 900,
      );
      moon.rotation.set(
        0.08 + bob(i) * 0.08,
        Math.cos(a) * 0.55 + lean.x * 0.2,
        bob(i + 2) * 0.04,
      );
      const size = spot.w * (narrow ? 0.17 : 0.15);
      // It never passes behind the words: on their side it is away for a while
      const room = Math.abs(words) - Math.sign(words) * dx - size * 0.56;
      const shown = words ? ease(clamp(room / (spot.w * 0.1))) : 1;
      moon.visible = shown > 0.01;
      moon.scale.setScalar(size * shown * (1.001 - ease(clamp(q * 4 - 2.6))));
    });
  }

  // Each screen comes out of the dark, settles on its box in the layout, then
  // tips over the camera's shoulder.
  function drawGallery(inside: number, dt: number) {
    shows.forEach(({ face, group, around, skin: own }, index) => {
      const stand = screens[index];
      if (!stand) return;
      const { spot } = stand;
      const y = spot.y - canvasTop;
      const p = (spot.y - inside - view / 2) / view;
      const near = Math.abs(p) < 1.15;
      group.visible = near;
      if (Math.abs(p) < 2.6) void face.load();
      if (!near) return;
      coast(stand, dt, 0.9);
      const side =
        spot.x > width * 0.55
          ? -1
          : spot.x < width * 0.45
            ? 1
            : index % 2
              ? 1
              : -1;
      const come = ease(clamp(p * 1.15 - 0.06));
      const leave = ease(clamp(-p * 1.1 - 0.1));
      const z = -come * depth * 2.1 + leave * depth * 0.32;
      const k = place(group, spot.x, y + bob(index) * 6, z);
      group.scale.setScalar(spot.w * mix(1, k, 0.25) * (z > 0 ? k : 1));
      const base = width < 761 ? 0.16 : 0.3;
      group.rotation.set(
        come * 0.5 -
          leave * 0.75 +
          bob(index + 1, 0.7) * 0.025 +
          lean.y * 0.12 +
          stand.nod,
        side * (base + come * 0.9 - leave * 0.4) +
          bob(index + 2, 0.6) * 0.04 +
          lean.x * 0.18 +
          stand.turn,
        side * come * -0.16,
      );
      face.material.uniforms.uDim.value = come * 0.82;
      own.uniforms.uDim.value = come * 0.82;
      face.material.uniforms.uSheen.value =
        ((time * 0.22 + index * 0.31) % 1) * 5.2 - 0.6;
      around.forEach(({ node, home, spin, phase }) => {
        const burst = 1 + come * 1.4 + leave * 0.6;
        node.position.set(
          home.x * burst * 0.88,
          home.y * burst + bob(phase, 1.1) * 0.016,
          home.z * (1 + come * 2),
        );
        node.rotation.set(
          Math.sin(time * 0.6 + phase) * spin.x * 1.6,
          spin.y > 1
            ? time * spin.y * 0.7 + phase
            : Math.sin(time * 0.5 + phase) * spin.y * 1.5,
          spin.z > 0.5
            ? time * spin.z
            : Math.sin(time * 0.4 + phase) * spin.z * 2,
        );
      });
    });

    // Gates sit halfway between two works and pass the camera right there.
    gates.forEach(({ gate, material }, i) => {
      const before = i ? screens[i - 1]?.spot : null;
      const after = (screens[i] ?? wheel)?.spot;
      gate.visible = false;
      if (!after) return;
      const y = before ? (before.y + after.y) / 2 : after.y - view * 0.5;
      const p = (y - inside - view / 2) / view;
      gate.visible = p > -0.02 && p < 0.52;
      if (!gate.visible) return;
      gate.position.set(0, 0, mix(depth * 1.02, -depth * 2.8, clamp(p / 0.52)));
      if (ownGate) {
        // Upright, a little to one side, and out of the haze
        gate.scale.setScalar(Math.max(width * 0.5, height * 0.62));
        gate.rotation.set(0, p * (i % 2 ? 0.9 : -0.9), 0);
        gateSkin.uniforms.uDim.value = 1 - ease(clamp((0.52 - p) * 3.4));
        gateSkin.blendAlpha = ease(clamp((p - 0.06) * 6));
        gate.visible = p > 0.06;
        return;
      }
      gate.scale.setScalar(Math.max(width, height) * 0.62);
      gate.rotation.z = p * 1.2 + i * 0.4;
      material.opacity = 0.6 * ease(clamp((0.52 - p) * 5)) * clamp(p * 5 + 0.1);
    });

    // Finale: the ring turns by itself, by scroll and by hand.
    const spot = wheel?.spot;
    const rp = spot ? (spot.y - inside - view / 2) / view : 9;
    ring.visible = ringFlare.visible = Math.abs(rp) < 1.1;
    if (!spot || !wheel || !ring.visible) {
      if (inside < heroHeight)
        for (const { face, group } of shows)
          if (!group.visible) face.material.uniforms.uDim.value = 0;
      return;
    }
    for (const face of faces) void face.load();
    const radius = Math.min(
      spot.w * (width < 761 ? 0.47 : 0.42),
      spot.h * 0.85,
      460,
    );
    const open = ease(clamp(1.15 - Math.abs(rp) * 1.2));
    if (!(hand.stand === wheel && hand.moved)) {
      wheel.turn += (0.22 + wheel.speed) * dt;
      wheel.speed *= Math.exp(-dt * 1.8);
    }
    const y = spot.y - canvasTop;
    const z = -radius - (1 - open) * depth * 0.8;
    place(ring, spot.x, y, z);
    ring.rotation.set(
      0.16 + lean.y * 0.1 - rp * 0.4 + wheel.nod,
      wheel.turn - rp * 2.2 + lean.x * 0.2,
      0,
    );
    wheel.nod *= Math.exp(-dt * 0.8);
    ringScreens.forEach((screen, i) => {
      screen.position.set(0, bob(i, 1) * 8, radius * mix(0.3, 1, open));
      screen.scale.setScalar(radius * 1.02);
      if (!shows[i].group.visible) faces[i].material.uniforms.uDim.value = 0;
    });
    ringCore.scale.setScalar(radius * 0.2);
    ringCore.rotation.y = -time * 1.2;
    place(ringFlare, spot.x, y, z - radius);
    ringFlare.scale.setScalar(radius * 5);
  }

  // Everything else on the page
  function drawStands(inside: number, dt: number) {
    for (const stand of others) {
      const { spot, pin, holder, model } = stand;
      const y = pin
        ? spot.y + clamp(inside - pin.start, 0, Math.max(0, pin.travel))
        : spot.y;
      const p = (y - inside - view / 2) / view;
      const tall = spot.h / view / 2;
      const flat = isFlat(stand.element);
      if (!model) {
        if (Math.abs(p) < 2 + tall && spot.w > 1 && !flat) void build(stand);
        continue;
      }
      if (flat && !stand.away) {
        if (hand.stand === stand) hand.stand = null;
        delete stand.element.dataset.cursor;
        stand.element.classList.remove("is-hot");
      }
      const step = dt || 1;
      stand.away = clamp(stand.away + (flat ? step : -step) / 0.32);
      const gone = flat && stand.away === 1;
      if (gone) stand.met = false; // it makes its entrance again
      const near = Math.abs(p) < 0.62 + tall;
      if (!near || gone) {
        if (holder.visible) holder.visible = stand.here = false;
        continue;
      }
      // It makes its entrance once a third of it can be seen
      const seen =
        Math.min(y + spot.h / 2, inside + view) -
        Math.max(y - spot.h / 2, inside);
      let entering = false;
      if (!stand.here && seen > Math.min(spot.h, view) * 0.3) {
        stand.here = entering = true;
        if (!stand.met || model.again) model.enter?.();
        if (!stand.met) stand.away = 0;
        stand.met = true;
      }
      holder.visible = stand.met;
      if (!stand.met) continue;
      coast(stand, dt, model.reach ?? 99);
      const zoom = width < 761 ? (model.zoom ?? 1) : 1;
      const size =
        zoom *
        Math.min(
          spot.w / model.span,
          model.tall ? spot.h / model.tall : Infinity,
        );
      place(holder, spot.x, y - canvasTop, 0);
      holder.scale.setScalar(size * (1 - ease(stand.away)) + 1e-4);
      // It turns past the reader; what may turn little by hand does so here too
      const drift = clamp(p, -0.7, 0.7);
      const swing = Math.min(1, model.reach ?? 1);
      holder.rotation.x =
        (model.pitch ?? 0) + drift * 0.3 + lean.y * 0.07 + stand.nod;
      model.group.rotation.y =
        (model.yaw ?? 0) + stand.turn - (drift * 0.55 - lean.x * 0.12) * swing;
      holder.updateMatrixWorld(true);
      frame.p = p;
      const held = hand.stand === stand;
      frame.pointer =
        mouse.over === stand
          ? rayAt(mouse.x, mouse.y)
          : held
            ? rayAt(hand.x, hand.y)
            : null;
      model.tick(frame);
      // On hold it does not make an entrance, it has made one
      if (entering && !dt) {
        for (let i = 0; i < 160; i++) {
          time += 0.05;
          model.tick(Object.assign(frame, { time, dt: 0.05 }));
        }
        frame.dt = 0;
      }
    }
  }

  // --- Loop: slow frames lower the resolution, a phone at rest draws at half
  // rate, and nothing at all is drawn off screen or in a hidden tab. ---------
  let raf = 0;
  let running = false;
  let last = 0;
  let rest = 0;
  let skipped = false;
  const pace = { sum: 0, count: 0, full: 0, first: 0, settled: false };
  function sharpen(to: number) {
    ratio = to;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
  }
  // Every 45 frames: too slow means fewer pixels, step by step. If even the
  // fewest change nothing, the screen itself is slow (a phone saving power
  // shows 30 a second): the sharp picture comes back and stays.
  function judge(mean: number) {
    if (mean < 21 || (pace.settled && mean < 40)) return;
    if (ratio > 1) {
      if (!pace.first) {
        pace.first = mean;
        pace.full = ratio;
      }
      sharpen(Math.max(1, ratio * 0.78));
    } else if (pace.first && !pace.settled && mean > pace.first * 0.9) {
      pace.settled = true;
      sharpen(pace.full);
    }
  }
  function loop(now: number) {
    raf = 0;
    if (!running || document.hidden || dead) return;
    raf = requestAnimationFrame(loop);
    // Behind something that has the whole screen (fullStage.ts)
    if (document.documentElement.classList.contains("has-full-stage")) {
      last = 0;
      return;
    }
    const gap = last ? now - last : 16;
    if (window.scrollY === lastScroll && !hand.stand) rest += gap;
    else rest = 0;
    // On hold, with nobody scrolling or turning anything, the picture stands;
    // now and then it is drawn again, in case the page around it has changed
    const still = !moves(now);
    if (still && rest && gap < 250 && !fresh.length) return;
    // Next to the islands, which draw a world of their own, at once
    const inside = lastScroll - rootTop;
    const guest = guests.some(
      ({ from, to }) => to > inside && from < inside + view,
    );
    if ((guest ? rest > 200 : coarse && rest > 5000) && !skipped) {
      skipped = true;
      return;
    }
    if (!skipped && gap < 200) {
      pace.sum += gap;
      if (++pace.count === 45) {
        judge(pace.sum / 45);
        pace.sum = pace.count = 0;
      }
    }
    skipped = false;
    last = now;
    draw(still ? 0 : Math.min(gap, 50) / 1000);
  }
  function wake() {
    if (running && !raf && !document.hidden && !dead) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  }
  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);

  const world: World = {
    run(on) {
      running = on;
      if (on) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    destroy() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      root.removeEventListener("click", onClick, true);
      root.removeEventListener("w3play", onPlay, true);
      root.removeEventListener("w3turn", onTurn, true);
      window.removeEventListener("deviceorientation", onTilt);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.style.transform = "";
      for (const { element } of stands) element.classList.remove("is-3d");
      for (const item of trash) item.dispose();
      renderer.dispose();
    },
  };

  await breathe();
  measure();
  // Compile every program up front, in parallel where the driver can, so the
  // first scroll does not wait for a shader. The desk comes with it when it is
  // what the visitor is looking at.
  if (desk && window.scrollY < heroHeight && !isFlat(desk.element))
    await build(desk);
  const hidden: Object3D[] = [];
  scene.traverse((node) => {
    if (!node.visible) hidden.push(node);
  });
  for (const node of hidden) node.visible = true;
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    world.destroy();
    return null;
  }
  for (const node of hidden) node.visible = false;
  if (dead) return null;
  void (async () => {
    for (const face of faces) await face.load();
  })();
  return world;
}
