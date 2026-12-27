import { useState } from "react";
import { HStack, Icon, Image, Picker, Pressable, Progress, Spacer, Text, VStack, useAction, useConfig, useEntity, useLocale, useNow, type HassEntity } from "@homatic/sdk";
import { MODES, channelPrefix, epgPrograms, hhmm, xmltvProgram, type Mode, type Program } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
const MAX = 12;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function useMany(ids: (string | undefined)[], n: number): HassEntity[] {
  return Array.from({ length: n }, (_, i) => ids[i]).map((id) => useEntity(id)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed length
}

function ProgramBlock({ p, now, uses24h, s, progress, description, image }: { p: Program; now: number; uses24h: boolean; s: Strings; progress: boolean; description: boolean; image?: string }) {
  const timed = Number.isFinite(p.start) && Number.isFinite(p.end);
  const live = timed && p.start <= now && now < p.end;
  const frac = live ? (now - p.start) / (p.end - p.start) : 0;
  const mins = timed ? Math.round((p.end - p.start) / 60000) : undefined;
  return (
    <HStack spacing={10} align="top" fillWidth>
      <VStack spacing={3} align="leading" fillWidth>
        <Text style="subheadline" weight="semibold" lineLimit={2}>{p.title || s.noInfo}</Text>
        {p.sub ? <Text style="caption" color="secondary" lineLimit={1}>{p.sub}</Text> : null}
        <Text style="caption" color="secondary" lineLimit={1}>
          {[timed ? `${hhmm(p.start, uses24h)}–${hhmm(p.end, uses24h)}` : undefined, mins ? s.mins(mins) : undefined, p.category].filter(Boolean).join(" · ")}
        </Text>
        {progress && live ? <Progress value={frac} color="accent" thickness={4} fillWidth /> : null}
        {description && p.desc ? <Text style="caption" color="secondary" lineLimit={3}>{p.desc}</Text> : null}
      </VStack>
      {image ? <Image entity={image} width={72} height={46} contentMode="fill" cornerRadius={6} /> : null}
    </HStack>
  );
}

export default function EpgCard() {
  const cfg = useConfig<Cfg>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const run = useAction();
  const channels = arr(cfg.channels).map((c) => (typeof c === "string" ? { channel: c } : (c as Cfg))).filter((c) => str(c.channel)).slice(0, MAX);
  const prefixes = channels.map((c) => channelPrefix(String(c.channel)));
  const ids = arr(cfg.entities).map((x) => (typeof x === "string" ? x : str((x as Cfg)?.entity))).filter((x): x is string => !!x).slice(0, MAX);
  // HomeAssistant-EPG sensors (`entities`), or XMLTV EPG channels (`channels`), one fixed set of hooks each.
  const epgE = useMany(ids, MAX);
  const xmlE = useMany(prefixes.flatMap((p) => MODES.map((m) => `sensor.${p}_program_${m}`)), MAX * 3);
  // The integration's pictures, shown only when they exist (channel logo, then one programme picture per tab).
  const imgE = useMany(prefixes.flatMap((p) => [`image.${p}_icon`, ...MODES.map((m) => `image.${p}_program_image_${m}`)]), MAX * 4);
  const has = (e: HassEntity) => !["unavailable", "unknown", ""].includes(String(e.state ?? ""));
  const def = MODES.includes(cfg.default_tab as Mode) ? (cfg.default_tab as Mode) : "current";
  const [tab, setTab] = useState<Mode>(def);
  const title = str(cfg.title);
  const header = title ? <Text style="headline" lineLimit={1}>{title}</Text> : null;
  const more = (id: string) => () => void run({ action: "more-info" }, id).catch(() => {});

  if (channels.length) {
    const progress = cfg.show_progress !== false;
    const description = cfg.show_description === true;
    return (
      <VStack spacing={10} fillWidth>
        {header}
        <Picker style="segmented" value={tab} options={MODES.map((m) => ({ value: m, label: s.tabs[m]! }))} onChange={({ value }) => setTab(value as Mode)} fillWidth />
        {channels.map((c, i) => {
          const p = prefixes[i]!;
          const e = xmlE[i * 3 + MODES.indexOf(tab)]!;
          const prog = xmltvProgram(e);
          const label = str(c.name) ?? p;
          return (
            <Pressable key={p} fillWidth onPress={more(e.entity_id ?? `sensor.${p}_program_${tab}`)}>
              <HStack spacing={10} align="top" fillWidth>
                <VStack spacing={2} align="center" width={54}>
                  {c.number !== undefined ? <Text size={10} color="secondary">{String(c.number)}</Text> : null}
                  {has(imgE[i * 4]!) ? <Image entity={`image.${p}_icon`} width={48} height={32} contentMode="fit" /> : <Icon name="mdi:television-classic" size={24} color="accent" />}
                  <Text size={10} color="secondary" lineLimit={1} alignment="center">{label}</Text>
                </VStack>
                {prog ? <ProgramBlock p={prog} now={now} uses24h={uses24h} s={s} progress={progress && tab === "current"} description={description} image={has(imgE[i * 4 + 1 + MODES.indexOf(tab)]!) ? `image.${p}_program_image_${tab}` : undefined} />
                  : <VStack fillWidth align="leading"><Text style="caption" color="secondary">{e.state === "unavailable" && !e.entity_id ? s.missingSensor(`sensor.${p}_program_${tab}`) : s.noInfo}</Text></VStack>}
              </HStack>
            </Pressable>
          );
        })}
      </VStack>
    );
  }

  if (!ids.length) return <VStack spacing={6} align="leading" fillWidth>{header}<Text style="caption" color="error">{s.missing}</Text></VStack>;
  return (
    <VStack spacing={12} fillWidth>
      {header}
      {ids.map((id, i) => {
        const e = epgE[i]!;
        const name = str(e.attributes.channel_display_name) ?? str(e.attributes.friendly_name) ?? id;
        if (e.state === "unavailable" && !e.attributes.today) {
          return <HStack key={id} spacing={8} fillWidth><Icon name="mdi:television-classic-off" size={20} color="secondary" /><Text style="subheadline" lineLimit={1}>{name}</Text><Spacer /><Text style="caption" color="secondary">{s.unavailable}</Text></HStack>;
        }
        const progs = epgPrograms(e, now);
        const [cur, ...next] = progs;
        return (
          <Pressable key={id} fillWidth onPress={more(id)}>
            <VStack spacing={6} align="leading" fillWidth>
              <HStack spacing={8} align="center" fillWidth>
                {e.attributes.entity_picture ? <Image entity={id} width={28} height={20} contentMode="fit" /> : <Icon name="mdi:television-classic" size={20} color="accent" />}
                <Text style="headline" size={15} lineLimit={1}>{name}</Text>
                <Spacer />
              </HStack>
              {cur ? <ProgramBlock p={cur} now={now} uses24h={uses24h} s={s} progress description={false} /> : <Text style="caption" color="secondary">{s.noInfo}</Text>}
              {next.slice(0, 2).map((p) => (
                <HStack key={p.start} spacing={8} fillWidth>
                  <Text style="caption" color="secondary" monospacedDigit width={44}>{hhmm(p.start, uses24h)}</Text>
                  <Text style="caption" lineLimit={1}>{p.title}</Text>
                  <Spacer />
                </HStack>
              ))}
            </VStack>
          </Pressable>
        );
      })}
    </VStack>
  );
}
