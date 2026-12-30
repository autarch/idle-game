import type { PanelDef } from "../types";
import { LogPanel } from "./LogPanel";
import { SavePanel } from "./SavePanel";

export const sharedPanels: readonly PanelDef[] = [
  { id: "log", area: "feed", visibleWhen: () => true, Component: LogPanel },
  { id: "save", area: "footer", visibleWhen: () => true, Component: SavePanel },
];
