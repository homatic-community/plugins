// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  badGauge: string;
  unavailable: string;
  gauge: string;
}

const en: Strings = {
  noEntity: "Set `entity` to the sensor the gauge shows.",
  badGauge: "`gauge` must be a map of canvas-gauges options (for example type: radial-gauge).",
  unavailable: "unavailable",
  gauge: "Gauge",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt azzal a szenzorral, amelyet a mérő mutat.",
  badGauge: "A `gauge` a canvas-gauges beállításainak térképe legyen (például type: radial-gauge).",
  unavailable: "nem elérhető",
  gauge: "Mérő",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
