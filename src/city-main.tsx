import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { startAnalytics } from "./analytics";
import City from "./City";
import "./palette.css";
import "./toolbox.css";
import "./lastMile.css";
import "./city.css";
import "./i18n.css";
import "./travel.css";
import "./access.css";
import "./craft.css";

// 「LAI CITY」(/city/), prerendered like the other pages.
const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <City />
  </StrictMode>
);
if (container.hasChildNodes()) hydrateRoot(container, app);
else createRoot(container).render(app);
startAnalytics();
