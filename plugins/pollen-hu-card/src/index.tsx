import { HStack, Icon, Pressable, Spacer, Text, VStack, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import { LEVEL_COLORS, pollensOf, sensorId, type Pollen } from "./pollen.ts";
import { strings } from "./strings.ts";

const ITEM = 84;

export default function PollenHuCard() {
  const cfg = useConfig<Record<string, unknown>>();
  const { language } = useLocale();
  const { width } = useLayout();
  const run = useAction();
  const s = strings(language);
  const id = sensorId(cfg);
  const e = useEntity(id);
  const above = Number.isFinite(Number(cfg.above_level)) ? Number(cfg.above_level) : 2;
  const title = typeof cfg.title === "string" ? cfg.title : s.title;
  const more = () => { void run({ action: "more-info" }, id).catch(() => {}); };

  const header = title ? <Text style="headline" lineLimit={1}>{title}</Text> : null;
  if (e.state === "unavailable" && e.attributes.pollens === undefined) {
    return <VStack spacing={8} align="leading" fillWidth>{header}<Text color="error" style="caption">{s.missing(id)}</Text></VStack>;
  }
  const pollens = pollensOf(e.attributes.pollens, above, language);
  const label = typeof cfg.no_pollens_label === "string" ? cfg.no_pollens_label : s.none;
  const cols = Math.max(1, Math.min(pollens.length || 1, Math.floor(width / ITEM)));
  const rows: Pollen[][] = [];
  for (let i = 0; i < pollens.length; i += cols) rows.push(pollens.slice(i, i + cols));

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {header}
      {pollens.length === 0 ? (
        <Pressable onPress={more} fillWidth accessibilityLabel={label}>
          <HStack spacing={8} align="center" fillWidth>
            <Icon name="mdi:flower-pollen-outline" size={22} color="secondary" />
            <Text color="secondary">{label}</Text>
            <Spacer />
          </HStack>
        </Pressable>
      ) : (
        <Pressable onPress={more} fillWidth>
          <VStack spacing={10} fillWidth>
            {rows.map((row, r) => (
              <HStack key={r} spacing={0} align="top" fillWidth>
                {row.map((p) => (
                  <VStack key={p.key} spacing={4} align="center" fillWidth>
                    <Icon name="mdi:blur" size={40} color={LEVEL_COLORS[p.level] as never} />
                    <Text style="caption" alignment="center" lineLimit={2}>{p.name}</Text>
                    <Text size={10} color="secondary" alignment="center" lineLimit={1}>{s.levels[p.level]}</Text>
                  </VStack>
                ))}
                {Array.from({ length: cols - row.length }, (_, i) => <VStack key={`pad${i}`} fillWidth />)}
              </HStack>
            ))}
          </VStack>
        </Pressable>
      )}
    </VStack>
  );
}
