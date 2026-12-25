// What a machine looks for at levels A and AA of Taiwan's 網站無障礙規範 (in
// force since 2026-11-30, on WCAG 2.2), taken as literally as it does. axe-core
// knows far more, but not these: a title on every link, no letters in px. Each
// fault begins with the code of the rule it breaks:
// https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032097/ch05/type2/gov87/num11/Eg.pdf
const single =
  /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
const emoji = /\p{Emoji_Presentation}|\p{Emoji}\uFE0F/u;

export function codes(html) {
  const faults = [];
  const labels = new Set(
    [...html.matchAll(/ for="([^"]*)"/g)].map((m) => m[1]),
  );
  const root = { name: "", has: {}, words: "", links: 0 };
  const open = [root];
  let level = 0;
  const inside = (name) => open.some((element) => element.name === name);
  for (const [tag, end, name, attributes, text] of html
    .replace(/<!--.*?-->|<(script|style|noscript)\b.*?<\/\1>/gs, "")
    .matchAll(/<(\/?)([a-z][\w-]*)\b((?:"[^"]*"|[^>"])*)>|([^<]+)/gi)) {
    const about = (tag + (open.at(-1).has.class ?? "")).slice(0, 150);
    const need = (code, good) => good || faults.push(`${code} ${about}`);
    if (text !== undefined || name === "img") {
      const words = text ?? / alt="([^"]*)"/.exec(attributes)?.[1] ?? "";
      for (const element of open) element.words += words;
      if (words.trim()) open.at(-1).last = undefined;
      need(
        "HM1110103C",
        !emoji.test(words) || open.some(({ has }) => has.title),
      );
      if (text !== undefined) continue;
    }
    if (end) {
      while (open.length > 1) {
        const { name: closed, has, words, links, legend } = open.pop();
        if (closed === "a")
          need("HM1240401C", words.trim() && has.title?.trim());
        if (closed === "title") need("HM1240200C", words.trim());
        if (closed === "fieldset") need("HM1130105C", legend);
        need("HM1240102C", links < 3 || closed === "nav" || inside("nav"));
        if (closed === name) break;
      }
      continue;
    }
    const has = Object.fromEntries(
      [...attributes.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map((m) => [
        m[1],
        m[2] ?? "",
      ]),
    );
    const parent = open.at(-1);
    if (name === "a") {
      need("HM1240400C", !has.href || parent.last !== has.href);
      parent.links++;
    }
    parent.last = name === "a" ? has.href : undefined;
    if (name === "html") need("HM1310100C", has.lang);
    if (name === "legend") parent.legend = true;
    if (name === "iframe") need("HM1410201C", has.title);
    if (name === "th") need("HM1130101C", has.scope);
    if (/^(img|area)$/.test(name) || has.type === "image")
      need("HM1110100C", has.alt !== undefined);
    if (name === "img") need("HM1110106C", has.alt || !has.title);
    if (/^(object|embed)$/.test(name)) need("HM1110105C", has.title);
    if (/^(input|select|textarea)$/.test(name) && has.type !== "hidden")
      need("HM1130104C", has.title || labels.has(has.id) || inside("label"));
    if (/^h[1-6]$/.test(name)) {
      need("HM1130100C", name[1] <= level + 1);
      level = Number(name[1]);
    }
    if (!single.test(name)) open.push({ name, has, words: "", links: 0 });
  }
  return faults;
}

// Letters measured in anything that does not follow the size set in the browser
export const sizes = (css) =>
  [
    ...css.matchAll(/font(?:-size)?:[^;}]*?[\d.](?:px|pt|pc|cm|mm|in|q)\b/gi),
  ].map(([rule]) => `CS2140401C ${rule}`);
