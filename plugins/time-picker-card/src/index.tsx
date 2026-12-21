import { useEffect, useRef, useState } from "react";
import { HStack, Icon, Pressable, Spacer, Text, VStack, entityIcon, useAction, useAreas, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import { bump, fmt, hourLabel, pad, parseTime, serviceFor, step, type Config, type NamePart, type Time, type Unit } from "./model.ts";
import { strings } from "./strings.ts";

function NameText({ parts, e }: { parts: NamePart[]; e: HassEntity }) {
  const { data } = useAreas();
  const area = data?.areas.find((a) => a.entities.includes(e.entity_id));
  const floor = area ? data?.floors.find((f) => f.floor_id === area.floor_id) : undefined;
  const text = parts.map((p) => (p.type === "text" ? p.text : p.type === "entity" ? String(e.attributes.friendly_name ?? "") : p.type === "area" ? area?.name : p.type === "floor" ? floor?.name : undefined)).filter((t): t is string => !!t).join(" ");
  return <Text weight="semibold" lineLimit={1}>{text || String(e.attributes.friendly_name ?? e.entity_id)}</Text>;
}

const act = (a: unknown, d?: ActionConfig): ActionConfig | undefined =>
  a && typeof a === "object" && typeof (a as ActionConfig).action === "string" ? ((a as ActionConfig).action === "none" ? undefined : (a as ActionConfig)) : d;

export default function TimePickerCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const call = useService();
  const run = useAction();
  const [local, setLocal] = useState<Time | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The entity answered: show its value again.
  useEffect(() => { setLocal(null); }, [e.state]);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  const domain = id.split(".")[0];
  if (domain !== "time" && domain !== "input_datetime") return <Text color="error">{s.unsupported(id)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;
  if (domain === "input_datetime" && e.attributes.has_time === false) return <Text color="error">{s.noTime(id)}</Text>;

  const unavailable = e.state === "unavailable" || e.state === "unknown";
  const server = parseTime(e.state) ?? { h: 0, m: 0, s: 0 };
  const t = local ?? server;
  const mode12 = Number(config.hour_mode) === 12;
  const steps = { h: step(config.hour_step, 1), m: step(config.minute_step, 5), s: step(config.second_step, 5) };
  const delay = Math.max(0, Number(config.delay) || 0);
  const lay = config.layout ?? {};
  const hide = config.hide ?? {};
  const showSeconds = hide.seconds === false;
  const { width } = useLayout();
  // The thin layout also kicks in by itself when the full one (about 46 pt a column, 12 pt gaps) doesn't fit.
  const wide = 2 * 46 + 8 + 12 * 2 + (showSeconds ? 46 + 8 + 24 : 0) + (mode12 ? 45 + 12 : 0) + 32;
  const thin = lay.thin === true || width < wide, embedded = lay.embedded === true;
  const inside = lay.name === "inside";
  const align = lay.align_controls === "left" || lay.align_controls === "right" ? lay.align_controls : "center";

  const send = (next: Time) => {
    setLocal(next);
    clearTimeout(timer.current);
    const svc = serviceFor(e);
    timer.current = setTimeout(() => {
      call(svc.domain, svc.service, svc.data(next), { entity_id: id }).catch(() => setLocal(null));
    }, delay);
  };
  const press = (unit: Unit, dir: 1 | -1) => send(bump(t, unit, dir, steps, mode12, config.link_values === true));
  const setPeriod = (pm: boolean) => { if ((t.h >= 12) !== pm) send({ ...t, h: (t.h + 12) % 24 }); };

  const arrow = (unit: Unit, dir: 1 | -1, label: string) => (
    <Pressable accessibilityLabel={`${label} ${dir > 0 ? "+" : "-"}`} disabled={unavailable} onPress={() => press(unit, dir)}>
      <Icon name={dir > 0 ? "mdi:chevron-up" : "mdi:chevron-down"} size={26} color={unavailable ? "off" : "primary"} padding={thin ? 2 : 6} />
    </Pressable>
  );
  const column = (unit: Unit, value: string, label: string) => (
    <VStack key={unit} spacing={0} align="center">
      {arrow(unit, 1, label)}
      <Text style="title" weight="semibold" monospacedDigit color={unavailable ? "secondary" : "primary"} padding={thin ? 2 : 6} background="accent" backgroundOpacity={0.15} cornerRadius={8}>{value}</Text>
      {arrow(unit, -1, label)}
    </VStack>
  );
  const pm = t.h >= 12;
  const period = !mode12 ? null : lay.hour_mode === "single" ? (
    <Pressable accessibilityLabel={pm ? s.pm : s.am} disabled={unavailable} onPress={() => setPeriod(!pm)}>
      <Text weight="semibold" color="accent" padding={8}>{pm ? s.pm : s.am}</Text>
    </Pressable>
  ) : (
    <VStack spacing={4}>
      {[false, true].map((isPm) => (
        <Pressable key={String(isPm)} accessibilityLabel={isPm ? s.pm : s.am} disabled={unavailable} onPress={() => setPeriod(isPm)}>
          <Text weight="semibold" color={pm === isPm ? "accent" : "secondary"} padding={6} background={pm === isPm ? "accent" : "none"} backgroundOpacity={0.2} cornerRadius={8}>{isPm ? s.pm : s.am}</Text>
        </Pressable>
      ))}
    </VStack>
  );

  const name = hide.name === true ? null : Array.isArray(config.name) || (config.name && typeof config.name === "object")
    ? <NameText parts={(Array.isArray(config.name) ? config.name : [config.name]) as NamePart[]} e={e} />
    : <Text weight="semibold" lineLimit={1}>{typeof config.name === "string" && config.name !== "" ? config.name : String(e.attributes.friendly_name ?? id)}</Text>;
  const icon = hide.icon === true ? null : <Icon name={entityIcon(e)} size={22} color="secondary" />;

  const go = (a: ActionConfig | undefined) => () => { if (a) run({ entity: id, ...a } as ActionConfig, id).catch(() => {}); };
  const tap = act(config.tap_action, { action: "more-info" });
  const hold = act(config.hold_action, { action: "more-info" });
  const dbl = act(config.double_tap_action, { action: "more-info" });
  const title = (
    <Pressable accessibilityLabel={String(e.attributes.friendly_name ?? id)} onPress={go(tap)} onLongPress={go(hold)} onDoubleTap={go(dbl)}>
      <HStack spacing={8}>{inside ? icon : null}{name}</HStack>
    </Pressable>
  );

  const controls = (
    <HStack spacing={thin ? 6 : 12} align="center">
      {column("h", hourLabel(t.h, mode12), s.hours)}
      <Text style="title" weight="semibold">:</Text>
      {column("m", pad(t.m), s.minutes)}
      {showSeconds ? <Text style="title" weight="semibold">:</Text> : null}
      {showSeconds ? column("s", pad(t.s), s.seconds) : null}
      {period}
    </HStack>
  );
  const row = (
    <HStack spacing={8} fillWidth>
      {align !== "left" ? <Spacer /> : null}
      {inside && name ? <HStack spacing={8}>{title}</HStack> : null}
      {inside && name ? <Spacer /> : null}
      {controls}
      {align !== "right" ? <Spacer /> : null}
    </HStack>
  );

  return (
    <VStack spacing={thin ? 2 : 8} fillWidth padding={embedded ? 0 : thin ? 4 : 8} align="leading">
      {!inside && !embedded && name ? title : null}
      {unavailable ? <Text style="caption" color="secondary">{s.unavailable}</Text> : null}
      {row}
    </VStack>
  );
}
void fmt;
