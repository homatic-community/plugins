/**
 * The appliance types of ha-appliance-card: icon, whether it runs a cycle (washer, oven…) or is simply on/off,
 * the smart-plug power it works above, and words that give it away in an entity id or name (en, fr, de, hu).
 */
export interface ApplianceType {
  icon: string;
  /** Runs a cycle with a program, time left, start/pause/stop. */
  cycle?: boolean;
  /** Watts above which a plug-read appliance counts as working. */
  watts?: number;
  /** Lowercase keywords matched against the entity id and friendly name. */
  words?: string[];
}

export const TYPES: Record<string, ApplianceType> = {
  dishwasher: { icon: "mdi:dishwasher", cycle: true, words: ["dishwasher", "dish_washer", "lave_vaisselle", "lave-vaisselle", "geschirrspul", "spulmaschine", "mosogatogep", "mosogatógép"] },
  washer: { icon: "mdi:washing-machine", cycle: true, words: ["washer", "washing", "lave_linge", "lave-linge", "waschmaschine", "mosogep", "mosógép", "laundry"] },
  dryer: { icon: "mdi:tumble-dryer", cycle: true, words: ["dryer", "tumble", "seche_linge", "sèche-linge", "trockner", "szarito", "szárító"] },
  oven: { icon: "mdi:stove", cycle: true, words: ["oven", "four", "backofen", "suto", "sütő"] },
  microwave: { icon: "mdi:microwave", cycle: true, words: ["microwave", "micro_onde", "mikrowelle", "mikro"] },
  hood: { icon: "mdi:fan", words: ["hood", "hotte", "dunstabzug", "paraelszivo", "páraelszívó"] },
  cooktop: { icon: "mdi:gas-burner", watts: 50, words: ["cooktop", "hob", "induction", "plaque", "kochfeld", "fozolap", "főzőlap"] },
  fridge: { icon: "mdi:fridge", words: ["fridge", "refrigerator", "freezer", "frigo", "congelateur", "kuhlschrank", "kühlschrank", "huto", "hűtő", "fagyaszto"] },
  kettle: { icon: "mdi:kettle", watts: 100, words: ["kettle", "bouilloire", "wasserkocher", "vizforralo", "vízforraló"] },
  cooker: { icon: "mdi:pot-steam", cycle: true, words: ["multicooker", "cooker", "thermomix", "cookeo", "instant_pot"] },
  coffee: { icon: "mdi:coffee-maker", watts: 200, words: ["coffee", "espresso", "cafe", "kaffee", "kave", "kávé"] },
  rice_cooker: { icon: "mdi:rice", watts: 100, words: ["rice", "rizs"] },
  air_fryer: { icon: "mdi:french-fries", cycle: true, words: ["air_fryer", "airfryer", "fryer", "friteuse", "fritoz"] },
  pellet_grill: { icon: "mdi:grill", words: ["grill", "smoker", "traeger"] },
  water_heater: { icon: "mdi:water-boiler", watts: 100, words: ["water_heater", "chauffe_eau", "boiler", "bojler", "warmwasser", "villanybojler"] },
  boiler: { icon: "mdi:water-boiler", words: ["chaudiere", "heizung", "kazan", "gas_boiler"] },
  thermostat: { icon: "mdi:thermostat", words: ["thermostat", "termosztat", "termosztát"] },
  heat_pump: { icon: "mdi:heat-pump", words: ["heat_pump", "heatpump", "pac", "warmepumpe", "hoszivattyu", "hőszivattyú"] },
  printer_3d: { icon: "mdi:printer-3d", cycle: true, words: ["3d", "printer", "bambu", "prusa", "octoprint", "klipper", "elegoo", "creality", "nyomtato"] },
  filament_dryer: { icon: "mdi:printer-3d-nozzle-heat", cycle: true, words: ["filament"] },
  pet_feeder: { icon: "mdi:paw", words: ["feeder", "croquette", "futter", "etet"] },
  pet_fountain: { icon: "mdi:fountain", words: ["fountain", "fontaine", "itato", "itató"] },
  iron: { icon: "mdi:iron", watts: 10, words: ["iron", "fer_a_repasser", "bugeleisen", "vasalo", "vasaló"] },
  toaster: { icon: "mdi:toaster", watts: 100, words: ["toaster", "grille_pain", "pirito", "kenyerpirito"] },
  pellet_stove: { icon: "mdi:fireplace", words: ["pellet", "poele", "kalyha", "kályha"] },
  air_conditioner: { icon: "mdi:air-conditioner", words: ["air_condition", "aircon", "clim", "klima", "klíma", "ac"] },
  dehumidifier: { icon: "mdi:air-humidifier-off", words: ["dehumid", "deshumid", "entfeucht", "paramentesito"] },
  humidifier: { icon: "mdi:air-humidifier", words: ["humidifier", "humidificateur", "befeuchter", "parasito"] },
  space_heater: { icon: "mdi:radiator", words: ["space_heater", "heater", "radiateur", "radiator", "heizlufter", "hosugarzo", "fűtőtest", "futotest"] },
  towel_warmer: { icon: "mdi:heating-coil", words: ["towel", "seche_serviette", "torolkozo", "törölköző"] },
  heated_blanket: { icon: "mdi:bed", words: ["blanket", "couverture", "heizdecke", "takaro"] },
  air_purifier: { icon: "mdi:air-purifier", words: ["purifier", "purificateur", "luftreiniger", "legtisztito", "légtisztító"] },
  fan: { icon: "mdi:fan", words: ["fan", "ventilateur", "ventilator", "ventilátor"] },
  ev_charger: { icon: "mdi:ev-station", words: ["charger", "wallbox", "borne", "easee", "zappi", "toltő", "tolto", "evse"] },
  hair_dryer: { icon: "mdi:hair-dryer", watts: 10, words: ["hair_dryer", "hairdryer", "straightener", "hajszarito", "hajszárító"] },
  screen: { icon: "mdi:television", words: ["tv", "television", "fernseher", "tele", "screen", "monitor"] },
  network: { icon: "mdi:router-wireless", words: ["router", "nas", "switch_poe", "unifi", "fritz", "server", "synology"] },
  robot: { icon: "mdi:robot-vacuum", cycle: true, words: ["vacuum", "roborock", "roomba", "robot", "mower", "aspirateur", "porszivo", "porszívó", "funyiro", "fűnyíró"] },
  pool_pump: { icon: "mdi:pool", words: ["pool", "piscine", "medence", "filtration"] },
  scale: { icon: "mdi:scale-bathroom", words: ["scale", "balance", "waage", "merleg", "mérleg"] },
  ups: { icon: "mdi:power-plug-battery", words: ["ups", "onduleur", "usv", "eaton", "apc"] },
  solar: { icon: "mdi:solar-power", words: ["solar", "pv", "napelem", "inverter"] },
  home_battery: { icon: "mdi:home-battery", words: ["home_battery", "powerwall", "akkumulator", "akku"] },
  camera: { icon: "mdi:cctv", words: ["camera", "kamera"] },
  diffuser: { icon: "mdi:scent", words: ["diffuser", "diffuseur", "aroma"] },
  hrv: { icon: "mdi:hvac", words: ["hrv", "vmc", "ventilation", "lufter", "hovisszanyero", "hővisszanyerő", "recuperat"] },
  lamp: { icon: "mdi:lamp", words: ["lamp", "lampe", "lampa", "lámpa"] },
  mailbox: { icon: "mdi:mailbox", words: ["mailbox", "boite_aux_lettres", "briefkasten", "postalada", "postaláda"] },
  water_pump: { icon: "mdi:water-pump", words: ["pump", "pompe", "pumpe", "szivattyu", "szivattyú"] },
  floor_heating: { icon: "mdi:heating-coil", words: ["floor_heating", "underfloor", "plancher", "fussboden", "padlofutes", "padlófűtés"] },
  spa: { icon: "mdi:hot-tub", words: ["spa", "jacuzzi", "hot_tub", "whirlpool", "pezsgofurdo"] },
  sauna: { icon: "mdi:thermometer-high", words: ["sauna", "szauna"] },
  aquarium: { icon: "mdi:fishbowl", words: ["aquarium", "akvarium", "akvárium"] },
  meter: { icon: "mdi:meter-electric", words: ["meter", "compteur", "zahler", "linky", "villanyora", "villanyóra"] },
  christmas_tree: { icon: "mdi:pine-tree", words: ["christmas", "noel", "sapin", "weihnacht", "karacsony", "karácsony", "fenyo"] },
  mobility: { icon: "mdi:scooter", words: ["scooter", "trottinette", "bike", "velo", "roller", "bicikli"] },
  irrigation: { icon: "mdi:sprinkler", words: ["irrigation", "sprinkler", "arrosage", "bewasserung", "ontozo", "öntöző", "locsolo", "locsoló"] },
  litter_box: { icon: "mdi:cat", words: ["litter", "litiere", "katzenklo", "macskawc", "alom"] },
  detector: { icon: "mdi:smoke-detector", words: ["smoke", "fumee", "rauch", "detector", "fustjelzo", "füstjelző"] },
  speaker: { icon: "mdi:speaker", words: ["speaker", "enceinte", "lautsprecher", "hangszoro", "sonos"] },
  console: { icon: "mdi:controller-classic", words: ["playstation", "xbox", "nintendo", "console", "konzol"] },
  streamer: { icon: "mdi:cast", words: ["apple_tv", "shield", "chromecast", "fire_tv", "roku", "streamer"] },
  wind_sensor: { icon: "mdi:weather-windy", words: ["wind", "anemometer", "szel"] },
  climate_sensor: { icon: "mdi:thermometer", words: ["climate_sensor", "temperature", "homerseklet"] },
  cover: { icon: "mdi:blinds", words: ["blind", "shutter", "volet", "rollo", "redony", "redőny"] },
  fingerbot: { icon: "mdi:gesture-tap-button", words: ["fingerbot"] },
  valve: { icon: "mdi:valve", words: ["valve", "vanne", "ventil", "szelep"] },
  drying_rack: { icon: "mdi:hanger", words: ["drying_rack", "etendoir", "waschestander", "ruhaszarito"] },
  power_strip: { icon: "mdi:power-socket-eu", words: ["power_strip", "multiprise", "steckerleiste", "eloszto", "elosztó"] },
  food_processor: { icon: "mdi:blender", cycle: true, words: ["blender", "mixer", "robot_cuisine", "kuchenmaschine", "turmix"] },
  frozen_treat: { icon: "mdi:ice-cream", cycle: true, words: ["ice_cream", "ninja_creami", "glace", "fagyi"] },
  storage_tank: { icon: "mdi:storage-tank", words: ["tank", "cuve", "citerne", "tartaly", "tartály"] },
  fresh_water_station: { icon: "mdi:water-well", words: ["fresh_water", "water_station"] },
  solar_thermal: { icon: "mdi:solar-panel", words: ["solar_thermal", "solaire_thermique", "napkollektor"] },
  wood_stove: { icon: "mdi:campfire", words: ["wood_stove", "poele_bois", "kaminofen", "kandallo", "kandalló"] },
  gas_fireplace: { icon: "mdi:fireplace", words: ["fireplace", "cheminee", "kamin"] },
  water_dispenser: { icon: "mdi:cup-water", words: ["water_dispenser", "fontaine_eau", "sodastream", "vizado"] },
  workshop_tool: { icon: "mdi:hammer-wrench", words: ["compressor", "saw", "drill", "workshop", "muhely", "műhely"] },
  steamer: { icon: "mdi:kettle-steam", watts: 100, words: ["steamer", "vapeur", "dampf", "goz"] },
  canister_vacuum: { icon: "mdi:vacuum", watts: 50, words: ["canister", "aspirateur_traineau", "staubsauger"] },
  gas_cylinder: { icon: "mdi:gas-cylinder", words: ["gas_cylinder", "propane", "butane", "gaz", "palack"] },
  bbq_thermometer: { icon: "mdi:thermometer-probe", words: ["meater", "probe", "bbq", "inkbird"] },
  smart_toilet: { icon: "mdi:toilet", words: ["toilet", "wc", "bidet"] },
  foot_massager: { icon: "mdi:foot-print", words: ["massager", "massage", "masszazs"] },
  blood_pressure: { icon: "mdi:heart-pulse", words: ["blood_pressure", "tension", "blutdruck", "vernyomas", "vérnyomás"] },
};

