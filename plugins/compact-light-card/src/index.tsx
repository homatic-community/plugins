import { useState } from "react";
import { HStack, Icon, Pressable, Slider, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useLocale, useService, useTheme } from "@homatic/sdk";
import type { ActionConfig, ColorValue } from "@homatic/sdk";

type Cfg = Record<string, unknown>;
const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const hex = (v: unknown): ColorValue | undefined => (typeof v === "string" && HEX.test(v) ? (v as ColorValue) : undefined);
const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
const rgbHex = (v: unknown): ColorValue | undefined =>
  Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((n) => Number.isFinite(Number(n))) ? (`#${toHex(Number(v[0]))}${toHex(Number(v[1]))}${toHex(Number(v[2]))}` as ColorValue) : undefined;
/** Black or white, whichever reads better on the colour. */
export const contrast = (c: string): ColorValue => {
  const n = parseInt(c.slice(1, 7), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#000000" : "#ffffff";
};
const asAction = (v: unknown): ActionConfig | undefined => (v && typeof v === "object" && !Array.isArray(v) && typeof (v as ActionConfig).action === "string" ? (v as ActionConfig) : undefined);
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export default function CompactLightCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const hu = language.toLowerCase().startsWith("hu");
  const { colorScheme } = useTheme();
  const id = typeof cfg.entity === "string" && cfg.entity ? cfg.entity : undefined;
  const e = useEntity(id);
  const call = useService();
  const run = useAction();
  const [drag, setDrag] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  if (!id) return <Text color="error">{hu ? "Add meg a lámpát (entity)." : "Set the light (entity)."}</Text>;
  if (!id.startsWith("light.")) return <Text color="error">{hu ? `${id} nem lámpa.` : `${id} is not a light.`}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{hu ? `Nem található: ${id}` : `Not found: ${id}`}</Text>;

  const unavailable = e.state === "unavailable";
  const on = e.state === "on";
  const modes = Array.isArray(e.attributes.supported_color_modes) ? (e.attributes.supported_color_modes as string[]) : [];
  const dims = e.attributes.brightness !== undefined || (modes.length > 0 && !modes.every((m) => m === "onoff"));
  const live = on ? Math.round((Number(e.attributes.brightness ?? 255) / 255) * 100) : 0;
  const percent = drag ?? live;
  const name = typeof cfg.name === "string" && cfg.name ? cfg.name : String(e.attributes.friendly_name ?? id.replace("light.", ""));
  const primary = hex(cfg.primary_colour) ?? rgbHex(e.attributes.rgb_color) ?? "#ff890e";
  const smart = cfg.smart_font_colour !== false;
  const off = (() => {
    const o = cfg.off_colours as Record<string, unknown> | undefined;
    if (!o || typeof o !== "object") return {};
    const src = (o.light || o.dark ? (colorScheme === "dark" ? o.dark : o.light) : o) as Record<string, unknown> | undefined;
    return { background: hex(src?.background), text: hex(src?.text) };
  })();
  const opacity = Math.max(0.2, Math.min(1, num(cfg.opacity, 1)));
  const tileBg: ColorValue = on ? primary : (off.background ?? "secondary");
  const tileFg: ColorValue = on ? (smart && typeof tileBg === "string" && tileBg.startsWith("#") ? contrast(tileBg) : "primary") : (off.text ?? "secondary");
  // Text sits on the filled bar from the left, so it follows the bar's colour while the bar covers it.
  const textColor = (covered: boolean): ColorValue => (on && smart && covered ? contrast(primary) : !on && off.text ? off.text : "primary");
  const nameColor = textColor(percent > 45 || !dims);
  const valueColor = textColor(percent > 88 || !dims);
  const iconName = typeof cfg.icon === "string" && cfg.icon ? cfg.icon : entityIcon(e);

  const send = (service: string, data: Record<string, number> = {}) => {
    setFailed(false);
    call("light", service, data, { entity_id: id }).catch(() => setFailed(true));
  };
  const chevron = asAction(cfg.chevron_action) ?? { action: "more-info" };
  const hold = asAction(cfg.chevron_hold_action);
  const dbl = asAction(cfg.chevron_double_tap_action);
  const act = (a: ActionConfig) => run({ ...a, entity: a.entity ?? id }, id).catch(() => setFailed(true));
  const iconBorder = cfg.icon_border === true ? { borderWidth: 3, borderColor: hex(cfg.icon_border_colour) ?? "#e0e0e0" as ColorValue } : {};
  const cardBorder = cfg.card_border === true ? { borderWidth: 2, borderColor: hex(cfg.card_border_colour) ?? "#e0e0e0" as ColorValue } : {};

  const bar = dims ? (
    <Slider
      thumb={false} fillWidth thickness={64} cornerRadius={14} value={percent} min={0} max={100} step={1} color={primary} disabled={unavailable}
      accessibilityLabel={name}
      onChange={({ value }) => setDrag(value)}
      onEnd={({ value }) => { setDrag(null); if (value <= 0) send("turn_off"); else send("turn_on", { brightness_pct: Math.round(value) }); }}
    />
  ) : (
    <HStack fillWidth height={64} cornerRadius={14} background={on ? primary : "secondary"} backgroundOpacity={on ? 1 : 0.14} />
  );

  return (
    <VStack spacing={4} fillWidth>
      <ZStack align="leading" fillWidth cornerRadius={14} opacity={opacity} {...cardBorder}>
        {bar}
        <HStack spacing={12} align="center" fillWidth height={64}>
          <Pressable accessibilityLabel={name} disabled={unavailable} onPress={() => send("toggle")}>
            <VStack width={64} height={64} align="center" background={tileBg} backgroundOpacity={on || off.background ? 1 : 0.2} cornerRadius={14} {...iconBorder}>
              <Spacer />
              <Icon name={iconName} size={30} color={tileFg} />
              <Spacer />
            </VStack>
          </Pressable>
          <Text size={17} weight="bold" color={nameColor} lineLimit={1}>{name}</Text>
          <Spacer />
          <Text size={14} color={valueColor} monospacedDigit>{unavailable ? (hu ? "Nem elérhető" : "Unavailable") : on ? (dims ? `${percent}` : (hu ? "Be" : "On")) : (hu ? "Ki" : "Off")}</Text>
          <Pressable
            accessibilityLabel="more"
            onPress={() => void act(chevron)}
            {...(hold ? { onLongPress: () => void act(hold) } : {})}
            {...(dbl ? { onDoubleTap: () => void act(dbl) } : {})}
          >
            <Icon name="mdi:chevron-right" size={28} color={valueColor} padding={6} />
          </Pressable>
        </HStack>
      </ZStack>
      {failed ? <Text style="caption" color="error">{hu ? "A művelet nem sikerült." : "The action failed."}</Text> : null}
    </VStack>
  );
}
