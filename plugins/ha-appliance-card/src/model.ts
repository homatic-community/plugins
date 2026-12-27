import type { HassEntity } from "@homatic/sdk";

export type Cfg = Record<string, unknown>;

/** The card's own words for a state: label, colour and whether the drawing moves. */
export type Canon =
  | "off" | "idle" | "standby" | "on" | "running" | "preheating" | "keep_warm" | "paused" | "done" | "delayed" | "error"
  | "attention" | "unavailable" | "heating" | "cooling" | "charging" | "discharging" | "cleaning" | "returning" | "docked"
  | "playing" | "printing" | "ready" | "left_on";

export const STEPS = ["prewash", "soaking", "weighing", "filling", "washing", "rinsing", "draining", "spinning", "drying", "cooling", "anti_crease", "steam", "heating"] as const;
export type Step = (typeof STEPS)[number];

const CANON = new Set<string>(["off", "idle", "standby", "on", "running", "preheating", "keep_warm", "paused", "done", "delayed", "error", "attention", "unavailable", "heating", "cooling", "charging", "discharging", "cleaning", "returning", "docked", "playing", "printing", "ready", "left_on"]);

export const ACTIVE = new Set<Canon>(["on", "running", "preheating", "keep_warm", "heating", "cooling", "charging", "discharging", "cleaning", "returning", "playing", "printing"]);
/** A cycle in progress (time left and progress bar are meaningful). */
export const IN_CYCLE = new Set<Canon>(["running", "preheating", "paused", "heating", "cooling", "cleaning", "printing", "returning"]);

export const COLORS: Record<string, string> = {
  running: "#3b82f6", cleaning: "#3b82f6", printing: "#3b82f6", playing: "#3b82f6", returning: "#3b82f6", on: "#3b82f6", charging: "#22c55e",
  discharging: "#f59e0b", preheating: "#f97316", heating: "#f97316", keep_warm: "#f97316", cooling: "#06b6d4", paused: "#f59e0b",
  delayed: "#a855f7", done: "#22c55e", ready: "#22c55e", error: "#ef4444", attention: "#ef4444", left_on: "#ef4444",
};

const key = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
/** The last part of an enum like `BSH.Common.EnumType.OperationState.Run`, as words. */
const tail = (s: string) => key(s.includes(".") && !/^\d/.test(s) ? s.slice(s.lastIndexOf(".") + 1) : s).replace(/[\s-]+/g, "_");

/** A washer / dryer / dishwasher step out of a state or phase word, in several integrations' spellings. */
export function stepOf(raw: string): Step | undefined {
  const t = tail(raw);
  const rules: [RegExp, Step][] = [
    [/pre_?wash|prelavage|vorwasch|elomos/, "prewash"], [/soak|tremp|einweich|aztat/, "soaking"], [/weigh|pesee|wieg|detect/, "weighing"],
    [/fill|remplis|wasserzulauf|vizfelvetel/, "filling"], [/rins|rincage|spul|oblit/, "rinsing"], [/drain|vidange|abpump|szivattyuz/, "draining"],
    [/spin|essor|schleuder|centrif/, "spinning"], [/anti_?crease|anti_?wrinkle|antifroiss|knitter|wrinkle|gyurod/, "anti_crease"],
    [/cool|refroid|abkuhl|hut/, "cooling"], [/dry|sech|trockn|szarit/, "drying"], [/steam|vapeur|dampf|goz/, "steam"],
    [/heat|chauff|aufheiz|melegit/, "heating"], [/wash|lavage|main_?wash|waschen|mos(as|o)/, "washing"],
  ];
  return rules.find(([re]) => re.test(t))?.[1];
}

/**
 * A raw state as one of the card's states. `state_map` wins (exact raw value, then `"*"`); then the domain's
 * own vocabulary (climate's hvac_action, vacuum, media players), then words common to appliance integrations.
 */
