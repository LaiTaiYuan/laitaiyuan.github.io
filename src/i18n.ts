// The site in more than one language. The Traditional Chinese written in the
// source is the original and its own key: t("作品") returns the translation
// from src/locales/<id>.json, or the Chinese itself on the Chinese pages.
//
// A page is in one language from start to end. scripts/prerender.mjs renders
// every page once per language (/ is Traditional Chinese, /en/, /ja/… the
// rest) and puts the page's messages in a small script that runs before the
// app, so t() can be called anywhere, module constants included, and the
// Chinese pages download no translations at all.
import { languages } from "./languages";
import type { Language } from "./languages";

type Messages = Readonly<Record<string, string>>;

declare global {
  var __i18n: { lang: string; messages: Messages } | undefined;
}

const loaded = globalThis.__i18n;

export const language: Language =
  languages.find((item) => item.id === loaded?.lang) ?? languages[0];

const messages: Messages = loaded?.messages ?? {};

// {0}, {1}… in the text are filled with the values that follow it.
export function t(text: string, ...values: (string | number)[]) {
  const message = messages[text] ?? text;
  return values.length
    ? message.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)]))
    : message;
}

// Between two sentences that stand side by side: a space, except in languages
// that write without them.
export const gap = /^(zh|ja|th)/.test(language.id) ? null : " ";

// t(), for every text in a piece of data.
export function tAll<T>(value: T): T {
  if (typeof value === "string") return t(value) as T;
  if (Array.isArray(value)) return value.map(tAll) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, tAll(item)]),
    ) as T;
  return value;
}

// The Chinese behind a translation. Analytics names things with it, so one
// button is one line in the dashboard whatever language it was pressed in.
let sources: Map<string, string> | undefined;
export function source(text: string) {
  sources ??= new Map(
    Object.entries(messages)
      .filter(([, message]) => message)
      .map(([key, message]) => [message.trim(), key]),
  );
  return sources.get(text.trim()) ?? text;
}

// Links to the site's own pages stay in the visitor's language; images and
// other files are shared and keep import.meta.env.BASE_URL.
export const pageBase = `${import.meta.env.BASE_URL}${language.path}`;
