// What lies on top of the words, and what falls out of the buttons (check.mjs).
// The contrast of a text says nothing about either: letters that another thing
// is painted over are simply not there to be measured.

// In the page, in the window as it stands, or in one part of it: one line for
// each fault. Everything has to take the pointer for this, also what usually
// lets it through.
export function overlaps(part = "body") {
  const { innerWidth: width, innerHeight: height } = window;
  const faults = new Set();
  const name = (element) => {
    const names = [];
    for (let at = element; at && at !== document.body; at = at.parentElement) {
      const own = (at.getAttribute("class") ?? "").trim().split(/\s+/)[0];
      names.unshift(own ? `.${own}` : at.localName);
      if (names.length === 3) break;
    }
    return names.join(" ");
  };
  const shows = (element) => {
    let alpha = 1;
    for (let at = element; at; at = at.parentElement)
      alpha *= Number(getComputedStyle(at).opacity);
    return alpha > 0.15;
  };
  const clear =
    /^(transparent|rgba\(.*, 0(\.0\d*|\.1[0-4]?\d*)?\)|.*\/ 0(\.0\d*|\.1[0-4]?\d*)?\))$/;
  // A cut-out covers only what is behind its figure
  const pictures = new Map();
  const solid = (img, x, y) => {
    const box = img.getBoundingClientRect();
    const [wide, high] = [Math.round(box.width), Math.round(box.height)];
    if (!img.naturalWidth || !wide || !high) return false;
    if (!pictures.has(img)) {
      const paint = new OffscreenCanvas(wide, high).getContext("2d");
      const { objectFit } = getComputedStyle(img);
      const [w, h] = [wide / img.naturalWidth, high / img.naturalHeight];
      const scale = { contain: Math.min(w, h), cover: Math.max(w, h) };
      const by = scale[objectFit];
      const [dw, dh] = by
        ? [img.naturalWidth * by, img.naturalHeight * by]
        : [wide, high];
      paint.drawImage(img, (wide - dw) / 2, (high - dh) / 2, dw, dh);
      pictures.set(img, paint);
    }
    const [px, py] = [x - box.left, y - box.top].map(Math.floor);
    return pictures.get(img).getImageData(px, py, 1, 1).data[3] > 60;
  };
  const backed = (element) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(element);
    return !clear.test(backgroundColor) || backgroundImage !== "none";
  };
  const painted = (element, x, y) => {
    if (!shows(element)) return false;
    if (element instanceof SVGElement) return element.localName !== "svg";
    if (element.localName === "img") return solid(element, x, y);
    return /^(video|canvas)$/.test(element.localName) || backed(element);
  };
  // What a word or an icon of a control has to stay inside of
  const plate = (element) => {
    const control = element.closest("a, button, summary, label");
    if (!control) return null;
    let at = element;
    while (at !== control && !backed(at)) at = at.parentElement;
    return at.getBoundingClientRect();
  };
  const inWindow = ({ left, top, right, bottom }) =>
    left < width && top < height && right > 0 && bottom > 0;
  // Out of sight past the edge of a box that scrolls or clips
  const cut = (element, x, y) => {
    let { position } = getComputedStyle(element);
    for (let at = element.parentElement; at; at = at.parentElement) {
      if (position === "fixed") return false;
      const style = getComputedStyle(at);
      if (position === "absolute" && style.position === "static") continue;
      const { left, top, right, bottom } = at.getBoundingClientRect();
      if (
        style.overflowY !== "visible" &&
        at !== document.body &&
        (x < left || y < top || x > right || y > bottom)
      )
        return true;
      position = style.position;
    }
    return false;
  };

  // Every line of text in the window
  const lines = [];
  const torn = []; // more than one line long
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const text = walker.currentNode.data.trim();
    const element = walker.currentNode.parentElement;
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    if (!element.closest(part)) continue;
    if (element.closest("script, style, noscript, title, option")) continue;
    if (element.closest(".toolbox-sr-only")) continue;
    if (!element.checkVisibility({ visibilityProperty: true })) continue;
    if (element.getBoundingClientRect().width < 3 || !shows(element)) continue;
    range.selectNodeContents(walker.currentNode);
    const rects = [...range.getClientRects()].filter(
      (rect) => rect.width > 2 && rect.height > 4,
    );
    if (!rects.some(inWindow)) continue;
    const label = text.slice(0, 40);
    const size = parseFloat(getComputedStyle(element).fontSize);
    for (const rect of rects.filter(inWindow)) {
      const middle = rect.top + rect.height / 2;
      // How much of its box the letters take: some fonts leave a lot of room,
      // and the box of a slanted line is higher than the line
      const tall = Math.min(rect.height * 0.62, size * 0.9);
      const slanted = rect.height > size * 2.2;
      lines.push({ element, text: label, rect, middle, tall, slanted });
    }
    if (rects.some(({ top }) => Math.abs(top - rects[0].top) > 4))
      torn.push({ node: walker.currentNode, element, text: label });
  }
  // A hole in the page below a few words: their box is that much too high
  for (const element of document.querySelectorAll(
    `${part} :is(p, h1, h2, h3, h4)`,
  )) {
    const box = element.getBoundingClientRect();
    if (box.height < 120 || !inWindow(box) || !shows(element)) continue;
    range.selectNodeContents(element);
    const spare = Math.round(box.height - range.getBoundingClientRect().height);
    const label = element.textContent.trim().slice(0, 40);
    if (spare > 120 && label)
      faults.add(`${name(element)}  “${label}”  leaves ${spare}px empty`);
  }

  for (const { element, text, rect, middle, tall, slanted } of lines) {
    const fault = (what) => faults.add(`${name(element)}  “${text}”  ${what}`);
    const steps = Math.max(1, Math.round(rect.width / 12));
    // At three heights: half a letter gone is a letter gone
    const rows = slanted ? [0] : [0, -0.3, 0.3];
    const lidOn = (column, row) => {
      const x = rect.left + (rect.width * (column + 0.5)) / steps;
      const y = middle + tall * row;
      if (x < 0 || x >= width || y < 0 || y >= height) return null;
      const stack = document.elementsFromPoint(x, y);
      const own = stack.findIndex(
        (one) => one.contains(element) || element.contains(one),
      );
      const lid = stack.slice(0, Math.max(0, own));
      return cut(element, x, y) ? null : lid.find((one) => painted(one, x, y));
    };
    for (let i = 0; i < steps * rows.length; i++) {
      const lid = lidOn(Math.floor(i / rows.length), rows[i % rows.length]);
      if (!lid) continue;
      fault(`is covered by ${name(lid)}`);
      break;
    }
    // Two texts in one place: the letters of their lines meet
    for (const other of lines) {
      if (other.element === element) continue;
      if (other.element.contains(element) || element.contains(other.element))
        continue;
      const across =
        Math.min(rect.right, other.rect.right) -
        Math.max(rect.left, other.rect.left);
      const apart = Math.abs(middle - other.middle);
      if (across > 4 && apart < (tall + other.tall) / 2 - 1)
        fault(`runs into “${other.text}”`);
    }
    const box = plate(element);
    const half = slanted ? 0 : tall / 2;
    if (
      box &&
      (rect.left < box.left - 3 ||
        rect.right > box.right + 3 ||
        middle - half < box.top - 1 ||
        middle + half > box.bottom + 1)
    )
      fault("falls out of its button");
  }

  // A word torn over two lines, for want of room: Chinese, Japanese and Thai
  // may part anywhere, and a long word may where the browser hyphenates it
  // (i18n.css: of 11 letters at least, five on each line).
  const word =
    /[\p{sc=Latin}\p{sc=Cyrillic}\p{sc=Arabic}\p{sc=Hangul}\p{M}'’]{2,}|\d[\d.,:]*\d/gu;
  const chineseName = /\p{sc=Han}{2,}/gu; // in a line of another language
  for (const { node, element, text } of torn) {
    const { hyphens } = getComputedStyle(element);
    const pattern = element.matches("bdi:lang(zh)") ? chineseName : word;
    for (const { 0: letters, index } of node.data.matchAll(pattern)) {
      const pieces = [];
      let height = null;
      for (let i = index; i < index + letters.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        // The first letter of a line has the end of the last one with it
        const rect = [...range.getClientRects()].findLast((r) => r.width > 0);
        if (!rect) continue;
        const middle = rect.top + rect.height / 2;
        if (height === null || Math.abs(middle - height) > rect.height / 2)
          pieces.push(0);
        height = middle;
        pieces[pieces.length - 1] += 1;
      }
      if (pieces.length < 2) continue;
      const hyphenated =
        hyphens === "auto" && letters.length > 10 && Math.min(...pieces) > 4;
      if (!hyphenated)
        faults.add(
          `${name(element)}  “${text}”  has “${letters}” torn into ${pieces.length}`,
        );
    }
  }

  for (const icon of document.querySelectorAll(
    `${part} :is(a, button, summary, label) svg`,
  )) {
    if (!icon.checkVisibility({ visibilityProperty: true })) continue;
    const box = plate(icon.parentElement);
    const rect = icon.getBoundingClientRect();
    if (!inWindow(box) || !rect.width || !shows(icon)) continue;
    if (
      rect.left < box.left - 3 ||
      rect.right > box.right + 3 ||
      rect.top < box.top - 3 ||
      rect.bottom > box.bottom + 3
    )
      faults.add(
        `${name(icon)}  falls out of its button (${Math.round(rect.width)}×${Math.round(rect.height)} in ${Math.round(box.width)}×${Math.round(box.height)})`,
      );
  }

  // Two controls in one place: whoever aims at one gets the other. A small one
  // on a large one is meant to be there (turn it, play it).
  const controls = [
    ...document.querySelectorAll(
      `${part} :is(a[href], button, summary, input, select, [role="button"])`,
    ),
  ]
    .filter((one) => one.checkVisibility({ visibilityProperty: true }))
    .map((one) => ({ one, box: one.getBoundingClientRect() }))
    .filter(({ one, box }) => inWindow(box) && shows(one));
  // Cut off by the edge of the window, unless one can scroll there
  for (const { one, box } of controls) {
    const out = Math.max(box.right - width, -box.left);
    if (out < 3) continue;
    let at = one.parentElement;
    while (at && !/auto|scroll/.test(getComputedStyle(at).overflowX))
      at = at.parentElement;
    if (!at)
      faults.add(`${name(one)}  is ${Math.round(out)}px past the window`);
  }
  const holds = (outer, inner) =>
    inner.left > outer.left - 2 &&
    inner.top > outer.top - 2 &&
    inner.right < outer.right + 2 &&
    inner.bottom < outer.bottom + 2;
  controls.forEach(({ one, box }, i) => {
    for (const { one: other, box: its } of controls.slice(i + 1)) {
      if (one.contains(other) || other.contains(one)) continue;
      if (holds(box, its) || holds(its, box)) continue;
      const left = Math.max(0, box.left, its.left);
      const top = Math.max(0, box.top, its.top);
      const right = Math.min(width, box.right, its.right);
      const bottom = Math.min(height, box.bottom, its.bottom);
      if (right - left < 3 || bottom - top < 3) continue; // the same border
      let shared = 0;
      let first = one;
      for (let y = top + 1; y < bottom; y += 3)
        for (let x = left + 1; x < right; x += 3) {
          const stack = document.elementsFromPoint(x, y);
          const at = stack.findIndex((part) => one.contains(part));
          const its = stack.findIndex((part) => other.contains(part));
          if (at < 0 || its < 0) continue; // a round corner
          shared += 1;
          first = at < its ? one : other;
        }
      if (shared < 2) continue;
      const last = first === one ? other : one;
      // An empty area to turn a thing in may have a tab on its edge
      const { width: wide, height: high } = last.getBoundingClientRect();
      if (
        !last.childNodes.length &&
        (right - left) * (bottom - top) < (wide * high) / 10
      )
        continue;
      faults.add(
        `${name(last)}  lies under ${name(first)} (${Math.round(right - left)}×${Math.round(bottom - top)})`,
      );
    }
  });
  return [...faults];
}
