// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { env } from "./test/fixtures.ts";

const config = { type: "custom:dot-matrix-departure-card", entity: "sensor.templom_ter" };
const hu = { language: "hu", uses24h: true };

export default defineStories([
  { name: "Default", config, entities: env() as never, locale: hu },
  { name: "Green LED, own title", config: { ...config, color: "#3dff6e", title: "Buszom haza" }, entities: env() as never, locale: hu },
  { name: "Route colours, 3 rows", config: { ...config, route_colors: true, rows: 3 }, entities: env() as never, locale: hu },
  { name: "Traffic alert", config, entities: env(undefined, { alert: "Terelés a Fehérvári úton, a 61-es villamos pótlóbusszal jár" }) as never, locale: hu },
  { name: "No background", config: { ...config, background: false }, entities: env() as never, locale: hu },
  { name: "No title", config: { ...config, show_title: false }, entities: env() as never, locale: hu },
  { name: "No departures", config, entities: env([]) as never, locale: hu },
  { name: "Sensor unavailable", config, entities: { "sensor.templom_ter": "unavailable" }, locale: hu },
  { name: "No entity", config: { type: "custom:dot-matrix-departure-card" }, entities: {}, locale: hu },
]);
