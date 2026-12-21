import type { ReactNode } from "react";
import { HStack, Icon, Image, Pressable, Spacer, Text, Toggle, VStack, entityIcon, useAction, useConfig, useEntities, useEntity, useLayout, useLocale, useNow, useService, useTemplate, type HassEntity, type JSONValue } from "@homatic/sdk";
import {
  MAX_ENTITIES, TOGGLE_DOMAINS, actionDone, asAction, asSpec, clock, colour, colourFor, domainOf, formatValue, gap, hidden, isMissing, isObj,
  MAX_TEMPLATES, isTemplate, nameOf, rawValue, stateText, templatePaths, withRendered, type Obj, type Spec,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

interface Ctx { s: Strings; language: string; uses24h: boolean; now: number; lookup: (id: string) => HassEntity }

/** Renders the first 8 templates in the config (one live subscription each) and returns the config with their text. */
function useRendered(config: Obj): { config: Obj; failed: boolean; skipped: string | undefined } {
  const found = templatePaths(config);
  const vars = isObj(config.vars) ? config.vars : {};
  const slots = found.slice(0, MAX_TEMPLATES);
  // A fixed number of hooks on every render; unused slots send nothing.
  const t = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => useTemplate(slots[k]?.path ?? null, { variables: { ...vars, entity: slots[k]?.entity ?? null } })); // eslint-disable-line react-hooks/rules-of-hooks
  const results: Record<string, string | undefined> = {};
  slots.forEach((x, k) => { results[x.path] = t[k]!.result ?? ""; });
  return { config: withRendered(config, results), failed: slots.some((_, k) => t[k]!.error), skipped: found[MAX_TEMPLATES]?.path };
}

export default function MultipleEntityRow() {
  const rawConfig = useConfig<Obj>();
  const { config, failed, skipped } = useRendered(rawConfig);
  const layout = useLayout();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const all = useEntities();
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const lookup = (id: string): HassEntity => byId.get(id) ?? { entity_id: id, state: "unavailable", attributes: {}, last_changed: "", last_updated: "" };
  const ctx: Ctx = { s, language, uses24h, now, lookup };

  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const main = useEntity(id);
  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (config.entities !== undefined && !Array.isArray(config.entities)) return <Text color="error">{s.badEntities}</Text>;

  const extras = (Array.isArray(config.entities) ? config.entities : []).slice(0, MAX_ENTITIES)
    .map((v) => asSpec(v, id)).filter((x): x is Spec => x !== undefined);
  const showState = config.show_state !== false;
  const mainSpec: Spec = { ...config, entity: id };
  const mainValue = showState ? <Value key="main" spec={mainSpec} header={typeof config.state_header === "string" ? config.state_header : null} ctx={ctx} isMain rowColor={config.color} /> : null;
  const others = extras.map((x, i) => <Value key={i} spec={x} header={undefined} ctx={ctx} rowColor={config.color} />);
  const values = config.show_state_first === true ? [mainValue, ...others] : [...others, mainValue];
  const column = config.column === true;
  // `wrap`: values that don't fit the card's width (about 72 pt each beside a 150 pt icon and name) go on further lines.
  const shownValues = values.filter(Boolean);
  const perLine = Math.max(1, Math.floor((layout.width - 150) / 72));
  const lines = config.wrap === true && !column && shownValues.length > perLine
    ? Array.from({ length: Math.ceil(shownValues.length / perLine) }, (_, i) => shownValues.slice(i * perLine, (i + 1) * perLine))
    : null;
  const align = config.align === "top" || config.align === "bottom" ? config.align : "center";
  const spacing = 12;

  return (
    <VStack spacing={4} align="leading">
      <HStack spacing={10} align={align}>
        <Head config={config} entity={main} ctx={ctx} />
        <Spacer />
        {column ? <VStack spacing={4} align="trailing">{values}</VStack>
          : lines ? <VStack spacing={6} align="trailing">{lines.map((l, i) => <HStack key={i} spacing={spacing} align={align}>{l}</HStack>)}</VStack>
          : <HStack spacing={spacing} align={align}>{values}</HStack>}
      </HStack>
      {failed && <Text style="caption" color="warning">{s.templateFailed}</Text>}
      {skipped && <Text style="caption" color="warning">{s.template(skipped)}</Text>}
    </VStack>
  );
}

