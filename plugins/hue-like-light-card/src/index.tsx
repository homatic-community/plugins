import { useRef, useState } from "react";
import { HStack, Icon, Modal, Pressable, ScrollView, Slider, Spacer, Text, Toggle, VStack, entityIcon, useAction, useConfig, useEntities, useLocale, useService } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { averageColor, brightnessPct, colorOf, describe, fillText, hasBrightness, hsToHex, iconScale, isOn, lightsOf, rgbToHs, scenesOf, sceneTitle, supports, type Config, type SceneConf } from "./model.ts";
import { strings } from "./strings.ts";

const LIVE_MS = 200;
const dataOf = (v: unknown, key: string): string | undefined => (typeof v === "string" ? v : v && typeof v === "object" ? ((v as Record<string, unknown>)[key] as string | undefined) : undefined);

export default function HueLikeLightCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const readable = useEntities();
  const call = useService();
  const run = useAction();
  const [screen, setScreen] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const last = useRef(0);

  const byId: Record<string, HassEntity | undefined> = {};
  for (const e of readable) byId[e.entity_id] = e;
  const confs = lightsOf(config);
  const lights = confs.map((c) => byId[c.entity]).filter((e): e is HassEntity => !!e);
  const group = typeof config.groupEntity === "string" ? byId[config.groupEntity] : undefined;
  if (config.isVisible === false) return <VStack />;
  if (confs.length === 0 && !group) return <Text color="error">{s.noEntity}</Text>;

  const lit = lights.filter(isOn);
  const anyOn = lit.length > 0;
  const dimmable = lights.filter(hasBrightness);
  const avg = dimmable.filter(isOn);
  const percent = avg.length ? Math.round(avg.reduce((n, e) => n + brightnessPct(e), 0) / avg.length) : 0;
  const allowZero = config.allowZero === true;
  const minPct = allowZero ? 0 : 1;
  const shown = drag ?? Math.max(minPct, percent);

  const title = typeof config.title === "string" ? fillText(config.title, byId, undefined) : String(group?.attributes.friendly_name ?? confs[0]?.title ?? lights[0]?.attributes.friendly_name ?? confs[0]?.entity ?? "");
  const description = config.description === false ? ""
    : typeof config.description === "string" ? fillText(config.description, byId, lit.length) : describe(lit.length, lights.length, s);
  const icon = typeof config.icon === "string" && config.icon !== "" ? config.icon
    : lights.length === 1 ? entityIcon(lights[0]!) : lights.length === 2 ? "mdi:lightbulb-multiple" : lights.length > 2 ? "mdi:lightbulb-group" : "mdi:lightbulb";

  const defaultColor = colorOf(config.defaultColor, colorOf("warm", "#ffd18a"));
  const offColor = colorOf(config.offColor, "#666666");
  const color = anyOn ? averageColor(lit) ?? defaultColor : offColor;
  const bg = color.startsWith("#") ? color : "accent";

  const ids = (list: HassEntity[]) => list.map((e) => e.entity_id);
  const targets = (domain: "light" | "switch"): string[] => group && domain === "light" ? [group.entity_id] : ids(lights.filter((e) => e.entity_id.startsWith(`${domain}.`)));
  const send = (domain: string, service: string, entity_ids: string[], data: Record<string, JSONValue> = {}) => {
    if (entity_ids.length) call(domain, service, data, { entity_id: entity_ids }).catch(() => {});
  };
  const turn = (on: boolean) => { for (const d of ["light", "switch"] as const) send(d, on ? "turn_on" : "turn_off", targets(d)); };
  const setBrightness = (pct: number) => {
    const t = group ? [group.entity_id] : ids(dimmable);
    if (pct <= 0) send("light", "turn_off", t);
    else send("light", "turn_on", t, { brightness_pct: Math.round(pct) });
  };

  const sceneOn = (id: string | undefined) => { if (id) call("scene", "turn_on", {}, { entity_id: id }).catch(() => {}); };
  const moreInfo = (data: unknown) => {
    const id = dataOf(data, "entity") ?? group?.entity_id ?? lit[0]?.entity_id ?? lights[0]?.entity_id ?? confs[0]?.entity;
    if (id) run({ action: "more-info", entity: id }, id).catch(() => {});
  };
  const perform = (name: string, data: unknown, kind: "click" | "hold") => {
    const action = name === "default" ? (kind === "click" ? "hue-screen" : "more-info") : name;
    switch (action) {
      case "turn-on": turn(true); break;
      case "turn-off": turn(false); break;
      case "more-info": moreInfo(data); break;
      case "scene": sceneOn(dataOf(data, "scene")); break;
      case "hue-screen": setScreen(true); break;
      default: break; // none
    }
  };
  const click = () => perform(String((anyOn ? config.onClickAction : config.offClickAction) ?? "hue-screen"), anyOn ? config.onClickData : config.offClickData, "click");
  const hold = () => perform(String((anyOn ? config.onHoldAction : config.offHoldAction) ?? "more-info"), anyOn ? config.onHoldData : config.offHoldData, "hold");

  const activate = (sc: SceneConf) => {
    const [domain, service] = String(sc.activation ?? "scene.turn_on").split(".") as [string, string];
    call(domain, service, { ...(sc.activationData ?? {}) }, { entity_id: sc.entity }).catch(() => {});
  };

  const showSwitch = config.showSwitch !== false;
  const slider = config.slider !== "none" && dimmable.length > 0;
  const live = config.liveUpdate !== false;
  const onSlide = (v: number) => {
    setDrag(v);
    const now = Date.now();
    // While dragging the brightness is never 0 (the lights are turned off on release).
    if (live && v > 0 && now - last.current >= LIVE_MS) { last.current = now; setBrightness(v); }
  };

  const textColor = anyOn || true ? "primary" : "secondary";
  const scale = iconScale(config.iconSize);
  const unavailable = lights.length > 0 && lights.every((e) => e.state === "unavailable");

  return (
    <VStack spacing={8} fillWidth>
      <VStack spacing={10} padding={12} fillWidth background={bg} backgroundOpacity={anyOn ? 0.5 : 0.22} cornerRadius={16}>
        <HStack spacing={10} fillWidth>
          <Pressable accessibilityLabel={title} onPress={click} onLongPress={hold}>
            <HStack spacing={10}>
              <Icon name={icon} size={Math.min(64, Math.round(scale * 24))} color={anyOn ? "primary" : "secondary"} />
              <VStack spacing={2} align="leading">
                <Text weight="semibold" lineLimit={2} color={textColor}>{title}</Text>
                {description !== "" ? <Text style="caption" color="secondary" lineLimit={1}>{unavailable ? s.unavailable : description}</Text> : null}
              </VStack>
            </HStack>
          </Pressable>
          <Spacer />
          {showSwitch ? (
            <Toggle value={anyOn} disabled={unavailable} accessibilityLabel={title}
              onChange={({ value }) => { if (value && typeof config.switchOnScene === "string") sceneOn(config.switchOnScene); else turn(value); }} />
          ) : null}
        </HStack>
        {slider ? (
          <Slider fillWidth value={shown} min={minPct} max={100} step={1} thickness={28} color={anyOn ? "primary" : "secondary"} disabled={unavailable} accessibilityLabel={s.brightness}
            onChange={({ value }) => onSlide(value)}
            onEnd={({ value }) => { setDrag(null); setBrightness(value); }} />
        ) : null}
      </VStack>
      <Modal presented={screen} title={title} onDismiss={() => setScreen(false)}>
        <HueScreen config={config} s={s} title={title} lights={lights} dimmable={dimmable} byId={byId} percent={shown} minPct={minPct}
          onBrightness={onSlide} onBrightnessEnd={(v) => { setDrag(null); setBrightness(v); }}
          send={send} activate={activate} />
      </Modal>
    </VStack>
  );
}

