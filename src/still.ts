import { useSyncExternalStore } from "react";

// Motion on hold. The pages move a lot by themselves: lanterns rise, trains
// run, the lion breathes. The button in MotionToggle.tsx stops all of that, on
// every page and on the next visit too. What the visitor does still gets its
// answer: for a few seconds after a press things move again. Styles follow
// html[data-motion="off"] (access.css); whatever draws in a loop asks moves().
// People whose system asks for less motion never get those loops at all.
const store = "motion";
const change = "motionchange";
const root = typeof document === "undefined" ? null : document.documentElement;
let until = 0;

export const isHeld = () => root?.dataset.motion === "off";
export const moves = (now = performance.now()) => !isHeld() || now < until;

export function hold(on: boolean) {
  if (!root) return;
  if (on) root.dataset.motion = "off";
  else delete root.dataset.motion;
  until = 0;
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
    if (window.localStorage.getItem(store) === "off")
      root.dataset.motion = "off";
  } catch {
    // Storage is blocked: everything moves until the button is pressed.
  }
  // Things that can be played with
  const answer = (event: Event) => {
    if (
      isHeld() &&
      event.target instanceof Element &&
      event.target.closest(
        "[data-w3], [data-own-gl], .lp-game, .lp-hero-art, .mile-film",
      )
    )
      until = performance.now() + 4000;
  };
  document.addEventListener("pointerdown", answer, {
    capture: true,
    passive: true,
  });
  document.addEventListener("click", answer, { capture: true, passive: true });
}
