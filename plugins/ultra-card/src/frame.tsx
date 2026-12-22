/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "./ui.ts";
// A module in its frame: visibility, design, unified template, actions; and lists of child modules.
import { HStack, Spacer, Text, VStack } from "./ui.ts";
import { Gate } from "./conditions.tsx";
import { Box, lookOf } from "./design.tsx";
import { EnvContext, useEnv } from "./env.ts";
import { Gesture, gesturesOf, legacyClick, live, useRun } from "./actions.tsx";
import { idx, objs, str, truthy, type Obj } from "./model.ts";
import { T, useUnified } from "./modules/common.tsx";
import { REGISTRY, UNSUPPORTED } from "./modules/index.ts";

export function ModuleFrame({ m, path }: { m: Obj; path: string }) {
  const env = useEnv();
  const type = str(m.type) ?? "";
  if (type === "pagebreak") return null;
  const spec = REGISTRY[type];
  if (!spec) {
    const reason = UNSUPPORTED[type];
    return (
      <VStack padding={8} cornerRadius={8} background={reason ? "secondary" : "error"} fillWidth={env.fill}>
        <Text style="caption" color={reason ? "secondary" : "error"} lineLimit={3}>{reason ? env.s.unsupported(type, reason) : env.s.unknownModule(type || "?")}</Text>
      </VStack>
    );
  }
  return <Gate el={m} path={path}><Body m={m} path={path} type={type} /></Gate>;
}

function Body({ m, path, type }: { m: Obj; path: string; type: string }) {
  const env = useEnv();
  const spec = REGISTRY[type]!;
  const entity = str(m[spec.entityKey ?? "entity"]);
  const tpl = useUnified(m, path, entity);
  const run = useRun();
  if (tpl && tpl.visible !== undefined && truthy(tpl.visible) === false) return null;
  const g = gesturesOf(m, entity, { tapDefault: !spec.own && !spec.layout && !!entity && !m.single_click_action });
  // Legacy image actions (`single_click_action` with `single_*` fields).
  if (!g.tap && str(m.single_click_action)) g.tap = legacyClick(str(m.single_click_action), m, str(m.single_entity) ?? entity, "single_");
  const look = lookOf(m, env, { ownBackground: spec.ownBackground, ...(env.legacyMargins ? { defaultMargin: [8, 0, 8, 0] as [number, number, number, number] } : {}) });
  const C = spec.C;
  const body = <C m={m} path={path} tpl={tpl} run={run} g={g} />;
  const press = !spec.own && !env.inert && live(g);
  return (
    <Box look={look}>
      {press ? <Gesture g={g} go={run.go} fill={env.fill} label={str(m.name) ?? type}>{body}</Gesture> : body}
      {tpl?._error ? <T style="caption" color="error">{env.s.templateError}</T> : null}
      {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
    </Box>
  );
}

/** Child modules stacked vertically (columns, vertical layouts, popups, tabs). */
export function ModuleList({ modules, path, spacing, align, fill = true }: { modules: Obj[]; path: string; spacing: number; align?: "leading" | "center" | "trailing"; fill?: boolean }) {
  const env = useEnv();
  return (
    <EnvContext.Provider value={{ ...env, fill }}>
      <VStack spacing={spacing} align={align ?? "leading"} fillWidth={env.fill}>
        {modules.map((c, i) => <ModuleFrame key={str(c.id) ?? i} m={c} path={idx(path, "modules", i)} />)}
      </VStack>
    </EnvContext.Provider>
  );
}

/** Child modules side by side (horizontal layouts): each gets an equal share of the width as its limit. */
export function ModuleRow({ modules, path, spacing, align, keyName = "modules", justify }: {
  modules: Obj[]; path: string; spacing: number; align?: "top" | "center" | "bottom"; keyName?: string; justify?: string;
}) {
  const env = useEnv();
  const n = Math.max(1, modules.length);
  const share = Math.max(0, Math.floor((env.width - spacing * (n - 1)) / n));
  const between = justify === "space-between" || justify === "justify" || justify === "space-around" || justify === "space-evenly";
  const items = modules.map((c, i) => <ModuleFrame key={str(c.id) ?? i} m={c} path={idx(path, keyName, i)} />);
  const spaced = between ? items.flatMap((x, i) => (i === 0 ? (justify === "space-around" || justify === "space-evenly" ? [<Spacer0 key="s0" />, x] : [x]) : [<Spacer0 key={`s${i}`} />, x])) : items;
  if (between && (justify === "space-around" || justify === "space-evenly")) spaced.push(<Spacer0 key="end" />);
  return (
    <EnvContext.Provider value={{ ...env, width: share, fill: false }}>
      <HStack spacing={spacing} align={align ?? "center"} fillWidth={env.fill}>
        {justify === "center" || justify === "right" ? <Spacer0 key="l" /> : null}
        {spaced}
        {justify === "center" || justify === "left" || justify === undefined ? <Spacer0 key="r" /> : null}
      </HStack>
    </EnvContext.Provider>
  );
}

const Spacer0 = () => <Spacer minLength={0} />;

