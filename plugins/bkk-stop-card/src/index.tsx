import { useState } from "react";
import { HStack, Icon, Pressable, Spacer, Text, VStack, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
type Vehicle = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const COLORS: Record<string, string> = { bus: "#009FE3", trolleybus: "#E5231B", tram: "#FFD500", rail: "#2ECC71", subway: "#8B5CF6", night: "#000000" };
const ICONS: Record<string, string> = { bus: "mdi:bus", trolleybus: "mdi:bus", tram: "mdi:tram", rail: "mdi:train", subway: "mdi:subway-variant" };

export default function BkkStopCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const id = str(cfg.entity);
  const e = useEntity(id);
  const call = useService();
  const [failed, setFailed] = useState(false);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const hideMins = cfg.hide_in_mins === true;
  const hideAt = cfg.hide_at_time !== false;
  const hideEst = cfg.hide_predicted_at_time !== false;
  const bpgo = cfg.layout_bpgo === true;
  const max = Number(cfg.max_items) > 0 ? Math.floor(Number(cfg.max_items)) : 0;
  const station = str(cfg.name) ?? str(e.attributes.stationName) ?? "";
  const all = Array.isArray(e.attributes.vehicles) ? (e.attributes.vehicles as unknown[]).filter((v): v is Vehicle => !!v && typeof v === "object") : [];
  const list = max ? all.slice(0, max) : all;

  const refresh = () => { setFailed(false); call("bkk_stop", "refresh", {}, { entity_id: id }).catch(() => setFailed(true)); };

  const row = (v: Vehicle, i: number) => {
    const kind = String(v.type ?? "").toLowerCase();
    const route = String(v.routeid ?? "");
    const night = kind === "bus" && /^(6|9[0-9]{2}[A-Z]?)$/.test(route);
    const color = COLORS[night ? "night" : kind] ?? "#64748b";
    const mins = String(v.in ?? "");
    const at = String(v.attime ?? "");
    const est = str(v.predicted_attime);
    const extras = (
      <>
        {v.wheelchair !== undefined ? <Icon name="mdi:wheelchair-accessibility" size={14} color="secondary" /> : null}
        {v.bikesAllowed !== undefined ? <Icon name="mdi:bike" size={14} color="secondary" /> : null}
      </>
    );
    if (bpgo) {
      return (
        <HStack key={i} spacing={10} align="center" fillWidth>
          <VStack width={64} padding={4} background={color} backgroundOpacity={1} cornerRadius={6} align="center">
            <Text size={18} weight="bold" color={kind === "tram" ? "#000000" : "#ffffff"} lineLimit={1}>{route}</Text>
          </VStack>
          <Text lineLimit={1}>{String(v.headsign ?? "")}</Text>
          {extras}
          <Spacer />
          <Text size={18} weight="bold" color={est ? "success" : "primary"} monospacedDigit>{`${mins}'`}</Text>
        </HStack>
      );
    }
    const parts = [
      hideMins ? undefined : s.inMins(mins),
      hideAt ? undefined : s.at(at),
      hideEst ? undefined : est ? s.at(est) + " " + s.est : s.at(at),
    ].filter(Boolean).join(" ");
    return (
      <HStack key={i} spacing={10} align="center" fillWidth>
        <Icon name={ICONS[kind] ?? "mdi:bus"} size={22} color={color === "#000000" ? "primary" : color} />
        <VStack spacing={1} align="leading" fillWidth>
          <HStack spacing={4} align="center">
            <Text weight="bold" size={17}>{route}</Text>
            <Text color="secondary" lineLimit={1}>{`${s.to} ${String(v.headsign ?? "")}`}</Text>
          </HStack>
          {parts || v.wheelchair !== undefined || v.bikesAllowed !== undefined ? (
            <HStack spacing={6} align="center">
              {parts ? <Text style="caption" color={est && !hideEst ? "success" : "secondary"}>{parts}</Text> : null}
              {extras}
            </HStack>
          ) : null}
        </VStack>
      </HStack>
    );
  };

  return (
    <VStack spacing={10} align="leading" fillWidth>
      <HStack spacing={8} align="center" fillWidth>
        <Text style="headline" lineLimit={1}>{station}</Text>
        <Spacer />
        <Pressable accessibilityLabel={s.refresh} onPress={refresh} padding={4}><Icon name="mdi:sync" size={20} color="secondary" /></Pressable>
      </HStack>
      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
      {list.length ? list.map(row) : <Text color="secondary">{s.none}</Text>}
    </VStack>
  );
}
