import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

// One element of the page over the whole screen. Where the browser can give an
// element the screen, it does. iPhones cannot, and iPads lay a button of their
// own over the corner and leave again at a downward swipe, which here is a way
// to look around: there the element fills the browser's window instead, in the
// top layer, above everything the page has. Either way it is the only thing on
// the page until it closes: the rest cannot be reached or scrolled, and
// html.has-full-stage tells the page's other worlds to rest (universeWorld.ts).
const apple = () =>
  /Apple/.test(navigator.vendor) && navigator.maxTouchPoints > 1;

export function useFullStage(ref: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState(false);
  // Where the page goes once it is back: to a part of it, or where it was
  const after = useRef<string | null>(null);

  const enter = useCallback(async () => {
    const stage = ref.current;
    if (!stage) return;
    if (document.fullscreenEnabled && !apple())
      try {
        await stage.requestFullscreen({ navigationUI: "hide" });
        return; // "fullscreenchange" does the rest
      } catch {
        // Refused: fill the window
      }
    if ("popover" in stage) {
      stage.popover = "manual";
      stage.showPopover();
    }
    setFull(true);
  }, [ref]);

  const leave = useCallback(
    (to?: string) => {
      const stage = ref.current;
      after.current = to ?? null;
      if (stage && document.fullscreenElement === stage) {
        void document.exitFullscreen();
        return;
      }
      stage?.removeAttribute("popover"); // which closes it
      setFull(false);
    },
    [ref],
  );

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [ref]);

  useEffect(() => {
    const stage = ref.current;
    if (!full || !stage) return;
    const root = document.documentElement;
    const from = window.scrollY;
    const asleep: Element[] = [];
    for (
      let part: Element = stage;
      part.parentElement && part !== document.body;
      part = part.parentElement
    )
      for (const other of part.parentElement.children)
        if (other !== part && !other.hasAttribute("inert")) {
          other.setAttribute("inert", "");
          asleep.push(other);
        }
    root.classList.add("has-full-stage");
    // (the browser's own full screen closes by itself)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.classList.remove("has-full-stage");
      for (const other of asleep) other.removeAttribute("inert");
      const to = after.current;
      after.current = null;
      // Once the page has its layout back
      requestAnimationFrame(() => {
        if (to) window.location.hash = to;
        else window.scrollTo({ top: from, behavior: "instant" });
      });
    };
  }, [full, leave, ref]);

  return { full, enter, leave };
}
