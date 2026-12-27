import { HStack, Icon, Pressable, Progress, Spacer, Text, VStack, ZStack, useLayout } from "@homatic/sdk";
import { Chip, Grid, Problem, useBambu, type Bambu } from "./common.tsx";
import { TRAY_COUNTS, luminance, formatMinutes, isGone, minutesOf, num, str, trayOf, type Tray } from "./model.ts";

function Spool({ b, t, size, showType, label }: { b: Bambu; t: Tray; size: number; showType: boolean; label: "name" | "type" }) {
  const inner = Math.round(size * 0.7);
  const text = t.name || t.type;
  // A white spool's ring would vanish on a light card: draw very light colours in grey.
  const ring = t.color ? (luminance(t.color) > 0.85 ? "#c8c8c8" : t.color) : "secondary";
  return (
    <Pressable onPress={() => b.more(t.id)} fillWidth accessibilityLabel={t.empty ? `${t.slot} ${b.s.empty}` : `${t.slot} ${t.name} ${t.remain ?? ""}`}>
      <VStack spacing={6} align="center" padding={6} cornerRadius={12} {...(t.active ? { borderColor: "accent", borderWidth: 2 } : {})}
        background={t.active ? "accent" : "none"} backgroundOpacity={0.1} fillWidth>
        <ZStack width={size} height={size}>
          <Progress kind="circular" value={t.remain !== undefined ? t.remain / 100 : t.empty ? 0 : 1} color={ring as never} trackColor="secondary" thickness={Math.max(3, Math.round(size * 0.07))} width={size} height={size} />
          {t.empty ? (
            <Icon name="mdi:minus" size={Math.round(inner * 0.5)} color="secondary" width={inner} height={inner} cornerRadius={Math.min(24, Math.round(inner / 2))} borderColor="secondary" borderWidth={1} background="secondary" backgroundOpacity={0.08} />
          ) : (
            <VStack width={inner} height={inner} cornerRadius={Math.min(24, Math.round(inner / 2))} background={(t.color ?? "secondary") as never} backgroundOpacity={1} borderColor="#80808060" borderWidth={1} />
          )}
          {t.active ? <Icon name="mdi:printer-3d-nozzle" size={14} color="accent" offsetX={Math.round(size / 2) - 4} offsetY={-Math.round(size / 2) + 4} padding={2} background="accent" backgroundOpacity={0.2} cornerRadius={9} /> : null}
        </ZStack>
        {showType ? <Text size={12} weight="semibold" alignment="center" lineLimit={1}>{t.empty ? b.s.empty : t.type || text || "?"}</Text> : null}
        {showType && label === "name" && !t.empty && t.name && t.name !== t.type ? <Text size={10} color="secondary" alignment="center" lineLimit={2}>{t.name}</Text> : null}
        <Text size={11} color="secondary" monospacedDigit lineLimit={1}>{t.empty || t.remain === undefined ? `${t.slot}` : `${Math.round(t.remain)}%`}</Text>
      </VStack>
    </Pressable>
  );
}

function InfoBar({ b }: { b: Bambu }) {
  const { s, cfg } = b;
  const humId = b.id("humidity"), idxId = b.id("humidity_index"), tempId = b.id("temperature", "ams_temp"), dryId = b.id("remaining_drying_time");
  const usePct = cfg.show_humidity_percentage !== false;
  const hum = usePct && humId && !isGone(b.states[humId]) ? { id: humId, text: `${Math.round(num(b.states[humId]) ?? 0)}%` }
    : idxId && !isGone(b.states[idxId]) ? { id: idxId, text: `${num(b.states[idxId]) ?? "–"}/5` }
    : humId ? { id: humId, text: isGone(b.states[humId]) ? "–" : `${Math.round(num(b.states[humId]) ?? 0)}%` } : undefined;
  const t = tempId ? num(b.states[tempId]) : undefined;
  const dry = minutesOf(dryId ? b.states[dryId] : undefined);
  const idx = idxId ? num(b.states[idxId]) : undefined;
  const humColor = idx === undefined ? "#3090c7" : idx <= 2 ? "#00ae42" : idx === 3 ? "#f0a020" : "#e53935";
  const chips = [
    hum ? <Chip key="h" icon="mdi:water-percent" text={hum.text} label={s.humidity} color={humColor} onPress={() => b.more(hum.id)} /> : null,
    tempId ? <Chip key="t" icon="mdi:thermometer" text={t === undefined ? "–" : `${Math.round(t)}°`} label={s.temp} onPress={() => b.more(tempId)} /> : null,
    dry !== undefined && dry > 0 ? <Chip key="d" icon="mdi:heat-wave" text={formatMinutes(dry, s.units, true)} label={s.drying("").replace(/ · $/, "")} color="#e8590c" active onPress={() => b.more(dryId)} /> : null,
  ].filter(Boolean);
  return chips.length ? <Grid cols={chips.length >= 3 ? 3 : 2}>{chips}</Grid> : null;
}

export default function AmsCard() {
  const b = useBambu("ams");
  const { width } = useLayout();
  if (b.error || b.loading) return <Problem b={b} deviceKey="ams" />;
  const { cfg } = b;
  const model = b.device?.model ?? "";
  const known = Object.keys(b.states).length ? Array.from({ length: 9 }, (_, i) => i + 1).filter((i) => b.id(`tray_${i}`)) : [];
  const count = TRAY_COUNTS[model] ?? Math.max(4, known.at(-1) ?? 4);
  const trays = Array.from({ length: count }, (_, i) => {
    const slot = i + 1;
    const id = b.id(`tray_${slot}`);
    const remain = str(cfg[`custom_remaining_${slot}`]);
    return id ? trayOf(id, slot, b.states[id], remain ? b.states[remain] : undefined) : undefined;
  }).filter((t): t is Tray => !!t);
  const perRow = count === 9 ? 5 : count === 7 ? 4 : Math.min(4, Math.max(1, count));
  const size = Math.max(40, Math.min(64, Math.floor((width - (perRow - 1) * 8) / perRow) - 20));
  const subtitle = str(cfg.subtitle) ?? (b.device?.name || model);
  const label = cfg.filament_label === "type" ? "type" : "name";
  const showType = cfg.show_type !== false;
  return (
    <VStack spacing={10} fillWidth>
      {subtitle || cfg.show_info_bar !== false ? (
        <HStack spacing={8} align="center" fillWidth>
          <Icon name="mdi:tray-full" size={18} color="secondary" />
          <Text style="headline" lineLimit={1}>{subtitle}</Text>
          <Spacer />
        </HStack>
      ) : null}
      {cfg.show_info_bar !== false ? <InfoBar b={b} /> : null}
      {trays.length ? (
        <Grid cols={perRow} spacing={6}>{trays.map((t) => <Spool key={t.id} b={b} t={t} size={size} showType={showType} label={label} />)}</Grid>
      ) : <Text color="secondary" style="caption">{b.s.deviceMissing}</Text>}
    </VStack>
  );
}
