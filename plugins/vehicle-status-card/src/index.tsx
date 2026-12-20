import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { ChildCard, HStack, Icon, Image, Modal, Path, Pressable, Progress, ScrollView, Spacer, Swipe, Text, VStack, ZStack, entityIcon, stateActive, useAction, useConfig, useEntity, useLayout, useLocale, useNow, useTemplate } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import {
  SECTIONS, arr, blocks, colour, isObj, legacyRows, localPath, missing, percent, slideAt, stateContent, str, templatePaths, thresholdColour, truthy, valueOf, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

interface Ctx { s: Strings; allowed: Set<string>; act: (cfg: unknown, id: string | undefined, fallback?: boolean) => void; width: number }
const C = createContext<Ctx>(undefined as never);
const useCtx = () => useContext(C);
const isTpl = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));

/** A template option: rendered by Home Assistant while it is within the card's template budget, else `undefined`. */
function useTpl(path: string, raw: unknown, vars: Obj = {}): string | undefined {
  const { allowed } = useCtx();
  const on = isTpl(raw) && allowed.has(path);
  const t = useTemplate(on ? path : null, { variables: vars });
  return on && !t.error ? t.result : undefined;
}
const stateText = (s: Strings, e: HassEntity, text: string) => (text === e.state ? (s.states[e.state] ?? text) : text);
const hasAction = (a: unknown) => isObj(a) && a.action !== "none";

/** Tap, hold and double tap of an item; tap defaults to more-info. */
function Tap({ cfg, entity, label, children, noDefault }: { cfg: Obj; entity?: string; label: string; children: ReactNode; noDefault?: boolean }) {
  const { act } = useCtx();
  const hold = hasAction(cfg.hold_action); const dbl = hasAction(cfg.double_tap_action);
  const tapCfg = isObj(cfg.tap_action) ? cfg.tap_action : noDefault ? undefined : { action: "more-info" };
  return (
    <Pressable accessibilityLabel={label} onPress={() => act(tapCfg, entity)} onLongPress={hold ? () => act(cfg.hold_action, entity) : undefined} onDoubleTap={dbl ? () => act(cfg.double_tap_action, entity) : undefined}>
      {children}
    </Pressable>
  );
}

function Indicator({ it, path, glob, onPick }: { it: Obj; path: string; glob: Obj; onPick?: () => void }) {
  const { s } = useCtx();
  const id = str(it.entity);
  const e = useEntity(id);
  const visible = useTpl(`${path}.visibility`, it.visibility, {});
  const colorT = useTpl(`${path}.color_template`, it.color_template);
  const iconT = useTpl(`${path}.icon_template`, it.icon_template);
  const stateT = useTpl(`${path}.state_template`, it.state_template);
  if (isTpl(it.visibility) && visible !== undefined && !truthy(visible)) return null;
  const known = id && !missing(e) ? e : undefined;
  const g = it.ignore_global === true ? {} : glob;
  const size = Number(it.icon_size ?? g.global_icon_size ?? 20);
  const rowRev = it.row_reverse ?? g.global_row_reverse; const colRev = it.column_reverse ?? g.global_column_reverse;
  const icon = str(iconT) ?? str(it.icon) ?? (known ? entityIcon(known) : "mdi:help-circle-outline");
  const tint = colour(colorT) ?? colour(it.color) ?? (it.state_color === true && known ? (stateActive(known) ? "on" : "off") : "secondary");
  const name = str(it.name) ?? (known ? String(known.attributes.friendly_name ?? id) : id ?? "");
  const st = stateT !== undefined ? stateT : known ? stateText(s, known, stateContent(known, it.state_content, str(it.attribute))) : s.states.unavailable!;
  const showIcon = it.show_icon !== false; const showName = it.show_name === true; const showState = it.show_state !== false;
  const pic = it.show_entity_picture === true && known && typeof known.attributes.entity_picture === "string";
  const body = (
    <HStack spacing={6} align="center" height={40} padding={4}>
      {(rowRev ? [1, 0] : [0, 1]).map((k) => (k === 0 ? (showIcon || pic ? (pic ? <Image key="p" entity={id} width={size + 4} height={size + 4} cornerRadius={(size + 4) / 2} accessibilityLabel={name} /> : <Icon key="i" name={icon} size={Math.min(64, size)} color={tint} />) : null) : (
        <VStack key="t" spacing={0} align="leading">
          {(colRev ? [1, 0] : [0, 1]).map((j) => (j === 0 ? (showName ? <Text key="n" size={11} color="secondary" lineLimit={1}>{name}</Text> : null) : (showState ? <Text key="s" size={13} weight="semibold" lineLimit={1}>{st}</Text> : null)))}
        </VStack>)))}
    </HStack>
  );
  return onPick ? <Pressable accessibilityLabel={name} onPress={onPick}>{body}</Pressable> : <Tap cfg={it} entity={id} label={name}>{body}</Tap>;
}

