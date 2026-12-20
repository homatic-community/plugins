import { HStack, Icon, Pressable, Spacer, Text, VStack, useAction, useConfig, useEntity, useLocale, useNow } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import {
  ageTone, attr, circleIcon, dateText, daemonMessage, daemonTone, fsTone, fsUsed, interfaces, memTone, memUsed, minutesSince, osTone,
  temperature, tempTone, uptime, updTone, type Config, type Tone,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

interface Cell { key: string; icon: string; label: string; value: string; unit?: string; tone?: Tone }

const DEFAULT_RELEASES = ["v1.8.3", "v1.6.1"];

function cellsFor(e: HassEntity, c: Config, s: Strings, language: string, full: boolean): Cell[] {
  const celsius = (c.temp_scale ?? "c").toLowerCase() === "c";
  const fs = fsUsed(e);
  const mem = memUsed(e);
  const tempRaw = attr(e, "temperature_c");
  const temp = temperature(tempRaw, celsius);
  const scale = celsius ? "C" : "F";
  const total = attr(e, "fs_total_gb");
  const up = uptime(attr(e, "up_time"));
  const updated = dateText(attr(e, "last_update"), language);
  const cells: Cell[] = [];
  const push = (x: Cell) => cells.push(x);
  push({ key: "fs", icon: circleIcon(Number(fs)), label: s.rows.storageUse, value: full ? `${fs} %` : fs, unit: "%", tone: fsTone(fs, c) });
  push({ key: "gb", icon: "mdi:sd", label: s.rows.storage, value: full ? `${total} GB` : total, unit: "GB" });
  push({ key: "mem", icon: "mdi:memory", label: s.rows.memoryUse, value: full ? `${mem} %` : mem, unit: s.glance.mem, tone: memTone(mem, c) });
  push({ key: "temp", icon: "mdi:thermometer", label: s.rows.temperature, value: full && temp !== "n/a" ? `${temp} ${scale}` : temp, unit: temp === "n/a" ? "" : scale, tone: temp === "n/a" ? undefined : tempTone(tempRaw, c) });
  push({ key: "up", icon: "mdi:clock-check-outline", label: s.rows.uptime, value: up, unit: s.glance.upTime });
  push({ key: "upd", icon: "mdi:update", label: s.rows.updated, value: updated, unit: s.glance.upd });
  if (full) {
    push({ key: "os", icon: "mdi:linux", label: s.rows.os, value: `${attr(e, "ux_release")} v${attr(e, "ux_version")}` });
    push({ key: "model", icon: "mdi:raspberry-pi", label: s.rows.model, value: attr(e, "rpi_model") });
    push({ key: "ifaces", icon: "", label: s.rows.interfaces, value: interfaces(attr(e, "ifaces"), { ether: s.ether, wifi: s.wifi, bluetooth: s.bluetooth }) });
  }
  return cells;
}

function ageText(min: number, s: Strings): string {
  if (min < 0) return "";
  if (min === 0) return s.justNow;
  if (min >= 1440) return s.dayAgo(Math.round(min / 1440));
  if (min >= 60) return s.hourAgo(Math.round(min / 60));
  return s.minAgo(min);
}

export default function RpiMonitorCard() {
  const c = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const run = useAction();
  const id = typeof c.entity === "string" && c.entity !== "" ? c.entity : undefined;
  const e = useEntity(id);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (c.card_style !== undefined && !["full", "glance"].includes(String(c.card_style).toLowerCase())) return <Text color="error">{s.badStyle(String(c.card_style))}</Text>;
  if (c.temp_scale !== undefined && !["c", "f"].includes(String(c.temp_scale).toLowerCase())) return <Text color="error">{s.badScale(String(c.temp_scale))}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;
  if (e.state === "unavailable" || e.state === "unknown") return <Text color="warning">{s.unavailable(id)}</Text>;

  const full = String(c.card_style ?? "full").toLowerCase() === "full";
  const fqdn = attr(e, "fqdn");
  const title = c.show_title === false ? "" : typeof c.name === "string" ? c.name : `${typeof c.name_prefix === "string" ? c.name_prefix : s.prefix} ${fqdn}`.trim();
  const cells = cellsFor(e, c, s, language, full);

  const current = (attr(e, "reporter").split(" ")[1] ?? "");
  const listed = attr(e, "reporter_releases");
  const latest = listed !== "" && listed !== "NOT-LOADED" ? listed.split(",") : DEFAULT_RELEASES;
  const minutes = minutesSince(e.state, now);
  const osName = c.show_os_age === false ? "" : attr(e, "ux_release");
  const updCount = attr(e, "ux_updates");
  const indicators: { key: string; text: string; tone: Tone }[] = [];
  if (osName !== "") indicators.push({ key: "os", text: osName, tone: osTone(osName, c) });
  if (c.show_os_upd_count !== false && updCount !== "" && updCount !== "0" && updCount !== "-1") indicators.push({ key: "upd", text: `upd(${updCount})`, tone: updTone(updCount, c) });
  if (c.show_daemon_upd !== false) {
    const msg = daemonMessage(current, latest);
    if (msg !== "") indicators.push({ key: "daemon", text: msg, tone: daemonTone(current, latest) });
  }
  if (c.show_update_age !== false && minutes >= 0) indicators.push({ key: "age", text: ageText(minutes, s), tone: ageTone(minutes) });

  const go = (kind: "tap_action" | "hold_action" | "double_tap_action") => () => {
    const a = c[kind] as { action?: string } | undefined;
    // The default tap action is more-info on the sensor, like Home Assistant's own cards.
    const cfg = a ?? (kind === "tap_action" ? { action: "more-info" } : undefined);
    if (cfg) void run(cfg as never, id).catch(() => {});
  };
  const hasHold = !!c.hold_action && (c.hold_action as { action?: string }).action !== "none";
  const hasDouble = !!c.double_tap_action && (c.double_tap_action as { action?: string }).action !== "none";

  return (
    <Pressable fillWidth accessibilityLabel={title || fqdn || id} onPress={go("tap_action")}
      onLongPress={hasHold ? go("hold_action") : undefined} onDoubleTap={hasDouble ? go("double_tap_action") : undefined}>
      <VStack spacing={8} align="leading" fillWidth>
        {title !== "" ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
        {indicators.length > 0 ? (
          <HStack spacing={10} align="center" fillWidth>
            {indicators.map((i) => <Text key={i.key} size={12} color={i.tone ?? "secondary"} lineLimit={1}>{i.text}</Text>)}
          </HStack>
        ) : null}
        {full ? (
          <VStack spacing={0} fillWidth>
            {cells.map((x) => (
              <HStack key={x.key} spacing={10} align="center" fillWidth height={40}>
                {x.icon !== "" ? <Icon name={x.icon} size={22} color={x.tone ?? "secondary"} width={28} /> : <Spacer minLength={28} />}
                <Text color="secondary" lineLimit={1}>{x.label}</Text>
                <Spacer />
                <Text color={x.tone ?? "primary"} lineLimit={1} alignment="trailing">{x.value}</Text>
              </HStack>
            ))}
          </VStack>
        ) : (
          <VStack spacing={10} fillWidth>
            {[cells.slice(0, 3), cells.slice(3, 6)].map((row, ri) => (
              <HStack key={ri} spacing={4} align="top" fillWidth>
                {row.map((x) => (
                  <VStack key={x.key} spacing={3} align="center" fillWidth>
                    <Icon name={x.icon} size={22} color={x.tone ?? "secondary"} />
                    <Text weight="semibold" size={14} color={x.tone ?? "primary"} lineLimit={1}>{x.value}</Text>
                    <Text size={11} color="secondary" lineLimit={1}>{x.unit ?? ""}</Text>
                  </VStack>
                ))}
              </HStack>
            ))}
          </VStack>
        )}
      </VStack>
    </Pressable>
  );
}
