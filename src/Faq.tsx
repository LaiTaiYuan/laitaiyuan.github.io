import { faqs } from "./data/faq";
import { english, withNames } from "./foreign";
import { t } from "./i18n";
import { Rows } from "./Rows";

// Questions and answers in native <details>: all of it is in the HTML, opens
// without JavaScript and can be found with the browser's own page search.
export function FaqSection() {
  return (
    <section
      className="lp-section lp-press lp-faq"
      id="faq"
      aria-labelledby="faq-title"
      data-sky="#0a3fc0 #5b2bd0"
    >
      <div className="lp-container lp-faq-grid">
        <div data-reveal="flip">
          <p className="lp-eyebrow" lang={english}>
            FAQ
          </p>
          <h2 id="faq-title">
            <Rows>
              {withNames(t("關於賴泰元，"))}
              {t("大家常問的事")}
            </Rows>
          </h2>
        </div>
        <div className="lp-faq-list uv-slab" data-reveal="scale">
          {faqs.map((faq, index) => (
            <details key={faq.question} open={index === 0}>
              <summary>
                <h3>{withNames(faq.question)}</h3>
                <span className="lp-faq-mark" aria-hidden="true" />
              </summary>
              <p>{withNames(faq.answer)}</p>
              <a
                href={faq.link.href}
                {...(faq.link.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {faq.link.label}
                {faq.link.external && (
                  <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
                )}{" "}
                <span className="lp-faq-go" aria-hidden="true">
                  →
                </span>
              </a>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
