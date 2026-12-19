// Pure helpers of the meteoalarm card: one adapter per integration turns entity states into alerts.
import { isObj, numOf, str, type Obj } from "./weather.ts";
import type { Level } from "./strings.ts";

export const EVENTS = ["Nuclear Event", "Hurricane", "Tornado", "Coastal Event", "Tsunami", "Forest Fire", "Avalanches", "Earthquake", "Volcanic Activity", "Flooding", "Sea Event", "Thunderstorms", "Rain", "Snow/Ice", "High Temperature", "Low Temperature", "Dust", "Wind", "Fog", "Air Quality", "Unknown Event"] as const;
export const LEVELS: Level[] = ["yellow", "orange", "red"];
export const INTEGRATIONS = ["meteoalarm", "meteofrance", "dwd", "env_canada", "nina", "burze_dzis_net", "weatheralerts"] as const;
export type Integration = (typeof INTEGRATIONS)[number];

export const EVENT_ICONS: Record<string, string> = {
  "Nuclear Event": "mdi:radioactive", Hurricane: "mdi:weather-hurricane", Tornado: "mdi:weather-tornado", "Coastal Event": "mdi:waves", Tsunami: "mdi:waves-arrow-right", "Forest Fire": "mdi:fire", Avalanches: "mdi:landslide",
  Earthquake: "mdi:vibrate", "Volcanic Activity": "mdi:volcano", Flooding: "mdi:home-flood", "Sea Event": "mdi:sail-boat", Thunderstorms: "mdi:weather-lightning", Rain: "mdi:weather-pouring", "Snow/Ice": "mdi:weather-snowy-heavy",
  "High Temperature": "mdi:thermometer-high", "Low Temperature": "mdi:thermometer-low", Dust: "mdi:blur", Wind: "mdi:weather-windy", Fog: "mdi:weather-fog", "Air Quality": "mdi:air-filter", "Unknown Event": "mdi:alert-circle-outline",
};

export interface Alert { level: Level; event: string; headline?: string; caption?: string; source: string }

/** The event type a free text describes (English, German, French, Polish, Hungarian keywords). */
export function classify(text: string | undefined): string {
  const t = (text ?? "").toLowerCase();
  const rules: [RegExp, string][] = [
    [/thunder|gewitter|orage|burz[ay]|zivatar|lightning|storm_?$/, "Thunderstorms"], [/tornado|tromb|trąb/, "Tornado"], [/hurricane|orkan|ouragan/, "Hurricane"],
    [/flood|hochwasser|überschwemm|crue|powód|árvíz/, "Flooding"], [/avalanche|lawin|lavina/, "Avalanches"], [/forest fire|waldbrand|incendie|pożar|erdőtűz/, "Forest Fire"],
    [/snow|ice|glatt|schnee|neige|verglas|śnieg|szron|gołoled|hó|jég|blizzard|freezing rain/, "Snow/Ice"], [/fog|nebel|brouillard|mgł|köd/, "Fog"],
    [/heat|hitze|canicule|upa[lł]|hőség|high temp|uv/, "High Temperature"], [/frost|kälte|froid|mr[oó]z|cold|low temp|hideg/, "Low Temperature"],
    [/coastal|küste|vagues|submersion|surf/, "Coastal Event"], [/tsunami/, "Tsunami"], [/earthquake|erdbeben|trzęsienie|földrengés/, "Earthquake"], [/volcan/, "Volcanic Activity"],
    [/rain|regen|pluie|deszcz|opad|eső|precip|shower/, "Rain"], [/wind|sturm|böen|vent|storm|silny|szél|gale/, "Wind"], [/dust|staub|pył|por\b/, "Dust"], [/air quality|luftqualit/, "Air Quality"], [/sea |marine|see\b/, "Sea Event"], [/nuclear|nukle/, "Nuclear Event"],
  ];
  return rules.find(([re]) => re.test(t))?.[1] ?? "Unknown Event";
}

const colourLevel = (v: unknown): Level | undefined => {
  const t = String(v ?? "").toLowerCase();
  if (/yellow|jaune|gelb|sárga|żółt/.test(t)) return "yellow";
  if (/orange|narancs|pomarańcz/.test(t)) return "orange";
  if (/red|rouge|rot\b|piros|czerw/.test(t)) return "red";
  return undefined;
};
const severityLevel = (v: unknown): Level | undefined => {
  const t = String(v ?? "").toLowerCase();
  if (/extreme|red/.test(t)) return "red";
  if (/severe|orange/.test(t)) return "orange";
  if (/moderate|minor|yellow/.test(t)) return "yellow";
  return undefined;
};

export interface Ent { entity_id: string; state: string; attributes: Obj }
const on = (e: Ent) => e.state !== "off" && e.state !== "unavailable" && e.state !== "unknown" && e.state !== "0" && e.state !== "";
const MF: Record<string, string> = { "vent violent": "Wind", "pluie-inondation": "Rain", orages: "Thunderstorms", crues: "Flooding", "neige-verglas": "Snow/Ice", canicule: "High Temperature", "grand-froid": "Low Temperature", avalanches: "Avalanches", "vagues-submersion": "Coastal Event" };
const AWARENESS: Record<string, string> = { "1": "Wind", "2": "Snow/Ice", "3": "Thunderstorms", "4": "Fog", "5": "High Temperature", "6": "Low Temperature", "7": "Coastal Event", "8": "Forest Fire", "9": "Avalanches", "10": "Rain", "11": "Unknown Event", "12": "Flooding", "13": "Rain" };

