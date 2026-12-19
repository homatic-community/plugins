// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { areas, card, entities, floors } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config: { ...card, ...config }, entities: entities() as never, areas: areas as never, floors: floors as never, locale: en, ...extra });

export default defineStories([
  s("Basic table", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Sorted, headers with icons", { sort_by: "Power-", columns: [{ name: "Name", data: "name", icon: "mdi:flash" }, { name: "Power", data: "power_consumption", suffix: " W", align: "right" }, { name: "Energy", data: "state", align: "right" }] }),
  s("Footer with totals", { display_footer: true, columns: [{ name: "Name", data: "name", footer_type: "text", footer_text: "Total" }, { name: "Power", data: "power_consumption", suffix: " W", footer_type: "sum", align: "right" }, { name: "Energy", data: "state", footer_type: "average", align: "right" }] }),
  s("Auto format and search", { auto_format: true, enable_search: true, columns: [{ name: "Name", data: "name" }, { name: "Energy", data: "state", align: "right" }] }),
  s("List attribute expanded into rows", { entities: ["sensor.pump_energy", "sensor.oven_energy"], columns: [{ name: "Name", data: "name" }, { name: "Tag", data: "tags" }] }),
  s("Area, floor and entity list", { entities: ["sensor.pump_energy", "light.desk"], columns: [{ name: "Name", data: "name" }, { name: "Area", data: "area" }, { name: "Floor", data: "floor" }] }),
  s("Static data", { entities: [], static_data: { rows: [{ city: "Vienna", temp: 21 }, { city: "Budapest", temp: 24 }] }, columns: [{ name: "City", data: "city" }, { name: "Temp", data: "temp", suffix: " °C", align: "right" }] }),
  s("Formatters", { entities: ["sensor.updated"], columns: [{ name: "Since", data: "state", fmt: "time_passed" }, { name: "Duration", data: "seconds", fmt: "duration_h" }] }),
  s("Clickable rows, max rows, scrolling", { clickable: true, max_rows: 2, max_height: "120px" }),
  s("Cell actions", { columns: [{ name: "Name", data: "name", tap_action: { action: "navigate", navigation_path: "/lovelace/cell[1]" } }, { name: "Node", data: "node_id" }] }),
  s("Unsupported: action source and modify", { action: "weather.get_forecasts", columns: [{ name: "Name", data: "name", modify: "x.toUpperCase()" }] }),
  s("No columns", { columns: [] }),
  s("Nothing matches", { entities: { include: "nomatch" } }),
  s("Entities not readable", {}, { entities: {} as never }),
  s("Failed action", { columns: [{ name: "Name", data: "name", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }] }, { serviceError: "EFAILED", play: async (r: R) => { await r.press(r.find("Pressable", (p) => String(p.props.accessibilityLabel).startsWith("cell"))); } }),
]);
