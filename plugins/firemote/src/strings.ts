// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  badFamily(v: string): string;
  missingRemote(kind: string): string;
  unavailable: string;
  failed: string;
  scriptNote: string;
  keyboard: string;
  typeHere: string;
  send: string;
  close: string;
  noDevice: string;
  buttons: Record<string, string>;
}

const en: Strings = {
  noEntity: "Set `entity` to the device's media player (or `none`).",
  badFamily: (v) => `Unknown device_family: ${v}.`,
  missingRemote: (k) => `Set \`${k}\` to the device's remote entity.`,
  unavailable: "Device unavailable",
  failed: "The action failed.",
  scriptNote: "Scripts by name can't be run from the app; use `action` with a service instead.",
  keyboard: "Keyboard",
  typeHere: "Type text to send to the device",
  send: "Send",
  close: "Close",
  noDevice: "Without a device (entity: none) only buttons with an override do something.",
  buttons: {},
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt az eszköz media player entitásával (vagy `none`).",
  badFamily: (v) => `Ismeretlen device_family: ${v}.`,
  missingRemote: (k) => `Add meg a \`${k}\` mezőt az eszköz remote entitásával.`,
  unavailable: "Az eszköz nem elérhető",
  failed: "A művelet nem sikerült.",
  scriptNote: "Szkript név szerint nem futtatható az appból; használj `action` mezőt szolgáltatással.",
  keyboard: "Billentyűzet",
  typeHere: "Írd be az eszközre küldendő szöveget",
  send: "Küldés",
  close: "Bezárás",
  noDevice: "Eszköz nélkül (entity: none) csak a felülírt gombok csinálnak valamit.",
  buttons: { "power-button": "Be/ki", "home-button": "Főmenü", "back-button": "Vissza", "up-button": "Fel", "down-button": "Le", "left-button": "Balra", "right-button": "Jobbra", "center-button": "OK", "hamburger-button": "Menü", "rewind-button": "Vissza tekerés", "playpause-button": "Lejátszás / szünet", "fastforward-button": "Előre tekerés", "volume-up-button": "Hangerő fel", "volume-down-button": "Hangerő le", "mute-button": "Némítás", "channel-up-button": "Csatorna fel", "channel-down-button": "Csatorna le", "input-button": "Bemenet", "voice-button": "Hang", "keyboard-button": "Billentyűzet", "settings-button": "Beállítások", "search-button": "Keresés", "apps-button": "Alkalmazások" },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
