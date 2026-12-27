// A P1S with an AMS, as the ha-bambulab integration registers them (entity ids follow the device names).
type Ent = { state: string; attributes?: Record<string, unknown> };
type Reg = { entity_id: string; translation_key: string; platform: string };

export const PRINTER = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
export const AMS = "0f9e8d7c6b5a49382716051f2e3d4c5b";
export const NOW = Date.UTC(2026, 11, 27, 12, 0, 0);

function device(id: string, name: string, model: string, prefix: string, ents: [string, string, Ent][]) {
  const entities: Record<string, Ent> = {};
  const reg: Reg[] = [];
  for (const [domain, key, e] of ents) {
    const entity_id = `${domain}.${prefix}_${key}`;
    entities[entity_id] = e;
    reg.push({ entity_id, translation_key: key.replace(/_\d+$/, (m) => (key.startsWith("tray") ? "" : m)), platform: "bambu_lab" });
  }
  return { entities, device: { id, name, manufacturer: "Bambu Lab", model, entities: reg } };
}

export interface PrinterState {
  status?: string; stage?: string; progress?: number; remaining?: number; layer?: number; layers?: number;
  nozzle?: number; nozzleTarget?: number; bed?: number; bedTarget?: number; chamber?: number; light?: "on" | "off"; door?: "on" | "off";
  speed?: string; objects?: Record<string, string>; skipped?: number[]; buttons?: "printing" | "paused" | "idle"; cover?: boolean;
}

export function printer(o: PrinterState = {}, { model = "P1S", name = "P1S Garage" } = {}) {
  const status = o.status ?? "running";
  const btn = o.buttons ?? (status === "pause" ? "paused" : status === "running" ? "printing" : "idle");
  const avail = (ok: boolean): Ent => ({ state: ok ? "unknown" : "unavailable" });
  const end = new Date(NOW + (o.remaining ?? 72) * 60_000).toISOString();
  return device(PRINTER, name, model, "p1s_01p00a123456789", [
    ["sensor", "print_status", { state: status }],
    ["sensor", "stage", { state: o.stage ?? (status === "running" ? "printing" : "idle") }],
    ["sensor", "print_progress", { state: String(o.progress ?? 63), attributes: { unit_of_measurement: "%" } }],
    ["sensor", "remaining_time", { state: String(o.remaining ?? 72), attributes: { unit_of_measurement: "min", device_class: "duration" } }],
    ["sensor", "end_time", { state: end, attributes: { device_class: "timestamp" } }],
    ["sensor", "current_layer", { state: String(o.layer ?? 120) }],
    ["sensor", "total_layers", { state: String(o.layers ?? 310) }],
    ["sensor", "nozzle_temp", { state: String(o.nozzle ?? 219.6), attributes: { unit_of_measurement: "°C" } }],
    ["number", "target_nozzle_temperature", { state: String(o.nozzleTarget ?? 220), attributes: { unit_of_measurement: "°C" } }],
    ["sensor", "bed_temp", { state: String(o.bed ?? 59.8), attributes: { unit_of_measurement: "°C" } }],
    ["number", "target_bed_temperature", { state: String(o.bedTarget ?? 60), attributes: { unit_of_measurement: "°C" } }],
    ["sensor", "chamber_temp", { state: String(o.chamber ?? 34), attributes: { unit_of_measurement: "°C" } }],
    ["sensor", "part_fan_speed", { state: "80", attributes: { unit_of_measurement: "%" } }],
    ["sensor", "left_aux_fan_speed", { state: "0", attributes: { unit_of_measurement: "%" } }],
    ["sensor", "exhaust_fan_speed", { state: "40", attributes: { unit_of_measurement: "%" } }],
    ["sensor", "speed_profile", { state: o.speed ?? "standard" }],
    ["sensor", "printer_name", { state: name }],
    ["sensor", "printable_objects", { state: String(Object.keys(o.objects ?? {}).length), attributes: { objects: o.objects ?? {} } }],
    ["sensor", "skipped_objects", { state: String((o.skipped ?? []).length), attributes: { objects: o.skipped ?? [] } }],
    ["binary_sensor", "door_open", { state: o.door ?? "off" }],
    ["light", "chamber_light", { state: o.light ?? "on" }],
    ["select", "printing_speed", { state: o.speed ?? "standard", attributes: { options: ["silent", "standard", "sport", "ludicrous"] } }],
    ["button", "pause", avail(btn === "printing")],
    ["button", "resume", avail(btn === "paused")],
    ["button", "stop", avail(btn !== "idle")],
    ["image", "cover_image", o.cover === false ? { state: "unavailable" } : { state: "2026-12-27T10:00:00+00:00", attributes: { entity_picture: "/api/image_proxy/image.p1s_cover_image" } }],
    ["image", "pick_image", { state: "2026-12-27T10:00:00+00:00" }],
  ]);
}

export interface TrayState { name?: string; type?: string; color?: string; remain?: number; active?: boolean; empty?: boolean }

const DEFAULT_TRAYS: TrayState[] = [
  { name: "Bambu PLA Basic", type: "PLA", color: "#FFFFFFFF", remain: 85 },
  { name: "Bambu PLA Matte", type: "PLA", color: "#000000FF", remain: 40, active: true },
  { name: "Bambu PETG HF", type: "PETG", color: "#C12E1FFF", remain: -1 },
  { empty: true },
];

export function ams(trays: TrayState[] = DEFAULT_TRAYS, { model = "AMS", name = "AMS 1", humidity = 23, index = 2, temp = 26.5, drying = 0 } = {}) {
  return device(AMS, name, model, "p1s_01p00a123456789_ams_1", [
    ["sensor", "humidity", { state: String(humidity), attributes: { unit_of_measurement: "%" } }],
    ["sensor", "humidity_index", { state: String(index) }],
    ["sensor", "ams_temp", { state: String(temp), attributes: { unit_of_measurement: "°C" } }],
    ...(drying ? [["sensor", "remaining_drying_time", { state: String(drying), attributes: { unit_of_measurement: "min" } }] as [string, string, Ent]] : []),
    ...trays.map((t, i): [string, string, Ent] => ["sensor", `tray_${i + 1}`, {
      state: t.empty ? "Empty" : t.name ?? "Generic",
      attributes: t.empty
        ? { slot: i + 1, empty: true, type: "", name: "", color: "#00000000", remain: -1, active: false }
        : { slot: i + 1, empty: false, type: t.type ?? "PLA", name: t.name ?? "Generic", color: t.color ?? "#808080FF", remain: t.remain ?? -1, remain_enabled: (t.remain ?? -1) >= 0, active: t.active === true },
    }]),
  ]);
}

export const amsCard = { type: "custom:ha-bambulab-ams-card", ams: AMS };
export const statusCard = { type: "custom:ha-bambulab-print_status-card", printer: PRINTER };
export const controlCard = { type: "custom:ha-bambulab-print_control-card", printer: PRINTER };

export const OBJECTS = { "409": "Benchy", "1463": "Calibration cube", "1500": "Bracket A", "1501": "Bracket B" };

export const ams3h = () => ams(Array.from({ length: 9 }, (_, i) => (i === 8 ? { empty: true } : { name: `Spool ${i + 1}`, type: ["PLA", "PETG", "ABS", "TPU"][i % 4], color: ["#1E88E5FF", "#43A047FF", "#FDD835FF", "#E53935FF", "#8E24AAFF", "#FB8C00FF", "#00ACC1FF", "#6D4C41FF"][i], remain: 90 - i * 10, active: i === 4 })), { model: "AMS 3H", name: "AMS 3H" });
