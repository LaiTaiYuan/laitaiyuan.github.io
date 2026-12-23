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
// same: it becomes an element, so that a copy of the text does not have it.
export function Soft({ children }: { children: string }) {
  return children.split("\u200b").map((part, index) => (
    <Fragment key={part}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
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
