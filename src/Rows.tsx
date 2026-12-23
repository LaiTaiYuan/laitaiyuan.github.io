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
