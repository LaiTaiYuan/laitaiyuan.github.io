import { Children, Fragment } from "react";
import type { ReactNode } from "react";
import { gap } from "./i18n";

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

// A text without a pause, with a zero-width space where a line may end all the
// same. The styles put it there (.soft in i18n.css): neither a copy of the text
// has it nor what a screen reader and voice control go by. For those, a <wbr>
// would be a space: "Family Fin Health".
export function Soft({ children }: { children: string }) {
  const parts = children.split("\u200b");
  const last = parts.pop();
  return (
    <>
      {parts.map((part, index) => (
        <span className="soft" key={index}>
          {part}
        </span>
      ))}
      {last}
    </>
  );
}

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
