/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// cover: open / stop / close, position and tilt sliders, for one cover or several.
import { HStack, Spacer, VStack, entityIcon, useEntity } from "../ui.ts";
import { useEnv } from "../env.ts";
import { useRun } from "../actions.tsx";
import { clamp, list, nameOf, num, str, type Obj } from "../model.ts";
import { T, fmtState, type ModuleProps } from "./common.tsx";
import { Header, IconButton, LabeledRow, LiveSlider } from "./controls.tsx";

function Cover({ id, m }: { id: string; m: Obj }) {
  const env = useEnv();
  const e = useEntity(id);
  const run = useRun();
  const a = e.attributes;
  const down = e.state === "unavailable" || env.inert;
  const svc = (service: string, data: Record<string, number> = {}) => run.go({ action: "perform-action", perform_action: `cover.${service}`, ...(Object.keys(data).length ? { data } : {}), target: { entity_id: id } })();
  const pos = num(a.current_position);
  const tilt = num(a.current_tilt_position);
  const state = fmtState(e, env.s) + (m.show_position !== false && pos !== undefined ? ` · ${pos} %` : "");
  const buttons = (
    <HStack spacing={8}>
      <IconButton icon="mdi:arrow-up" label={env.s.open} onPress={() => svc("open_cover")} disabled={down} />
      {m.show_stop !== false ? <IconButton icon="mdi:stop" label={env.s.stop} onPress={() => svc("stop_cover")} disabled={down} /> : null}
      <IconButton icon="mdi:arrow-down" label={env.s.close} onPress={() => svc("close_cover")} disabled={down} />
    </HStack>
  );
  const compact = m.layout === "compact";
  return (
    <VStack spacing={8} fillWidth>
      {compact ? (
        <Header icon={m.show_icon !== false ? str(m.icon) ?? entityIcon(e) : undefined} title={m.show_title !== false ? str(m.name) ?? nameOf(e, id) : undefined} state={m.show_state !== false ? state : undefined}>{buttons}</Header>
      ) : (
        <>
          <Header icon={m.show_icon !== false ? str(m.icon) ?? entityIcon(e) : undefined} title={m.show_title !== false ? str(m.name) ?? nameOf(e, id) : undefined} state={m.show_state !== false ? state : undefined} />
          <HStack fillWidth>{m.alignment !== "left" ? <Spacer minLength={0} /> : null}{buttons}{m.alignment !== "right" ? <Spacer minLength={0} /> : null}</HStack>
        </>
      )}
      {m.show_position_control !== false && pos !== undefined ? (
        <LabeledRow label={env.s.position}><LiveSlider value={pos} min={0} max={100} step={1} onEnd={(value) => svc("set_cover_position", { position: Math.round(value) })} disabled={down} accessibilityLabel={env.s.position} width={clamp(env.width - 90, 80, 1000)} /></LabeledRow>
      ) : null}
      {m.show_tilt_control === true && tilt !== undefined ? (
        <LabeledRow label={env.s.tilt}><LiveSlider value={tilt} min={0} max={100} step={1} onEnd={(value) => svc("set_cover_tilt_position", { tilt_position: Math.round(value) })} disabled={down} accessibilityLabel={env.s.tilt} width={clamp(env.width - 90, 80, 1000)} /></LabeledRow>
      ) : null}
      {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
    </VStack>
  );
}

export function CoverModule({ m }: ModuleProps) {
  const env = useEnv();
  const ids = [str(m.entity), ...list(m.entities).map(String)].filter((x): x is string => !!x && x.includes(".")).filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 8);
  if (!ids.length) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  return <VStack spacing={14} fillWidth={env.fill}>{ids.map((id) => <Cover key={id} id={id} m={m} />)}</VStack>;
}
