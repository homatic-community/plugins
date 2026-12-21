// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noButtons: string;
  nested: string;
  template(key: string): string;
  templateFailed: string;
  states: Record<string, string>;
}

const en: Strings = {
  noButtons: "This row needs a list of `buttons`.",
  nested: "Rows of buttons (a list of lists) aren't supported: the app can only read entities named in a flat `buttons` list.",
  template: (k) => `\`${k}\` is a template that isn't rendered (only the first 8 templates of a row are, and not in \`base_config\`).`,
  templateFailed: "A template couldn't be rendered.",
  states: {},
};

const hu: Strings = {
  noButtons: "Ehhez a sorhoz a `buttons` alatt gomblista kell.",
  nested: "A gombsorok (listák listája) nem támogatottak: az app csak a lapos `buttons` listában megnevezett entitásokat tudja olvasni.",
  template: (k) => `A(z) \`${k}\` sablon, amely nincs kiértékelve (csak a sor első 8 sablonja az, a \`base_config\`-ban lévők nem).`,
  templateFailed: "Egy sablont nem sikerült kiértékelni.",
  states: {},
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
