// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { jk, minimal, seplos } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown> = jk(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: entities as never, locale: en, history: mock.history.auto, ...extra });

export default defineStories([
  s("Default", {}),
  s("Discharging, 4 columns, mV delta", { cellColumns: 4, deltaVoltageUnit: "mV" }, jk("jk_bms", { current: -18.5, soc: 41 })),
  s("Balancing (flow line and bitmask)", { tempSensorsCount: 2 }, jk("jk_bms", { balancing: 0.6, mask: "0b10000000" })),
  s("Incremental cells, no resistances, split rows", { cellLayout: "incremental", showResistances: false, showCondensed: false }),
  s("Heater and temperature sensors", { hasHeater: 1, tempSensorsCount: 2, batteryName: "Garage" }),
  s("Custom title, hidden buttons", { title: "Server room battery", showButtons: false }),
  s("Cells only", { showTitle: false, showButtons: false, showMain: false, cellColumns: 4 }),
  s("BMS error", {}, jk("jk_bms", { errors: "Cell undervoltage protection" })),
  s("Core reactor", { layout: "core-reactor", tempSensorsCount: 2, hasHeater: 1 }),
  s("Core reactor balancing", { layout: "core-reactor" }, jk("jk_bms", { balancing: 0.4, current: -6 })),
  s("Bank overview", {
    layout: "bank-overview", title: "Solar Storage Bank", deltaVoltageUnit: "mV", cellColumns: 4,
    packs: [{ name: "Pack 1 · JK", prefix: "jk_bms_1" }, { name: "Pack 2 · JK", prefix: "jk_bms_2" }, { name: "Pack 3 · Seplos V3", bmsModel: "seplos_v3_ble", prefix: "seplos_bms_v3_ble", packIndex: 1 }],
  }, { ...jk("jk_bms_1"), ...jk("jk_bms_2", { current: -4, soc: 18 }), ...seplos() }),
  s("Bank overview, pack expanded", { layout: "bank-overview", packs: [{ name: "Pack 1", prefix: "jk_bms_1" }, { name: "Pack 2", prefix: "jk_bms_2" }] },
    { ...jk("jk_bms_1"), ...jk("jk_bms_2") }, { play: async (r: { press(n: unknown): Promise<void>; findAll(t: string): { props: Record<string, unknown> }[] }) => { await r.press(r.findAll("Pressable").filter((p) => p.props.fillWidth)[0]); } }),
  s("Seplos V3 BLE", { bmsModel: "seplos_v3_ble", prefix: "seplos_bms_v3_ble" }, seplos()),
  s("Custom prefix and cell prefix", { prefix: "sensor.server_room_06xu", entities: { cell_prefix: "sensor.server_room_06xu_cell_voltage_" } }, jk("server_room_06xu")),
  s("Hungarian", {}, jk(), { locale: { language: "hu", uses24h: true } }),
  s("Narrow card", { cellColumns: 4 }, jk(), { layout: { width: 220 } }),
  s("No data (wrong prefix)", { prefix: "jk_bms_9" }),
]);
