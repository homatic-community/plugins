// Config resolution: presets, platform templates, map modes, selections, icons, tiles, conditions and the
// `[[placeholder]]` service data of the original card. No React here.
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { calibrationPoints, clamp, hasBox, isObj, num, roomCorners, str, type CalPoint, type Obj, type Pt, type Room } from "./map.ts";

export type Selection = "MANUAL_RECTANGLE" | "PREDEFINED_RECTANGLE" | "MANUAL_POINT" | "PREDEFINED_POINT" | "ROOM" | "MANUAL_PATH";
export type Repeats = "NONE" | "INTERNAL" | "EXTERNAL" | "REPEAT";
const SELECTIONS: Selection[] = ["MANUAL_RECTANGLE", "PREDEFINED_RECTANGLE", "MANUAL_POINT", "PREDEFINED_POINT", "ROOM", "MANUAL_PATH"];
const REPEATS: Repeats[] = ["NONE", "INTERNAL", "EXTERNAL", "REPEAT"];

// ---------- platforms ----------

interface Template { name: string; icon: string; selection_type: Selection; repeats_type: Repeats; max_repeats?: number; max_selections?: number; id_type?: "number"; service_call_schema?: { service: string; service_data: Obj }; unsupported?: string }
interface Platform { defaults: string[]; templates: Record<string, Template> }

const zone = (service: string, max: number, repeats: Repeats = "EXTERNAL"): Omit<Template, "name" | "icon" | "selection_type"> =>
  ({ repeats_type: repeats, max_repeats: 3, max_selections: max, service_call_schema: { service, service_data: { zone: "[[selection]]", repeats: "[[repeats]]", entity_id: "[[entity_id]]" } } });
const NO_PROFILE = (service: string) => `${service} is not a service the xiaomi_map profile allows`;

