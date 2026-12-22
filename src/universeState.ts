import { createContext, useContext } from "react";
import { createLionMind } from "./lionMind";
import type { LionMind } from "./lionMind";

// Which homepage the visitor is looking at (src/Universe.tsx decides):
// - pending: the plain page, while the 3D world loads behind it
// - live: the WebGL world draws the lion, the works and every other exhibit
// - off: no WebGL, a software renderer or reduced motion; the plain page
//   stays, with the lighter 2D effects it is allowed to run
export type WorldStatus = "pending" | "live" | "off";
export type WorldState = { status: WorldStatus; mind: LionMind };

export const WorldContext = createContext<WorldState>({
  status: "off",
  mind: createLionMind(),
});
export const useWorld = () => useContext(WorldContext);
