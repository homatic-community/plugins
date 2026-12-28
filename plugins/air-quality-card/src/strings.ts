// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  title: string; noSensor: string; unavailable: string; noHistory: string; outdoor: string; status: (k: string) => string; rec: (k: string) => string;
  overall: (sev: number) => string; failed: string; danger: string; expand: string; collapse: string; recButton: string; more: (n: number) => string; radonAdvice: (level: number) => string;
}

const STATUS_EN: Record<string, string> = {
  excellent: "Excellent", good: "Good", moderate: "Moderate", elevated: "Elevated", poor: "Poor", safe: "Safe", low: "Low", high: "High", dangerous: "Dangerous", clean: "Clean",
  normal: "Normal", enriched: "Enriched", too_dry: "Too dry", dry: "Dry", comfortable: "Comfortable", humid: "Humid", too_humid: "Too humid", slightly_low: "Slightly low",
  slightly_high: "Slightly high", quiet: "Quiet", loud: "Loud", very_loud: "Very loud", cold: "Cold", cool: "Cool", warm: "Warm", hot: "Hot",
};
const STATUS_HU: Record<string, string> = {
  excellent: "Kiváló", good: "Jó", moderate: "Mérsékelt", elevated: "Emelkedett", poor: "Rossz", safe: "Biztonságos", low: "Alacsony", high: "Magas", dangerous: "Veszélyes", clean: "Tiszta",
  normal: "Normál", enriched: "Dúsított", too_dry: "Túl száraz", dry: "Száraz", comfortable: "Kellemes", humid: "Párás", too_humid: "Túl párás", slightly_low: "Kissé alacsony",
  slightly_high: "Kissé magas", quiet: "Csendes", loud: "Hangos", very_loud: "Nagyon hangos", cold: "Hideg", cool: "Hűvös", warm: "Meleg", hot: "Forró",
};
const REC_EN: Record<string, string> = {
  all_good: "All good", consider_ventilating: "Consider ventilating", open_window: "Open a window", run_air_purifier: "Run the air purifier", consider_air_purifier: "Consider an air purifier",
  air_purifier_ventilate: "Run the purifier and ventilate", ventilate_now: "Ventilate now", ventilate_formaldehyde: "Ventilate: formaldehyde", ventilate_vocs: "Ventilate: VOCs", ventilate_no2: "Ventilate: NO₂",
  ventilate_o3: "Ventilate: ozone", co_danger: "CO danger: leave the area", co_warning: "CO warning: ventilate and leave", co_elevated: "Elevated CO: ventilate", propane_danger: "Gas leak danger: evacuate",
  propane_warning: "Possible gas leak: ventilate", o2_danger: "Low oxygen: leave the area", o2_warning: "Oxygen is low: ventilate", keep_windows_closed: "Keep windows closed", reduce_noise: "Reduce the noise",
  too_dry: "Too dry: humidify", too_humid: "Too humid: dehumidify or ventilate",
};
const REC_HU: Record<string, string> = {
  all_good: "Minden rendben", consider_ventilating: "Érdemes szellőztetni", open_window: "Nyiss ablakot", run_air_purifier: "Kapcsold be a légtisztítót", consider_air_purifier: "Érdemes légtisztítót használni",
  air_purifier_ventilate: "Légtisztító és szellőztetés", ventilate_now: "Szellőztess most", ventilate_formaldehyde: "Szellőztess: formaldehid", ventilate_vocs: "Szellőztess: VOC", ventilate_no2: "Szellőztess: NO₂",
  ventilate_o3: "Szellőztess: ózon", co_danger: "CO veszély: hagyd el a helyiséget", co_warning: "CO figyelmeztetés: szellőztess és menj ki", co_elevated: "Emelkedett CO: szellőztess", propane_danger: "Gázszivárgás veszélye: evakuálj",
  propane_warning: "Gázszivárgás lehetséges: szellőztess", o2_danger: "Kevés oxigén: hagyd el a helyiséget", o2_warning: "Alacsony oxigén: szellőztess", keep_windows_closed: "Tartsd csukva az ablakokat", reduce_noise: "Csökkentsd a zajt",
  too_dry: "Túl száraz: párásíts", too_humid: "Túl párás: szellőztess vagy páramentesíts",
};

export const strings = (language: string): Strings => {
  const hu = language.toLowerCase().startsWith("hu");
  const S = hu ? STATUS_HU : STATUS_EN, R = hu ? REC_HU : REC_EN;
  const overall = hu ? ["Kiváló", "Jó", "Mérsékelt", "Emelkedett", "Rossz"] : ["Excellent", "Good", "Moderate", "Elevated", "Poor"];
  return {
    title: hu ? "Levegőminőség" : "Air Quality",
    noSensor: hu ? "Adj meg legalább egy érzékelőt (például `co2_entity`)." : "Set at least one sensor (for example `co2_entity`).",
    unavailable: hu ? "Nem elérhető" : "Unavailable",
    noHistory: hu ? "Nincs előzmény" : "No history",
    outdoor: hu ? "Kint" : "Outdoor",
    status: (k) => S[k] ?? k,
    rec: (k) => R[k] ?? k,
    overall: (s) => overall[Math.max(0, Math.min(4, s))]!,
    failed: hu ? "A művelet nem sikerült." : "The action failed.",
    danger: hu ? "Veszély" : "Danger",
    expand: hu ? "Kibontás" : "Expand",
    collapse: hu ? "Összecsukás" : "Collapse",
    recButton: hu ? "Végrehajt" : "Do it",
    more: (n) => `+${n}`,
    radonAdvice: (l) => (hu ? ["", "Radon: közelít a beavatkozási szinthez", "Radon: a beavatkozási szint felett", "Radon: jóval a szint felett, kárelhárítás szükséges"] : ["", "Radon: approaching the action level", "Radon: above the action level", "Radon: well above the action level, mitigation needed"])[l] ?? "",
  };
};
