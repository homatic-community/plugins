import { HStack, Pressable, Spacer, Text, VStack, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { circleColor, justifyOf, migrate, plainLabel, validate, type ColorConfig, type Config } from "./model.ts";
import { strings } from "./strings.ts";

const num = (v: unknown, d: number) => { const n = parseFloat(String(v)); return Number.isFinite(n) && n > 0 ? n : d; };

export default function RgbLightCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const layout = useLayout();
  const e = useEntity(typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined);
  const call = useService();

  const error = validate(config, s);
  if (error) return <Text color="error">{error}</Text>;
  if (config.hide_when_off === true && config.entity && (e.state === "off" || e.state === "unavailable")) return <VStack />;

  const size = Math.min(48, Math.max(16, num(config.size, 32)));
  const labelSize = Math.min(96, Math.max(8, num(config.label_size, 12)));
  const justify = justifyOf(config.justify);
  const colors = (config.colors ?? []).map(migrate);

  const apply = (c: ColorConfig) => {
    if ((c.type ?? "light") === "action") {
      const [domain, service] = String(c.action).split(".") as [string, string];
      const data = { ...((c.data ?? {}) as Record<string, JSONValue>) };
      const target = data.entity_id as string | string[] | undefined;
      delete data.entity_id;
      call(domain, service, data, target ? { entity_id: target } : undefined).catch(() => {});
      return;
    }
    const data: Record<string, JSONValue> = {};
    for (const [k, v] of Object.entries(c)) if (v !== undefined && !["icon_color", "type", "label", "entity_id"].includes(k)) data[k] = v;
    const id = c.entity_id ?? config.entity;
    call("light", "turn_on", data, id ? { entity_id: id } : undefined).catch(() => {});
  };

  // Circles wrap into rows like the original's flex-wrap: each takes a slot of the circle and its margins (a label
  // stays on one line within it); spread rows also need a spacer (at least 8 pt) between slots.
  const slot = Math.round(size * 1.5);
  const spread = justify === "between" || justify === "around";
  const perRow = Math.max(1, spread ? Math.floor((layout.width + 8) / (slot + 8)) : Math.floor(layout.width / slot));
  const rows: ColorConfig[][] = [];
  for (let i = 0; i < colors.length; i += perRow) rows.push(colors.slice(i, i + perRow));

  const circle = (c: ColorConfig, i: number) => {
    const color = circleColor(c);
    const label = typeof c.label === "string" ? plainLabel(c.label) : "";
    return (
      <VStack key={i} spacing={2} align="center" width={slot}>
        <Pressable accessibilityLabel={label || (c.type === "action" ? String(c.action) : `${color}`)} onPress={() => apply(c)}>
          <VStack width={size} height={size} cornerRadius={Math.min(24, size / 2)} background={color.slice(0, 7)} backgroundOpacity={color.length === 9 ? parseInt(color.slice(7), 16) / 255 : 1} />
        </Pressable>
        {label ? <Text size={labelSize} alignment="center" lineLimit={1}>{label}</Text> : null}
      </VStack>
    );
  };

  return (
    <VStack spacing={Math.round(size / 4)} align="leading" fillWidth>
      {rows.map((row, r) => {
        const items = row.map((c, i) => circle(c, r * perRow + i));
        const children = spread ? items.flatMap((it, i) => (i === 0 ? [it] : [<Spacer key={`s${i}`} />, it])) : items;
        return (
          <HStack key={r} spacing={0} align="top" fillWidth>
            {justify === "right" || justify === "center" || justify === "around" ? <Spacer key="lead" /> : null}
            {children}
            {justify === "left" || justify === "center" || justify === "around" ? <Spacer key="trail" /> : null}
          </HStack>
        );
      })}
    </VStack>
  );
}
