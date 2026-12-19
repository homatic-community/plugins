import { HStack, Icon, Modal, Pressable, Spacer, Text, VStack, entityIcon, useAction, useAreas, useConfig, useEntities, useLayout, useLocale } from "@homatic/sdk";
import type { ColorValue, HassEntity, JSONValue } from "@homatic/sdk";
import { useState } from "react";
import type { ReactElement } from "react";
import { active, bool, colour, customOf, isObj, itemsOf, list, rulesetMatch, str, type Item, type Obj } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const ICONS: Record<string, [string, string]> = {
  light: ["mdi:lightbulb", "mdi:lightbulb-off"], switch: ["mdi:toggle-switch", "mdi:toggle-switch-off"], fan: ["mdi:fan", "mdi:fan-off"], climate: ["mdi:thermostat", "mdi:thermostat"],
  media_player: ["mdi:cast", "mdi:cast-off"], vacuum: ["mdi:robot-vacuum", "mdi:robot-vacuum-off"], humidifier: ["mdi:air-humidifier", "mdi:air-humidifier-off"],
  binary_sensor: ["mdi:checkbox-marked-circle", "mdi:radiobox-blank"], sensor: ["mdi:eye", "mdi:eye-off"],
};
const DC_ICONS: Record<string, [string, string]> = {
  motion: ["mdi:motion-sensor", "mdi:motion-sensor-off"], occupancy: ["mdi:home-outline", "mdi:home-export-outline"], presence: ["mdi:home-outline", "mdi:home-export-outline"], door: ["mdi:door-open", "mdi:door-closed"],
  window: ["mdi:window-open", "mdi:window-closed"], garage_door: ["mdi:garage-open", "mdi:garage"], smoke: ["mdi:smoke-detector-outline", "mdi:smoke-detector-off-outline"], moisture: ["mdi:water-alert", "mdi:water-off"],
  vibration: ["mdi:vibrate", "mdi:vibrate-off"], battery: ["mdi:battery-alert", "mdi:battery"], gas: ["mdi:gas-station-outline", "mdi:gas-station-off-outline"], carbon_monoxide: ["mdi:molecule-co", "mdi:molecule-co"],
  cold: ["mdi:snowflake", "mdi:snowflake-off"], heat: ["mdi:weather-sunny", "mdi:weather-sunny-off"], connectivity: ["mdi:connection", "mdi:connection"], safety: ["mdi:shield-alert-outline", "mdi:shield-check-outline"],
  sound: ["mdi:volume-high", "mdi:volume-off"], power: ["mdi:power-plug", "mdi:power-plug-off"], lock: ["mdi:lock-open", "mdi:lock"], opening: ["mdi:door-open", "mdi:door-closed"], tamper: ["mdi:alert-circle-outline", "mdi:alert-circle-check-outline"],
};
const MAX_ROWS = 60;

interface Chip { item: Item; name: string; icon: string; iconColor?: ColorValue; bg?: ColorValue; badge?: ColorValue; badgeText?: ColorValue; entities: HassEntity[]; activeList: HassEntity[]; total: number; cust: Obj }