const XIAOMI: Platform = {
  defaults: ["vacuum_clean_zone", "vacuum_goto"],
  templates: {
    vacuum_clean_segment: { name: "vacuum_clean_segment", icon: "mdi:floor-plan", selection_type: "ROOM", repeats_type: "REPEAT", max_repeats: 3, id_type: "number", service_call_schema: { service: "xiaomi_miio.vacuum_clean_segment", service_data: { segments: "[[selection]]", entity_id: "[[entity_id]]" } } },
    vacuum_clean_zone: { name: "vacuum_clean_zone", icon: "mdi:select-drag", selection_type: "MANUAL_RECTANGLE", ...zone("xiaomi_miio.vacuum_clean_zone", 5) },
    vacuum_clean_zone_predefined: { name: "vacuum_clean_zone_predefined", icon: "mdi:floor-plan", selection_type: "PREDEFINED_RECTANGLE", ...zone("xiaomi_miio.vacuum_clean_zone", 5) },
    vacuum_goto: { name: "vacuum_goto", icon: "mdi:map-marker-plus", selection_type: "MANUAL_POINT", repeats_type: "NONE", service_call_schema: { service: "xiaomi_miio.vacuum_goto", service_data: { x_coord: "[[point_x]]", y_coord: "[[point_y]]", entity_id: "[[entity_id]]" } } },
    vacuum_goto_predefined: { name: "vacuum_goto_predefined", icon: "mdi:map-marker", selection_type: "PREDEFINED_POINT", repeats_type: "NONE", service_call_schema: { service: "xiaomi_miio.vacuum_goto", service_data: { x_coord: "[[point_x]]", y_coord: "[[point_y]]", entity_id: "[[entity_id]]" } } },
    vacuum_follow_path: { name: "vacuum_follow_path", icon: "mdi:map-marker-path", selection_type: "MANUAL_PATH", repeats_type: "NONE", unsupported: "it runs your script.vacuum_follow_path, which isn't in the plugin's services; use a map mode with your own service_call_schema" },
  },
};
const HUMBERTO: Platform = {
  defaults: ["vacuum_clean_zone", "vacuum_goto"],
  templates: {
    vacuum_clean_segment: { name: "vacuum_clean_segment", icon: "mdi:floor-plan", selection_type: "ROOM", repeats_type: "EXTERNAL", max_repeats: 3, id_type: "number", service_call_schema: { service: "roborock.vacuum_clean_segment", service_data: { segments: "[[selection]]", repeats: "[[repeats]]", entity_id: "[[entity_id]]" } } },
    vacuum_clean_zone: { name: "vacuum_clean_zone", icon: "mdi:select-drag", selection_type: "MANUAL_RECTANGLE", repeats_type: "EXTERNAL", unsupported: NO_PROFILE("roborock.vacuum_clean_zone") },
    vacuum_clean_zone_predefined: { name: "vacuum_clean_zone_predefined", icon: "mdi:floor-plan", selection_type: "PREDEFINED_RECTANGLE", repeats_type: "EXTERNAL", unsupported: NO_PROFILE("roborock.vacuum_clean_zone") },
    vacuum_goto: { name: "vacuum_goto", icon: "mdi:map-marker-plus", selection_type: "MANUAL_POINT", repeats_type: "NONE", unsupported: NO_PROFILE("roborock.vacuum_goto") },
    vacuum_goto_predefined: { name: "vacuum_goto_predefined", icon: "mdi:map-marker", selection_type: "PREDEFINED_POINT", repeats_type: "NONE", unsupported: NO_PROFILE("roborock.vacuum_goto") },
    vacuum_follow_path: XIAOMI.templates.vacuum_follow_path!,
  },
};
const DREAME: Platform = {
  defaults: ["vacuum_clean_zone", "vacuum_clean_point", "vacuum_goto"],
  templates: {
    vacuum_clean_segment: { name: "vacuum_clean_segment", icon: "mdi:floor-plan", selection_type: "ROOM", repeats_type: "EXTERNAL", max_repeats: 3, max_selections: 32, service_call_schema: { service: "dreame_vacuum.vacuum_clean_segment", service_data: { segments: "[[selection]]", repeats: "[[repeats]]", entity_id: "[[entity_id]]" } } },
    vacuum_clean_zone: { name: "vacuum_clean_zone", icon: "mdi:select-drag", selection_type: "MANUAL_RECTANGLE", ...zone("dreame_vacuum.vacuum_clean_zone", 5) },
    vacuum_clean_zone_predefined: { name: "vacuum_clean_zone_predefined", icon: "mdi:vector-selection", selection_type: "PREDEFINED_RECTANGLE", ...zone("dreame_vacuum.vacuum_clean_zone", 5) },
    vacuum_clean_point: { name: "vacuum_clean_point", icon: "mdi:map-marker-plus", selection_type: "MANUAL_POINT", repeats_type: "EXTERNAL", unsupported: NO_PROFILE("dreame_vacuum.vacuum_clean_spot") },
    vacuum_clean_point_predefined: { name: "vacuum_clean_point_predefined", icon: "mdi:map-marker", selection_type: "PREDEFINED_POINT", repeats_type: "EXTERNAL", unsupported: NO_PROFILE("dreame_vacuum.vacuum_clean_spot") },
    vacuum_goto: { name: "vacuum_goto", icon: "mdi:map-marker-radius", selection_type: "MANUAL_POINT", repeats_type: "NONE", service_call_schema: { service: "dreame_vacuum.vacuum_goto", service_data: { x: "[[point_x]]", y: "[[point_y]]", entity_id: "[[entity_id]]" } } },
    vacuum_goto_predefined: { name: "vacuum_goto_predefined", icon: "mdi:map-marker-multiple", selection_type: "PREDEFINED_POINT", repeats_type: "NONE", max_selections: 1, service_call_schema: { service: "dreame_vacuum.vacuum_goto", service_data: { x: "[[point_x]]", y: "[[point_y]]", entity_id: "[[entity_id]]" } } },
    vacuum_follow_path: { name: "vacuum_follow_path", icon: "mdi:map-marker-path", selection_type: "MANUAL_PATH", repeats_type: "NONE", unsupported: NO_PROFILE("dreame_vacuum.vacuum_follow_path") },
  },
};

