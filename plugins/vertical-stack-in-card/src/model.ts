import type { JSONValue } from "@homatic/sdk";

export interface Config {
  title?: string;
  horizontal?: boolean;
  cards?: JSONValue;
  styles?: JSONValue;
}

/** The node budget is 500; a stack of more cards than this is cut. */
export const MAX_CARDS = 100;

export const isCard = (c: unknown): boolean =>
  typeof c === "object" && c !== null && !Array.isArray(c) && typeof (c as { type?: unknown }).type === "string" && (c as { type: string }).type !== "";
