import { useState } from "react";
import { HStack, Icon, Picker, Pressable, Progress, Spacer, Text, VStack, entityIcon, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";
import type { ColorValue } from "@homatic/sdk";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const TYPES = ["total", "active", "completed", "paused", "started"];
const SORTS = ["name", "added_date", "id", "status", "percent"];
const LIMITS = ["all", "5", "10", "15"];

interface Torrent { name: string; id: number; percent: number; status: string; added: string; eta: number; ratio: number }

const pick = (v: unknown, list: string[], def: string) => (typeof v === "string" && list.includes(v) ? v : def);
export const formatEta = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m` : `${Math.round(s)}s`;
};
const hex = (v: unknown): ColorValue | undefined => (typeof v === "string" && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(v) ? (v as ColorValue) : undefined);
const asNum = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

export default function TransmissionCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const call = useService();
  const prefix = str(cfg.sensor_entity_id) ?? str(cfg.sensor_name) ?? "transmission";
  const [type, setType] = useState(pick(cfg.default_type, TYPES, "total"));
  const [sort, setSort] = useState(pick(cfg.default_sort, SORTS, "name"));
  const [desc, setDesc] = useState(cfg.default_order === "descending");
  const [limit, setLimit] = useState(pick(String(cfg.default_limit ?? "all"), LIMITS, "all"));
  const [failed, setFailed] = useState(false);

  const list = useEntity(`sensor.${prefix}_${type}_torrents`);
  const down = useEntity(`sensor.${prefix}_download_speed`);
  const down2 = useEntity(`sensor.${prefix}_down_speed`);
  const up = useEntity(`sensor.${prefix}_upload_speed`);
  const up2 = useEntity(`sensor.${prefix}_up_speed`);
  const status = useEntity(`sensor.${prefix}_status`);
  const turtle = useEntity(`switch.${prefix}_turtle_mode`);
  const power = useEntity(`switch.${prefix}_switch`);

  const downE = down.state !== "unavailable" ? down : down2;
  const upE = up.state !== "unavailable" ? up : up2;
  const known = (e: { state: string }) => e.state !== "unavailable";
  if (!known(downE) && !known(status) && !known(list)) return <Text color="warning">{s.noSensor}</Text>;

  const full = cfg.display_mode === "full";
  const custom = (cfg.custom_colors && typeof cfg.custom_colors === "object" ? cfg.custom_colors : {}) as Record<string, unknown>;
  const colorOf = (st: string): ColorValue => hex(custom[st === "seeding" ? "seeding" : st === "downloading" ? "downloading" : st === "stopped" || st === "paused" ? "stopped" : ""])
    ?? (st === "downloading" ? "success" : st === "seeding" ? "accent" : st === "stopped" ? "warning" : "secondary");

  const info = (list.attributes.torrent_info ?? {}) as Record<string, Record<string, unknown>>;
  let torrents: Torrent[] = Object.entries(info).filter(([, v]) => v && typeof v === "object").map(([name, v]) => ({
    name, id: asNum(v.id), percent: Math.round(asNum(v.percent_done)), status: String(v.status ?? ""), added: String(v.added_date ?? ""), eta: asNum(v.eta, -1), ratio: asNum(v.ratio),
  }));
  if (cfg.hide_seeding === true && type === "active") torrents = torrents.filter((t) => t.status !== "seeding");
  const dir = desc ? -1 : 1;
  torrents.sort((a, b) => {
    const x = sort === "name" ? a.name.localeCompare(b.name) : sort === "id" ? a.id - b.id : sort === "added_date" ? a.added.localeCompare(b.added) : sort === "status" ? a.status.localeCompare(b.status) : a.percent - b.percent;
    return x * dir;
  });
  if (limit !== "all") torrents = torrents.slice(0, Number(limit));

  const toggle = (id: string) => { setFailed(false); call("switch", "toggle", {}, { entity_id: id }).catch(() => setFailed(true)); };
  const speed = (e: { state: string; attributes: Record<string, unknown> }) => `${Number(e.state).toFixed(2)} ${String(e.attributes.unit_of_measurement ?? "MB/s")}`;
  const showTurtle = cfg.hide_turtle !== true && known(turtle);
  const showPower = cfg.hide_startstop !== true && known(power);
  const noLabel = typeof cfg.no_torrent_label === "string" ? cfg.no_torrent_label : s.noTorrents;
  const etaLabel = cfg.hide_header_eta === true ? "" : `${s.eta}: `;
  const stText = (st: string) => s.status[st] ?? st;

  const row = (t: Torrent) => {
    const c = colorOf(t.status);
    const eta = cfg.hide_eta === true ? "" : formatEta(t.eta);
    return (
      <VStack key={`${t.id}${t.name}`} spacing={4} align="leading" fillWidth>
        <HStack spacing={8} align="center" fillWidth>
          <Text size={14} weight="medium" lineLimit={full ? 3 : 1}>{t.name}</Text>
          <Spacer />
          <Text size={13} weight="semibold" color={c} monospacedDigit>{`${t.percent}%`}</Text>
        </HStack>
        <Progress value={Math.max(0, Math.min(1, t.percent / 100))} color={c} trackColor="secondary" thickness={full ? 6 : 4} accessibilityLabel={`${t.name} ${t.percent}%`} />
        <HStack spacing={8} align="center" fillWidth>
          <Text style="caption" color="secondary">{stText(t.status)}</Text>
          {full && cfg.hide_ratio !== true ? <Text style="caption" color="secondary">{`${s.ratio}: ${t.ratio.toFixed(2)}`}</Text> : null}
          <Spacer />
          {eta ? <Text style="caption" color="secondary">{`${etaLabel}${eta}`}</Text> : null}
        </HStack>
      </VStack>
    );
  };

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {cfg.hide_header === true ? null : <Text style="headline" lineLimit={1}>{str(cfg.header_text) ?? s.header}</Text>}
      <HStack spacing={10} align="center" fillWidth>
        {cfg.hide_status === true || !known(status) ? null : <Text size={13} weight="semibold" color="accent">{stText(status.state.toLowerCase())}</Text>}
        <Spacer />
        {cfg.hide_download_speed === true || !known(downE) ? null : <HStack spacing={3} align="center"><Icon name="mdi:download" size={14} color="success" /><Text size={13} monospacedDigit>{speed(downE)}</Text></HStack>}
        {cfg.hide_upload_speed === true || !known(upE) ? null : <HStack spacing={3} align="center"><Icon name="mdi:upload" size={14} color="accent" /><Text size={13} monospacedDigit>{speed(upE)}</Text></HStack>}
      </HStack>
      <HStack spacing={8} align="center" fillWidth>
        {showTurtle ? (
          <Pressable accessibilityLabel={s.turtle} onPress={() => toggle(`switch.${prefix}_turtle_mode`)} padding={6} cornerRadius={14} background={turtle.state === "on" ? "accent" : "none"} backgroundOpacity={0.2}>
            <Icon name={turtle.state === "on" ? "mdi:tortoise" : (entityIcon(turtle) || "mdi:tortoise")} size={20} color={turtle.state === "on" ? "accent" : "secondary"} />
          </Pressable>
        ) : null}
        {showPower ? (
          <Pressable accessibilityLabel={s.startStop} onPress={() => toggle(`switch.${prefix}_switch`)} padding={6} cornerRadius={14} background={power.state === "on" ? "success" : "none"} backgroundOpacity={0.2}>
            <Icon name={power.state === "on" ? "mdi:play-circle" : "mdi:stop-circle"} size={20} color={power.state === "on" ? "success" : "secondary"} />
          </Pressable>
        ) : null}
        <Spacer />
        {cfg.hide_sort === true ? null : <Picker value={sort} style="menu" accessibilityLabel={s.sort[sort]} options={SORTS.map((v) => ({ value: v, label: s.sort[v]! }))} onChange={({ value }) => setSort(value)} />}
        {cfg.hide_order === true ? null : (
          <Pressable accessibilityLabel={s.order} onPress={() => setDesc(!desc)} padding={4}><Icon name={desc ? "mdi:sort-descending" : "mdi:sort-ascending"} size={20} color="secondary" /></Pressable>
        )}
      </HStack>
      {/* The type and limit pickers get their own row: four controls and two menus don't fit 358 pt. */}
      {cfg.hide_type === false || cfg.hide_limit === false ? (
        <HStack spacing={8} align="center" fillWidth>
  {cfg.hide_type === false ? <Picker value={type} style="menu" accessibilityLabel={s.type[type]} options={TYPES.map((v) => ({ value: v, label: s.type[v]! }))} onChange={({ value }) => setType(value)} /> : null}
          <Spacer />
  {cfg.hide_limit === false ? <Picker value={limit} style="menu" accessibilityLabel={s.limit} options={LIMITS.map((v) => ({ value: v, label: v }))} onChange={({ value }) => setLimit(value)} /> : null}
        </HStack>
      ) : null}
      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
      {cfg.hide_torrent_list === true ? null : torrents.length ? <VStack spacing={10} align="leading" fillWidth>{torrents.map(row)}</VStack> : noLabel ? <Text color="secondary">{noLabel}</Text> : null}
    </VStack>
  );
}
