import { useState } from "react";
import { HStack, Icon, Image, Pressable, Progress, Spacer, Text, VStack, ZStack, useLayout, useNow } from "@homatic/sdk";
import { Chip, Confirm, Grid, Problem, RoundButton, on, useBambu, type Bambu } from "./common.tsx";
import { Controls } from "./control.tsx";
import { formatEnd, formatMinutes, humanize, isGone, minutesOf, num, str } from "./model.ts";

const STATUS_COLORS: Record<string, string> = { running: "#00ae42", pause: "#f0a020", failed: "#e53935", finish: "#00ae42", prepare: "#3090c7", slicing: "#3090c7", init: "#3090c7" };

const temp = (e: Parameters<typeof num>[0]) => { const n = num(e); return n === undefined ? "–" : `${Math.round(n)}°`; };
const tempPair = (cur: Parameters<typeof num>[0], target: Parameters<typeof num>[0]) => {
  const t = num(target);
  const c = num(cur);
  return t !== undefined && t > 0 ? `${c === undefined ? "–" : Math.round(c)}/${Math.round(t)}°` : temp(cur);
};
const pct = (e: Parameters<typeof num>[0]) => { const n = num(e); return n === undefined ? "–" : `${Math.round(n)}%`; };

function info(b: Bambu, now: number) {
  const status = b.e("print_status")?.state ?? "unknown";
  const stage = b.e("stage")?.state;
  const progress = num(b.e("print_progress"));
  const running = status === "running" || status === "pause" || status === "prepare";
  const left = minutesOf(b.e("remaining_time"));
  const end = status === "running" ? formatEnd(str(b.e("end_time")?.state), now, b.language, b.uses24h) : undefined;
  const layer = num(b.e("current_layer")), layers = num(b.e("total_layers"));
  return {
    status, running, progress,
    statusText: b.s.status[status] ?? (isGone(b.e("print_status")) ? "–" : humanize(status)),
    stageText: stage && !["offline", "idle", "printing", "unknown", "unavailable"].includes(stage) && running ? (b.s.stage[stage] ?? humanize(stage)) : undefined,
    left: running && left !== undefined ? formatMinutes(left, b.s.units) : undefined,
    end,
    layer: running && layers ? b.s.layer(String(layer ?? 0), String(layers)) : undefined,
    color: STATUS_COLORS[status] ?? "secondary",
  };
}

function Cover({ b, size, coverProgress, progress }: { b: Bambu; size: number; coverProgress: boolean; progress: number | undefined }) {
  const id = b.id("cover_image");
  const e = id ? b.states[id] : undefined;
  if (!id || isGone(e)) {
    return <Icon name="mdi:printer-3d" size={Math.min(64, Math.round(size * 0.55))} color="secondary" width={size} height={size} background="secondary" backgroundOpacity={0.12} cornerRadius={10} />;
  }
  const dim = coverProgress && progress !== undefined ? Math.max(0, Math.min(1, 1 - progress / 100)) : 0;
  return (
    <Pressable onPress={() => b.more(id)} accessibilityLabel="cover">
      <ZStack width={size} height={size} cornerRadius={10} background="secondary" backgroundOpacity={0.12}>
        <Image entity={id} contentMode="fit" width={size} height={size} cornerRadius={10} />
        {dim > 0 ? <VStack width={size} height={Math.round(size * dim)} offsetY={-Math.round(size * (1 - dim) / 2)} background="#000000" backgroundOpacity={0.55} /> : null}
      </ZStack>
    </Pressable>
  );
}

