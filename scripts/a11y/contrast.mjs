// How well text stands out from what is really behind it, picture by picture:
// patterns, photos and the 3D world count as they are on the screen. Every text
// is photographed twice, as it is and with its letters made transparent; what
// shows through then, under the letters and right beside them, is its
// background (a halo around the letters is part of that). The icon of a
// control without words counts as well, for which 3:1 is enough.

// In the page: every run of text in the window, with the colour it is set in.
// What is fixed over the page (header, buttons) is read by itself, `over`;
// `within` narrows it down to the text in some elements.
export function readTexts({ over, within }) {
  const texts = [];
  const { innerWidth: width, innerHeight: height } = window;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const name = (element) => {
    const names = [];
    for (let at = element; at && at !== document.body; at = at.parentElement) {
      const own = (at.getAttribute("class") ?? "").trim().split(/\s+/)[0];
      names.unshift(own ? `.${own}` : at.localName);
      if (names.length === 3) break;
    }
    return names.join(" ");
  };
  // How much of an element shows, and whether it is fixed over the page
  const look = (element) => {
    let alpha = 1;
    let fixed = false;
    let moving = false; // still on its way in, or already out of the window
    for (let at = element; at; at = at.parentElement) {
      const { opacity, position } = getComputedStyle(at);
      alpha *= Number(opacity);
      // On a phone the header scrolls away, but it lies over the page as well
      if (position === "fixed" || at.matches(".lp-header")) fixed = true;
      if (at.dataset.reveal !== undefined && opacity < 0.97) moving = true;
    }
    return { alpha, there: alpha >= 0.05 && fixed === over && !moving };
  };
  // What shows of an element: the window, less what a box that scrolls cuts off
  const frame = (element) => {
    const seen = { left: 0, top: 0, right: width, bottom: height };
    let { position } = getComputedStyle(element);
    for (let at = element.parentElement; at; at = at.parentElement) {
      if (position === "fixed" || at === document.body) break;
      const style = getComputedStyle(at);
      if (position === "absolute" && style.position === "static") continue;
      if (/auto|scroll/.test(style.overflowY)) {
        const { left, top, right, bottom } = at.getBoundingClientRect();
        seen.left = Math.max(seen.left, Math.ceil(left));
        seen.top = Math.max(seen.top, Math.ceil(top));
        seen.right = Math.min(seen.right, Math.floor(right));
        seen.bottom = Math.min(seen.bottom, Math.floor(bottom));
      }
      position = style.position;
    }
    return seen;
  };
  const cut = (r, seen) => ({
    left: Math.max(seen.left, Math.floor(r.left)),
    top: Math.max(seen.top, Math.floor(r.top)),
    right: Math.min(seen.right, Math.ceil(r.right)),
    bottom: Math.min(seen.bottom, Math.ceil(r.bottom)),
  });
  // What is cut off by its edge is whole at the next stop
  const whole = ({ top, bottom }, seen) =>
    Math.max(seen.top - top, bottom - seen.bottom, 0) < (bottom - top) * 0.3;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.data.trim();
    const element = node.parentElement;
    // Stars and arrows between the words say nothing
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    if (element.closest("script, style, noscript, title, option")) continue;
    if (within && !element.closest(within)) continue;
    if (!element.checkVisibility({ visibilityProperty: true })) continue;
    if (element.closest(".toolbox-sr-only, :disabled")) continue;
    if (element.getBoundingClientRect().width < 3) continue; // read out only
    const style = getComputedStyle(element);
    const { alpha, there } = look(element);
    if (!there) continue;
    // A gradient cut to the shape of its letters is taken away as one. Its halo
    // is a filter, as a shadow would lie over it, and stays: it is part of what
    // is behind them. A hard shadow is a side of the letters, as below
    if (style.backgroundClip.includes("text")) {
      const [halo] = style.filter.match(/rgb[^)]*\)(?= 0px 0px)/) ?? ["#0000"];
      element.dataset.clip = "";
      element.style.setProperty("--clip", halo);
      if (style.filter.endsWith(" 0px)")) element.style.filter = "none";
    }
    range.selectNodeContents(node);
    const seen = frame(element);
    const rects = [...range.getClientRects()]
      .filter((r) => whole(r, seen))
      .map((r) => cut(r, seen))
      .filter((r) => r.right - r.left > 2 && r.bottom - r.top > 4);
    if (!rects.length) continue;
    // The sides of thick letters are part of the letters, not their background
    const shades = style.textShadow.split(/,\s*(?=[a-z])/);
    const soft = shades.filter((one) => !/ 0px$/.test(one));
    if (soft.length < shades.length)
      element.style.setProperty(
        "text-shadow",
        soft.join(", ") || "none",
        "important",
      );
    const size = parseFloat(style.fontSize);
    texts.push({
      text: text.slice(0, 40),
      name: name(element),
      color: style.color,
      alpha,
      large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700),
      size,
      // Filled with something else than a colour: read off the picture
      painted:
        style.webkitTextFillColor !== style.color ||
        /^rgba\(.*, 0\)$|\/ 0\)$/.test(style.color),
      rects,
    });
  }
  // A control that shows neither words nor a picture is known by its icon
  for (const control of document.querySelectorAll("a[href], button, summary")) {
    if (within && !control.closest(within)) continue;
    if (!control.checkVisibility({ visibilityProperty: true })) continue;
    if (control.closest(":disabled, [aria-hidden=true]")) continue;
    if (!look(control).there) continue;
    const seen = frame(control);
    if (!whole(control.getBoundingClientRect(), seen)) continue;
    if (control.querySelector("img")) continue;
    const icons = control.querySelectorAll("svg");
    const inside = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
    let words = false;
    let signs = false; // an arrow or a cross, set as a letter
    while (inside.nextNode()) {
      const { data, parentElement } = inside.currentNode;
      if (!data.trim() || parentElement.closest(".toolbox-sr-only, svg"))
        continue;
      range.selectNodeContents(inside.currentNode);
      if (range.getBoundingClientRect().width < 3) continue;
      if (parentElement.getBoundingClientRect().width < 3) continue;
      if (/[\p{L}\p{N}]/u.test(data)) words = true;
      else signs = true;
    }
    const rect = cut(control.getBoundingClientRect(), seen);
    const [wide, high] = [rect.right - rect.left, rect.bottom - rect.top];
    if (words || (!icons.length && !signs) || wide < 12 || high < 12) continue;
    for (const icon of icons) icon.dataset.icon = "";
    texts.push({
      text: (control.getAttribute("aria-label") ?? control.textContent)
        .trim()
        .slice(0, 40),
      name: `${name(control)} (icon)`,
      color: "#000",
      alpha: 1,
      large: true,
      size: wide,
      painted: true,
      rects: [rect],
    });
  }
  // The plus or minus of a question that unfolds: neither a letter nor an svg
  for (const sign of document.querySelectorAll("summary > span:empty")) {
    if (within && !sign.closest(within)) continue;
    if (!sign.checkVisibility({ visibilityProperty: true })) continue;
    const rect = cut(sign.getBoundingClientRect(), frame(sign));
    if (rect.right - rect.left < 8 || rect.bottom - rect.top < 8) continue;
    sign.dataset.icon = "";
    texts.push({
      text: sign.parentElement.textContent.trim().slice(0, 40),
      name: `${name(sign)} (icon)`,
      color: "#000",
      alpha: 1,
      large: true,
      size: rect.right - rect.left,
      painted: true,
      rects: [rect],
    });
  }
  return texts;
}

