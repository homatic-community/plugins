import { ChildCard, Text, VStack, useConfig, useEntity, useLayout, useLocale, useTemplate, useUserMatch, type JSONValue } from "@homatic/sdk";
import { firstMatching, pick, sourceOf, type Config } from "./model.ts";
import { strings } from "./strings.ts";

export default function StateSwitch() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const s = strings(useLocale().language);
  const src = sourceOf(config);
  const e = useEntity(src.kind === "entity" ? src.id : undefined);
  const layout = useLayout();
  // `user` and `group` ask the app which of the state names (the config's own keys) is the signed-in user.
  const who = useUserMatch(src.kind === "user" || src.kind === "group" ? "states" : null);
  const tpl = useTemplate(src.kind === "template" ? src.path : null, { variables: { config } });

  if (src.kind === "none") return <Text color="error">{s.noEntity}</Text>;
  if (typeof config.states !== "object" || config.states === null || Array.isArray(config.states)) return <Text color="error">{s.noStates}</Text>;

  let state: string | undefined;
  switch (src.kind) {
    case "entity": state = e.state; break;
    case "user": state = who.data?.match ?? undefined; break;
    case "group": state = who.data ? (who.data.isAdmin ? "admin" : "user") : undefined; break;
    case "mediaquery": state = firstMatching(config, layout.viewportWidth, layout.viewportHeight); break;
    case "template": state = tpl.result === undefined ? undefined : tpl.result.trim(); break;
  }
  // Only a name in `states` or `default` selects a card; a state nobody lists falls back to `default`.
  const chosen = pick(config, state);
  return (
    <VStack spacing={6} align="leading">
      {src.kind === "unsupported" && <Text style="caption" color="warning">{s.unsupported(src.name)}</Text>}
      {src.kind === "template" && tpl.error && <Text style="caption" color="warning">{s.templateFailed}</Text>}
      {chosen.path && <ChildCard key={chosen.path} configPath={chosen.path} />}
      {chosen.unreachable !== null && <Text style="caption" color="error">{s.unreachable(chosen.unreachable)}</Text>}
    </VStack>
  );
}
