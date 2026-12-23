// Sections that pin their stage while they scroll past: the story on the
// homepage (storyDots.ts) and the film of the last mile (mileRoad.ts). How far
// the page has scrolled through one, from 0 to 1, decides what it shows.

export function scrollThrough(
  section: HTMLElement,
  progress: number,
  behavior: "auto" | "instant" | "smooth",
) {
  const { top, height } = section.getBoundingClientRect();
  const travel = height - window.innerHeight;
  if (travel <= 0) return;
  window.scrollTo({ top: window.scrollY + top + progress * travel, behavior });
}

// With Tab from above or from below, the stage comes into the window and that
// is all. The browser would bring what has the focus to the middle and so
// scroll on, away from what the visitor is at. (On a pinned stage everything is
// in the window; access.css says that this is enough.)
export function meetFocus(
  section: HTMLElement,
  stage: HTMLElement,
  progress: () => number,
) {
  const enter = ({ target }: Event) => {
    const at = progress();
    if (at > 0 && at < 1) return;
    if (!(target as Element).matches(":focus-visible")) return;
    if (getComputedStyle(stage).position !== "sticky") return;
    requestAnimationFrame(() => {
      if (target === document.activeElement) scrollThrough(section, at, "auto");
    });
  };
  stage.addEventListener("focusin", enter);
  return () => stage.removeEventListener("focusin", enter);
}
