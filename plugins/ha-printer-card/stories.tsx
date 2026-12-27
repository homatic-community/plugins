// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, epson, epsonCfg, printer } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });
const full = { entity: "sensor.hp_m277", plug_entity: "switch.printer_socket", power_entity: "sensor.printer_socket_power", printing_watts: 60, paper_entity: "binary_sensor.printer_tray_1", print_entity: "script.print_test_page", refresh_entity: "button.printer_refresh" };

export default defineStories([
  s("Minimal (discovered supplies)", { entity: "sensor.hp_m277" }, printer()),
  s("Printing, everything", full, printer("printing")),
  s("Cartridges inside, Hungarian", { entity: "sensor.hp_m277", cartridge_style: "inside", paper_entity: "binary_sensor.printer_tray_1" }, printer(), { locale: { language: "hu", uses24h: true } }),
  s("Bars, ordered by level", { entity: "sensor.hp_m277", cartridge_style: "bars", cartridge_order: "level" }, printer()),
  s("Epson inkjet, named cartridges, waste box", epsonCfg, epson()),
  s("Stopped (jam)", { entity: "sensor.hp_m277" }, printer("Paper jam")),
  s("Offline (socket off)", full, printer("offline")),
  s("Name on top, extra entities, no counters", { entity: "sensor.hp_m277", name_position: "top", show_counters: false, extra_entities: [{ entity: "sensor.hp_m277_uptime", name: "Uptime" }] }, printer()),
  s("Office printer, two rows", { entity: "sensor.hp_m277", printer_type: "office", cartridge_rows: 2 }, printer()),
  s("Compact: icon", { ...full, compact: true }, printer()),
  s("Compact: side", { ...full, compact: "side" }, printer()),
  s("Missing entity", {}, {}),
]);
