import type { HassEntity } from "@homatic/sdk";
import { num } from "./common.tsx";

export type Kind = "washer" | "dryer" | "dishwasher" | "fridge" | "water-heater";
export type Status = "off" | "idle" | "standby" | "running" | "paused" | "done" | "delayed" | "error" | "heating" | "ready" | "unavailable";
export type Phase = "wash" | "rinse" | "spin" | "dry" | "cool" | "heat";

const low = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** A cycle phase from a status or program text (en, fr, de, hu). */
export function phaseOf(text: string): Phase | undefined {
  const t = low(text);
  if (/rins|rinc|spul|oblit/.test(t)) return "rinse";
  if (/spin|essor|schleud|centrif/.test(t)) return "spin";
  if (/cool|refroid|abkuhl|hut/.test(t)) return "cool";
  if (/dry|sech|trock|szarit/.test(t)) return "dry";
  if (/heat|chauff|heiz|melegit/.test(t)) return "heat";
  if (/wash|lav|wasch|mos/.test(t)) return "wash";
  return undefined;
}

/**
 * The status, as the original documents it: a descriptive `entity` state is used as is; an input_boolean /
 * binary_sensor on = running; a plug (entity or switch) that is on, or power alone, goes by `threshold`.
 * Returns the free text too when the entity says something the card has no word for (*Rinsing*).
 */
export function statusOf(kind: Kind, entity: HassEntity | undefined, sw: HassEntity | undefined, watts: number | undefined, threshold: number): { status: Status; text?: string } {
  const domain = entity?.entity_id?.split(".")[0] ?? "";
  const s = low(entity?.state);
  const plugOff = (domain === "switch" && s === "off") || (sw?.entity_id && sw.state === "off");
  if (entity?.entity_id && domain !== "switch" && s && s !== "unavailable" && s !== "unknown") {
    if (domain === "binary_sensor" || domain === "input_boolean") return { status: s === "on" ? (kind === "water-heater" ? "heating" : "running") : "idle" };
    if (/^(off|false|power_?off|aus|ki)$/.test(s)) return { status: "off" };
    if (/error|fault|fehler|hiba|panne/.test(s)) return { status: "error" };
    if (/pause/.test(s)) return { status: "paused" };
    if (/delay|differe|verzog|kesleltet/.test(s)) return { status: "delayed" };
    if (/finish|done|end|termine|fertig|kesz|complete/.test(s)) return { status: "done" };
    if (/^(idle|standby|ready|inactive|veille|bereit|on|attente)$/.test(s)) return { status: kind === "water-heater" && s === "on" ? "ready" : s === "standby" || s === "veille" ? "standby" : "idle" };
    if (/heat|chauff/.test(s) && kind === "water-heater") return { status: "heating" };
    if (/run|cours|marche|betrieb|mukod|cycle|program/.test(s) || phaseOf(s)) return { status: "running" };
    return { status: "running", text: String(entity.state) };
  }
  if (plugOff) return { status: "off" };
  if (watts !== undefined) {
    if (watts > threshold) return { status: kind === "water-heater" ? "heating" : "running" };
    return { status: kind === "water-heater" ? "ready" : kind === "fridge" ? "idle" : sw?.entity_id || domain === "switch" ? "standby" : "idle" };
  }
  if (entity?.entity_id && (s === "unavailable" || s === "unknown")) return { status: "unavailable" };
  if (domain === "switch") return { status: s === "on" ? "running" : "off" };
  return { status: "idle" };
}

/** Seconds left from minutes, `H:MM[:SS]` or an end timestamp. */
export function remainingSecs(e: HassEntity, now: number): number | undefined {
  const s = String(e.state ?? "");
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) { const t = Date.parse(s); return Number.isFinite(t) ? Math.max(0, Math.round((t - now) / 1000)) : undefined; }
  const m = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
  const n = num(s);
  if (n === undefined) return undefined;
  const u = String(e.attributes.unit_of_measurement ?? "min").toLowerCase();
  return Math.round(n * (u.startsWith("s") ? 1 : u.startsWith("h") ? 3600 : 60));
}

export const STATUS_COLORS: Record<Status, string> = {
  running: "#3b82f6", heating: "#f97316", paused: "#f59e0b", delayed: "#a855f7", done: "#22c55e", ready: "#22c55e",
  error: "#ef4444", idle: "#9ca3af", standby: "#9ca3af", off: "#9ca3af", unavailable: "#9ca3af",
};