interface ScreenProps {
  config: Config; s: ReturnType<typeof strings>; title: string; lights: HassEntity[]; dimmable: HassEntity[]; byId: Record<string, HassEntity | undefined>;
  percent: number; minPct: number; onBrightness(v: number): void; onBrightnessEnd(v: number): void;
  send(domain: string, service: string, ids: string[], data?: Record<string, JSONValue>): void; activate(sc: SceneConf): void;
}

/** The "Hue screen": brightness, colour, temperature and scenes in a sheet. */
function HueScreen({ config, s, title, lights, dimmable, byId, percent, minPct, onBrightness, onBrightnessEnd, send, activate }: ScreenProps) {
  const [hs, setHs] = useState<[number, number] | null>(null);
  const [kelvin, setKelvin] = useState<number | null>(null);
  const colorLights = lights.filter((e) => supports(e, "hs", "xy", "rgb", "rgbw", "rgbww"));
  const tempLights = lights.filter((e) => supports(e, "color_temp"));
  const first = colorLights[0];
  const attrHs: [number, number] = Array.isArray(first?.attributes.hs_color) ? [Number(first!.attributes.hs_color[0]), Number(first!.attributes.hs_color[1])]
    : Array.isArray(first?.attributes.rgb_color) ? rgbToHs(Number(first!.attributes.rgb_color[0]), Number(first!.attributes.rgb_color[1]), Number(first!.attributes.rgb_color[2])) : [0, 0];
  const curHs = hs ?? attrHs;
  const t0 = tempLights[0];
  const minK = Number(t0?.attributes.min_color_temp_kelvin ?? 2000), maxK = Number(t0?.attributes.max_color_temp_kelvin ?? 6500);
  const curK = kelvin ?? Number(t0?.attributes.color_temp_kelvin ?? minK);
  const scenes = scenesOf(config);
  const bg = colorOf(config.hueScreenBgColor, "#171717");
  const ids = (list: HassEntity[]) => list.map((e) => e.entity_id);
  const rows: SceneConf[][] = [[], []];
  scenes.forEach((sc, i) => rows[i % 2]!.push(sc));
  return (
    <VStack spacing={14} padding={16} align="leading" fillWidth background={bg.startsWith("#") ? bg : "accent"} backgroundOpacity={bg.startsWith("#") ? 1 : 0.2}>
      {dimmable.length > 0 ? (
        <VStack spacing={4} align="leading" fillWidth>
          <Text style="caption" color="secondary">{s.brightness}</Text>
          <Slider fillWidth value={percent} min={minPct} max={100} step={1} thickness={36} color="accent" accessibilityLabel={s.brightness} onChange={({ value }) => onBrightness(value)} onEnd={({ value }) => onBrightnessEnd(value)} />
        </VStack>
      ) : null}
      {tempLights.length > 0 ? (
        <VStack spacing={4} align="leading" fillWidth>
          <Text style="caption" color="secondary">{s.colorTemp}</Text>
          <Slider fillWidth value={Math.min(maxK, Math.max(minK, curK))} min={minK} max={maxK} step={50} trackStyle="colorTemperature" thickness={36} accessibilityLabel={s.colorTemp}
            onChange={({ value }) => setKelvin(value)} onEnd={({ value }) => { setKelvin(value); send("light", "turn_on", ids(tempLights), { color_temp_kelvin: Math.round(value) }); }} />
        </VStack>
      ) : null}
      {colorLights.length > 0 ? (
        <VStack spacing={10} align="leading" fillWidth>
          <VStack spacing={4} align="leading" fillWidth>
            <Text style="caption" color="secondary">{s.hue}</Text>
            <Slider fillWidth value={curHs[0]} min={0} max={360} step={1} trackStyle="hue" thickness={36} accessibilityLabel={s.hue}
              onChange={({ value }) => setHs([value, curHs[1]])} onEnd={({ value }) => { setHs([value, curHs[1]]); send("light", "turn_on", ids(colorLights), { hs_color: [value, curHs[1] || 100] }); }} />
          </VStack>
          <VStack spacing={4} align="leading" fillWidth>
            <Text style="caption" color="secondary">{s.saturation}</Text>
            <Slider fillWidth value={curHs[1]} min={0} max={100} step={1} trackStyle="gradient" gradient={["#ffffff", hsToHex(curHs[0], 100)]} thickness={36} accessibilityLabel={s.saturation}
              onChange={({ value }) => setHs([curHs[0], value])} onEnd={({ value }) => { setHs([curHs[0], value]); send("light", "turn_on", ids(colorLights), { hs_color: [curHs[0], value] }); }} />
          </VStack>
        </VStack>
      ) : null}
      <VStack spacing={6} align="leading" fillWidth>
        <Text style="caption" color="secondary">{s.scenes}</Text>
        {scenes.length === 0 ? <Text color="secondary">{s.noScenes}</Text> : (
          <ScrollView axis="horizontal" spacing={8} showsIndicators={false}>
            {rows[0]!.map((_, c) => (
              <VStack key={c} spacing={8}>
                {[rows[0]![c], rows[1]![c]].map((sc) => (sc ? <SceneButton key={sc.entity} sc={sc} e={byId[sc.entity]} title={title} activate={activate} /> : null))}
              </VStack>
            ))}
          </ScrollView>
        )}
      </VStack>
    </VStack>
  );
}

function SceneButton({ sc, e, title, activate }: { sc: SceneConf; e: HassEntity | undefined; title: string; activate(sc: SceneConf): void }) {
  const color = colorOf(sc.color, "#b8860b");
  const icon = sc.icon === "" ? undefined : sc.icon ?? (typeof e?.attributes.icon === "string" ? e.attributes.icon : "mdi:palette");
  const name = sceneTitle(sc, e, title);
  return (
    <Pressable accessibilityLabel={name} onPress={() => activate(sc)}>
      <HStack spacing={8} padding={10} width={150} cornerRadius={12} background={color.startsWith("#") ? color : "accent"} backgroundOpacity={0.35}>
        {icon ? <Icon name={icon} size={20} color="primary" /> : null}
        <Text lineLimit={2} size={14}>{name}</Text>
      </HStack>
    </Pressable>
  );
}
