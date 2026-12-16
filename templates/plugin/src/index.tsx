import { HStack, Icon, Text, VStack, useConfig, useEntity } from "@homatic/sdk";

interface Config { entity?: string; title?: string }

export default function Card() {
  const { entity, title } = useConfig<Config & Record<string, never>>();
  const e = useEntity(entity);
  return (
    <VStack spacing={6} align="leading">
      {title ? <Text style="headline">{title}</Text> : null}
      <HStack spacing={8}>
        <Icon name={String(e.attributes.icon ?? "mdi:information-outline")} color="accent" />
        <Text>{`${e.attributes.friendly_name ?? entity ?? "?"}: ${e.state}`}</Text>
      </HStack>
    </VStack>
  );
}
