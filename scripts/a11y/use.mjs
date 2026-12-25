// Using a page without a mouse, and on a very narrow screen (check.mjs)

// One press of Tab, until everything has come to rest; where the focus is then
async function press(tab, key) {
  await tab.evaluate(() => {
    window.__came = null;
  });
  await tab.keyboard.press(key);
  // The page scrolls there, smoothly unless motion is on hold; the 3D world
  // follows it for two frames, then stands still
  await tab.evaluate(async () => {
    window.__go();
    const { scrollBehavior } = getComputedStyle(document.documentElement);
    const there = () => {
      const { top, bottom } = document.activeElement.getBoundingClientRect();
      return bottom > 0 && top < innerHeight;
    };
    for (let from = -1, same = 0, i = 0; i < 100; i++) {
      if (scrollBehavior !== "smooth" || (same > 3 && there())) break;
      same = scrollY === from ? same + 1 : 0;
      from = scrollY;
      await new Promise((done) => setTimeout(done, 40));
    }
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    await Promise.race([
      frame().then(frame),
      new Promise((done) => setTimeout(done, 2000)),
    ]);
    window.__still = true;
  });
  // What slides in or fades in with the focus has arrived
  await tab.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter((one) => one instanceof window.CSSTransition)
          .map((one) => one.finished.catch(() => {})),
      ),
      new Promise((done) => setTimeout(done, 700)),
    ]),
  );
  return tab.evaluate(() => {
    const at = document.activeElement;
    // Pinned while its section scrolls past (src/pinned.ts)
    const stage = [
      ...document.querySelectorAll(".mile-stage, .lp-story-stage"),
    ].find((one) => getComputedStyle(one).position === "sticky");
    if (!at || at === document.body)
      return (
        window.__came && {
          lost: `${window.__came.localName}.${window.__came.className} “${window.__came.textContent.trim().slice(0, 40)}”`,
        }
      );
    if (!window.__stops.has(at)) window.__stops.set(at, window.__stops.size);
    const r = at.getBoundingClientRect();
    const label = (at.getAttribute("aria-label") ?? at.textContent ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40);
    const points = [];
    for (const fx of [0.06, 0.5, 0.94])
      for (const fy of [0.12, 0.5, 0.88])
        points.push([r.left + r.width * fx, r.top + r.height * fy]);
    // Anything of the control itself, or of its label
    const shows = points.filter(([x, y]) => {
      const top = document.elementFromPoint(x, y);
      return (
        top &&
        (at.contains(top) ||
          top.contains(at) ||
          top.closest("label")?.control === at)
      );
    }).length;
    const fixed = (() => {
      for (let up = at; up; up = up.parentElement)
        if (/fixed|sticky/.test(getComputedStyle(up).position)) return true;
      return false;
    })();
    return {
      id: window.__stops.get(at),
      name: `${at.localName}${at.className && typeof at.className === "string" ? `.${at.className.trim().split(/\s+/)[0]}` : ""} “${label}”`,
      silent:
        !label &&
        !at.getAttribute("title") &&
        !at.labels?.length &&
        !at.querySelector("img[alt]:not([alt=''])"),
      box: { x: r.x, y: r.y, width: r.width, height: r.height },
      letters: parseFloat(getComputedStyle(document.documentElement).fontSize),
      page: r.y + scrollY,
      shows,
      fixed,
      staged: !!stage?.contains(at),
      scene: stage?.querySelector(".is-active")?.textContent,
    };
  });
}

// Walks through everything Tab reaches. Focus has to be seen: pixels in or
// around the control must change by 3:1 or more when it gets there.
export async function tabThrough(tab, desk) {
  const faults = [];
  let stops = 0;
  let last = null;
  const seen = new Set();
  await tab.evaluate(() => {
    window.__stops = new Map();
    document.activeElement?.blur();
    document.addEventListener("focusin", ({ target }) => {
      window.__came = target;
    });
  });
  for (let i = 0; i < 400; i++) {
    const stop = await press(tab, "Tab");
    if (!stop) break; // out of the page, back to the browser
    if (stop.lost) {
      faults.push(`gone as soon as it has the focus: ${stop.lost}`);
      continue;
    }
    if (seen.has(stop.id)) break;
    seen.add(stop.id);
    stops++;
    if (stop.silent) faults.push(`no name: ${stop.name}`);
    if (!stop.shows) faults.push(`hidden while focused: ${stop.name}`);
    // The order may go back up for the next column, not for whole screens
    const { height, width } = tab.viewportSize();
    if (last && !stop.fixed && !last.fixed && stop.page < last.page - height)
      faults.push(
        `order jumps up ${Math.round(last.page - stop.page)} px: ${last.name} → ${stop.name}`,
      );
    // Only who presses a button gets to the next chapter, not who passes by
    if (stop.staged && last && last.scene !== stop.scene)
      faults.push(`it goes on by itself: ${last.name} → ${stop.name}`);
    last = stop;
    // With its ring, which grows with the letters
    const rim = (10 * stop.letters) / 16;
    const { x, y } = stop.box;
    const clip = { x: Math.max(0, x - rim), y: Math.max(0, y - rim) };
    clip.width = Math.min(width, x + stop.box.width + rim) - clip.x;
    clip.height = Math.min(height, y + stop.box.height + rim) - clip.y;
    if (clip.width < 4 || clip.height < 4) {
      faults.push(`outside the window while focused: ${stop.name}`);
      continue;
    }
    const picture = () =>
      tab.screenshot({ clip, type: "png", animations: "disabled" });
    const on = await picture();
    await tab.evaluate(() => {
      window.__at = document.activeElement;
      window.__at.blur();
    });
    const off = await picture();
    await tab.evaluate(() => window.__at.focus({ preventScroll: true }));
    const changed = await desk.evaluate(strength, [
      on.toString("base64"),
      off.toString("base64"),
    ]);
    // A line of 2 px along the shorter side at the very least
    const least = Math.min(stop.box.width, stop.box.height, 200) * 2;
    if (changed < least)
      faults.push(
        `focus hard to see (${changed} px change by 3:1, ${Math.round(least)} wanted): ${stop.name}`,
      );
  }
  // And all the way back: coming from below, a control stops right under the
  // header, or behind it
  const again = new Set();
  for (let i = 0; i < 400; i++) {
    const stop = await press(tab, "Shift+Tab");
    if (!stop || again.has(stop.id)) break;
    if (stop.lost) continue;
    again.add(stop.id);
    if (!stop.shows) faults.push(`hidden on the way back: ${stop.name}`);
  }
  if (again.size < stops)
    faults.push(
      `${stops} stops on the way there, ${again.size} on the way back`,
    );
  return { stops, faults };
}

