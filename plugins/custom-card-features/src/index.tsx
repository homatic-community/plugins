import { useEffect, useRef, useState } from "react";
import { DatePicker, HStack, Icon, Picker, Pressable, Slider, Spacer, Text, TextField, Toggle, VStack, ZStack, entityIcon, stateActive, useAction, useConfig, useEntity, useLocale, useNow, useTemplate } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { ENTRY_TYPES, autofillAction, decimals, deepGet, defaultStep, entriesOf, isChecked, parseOptionList, planAction, readValue, toNum, type Act, type Config, type Entry, type EntryType, type OptionEntry } from "./model.ts";
import { hasTemplate, renderLocal, type Vars } from "./tmpl.ts";
import { strings, type Strings } from "./strings.ts";

type Run = ReturnType<typeof useAction>;
interface Ctx { run: Run; parent: HassEntity | undefined; parentId: string | undefined; s: Strings; height: number }

const trimmed = (e: HassEntity | undefined) => (e ? { entity_id: e.entity_id, state: e.state, attributes: JSON.stringify(e.attributes).length < 3000 ? e.attributes : {} } : undefined);
const clean = (v: Vars): Record<string, JSONValue> => JSON.parse(JSON.stringify(v)) as Record<string, JSONValue>;

/** A config field that may hold a template: filled in locally when it only needs variables, else by Home Assistant. */
function useField(raw: unknown, path: string, vars: Vars): string | number | boolean | undefined {
  const isT = hasTemplate(raw);
  const local = isT ? renderLocal(raw, vars) : undefined;
  const hard = isT && local === undefined;
  const t = useTemplate(hard ? path : null, hard ? { variables: clean(vars) } : {});
  if (!isT) return typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean" ? raw : undefined;
  return hard ? t.result : local;
}
const text = (v: unknown): string | undefined => (v === undefined || v === null ? undefined : String(v));
const isNumberish = (v: unknown) => v !== undefined && v !== "" && Number.isFinite(Number(v));

export default function CustomCardFeatures() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const run = useAction();
  const parentId = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const parent = useEntity(parentId);
  const heightRaw = useField(config.feature_height, "feature_height", { stateObj: trimmed(parentId ? parent : undefined) });
  const height = Math.min(120, Math.max(24, toNum(heightRaw, 42)));
  const ctx: Ctx = { run, parent: parentId ? parent : undefined, parentId, s, height };

  if (Array.isArray(config.features)) {
    if (config.features.length === 0) return <Text color="warning">{s.noFeatures}</Text>;
    return <VStack spacing={8} fillWidth>{config.features.map((row, i) => <Row key={i} row={row} prefix={`features[${i}].`} ctx={ctx} />)}</VStack>;
  }
  return <Row row={config} prefix="" ctx={ctx} />;
}

function Row({ row, prefix, ctx }: { row: { entries?: Entry[]; buttons?: Entry[] }; prefix: string; ctx: Ctx }) {
  const entries = entriesOf(row);
  if (entries.length === 0) return <Text color="warning">{ctx.s.noEntries}</Text>;
  const hasButtons = !Array.isArray(row.entries) && Array.isArray(row.buttons);
  return (
    <HStack spacing={8} fillWidth>
      {entries.map((e, i) => <EntryView key={i} entry={e} path={`${prefix}${hasButtons ? "buttons" : "entries"}[${i}]`} ctx={ctx} />)}
    </HStack>
  );
}

