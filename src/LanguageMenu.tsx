import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { arrive, nextStop, place, placeOf, timeAt } from "./data/places";
import { language, t } from "./i18n";
import { languages } from "./languages";
import type { Language } from "./languages";
import { Link } from "./Link";
import { remember, trip, worldImage } from "./travel";

// Said in the language on offer, not the one of the page
const offers: Record<string, string> = {
  "zh-Hant": "用繁體中文瀏覽",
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

// Letters in the longest word of the city, for the size of its stamp
const cityLetters = Math.max(
  ...place.city.split(" ").map((word) => [...word].length),
);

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

// "Next stop: 東京", a link to the next city without a stamp. The name is in
// that city's language, and says so to screen readers.
export function NextStop({
  stamps,
  page,
  top,
  children,
}: {
  stamps: readonly string[];
  page: string;
  top?: boolean;
  children?: ReactNode;
}) {
  const next = nextStop(stamps);
  const [before, after] = t("下一站：{0}").split("{0}");
  return (
    <Link {...trip(next, page, top)}>
      <span>
        {before}
        <span lang={next.id}>{placeOf(next).city}</span>
        {after}
      </span>
      {children}
    </Link>
  );
}

// The same page in every language, as real links: they work without
// JavaScript and lead crawlers to each version. It is a passport as well: in
// each language the lion lives in another city (data/places.ts), and every
// city visited gives a stamp. `page` is the address of the page below the
// language ("" for the homepage).
export function LanguageMenu({ page }: { page: string }) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const [offer, setOffer] = useState<Language | null>(null);
  const [stamps, setStamps] = useState<readonly string[]>([]);
  const [landed, setLanded] = useState(false); // a new stamp is being shown
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const { stamps, fresh } = arrive();
    setStamps(stamps);
    const best = window.__bestLanguage;
    const other =
      best && best !== language.id
        ? languages.find((item) => item.id === best)
        : undefined;
    // Those who came by themselves need no offer to go back
    if (other && stamps.length < 2) setOffer(other);
    else if (fresh) {
      // Whoever has the passport open already sees the stamp there
      const timer = window.setTimeout(
        () => setLanded(!menuRef.current?.open),
        1400,
      );
      return () => window.clearTimeout(timer);
    }
  }, []);

  // The new stamp stays, with no hurry to read it, until it is closed or the
  // visitor goes on: down the page, or by keyboard to what it may cover.
  useEffect(() => {
    const note = noteRef.current;
    if (!landed || !note) return;
    const top = window.scrollY;
    const leave = () => {
      if (Math.abs(window.scrollY - top) > window.innerHeight / 2)
        setLanded(false);
    };
    const pass = ({ target }: FocusEvent) => {
      const where = note.compareDocumentPosition(target as Node);
      if (
        where & Node.DOCUMENT_POSITION_FOLLOWING &&
        !(where & Node.DOCUMENT_POSITION_CONTAINED_BY)
      )
        setLanded(false);
    };
    window.addEventListener("scroll", leave, { passive: true });
    document.addEventListener("focusin", pass);
    return () => {
      window.removeEventListener("scroll", leave);
      document.removeEventListener("focusin", pass);
    };
  }, [landed]);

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
    // The clocks run while the passport is open
    let clock = 0;
    const toggle = () => {
      window.clearInterval(clock);
      if (!menu.open) return;
      setLanded(false);
      setNow(new Date());
      clock = window.setInterval(() => setNow(new Date()), 20000);
    };
    // Tabbing out of it closes it: it lies over what comes next
    const leave = (event: FocusEvent) => {
      if (
        menu.open &&
        event.relatedTarget &&
        !menu.contains(event.relatedTarget as Node)
      )
        menu.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    menu.addEventListener("toggle", toggle);
    menu.addEventListener("focusout", leave);
    return () => {
      window.clearInterval(clock);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      menu.removeEventListener("toggle", toggle);
      menu.removeEventListener("focusout", leave);
    };
  }, []);

  const count = t("已蓋 {0} / {1} 個章", stamps.length, languages.length);
  const full = stamps.length === languages.length;
  const invitation = full
    ? t("每座城市的章都蓋滿了，你就是環遊世界的獅子王！")
    : t("換一種語言，獅子就搬去那座城市。");

  return (
    <>
      <details className="lang" ref={menuRef}>
        <summary aria-label={`${language.name} · ${t("選擇語言")}`}>
          <Globe />
          <span>{language.name}</span>
        </summary>
        <div className={full ? "lang-book is-full" : "lang-book"}>
          <p className="lang-title">
            <strong>{t("環遊世界護照")}</strong>
            <span>{count}</span>
          </p>
          <ul>
            {languages.map((item) => {
              const { city } = placeOf(item);
              const been = stamps.includes(item.id);
              return (
                <li key={item.id}>
                  <Link
                    {...trip(item, page)}
                    title={item.name}
                    lang={item.id}
                    dir={item.dir ?? "ltr"}
                    aria-current={item.id === language.id ? "true" : undefined}
                  >
                    <img
                      src={worldImage(item.id, "-small")}
                      alt=""
                      width="144"
                      height="144"
                      loading="lazy"
                      decoding="async"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="lang-name">
                      <b>{item.name}</b>
                      <span>
                        {/* A space on its own gets lost in the link's name */}
                        {`${city} `}
                        {now && <time>{timeAt(item, now)}</time>}
                      </span>
                    </span>
                    {been && (
                      <span className="lang-stamp" lang={language.id}>
                        <span className="toolbox-sr-only">{t("已蓋章")}</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="lang-hint">{invitation}</p>
        </div>
      </details>
      <div
        className={landed ? "lang-landed is-on" : "lang-landed"}
        ref={noteRef}
      >
        <p role="status">
          {landed && (
            <>
              <b>{t("{0}的入境章，蓋好了！", place.city)}</b>{" "}
              <span>
                {stamps.length < 2 || full ? invitation : `${count}${t("。")}`}
              </span>
            </>
          )}
        </p>
        {landed && (
          <>
            <span
              className="lang-seal"
              style={{ "--letters": cityLetters } as CSSProperties}
              aria-hidden="true"
            >
              {place.city}
            </span>
            <span className="lang-landed-go">
              {!full && <NextStop stamps={stamps} page={page} />}
              <button type="button" onClick={() => setLanded(false)}>
                {t("收起")}
              </button>
            </span>
          </>
        )}
      </div>
      {offer && (
        <div className="lang-offer" lang={offer.id} dir={offer.dir ?? "ltr"}>
          <Globe />
          <Link {...trip(offer, page)}>{offers[offer.id]}</Link>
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
