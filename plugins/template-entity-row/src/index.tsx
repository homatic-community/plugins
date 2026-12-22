import { useState } from "react";
import {
  HStack, Icon, Image, Pressable, Spacer, Text, Toggle, VStack,
  useAction, useConfig, useEntity, useLocale, useTemplate,
  type HomaticError, type JSONValue,
} from "@homatic/sdk";
import { TEMPLATED, cssColor, entityIcon, entityId, isFalse, isTemplate, isTrue, localImage, parseAction, stateActive, type Option } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Config = Partial<Record<Option, JSONValue>> & Record<string, JSONValue>;

interface Value { value: JSONValue | undefined; loading: boolean; error: boolean }

/** Every option, rendered through HA when it holds a template (one live subscription each), else as written. */
function useOptions(config: Config): Record<Option, Value> {
  const variables = { config };
  const out = {} as Record<Option, Value>;
  for (const k of TEMPLATED) {
    const raw = config[k];
    const tpl = isTemplate(raw);
    // The list is fixed, so the hooks run in the same order on every render.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const t = useTemplate(tpl ? k : null, { variables });
    out[k] = tpl ? { value: t.result, loading: t.loading, error: !!t.error } : { value: raw, loading: false, error: false };
  }
  return out;
}

const text = (v: Value) => v.value === undefined || v.value === null ? undefined : typeof v.value === "string" ? v.value : String(v.value);

function formatState(e: { state: string; attributes: Record<string, JSONValue> }, s: Strings): string {
  const unit = typeof e.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "";
  if (unit && e.state !== "" && !Number.isNaN(Number(e.state))) return `${e.state} ${unit}`;
  return s.state[e.state] ?? e.state.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function action(v: Value, fallback: Record<string, JSONValue> | undefined): Record<string, JSONValue> | undefined {
  if (v.value && typeof v.value === "object" && !Array.isArray(v.value)) return v.value as Record<string, JSONValue>;
  if (typeof v.value === "string") return parseAction(v.value);
  return v.value === undefined ? fallback : undefined;
}

export default function TemplateEntityRow() {
  const config = useConfig<Config>();
  const { language } = useLocale();
  const s = strings(language);
  const o = useOptions(config);
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);

  const id = entityId(text(o.entity));
  const e = useEntity(id);
  const has = !!id && e.state !== "unavailable";

  // `condition`: set but not "true" (yet) hides the row.
  if (config.condition !== undefined && !isTrue(o.condition.value)) return null;

  const fail = (err: HomaticError) => setFailed(err.code);
  const go = (a: Record<string, JSONValue> | undefined) => () => {
    setFailed(null);
    void run(a, id).catch(fail);
  };

  const name = o.name.error ? s.templateError : text(o.name) ?? (id ? String(e.attributes.friendly_name ?? id) : "");
  const state = o.state.error ? s.templateError : text(o.state) ?? (id ? formatState(e, s) : undefined);
  const secondary = failed ? s.failed(failed) : o.secondary.error ? s.templateError : text(o.secondary);

  const activeSet = o.active.value !== undefined && !o.active.loading;
  const active = activeSet && isTrue(o.active.value) ? true : activeSet && isFalse(o.active.value) ? false : id ? stateActive(e) : false;
  const color = cssColor(text(o.color)) ?? (active ? "on" : undefined);

  const image = localImage(text(o.image));
  const iconName = text(o.icon)?.trim();
  const picture = !iconName && id && typeof e.attributes.entity_picture === "string";
  const icon = image
    ? <Image path={image} width={40} height={40} cornerRadius={20} contentMode="fill" />
    : picture
      ? <Image entity={id} width={40} height={40} cornerRadius={20} contentMode="fill" />
      : <Icon name={iconName || (id ? entityIcon(e) : "mdi:bookmark")} size={24} color={color} width={40} />;

  const toggle = isTrue(o.toggle.value) && !!id;
  const tap = action(o.tap_action, id ? { action: "more-info" } : undefined);
  const hold = action(o.hold_action, undefined);
  const double = action(o.double_tap_action, undefined);
  const live = (a: Record<string, JSONValue> | undefined) => !!a && a.action !== "none";

  const row = (
    <HStack spacing={12} fillWidth>
      {icon}
      <VStack spacing={2} align="leading">
        <Text lineLimit={2}>{name}</Text>
        {secondary ? <Text style="caption" color={failed ? "error" : "secondary"} lineLimit={2}>{secondary}</Text> : null}
      </VStack>
      <Spacer />
      {toggle
        ? <Toggle value={e.state === "on"} disabled={!has} accessibilityLabel={name} onChange={() => go({ action: "toggle" })()} />
        : state !== undefined ? <Text color={o.state.error ? "error" : undefined}>{state}</Text> : null}
    </HStack>
  );

  if (!live(tap) && !live(hold) && !live(double)) return row;
  return (
    <Pressable
      accessibilityLabel={name}
      onPress={live(tap) ? go(tap) : undefined}
      onLongPress={live(hold) ? go(hold) : undefined}
      onDoubleTap={live(double) ? go(double) : undefined}
    >
      {row}
    </Pressable>
  );
}