function Group({ it, path, glob }: { it: Obj; path: string; glob: Obj }) {
  const [open, setOpen] = useState(false);
  const { s } = useCtx();
  const visible = useTpl(`${path}.visibility`, it.visibility);
  const colorT = useTpl(`${path}.color_template`, it.color_template);
  if (isTpl(it.visibility) && visible !== undefined && !truthy(visible)) return null;
  const items = arr(it.items);
  const name = str(it.name) ?? "";
  return (
    <>
      <Pressable accessibilityLabel={name || "group"} onPress={() => setOpen(true)}>
        <HStack spacing={6} align="center" height={40} padding={4}>
          <Icon name={str(it.icon) ?? "mdi:format-list-bulleted"} size={Number(it.icon_size ?? glob.global_icon_size ?? 20)} color={colour(colorT) ?? colour(it.color) ?? "secondary"} />
          {name ? <Text size={13} weight="semibold" lineLimit={1}>{name}</Text> : null}
        </HStack>
      </Pressable>
      <Modal presented={open} title={name} onDismiss={() => setOpen(false)}>
        <VStack spacing={8} align="leading" fillWidth>
          {items.length === 0 ? <Text color="secondary">{s.noItems}</Text> : items.map((sub, i) => <Indicator key={i} it={{ show_name: true, ...sub }} path={`${path}.items[${i}]`} glob={glob} onPick={undefined} />)}
        </VStack>
      </Modal>
    </>
  );
}

function IndicatorRow({ row, ri }: { row: Obj; ri: number }) {
  const { width } = useCtx();
  const vis = useTpl(`indicator_rows[${ri}].row_visibility`, row.row_visibility);
  if (isTpl(row.row_visibility) && vis !== undefined && !truthy(vis)) return null;
  const items = arr(row.row_items);
  const glob: Obj = { global_icon_size: row.global_icon_size ?? null, global_column_reverse: row.global_column_reverse ?? null, global_row_reverse: row.global_row_reverse ?? null } as Obj;
  const cells = items.map((it, i) => (it.type === "group"
    ? <Group key={i} it={it} path={`indicator_rows[${ri}].row_items[${i}]`} glob={glob} />
    : <Indicator key={i} it={it} path={`indicator_rows[${ri}].row_items[${i}]`} glob={glob} />));
  const align = String(row.alignment ?? "default");
  if (row.no_wrap === true) return <ScrollView axis="horizontal" spacing={12}>{cells}</ScrollView>;
  const perLine = Math.max(1, Math.floor(width / 120));
  const lines: ReactNode[][] = [];
  for (let i = 0; i < cells.length; i += perLine) lines.push(cells.slice(i, i + perLine));
  return (
    <VStack spacing={2} align="leading" fillWidth>
      {lines.map((l, i) => (
        <HStack key={i} spacing={12} align="center" fillWidth>
          {align === "center" || align === "end" || align === "justify" ? <Spacer /> : null}
          {align === "justify" ? l.flatMap((x, k) => (k < l.length - 1 ? [x, <Spacer key={`s${k}`} />] : [x])) : l}
          {align === "center" || align === "start" || align === "default" ? <Spacer /> : null}
        </HStack>
      ))}
    </VStack>
  );
}

