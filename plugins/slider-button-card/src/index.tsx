import { useState } from "react";
import { HStack, Icon, Image, Pressable, Slider, Spacer, Text, Toggle, VStack, ZStack, entityIcon, stateActive, useAction, useAreas, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import { DOMAINS, controllerFor, domainOf, isOffState, nativeOf, sliderOpts, valueOf, vertical, type Call, type Config, type NamePart } from "./model.ts";
import { strings } from "./strings.ts";

const asAction = (a: unknown, fallback: ActionConfig): ActionConfig | undefined => {
  if (typeof a === "object" && a !== null && !Array.isArray(a) && typeof (a as { action?: unknown }).action === "string") {
    return (a as ActionConfig).action === "none" ? undefined : (a as ActionConfig);
  }
  return fallback;
};

/** The entity name for a `name` made of parts; area and floor come from the areas the card can see. */
function PartsName({ parts, e, compact }: { parts: NamePart[]; e: HassEntity; compact: boolean }) {
  const { data } = useAreas();
  const area = data?.areas.find((a) => a.entities.includes(e.entity_id));
  const floor = area ? data?.floors.find((f) => f.floor_id === area.floor_id) : undefined;
  const text = parts
    .map((p) => (p.type === "text" ? p.text : p.type === "entity" ? String(e.attributes.friendly_name ?? e.entity_id) : p.type === "area" ? area?.name : p.type === "floor" ? floor?.name : undefined))
    .filter((t): t is string => typeof t === "string" && t !== "")
    .join(" ");
  return <Text weight="medium" lineLimit={compact ? 1 : 2}>{text || String(e.attributes.friendly_name ?? e.entity_id)}</Text>;
}

export default function SliderButtonCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const run = useAction();
  const call = useService();
  const [pending, setPending] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  const domain = domainOf(id);
  if (!DOMAINS.includes(domain)) return <Text color="error">{s.unsupported(domain)}</Text>;
  if (domain === "lock") return <Text color="warning">{s.lock}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const ctrl = controllerFor(e, config);
  const o = sliderOpts(domain, config.slider);
  const compact = config.compact === true;
  const unavailable = ctrl.isUnavailable;
  const showName = config.show_name !== false;
  const showState = config.show_state !== false;
  const showAttribute = config.show_attribute ?? domain === "media_player";
  const attrName = typeof config.attribute === "string" && config.attribute !== "" ? config.attribute : domain === "media_player" ? "media_title" : "";
  const attrValue = attrName !== "" && e.attributes[attrName] !== undefined && e.attributes[attrName] !== null ? String(e.attributes[attrName]) : "";

  const fire = (calls: Call[]) => { for (const c of calls) call(c.domain, c.service, c.data, { entity_id: id }).catch(() => {}); };
  const act = (a: ActionConfig | undefined) => () => { if (a) run({ ...a, entity: id }, id).catch(() => {}); };
  const toggle = () => { run({ action: "toggle" }, id).catch(() => {}); };

  const dir = o.direction;
  const shownValue = pending ?? ctrl.value;
  const color = o.use_state_color === true ? ctrl.color(shownValue) : undefined;
  const sliderColor = unavailable ? "off" : color ?? "accent";
  const nstep = Math.min(100, Math.max(0.01, (ctrl.step * 100) / (ctrl.max - ctrl.min)));
  const layout = useLayout();
  const isVertical = vertical(dir);
  const square = o.force_square === true;
  const cardW = Math.min(480, Math.max(80, Math.round(layout.width)));
  // The whole card is the slider: its thickness is the card's height (width, for a vertical slider).
  const thick = isVertical ? cardW : square ? cardW : compact ? 48 : 64;
  const length = isVertical ? (square ? cardW : 120) : thick;
  const tall = length > 80;
  const useGradient = o.background === "gradient" && color !== undefined;

  // Icon.
  const iconCfg = config.icon ?? {};
  const iconColor = iconCfg.use_state_color === false ? "primary" : color ?? (stateActive(e) || (!ctrl.isOff && ctrl.hasSlider && domain !== "cover") ? "on" : "secondary");
  const iconNode = iconCfg.show === false ? null : (
    <Pressable accessibilityLabel={String(e.attributes.friendly_name ?? id)} onPress={act(asAction(iconCfg.tap_action, { action: "more-info" }))}>
      {typeof e.attributes.entity_picture === "string" && e.attributes.entity_picture !== ""
        ? <Image entity={id} width={36} height={36} cornerRadius={18} contentMode="fill" />
        : <Icon name={typeof iconCfg.icon === "string" && iconCfg.icon !== "" ? iconCfg.icon : entityIcon(e)} size={compact ? 22 : 26} color={unavailable ? "off" : iconColor} padding={4} />}
    </Pressable>
  );

  // Text.
  const stateText = unavailable ? s.unavailable : ctrl.label(shownValue, s);
  const nameNode = !showName ? null : Array.isArray(config.name) || (typeof config.name === "object" && config.name !== null)
    ? <PartsName parts={(Array.isArray(config.name) ? config.name : [config.name]) as NamePart[]} e={e} compact={compact} />
    : <Text weight="medium" lineLimit={compact ? 1 : 2}>{typeof config.name === "string" && config.name !== "" ? config.name : String(e.attributes.friendly_name ?? id)}</Text>;
  const line = [showState ? stateText : "", showAttribute ? attrValue : ""].filter((t) => t !== "").join(" · ");
  const stateNode = line === "" ? null : <Text style="caption" color="secondary" lineLimit={1}>{line}</Text>;
  const textNode = compact
    ? <HStack spacing={6}>{nameNode}{stateNode}</HStack>
    : <VStack spacing={2} align="leading">{nameNode}{stateNode}</VStack>;
  const hasText = nameNode !== null || stateNode !== null;

  // Action button.
  const ab = config.action_button ?? {};
  let actionNode = null;
  if (ab.show !== false) {
    if (ab.mode === "custom") {
      const tap = asAction(ab.tap_action, { action: "toggle" });
      actionNode = (
        <Pressable accessibilityLabel={ab.icon ?? "mdi:power"} disabled={unavailable}
          onPress={() => { if (!tap) return; setBusy(true); run({ ...tap, entity: id }, id).catch(() => {}).finally(() => setBusy(false)); }}>
          <Icon name={busy && ab.show_spinner !== false ? "mdi:loading" : (ab.icon ?? "mdi:power")} size={24} color={unavailable ? "off" : "secondary"} padding={4} />
        </Pressable>
      );
    } else {
      actionNode = <Toggle value={!isOffState(e.state)} disabled={unavailable} accessibilityLabel={String(e.attributes.friendly_name ?? id)} onChange={toggle} />;
    }
  }

  const foreground = (
    <HStack spacing={10} padding={10} fillWidth {...(tall ? {} : { height: length })}>
      {iconNode}
      {hasText ? textNode : null}
      <Spacer />
      {actionNode}
    </HStack>
  );

  const asToggle = ctrl.hasToggle;
  if (asToggle) {
    // The slider acts as a switch: no track, the whole button toggles and is tinted while on.
    return (
      <Pressable accessibilityLabel={String(e.attributes.friendly_name ?? id)} disabled={unavailable} onPress={toggle} fillWidth>
        <HStack fillWidth height={length} background={ctrl.isOff || unavailable ? "off" : color ?? "accent"} backgroundOpacity={ctrl.isOff || unavailable ? 0.12 : 0.35} cornerRadius={14}>
          {foreground}
        </HStack>
      </Pressable>
    );
  }

  return (
    <ZStack align={tall ? "topLeading" : "leading"} fillWidth cornerRadius={14}>
      <Slider
        thumb={false} cornerRadius={14} fillWidth
        {...(isVertical ? { height: length } : {})}
        value={nativeOf(ctrl, shownValue, dir)} min={0} max={100} step={nstep}
        orientation={isVertical ? "vertical" : "horizontal"} thickness={thick}
        color={sliderColor} disabled={unavailable}
        {...(useGradient ? { trackStyle: "gradient" as const, gradient: [`${color}33`, color] } : {})}
        accessibilityLabel={String(e.attributes.friendly_name ?? id)}
        onChange={({ value }) => setPending(valueOf(ctrl, value, dir))}
        onEnd={({ value }) => {
          const v = valueOf(ctrl, value, dir);
          setPending(null);
          if (v !== ctrl.value) fire(ctrl.calls(v));
        }}
      />
      {foreground}
    </ZStack>
  );
}
