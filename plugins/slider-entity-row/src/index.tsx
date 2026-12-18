import { useState } from "react";
import { HStack, Icon, Image, Pressable, Slider, Text, Toggle, VStack, entityIcon, useAction, useConfig, useEntity, useLayout, useLocale, useNow, useService, type ActionConfig, type JSONValue } from "@homatic/sdk";
import { DOMAINS, actionOf, active, clock, controllerFor, domainOf, secondaryInfo, snap, timerRemaining, type Call, type Config, type Controller } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

export default function SliderEntityRow() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const layout = useLayout();
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const isTimer = id !== undefined && domainOf(id) === "timer";
  const now = useNow(isTimer ? 1000 : 60_000);
  const run = useAction();
  const call = useService();
  const [pending, setPending] = useState<number | null>(null);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if ((config.attribute as string) === "color_temp_mired") return <Text color="error">{s.attributeRemoved}</Text>;
  if (!DOMAINS.includes(domainOf(id))) return <Text color="error">{s.unsupported(domainOf(id))}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  let ctrl = controllerFor(e, config, s)!;
  if (isTimer) {
    const left = timerRemaining(e, now);
    ctrl = { ...ctrl, value: left, text: e.state === "active" ? clock(left) : s.off };
  }
  const unavailable = e.state === "unavailable";
  const hideWhenOff = config.hide_when_off === true && ctrl.isOff;
  const showSlider = !unavailable && ctrl.hasSlider && !hideWhenOff;
  const showToggle = config.toggle === true && ctrl.toggle !== null;
  const full = config.full_row === true;
  // Unset `hide_state`: the value goes when the row is narrow (the original's thresholds: 335 px, 180 px for a full row).
  const narrow = layout.width <= (full ? 180 : 335);
  const showValue = showToggle ? false : config.hide_state === true ? false : config.hide_state === false ? true : !hideWhenOff && !narrow;
  if (full && hideWhenOff) return <VStack />;

  const fire = (calls: Call[]) => { for (const c of calls) call(c.domain, c.service, c.data, { entity_id: id }).catch(() => {}); };
  const name = typeof config.name === "string" ? config.name : String(e.attributes.friendly_name ?? id);
  const icon = typeof config.icon === "string" ? config.icon : entityIcon(e);
  const iconNode = typeof config.image === "string" && /^\/local\//.test(config.image)
    ? <Image path={config.image} width={28} height={28} cornerRadius={14} contentMode="fill" />
    : <Icon name={icon} size={24} color={unavailable ? "off" : config.state_color === true && active(e) ? "accent" : "secondary"} />;

  const max = ctrl.max > ctrl.min ? ctrl.max : ctrl.min + 1;
  const step = typeof config.step === "number" && config.step > 0 ? config.step : ctrl.step;
  const lo = typeof config.min === "number" ? config.min : ctrl.min;
  const hi = typeof config.max === "number" ? config.max : max;
  const shown = pending ?? snap(Math.min(Math.max(ctrl.value, lo), hi), step);
  const track = config.colorize === true ? ctrl.track : undefined;
  const slider = showSlider && (
    <Slider
      value={shown} min={lo} max={hi > lo ? hi : lo + 1} step={step} accessibilityLabel={name}
      fillWidth
      {...(track ? { trackStyle: track.style, ...(track.gradient ? { gradient: track.gradient } : {}) } : { color: "accent" as const })}
      onChange={({ value }) => setPending(value)}
      onEnd={({ value }) => { fire(ctrl.calls(value)); setPending(null); }}
    />
  );
  const value = showValue && <Text color="secondary" monospacedDigit lineLimit={1}>{unavailable ? s.unavailable : pending !== null ? shownText(ctrl, pending) : ctrl.text}</Text>;
  const toggle = showToggle && <Toggles ctrl={ctrl} e={e} s={s} fire={fire} name={name} />;
  const body = <HStack spacing={8} fillWidth>{slider}{value}{toggle}</HStack>;

  if (full) {
    return config.show_icon === true ? <HStack spacing={10}>{iconNode}{body}</HStack> : body;
  }
  const tap = actionOf(config.tap_action, { action: "more-info" });
  const hold = actionOf(config.hold_action);
  const double = actionOf(config.double_tap_action);
  const go = (a: ActionConfig) => () => { run(a, id).catch(() => {}); };
  const second = secondaryInfo(config.secondary_info, e, now, language);
  return (
    <HStack spacing={10}>
      <Pressable
        accessibilityLabel={name}
        {...(tap ? { onPress: go(tap) } : {})}
        {...(hold ? { onLongPress: go(hold) } : {})}
        {...(double ? { onDoubleTap: go(double) } : {})}
      >
        <HStack spacing={10}>
          {iconNode}
          <VStack spacing={2} align="leading">
            <Text lineLimit={config.grow === true ? 1 : 2}>{name}</Text>
            {second !== "" && <Text style="caption" color="secondary" lineLimit={1}>{second}</Text>}
          </VStack>
        </HStack>
      </Pressable>
      {body}
    </HStack>
  );
}

/** The text for a value being dragged. */
function shownText(ctrl: Controller, v: number): string {
  return ctrl.text.replace(/-?\d+(\.\d+)?/, String(v));
}

function Toggles({ ctrl, e, s, fire, name }: { ctrl: Controller; e: ReturnType<typeof useEntity>; s: Strings; fire: (c: Call[]) => void; name: string }) {
  const d = domainOf(e.entity_id);
  const id = e.entity_id;
  if (ctrl.toggle === "switch") {
    return <Toggle value={!ctrl.isOff && e.state !== "off"} accessibilityLabel={name}
      onChange={({ value }) => fire([{ domain: d, service: value ? "turn_on" : "turn_off", data: { entity_id: id } }])} />;
  }
  if (ctrl.toggle === "mute") {
    const muted = e.attributes.is_volume_muted === true;
    return (
      <Pressable onPress={() => fire([{ domain: "media_player", service: "volume_mute", data: { entity_id: id, is_volume_muted: !muted } }])} accessibilityLabel={muted ? s.unmute : s.mute}>
        <Icon name={muted ? "mdi:volume-off" : "mdi:volume-high"} size={24} color="secondary" />
      </Pressable>
    );
  }
  const cover = (service: string, label: string, icon: string) => (
    <Pressable key={service} onPress={() => fire([{ domain: "cover", service, data: { entity_id: id } }])} accessibilityLabel={label}><Icon name={icon} size={22} color="secondary" /></Pressable>
  );
  return <HStack spacing={4}>{cover("open_cover", s.openCover, "mdi:arrow-up")}{cover("stop_cover", s.stopCover, "mdi:stop")}{cover("close_cover", s.closeCover, "mdi:arrow-down")}</HStack>;
}
