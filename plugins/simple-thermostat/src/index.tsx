import { useEffect, useRef, useState } from "react";
import { HStack, Icon, Pressable, Spacer, Text, Toggle, VStack, entityIcon, useConfig, useEntity, useLocale, useNow, useService } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { strings, type Strings } from "./strings.ts";

type Obj = Record<string, JSONValue>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const numOf = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);

const HVAC_ORDER = ["off", "auto", "heat_cool", "heat", "cool", "dry", "fan_only"];
const HVAC_ICON: Record<string, string> = { auto: "mdi:autorenew", cool: "mdi:snowflake", dry: "mdi:water-percent", fan_only: "mdi:fan", heat_cool: "mdi:autorenew", heat: "mdi:fire", off: "mdi:power" };
const ACTION_ICON: Record<string, string> = { auto: "mdi:radiator", cooling: "mdi:snowflake", fan: "mdi:fan", heating: "mdi:radiator", idle: "mdi:radiator-disabled", off: "mdi:radiator-off" };
const TYPES = ["hvac", "preset", "fan", "swing"];
const TOGGLE_DOMAINS = ["switch", "input_boolean", "light", "fan"];
const DEFAULT_SERVICE = { domain: "climate", service: "set_temperature" };

/** Formats like the original: toFixed(decimals), the fallback for missing numbers. */
export const fmt = (v: unknown, decimals: number, fallback: string) => {
  const n = numOf(v);
  return n === undefined ? fallback : n.toFixed(decimals);
};

interface ModeOpt { value: string; name: string | false; icon: string | false | undefined }
interface ModeGroup { type: string; title: string | undefined; hideWhenOff: boolean; list: ModeOpt[]; active: string | undefined }

function modeGroups(config: Obj, e: HassEntity): ModeGroup[] {
  const a = e.attributes;
  const supported = (t: string) => TYPES.includes(t) && Array.isArray(a[`${t}_modes`]);
  const control = config.control;
  const listOf = (type: string, spec: Obj): ModeOpt[] => {
    let modes = (a[`${type}_modes`] as unknown[]).map(String);
    if (type === "hvac") modes = [...modes].sort((x, y) => (HVAC_ORDER.indexOf(x) + 99) % 99 - (HVAC_ORDER.indexOf(y) + 99) % 99);
    return modes.flatMap((m) => {
      const s = spec[m];
      if (s === false || (isObj(s) && s.include === false)) return [];
      const o = isObj(s) ? s : {};
      const icon = o.icon === false ? false : str(o.icon) ?? (type === "hvac" ? HVAC_ICON[m] : undefined);
      return [{ value: m, name: o.name === false ? (false as const) : str(o.name) ?? m, icon }];
    });
  };
  const build = (type: string, spec: Obj, title?: string, hideWhenOff = false): ModeGroup => ({
    type, title, hideWhenOff, list: listOf(type, spec), active: type === "hvac" ? e.state : str(a[`${type}_mode`]),
  });
  if (control === false) return [];
  if (Array.isArray(control)) return control.map(String).filter(supported).map((t) => build(t, {}));
  if (isObj(control) && Object.keys(control).length > 0) {
    return Object.entries(control).filter(([t, d]) => supported(t) && d !== false).map(([t, d]) => {
      const def = isObj(d) ? d : {};
      const { _name, _hide_when_off, ...rest } = def;
      return build(t, rest as Obj, str(_name), _hide_when_off === true);
    });
  }
  return ["hvac", "preset"].filter(supported).map((t) => build(t, {}));
}

function setpointsOf(config: Obj, a: Record<string, JSONValue>): Record<string, JSONValue> {
  const sp = config.setpoints;
  if (sp === false) return {};
  if (isObj(sp)) {
    const out: Record<string, JSONValue> = {};
    for (const [k, v] of Object.entries(sp)) if (!(isObj(v) && v.hide === true)) out[k] = a[k] ?? null;
    return out;
  }
  if (typeof a.target_temp_high === "number" && typeof a.target_temp_low === "number") return { target_temp_low: a.target_temp_low, target_temp_high: a.target_temp_high };
  return { temperature: a.temperature ?? null };
}

function Sensor({ label, value, table, showLabel, icon }: { label: string; value: string; table: boolean; showLabel: boolean; icon?: string }) {
  const lead = icon ? <Icon name={icon} size={16} color="secondary" /> : showLabel ? <Text style="subheadline" color="secondary">{table ? label : `${label}:`}</Text> : null;
  return table ? (
    <HStack spacing={8}>{lead}<Spacer /><Text style="subheadline" weight="medium">{value}</Text></HStack>
  ) : (
    <HStack spacing={4}>{lead}<Text style="subheadline" weight="medium">{value}</Text></HStack>
  );
}

