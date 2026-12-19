import { HStack, Icon, Image, Pressable, Slider, Spacer, Text, VStack, ZStack, entityIcon, useAction, useAreas, useConfig, useEntities, useLocale, useService } from "@homatic/sdk";
import type { ColorValue, HassEntity, JSONValue } from "@homatic/sdk";
import { useState } from "react";
import type { ReactElement } from "react";
import { average, bool, colour, compare, firingAlarm, isObj, isOn, list, num, resolveRule, round1, str, valueOf, type Obj } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const AVERAGED = ["temperature", "humidity", "illuminance"];
const TOTALED = ["power", "energy", "current", "gas", "water", "voltage"];
const UNIT_ICON: Record<string, string> = { temperature: "mdi:thermometer", humidity: "mdi:water-percent", illuminance: "mdi:brightness-5", power: "mdi:flash", energy: "mdi:lightning-bolt", co2: "mdi:molecule-co2" };

interface EntCfg { id: string; cfg: Obj }
const entCfg = (v: unknown): EntCfg | undefined => (typeof v === "string" ? { id: v, cfg: {} } : isObj(v) && str(v.entity_id ?? v.entity) ? { id: String(v.entity_id ?? v.entity), cfg: v } : undefined);

export default function RoomSummaryCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language } = useLocale();
  const s: Strings = strings(language);
  const run = useAction();
  const call = useService();
  const all = useEntities();
  const areas = useAreas();
  const [failed, setFailed] = useState<string | undefined>();
  const [slide, setSlide] = useState<number | undefined>();

  const areaId = str(cfg.area);
  if (!areaId) return <Box title={s.noArea} text={s.noAreaHint} />;
  const features = list(cfg.features);
  const has = (f: string) => features.includes(f);
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const get = (id: string) => byId.get(id);
  const area = (areas.data?.areas ?? []).find((a) => a.area_id === areaId || a.name.toLowerCase() === areaId.toLowerCase());
  const inArea = (area?.entities ?? []).map(get).filter((e): e is HassEntity => !!e);
  const act = (a: unknown, id?: string) => { if (isObj(a) && str(a.action) && a.action !== "none") run(a as never, str(a.entity) ?? id).catch((e: { code?: string }) => setFailed(e.code ?? "EFAILED")); };

  // main entity and entity list
  const mainCfg = has("ignore_entity") ? undefined : entCfg(cfg.entity);
  const defLight = [`light.${areaId}_light`, `light.${areaId}`].find((id) => get(id)) ?? undefined;
  const mainId = mainCfg?.id ?? defLight;
  const main = mainId ? get(mainId) : undefined;
  const mainOpts = mainCfg?.cfg ?? {};
  const listed = (Array.isArray(cfg.entities) ? cfg.entities : []).map(entCfg).filter((e): e is EntCfg => !!e);
  const defaults: EntCfg[] = has("exclude_default_entities") ? [] : ([defLight, [`switch.${areaId}_fan`, `fan.${areaId}`].find((id) => get(id))].filter(Boolean) as string[]).filter((id) => id !== mainId).map((id) => ({ id, cfg: {} }));
  const entities = [...(listed.length || has("exclude_default_entities") ? listed : defaults)].filter((e) => get(e.id) || has("sticky_entities")).slice(0, 12);

  // sensors
  const sensorCfg = (Array.isArray(cfg.sensors) ? cfg.sensors : []).map(entCfg).filter((e): e is EntCfg => !!e);
  const classes = list(cfg.sensor_classes).length ? list(cfg.sensor_classes) : AVERAGED;
  const sensorParts: { key: string; icon: string; text: string; color?: ColorValue; id?: string }[] = [];
  if (sensorCfg.length) {
    for (const sc of sensorCfg) {
      const e = get(sc.id);
      if (!e) continue;
      const r = resolveRule(e, sc.cfg);
      const unit = typeof e.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "";
      const value = str(sc.cfg.attribute) ? String(e.attributes[String(sc.cfg.attribute)] ?? "") : e.state;
      sensorParts.push({ key: sc.id, id: sc.id, icon: r?.icon ?? str(sc.cfg.icon) ?? entityIcon(e), text: r?.label ?? str(sc.cfg.label) ?? `${value}${unit ? (unit.startsWith("°") || unit === "%" ? "" : " ") + unit : ""}`, color: r?.color });
    }
  } else {
    for (const cl of classes) {
      const es = inArea.filter((e) => e.entity_id.startsWith("sensor.") && e.attributes.device_class === cl);
      const v = average(es, TOTALED.includes(cl));
      if (v === undefined) continue;
      const unit = typeof es[0].attributes.unit_of_measurement === "string" ? es[0].attributes.unit_of_measurement : "";
      sensorParts.push({ key: cl, icon: UNIT_ICON[cl] ?? "mdi:eye", text: `${round1(v)}${unit.startsWith("°") || unit === "%" ? unit : unit ? ` ${unit}` : ""}` });
    }
  }

  // climate thresholds -> border colour
  const th = isObj(cfg.thresholds) ? cfg.thresholds : { temperature: 80, humidity: 60 };
  const avgOf = (cl: string) => average(inArea.filter((e) => e.entity_id.startsWith("sensor.") && e.attributes.device_class === cl));
  let climateColor: ColorValue | undefined;
  for (const [key, def] of [["temperature", "error"], ["humidity", "accent"]] as const) {
    const raw = th[key];
    const items = (Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]);
    for (const it of items) {
      const o: Obj = isObj(it) ? it : { value: it };
      const sensor = str(o.entity_id) ? get(String(o.entity_id)) : undefined;
      const v = sensor ? Number(sensor.state) : avgOf(key);
      const target = typeof o.value === "string" && get(o.value) ? Number(get(o.value)!.state) : num(o.value, key === "temperature" ? 80 : 60);
      if (v !== undefined && Number.isFinite(v) && compare(v, str(o.operator) ?? "gt", target)) climateColor = climateColor ?? colour(o.color) ?? def;
    }
  }
  if (has("skip_climate_styles") || cfg.thresholds === undefined && sensorParts.length === 0) climateColor = has("skip_climate_styles") ? undefined : climateColor;

  // alarms, problems, lights
  const alarm = firingAlarm(cfg.alarms, get);
  const problems = inArea.filter((e) => e.entity_id.startsWith("binary_sensor.") && e.attributes.device_class === "problem" && isOn(e)).length;
  const lights = (list(cfg.lights).length ? list(cfg.lights).map(get).filter((e): e is HassEntity => !!e) : inArea.filter((e) => e.entity_id.startsWith("light.")));
  const anyLightOn = has("multi_light_background") && lights.some(isOn);

  const name = str(cfg.area_name) ?? area?.name ?? areaId;
  const mainRule = main ? resolveRule(main, mainOpts) : undefined;
  const mainOn = main ? isOn(main) : false;
  const iconColor: ColorValue = alarm?.color ?? mainRule?.color ?? (mainOn && !has("skip_entity_styles") ? colour(mainOpts.on_color) ?? "on" : colour(mainOpts.off_color) ?? "secondary");
  const roomIcon = alarm?.icon ?? mainRule?.icon ?? str(mainOpts.icon) ?? str(cfg.icon) ?? (main ? entityIcon(main) : area?.icon ?? "mdi:home");
  const opacity = ({ medium: 0.85, high_visibility: 1 } as Record<string, number>)[str(cfg.icon_opacity_preset) ?? ""] ?? 0.7;
  const tint: ColorValue | undefined = alarm ? alarm.color : anyLightOn || (mainOn && !has("skip_entity_styles") && main?.entity_id.startsWith("light.")) ? "on" : undefined;
  const bg = isObj(cfg.background) ? cfg.background : {};
  const bgOptions = list(bg.options);
  const imagePath = str(bg.image) && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(String(bg.image)) ? String(bg.image) : undefined;
  const imageEntity = str(bg.image_entity) && get(String(bg.image_entity)) ? String(bg.image_entity) : undefined;
  const bgOpacity = typeof bg.opacity === "string" && get(bg.opacity) ? clamp(Number(get(bg.opacity)!.state) / 100, 0, 1) : clamp(num(bg.opacity, 30) / 100, 0, 1);
  const showImage = !bgOptions.includes("disable") && (imagePath || imageEntity);

  const roomIconEl = bool(cfg.hide_room_icon, false) || has("hide_room_icon") ? null : (
    <Pressable onPress={() => act(alarm?.tap ?? mainOpts.tap_action ?? (main ? { action: "toggle" } : undefined), mainId)} onLongPress={() => act(mainOpts.hold_action ?? { action: "more-info" }, mainId)} onDoubleTap={() => act(mainOpts.double_tap_action, mainId)} accessibilityLabel={name}>
      <Icon name={roomIcon} size={alarm?.fullCard ? 64 : 40} color={iconColor} opacity={opacity} padding={8} background={iconColor} backgroundOpacity={mainOn || alarm ? 0.18 : 0.08} cornerRadius={20} />
    </Pressable>
  );

  const sensorLine = has("hide_climate_label") ? null : sensorParts.length ? (
    <HStack spacing={8} align="center">
      {sensorParts.map((p) => (
        <HStack key={p.key} spacing={3} align="center">
          {has("hide_sensor_icons") ? null : <Icon name={p.icon} size={13} color={p.color ?? "secondary"} />}
          {has("hide_sensor_labels") && !has("hide_sensor_icons") ? null : <Text size={13} color={p.color ?? "secondary"}>{p.text}</Text>}
        </HStack>
      ))}
    </HStack>
  ) : null;
  const stats = has("hide_area_stats") ? null : <Text size={11} color="secondary">{[s.entities(inArea.length), problems ? s.problems(problems) : ""].filter(Boolean).join(" · ")}</Text>;
  const layout = str(cfg.sensor_layout) ?? "default";

  const info = (
    <Pressable onPress={() => act(isObj(cfg.actions) ? cfg.actions.tap_action : undefined)} onLongPress={() => act(isObj(cfg.actions) ? cfg.actions.hold_action : undefined)} onDoubleTap={() => act(isObj(cfg.actions) ? cfg.actions.double_tap_action : undefined)} accessibilityLabel={`${name} info`}>
      <VStack spacing={2} align="leading" fillWidth>
        <HStack spacing={6} align="center">
          <Text style="headline" color={mainRule?.titleColor ?? "primary"} lineLimit={1}>{name}</Text>
          {problems > 0 ? <Icon name="mdi:alert-circle" size={16} color="warning" /> : null}
        </HStack>
        {layout === "default" ? sensorLine : null}
        {layout === "stacked" ? <VStack spacing={1} align="leading">{sensorParts.map((p) => <Text key={p.key} size={13} color="secondary">{p.text}</Text>)}</VStack> : null}
        {stats}
      </VStack>
    </Pressable>
  );

  // entity tiles
  const tiles: ReactElement[] = entities.map((ec) => {
    const e = get(ec.id);
    const r = e ? resolveRule(e, ec.cfg) : undefined;
    const on = e ? isOn(e) : false;
    const col: ColorValue = r?.color ?? (on ? colour(ec.cfg.on_color) ?? "on" : colour(ec.cfg.off_color) ?? "secondary");
    const feat = list(ec.cfg.features);
    const pic = e && typeof e.attributes.entity_picture === "string" && !feat.includes("use_entity_icon") && !str(ec.cfg.icon);
    const label = r?.label ?? str(ec.cfg.label);
    const showState = feat.includes("show_state") && e;
    const attr = str(ec.cfg.attribute) ?? (Array.isArray(ec.cfg.attribute) ? String((ec.cfg.attribute as unknown[])[0]) : undefined);
    const stateText = e ? (attr ? String(e.attributes[attr] ?? "") : e.state) : "";
    const hideZero = feat.includes("hide_zero_attribute_domains") && !on && Number(stateText) === 0;
    return (
      <Pressable key={ec.id} onPress={() => act(ec.cfg.tap_action ?? { action: "toggle" }, ec.id)} onLongPress={() => act(ec.cfg.hold_action ?? { action: "more-info" }, ec.id)} onDoubleTap={() => act(ec.cfg.double_tap_action, ec.id)} accessibilityLabel={String(e?.attributes.friendly_name ?? ec.id)}>
        <VStack spacing={1} align="center" width={64}>
          <ZStack align="topTrailing">
            {pic ? <VStack width={36} height={36} cornerRadius={18}><Image entity={ec.id} contentMode="fill" width={36} height={36} cornerRadius={18} /></VStack> : <Icon name={r?.icon ?? str(ec.cfg.icon) ?? (e ? entityIcon(e) : "mdi:help-circle")} size={22} color={col} padding={6} background={col} backgroundOpacity={on ? 0.2 : 0.08} cornerRadius={16} />}
            {Array.isArray(ec.cfg.badges) && ec.cfg.badges.length ? <Badge cfg={ec.cfg.badges.find(isObj)} e={e} /> : null}
          </ZStack>
          {has("show_entity_labels") || label ? <Text size={10} color="secondary" lineLimit={2} alignment="center">{label ?? String(e?.attributes.friendly_name ?? ec.id)}</Text> : null}
          {showState && !hideZero ? <Text size={10} color="secondary" lineLimit={1}>{stateText}</Text> : null}
        </VStack>
      </Pressable>
    );
  });
  const rows: ReactElement[][] = [];
  for (let i = 0; i < tiles.length; i += 4) rows.push(tiles.slice(i, i + 4));

  const slider = has("slider") && entities[0] && entities[0].id.startsWith("light.") ? get(entities[0].id) : undefined;
  const sliderRow = slider && !(list(cfg.slider && isObj(cfg.slider) ? (cfg.slider as Obj).hide_when : []).includes(slider.state)) ? (
    <Slider value={slide ?? Math.round((num(slider.attributes.brightness, 0) / 255) * 100)} min={0} max={100} step={1} color="accent" thickness={isObj(cfg.slider) && (cfg.slider as Obj).style === "ha" ? 8 : 22}
      onChange={(v: { value: number }) => setSlide(v.value)}
      onEnd={(v: { value: number }) => { setSlide(undefined); (v.value === 0 ? call("light", "turn_off", {}, { entity_id: slider.entity_id }) : call("light", "turn_on", { brightness_pct: v.value }, { entity_id: slider.entity_id })).catch((e: { code?: string }) => setFailed(e.code ?? "EFAILED")); }} />
  ) : null;

  const content = (
    <VStack spacing={8} align="leading" fillWidth padding={12} cornerRadius={16} background={tint ?? "secondary"} backgroundOpacity={tint ? 0.14 : 0.08} {...(alarm ? { borderColor: alarm.color, borderWidth: 2 } : climateColor ? { borderColor: climateColor, borderWidth: 1 } : {})}>
      {alarm?.fullCard ? <HStack align="center"><Spacer />{roomIconEl}<Spacer /></HStack> : (
        <>
          <HStack spacing={10} align="center" fillWidth>
            {roomIconEl}
            {info}
            <Spacer />
          </HStack>
          {layout === "bottom" ? sensorLine : null}
          {sliderRow}
          {rows.map((r, i) => <HStack key={i} spacing={6} align="top">{r}</HStack>)}
        </>
      )}
      {failed ? <Text size={12} color="error">{s.failed(failed)}</Text> : null}
    </VStack>
  );
  const framed = showImage ? (
    <VStack spacing={6} align="leading" fillWidth>
      <VStack fillWidth height={72} cornerRadius={16}>
        {imageEntity ? <Image entity={imageEntity} contentMode="fill" fillWidth height={72} opacity={bgOpacity} cornerRadius={16} /> : <Image path={imagePath!} contentMode="fill" fillWidth height={72} opacity={bgOpacity} cornerRadius={16} />}
      </VStack>
      {content}
    </VStack>
  ) : content;
  return has("full_card_actions") && isObj(cfg.actions)
    ? <Pressable onPress={() => act((cfg.actions as Obj).tap_action)} onLongPress={() => act((cfg.actions as Obj).hold_action)} onDoubleTap={() => act((cfg.actions as Obj).double_tap_action)} accessibilityLabel={name}>{framed}</Pressable>
    : framed;
}

function Badge({ cfg, e }: { cfg: unknown; e?: HassEntity }) {
  const b = isObj(cfg) ? cfg : {};
  const states = (Array.isArray(b.states) ? b.states : []).filter(isObj);
  const hit = e ? states.find((r) => String(valueOf(e, str(r.attribute))) === String(r.state)) : undefined;
  if (!hit && b.mode !== "show_always" && !(b.label && b.mode === undefined)) return null;
  const icon = str(hit?.icon) ?? str(b.icon);
  const label = str(hit?.label) ?? str(b.label);
  return label ? <Text size={9} weight="bold" background={colour(hit?.icon_color) ?? "accent"} backgroundOpacity={0.9} cornerRadius={6} padding={2}>{label}</Text>
    : <Icon name={icon ?? "mdi:circle"} size={10} color={colour(hit?.icon_color) ?? "accent"} />;
}

function Box({ title, text }: { title: string; text: string }) {
  return (<VStack spacing={4} align="leading" padding={12} background="warning" cornerRadius={12}><Text weight="semibold" color="warning">{title}</Text><Text style="subheadline" color="secondary">{text}</Text></VStack>);
}
