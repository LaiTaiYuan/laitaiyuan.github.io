import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { startAnalytics } from "./analytics";
import Home from "./Home";
import "./palette.css";
import "./toolbox.css";
import "./portfolio.css";
import "./night.css";
import "./islands.css";
import "./universe.css";
import "./card3d.css";
import "./i18n.css";
import "./travel.css";
import "./access.css";
import "./craft.css";

// Belt and braces for the inline script in index.html: mark the page for
// reveal-on-scroll before hydration (see useReveal in motion.ts).
if ("IntersectionObserver" in window) {
  document.documentElement.classList.add("tb-js");
}

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <Home />
  </StrictMode>
);
if (container.hasChildNodes()) hydrateRoot(container, app);
else createRoot(container).render(app);
startAnalytics();