export function platformOf(name: unknown): Platform | undefined {
  const n = str(name) ?? "default";
  if (n === "default" || n === "Xiaomi Miio") return XIAOMI;
  if (n === "humbertogontijo/homeassistant-roborock") return HUMBERTO;
  if (n === "Tasshack/dreame-vacuum") return DREAME;
  return undefined;
}

/** Vacuum attributes the platform shows as tiles (beyond status, battery and fan speed). */
export const PLATFORM_TILES: Record<string, { attr: string; icon: string; unit?: string }[]> = {
  xiaomi: [
    { attr: "sensor_dirty_left", icon: "mdi:eye-outline", unit: "h" }, { attr: "filter_left", icon: "mdi:air-filter", unit: "h" },
    { attr: "main_brush_left", icon: "mdi:brush", unit: "h" }, { attr: "side_brush_left", icon: "mdi:brush", unit: "h" }, { attr: "cleaning_count", icon: "mdi:counter" },
  ],
  dreame: [
    { attr: "cleaned_area", icon: "mdi:ruler-square", unit: "m²" }, { attr: "cleaning_time", icon: "mdi:timer-sand", unit: "min" },
    { attr: "water_volume", icon: "mdi:water" }, { attr: "mop_pad_humidity", icon: "mdi:water-percent" }, { attr: "cleaning_mode", icon: "mdi:vacuum" },
    { attr: "cleaning_count", icon: "mdi:counter", unit: "x" }, { attr: "total_cleaned_area", icon: "mdi:set-square", unit: "m²" },
  ],
};
export const platformTiles = (name: unknown) => { const p = platformOf(name); return p === DREAME ? PLATFORM_TILES.dreame! : p === XIAOMI ? PLATFORM_TILES.xiaomi! : []; };

// ---------- map modes ----------

export interface Predefined {
  id?: string | number;
  zones?: number[][];
  position?: [number, number];
  outline?: Pt[];
  icon?: { name: string; x: number; y: number };
  label?: { text: string; x: number; y: number; ox: number; oy: number };
  variables?: Obj;
  selected: boolean;
  stateEntity?: string;
}

export interface Mode {
  key: string;
  /** Template key for the localized name, or the configured name. */
  name: string;
  template?: string;
  icon: string;
  selection: Selection;
  repeatsType: Repeats;
  maxRepeats: number;
  maxSelections: number;
  rounding: boolean;
  runImmediately: boolean;
  idNumber: boolean;
  schema?: { service: string; service_data: Obj; target?: Obj; evaluate?: boolean };
  variables: Obj;
  predefined: Predefined[];
  error?: string;
}

const numList = (v: unknown): number[] | undefined => (Array.isArray(v) && v.every((x) => num(x) !== undefined) ? v.map((x) => num(x)!) : undefined);
const ptList = (v: unknown): Pt[] => (Array.isArray(v) ? v.flatMap((p) => { const l = numList(p); return l && l.length >= 2 ? [{ x: l[0]!, y: l[1]! }] : []; }) : []);

function predefinedOf(v: unknown): Predefined | undefined {
  if (!isObj(v)) return undefined;
  const zones = Array.isArray(v.zones) ? v.zones.map(numList).filter((z): z is number[] => !!z && z.length >= 4) : undefined;
  const pos = numList(v.position);
  const icon = isObj(v.icon) && str(v.icon.name) && num(v.icon.x) !== undefined && num(v.icon.y) !== undefined ? { name: str(v.icon.name)!, x: num(v.icon.x)!, y: num(v.icon.y)! } : undefined;
  const label = isObj(v.label) && str(v.label.text) && num(v.label.x) !== undefined && num(v.label.y) !== undefined
    ? { text: str(v.label.text)!, x: num(v.label.x)!, y: num(v.label.y)!, ox: num(v.label.offset_x) ?? 0, oy: num(v.label.offset_y) ?? 0 } : undefined;
  const id = typeof v.id === "number" || typeof v.id === "string" ? v.id : undefined;
  return {
    id, zones, position: pos && pos.length >= 2 ? [pos[0]!, pos[1]!] : undefined, outline: v.outline !== undefined ? ptList(v.outline) : undefined,
    icon, label, variables: isObj(v.variables) ? v.variables : undefined, selected: v.default_state === "selected", stateEntity: str(v.state_entity),
  };
}

