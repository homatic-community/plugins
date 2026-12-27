import type { HassEntity } from "@homatic/sdk";

export type GateState = "closed" | "open" | "opening" | "closing" | "moving" | "pedestrian" | "unlocked" | "vent" | "partial" | "jammed" | "unknown" | "bolt_out";
export const GATE_STATES: GateState[] = ["closed", "open", "opening", "closing", "moving", "pedestrian", "unlocked", "vent", "partial", "jammed", "unknown"];

const key = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** A gate state out of a cover, lock, contact or a word from a select / sensor; `state_map` first. */
export function gateState(e: HassEntity, stateMap?: Record<string, unknown>): GateState {
  const raw = String(e.state ?? "");
  if (stateMap) {
    const hit = Object.entries(stateMap).find(([k]) => k === raw || key(k) === key(raw));
    if (hit && (GATE_STATES as string[]).includes(String(hit[1]))) return hit[1] as GateState;
  }
  const s = key(raw);
  if (!e.entity_id || s === "unavailable" || s === "unknown" || s === "") return "unknown";
  const domain = e.entity_id.split(".")[0];
  if (domain === "binary_sensor") return s === "on" ? "open" : "closed";
  if (domain === "lock") {
    const m: Record<string, GateState> = { locked: "closed", unlocked: "unlocked", open: "open", opening: "opening", unlocking: "opening", locking: "closing", jammed: "jammed" };
    return m[s] ?? "unknown";
  }
  if (/jam|block|obstac|error|fault|hiba|elakad/.test(s)) return "jammed";
  if (/pieton|pedestrian|fussg|gyalog|personal/.test(s)) return "pedestrian";
  if (/vent|aera|szellozt/.test(s)) return "vent";
  if (/partial|partiel|teilw|resz/.test(s)) return "partial";
  if (/opening|ouverture|en_?cours_?d_?ouv|offnet|nyilik|nyitas/.test(s)) return "opening";
  if (/closing|fermeture|schliesst|zarodik|zaras/.test(s)) return "closing";
  if (/moving|mouvement|bewegt|mozog|stopped|stop/.test(s)) return s.includes("stop") ? "partial" : "moving";
  if (/^(closed|close|ferme|fermee|geschlossen|zarva|zart|off|locked|false|0)$/.test(s)) return "closed";
  if (/^(open|opened|ouvert|ouverte|offen|geoffnet|nyitva|nyitott|on|true|1)$/.test(s)) return "open";
  return "unknown";
}

/** Open fraction for the drawing: the cover's position when asked, else from the state. */
export function openFraction(state: GateState, position: number | undefined, drawPosition: boolean): number {
  if (drawPosition && position !== undefined && ["opening", "closing", "moving", "partial", "open", "pedestrian"].includes(state)) return Math.max(0, Math.min(1, position / 100));
  const m: Partial<Record<GateState, number>> = { open: 1, opening: 0.5, closing: 0.5, moving: 0.5, pedestrian: 0.3, vent: 0.1, partial: 0.4, unlocked: 0.04, bolt_out: 0.9 };
  return m[state] ?? 0;
}

export const COLORS: Record<GateState, string> = {
  closed: "#22c55e", open: "#f97316", opening: "#3b82f6", closing: "#3b82f6", moving: "#3b82f6", pedestrian: "#f59e0b",
  unlocked: "#f59e0b", vent: "#f59e0b", partial: "#f59e0b", jammed: "#ef4444", unknown: "#9ca3af", bolt_out: "#ef4444",
};

export const FINISHES: Record<string, string> = {
  wood: "#9a6b3f", oak: "#b8894f", sand: "#d8c39a", white: "#e5e7eb", gray: "#9ca3af", anthracite: "#3f4448", black: "#1f2328",
  green: "#2f6b46", burgundy: "#7a2433", blue: "#2c4f7c", brown: "#6b4a2f",
};

/** The service that sends a command to an entity: cover services, a lock, or the same impulse on a dry contact. */
export function commandCall(entity: string, cmd: "open" | "close" | "stop", lockOpen: "unlock" | "open" = "unlock"): { domain: string; service: string } | undefined {
  const domain = entity.split(".")[0] ?? "";
  switch (domain) {
    case "cover": return { domain, service: cmd === "open" ? "open_cover" : cmd === "close" ? "close_cover" : "stop_cover" };
    case "lock": return cmd === "stop" ? undefined : { domain, service: cmd === "close" ? "lock" : lockOpen === "open" ? "open" : "unlock" };
    case "button": case "input_button": return { domain, service: "press" };
    case "script": return { domain: "script", service: "turn_on" };
    case "switch": case "input_boolean": return { domain, service: "turn_on" };
    default: return undefined;
  }
}
