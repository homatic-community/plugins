import type { HassEntity } from "@homatic/sdk";

export type PState = "printing" | "idle" | "sleep" | "warning" | "stopped" | "offline" | "unknown";
const P_STATES: PState[] = ["printing", "idle", "sleep", "warning", "stopped", "offline", "unknown"];
const key = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s-]+/g, "_").trim();
export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/** The printer's state in one of the card's words; `state_map` first. */
export function printerState(e: HassEntity, stateMap?: Record<string, unknown>): PState {
  const raw = String(e.state ?? "");
  if (stateMap) {
    const hit = Object.entries(stateMap).find(([k]) => k === raw || key(k) === key(raw));
    if (hit && (P_STATES as string[]).includes(String(hit[1]))) return hit[1] as PState;
  }
  const s = key(raw);
  if (s === "" || s === "unavailable" || /offline|unreachable|^off$|disconnected|hors_?ligne/.test(s)) return "offline";
  if (s === "unknown") return "unknown";
  if (/stop|error|jam|cover_?open|out_?of_?paper|no_?paper|replace|paper_?empty|door_?open|hiba|elakad/.test(s)) return "stopped";
  if (/warn|low|service|attention|figyel/.test(s)) return "warning";
  if (/print|process|busy|copy|scan|warming|nyomtat/.test(s)) return "printing";
  if (/sleep|power_?save|inpowersave|eco|veille|alvo/.test(s)) return "sleep";
  if (/idle|ready|online|normal|standby|pret|bereit|kesz/.test(s)) return "idle";
  return "unknown";
}

export const STATE_COLORS: Record<PState, string> = { printing: "#3b82f6", idle: "#22c55e", sleep: "#9ca3af", warning: "#f59e0b", stopped: "#ef4444", offline: "#9ca3af", unknown: "#9ca3af" };

const INK: [RegExp, string][] = [
  [/photo[_ ]?black|photoblack|\bpbk\b/, "#3a3a3a"], [/light[_ ]?cyan|\blc\b/, "#7fd8f7"], [/light[_ ]?magenta|\blm\b/, "#f59ac8"], [/matte[_ ]?black|\bmk\b/, "#2b2b2b"],
  [/black|schwarz|noir|fekete|negro|nero|\bbk\b|\bk\b/, "#1f1f1f"], [/cyan|cian|\bc\b/, "#00aeef"], [/magenta|\bm\b/, "#ec008c"], [/yellow|jaune|gelb|sarga|giallo|\by\b/, "#ffd400"],
  [/grey|gray|gris|grau|szurke/, "#8a8a8a"], [/red|rouge|piros/, "#e53935"], [/blue|bleu|kek/, "#1e63d6"], [/green|vert|zold/, "#2e9d47"], [/orange/, "#fb8c00"],
];

/** A supply's ink colour from its configured colour, IPP's marker colour or its name. */
export function inkColor(name: string, configured?: unknown, marker?: unknown): string | undefined {
  if (typeof configured === "string" && configured) return configured;
  if (typeof marker === "string" && /^#[0-9a-f]{6}$/i.test(marker)) return marker;
  const n = key(name).replace(/_/g, " ");
  for (const [re, c] of INK) if (re.test(n)) return c;
  return undefined;
}

export type Kind = "supply" | "part" | "waste" | "counter" | "other";

/** What a printer sensor is, from its id, name and unit. */
export function classify(e: HassEntity): Kind {
  const id = `${e.entity_id} ${String(e.attributes.friendly_name ?? "")}`.toLowerCase();
  const unit = String(e.attributes.unit_of_measurement ?? "").toLowerCase();
  if (/waste|maintenance_?box|maintenance box|collector|resid/.test(id) && unit === "%") return "waste";
  if (/drum|fuser|belt|transfer|roller|kit|unit_?remain|parts?_life|trommel|tambour|dob/.test(id) && unit === "%") return "part";
  if (e.attributes.marker_type !== undefined || ((/ink|toner|cartridge|tinte|encre|marker|tinta|festek/.test(id) || inkColor(id)) && unit === "%")) return "supply";
  if (/page|counter|count|impression|prints?\b|copies|scans?|fax|seiten|oldal/.test(id) && (unit === "" || /page|p$|sheet|oldal/.test(unit) || num(e.state) !== undefined)) return "counter";
  return "other";
}

export type Fn = "print" | "scan" | "copy" | "fax" | "total";
export function counterFn(e: HassEntity): { fn: Fn; color?: boolean } {
  const id = `${e.entity_id} ${String(e.attributes.friendly_name ?? "")}`.toLowerCase();
  const fn: Fn = /scan/.test(id) ? "scan" : /cop/.test(id) ? "copy" : /fax/.test(id) ? "fax" : /print|impress|druck|nyomt/.test(id) ? "print" : "total";
  return { fn, color: /colou?r|couleur|farb|szines/.test(id) ? true : /black|mono|b_?w|noir|schwarz|fekete/.test(id) ? false : undefined };
}

/** Strips the printer's name from the front of an entity name ("HP M277 Black toner" → "Black toner"). */
export function shortName(full: string, printer: string): string {
  if (printer && full.toLowerCase().startsWith(printer.toLowerCase()) && full.length > printer.length + 1) {
    const rest = full.slice(printer.length).replace(/^[\s:_-]+/, "");
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  return full;
}