function RangeBar({ r, ri, vertical }: { r: Obj; ri: number; vertical: boolean }) {
  const { s, width } = useCtx();
  const e = isObj(r.energy_level) ? r.energy_level : {};
  const rg = isObj(r.range_level) ? r.range_level : undefined;
  const ee = useEntity(str(e.entity)); const re = useEntity(rg ? str(rg.entity) : undefined);
  const chE = useEntity(str(r.charging_entity)); const tgt = useEntity(str(r.charge_target_entity));
  const p = `range_info[${ri}]`;
  const colorT = useTpl(`${p}.color_template`, r.color_template);
  const chargeT = useTpl(`${p}.charging_template`, r.charging_template);
  const chIconT = useTpl(`${p}.charging_icon_template`, r.charging_icon_template);
  const chColorT = useTpl(`${p}.charging_icon_color_template`, r.charging_icon_color_template);
  const visT = useTpl(`${p}.visibility_template`, r.visibility_template);
  const tgtVisT = useTpl(`${p}.charge_target_visibility`, r.charge_target_visibility);
  if (isTpl(r.visibility_template) && visT !== undefined && !truthy(visT)) return null;
  const level = (item: Obj, ent: HassEntity) => (str(item.entity) && !missing(ent) ? valueOf(ent, str(item.attribute)) : "");
  const energy = Number(level(e, ee));
  const max = Number(e.max_value ?? 100) || 100;
  const frac = percent(energy, max);
  const thresholds = r.color_thresholds;
  const barColor = colour(colorT) ?? thresholdColour(energy, thresholds) ?? colour(r.progress_color) ?? "accent";
  const charging = isTpl(r.charging_template) ? truthy(chargeT) : str(r.charging_entity) ? stateActive(chE) || chE.state === "charging" || chE.state === "on" : false;
  const height = Math.min(32, Math.max(4, Number(r.bar_height ?? 12)));
  const barW = Number(r.bar_width ?? 0) > 0 ? Number(r.bar_width) : undefined;
  const w = barW ?? (vertical ? Math.floor((width - 12) / 2) : width);
  const targetOn = str(r.charge_target_entity) && !missing(tgt) && (!isTpl(r.charge_target_visibility) || truthy(tgtVisT));
  const targetFrac = targetOn ? percent(Number(tgt.state), 100) : 0;
  const pos = (item: Obj) => String(item.value_position ?? "outside");
  const unit = (ent: HassEntity) => (typeof ent.attributes.unit_of_measurement === "string" ? ` ${ent.attributes.unit_of_measurement}` : "");
  const energyIcon = str(e.icon) ?? (str(e.entity) && !missing(ee) ? entityIcon(ee) : "mdi:battery");
  const energyText = Number.isFinite(energy) ? `${Math.round(energy * 10) / 10}${unit(ee) || "%"}` : s.states.unavailable!;
  const rangeText = rg && str(rg.entity) && !missing(re) ? `${valueOf(re, str(rg.attribute))}${unit(re)}` : "";
  return (
    <VStack spacing={4} align="leading" width={w}>
      <HStack spacing={6} align="center" fillWidth>
        {e.hide_icon === true ? null : <Tap cfg={e} entity={str(e.entity)} label="energy"><Icon name={energyIcon} size={20} color={e.icon_state_color === true && stateActive(ee) ? "on" : "secondary"} /></Tap>}
        {pos(e) === "outside" ? <Text size={13} weight="semibold">{energyText}</Text> : null}
        {charging ? <Icon name={str(chIconT) ?? "mdi:lightning-bolt"} size={16} color={colour(chColorT) ?? "warning"} /> : null}
        <Spacer />
        {rangeText && pos(rg!) !== "off" ? <Text size={13} color="secondary">{rangeText}</Text> : null}
      </HStack>
      <ZStack align="leading" width={w} height={height + 4}>
        <Progress value={frac} width={w} color={barColor} trackColor={colour(r.bar_background)} thickness={height}
          segments={r.color_blocks === true ? blocks(thresholds, max) : undefined} />
        {targetOn ? <VStack width={2} height={height + 4} background={colour(r.charge_target_color) ?? "primary"} backgroundOpacity={1} offsetX={Math.round(w * targetFrac)} /> : null}
        {pos(e) === "inside" ? <Text size={10} weight="semibold" color="#ffffff" offsetX={e.value_alignment === "end" ? w - 54 : 6}>{energyText}</Text> : null}
      </ZStack>
    </VStack>
  );
}

