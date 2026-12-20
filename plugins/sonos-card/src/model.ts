// Pure helpers: players, groups, volumes, favorites, artwork overrides, text replacement.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
export const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);

export const SECTION_IDS = ["player", "groups", "grouping", "volumes", "media browser", "queue", "search"] as const;
export type Section = (typeof SECTION_IDS)[number];
export const SECTION_ICONS: Record<string, string> = { player: "mdi:music", groups: "mdi:speaker-multiple", grouping: "mdi:link-variant", volumes: "mdi:volume-high", "media browser": "mdi:star-box-multiple", queue: "mdi:playlist-music" };
export const ICON_KEYS: Record<string, string> = { player: "player", groups: "groups", grouping: "grouping", volumes: "volumes", "media browser": "mediaBrowser", queue: "queue" };

export const FEATURE = { PAUSE: 1, SEEK: 2, VOLUME_SET: 4, VOLUME_MUTE: 8, PREVIOUS: 16, NEXT: 32, TURN_ON: 128, TURN_OFF: 256, STOP: 4096, SELECT_SOURCE: 2048, PLAY: 16384, SHUFFLE: 32768, REPEAT: 262144, GROUPING: 524288 };
export const has = (e: HassEntity, f: number) => ((Number(e.attributes.supported_features) || 0) & f) !== 0;

export const isMissing = (e: HassEntity) => e.state === "unavailable" && Object.keys(e.attributes).length === 0;
export const isPlaying = (e: HassEntity) => e.state === "playing";

/** Replaces by a user regex, silently ignoring an invalid one. */
export function replaceRe(text: string, pattern: unknown, replacement: unknown): string {
  if (typeof pattern !== "string" || pattern === "") return text;
  try { return text.replace(new RegExp(pattern, "g"), typeof replacement === "string" ? replacement : ""); } catch { return text; }
}

/** The players of the card: the `entities` list (or everything but it) from the readable media players. */
export function pickPlayers(all: string[], c: { entities?: unknown; excludeItemsInEntitiesList?: unknown }): string[] {
  const list = strs(c.entities);
  if (list.length === 0) return all;
  if (c.excludeItemsInEntitiesList === true) return all.filter((id) => !list.includes(id));
  return list;
}

/** `group_members` of a player: [leader, ...others]; a player alone is its own group. */
export function membersOf(e: HassEntity, players: string[]): string[] {
  const m = strs(e.attributes.group_members).filter((id) => players.includes(id));
  return m.length > 0 ? m : [e.entity_id];
}

/** Groups as the card lists them: the leader (first member) and the members, each player once. */
export function groupsOf(players: HassEntity[], ids: string[]): { leader: string; members: string[] }[] {
  const seen = new Set<string>(); const out: { leader: string; members: string[] }[] = [];
  for (const p of players) {
    if (seen.has(p.entity_id)) continue;
    const all = strs(p.attributes.group_members);
    const members = all.length > 0 ? all.filter((id) => ids.includes(id)) : [p.entity_id];
    const leader = members[0] ?? p.entity_id;
    members.forEach((m) => seen.add(m));
    seen.add(p.entity_id);
    out.push({ leader, members: members.length > 0 ? members : [p.entity_id] });
  }
  return out;
}

export function volumeOf(e: HassEntity): number { const v = Number(e.attributes.volume_level); return Number.isFinite(v) ? Math.round(v * 100) : 0; }

/** Sets every member's volume to `target` (all the same), or shifted by the same amount relative to the main player. */
export function groupVolumes(members: { id: string; volume: number }[], mainVolume: number, target: number, relative: boolean): { id: string; volume: number }[] {
  const delta = target - mainVolume;
  return members.map((m) => ({ id: m.id, volume: Math.max(0, Math.min(100, relative ? m.volume + delta : target)) }));
}

/** `dynamicVolumeSlider`: the slider ends at `max` while the volume is under `threshold`, else at 100. */
export function sliderMax(c: { dynamicVolumeSlider?: unknown; dynamicVolumeSliderMax?: unknown; dynamicVolumeSliderThreshold?: unknown }, volume: number): number {
  if (c.dynamicVolumeSlider !== true) return 100;
  const max = Number(c.dynamicVolumeSliderMax ?? 30); const th = Number(c.dynamicVolumeSliderThreshold ?? 20);
  return volume < th ? Math.max(10, Math.min(100, max)) : 100;
}

