import { HStack, Icon, Image, Pressable, Spacer, Text, VStack, entityIcon, useAction, useConfig, useEntities, useEntity, useLocale, useTemplate, type HassEntity, type JSONValue } from "@homatic/sdk";
import {
  MAX_BUTTONS, MAX_TEMPLATES, STATES_ON, actionFor, boxOf, friendlyName, isObj, isTemplate, layoutOf, partStyles, resolveButton, templatePaths, textOption, variable, withRendered, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

export default function PaperButtonsRow() {
  const rawConfig = useConfig<Obj>();
  // Jinja templates in `name`, `state`, `icon` and `image` of the buttons are rendered by Home Assistant (the first 8).
  const found = templatePaths(rawConfig);
  const slots = found.slice(0, MAX_TEMPLATES);
  const t = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => useTemplate(slots[k]?.path ?? null, { variables: { entity: slots[k]?.entity ?? null, config: slots[k]?.button ?? null } })); // eslint-disable-line react-hooks/rules-of-hooks
  const results: Record<string, string | undefined> = {};
  slots.forEach((x, k) => { results[x.path] = t[k]!.result ?? ""; });
  const config = withRendered(rawConfig, results);
  const failed = slots.some((_, k) => t[k]!.error);
  const skipped = found[MAX_TEMPLATES]?.path;
  const s = strings(useLocale().language);
  const all = useEntities();
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const lookup = (id: string): HassEntity => byId.get(id) ?? { entity_id: id, state: "unavailable", attributes: {}, last_changed: "", last_updated: "" };

  if (!Array.isArray(config.buttons) || config.buttons.length === 0) return <Text color="error">{s.noButtons}</Text>;
  if (config.buttons.some((b) => Array.isArray(b))) return <Text color="error">{s.nested}</Text>;

  const base = isObj(config.base_config) ? config.base_config : undefined;
  const buttons = config.buttons.slice(0, MAX_BUTTONS)
    .map((b) => resolveButton(b, base, config.preset, config.align_icons))
    .filter((b): b is Obj => b !== undefined);
  const templated = skipped ?? ["name", "icon", "image", "state"].map((k) => (buttons.some((b) => isTemplate(b[k])) ? k : undefined)).find(Boolean);

  return (
    <VStack spacing={4} align="leading">
      <HStack spacing={8}>
        <Spacer />
        {buttons.map((b, i) => <PaperButton key={i} b={b} lookup={lookup} s={s} />)}
        <Spacer />
      </HStack>
      {failed && <Text style="caption" color="warning">{s.templateFailed}</Text>}
      {templated && <Text style="caption" color="warning">{s.template(templated)}</Text>}
    </VStack>
  );
}

