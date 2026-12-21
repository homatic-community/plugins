import { useState } from "react";
import { ChildCard, HStack, Icon, Pressable, Spacer, Text, Toggle, VStack, entityIcon, stateActive, useAction, useConfig, useEntity, useLocale, useNow, useService, type JSONValue } from "@homatic/sdk";
import {
  MAX_DEPTH, MAX_ROWS, TOGGLE_DOMAINS, ago, asAction, asRow, domain, hasFoldAction, headClickable, headOf, isFold, isFoldAction, isObject, merged, padding, rowsOf,
  type FoldConfig, type Row,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

export default function FoldEntityRow() {
  const config = useConfig<FoldConfig & Record<string, JSONValue>>();
  const s = strings(useLocale().language);
  return <Fold config={config} path="" depth={1} s={s} />;
}

/** One fold: a head row with a chevron, and its rows underneath while open. `path` is the config path of this fold. */
function Fold({ config, path, depth, s }: { config: FoldConfig; path: string; depth: number; s: Strings }) {
  const [open, setOpen] = useState(config.open === true);
  const head = headOf(config);
  const headEntity = useEntity(typeof head?.entity === "string" ? head.entity : undefined);
  if (!head) return <Text color="error">{s.noHead}</Text>;
  const items = rowsOf(config);
  const pre = path === "" ? "" : `${path}.`;
  const headPath = config.entity !== undefined ? `${pre}entity` : `${pre}head`;
  const toggle = () => setOpen((o) => !o);
  const stateColor = typeof config.state_color === "boolean" ? config.state_color : undefined;
  // A group head would fill the fold with its members, but those aren't readable unless listed.
  // Rows are drawn by the app (`ChildCard as="row"`: every row type). Only what the app can't do from the config as
  // written is drawn here: a `group_config` / `state_color` merged into the rows, and rows whose action folds this fold.
  const merging = (isObject(config.group_config) && Object.keys(config.group_config).length > 0) || stateColor !== undefined;
  const ownHead = merging && stateColor !== undefined || hasFoldAction(head);
  const clickable = headClickable(config, head);
  const missing = items === undefined && Array.isArray(headEntity.attributes.entity_id);

  return (
    <VStack spacing={4} align="leading">
      <HStack spacing={8}>
        {ownHead
          ? <Row row={merged(head, undefined, stateColor)} path={headPath} onFold={toggle} s={s} foldTap={clickable} open={open} />
          : clickable && head.tap_action === undefined
            ? <Pressable fillWidth onPress={toggle} accessibilityLabel={open ? s.fold : s.unfold}><ChildCard as="row" configPath={headPath} fillWidth /></Pressable>
            : <ChildCard as="row" configPath={headPath} fillWidth />}
        <Pressable onPress={toggle} accessibilityLabel={open ? s.fold : s.unfold} padding={4}>
          <Icon name={open ? "mdi:chevron-up" : "mdi:chevron-down"} size={22} color="secondary" />
        </Pressable>
      </HStack>
      {open && (
        <HStack spacing={0} align="top">
          <VStack width={padding(config)} />
          <VStack spacing={8} align="leading" fillWidth>
            {missing && <Text style="caption" color="warning">{s.groupMembers}</Text>}
            {items === undefined && !missing && <Text style="caption" color="error">{s.noEntities}</Text>}
            {(items ?? []).slice(0, MAX_ROWS).map((it, i) => {
              const r = asRow(it);
              if (!r) return <Text key={i} style="caption" color="error">{s.unknownRow(i + 1)}</Text>;
              const rowPath = `${pre}${config.entities !== undefined ? "entities" : "items"}[${i}]`;
              if (!merging && !hasFoldAction(r)) return <ChildCard key={i} as="row" configPath={rowPath} fillWidth />;
              const row = merged(r, config.group_config, stateColor);
              if (isFold(r)) {
                return depth >= MAX_DEPTH
                  ? <Text key={i} style="caption" color="error">{s.tooDeep}</Text>
                  : <Fold key={i} config={{ ...(row as FoldConfig), state_color: row.state_color as boolean | undefined }} path={rowPath} depth={depth + 1} s={s} />;
              }
              return <Row key={i} row={row} path={rowPath} onFold={toggle} s={s} />;
            })}
            {(items?.length ?? 0) > MAX_ROWS && <Text style="caption" color="secondary">{s.more(items!.length - MAX_ROWS)}</Text>}
          </VStack>
        </HStack>
      )}
    </VStack>
  );
}

/** A row of the fold: the entity row (icon, name, state or switch), a `section` label or a `divider`. Any other row
 *  type is handed to the app as a child card. */
function Row({ row, path, onFold, s, foldTap = false, open = false }: { row: Row; path: string; onFold: () => void; s: Strings; foldTap?: boolean; open?: boolean }) {
  const t = typeof row.type === "string" ? row.type : "";
  if (t === "section") {
    const label = typeof row.label === "string" ? row.label : "";
    const text = <HStack spacing={8}><Text style="subheadline" weight="semibold" color="secondary" lineLimit={1}>{label}</Text><Spacer /></HStack>;
    return foldTap ? <Pressable fillWidth onPress={onFold} accessibilityLabel={open ? s.fold : s.unfold}>{text}</Pressable> : text;
  }
  if (t === "divider") return <VStack height={1} fillWidth background="secondary" backgroundOpacity={0.3} />;
  if (t !== "" && t !== "entity" && t !== "simple-entity") return <ChildCard as="row" configPath={path} fillWidth />;
  // A clickable head folds on tap, like the original's `tap_action: fire-dom-event` swap, unless the head has its own action.
  return <EntityRow row={foldTap && row.tap_action === undefined ? { ...row, tap_action: { action: "fire-dom-event", fold_row: true } } : row} onFold={onFold} s={s} />;
}

function EntityRow({ row, onFold, s }: { row: Row; onFold: () => void; s: Strings }) {
  const id = typeof row.entity === "string" ? row.entity : undefined;
  const e = useEntity(id);
  const run = useAction();
  const call = useService();
  const { language } = useLocale();
  const now = useNow(60_000);
  if (!id) return null;
  const off = e.state === "unavailable";
  const toggleable = TOGGLE_DOMAINS.includes(domain(id)) && row.toggle !== false && !off;
  const name = typeof row.name === "string" ? row.name : String(e.attributes.friendly_name ?? id);
  const icon = typeof row.icon === "string" ? row.icon : entityIcon(e);
  const active = stateActive(e);
  const colored = row.state_color === true;
  const unit = typeof e.attributes.unit_of_measurement === "string" ? ` ${e.attributes.unit_of_measurement}` : "";
  const info = row.secondary_info;
  const secondary = info === "entity-id" ? id
    : info === "last-changed" ? ago(e.last_changed, now, language)
    : info === "last-updated" ? ago(e.last_updated, now, language)
    : "";
  const tap = row.tap_action;
  const onTap = () => {
    if (isFoldAction(tap)) return onFold();
    run(asAction(tap) ?? { action: "more-info" }, id).catch(() => {});
  };
  return (
    <HStack spacing={10}>
      <Pressable onPress={onTap} accessibilityLabel={name} fillWidth>
        <HStack spacing={10}>
          <Icon name={icon} size={22} color={off ? "off" : colored && active ? "accent" : "secondary"} />
          <VStack spacing={2} align="leading">
            <Text lineLimit={1}>{name}</Text>
            {secondary !== "" && <Text style="caption" color="secondary" lineLimit={1}>{secondary}</Text>}
          </VStack>
          <Spacer />
          {!toggleable && <Text color="secondary" lineLimit={1}>{off ? s.unavailable : `${e.state}${unit}`}</Text>}
        </HStack>
      </Pressable>
      {toggleable && (
        <Toggle value={e.state === "on"} accessibilityLabel={name}
          onChange={() => { call(domain(id), "toggle", undefined, { entity_id: id }).catch(() => {}); }} />
      )}
    </HStack>
  );
}
