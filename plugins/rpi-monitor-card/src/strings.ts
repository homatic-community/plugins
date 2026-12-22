// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  unavailable(id: string): string;
  badStyle(v: string): string;
  badScale(v: string): string;
  prefix: string;
  rows: Record<"storageUse" | "storage" | "memoryUse" | "temperature" | "uptime" | "updated" | "os" | "model" | "interfaces", string>;
  glance: Record<"mem" | "upTime" | "upd", string>;
  ether: string;
  wifi: string;
  bluetooth: string;
  justNow: string;
  minAgo(n: number): string;
  hourAgo(n: number): string;
  dayAgo(n: number): string;
}

const en: Strings = {
  noEntity: "You need to associate an entity.",
  notFound: (id) => `Entity ${id} not found.`,
  unavailable: (id) => `Entity Unavailable: ${id}`,
  badStyle: (v) => `Illegal card_style: ${v} (must be full or glance).`,
  badScale: (v) => `Illegal temp_scale: ${v} (must be F or C).`,
  prefix: "RPi monitor",
  rows: { storageUse: "Storage Use", storage: "Storage", memoryUse: "Memory Use", temperature: "Temperature", uptime: "Up-time", updated: "Updated", os: "OS", model: "Model", interfaces: "Interfaces" },
  glance: { mem: "% Mem", upTime: "UpTime", upd: "Upd" },
  ether: "Ether", wifi: "WiFi", bluetooth: "Bluetooth",
  justNow: "just now",
  minAgo: (n) => `${n} min${n === 1 ? "" : "s"} ago`,
  hourAgo: (n) => `${n} hour${n === 1 ? "" : "s"} ago`,
  dayAgo: (n) => `${n} day${n === 1 ? "" : "s"} ago`,
};

const hu: Strings = {
  noEntity: "Add meg az entity mezőt.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  unavailable: (id) => `Az entitás nem elérhető: ${id}`,
  badStyle: (v) => `Érvénytelen card_style: ${v} (full vagy glance lehet).`,
  badScale: (v) => `Érvénytelen temp_scale: ${v} (F vagy C lehet).`,
  prefix: "RPi monitor",
  rows: { storageUse: "Tárhely használat", storage: "Tárhely", memoryUse: "Memória használat", temperature: "Hőmérséklet", uptime: "Üzemidő", updated: "Frissítve", os: "OS", model: "Modell", interfaces: "Interfészek" },
  glance: { mem: "% Mem", upTime: "Üzemidő", upd: "Frissítve" },
  ether: "Ethernet", wifi: "WiFi", bluetooth: "Bluetooth",
  justNow: "most",
  minAgo: (n) => `${n} perce`,
  hourAgo: (n) => `${n} órája`,
  dayAgo: (n) => `${n} napja`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
