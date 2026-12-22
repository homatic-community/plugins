/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// accordion: a header that opens and closes its modules (default open, or opened by conditions).
import { useState } from "react";
import { HStack, Pressable, Spacer, VStack, useEntity } from "../ui.ts";
import { Gate } from "../conditions.tsx";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { ModuleList } from "../frame.tsx";
import { nameOf, objs, str } from "../model.ts";
import { Ic, T, fmtState, type ModuleProps } from "./common.tsx";

export function AccordionModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const te = useEntity(m.title_mode === "entity" ? str(m.title_entity) : undefined);
  const [user, setUser] = useState<boolean | null>(null);
  const [auto, setAuto] = useState(false);
  const conditional = m.open_mode === "every" || m.open_mode === "any" || m.open_mode === "always";
  const open = user ?? (conditional ? auto : m.default_open === true);
  const title = m.title_mode === "entity" && str(m.title_entity)
    ? m.show_entity_name !== false ? `${nameOf(te, str(m.title_entity))}: ${fmtState(te, env.s)}` : fmtState(te, env.s)
    : str(m.title_text) ?? str(m.name) ?? "";
  const chevron = str(m.icon) ?? "mdi:chevron-down";
  const icon = open && chevron === "mdi:chevron-down" ? "mdi:chevron-up" : chevron;
  const titleIcon = str(m.title_icon);
  const left = m.icon_side === "left";
  const tIcon = titleIcon ? <Ic name={titleIcon} size={20} color={fg(m.title_icon_color)} /> : null;
  const header = (
    <Pressable onPress={() => setUser(!open)} accessibilityLabel={title || "accordion"} fillWidth padding={4} disabled={env.inert}>
      <HStack spacing={8} fillWidth height={36}>
        {left ? <Ic name={icon} size={22} color="secondary" /> : null}
        {m.header_alignment === "center" ? <Spacer minLength={0} /> : null}
        {m.title_icon_position !== "after" ? tIcon : null}
        <T weight="semibold" lines={1}>{title}</T>
        {m.title_icon_position === "after" ? tIcon : null}
        <Spacer minLength={0} />
        {left ? null : <Ic name={icon} size={22} color="secondary" />}
      </HStack>
    </Pressable>
  );
  const body = open ? <ModuleList modules={objs(m.modules)} path={path} spacing={8} /> : null;
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      {conditional ? <Gate el={m} path={path} keys={{ mode: "open_mode", cond: "open_conditions" }} report={setAuto} /> : null}
      {m.expand_direction === "up" ? body : null}
      {header}
      {m.expand_direction === "up" ? null : body}
    </VStack>
  );
}
