import { HStack, Icon, Image, Pressable, Spacer, Text, VStack, ZStack, entityIcon, stateActive, useAction, useAreas, useConfig, useEntities } from "@homatic/sdk";
import type { ColorValue, HassEntity, JSONValue } from "@homatic/sdk";
import { useState } from "react";
import type { ReactElement } from "react";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
const TOGGLE = ["fan", "input_boolean", "light", "switch", "group", "automation", "humidifier"];
const SENSORS = ["sensor", "binary_sensor"];
const MAX = 16;
const NAMED: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", yellow: "#ffeb3b", orange: "#ff9800", purple: "#9c27b0", pink: "#e91e63", teal: "#009688", grey: "#9e9e9e", gray: "#9e9e9e", white: "#ffffff", black: "#000000", dimgray: "#696969" };
export const colour = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?/.exec(t);
  if (rgb) { const a = rgb[4] === undefined ? 1 : Number(rgb[4]); return `#${[1, 2, 3].map((i) => Math.min(255, Number(rgb[i])).toString(16).padStart(2, "0")).join("")}${a < 1 ? Math.round(a * 255).toString(16).padStart(2, "0") : ""}` as ColorValue; }
  const h3 = /^#([0-9a-f]{3})$/.exec(t);
  if (h3) return `#${h3[1][0]}${h3[1][0]}${h3[1][1]}${h3[1][1]}${h3[1][2]}${h3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  return NAMED[t];
};
export const OFF = ["off", "closed", "locked", "idle", "standby", "paused", "not_home", "disarmed", "unavailable", "unknown", "disconnected"];

interface Conf { id: string; cfg: Obj }
const parse = (v: unknown): Conf | undefined => (typeof v === "string" ? { id: v, cfg: {} } : isObj(v) && str(v.entity) ? { id: String(v.entity), cfg: v } : undefined);

export const valueText = (e: HassEntity, cfg: Obj): string | undefined => {
  if (str(cfg.attribute)) return `${str(cfg.prefix) ?? ""}${String(e.attributes[String(cfg.attribute)] ?? "")}${str(cfg.suffix) ?? ""}`;
  const unit = typeof e.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "";
  if (unit || e.attributes.state_class !== undefined) {
    const n = Number(e.state);
    if (!Number.isFinite(n)) return undefined;
    const step = Number(e.attributes.step);
    const text = Number.isInteger(step) && Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
    return `${text}${unit ? ` ${unit}` : ""}`;
  }
  const d = e.entity_id.split(".")[0];
  return d !== "binary_sensor" && e.state !== "unavailable" && e.state !== "idle" ? e.state : undefined;
};

export default function MinimalisticAreaCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const run = useAction();
  const all = useEntities();
  const areas = useAreas();
  const [failed, setFailed] = useState(false);
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const area = str(cfg.area) ? (areas.data?.areas ?? []).find((a) => a.area_id === cfg.area || a.name.toLowerCase() === String(cfg.area).toLowerCase()) : undefined;
  const act = (a: unknown, id?: string) => { if (isObj(a) && str(a.action) && a.action !== "none") run(a as never, str(a.entity) ?? id).catch(() => setFailed(true)); };

  const confs: Conf[] = Array.isArray(cfg.entities) ? cfg.entities.map(parse).filter((c): c is Conf => !!c) : (area?.entities ?? []).map((id) => ({ id, cfg: {} }));
  const hideUnavailable = bool(cfg.hide_unavailable, false);
  const forceDialog = bool(cfg.force_dialog, false);
  const sensors: ReactElement[] = [], toggles: ReactElement[] = [], dialogs: ReactElement[] = [];
  for (const c of confs.slice(0, MAX)) {
    const e = byId.get(c.id);
    const domain = c.id.split(".")[0];
    const unavailable = !e || e.state === "unavailable";
    if (unavailable && hideUnavailable) continue;
    const isSensor = SENSORS.includes(domain) || !!str(c.cfg.attribute);
    const isToggle = !isSensor && !forceDialog && TOGGLE.includes(domain);
    const stateColor = bool(c.cfg.state_color, bool(cfg.state_color, true));
    const on = e ? (stateColor ? stateActive(e) : !OFF.includes(e.state)) : false;
    const icon = str(c.cfg.icon) ?? (e ? entityIcon(e) : "mdi:alert-circle-outline");
    const col: ColorValue = unavailable ? "warning" : on ? "on" : "secondary";
    const shadow = bool(c.cfg.shadow, bool(cfg.shadow, false));
    const tapDefault = isToggle ? { action: "toggle" } : { action: "more-info" };
    const value = e && isSensor && bool(c.cfg.show_state, true) ? valueText(e, c.cfg) : undefined;
    const label = e ? `${String(e.attributes.friendly_name ?? e.entity_id)}: ${e.state}` : c.id;
    const el = (
      <Pressable key={c.id} onPress={() => act(c.cfg.tap_action ?? tapDefault, c.id)} onLongPress={() => act(c.cfg.hold_action ?? { action: "more-info" }, c.id)} onDoubleTap={() => act(c.cfg.double_tap_action, c.id)} accessibilityLabel={label}>
        <VStack spacing={1} align="center" width={value ? 72 : 44}>
          <Icon name={icon} size={22} color={col} padding={6} background={shadow ? "#000000" : "none"} backgroundOpacity={0.25} cornerRadius={16} />
          {value ? <Text size={11} color="#ffffff" weight="semibold" lineLimit={2} alignment="center">{value}</Text> : null}
        </VStack>
      </Pressable>
    );
    (isSensor ? sensors : isToggle ? toggles : dialogs).push(el);
  }

  const image = str(cfg.image);
  const path = image && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(image) ? image : undefined;
  const bg = colour(cfg.background_color);
  const darken = bool(cfg.darken_image, false) || confs.some((c) => bool(c.cfg.darken_image, false));
  const title = str(cfg.title) ?? area?.name;
  const rows = (items: ReactElement[]) => { const r: ReactElement[][] = []; for (let i = 0; i < items.length; i += 4) r.push(items.slice(i, i + 4)); return r.map((x, i) => <HStack key={i} spacing={2} align="top">{x}</HStack>); };
  const content = (
    <VStack spacing={4} align="leading" fillWidth padding={10} height={150}>
      {title ? <Text weight="bold" size={17} color="#ffffff">{title}</Text> : null}
      <HStack spacing={4} align="top" fillWidth>
        <VStack spacing={2} align="leading">{rows([...dialogs, ...toggles])}</VStack>
        <Spacer />
      </HStack>
      <Spacer />
      <VStack spacing={2} align="leading">{rows(sensors)}</VStack>
      {failed ? <Text size={11} color="error">!</Text> : null}
    </VStack>
  );
  const frame = path
    ? <ZStack align="center"><Image path={path} contentMode="fill" fillWidth height={150} cornerRadius={12} />{darken ? <VStack fillWidth height={150} background="#000000" backgroundOpacity={0.35} cornerRadius={12} /> : null}{content}</ZStack>
    : <ZStack align="center"><VStack fillWidth height={150} cornerRadius={12} background={bg ?? "#696969"} backgroundOpacity={bg ? 1 : 0.5} />{content}</ZStack>;
  const tap = cfg.tap_action, hold = cfg.hold_action ?? { action: "more-info" }, dbl = cfg.double_tap_action;
  return (isObj(tap) || isObj(dbl) || cfg.hold_action !== undefined)
    ? <Pressable onPress={() => act(tap)} onLongPress={() => act(hold)} onDoubleTap={() => act(dbl)} accessibilityLabel={title ?? "Area"}>{frame}</Pressable>
    : frame;
}
