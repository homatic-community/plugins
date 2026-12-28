import { mock } from "@homatic/testing";

const NOW = mock.NOW;
const at = (min: number) => Math.round((NOW + min * 60_000) / 1000);
export const departures = () => [
  { route: "57", headsign: "Máriaremete", departure: at(0), color: "#009EE3" },
  { route: "M2", headsign: "Örs vezér tere", departure: at(4), color: "#E41F18" },
  { route: "956", headsign: "Hűvösvölgy, Budapest Nagy Állomás", departure: at(11), color: "#000000", night: true },
  { route: "61", headsign: "Móricz Zsigmond körtér", departure: at(25), color: "#FFD500" },
];
export const env = (deps = departures(), extra: Record<string, unknown> = {}) => ({
  "sensor.templom_ter": { state: "4", attributes: { stop_name: "Templom tér", direction: "Dél felé", departures: deps, ...extra } },
});
