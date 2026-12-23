// One view of LAI CITY, in the dev server, without the page around it:
// /scripts/city/stage.html?of=world&hour=1&at=-160,40&face=1.6&up=0.1
import { makeSound } from "/src/city/sound.ts";
import { makeWorld } from "/src/city/world.ts";

export async function look(ask) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:100vw;height:100vh";
  document.body.append(canvas);
  const number = (name, or) => Number(ask.get(name) ?? or);
  const world = await makeWorld(canvas, {
    quality: ask.get("quality") ?? "high",
    sound: makeSound(),
    progress() {},
    hour: number("hour", 0),
    still: true,
  });
  window.world = world;
  if (ask.get("at")) {
    const [x, z] = ask.get("at").split(",").map(Number);
    world.moveTo(
      x,
      z,
      number("face", 0),
      ask.get("y") ? number("y", 0) : undefined,
    );
  }
  if (ask.get("ride")) world.enter(world[ask.get("ride")]);
  world.setHour(number("hour", 0), true);
  world.view.yaw = number("yaw", number("face", 0));
  world.view.pitch = number("up", 0.12);
  for (let i = 0; i < 12; i++) world.step(0.033);
  if (ask.get("from")) {
    const [x, y, z, tx, ty, tz] = ask.get("from").split(",").map(Number);
    world.camera.position.set(x, y, z);
    world.camera.lookAt(tx, ty, tz);
  }
  const before = performance.now();
  world.draw();
  console.info(
    "drawn",
    Math.round(performance.now() - before),
    JSON.stringify(world.renderer.info.render),
  );
}
