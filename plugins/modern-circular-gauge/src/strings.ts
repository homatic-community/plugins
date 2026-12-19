// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  badEntity(id: string): string;
  jsTemplate: string;
  failed(code: string): string;
  gauge: string;
  unavailable: string;
}

const en: Strings = {
  noEntity: "Set `entity` to the entity the gauge shows.",
  badEntity: (id) => `\`entity\` must be an entity id like sensor.power, not "${id}". A templated entity can't be read by a plugin.`,
  jsTemplate: "JavaScript templates ([[[ ]]]) are not supported; use Jinja ({{ }}).",
  failed: (c) => `The action failed (${c}).`,
  gauge: "Gauge",
  unavailable: "unavailable",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt azzal az entitással, amelyet a mérő mutat.",
  badEntity: (id) => `Az \`entity\` értéke entitás azonosító legyen (pl. sensor.power), nem "${id}". A sablonnal megadott entitást a bővítmény nem olvashatja.`,
  jsTemplate: "A JavaScript sablonok ([[[ ]]]) nem támogatottak; használj Jinja sablont ({{ }}).",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  gauge: "Mérő",
  unavailable: "nem elérhető",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