/** Rooms of the camera (Xiaomi Cloud Map Extractor's `rooms`) as ROOM selections, when the config lists none. */
export function roomsAsPredefined(rooms: Room[]): Predefined[] {
  return rooms.filter(hasBox).map((r) => {
    const c = { x: r.x ?? (r.x0! + r.x1!) / 2, y: r.y ?? (r.y0! + r.y1!) / 2 };
    return { id: r.id, outline: roomCorners(r), label: r.name ? { text: r.name, x: c.x, y: c.y, ox: 0, oy: 0 } : undefined, selected: false };
  });
}

export function resolveModes(preset: Obj, cameraRooms: Room[]): Mode[] {
  const platform = platformOf(preset.vacuum_platform);
  const list: unknown[] = Array.isArray(preset.map_modes) ? preset.map_modes : platform ? platform.defaults.map((template) => ({ template })) : [];
  return list.flatMap((raw, i): Mode[] => {
    if (!isObj(raw)) return [];
    const tKey = str(raw.template);
    const tpl = tKey ? platform?.templates[tKey] : undefined;
    const sel = (str(raw.selection_type) ?? tpl?.selection_type) as Selection | undefined;
    const rep = (str(raw.repeats_type) ?? tpl?.repeats_type ?? "NONE") as Repeats;
    const schemaRaw = isObj(raw.service_call_schema) ? raw.service_call_schema : undefined;
    const service = str(schemaRaw?.service) ?? tpl?.service_call_schema?.service;
    let error: string | undefined;
    if (tKey && !tpl) error = platform ? `unknown template ${tKey}` : `the vacuum platform ${str(preset.vacuum_platform)} isn't supported`;
    else if (tpl?.unsupported && !schemaRaw) error = tpl.unsupported;
    else if (!sel || !SELECTIONS.includes(sel)) error = "selection_type is missing or unknown";
    else if (!REPEATS.includes(rep)) error = "unknown repeats_type";
    else if (!service) error = "service_call_schema is missing";
    else if (schemaRaw?.evaluate_data_as_template === true) error = "evaluate_data_as_template: templates in service data are refused by the app";
    let predefined = Array.isArray(raw.predefined_selections) ? raw.predefined_selections.map(predefinedOf).filter((p): p is Predefined => !!p) : [];
    if (sel === "ROOM" && !predefined.length) predefined = roomsAsPredefined(cameraRooms);
    if (!error && (sel === "PREDEFINED_RECTANGLE" || sel === "PREDEFINED_POINT" || sel === "ROOM") && !predefined.length) error = "predefined_selections are missing";
    return [{
      key: `${i}`,
      name: str(raw.name) ?? tKey ?? tpl?.name ?? `#${i + 1}`,
      template: str(raw.name) ? undefined : tKey,
      icon: str(raw.icon) ?? tpl?.icon ?? "mdi:map-marker",
      selection: sel ?? "MANUAL_POINT",
      repeatsType: rep,
      maxRepeats: Math.round(clamp(num(raw.max_repeats) ?? tpl?.max_repeats ?? 1, 1, 10)),
      maxSelections: Math.round(clamp(num(raw.max_selections) ?? tpl?.max_selections ?? (sel === "ROOM" || sel === "MANUAL_PATH" ? 32 : 1), 1, 64)),
      rounding: raw.coordinates_rounding !== false,
      runImmediately: raw.run_immediately === true,
      idNumber: tpl?.id_type === "number",
      schema: service ? {
        service,
        service_data: isObj(schemaRaw?.service_data) ? schemaRaw.service_data : tpl?.service_call_schema?.service_data ?? {},
        target: isObj(schemaRaw?.target) ? schemaRaw.target : undefined,
      } : undefined,
      variables: isObj(raw.variables) ? raw.variables : {},
      predefined,
      error,
    }];
  });
}

