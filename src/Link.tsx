import { isValidElement } from "react";
import type { ComponentProps, ReactNode } from "react";
import { t } from "./i18n";

// What a screen reader would say of it
function wordsOf(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(wordsOf).join("");
  if (isValidElement<ComponentProps<"img">>(node)) {
    const { alt, children, "aria-hidden": hidden } = node.props;
    return hidden ? "" : (alt ?? wordsOf(children));
  }
  return typeof node === "string" || typeof node === "number"
    ? `${node}`.replace(/\u200b/g, "")
    : "";
}

// Every link of the site. Taiwan's 網站無障礙規範 asks for a title on each link
// next to something else (HM1240401C): it holds the words of the link, or only
// the ones that matter where they are many. A link that opens a new tab (`out`)
// says so, to those who point at it and to those who listen. It is on a line of
// its own there, as in the link itself: a browser passes a title over that says
// what the link says already, and it is not read out twice.
export function Link({
  out,
  title,
  children,
  "aria-label": label,
  ...rest
}: ComponentProps<"a"> & { out?: boolean }) {
  const elsewhere = out ? t("（另開分頁）") : "";
  const words = [title ?? label ?? wordsOf(children), elsewhere].map((part) =>
    part.replace(/ +/g, " ").trim(),
  );
  return (
    <a
      {...rest}
      {...(out && { target: "_blank", rel: "noopener noreferrer" })}
      aria-label={label && label + elsewhere}
      title={words.join("\n").trim()}
    >
      {children}
      {out && <span className="toolbox-sr-only">{elsewhere}</span>}
    </a>
  );
}
