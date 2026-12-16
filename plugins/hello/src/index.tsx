import {
  Button, HStack, Icon, Spacer, Text, Toggle, VStack,
  useApi, useConfig, useEntity, useRequest, useService, useStorage, useSubscription,
} from "@homatic/sdk";

interface Config { name?: string; sensor?: string; light?: string }
interface Greeting { text: string; count: number }

export default function HelloCard() {
  const { name = "World", sensor, light } = useConfig<Config & Record<string, never>>();
  const s = useEntity(sensor);            // allowed: named in the config (configKeys: sensor, light)
  const l = useEntity(light);
  const call = useService();              // allowed: the manifest lists light.toggle
  const [taps, setTaps] = useStorage<number>("taps", 0);

  // The homatic_hello integration profile: a WS request, an event subscription and a REST call.
  const greeting = useRequest<Greeting>("homatic_hello", { type: "homatic_hello/greeting" });
  useSubscription("homatic_hello", "homatic_hello_updated", () => greeting.refresh());
  const api = useApi("homatic_hello");

  const unit = s.attributes.unit_of_measurement ?? "";
  return (
    <VStack spacing={8} align="leading">
      <HStack spacing={8}>
        <Icon name="mdi:hand-wave" color="accent" />
        <Text style="title">{`Hello, ${name}!`}</Text>
      </HStack>
      <Text>{`${s.attributes.friendly_name ?? sensor ?? "?"}: ${s.state} ${unit}`.trim()}</Text>
      <HStack spacing={8}>
        <Icon name="mdi:lightbulb" color={l.state === "on" ? "on" : "off"} />
        <Text>{String(l.attributes.friendly_name ?? light ?? "?")}</Text>
        <Spacer />
        <Toggle
          value={l.state === "on"}
          disabled={!light || l.state === "unavailable"}
          accessibilityLabel={String(l.attributes.friendly_name ?? "Light")}
          onChange={() => { if (light) call("light", "toggle", { entity_id: light }).catch(() => {}); }}
        />
      </HStack>
      <HStack spacing={8}>
        <Icon name="mdi:message-text" color="secondary" />
        <Text color="secondary" lineLimit={2}>
          {greeting.error ? `Greeting unavailable (${greeting.error.code})` : greeting.data ? `${greeting.data.text} · ${greeting.data.count} waves` : "…"}
        </Text>
        <Spacer />
        <Button variant="bordered" disabled={!light} onPress={() => { if (light) api.post("homatic_hello/wave", { entity_id: light }).catch(() => {}); }}>Wave</Button>
      </HStack>
      <HStack spacing={8}>
        <Text style="caption" color="secondary">{`Taps: ${taps}`}</Text>
        <Spacer />
        <Button variant="plain" onPress={() => { setTaps(taps + 1).catch(() => {}); }}>Tap</Button>
      </HStack>
    </VStack>
  );
}
