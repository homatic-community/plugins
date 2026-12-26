// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  tomorrow: string; humidity: string; uv: string; pressure: string; day: string; night: string;
  battery: string; inverter: string; grid: string; home: string; solar: string;
  charging: string; discharging: string; standby: string; importing: string; exporting: string; gridDirect: string;
  toFull: string; toEmpty: string; online: string; offline: string;
  actual: string; forecastToday: string; forecastTomorrow: string; forecast: string; live: string;
  produced: string; gridImport: string; consumption: string; saving: string; system: string;
  ticker(cond: string, pv: string, bat: string): string;
  configure: string;
}
const en: Strings = {
  tomorrow: "Tomorrow", humidity: "Humidity", uv: "UV", pressure: "Pressure", day: "Day", night: "Night",
  battery: "Battery", inverter: "Inverter", grid: "Grid", home: "Home", solar: "Solar",
  charging: "Charging", discharging: "Discharging", standby: "Standby", importing: "Import", exporting: "Export", gridDirect: "Grid direct",
  toFull: "to full", toEmpty: "left", online: "Online", offline: "Offline",
  actual: "Actual today", forecastToday: "Forecast today", forecastTomorrow: "Forecast tomorrow", forecast: "Forecast", live: "Live",
  produced: "Produced", gridImport: "Grid import", consumption: "Consumption", saving: "Saving", system: "System",
  ticker: (c, pv, bat) => `${c}: solar ${pv}, battery ${bat}.`,
  configure: "Set the entities in the card config (solar_pv1_entity, battery_soc_entity, home_consumption_entity…).",
};
const hu: Strings = {
  tomorrow: "Holnap", humidity: "Páratartalom", uv: "UV", pressure: "Légnyomás", day: "Nappal", night: "Éjszaka",
  battery: "Akkumulátor", inverter: "Inverter", grid: "Hálózat", home: "Otthon", solar: "Napelem",
  charging: "Töltés", discharging: "Kisütés", standby: "Készenlét", importing: "Vétel", exporting: "Betáplálás", gridDirect: "Közvetlen hálózat",
  toFull: "feltöltésig", toEmpty: "maradt", online: "Online", offline: "Offline",
  actual: "Mai termelés", forecastToday: "Mai előrejelzés", forecastTomorrow: "Holnapi előrejelzés", forecast: "Előrejelzés", live: "Élő",
  produced: "Termelt", gridImport: "Hálózati vétel", consumption: "Fogyasztás", saving: "Megtakarítás", system: "Rendszer",
  ticker: (c, pv, bat) => `${c}: napelem ${pv}, akkumulátor ${bat}.`,
  configure: "Állítsd be az entitásokat a kártya konfigjában (solar_pv1_entity, battery_soc_entity, home_consumption_entity…).",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