function PowerAndLights({ b }: { b: Bambu }) {
  const [confirmOff, setConfirmOff] = useState(false);
  const light = b.id("light", "chamber_light", "camera_light");
  const light2 = b.id("light_2");
  const power = b.id("power");
  const powerIsSwitch = !!power && !power.startsWith("sensor.") && !power.startsWith("binary_sensor.");
  const btn = (id: string | undefined, icon: string, label: string) => id ? (
    <RoundButton key={id} icon={icon} label={label} color={on(b.states[id]) ? "#f5b400" : undefined} disabled={isGone(b.states[id])}
      onPress={() => b.setOn(id, !on(b.states[id]))} />
  ) : null;
  return (
    <HStack spacing={6} align="center">
      {btn(light, "mdi:lightbulb", b.s.light)}
      {btn(light2, "mdi:lightbulb-outline", b.s.light2)}
      {powerIsSwitch ? (
        <RoundButton icon="mdi:power" label={b.s.power} color={on(b.states[power!]) ? "#00ae42" : undefined} disabled={isGone(b.states[power!])}
          onPress={() => (on(b.states[power!]) ? setConfirmOff(true) : b.setOn(power, true))} />
      ) : null}
      <Confirm s={b.s} body={confirmOff ? `${b.s.power}: off?` : null} onCancel={() => setConfirmOff(false)} onConfirm={() => { b.setOn(power, false); setConfirmOff(false); }} />
    </HStack>
  );
}

function Minimal({ b, now }: { b: Bambu; now: number }) {
  const { cfg } = b;
  const x = info(b, now);
  const cover = cfg.show_cover !== false ? <Cover b={b} size={52} coverProgress={cfg.cover_progress === true} progress={x.progress} /> : null;
  const right = cfg.cover_position === "right";
  const line = [x.statusText, x.left ? `${x.left} ${b.s.left}` : undefined, cfg.show_end_time === true ? x.end : undefined].filter(Boolean).join(" · ");
  return (
    <HStack spacing={12} align="center" fillWidth>
      {!right ? cover : null}
      <VStack spacing={4} align="leading" fillWidth>
        {cfg.show_printer_name !== false ? <Text weight="semibold" lineLimit={1}>{b.e("printer_name")?.state && !isGone(b.e("printer_name")) ? b.e("printer_name")!.state : b.device?.name ?? ""}</Text> : null}
        <Pressable onPress={() => b.more(b.id("print_status"))} fillWidth>
          <Text style="caption" color={x.running ? (x.color as never) : "secondary"} lineLimit={1}>{line}</Text>
        </Pressable>
        {x.running ? <Progress value={(x.progress ?? 0) / 100} color={x.color as never} thickness={5} /> : null}
      </VStack>
      {cfg.show_percentage === true && x.progress !== undefined ? <Text weight="bold" monospacedDigit>{`${Math.round(x.progress)}%`}</Text> : null}
      {right ? cover : null}
    </HStack>
  );
}

