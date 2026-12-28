// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noSource: string; noValue: string; failed: string; optimal: string; spread: string; needRooms: string; noRange: string;
  coldest: string; warmest: string; lowest: string; highest: string; min: string; max: string;
  title(metric: string): string; level(key: string): string; average(n: number): string;
}
const LEVEL_EN: Record<string, string> = {
  cold: "Cold", cool: "Cool", optimal: "Optimal", warm: "Warm", hot: "Hot", freezing: "Freezing", too_cold: "Too cold", too_warm: "Too warm", dry: "Dry", slightly_dry: "Slightly dry",
  slightly_humid: "Slightly humid", humid: "Humid", good: "Good", elevated: "Elevated", poor: "Poor",
};
const LEVEL_HU: Record<string, string> = {
  cold: "Hideg", cool: "Hűvös", optimal: "Optimális", warm: "Meleg", hot: "Forró", freezing: "Fagyos", too_cold: "Túl hideg", too_warm: "Túl meleg", dry: "Száraz", slightly_dry: "Kissé száraz",
  slightly_humid: "Kissé párás", humid: "Párás", good: "Jó", elevated: "Emelkedett", poor: "Rossz",
};
const TITLE_EN: Record<string, string> = { temperature: "Temperature", humidity: "Humidity", co2: "CO₂", pm1: "PM1", pm25: "PM2.5", pm4: "PM4", pm10: "PM10", co: "Carbon monoxide" };
const TITLE_HU: Record<string, string> = { temperature: "Hőmérséklet", humidity: "Páratartalom", co2: "CO₂", pm1: "PM1", pm25: "PM2.5", pm4: "PM4", pm10: "PM10", co: "Szén-monoxid" };

export const strings = (language: string): Strings => {
  const hu = language.toLowerCase().startsWith("hu");
  return {
    noSource: hu ? "Adj meg legalább egy érzékelőt: `entity` vagy `rooms`." : "Set at least one sensor: `entity` or `rooms`.",
    noValue: hu ? "Nincs használható érték." : "No usable value.",
    failed: hu ? "A művelet nem sikerült." : "The action failed.",
    optimal: hu ? "Optimális" : "Optimal",
    spread: hu ? "Szórás" : "Spread",
    needRooms: hu ? "Legalább két szobára van szükség." : "Needs at least two rooms.",
    noRange: hu ? "Nincs napi tartomány." : "No daily range.",
    coldest: hu ? "Leghidegebb" : "Coldest", warmest: hu ? "Legmelegebb" : "Warmest", lowest: hu ? "Legalacsonyabb" : "Lowest", highest: hu ? "Legmagasabb" : "Highest",
    min: hu ? "Napi minimum" : "Minimum", max: hu ? "Napi maximum" : "Maximum",
    title: (m) => (hu ? TITLE_HU : TITLE_EN)[m] ?? m,
    level: (k) => (hu ? LEVEL_HU : LEVEL_EN)[k] ?? k,
    average: (n) => (hu ? `${n} szoba átlaga` : `Average of ${n} rooms`),
  };
};