/** One entry: reads its value, fills in its templates and draws the control of its type. */
function EntryView({ entry, path, ctx }: { entry: Entry; path: string; ctx: Ctx }) {
  const baseVars: Vars = { stateObj: trimmed(ctx.parent) };
  const entityId = text(useField(entry.entity_id, `${path}.entity_id`, baseVars)) || undefined;
  const attribute = (text(useField(entry.value_attribute, `${path}.value_attribute`, baseVars)) ?? "state").toLowerCase();
  const live = attribute === "media_position" || attribute === "elapsed";
  const now = useNow(live ? 1000 : 3_600_000);
  const e = useEntity(entityId);
  const exists = entityId !== undefined && !(e.state === "unavailable" && Object.keys(e.attributes).length === 0);
  const templateValue = useField(entityId ? undefined : entry.value_template, `${path}.value_template`, baseVars);
  const server = entityId ? (exists ? readValue(e, attribute, now) : undefined) : templateValue;

  const [local, setLocal] = useState<string | number | boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settle = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLocal(null), Math.max(0, toNum(entry.value_from_hass_delay, 1000)));
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const value = local ?? server;

  const unit = text(useField(entry.unit_of_measurement ?? (exists ? e.attributes.unit_of_measurement : undefined), `${path}.unit_of_measurement`, baseVars)) ?? "";
  const type = (ENTRY_TYPES.includes(String(entry.type ?? "button").toLowerCase() as EntryType) ? String(entry.type ?? "button").toLowerCase() : "button") as EntryType;
  const checkedValues = (entry.checked_values ?? []).map((v) => text(v) ?? "");
  const checked = type === "toggle" ? isChecked(value, entry, checkedValues) : false;
  const vars: Vars = { ...baseVars, value: value as Vars[string], unit, checked };
  const icon = text(useField(entry.icon, `${path}.icon`, vars));
  const label = text(useField(entry.label, `${path}.label`, vars));
  const rangeLo = useField(entry.range?.[0], `${path}.range[0]`, baseVars);
  const rangeHi = useField(entry.range?.[1], `${path}.range[1]`, baseVars);
  const stepRaw = useField(entry.step, `${path}.step`, baseVars);
  const optionType = text(useField(entry.option_type, `${path}.option_type`, baseVars)) ?? "default";
  const optionsTemplate = useField(optionType === "template" ? entry.options_template : undefined, `${path}.options_template`, baseVars);
  const optionEntityId = text(useField(entry.option_entity, `${path}.option_entity`, baseVars)) || entityId;
  const optionEntity = useEntity(optionType === "attribute" ? optionEntityId : undefined);

  const common = { entry, vars, entityId, value, ctx, setLocal, settle };
  const fire = (act: Act | undefined, extra: Vars = {}) => {
    for (const st of planAction(act, { ...vars, ...extra }, entityId ?? ctx.parentId)) ctx.run(st.action, st.entity).catch(() => {});
  };
  const Label = ({ color }: { color?: "secondary" }) => (label ? <Text lineLimit={1} {...(color ? { color } : {})}>{label}</Text> : null);
  const defaultIcon = icon ?? undefined;
  const iconColor = stateActive(exists ? e : ctx.parent ?? e) ? "accent" : "secondary";
  const iconNode = (name: string | undefined) => (name ? <Icon name={name} size={20} color={iconColor} /> : null);

  switch (type) {
    case "slider": {
      const min = toNum(rangeLo, 0), max = Math.max(toNum(rangeHi, 100), min + 1);
      let step = toNum(stepRaw, 0);
      if (step <= 0) step = defaultStep(min, max);
      const prec = decimals(step);
      const num = Math.min(max, Math.max(min, toNum(value, min)));
      const shown = prec ? Number(num.toFixed(prec)) : Math.trunc(num);
      return (
        <ZStack align="leading" fillWidth cornerRadius={14}>
          <Slider fillWidth thumb={false} cornerRadius={14} value={shown} min={min} max={max} step={step} thickness={Math.min(240, ctx.height)} color="accent"
            accessibilityLabel={label ?? entityId ?? "slider"}
            onChange={({ value: v }) => { clearTimeout(timer.current); setLocal(v); }}
            onEnd={({ value: v }) => { setLocal(v); fire(entry.tap_action, { value: v }); settle(); }} />
          <HStack spacing={8} padding={10} fillWidth height={ctx.height}>{iconNode(defaultIcon)}<Label /></HStack>
        </ZStack>
      );
    }
    case "toggle": {
      const flip = (next: boolean) => { clearTimeout(timer.current); setLocal(next ? "on" : "off"); fire(entry.tap_action, { checked: next }); settle(); };
      return (
        <HStack spacing={8} fillWidth height={ctx.height} padding={10} background="accent" backgroundOpacity={checked ? 0.25 : 0.12} cornerRadius={14}>
          {iconNode((checked ? entry.checked_icon : entry.unchecked_icon) ?? defaultIcon ?? undefined)}
          <Label />
          <Spacer />
          <Toggle value={checked} accessibilityLabel={label ?? entityId ?? "toggle"} onChange={({ value: v }) => flip(v)} />
        </HStack>
      );
    }
    case "spinbox": return <Spinbox {...common} icon={defaultIcon} label={label} rangeLo={rangeLo} rangeHi={rangeHi} stepRaw={stepRaw} fire={fire} />;
    case "input": return <InputView {...common} rangeLo={rangeLo} rangeHi={rangeHi} stepRaw={stepRaw} fire={fire} label={label} icon={defaultIcon} />;
    case "dropdown":
    case "selector": {
      const options = buildOptions(entry, optionType, optionsTemplate, optionEntityId, optionEntity, vars, entityId);
      return <OptionsView {...common} type={type} options={options} icon={defaultIcon} label={label} fire={fire} />;
    }
    default: {
      return <ButtonView {...common} icon={defaultIcon} label={label} fire={fire} active={entry.toggle_styles === true && (stateActive(exists ? e : ctx.parent ?? e) || checked)} />;
    }
  }
}

