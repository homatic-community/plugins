// Pure helpers: entity list, templates, volume maths, remote commands, artwork rules, glob patterns.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
export const strs = (v: unknown): string[] => (typeof v === "string" ? v.split(",").map((x) => x.trim()).filter((x) => x) : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export interface EntityCfg { id: string; name?: string; raw: Obj }
/** `entities`: a string, a list of strings or objects with `entity_id` (or `entity`). */
export function entityList(v: unknown): EntityCfg[] {
  const list = typeof v === "string" ? [v] : Array.isArray(v) ? v : [];
  const out: EntityCfg[] = [];
  for (const x of list) {
    if (typeof x === "string") out.push({ id: x, raw: {} });
    else if (isObj(x)) { const id = typeof x.entity_id === "string" ? x.entity_id : typeof x.entity === "string" ? x.entity : undefined; if (id) out.push({ id, name: typeof x.name === "string" ? x.name : undefined, raw: x }); }
  }
  return out;
}

/** Template presets: only what maps onto options this card has. */
export function applyTemplate(c: Obj): Obj {
  switch (c.template) {
    case "tiny": case "tiny_player": return { card_type: "tiny", ...c };
    case "dedicated_grouping": case "players": case "group_players": return { card_type: "players", ...c };
    case "large_modern": return { control_layout: "modern", adaptive_controls: true, ...c };
    case "crisp_clean": return { control_layout: "modern", details_alignment: "center", volume_mode: "stepper", ...c };
    case "minimal_mini": return { always_collapsed: "mini", volume_mode: "stepper", artwork_object_fit: "no_artwork", ...c };
    case "normal_mini": return { always_collapsed: "mini", ...c };
    case "quick_and_easy": return { show_chip_row: "always", always_show_quick_group: true, ...c };
    case "huge_yamp": return { control_layout: "modern", adaptive_controls: true, adaptive_text: true, ...c };
    default: return c;
  }
}

export type CardType = "default" | "tiny" | "players" | "remote" | "search" | "up_next";
export function cardType(c: Obj): CardType {
  const t = String(c.card_type ?? "default");
  if (t === "tiny" || t === "tiny_player" || c.always_collapsed === "tiny") return "tiny";
  if (t === "players" || t === "group_players") return "players";
  if (t === "remote" || t === "search" || t === "up_next") return t;
  return "default";
}

/** Collapsed display mode from `always_collapsed` (legacy booleans) and `collapse_on_idle`. */
export function collapseMode(c: Obj, idle: boolean): "standard" | "mini" | "tiny" {
  const a = c.always_collapsed;
  const base = a === true || a === "mini" ? "mini" : a === "tiny" ? "tiny" : "standard";
  if (base !== "standard") return base;
  return c.collapse_on_idle === true && idle ? "mini" : "standard";
}

export const has = (e: HassEntity, f: number) => ((Number(e.attributes.supported_features) || 0) & f) !== 0;
export const FEATURE = { SEEK: 2, VOLUME_SET: 4, VOLUME_MUTE: 8, PREV: 16, NEXT: 32, TURN_ON: 128, TURN_OFF: 256, SELECT_SOURCE: 2048, STOP: 4096, SHUFFLE: 32768, REPEAT: 262144, GROUPING: 524288 };
export const missing = (e: HassEntity) => e.state === "unavailable" && Object.keys(e.attributes).length === 0;
export const volumePct = (e: HassEntity) => { const v = Number(e.attributes.volume_level); return Number.isFinite(v) ? Math.round(v * 100) : 0; };

/** Controls of the player in display order, minus the hidden ones. */
export function controlsFor(e: HassEntity, hidden: string[], o: { stopForPause?: boolean }): string[] {
  const playing = e.state === "playing";
  const podcast = ["podcast", "audiobook"].includes(String(e.attributes.media_content_type ?? ""));
  const list: string[] = [];
  if (has(e, FEATURE.SHUFFLE)) list.push("shuffle");
  if (has(e, FEATURE.PREV)) list.push("previous");
  if (podcast) list.push("skip_back");
  list.push(o.stopForPause ? "stop" : "play_pause");
  if (podcast) list.push("skip_forward");
  if (has(e, FEATURE.NEXT)) list.push("next");
  if (has(e, FEATURE.REPEAT)) list.push("repeat");
  if (has(e, FEATURE.STOP) && !o.stopForPause && playing) list.push("stop");
  if (has(e, FEATURE.TURN_ON) || has(e, FEATURE.TURN_OFF)) list.push("power");
  return list.filter((x) => !hidden.includes(x));
}

/** Group members that follow the main player's volume change by the same amount (`group_volume: false` opts out). */
export function followers(main: string, members: string[], optOut: string[]): string[] { return members.filter((m) => m !== main && !optOut.includes(m)); }
export const shiftVolume = (current: number, delta: number) => Math.max(0, Math.min(100, current + delta));

export function globToRegExp(p: string): RegExp {
  return new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`, "i");
}
export const matchesAny = (patterns: string[], id: string, name: string) => patterns.some((p) => globToRegExp(p).test(id) || globToRegExp(p).test(name));

/** Remote commands per platform: Android TV remotes use DPAD key names, others the plain names. */
export const REMOTE_BUTTONS = ["up", "down", "left", "right", "select", "back", "home", "menu", "power"] as const;
const ANDROID: Record<string, string> = { up: "DPAD_UP", down: "DPAD_DOWN", left: "DPAD_LEFT", right: "DPAD_RIGHT", select: "DPAD_CENTER", back: "BACK", home: "HOME", menu: "MENU", power: "POWER" };
export function remoteCommand(button: string, platform: string | undefined, custom: unknown, entityId: string): string {
  let map: Obj = {};
  if (typeof custom === "string") { try { const v = JSON.parse(custom); if (isObj(v)) map = v; } catch { /* ignore */ } } else if (isObj(custom)) map = custom;
  const own = map[button];
  if (typeof own === "string") return own;
  if (platform === "androidtv_remote" || platform === "androidtv" || /android|shield|fire/.test(entityId)) return ANDROID[button] ?? button;
  return button;
}

export const FIELD_ATTR: Record<string, string> = { title: "media_title", artist: "media_artist", album: "media_album_name", content_id: "media_content_id", channel: "media_channel", app_name: "app_name", content_type: "media_content_type" };
/** First `media_artwork_overrides` rule that matches the playing media (a single match key each); `/local/` images only. */
export function artworkOverride(e: HassEntity, rules: unknown, selectedId: string): string | undefined {
  const local = (u: unknown) => (typeof u === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(u) ? u : undefined);
  for (const r of arr(rules)) {
    if (r.missing_art === true || r.missing_art_url !== undefined) continue;
    let hit = false;
    for (const [k, a] of Object.entries(FIELD_ATTR)) {
      const want = r[`${k}_equals`] ?? r[k] ?? r[`media_${k}`];
      if (typeof want === "string") hit = String(e.attributes[a] ?? "") === want;
      const re = r[`${k}_regexp`];
      if (typeof re === "string") { try { hit = new RegExp(re).test(String(e.attributes[a] ?? "")); } catch { hit = false; } }
      if (hit) break;
    }
    if (!hit && typeof r.entity === "string") hit = r.entity === selectedId;
    if (hit && local(r.image_url)) return local(r.image_url);
  }
  return undefined;
}
export function missingArt(rules: unknown): string | undefined {
  for (const r of arr(rules)) {
    const u = r.missing_art_url ?? (r.missing_art === true ? r.image_url : undefined);
    if (typeof u === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(u)) return u;
  }
  return undefined;
}

export const localPath = (v: unknown) => (typeof v === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v) ? v : undefined);

export function elapsed(e: HassEntity, now: number): number {
  const pos = Number(e.attributes.media_position);
  if (!Number.isFinite(pos)) return 0;
  const upd = typeof e.attributes.media_position_updated_at === "string" ? Date.parse(e.attributes.media_position_updated_at) : NaN;
  const extra = e.state === "playing" && Number.isFinite(upd) ? Math.max(0, (now - upd) / 1000) : 0;
  const dur = Number(e.attributes.media_duration);
  return Math.max(0, Math.min(Number.isFinite(dur) && dur > 0 ? dur : Infinity, pos + extra));
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", gray: "#808080", grey: "#808080", purple: "#800080", pink: "#ffc0cb" };
export function colour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(s)) return s;
  const h3 = s.match(/^#([0-9a-f]{3})$/);
  if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  const rgb = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return NAMED[s];
}

export interface Action { name?: string; icon?: string; service?: string; service_data?: Obj; data?: Obj; target?: Obj; action?: string; navigation_path?: string; menu_item?: string; placement: string; trigger: string; script_variable: boolean; sync_entity_helper?: string; raw: Obj }
export function actionsOf(...lists: unknown[]): Action[] {
  const out: Action[] = [];
  for (const l of lists) for (const a of arr(l)) out.push({
    name: typeof a.name === "string" ? a.name : undefined, icon: typeof a.icon === "string" ? a.icon : undefined, service: typeof a.service === "string" ? a.service : undefined,
    service_data: isObj(a.service_data) ? a.service_data : undefined, data: isObj(a.data) ? a.data : undefined, target: isObj(a.target) ? a.target : undefined, action: typeof a.action === "string" ? a.action : undefined,
    navigation_path: typeof a.navigation_path === "string" ? a.navigation_path : undefined, menu_item: typeof a.menu_item === "string" ? a.menu_item : undefined,
    placement: String(a.placement ?? (a.in_menu === true ? "menu" : a.in_menu === "hidden" ? "hidden" : "chip")), trigger: String(a.card_trigger ?? "none"),
    script_variable: a.script_variable === true, sync_entity_helper: typeof a.sync_entity_helper === "string" ? a.sync_entity_helper : undefined, raw: a,
  });
  return out;
}
export function splitService(s: unknown): [string, string] | undefined {
  const m = typeof s === "string" ? s.match(/^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/) : null;
  return m ? [m[1]!, m[2]!] : undefined;
}
