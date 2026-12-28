import type { ReactNode } from "react";
import { HStack, Icon, Spacer, Text, VStack, useConfig, useEntity, useLocale, useNow } from "@homatic/sdk";
import type { ColorValue } from "@homatic/sdk";

type Cfg = Record<string, unknown>;
type Dep = Record<string, unknown>;
const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const hex = (v: unknown, def: ColorValue): ColorValue => (typeof v === "string" && HEX.test(v) ? (v as ColorValue) : def);

export default function DotMatrixDepartureCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const hu = language.toLowerCase().startsWith("hu");
  const id = typeof cfg.entity === "string" && cfg.entity ? cfg.entity : undefined;
  const e = useEntity(id);
  const now = useNow(15_000);

  const bg = cfg.background !== false;
  const led = hex(cfg.color, "#ff8800");
  const rows = Math.max(1, Math.min(12, Math.floor(Number(cfg.rows)) || 6));
  const empty = typeof cfg.empty_text === "string" ? cfg.empty_text : "NINCS JÁRAT";

  const shell = (children: ReactNode) => (
    <VStack spacing={8} align="leading" fillWidth padding={14} background={bg ? "#000000" : "none"} backgroundOpacity={1} cornerRadius={12}>{children}</VStack>
  );
  const line = (text: string) => shell(<Text size={16} weight="bold" color={led} lineLimit={2}>{text}</Text>);

  if (!id) return line(hu ? "VÁLASSZ MEGÁLLÓT" : "SET AN ENTITY");
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return line(hu ? "NINCS ADAT" : "NO DATA");

  const a = e.attributes;
  const deps = (Array.isArray(a.departures) ? (a.departures as unknown[]) : []).filter((d): d is Dep => !!d && typeof d === "object")
    .map((d) => ({ ...d, min: Math.max(0, Math.round((Number(d.departure) * 1000 - now) / 60000)) }))
    .filter((d) => Number.isFinite(Number(d.departure)) && Number(d.departure) * 1000 - now > -60000)
    .slice(0, rows);
  const stop = typeof a.stop_name === "string" && a.stop_name ? `${a.stop_name}${a.direction ? ` → ${String(a.direction)}` : ""}` : "";
  const title = typeof cfg.title === "string" && cfg.title ? cfg.title : stop;
  const alert = cfg.show_alerts !== false && typeof a.alert === "string" ? a.alert : "";
  const upper = (s: unknown) => String(s ?? "").toLocaleUpperCase(hu ? "hu-HU" : "en-US");

  return shell(
    <>
      {cfg.show_title !== false && title ? <Text size={13} weight="semibold" color={led} opacity={0.75} lineLimit={2}>{upper(title)}</Text> : null}
      {deps.length === 0 ? <Text size={16} weight="bold" color={led}>{empty}</Text> : deps.map((d, i) => {
        const rc = cfg.route_colors === true && !d.night ? hex(d.color, led) : led;
        return (
          <HStack key={i} spacing={10} align="center" fillWidth>
            <VStack width={52}><Text size={18} weight="bold" color={rc} monospacedDigit lineLimit={1}>{String(d.route ?? "")}</Text></VStack>
            <Text size={15} weight="semibold" color={led} lineLimit={2}>{upper(d.headsign)}</Text>
            <Spacer />
            <Text size={18} weight="bold" color={led} monospacedDigit>{d.min <= 0 ? "•0'" : `${d.min}'`}</Text>
          </HStack>
        );
      })}
      {alert ? (
        <HStack spacing={6} align="center" fillWidth padding={6} background={led} backgroundOpacity={0.16} cornerRadius={6}>
          <Icon name="mdi:alert" size={16} color={led} />
          <Text size={12} weight="semibold" color={led} lineLimit={3}>{upper(alert)}</Text>
        </HStack>
      ) : null}
    </>,
  );
}
