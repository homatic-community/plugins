/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// lock: lock / unlock / open buttons, with confirmation or a PIN.
import { useState } from "react";
import { HStack, TextField, VStack, useEntity } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { nameOf, str } from "../model.ts";
import { T, fmtState, type ModuleProps } from "./common.tsx";
import { Header, IconButton } from "./controls.tsx";

export function LockModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  const [pin, setPin] = useState("");
  const [asking, setAsking] = useState<null | "unlock" | "open">(null);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const locked = e.state === "locked";
  const down = e.state === "unavailable" || env.inert;
  const confirm = m.require_confirmation === true || m.unlock_style === "slide" || m.unlock_style === "pattern";
  const usePin = m.unlock_style === "pin" && !!str(m.unlock_pin);
  const svc = (service: string) => run.go({ action: "perform-action", perform_action: `lock.${service}`, target: { entity_id: id }, ...(confirm && service !== "lock" ? { confirmation: true } : {}) })();
  const ask = (service: "unlock" | "open") => (usePin ? setAsking(service) : svc(service));
  const submit = (v: string) => {
    if (v === str(m.unlock_pin) && asking) { svc(asking); setAsking(null); setPin(""); }
    else { setPin(""); run.setFailed("PIN"); }
  };
  const color = fg(locked ? m.locked_color : m.unlocked_color) ?? (locked ? "success" : "warning");
  const icon = locked ? str(m.icon) ?? "mdi:lock" : str(m.icon_unlocked) ?? "mdi:lock-open-variant";
  return (
    <VStack spacing={10} fillWidth={env.fill} opacity={e.state === "unavailable" ? 0.6 : 1}>
      <Header icon={m.show_icon !== false ? icon : undefined} color={color} title={m.show_title !== false ? str(m.name) ?? nameOf(e, id) : undefined} state={m.show_state !== false ? fmtState(e, env.s) : undefined}>
        {m.show_lock_buttons !== false ? (
          <HStack spacing={8}>
            {locked
              ? <IconButton icon="mdi:lock-open-variant" label={env.s.unlock} onPress={() => ask("unlock")} disabled={down} />
              : <IconButton icon="mdi:lock" label={env.s.lock} onPress={() => svc("lock")} disabled={down} />}
            {m.show_open_button === true ? <IconButton icon="mdi:door-open" label={env.s.openDoor} onPress={() => ask("open")} disabled={down} /> : null}
          </HStack>
        ) : null}
      </Header>
      {asking ? <TextField keyboard="pin" value={pin} placeholder="PIN" maxLength={12} onChange={({ value }) => setPin(value)} onSubmit={({ value }) => submit(value)} accessibilityLabel="PIN" fillWidth /> : null}
    </VStack>
  );
}
