// What lies on top of the words, and what falls out of the buttons and the cards
// (check.mjs). The contrast of a text says nothing about either: letters that
// another thing is painted over are simply not there to be measured.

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
  // In a 3D scene, the list of what is at a point goes by the order in the page
  // and not by depth. The topmost is right: so the others step aside.
  const inFront = (one, all, x, y) => {
    const others = all.filter((other) => other !== one);
    for (const { style } of others)
      style.setProperty("pointer-events", "none", "important");
    const top = document.elementFromPoint(x, y);
    for (const { style } of others) style.removeProperty("pointer-events");
    return top === one;
  };
  // What a word or an icon of a control has to stay inside of
  const plate = (element) => {
    const control = element.closest("a, button, summary, label");
    if (!control) return null;
    let at = element;
    while (at !== control && !backed(at)) at = at.parentElement;
    return at.getBoundingClientRect();
  };
  // The card that other words are set on: its room ends where its frame begins
  const card = (element) => {
    for (let at = element; at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      const { left, top, right, bottom } = at.getBoundingClientRect();
      if (style.overflowX !== "visible" || right - left > width * 0.99) break;
      const frame = ["Left", "Top", "Right", "Bottom"].map((side) =>
        parseFloat(style[`border${side}Width`]),
      );
      if (style.display === "inline" || right - left < 24) continue;
      if (!backed(at) && !(frame[0] && frame[2])) continue;
      return {
        at,
        left: left + frame[0],
        top: top + frame[1],
        right: right - frame[2],
        bottom: bottom - frame[3],
      };
    }
    return null;
  };
  const inWindow = ({ left, top, right, bottom }) =>
    left < width && top < height && right > 0 && bottom > 0;
  // Out of sight past the edge of a box that scrolls or clips
  const cut = (element, x, y) => {
    let { position } = getComputedStyle(element);
    for (let at = element.parentElement; at; at = at.parentElement) {
      const style = getComputedStyle(at);
      const { left, top, right, bottom } = at.getBoundingClientRect();
      // The headline comes up from behind the lower edge of its lines
      const inset = style.clipPath.match(/^inset\(([-\d.px ]+)\)/)?.[1];
      if (inset) {
        const [over, side = over, under = over] = inset
          .split(" ")
          .map(parseFloat);
        if (
          y < top + over ||
          y > bottom - under ||
          x < left + side ||
          x > right - side
        )
          return true;
      }
      if (position === "fixed") return false;
      if (position === "absolute" && style.position === "static") continue;
      if (
        style.overflowY !== "visible" &&
        at !== document.body &&
        (x < left || y < top || x >= right || y >= bottom)
      )
        return true;
      position = style.position;
    }
    return false;
  };

  const paragraph = (element) => {
    let at = element;
    while (getComputedStyle(at).display.startsWith("inline"))
      at = at.parentElement;
    return at;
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

  const hidden = ({ element, rect: { left, right }, middle }, x) =>
    cut(element, Math.min(Math.max(x, left + 1), right - 1), middle);
  for (const line of lines) {
    const { element, text, rect, middle, tall, slanted } = line;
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
      if (cut(element, x, y)) return null;
      return lid.find((one) => painted(one, x, y) && inFront(one, lid, x, y));
    };
    for (let i = 0; i < steps * rows.length; i++) {
      const lid = lidOn(Math.floor(i / rows.length), rows[i % rows.length]);
      if (!lid) continue;
      fault(`is covered by ${name(lid)}`);
      break;
    }
    // Two texts in one place: the letters of their lines meet. A line that
    // comes in from under an edge is not there yet.
    for (const other of lines) {
      if (other.element === element) continue;
      if (other.element.contains(element) || element.contains(other.element))
        continue;
      const from = Math.max(rect.left, other.rect.left);
      const to = Math.min(rect.right, other.rect.right);
      const across = to - from;
      const apart = Math.abs(middle - other.middle);
      if (apart > (tall + other.tall) / 2 - 1 || across < -4) continue;
      if ([line, other].some((one) => hidden(one, (from + to) / 2))) continue;
      if (across > 4) fault(`runs into “${other.text}”`);
      else if (across > -4 && paragraph(element) !== paragraph(other.element))
        fault(`stands against “${other.text}”`);
    }
    const plated = plate(element);
    const box = plated ?? card(element);
    const half = slanted ? 0 : tall / 2;
    const spare = plated ? 3 : 1;
    if (
      box &&
      (rect.left < box.left - spare ||
        rect.right > box.right + spare ||
        middle - half < box.top - 1 ||
        middle + half > box.bottom + 1)
    )
      fault(plated ? "falls out of its button" : `leaves ${name(box.at)}`);
  }

  // The scene of the film (/last-mile/) between its black bars: they are
  // ::before and ::after, which no point finds, and what lies past them can be
  // out of the window altogether
  const scene = document.querySelector(".mile-film.is-live .is-active");
  if (scene) {
    const bars = document.querySelector(".mile-bars");
    const { top, bottom } = bars.getBoundingClientRect();
    const bar = parseFloat(getComputedStyle(bars, "::before").height);
    const words = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const text = words.currentNode.data.trim();
      const element = words.currentNode.parentElement;
      if (!text || element.closest(".toolbox-sr-only")) continue;
      range.selectNodeContents(words.currentNode);
      const box = range.getBoundingClientRect();
      if (!box.width) continue;
      if (box.top < top + bar - 3 || box.bottom > bottom - bar + 3)
        faults.add(`${name(element)}  “${text}”  lies under a black bar`);
    }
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

  // The lines of a title touch: each is drawn once more, and the foot of its
  // letters compared with the head of the ones below, column by column.
  const letters = new Intl.Segmenter();
  const ink = new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
  });
  const rowsOf = (title) => {
    const rows = [];
    const nodes = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      if (!shows(node.parentElement)) continue;
      let row = null;
      for (const { segment, index } of letters.segment(node.data)) {
        range.setStart(node, index);
        range.setEnd(node, index + segment.length);
        const rect = [...range.getClientRects()].findLast((r) => r.width > 0);
        if (!rect) continue;
        const { left, right, top, height: high } = rect;
        if (!row || Math.abs(row.top - top) > high / 3)
          rows.push((row = { node, text: "", left, right, top }));
        row.text += segment;
        row.left = Math.min(row.left, left);
        row.right = Math.max(row.right, right);
      }
    }
    return rows.filter((row) => /[\p{L}\p{N}]/u.test(row.text));
  };
  const edges = ({ node, text, left, right }) => {
    const style = getComputedStyle(node.parentElement);
    const set = () => {
      ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ink.letterSpacing =
        style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      ink.direction = style.direction;
      ink.textAlign = "left";
    };
    const cases = { uppercase: "toUpperCase", lowercase: "toLowerCase" };
    const words = text[cases[style.textTransform] ?? "toString"]();
    set();
    const { width: drawn, fontBoundingBoxAscent: up } = ink.measureText(words);
    const by = (right - left) / drawn;
    const wide = Math.ceil(right - left);
    const high = Math.ceil(parseFloat(style.fontSize) * by * 3);
    ink.canvas.width = wide;
    ink.canvas.height = high;
    set();
    ink.setTransform(by, 0, 0, by, 0, high / 3);
    ink.fillText(words, 0, up);
    const { data } = ink.getImageData(0, 0, wide, high);
    const head = new Array(wide).fill(Infinity);
    const foot = new Array(wide).fill(-Infinity);
    for (let y = 0; y < high; y++)
      for (let x = 0; x < wide; x++)
        if (data[(y * wide + x) * 4 + 3] > 120) {
          head[x] = Math.min(head[x], y - high / 3);
          foot[x] = y + 1 - high / 3;
        }
    return { head, foot };
  };
  for (const title of document.querySelectorAll(
    `${part} :is(h1, h2, h3, .lp-hero-statement, .uv-headline)`,
  )) {
    if (!inWindow(title.getBoundingClientRect()) || !shows(title)) continue;
    if (!title.checkVisibility({ visibilityProperty: true })) continue;
    if (title.closest(".toolbox-sr-only")) continue;
    const rows = rowsOf(title);
    if (rows.every(({ top }) => Math.abs(top - rows[0].top) < 5)) continue;
    const drawn = rows.map((row) => ({ ...row, ...edges(row) }));
    for (const over of drawn)
      for (const under of drawn) {
        if (under.top - over.top < 5) continue;
        let gap = Infinity;
        const from = Math.max(over.left, under.left);
        const to = Math.min(over.right, under.right);
        for (let x = Math.ceil(from); x < to; x++) {
          const head = under.head[Math.floor(x - under.left)];
          for (const by of [-1, 0, 1]) {
            const foot = over.foot[Math.floor(x - over.left) + by];
            if (foot > -Infinity)
              gap = Math.min(gap, under.top + head - over.top - foot);
          }
        }
        if (gap < 2)
          faults.add(
            `${name(title)}  “${over.text.trim()}”  touches “${under.text.trim()}” below (${Math.round(gap)}px)`,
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
  // Cut off by the edge of the window or of what it stands in, unless one can
  // scroll there
  for (const { one, box } of controls) {
    let past = "the window";
    let out = Math.max(box.right - width, -box.left);
    let at = one.parentElement;
    for (; at; at = at.parentElement) {
      const { overflowX } = getComputedStyle(at);
      if (/auto|scroll/.test(overflowX)) break;
      if (overflowX === "visible") continue;
      const { left, right } = at.getBoundingClientRect();
      const more = Math.max(box.right - right, left - box.left);
      if (more <= out || box.right < left || box.left > right) continue;
      out = more;
      past = name(at);
    }
    if (!at && out >= 3)
      faults.add(`${name(one)}  is ${Math.round(out)}px past ${past}`);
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
