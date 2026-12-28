import type { HassEntity, JSONValue } from "@homatic/sdk";

export interface Config {
  cards?: JSONValue;
  view_mode?: string;
  show_pagination?: boolean;
  auto_hide_pagination?: number;
  loop_mode?: string;
  swipe_direction?: string;
  enable_auto_swipe?: boolean;
  auto_swipe_interval?: number | string;
  enable_reset_after?: boolean;
  reset_after_timeout?: number | string;
  reset_target_card?: number | string;
  state_entity?: string;
  card_min_width?: number;
  cards_visible?: number;
  carousel_alignment?: string;
  card_spacing?: number;
}

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const isCard = (c: unknown): c is Obj => isObj(c) && typeof c.type === "string" && c.type !== "";

/** More cards than this don't fit the node budget with their pagination. */
export const MAX_CARDS = 50;
/** After a manual swipe the auto-swipe waits this long, like the original. */
export const AUTO_RESUME_MS = 5000;
export const AUTO_MIN_MS = 500;
export const RESET_MIN_MS = 5000;
export const MAX_HIDE_MS = 30000;

/** A Home Assistant (Jinja) template, which `useTemplate` can render. */
export const isJinja = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));
/** A JavaScript template (`[[[ ... ]]]`), which the app can't run. */
export const isJs = (v: unknown): boolean => typeof v === "string" && v.includes("[[[");

export type Loop = "none" | "loopback" | "infinite";
export const loopOf = (c: Config): Loop => (c.loop_mode === "loopback" || c.loop_mode === "infinite" ? c.loop_mode : "none");
export const verticalOf = (c: Config): boolean => c.swipe_direction === "vertical";

/** A number option; a template or anything else that isn't a number gives the default. */
export function num(v: unknown, def: number, min: number, max = Infinity): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
}

export function autoInterval(v: unknown): number { return num(v, 2000, AUTO_MIN_MS); }
export function resetTimeout(v: unknown): number { return num(v, 30000, RESET_MIN_MS); }
/** `reset_target_card` is 1-based; the result is a 0-based index inside `count` cards. */
export function resetTarget(v: unknown, count: number): number {
  const t = Math.floor(num(v, 1, 1));
  return Math.min(t, Math.max(count, 1)) - 1;
}

/** Index after a swipe step: `none` stops at the ends; `loopback` and `infinite` wrap around. */
export function step(i: number, n: number, dir: 1 | -1, loop: Loop): number {
  const j = i + dir;
  if (j >= 0 && j < n) return j;
  return loop === "none" ? i : (j + n) % n;
}

/** Auto-swipe with `loop_mode: none` goes forward, then back ("ping-pong"). */
export function autoStep(i: number, n: number, forward: boolean, loop: Loop): { index: number; forward: boolean } {
  if (n < 2) return { index: i, forward };
  if (loop !== "none") return { index: step(i, n, 1, loop), forward: true };
  if (forward && i === n - 1) return { index: i - 1, forward: false };
  if (!forward && i === 0) return { index: i + 1, forward: true };
  return { index: i + (forward ? 1 : -1), forward };
}

// --- media queries ---------------------------------------------------------------------------------------

function feature(f: string, w: number, h: number): boolean {
  const m = /^\(\s*([a-z-]+)\s*(?::\s*([^)]+?))?\s*\)$/.exec(f.trim());
  if (!m) return false;
  const v = m[2]?.trim();
  const px = v !== undefined && /^-?\d*\.?\d+(px)?$/.test(v) ? parseFloat(v) : undefined;
  switch (m[1]) {
    case "min-width": return px !== undefined && w >= px;
    case "max-width": return px !== undefined && w <= px;
    case "width": return px !== undefined && w === px;
    case "min-height": return px !== undefined && h >= px;
    case "max-height": return px !== undefined && h <= px;
    case "height": return px !== undefined && h === px;
    case "orientation": return v === "portrait" ? h >= w : v === "landscape" ? w > h : false;
    default: return false;
  }
}

/** A CSS media query against the window size in points: `all`, `screen`, `(min-width: …)`, `and`, `,` and `not`. */
export function mediaMatches(query: string, width: number, height: number): boolean {
  return query.split(",").some((q) => {
    let s = q.trim().toLowerCase().replace(/^@media\s+/, "");
    let negate = false;
    if (s.startsWith("not ")) { negate = true; s = s.slice(4); }
    const parts = s.split(/\s+and\s+/).map((p) => p.trim()).filter(Boolean);
    const ok = parts.length > 0 && parts.every((p) => p === "all" || p === "screen" || feature(p, width, height));
    return negate ? !ok : ok;
  });
}

// --- visibility conditions ---------------------------------------------------------------------------------

type Entities = Record<string, HassEntity | undefined>;

/** What conditions are checked against: entities, the window, and which `user` conditions (by config path) match. */
export interface Env { entities: Entities; width: number; height: number; users: Record<string, boolean | undefined> }

/** The config paths of the `user` conditions of card `i` (top level and one level of `and` / `or`), in order. */
export function userPaths(card: Obj, i: number): string[] {
  const out: string[] = [];
  const visit = (c: unknown, path: string) => {
    if (!isObj(c)) return;
    if (c.condition === "user" && Array.isArray(c.users)) out.push(`${path}.users`);
    if ((c.condition === "and" || c.condition === "or") && Array.isArray(c.conditions) && path.split(".conditions").length < 2) {
      c.conditions.forEach((x, k) => visit(x, `${path}.conditions[${k}]`));
    }
  };
  if (Array.isArray(card.visibility)) card.visibility.forEach((c, j) => visit(c, `cards[${i}].visibility[${j}]`));
  return out;
}

