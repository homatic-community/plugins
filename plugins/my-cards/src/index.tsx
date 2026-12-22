import { HStack, Icon, Pressable, Spacer, Text, VStack, entityIcon, stateActive, useAction, useConfig, useEntity, useLocale } from "@homatic/sdk";
import type { ActionConfig, JSONValue } from "@homatic/sdk";
import { DOMAINS, domainOf, type SliderCfg } from "./model.ts";
import { SliderView } from "./slider.tsx";
import { strings } from "./strings.ts";

type Cfg = SliderCfg & {
  type?: string; entity?: string;
  icon?: string | { icon?: string; show?: boolean; tap_action?: ActionConfig; hold_action?: ActionConfig };
  label?: boolean | string | { text?: string; extra?: string; show?: boolean };
  stats?: { show?: boolean; text?: string };
  buttons?: Record<string, unknown> & { show?: boolean; vertical?: boolean };
  slider?: SliderCfg & { show?: boolean };
  seekbar?: SliderCfg & { show?: boolean };
  tap_action?: ActionConfig; hold_action?: ActionConfig; double_tap_action?: ActionConfig;
};

const act = (a: unknown, d?: ActionConfig): ActionConfig | undefined =>
  a && typeof a === "object" && typeof (a as ActionConfig).action === "string" ? ((a as ActionConfig).action === "none" ? undefined : (a as ActionConfig)) : d;

export default function MyCards() {
  const config = useConfig<Cfg & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  if (!id) return <Text color="error">{s.noEntity}</Text>;
  const domain = domainOf(id);
  if (domain === "lock") return <Text color="warning">{s.lock}</Text>;
  const supported = DOMAINS.includes(domain) || (config.type !== "custom:my-button" && typeof config.attribute === "string");
  if (!supported) return <Text color="error">{s.unsupported(domain)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;
  if (config.type === "custom:my-button") return <MyButton config={config} />;
  const v1 = config.type === "custom:my-slider";
  return <SliderView cfg={config} e={e} s={s} defaultHeight={50} />;
}

function MyButton({ config }: { config: Cfg }) {
  const { language } = useLocale();
  const s = strings(language);
  const id = config.entity!;
  const e = useEntity(id);
  const run = useAction();
  const domain = domainOf(id);
  const unavailable = e.state === "unavailable";
  const go = (a: ActionConfig | undefined) => () => { if (a) run({ entity: id, ...a } as ActionConfig, id).catch(() => {}); };

  const iconCfg = typeof config.icon === "object" && config.icon !== null ? config.icon : { icon: config.icon as string | undefined };
  const icon = typeof iconCfg.icon === "string" && iconCfg.icon !== "" ? (iconCfg.icon.includes(":") ? iconCfg.icon : `mdi:${iconCfg.icon}`) : entityIcon(e);
  const labelCfg = typeof config.label === "object" && config.label !== null ? config.label : { text: config.label as string | undefined };
  const label = labelCfg.show === false ? "" : typeof labelCfg.text === "string" && labelCfg.text !== "" ? labelCfg.text : String(e.attributes.friendly_name ?? id);
  const extra = typeof (labelCfg as { extra?: string }).extra === "string" ? (labelCfg as { extra: string }).extra : "";
  const stats = config.stats ?? {};
  const statsText = stats.show === false ? "" : typeof stats.text === "string" && !stats.text.includes("[[[") ? stats.text
    : domain === "light" && e.state === "on" && typeof e.attributes.brightness === "number" ? `${Math.round((e.attributes.brightness * 100) / 255)}%`
    : unavailable ? s.unavailable : e.state;

  const tap = act(config.tap_action, { action: "toggle" });
  const hold = act(config.hold_action, { action: "more-info" });
  const dbl = act(config.double_tap_action);
  const iconTap = act(iconCfg.tap_action, tap);
  const iconHold = act(iconCfg.hold_action, hold);

  const sliderCfg = config.slider ?? {};
  const showSlider = sliderCfg.show ?? (domain === "light" || domain === "cover" || domain === "media_player" || domain === "fan" || domain === "input_number" || domain === "number");
  const seekCfg = config.seekbar ?? {};
  const showSeek = domain === "media_player" && seekCfg.show === true;
  const btns = config.buttons && config.buttons.show !== false
    ? Object.entries(config.buttons).filter(([k, v]) => /^button/.test(k) && v && typeof v === "object" && (v as { show?: boolean }).show !== false) as [string, { text?: string; icon?: string; tap_action?: ActionConfig }][]
    : [];

  return (
    <VStack spacing={8} fillWidth padding={10} background={stateActive(e) ? "accent" : "none"} backgroundOpacity={0.12} cornerRadius={14}>
      <HStack spacing={10} fillWidth>
        {iconCfg.show === false ? null : (
          <Pressable accessibilityLabel={label} onPress={go(iconTap)} onLongPress={go(iconHold)}>
            <Icon name={icon} size={26} color={unavailable ? "off" : stateActive(e) ? "on" : "secondary"} />
          </Pressable>
        )}
        <Pressable accessibilityLabel={label || id} onPress={go(tap)} onLongPress={go(hold)} {...(dbl ? { onDoubleTap: go(dbl) } : {})}>
          <VStack spacing={2} align="leading">
            {label ? <Text weight="semibold" lineLimit={1}>{label}</Text> : null}
            {extra ? <Text style="caption" color="secondary" lineLimit={1}>{extra}</Text> : null}
          </VStack>
        </Pressable>
        <Spacer />
        {statsText ? <Text color="secondary" monospacedDigit lineLimit={1}>{statsText}</Text> : null}
      </HStack>
      {btns.length ? (
        config.buttons?.vertical === true
          ? <VStack spacing={6}>{btns.map(([k, b]) => <ButtonItem key={k} b={b} go={go} />)}</VStack>
          : <HStack spacing={6}>{btns.map(([k, b]) => <ButtonItem key={k} b={b} go={go} />)}</HStack>
      ) : null}
      {showSlider ? <SliderView cfg={{ ...sliderCfg }} e={e} s={s} defaultHeight={36} /> : null}
      {showSeek ? <SliderView cfg={{ ...seekCfg, mode: "seekbar" }} e={e} s={s} defaultHeight={24} /> : null}
    </VStack>
  );
}

function ButtonItem({ b, go }: { b: { text?: string; icon?: string; tap_action?: ActionConfig }; go: (a: ActionConfig | undefined) => () => void }) {
  return (
    <Pressable accessibilityLabel={b.text ?? b.icon ?? "button"} onPress={go(act(b.tap_action, { action: "toggle" }))}>
      <HStack spacing={4} padding={8} background="accent" backgroundOpacity={0.15} cornerRadius={10}>
        {b.icon ? <Icon name={b.icon.includes(":") ? b.icon : `mdi:${b.icon}`} size={18} color="primary" /> : null}
        {b.text ? <Text lineLimit={1}>{b.text}</Text> : null}
      </HStack>
    </Pressable>
  );
}
