import type { ReactNode } from "react";
import { HStack, Icon, Image, Pressable, Spacer, Text, VStack, entityIcon, useAction, useConfig, useEntity, useTemplate } from "@homatic/sdk";
import type { ActionConfig, ColorValue, JSONValue } from "@homatic/sdk";

type Obj = Record<string, JSONValue>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const isJinja = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));
const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;

export const PRESETS: Record<string, ColorValue> = {
  blue: "#3d5afe", lightblue: "#03a9f4", red: "#f54436", green: "#01c852", lightgreen: "#8bc34a", yellow: "#ff9101",
  purple: "#661fff", orange: "#ff5722", pink: "#e91e63", grey: "#9e9e9e", teal: "#009688", indigo: "#3f51b5",
};
/** A preset name or `#rrggbb`; anything else (CSS variables, names) gives undefined. */
export const color = (v: unknown): ColorValue | undefined => {
  const s = typeof v === "string" ? v.trim() : "";
  return PRESETS[s.toLowerCase()] ?? (HEX.test(s) ? (s as ColorValue) : undefined);
};
export const truthy = (v: string | undefined) => v !== undefined && !["", "false", "none", "0"].includes(v.trim().toLowerCase());
const rgbHex = (v: unknown): ColorValue | undefined => {
  if (!Array.isArray(v) || v.length < 3) return undefined;
  const h = (n: unknown) => Math.max(0, Math.min(255, Math.round(Number(n)))).toString(16).padStart(2, "0");
  return `#${h(v[0])}${h(v[1])}${h(v[2])}` as ColorValue;
};
const asAction = (v: unknown): ActionConfig | undefined => (isObj(v) && typeof v.action === "string" ? (v as ActionConfig) : undefined);

/** The text at a config path: rendered by Home Assistant when it is a template, else as written. */
function useText(path: string, value: unknown, vars?: Record<string, JSONValue>): string | undefined {
  const t = useTemplate(isJinja(value) ? path : null, vars ? { variables: vars } : {});
  if (isJinja(value)) return t.error ? undefined : t.result?.trim();
  return typeof value === "string" ? value : undefined;
}

function Actions({ tap, hold, dbl, entity, children, label }: { tap?: ActionConfig; hold?: ActionConfig; dbl?: ActionConfig; entity?: string; children: ReactNode; label: string }) {
  const run = useAction();
  const go = (a: ActionConfig) => void run({ ...a, entity: a.entity ?? entity }, entity).catch(() => {});
  if (!tap && !hold && !dbl) return <>{children}</>;
  return (
    <Pressable accessibilityLabel={label} onPress={() => go(tap ?? { action: "more-info" })} {...(hold ? { onLongPress: () => go(hold) } : {})} {...(dbl ? { onDoubleTap: () => go(dbl) } : {})}>
      {children}
    </Pressable>
  );
}

function Indicator({ item, path }: { item: Obj; path: string }) {
  const entity = str(item.entity);
  const e = useEntity(entity);
  const visible = useText(`${path}.visibility_condition`, item.visibility_condition, entity ? { entity } : {});
  const cond = useText(`${path}.condition`, item.condition, entity ? { entity } : {});
  const value = useText(`${path}.value_template`, item.value_template, entity ? { entity } : {});
  const cOn = useText(`${path}.color_on`, item.color_on, entity ? { entity } : {});
  const cOff = useText(`${path}.color_off`, item.color_off, entity ? { entity } : {});
  const bgOn = useText(`${path}.background_color_on`, item.background_color_on, entity ? { entity } : {});
  const bgOff = useText(`${path}.background_color_off`, item.background_color_off, entity ? { entity } : {});
  const tOn = useText(`${path}.template_on`, item.template_on, entity ? { entity } : {});
  const tOff = useText(`${path}.template_off`, item.template_off, entity ? { entity } : {});

  if (item.visibility_condition !== undefined && str(item.visibility_condition) && !truthy(visible)) return null;
  const icon = (k: string) => str(item[k]);
  const multi = item.use_multi_state === true && entity !== undefined;
  let on: boolean;
  let ic = icon("icon") ?? "mdi:help-circle";
  let fg: ColorValue | undefined, bg: ColorValue | undefined;
  if (multi) {
    const st = e.state;
    on = st !== "off" && st !== "unavailable";
    ic = icon(`icon_${st}`) ?? ic;
    fg = color(item[`color_${st}`]) ?? color(item[`template_${st}`]);
    bg = color(item[`background_color_${st}`]) ?? (fg && on ? fg : undefined);
  } else {
    on = item.type === "template" ? truthy(cond) : e.state === String(item.on_state ?? "on");
    ic = on ? ic : icon("icon_off") ?? ic;
    fg = on ? color(cOn) ?? color(tOn) : color(cOff) ?? color(tOff);
    bg = on ? color(bgOn) : color(bgOff);
    if (on && item.use_light_color === true) fg = rgbHex(e.attributes.rgb_color) ?? fg;
  }
  const tone: ColorValue = fg ?? (on ? "accent" : "secondary");
  const label = item.show_value === true ? (value ?? (item.type === "template" ? cond : e.state)) : item.type === "template" && on && cond && cond !== "true" && cond !== "True" ? cond : undefined;
  void entityIcon;
  return (
    <Actions label={str(item.title) ?? ic} tap={asAction(item.tap_action)} hold={asAction(item.hold_action)} dbl={asAction(item.double_tap_action)} entity={entity}>
      <VStack spacing={1} align="center" width={40}>
        <VStack width={32} height={32} align="center" cornerRadius={16} background={bg ?? tone} backgroundOpacity={bg ? 1 : on ? 0.2 : 0.1}>
          <Spacer /><Icon name={ic} size={18} color={tone} /><Spacer />
        </VStack>
        {label ? <Text size={10} color="secondary" lineLimit={1}>{label}</Text> : null}
      </VStack>
    </Actions>
  );
}

