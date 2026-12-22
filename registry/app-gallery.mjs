// node registry/app-gallery.mjs [--out ../ios-app/fixtures/plugin-gallery] [id...]
// Every plugin's storybook stories as offline fixtures for the native app (Debug MockBackend), so the real install
// path (signed registry → installer → PluginCardView) can be shot story by story in the simulator:
//   registry/        a signed test-channel registry with every plugin (public TEST key, trusted by Debug builds only)
//   <id>.json        one plugin: its stories' entities / templates / history, one dashboard with one view:
//                    a heading + the card per story (narrow `layout.width` stories in a grid)
//   all.json         every plugin in one fixture (one dashboard per plugin) for browsing with HA_FIXTURE
// Generated, not committed. Function-valued story data (templates / history generators, integrations, service
// responses) can't be serialized: the native mock's own behaviour stands in. `play` steps are not replayed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build as esbuild } from "esbuild";
import { build, validate, pack } from "@homatic/cli";
import { canonical, keyFromSeed, kidFor, sign, artifactPayload, sha256, entryFromManifest, CATALOG_BASE } from "./lib.mjs";

const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const out = path.resolve(opt("--out", path.join(root, "../ios-app/fixtures/plugin-gallery")));
const ids = args.length ? args : fs.readdirSync(path.join(root, "plugins"))
  .filter((d) => fs.existsSync(path.join(root, "plugins", d, "manifest.json")) && fs.existsSync(path.join(root, "plugins", d, "stories.tsx"))).sort();

// The @homatic/testing mock's clock: story timestamps are relative to it. Run the app with HA_NOW at the same instant.
const MOCK_NOW = Date.UTC(2026, 5, 15, 12, 0, 0);
const NOW = new Date(MOCK_NOW).toISOString().replace(/\.\d+Z$/, "Z");
const keys = JSON.parse(fs.readFileSync(path.join(root, "test-vectors/keys.json"), "utf8"));
const key = keyFromSeed(keys.seed);
const kid = kidFor("test", key.publicRaw);
if (kid !== keys.kid) throw new Error(`test key kid ${kid} ≠ ${keys.kid}`);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "registry"), { recursive: true });

// --- 1. signed registry (channel test) -------------------------------------------------------------------------
const index = { format: 1, channel: "test", sequence: 1, issued: NOW, expires: "2099-01-01T00:00:00Z", plugins: {}, revoked: [] };
const manifests = {};
let failed = false;
for (const id of ids) {
  const dir = path.join(root, "plugins", id);
  await build(dir);
  const v = validate(dir, { prod: false });
  if (v.errors.length) { v.errors.forEach((e) => console.error(`${id}: error: ${e}`)); failed = true; continue; }
  const p = pack(dir);
  const bytes = fs.readFileSync(p.file);
  const m = v.manifest;
  const entry = entryFromManifest(m, { channel: "test", sha256: sha256(bytes), size: bytes.length, kid,
    sig: sign(key, artifactPayload({ id: m.id, version: m.version, sha256: sha256(bytes), size: bytes.length, kid })),
    published: NOW.slice(0, 10), catalogBase: CATALOG_BASE });
  const dest = path.join(out, "registry", entry.path);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, bytes);
  fs.writeFileSync(dest + ".sig", canonical({ kid, sig: entry.sig }));
  index.plugins[m.id] = { versions: [entry] };
  manifests[m.id] = m;
}
const indexBytes = canonical(index);
fs.writeFileSync(path.join(out, "registry/index.json"), indexBytes);
fs.writeFileSync(path.join(out, "registry/index.json.sig"), canonical({ kid, sig: sign(key, indexBytes) }));
console.log(`registry: ${Object.keys(index.plugins).length} plugins`);

// --- 2. stories → fixtures -------------------------------------------------------------------------------------
const cache = path.join(root, "node_modules/.cache/homatic-app-gallery");
fs.mkdirSync(cache, { recursive: true });
async function loadStories(id) {
  const outfile = path.join(cache, `${id}.mjs`);
  await esbuild({ entryPoints: [path.join(root, "plugins", id, "stories.tsx")], outfile, bundle: true, format: "esm",
    platform: "node", target: "node24", jsx: "automatic", external: ["react", "react/*", "react-reconciler", "react-reconciler/*", "scheduler"], logLevel: "silent" });
  const mod = await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
  return mod.default ?? [];
}