function PaperButton({ b, lookup, s }: { b: Obj; lookup: (id: string) => HassEntity; s: Strings }) {
  const entityId = typeof b.entity === "string" && b.entity !== "" ? b.entity : undefined;
  const e = useEntity(entityId);
  const run = useAction();
  const mushroom = b.preset_mushroom === true;

  // The displayed state (default for an entity button: its state, upper case) drives `active`, `state_text`,
  // `state_icons` and `state_styles`, all matched in lower case.
  const stateOpt = b.state === undefined && entityId ? e.state.toUpperCase() : textOption(b.state, b, e, lookup);
  const stateText = typeof stateOpt === "string" ? stateOpt : undefined;
  const key = stateText?.toLowerCase();
  const mapped = isObj(b.state_text) && key !== undefined && typeof b.state_text[key] === "string" ? (b.state_text[key] as string) : stateText;
  const active = key !== undefined && (Array.isArray(b.active) ? b.active.map((x) => String(x).toLowerCase()) : typeof b.active === "string" ? [b.active.toLowerCase()] : STATES_ON).includes(key);
  const unavailable = entityId !== undefined && e.state === "unavailable";

  const css = partStyles(b, key);
  const button = boxOf(css.button);
  const color = unavailable
    ? variable(css.button, ["--pbs-button-unavailable-color", "--pbs-button-rgb-unavailable-color"]) ?? "off"
    : active
      ? button.color ?? variable(css.button, ["--pbs-button-active-color", "--pbs-button-rgb-active-color"]) ?? "accent"
      : button.color ?? variable(css.button, ["--pbs-button-color", "--pbs-button-rgb-color"]) ?? (mushroom ? "primary" : "secondary");
  const fill = active ? variable(css.button, ["--pbs-button-bg-active-color", "--pbs-button-rgb-bg-active-color"]) : variable(css.button, ["--pbs-button-bg-color", "--pbs-button-rgb-bg-color"]);
  const background = button.background ?? fill ?? (mushroom ? color : undefined);
  const backgroundOpacity = button.background || fill ? 1 : mushroom ? (active ? 0.2 : 0.05) : undefined;

  const iconName = b.icon === false ? null
    : isObj(b.state_icons) && key !== undefined && typeof b.state_icons[key] === "string" ? (b.state_icons[key] as string)
    : typeof b.icon === "string" && !isTemplate(b.icon) && b.icon !== "" ? b.icon
    : entityId ? entityIcon(e) : null;
  const image = typeof b.image === "string" && /^\/local\//.test(b.image) ? b.image : null;
  const nameOpt = textOption(b.name, b, e, lookup);
  const name = nameOpt === false ? null : nameOpt ?? (entityId ? friendlyName(e) : null);

  const part = (item: string) => {
    const p = boxOf(css[item]);
    if (item === "icon") return image
      ? <Image key={item} path={image} width={p.width ?? 24} height={p.height ?? 24} cornerRadius={p.cornerRadius ?? 0} contentMode="fill" />
      : iconName ? <Icon key={item} name={iconName} size={p.size ?? 24} color={p.color ?? color} /> : null;
    const text = item === "name" ? name : mapped ?? null;
    return text === null || text === "" ? null : <Text key={item} size={p.size} color={p.color ?? color} lineLimit={1}>{text}</Text>;
  };
  const columns = layoutOf(b.layout as JSONValue | undefined).map((col, i) => {
    const parts = col.map(part).filter(Boolean);
    return parts.length === 0 ? null : col.length > 1 ? <VStack key={i} spacing={2} align="center">{parts}</VStack> : parts[0];
  }).filter(Boolean);

  // The mushroom preset's 42 pt square fits an icon; a button showing text keeps its natural width.
  const iconOnly = layoutOf(b.layout as JSONValue | undefined).flat().every((item) => item === "icon" || !(item === "name" ? name : mapped));
  const tap = actionFor(b, "tap");
  const hold = actionFor(b, "hold");
  const dbl = actionFor(b, "double_tap");
  const fire = (a: ReturnType<typeof actionFor>) => () => { run(a, entityId).catch(() => {}); };
  const tooltip = typeof b.tooltip === "string" && b.tooltip !== "" ? b.tooltip : undefined;
  const label = tooltip ?? name ?? iconName ?? entityId ?? "Button";

  return (
    <Pressable
      accessibilityLabel={label}
      {...(tap ? { onPress: fire(tap) } : {})}
      {...(hold ? { onLongPress: fire(hold) } : {})}
      {...(dbl ? { onDoubleTap: fire(dbl) } : {})}
      disabled={!tap && !hold && !dbl}
      padding={8} cornerRadius={button.cornerRadius ?? (mushroom ? 12 : 8)}
      {...(background ? { background, backgroundOpacity: backgroundOpacity ?? 1 } : {})}
      {...(button.width !== undefined ? { width: button.width } : mushroom && iconOnly ? { width: 42 } : {})}
      {...(button.height !== undefined ? { height: button.height } : mushroom ? { height: 42 } : {})}
      {...(button.opacity !== undefined ? { opacity: button.opacity } : unavailable ? { opacity: 0.5 } : {})}
    >
      <HStack spacing={6} align="center">{columns}</HStack>
    </Pressable>
  );
}
