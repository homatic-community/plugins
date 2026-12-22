import { useEffect, useState } from "react";
import { HStack, Icon, Picker, Pressable, Spacer, Text, VStack, entityIcon, stateActive, useAction, useConfig, useEntity, useLocale, useNow, useService } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { ACTION_ICON, ATTRIBUTE_SERVICE, MODE_ICON, TOGGLE_DOMAINS, ago, asAction, formatValue, humanize, isObj, itemsOf, sourceOf, str, type Item } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Cfg = Record<string, JSONValue>;
type Run = (domain: string, service: string, data: Record<string, JSONValue>, id: string) => void;

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const sz = (n: number, scale: number, min = 8, max = 96) => Math.max(min, Math.min(max, Math.round(n * scale)));
/** A temperature keeps its full width; the name is what a tight row truncates. */
const fitW = (text: string, size: number) => Math.ceil(text.length * size * 0.62) + 4;
const options = (items: Item[]) => items.slice(0, 50).map((i) => ({ value: i.value.slice(0, 64), label: i.label, ...(i.icon ? { icon: i.icon } : {}) }));

/** The value an entity/attribute source points at; the climate entity when it names no entity. */
function useSourceValue(src: { entity?: string; attribute?: string }, climate: HassEntity, fallbackAttribute: string | undefined): { entity: HassEntity; raw: unknown } {
  const other = useEntity(src.entity);
  const entity = src.entity ? other : climate;
  const attr = src.attribute ?? (src.entity ? undefined : fallbackAttribute);
  return { entity, raw: attr ? entity.attributes[attr] : entity.state };
}

function Indicator({ cfg, climate, run, scale }: { cfg: Cfg; climate: HassEntity; run: ReturnType<typeof useAction>; scale: number }) {
  const { entity, raw } = useSourceValue(sourceOf(cfg.source), climate, undefined);
  if (cfg.hide === true) return null;
  const iconCfg = cfg.icon;
  const icon = str(iconCfg) ?? (raw === undefined ? undefined : entityIcon(entity));
  const value = formatValue(raw, cfg);
  const unit = str(cfg.unit);
  const tap = asAction(cfg.tap_action, { action: "none" });
  const body = (
    <HStack spacing={3} align="center">
      {icon ? <Icon name={icon} size={sz(16, scale)} color="secondary" /> : null}
      {value !== "" ? <Text style="caption" lineLimit={1}>{unit && /^[%°]/.test(unit) ? `${value}${unit}` : value}</Text> : null}
      {unit && !/^[%°]/.test(unit) ? <Text style="caption" color="secondary" lineLimit={1}>{unit}</Text> : null}
    </HStack>
  );
  return tap.action === "none" ? body : <Pressable padding={2} onPress={() => { run({ ...tap, entity: str(tap.entity) ?? entity.entity_id }, entity.entity_id).catch(() => {}); }}>{body}</Pressable>;
}

/** A configured button: a toggle for a switch-like entity, or a dropdown of the source's items. */
function ButtonControl({ id, cfg, climate, send, s, scale }: { id: string; cfg: Cfg; climate: HassEntity; send: Run; s: Strings; scale: number }) {
  const state = isObj(cfg.state) ? cfg.state : {};
  const ent = str(state.entity);
  const { entity, raw } = useSourceValue({ entity: ent, attribute: str(state.attribute) }, climate, undefined);
  if (cfg.hide === true) return null;
  const value = raw === undefined || raw === null ? "" : typeof raw === "boolean" ? (raw ? "on" : "off") : String(raw);
  const unavailable = entity.state === "unavailable" || cfg.disabled === true;
  const icon = str(cfg.icon) ?? "mdi:circle-outline";
  if (cfg.type === "dropdown") {
    const source = isObj(cfg.source) ? cfg.source : {};
    const items = itemsOf(source, Object.keys(source).filter((k) => !k.startsWith("__")), humanize);
    const attr = str(state.attribute);
    const service = !ent && attr ? ATTRIBUTE_SERVICE[attr] : undefined;
    return (
      <HStack spacing={4} align="center">
        <Icon name={icon} size={sz(20, scale)} color={unavailable ? "off" : value !== "" && value !== "off" ? "on" : "secondary"} />
        <Picker value={value} options={options(items)} style="menu" disabled={unavailable || !service} accessibilityLabel={attr ?? id}
          onChange={({ value: v }) => { if (service && attr) send("climate", service, { [attr]: v }, climate.entity_id); }} />
      </HStack>
    );
  }
  const target = entity.entity_id;
  const domain = target.split(".")[0] ?? "";
  const active = value === "on";
  return (
    <Pressable padding={4} disabled={unavailable || !TOGGLE_DOMAINS.includes(domain)} accessibilityLabel={id}
      onPress={() => send(domain, "toggle", {}, target)}>
      <Icon name={icon} size={sz(24, scale)} color={unavailable ? "off" : active ? "on" : "secondary"} />
    </Pressable>
  );
}