// The web mock's Jinja subset: templates in a story's config are rendered against its entities up front (the native
// mock only knows listed results and states()/state_attr()/is_state()).
const tplOut = path.join(cache, "template.mjs");
await esbuild({ stdin: { contents: 'export { renderMockTemplate } from "@homatic/testing";', resolveDir: root }, outfile: tplOut, bundle: true,
  format: "esm", platform: "node", target: "node24", external: ["react", "react/*", "react-reconciler", "react-reconciler/*", "scheduler"], logLevel: "silent" });
const { renderMockTemplate } = await import(pathToFileURL(tplOut).href);
const templateStrings = (v, out = []) => {
  if (typeof v === "string") { if (/\{\{|\{%/.test(v)) out.push(v); }
  else if (Array.isArray(v)) v.forEach((x) => templateStrings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => templateStrings(x, out));
  return out;
};

const plain = (v) => v !== undefined && typeof v !== "function";
const same = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Every whole-id occurrence of the renamed ids in strings (config values, template sources), keys included. */
function renameDeep(v, map) {
  if (!map.size) return v;
  const re = new RegExp(`(?<![\\w.])(${[...map.keys()].map(esc).join("|")})(?![\\w])`, "g");
  const fix = (s) => s.replace(re, (m) => map.get(m));
  const walk = (x) => {
    if (typeof x === "string") return fix(x);
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, y]) => [fix(k), walk(y)]));
    return x;
  };
  return walk(v);
}
/** @homatic/testing's toEntity → the compressed {s, a, lc, lu} of a fixture (epoch seconds). */
function compress(e) {
  const x = typeof e === "string" ? { state: e } : e;
  const o = { s: String(x.state ?? "unknown"), a: x.attributes ?? {} };
  const secs = (t) => { const ms = t ? Date.parse(t) : NaN; return Number.isNaN(ms) ? undefined : Math.round(ms / 1000); };
  if (secs(x.last_changed) !== undefined) o.lc = secs(x.last_changed);
  if (secs(x.last_updated) !== undefined) o.lu = secs(x.last_updated);
  return o;
}

/** A story's clock (`now`: epoch ms or Date; "live" and unset → the mock's). */
const nowOf = (s) => (typeof s.now === "number" ? s.now : s.now instanceof Date ? s.now.getTime() : MOCK_NOW);
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
/** Every ISO timestamp in `v` moved by `ms` (a story on another clock than its fixture). */
function shiftTimes(v, ms) {
  if (!ms) return v;
  if (typeof v === "string") return ISO.test(v) ? new Date(Date.parse(v) + ms).toISOString() : v;
  if (Array.isArray(v)) return v.map((x) => shiftTimes(x, ms));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shiftTimes(x, ms)]));
  return v;
}

