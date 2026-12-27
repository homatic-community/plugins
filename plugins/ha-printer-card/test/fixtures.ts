export const card = { type: "custom:ha-printer-card" };
const P = "sensor.hp_m277";
const ink = (color: string, level: number) => ({ state: String(level), attributes: { friendly_name: `HP M277 ${color} cartridge HP CF40${color.length}X`, unit_of_measurement: "%", marker_type: "toner-cartridge", marker_low_level: 10 } });

export const printer = (state = "idle", levels: number[] = [64, 12, 48, 80], extra: Record<string, unknown> = {}) => ({
  [P]: { state, attributes: { friendly_name: "HP M277", state_message: state === "printing" ? "Printing page 2 of 5" : undefined, uri_supported: "ipp://192.168.1.50/ipp/print" } },
  [`${P}_black_cartridge_hp_cf400x`]: ink("Black", levels[0]!),
  [`${P}_cyan_cartridge_hp_cf401x`]: ink("Cyan", levels[1]!),
  [`${P}_magenta_cartridge_hp_cf403x`]: ink("Magenta", levels[2]!),
  [`${P}_yellow_cartridge_hp_cf402x`]: ink("Yellow", levels[3]!),
  [`${P}_imaging_drum`]: { state: "71", attributes: { friendly_name: "HP M277 Imaging drum", unit_of_measurement: "%" } },
  [`${P}_page_counter`]: { state: "18342", attributes: { friendly_name: "HP M277 Page counter", unit_of_measurement: "pages" } },
  [`${P}_color_page_counter`]: { state: "6210", attributes: { friendly_name: "HP M277 Color print pages", unit_of_measurement: "pages" } },
  [`${P}_scan_counter`]: { state: "934", attributes: { friendly_name: "HP M277 Scan counter", unit_of_measurement: "pages" } },
  "switch.printer_socket": { state: state === "offline" ? "off" : "on", attributes: { friendly_name: "Printer socket" } },
  "sensor.printer_socket_power": { state: state === "printing" ? "420" : "8.4", attributes: { unit_of_measurement: "W" } },
  "binary_sensor.printer_tray_1": { state: "on", attributes: { device_class: "problem" } },
  "button.printer_refresh": { state: "unknown", attributes: {} },
  "script.print_test_page": { state: "off", attributes: {} },
  "sensor.hp_m277_uptime": { state: "1240", attributes: { friendly_name: "HP M277 Uptime", unit_of_measurement: "h" } },
  ...extra,
});

/** An Epson inkjet with its sensors named after part numbers only. */
export const epson = () => ({
  "sensor.epson_xp": { state: "Ready", attributes: { friendly_name: "Epson XP-7100" } },
  "sensor.t3781": { state: "35", attributes: { unit_of_measurement: "%" } },
  "sensor.t3782": { state: "8", attributes: { unit_of_measurement: "%" } },
  "sensor.t3783": { state: "52", attributes: { unit_of_measurement: "%" } },
  "sensor.t3784": { state: "90", attributes: { unit_of_measurement: "%" } },
  "sensor.epson_waste": { state: "93", attributes: { unit_of_measurement: "%" } },
});
export const epsonCfg = {
  entity: "sensor.epson_xp",
  printer_type: "inkjet",
  cartridges: [
    { entity: "sensor.t3781", name: "Black", color: "#1f1f1f" }, { entity: "sensor.t3782", name: "Cyan", color: "#00aeef" },
    { entity: "sensor.t3783", name: "Magenta", color: "#ec008c" }, { entity: "sensor.t3784", name: "Yellow", color: "#ffd400" },
    { entity: "sensor.epson_waste", name: "Waste", kind: "waste_fill" },
  ],
};
