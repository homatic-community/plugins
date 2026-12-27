import { mock } from "@homatic/testing";

export const card = { type: "custom:ha-presence-sensor-card" };
const ago = (min: number) => new Date(mock.NOW - min * 60_000).toISOString();

export const fp1e = (presence = "on", move = "movement") => ({
  "binary_sensor.living_room_presence": { state: presence, attributes: { friendly_name: "Living room presence", device_class: "occupancy" }, last_changed: ago(83) },
  "sensor.living_room_movement": { state: move, attributes: { friendly_name: "Living room movement" } },
  "sensor.living_room_target_distance": { state: "2.4", attributes: { unit_of_measurement: "m" } },
  "number.living_room_detection_range": { state: "6", attributes: { unit_of_measurement: "m" } },
  "sensor.living_room_illuminance": { state: "182", attributes: { unit_of_measurement: "lx" } },
  "sensor.living_room_temperature": { state: "21.4", attributes: { unit_of_measurement: "°C" } },
  "sensor.living_room_battery": { state: "14", attributes: { unit_of_measurement: "%", device_class: "battery" } },
});

export const ld2410 = () => ({
  "binary_sensor.office_radar_target": { state: "on", attributes: { friendly_name: "Office radar" }, last_changed: ago(5) },
  "binary_sensor.office_radar_moving_target": { state: "off", attributes: {} },
  "sensor.office_radar_detection_distance": { state: "180", attributes: { unit_of_measurement: "cm" } },
  "number.office_radar_max_move_distance_gate": { state: "6", attributes: {} },
});

export const mr60 = () => ({
  "binary_sensor.bedroom_has_target": { state: "on", attributes: { friendly_name: "Bedroom" }, last_changed: ago(300) },
  "sensor.bedroom_heart_rate": { state: "62", attributes: { unit_of_measurement: "bpm" } },
  "sensor.bedroom_breath_rate": { state: "14", attributes: { unit_of_measurement: "rpm" } },
  "sensor.bedroom_num_targets": { state: "2", attributes: {} },
});

export const ld2450 = () => ({
  "binary_sensor.lounge_presence": { state: "on", attributes: { friendly_name: "Lounge" }, last_changed: ago(12) },
  "sensor.lounge_target_count": { state: "2", attributes: {} },
  "sensor.lounge_target_1_x": { state: "-800", attributes: { unit_of_measurement: "mm" } },
  "sensor.lounge_target_1_y": { state: "2100", attributes: { unit_of_measurement: "mm" } },
  "sensor.lounge_target_1_speed": { state: "0.4", attributes: { unit_of_measurement: "m/s" } },
  "sensor.lounge_target_2_x": { state: "1200", attributes: { unit_of_measurement: "mm" } },
  "sensor.lounge_target_2_y": { state: "3600", attributes: { unit_of_measurement: "mm" } },
  "sensor.lounge_target_2_speed": { state: "0", attributes: { unit_of_measurement: "m/s" } },
  "number.lounge_zone_1_x1": { state: "-1500", attributes: { unit_of_measurement: "mm" } },
  "number.lounge_zone_1_y1": { state: "1000", attributes: { unit_of_measurement: "mm" } },
  "number.lounge_zone_1_x2": { state: "0", attributes: { unit_of_measurement: "mm" } },
  "number.lounge_zone_1_y2": { state: "3000", attributes: { unit_of_measurement: "mm" } },
  "sensor.lounge_zone_1_target_count": { state: "1", attributes: {} },
  "text.lounge_polygon_exclusion_1": { state: "500:4000;2000:4000;2000:5500;500:5500", attributes: {} },
});

export const ld2450Cfg = {
  entity: "binary_sensor.lounge_presence",
  target_count_entity: "sensor.lounge_target_count",
  targets: [
    { x: "sensor.lounge_target_1_x", y: "sensor.lounge_target_1_y", speed: "sensor.lounge_target_1_speed" },
    { x: "sensor.lounge_target_2_x", y: "sensor.lounge_target_2_y", speed: "sensor.lounge_target_2_speed" },
  ],
  zones: [
    { x1: "number.lounge_zone_1_x1", y1: "number.lounge_zone_1_y1", x2: "number.lounge_zone_1_x2", y2: "number.lounge_zone_1_y2", count: "sensor.lounge_zone_1_target_count", name: "Desk" },
    { points: "text.lounge_polygon_exclusion_1", type: "filter" },
  ],
  room: { left: 2.5, right: 3, depth: 5 },
};

export const fp1eCfg = {
  entity: "binary_sensor.living_room_presence",
  movement_entity: "sensor.living_room_movement",
  distance_entity: "sensor.living_room_target_distance",
  range_entity: "number.living_room_detection_range",
  illuminance_entity: "sensor.living_room_illuminance",
  temperature_entity: "sensor.living_room_temperature",
  battery_entity: "sensor.living_room_battery",
};
