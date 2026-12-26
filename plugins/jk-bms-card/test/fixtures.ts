import { mock } from "@homatic/testing";

const V = [3.312, 3.318, 3.305, 3.321, 3.309, 3.315, 3.298, 3.326, 3.311, 3.314, 3.316, 3.31, 3.307, 3.319, 3.313, 3.317];
const s = (id: string, v: number | string, unit?: string, extra: Record<string, unknown> = {}) => mock.sensor(id, v as never, { unit, ...extra } as never);

/** A JK BMS (ESPHome) with prefix `p`, 16 cells. */
export function jk(p = "jk_bms", o: { current?: number; balancing?: number; soc?: number; mask?: string; volts?: number[]; errors?: string; mosfetAlias?: boolean } = {}) {
  const volts = o.volts ?? V;
  const current = o.current ?? 12.4;
  const tv = volts.reduce((a, b) => a + b, 0);
  return mock.entities(
    s(`sensor.${p}_total_voltage`, Number(tv.toFixed(2)), "V"),
    s(`sensor.${p}_current`, current, "A"),
    s(`sensor.${p}_power`, Number((tv * current).toFixed(1)), "W"),
    s(`sensor.${p}_charging_power`, current > 0 ? Number((tv * current).toFixed(1)) : 0, "W"),
    s(`sensor.${p}_discharging_power`, current < 0 ? Number((tv * -current).toFixed(1)) : 0, "W"),
    s(`sensor.${p}_state_of_charge`, o.soc ?? 76, "%"),
    s(`sensor.${p}_capacity_remaining`, 213, "Ah"),
    s(`sensor.${p}_total_battery_capacity_setting`, 280, "Ah"),
    s(`sensor.${p}_total_charging_cycle_capacity`, 18420, "Ah"),
    s(`sensor.${p}_charging_cycles`, 64),
    s(`sensor.${p}_average_cell_voltage`, Number((tv / volts.length).toFixed(3)), "V"),
    s(`sensor.${p}_delta_cell_voltage`, Number((Math.max(...volts) - Math.min(...volts)).toFixed(3)), "V"),
    s(`sensor.${p}_balancing_current`, o.balancing ?? 0, "A"),
    s(`sensor.${p}_${o.mosfetAlias ? "mosfet_temperature" : "power_tube_temperature"}`, 31.5, "°C"),
    s(`sensor.${p}_temperature_sensor_1`, 24.1, "°C"),
    s(`sensor.${p}_temperature_sensor_2`, 24.6, "°C"),
    s(`sensor.${p}_total_runtime_formatted`, "38d 4h"),
    s(`sensor.${p}_hardware_version`, "11.XW"),
    s(`sensor.${p}_software_version`, "11.26"),
    s(`sensor.${p}_errors`, o.errors ?? ""),
    ...(o.mask ? [s(`sensor.${p}_balancer_status_bitmask`, o.mask)] : []),
    mock.switch(`switch.${p}_charging`, true),
    mock.switch(`switch.${p}_discharging`, true),
    mock.switch(`switch.${p}_balancer`, false),
    mock.switch(`switch.${p}_heater`, false),
    mock.binarySensor(`binary_sensor.${p}_balancing`, (o.balancing ?? 0) !== 0),
    ...volts.map((v, i) => s(`sensor.${p}_cell_voltage_${i + 1}`, v, "V")),
    ...volts.map((_, i) => s(`sensor.${p}_cell_resistance_${i + 1}`, Number((0.18 + (i % 4) * 0.01).toFixed(3)), "mΩ")),
  );
}

/** A Seplos V3 BLE bank: shared prefix, pack_{n}_… entities. */
export function seplos(p = "seplos_bms_v3_ble", pack = 0) {
  return mock.entities(
    s(`sensor.${p}_pack_${pack}_voltage`, 53.1, "V"),
    s(`sensor.${p}_pack_${pack}_current`, -8.2, "A"),
    s(`sensor.${p}_pack_${pack}_battery_level`, 61, "%"),
    s(`sensor.${p}_pack_${pack}_cycles`, 120),
    s(`sensor.${p}_pack_${pack}_mosfet_temperature`, 29, "°C"),
    s(`sensor.${p}_total_capacity`, 280, "Ah"),
    s(`sensor.${p}_delta_voltage`, 0.021, "V"),
    mock.binarySensor(`binary_sensor.${p}_charging`, true),
    mock.binarySensor(`binary_sensor.${p}_discharging`, true),
    ...V.map((v, i) => s(`sensor.${p}_pack_${pack}_cell_${i + 1}_voltage`, v - 0.01, "V")),
  );
}
export const minimal = { type: "custom:jk-bms-card", prefix: "jk_bms", cellCount: 16 };
