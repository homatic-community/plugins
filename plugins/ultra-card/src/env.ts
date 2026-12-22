// What a module inherits from its row/column/container: space, text style, device, template budget.
import { createContext, useContext } from "react";
import type { Color } from "./color.ts";
import type { Device, Obj } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

export interface TextStyle {
  color?: Color;
  size?: number;
  weight?: "regular" | "medium" | "semibold" | "bold";
  align?: "leading" | "center" | "trailing";
  transform?: string;
  lines?: number;
}

export interface Env {
  /** Width available to this element, in points. */
  width: number;
  /** Whether the element takes the full width (column child) or its own size (inside a horizontal layout). */
  fill: boolean;
  view: { w: number; h: number };
  device: Device;
  s: Strings;
  text: TextStyle;
  /** Config paths of templates allowed to subscribe (the app allows 8 per card). */
  budget: ReadonlySet<string>;
  /** A row or column with its own actions disables its children's actions (like the original). */
  inert: boolean;
  /** Implicit 8 pt module margins of configs before `_config_version` 2. */
  legacyMargins: boolean;
  root: Obj;
  language: string;
  uses24h: boolean;
}

export const EnvContext = createContext<Env>({
  width: 358, fill: true, view: { w: 390, h: 844 }, device: "mobile", s: strings("en"), text: {}, budget: new Set(),
  inert: false, legacyMargins: false, root: {}, language: "en", uses24h: true,
});
export const useEnv = () => useContext(EnvContext);