const plugins = {};
const skipped = [];
for (const id of Object.keys(index.plugins)) {
  const stories = await loadStories(id);
  const states = {}, templates = {}, history = {}, areas = {}, floors = {}, entityArea = {};
  const cards = [];
  let renames = 0;
  // The fixture runs on the stories' most common clock; the others' timestamps move onto it.
  const counts = new Map();
  for (const s of stories) counts.set(nowOf(s), (counts.get(nowOf(s)) ?? 0) + 1);
  const now = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? MOCK_NOW;
  let shifted = 0;
  stories.forEach((s, i) => {
    const delta = now - nowOf(s);
    if (delta) shifted++;
    const tag = `__s${String(i + 1).padStart(2, "0")}`;
    const map = new Map();
    const ents = Object.fromEntries(Object.entries(s.entities ?? {}).map(([eid, e]) => [eid, compress(shiftTimes(e, delta))]));
    for (const [eid, e] of Object.entries(ents)) if (states[eid] && !same(states[eid], e)) map.set(eid, eid + tag);
    // A renamed entity without a name keeps showing its original id (the app falls back to the id, like the web).
    for (const [eid, e] of Object.entries(ents)) {
      if (map.has(eid) && e.a.friendly_name === undefined) e.a = { ...e.a, friendly_name: eid };
      states[map.get(eid) ?? eid] = e;
    }
    renames += map.size;
    if (s.templates && typeof s.templates === "object") {
      for (const [src, r] of Object.entries(s.templates)) {
        const k = renameDeep(src, map);
        if (templates[k] !== undefined && templates[k] !== r) skipped.push(`${id} / ${s.name}: template clash ${k.slice(0, 60)}`);
        else templates[k] = r;
      }
    } else if (plain(s.templates)) skipped.push(`${id} / ${s.name}: templates`);
    if (s.history && typeof s.history === "object" && !Array.isArray(s.history)) {
      for (const [eid, pts] of Object.entries(s.history)) {
        if (!Array.isArray(pts)) continue;
        history[map.get(eid) ?? eid] = pts.map((p) => ({ s: String(p.s), lu: Math.round((p.t + delta) / 1000) }));
      }
    }
    // Areas → area registry rows + the entities' `ai` (first story to place an entity wins).
    for (const a of Array.isArray(s.areas) ? s.areas : []) {
      areas[a.area_id] ??= { area_id: a.area_id, name: a.name, ...(a.icon ? { icon: a.icon } : {}), ...(a.floor_id ? { floor_id: a.floor_id } : {}) };
      for (const eid of a.entities ?? []) entityArea[map.get(eid) ?? eid] ??= a.area_id;
    }
    for (const fl of Array.isArray(s.floors) ? s.floors : []) {
      floors[fl.floor_id] ??= { floor_id: fl.floor_id, name: fl.name, ...(fl.level != null ? { level: fl.level } : {}), ...(fl.icon ? { icon: fl.icon } : {}) };
    }
    // childCards: the app renders child cards itself.
    for (const k of ["integrations", "serviceResponses", "statistics", "logbook", "forecasts", "calendars"]) {
      if (s[k] && typeof s[k] === "object" && Object.keys(s[k]).length) skipped.push(`${id} / ${s.name}: ${k}`);
    }
    const full = Object.fromEntries(Object.entries(ents).map(([eid, e]) => {
      const id2 = map.get(eid) ?? eid, iso = (t) => (t === undefined ? "" : new Date(t * 1000).toISOString());
      return [id2, { entity_id: id2, state: e.s, attributes: e.a, last_changed: iso(e.lc), last_updated: iso(e.lu ?? e.lc) }];
    }));
    for (const t of templateStrings(renameDeep(s.config ?? {}, map))) {
      if (templates[t] !== undefined) continue;
      try { const r = renderMockTemplate(t, {}, full); if (r !== t) templates[t] = r; } catch { /* the native mock tries itself */ }
    }
    // A row or feature type (not also a card type) sits where the app shows it: in an entities card / a tile.
    let config = renameDeep(s.config ?? {}, map);
    const m = manifests[id], t = config.type;
    if (!m.cardTypes?.includes(t) && m.rowTypes?.includes(t)) config = { type: "entities", entities: [config] };
    else if (!m.cardTypes?.includes(t) && m.featureTypes?.includes(t)) {
      const entity = config.entity ?? Object.keys(ents).map((e) => map.get(e) ?? e)[0];
      config = { type: "tile", entity, features: [config] };
    }
    const width = s.layout?.width;
    const columns = width && width < 300 ? Math.max(2, Math.round(358 / width)) : 0;
    cards.push({ type: "heading", heading: `${i + 1}. ${s.name}`, heading_style: "subtitle" });
    cards.push(columns ? { type: "grid", columns, square: false, cards: [config] } : config);
  });
  plugins[id] = { name: manifests[id].name ?? id, states, templates, history, areas, floors, entityArea, cards, count: stories.length, renames, now, shifted };
}

