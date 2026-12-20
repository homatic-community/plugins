/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "./ui.ts";
// Rows (a grid of columns) and columns (a stack of modules).
import { HStack, Spacer, VStack } from "./ui.ts";
import { Gate } from "./conditions.tsx";
import { Box, lookOf } from "./design.tsx";
import { EnvContext, useEnv } from "./env.ts";
import { Gesture, gesturesOf, live, useRun } from "./actions.tsx";
import { ModuleList, ModuleRow } from "./frame.tsx";
import { chunk, clamp, idx, num, obj, objs, rowTracks, str, trackWidths, type Obj } from "./model.ts";
import { T } from "./modules/common.tsx";

/** Layout id in effect on this device (`responsive_column_layouts.<device>` overrides, desktop uses the base). */
function layoutFor(row: Obj, device: string): { layout?: string; custom?: string } {
  const r = obj(obj(row.responsive_column_layouts)?.[device]);
  if (r && str(r.layout)) return { layout: str(r.layout), custom: str(r.custom_sizing) };
  return { layout: str(row.column_layout), custom: str(row.custom_column_sizing) };
}

export function RowView({ row, path }: { row: Obj; path: string }) {
  return <Gate el={row} path={path}><Row row={row} path={path} /></Gate>;
}

function Row({ row, path }: { row: Obj; path: string }) {
  const env = useEnv();
  const run = useRun();
  const g = gesturesOf(row, undefined);
  const hasActions = live(g) && !env.inert;
  const look = lookOf(row, env, {});
  // The original row has 8 px vertical padding unless the design sets padding.
  if (!look.padding.some((x) => x > 0) && row.padding === undefined) look.padding = [8, 0, 8, 0];
  if (row.full_width === false && num(row.width_percent) !== undefined && look.width === undefined) look.width = Math.round((env.width * clamp(num(row.width_percent)!, 10, 100)) / 100);
  const columns = objs(row.columns);
  const gap = clamp(num(row.gap) ?? 16, 0, 64);
  const { layout, custom } = layoutFor(row, env.device);
  const inner = Math.max(0, (look.width ?? env.width) - look.padding[1] - look.padding[3] - look.margin[1] - look.margin[3] - 2 * (look.borderWidth ?? 0));
  const tracks = rowTracks(layout, custom, columns.length, inner);
  const widths = trackWidths(tracks, inner, gap);
  const align = row.column_alignment === "middle" ? "center" : row.column_alignment === "bottom" ? "bottom" : "top";
  const lines = chunk(columns.map((c, i) => ({ c, i })), tracks.length);
  const body = (
    <EnvContext.Provider value={{ ...env, inert: env.inert || hasActions }}>
      <VStack spacing={gap} fillWidth>
        {lines.map((line, li) => (
          tracks.length === 1
            ? <ColumnView key={li} col={line[0]!.c} path={idx(path, "columns", line[0]!.i)} width={widths[0]!} fill />
            : (
              <HStack key={li} spacing={gap} align={align} fillWidth>
                {line.map(({ c, i }, k) => <ColumnView key={str(c.id) ?? i} col={c} path={idx(path, "columns", i)} width={widths[k]!} />)}
                {line.length < tracks.length ? <Spacer minLength={0} /> : null}
              </HStack>
            )
        ))}
      </VStack>
    </EnvContext.Provider>
  );
  return (
    <Box look={look}>
      {hasActions ? <Gesture g={g} go={run.go} fill>{body}</Gesture> : body}
      {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
    </Box>
  );
}

export function ColumnView({ col, path, width, fill }: { col: Obj; path: string; width: number; fill?: boolean }) {
  const env = useEnv();
  return (
    <EnvContext.Provider value={{ ...env, width, fill: true }}>
      <Gate el={col} path={path}><Column col={col} path={path} width={width} fill={!!fill} /></Gate>
    </EnvContext.Provider>
  );
}

function Column({ col, path, width, fill }: { col: Obj; path: string; width: number; fill: boolean }) {
  const env = useEnv();
  const run = useRun();
  const g = gesturesOf(col, undefined);
  const hasActions = live(g) && !env.inert;
  const look = lookOf(col, env, {});
  const ha = str(col.horizontal_alignment);
  const va = str(col.vertical_alignment);
  const align = ha === "center" ? "center" : ha === "right" ? "trailing" : "leading";
  const stretch = !ha || ha === "stretch" || ha === "left";
  const modules = objs(col.modules);
  const list = (
    <EnvContext.Provider value={{ ...env, inert: env.inert || hasActions }}>
      {ha === "space-between" || ha === "space-around" || ha === "justify"
        ? <RowOfModules modules={modules} path={path} justify={ha} />
        : <ModuleList modules={modules} path={path} spacing={look.gap ?? 0} align={align} fill={stretch} />}
    </EnvContext.Provider>
  );
  const placed = va === "center" || va === "bottom"
    ? <VStack spacing={0} fillWidth fillHeight>{<Spacer minLength={0} />}{list}{va === "center" ? <Spacer minLength={0} /> : null}</VStack>
    : list;
  return (
    <VStack spacing={0} {...(fill ? { fillWidth: true } : { width })} {...(va === "center" || va === "bottom" ? { fillHeight: true } : {})}>
      <Box look={look}>
        {hasActions ? <Gesture g={g} go={run.go} fill>{placed}</Gesture> : placed}
        {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
      </Box>
    </VStack>
  );
}

function RowOfModules({ modules, path, justify }: { modules: Obj[]; path: string; justify: string }) {
  return <ModuleRow modules={modules} path={path} spacing={0} justify={justify} />;
}