/** The left part: icon, name and secondary info; tapping it runs the row's actions. */
function Head({ config, entity, ctx }: { config: Obj; entity: HassEntity; ctx: Ctx }) {
  const run = useAction();
  const id = entity.entity_id;
  const friendly = String(entity.attributes.friendly_name ?? id);
  const name = nameOf(config.name as JSONValue | undefined, friendly);
  const color = colourFor(config, entity.state, undefined);
  const icon = iconFor(config, entity);
  const second = secondary(config.secondary_info as JSONValue | undefined, entity, ctx);
  const press = actionHandlers(run, id, config);
  const nameGap = gap(config.name_gap) ?? 12;
  return (
    <Pressable {...press} accessibilityLabel={name ?? friendly}>
      <HStack spacing={nameGap}>
        {typeof config.image === "string" && /^\/local\//.test(config.image)
          ? <Image path={config.image} width={28} height={28} cornerRadius={14} contentMode="fill" />
          : <Icon name={icon} size={24} color={isMissing(entity) ? "off" : color ?? "secondary"} />}
        {(name !== null || second) && (
          <VStack spacing={2} align="leading">
            {name !== null && <Text lineLimit={1}>{name}</Text>}
            {second && <Text style="caption" color="secondary" lineLimit={1}>{second}</Text>}
          </VStack>
        )}
      </HStack>
    </Pressable>
  );
}

function iconFor(spec: Obj, e: HassEntity): string {
  const map = isObj(spec.state_icon) ? spec.state_icon : undefined;
  if (map && typeof map[e.state] === "string") return map[e.state] as string;
  if (typeof spec.icon === "string" && spec.icon !== "") return spec.icon;
  return entityIcon(e);
}

const KEYWORDS = ["entity-id", "last-changed", "last-updated", "last-triggered", "position", "tilt-position", "brightness"];

/** `secondary_info`: text, one of HA's keywords, or an object picking another entity / attribute. */
function secondary(info: JSONValue | undefined, main: HassEntity, ctx: Ctx): string {
  if (info === undefined || info === null || info === false) return "";
  if (typeof info === "string") {
    if (!KEYWORDS.includes(info)) return isTemplate(info) ? "" : info;
    const rel = (iso: unknown) => formatValue(iso, "relative", { ...ctx, language: ctx.language }) ?? "";
    switch (info) {
      case "entity-id": return main.entity_id;
      case "last-changed": return rel(main.last_changed);
      case "last-updated": return rel(main.last_updated);
      case "last-triggered": return rel(main.attributes.last_triggered);
      case "position": return typeof main.attributes.current_position === "number" ? `${main.attributes.current_position} %` : "";
      case "tilt-position": return typeof main.attributes.current_tilt_position === "number" ? `${main.attributes.current_tilt_position} %` : "";
      case "brightness": return typeof main.attributes.brightness === "number" ? `${Math.round((main.attributes.brightness / 255) * 100)} %` : "";
    }
  }
  if (!isObj(info)) return "";
  const e = typeof info.entity === "string" ? ctx.lookup(info.entity) : main;
  const attribute = typeof info.attribute === "string" ? info.attribute : undefined;
  const raw = rawValue(e, attribute);
  if ((info.hide_unavailable === true && (e.state === "unavailable" || e.state === "unknown" || (attribute !== undefined && (raw === undefined || raw === null)))) || hidden(info.hide_if as JSONValue | undefined, raw, ctx.lookup)) return "";
  const text = display(info as Spec, e, raw, ctx);
  const name = nameOf(info.name as JSONValue | undefined, "");
  return `${name ? `${name}: ` : ""}${text}`;
}

/** The text of a value: formatted, with its unit. */
function display(spec: Obj, e: HassEntity, raw: unknown, ctx: Ctx): string {
  // `template` replaces the value (already rendered by Home Assistant).
  if (typeof spec.template === "string") return spec.template;
  const attribute = typeof spec.attribute === "string" ? spec.attribute : undefined;
  const format = typeof spec.format === "string" ? spec.format : undefined;
  let text: string | undefined = format ? formatValue(raw, format, ctx) : undefined;
  if (text === undefined && (attribute === "last-changed" || attribute === "last-updated")) text = formatValue(raw, "relative", ctx);
  if (text === undefined) text = raw === undefined || raw === null ? ctx.s.missing : attribute === undefined ? stateText(String(raw), ctx.s) : Array.isArray(raw) ? raw.join(", ") : String(raw);
  const stateUnit = typeof e.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "";
  const unit = spec.unit === false ? "" : typeof spec.unit === "string" ? spec.unit : attribute === undefined ? stateUnit : "";
  return unit ? `${text} ${unit}` : text;
}