function Images({ c, layout }: { c: Obj; layout: Obj }) {
  const { width, s } = useCtx();
  const now = useNow(1000);
  const start = useRef(now);
  const [manual, setManual] = useState<number | undefined>(undefined);
  const sw = isObj(layout.images_swipe) ? layout.images_swipe : {};
  const raw = [...arr(c.images), ...(Array.isArray(c.image_entities) ? c.image_entities : []).map((x) => (typeof x === "string" ? { image_entity: x } : isObj(x) ? { image_entity: x.entity } : {}))] as Obj[];
  const slides = raw.map((i) => ({ path: localPath(i.image ?? i.url), entity: str(i.image_entity), cfg: i })).filter((x) => x.path || x.entity);
  const ent = useEntity(slides[manual ?? 0]?.entity);
  if (slides.length === 0) return raw.length > 0 ? <Text size={11} color="secondary">{s.imagesNote}</Text> : null;
  const delay = Number(sw.delay ?? 5000);
  const idx = manual ?? (sw.autoplay === true ? slideAt(slides.length, now - start.current, delay, sw.loop !== false) : 0);
  const cur = slides[idx % slides.length]!;
  const h = Math.min(400, Number(sw.height ?? sw.max_height ?? 150));
  const w = Math.min(width, Number(sw.width ?? sw.max_width ?? width));
  const go = (d: number) => setManual((idx + d + slides.length) % slides.length);
  void ent;
  return (
    <VStack spacing={4} align="center" fillWidth>
      <Swipe onSwipe={({ direction }) => { if (direction === "left") go(1); else if (direction === "right") go(-1); }}>
        <Image path={cur.path} entity={cur.path ? undefined : cur.entity} contentMode="fit" width={w} height={h} accessibilityLabel={`${idx + 1}`} />
      </Swipe>
      {slides.length > 1 && sw.hide_pagination !== true ? (
        <HStack spacing={6} align="center">{slides.map((_, i) => <VStack key={i} width={6} height={6} cornerRadius={3} background={i === idx % slides.length ? "primary" : "secondary"} backgroundOpacity={i === idx % slides.length ? 1 : 0.4} />)}</HStack>
      ) : null}
    </VStack>
  );
}

function TireValue({ t, label, big }: { t: Obj; label: string; big: number }) {
  const e = useEntity(str(t.entity));
  const known = str(t.entity) && !missing(e);
  const unit = known && typeof e.attributes.unit_of_measurement === "string" ? ` ${e.attributes.unit_of_measurement}` : "";
  return (
    <VStack spacing={0} align="center" width={84}>
      <Text size={big} weight="bold" color={colour(t.color) ?? "primary"} lineLimit={1}>{known ? `${valueOf(e, str(t.attribute))}${unit}` : "–"}</Text>
      <Text size={10} color="secondary" lineLimit={1}>{str(t.name) ?? label}</Text>
    </VStack>
  );
}

function TireCard({ cfg }: { cfg: Obj }) {
  const { s } = useCtx();
  const [flip, setFlip] = useState(false);
  const horizontal = (cfg.horizontal === true) !== flip;
  const bgPath = localPath(cfg.background);
  const big = Math.min(28, Math.max(10, Number(cfg.value_size ?? 18)));
  const imgSize = Math.min(300, Math.max(80, Number(cfg.image_size ?? 100) * 1.4 || 140));
  const T = (k: "front_left" | "front_right" | "rear_left" | "rear_right") => <TireValue key={k} t={isObj(cfg[k]) ? (cfg[k] as Obj) : {}} label={s.tires[k]} big={big} />;
  const body = bgPath ? <Image path={bgPath} entity={undefined} contentMode="fit" width={imgSize} height={imgSize} accessibilityLabel="vehicle" />
    : str(cfg.background_entity) ? <Image entity={str(cfg.background_entity)} contentMode="fit" width={imgSize} height={imgSize} accessibilityLabel="vehicle" />
    : <Path viewBox="0 0 60 120" width={horizontal ? 120 : 60} height={horizontal ? 60 : 120} stroke="secondary" strokeWidth={3} fill="none" d={horizontal ? "M10 10 H110 V50 H10 Z" : "M10 10 H50 V110 H10 Z"} />;
  return (
    <VStack spacing={8} align="center" fillWidth>
      {str(cfg.title) ? <Text weight="semibold">{cfg.title as string}</Text> : null}
      <HStack spacing={10} align="center">
        <VStack spacing={horizontal ? 8 : 40}>{horizontal ? [T("front_left"), T("rear_left")] : [T("front_left"), T("rear_left")]}</VStack>
        {body}
        <VStack spacing={horizontal ? 8 : 40}>{[T("front_right"), T("rear_right")]}</VStack>
      </HStack>
      {cfg.hide_rotation_button === true ? null : <Pressable accessibilityLabel={s.rotate} onPress={() => setFlip(!flip)} width={44} height={44}><Icon name="mdi:rotate-right" size={22} color="secondary" width={44} height={44} /></Pressable>}
    </VStack>
  );
}

