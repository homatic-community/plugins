// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noConfig: string; configFile: string; svg: string; path(loc: string): string; noImage: string; noRatio: string;
  noRules: string; noPositions: string; unplaced(n: number): string; unsupported(what: string): string; failed: string; plan: string;
}
const en: Strings = {
  noConfig: "Add the floorplan's `config:` (image and rules).",
  configFile: "`config` points to a YAML file, which plugins can't load. Paste the floorplan config into the card.",
  svg: "SVG floorplans can't be shown in the app. Export the plan as a PNG under /local/ and set `config.homatic.image`.",
  path: (l) => `The image ${l} isn't a PNG/JPEG/WebP file under /local/.`,
  noImage: "No image: set `config.image` or `config.homatic.image` to a picture under /local/.",
  noRatio: "Set `config.homatic.aspect_ratio` (or `image_size: [width, height]`) so the overlays line up with the picture.",
  noRules: "No rules: nothing to show on the plan.",
  noPositions: "Place the rules' elements on the picture with `config.homatic.positions` (percent of the image).",
  unplaced: (n) => (n === 1 ? "1 element has no position in `homatic.positions`." : `${n} elements have no position in \`homatic.positions\`.`),
  unsupported: (w) => `${w} can't run in the app.`,
  failed: "The action failed.",
  plan: "Floorplan",
};
const hu: Strings = {
  noConfig: "Add meg az alaprajz `config:` részét (kép és szabályok).",
  configFile: "A `config` egy YAML fájlra mutat, amit a bővítmények nem tölthetnek be. Másold a beállításokat a kártyába.",
  svg: "SVG alaprajz nem jeleníthető meg az appban. Exportáld PNG-be a /local/ alá, és add meg a `config.homatic.image` mezőben.",
  path: (l) => `A(z) ${l} kép nem PNG/JPEG/WebP fájl a /local/ alatt.`,
  noImage: "Nincs kép: add meg a `config.image` vagy a `config.homatic.image` mezőben egy /local/ alatti képet.",
  noRatio: "Add meg a `config.homatic.aspect_ratio` (vagy `image_size: [szélesség, magasság]`) értékét, hogy a jelölők a képre illeszkedjenek.",
  noRules: "Nincsenek szabályok: nincs mit megjeleníteni.",
  noPositions: "Helyezd el a szabályok elemeit a képen a `config.homatic.positions` mezővel (a kép százalékában).",
  unplaced: (n) => `${n} elemnek nincs pozíciója a \`homatic.positions\` alatt.`,
  unsupported: (w) => `${w} nem futtatható az appban.`,
  failed: "A művelet nem sikerült.",
  plan: "Alaprajz",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
