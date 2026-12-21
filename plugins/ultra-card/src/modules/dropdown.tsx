/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// dropdown: a menu of options that run actions, or the options of a select / input_select entity.
import { useState } from "react";
import { HStack, Picker, Spacer, useEntity } from "../ui.ts";
import { useEnv } from "../env.ts";
import { toHa } from "../actions.tsx";
import { list, obj, objs, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

export function DropdownModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const fromEntity = m.source_mode === "entity";
  const id = fromEntity ? str(m.source_entity) : undefined;
  const e = useEntity(id);
  const titleE = useEntity(m.closed_title_mode === "entity_state" ? str(m.closed_title_entity) : undefined);
  const [picked, setPicked] = useState<string | null>(str(m.current_selection) ?? null);
  const manual = objs(m.options).slice(0, 50);
  const options = fromEntity
    ? list(e.attributes.options).map(String).slice(0, 50).map((o) => ({ value: o, label: o, ...(str(obj(obj(m.entity_option_customization)?.[o])?.icon) ? { icon: str(obj(obj(m.entity_option_customization)?.[o])?.icon)! } : {}) }))
    : manual.map((o, i) => ({ value: str(o.id) ?? String(i), label: str(o.label) ?? String(i + 1), ...(str(o.icon) ? { icon: str(o.icon)! } : {}) }));
  const placeholder = { value: "__none", label: str(m.placeholder) ?? env.s.select };
  let value: string;
  if (fromEntity) value = e.state;
  else if (m.closed_title_mode === "first_option") value = options[0]?.value ?? placeholder.value;
  else value = picked ?? placeholder.value;
  const shown = fromEntity || options.some((o) => o.value === value) ? options : [placeholder, ...options];
  const titleText = m.closed_title_mode === "custom" ? str(m.closed_title_custom) : m.closed_title_mode === "entity_state" ? titleE.state : undefined;
  const onChange = ({ value: v }: { value: string }) => {
    if (v === placeholder.value) return;
    if (fromEntity && id) {
      const domain = id.split(".")[0] === "select" ? "select" : "input_select";
      run.go({ action: "perform-action", perform_action: `${domain}.select_option`, data: { option: v }, target: { entity_id: id } })();
      return;
    }
    const opt = manual.find((o, i) => (str(o.id) ?? String(i)) === v);
    if (m.track_state !== false) setPicked(v);
    run.go(toHa(opt?.action, str(obj(opt?.action)?.entity)))();
  };
  return (
    <HStack spacing={8} fillWidth={env.fill}>
      {str(m.control_icon) && m.control_icon_side === "left" ? <Ic name={str(m.control_icon)} size={20} color="secondary" /> : null}
      {titleText ? <T lines={1}>{titleText}</T> : null}
      {titleText ? <Spacer minLength={0} /> : null}
      <Picker value={value.slice(0, 64)} options={shown.map((o) => ({ ...o, value: o.value.slice(0, 64), label: o.label.slice(0, 64) }))} onChange={onChange}
        disabled={env.inert || (fromEntity && e.state === "unavailable")} accessibilityLabel={str(m.name) ?? str(m.placeholder) ?? "dropdown"} {...(titleText ? {} : { fillWidth: env.fill })} />
    </HStack>
  );
}
