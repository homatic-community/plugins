export const entities = () => ({
  "sensor.pump_energy": { state: "12.5", attributes: { friendly_name: "Pump energy", unit_of_measurement: "kWh", node_id: "n1", power_consumption: 120, history: { last: { day: 3 } }, tags: ["a", "b"] } },
  "sensor.oven_energy": { state: "30.25", attributes: { friendly_name: "Oven energy", unit_of_measurement: "kWh", node_id: "n2", power_consumption: 2400, history: { last: { day: 5 } }, tags: ["c"] } },
  "sensor.fridge_energy_2": { state: "8", attributes: { friendly_name: "Fridge energy", unit_of_measurement: "kWh", node_id: "n3", icon: "mdi:fridge" } },
  "sensor.updated": { state: "2026-06-15T05:00:00.000Z", attributes: { friendly_name: "Updated", device_class: "timestamp", seconds: 3725 } },
  "light.desk": { state: "on", attributes: { friendly_name: "Desk" } },
  "climate.house": { state: "heat", attributes: { friendly_name: "House", min_temp: 7, max_temp: 35 } },
});
export const areas = [{ area_id: "office", name: "Office", floor_id: "up", icon: null, entities: ["light.desk", "sensor.pump_energy"] }];
export const floors = [{ floor_id: "up", name: "Upstairs", level: 1, icon: null }];
export const card = {
  type: "custom:flex-table-card", title: "Energy", entities: { include: "sensor\\..*_energy(_[0-9]+)?" },
  columns: [{ name: "Name", data: "name" }, { name: "Power", data: "power_consumption", suffix: " W" }, { name: "Energy", data: "state", align: "right" }],
};
