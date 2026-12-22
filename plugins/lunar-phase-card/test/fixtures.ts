import { mock } from "@homatic/testing";

export const HOME = { latitude: 48, longitude: 11 };
export const entities = () => ({
  "zone.home": { state: "zoning", attributes: { friendly_name: "Home", ...HOME } },
  "sensor.cabin": { state: "ok", attributes: { friendly_name: "Cabin", latitude: -34.6, longitude: -58.4 } },
  "sensor.no_place": { state: "ok", attributes: { friendly_name: "Nowhere" } },
  ...mock.entities(mock.light("light.lamp")),
});
export const card = { type: "custom:lunar-phase-card" };
export const badge = { type: "custom:lunar-phase-badge" };
/** Moments (UTC) near the main phases of June 2026, for stories and tests. */
export const AT = {
  newMoon: Date.UTC(2026, 5, 15, 12),
  crescent: Date.UTC(2026, 5, 18, 20),
  firstQuarter: Date.UTC(2026, 5, 21, 12),
  gibbous: Date.UTC(2026, 5, 25, 12),
  fullMoon: Date.UTC(2026, 5, 29, 23),
  waning: Date.UTC(2026, 6, 3, 12),
  lastQuarter: Date.UTC(2026, 6, 7, 12),
  oldCrescent: Date.UTC(2026, 6, 11, 4),
};