function DefaultCard({ sec }: { sec: Obj }) {
  const [collapsed, setCollapsed] = useState(sec.collapsed_items === true);
  const items = arr(sec.items);
  return (
    <VStack spacing={6} align="leading" fillWidth>
      {str(sec.title) ? <Pressable accessibilityLabel={sec.title as string} onPress={() => setCollapsed(!collapsed)}><HStack spacing={6} align="center" height={40}><Text weight="bold" lineLimit={1}>{sec.title as string}</Text><Spacer /><Icon name={collapsed ? "mdi:chevron-down" : "mdi:chevron-up"} size={20} color="secondary" /></HStack></Pressable> : null}
      {collapsed ? null : items.map((it, i) => <CardItem key={i} it={it} sec={sec} />)}
    </VStack>
  );
}

function CardItem({ it, sec }: { it: Obj; sec: Obj }) {
  const { s } = useCtx();
  const e = useEntity(str(it.entity));
  const known = !missing(e);
  const tint = (it.state_color ?? sec.state_color) === false ? "secondary" : known && stateActive(e) ? "on" : "secondary";
  const name = str(it.name) ?? (known ? String(e.attributes.friendly_name ?? it.entity) : String(it.entity ?? ""));
  const text = known ? stateText(s, e, stateContent(e, undefined, str(it.attribute))) : s.states.unavailable!;
  return (
    <Tap cfg={it} entity={str(it.entity)} label={name}>
      <HStack spacing={10} align="center" height={40}>
        <Icon name={str(it.icon) ?? (known ? entityIcon(e) : "mdi:help-circle-outline")} size={22} color={tint} />
        <Text lineLimit={1}>{name}</Text><Spacer /><Text color="secondary" lineLimit={1}>{text}</Text>
      </HStack>
    </Tap>
  );
}

