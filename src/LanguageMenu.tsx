import { useEffect, useRef, useState } from "react";
import { track } from "./analytics";
import { language, t } from "./i18n";
import { languages, languageStore } from "./languages";
import type { Language } from "./languages";

const base = import.meta.env.BASE_URL;

// Said in the language on offer, not the one of the page
const offers: Record<string, string> = {
  "zh-Hant": "用繁體中文瀏覽",
  "zh-Hans": "用简体中文浏览",
  en: "View in English",
  ja: "日本語で見る",
  ko: "한국어로 보기",
  fr: "Voir en français",
  de: "Auf Deutsch ansehen",
  es: "Ver en español",
  pt: "Ver em português",
  ru: "Смотреть на русском",
  ar: "العرض بالعربية",
  vi: "Xem bằng tiếng Việt",
  th: "ดูเป็นภาษาไทย",
  id: "Lihat dalam bahasa Indonesia",
};

// Remembered, so the automatic choice (languages.ts) never overrules theirs
function remember(id: string) {
  try {
    window.localStorage.setItem(languageStore, id);
  } catch {
    // Private mode or blocked storage: the address still keeps the language.
  }
}

function Globe() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z" />
    </svg>
  );
}

// The same page in every language, as real links: they work without
// JavaScript and lead crawlers to each version. `page` is its address below
// the language ("" for the homepage).
export function LanguageMenu({ page }: { page: string }) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [offer, setOffer] = useState<Language | null>(null);

  useEffect(() => {
    const best = window.__bestLanguage;
    if (best && best !== language.id)
      setOffer(languages.find((item) => item.id === best) ?? null);
  }, []);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const close = (event: Event) => {
      if (!menu.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        menu.open = false;
        menu.querySelector("summary")?.focus();
      } else if (!menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const href = (item: Language) => `${base}${item.path}${page}`;
  // Keeps the place on the page and the chosen category
  const go =
    (item: Language) => (event: { currentTarget: HTMLAnchorElement }) => {
      remember(item.id);
      track(`language/${item.id}`, `切換語言：${item.name}`);
      event.currentTarget.href = `${href(item)}${window.location.search}${window.location.hash}`;
    };

  return (
    <>
      <details className="lang" ref={menuRef}>
        <summary aria-label={t("選擇語言（目前：{0}）", language.name)}>
          <Globe />
          <span>{language.name}</span>
        </summary>
        <ul>
          {languages.map((item) => (
            <li key={item.id}>
              <a
                href={href(item)}
                lang={item.id}
                hrefLang={item.id}
                dir={item.dir ?? "ltr"}
                aria-current={item.id === language.id ? "true" : undefined}
                onClick={go(item)}
              >
                {item.name}
              </a>
            </li>
          ))}
        </ul>
      </details>
      {offer && (
        <div className="lang-offer" lang={offer.id} dir={offer.dir ?? "ltr"}>
          <Globe />
          <a href={href(offer)} hrefLang={offer.id} onClick={go(offer)}>
            {offers[offer.id]}
          </a>
          <button
            type="button"
            aria-label={t("維持目前的語言")}
            lang={language.id}
            onClick={() => {
              remember(language.id);
              setOffer(null);
            }}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