export default function RoomCardMinimalist() {
  const cfg = useConfig<Obj>();
  const iconT = useText("icon", cfg.icon);
  const presetT = useText("card_template", cfg.card_template);
  const secondary = useText("secondary", cfg.secondary);
  const tertiary = useText("tertiary", cfg.tertiary);
  const secondaryColor = useText("secondary_color", cfg.secondary_color);
  const tertiaryColor = useText("tertiary_color", cfg.tertiary_color);
  const iconColor = useText("icon_color", cfg.icon_color);
  const circleColor = useText("background_circle_color", cfg.background_circle_color);
  const glowOn = useText("glow_condition", cfg.glow_condition);
  const glowColor = useText("glow_color", cfg.glow_color);

  const compact = cfg.compact === true;
  const preset = color(presetT);
  const tone: ColorValue = preset ?? "accent";
  const iconTone = color(iconColor) ?? tone;
  const circle = color(circleColor) ?? tone;
  const bgType = cfg.background_type === "none" || cfg.background_type === "image" ? cfg.background_type : "color";
  const image = typeof cfg.background_image === "string" && /^\/local\/[A-Za-z0-9._~/-]+$/.test(cfg.background_image) && !cfg.background_image.includes("..") ? cfg.background_image : undefined;
  const size = compact ? 48 : 64;
  const glow = cfg.show_glow === true && (cfg.glow_condition === undefined || truthy(glowOn));
  const glowTone = color(glowColor) ?? tone;
  const intensity = Math.max(1, Math.min(5, Number(cfg.glow_intensity) || 2));

  const list = (v: unknown) => (Array.isArray(v) ? v : []).filter(isObj).slice(0, 8);
  const outer = list(cfg.entities);
  const inner = cfg.entities_two_columns === true ? list(cfg.entities_inner) : [];
  const col = (items: Obj[], key: string) => (
    <VStack spacing={4} align="center" {...(cfg.entities_reverse_order === true ? {} : {})}>
      {items.map((it, i) => <Indicator key={`${key}${i}`} item={it} path={`${key}[${i}]`} />)}
    </VStack>
  );
  const ind = (items: Obj[], key: string) => {
    if (!items.length) return null;
    const rows: Obj[][] = [];
    for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
    const two = items.length > 2;
    return two ? (
      <VStack spacing={4} align="center">
        {rows.map((r, ri) => <HStack key={ri} spacing={2} align="center">{r.map((it, i) => <Indicator key={i} item={it} path={`${key}[${ri * 2 + i}]`} />)}</HStack>)}
      </VStack>
    ) : col(items, key);
  };

  const name = str(cfg.name) ?? "";
  const line = (text: string | undefined, c: unknown, usePreset: boolean, keyPrefix: string) => {
    if (!text) return null;
    const entity = str(cfg[`${keyPrefix}_entity`]);
    const t = <Text style="subheadline" color={usePreset ? tone : color(c) ?? "secondary"} lineLimit={2}>{text}</Text>;
    return (
      <Actions label={text} entity={entity} tap={asAction(cfg[`${keyPrefix}_tap_action`])} hold={asAction(cfg[`${keyPrefix}_hold_action`])} dbl={asAction(cfg[`${keyPrefix}_double_tap_action`])}>{t}</Actions>
    );
  };

  const body = (
    <HStack spacing={12} align="center" fillWidth padding={12} cornerRadius={16} background="secondary" backgroundOpacity={0.1}
      {...(glow ? { borderColor: glowTone, borderWidth: Math.min(8, intensity) } : {})}>
      {bgType === "image" && image ? (
        <Image path={image} width={size} height={size} contentMode="fill" cornerRadius={cfg.background_image_square === true ? 12 : size / 2 > 24 ? 24 : size / 2} accessibilityLabel={name} />
      ) : (
        <VStack width={size} height={size} align="center" cornerRadius={24} background={bgType === "none" ? "none" : circle} backgroundOpacity={0.2}>
          <Spacer /><Icon name={iconT ?? "mdi:home"} size={compact ? 26 : 34} color={iconTone} /><Spacer />
        </VStack>
      )}
      <VStack spacing={2} align="leading" fillWidth>
        <Text style="headline" color={cfg.use_template_color_for_title === true ? tone : "primary"} lineLimit={2}>{name}</Text>
        {line(secondary, secondaryColor, cfg.use_template_color_for_secondary === true, "secondary")}
        {line(tertiary, tertiaryColor, cfg.use_template_color_for_tertiary === true, "tertiary")}
      </VStack>
      {ind(outer, "entities")}
      {ind(inner, "entities_inner")}
    </HStack>
  );
  return (
    <Actions label={name} tap={asAction(cfg.tap_action)} hold={asAction(cfg.hold_action)} dbl={asAction(cfg.double_tap_action)}>{body}</Actions>
  );
}
