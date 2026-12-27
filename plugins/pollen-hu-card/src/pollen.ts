/** Pollen names as the pollen_hu integration reports them (unaccented, lowercase) → display names. */
export const NAMES: Record<string, { hu: string; en: string }> = {
  alternaria: { hu: "Alternaria", en: "Alternaria" },
  balvanyfa: { hu: "Bálványfa", en: "Tree of heaven" },
  bukk: { hu: "Bükk", en: "Beech" },
  ciprusfelek: { hu: "Ciprusfélék", en: "Cypress family" },
  tiszafafelek: { hu: "Tiszafafélék", en: "Yew family" },
  "ciprusfelek/tiszafafelek": { hu: "Ciprus-/tiszafafélék", en: "Cypress / yew" },
  csalanfelek: { hu: "Csalánfélék", en: "Nettle family" },
  dio: { hu: "Dió", en: "Walnut" },
  eger: { hu: "Éger", en: "Alder" },
  eperfafelek: { hu: "Eperfafélék", en: "Mulberry family" },
  epicoccum: { hu: "Epicoccum", en: "Epicoccum" },
  fenyofelek: { hu: "Fenyőfélék", en: "Pine family" },
  fuz: { hu: "Fűz", en: "Willow" },
  gyertyan: { hu: "Gyertyán", en: "Hornbeam" },
  hars: { hu: "Hárs", en: "Linden" },
  juhar: { hu: "Juhar", en: "Maple" },
  kenderfelek: { hu: "Kenderfélék", en: "Hemp family" },
  koris: { hu: "Kőris", en: "Ash" },
  libatopfelek: { hu: "Libatopfélék", en: "Goosefoot family" },
  lorom: { hu: "Lórom", en: "Dock" },
  mogyoro: { hu: "Mogyoró", en: "Hazel" },
  nyar: { hu: "Nyár", en: "Poplar" },
  nyir: { hu: "Nyír", en: "Birch" },
  parlagfu: { hu: "Parlagfű", en: "Ragweed" },
  pazsitfufelek: { hu: "Pázsitfűfélék", en: "Grasses" },
  platan: { hu: "Platán", en: "Plane tree" },
  szil: { hu: "Szil", en: "Elm" },
  tolgy: { hu: "Tölgy", en: "Oak" },
  utifu: { hu: "Útifű", en: "Plantain" },
  urom: { hu: "Üröm", en: "Mugwort" },
};

/** Concentration levels 0–4 (ÁNTSZ): not present, low, medium, high, very high. */
export const LEVEL_COLORS = ["#9e9e9e", "#43a047", "#fdd835", "#fb8c00", "#e53935"] as const;

export interface Pollen { key: string; name: string; level: number }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function displayName(raw: string, language: string): string {
  const n = NAMES[raw.trim().toLowerCase()];
  if (!n) return cap(raw.trim());
  return language.startsWith("hu") ? n.hu : n.en;
}

/** The `pollens` attribute's entries whose level is above `above` (like the original: `parseInt(value) > above`). */
export function pollensOf(attr: unknown, above: number, language: string): Pollen[] {
  const list = Array.isArray(attr) ? attr : attr && typeof attr === "object" ? Object.values(attr) : [];
  const out: Pollen[] = [];
  list.forEach((p, i) => {
    if (!p || typeof p !== "object") return;
    const { name, value } = p as { name?: unknown; value?: unknown };
    const level = parseInt(String(value), 10);
    if (typeof name !== "string" || !Number.isFinite(level) || level <= above) return;
    out.push({ key: `${name}-${i}`, name: displayName(name, language), level: Math.min(4, level) });
  });
  return out;
}

/** The sensor entity id: `entity`, a full id in `sensor_name`, else `sensor.<sensor_name>` (default `pollen_hu`). */
export function sensorId(cfg: Record<string, unknown>): string {
  if (typeof cfg.entity === "string" && cfg.entity.includes(".")) return cfg.entity.trim();
  const name = typeof cfg.sensor_name === "string" && cfg.sensor_name.trim() ? cfg.sensor_name.trim() : "pollen_hu";
  return name.includes(".") ? name : `sensor.${name}`;
}
