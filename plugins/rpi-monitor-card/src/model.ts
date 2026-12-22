// Pure helpers: the RPi daemon's attributes, severity colouring and value formatting.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export interface Range { from?: number | string; to?: number | string; color?: string }
export interface OsColor { os?: string; color?: string }
export interface ActionConfig { action?: string; [k: string]: JSONValue | undefined }
export interface Config {
  entity?: string; name?: string; name_prefix?: string; card_style?: string; temp_scale?: string;
  fs_severity?: Range[]; temp_severity?: Range[]; memory_severity?: Range[]; os_update_severity?: Range[]; os_age?: OsColor[];
  show_title?: boolean; show_os_age?: boolean; show_update_age?: boolean; show_daemon_upd?: boolean; show_os_upd_count?: boolean;
  tap_action?: ActionConfig; hold_action?: ActionConfig; double_tap_action?: ActionConfig;
}

/** A Homatic colour token or hex for `undefined` = the default text colour. */
export type Tone = string | undefined;

const DEFAULT_FS: Range[] = [{ color: "default", from: 0, to: 59 }, { color: "orange", from: 60, to: 84 }, { color: "red", from: 85, to: 100 }];
const DEFAULT_TEMP: Range[] = [{ color: "default", from: 0, to: 59 }, { color: "orange", from: 60, to: 79 }, { color: "red", from: 80, to: 100 }];
const DEFAULT_MEM: Range[] = [{ color: "red", from: 75, to: 100 }, { color: "orange", from: 61, to: 74 }, { color: "default", from: 0, to: 60 }];
const DEFAULT_UPD: Range[] = [{ color: "red", from: 100, to: 10000 }, { color: "orange", from: 25, to: 99 }, { color: "default", from: 0, to: 24 }];
const DEFAULT_AGE: Range[] = [{ color: "default", from: 0, to: 3 }, { color: "orange", from: 4, to: 5 }, { color: "red", from: 6, to: 1_000_000 }];
const DEFAULT_OS: OsColor[] = [{ color: "red", os: "stretch" }, { color: "red", os: "jessie" }, { color: "red", os: "wheezy" }];

const NAMES: Record<string, string> = {
  red: "error", orange: "warning", yellow: "warning", green: "success", white: "#ffffff", black: "#000000", blue: "#0000ff", gray: "#808080", grey: "#808080",
  purple: "#800080", pink: "#ffc0cb", cyan: "#00ffff", lime: "#00ff00", brown: "#a52a2a", gold: "#ffd700", teal: "#008080",
  primary: "primary", secondary: "secondary", accent: "accent", error: "error", warning: "warning", success: "success",
};