export default function Card() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const id = str(config.entity);
  const e = useEntity(id);
  const call = useService();
  const now = useNow(60_000);
  const [error, setError] = useState<string | undefined>();
  const decimals = numOf(config.decimals) ?? 1;
  const fallback = str(config.fallback) ?? "N/A";
  const step = numOf(config.step_size) ?? 0.5;
  const a = e.attributes;
  const remote = setpointsOf(config, a);
  const remoteKey = JSON.stringify(remote);
  const [values, setValues] = useState<Record<string, JSONValue>>(remote);
  const updating = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (updating.current && JSON.stringify(values) === remoteKey) updating.current = false;
    else if (!updating.current) setValues(remote);
  }, [remoteKey]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const toggleId = isObj(config.header) && isObj(config.header.toggle) ? str(config.header.toggle.entity) : undefined;
  const toggleE = useEntity(toggleId);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (e.state === "unavailable") return <Text color="error">{s.gone(id)}</Text>;

  const unitCfg = config.unit;
  const unit = unitCfg === false ? "" : typeof unitCfg === "string" ? unitCfg : (numOf(a.max_temp) ?? 0) >= 50 ? "°F" : "°C";
  const svc = isObj(config.service) && str(config.service.domain) && str(config.service.service)
    ? { domain: str(config.service.domain)!, service: str(config.service.service)!, data: isObj(config.service.data) ? config.service.data : {} }
    : { ...DEFAULT_SERVICE, data: {} as Obj };
  const fail = (e2: unknown) => setError(s.failed(typeof e2 === "object" && e2 && "code" in e2 ? String((e2 as { code: unknown }).code) : "EFAILED"));
  const min = numOf(a.min_temp), max = numOf(a.max_temp);

  const change = (field: string, delta: number) => {
    const prev = numOf(values[field]);
    if (prev === undefined) return;
    const next = Number((prev + delta).toFixed(Math.max(0, decimals)));
    const nv = { ...values, [field]: next };
    updating.current = true;
    setValues(nv);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setError(undefined);
      call(svc.domain, svc.service, { ...svc.data, ...nv } as Obj, { entity_id: id }).catch(fail);
    }, 500);
  };
  const setMode = (type: string, mode: string) => {
    setError(undefined);
    call("climate", `set_${type}_mode`, { [`${type}_mode`]: mode }, { entity_id: id }).catch(fail);
  };

  const header = config.header === false ? undefined : isObj(config.header) ? config.header : {};
  const hdrName = header ? (header.name === false ? "" : str(header.name) ?? str(a.friendly_name) ?? id) : "";
  const action = str(a.hvac_action);
  let hdrIcon: string | undefined;
  if (header) {
    const custom = header.icon;
    if (typeof custom === "string") hdrIcon = custom;
    else if (isObj(custom)) hdrIcon = str(custom[action ?? e.state]) ?? str(custom[e.state]);
    else hdrIcon = action ? ACTION_ICON[action] : HVAC_ICON[e.state] ?? entityIcon(e);
    if (header.icon === false) hdrIcon = undefined;
  }
  const toggleLabel = isObj(header?.toggle) ? (header!.toggle as Obj).name === true ? str(toggleE.attributes.friendly_name) ?? "" : str((header!.toggle as Obj).name) ?? "" : "";
  const toggleDomain = toggleId?.split(".")[0] ?? "";
  const faults = header && Array.isArray(header.faults) ? header.faults.filter(isObj) : [];

  const hide = isObj(config.hide) ? config.hide : {};
  const layout = isObj(config.layout) ? config.layout : {};
  const lSensors = isObj(layout.sensors) ? layout.sensors : {};
  const lMode = isObj(layout.mode) ? layout.mode : {};
  const table = lSensors.type !== "list";
  const showLabels = lSensors.labels !== false;
  const label = isObj(config.label) ? config.label : {};
  const row = layout.step === "row";

  const items: { key: string; label: string; value: string; icon?: string }[] = [];
  if (config.sensors !== false) {
    if (hide.temperature !== true) items.push({ key: "t", label: str(label.temperature) ?? s.currently, value: `${fmt(a.current_temperature, decimals, fallback)}${unit}` });
    if (hide.state !== true) {
      const st = s.mode(e.state);
      items.push({ key: "s", label: str(label.state) ?? s.operation, value: action ? `${s.mode(action)} (${st})` : st });
    }
  }

  return (
    <VStack spacing={10} align="leading">
      {header ? (
        <HStack spacing={8}>
          {hdrIcon ? <Icon name={hdrIcon} size={22} color={action === "heating" ? "warning" : action === "cooling" ? "accent" : "secondary"} /> : null}
          {hdrName ? <Text style="headline" lineLimit={1}>{hdrName}</Text> : null}
          <Spacer />
          {faults.map((f, i) => <FaultIcon key={i} fault={f} />)}
          {toggleId ? (
            <HStack spacing={6}>
              {toggleLabel ? <Text style="subheadline" color="secondary">{toggleLabel}</Text> : null}
              <Toggle value={toggleE.state === "on"} accessibilityLabel={toggleLabel || toggleId} onChange={({ value }) => {
                setError(undefined);
                if (!TOGGLE_DOMAINS.includes(toggleDomain)) return fail({ code: "EDENIED" });
                call(toggleDomain, value ? "turn_on" : "turn_off", {}, { entity_id: toggleId }).catch(fail);
              }} />
            </HStack>
          ) : null}
        </HStack>
      ) : null}
      {error ? <Text style="caption" color="error">{error}</Text> : null}
      {items.length || Array.isArray(config.sensors) ? (
        <VStack spacing={4} align="leading">
          {items.map((it) => <Sensor key={it.key} label={it.label} value={it.value} table={table} showLabel={showLabels} icon={it.icon} />)}
          {Array.isArray(config.sensors) && config.version !== 3 ? config.sensors.map((spec, i) => (isObj(spec) ? <CustomSensor key={i} spec={spec} self={e} table={table} showLabel={showLabels} decimals={decimals} now={now} s={s} /> : null)) : null}
        </VStack>
      ) : null}
      {Object.entries(values).map(([field, v]) => {
        const n = numOf(v);
        const big = <Text size={44} weight="semibold" monospacedDigit lineLimit={1}>{`${fmt(v, decimals, fallback)}${n !== undefined && unit ? unit : ""}`}</Text>;
        const up = <Pressable accessibilityLabel={s.up} disabled={n === undefined || (max !== undefined && n >= max)} onPress={() => change(field, step)} padding={8} background="primary" cornerRadius={20}><Icon name={row ? "mdi:plus" : "mdi:chevron-up"} size={28} color="primary" /></Pressable>;
        const down = <Pressable accessibilityLabel={s.down} disabled={n === undefined || (min !== undefined && n <= min)} onPress={() => change(field, -step)} padding={8} background="primary" cornerRadius={20}><Icon name={row ? "mdi:minus" : "mdi:chevron-down"} size={28} color="primary" /></Pressable>;
        return row ? (
          <HStack key={field} spacing={16}>{down}<Spacer />{big}<Spacer />{up}</HStack>
        ) : (
          <VStack key={field} spacing={4} align="center" fillWidth>{up}{big}{down}</VStack>
        );
      })}
      {modeGroups(config, e).filter((g) => g.list.length > 0 && !(g.hideWhenOff && e.state === "off")).map((g) => (
        <VStack key={g.type} spacing={6} align="leading">
          {lMode.headings !== false ? <Text style="caption" color="secondary">{g.title ?? s.title(g.type)}</Text> : null}
          <HStack spacing={6}>
            {g.list.map((m) => {
              const active = m.value === g.active;
              const iconOn = m.icon && lMode.icons !== false;
              const nameOn = m.name !== false && lMode.names !== false;
              return (
                <Pressable key={m.value} accessibilityLabel={s.mode(m.value)} onPress={() => setMode(g.type, m.value)} padding={8} cornerRadius={10} background={active ? "accent" : "off"} backgroundOpacity={active ? 1 : 0.2}>
                  <HStack spacing={4}>
                    {iconOn ? <Icon name={m.icon as string} size={16} color={active ? "#ffffff" : "secondary"} /> : null}
                    {nameOn ? <Text style="caption" weight="medium" lineLimit={1} color={active ? "#ffffff" : "secondary"}>{s.mode(typeof m.name === "string" ? m.name : m.value)}</Text> : null}
                  </HStack>
                </Pressable>
              );
            })}
          </HStack>
        </VStack>
      ))}
    </VStack>
  );
}

