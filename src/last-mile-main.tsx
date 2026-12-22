import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { startAnalytics } from "./analytics";
import LastMile from "./LastMile";
import "./palette.css";
import "./toolbox.css";
import "./lastMile.css";
import "./i18n.css";
import "./travel.css";
import "./access.css";
import "./craft.css";

// 「我的人生最後一哩路」(/last-mile/), prerendered like the other pages.
const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <LastMile />
  </StrictMode>
);
if (container.hasChildNodes()) hydrateRoot(container, app);
else createRoot(container).render(app);
startAnalytics();