// In a page of our own: the two pictures compared
export async function compare([before, after, texts, scale]) {
  const load = async (data) => {
    const bitmap = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const { width, height } = bitmap;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    return context.getImageData(0, 0, width, height);
  };
  const [shown, bare] = await Promise.all([load(before), load(after)]);
  const line = new Float64Array(256).map((_, i) => {
    const v = i / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const light = (r, g, b) =>
    0.2126 * line[Math.round(r)] +
    0.7152 * line[Math.round(g)] +
    0.0722 * line[Math.round(b)];
  const paint = new OffscreenCanvas(1, 1).getContext("2d");
  const parse = (color) => {
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = color;
    paint.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const { width, height } = shown;
  const found = [];
  for (const item of texts) {
    const [r, g, b, a] = parse(item.color);
    const alpha = a * item.alpha;
    const ratios = [];
    // The same letter by letter, more or less: a moon or a stripe behind one of
    // them is lost in the whole
    const letterwise = [];
    const long = Math.max(12, item.size * 0.7 * scale);
    let letters = 0;
    for (const rect of item.rects) {
      const x0 = Math.max(2, Math.round(rect.left * scale));
      const x1 = Math.min(width - 2, Math.round(rect.right * scale));
      const y0 = Math.max(2, Math.round(rect.top * scale));
      const y1 = Math.min(height - 2, Math.round(rect.bottom * scale));
      const wide = x1 - x0;
      const parts = Math.max(1, Math.round(wide / long));
      const pieces = Array.from({ length: parts }, () => []);
      const mask = new Uint8Array(Math.max(0, wide * (y1 - y0)));
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          const change = Math.max(
            Math.abs(shown.data[i] - bare.data[i]),
            Math.abs(shown.data[i + 1] - bare.data[i + 1]),
            Math.abs(shown.data[i + 2] - bare.data[i + 2]),
          );
          if (change > 20) {
            mask[(y - y0) * wide + x - x0] = 1;
            letters++;
          }
        }
      // The letters and one pixel around them
      for (let y = 1; y < y1 - y0 - 1; y++)
        for (let x = 1; x < wide - 1; x++) {
          const k = y * wide + x;
          if (
            !(
              mask[k] ||
              mask[k - 1] ||
              mask[k + 1] ||
              mask[k - wide] ||
              mask[k + wide]
            )
          )
            continue;
          const i = ((y + y0) * width + x + x0) * 4;
          const [R, G, B] = [bare.data[i], bare.data[i + 1], bare.data[i + 2]];
          const back = light(R, G, B);
          const front = item.painted
            ? light(shown.data[i], shown.data[i + 1], shown.data[i + 2])
            : light(
                r * alpha + R * (1 - alpha),
                g * alpha + G * (1 - alpha),
                b * alpha + B * (1 - alpha),
              );
          if (item.painted && !mask[k]) continue;
          const ratio =
            (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
          ratios.push(ratio);
          pieces[Math.floor((x / wide) * parts)].push(ratio);
        }
      letterwise.push(...pieces.filter((piece) => piece.length > 40));
    }
    const area = item.rects.reduce(
      (sum, q) => sum + (q.right - q.left) * (q.bottom - q.top) * scale ** 2,
      0,
    );
    if (letters < area * 0.004 || !ratios.length) {
      // Covered by something else, cut off by the edge of the window, or it
      // cannot be told from its background
      found.push({ ...item, rects: item.rects[0], ratio: null });
      continue;
    }
    // The worst twentieth is what counts (of a letter or two that is a pixel of
    // chance), and the worst third of each letter; painted letters fade at
    // their edge
    const least = (list, share) =>
      list.sort((one, other) => one - other)[
        Math.floor(list.length * (item.painted ? 0.5 : share))
      ];
    found.push({
      ...item,
      rects: item.rects[0],
      ratio: Math.min(
        least(ratios, ratios.length < 240 ? 0.15 : 0.05),
        ...letterwise.map((piece) => least(piece, 0.33)),
      ),
      middle: ratios[Math.floor(ratios.length / 2)],
    });
  }
  return found;
}

// How much of the room around some words is taken by what stands behind them:
// 5 px on every side of each letter, against all the pictures at once. A
// picture is one photo on a clear ground (nothingBut), or two of a scene: with
// everything in it, and its sky alone.
export async function taken([words, pictures]) {
  const load = async (data) => {
    const url = `data:image/png;base64,${data}`;
    const image = await createImageBitmap(await (await fetch(url)).blob());
    const { width, height } = image;
    const canvas = new OffscreenCanvas(width, height).getContext("2d");
    canvas.drawImage(image, 0, 0);
    return canvas.getImageData(0, 0, width, height);
  };
  const letters = await load(words);
  const { width, height } = letters;
  const there = new Uint8Array(width * height).fill(1);
  for (const [shown, sky] of pictures) {
    const { data } = await load(shown);
    const empty = sky && (await load(sky)).data;
    for (let i = 0; i < there.length; i++) {
      const at = i * 4;
      const seen = empty
        ? [at, at + 1, at + 2].some((c) => Math.abs(data[c] - empty[c]) > 26)
        : data[at + 3] > 90;
      if (!seen) there[i] = 0;
    }
  }
  const room = new Uint8Array(width * height);
  for (let i = 0; i < room.length; i++) {
    if (letters.data[i * 4 + 3] <= 90) continue;
    const [x, y] = [i % width, Math.floor(i / width)];
    for (let v = Math.max(0, y - 5); v <= Math.min(height - 1, y + 5); v++)
      room.fill(
        1,
        v * width + Math.max(0, x - 5),
        v * width + Math.min(width - 1, x + 5) + 1,
      );
  }
  let all = 0;
  let hit = 0;
  for (let i = 0; i < room.length; i++) {
    all += room[i];
    hit += room[i] & there[i];
  }
  return hit / all;
}

// One part of the page by itself, its letters filled whatever they are cut from
export const nothingBut = (part) => `*, *::before, *::after {
  visibility: hidden !important;
  animation: none !important;
  transition: none !important;
  background: none !important;
  box-shadow: none !important;
  text-shadow: none !important;
  filter: none !important;
  -webkit-text-fill-color: #000 !important;
}
${part}, ${part} * { visibility: visible !important }`;

// Nothing fixed lies over the rest of the page while that is read
export const nothingOver = `.lp-header, .motion-toggle, .lang-landed, .lang-offer,
  .lp-cursor { visibility: hidden !important }`;

// Underlines go with the letters, whether they are drawn as one or as a border
export const lettersOff = `*, *::before, *::after {
  -webkit-text-fill-color: transparent !important;
  -webkit-text-stroke-color: transparent !important;
  text-decoration-color: transparent !important;
  text-emphasis-color: transparent !important;
}
a { border-color: transparent !important }
[data-icon] { visibility: hidden !important }
[data-clip] {
  background-image: linear-gradient(var(--clip), var(--clip)) !important;
}
svg text { fill: transparent !important; stroke: transparent !important }`;