interface Shared { entry: Entry; vars: Vars; entityId: string | undefined; value: string | number | boolean | undefined; ctx: Ctx; setLocal(v: string | number | boolean | null): void; settle(): void }
type Fire = (act: Act | undefined, extra?: Vars) => void;

/** Variants of the original's button looks mapped to what primitives can draw. */
function thumbStyle(thumb: string | undefined, active: boolean) {
  const t = thumb ?? "default";
  if (t === "transparent" || t === "md3-text") return { background: "none" as const, borderWidth: 0 };
  if (t === "md3-outlined") return { background: "none" as const, borderColor: "secondary" as const, borderWidth: 1 };
  if (t === "md3-filled" || t.startsWith("md3-fab-primary")) return { background: "accent" as const, backgroundOpacity: active ? 0.6 : 0.4 };
  if (t === "md3-tonal" || t.startsWith("md3-fab")) return { background: "accent" as const, backgroundOpacity: active ? 0.35 : 0.2 };
  return { background: "accent" as const, backgroundOpacity: active ? 0.35 : 0.15 };
}
const radius = (thumb: string | undefined) => (thumb?.startsWith("md3-fab") ? 20 : thumb === "md3-elevated" ? 14 : 12);

function Content({ icon, label, active, small }: { icon: string | undefined; label: string | undefined; active?: boolean; small?: boolean }) {
  const ic = icon ? <Icon name={icon} size={small ? 18 : 20} color={active ? "accent" : "secondary"} /> : null;
  // With a label the text takes the free width (and is centred); an icon alone is centred with spacers.
  if (!label) return <HStack spacing={0} fillWidth><Spacer />{ic}<Spacer /></HStack>;
  return (
    <HStack spacing={6} fillWidth>
      {ic}
      <Text lineLimit={1} fillWidth alignment={icon ? "leading" : "center"} style={small ? "subheadline" : "body"} color={active ? "accent" : "primary"}>{label}</Text>
    </HStack>
  );
}

function ButtonView({ entry, vars, ctx, icon, label, fire, active }: Shared & { icon: string | undefined; label: string | undefined; fire: Fire; active: boolean }) {
  const hold = entry.hold_action && entry.hold_action.action !== "none";
  const dbl = entry.double_tap_action && entry.double_tap_action.action !== "none";
  // `repeat` can't repeat while held (no press-and-release events): the long press fires the tap action once.
  const onHold = hold ? () => fire(entry.hold_action?.action === "repeat" ? entry.tap_action : entry.hold_action, { hold_secs: 0 }) : undefined;
  void vars;
  return (
    <Pressable fillWidth accessibilityLabel={label ?? icon ?? "button"}
      onPress={() => fire(entry.tap_action)}
      {...(onHold ? { onLongPress: onHold } : {})}
      {...(dbl ? { onDoubleTap: () => fire(entry.double_tap_action) } : {})}>
      <HStack fillWidth height={ctx.height} cornerRadius={radius(entry.thumb)} {...thumbStyle(entry.thumb, active)}>
        <Content icon={icon} label={label} active={active} />
      </HStack>
    </Pressable>
  );
}

