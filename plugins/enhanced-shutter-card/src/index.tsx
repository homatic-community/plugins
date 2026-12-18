import { HStack, Icon, Image, Pressable, ScrollView, Slider, Spacer, Text, VStack, ZStack, entityIcon, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { useState } from "react";
import { bool, clamp, htmlColor, imagePath, int, openingText, readCover, resolve, stateKey, tiltAngle, tiltToDevice, toDevice, uiPercent, type Settings } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Cfg = Settings & { title?: string; entities?: unknown[]; entity?: string; stacked?: string };
const GLOBAL_ONLY = ["type", "title", "stacked", "entities"];

export default function EnhancedShutterCard() {
  const config = useConfig<Cfg & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const items: Settings[] = [];
  const add = (e: unknown) => { if (typeof e === "string") items.push({ entity: e }); else if (e && typeof e === "object" && typeof (e as Settings).entity === "string") items.push(e as Settings); };
  if (typeof config.entity === "string") add(config.entity);
  for (const e of Array.isArray(config.entities) ? config.entities : []) add(e);
  if (items.length === 0) return <Text color="error">{s.noEntities}</Text>;
  const global: Settings = Object.fromEntries(Object.entries(config).filter(([k]) => !GLOBAL_ONLY.includes(k) && k !== "entity"));
  const shutters = items.map((it, i) => <Shutter key={i} item={it} global={global} s={s} />);
  const horizontal = config.stacked === "horizontal";
  return (
    <VStack spacing={8} fillWidth align="leading">
      {typeof config.title === "string" && config.title !== "" ? <Text style="headline">{config.title}</Text> : null}
      {horizontal ? <ScrollView axis="horizontal" spacing={12}>{shutters}</ScrollView> : <VStack spacing={14} fillWidth>{shutters}</VStack>}
    </VStack>
  );
}

function Shutter({ item, global, s }: { item: Settings; global: Settings; s: Strings }) {
  const id = String(item.entity);
  const o = resolve(global, Object.fromEntries(Object.entries(item).filter(([k]) => k !== "entity")));
  const e = useEntity(id);
  const battery = useEntity(typeof o.battery_entity === "string" && o.battery_entity !== "auto" ? o.battery_entity : undefined);
  const signal = useEntity(typeof o.signal_entity === "string" && o.signal_entity !== "auto" ? o.signal_entity : undefined);
  const layout = useLayout();
  const call = useService();
  const [drag, setDrag] = useState<Record<string, number>>({});

  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;
  const c = readCover(e, o);
  const passive = bool(o.passive_mode);
  const unavailable = e.state === "unavailable";
  const send = (service: string, data: Record<string, JSONValue> = {}) => { if (!passive) call("cover", service, data, { entity_id: id }).catch(() => {}); };
  const invertOC = bool(o.invert_open_close_cover);
  const up = () => send(invertOC ? "close_cover" : "open_cover");
  const down = () => send(invertOC ? "open_cover" : "close_cover");
  /** UI percent -> device position. */
  const fromUi = (ui: number) => toDevice(bool(o.invert_percentage_ui) ? 100 - ui : ui, o);
  const setUiPosition = (ui: number) => send("set_cover_position", { position: Math.round(fromUi(ui)) });

  const name = typeof o.name === "string" && o.name !== "" ? o.name : String(e.attributes.friendly_name ?? id);
  const pos = c.position;
  const ui = pos === undefined ? 0 : uiPercent(pos, o);
  const covered = pos === undefined ? 0 : (100 - ui) / 100;
  const tiltUi = c.tilt === undefined ? undefined : bool(o.invert_percentage_tilt_ui) ? 100 - c.tilt : c.tilt;

  // --- the window ---
  const dir = String(o.closing_direction);
  const horizontalDir = dir === "left" || dir === "right";
  const buttonsPos = String(o.buttons_position);
  const maxW = Math.max(60, layout.width - (buttonsPos === "left" || buttonsPos === "right" ? 90 : 16));
  const W = clamp(Math.round((int(o.base_width_px, 150) * clamp(int(o.resize_width_pct, 100), 20, 500)) / 100), 40, maxW);
  const H = clamp(Math.round((int(o.base_height_px, 150) * clamp(int(o.resize_height_pct, 100), 20, 500)) / 100), 40, 320);
  const topOff = clamp(int(o.top_offset_pct, 0), 0, 90), botOff = clamp(int(o.bottom_offset_pct, 0), 0, 90);
  const travel = horizontalDir ? W : Math.round((H * (100 - topOff - botOff)) / 100);
  const size = Math.round(travel * covered);
  const startOff = horizontalDir ? 0 : Math.round((H * topOff) / 100);
  const view = htmlColor(o.view_image), viewPath = imagePath(o.view_image, o.image_map);
  const slat = htmlColor(o.shutter_slat_image) ?? (imagePath(o.shutter_slat_image, o.image_map) ? undefined : { hex: "#8a8f98", opacity: 1 });
  const slatPath = imagePath(o.shutter_slat_image, o.image_map);
  const winPath = imagePath(o.window_image ?? o.windows_image, o.image_map);
  const box = horizontalDir ? { width: size, height: H } : { width: W, height: size };
  const shutterOffset = dir === "left" ? { offsetX: W - size } : dir === "right" ? { offsetX: 0 } : { offsetY: startOff };
  const tap = ({ x, y }: { x: number; y: number }) => {
    const f = dir === "right" ? x : dir === "left" ? 1 - x : clamp((y * H - startOff) / Math.max(1, travel), 0, 1);
    setUiPosition(Math.round(100 - clamp(f, 0, 1) * 100));
  };
  const win = bool(o.show_window, true) ? (
    <Pressable accessibilityLabel={name} disabled={passive} onTapLocation={tap}>
      <ZStack align="topLeading" width={W} height={H}>
        {viewPath ? <Image path={viewPath} width={W} height={H} contentMode="fill" /> : <VStack width={W} height={H} background={view?.hex ?? "#bfe0ff"} backgroundOpacity={view?.opacity ?? 1} />}
        {size > 0 ? (slatPath ? <Image path={slatPath} width={box.width} height={box.height} contentMode="fill" {...shutterOffset} /> : (
          <VStack width={box.width} height={box.height} background={slat?.hex ?? "#8a8f98"} backgroundOpacity={slat?.opacity ?? 1} borderColor="secondary" borderWidth={1} {...shutterOffset} />
        )) : null}
        {winPath ? <Image path={winPath} width={W} height={H} contentMode="fill" /> : <VStack width={W} height={H} background="none" borderColor="secondary" borderWidth={3} cornerRadius={3} />}
      </ZStack>
    </Pressable>
  ) : null;

  // --- texts and icons ---
  const nameRow = bool(o.show_name, true) ? (
    <HStack spacing={4}>
      <Text weight="semibold" lineLimit={1}>{name}</Text>
      {passive ? <Icon name="mdi:lock" size={14} color="secondary" /> : null}
    </HStack>
  ) : null;
  const opening = bool(o.show_opening, true) ? (
    <Text color="secondary" lineLimit={1}>{unavailable ? s.unavailable : openingText(c, o, s)}{c.tilt !== undefined && c.canTilt && tiltUi !== undefined ? ` · ${s.tilt} ${Math.round(tiltUi)}% (${tiltAngle(tiltUi, o)}°)` : ""}</Text>
  ) : null;
  const header = nameRow || opening ? (bool(o.inline_header) ? <HStack spacing={8}>{nameRow}{opening}</HStack> : <VStack spacing={2} align="leading">{nameRow}{opening}</VStack>) : null;
  const namePos = String(o.name_position);
  const openPos = String(o.opening_position ?? namePos);
  const headerTop = namePos !== "bottom" || openPos !== "bottom" ? header : null;
  const headerBottom = namePos === "bottom" && openPos === "bottom" ? header : null;

  const reading = (en: { state: string; entity_id: string; attributes: Record<string, unknown> }, label: string) => {
    if (en.state === "unavailable" && Object.keys(en.attributes).length === 0) return null;
    const n = Number(en.state);
    return (
      <HStack key={label} spacing={3}>
        <Icon name={entityIcon(en as never)} size={16 * (o.scale_icons === false ? 1 : 1)} color="secondary" />
        <Text style="caption" color="secondary" monospacedDigit>{Number.isFinite(n) ? `${Math.round(n)}${en.attributes.unit_of_measurement ?? "%"}` : en.state}</Text>
      </HStack>
    );
  };
  const sensors = [typeof o.battery_entity === "string" && o.battery_entity !== "auto" ? reading(battery as never, s.battery) : null, typeof o.signal_entity === "string" && o.signal_entity !== "auto" ? reading(signal as never, s.signal) : null].filter(Boolean);
  const iconsRow = sensors.length ? <HStack spacing={10}>{sensors}</HStack> : null;
  const iconsTop = String(o.icons_position) !== "bottom" ? iconsRow : null;
  const iconsBottom = String(o.icons_position) === "bottom" ? iconsRow : null;

  // --- buttons ---
  const key = stateKey(c);
  const hidden = (list: unknown) => Array.isArray(list) && list.includes(key);
  const endUp = bool(o.disable_end_buttons) && (invertOC ? key === "closed" : key === "open");
  const endDown = bool(o.disable_end_buttons) && (invertOC ? key === "open" : key === "closed");
  const btn = (label: string, icon: string, onPress: () => void, disabled = false) => (
    <Pressable key={label} accessibilityLabel={label} disabled={disabled || passive} onPress={onPress}>
      <Icon name={icon} size={24} color={disabled || passive ? "off" : "primary"} padding={8} background="accent" backgroundOpacity={0.15} cornerRadius={10} />
    </Pressable>
  );
  const standard = bool(o.show_standard_buttons, true) ? [
    hidden(o.button_up_hide_states) ? null : btn(s.up, "mdi:arrow-up", up, endUp),
    hidden(o.button_stop_hide_states) ? null : btn(s.stop, "mdi:stop", () => send("stop_cover")),
    hidden(o.button_down_hide_states) ? null : btn(s.down, "mdi:arrow-down", down, endDown),
  ] : [];
  const partialPct = clamp(int(o.partial_close_percentage, 0), 0, 100);
  const partial = bool(o.show_partial_open_buttons, true) && partialPct > 0 ? [btn(s.partialOpen(partialPct), "mdi:arrow-collapse-vertical", () => send("set_cover_position", { position: Math.round(toDevice(partialPct, o)) }))] : [];
  const tilt = c.canTilt && bool(o.show_tilt_buttons, true) ? [
    btn(s.tiltOpen, "mdi:blinds-open", () => send("open_cover_tilt")), btn(s.tiltStop, "mdi:stop-circle-outline", () => send("stop_cover_tilt")), btn(s.tiltClose, "mdi:blinds", () => send("close_cover_tilt")),
  ] : [];
  const vertical = buttonsPos === "left" || buttonsPos === "right";
  const groups = [standard, partial, tilt].filter((g) => g.some(Boolean));
  const buttons = groups.length ? (vertical
    ? <VStack spacing={10}>{groups.map((g, i) => <VStack key={i} spacing={6}>{g}</VStack>)}</VStack>
    : <HStack spacing={14}>{groups.map((g, i) => <HStack key={i} spacing={6}>{g}</HStack>)}</HStack>) : null;

  // --- sliders ---
  const sliders: JSX.Element[] = [];
  if (bool(o.show_open_close_slider)) {
    sliders.push(
      <HStack key="pos" spacing={8} fillWidth>
        <Icon name="mdi:window-shutter" size={20} color="secondary" />
        <Slider fillWidth value={drag.pos ?? ui} min={0} max={100} step={1} thickness={28} accessibilityLabel={s.position} disabled={passive || unavailable}
          onChange={({ value }) => setDrag((d) => ({ ...d, pos: value }))} onEnd={({ value }) => { setDrag(({ pos: _p, ...r }) => r); setUiPosition(Math.round(value)); }} />
      </HStack>,
    );
  }
  if (c.canTilt && bool(o.show_tilt_slider, true)) {
    sliders.push(
      <HStack key="tilt" spacing={8} fillWidth>
        <Icon name="mdi:blinds" size={20} color="secondary" />
        <Slider fillWidth value={drag.tilt ?? tiltUi ?? 0} min={0} max={100} step={1} thickness={28} accessibilityLabel={s.tilt} disabled={passive || unavailable}
          onChange={({ value }) => setDrag((d) => ({ ...d, tilt: value }))}
          onEnd={({ value }) => { setDrag(({ tilt: _t, ...r }) => r); send("set_cover_tilt_position", { tilt_position: Math.round(tiltToDevice(bool(o.invert_percentage_tilt_ui) ? 100 - value : value, o)) }); }} />
      </HStack>,
    );
  }

  const main = win && buttons
    ? (buttonsPos === "top" ? <VStack spacing={10} align="center">{buttons}{win}</VStack>
      : buttonsPos === "bottom" ? <VStack spacing={10} align="center">{win}{buttons}</VStack>
      : buttonsPos === "right" ? <HStack spacing={12}>{win}{buttons}</HStack>
      : <HStack spacing={12}>{buttons}{win}</HStack>)
    : win ?? buttons;

  return (
    <VStack spacing={8} align="center" fillWidth>
      {iconsTop}
      {headerTop}
      {main}
      {headerBottom}
      {sliders}
      {iconsBottom}
    </VStack>
  );
}
void Spacer;
