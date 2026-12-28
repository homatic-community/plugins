import { useState } from "react";
import { HStack, Path, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { BASE_PATH, COLOURS, levelOf, stripeColour, stripePath, uvOf } from "./model.ts";
import { strings } from "./strings.ts";

type Obj = Record<string, JSONValue>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
const LEVEL_COLOUR = ["#2e7d32", "#f9a825", "#ef6c00", "#d32f2f", "#8a2be2"];

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const s = strings(str(c.language), language);
  const id = str(c.entity);
  const e = useEntity(id);
  const run = useAction();
  const [error, setError] = useState<string | undefined>();
  const name = str(c.name) ?? "UV Index";
  if (c.show_warning === true) return <VStack spacing={4} align="leading"><Text style="headline">{name}</Text><Text color="warning">{s.warning}</Text></VStack>;
  if (c.show_error === true) return <VStack spacing={4} align="leading"><Text style="headline">{name}</Text><Text color="error">{s.error}</Text></VStack>;
  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (e.state === "unavailable" && !Object.keys(e.attributes).length) return <Text color="error">{s.gone(id)}</Text>;

  const uv = uvOf(e.state);
  const level = levelOf(uv);
  const W = Math.min(Math.floor(width * 0.5), 180), H = Math.round((W * 136) / 162);
  const a = (k: string, fallback: Obj | undefined) => (isObj(c[k]) ? (c[k] as Obj) : fallback);
  const tap = () => { setError(undefined); run(a("tap_action", { action: "more-info" }), id).catch(() => setError(s.failed)); };
  const hold = isObj(c.hold_action) ? () => { setError(undefined); run(c.hold_action as Obj, id).catch(() => setError(s.failed)); } : undefined;
  const dbl = isObj(c.double_tap_action) ? () => { setError(undefined); run(c.double_tap_action as Obj, id).catch(() => setError(s.failed)); } : undefined;
  const view = "0 0 162 136";
  const stripes = Array.from({ length: 12 }, (_, i) => i + 1);
  return (
    <Pressable onPress={tap} onLongPress={hold} onDoubleTap={dbl} accessibilityLabel={`${name}: ${uv}`}>
      <VStack spacing={8} align="leading">
        <Text style="headline">{name}</Text>
        <HStack spacing={16}>
          <ZStack width={W} height={H}>
            {stripes.map((k) => <Path key={k} d={stripePath(k)} viewBox={view} width={W} height={H} fill={stripeColour(k, uv)} />)}
            <Path d={BASE_PATH} viewBox={view} width={W} height={H} fill={COLOURS.low} />
          </ZStack>
          <VStack spacing={10} align="leading">
            <VStack spacing={0} align="leading">
              <Text size={13} weight="bold">{s.index}</Text>
              <Text size={26} weight="semibold" monospacedDigit>{String(uv)}</Text>
            </VStack>
            <VStack spacing={0} align="leading">
              <Text size={13} weight="bold">{s.risk}</Text>
              <Text size={18} weight="semibold" color={LEVEL_COLOUR[level] as never}>{s.levels[level]}</Text>
            </VStack>
          </VStack>
        </HStack>
        {error ? <Text style="caption" color="error">{error}</Text> : null}
      </VStack>
    </Pressable>
  );
}
