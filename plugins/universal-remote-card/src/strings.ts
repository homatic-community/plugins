// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  badPlatform(v: string): string;
  failed: string;
  unsupported: string;
  keyboard: string;
  textbox: string;
  search: string;
  typeHere: string;
  send: string;
  noKeyboard: string;
  missing(id: string): string;
}

const en: Strings = {
  noEntity: "Set `remote_id` and / or `media_player_id` for your platform.",
  badPlatform: (v) => `Unknown platform: ${v}.`,
  failed: "The action failed.",
  unsupported: "This action type isn't available in the app.",
  keyboard: "Keyboard",
  textbox: "Text",
  search: "Search",
  typeHere: "Type text to send",
  send: "Send",
  noKeyboard: "Text input isn't available for this platform in the app.",
  missing: (id) => `Entity ${id} not found.`,
};

const hu: Strings = {
  noEntity: "Add meg a `remote_id` és / vagy `media_player_id` mezőt a platformodhoz.",
  badPlatform: (v) => `Ismeretlen platform: ${v}.`,
  failed: "A művelet nem sikerült.",
  unsupported: "Ez a műveleti típus nem érhető el az appban.",
  keyboard: "Billentyűzet",
  textbox: "Szöveg",
  search: "Keresés",
  typeHere: "Írd be a küldendő szöveget",
  send: "Küldés",
  noKeyboard: "A szövegbevitel ezen a platformon nem érhető el az appban.",
  missing: (id) => `A(z) ${id} entitás nem található.`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
