export const aquarium = (temp = "25.4", light = "on") => ({
  "sensor.aquarium_plug_power": { state: "38", attributes: { unit_of_measurement: "W" } },
  "sensor.aquarium_plug_energy": { state: "0.62", attributes: { unit_of_measurement: "kWh" } },
  "sensor.aquarium_temperature": { state: temp, attributes: { unit_of_measurement: "°C" } },
  "light.aquarium": { state: light, attributes: {} },
  "input_number.kwh_price": { state: "0.2516", attributes: {} },
});
export const aquariumCfg = { type: "custom:appliance-aquarium-card", name: "Aquarium", entity_power: "sensor.aquarium_plug_power", entity_energy: "sensor.aquarium_plug_energy", entity_temperature: "sensor.aquarium_temperature", entity_light: "light.aquarium", price_per_kwh: "input_number.kwh_price" };

export const linky = (va = "3450") => ({
  "sensor.linky_sinsts": { state: va, attributes: { unit_of_measurement: "VA" } },
  "sensor.linky_power": { state: "3120", attributes: { unit_of_measurement: "W" } },
  "sensor.linky_east_hp": { state: "18342567", attributes: { unit_of_measurement: "Wh" } },
  "sensor.linky_east_hc": { state: "9876.4", attributes: { unit_of_measurement: "kWh" } },
  "sensor.linky_ptec": { state: "HC..", attributes: {} },
  "sensor.linky_cost_today": { state: "2.31", attributes: { unit_of_measurement: "€" } },
  "sensor.linky_sinsts1": { state: "1200", attributes: { unit_of_measurement: "VA" } },
  "sensor.linky_sinsts2": { state: "2950", attributes: { unit_of_measurement: "VA" } },
  "sensor.linky_sinsts3": { state: "600", attributes: { unit_of_measurement: "VA" } },
  "sensor.linky_eait": { state: "1234", attributes: { unit_of_measurement: "kWh" } },
  "sensor.linky_sinsti": { state: "850", attributes: { unit_of_measurement: "VA" } },
});
export const linkyCfg = { type: "custom:appliance-linky-card", entity_power: "sensor.linky_sinsts", entity_active_power: "sensor.linky_power", entity_hp: "sensor.linky_east_hp", entity_hc: "sensor.linky_east_hc", entity_tariff: "sensor.linky_ptec", entity_cost: "sensor.linky_cost_today", subscribed_power: 6 };

export const solar = (w = "2400") => ({
  "sensor.solar_power": { state: w, attributes: { unit_of_measurement: "W" } },
  "sensor.solar_energy_today": { state: "8.7", attributes: { unit_of_measurement: "kWh" } },
  "sensor.solar_savings_today": { state: "1.94", attributes: { unit_of_measurement: "€" } },
});
export const solarCfg = { type: "custom:appliance-solar-card", power: "sensor.solar_power", energy: "sensor.solar_energy_today", cost: "sensor.solar_savings_today", max_power: 3000 };