// In a page of our own: how many pixels differ by 3:1 or more
async function strength([one, two]) {
  const load = async (data) => {
    const bitmap = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
  };
  const [a, b] = await Promise.all([load(one), load(two)]);
  const line = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const light = (d, i) =>
    0.2126 * line(d[i]) + 0.7152 * line(d[i + 1]) + 0.0722 * line(d[i + 2]);
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2])
      continue;
    const [p, q] = [light(a, i), light(b, i)];
    if ((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05) >= 3) count++;
  }
  return count;
}

// In a page of our own: how many pixels are not the same, and where they are
export async function differ([one, two]) {
  const load = async (data) => {
    const bitmap = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const [a, b] = await Promise.all([load(one), load(two)]);
  let count = 0;
  const box = [a.width, a.height, 0, 0];
  for (let i = 0; i < a.data.length; i += 4) {
    if (
      Math.abs(a.data[i] - b.data[i]) < 12 &&
      Math.abs(a.data[i + 1] - b.data[i + 1]) < 12 &&
      Math.abs(a.data[i + 2] - b.data[i + 2]) < 12
    )
      continue;
    count++;
    const [x, y] = [(i / 4) % a.width, Math.floor(i / 4 / a.width)];
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  return { count, box };
}

// Lines, letters and words as far apart as a reader may set them (WCAG 1.4.12)
export const spread = (tab) =>
  tab.addStyleTag({
    content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
      word-spacing: 0.16em !important }
      p { margin-bottom: 2em !important }`,
  });

// What does not fit: the page scrolling sideways, or text that its box cuts
export async function cutOff(tab, spaced) {
  if (spaced) await spread(tab);
  await tab.waitForTimeout(250);
  return tab.evaluate(async () => {
    const faults = [];
    const wide = document.documentElement.clientWidth;
    const { scrollWidth } = document.documentElement;
    // Reach every section once, so that all of it has been laid out
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 12));
    }
    if (scrollWidth > wide + 1) {
      const over = [...document.body.querySelectorAll("*")].filter((e) => {
        const { left, right } = e.getBoundingClientRect();
        return right > wide + 1 || left < -1;
      });
      const deep = over.filter(
        (e) => !over.some((o) => o !== e && e.contains(o)),
      );
      faults.push(
        `page is ${scrollWidth} px wide in a ${wide} px window: ${deep
          .slice(0, 3)
          .map(
            (e) =>
              `${e.localName}.${e.getAttribute("class") ?? ""} in .${e.parentElement.getAttribute("class") ?? ""}`,
          )
          .join(", ")}`,
      );
    }
    const range = document.createRange();
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    const told = new Set();
    const small = (element) =>
      Math.min(element.offsetWidth ?? 9, element.offsetHeight ?? 9) <= 1;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement;
      if (
        !node.data.trim() ||
        element.closest("script, style, noscript, title")
      )
        continue;
      if (element.closest(".toolbox-sr-only, [aria-hidden='true'], svg"))
        continue;
      if (!element.checkVisibility({ visibilityProperty: true })) continue;
      // Kept for screen readers alone, by a box of a pixel
      if (small(element) || small(element.parentElement)) continue;
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // The dot between two names, where the end of a line stands in for it
      const names = element
        .closest(".dotted-dot")
        ?.closest(".dotted")
        .getBoundingClientRect();
      if (names && (r.right <= names.left + 1 || r.left >= names.right - 1))
        continue;
      const name = `${element.localName}.${(element.getAttribute("class") ?? "").split(" ")[0]} in .${(element.parentElement.getAttribute("class") ?? "").split(" ")[0]} “${node.data.trim().slice(0, 30)}”`;
      let what = "";
      if (r.right > wide + 2 || r.left < -2) what = "runs out of the window";
      for (
        let at = element;
        at && at !== document.body;
        at = at.parentElement
      ) {
        const box = getComputedStyle(at);
        if (/auto|scroll/.test(box.overflowX + box.overflowY)) {
          what = "";
          break;
        }
        // Each way for itself: "clip" at the sides lets through what hangs below
        const [side, below] = [box.overflowX, box.overflowY].map((way) =>
          /hidden|clip/.test(way),
        );
        if (!side && !below) continue;
        const b = at.getBoundingClientRect();
        if (below && r.bottom > b.bottom + 3 && r.height < 200)
          what = `cut off below by .${(at.getAttribute("class") ?? "").split(" ")[0]}`;
        else if (side && (r.right > b.right + 3 || r.left < b.left - 3))
          what = `cut off at the side by .${(at.getAttribute("class") ?? "").split(" ")[0]}`;
      }
      if (what && !told.has(name)) {
        told.add(name);
        faults.push(`${what}: ${name}`);
      }
    }
    scrollTo(0, 0);
    return faults.slice(0, 12);
  });
}
