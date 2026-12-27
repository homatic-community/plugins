export interface Strings { names: Record<string, string>; today: string; imported: string; exported: string; missing: string }
const en: Strings = { names: { solar: "Solar", home: "Home", grid: "Grid", battery: "Battery", car: "Car" }, today: "Today", imported: "Imported", exported: "Exported", missing: "Set entities (solar_power, home_power, grid_power, battery_power…) in the card config." };
const hu: Strings = { names: { solar: "Napelem", home: "Otthon", grid: "Hálózat", battery: "Akkumulátor", car: "Autó" }, today: "Ma", imported: "Vételezett", exported: "Betáplált", missing: "Add meg az entities (solar_power, home_power, grid_power, battery_power…) beállítást." };
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
