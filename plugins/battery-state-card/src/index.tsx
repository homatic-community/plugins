import { useState } from "react";
import { HStack, Icon, Pressable, Spacer, Text, VStack, entityIcon, useAction, useAreas, useConfig, useEntities, useLocale, useNow } from "@homatic/sdk";
import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import {
  DEFAULT_COLORS, batteryIcon, bulkRename, chargingActive, colorOf, compare, evalFilter, getPath, isObj, kdeep, kstring, levelColor, num, sortSpecs, sortValue, str,
  type Convert, type Data, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const DEFAULTS: Obj = {
  secondary_info: "{last_changed}",
  filter: { include: [{ name: "attributes.device_class", value: "battery" }], exclude: [{ name: "entity_id", value: "binary_sensor.*" }] },
  sort: { by: "state" },
  collapse: 8,
  bulk_rename: [{ from: " Battery" }, { from: " level" }],
  colors: DEFAULT_COLORS,
};
const COMMON = ["colors", "tap_action", "state_map", "charging_state", "secondary_info", "round", "unit", "value_override", "non_battery_entity", "default_state_formatting", "debug", "respect_visibility_setting", "unpack", "style", "name", "icon", "multiplier", "attribute"];
const MAX_ROWS = 100;

interface Built { id: string; data: Data; opts: Obj; level: number; text: string; color: string | undefined; icon: string; secondary: string; name: string }

export default function BatteryStateCard() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const run = useAction();
  const all = useEntities();
  const areas = useAreas();
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState(false);

  const isRow = String(config.type ?? "").includes("entity");
  const base: Obj = config.default_config_base === false ? {} : DEFAULTS;
  const cfg: Obj = { ...base, ...config };
  const byId = new Map<string, HassEntity>(all.map((e) => [e.entity_id, e]));
  const areaOf = (id: string) => {
    const a = areas.data?.areas.find((x) => x.entities.includes(id));
    const f = a ? areas.data?.floors.find((x) => x.floor_id === a.floor_id) : undefined;
    return { area: a ? { name: a.name, area_id: a.area_id, icon: a.icon } : undefined, floor: f ? { name: f.name } : undefined };
  };

  /** All the data about one entity under the options that apply to it. */
  const build = (id: string, own: Obj): Built => {
    const opts: Obj = {};
    for (const k of COMMON) { const v = own[k] !== undefined ? own[k] : cfg[k]; if (v !== undefined) opts[k] = v; }
    const e = byId.get(id);
    const attrs = e?.attributes ?? {};
    const { area, floor } = areaOf(id);
    const lookup = (oid: string) => { const o = byId.get(oid); return o ? { entity_id: oid, state: o.state, attributes: o.attributes } as unknown as Data : undefined; };

    // The level: override, attribute, battery attributes, state; then multiplier, state_map and rounding.
    const attrName = str(opts.attribute);
    const pre = { entity_id: id, state: e?.state ?? "unavailable", last_changed: e?.last_changed ?? "", last_updated: e?.last_updated ?? "", attributes: attrs, area, floor } as unknown as Data;
    const others = (oid: string) => (byId.has(oid) ? { state: byId.get(oid)!.state, attributes: byId.get(oid)!.attributes, last_changed: byId.get(oid)!.last_changed } : undefined);
    let raw: unknown;
    if (str(opts.value_override)) raw = kstring(String(opts.value_override), pre, now, s, others);
    else if (attrName) raw = getPath(pre, attrName.startsWith("attributes.") ? attrName : `attributes.${attrName}`);
    else if (opts.non_battery_entity !== true && attrs.battery_level !== undefined) raw = attrs.battery_level;
    else if (opts.non_battery_entity !== true && attrs.battery !== undefined) raw = attrs.battery;
    else raw = pre.state;
    let display: string | undefined;
    const map = Array.isArray(opts.state_map) ? (opts.state_map as unknown[]).filter(isObj) as unknown as Convert[] : [];
    const hit = map.find((m) => m.from === raw || String(m.from) === String(raw));
    if (hit) { display = str(hit.display); raw = hit.to !== undefined ? hit.to : raw; }
    let n = num(raw);
    const unavailable = !e || e.state === "unavailable" || (e.state === "unknown" && String(raw) === "unknown");
    if (Number.isFinite(n) && !str(opts.value_override)) {
      n *= Number.isFinite(num(opts.multiplier)) ? num(opts.multiplier) : 1;
      if (Number.isFinite(num(opts.round))) n = Number(n.toFixed(num(opts.round)));
    }
    const numeric = Number.isFinite(n) && !unavailable;
    const unit = opts.unit !== undefined ? String(opts.unit) : numeric ? "%" : "";
    const charging = chargingActive(opts.charging_state, pre, lookup);
    const cs = isObj(opts.charging_state) ? opts.charging_state : {};
    const data = pre as Data;
    data.entity = { entity_id: id, state: pre.state, last_changed: pre.last_changed, last_updated: pre.last_updated, attributes: attrs } as Obj;
    const friendly = String(attrs.friendly_name ?? id);
    const nm = opts.name;
    let name = friendly;
    if (Array.isArray(nm)) {
      name = nm.map((p) => (isObj(p) ? (p.type === "text" ? String(p.text ?? "") : p.type === "entity" ? friendly : p.type === "area" ? area?.name ?? "" : p.type === "floor" ? floor?.name ?? "" : "") : "")).filter(Boolean).join(" ") || id;
    } else if (str(nm)) {
      name = kstring(String(nm), { ...data, computed: { name: friendly } }, now, s, others);
    }
    name = bulkRename(name, cfg.bulk_rename);
    data.name = name;
    data.charging = { text: charging && str(cs.secondary_info_text) ? kstring(String(cs.secondary_info_text), data, now, s, others) : "", is_active: charging };
    data.computed = { state: numeric ? n : unavailable ? s.unavailable : String(raw ?? ""), name, unit };
    const text = unavailable ? s.unavailable : display ?? (numeric ? `${Number(n.toFixed(2))}${unit.trim() !== "" ? ` ${unit.trim()}` : ""}` : String(raw ?? ""));
    const colorSrc = numeric ? levelColor(n, opts.colors) : undefined;
    const iconOpt = opts.icon;
    const iconRaw = typeof iconOpt === "string" && iconOpt.startsWith("attributes.") ? getPath(data, iconOpt) : iconOpt;
    const icon = charging && str(cs.icon) ? String(cs.icon)
      : iconOpt === null || (opts.non_battery_entity === true && iconOpt === undefined) ? (e ? entityIcon(e) : "mdi:battery-unknown")
      : str(iconRaw) ?? batteryIcon(numeric ? n : NaN, charging);
    const secondary = str(opts.secondary_info) ? kstring(String(opts.secondary_info), data, now, s, others) : "";
    return { id, data, opts, level: numeric ? n : NaN, text, color: unavailable ? "off" : colorSrc, icon, secondary, name };
  };

  // Entities: the listed ones, unpacked groups, then whatever the include filters pick up; the exclude filters remove.
  const listed: { id: string; own: Obj }[] = [];
  const entries: JSONValue[] = isRow ? [config] : Array.isArray(config.entities) ? config.entities : [];
  for (const it of entries) {
    const own: Obj = typeof it === "string" ? { entity: it } : isObj(it) ? it : {};
    const id = str(own.entity);
    if (!id) continue;
    const merged = { ...own };
    const e = byId.get(id);
    const unpack = (own.unpack !== undefined ? own.unpack : cfg.unpack) === true;
    if (unpack && e && Array.isArray(e.attributes.entity_id)) {
      for (const sub of e.attributes.entity_id) if (typeof sub === "string") listed.push({ id: sub, own: { ...merged, entity: sub } });
    } else listed.push({ id, own: merged });
  }
  const filters = isObj(cfg.filter) ? cfg.filter : {};
  const lookupData = (id: string) => { const o = byId.get(id); return o ? { entity_id: id, state: o.state, attributes: o.attributes } as unknown as Data : undefined; };
  const included = new Set(listed.map((l) => l.id));
  if (!isRow && Array.isArray(filters.include) && filters.include.length > 0) {
    for (const e of all) {
      if (included.has(e.entity_id)) continue;
      const b = build(e.entity_id, {});
      if ((filters.include as unknown[]).some((f) => evalFilter(f, b.data, now, lookupData))) { listed.push({ id: e.entity_id, own: {} }); included.add(e.entity_id); }
    }
  }
  let built = listed.slice(0, MAX_ROWS).map((l) => build(l.id, l.own));
  if (!isRow && Array.isArray(filters.exclude) && filters.exclude.length > 0) built = built.filter((b) => !(filters.exclude as unknown[]).some((f) => evalFilter(f, b.data, now, lookupData)));

  // Sort.
  const specs = sortSpecs(cfg.sort);
  if (specs.length) built.sort((a, b) => { for (const sp of specs) { const c = compare(sortValue(a.data, sp.by), sortValue(b.data, sp.by)); if (c) return sp.desc ? -c : c; } return 0; });

  const go = (b: Built) => () => {
    const a = isObj(b.opts.tap_action) ? (b.opts.tap_action as ActionConfig) : { action: "more-info" };
    if (a.action === "none" || a.action === "url") return;
    const k = (t: string) => kstring(t, b.data, now, s);
    setFailed(false);
    run({ ...kdeep(a, k), entity: str(a.entity) ?? b.id } as ActionConfig, b.id).catch(() => setFailed(true));
  };

  const rowNode = (b: Built) => {
    const tap = isObj(b.opts.tap_action) ? b.opts.tap_action.action : "more-info";
    const color = b.color ?? "secondary";
    const body = (
      <HStack spacing={12} align="center" fillWidth>
        <Icon name={b.icon} size={24} color={color} />
        <VStack spacing={2} align="leading">
          <Text lineLimit={1}>{b.name}</Text>
          {b.secondary ? <Text style="caption" color="secondary" lineLimit={1}>{b.secondary}</Text> : null}
        </VStack>
        <Spacer />
        <Text weight="medium" color={color} lineLimit={1} monospacedDigit>{b.text}</Text>
      </HStack>
    );
    return tap === "none"
      ? <VStack key={b.id} fillWidth>{body}</VStack>
      : <Pressable key={b.id} accessibilityLabel={`${b.name} ${b.text}`} fillWidth onPress={go(b)}>{body}</Pressable>;
  };

  // Groups.
  const groupCfg = Array.isArray(cfg.group) ? cfg.group.filter(isObj) : undefined;
  const collapseN = typeof cfg.group === "number" ? cfg.group : num(cfg.collapse);
  type G = { key: string; cfg: Obj; items: Built[] };
  let groups: G[] = [];
  let rest: Built[] = built;
  if (groupCfg) {
    rest = [];
    const taken = new Set<string>();
    groupCfg.forEach((g, gi) => {
      const match = (b: Built) => {
        if (taken.has(b.id)) return false;
        if (Array.isArray(g.entities)) return g.entities.includes(b.id);
        if (Array.isArray(g.filter)) return g.filter.some((f) => evalFilter(f, b.data, now, lookupData));
        const min = num(g.min), max = num(g.max);
        if (Number.isFinite(min) && !(b.level >= min)) return false;
        if (Number.isFinite(max) && !(b.level <= max)) return false;
        return true;
      };
      const items = built.filter(match);
      items.forEach((b) => taken.add(b.id));
      if (str(g.by)) {
        const sub = new Map<string, Built[]>();
        const ungrouped: Built[] = [];
        for (const b of items) { const v = getPath(b.data, String(g.by)); if (v === undefined || v === null || v === "") ungrouped.push(b); else sub.set(String(v), [...(sub.get(String(v)) ?? []), b]); }
        for (const [k, list] of sub) groups.push({ key: `${gi}:${k}`, cfg: { ...g, __by: k }, items: list });
        rest.push(...ungrouped);
      } else if (items.length) groups.push({ key: String(gi), cfg: g, items });
    });
    rest = [...rest, ...built.filter((b) => !taken.has(b.id))];
  }
  const groupText = (t: string, g: G) => {
    const levels = g.items.map((b) => b.level).filter(Number.isFinite);
    const agg = (fn: string, path?: string): string | undefined => {
      const vals = path ? g.items.map((b) => getPath(b.data, path)).filter((v) => v !== undefined && v !== null && v !== "") : g.items.map((b) => b.level);
      const nums = vals.map(num).filter(Number.isFinite);
      const r = (x: number) => String(Math.round(x * 100) / 100);
      switch (fn) {
        case "count": return String(path ? vals.filter(Boolean).length : g.items.length);
        case "sum": return nums.length ? r(nums.reduce((a, b) => a + b, 0)) : "0";
        case "avg": return nums.length ? r(nums.reduce((a, b) => a + b, 0) / nums.length) : "0";
        case "min": return nums.length ? r(Math.min(...nums)) : "";
        case "max": return nums.length ? r(Math.max(...nums)) : "";
        case "range": return nums.length ? (Math.min(...nums) === Math.max(...nums) ? r(Math.min(...nums)) : `${r(Math.min(...nums))}-${r(Math.max(...nums))}`) : "";
        default: return undefined;
      }
    };
    void levels;
    return kstring(t, { by: g.cfg.__by, area: g.items[0]?.data.area }, now, s, undefined, (p) => {
      const m = /^([a-z]+)(?:\((.+)\))?$/.exec(p);
      return m ? agg(m[1]!, m[2]) : undefined;
    });
  };
  const groupNode = (g: G) => {
    const first = g.items[0]!, last = g.items[g.items.length - 1]!;
    const ic = str(g.cfg.icon);
    const icon = ic === "first" ? first.icon : ic === "last" ? last.icon : ic ? kstring(ic, { by: g.cfg.__by, area: first.data.area, ...first.data }, now, s) : first.icon;
    const ico = str(g.cfg.icon_color);
    const color = ico === "first" ? first.color : ico === "last" ? last.color : colorOf(ico) ?? first.color;
    const name = str(g.cfg.name) ? groupText(String(g.cfg.name), g) : s.batteries(g.items.length);
    const sec = str(g.cfg.secondary_info) ? groupText(String(g.cfg.secondary_info), g) : "";
    const isOpen = open[g.key] === true;
    return (
      <VStack key={g.key} spacing={8} align="leading" fillWidth>
        <Pressable accessibilityLabel={name} fillWidth onPress={() => setOpen({ ...open, [g.key]: !isOpen })}>
          <HStack spacing={12} align="center" fillWidth>
            <Icon name={icon} size={24} color={color ?? "secondary"} />
            <VStack spacing={2} align="leading">
              <Text weight="medium" lineLimit={1}>{name}</Text>
              {sec ? <Text style="caption" color="secondary" lineLimit={2}>{sec}</Text> : null}
            </VStack>
            <Spacer />
            <Icon name={isOpen ? "mdi:chevron-up" : "mdi:chevron-down"} size={20} color="secondary" />
          </HStack>
        </Pressable>
        {isOpen ? <VStack spacing={10} align="leading" fillWidth padding={4}>{g.items.map(rowNode)}</VStack> : null}
      </VStack>
    );
  };

  const limit = Number.isFinite(collapseN) && collapseN > 0 ? Math.round(collapseN) : Infinity;
  const shownRest = expanded ? rest : rest.slice(0, limit);
  const title = !isRow ? str(config.title) : undefined;
  if (built.length === 0) {
    const msg = str(cfg.empty_message);
    return msg ? <Text color="secondary">{msg}</Text> : <Text style="caption" color="secondary">{""}</Text>;
  }
  const dbg = cfg.debug !== undefined && cfg.debug !== false
    ? built.filter((b) => cfg.debug === true || b.id === cfg.debug).slice(0, 1).map((b) => <Text key={b.id} style="caption" color="secondary">{JSON.stringify({ entity_id: b.id, state: b.data.state, computed: b.data.computed, attributes: b.data.attributes }).slice(0, 600)}</Text>) : null;
  return (
    <VStack spacing={12} align="leading" fillWidth>
      {title ? <Text style="headline">{title}</Text> : null}
      {groups.map(groupNode)}
      {shownRest.map(rowNode)}
      {rest.length > limit ? (
        <Pressable accessibilityLabel={expanded ? s.collapse : s.expand} onPress={() => setExpanded(!expanded)}>
          <HStack spacing={4} align="center"><Icon name={expanded ? "mdi:chevron-up" : "mdi:chevron-down"} size={18} color="secondary" /><Text style="caption" color="secondary">{expanded ? s.collapse : s.more(rest.length - limit)}</Text></HStack>
        </Pressable>
      ) : null}
      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
      {dbg}
    </VStack>
  );
}
