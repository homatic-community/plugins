import { mock } from "@homatic/testing";

export const BUDAPEST = { latitude: 47.5, longitude: 19.04 };
export const ents = (home: { latitude: number; longitude: number } | null = BUDAPEST) => ({
  ...mock.entities(mock.light("light.k")),
  ...(home ? { "zone.home": { state: "zoning", attributes: { ...home, friendly_name: "Home" } } } : {}),
});
export const minimal = { type: "custom:horizon-card", time_zone: "UTC" };
export const allFields = { sunrise: true, sunset: true, dawn: true, noon: true, dusk: true, azimuth: true, elevation: true, moonrise: true, moonset: true, moon_phase: true };