export default function MiniClimateCard() {
  const config = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const id = str(config.entity);
  const e = useEntity(id);
  const run = useAction();
  const call = useService();
  const now = useNow(60_000);
  const scale = typeof config.scale === "number" && config.scale > 0 ? Math.min(2, config.scale) : 1;
  const tempCfg = isObj(config.temperature) ? config.temperature : {};
  const targetCfg = isObj(config.target_temperature) ? config.target_temperature : {};
  const hvacCfg = isObj(config.hvac_mode) ? config.hvac_mode : {};
  const fanCfg = isObj(config.fan_mode) ? config.fan_mode : {};
  const toggleCfg = isObj(config.toggle) ? config.toggle : {};
  const cur = useSourceValue(sourceOf(tempCfg.source), e, "current_temperature");
  const tgt = useSourceValue(sourceOf(targetCfg.source), e, "temperature");
  const hvacState = useSourceValue({ entity: str(isObj(hvacCfg.state) ? hvacCfg.state.entity : undefined), attribute: str(isObj(hvacCfg.state) ? hvacCfg.state.attribute : undefined) }, e, undefined);
  const fanState = useSourceValue({ entity: str(isObj(fanCfg.state) ? fanCfg.state.entity : undefined), attribute: str(isObj(fanCfg.state) ? fanCfg.state.attribute : undefined) }, e, "fan_mode");
  const [open, setOpen] = useState(toggleCfg.default === true);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const targetNow = num(tgt.raw);
  useEffect(() => { setPending(null); }, [targetNow]);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  const domain = id.split(".")[0];
  if (domain !== "climate" && domain !== "fan") return <Text color="error">{s.badDomain(id)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const unavailable = e.state === "unavailable";
  const isClimate = domain === "climate";
  const send: Run = (d, service, data, target) => {
    setFailed(false);
    call(d, service, data, { entity_id: target }).catch(() => setFailed(true));
  };
  const name = str(config.name) ?? String(e.attributes.friendly_name ?? id);
  const iconCfg = str(config.icon);
  const iconName = iconCfg ?? entityIcon(e);
  const hideIcon = config.hide_icon === true;
  const tap = asAction(config.tap_action, { action: "more-info" });

  // Secondary info line.
  const si = isObj(config.secondary_info) ? config.secondary_info : { type: config.secondary_info };
  const siType = str(si.type) ?? "fan-mode";
  const siHidden = si.hide === true;
  const fanModes = Array.isArray(e.attributes.fan_modes) ? (e.attributes.fan_modes as unknown[]).map(String) : [];
  const hvacModes = Array.isArray(e.attributes.hvac_modes) ? (e.attributes.hvac_modes as unknown[]).map(String) : [];
  const fanItems = itemsOf(fanCfg.source, fanModes, (v) => s.fan[v] ?? humanize(v));
  const hvacItems = itemsOf(hvacCfg.source, hvacModes, (v) => s.mode[v] ?? humanize(v)).map((i) => ({ ...i, icon: i.icon ?? MODE_ICON[i.value] }));
  const hvacValue = hvacState.raw === undefined ? e.state : String(hvacState.raw);
  const fanValue = fanState.raw === undefined || fanState.raw === null ? "" : String(fanState.raw);
  const setFan = (v: string) => send("climate", "set_fan_mode", { fan_mode: v }, id);
  const setHvac = (v: string) => send("climate", "set_hvac_mode", { hvac_mode: v }, id);
  const labelOf = (items: Item[], v: string, fallback: string) => items.find((i) => i.value === v)?.label ?? fallback;
  const siIcon = str(si.icon);
  let siNode: React.ReactNode = null;
  if (!siHidden) {
    if (siType === "fan-mode-dropdown" && fanItems.length > 0) {
      siNode = <Picker value={fanValue} options={options(fanItems)} style="menu" disabled={unavailable} accessibilityLabel={s.fanMode} onChange={({ value }) => setFan(value)} />;
    } else if (siType === "hvac-mode-dropdown" && hvacItems.length > 0) {
      siNode = <Picker value={hvacValue} options={options(hvacItems)} style="menu" disabled={unavailable} accessibilityLabel={s.hvacMode} onChange={({ value }) => setHvac(value)} />;
    } else {
      let text = "";
      let ic = siIcon;
      if (siType === "last-changed" || siType === "last-updated") text = ago(now - Date.parse(siType === "last-changed" ? e.last_changed : e.last_updated), s);
      else if (siType === "fan-mode" && fanValue !== "") { text = labelOf(fanItems, fanValue, s.fan[fanValue] ?? humanize(fanValue)); }
      else if (siType === "hvac-mode") text = labelOf(hvacItems, e.state, s.mode[e.state] ?? humanize(e.state));
      else if (siType === "hvac-action" && typeof e.attributes.hvac_action === "string") {
        const a = e.attributes.hvac_action;
        const entry = isObj(si.source) ? si.source[a] : undefined;
        text = typeof entry === "string" ? entry : str(isObj(entry) ? entry.name : undefined) ?? s.action[a] ?? humanize(a);
        ic = siIcon ?? str(isObj(entry) ? entry.icon : undefined) ?? ACTION_ICON[a];
      }
      if (text !== "") siNode = <HStack spacing={3} align="center">{ic ? <Icon name={ic} size={sz(13, scale)} color="secondary" /> : null}<Text style="caption" color="secondary" lineLimit={1}>{text}</Text></HStack>;
    }
  }

  // Temperatures.
  const tUnit = str(tempCfg.unit) ?? "°C";
  const gUnit = str(targetCfg.unit) ?? "°C";
  const curText = formatValue(cur.raw, tempCfg, 1);
  const hasCur = curText !== "" && !unavailable && cur.raw !== null && config.hide_current_temperature !== true;
  const min = num(targetCfg.min), max = num(targetCfg.max), step = num(targetCfg.step);
  const lo = Number.isFinite(min) ? min : Number(e.attributes.min_temp ?? 7);
  const hi = Number.isFinite(max) ? max : Number(e.attributes.max_temp ?? 35);
  const stepV = Number.isFinite(step) && step > 0 ? step : Number(e.attributes.target_temp_step ?? e.attributes.target_temperature_step ?? 0.5) || 0.5;
  const targetShown = pending ?? targetNow;
  const hasTarget = Number.isFinite(targetShown) && !unavailable;
  const bump = (dir: 1 | -1) => {
    const next = Math.min(hi, Math.max(lo, Math.round(((Number.isFinite(targetShown) ? targetShown : lo) + dir * stepV) * 1000) / 1000));
    if (next === targetShown) return;
    setPending(next);
    const te = tgt.entity.entity_id;
    const d = te.split(".")[0];
    if (d === "input_number" || d === "number") send(d, "set_value", { value: next }, te);
    else send("climate", "set_temperature", { temperature: next }, id);
  };
  const up = str(isObj(targetCfg.icons) ? targetCfg.icons.up : undefined) ?? "mdi:chevron-up";
  const down = str(isObj(targetCfg.icons) ? targetCfg.icons.down : undefined) ?? "mdi:chevron-down";
  const tapOf = (a: unknown, entity: HassEntity, hasSource: boolean) => {
    const act = asAction(a, { action: "none" });
    return act.action === "none" ? undefined : () => { run({ ...act, entity: str(act.entity) ?? (hasSource ? entity.entity_id : id) }, hasSource ? entity.entity_id : id).catch(() => {}); };
  };
  const curNode = !hasCur ? null : (() => {
    const p = tapOf(tempCfg.tap_action, cur.entity, !!sourceOf(tempCfg.source).entity);
    const size = sz(swapped(config) ? 14 : 20, scale), text = `${curText}${tUnit}`;
    const t = <Text size={size} weight="semibold" lineLimit={1} width={fitW(text, size)}>{text}</Text>;
    return p ? <Pressable onPress={p}>{t}</Pressable> : t;
  })();
  const tgtNode = !isClimate && !hasTarget ? null : !hasTarget ? null : (() => {
    const size = sz(swapped(config) ? 20 : 14, scale), text = `${formatValue(targetShown, targetCfg, 1)}${gUnit}`;
    const t = <Text size={size} weight="medium" color={swapped(config) ? "primary" : "secondary"} lineLimit={1} alignment="center" width={fitW(text, size)}>{text}</Text>;
    const p = tapOf(targetCfg.tap_action, tgt.entity, !!sourceOf(targetCfg.source).entity);
    return (
      <HStack spacing={0} align="center">
        <Pressable padding={2} accessibilityLabel={s.targetDown} disabled={unavailable} onPress={() => bump(-1)}><Icon name={down} size={sz(18, scale)} color="secondary" /></Pressable>
        {p ? <Pressable onPress={p}>{t}</Pressable> : t}
        <Pressable padding={2} accessibilityLabel={s.targetUp} disabled={unavailable} onPress={() => bump(1)}><Icon name={up} size={sz(18, scale)} color="secondary" /></Pressable>
      </HStack>
    );
  })();

  // Indicators.
  const indicators = isObj(config.indicators) ? Object.entries(config.indicators).filter((x): x is [string, Cfg] => isObj(x[1])).slice(0, 8) : [];

  // Buttons: main row or behind the toggle, by `order`.
  const buttons = isObj(config.buttons) ? Object.entries(config.buttons).filter((x): x is [string, Cfg] => isObj(x[1])).slice(0, 12) : [];
  const fanButton = isClimate && fanItems.length > 0 && fanCfg.hide !== true;
  const ordered = [
    ...(fanButton ? [{ key: "fan_mode", order: typeof fanCfg.order === "number" ? fanCfg.order : 0, loc: fanCfg.location === "main" ? "main" : "bottom" }] : []),
    ...buttons.map(([k, c]) => ({ key: k, order: typeof c.order === "number" ? c.order : 0, loc: c.location === "main" ? "main" : "bottom" })),
  ].sort((a, b) => a.order - b.order);
  const render = (key: string) => key === "fan_mode"
    ? (
      <HStack key={key} spacing={4} align="center">
        <Icon name={str(fanCfg.icon) ?? "mdi:fan"} size={sz(20, scale)} color={unavailable ? "off" : e.state !== "off" ? "on" : "secondary"} />
        <Picker value={fanValue} options={options(fanItems)} style="menu" disabled={unavailable || fanCfg.disabled === true} accessibilityLabel={s.fanMode} onChange={({ value }) => setFan(value)} />
      </HStack>
    )
    : <ButtonControl key={key} id={key} cfg={buttons.find(([k]) => k === key)![1]} climate={e} send={send} s={s} scale={scale} />;
  const mainButtons = ordered.filter((b) => b.loc === "main");
  const bottomButtons = ordered.filter((b) => b.loc === "bottom");
  const toggleHidden = toggleCfg.hide === true;
  const showBottom = bottomButtons.length > 0 && (toggleHidden ? toggleCfg.default === true : open);
  const hvacHidden = hvacCfg.hide === true || !isClimate || hvacItems.length === 0 || siType === "hvac-mode-dropdown" && !siHidden;

  const active = stateActive(e);
  const iconColor = unavailable ? "off" : active ? "on" : "secondary";
  const onTap = tap.action === "none" ? undefined : () => { run({ ...tap, entity: str(tap.entity) ?? id }, id).catch(() => {}); };
  const head = (
    <HStack spacing={8} align="center">
      {hideIcon ? null : <Icon name={iconName} size={sz(24, scale, 8, 64)} color={iconColor} />}
      <VStack spacing={2} align="leading">
        <Text weight="medium" lineLimit={1}>{name}</Text>
        {unavailable ? <Text style="caption" color="secondary">{s.unavailable}</Text> : siNode}
      </VStack>
    </HStack>
  );

  return (
    <VStack spacing={8} align="leading" fillWidth>
      <HStack spacing={4} align="center" fillWidth>
        {onTap ? <Pressable onPress={onTap} accessibilityLabel={name}>{head}</Pressable> : head}
        <Spacer />
        {swapped(config) ? <>{tgtNode}{curNode}</> : <>{curNode}{tgtNode}</>}
      </HStack>
      {indicators.length > 0 ? (
        <HStack spacing={12} align="center">
          {indicators.map(([k, c]) => <Indicator key={k} cfg={c} climate={e} run={run} scale={scale} />)}
          <Spacer />
        </HStack>
      ) : null}
      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
      {!hvacHidden || mainButtons.length > 0 || (bottomButtons.length > 0 && !toggleHidden) ? (
        <HStack spacing={10} align="center" fillWidth>
          {!hvacHidden ? (
            <HStack spacing={4} align="center">
              <Icon name={hvacItems.find((i) => i.value === hvacValue)?.icon ?? "mdi:thermostat"} size={sz(20, scale)} color={unavailable ? "off" : hvacValue !== "off" ? "on" : "secondary"} />
              <Picker value={hvacValue} options={options(hvacItems)} style="menu" disabled={unavailable} accessibilityLabel={s.hvacMode} onChange={({ value }) => setHvac(value)} />
            </HStack>
          ) : null}
          {mainButtons.map((b) => render(b.key))}
          <Spacer />
          {bottomButtons.length > 0 && !toggleHidden ? (
            <Pressable padding={4} accessibilityLabel={s.moreControls} onPress={() => setOpen(!open)}>
              <Icon name={str(toggleCfg.icon) ?? "mdi:dots-horizontal"} size={sz(22, scale)} color={open ? "accent" : "secondary"} />
            </Pressable>
          ) : null}
        </HStack>
      ) : null}
      {showBottom ? <HStack spacing={12} align="center" fillWidth>{bottomButtons.map((b) => render(b.key))}<Spacer /></HStack> : null}
    </VStack>
  );
}

function swapped(c: Cfg) { return c.swap_temperatures === true; }
