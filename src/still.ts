import { useSyncExternalStore } from "react";

// Motion on hold. The pages move a lot by themselves: lanterns rise, trains
// run, the lion breathes. The button in MotionToggle.tsx stops all of that, on
// every page and on the next visit too. What the visitor does still gets its
// answer: for a few seconds after a press things move again. Styles follow
// html[data-motion="off"] (access.css). Whatever draws in a loop asks moves(),
// and takes its time from clock() or adds it up itself, never from the
// computer's own clock: a picture drawn again while it stands has to come out
// the same. People whose system asks for less motion never get those loops.
const store = "motion";
const change = "motionchange";
const root = typeof document === "undefined" ? null : document.documentElement;
let until = Infinity; // things move until then
let stood = 0; // milliseconds spent standing before

function run(to: number) {
  stood += Math.max(0, performance.now() - until);
  until = to;
}

export const isHeld = () => root?.dataset.motion === "off";
export const moves = (now = performance.now()) => now < until;
// In seconds; it stands while things do
export const clock = () => (Math.min(performance.now(), until) - stood) / 1000;

export function hold(on: boolean) {
  if (!root) return;
  if (on) root.dataset.motion = "off";
  else delete root.dataset.motion;
  run(on ? performance.now() : Infinity);
  try {
    if (on) window.localStorage.setItem(store, "off");
    else window.localStorage.removeItem(store);
  } catch {
    // It lasts until the page is closed.
  }
  window.dispatchEvent(new Event(change));
}

export const useHeld = () =>
  useSyncExternalStore(
    (listen) => {
      window.addEventListener(change, listen);
      return () => window.removeEventListener(change, listen);
    },
    isHeld,
    () => false,
  );

if (root) {
  try {
    if (window.localStorage.getItem(store) === "off") {
      root.dataset.motion = "off";
      until = 0;
    }
  } catch {
    // Storage is blocked: everything moves until the button is pressed.
  }
  // Things that can be played with: pressed, dragged, let go, or with the
  // arrow keys
  const answer = (event: Event) => {
    if (
      isHeld() &&
      !(
        event instanceof PointerEvent &&
        event.type.endsWith("move") &&
        !event.buttons
      ) &&
      !(event instanceof KeyboardEvent && !event.key.startsWith("Arrow")) &&
      event.target instanceof Element &&
      event.target.closest(
        "[data-w3], [data-own-gl], .lp-game, .lp-hero-art, .mile-film",
      )
    )
      run(performance.now() + 4000);
  };
  for (const kind of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "click",
    "keydown",
  ])
    document.addEventListener(kind, answer, { capture: true, passive: true });
}
