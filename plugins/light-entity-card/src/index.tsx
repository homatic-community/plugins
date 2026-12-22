import { useState } from "react";
import { HStack, Icon, Picker, Slider, Spacer, Text, Toggle, VStack, entityIcon, useAreas, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { DEFAULTS, ENTITY_DOMAINS, hasFeature, isOn, mdi, percentOf, tempScale, whiteData, whiteValue, type Config, type NamePart } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

function HeaderName({ parts, e }: { parts: NamePart[]; e: HassEntity }) {
  const { data } = useAreas();
  const area = data?.areas.find((a) => a.entities.includes(e.entity_id));
  const floor = area ? data?.floors.find((f) => f.floor_id === area.floor_id) : undefined;
  const text = parts
    .map((p) => (p.type === "text" ? p.text : p.type === "entity" ? String(e.attributes.friendly_name ?? "") : p.type === "area" ? area?.name : p.type === "floor" ? floor?.name : undefined))
    .filter((t): t is string => !!t).join(" ");
  return <Text style="headline" lineLimit={1}>{text || String(e.attributes.friendly_name ?? e.entity_id)}</Text>;
}

export default function LightEntityCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const listId = typeof config.effects_list === "string" ? config.effects_list : undefined;
  const listEntity = useEntity(listId);
  const call = useService();
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [hs, setHs] = useState<[number, number] | null>(null);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!ENTITY_DOMAINS.includes(id.split(".")[0]!) || (e.state === "unavailable" && Object.keys(e.attributes).length === 0)) return <Text color="error">{s.invalid(id)}</Text>;

  const a = e.attributes as Record<string, unknown>;
  const domain = id.split(".")[0]!;
  const transition = parseFloat(String(config.transition)) || 0;
  const unavailable = e.state === "unavailable";
  const compact = config.shorten_cards === true || config.group === true;
  const icons = { ...DEFAULTS, ...Object.fromEntries(["brightness_icon", "white_icon", "warm_white_icon", "temperature_icon", "speed_icon", "intensity_icon"].filter((k) => typeof config[k] === "string" && config[k] !== "").map((k) => [k, config[k] as string])) };

  const update = (data: Record<string, JSONValue>, service = "turn_on") => {
    const t = transition > 0 && domain === "light" && service === "turn_on" ? { transition } : {};
    call(domain, service, { ...data, ...t }, { entity_id: id }).catch(() => {});
  };
  const show = (name: string) => hasFeature(name, e, config);
  const showPct = (kind?: "brightness" | "color_temp"): boolean => {
    if (kind === "brightness" && config.show_brightness_percent !== undefined) return config.show_brightness_percent === true;
    if (kind === "color_temp" && config.show_color_temp_percent !== undefined) return config.show_color_temp_percent === true;
    if (kind === "color_temp" && config.color_temp_in_kelvin) return true;
    return config.show_slider_percent === true;
  };

  /** One slider row: icon, slider, optional label. */
  const row = (key: string, label: string, icon: string, value: number, min: number, max: number, onEnd: (v: number) => void, pct: string | null, extra: Record<string, unknown> = {}) => (
    <HStack key={key} spacing={8} fillWidth>
      <Icon name={mdi(icon)} size={22} color="secondary" />
      <Slider fillWidth value={draft[key] ?? value} min={min} max={max} step={1} thickness={28} color="accent" accessibilityLabel={label} disabled={unavailable} {...extra}
        onChange={({ value: v }) => setDraft((d) => ({ ...d, [key]: v }))}
        onEnd={({ value: v }) => { setDraft((d) => { const n = { ...d }; delete n[key]; return n; }); onEnd(Math.round(v)); }} />
      {pct !== null ? <Text style="caption" color="secondary" monospacedDigit>{pct}</Text> : null}
    </HStack>
  );
  const raw255 = (key: "brightness" | "speed" | "intensity", label: string, icon: string, kind?: "brightness") =>
    row(key, label, icon, Number(a[key] ?? 0) || 0, 1, 255, (v) => { if (Math.round(Number(a[key])) !== v) update({ [key]: v }); },
      showPct(kind) ? `${percentOf(draft[key] ?? a[key], 0, 254)}%` : null);

  const sliders: (JSX.Element | null)[] = [];
  if (config.brightness !== false && show("brightness")) sliders.push(raw255("brightness", s.brightness, icons.brightness_icon, "brightness"));
  if (config.speed !== false && show("speed")) sliders.push(raw255("speed", s.speed, icons.speed_icon));
  if (config.intensity !== false && show("intensity")) sliders.push(raw255("intensity", s.intensity, icons.intensity_icon));
  if (config.color_temp !== false && show("colorTemp")) {
    const t = tempScale(e);
    if (t) {
      const midpoint = Math.round((t.minK + t.maxK) / 2);
      if (config.color_temp_in_kelvin === true) {
        const v = t.current ?? midpoint;
        sliders.push(row("color_temp", s.colorTemp, icons.temperature_icon, v, t.minK, t.maxK, (k) => {
          if (k === t.current) return;
          update(t.usesKelvin ? { color_temp_kelvin: k } : { color_temp: Math.round(1e6 / k) });
        }, showPct("color_temp") ? `${Math.round(draft.color_temp ?? v)}K` : null, { trackStyle: "colorTemperature" }));
      } else {
        const cur = t.current ? Math.round(1e6 / t.current) : null;
        const range = t.maxM - t.minM;
        const pctValue = range > 0 && cur !== null ? Math.round(((cur - t.minM) / range) * 100) : 50;
        sliders.push(row("color_temp", s.colorTemp, icons.temperature_icon, pctValue, 0, 100, (p) => {
          if (range <= 0) return;
          const mired = Math.round(t.minM + (p / 100) * range);
          if (t.usesKelvin) { const k = Math.round(1e6 / mired); if (k !== t.current) update({ color_temp_kelvin: k }); }
          else if (mired !== Math.round(Number(a.color_temp))) update({ color_temp: mired });
        }, showPct("color_temp") ? `${Math.round(draft.color_temp ?? pctValue)}%` : null, { trackStyle: "colorTemperature" }));
      }
    }
  }
  if (config.white_value !== false && show("whiteValue")) {
    const w = whiteValue(a, 3);
    sliders.push(row("white", s.white, icons.white_icon, w, 0, 255, (v) => update(whiteData(e, 3, v) as Record<string, JSONValue>), showPct() ? `${percentOf(draft.white ?? w, 0, 254)}%` : null));
  }
  if (config.warm_white_value !== false && show("warmWhiteValue")) {
    const w = whiteValue(a, 4);
    sliders.push(row("warm_white", s.warmWhite, icons.warm_white_icon, w, 0, 255, (v) => update(whiteData(e, 4, v) as Record<string, JSONValue>), showPct() ? `${percentOf(draft.warm_white ?? w, 0, 254)}%` : null));
  }

  // Colour wheel: hue and saturation sliders.
  let color: JSX.Element | null = null;
  if (config.color_picker !== false && show("color")) {
    const base: [number, number] = Array.isArray(a.hs_color) ? [Number(a.hs_color[0]), Number(a.hs_color[1])] : [0, 0];
    const cur = hs ?? base;
    color = (
      <VStack key="color" spacing={6} fillWidth>
        <HStack spacing={8} fillWidth>
          <Icon name="mdi:palette" size={22} color="secondary" />
          <Slider fillWidth value={cur[0]} min={0} max={360} step={1} trackStyle="hue" thickness={28} accessibilityLabel={s.hue} disabled={unavailable}
            onChange={({ value }) => setHs([value, cur[1]])} onEnd={({ value }) => { setHs(null); update({ hs_color: [Math.round(value), cur[1]] }); }} />
        </HStack>
        <HStack spacing={8} fillWidth>
          <Icon name="mdi:circle-opacity" size={22} color="secondary" />
          <Slider fillWidth value={cur[1]} min={0} max={100} step={1} trackStyle="gradient" gradient={["#ffffff", "#ff0000"]} thickness={28} accessibilityLabel={s.saturation} disabled={unavailable}
            onChange={({ value }) => setHs([cur[0], value])} onEnd={({ value }) => { setHs(null); update({ hs_color: [cur[0], Math.round(value)] }); }} />
        </HStack>
      </VStack>
    );
  }

  // Effects: the entity's list, a custom list, or an input_select entity's options.
  let effects: JSX.Element | null = null;
  if (config.effects_list !== false && (config.persist_features === true || isOn(e))) {
    let list: string[] = Array.isArray(a.effect_list) ? a.effect_list.map(String) : [];
    let ok = true;
    if (Array.isArray(config.effects_list)) list = config.effects_list.map(String);
    else if (listId && listEntity.state !== "unavailable") list = Array.isArray(listEntity.attributes.options) ? listEntity.attributes.options.map(String) : [];
    else if (!show("effectList")) ok = false;
    if (ok && list.length > 0) {
      const current = typeof a.effect === "string" ? a.effect : "";
      effects = (
        <HStack key="effects" spacing={8} fillWidth>
          <Text color="secondary">{s.effect}</Text>
          <Picker value={list.includes(current) ? current : ""} accessibilityLabel={s.effect}
            options={[...(list.includes(current) ? [] : [{ value: "", label: "…" }]), ...list.slice(0, 50).map((x) => ({ value: x.slice(0, 64), label: x.slice(0, 100) }))]}
            onChange={({ value }) => { if (value) update({ effect: list.find((x) => x.slice(0, 64) === value) ?? value }); }} />
        </HStack>
      );
    }
  }

  const header = config.hide_header === true ? null : (
    <HStack spacing={8} fillWidth>
      {config.show_header_icon === true ? <Icon name={entityIcon(e)} size={24} color={isOn(e) ? "on" : "secondary"} /> : null}
      {Array.isArray(config.header) || (config.header && typeof config.header === "object")
        ? <HeaderName parts={(Array.isArray(config.header) ? config.header : [config.header]) as NamePart[]} e={e} />
        : <Text style="headline" lineLimit={1}>{typeof config.header === "string" && config.header !== "" ? config.header : String(e.attributes.friendly_name ?? id)}</Text>}
      <Spacer />
      <Toggle value={isOn(e)} disabled={unavailable} accessibilityLabel={String(e.attributes.friendly_name ?? id)}
        onChange={() => update({}, isOn(e) ? "turn_off" : "turn_on")} />
    </HStack>
  );

  return (
    <VStack spacing={compact ? 4 : 10} fillWidth>
      {header}
      {unavailable ? <Text style="caption" color="secondary">{s.unavailable}</Text> : null}
      {sliders}
      {color}
      {effects}
    </VStack>
  );
}
