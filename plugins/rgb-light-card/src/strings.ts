// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noColors: string;
  mustBeLight(entity: string): string;
  colorEntity(i: number): string;
  colorLight(i: number, id: string): string;
  colorType(i: number, type: string): string;
  colorAction(i: number): string;
  colorActionName(i: number, action: string): string;
}

const en: Strings = {
  noColors: "You need to define an array of colors.",
  mustBeLight: (e) => `Entity '${e}' must be a light.`,
  colorEntity: (i) => `You need to define entity or colors[${i}].entity_id.`,
  colorLight: (i, id) => `colors[${i}].entity_id '${id}' must be a valid light entity.`,
  colorType: (i, t) => `Invalid type '${t}' for colors[${i}].`,
  colorAction: (i) => `You need to define colors[${i}].action.`,
  colorActionName: (i, a) => `colors[${i}].action '${a}' must be a valid action.`,
};

const hu: Strings = {
  noColors: "Meg kell adnod a színek listáját (colors).",
  mustBeLight: (e) => `A(z) '${e}' entitásnak fénynek kell lennie.`,
  colorEntity: (i) => `Add meg az entity-t vagy a colors[${i}].entity_id-t.`,
  colorLight: (i, id) => `A colors[${i}].entity_id ('${id}') nem érvényes fény entitás.`,
  colorType: (i, t) => `Érvénytelen típus ('${t}') a colors[${i}]-ben.`,
  colorAction: (i) => `Add meg a colors[${i}].action-t.`,
  colorActionName: (i, a) => `A colors[${i}].action ('${a}') nem érvényes művelet.`,
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
