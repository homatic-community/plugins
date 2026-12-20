// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string;
  notFound(id: string): string;
  failed: string;
  idle: string;
  nothingPlaying: string;
  group: string;
  source: string;
  moreInfo: string;
  remote: string;
  noSources: string;
  quickGroup: string;
  menu: string;
  close: string;
  players: string;
  unsupportedCard: Record<string, string>;
  controls: Record<string, string>;
  remoteButtons: Record<string, string>;
  actionLabel: string;
  volume: string;
  join: string;
  leave: string;
  master: string;
  search: string;
  searchHint: string;
  noResults: string;
  searchFailed: string;
  filters: Record<string, string>;
  play: string;
}

const en: Strings = {
  noEntities: "Set `entities` to a list of media players.",
  notFound: (id) => `Entity ${id} not found.`,
  failed: "The action failed.",
  idle: "Idle",
  nothingPlaying: "Nothing playing",
  group: "Group players",
  source: "Source",
  moreInfo: "More info",
  remote: "Remote",
  noSources: "This player has no sources.",
  quickGroup: "Quick grouping",
  menu: "Menu",
  close: "Close",
  players: "Players",
  unsupportedCard: {
    up_next: "Up Next needs the Music Assistant queue. Only integration-specific services (music_assistant.get_queue, mass_queue) provide it; there is no generic media_player queue service.",
  },
  controls: { shuffle: "Shuffle", previous: "Previous", skip_back: "Back 15 s", play_pause: "Play / pause", stop: "Stop", skip_forward: "Forward 15 s", next: "Next", repeat: "Repeat", power: "Power", play: "Play", pause: "Pause" },
  remoteButtons: { up: "Up", down: "Down", left: "Left", right: "Right", select: "Select", back: "Back", home: "Home", menu: "Menu", power: "Power" },
  actionLabel: "Action",
  volume: "Volume",
  join: "Add to group",
  leave: "Remove from group",
  master: "Main player",
  search: "Search",
  searchHint: "Search music, radio, podcasts…",
  noResults: "No results.",
  searchFailed: "The search failed (the player needs to support media_player.search_media).",
  filters: { all: "All", artist: "Artists", album: "Albums", track: "Tracks", playlist: "Playlists", radio: "Radio", podcast: "Podcasts", audiobook: "Audiobooks" },
  play: "Play",
};

const hu: Strings = {
  noEntities: "Add meg az `entities` mezőt media player entitások listájával.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  failed: "A művelet nem sikerült.",
  idle: "Tétlen",
  nothingPlaying: "Nem szól semmi",
  group: "Lejátszók csoportosítása",
  source: "Forrás",
  moreInfo: "További infó",
  remote: "Távirányító",
  noSources: "Ennek a lejátszónak nincsenek forrásai.",
  quickGroup: "Gyors csoportosítás",
  menu: "Menü",
  close: "Bezárás",
  players: "Lejátszók",
  unsupportedCard: {
    up_next: "A Következő kártya a Music Assistant várólistát igényli. Csak integrációspecifikus szolgáltatások (music_assistant.get_queue, mass_queue) adják; általános media_player várólista-szolgáltatás nincs.",
  },
  controls: { shuffle: "Keverés", previous: "Előző", skip_back: "Vissza 15 mp", play_pause: "Lejátszás / szünet", stop: "Leállítás", skip_forward: "Előre 15 mp", next: "Következő", repeat: "Ismétlés", power: "Be/ki", play: "Lejátszás", pause: "Szünet" },
  remoteButtons: { up: "Fel", down: "Le", left: "Balra", right: "Jobbra", select: "OK", back: "Vissza", home: "Főmenü", menu: "Menü", power: "Be/ki" },
  actionLabel: "Művelet",
  volume: "Hangerő",
  join: "Hozzáadás a csoporthoz",
  leave: "Eltávolítás a csoportból",
  master: "Fő lejátszó",
  search: "Keresés",
  searchHint: "Zene, rádió, podcast keresése…",
  noResults: "Nincs találat.",
  searchFailed: "A keresés nem sikerült (a lejátszónak támogatnia kell a media_player.search_media szolgáltatást).",
  filters: { all: "Mind", artist: "Előadók", album: "Albumok", track: "Számok", playlist: "Lejátszási listák", radio: "Rádió", podcast: "Podcastok", audiobook: "Hangoskönyvek" },
  play: "Lejátszás",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
