// Pure helpers: which options are templates, how template results turn into values, colours and icons.
import type { JSONValue } from "@homatic/sdk";

/** Options that may hold a template, in the order they are subscribed (at most 8 live templates per card). */
export const TEMPLATED = ["condition", "entity", "name", "state", "secondary", "icon", "active", "toggle", "color", "image", "tap_action", "hold_action", "double_tap_action"] as const;
export type Option = typeof TEMPLATED[number];

export const isTemplate = (v: unknown): v is string => typeof v === "string" && /\{\{|\{%/.test(v);

/** HA's rule for `condition`, `active` and `toggle`: the text is "true" (any case, trimmed). */
export const isTrue = (v: unknown) => v === true || (typeof v === "string" && v.trim().toLowerCase() === "true");
export const isFalse = (v: unknown) => v === false || (typeof v === "string" && v.trim().toLowerCase() === "false");

const ENTITY_ID = /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/;
export const entityId = (v: unknown) => typeof v === "string" && ENTITY_ID.test(v.trim()) ? v.trim() : undefined;

/**
 * An action from a template: HA renders the dict as Python (`{'action': 'toggle', 'x': True}`), or the user wrote
 * JSON with trailing commas, like the original's README. Returns undefined when it isn't an object.
 */
export function parseAction(text: string): Record<string, JSONValue> | undefined {
  const tries = [text, pythonToJson(text)];
  for (const t of tries) {
    try {
      const v = JSON.parse(t.replace(/,(\s*[}\]])/g, "$1")) as JSONValue;
      if (v && typeof v === "object" && !Array.isArray(v) && typeof (v as Record<string, JSONValue>).action === "string") return v as Record<string, JSONValue>;
    } catch { /* next */ }
  }
  return undefined;
}

function pythonToJson(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" || c === '"') {
      // Copy a quoted string, re-quoted with double quotes.
      let j = i + 1, body = "";
      while (j < s.length && s[j] !== c) { if (s[j] === "\\" && j + 1 < s.length) { body += s[j] + s[j + 1]; j += 2; continue; } body += s[j++]; }
      out += JSON.stringify(body.replace(/\\'/g, "'"));
      i = j;
      continue;
    }
    const word = /^(True|False|None)\b/.exec(s.slice(i));
    if (word && !/[A-Za-z0-9_]/.test(s[i - 1] ?? "")) {
      out += word[1] === "True" ? "true" : word[1] === "False" ? "false" : "null";
      i += word[1].length - 1;
      continue;
    }
    out += c;
  }
  return out;
}

const NAMED: Record<string, string> = {
  red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080",
  pink: "#ffc0cb", white: "#ffffff", black: "#000000", gray: "#808080", grey: "#808080", brown: "#a52a2a",
  cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", teal: "#008080", navy: "#000080", gold: "#ffd700",
  silver: "#c0c0c0", maroon: "#800000", olive: "#808000", violet: "#ee82ee", indigo: "#4b0082", coral: "#ff7f50",
  salmon: "#fa8072", tomato: "#ff6347", crimson: "#dc143c", turquoise: "#40e0d0", amber: "#ffc107",
  darkred: "#8b0000", darkgreen: "#006400", darkblue: "#00008b", lightblue: "#add8e6", lightgreen: "#90ee90",
  dodgerblue: "#1e90ff", deepskyblue: "#00bfff", orangered: "#ff4500", limegreen: "#32cd32", firebrick: "#b22222",
};

/**
 * A CSS colour as the SDK takes it (`#rrggbb[aa]`): hex (3, 4, 6, 8 digits), `rgb()`/`rgba()` and common names.
 * `var(--…)` and other CSS can't be resolved outside a browser: undefined.
 */
export function cssColor(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  let m = /^#([0-9a-f]{3,4})$/.exec(s);
  if (m) return "#" + [...m[1]].map((c) => c + c).join("");
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  m = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
  if (m) {
    const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    let a = "";
    if (m[4] !== undefined) {
      const alpha = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      if (alpha < 1) a = hex(alpha * 255);
    }
    return `#${hex(+m[1])}${hex(+m[2])}${hex(+m[3])}${a}`;
  }
  return undefined;
}

export { entityIcon, stateActive } from "@homatic/sdk";

/** `/local/…` paths are the only images the host loads from a URL. */
export const localImage = (v: unknown) => typeof v === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v.trim()) ? v.trim() : undefined;
