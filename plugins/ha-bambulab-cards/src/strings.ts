export interface Strings {
  status: Record<string, string>;
  stage: Record<string, string>;
  speed: Record<string, string>;
  units: { d: string; h: string; m: string };
  noDevice: (key: string) => string;
  deviceMissing: string;
  left: string;
  ends: (t: string) => string;
  layer: (a: string, b: string) => string;
  nozzle: string; bed: string; chamber: string; humidity: string; door: string; doorOpen: string; doorClosed: string;
  partFan: string; auxFan: string; chamberFan: string; light: string; light2: string; power: string;
  pause: string; resume: string; stop: string; skip: string; speedLabel: string;
  confirm: string; cancel: string; pauseBody: string; stopBody: string;
  skipTitle: string; skipBody: string; skipButton: (n: number) => string; skipped: string;
  empty: string; unknownRemain: string; drying: (t: string) => string; humidityIndex: (n: number) => string; temp: string;
  externalSpool: string;
}

const en: Strings = {
  status: { failed: "Failed", finish: "Finished", idle: "Idle", offline: "Offline", prepare: "Preparing", running: "Printing", pause: "Paused", slicing: "Slicing", init: "Initializing" },
  stage: {},
  speed: { silent: "Silent", standard: "Standard", sport: "Sport", ludicrous: "Ludicrous" },
  units: { d: "d", h: "h", m: "min" },
  noDevice: (k) => `Select a device: ${k}: <device id>`,
  deviceMissing: "Device not found",
  left: "left",
  ends: (t) => `ends ${t}`,
  layer: (a, b) => `Layer ${a}/${b}`,
  nozzle: "Nozzle", bed: "Bed", chamber: "Chamber", humidity: "Humidity", door: "Door", doorOpen: "Open", doorClosed: "Closed",
  partFan: "Part fan", auxFan: "Aux fan", chamberFan: "Chamber fan", light: "Light", light2: "Light 2", power: "Power",
  pause: "Pause", resume: "Resume", stop: "Stop", skip: "Skip objects", speedLabel: "Printing speed",
  confirm: "Confirm", cancel: "Cancel",
  pauseBody: "Are you sure you want to pause the print? This may cause quality issues.",
  stopBody: "Are you sure you want to stop the print? This cannot be reversed.",
  skipTitle: "Skip objects", skipBody: "Select the objects you want to skip printing.",
  skipButton: (n) => (n === 1 ? "Skip 1 object" : `Skip ${n} objects`), skipped: "already skipped",
  empty: "Empty", unknownRemain: "?", drying: (t) => `Drying · ${t}`, humidityIndex: (n) => `Humidity ${n}/5`, temp: "Temperature",
  externalSpool: "External spool",
};

const hu: Strings = {
  status: { failed: "Sikertelen", finish: "Kész", idle: "Tétlen", offline: "Offline", prepare: "Előkészítés", running: "Nyomtat", pause: "Szünetel", slicing: "Szeletelés", init: "Indul" },
  stage: {
    printing: "Nyomtatás", auto_bed_leveling: "Automatikus asztalszintezés", heatbed_preheating: "Asztal előfűtése",
    heatbed_stabilizing: "Asztal stabilizálása", changing_filament: "Filamentcsere", heating_hotend: "Fej fűtése",
    calibrating_extrusion: "Extrudálás kalibrálása", scanning_bed_surface: "Asztalfelület szkennelése",
    inspecting_first_layer: "Első réteg ellenőrzése", homing_toolhead: "Fej alaphelyzetbe", cleaning_nozzle_tip: "Fúvóka tisztítása",
    paused_user: "Felhasználó szüneteltette", paused_filament_runout: "Szünet: kifogyott a filament", filament_loading: "Filament betöltése",
    filament_unloading: "Filament kiadása", calibrating_extrusion_flow: "Anyagáramlás kalibrálása", cooling_chamber: "Kamra hűtése",
    heating_chamber: "Kamra fűtése", offline: "Offline", idle: "Tétlen", measuring_surface: "Felület mérése",
    calibrating_motor_noise: "Motorzaj kalibrálása", identifying_build_plate_type: "Tálcatípus felismerése",
  },
  speed: { silent: "Csendes", standard: "Normál", sport: "Sport", ludicrous: "Őrült" },
  units: { d: "n", h: "ó", m: "p" },
  noDevice: (k) => `Válassz eszközt: ${k}: <eszköz id>`,
  deviceMissing: "Az eszköz nem található",
  left: "van hátra",
  ends: (t) => `vége ${t}`,
  layer: (a, b) => `Réteg ${a}/${b}`,
  nozzle: "Fúvóka", bed: "Asztal", chamber: "Kamra", humidity: "Páratartalom", door: "Ajtó", doorOpen: "Nyitva", doorClosed: "Zárva",
  partFan: "Alkatrészhűtő", auxFan: "Segédventilátor", chamberFan: "Kamraventilátor", light: "Világítás", light2: "Világítás 2", power: "Tápellátás",
  pause: "Szünet", resume: "Folytatás", stop: "Leállítás", skip: "Objektumok kihagyása", speedLabel: "Nyomtatási sebesség",
  confirm: "Megerősítés", cancel: "Mégse",
  pauseBody: "Biztosan szünetelteted a nyomtatást? Ez ronthatja a minőséget.",
  stopBody: "Biztosan leállítod a nyomtatást? Ez nem vonható vissza.",
  skipTitle: "Objektumok kihagyása", skipBody: "Jelöld ki a kihagyandó objektumokat.",
  skipButton: (n) => `${n} objektum kihagyása`, skipped: "már kihagyva",
  empty: "Üres", unknownRemain: "?", drying: (t) => `Szárítás · ${t}`, humidityIndex: (n) => `Páratartalom ${n}/5`, temp: "Hőmérséklet",
  externalSpool: "Külső tekercs",
};

export const strings = (language: string): Strings => (language.startsWith("hu") ? hu : en);