function actionHandlers(run: ReturnType<typeof useAction>, id: string, spec: Obj) {
  const go = (a: JSONValue | undefined, fallback?: JSONValue | undefined) => () => {
    const act = asAction(a) ?? asAction(fallback) ?? { action: "more-info" as const };
    run(act, id).catch(() => {});
  };
  const tap = spec.tap_action as JSONValue | undefined;
  const hold = spec.hold_action as JSONValue | undefined;
  const dbl = spec.double_tap_action as JSONValue | undefined;
  const onPress = actionDone(tap) || tap === undefined ? go(tap) : () => {};
  return {
    onPress,
    // Without a hold action a long press runs the tap action, like Home Assistant's rows.
    onLongPress: hold === undefined ? onPress : actionDone(hold) ? go(hold) : undefined,
    ...(actionDone(dbl) ? { onDoubleTap: go(dbl) } : {}),
  };
}

function Value({ spec, header, ctx, isMain = false, rowColor }: { spec: Spec; header: string | null | undefined; ctx: Ctx; isMain?: boolean; rowColor: JSONValue | undefined }) {
  const e = useEntity(spec.entity);
  const run = useAction();
  const call = useService();
  const attribute = typeof spec.attribute === "string" ? spec.attribute : undefined;
  const raw = rawValue(e, attribute);
  const entityGone = isMissing(e);
  const special = attribute === "last-changed" || attribute === "last-updated";
  const attrGone = attribute !== undefined && !special && (raw === undefined || raw === null);
  const hide = (spec.hide_unavailable === true && (e.state === "unavailable" || e.state === "unknown" || attrGone))
    || (!entityGone && hidden(spec.hide_if as JSONValue | undefined, raw, ctx.lookup));
  const fallback = typeof spec.default === "string" ? spec.default : null;
  const head = header === undefined ? nameOf(spec.name as JSONValue | undefined, String(e.attributes.friendly_name ?? spec.entity ?? "")) : header;

  let body: ReactNode;
  if (hide || entityGone) {
    // A missing entity is marked with a warning icon rather than silently dropped; `default` replaces either.
    if (fallback !== null) body = <Text>{fallback}</Text>;
    else if (hide) return null;
    else body = <Icon name="mdi:alert-circle-outline" size={22} color="warning" />;
  } else {
    const color = colourFor(spec, e.state, rowColor);
    const iconic = !isMain && (spec.icon === true || (typeof spec.icon === "string" && spec.icon !== "") || isObj(spec.state_icon));
    const press = actionHandlers(run, e.entity_id, spec);
    if (spec.toggle === true && TOGGLE_DOMAINS.includes(domainOf(e.entity_id))) {
      body = <Toggle value={e.state === "on"} accessibilityLabel={head ?? e.entity_id}
        onChange={() => { call(domainOf(e.entity_id), "toggle", undefined, { entity_id: e.entity_id }).catch(() => {}); }} />;
    } else if (iconic) {
      body = <Pressable {...press} accessibilityLabel={head ?? e.entity_id}><Icon name={iconFor(spec, e)} size={24} color={color ?? "secondary"} /></Pressable>;
    } else if (domainOf(e.entity_id) === "timer" && attribute === undefined && spec.format === undefined) {
      body = <Pressable {...press}><TimerText e={e} ctx={ctx} /></Pressable>;
    } else {
      body = <Pressable {...press} accessibilityLabel={head ?? e.entity_id}><Text color={isMain ? undefined : color} lineLimit={1}>{display(spec, e, raw, ctx)}</Text></Pressable>;
    }
  }
  return (
    <VStack spacing={2} align="center">
      {head !== null && head !== "" && <Text style="caption" color="secondary" lineLimit={1}>{head}</Text>}
      {body}
    </VStack>
  );
}

/** A timer's remaining time while it runs (`mm:ss`), `mm:ss (Paused)` when paused, else its state. */
function TimerText({ e, ctx }: { e: HassEntity; ctx: Ctx }) {
  const now = useNow(e.state === "active" ? 1000 : 60_000);
  if (e.state === "active") {
    const end = typeof e.attributes.finishes_at === "string" ? Date.parse(e.attributes.finishes_at) : NaN;
    return <Text monospacedDigit>{Number.isNaN(end) ? ctx.s.missing : clock((end - now) / 1000)}</Text>;
  }
  if (e.state === "paused") {
    const rem = typeof e.attributes.remaining === "string" ? e.attributes.remaining.split(":").reduce((a, p) => a * 60 + Number(p), 0) : NaN;
    return <Text monospacedDigit>{`${Number.isNaN(rem) ? ctx.s.missing : clock(rem)} (${ctx.s.paused})`}</Text>;
  }
  return <Text>{stateText(e.state, ctx.s)}</Text>;
}
