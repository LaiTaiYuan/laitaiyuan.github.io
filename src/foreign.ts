// Words in another language than the page's say which one, so that a screen
// reader reads them with the right voice (WCAG 3.1.2): the English on the
// signs of every page, and the names and song titles that stay in Chinese. In
// the middle of a text it is a <bdi>, which none of the styles speak to.
import { createElement, Fragment } from "react";
import type { ReactNode } from "react";
import { language } from "./i18n";

const chinese =
  /([\u3400-\u9fff](?:[\d\s\u3000-\u303f\u3400-\u9fff\uff00-\uffef-]*[\u3400-\u9fff])?)/;
const inChinese = language.id.startsWith("zh");

// lang={english} on what is English on every page
export const english = language.id === "en" ? undefined : "en";

// lang={langOf(title)} on a name or a title, which keeps its own language
export function langOf(title: string) {
  if (!chinese.test(title)) return english;
  return inChinese ? undefined : "zh-Hant";
}

// A sentence with such a name in it. Japanese is left alone: its own words are
// written with the same characters.
export function withNames(text: string): ReactNode {
  if (inChinese || language.id === "ja" || !chinese.test(text)) return text;
  const parts = text
    .split(chinese)
    .map((part, index) =>
      index % 2 ? createElement("bdi", { lang: "zh-Hant" }, part) : part,
    );
  return createElement(Fragment, null, ...parts);
}

// A sign in two languages: the English one next to its translation
export function withEnglish(text: string, sign: string): ReactNode {
  const at = english ? text.indexOf(sign) : -1;
  if (at < 0) return text;
  return createElement(
    Fragment,
    null,
    text.slice(0, at),
    createElement("bdi", { lang: english }, sign),
    text.slice(at + sign.length),
  );
}
