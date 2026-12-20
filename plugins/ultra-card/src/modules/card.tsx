/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// native_card / external_card: a Home Assistant or community card embedded in the layout (rendered by the app).
import { ChildCard } from "../ui.ts";
import { useEnv } from "../env.ts";
import { at, obj, str } from "../model.ts";
import { T, type ModuleProps } from "./common.tsx";

export function CardModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const cfg = obj(m.card_config);
  if (!cfg || !str(cfg.type)) return <T style="caption" color="error">{`${env.s.childCardMissing}${str(m.card_type) ? `: ${str(m.card_type)}` : ""}`}</T>;
  return <ChildCard configPath={at(path, "card_config")} fillWidth={env.fill} />;
}
