import { mock } from "@homatic/testing";

export const ents = () => ({
  ...mock.entities(mock.light("light.k")),
  "binary_sensor.meteoalarm": { state: "on", attributes: { awareness_level: "2; yellow; Moderate", awareness_type: "3; Thunderstorms", headline: "Thunderstorm warning", friendly_name: "MeteoAlarm" } },
  "binary_sensor.meteoalarm_clear": { state: "off", attributes: { friendly_name: "MeteoAlarm clear" } },
  "binary_sensor.meteoalarm_red": { state: "on", attributes: { awareness_level: "4; red; Extreme", awareness_type: "1; Wind", headline: "Extreme wind warning" } },
  "sensor.paris_weather_alert": { state: "Orange", attributes: { "Vent violent": "Jaune", "Pluie-inondation": "Vert", Orages: "Orange", Crues: "Vert", "Neige-verglas": "Rouge", Canicule: "Vert", "Grand-froid": "Vert", Avalanches: "Vert", "Vagues-submersion": "Vert" } },
  "sensor.dwd_weather_warnings_current_warning_level": { state: "3", attributes: { warning_count: 2, warning_1_name: "Amtliche WARNUNG vor STARKEM GEWITTER", warning_1_level: 3, warning_1_type: 51, warning_1_headline: "Amtliche WARNUNG vor STARKEM GEWITTER", warning_2_name: "Frost", warning_2_level: 1, warning_2_headline: "Frost" } },
  "sensor.dwd_weather_warnings_advance_warning_level": { state: "2", attributes: { warning_count: 1, warning_1_name: "Windböen", warning_1_level: 2, warning_1_headline: "Amtliche VORABINFORMATION Sturmböen" } },
  "sensor.home_warnings": { state: "1", attributes: { alerts: [{ title: "Snowfall Warning", type: "warning" }] } },
  "sensor.home_watches": { state: "1", attributes: { alerts: [{ title: "Tornado Watch" }] } },
  "sensor.home_advisories": { state: "1", attributes: { alerts: [{ title: "Fog Advisory" }] } },
  "binary_sensor.warning_budapest_1": { state: "on", attributes: { headline: "Hochwasser Warnung", severity: "Severe", sender: "DE" } },
  "binary_sensor.burze_dzis_net_upal": { state: "on", attributes: { level: 2, friendly_name: "Burze upał" } },
  "sensor.weatheralerts": { state: "2", attributes: { alerts: [{ event: "Flood Warning", severity: "Extreme" }, { event: "Wind Advisory", severity: "Minor" }] } },
});
export const minimal = { type: "custom:meteoalarm-card", integration: "meteoalarm", entities: "binary_sensor.meteoalarm" };
