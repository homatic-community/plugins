// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  refresh: string;
  refreshing: string;
  updated(time: string): string;
  noData: string;
  failed: string;
  denied: string;
  topic: string;
  payload: string;
  base: string;
  notFound(id: string): string;
  devices(n: number): string;
  type: Record<string, string>;
  links: string;
  clear: string;
  map: string;
}

const en: Strings = {
  refresh: "Refresh",
  refreshing: "Refreshing…",
  updated: (t) => `Updated ${t}`,
  noData: "No network map yet. Tap Refresh to ask Zigbee2MQTT for one (it can take a minute).",
  failed: "Zigbee2MQTT didn't answer the network map request.",
  denied: "The network map isn't available to this card.",
  topic: "`mqtt_topic` must end in `/bridge/request/networkmap`.",
  payload: "`mqtt_payload` must be a raw request (`{ type: raw, routes: true }`); graphviz and plantuml maps can't be drawn.",
  base: "The MQTT base topic may only contain letters, digits, `_` and `-`.",
  notFound: (id) => `Entity ${id} not found; showing the map from Zigbee2MQTT directly.`,
  devices: (n) => (n === 1 ? "1 device" : `${n} devices`),
  type: { Coordinator: "Coordinator", Router: "Router", EndDevice: "End device" },
  links: "Links (LQI)",
  clear: "Clear selection",
  map: "Zigbee network map",
};

const hu: Strings = {
  refresh: "Frissítés",
  refreshing: "Frissítés…",
  updated: (t) => `Frissítve: ${t}`,
  noData: "Még nincs hálózati térkép. A Frissítés gombbal lekérheted a Zigbee2MQTT-től (akár egy percig is tarthat).",
  failed: "A Zigbee2MQTT nem válaszolt a hálózati térkép kérésére.",
  denied: "A hálózati térkép nem érhető el ennek a kártyának.",
  topic: "Az `mqtt_topic` végének `/bridge/request/networkmap`-nek kell lennie.",
  payload: "Az `mqtt_payload` csak raw kérés lehet (`{ type: raw, routes: true }`); graphviz és plantuml térkép nem rajzolható.",
  base: "Az MQTT alap topic csak betűket, számokat, `_` és `-` jelet tartalmazhat.",
  notFound: (id) => `A(z) ${id} entitás nem található; a térkép közvetlenül a Zigbee2MQTT-től jön.`,
  devices: (n) => `${n} eszköz`,
  type: { Coordinator: "Koordinátor", Router: "Router", EndDevice: "Végeszköz" },
  links: "Kapcsolatok (LQI)",
  clear: "Kijelölés törlése",
  map: "Zigbee hálózati térkép",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
