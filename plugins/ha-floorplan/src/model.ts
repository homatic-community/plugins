// Rules → placed overlays, actions and the image choice. No React here.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.trim().replace(/%$/, "")) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const LOCAL = /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/;
const RASTER = /\.(png|jpe?g|gif|webp|heic|bmp)$/i;

/** `image`: a path, `{ location }` or `{ sizes: [{ min_width, location }] }` → the path for this window width. */
export function imageLocation(v: unknown, viewportWidth: number): string | undefined {
  if (typeof v === "string") return str(v);
  if (!isObj(v)) return undefined;
  if (Array.isArray(v.sizes)) {
    const sizes = v.sizes.filter(isObj).map((s) => ({ min: num(s.min_width) ?? 0, loc: str(s.location) })).filter((s) => s.loc).sort((a, b) => a.min - b.min);
    return [...sizes].reverse().find((s) => viewportWidth >= s.min)?.loc ?? sizes[0]?.loc;
  }
  return str(v.location);
}

export type ImageChoice = { path: string } | { error: "svg" | "path" | "none"; location?: string };

/** The picture the app can show: `homatic.image`, else the (mobile) image when it's a raster file under /local/. */
export function chooseImage(fp: Obj, viewportWidth: number): ImageChoice {
  const hm = isObj(fp.homatic) ? fp.homatic : {};
  const loc = str(hm.image) ?? (viewportWidth < 768 ? imageLocation(fp.image_mobile, viewportWidth) : undefined) ?? imageLocation(fp.image, viewportWidth);
  if (!loc) return { error: "none" };
  const clean = loc.split("?")[0]!;
  if (/\.svgz?$/i.test(clean)) return { error: "svg", location: loc };
  if (!LOCAL.test(clean) || !RASTER.test(clean)) return { error: "path", location: loc };
  return { path: clean };
}

export interface Subject { entity?: string; element?: string }

/** A rule's (entity, element) pairs: `element` names the SVG element; entities without one use their own id. */
export function subjects(rule: Obj): Subject[] {
  const out: Subject[] = [];
  const els = [str(rule.element), ...(Array.isArray(rule.elements) ? rule.elements.map((e) => (isObj(e) ? undefined : str(e))) : [])].filter((e): e is string => !!e);
  const ents: Subject[] = [];
  const add = (v: unknown) => {
    if (isObj(v)) { const entity = str(v.entity); if (entity) ents.push({ entity, element: str(v.element) ?? entity }); return; }
    const entity = str(v);
    if (entity && entity !== "*") ents.push({ entity });
  };
  if (Array.isArray(rule.entity)) rule.entity.forEach(add); else add(rule.entity);
  if (Array.isArray(rule.entities)) rule.entities.forEach(add);
  if (Array.isArray(rule.groups)) rule.groups.forEach(add);
  if (Array.isArray(rule.elements)) rule.elements.filter(isObj).forEach(add);
  if (ents.length === 1 && els.length) for (const el of els) out.push({ entity: ents[0]!.entity, element: el });
  else {
    for (const e of ents) out.push({ entity: e.entity, element: e.element ?? (els.length === 1 ? els[0] : e.entity) });
    if (!ents.length) for (const el of els) out.push({ element: el });
  }
  return out;
}

/** `positions: { key: [x, y] | {x, y} }` in percent of the image (0–100). */
export function positionOf(positions: unknown, s: Subject): { x: number; y: number } | undefined {
  if (!isObj(positions)) return undefined;
  for (const key of [s.element, s.entity]) {
    if (!key) continue;
    const v = positions[key];
    const x = Array.isArray(v) ? num(v[0]) : isObj(v) ? num(v.x) : undefined;
    const y = Array.isArray(v) ? num(v[1]) : isObj(v) ? num(v.y) : undefined;
    if (x !== undefined && y !== undefined) return { x: clamp(x, 0, 100) / 100, y: clamp(y, 0, 100) / 100 };
  }
  return undefined;
}

export type Trigger = "tap_action" | "hold_action" | "double_tap_action";

/** The rule's action for a gesture, with the original's `defaults` (`false` turns a default off). */
export function actionFor(rule: Obj, defaults: Obj, trigger: Trigger): unknown {
  if (rule[trigger] === false) return undefined;
  return rule[trigger] ?? (defaults[trigger] === false ? undefined : defaults[trigger]);
}

export type Step = { kind: "run"; action: Record<string, JSONValue> } | { kind: "unsupported"; what: string };

/**
 * One trigger's config → steps for `useAction`. Strings are an action name (`toggle`, `more-info`) or a service
 * (`light.toggle`, called on the rule's entity); objects default to `call-service`; lists run in order.
 * `homeassistant.toggle` becomes the `toggle` action; Floorplan's own `floorplan.*` services can't run.
 */
export function steps(a: unknown, entity: string | undefined): Step[] {
  if (a === undefined || a === null || a === false) return [];
  if (Array.isArray(a)) return a.flatMap((x) => steps(x, entity));
  const o: Obj = typeof a === "string" ? (/^[a-z_]+\.[a-z0-9_]+$/.test(a) ? { action: "call-service", service: a } : { action: a }) : isObj(a) ? a : {};
  const kind = str(o.action) ?? (str(o.service) || str(o.perform_action) ? "call-service" : undefined);
  if (!kind || kind === "none") return [];
  if (kind === "hover-info") return [{ kind: "unsupported", what: "hover-info" }];
  if (kind === "toggle" || kind === "more-info") {
    const target = str(o.entity_id) ?? str(o.entity) ?? entity;
    return target ? [{ kind: "run", action: { action: kind, entity: target } }] : [];
  }
  if (kind === "navigate") return str(o.navigation_path) ? [{ kind: "run", action: { action: "navigate", navigation_path: str(o.navigation_path)! } }] : [];
  if (kind === "url") return [{ kind: "unsupported", what: "url" }];
  if (kind !== "call-service" && kind !== "perform-action") return [{ kind: "unsupported", what: kind }];
  const service = str(o.service) ?? str(o.perform_action);
  if (!service) return [];
  if (service.startsWith("floorplan.")) return [{ kind: "unsupported", what: service }];
  if (service === "homeassistant.toggle") return entity || isObj(o.service_data) ? [{ kind: "run", action: { action: "toggle", entity: str(isObj(o.service_data) ? o.service_data.entity_id : undefined) ?? entity! } }] : [];
  const raw = isObj(o.data) ? o.data : isObj(o.service_data) ? o.service_data : {};
  if (JSON.stringify(raw).includes("${")) return [{ kind: "unsupported", what: `${service} (JavaScript in service_data)` }];
  const data = { ...raw } as Record<string, JSONValue>;
  const target = isObj(o.target) ? (o.target as Record<string, JSONValue>) : undefined;
  if (data.entity_id === undefined && !target && entity) data.entity_id = entity;
  return [{ kind: "run", action: { action: "call-service", service, data, ...(target ? { target } : {}) } }];
}

/** A literal `floorplan.text_set` in `state_action` (no `${…}` JavaScript): the overlay's label. */
export function textSet(rule: Obj): string | undefined {
  const list = Array.isArray(rule.state_action) ? rule.state_action : [rule.state_action];
  for (const a of list) {
    if (!isObj(a) || a.service !== "floorplan.text_set") continue;
    const t = typeof a.service_data === "string" ? a.service_data : isObj(a.service_data) ? str(a.service_data.text) : undefined;
    if (t !== undefined && !t.includes("${")) return t;
  }
  return undefined;
}