function FaultIcon({ fault }: { fault: Obj }) {
  const f = useEntity(str(fault.entity));
  const active = f.state === "on";
  if (!active && fault.hide_inactive === true) return null;
  return <Icon name={str(fault.icon) ?? entityIcon(f)} size={20} color={active ? "error" : "off"} />;
}

function CustomSensor({ spec, self, table, showLabel, decimals, now, s }: { spec: Obj; self: HassEntity; table: boolean; showLabel: boolean; decimals: number; now: number; s: Strings }) {
  const eid = str(spec.entity);
  const other = useEntity(eid);
  const src = eid ? other : self;
  const attr = str(spec.attribute);
  const raw = attr ? src.attributes[attr] : src.state;
  if (eid && other.state === "unavailable" && !Object.keys(other.attributes).length) return null;
  if (raw === undefined && !eid) return null;
  const name = str(spec.name) ?? (eid ? str(other.attributes.friendly_name) : undefined) ?? attr ?? eid ?? "";
  const dec = numOf(spec.decimals);
  let value: string;
  if (spec.type === "relativetime") {
    const t = Date.parse(String(raw));
    value = Number.isFinite(t) ? s.ago(now - t) : String(raw);
  } else {
    const n = numOf(raw);
    const u = typeof spec.unit === "string" ? spec.unit : !attr ? str(src.attributes.unit_of_measurement) ?? "" : "";
    const body = dec !== undefined && n !== undefined ? n.toFixed(dec) : String(raw ?? "");
    value = !attr && !eid ? body : `${body}${u ? ` ${u}`.replace(/^ ([°%])/, "$1") : ""}`;
  }
  return <Sensor label={name} value={value} table={table} showLabel={showLabel} icon={str(spec.icon)} />;
}
