import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeAnimal, makeLion } from "/src/city/cast.ts";
import castFile from "/src/city/cast.bin?url";
import fleetFile from "/src/city/fleet.bin?url";
import { Motorcade } from "/src/city/cars.ts";
import { unpack } from "/src/city/pack.ts";
import { Footing } from "/src/city/patches.ts";
import { makeNoise } from "/src/city/skins.ts";

const ask = new URLSearchParams(location.search);
if (ask.get("of") === "world") {
  await (await import("./look.js")).look(ask);
  document.title = "ready";
  throw new Error("Only the world is shown");
}
const number = (name, or) => Number(ask.get(name) ?? or);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.CustomToneMapping; // the city's own (skins.ts)
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#8d97a8");
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
).texture;
scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight("#ffd9a8", 3.2);
sun.position.set(4, 5, 5);
sun.castShadow = true;
scene.add(sun);
makeNoise();
const of = ask.get("of") ?? "lion";
const plain = number("plain", 0); // 1 is from across a street, 2 from further
let high = 1.1;
const place = new THREE.Group();
scene.add(place);
if (/lion|bear|cat|rabbit/.test(of)) {
  const pack = await unpack(castFile);
  const body =
    of === "lion" ? makeLion(pack) : makeAnimal(pack, of, "#d8553f", "#2c3750");
  for (let i = 0; i < number("steps", 40); i++)
    body.move(1 / 30, number("speed", 0), ask.get("act") ?? "walk");
  body.finer(plain);
  body.hair?.(number("coats", 16));
  place.add(body.root);
} else {
  const footing = new Footing(9);
  const fleet = new Motorcade(await unpack(fleetFile), footing);
  fleet.add(of, ask.get("dye") ?? "#1f55d8");
  place.add(fleet.group, footing.mesh);
  const all = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().makeOrthographic(-9, 9, 9, -9, -9, 9),
  );
  fleet.draw(new THREE.Vector3(0, 0, 1), all, 99, [1, 20, 99][plain]);
  footing.send();
  high = 0.7;
}
high = number("high", high);
const camera = new THREE.PerspectiveCamera(
  30,
  innerWidth / innerHeight,
  0.1,
  99,
);
const turn = number("turn", 0.5);
const far = number("far", 4.4);
camera.position.set(
  Math.sin(turn) * far,
  high + number("up", 0.5),
  Math.cos(turn) * far,
);
camera.lookAt(0, high, 0);
renderer.render(scene, camera);
document.title = "ready";
