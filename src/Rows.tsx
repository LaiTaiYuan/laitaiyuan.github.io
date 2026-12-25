import { Children, Fragment } from "react";
import type { ReactNode } from "react";
import { gap, language } from "./i18n";

// A heading in rows, one per child. Each is a block of its own: browsers even
// out the words of a row that needs more than one line, which they don't in a
// text with line breaks. A language that has said a row's words in the row
// before leaves it empty.
export function Rows({ children }: { children: ReactNode }) {
  return Children.map(children, (row, index) =>
    row === "" ? null : (
      <Fragment key={index}>
        {index > 0 && gap}
        <span className="lp-row">{row}</span>
      </Fragment>
    ),
  );
}

// Words too long for a narrow column, cut where a line may end inside them. Some
// browsers can't hyphenate (hyphens: auto in i18n.css) and would tear a word
// apart anywhere.
const longWords: Record<string, string> = {
  de: "ausge|zeichnet Bewertungs|erfahrung mütterlicher|seits väterlicher|seits Schul|freunde Studien|freunde Wirtschafts|informatik",
  es: "herra|mientas",
  fr: "univer|sité",
  pt: "ferra|mentas",
  ru: "Продол|жение универси|тету",
};
const cuts = (longWords[language.id] ?? "").split(" ");

// A text without a pause, with a zero-width space where a line may end all the
// same, or a long word with a soft hyphen there. The styles put them there (.soft
// in i18n.css): neither a copy of the text has them nor what a screen reader and
// voice control go by. For those, a <wbr> would be a space: "Family Fin Health".
export function Soft({ children }: { children: string }) {
  let text = children;
  for (const word of cuts)
    text = text.replace(word.replace(/\|/g, ""), word.replace(/\|/g, "\u00ad"));
  // A long word, and what a no-break space ties to it, moves to the next line in
  // one piece where that has room for it
  return text.split(/([^ ]*\u00ad[^ ]*)/).map((part, index) =>
    index % 2 ? (
      <span className="kept" key={part}>
        {ended(part)}
      </span>
    ) : (
      <Fragment key={index}>{ended(part)}</Fragment>
    ),
  );
}
const ended = (text: string) =>
  text.split(/([\u200b\u00ad])/).map((part, index, parts) => {
    if (index % 2) return null;
    if (index === parts.length - 1) return part;
    const hyphen = parts[index + 1] === "\u00ad";
    return (
      <span className={hyphen ? "soft is-hyphen" : "soft"} key={index}>
        {part}
      </span>
    );
  });

// Words that share a line as long as it has room for both: the translation has
// a no-break space between them. That alone would tear the second one apart.
export function Kept({ children }: { children: string }) {
  return children.split(/(\S+\u00a0[^ ]+)/).map((part, index) =>
    index % 2 ? (
      <span className="kept" key={part}>
        {part.replace(/\u00a0/g, " ")}
      </span>
    ) : (
      part
    ),
  );
}

// A name that is several words in one, like FamilyFinHealth: where it has no
// room on its line it ends between two of them, not in the middle of one.
export function Name({ children }: { children: string }) {
  return <Soft>{children.replace(/([a-z])([A-Z])/g, "$1\u200b$2")}</Soft>;
}

// Names with a dot between them. One that has to move to the next line leaves
// its dot behind: a line that starts with a dot looks like a list.
export function Dotted({ children }: { children: string }) {
  const parts = children.split(/(\s*[·・]\s*)/);
  return (
    <span className="dotted">
      <span>
        {parts.map((part, index) =>
          index % 2 ? null : (
            <span className="dotted-part" key={part}>
              {index > 0 && (
                <span className="dotted-dot">
                  {parts[index - 1].replace("\u00a0", " ")}
                </span>
              )}
              <Soft>{part}</Soft>
            </span>
          ),
        )}
      </span>
    </span>
  );
}