// ---------- selections and service calls ----------

export interface ModeSelection { zones: number[][]; points: Pt[]; picked: number[] }

const round = (v: number, on: boolean) => (on ? Math.round(v) : Math.round(v * 1000) / 1000);
const asId = (id: string | number | undefined, numeric: boolean): JSONValue =>
  typeof id === "number" ? id : id !== undefined && (numeric || /^-?\d+$/.test(id)) && Number.isFinite(Number(id)) ? Number(id) : (id ?? null);

/** The `[[selection]]` value and the per-selection variables. */
export function selectionValue(m: Mode, sel: ModeSelection, repeats: number): { selection: JSONValue[]; size: number; vars: JSONValue[]; point?: [number, number] } {
  const rd = (v: number) => round(v, m.rounding);
  const withRepeats = (zones: number[][]) => zones.map((z) => (m.repeatsType === "INTERNAL" ? [...z.slice(0, 4).map(rd), repeats] : z.slice(0, 4).map(rd)));
  const picked = sel.picked.map((i) => m.predefined[i]).filter((p): p is Predefined => !!p);
  let selection: JSONValue[] = [];
  let point: [number, number] | undefined;
  switch (m.selection) {
    case "MANUAL_RECTANGLE": selection = withRepeats(sel.zones); break;
    case "PREDEFINED_RECTANGLE": selection = withRepeats(picked.flatMap((p) => p.zones ?? [])); break;
    case "MANUAL_POINT": { const p = sel.points[0]; if (p) { point = [rd(p.x), rd(p.y)]; selection = point; } break; }
    case "PREDEFINED_POINT": {
      const pos = picked.map((p) => p.position).filter((p): p is [number, number] => !!p).map((p) => [rd(p[0]), rd(p[1])] as [number, number]);
      point = pos[0];
      selection = m.maxSelections === 1 ? (pos[0] ?? []) : pos;
      break;
    }
    case "ROOM": selection = picked.map((p) => asId(p.id, m.idNumber)); break;
    case "MANUAL_PATH": selection = sel.points.map((p) => [rd(p.x), rd(p.y)]); break;
  }
  const size = m.selection === "MANUAL_POINT" || (m.selection === "PREDEFINED_POINT" && m.maxSelections === 1) ? (point ? 1 : 0) : selection.length;
  if (m.repeatsType === "REPEAT" && repeats > 1) selection = Array.from({ length: repeats }, () => selection).flat();
  return { selection, size, vars: picked.map((p) => (p.variables ?? {}) as JSONValue), point };
}

/** Replaces `[[name]]` placeholders (whole value → the raw value; inside text → its JSON); `|[[jsonify]]` parses. */
export function fill(v: unknown, vars: Record<string, JSONValue | undefined>): JSONValue {
  if (Array.isArray(v)) return v.map((x) => fill(x, vars));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, vars)]));
  if (typeof v !== "string") return (v ?? null) as JSONValue;
  let t = v;
  const jsonify = t.endsWith("|[[jsonify]]");
  if (jsonify) t = t.slice(0, -"|[[jsonify]]".length);
  const whole = /^\[\[([A-Za-z0-9_]+)\]\]$/.exec(t);
  if (whole && whole[1]! in vars) {
    const val = vars[whole[1]!] ?? null;
    if (jsonify && typeof val === "string") { try { return JSON.parse(val) as JSONValue; } catch { return val; } }
    return val;
  }
  t = t.replace(/\[\[([A-Za-z0-9_]+)\]\]/g, (m0, k: string) => (k in vars ? (typeof vars[k] === "string" ? (vars[k] as string) : JSON.stringify(vars[k])) : m0));
  if (jsonify) { try { return JSON.parse(t) as JSONValue; } catch { return t; } }
  return t;
}

export interface Call { domain: string; service: string; data: Record<string, JSONValue>; target?: Record<string, JSONValue> }

