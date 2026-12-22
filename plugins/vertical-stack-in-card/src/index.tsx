import { ChildCard, HStack, Text, VStack, useConfig, useLocale, type JSONValue } from "@homatic/sdk";
import { MAX_CARDS, isCard, type Config } from "./model.ts";
import { strings } from "./strings.ts";

export default function VerticalStackInCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const s = strings(useLocale().language);
  const title = typeof config.title === "string" && config.title !== "" ? config.title : null;

  if (!Array.isArray(config.cards)) return <Text color="error">{s.noCards}</Text>;
  const cards = config.cards.slice(0, MAX_CARDS);
  const horizontal = config.horizontal === true;
  const bad = cards.findIndex((c) => !isCard(c));
  const kids = cards.map((c, i) => (isCard(c) ? <ChildCard key={i} configPath={`cards[${i}]`} fillWidth={horizontal} /> : null));

  return (
    <VStack spacing={8} align="leading">
      {title && <Text style="headline" weight="semibold">{title}</Text>}
      {horizontal ? <HStack spacing={0} align="top">{kids}</HStack> : <VStack spacing={0} align="leading">{kids}</VStack>}
      {bad >= 0 && <Text style="caption" color="error">{s.badCard(bad + 1)}</Text>}
      {config.cards.length > cards.length && <Text style="caption" color="secondary">{s.more(config.cards.length - cards.length)}</Text>}
    </VStack>
  );
}