function ButtonCard({ b, bi, w }: { b: Obj; bi: number; w: number }) {
  const { s, act } = useCtx();
  const [open, setOpen] = useState(false);
  const e = useEntity(str(b.entity));
  const p = `button_cards[${bi}]`;
  const primT = useTpl(`${p}.primary_template`, b.primary_template);
  const stateT = useTpl(`${p}.state_template`, b.state_template);
  const iconT = useTpl(`${p}.icon_template`, b.icon_template);
  const colorT = useTpl(`${p}.color_template`, b.color_template);
  const notifyT = useTpl(`${p}.notify`, b.notify);
  const notifyColorT = useTpl(`${p}.notify_color`, b.notify_color);
  const notifyIconT = useTpl(`${p}.notify_icon`, b.notify_icon);
  const notifyTextT = useTpl(`${p}.notify_text`, b.notify_text);
  if (b.hide_button === true) return null;
  const known = str(b.entity) && !missing(e) ? e : undefined;
  const name = str(b.name) ?? (known ? String(known.attributes.friendly_name ?? b.entity) : "");
  const info = String(b.primary_info ?? "name");
  const primary = info === "primary-template" ? (primT ?? name) : info === "state" ? (known ? stateText(s, known, stateContent(known, undefined)) : name) : name;
  const secondary = stateT !== undefined ? stateT : known ? stateText(s, known, stateContent(known, b.state_content)) : "";
  const icon = str(iconT) ?? str(b.icon) ?? (known ? entityIcon(known) : "mdi:car");
  const tint = colour(colorT) ?? colour(b.color) ?? (b.state_color === true && known && stateActive(known) ? "on" : "primary");
  const vertical = b.layout === "vertical";
  const notifyOn = b.notify !== undefined && (isTpl(b.notify) ? truthy(notifyT) : truthy(String(b.notify)));
  const type = String(b.button_type ?? "default");
  const card = String(b.card_type ?? "default");
  const sub = isObj(b.sub_card) ? b.sub_card : {};
  const press = () => { if (type === "action") act(b.tap_action, str(b.entity)); else setOpen(true); };
  const hasSub = type !== "action";
  const pic = b.icon_type === "entity-picture" && known && typeof known.attributes.entity_picture === "string";
  const iconNode = (
    <ZStack align="topTrailing" width={44} height={44}>
      {pic ? <Image entity={str(b.entity)} width={40} height={40} cornerRadius={20} accessibilityLabel={name} /> : <Icon name={icon} size={26} color={tint} width={44} height={44} />}
      {notifyOn ? <HStack width={16} height={16} cornerRadius={8} background={colour(notifyColorT) ?? colour(b.notify_color) ?? "error"} backgroundOpacity={1} align="center">
        <Spacer /><Icon name={str(notifyIconT) ?? str(b.notify_icon) ?? "mdi:exclamation"} size={10} color="#ffffff" /><Spacer /></HStack> : null}
    </ZStack>
  );
  const iconPress = hasAction(b.icon_tap_action) || hasAction(b.icon_hold_action) || hasAction(b.icon_double_tap_action);
  const texts = (
    <VStack spacing={1} align={vertical ? "center" : "leading"}>
      {b.show_primary === false ? null : <Text size={13} weight="semibold" lineLimit={1}>{primary}</Text>}
      {b.show_secondary === false || secondary === "" ? null : <Text size={11} color="secondary" lineLimit={b.secondary_multiline === true ? 3 : 1}>{secondary}</Text>}
      {notifyOn && (notifyTextT ?? str(b.notify_text)) ? <Text size={10} color="error" lineLimit={1}>{notifyTextT ?? str(b.notify_text)}</Text> : null}
    </VStack>
  );
  const iconEl = b.show_icon === false ? null : iconPress
    ? <Pressable accessibilityLabel={name} onPress={() => act(b.icon_tap_action, str(b.entity), false)} onLongPress={hasAction(b.icon_hold_action) ? () => act(b.icon_hold_action, str(b.entity)) : undefined} onDoubleTap={hasAction(b.icon_double_tap_action) ? () => act(b.icon_double_tap_action, str(b.entity)) : undefined}>{iconNode}</Pressable>
    : iconNode;
  const inner = vertical ? <VStack spacing={4} align="center" width={w} padding={8}>{iconEl}{texts}</VStack> : <HStack spacing={8} align="center" width={w} padding={8}>{iconEl}{texts}<Spacer /></HStack>;
  return (
    <>
      <Pressable accessibilityLabel={name || primary} width={w} cornerRadius={12} background={b.transparent === true ? "none" : "secondary"} backgroundOpacity={0.15}
        onPress={press} onLongPress={hasAction(b.hold_action) ? () => act(b.hold_action, str(b.entity)) : undefined} onDoubleTap={hasAction(b.double_tap_action) ? () => act(b.double_tap_action, str(b.entity)) : undefined}>
        {inner}
      </Pressable>
      {hasSub ? (
        <Modal presented={open} title={name || primary} onDismiss={() => setOpen(false)}>
          <VStack spacing={10} align="leading" fillWidth>
            {card === "tire" ? <TireCard cfg={isObj(sub.tire_card) ? sub.tire_card : {}} />
              : card === "custom" ? (Array.isArray(sub.custom_card) ? sub.custom_card : []).map((_, i) => <ChildCard key={i} configPath={`button_cards[${bi}].sub_card.custom_card[${i}]`} />)
              : arr(sub.default_card).map((sec, i) => <DefaultCard key={i} sec={sec} />)}
          </VStack>
        </Modal>
      ) : null}
    </>
  );
}