export function canonOf(e: HassEntity, stateMap: Record<string, unknown> | undefined): { canon: Canon; step?: Step } {
  const raw = String(e.state ?? "");
  if (stateMap) {
    const hit = Object.entries(stateMap).find(([k]) => k === raw || key(k) === key(raw)) ?? (stateMap["*"] !== undefined && raw !== "unavailable" ? ["*", stateMap["*"]] : undefined);
    if (hit) {
      const v = key(String(hit[1])).replace(/[\s-]+/g, "_");
      if (CANON.has(v)) return { canon: v as Canon };
      if ((STEPS as readonly string[]).includes(v)) return { canon: "running", step: v as Step };
    }
  }
  const domain = e.entity_id?.split(".")[0] ?? "";
  if (raw === "unavailable" || raw === "unknown" || raw === "") return { canon: "unavailable" };
  if (domain === "climate") {
    if (raw === "off") return { canon: "off" };
    const a = String(e.attributes.hvac_action ?? "");
    if (a === "heating" || a === "preheating") return { canon: "heating" };
    if (a === "cooling") return { canon: "cooling" };
    if (a === "drying") return { canon: "running", step: "drying" };
    if (a === "fan") return { canon: "running" };
    return { canon: a === "off" ? "off" : "idle" };
  }
  if (domain === "vacuum" || domain === "lawn_mower") {
    const m: Record<string, Canon> = { cleaning: "cleaning", mowing: "running", docked: "docked", returning: "returning", paused: "paused", idle: "idle", error: "error" };
    return { canon: m[raw] ?? "idle" };
  }
  if (domain === "media_player") {
    const m: Record<string, Canon> = { playing: "playing", paused: "paused", idle: "idle", on: "on", off: "off", standby: "standby", buffering: "playing" };
    return { canon: m[raw] ?? "on" };
  }
  if (domain === "water_heater") return { canon: raw === "off" ? "off" : "on" };
  const t = tail(raw);
  if (/^(off|false|power_?off|poweroff|aus|kikapcsolva|disconnected|closed)$/.test(t)) return { canon: "off" };
  if (/^(on|true|power_?on|an|bekapcsolva|open)$/.test(t)) return { canon: "on" };
  if (/error|fault|fail|alarm|panne|fehler|hiba|abort/.test(t)) return { canon: "error" };
  if (/action_?required|attention|intervention/.test(t)) return { canon: "attention" };
  if (/delay|scheduled|programme_?differe|wait|timer_?set|reserv|kesleltet/.test(t)) return { canon: "delayed" };
  if (/pause|interrupt|suspend|szunet/.test(t)) return { canon: "paused" };
  if (/preheat|prechauff|vorheiz|elomeleg/.test(t)) return { canon: "preheating" };
  if (/keep_?warm|warming|maintien|warmhalt|melegen/.test(t)) return { canon: "keep_warm" };
  if (/^(end|ended|finish|finished|done|complete|completed|termine|fertig|kesz|program_?end|cycle_?end|end_?of_?cycle)$/.test(t)) return { canon: "done" };
  if (/charging|en_?charge|ladt/.test(t) && !/not|dis/.test(t)) return { canon: "charging" };
  if (/discharg/.test(t)) return { canon: "discharging" };
  if (/print/.test(t)) return { canon: "printing" };
  if (/^(heat|heating|chauffe|heizen|fut)$/.test(t)) return { canon: "heating" };
  const step = stepOf(raw);
  if (step) return { canon: "running", step };
  if (/run|working|work|operat|in_?use|active|busy|cook|brew|clean|program|cycle|start|marche|lauft|betrieb|mukod|en_?cours/.test(t)) return { canon: "running" };
  if (/^(idle|inactive|ready|stop|stopped|none|sleep|standby|veille|bereit|keszenlet|tetlen|off_?line)$/.test(t)) return { canon: t === "standby" || t === "veille" || t === "keszenlet" ? "standby" : "idle" };
  return { canon: "idle" };
}

export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/** Seconds left from a remaining-time entity: a number in its unit, `H:MM:SS`, or a finish timestamp. */
export function remainingSeconds(e: HassEntity, unitCfg: unknown, now: number): number | undefined {
  const s = String(e.state ?? "");
  if (s === "unavailable" || s === "unknown" || s === "") return undefined;
  const unit = typeof unitCfg === "string" && unitCfg !== "auto" ? unitCfg : String(e.attributes.unit_of_measurement ?? "");
  if (unit === "timestamp" || e.attributes.device_class === "timestamp" || /^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const t = Date.parse(s);
    return Number.isFinite(t) ? Math.max(0, Math.round((t - now) / 1000)) : undefined;
  }
  const hms = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(s);
  if (hms) return hms[3] !== undefined ? Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]) : Number(hms[1]) * 3600 + Number(hms[2]) * 60;
  const n = num(s);
  if (n === undefined) return undefined;
  const u = unit.toLowerCase();
  const mult = u === "seconds" || u === "s" || u === "sec" ? 1 : u === "hours" || u === "h" ? 3600 : u === "ms" ? 0.001 : u === "d" ? 86400 : 60;
  return Math.max(0, Math.round(n * mult));
}

/** `LaundryCare.Washer.Program.Auto40` → "Auto 40", `cotton_eco` → "Cotton eco", `Rapid20Min` → "Rapid 20 Min". */
export function cleanProgram(raw: string): string {
  let s = raw.includes(".") && !/\s/.test(raw) ? raw.slice(raw.lastIndexOf(".") + 1) : raw;
  s = s.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/(\d)([A-Za-z])/g, "$1 $2").replace(/\s+/g, " ").trim();
  if (s === s.toLowerCase() || s === s.toUpperCase()) s = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  return s;
}

