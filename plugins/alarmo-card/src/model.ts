import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The arming states in the card's default order, with the Alarmo mode each one is armed with. */
export const ARM_STATES = ["armed_away", "armed_home", "armed_night", "armed_vacation", "armed_custom_bypass"] as const;
export type ArmState = (typeof ARM_STATES)[number];
export const MODE_OF: Record<ArmState, string> = { armed_away: "away", armed_home: "home", armed_night: "night", armed_vacation: "vacation", armed_custom_bypass: "custom" };
/** `supported_features` bits of alarm_control_panel. */
export const FEATURE_OF: Record<ArmState, number> = { armed_home: 1, armed_away: 2, armed_night: 4, armed_custom_bypass: 16, armed_vacation: 32 };

export const ICON: Record<string, string> = {
  disarmed: "mdi:shield-off", armed_away: "mdi:shield-lock", armed_home: "mdi:shield-home", armed_night: "mdi:shield-moon", armed_vacation: "mdi:shield-airplane",
  armed_custom_bypass: "mdi:security", arming: "mdi:shield-sync", pending: "mdi:shield-outline", triggered: "mdi:bell-ring", disarming: "mdi:shield-sync", unavailable: "mdi:shield-off",
};
export const COLOR: Record<string, string> = {
  disarmed: "#4caf50", armed_away: "#f44336", armed_home: "#f44336", armed_night: "#f44336", armed_vacation: "#f44336", armed_custom_bypass: "#f44336",
  arming: "#ff9800", pending: "#ff9800", triggered: "#f44336", disarming: "#ff9800",
};

/** `#rgb`, `#rrggbb`, `#rrggbbaa`; a theme token (`error`, ...) passes through. */
export function colorOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(t)) return t;
  if (/^#[0-9a-f]{3}$/.test(t)) return `#${t.slice(1).split("").map((c) => c + c).join("")}`;
  return /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t) ? t : undefined;
}

export interface StateCfg { hide?: boolean; button_label?: string; button_icon?: string; state_label?: string; color?: string; button_order?: number }
export const stateCfg = (states: unknown, s: string): StateCfg => {
  const c = isObj(states) && isObj(states[s]) ? (states[s] as Obj) : {};
  return { hide: c.hide === true, button_label: str(c.button_label), button_icon: str(c.button_icon), state_label: str(c.state_label), color: colorOf(c.color), button_order: typeof c.button_order === "number" ? c.button_order : 0 };
};

/** The arming states the alarm offers: Alarmo's enabled modes, else the entity's supported features. */
export function availableStates(areaModes: Obj | undefined, features: number): ArmState[] {
  return ARM_STATES.filter((st) => {
    if (areaModes) { const m = areaModes[MODE_OF[st]]; return isObj(m) ? m.enabled !== false : false; }
    return Number.isFinite(features) ? (features & FEATURE_OF[st]) !== 0 : true;
  });
}

/** `binary_sensor.front_door` -> `Front door`, for sensors the card can't read. */
export function prettyName(id: string): string {
  const t = (id.split(".")[1] ?? id).replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** The sensors listed in an `open_sensors` / `bypassed_sensors` attribute: a map of entity id to state, or a list of ids. */
export function sensorList(v: unknown): { id: string; state: string }[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string").map((id) => ({ id, state: "" }));
  if (isObj(v)) return Object.entries(v).map(([id, st]) => ({ id, state: typeof st === "string" ? st : "" }));
  return [];
}