/** A CSS colour from the config as a token or hex; `default`, empty and unknown colours give `undefined`. */
export function tone(c: unknown): Tone {
  if (typeof c !== "string") return undefined;
  const s = c.trim().toLowerCase();
  if (s === "" || s === "default") return undefined;
  if (NAMES[s]) return NAMES[s];
  const h3 = s.match(/^#([0-9a-f]{3})$/);
  if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  const rgb = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return undefined;
}

const num = (v: unknown): number => (v === "" || v === null || v === undefined ? NaN : Number(v));

/** Later matching ranges win, like the original. A list that isn't a list of ranges falls back to the defaults. */
export function severity(value: unknown, custom: unknown, fallback: Range[]): Tone {
  const n = num(value);
  if (Number.isNaN(n)) return undefined;
  const list = Array.isArray(custom) ? (custom as Range[]).filter((r) => r && typeof r === "object") : fallback;
  let color: unknown;
  for (const r of list) if (n >= num(r.from) && n <= num(r.to)) color = r.color;
  return tone(color);
}
export const fsTone = (v: unknown, c: Config) => severity(v, c.fs_severity, DEFAULT_FS);
export const tempTone = (v: unknown, c: Config) => severity(v, c.temp_severity, DEFAULT_TEMP);
export const memTone = (v: unknown, c: Config) => severity(v, c.memory_severity, DEFAULT_MEM);
export const updTone = (v: unknown, c: Config) => severity(v, c.os_update_severity, DEFAULT_UPD);
export const ageTone = (minutes: number): Tone => severity(minutes, undefined, DEFAULT_AGE);

export function osTone(name: string, c: Config): Tone {
  const list = Array.isArray(c.os_age) ? c.os_age : DEFAULT_OS;
  let color: unknown;
  for (const r of list) if (r && r.os === name) color = r.color;
  return tone(color);
}

/** Daemon version colour: latest = default, one of the recent releases = orange, older = red. */
export function daemonTone(current: string, latest: string[]): Tone {
  if (latest.length > 0 && current !== "") return latest[0] === current ? undefined : latest.includes(current) ? "warning" : "error";
  return "warning";
}

export function daemonMessage(current: string, latest: string[]): string {
  if (latest.length > 0 && current !== "") return current < latest[0]! ? `${current} ---> ${latest[0]}` : "";
  return current !== "" ? "{no info avail.}" : "v?.?.? {no info avail.}";
}

const CIRCLE: [string, number][] = [["circle-outline", 0], ["circle-slice-1", 13], ["circle-slice-2", 25], ["circle-slice-3", 38], ["circle-slice-4", 50], ["circle-slice-5", 63], ["circle-slice-6", 75], ["circle-slice-7", 88], ["circle-slice-8", 100]];
export function circleIcon(percent: number): string {
  if (Number.isNaN(percent)) return "mdi:file-percent";
  return `mdi:${(CIRCLE.find(([, max]) => percent <= max) ?? CIRCLE[CIRCLE.length - 1]!)[0]}`;
}

/** The sensor's attribute as text ("" when missing); lists stay lists. */
export function attr(e: HassEntity, key: string): string {
  const v = e.attributes[key];
  return v === undefined || v === null ? "" : Array.isArray(v) ? v.join(",") : String(v);
}

/** Used storage %: `fs_used_prcnt`, else the (older daemons') `fs_free_prcnt` value, as the original does. */
export function fsUsed(e: HassEntity): string {
  const used = attr(e, "fs_used_prcnt");
  return used !== "" ? used : attr(e, "fs_free_prcnt");
}

/** Used memory %: `mem_used_prcnt`, else computed from `memory.size_mb` / `free_mb`. */
export function memUsed(e: HassEntity): string {
  const direct = attr(e, "mem_used_prcnt");
  if (direct !== "") return direct;
  const m = e.attributes.memory;
  if (m && typeof m === "object" && !Array.isArray(m)) {
    const size = Number(m.size_mb); const free = Number(m.free_mb);
    if (size > 0 && Number.isFinite(free)) return ((size - free) / size * 100).toFixed(0);
  }
  return "";
}

export function temperature(raw: string, celsius: boolean): string {
  if (raw === "" || Number.isNaN(Number(raw))) return "n/a";
  return celsius ? raw : (Number(raw) * 9 / 5 + 32).toFixed(1);
}

/** "9:41" → "9h:41m" in every part that has a colon. */
export function uptime(raw: string): string {
  return raw.split(" ").map((p) => (p.includes(":") ? `${p.split(":")[0]}h:${p.split(":")[1]}m` : p)).join(" ");
}

export function interfaces(raw: string, names: { ether: string; wifi: string; bluetooth: string }): string {
  const out: string[] = [];
  if (raw.includes("e")) out.push(names.ether);
  if (raw.includes("w")) out.push(names.wifi);
  if (raw.includes("b")) out.push(names.bluetooth);
  return out.join(", ");
}

/** Whole minutes since the sensor's state (the report time), or -1 when it isn't a time. */
export function minutesSince(state: string, now: number): number {
  const t = Date.parse(state);
  return Number.isNaN(t) ? -1 : Math.max(0, Math.round((now - t) / 60_000));
}

export function dateText(iso: string, language: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try { return d.toLocaleDateString(language); } catch { return d.toISOString().slice(0, 10); }
}
