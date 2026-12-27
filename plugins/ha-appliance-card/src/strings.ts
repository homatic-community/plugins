export interface Strings {
  states: Record<string, string>;
  steps: Record<string, string>;
  types: Record<string, string>;
  lines: Record<string, string>;
  open: string;
  closed: string;
  on: string;
  off: string;
  endsAt: (t: string) => string;
  startsAt: (t: string) => string;
  dur: (h: number, m: number) => string;
  durS: (s: number) => string;
  alerts: (n: number) => string;
  tapAgain: string;
  controls: Record<string, string>;
  missing: string;
}

const en: Strings = {
  states: {
    off: "Off", idle: "Idle", standby: "Standby", on: "On", running: "Running", preheating: "Preheating", keep_warm: "Keeping warm",
    paused: "Paused", done: "Finished", delayed: "Delayed start", error: "Error", attention: "Action required", unavailable: "Unavailable",
    heating: "Heating", cooling: "Cooling", charging: "Charging", discharging: "Discharging", cleaning: "Cleaning", returning: "Returning",
    docked: "Docked", playing: "Playing", printing: "Printing", ready: "Ready", left_on: "Left on",
  },
  steps: {
    prewash: "Pre-wash", soaking: "Soaking", weighing: "Weighing", filling: "Filling", washing: "Washing", rinsing: "Rinsing",
    draining: "Draining", spinning: "Spinning", drying: "Drying", cooling: "Cooling", anti_crease: "Anti-crease", steam: "Steam", heating: "Heating",
  },
  types: {
    washer: "Washer", dryer: "Dryer", dishwasher: "Dishwasher", oven: "Oven", microwave: "Microwave", hood: "Hood", cooktop: "Cooktop",
    fridge: "Fridge", kettle: "Kettle", cooker: "Cooker", coffee: "Coffee machine", rice_cooker: "Rice cooker", air_fryer: "Air fryer",
    pellet_grill: "Pellet grill", water_heater: "Water heater", boiler: "Boiler", thermostat: "Thermostat", heat_pump: "Heat pump",
    printer_3d: "3D printer", filament_dryer: "Filament dryer", pet_feeder: "Pet feeder", pet_fountain: "Pet fountain", iron: "Iron",
    toaster: "Toaster", pellet_stove: "Pellet stove", air_conditioner: "Air conditioner", dehumidifier: "Dehumidifier",
    humidifier: "Humidifier", space_heater: "Heater", towel_warmer: "Towel warmer", heated_blanket: "Heated blanket",
    air_purifier: "Air purifier", fan: "Fan", ev_charger: "EV charger", hair_dryer: "Hair dryer", screen: "Screen", network: "Network",
    robot: "Robot", pool_pump: "Pool pump", scale: "Scale", ups: "UPS", solar: "Solar panels", home_battery: "Home battery",
    camera: "Camera", diffuser: "Diffuser", hrv: "Ventilation", lamp: "Lamp", mailbox: "Mailbox", water_pump: "Water pump",
    floor_heating: "Floor heating", spa: "Spa", sauna: "Sauna", aquarium: "Aquarium", meter: "Meter", christmas_tree: "Christmas tree",
    mobility: "Scooter", irrigation: "Irrigation", litter_box: "Litter box", detector: "Detector", speaker: "Speaker", console: "Console",
    streamer: "Streamer", wind_sensor: "Wind sensor", climate_sensor: "Climate sensor", cover: "Cover", fingerbot: "Fingerbot",
    valve: "Valve", drying_rack: "Drying rack", power_strip: "Power strip", food_processor: "Food processor", frozen_treat: "Ice cream maker",
    storage_tank: "Tank", fresh_water_station: "Water station", solar_thermal: "Solar thermal", wood_stove: "Wood stove",
    gas_fireplace: "Gas fireplace", water_dispenser: "Water dispenser", workshop_tool: "Workshop tool", steamer: "Steamer",
    canister_vacuum: "Vacuum cleaner", gas_cylinder: "Gas cylinder", bbq_thermometer: "BBQ thermometer", smart_toilet: "Smart toilet",
    foot_massager: "Foot massager", blood_pressure: "Blood pressure monitor",
  },
  lines: {
    program: "Program", remaining: "Time left", delay: "Starts in", door: "Door", freezer_door: "Freezer door", temperature: "Temperature",
    current_temperature: "Temperature", target_temperature: "Target", power: "Power", energy: "Energy", cost: "Cost", phase: "Step",
    progress: "Progress", fridge_temperature: "Fridge", freezer_temperature: "Freezer", level: "Level", battery: "Battery",
    humidity: "Humidity", current_humidity: "Humidity", target_humidity: "Target humidity", water_temperature: "Water",
    air_temperature: "Air", outdoor_temperature: "Outdoor", flow_temperature: "Flow", return_temperature: "Return",
    filter_life: "Filter", fan: "Fan", fan_speed: "Fan", speed: "Speed", mode: "Mode", spin_speed: "Spin", wash_temperature: "Wash temperature",
    detergent_level: "Detergent", softener_level: "Softener", water: "Water", beans: "Beans", cups: "Cups", nozzle: "Nozzle",
    bed: "Bed", charge: "Charge", charge_target: "Charge target", ph: "pH", redox: "Redox", flame_height: "Flame", pellet_level: "Pellets",
    air_quality: "Air quality", tank: "Tank", weight: "Weight", error: "Error", light: "Light", child_lock: "Child lock", probe: "Probe",
    probe_target: "Probe target", last_feed: "Last meal", cop: "COP", heat_output: "Heat output", download: "Download", upload: "Upload",
    load: "Load", runtime: "Runtime", voltage: "Voltage", current: "Current", state: "State",
  },
  open: "Open",
  closed: "Closed",
  on: "On",
  off: "Off",
  endsAt: (t) => `ends ${t}`,
  startsAt: (t) => `starts ${t}`,
  dur: (h, m) => (h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m} min`),
  durS: (s) => `${s} s`,
  alerts: (n) => `${n} alerts`,
  tapAgain: "Tap again",
  controls: { start: "Start", pause: "Pause", resume: "Resume", stop: "Stop", toggle: "Power" },
  missing: "Set state_entity (or power_entity) in the card config.",
};

const hu: Strings = {
  states: {
    off: "Ki", idle: "Tétlen", standby: "Készenlét", on: "Be", running: "Működik", preheating: "Előmelegítés", keep_warm: "Melegen tartás",
    paused: "Szünetel", done: "Kész", delayed: "Késleltetett indítás", error: "Hiba", attention: "Beavatkozás szükséges", unavailable: "Nem elérhető",
    heating: "Fűt", cooling: "Hűt", charging: "Töltés", discharging: "Merítés", cleaning: "Takarít", returning: "Visszatér",
    docked: "Dokkolva", playing: "Lejátszás", printing: "Nyomtat", ready: "Kész", left_on: "Bekapcsolva maradt",
  },
  steps: {
    prewash: "Előmosás", soaking: "Áztatás", weighing: "Mérés", filling: "Vízfelvétel", washing: "Mosás", rinsing: "Öblítés",
    draining: "Szivattyúzás", spinning: "Centrifugálás", drying: "Szárítás", cooling: "Hűtés", anti_crease: "Gyűrődésgátlás", steam: "Gőzölés", heating: "Melegítés",
  },
  types: {
    washer: "Mosógép", dryer: "Szárítógép", dishwasher: "Mosogatógép", oven: "Sütő", microwave: "Mikró", hood: "Páraelszívó", cooktop: "Főzőlap",
    fridge: "Hűtő", kettle: "Vízforraló", cooker: "Multifunkciós főző", coffee: "Kávéfőző", rice_cooker: "Rizsfőző", air_fryer: "Forrólevegős sütő",
    pellet_grill: "Pellet grill", water_heater: "Vízmelegítő", boiler: "Kazán", thermostat: "Termosztát", heat_pump: "Hőszivattyú",
    printer_3d: "3D nyomtató", filament_dryer: "Filamentszárító", pet_feeder: "Etető", pet_fountain: "Itatókút", iron: "Vasaló",
    toaster: "Kenyérpirító", pellet_stove: "Pelletkályha", air_conditioner: "Klíma", dehumidifier: "Páramentesítő",
    humidifier: "Párásító", space_heater: "Fűtőtest", towel_warmer: "Törölközőszárító", heated_blanket: "Elektromos takaró",
    air_purifier: "Légtisztító", fan: "Ventilátor", ev_charger: "Autótöltő", hair_dryer: "Hajszárító", screen: "Képernyő", network: "Hálózat",
    robot: "Robot", pool_pump: "Medenceszivattyú", scale: "Mérleg", ups: "Szünetmentes", solar: "Napelem", home_battery: "Házi akkumulátor",
    camera: "Kamera", diffuser: "Illóolaj-párologtató", hrv: "Szellőztetés", lamp: "Lámpa", mailbox: "Postaláda", water_pump: "Vízszivattyú",
    floor_heating: "Padlófűtés", spa: "Pezsgőfürdő", sauna: "Szauna", aquarium: "Akvárium", meter: "Mérőóra", christmas_tree: "Karácsonyfa",
    mobility: "Roller", irrigation: "Öntözés", litter_box: "Macskaalom", detector: "Érzékelő", speaker: "Hangszóró", console: "Konzol",
    streamer: "Médialejátszó", wind_sensor: "Szélmérő", climate_sensor: "Klímaérzékelő", cover: "Árnyékoló", fingerbot: "Fingerbot",
    valve: "Szelep", drying_rack: "Ruhaszárító", power_strip: "Elosztó", food_processor: "Konyhai robotgép", frozen_treat: "Fagylaltgép",
    storage_tank: "Tartály", fresh_water_station: "Vízállomás", solar_thermal: "Napkollektor", wood_stove: "Fatüzelésű kályha",
    gas_fireplace: "Gázkandalló", water_dispenser: "Vízadagoló", workshop_tool: "Műhelygép", steamer: "Gőzpároló",
    canister_vacuum: "Porszívó", gas_cylinder: "Gázpalack", bbq_thermometer: "Maghőmérő", smart_toilet: "Okos WC",
    foot_massager: "Talpmasszírozó", blood_pressure: "Vérnyomásmérő",
  },
  lines: {
    program: "Program", remaining: "Hátralévő idő", delay: "Indulás", door: "Ajtó", freezer_door: "Fagyasztóajtó", temperature: "Hőmérséklet",
    current_temperature: "Hőmérséklet", target_temperature: "Cél", power: "Teljesítmény", energy: "Energia", cost: "Költség", phase: "Fázis",
    progress: "Állapot", fridge_temperature: "Hűtő", freezer_temperature: "Fagyasztó", level: "Szint", battery: "Akkumulátor",
    humidity: "Páratartalom", current_humidity: "Páratartalom", target_humidity: "Cél páratartalom", water_temperature: "Víz",
    air_temperature: "Levegő", outdoor_temperature: "Kint", flow_temperature: "Előremenő", return_temperature: "Visszatérő",
    filter_life: "Szűrő", fan: "Ventilátor", fan_speed: "Ventilátor", speed: "Sebesség", mode: "Mód", spin_speed: "Centrifuga", wash_temperature: "Mosási hőfok",
    detergent_level: "Mosószer", softener_level: "Öblítő", water: "Víz", beans: "Kávébab", cups: "Csészék", nozzle: "Fúvóka",
    bed: "Tálca", charge: "Töltöttség", charge_target: "Töltési cél", ph: "pH", redox: "Redox", flame_height: "Láng", pellet_level: "Pellet",
    air_quality: "Levegőminőség", tank: "Tartály", weight: "Súly", error: "Hiba", light: "Világítás", child_lock: "Gyerekzár", probe: "Szonda",
    probe_target: "Szonda cél", last_feed: "Utolsó etetés", cop: "COP", heat_output: "Hőteljesítmény", download: "Letöltés", upload: "Feltöltés",
    load: "Terhelés", runtime: "Üzemidő", voltage: "Feszültség", current: "Áram", state: "Állapot",
  },
  open: "Nyitva",
  closed: "Zárva",
  on: "Be",
  off: "Ki",
  endsAt: (t) => `vége ${t}`,
  startsAt: (t) => `indul ${t}`,
  dur: (h, m) => (h > 0 ? `${h} ó ${String(m).padStart(2, "0")} p` : `${m} perc`),
  durS: (s) => `${s} mp`,
  alerts: (n) => `${n} figyelmeztetés`,
  tapAgain: "Koppints újra",
  controls: { start: "Indítás", pause: "Szünet", resume: "Folytatás", stop: "Leállítás", toggle: "Be/ki" },
  missing: "Add meg a state_entity (vagy power_entity) beállítást.",
};

export function strings(language: string): Strings {
  return language.toLowerCase().startsWith("hu") ? hu : en;
}
