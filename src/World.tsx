import { useEffect, useState } from "react";
import { place, placeOf, readStamps, timeAt } from "./data/places";
import { english } from "./foreign";
import { gap, language, t } from "./i18n";
import { NextStop } from "./LanguageMenu";
import { Link } from "./Link";
import { Rows } from "./Rows";
import { languages } from "./languages";
import { trip, worldImage } from "./travel";

// The lion's tour of the world on the homepage: where it is right now, and a
// wall of postcards from every city it has a desk in (data/places.ts).

export function Whereabouts() {
  const [now, setNow] = useState("");
  const [stamps, setStamps] = useState<readonly string[]>([]);
  useEffect(() => {
    setStamps(readStamps());
    const update = () => setNow(timeAt(language, new Date()));
    update();
    const timer = window.setInterval(update, 20000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <p className="lp-where">
      <span>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5C4.5 15 12 22 12 22s7.5-7 7.5-12.5A7.5 7.5 0 0 0 12 2Zm0 10.3a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z" />
        </svg>
        {place.here}
        {now && <time>{now}</time>}
      </span>
      {gap}
      <NextStop stamps={stamps} page="" top>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.5 3.2c-.9-.9-2.5-.8-3.5.2l-3.7 3.7L5 4.6 3.3 6.3l7.7 4-3.6 3.7-2.9-.4L3 15l3.6 2.3L8.9 21l1.5-1.5-.4-2.9 3.6-3.6 4 7.7 1.7-1.7-2.5-9.3 3.7-3.7c1-1 1.1-1.9 1-2.8Z" />
        </svg>
      </NextStop>
    </p>
  );
}

export function PostcardsSection() {
  const [stamps, setStamps] = useState<readonly string[]>([]);
  useEffect(() => setStamps(readStamps()), []);
  return (
    <section
      className="lp-section lp-world"
      id="world"
      aria-labelledby="world-title"
      data-sky="#0a7f9a #7a1fd0"
    >
      <div className="lp-container">
        <div className="lp-section-heading">
          <div data-reveal="flip">
            <p className="lp-eyebrow" lang={english}>
              AROUND THE WORLD
            </p>
            <h2 id="world-title">
              <Rows>
                {t("換一座城市，")}
                {t("整個網站跟著搬家。")}
              </Rows>
            </h2>
          </div>
          <p data-reveal="">
            {t(
              "獅子帶著同一張工作桌環遊世界。點一張明信片，風景、衣服、字體、音樂和笑話，都會換成當地的樣子。",
            )}
          </p>
        </div>
        <ul className="lp-postcards">
          {languages.map((item) => {
            const here = item.id === language.id;
            return (
              <li key={item.id} data-reveal="">
                <Link
                  {...trip(item, "", true)}
                  title={placeOf(item).city}
                  aria-current={here ? "true" : undefined}
                  lang={item.id}
                  dir={item.dir ?? "ltr"}
                >
                  <img
                    src={worldImage(item.id, "-card")}
                    alt=""
                    width="360"
                    height="450"
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="lp-postcard-name">
                    <b>{placeOf(item).city}</b>
                    <span>{item.name}</span>
                  </span>
                  {here ? (
                    <span className="lp-postcard-here" lang={language.id}>
                      {t("獅子在這裡")}
                    </span>
                  ) : (
                    stamps.includes(item.id) && (
                      <span className="lang-stamp" lang={language.id}>
                        <span className="toolbox-sr-only">{t("已蓋章")}</span>
                      </span>
                    )
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
