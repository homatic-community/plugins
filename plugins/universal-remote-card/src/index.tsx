import { useEffect, useRef, useState, type ReactNode } from "react";
import { HStack, Icon, Modal, Pressable, Slider, Spacer, Swipe, Text, TextField, VStack, useAction, useConfig, useEntity, useLocale, useService, useTemplate } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import {
  DIRECTIONS, KEYS, PLATFORMS, SHORTHANDS, SOURCES, callFor, defaultKey, defaultSource, elementColour, isObj, layoutOf, num, str, templatePaths, textCalls,
  withHold, type Call, type Direction, type Ids, type Obj, type Platform, type Row,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

interface Ctx {
  s: Strings; platform: Platform; ids: Ids; device?: string; allowed: Set<string>; custom: Obj[];
  exec: (a: unknown, o?: { value?: number | string; entity?: string; hold?: boolean; holdSecs?: number }) => void;
  holdTime?: number; repeatDelay?: number;
}

type Resolved = { textOnly?: boolean; kind: "button" | "slider" | "touchpad" | "circlepad" | "empty"; cfg: Obj; index?: number; defaultLabel?: string };

function resolve(name: string, ctx: Ctx): Resolved {
  const i = ctx.custom.findIndex((x) => x.name === name);
  if (i >= 0) {
    const cfg = ctx.custom[i]!;
    const t = String(cfg.type ?? "button");
    return { kind: (["button", "slider", "touchpad", "circlepad"].includes(t) ? t : "button") as Resolved["kind"], cfg, index: i };
  }
  const key = defaultKey(name, ctx.platform);
  if (KEYS[name]) return key ? { kind: "button", textOnly: !!KEYS[name]!.label, cfg: { name, icon: KEYS[name]!.icon, label: KEYS[name]!.label, tap_action: { action: "key", key }, ...(["up", "down", "left", "right", "volume_up", "volume_down", "delete"].includes(name) ? { hold_action: { action: "repeat" } } : {}) } } : { kind: "empty", cfg: {} };
  if (SOURCES[name]) { const src = defaultSource(name, ctx.platform); return src ? { kind: "button", cfg: { name, icon: SOURCES[name]!.icon, tap_action: { action: "source", source: src } }, defaultLabel: undefined } : { kind: "empty", cfg: {} }; }
  if (name === "slider") return { kind: "slider", cfg: { name, entity_id: ctx.ids.player, value_attribute: "volume_level", range: [0, 1], step: 0.01, icon: "mdi:volume-high", tap_action: { action: "perform-action", perform_action: "media_player.volume_set", data: { volume_level: "{{ value }}" }, target: { entity_id: ctx.ids.player ?? "" } } } };
  if (name === "touchpad" || name === "dragpad" || name === "mousepad") return { kind: "touchpad", cfg: { name, tap_action: { action: "key", key: defaultKey("center", ctx.platform) ?? "" }, ...Object.fromEntries(DIRECTIONS.map((d) => [d, { tap_action: { action: "key", key: defaultKey(d, ctx.platform) ?? "" } }])) } };
  if (name === "circlepad" || name === "clickwheel") {
    const media = name === "clickwheel";
    const k = (n: string) => ({ tap_action: { action: "key", key: defaultKey(n, ctx.platform) ?? "" } });
    return { kind: "circlepad", cfg: media ? { name, ...k("center"), up: { ...k("menu"), icon: "mdi:menu" }, down: { ...k("play_pause"), icon: "mdi:play-pause" }, left: { ...k("rewind"), icon: "mdi:rewind" }, right: { ...k("fast_forward"), icon: "mdi:fast-forward" } } : { name, ...k("center"), up: { ...k("up"), icon: "mdi:chevron-up" }, down: { ...k("down"), icon: "mdi:chevron-down" }, left: { ...k("left"), icon: "mdi:chevron-left" }, right: { ...k("right"), icon: "mdi:chevron-right" } } };
  }
  return { kind: "empty", cfg: {} };
}

/** Label, icon and units of an element, with templates rendered by Home Assistant (within the card's budget). */
function useField(ctx: Ctx, index: number | undefined, key: string, raw: unknown, vars: Obj): string | undefined {
  const path = index === undefined ? "" : `custom_actions[${index}].${key}`;
  const tpl = typeof raw === "string" && (raw.includes("{{") || raw.includes("{%"));
  const on = tpl && ctx.allowed.has(path);
  const t = useTemplate(on ? path : null, { variables: vars });
  if (!tpl) return typeof raw === "string" ? raw : undefined;
  return on && !t.error ? t.result : undefined;
}

function Button({ r, ctx, w = 0, h = 48, tint, labels = true }: { r: Resolved; ctx: Ctx; w?: number; h?: number; tint?: string; labels?: boolean }) {
  const cfg = r.cfg;
  const ent = useEntity(str(cfg.entity_id));
  const raw = str(cfg.entity_id) ? (str(cfg.value_attribute) ? ent.attributes[cfg.value_attribute as string] : ent.state) : undefined;
  const value = raw === undefined || raw === null ? undefined : typeof raw === "object" ? JSON.stringify(raw) : (raw as string | number);
  const vars: Obj = { value: (value ?? null) as JSONValue, unit: str(cfg.unit_of_measurement) ?? "" };
  const label = useField(ctx, r.index, "label", cfg.label, vars);
  const icon = useField(ctx, r.index, "icon", cfg.icon, vars);
  const unit = useField(ctx, r.index, "unit_of_measurement", cfg.unit_of_measurement, vars);
  const text = label !== undefined ? label : cfg.label === undefined && icon === undefined && cfg.icon === undefined ? String(cfg.name ?? "") : undefined;
  // Text-only keys (digits) are drawn as large text; other labels go under the icon only where the button is wide enough.
  const textOnly = !!r.textOnly;
  const showIcon = !!icon && !textOnly;
  const showText = text !== undefined && text !== "" && (textOnly || !icon || labels);
  const fg = elementColour(cfg.styles, "color") ?? tint ?? "primary";
  const bg = elementColour(cfg.styles, "background");
  const accessibility = (text !== undefined && text !== "" ? text : String(cfg.name ?? "")) || icon || "button";
  const hasHold = isObj(cfg.hold_action) && cfg.hold_action.action !== "none";
  const hasDouble = isObj(cfg.double_tap_action) && cfg.double_tap_action.action !== "none";
  const momentary = isObj(cfg.momentary_start_action) || isObj(cfg.momentary_end_action) || isObj(cfg.momentary_repeat_action);
  const holdRepeat = isObj(cfg.hold_action) && cfg.hold_action.action === "repeat";
  const ent_ = str(cfg.entity_id);
  const holdMs = num((cfg.hold_action as Obj | undefined)?.hold_time ?? ctx.holdTime, 500);
  const delayMs = Math.max(120, num((cfg.hold_action as Obj | undefined)?.repeat_delay ?? (cfg.momentary_repeat_action as Obj | undefined)?.repeat_delay ?? ctx.repeatDelay, 100));
  // Hold-to-repeat and momentary actions use the finger-down and finger-up events.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ticker = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const started = useRef(0);
  const repeated = useRef(false);
  const stop = () => { clearTimeout(timer.current); clearInterval(ticker.current); timer.current = undefined; ticker.current = undefined; };
  useEffect(() => stop, []);
  const heldSecs = () => Math.round(((Date.now() - started.current) / 1000) * 10) / 10;
  const pressStart = () => {
    stop(); repeated.current = false; started.current = Date.now();
    if (momentary) {
      ctx.exec(cfg.momentary_start_action, { entity: ent_ });
      if (isObj(cfg.momentary_repeat_action)) ticker.current = setInterval(() => ctx.exec(cfg.momentary_repeat_action, { entity: ent_, holdSecs: heldSecs() }), delayMs);
      return;
    }
    if (holdRepeat) timer.current = setTimeout(() => { repeated.current = true; ctx.exec(cfg.tap_action, { entity: ent_, value }); ticker.current = setInterval(() => ctx.exec(cfg.tap_action, { entity: ent_, value }), delayMs); }, holdMs);
  };
  const pressEnd = () => {
    const wasHeld = Date.now() - started.current;
    stop();
    if (momentary) ctx.exec(cfg.momentary_end_action, { entity: ent_, holdSecs: Math.round(wasHeld / 100) / 10 });
  };
  const hold = () => { if (!holdRepeat) ctx.exec(cfg.hold_action, { entity: ent_, hold: true, value }); };
  const press = () => {
    if (momentary) return;
    if (repeated.current) { repeated.current = false; return; }
    ctx.exec(cfg.tap_action, { entity: ent_, value });
  };
  const lines = (showIcon ? 22 : 0) + (showText ? (textOnly ? 24 : showIcon ? 13 : 17) : 0) + (unit && value !== undefined ? 13 : 0);
  const hh = Math.max(h, lines + 12);
  return (
    <Pressable accessibilityLabel={accessibility} onPress={press} onLongPress={hasHold && !holdRepeat ? hold : undefined}
      onPressStart={momentary || holdRepeat ? pressStart : undefined} onPressEnd={momentary || holdRepeat ? pressEnd : undefined}
      onDoubleTap={hasDouble ? () => ctx.exec(cfg.double_tap_action, { entity: str(cfg.entity_id), value }) : undefined}
      fillWidth={w === 0} width={w || undefined} height={hh} cornerRadius={14} background={bg ?? "secondary"} backgroundOpacity={bg ? 1 : 0.15}>
      <VStack spacing={2} align="center" fillWidth={w === 0} width={w || undefined} height={hh}>
        <Spacer minLength={0} />
        {showIcon ? <Icon name={icon!} size={22} color={fg} /> : null}
        {showText ? <Text size={textOnly ? 20 : showIcon ? 10 : 14} weight="semibold" color={fg} lineLimit={1}>{text}</Text> : null}
        {unit && value !== undefined ? <Text size={10} color="secondary" lineLimit={1}>{`${value} ${unit}`}</Text> : null}
        <Spacer minLength={0} />
      </VStack>
    </Pressable>
  );
}

function SliderEl({ r, ctx }: { r: Resolved; ctx: Ctx }) {
  const cfg = r.cfg;
  const ent = useEntity(str(cfg.entity_id));
  const tplValue = useField(ctx, r.index, "value_template", cfg.value_template, {});
  const [min, max] = Array.isArray(cfg.range) && cfg.range.length === 2 ? [num(cfg.range[0], 0), num(cfg.range[1], 1)] : [0, 1];
  const step = num(cfg.step, 0.01);
  const attr = str(cfg.value_attribute);
  const raw = str(cfg.entity_id) ? (attr ? ent.attributes[attr] : ent.state) : tplValue;
  const n = Number(raw);
  const val = Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
  const icon = useField(ctx, r.index, "icon", cfg.icon, {});
  const label = useField(ctx, r.index, "label", cfg.label, { value: val });
  const unit = useField(ctx, r.index, "unit_of_measurement", cfg.unit_of_measurement, {});
  const vertical = cfg.vertical === true;
  return (
    <VStack spacing={4} align="leading" fillWidth={!vertical} height={vertical ? 180 : undefined}>
      {label || icon ? <HStack spacing={6} align="center">{icon ? <Icon name={icon} size={18} color="secondary" /> : null}{label ? <Text size={12} color="secondary">{label}</Text> : null}<Spacer />{unit ? <Text size={12} color="secondary">{`${Math.round(val * 100) / 100} ${unit}`}</Text> : null}</HStack> : null}
      <Slider value={val} min={min} max={max} step={step} orientation={vertical ? "vertical" : "horizontal"} thickness={vertical ? 40 : 28} color="accent" accessibilityLabel={String(cfg.name ?? "slider")}
        onChange={() => {}} onEnd={({ value }) => ctx.exec(cfg.tap_action, { value, entity: str(cfg.entity_id) })} />
    </VStack>
  );
}

function dirCfg(cfg: Obj, d: Direction): Obj { return isObj(cfg[d]) ? (cfg[d] as Obj) : {}; }

function Touchpad({ r, ctx }: { r: Resolved; ctx: Ctx }) {
  const cfg = r.cfg;
  const center = str(cfg.label) ?? "";
  return (
    <Swipe accessibilityLabel={String(cfg.name ?? "touchpad")} onPress={() => ctx.exec(cfg.tap_action, { entity: str(cfg.entity_id) })}
      onSwipe={({ direction }) => ctx.exec(dirCfg(cfg, direction as Direction).tap_action, { entity: str(cfg.entity_id) })}>
      <VStack spacing={4} align="center" fillWidth height={160} cornerRadius={16} background="secondary" backgroundOpacity={0.15}>
        <Spacer />
        <HStack spacing={8} align="center"><Icon name={str(dirCfg(cfg, "left").icon) ?? "mdi:chevron-left"} size={20} color="secondary" /><VStack align="center"><Icon name={str(dirCfg(cfg, "up").icon) ?? "mdi:chevron-up"} size={20} color="secondary" /><Icon name={str(cfg.icon) ?? "mdi:gesture-swipe"} size={28} color="primary" />{center ? <Text size={12} color="secondary">{center}</Text> : null}<Icon name={str(dirCfg(cfg, "down").icon) ?? "mdi:chevron-down"} size={20} color="secondary" /></VStack><Icon name={str(dirCfg(cfg, "right").icon) ?? "mdi:chevron-right"} size={20} color="secondary" /></HStack>
        <Spacer />
      </VStack>
    </Swipe>
  );
}

function Circlepad({ r, ctx }: { r: Resolved; ctx: Ctx }) {
  const cfg = r.cfg;
  const cell = (d: Direction | "center") => {
    const sub = d === "center" ? cfg : dirCfg(cfg, d);
    const icon = str(sub.icon) ?? (d === "center" ? "mdi:checkbox-blank-circle-outline" : undefined);
    const tap = isObj(sub.tap_action) ? sub.tap_action : cfg.tap_action;
    return (
      <Pressable key={d} accessibilityLabel={`${String(cfg.name ?? "circlepad")} ${d}`} onPress={() => ctx.exec(d === "center" ? cfg.tap_action : tap, { entity: str(cfg.entity_id) })}
        onLongPress={isObj(sub.hold_action) ? () => ctx.exec(sub.hold_action, { hold: true }) : undefined} fillWidth height={52} cornerRadius={d === "center" ? 24 : 14} background="secondary" backgroundOpacity={d === "center" ? 0.3 : 0.15}>
        <VStack align="center" fillWidth height={52}><Spacer />{icon ? <Icon name={icon} size={22} color="primary" /> : <Text size={11}>{str(sub.label) ?? ""}</Text>}<Spacer /></VStack>
      </Pressable>
    );
  };
  const gap = <VStack fillWidth height={52} />;
  return (
    <VStack spacing={4} align="center" padding={6} cornerRadius={24} background="secondary" backgroundOpacity={0.08} fillWidth>
      <HStack spacing={4} fillWidth>{gap}{cell("up")}{gap}</HStack>
      <HStack spacing={4} fillWidth>{cell("left")}{cell("center")}{cell("right")}</HStack>
      <HStack spacing={4} fillWidth>{gap}{cell("down")}{gap}</HStack>
    </VStack>
  );
}

function Shorthand({ name, ctx, horizontal }: { name: string; ctx: Ctx; horizontal: boolean }) {
  const btn = (n: string) => <Button key={n} r={resolve(n, ctx)} ctx={ctx} h={48} />;
  // In a row the shorthand stacks its buttons (a column), in a column it lays them side by side.
  const grid = (names: string[][]) => <VStack spacing={4} align="center" fillWidth>{names.map((row, i) => <HStack key={i} spacing={4} fillWidth>{row.map((n, j) => (n === "" ? <VStack key={`s${i}${j}`} fillWidth height={48} /> : btn(n)))}</HStack>)}</VStack>;
  switch (name) {
    case "volume_buttons": return horizontal ? <VStack spacing={4} fillWidth>{["volume_up", "volume_mute", "volume_down"].map(btn)}</VStack> : <HStack spacing={4} fillWidth>{["volume_down", "volume_mute", "volume_up"].map(btn)}</HStack>;
    case "navigation_buttons": return grid([["", "up", ""], ["left", "center", "right"], ["", "down", ""]]);
    case "dpad": return grid([["up"], ["left", "center", "right"], ["down"]]);
    case "numpad": return grid([["n1", "n2", "n3"], ["n4", "n5", "n6"], ["n7", "n8", "n9"]]);
    case "dialpad": return grid([["n9", "n8", "n7"], ["n6", "n5", "n4"], ["n3", "n2", "n1"]]);
    case "xpad": return grid([["a", "b"], ["x", "y"]]);
    case "npad": return grid([["x", "y"], ["a", "b"]]);
    default: return null;
  }
}

/** `parentIsRow`: whether the container this node sits in is a row; arrays flip the orientation. */
function Node({ node, ctx, parentIsRow, k, count = 1 }: { node: Row; ctx: Ctx; parentIsRow: boolean; k: string; count?: number }): ReactNode {
  if (typeof node === "string") {
    if (SHORTHANDS.includes(node) && !ctx.custom.some((x) => x.name === node)) {
      if (["circlepad", "clickwheel", "touchpad", "dragpad", "mousepad", "slider"].includes(node)) return <Element key={k} name={node} ctx={ctx} />;
      return <Shorthand key={k} name={node} ctx={ctx} horizontal={parentIsRow} />;
    }
    return <Element key={k} name={node} ctx={ctx} labels={!parentIsRow || count <= 3} />;
  }
  const isRow = !parentIsRow;
  return isRow
    ? <HStack key={k} spacing={6} align="center" fillWidth>{node.map((c, i) => <Node key={i} node={c} ctx={ctx} parentIsRow count={node.length} k={`${k}.${i}`} />)}</HStack>
    : <VStack key={k} spacing={6} align="center" fillWidth>{node.map((c, i) => <Node key={i} node={c} ctx={ctx} parentIsRow={false} k={`${k}.${i}`} />)}</VStack>;
}

function Element({ name, ctx, labels = true }: { name: string; ctx: Ctx; labels?: boolean }) {
  const r = resolve(name, ctx);
  if (r.kind === "empty") return <Spacer minLength={0} />;
  if (r.kind === "slider") return <SliderEl r={r} ctx={ctx} />;
  if (r.kind === "touchpad") return <Touchpad r={r} ctx={ctx} />;
  if (r.kind === "circlepad") return <Circlepad r={r} ctx={ctx} />;
  const tint = name === "red" ? "#ff3b30" : name === "green" ? "#34c759" : name === "yellow" ? "#ffcc00" : name === "blue" ? "#007aff" : name === "power" ? "#ff3b30" : undefined;
  const text = SOURCES[name] && r.cfg.label === undefined ? SOURCES[name]!.label : undefined;
  return <Button r={text ? { ...r, cfg: { ...r.cfg, label: text } } : r} ctx={ctx} tint={tint} labels={labels} />;
}

export default function UniversalRemote() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const run = useAction();
  const call0 = useService();
  const [dialog, setDialog] = useState<"keyboard" | "textbox" | "search" | undefined>(undefined);
  const [text, setText] = useState("");
  const [failed, setFailed] = useState<string | undefined>(undefined);

  const platform: Platform = (PLATFORMS as readonly string[]).includes(String(c.platform)) ? (c.platform as Platform) : "Android TV";
  const ids: Ids = { remote: str(c.remote_id), player: str(c.media_player_id), keyboard: str(c.keyboard_id) };
  const custom = (Array.isArray(c.custom_actions) ? c.custom_actions : []).filter(isObj);

  const send = (cl: Call, fallback: string[]) => {
    const targets = cl.ids.length > 0 ? cl.ids : fallback;
    if (targets.length === 0) { setFailed(s.noEntity); return; }
    setFailed(undefined);
    call0(cl.domain, cl.service, cl.data, { entity_id: targets.length === 1 ? targets[0]! : targets }).catch(() => setFailed(s.failed));
  };
  const ctx: Ctx = {
    s, platform, ids, device: str(c.device), allowed: templatePaths(c), custom, holdTime: num(c.hold_time, 500), repeatDelay: num(c.repeat_delay, 100),
    exec: (a, o = {}) => {
      if (!isObj(a)) return;
      const act = String(a.action ?? "none");
      if (act === "none") return;
      if (act === "repeat") return;
      if (["keyboard", "textbox", "search"].includes(act)) { setDialog(act as "keyboard"); setText(""); return; }
      if (["more-info", "toggle", "navigate"].includes(act)) {
        void run(a as never, o.entity ?? ids.player ?? ids.remote).catch(() => setFailed(s.failed));
        return;
      }
      if (["url", "assist", "fire-dom-event", "eval"].includes(act)) { setFailed(s.unsupported); return; }
      const cl = callFor(o.holdSecs !== undefined ? withHold(a, o.holdSecs) : a, platform, ids, str(c.device), o.value);
      if (cl) send(cl, [ids.remote ?? ids.player ?? ""].filter((x) => x !== ""));
    },
  };
  if (!ids.remote && !ids.player && custom.length === 0) return <Text color="error">{s.noEntity}</Text>;
  if (c.platform !== undefined && !(PLATFORMS as readonly string[]).includes(String(c.platform))) return <Text color="error">{s.badPlatform(String(c.platform))}</Text>;
  const rows = layoutOf(c.rows);

  const submit = () => {
    const calls = textCalls(text, platform, ids);
    if (calls.length === 0) { setFailed(s.noKeyboard); setDialog(undefined); return; }
    for (const cl of calls) send(cl, []);
    setText(""); setDialog(undefined);
  };
  const title = typeof c.title === "string" && c.title !== "" ? c.title : undefined;
  return (
    <VStack spacing={8} align="center" fillWidth>
      {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
      {rows.map((row, i) => <Node key={i} node={row} ctx={ctx} parentIsRow={false} k={`r${i}`} />)}
      {failed ? <Text size={12} color="error">{failed}</Text> : null}
      <Modal presented={dialog !== undefined} title={dialog ? s[dialog] : ""} onDismiss={() => setDialog(undefined)}>
        <VStack spacing={10} fillWidth>
          <TextField value={text} placeholder={s.typeHere} maxLength={200} accessibilityLabel={s.typeHere} onChange={({ value }) => setText(value)} onSubmit={() => submit()} />
          <Pressable accessibilityLabel={s.send} onPress={submit} height={44} cornerRadius={12} background="accent" backgroundOpacity={0.3}><HStack align="center" height={44}><Spacer /><Text weight="semibold">{s.send}</Text><Spacer /></HStack></Pressable>
        </VStack>
      </Modal>
    </VStack>
  );
}