const BY_DOMAIN: Record<string, string> = {
  climate: "thermostat", vacuum: "robot", lawn_mower: "robot", media_player: "screen", water_heater: "water_heater",
  fan: "fan", light: "lamp", humidifier: "humidifier", cover: "cover", valve: "valve", camera: "camera",
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s.-]+/g, "_");

/**
 * The appliance type: `appliance_type` when set, else a keyword in the entity id or name (the longest
 * keyword wins: "dishwasher" over "washer", "hair_dryer" over "dryer"), else the entity's domain, else a washer.
 */
export function detectType(configured: unknown, entityId: string, name: string): string {
  if (typeof configured === "string" && configured !== "auto" && TYPES[configured]) return configured;
  const hay = `_${norm(entityId)}_${norm(name)}_`;
  const tokens = new Set(hay.split("_"));
  let best: string | undefined;
  let bestLen = 0;
  for (const [key, t] of Object.entries(TYPES)) {
    for (const raw of t.words ?? []) {
      const w = norm(raw);
      // Short words must be whole tokens ("tv", "spa", "ups"); long ones and phrases may sit inside a compound.
      const hit = w.includes("_") || w.length >= 6 ? hay.includes(w) : tokens.has(w);
      if (hit && w.length > bestLen) { best = key; bestLen = w.length; }
    }
  }
  return best ?? BY_DOMAIN[entityId.split(".")[0] ?? ""] ?? "washer";
}