function Full({ b, now, simple }: { b: Bambu; now: number; simple: boolean }) {
  const { cfg, s } = b;
  const { width } = useLayout();
  const x = info(b, now);
  const name = !isGone(b.e("printer_name")) ? b.e("printer_name")!.state : b.device?.name ?? "";
  const door = b.e("door_open");
  const fanChip = (keys: string[], icon: string, label: string) => {
    const id = b.id(...keys);
    return id ? <Chip key={label} icon={icon} text={pct(b.states[id])} label={label} onPress={() => b.more(id)} active={(num(b.states[id]) ?? 0) > 0} color="#3090c7" /> : null;
  };
  const tempChip = (cur: string[], target: string[], icon: string, label: string) => {
    const id = b.id(...cur);
    if (!id) return null;
    const t = b.e(...target);
    return <Chip key={label} icon={icon} text={tempPair(b.states[id], t)} label={label} onPress={() => b.more(id)} active={(num(t) ?? 0) > 0} color="#e8590c" />;
  };
  const humidity = b.id("humidity", "temperature_humidity");
  const powerUsage = b.id("power_usage");
  const chips = [
    tempChip(["nozzle_temp"], ["target_nozzle_temperature", "target_nozzle_temp"], "mdi:printer-3d-nozzle-heat", s.nozzle),
    tempChip(["bed_temp"], ["target_bed_temperature", "target_bed_temp"], "mdi:radiator", s.bed),
    tempChip(["temperature", "chamber_temp"], ["target_chamber_temperature", "target_chamber_temp"], "mdi:thermometer", s.chamber),
    humidity ? <Chip key="hum" icon="mdi:water-percent" text={pct(b.states[humidity])} label={s.humidity} onPress={() => b.more(humidity)} /> : null,
    door ? <Chip key="door" icon={on(door) ? "mdi:door-open" : "mdi:door-closed"} text={on(door) ? s.doorOpen : s.doorClosed} label={s.door} onPress={() => b.more(b.id("door_open"))} active={on(door)} color="#f0a020" /> : null,
    powerUsage ? <Chip key="pw" icon="mdi:flash" text={isGone(b.states[powerUsage]) ? "–" : `${Math.round(num(b.states[powerUsage]) ?? 0)} ${b.states[powerUsage]!.attributes.unit_of_measurement ?? "W"}`} label={s.power} onPress={() => b.more(powerUsage)} /> : null,
    fanChip(["part_fan_speed"], "mdi:fan", s.partFan),
    fanChip(["left_aux_fan_speed", "right_aux_fan_speed", "aux_fan_speed"], "mdi:fan", s.auxFan),
    fanChip(["chamber_fan_speed", "exhaust_fan_speed"], "mdi:fan", s.chamberFan),
  ].filter(Boolean);
  const cols = width >= 420 ? 4 : width >= 300 ? 3 : 2;
  const timeLine = [x.left ? `${x.left} ${s.left}` : undefined, cfg.show_end_time === true && x.end ? s.ends(x.end) : undefined].filter(Boolean).join(" · ");
  const coverSize = width >= 340 ? 84 : 64;

  return (
    <VStack spacing={12} fillWidth>
      <HStack spacing={12} align="top" fillWidth>
        <Cover b={b} size={coverSize} coverProgress={cfg.cover_progress === true} progress={x.progress} />
        <VStack spacing={3} align="leading" fillWidth>
          <Text style="headline" lineLimit={1}>{name}</Text>
          <Pressable onPress={() => b.more(b.id("print_status"))}>
            <HStack spacing={6} align="center">
              <VStack width={8} height={8} cornerRadius={4} background={x.color as never} backgroundOpacity={1} />
              <Text style="subheadline" weight="semibold" color={x.running ? (x.color as never) : "secondary"} lineLimit={1}>{x.statusText}</Text>
            </HStack>
          </Pressable>
          {x.stageText ? <Text style="caption" color="secondary" lineLimit={2}>{x.stageText}</Text> : null}
          {b.device?.model ? <Text size={11} color="secondary" lineLimit={1}>{b.device.model}</Text> : null}
        </VStack>
        <PowerAndLights b={b} />
      </HStack>
      {x.running ? (
        <VStack spacing={6} fillWidth>
          <Progress value={(x.progress ?? 0) / 100} color={x.color as never} thickness={8} />
          <HStack spacing={8} align="center" fillWidth>
            {cfg.show_percentage !== false ? <Text weight="bold" monospacedDigit lineLimit={1}>{`${Math.round(x.progress ?? 0)}%`}</Text> : null}
            <Spacer />
            {x.layer ? <Text style="caption" color="secondary" monospacedDigit lineLimit={1}>{x.layer}</Text> : null}
          </HStack>
          {timeLine ? (
            <HStack spacing={4} align="center" fillWidth>
              <Icon name="mdi:timer-sand" size={14} color="secondary" />
              <Text style="caption" color="secondary" monospacedDigit lineLimit={1}>{timeLine}</Text>
              <Spacer />
            </HStack>
          ) : null}
        </VStack>
      ) : null}
      {chips.length ? <Grid cols={cols}>{chips}</Grid> : null}
      {simple && cfg.hide_controls !== true ? <Controls b={b} compact /> : null}
    </VStack>
  );
}

export default function PrintStatusCard() {
  const b = useBambu("printer");
  const now = useNow(60_000);
  if (b.error || b.loading) return <Problem b={b} deviceKey="printer" />;
  const style = str(b.cfg.style) ?? "graphic";
  if (style === "minimal") return <Minimal b={b} now={now} />;
  return <Full b={b} now={now} simple={style === "simple"} />;
}
