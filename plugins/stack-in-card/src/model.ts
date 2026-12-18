import type { JSONValue } from "@homatic/sdk";

export interface Keep {
  background?: boolean;
  box_shadow?: boolean;
  margin?: boolean;
  outer_padding?: boolean;
  border_radius?: boolean;
}

export interface Config {
  title?: string;
  mode?: string;
  cards?: JSONValue;
  keep?: Keep;
}

/** The node budget is 500; a stack of more cards than this is cut. */
export const MAX_CARDS = 100;
/** The gap and padding of the original's `keep.margin` (the dashboard's 8 px grid). */
export const GAP = 8;

export const isCard = (c: unknown): boolean =>
  typeof c === "object" && c !== null && !Array.isArray(c) && typeof (c as { type?: unknown }).type === "string" && (c as { type: string }).type !== "";

export interface Layout { horizontal: boolean; spacing: number; padding: number }

/** `mode: horizontal` stacks sideways, anything else vertically. `keep.margin` keeps the gap between cards, and
 *  with it an outer padding unless `keep.outer_padding` is false. */
export function layout(config: Config): Layout {
  const keep = config.keep && typeof config.keep === "object" ? config.keep : {};
  const margin = keep.margin === true;
  return {
    horizontal: config.mode === "horizontal",
    spacing: margin ? GAP : 0,
    padding: margin && keep.outer_padding !== false ? GAP : 0,
  };
}
