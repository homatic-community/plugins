import type { HassEntity, JSONValue } from "@homatic/sdk";

export const entities = (o: { away?: boolean } = {}): Record<string, Partial<HassEntity>> => ({
  "person.anna": { state: o.away ? "not_home" : "home", attributes: { friendly_name: "Anna", latitude: o.away ? 47.3 : 47.4979, longitude: o.away ? 19.2 : 19.0402, icon: "mdi:account" } },
  "device_tracker.van": { state: "not_home", attributes: { friendly_name: "Van", latitude: 46.25, longitude: 20.15, source_type: "gps" } },
  "zone.office": { state: "0", attributes: { friendly_name: "Office", latitude: 47.51, longitude: 19.08, icon: "mdi:briefcase" } },
  "device_tracker.lost": { state: "unavailable", attributes: { friendly_name: "Lost" } },
});

export const config = { type: "custom:weather-radar-card" } as Record<string, JSONValue>;
