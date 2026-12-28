// UI strings: nine languages, English is the fallback.
export interface Strings { index: string; risk: string; levels: [string, string, string, string, string]; warning: string; error: string; noEntity: string; gone(id: string): string; failed: string }
const T: Record<string, Omit<Strings, "gone">> = {
  en: { index: "UV Index", risk: "UV Risk", levels: ["Low", "Moderate", "High", "Very High", "Extreme"], warning: "Show Warning", error: "Show Error", noEntity: "Set `entity` to the UV index sensor.", failed: "The action failed." },
  hu: { index: "UV Index", risk: "UV kockázat", levels: ["Alacsony", "Mérsékelt", "Magas", "Nagyon magas", "Extrém"], warning: "Figyelmeztetések megjelenítése", error: "Hibák megjelenítése", noEntity: "Add meg az `entity` értékét az UV-index érzékelővel.", failed: "A művelet nem sikerült." },
  de: { index: "UV-Index", risk: "Risikostufe", levels: ["Niedrig", "Mäßig", "Hoch", "Sehr hoch", "Extrem"], warning: "Warnung anzeigen", error: "Fehler anzeigen", noEntity: "Setze `entity` auf den UV-Index-Sensor.", failed: "Die Aktion ist fehlgeschlagen." },
  fr: { index: "Indice UV", risk: "Risque UV", levels: ["Faible", "Modéré", "Élevé", "Très élevé", "Extrême"], warning: "Afficher les avertissements", error: "Afficher les erreurs", noEntity: "Définissez `entity` sur le capteur d'indice UV.", failed: "L'action a échoué." },
  it: { index: "Indice UV", risk: "Rischio UV", levels: ["Basso", "Moderato", "Alto", "Molto alto", "Estremo"], warning: "Mostra avviso", error: "Mostra errore", noEntity: "Imposta `entity` sul sensore dell'indice UV.", failed: "Azione non riuscita." },
  nl: { index: "UV-index", risk: "UV-risico", levels: ["Laag", "Matig", "Hoog", "Zeer hoog", "Extreem"], warning: "Waarschuwing tonen", error: "Fout tonen", noEntity: "Stel `entity` in op de UV-index sensor.", failed: "De actie is mislukt." },
  pt: { index: "Índice UV", risk: "Risco UV", levels: ["Baixo", "Moderado", "Alto", "Muito alto", "Extremo"], warning: "Mostrar aviso", error: "Mostrar erro", noEntity: "Defina `entity` com o sensor do índice UV.", failed: "A ação falhou." },
  sv: { index: "UV-index", risk: "UV-risk", levels: ["Låg", "Måttlig", "Hög", "Mycket hög", "Extrem"], warning: "Visa varning", error: "Visa fel", noEntity: "Ange `entity` för UV-indexsensorn.", failed: "Åtgärden misslyckades." },
  cs: { index: "UV index", risk: "UV riziko", levels: ["Nízké", "Střední", "Vysoké", "Velmi vysoké", "Extrémní"], warning: "Zobrazit varování", error: "Zobrazit chybu", noEntity: "Nastavte `entity` na senzor UV indexu.", failed: "Akce selhala." },
};
const GONE: Record<string, (id: string) => string> = { hu: (id) => `Az entitás nem elérhető: ${id}`, de: (id) => `Entität nicht verfügbar: ${id}` };
/** The config's `language` (2 letters) wins over the app's. */
export const strings = (configured: string | undefined, app: string): Strings => {
  const code = (configured ?? app).slice(0, 2).toLowerCase();
  const base = T[code] ?? T.en!;
  return { ...base, gone: GONE[code] ?? ((id) => `Entity not available: ${id}`) };
};