function Buttons({ list, layout }: { list: Obj[]; layout: Obj }) {
  const { width } = useCtx();
  const [page, setPage] = useState(0);
  const grid = isObj(layout.button_grid) ? layout.button_grid : {};
  const cols = Math.min(4, Math.max(1, Number(grid.columns ?? 2)));
  const rows = Math.max(0, Number(grid.rows ?? 0));
  const w = Math.floor((width - (cols - 1) * 8) / cols);
  const visible = list.map((b, i) => ({ b, i })).filter((x) => x.b.hide_button !== true);
  const per = rows > 0 && grid.swipe === true ? rows * cols : visible.length || 1;
  const pages = Math.max(1, Math.ceil(visible.length / per));
  const cur = Math.min(page, pages - 1);
  const shown = visible.slice(cur * per, cur * per + per);
  const lines: typeof shown[] = [];
  for (let i = 0; i < shown.length; i += cols) lines.push(shown.slice(i, i + cols));
  const grid2 = (
    <VStack spacing={8} fillWidth>
      {lines.map((ln, li) => <HStack key={li} spacing={8} align="top">{ln.map((x) => <ButtonCard key={x.i} b={{ ...(grid.button_layout ? { layout: grid.button_layout } : {}), ...(grid.transparent !== undefined ? { transparent: grid.transparent } : {}), ...x.b }} bi={x.i} w={w} />)}</HStack>)}
    </VStack>
  );
  if (pages <= 1 || grid.swipe !== true) return grid2;
  return (
    <VStack spacing={6} align="center" fillWidth>
      <Swipe onSwipe={({ direction }) => { if (direction === "left") setPage(Math.min(pages - 1, cur + 1)); else if (direction === "right") setPage(Math.max(0, cur - 1)); }}>{grid2}</Swipe>
      <HStack spacing={6}>{Array.from({ length: pages }, (_, i) => <VStack key={i} width={6} height={6} cornerRadius={3} background={i === cur ? "primary" : "secondary"} backgroundOpacity={i === cur ? 1 : 0.4} />)}</HStack>
    </VStack>
  );
}

export default function VehicleStatusCard() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const [failed, setFailed] = useState(false);
  const allowed = templatePaths(c);
  const ctx: Ctx = {
    s, allowed, width: Math.max(160, width - 24),
    act: (cfg, id, fallback = true) => {
      const a = isObj(cfg) ? cfg : fallback ? { action: "more-info" } : undefined;
      if (!a || a.action === "none") return;
      setFailed(false);
      run(a as never, id).catch(() => setFailed(true));
    },
  };
  const layout: Obj = isObj(c.layout_config) ? c.layout_config : {};
  const rows = [...arr(c.indicator_rows), ...legacyRows(c.indicators)];
  const range = arr(c.range_info);
  const buttons = arr(c.button_cards);
  const hide = isObj(layout.hide) ? layout.hide : {};
  const order = (Array.isArray(layout.section_order) ? layout.section_order.filter((x): x is string => typeof x === "string") : [...SECTIONS]).filter((x) => (SECTIONS as readonly string[]).includes(x));
  const has = { indicators: rows.length > 0, range_info: range.length > 0, images: arr(c.images).length > 0 || (Array.isArray(c.image_entities) && c.image_entities.length > 0), mini_map: false, buttons: buttons.length > 0 };
  const hidden = (k: string) => hide[k === "buttons" ? "buttons" : k] === true;
  const title = layout.hide_card_name === true || hide.card_name === true ? undefined : str(c.name);
  const rangeLayout = isObj(layout.range_info_config) ? String(layout.range_info_config.layout ?? "column") : "column";
  if (!Object.values(has).some(Boolean)) return <Text color="warning">{s.noConfig}</Text>;
  const bg = isObj(layout.custom_background) ? localPath(layout.custom_background.url) : undefined;

  const sections: Record<string, ReactNode> = {
    indicators: <VStack key="indicators" spacing={2} align="leading" fillWidth>{rows.map((r, i) => <IndicatorRow key={i} row={r} ri={i} />)}</VStack>,
    range_info: rangeLayout === "row"
      ? <HStack key="range" spacing={12} align="top" fillWidth>{range.map((r, i) => <RangeBar key={i} r={r} ri={i} vertical />)}</HStack>
      : <VStack key="range" spacing={10} align="leading" fillWidth>{range.map((r, i) => <RangeBar key={i} r={r} ri={i} vertical={false} />)}</VStack>,
    images: <Images key="images" c={c} layout={layout} />,
    buttons: <Buttons key="buttons" list={buttons} layout={layout} />,
  };
  const body = (
    <VStack spacing={12} align="leading" fillWidth>
      {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
      {order.map((k) => (has[k as keyof typeof has] && !hidden(k) ? sections[k] ?? null : null))}
      {failed ? <Text size={12} color="error">{s.failed}</Text> : null}
    </VStack>
  );
  return (
    <C.Provider value={ctx}>
      {bg ? <ZStack align="topLeading" fillWidth><Image path={bg} contentMode="fill" fillWidth opacity={0.25} accessibilityLabel="" />{body}</ZStack> : body}
    </C.Provider>
  );
}
