import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { startAnalytics } from "./analytics";
import Card from "./Card";
import "./toolbox.css";
import "./portfolio.css";
import "./businessCard.css";
import "./card.css";

// /card/: Leonard's business card, prerendered like the other pages.
if ("IntersectionObserver" in window) {
  document.documentElement.classList.add("tb-js");
}

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <Card />
  </StrictMode>
);
if (container.hasChildNodes()) hydrateRoot(container, app);
else createRoot(container).render(app);
startAnalytics();
