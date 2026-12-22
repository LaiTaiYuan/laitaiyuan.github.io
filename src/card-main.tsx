import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { startAnalytics } from "./analytics";
import Card from "./Card";
import "./palette.css";
import "./toolbox.css";
import "./portfolio.css";
import "./night.css";
import "./card3d.css";
import "./card.css";
import "./i18n.css";
import "./travel.css";
import "./access.css";
import "./craft.css";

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