/** One Home Assistant card visibility condition. A `user` condition counts as not met until the app has answered. */
export function conditionMet(cond: unknown, env: Env, path = ""): boolean {
  if (!isObj(cond)) return true;
  const e = typeof cond.entity === "string" ? env.entities[cond.entity] : undefined;
  const state = e?.state ?? "unavailable";
  switch (cond.condition) {
    case "state": {
      if (cond.state !== undefined) return [cond.state].flat().map(String).includes(state);
      if (cond.state_not !== undefined) return ![cond.state_not].flat().map(String).includes(state);
      return true;
    }
    case "numeric_state": {
      const v = Number(state);
      if (!Number.isFinite(v)) return false;
      if (typeof cond.above === "number" && !(v > cond.above)) return false;
      if (typeof cond.below === "number" && !(v < cond.below)) return false;
      return true;
    }
    case "screen": return typeof cond.media_query === "string" ? mediaMatches(cond.media_query, env.width, env.height) : true;
    case "user": return Array.isArray(cond.users) ? env.users[`${path}.users`] === true : true;
    case "and": return Array.isArray(cond.conditions) ? cond.conditions.every((c, k) => conditionMet(c, env, `${path}.conditions[${k}]`)) : true;
    case "or": return Array.isArray(cond.conditions) ? cond.conditions.some((c, k) => conditionMet(c, env, `${path}.conditions[${k}]`)) : true;
    default: return true;
  }
}

/** Whether card `i` shows: all its `visibility` conditions must be met. */
export function visible(card: Obj, i: number, env: Env): boolean {
  return !Array.isArray(card.visibility) || card.visibility.every((c, j) => conditionMet(c, env, `cards[${i}].visibility[${j}]`));
}

// --- carousel ----------------------------------------------------------------------------------------------

/** How many cards fit side by side: the card width over `card_min_width` (default 200), or the legacy `cards_visible`. */
export function perPage(c: Config, width: number, n: number): number {
  const fit = typeof c.card_min_width === "number" && c.card_min_width > 0
    ? Math.floor(width / Math.min(Math.max(c.card_min_width, 50), 500))
    : typeof c.cards_visible === "number" && c.cards_visible >= 1 ? Math.floor(c.cards_visible) : Math.floor(width / 200);
  return Math.max(1, Math.min(fit, n));
}

/** The indices shown for `index`: `start` puts it first (the window stops at the end); `center` keeps it in the middle. */
export function windowOf(index: number, count: number, n: number, align: string | undefined): number[] {
  const first = align === "center" ? Math.max(0, Math.min(index - Math.floor((count - 1) / 2), n - count)) : Math.max(0, Math.min(index, n - count));
  return Array.from({ length: count }, (_, k) => first + k);
}

// --- state_entity sync -------------------------------------------------------------------------------------

/** The card index an `input_select` (option position) or `input_number` (1-based) points at, or undefined. */
export function indexFromEntity(e: HassEntity, count: number): number | undefined {
  const d = e.entity_id.split(".")[0];
  let i: number;
  if (d === "input_select") {
    const options = Array.isArray(e.attributes.options) ? e.attributes.options.map(String) : [];
    i = options.indexOf(e.state);
  } else if (d === "input_number") {
    i = Math.round(Number(e.state)) - 1;
  } else return undefined;
  return Number.isInteger(i) && i >= 0 && i < count ? i : undefined;
}

/** The service call that writes card `i` to the entity, or undefined when it has no matching option. */
export function writeToEntity(e: HassEntity, i: number): { domain: string; service: string; data: Record<string, JSONValue> } | undefined {
  const d = e.entity_id.split(".")[0];
  if (d === "input_select") {
    const o = Array.isArray(e.attributes.options) ? e.attributes.options[i] : undefined;
    return typeof o === "string" ? { domain: d, service: "select_option", data: { option: o } } : undefined;
  }
  if (d === "input_number") return { domain: d, service: "set_value", data: { value: i + 1 } };
  return undefined;
}

/**
 * `custom:swipe-card` (bramkragten) options mapped onto this card's: `parameters` are the options of the Swiper
 * library it wraps; the common ones (`direction`, `loop`, `autoplay`, `pagination`, `slidesPerView`,
 * `spaceBetween`) and `reset_after` / `start_card` are understood, the rest is ignored.
 */
export function fromSwipeCard<T extends Config & Obj>(c: T): T {
  if (c.type !== "custom:swipe-card") return c;
  const p = isObj(c.parameters) ? c.parameters : {};
  const out: Config & Obj = { ...c, show_pagination: p.pagination !== undefined && p.pagination !== false };
  if (p.direction === "vertical") out.swipe_direction = "vertical";
  if (p.loop === true) out.loop_mode = "loopback";
  if (p.autoplay === true || isObj(p.autoplay)) {
    out.enable_auto_swipe = true;
    out.auto_swipe_interval = isObj(p.autoplay) && typeof p.autoplay.delay === "number" ? p.autoplay.delay : 3000;
  }
  const slides = typeof p.slidesPerView === "number" ? Math.floor(p.slidesPerView) : 1;
  if (slides > 1 && p.direction !== "vertical") {
    out.view_mode = "carousel";
    out.cards_visible = slides;
    if (typeof p.spaceBetween === "number") out.card_spacing = p.spaceBetween;
  }
  if (typeof c.reset_after === "number" && c.reset_after > 0) {
    out.enable_reset_after = true;
    out.reset_after_timeout = c.reset_after * 1000;
    out.reset_target_card = (typeof c.start_card === "number" ? Math.max(0, Math.floor(c.start_card)) : 0) + 1;
  }
  return out as T;
}
