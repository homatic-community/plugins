// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  unavailable: string;
  failed: string;
  source: string;
  sound: string;
  channels: string;
  noChannels: string;
  close: string;
  keypad: string;
  back: string;
  inputs: string;
  menuHint: string;
  soundLabels: Record<string, string>;
  key: Record<string, string>;
}

const en: Strings = {
  noEntity: "Invalid configuration: set `entity` to the TV's media_player.",
  notFound: (id) => `Entity ${id} not found.`,
  unavailable: "TV unavailable",
  failed: "The action failed.",
  source: "Source",
  sound: "Sound output",
  channels: "Channels",
  noChannels: "No channels configured. Add a `channels` list to the card.",
  close: "Close",
  keypad: "Keypad",
  back: "Back",
  inputs: "Inputs",
  menuHint: "Hold for the quick menu",
  soundLabels: { tv_speaker: "TV", tv_external_speaker: "TV + optical", tv_speaker_headphone: "TV + phones", external_optical: "Optical", external_arc: "HDMI ARC", lineout: "Line out", headphone: "Headphones", bt_soundbar: "Bluetooth" },
  key: { POWER: "Power", UP: "Up", DOWN: "Down", LEFT: "Left", RIGHT: "Right", ENTER: "OK", BACK: "Back", EXIT: "Exit", HOME: "Home", MUTE: "Mute", INFO: "Info", CHANNELUP: "Channel up", CHANNELDOWN: "Channel down", VOLUME_UP: "Volume up", VOLUME_DOWN: "Volume down", PLAY: "Play", PAUSE: "Pause", STOP: "Stop", REWIND: "Rewind", RECORD: "Record", FAST_FOWARD: "Fast forward", RED: "Red", GREEN: "Green", YELLOW: "Yellow", BLUE: "Blue" },
};

const hu: Strings = {
  noEntity: "Érvénytelen beállítás: add meg az `entity` mezőt a TV media_player entitásával.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  unavailable: "A TV nem elérhető",
  failed: "A művelet nem sikerült.",
  source: "Forrás",
  sound: "Hangkimenet",
  channels: "Csatornák",
  noChannels: "Nincs csatorna megadva. Adj a kártyához `channels` listát.",
  close: "Bezárás",
  keypad: "Számbillentyűk",
  back: "Vissza",
  inputs: "Bemenetek",
  menuHint: "Tartsd nyomva a gyorsmenühöz",
  soundLabels: { tv_speaker: "TV", tv_external_speaker: "TV + optikai", tv_speaker_headphone: "TV + fejhallgató", external_optical: "Optikai", external_arc: "HDMI ARC", lineout: "Line out", headphone: "Fejhallgató", bt_soundbar: "Bluetooth" },
  key: { POWER: "Be/ki", UP: "Fel", DOWN: "Le", LEFT: "Balra", RIGHT: "Jobbra", ENTER: "OK", BACK: "Vissza", EXIT: "Kilépés", HOME: "Főmenü", MUTE: "Némítás", INFO: "Infó", CHANNELUP: "Csatorna fel", CHANNELDOWN: "Csatorna le", VOLUME_UP: "Hangerő fel", VOLUME_DOWN: "Hangerő le", PLAY: "Lejátszás", PAUSE: "Szünet", STOP: "Leállítás", REWIND: "Vissza", RECORD: "Felvétel", FAST_FOWARD: "Előre", RED: "Piros", GREEN: "Zöld", YELLOW: "Sárga", BLUE: "Kék" },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