export function mediaTitle(e: HassEntity, c: Obj): string {
  const t = typeof e.attributes.media_title === "string" ? e.attributes.media_title : "";
  return replaceRe(t, c.mediaTitleRegexToReplace, c.mediaTitleReplacement);
}
export function playerName(e: HassEntity, c: Obj, composed?: string): string {
  const base = composed !== undefined && composed !== "" ? composed : String(e.attributes.friendly_name ?? e.entity_id);
  const out = replaceRe(base, c.entityNameRegexToReplace, c.entityNameReplacement);
  return out.trim() !== "" ? out : String(e.attributes.friendly_name ?? e.entity_id);
}

const FIELD_ATTR: Record<string, string> = { mediaTitle: "media_title", mediaArtist: "media_artist", mediaAlbumName: "media_album_name", mediaContentId: "media_content_id", mediaChannel: "media_channel", appName: "app_name", source: "source", appId: "app_id" };
/** First artwork override whose rule matches the playing media; `/local/` images only. */
export function artworkOverride(e: HassEntity, rules: unknown): { path: string; size?: number } | undefined {
  const list = arr(rules);
  const path = (r: Obj) => (typeof r.imageUrl === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(r.imageUrl) ? r.imageUrl : undefined);
  const size = (r: Obj) => (typeof r.sizePercentage === "number" ? r.sizePercentage : undefined);
  for (const r of list) {
    if (r.ifMissing === true) continue;
    for (const [field, attr] of Object.entries(FIELD_ATTR)) {
      const val = e.attributes[attr] === undefined || e.attributes[attr] === null ? "" : String(e.attributes[attr]);
      const eq = r[`${field}Equals`]; const re = r[`${field}Regexp`];
      let hit = false;
      if (typeof eq === "string") hit = val === eq;
      else if (typeof re === "string") { try { hit = new RegExp(re).test(val); } catch { hit = false; } }
      if (hit) { const p = path(r); if (p) return { path: p, size: size(r) }; }
    }
  }
  return undefined;
}
export function missingArtworkOverride(rules: unknown): string | undefined {
  const r = arr(rules).find((x) => x.ifMissing === true);
  return r && typeof r.imageUrl === "string" && /^\/local\//.test(r.imageUrl) && !r.imageUrl.includes("..") ? r.imageUrl : undefined;
}

export interface Fav { title: string; thumbnail?: string; contentId?: string; contentType?: string; custom: boolean }
/** Favorites: custom favorites first (`all` or the player), then the player's sources, minus `exclude`, `topItems` first. */
export function favoritesFor(playerId: string, sources: string[], fav: Obj): Fav[] {
  const custom = isObj(fav.customFavorites) ? fav.customFavorites : {};
  const own: Fav[] = [...arr(custom.all), ...arr(custom[playerId])].filter((f) => typeof f.title === "string").map((f) => ({
    title: f.title as string, thumbnail: typeof f.thumbnail === "string" ? f.thumbnail : undefined, contentId: typeof f.media_content_id === "string" ? f.media_content_id : undefined,
    contentType: typeof f.media_content_type === "string" ? f.media_content_type : undefined, custom: true,
  }));
  const names = new Set(own.map((f) => f.title));
  const thumbs = isObj(fav.customThumbnails) ? fav.customThumbnails : {};
  const exclude = strs(fav.exclude).map((x) => x.toLowerCase());
  const fromSources: Fav[] = sources.filter((s) => !names.has(s)).map((s) => ({ title: s, thumbnail: typeof thumbs[s] === "string" ? (thumbs[s] as string) : undefined, custom: false }));
  let all = [...own, ...fromSources].filter((f) => !exclude.some((x) => f.title.toLowerCase().includes(x) || (f.contentId ?? "").toLowerCase().includes(x)));
  const top = strs(fav.topItems);
  if (top.length > 0) all = [...top.map((t) => all.find((f) => f.title === t)).filter((f): f is Fav => !!f), ...all.filter((f) => !top.includes(f.title))];
  const n = Number(fav.numberToShow);
  return Number.isFinite(n) && n > 0 ? all.slice(0, n) : all;
}

export const localThumb = (v: unknown) => (typeof v === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v) ? v : undefined);

export function elapsed(e: HassEntity, now: number): number {
  const pos = Number(e.attributes.media_position);
  if (!Number.isFinite(pos)) return 0;
  const upd = typeof e.attributes.media_position_updated_at === "string" ? Date.parse(e.attributes.media_position_updated_at) : NaN;
  const extra = e.state === "playing" && Number.isFinite(upd) ? Math.max(0, (now - upd) / 1000) : 0;
  const dur = Number(e.attributes.media_duration);
  return Math.max(0, Math.min(Number.isFinite(dur) && dur > 0 ? dur : Infinity, pos + extra));
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
