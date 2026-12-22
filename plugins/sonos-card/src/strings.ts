// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noPlayers: string;
  notFound(id: string): string;
  failed: string;
  nothingPlaying: string;
  noMedia: string;
  sections: Record<string, string>;
  unsupported: Record<string, string>;
  all: string;
  apply: string;
  selectAll: string;
  selectNone: string;
  favorites: string;
  noFavorites: string;
  playing: string;
  unavailable: string;
  members(n: number): string;
  noVolume: string;
  queueTitle: string;
  queueEmpty: string;
  queueFailed: string;
  remove: string;
}

const en: Strings = {
  noPlayers: "No media players found. Add `entities` to the card.",
  notFound: (id) => `Player ${id} not found.`,
  failed: "The action failed.",
  nothingPlaying: "Nothing playing",
  noMedia: "No media selected",
  sections: { player: "Player", groups: "Groups", grouping: "Grouping", volumes: "Volumes", "media browser": "Favorites", queue: "Queue", search: "Search" },
  unsupported: {
    search: "Music Assistant search needs a service response, which plugins can't read yet.",
  },
  all: "All",
  apply: "Apply",
  selectAll: "Group all",
  selectNone: "Ungroup all",
  favorites: "Favorites",
  noFavorites: "This player has no favorites (sources).",
  playing: "Playing",
  unavailable: "Unavailable",
  members: (n) => `${n} speakers`,
  noVolume: "No volume control",
  queueTitle: "Play Queue",
  queueEmpty: "The queue is empty.",
  queueFailed: "The queue could not be read (the player needs to support sonos.get_queue).",
  remove: "Remove",
};

const hu: Strings = {
  noPlayers: "Nem található media player. Adj a kártyához `entities` listát.",
  notFound: (id) => `A(z) ${id} lejátszó nem található.`,
  failed: "A művelet nem sikerült.",
  nothingPlaying: "Nem szól semmi",
  noMedia: "Nincs kiválasztott médium",
  sections: { player: "Lejátszó", groups: "Csoportok", grouping: "Csoportosítás", volumes: "Hangerők", "media browser": "Kedvencek", queue: "Várólista", search: "Keresés" },
  unsupported: {
    search: "A Music Assistant keresés szolgáltatás-választ igényel, amit a pluginek még nem olvashatnak.",
  },
  all: "Mind",
  apply: "Alkalmaz",
  selectAll: "Mind csoportba",
  selectNone: "Csoport feloszlatása",
  favorites: "Kedvencek",
  noFavorites: "Ennek a lejátszónak nincsenek kedvencei (forrásai).",
  playing: "Szól",
  unavailable: "Nem elérhető",
  members: (n) => `${n} hangszóró`,
  noVolume: "Nincs hangerőszabályzás",
  queueTitle: "Várólista",
  queueEmpty: "A várólista üres.",
  queueFailed: "A várólista nem olvasható (a lejátszónak támogatnia kell a sonos.get_queue szolgáltatást).",
  remove: "Eltávolítás",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