// Card / row / feature type → the plugin that brings it (a story may nest another plugin's card).
const owner = {};
for (const [id, m] of Object.entries(manifests)) for (const t of [...(m.cardTypes ?? []), ...(m.rowTypes ?? []), ...(m.featureTypes ?? [])]) owner[t] = id;
const needs = (cards) => [...new Set([...JSON.stringify(cards).matchAll(/"(custom:[\w-]+)"/g)].map((m) => owner[m[1]]).filter(Boolean))].sort();

/** A fixture: captured_at = the mock's clock, so lc/lu stay where the stories put them relative to HA_NOW. */
function fixture(list, preinstall, now = MOCK_NOW) {
  const entityArea = {};
  const f = { captured_at: now / 1000, now: new Date(now).toISOString(), dashboard_list: [], dashboards: {}, states: {}, templates: {}, history: {}, registry: [], areas: [], floors: [],
    plugin_registry: `${path.basename(out)}/registry`, plugins_preinstall: preinstall ?? needs(list.map(([, p]) => p.cards)) };
  for (const [id, p] of list) {
    f.dashboard_list.push({ url_path: id, title: p.name, icon: "mdi:puzzle", show_in_sidebar: true, mode: "storage" });
    f.dashboards[id] = { views: [{ title: id, path: id, cards: p.cards }] };
    Object.assign(f.states, p.states); Object.assign(f.templates, p.templates); Object.assign(f.history, p.history);
    Object.assign(entityArea, p.entityArea);
    for (const a of Object.values(p.areas)) if (!f.areas.some((x) => x.area_id === a.area_id)) f.areas.push(a);
    for (const fl of Object.values(p.floors)) if (!f.floors.some((x) => x.floor_id === fl.floor_id)) f.floors.push(fl);
  }
  f.registry = Object.keys(f.states).sort().map((ei) => (entityArea[ei] ? { ei, ai: entityArea[ei] } : { ei }));
  return f;
}
const write = (name, f) => fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(f) + "\n");

for (const [id, p] of Object.entries(plugins)) write(id, fixture([[id, p]], undefined, p.now));

// all.json: cross-plugin clashes get a plugin suffix (same entity id, other state).
const merged = {};
const all = Object.entries(plugins).map(([id, p]) => {
  const map = new Map();
  for (const [eid, e] of Object.entries(p.states)) if (merged[eid] && !same(merged[eid], e)) map.set(eid, `${eid}__${id.replace(/-/g, "_")}`);
  const q = { ...p, states: {}, cards: renameDeep(p.cards, map), templates: renameDeep(p.templates, map), history: renameDeep(p.history, map),
    entityArea: Object.fromEntries(Object.entries(p.entityArea).map(([eid, a]) => [map.get(eid) ?? eid, a])) };
  for (const [eid, e] of Object.entries(p.states)) {
    const x = map.has(eid) && e.a.friendly_name === undefined ? { ...e, a: { ...e.a, friendly_name: eid } } : e;
    q.states[map.get(eid) ?? eid] = x; merged[map.get(eid) ?? eid] = x;
  }
  return [id, q];
});
write("all", fixture(all, "all"));

const total = Object.values(plugins).reduce((n, p) => n + p.count, 0);
console.log(`fixtures: ${Object.keys(plugins).length} plugins, ${total} stories → ${out}`);
for (const [id, p] of Object.entries(plugins)) if (p.renames) console.log(`  ${id}: ${p.renames} entity id(s) renamed per story`);
for (const [id, p] of Object.entries(plugins)) if (p.shifted) console.log(`  ${id}: ${p.shifted} stories on another clock, timestamps moved`);
// "<id> / <story>: <what>" → "<id>: <what> ×n" (the native mock stands in for these).
const byPlugin = {};
for (const s of skipped) { const m = /^(.+?) \/ .*: (.+)$/.exec(s); const k = `${m[1]}: ${m[2]}`; byPlugin[k] = (byPlugin[k] ?? 0) + 1; }
if (skipped.length) console.log(`not serializable, native mock stands in (stories):\n  ${Object.entries(byPlugin).map(([k, n]) => `${k} ×${n}`).join("\n  ")}`);
process.exit(failed ? 1 : 0);