export function buildCall(m: Mode, sel: ModeSelection, repeats: number, entity: string, internal: Obj): Call | undefined {
  if (!m.schema) return undefined;
  const v = selectionValue(m, sel, repeats);
  const unwrapped = JSON.stringify(v.selection).replace(/^\[|\]$/g, "");
  const vars: Record<string, JSONValue | undefined> = {
    ...(internal as Record<string, JSONValue>), ...(m.variables as Record<string, JSONValue>),
    ...(v.vars.length === 1 && isObj(v.vars[0]) ? (v.vars[0] as Record<string, JSONValue>) : {}),
    entity_id: entity, selection: v.selection, selection_size: v.size, selection_unwrapped: unwrapped, repeats,
    point_x: v.point?.[0], point_y: v.point?.[1], variables: v.vars,
  };
  const [domain, service] = m.schema.service.split(".");
  if (!domain || !service) return undefined;
  const data = fill(m.schema.service_data, vars) as Record<string, JSONValue>;
  const target = m.schema.target ? (fill(m.schema.target, vars) as Record<string, JSONValue>) : undefined;
  return { domain, service, data, target };
}

// ---------- conditions, icons, tiles ----------

export type States = (id: string) => HassEntity | undefined;

export function conditionsMet(list: unknown, states: States, internal: Obj): boolean {
  if (!Array.isArray(list)) return true;
  return list.every((c) => {
    if (!isObj(c)) return true;
    let value: unknown;
    if (str(c.internal_variable)) value = internal[str(c.internal_variable)!];
    else {
      const e = str(c.entity) ? states(str(c.entity)!) : undefined;
      value = !e ? "unavailable" : str(c.attribute) ? e.attributes[str(c.attribute)!] : e.state;
    }
    const s = value === undefined || value === null ? "" : String(value);
    if (c.value !== undefined) return s === String(c.value);
    if (c.value_not !== undefined) return s !== String(c.value_not);
    return true;
  });
}

export interface IconDef { id?: string; icon: string; tooltip?: string; order: number; conditions?: unknown; tap?: Obj; hold?: Obj; double?: Obj; menu?: Obj; menuId?: string; label?: string; variables?: Obj; builtin?: string }

const action = (v: unknown): Obj | undefined => (isObj(v) ? v : typeof v === "string" ? { action: v } : undefined);

/** User icons over the generated ones: `replace_config` + `icon_id` replaces (or `remove`s) one, `append_icons` keeps the generated list. */
export function mergeById<T extends { id?: string; order: number }>(generated: T[], user: (T & { replace?: boolean; remove?: boolean })[], append: boolean): T[] {
  let out = append || !user.length ? [...generated] : [];
  for (const u of user) {
    if (u.replace && u.id) {
      const i = generated.findIndex((g) => g.id === u.id);
      const base = i >= 0 ? generated[i]! : undefined;
      out = out.filter((g) => g.id !== u.id);
      if (!u.remove) out.push({ ...(base ?? {}), ...Object.fromEntries(Object.entries(u).filter(([, v]) => v !== undefined)) } as T);
    } else if (!u.remove) out.push(u);
  }
  return out.map((x, i) => ({ x, i })).sort((a, b) => a.x.order - b.x.order || a.i - b.i).map((x) => x.x);
}

export function userIcons(list: unknown): (IconDef & { replace?: boolean; remove?: boolean })[] {
  return (Array.isArray(list) ? list : []).flatMap((v) => {
    if (!isObj(v)) return [];
    const isMenu = v.type === "menu";
    if (!str(v.icon) && !isMenu && !(v.replace_config === true && str(v.icon_id))) return [];
    return [{
      id: str(v.icon_id), icon: str(v.icon) ?? "", tooltip: str(v.tooltip), order: num(v.order) ?? 0, conditions: v.conditions,
      tap: action(v.tap_action), hold: action(v.hold_action), double: action(v.double_tap_action), menu: isMenu ? v : undefined,
      menuId: str(v.menu_id), label: str(v.label), variables: isObj(v.variables) ? v.variables : undefined,
      replace: v.replace_config === true, remove: v.remove === true,
    }];
  });
}