/** The alerts one entity reports for an integration. */
export function alertsOf(integration: Integration, e: Ent): Alert[] {
  const a = e.attributes, source = e.entity_id;
  const out: Alert[] = [];
  const push = (level: Level | undefined, event: string, headline?: string, caption?: string) => { if (level) out.push({ level, event, headline: headline || undefined, caption, source }); };
  switch (integration) {
    case "meteoalarm": {
      if (!on(e)) return out;
      const parts = String(a.awareness_level ?? "").split(";").map((x) => x.trim());
      const level = colourLevel(parts[1]) ?? severityLevel(a.severity);
      const type = String(a.awareness_type ?? "").split(";").map((x) => x.trim());
      const event = AWARENESS[type[0] ?? ""] ?? classify(type[1] ?? str(a.event));
      push(level, event, str(a.headline) ?? str(a.event));
      return out;
    }
    case "meteofrance": {
      for (const [k, v] of Object.entries(a)) { const ev = MF[k.toLowerCase()]; if (ev) push(colourLevel(v), ev); }
      return out;
    }
    case "dwd": {
      const n = numOf(a.warning_count) ?? 0;
      const advance = /advance/.test(e.entity_id);
      for (let i = 1; i <= Math.min(n, 20); i++) {
        const lvl = numOf(a[`warning_${i}_level`]);
        const level: Level | undefined = lvl === undefined ? undefined : lvl >= 4 ? "red" : lvl === 3 ? "orange" : lvl >= 1 ? "yellow" : undefined;
        const name = str(a[`warning_${i}_name`]) ?? str(a[`warning_${i}_headline`]);
        push(level, classify(`${name ?? ""} ${str(a[`warning_${i}_type`]) ?? ""}`), str(a[`warning_${i}_headline`]) ?? name, advance ? "advance" : "current");
      }
      return out;
    }
    case "env_canada": {
      const alerts = Array.isArray(a.alerts) ? a.alerts.filter(isObj) : [];
      const level: Level = /warning/.test(e.entity_id) ? "red" : /watch/.test(e.entity_id) ? "orange" : "yellow";
      for (const al of alerts) push(level, classify(str(al.title) ?? str(al.type)), str(al.title));
      return out;
    }
    case "nina": {
      if (!on(e)) return out;
      push(severityLevel(a.severity) ?? "yellow", classify(str(a.headline)), str(a.headline));
      return out;
    }
    case "burze_dzis_net": {
      if (!on(e)) return out;
      const lvl = numOf(a.level) ?? numOf(a.poziom) ?? 1;
      push(lvl >= 3 ? "red" : lvl === 2 ? "orange" : "yellow", classify(e.entity_id.replace(/^[a-z_]+\./, "").replace(/burze[_ ]dzis[_ ]net/g, "")));
      return out;
    }
    case "weatheralerts": {
      const alerts = Array.isArray(a.alerts) ? a.alerts.filter(isObj) : [];
      for (const al of alerts) push(severityLevel(al.severity) ?? "yellow", classify(str(al.event) ?? str(al.title)), str(al.event) ?? str(al.title));
      return out;
    }
  }
}

export const rank = (l: Level) => LEVELS.indexOf(l);
/** Highest level first; the original order within a level. */
export const sortAlerts = (xs: Alert[]) => xs.map((x, i) => ({ x, i })).sort((p, q) => rank(q.x.level) - rank(p.x.level) || p.i - q.i).map((p) => p.x);

/** Entity ids from the `entities` option: a string, a list of strings, an `{ entity }` object or a list of them. */
export function entityIds(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : raw === undefined || raw === null ? [] : [raw];
  const out: string[] = [];
  for (const x of list) { const id = typeof x === "string" ? x.trim() : isObj(x) ? str(x.entity) : undefined; if (id) out.push(id); }
  return out;
}

export interface Headlines { long: string; short: string; provided?: string }
/** The candidate headlines in the order the card tries them. */
export function headlinesOf(alert: Alert, override: boolean, levelWord: string, eventWord: string, warningWord: string): string[] {
  const long = `${levelWord} ${eventWord.toLowerCase()} ${warningWord}`;
  const list = [override ? undefined : alert.headline, long, eventWord].filter((x): x is string => !!x);
  return list;
}

/** Picks the headline and its font size for a width (points): see `scaling_mode`. */
export function fitHeadline(candidates: string[], width: number, mode: string, max = 22, min = 12): { text: string; size: number } {
  const w = (t: string, size: number) => t.length * size * 0.55;
  const first = candidates[0]!;
  if (mode === "disabled") return { text: first, size: max };
  if (mode === "scale") { const size = Math.max(min, Math.min(max, Math.floor(width / (first.length * 0.55)))); return { text: first, size }; }
  if (mode === "headline") return { text: candidates.find((c) => w(c, max) <= width) ?? candidates[candidates.length - 1]!, size: max };
  // headline_and_scale: the first candidate that fits at a size of at least `min`, scaled down as needed; else the shortest at `min`.
  const scaled = candidates.find((c) => w(c, min) <= width);
  if (scaled) return { text: scaled, size: Math.max(min, Math.min(max, Math.floor(width / (scaled.length * 0.55)))) };
  return { text: candidates[candidates.length - 1]!, size: min };
}