function Spinbox({ entry, value, ctx, setLocal, settle, icon, label, rangeLo, rangeHi, stepRaw, fire }: Shared & { icon: string | undefined; label: string | undefined; rangeLo: unknown; rangeHi: unknown; stepRaw: unknown; fire: Fire }) {
  const min = toNum(rangeLo, -32768), max = toNum(rangeHi, 32767);
  const step = toNum(stepRaw, 1) > 0 ? toNum(stepRaw, 1) : 1;
  const debounce = toNum(entry.debounce_time ?? entry.debounceTime, 1000);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = useRef<number>(0);
  const num = toNum(value, min);
  current.current = num;
  useEffect(() => () => clearTimeout(timer.current), []);
  const prec = Math.max(decimals(step), decimals(num));
  const bump = (dir: 1 | -1) => {
    const next = Math.min(max, Math.max(min, Number((current.current + dir * step).toFixed(prec))));
    current.current = next;
    setLocal(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { fire(entry.tap_action, { value: current.current }); settle(); }, debounce);
  };
  const button = (op: "increment" | "decrement", name: string) => {
    const own = entry[op];
    const custom = own && ["tap_action", "double_tap_action", "hold_action"].some((k) => { const a = (own as Record<string, Act | undefined>)[k]; return a && a.action !== "none" && !(k === "hold_action" && a.action === "repeat"); });
    return (
      <Pressable accessibilityLabel={op} onPress={() => (custom ? fire(own!.tap_action) : bump(op === "increment" ? 1 : -1))}
        {...(custom && own!.hold_action && own!.hold_action.action !== "none" ? { onLongPress: () => fire(own!.hold_action) } : {})}
        {...(custom && own!.double_tap_action && own!.double_tap_action.action !== "none" ? { onDoubleTap: () => fire(own!.double_tap_action) } : {})}>
        <HStack width={44} height={ctx.height} cornerRadius={12} background="accent" backgroundOpacity={0.25}>
          <Spacer /><Icon name={own?.icon ?? name} size={22} color="primary" /><Spacer />
        </HStack>
      </Pressable>
    );
  };
  return (
    <HStack fillWidth height={ctx.height} cornerRadius={12} background="accent" backgroundOpacity={0.15} spacing={4}>
      {button("decrement", "mdi:minus")}
      <Content icon={icon} label={label} />
      {button("increment", "mdi:plus")}
    </HStack>
  );
}

function InputView({ entry, value, ctx, setLocal, settle, icon, label, rangeLo, rangeHi, stepRaw, fire }: Shared & { icon: string | undefined; label: string | undefined; rangeLo: unknown; rangeHi: unknown; stepRaw: unknown; fire: Fire }) {
  const kind = String(entry.thumb ?? "text");
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value === undefined ? "" : String(value));
  const numeric = kind === "number";
  const lo = rangeLo === undefined ? undefined : numeric ? toNum(rangeLo, 0) : String(rangeLo);
  const hi = rangeHi === undefined ? undefined : numeric ? toNum(rangeHi, 100) : String(rangeHi);
  const valid = (v: string): boolean => {
    if (kind === "number") { const n = Number(v); if (v === "" || Number.isNaN(n)) return false; const step = toNum(stepRaw, 0); return (lo === undefined || n >= (lo as number)) && (hi === undefined || n <= (hi as number)) && (step <= 0 || Math.abs(((n - (typeof lo === "number" ? lo : 0)) / step) - Math.round((n - (typeof lo === "number" ? lo : 0)) / step)) < 1e-9); }
    if (kind === "text" || kind === "password") return (lo === undefined || v.length >= Number(lo)) && (hi === undefined || v.length <= Number(hi));
    return (lo === undefined || v >= String(lo)) && (hi === undefined || v <= String(hi));
  };
  const send = (v: string) => { if (!valid(v)) { setDraft(v); return; } setDraft(null); setLocal(v); fire(entry.tap_action, { value: numeric ? Number(v) : v }); settle(); };
  const bad = draft !== null && !valid(draft);
  const pick = kind === "date" ? "date" : kind === "time" ? "time" : kind === "datetime-local" ? "datetime" : undefined;
  return (
    <VStack spacing={2} align="leading" fillWidth>
      <HStack spacing={8} fillWidth height={ctx.height} padding={10} cornerRadius={12} background={bad ? "error" : "accent"} backgroundOpacity={0.12}>
        {icon ? <Icon name={icon} size={20} color="secondary" /> : null}
        {label ? <Text lineLimit={1} color="secondary">{label}</Text> : null}
        {pick ? (
          <DatePicker mode={pick} value={shown.replace(" ", "T").slice(0, pick === "datetime" ? 16 : pick === "time" ? 8 : 10)} accessibilityLabel={label ?? "input"}
            onChange={({ value: v }) => send(pick === "datetime" ? v : v)} />
        ) : (
          <TextField value={shown} keyboard={numeric ? "number" : "text"} placeholder={label ?? ""} accessibilityLabel={label ?? "input"}
            onChange={({ value: v }) => setDraft(v)} onSubmit={({ value: v }) => send(v)} />
        )}
      </HStack>
      {bad ? <Text style="caption" color="error">{ctx.s.invalidValue}</Text> : null}
    </VStack>
  );
}