export interface TileDef { id?: string; label?: string; entity?: string; internal?: string; icon?: string; iconSource?: string; attribute?: string; multiplier?: number; precision?: number; unit?: string; tap?: Obj; hold?: Obj; double?: Obj; conditions?: unknown; tooltip?: string; translations?: Obj; order: number; variables?: Obj; builtin?: string }

export function userTiles(list: unknown): (TileDef & { replace?: boolean; remove?: boolean })[] {
  return (Array.isArray(list) ? list : []).flatMap((v) => {
    if (!isObj(v)) return [];
    return [{
      id: str(v.tile_id), label: str(v.label), entity: str(v.entity), internal: str(v.internal_variable), icon: str(v.icon), iconSource: str(v.icon_source),
      attribute: str(v.attribute), multiplier: num(v.multiplier), precision: num(v.precision), unit: str(v.unit),
      tap: action(v.tap_action), hold: action(v.hold_action), double: action(v.double_tap_action), conditions: v.conditions, tooltip: str(v.tooltip),
      translations: isObj(v.translations) ? v.translations : undefined, order: num(v.order) ?? 0, variables: isObj(v.variables) ? v.variables : undefined,
      replace: v.replace_config === true, remove: v.remove === true,
    }];
  });
}

export function tileValue(t: TileDef, states: States, internal: Obj): string | undefined {
  let raw: unknown;
  if (t.internal) raw = internal[t.internal];
  else {
    const e = t.entity ? states(t.entity) : undefined;
    if (!e) return undefined;
    raw = t.attribute ? e.attributes[t.attribute] : e.state;
  }
  if (raw === undefined || raw === null) return undefined;
  let text = String(raw);
  const n = num(raw);
  if (n !== undefined && typeof raw !== "boolean" && (t.multiplier !== undefined || t.precision !== undefined)) {
    const v = n * (t.multiplier ?? 1);
    text = t.precision !== undefined ? v.toFixed(clamp(Math.round(t.precision), 0, 6)) : String(Math.round(v * 100) / 100);
  }
  if (t.translations && text in t.translations) text = String(t.translations[text]);
  return t.unit ? `${text} ${t.unit}` : text;
}

/** `vacuum.x.attributes.battery_icon` → that attribute; `sensor.y` → its state. */
export function iconFromSource(src: string | undefined, states: States): string | undefined {
  if (!src) return undefined;
  const m = /^([a-z_]+\.[a-z0-9_]+)(?:\.attributes\.([A-Za-z0-9_]+))?$/.exec(src);
  if (!m) return undefined;
  const e = states(m[1]!);
  const v = m[2] ? e?.attributes[m[2]] : e?.state;
  return typeof v === "string" && v.includes(":") ? v : undefined;
}

// ---------- presets and calibration ----------

export function presetsOf(config: Obj): Obj[] {
  const { additional_presets, ...main } = config;
  return [main, ...(Array.isArray(additional_presets) ? additional_presets.filter(isObj) : [])];
}

export type CalSource = { kind: "camera" } | { kind: "points"; points: CalPoint[] } | { kind: "entity"; entity: string; attribute?: string } | { kind: "identity" } | { kind: "platform" } | { kind: "none" };

export function calibrationSource(preset: Obj): CalSource {
  const c = preset.calibration_source;
  const camera = isObj(preset.map_source) ? str(preset.map_source.camera) : undefined;
  if (!isObj(c)) return camera ? { kind: "camera" } : { kind: "none" };
  if (c.camera === true) return { kind: "camera" };
  if (Array.isArray(c.calibration_points)) return { kind: "points", points: calibrationPoints(c.calibration_points) };
  if (str(c.entity)) return { kind: "entity", entity: str(c.entity)!, attribute: str(c.attribute) };
  if (c.identity === true) return { kind: "identity" };
  if (str(c.platform)) return { kind: "platform" };
  return camera ? { kind: "camera" } : { kind: "none" };
}
