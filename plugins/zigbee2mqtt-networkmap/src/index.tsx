import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button, HStack, Path, Pressable, Spacer, Text, VStack, ZStack,
  useConfig, useEntity, useLayout, useLocale, useNow, useRequest, useTheme,
} from "@homatic/sdk";
import type { HomaticError, JSONValue } from "@homatic/sdk";
import { DEFAULT_COLORS, connected, linePaths, options, placeNodes, transform, type MapNode, type NetMap, type Obj } from "./model.ts";
import { strings } from "./strings.ts";

const PROFILE = "z2m_networkmap";
const NODE_BUDGET = 430; // of the card's 500 nodes; the rest is chrome

const timeOf = (t: number, h24: boolean) => {
  const d = new Date(t);
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0");
  return h24 ? `${String(h).padStart(2, "0")}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
};
const short = (s: string, n = 18) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export default function Zigbee2mqttNetworkmap() {
  const config = useConfig<Obj>();
  const o = options(config);
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const { colorScheme } = useTheme();
  const now = useNow(60_000);
  const e = useEntity(o.entity);
  const [message, setMessage] = useState<Record<string, JSONValue> | null>(null);
  const req = useRequest<unknown>(PROFILE, message);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const auto = useRef(false);

  const fromEntity = useMemo(() => transform(e.attributes), [e.attributes]);
  const fromProfile = useMemo(() => transform(req.data), [req.data]);
  useEffect(() => { if (req.data !== undefined) setFetchedAt(now); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [req.data]);

  const ask = () => {
    if (o.topicError) return;
    const m = { type: "z2m_networkmap/get", base_topic: o.base, routes: o.routes };
    if (message === null) setMessage(m); else req.refresh();
  };
  // Like the original: no map in the entity on first load asks Zigbee2MQTT for one.
  useEffect(() => {
    if (auto.current || fromEntity || o.topicError) return;
    auto.current = true;
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromEntity]);

  // The newer of the two sources: the sensor also stores the response the request triggers.
  const entityTime = Date.parse(e.last_updated ?? "") || 0;
  const map: NetMap | undefined = fromProfile && (!fromEntity || (fetchedAt ?? 0) >= entityTime) ? fromProfile : fromEntity;
  const W = Math.max(200, Math.round(width) - 8), H = o.height;

  const n = map?.nodes.length ?? 0;
  const size = n > 60 ? Math.max(6, Math.round(o.nodeSize * 0.7)) : o.nodeSize, r = size / 2;
  const layout = useMemo(() => {
    if (!map || !map.nodes.length) return new Map<string, { x: number; y: number }>();
    // Room for the labels: half a name to the sides, a line below.
    return placeNodes(map, { width: W, height: H, padX: Math.max(size, o.fontSize * 4), padY: Math.max(size, o.fontSize * 2), bottom: o.fontSize, ring: size * 1.5 + o.fontSize, fontSize: o.fontSize, node: size });
  }, [map, W, H, size, o.fontSize]);

  // Drop selections of nodes that left the map.
  useEffect(() => {
    if (!map || ![...selected].some((id) => !layout.has(id))) return;
    setSelected(new Set([...selected].filter((id) => layout.has(id))));
  }, [map, layout, selected]);

  const error = req.error as HomaticError | undefined;
  const status = o.topicError ? s[o.topicError]
    : req.loading ? s.refreshing
    : error ? (error.code === "EDENIED" ? s.denied : s.failed)
    : map === fromProfile && fetchedAt !== null ? s.updated(timeOf(fetchedAt, uses24h))
    : e.state !== "unavailable" && e.state !== "unknown" && o.entity ? e.state : "";

  const footer = (
    <HStack spacing={8} align="center" fillWidth>
      <Button variant="bordered" disabled={!!o.topicError || req.loading} onPress={ask}>{s.refresh}</Button>
      {map ? <Text style="caption" color="secondary">{s.devices(map.nodes.length)}</Text> : null}
      <Spacer />
      {!(error || o.topicError) ? <Text style="caption" color="secondary" lineLimit={1}>{status}</Text> : null}
    </HStack>
  );
  // Errors get their own line under the Refresh row, so they never squeeze the device count.
  const errorLine = error || o.topicError ? <Text style="caption" color="error">{status}</Text> : null;

  const missing = o.entity && e.state === "unavailable" && Object.keys(e.attributes).length === 0 ? <Text style="caption" color="warning">{s.notFound(o.entity)}</Text> : null;
  if (!map || !map.nodes.length) {
    return (
      <VStack spacing={10} align="leading" fillWidth>
        {missing}
        <VStack fillWidth height={Math.min(H, 160)} align="center" background="secondary" backgroundOpacity={0.08} cornerRadius={12} padding={12}>
          <Spacer />
          <Text color="secondary" alignment="center">{req.loading ? s.refreshing : s.noData}</Text>
          <Spacer />
        </VStack>
        {footer}
        {errorLine}
      </VStack>
    );
  }

  // The original's dark green labels are unreadable on a dark card: lighten the default there.
  const c = colorScheme === "dark" && o.colors.label === DEFAULT_COLORS.label ? { ...o.colors, label: "#5cc9a7" } : o.colors;
  const active = selected.size > 0;
  const near = active ? connected(map, selected) : undefined;
  const P = (id: string) => layout.get(id)!;
  const hot = (a: string, b: string) => !!active && (selected.has(a) || selected.has(b));
  const segs = (want: boolean) => map.links.filter((l) => hot(l.a, l.b) === want).map((l) => { const a = P(l.a), b = P(l.b); return [a.x, a.y, b.x, b.y] as const; });
  const common = { viewBox: `0 0 ${W} ${H}`, width: W, height: H, offsetX: 0, offsetY: 0 } as const;
  const at = (x: number, y: number) => ({ offsetX: Math.round(x - W / 2), offsetY: Math.round(y - H / 2) });

  // Labels within the node budget: selected/connected first, then coordinator and routers, then the rest.
  // On big maps end devices are named only when selected or next to a selection.
  const rank = (x: MapNode) => (near?.has(x.id) ? 0 : x.type === "Coordinator" ? 1 : x.type === "Router" ? 2 : n > 40 ? 9 : 3);
  // A Text costs two nodes (the element and its text).
  // Short links leave no room for a number between the two names.
  const long = (a: string, b: string) => { const p = P(a), q = P(b); return Math.hypot(p.x - q.x, p.y - q.y) >= 60; };
  // …nor where the number would sit on a device name.
  const onName = (x: number, y: number) => map.nodes.some((n) => { const q = P(n.id); return Math.abs(q.x - x) < Math.min(18, n.name.length) * o.fontSize * 0.32 + 8 && Math.abs(q.y + r + o.fontSize * 0.75 - y) < o.fontSize; });
  const linkLabels = map.links.filter((l) => l.lqi && long(l.a, l.b) && !onName((P(l.a).x + P(l.b).x) / 2, (P(l.a).y + P(l.b).y) / 2 - 6) && (active ? hot(l.a, l.b) : map.links.length <= 60)).slice(0, 40);
  let budget = Math.floor((NODE_BUDGET - map.nodes.length) / 2) - linkLabels.length;
  const labelled = new Set([...map.nodes].sort((a, b) => rank(a) - rank(b)).filter((x) => rank(x) < 9 && budget-- > 0).map((x) => x.id));

  const tap = ({ x, y }: { x: number; y: number }) => {
    const px = x * W, py = y * H;
    let best: string | undefined, bestD = Math.max(22, size);
    for (const [id, p] of layout) { const d = Math.hypot(p.x - px, p.y - py); if (d < bestD) { bestD = d; best = id; } }
    if (!best) { if (active) setSelected(new Set()); return; }
    const next = new Set(selected);
    if (next.has(best)) next.delete(best); else next.add(best);
    setSelected(next);
  };

  const details = [...selected].slice(0, 3).map((id) => {
    const n = map.nodes.find((x) => x.id === id);
    if (!n) return null;
    const links = map.links.filter((l) => l.a === id || l.b === id).slice(0, 12).map((l) => {
      const other = map.nodes.find((x) => x.id === (l.a === id ? l.b : l.a));
      return `${short(other?.name ?? "?", 24)}${l.lqi ? ` (${l.lqi})` : ""}`;
    });
    return (
      <VStack key={id} spacing={2} align="leading" fillWidth padding={8} background="secondary" backgroundOpacity={0.08} cornerRadius={10}>
        <Text weight="semibold" lineLimit={1}>{n.name}</Text>
        <Text style="caption" color="secondary" lineLimit={1}>{[s.type[n.type] ?? n.type, n.vendor, n.model].filter(Boolean).join(" · ")}</Text>
        {links.length ? <Text style="caption" lineLimit={4}>{`${s.links}: ${links.join(", ")}`}</Text> : null}
      </VStack>
    );
  });

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {missing}
      <Pressable accessibilityLabel={s.map} width={W} height={H} onTapLocation={tap}>
        <ZStack width={W} height={H}>
          {linePaths(segs(false)).map((d, i) => <Path key={`l${i}`} d={d} stroke={c.link} strokeWidth={o.linkWidth} lineCap="round" opacity={active ? 0.15 : 1} {...common} />)}
          {active ? linePaths(segs(true)).map((d, i) => <Path key={`h${i}`} d={d} stroke={c.selectedLink} strokeWidth={o.linkWidth + 1} lineCap="round" {...common} />) : null}
          {linkLabels.map((l) => { const a = P(l.a), b = P(l.b); return <Text key={`q${l.a}${l.b}`} size={Math.max(8, Math.round(o.fontSize * 0.8))} color={c.label} lineLimit={1} {...at((a.x + b.x) / 2, (a.y + b.y) / 2 - 6)}>{l.lqi}</Text>; })}
          {map.nodes.map((n) => {
            const p = P(n.id);
            const stroke = selected.has(n.id) ? "#caa455" : n.type === "Coordinator" ? c.coordinator : n.type === "Router" ? c.router : c.node;
            return <VStack key={`n${n.id}`} width={size} height={size} cornerRadius={Math.min(24, r)} background={c.fill} backgroundOpacity={1} borderColor={stroke} borderWidth={Math.max(1.5, Math.min(4, size * 0.18))} opacity={near && !near.has(n.id) ? 0.15 : 1} {...at(p.x, p.y)} />;
          })}
          {map.nodes.filter((n) => labelled.has(n.id)).map((n) => {
            const p = P(n.id);
            return <Text key={`t${n.id}`} size={o.fontSize} color={c.label} lineLimit={1} opacity={near && !near.has(n.id) ? 0.15 : 1} {...at(p.x, p.y + r + o.fontSize * 0.75)}>{short(n.name)}</Text>;
          })}
        </ZStack>
      </Pressable>
      {details.length ? (
        <VStack spacing={6} fillWidth>
          {details}
          <Button variant="plain" onPress={() => setSelected(new Set())}>{s.clear}</Button>
        </VStack>
      ) : null}
      {footer}
      {errorLine}
    </VStack>
  );
}