interface BuiltOption { option: string; label: string | undefined; icon: string | undefined; entry: OptionEntry }

function buildOptions(entry: Entry, optionType: string, optionsTemplate: unknown, optionEntityId: string | undefined, optionEntity: HassEntity, vars: Vars, entityId: string | undefined): BuiltOption[] {
  let items: (string | OptionEntry)[] = [];
  if (optionType === "template") items = parseOptionList(String(optionsTemplate ?? "")) as (string | OptionEntry)[];
  else if (optionType === "attribute") {
    const list = deepGet(optionEntity.attributes, entry.option_attribute ?? "");
    items = Array.isArray(list) ? list.map(String) : [];
  } else items = Array.isArray(entry.options) ? entry.options : [];
  const dynamic = optionType !== "default";
  return items.map((it) => {
    const given: OptionEntry = typeof it === "string" ? { option: it } : it;
    const merged: OptionEntry = dynamic ? { ...(entry.option_template ?? {}), entity_id: optionEntityId ?? entityId, ...given } : given;
    const raw = String(merged.option ?? "");
    const optVars: Vars = { ...vars, option: raw };
    const fill = (s: string | undefined) => (hasTemplate(s) ? renderLocal(s, optVars) ?? s : s);
    const option = String(fill(raw) ?? raw);
    const optVars2: Vars = { ...vars, option };
    const render = (s: string | undefined) => (hasTemplate(s) ? renderLocal(s, optVars2) ?? undefined : s);
    let label = render(merged.label), icon = render(merged.icon);
    if (!label && !icon) label = option;
    if (optionType === "attribute" && !merged.tap_action) {
      const auto = autofillAction(optionEntityId, entry.option_attribute);
      if (auto) merged.tap_action = auto;
    }
    return { option, label, icon, entry: merged };
  });
}

function OptionsView({ entry, vars, value, ctx, setLocal, settle, type, options, icon, label, fire }: Shared & { type: "dropdown" | "selector"; options: BuiltOption[]; icon: string | undefined; label: string | undefined; fire: Fire }) {
  const selected = options.find((o) => o.option === String(value));
  const choose = (o: BuiltOption) => { setLocal(o.option); fire(o.entry.tap_action, { option: o.option }); settle(); };
  void vars;
  if (options.length === 0) return <Text color="secondary">{ctx.s.noOptions}</Text>;
  if (type === "dropdown") {
    return (
      <HStack spacing={8} fillWidth height={ctx.height} padding={8} cornerRadius={12} background="accent" backgroundOpacity={0.15}>
        {selected ? null : <Content icon={icon} label={label} />}
        {selected?.icon || (selected && entry.icon) ? <Icon name={selected?.icon ?? icon ?? ""} size={20} color="accent" /> : null}
        <Spacer />
        <Picker value={selected?.option ?? ""} accessibilityLabel={label ?? "options"}
          options={[...(selected ? [] : [{ value: "", label: label ?? "…" }]), ...options.slice(0, 50).map((o) => ({ value: o.option.slice(0, 64), label: (o.label ?? o.option).slice(0, 100), ...(o.icon ? { icon: o.icon } : {}) }))]}
          onChange={({ value: v }) => { const o = options.find((x) => x.option.slice(0, 64) === v); if (o) choose(o); }} />
      </HStack>
    );
  }
  return (
    <HStack spacing={0} fillWidth height={ctx.height} cornerRadius={12} background="accent" backgroundOpacity={0.1}>
      {options.map((o, i) => {
        const on = o === selected;
        const hold = o.entry.hold_action && o.entry.hold_action.action !== "none";
        return (
          <Pressable key={i} fillWidth accessibilityLabel={o.label ?? o.option} onPress={() => choose(o)}
            {...(hold ? { onLongPress: () => fire(o.entry.hold_action, { option: o.option }) } : {})}
            {...(o.entry.double_tap_action && o.entry.double_tap_action.action !== "none" ? { onDoubleTap: () => fire(o.entry.double_tap_action, { option: o.option }) } : {})}>
            <HStack fillWidth height={ctx.height} cornerRadius={12} background={on ? "accent" : "none"} backgroundOpacity={0.35}>
              <Content icon={o.icon} label={o.label} active={on} small />
            </HStack>
          </Pressable>
        );
      })}
    </HStack>
  );
}
void entityIcon;