const nice = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default function StatusCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language } = useLocale();
  const s: Strings = strings(language);
  const run = useAction();
  const { width } = useLayout();
  const all = useEntities();
  const areas = useAreas();
  const [open, setOpen] = useState<string | undefined>();
  const [failed, setFailed] = useState<string | undefined>();

  const items = itemsOf(cfg);
  const hiddenEntities = new Set(list(cfg.hidden_entities));
  const hiddenAreas = new Set(list(cfg.hidden_areas));
  const filter = isObj(cfg.area) || cfg.area !== undefined || cfg.floor !== undefined ? { area: list(cfg.area), floor: list(cfg.floor) } : { area: [], floor: [] };
  const areaOf = new Map<string, string[]>();
  const areaFloor = new Map<string, string | null | undefined>();
  for (const a of areas.data?.areas ?? []) { areaFloor.set(a.area_id, a.floor_id); for (const id of a.entities) areaOf.set(id, [...(areaOf.get(id) ?? []), a.area_id]); }
  const ok = (e: HassEntity): boolean => {
    if (hiddenEntities.has(e.entity_id)) return false;
    const as = areaOf.get(e.entity_id) ?? [];
    if (as.some((a) => hiddenAreas.has(a))) return false;
    if (filter.area.length && !as.some((a) => filter.area.includes(a))) return false;
    if (filter.floor.length && !as.some((a) => filter.floor.includes(String(areaFloor.get(a) ?? "")))) return false;
    return true;
  };
  const named = new Map(all.map((e) => [e.entity_id, e]));
  const lookup = (id: string) => named.get(id);

  const chips: Chip[] = [];
  for (const item of items) {
    const cust = customOf(cfg, item.key);
    const invert = str(cust.invert) === "true" || cust.invert === true;
    let ents: HassEntity[];
    if (item.kind === "extra") { const e = lookup(item.id!); ents = e ? [e] : []; }
    else if (item.kind === "group") ents = all.filter((e) => ok(e) && rulesetMatch(item.ruleset!, e, areaOf.get(e.entity_id) ?? []));
    else ents = all.filter((e) => e.entity_id.startsWith(`${item.domain}.`) && ok(e) && (item.deviceClass ? String(e.attributes.device_class ?? "").toLowerCase() === item.deviceClass : item.domain !== "binary_sensor" || true));
    if (item.kind === "extra" && isObj(cust) && cust.state !== undefined && cust.invert_state !== undefined) {
      const inv = cust.invert_state === "true";
      const m = ents[0]?.state === cust.state;
      if ((!inv && !m) || (inv && m)) ents = [];
    }
    const act = item.kind === "extra" ? ents : ents.filter((e) => active(e, invert));
    const dc = item.deviceClass ? DC_ICONS[item.deviceClass] : undefined;
    const pair = dc ?? ICONS[item.domain] ?? ["mdi:circle", "mdi:circle-outline"];
    const defName = item.kind === "group" ? nice(item.key) : item.deviceClass ? nice(item.deviceClass) : item.kind === "extra" ? String(ents[0]?.attributes.friendly_name ?? item.key) : nice(item.domain);
    const icon = str(cust.icon) ?? (item.kind === "group" ? str(item.ruleset?.group_icon) ?? "mdi:format-list-bulleted" : item.kind === "extra" && ents[0] ? entityIcon(ents[0]) : act.length ? pair[0] : pair[1]);
    chips.push({
      item, name: str(cust.name) ?? defName, icon, iconColor: colour(cust.icon_color) ?? colour(cfg.color), bg: colour(cust.background_color) ?? colour(cfg.background_color),
      badge: colour(cust.badge_color) ?? colour(cfg.badge_color), badgeText: colour(cust.badge_text_color) ?? colour(cfg.badge_text_color), entities: ents, activeList: act, total: ents.length, cust,
    });
  }
  const showTotal = bool(cfg.show_total_entities, false), showTotalNumber = bool(cfg.show_total_number, false);
  const shown = chips.filter((c) => c.activeList.length > 0 || (showTotal && c.total > 0));
  if (!items.length) return <Box title={s.noContent} text={s.noContentHint} />;
  if (!shown.length && bool(cfg.hide_card_if_empty, false)) return <VStack />;

  const square = bool(cfg.square, false);
  const horizontal = cfg.content_layout === "horizontal";
  const hideName = bool(cfg.hide_content_name, false);
  const noBg = bool(cfg.no_background, false);
  const display = str(cfg.display_mode) ?? "standard";
  const tile = (c: Chip) => {
    const count = showTotalNumber || showTotal ? `${c.activeList.length}/${c.total}` : String(c.activeList.length);
    const onColor: ColorValue = c.iconColor ?? "accent";
    const glyph = <Icon name={c.icon} size={22} color={c.iconColor ?? (c.activeList.length ? "accent" : "secondary")} />;
    const badge = <Text size={11} weight="bold" color={c.badgeText ?? "primary"} background={c.badge ?? onColor} backgroundOpacity={c.badge ? 1 : 0.25} cornerRadius={9} padding={3}>{count}</Text>;
    const label = hideName || display === "compact" ? null : <Text size={12} color="secondary" lineLimit={2} alignment="center">{c.name}</Text>;
    const frame = { padding: 8, cornerRadius: square ? 6 : 18, ...(noBg ? {} : { background: c.bg ?? ("secondary" as ColorValue), backgroundOpacity: c.bg ? 0.9 : 0.12 }) } as const;
    const inner = horizontal
      ? <HStack spacing={6} align="center" {...frame} width={hideName ? 72 : 132}>{glyph}{badge}{label}</HStack>
      : <VStack spacing={3} align="center" {...frame} width={hideName ? 64 : 84}><HStack spacing={4} align="center">{glyph}{badge}</HStack>{label}</VStack>;
    return <Pressable key={c.item.key} onPress={() => { const a = c.cust.tap_action ?? cfg.tap_action; if (isObj(a) && a.action && a.action !== "none" && a.action !== "more-info") run(a as never, c.item.id).catch((e: { code?: string }) => setFailed(e.code ?? "EFAILED")); else setOpen(c.item.key); }}
      onLongPress={() => { const a = c.cust.hold_action ?? cfg.hold_action; if (isObj(a) && a.action && a.action !== "none") run(a as never, c.item.id).catch((e: { code?: string }) => setFailed(e.code ?? "EFAILED")); }}
      onDoubleTap={() => { const a = c.cust.double_tap_action ?? cfg.double_tap_action; if (isObj(a) && a.action && a.action !== "none") run(a as never, c.item.id).catch((e: { code?: string }) => setFailed(e.code ?? "EFAILED")); }} accessibilityLabel={c.name}>{inner}</Pressable>;
  };
  const tiles = shown.map(tile);
  const chipW = horizontal ? (hideName ? 72 : 132) : hideName ? 64 : 84;
  const perRow = Math.max(1, Math.floor((width - 24 + 8) / (chipW + 8)));
  const row = <VStack spacing={8} align="leading">{chunk(tiles, perRow).map((r, i) => <HStack key={i} spacing={8}>{r}</HStack>)}</VStack>;

  const popupChip = chips.find((c) => c.item.key === open);
  const sortBy = cfg.popup_sort === "state" ? "state" : "name";
  const popup = popupChip ? (() => {
    const rows = [...(popupChip.item.kind === "extra" ? popupChip.entities : popupChip.activeList)].sort((a, b) => (sortBy === "state" ? a.state.localeCompare(b.state) : String(a.attributes.friendly_name ?? a.entity_id).localeCompare(String(b.attributes.friendly_name ?? b.entity_id)))).slice(0, MAX_ROWS);
    const cols = Math.max(1, Math.min(4, Math.floor(Number(cfg.columns ?? 4)) || 4));
    const render = (e: HassEntity) => (
      <Pressable key={e.entity_id} onPress={() => run({ action: "more-info" }, e.entity_id).catch((e: { code?: string }) => setFailed(e.code ?? "EFAILED"))} accessibilityLabel={String(e.attributes.friendly_name ?? e.entity_id)}>
        <HStack spacing={8} align="center" padding={6} cornerRadius={10} background="secondary" backgroundOpacity={0.1}>
          <Icon name={entityIcon(e)} size={20} color={active(e) ? "accent" : "secondary"} />
          <VStack align="leading" spacing={0}><Text size={13} lineLimit={1}>{String(e.attributes.friendly_name ?? e.entity_id)}</Text>{bool(cfg.list_mode, false) ? <Text size={11} color="secondary">{e.state}</Text> : null}</VStack>
          {bool(cfg.list_mode, false) ? <Spacer /> : null}
        </HStack>
      </Pressable>
    );
    let body: ReactElement;
    if (bool(cfg.ungroup_areas, false) || areas.data === undefined) body = <VStack spacing={6} align="leading" fillWidth>{rows.map(render)}</VStack>;
    else {
      const groups = new Map<string, HassEntity[]>();
      for (const e of rows) { const a = (areas.data?.areas ?? []).find((x) => x.entities.includes(e.entity_id))?.name ?? ""; groups.set(a, [...(groups.get(a) ?? []), e]); }
      body = <VStack spacing={8} align="leading" fillWidth>{[...groups.entries()].map(([a, es]) => <VStack key={a} spacing={4} align="leading" fillWidth>{a ? <Text size={12} weight="semibold" color="secondary">{a}</Text> : null}{bool(cfg.list_mode, false) ? es.map(render) : chunk(es.map(render), Math.min(cols, 2)).map((r, i) => <HStack key={i} spacing={6}>{r}</HStack>)}</VStack>)}</VStack>;
    }
    return rows.length ? body : <Text color="secondary">{s.none}</Text>;
  })() : null;

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {shown.length ? row : <Text color="secondary">{s.empty}</Text>}
      {failed ? <Text size={12} color="error">{s.failed(failed)}</Text> : null}
      <Modal presented={!!popupChip} title={popupChip?.name ?? ""} onDismiss={() => setOpen(undefined)}>
        <VStack spacing={8} align="leading" padding={12}>{popup}</VStack>
      </Modal>
    </VStack>
  );
}
const chunk = <T,>(a: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
function Box({ title, text }: { title: string; text: string }) {
  return (<VStack spacing={4} align="leading" padding={12} background="warning" cornerRadius={12}><Text weight="semibold" color="warning">{title}</Text><Text style="subheadline" color="secondary">{text}</Text></VStack>);
}