/** A state value as Home Assistant shows it: number with the entity's precision and unit. */
export function formatValue(e: HassEntity, opts: { hideUnit?: boolean; valueMap?: Record<string, unknown>; on: string; off: string; language: string }): string {
  const s = String(e.state ?? "");
  if (opts.valueMap && opts.valueMap[s] !== undefined) return String(opts.valueMap[s]);
  if (s === "on") return opts.on;
  if (s === "off") return opts.off;
  const n = num(s);
  const unit = opts.hideUnit ? "" : String(e.attributes.unit_of_measurement ?? "");
  if (n !== undefined) {
    const p = num(e.attributes.display_precision);
    const digits = p !== undefined ? p : Math.abs(n) >= 100 || Number.isInteger(n) ? 0 : 1;
    const txt = n.toLocaleString(opts.language.startsWith("hu") ? "hu-HU" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return unit ? `${txt}${unit === "%" ? "" : " "}${unit}` : txt;
  }
  return unit ? `${s} ${unit}` : s;
}

export function hhmm(t: number, uses24h: boolean): string {
  const d = new Date(t);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return uses24h ? `${String(h).padStart(2, "0")}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** An entity-ish config value: an id, or `{ entity, label?, icon?, … }`. */
export function entry(v: unknown): ({ entity: string } & Record<string, unknown>) | undefined {
  if (typeof v === "string" && v.includes(".")) return { entity: v };
  if (v && typeof v === "object" && !Array.isArray(v) && typeof (v as Cfg).entity === "string") return v as { entity: string } & Record<string, unknown>;
  return undefined;
}

export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

/** Config keys the card reads itself; every other `*_entity` becomes a line. */
export const HANDLED = new Set([
  "state_entity", "power_entity", "energy_entity", "program_entity", "active_program_entity", "remaining_time_entity", "progress_entity",
  "delay_entity", "delay_set_entity", "door_entity", "alerts_entity", "connectivity_entity", "toggle_entity", "start_entity", "pause_entity",
  "resume_entity", "stop_entity", "phase_entity", "current_temperature_entity", "target_temperature_entity", "history_entity",
  "filter_reset_entity", "plug_entity",
]);

/** Whether an alert entity is raised: on / true / active / present / problem, or a word other than none/ok on an enum sensor. */
export function alertRaised(e: HassEntity): string | undefined {
  const s = String(e.state ?? "");
  if (["on", "true", "active", "present", "confirmed", "problem", "detected", "low", "empty"].includes(s.toLowerCase())) return "";
  const opts = e.attributes.options;
  if (Array.isArray(opts) && opts.some((o) => /^(none|ok|no_?error|normal)$/i.test(String(o))) && !/^(none|ok|no_?error|normal|unavailable|unknown)$/i.test(s)) return cleanProgram(s);
  return undefined;
}

/** The control a config key points at, and the service that runs it. */
export function controlCall(entity: string, kind: "start" | "pause" | "resume" | "stop" | "toggle", e: HassEntity, cfg: Cfg): { domain: string; service: string; data: Record<string, unknown> } | undefined {
  const domain = entity.split(".")[0] ?? "";
  if (kind === "toggle") {
    if (domain === "button" || domain === "input_button") return { domain, service: "press", data: {} };
    if (domain === "script") return { domain: "script", service: "turn_on", data: {} };
    return { domain: ["switch", "input_boolean", "fan", "light", "climate", "media_player", "humidifier", "water_heater"].includes(domain) ? domain : "homeassistant", service: "toggle", data: {} };
  }
  switch (domain) {
    case "button": case "input_button": return { domain, service: "press", data: {} };
    case "script": return { domain: "script", service: "turn_on", data: {} };
    case "automation": return { domain: "automation", service: "trigger", data: {} };
    case "scene": return { domain: "scene", service: "turn_on", data: {} };
    case "select": case "input_select": {
      const opts = Array.isArray(e.attributes.options) ? e.attributes.options.map(String) : [];
      const option = typeof cfg[`${kind}_option`] === "string" ? String(cfg[`${kind}_option`]) : opts.length === 1 ? opts[0] : undefined;
      return option === undefined ? undefined : { domain, service: "select_option", data: { option } };
    }
    case "number": case "input_number": {
      const value = num(cfg[`${kind}_value`]);
      return value === undefined ? undefined : { domain, service: "set_value", data: { value } };
    }
    case "switch": case "input_boolean":
      return { domain, service: kind === "start" || kind === "resume" ? "turn_on" : "turn_off", data: {} };
    case "vacuum": return { domain, service: kind === "start" || kind === "resume" ? "start" : kind === "pause" ? "pause" : "return_to_base", data: {} };
    case "lawn_mower": return { domain, service: kind === "start" || kind === "resume" ? "start_mowing" : kind === "pause" ? "pause" : "dock", data: {} };
    default: return undefined;
  }
}
