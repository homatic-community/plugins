import { mock } from "@homatic/testing";

export const config = {
  type: "custom:vehicle-status-card",
  name: "My EV",
  indicator_rows: [{ row_items: [
    { type: "entity", entity: "lock.car_lock", name: "Lock", show_name: true },
    { type: "entity", entity: "sensor.car_soc", icon: "mdi:battery", state_color: false },
    { type: "group", name: "Tires", icon: "mdi:car-tire-alert", items: [
      { entity: "sensor.tire_fl", name: "Front left" }, { entity: "sensor.tire_fr", name: "Front right" },
    ] },
  ] }],
  range_info: [{
    energy_level: { entity: "sensor.car_soc", value_position: "outside" }, range_level: { entity: "sensor.car_range" },
    charging_entity: "binary_sensor.car_charging", charge_target_entity: "number.car_target", progress_color: "#2196f3", bar_height: 14,
    color_thresholds: [{ value: 0, color: "red" }, { value: 20, color: "orange" }, { value: 50, color: "green" }],
  }],
  images: [{ image: "/local/car/side.png" }, { image: "/local/car/front.png" }, { image: "https://example.test/remote.png" }],
  button_cards: [
    { name: "Doors", entity: "lock.car_lock", icon: "mdi:car-door", notify: "{{ is_state('lock.car_lock', 'unlocked') }}", sub_card: { default_card: [{ title: "Doors", items: [{ entity: "lock.car_lock", name: "Lock" }, { entity: "binary_sensor.car_door", name: "Driver door" }] }] } },
    { name: "Tires", icon: "mdi:car-tire-alert", sub_card: { tire_card: { title: "Tire pressure", front_left: { entity: "sensor.tire_fl", name: "FL" }, front_right: { entity: "sensor.tire_fr" }, rear_left: { entity: "sensor.tire_rl" }, rear_right: { entity: "sensor.tire_rr" } } }, card_type: "tire" },
    { name: "Climate", button_type: "action", entity: "switch.car_climate", icon: "mdi:air-conditioner", tap_action: { action: "toggle" }, layout: "vertical" },
    { name: "Extra", card_type: "custom", icon: "mdi:cards", sub_card: { custom_card: [{ type: "entities", entities: ["sensor.car_soc"] }] } },
  ],
};

export const entities = (o: { unavailable?: boolean; unlocked?: boolean } = {}) => mock.entities(
  { entity_id: "lock.car_lock", state: o.unlocked ? "unlocked" : "locked", attributes: { friendly_name: "Car lock" }, last_changed: "", last_updated: "" },
  mock.sensor("sensor.car_soc", 64, { unit: "%", device_class: "battery", unavailable: o.unavailable }),
  mock.sensor("sensor.car_range", 312, { unit: "km" }),
  mock.sensor("sensor.tire_fl", 2.4, { unit: "bar" }), mock.sensor("sensor.tire_fr", 2.5, { unit: "bar" }), mock.sensor("sensor.tire_rl", 2.3, { unit: "bar" }), mock.sensor("sensor.tire_rr", 2.3, { unit: "bar" }),
  mock.binarySensor("binary_sensor.car_charging", true, { name: "Charging" }), mock.binarySensor("binary_sensor.car_door", false, { device_class: "door", name: "Driver door" }),
  mock.sensor("number.car_target", 80),
  mock.switch("switch.car_climate", false),
);
export const templates = (t: string) => (t.includes("unlocked") ? "False" : undefined);
