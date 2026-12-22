/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// popup / drawer: a trigger (button, icon, image) that opens the modules in a sheet.
import { useEffect, useState } from "react";
import { HStack, Image, Modal, Pressable, Spacer, VStack, useEntity } from "../ui.ts";
import { contrastOn, entityColor, fg } from "../color.ts";
import { localPath } from "../design.tsx";
import { useEnv } from "../env.ts";
import { ModuleList } from "../frame.tsx";
import { clamp, nameOf, num, obj, objs, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

export function PopupModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const drawer = m.type === "drawer";
  const te = useEntity(m.title_mode === "entity" ? str(m.title_entity) : undefined);
  const ce = useEntity(str(m.trigger_button_color_entity) ?? str(m.trigger_icon_color_entity));
  const [open, setOpen] = useState(false);
  const autoClose = m.auto_close_timer_enabled === true ? clamp(num(m.auto_close_timer_seconds) ?? 30, 1, 3600) * 1000 : 0;
  useEffect(() => {
    if (!open || !autoClose) return;
    const t = setTimeout(() => setOpen(false), autoClose);
    return () => clearTimeout(t);
  }, [open, autoClose]);
  const title = drawer ? str(m.drawer_title) : m.show_title === false ? undefined : m.title_mode === "entity" && str(m.title_entity) ? nameOf(te, str(m.title_entity)) : str(m.title_text);
  const type = drawer ? (m.trigger_style === "icon" ? "icon" : "button") : str(m.trigger_type) ?? "button";
  const a = str(m.trigger_alignment) ?? "center";
  const stateColor = fg(obj(m.trigger_button_state_colors)?.[ce.state] ?? obj(m.trigger_icon_state_colors)?.[ce.state]) ?? (m.trigger_button_use_entity_color === true || m.trigger_icon_use_entity_color === true ? entityColor(ce) : undefined);
  let trigger;
  if (type === "icon" || type === "image") {
    const img = type === "image" ? (m.trigger_image_type === "entity" ? { entity: str(m.trigger_image_entity) } : { path: localPath(m.trigger_image_url) }) : undefined;
    const size = clamp(num(m.trigger_icon_size) ?? 32, 16, 64);
    const bg = m.trigger_icon_background && m.trigger_icon_background !== "none" ? fg(m.trigger_icon_background_color) ?? "secondary" : undefined;
    trigger = img && (img.entity || img.path)
      ? <Image {...(img.entity ? { entity: img.entity } : { path: img.path! })} width={m.trigger_image_full_width === true ? Math.round(env.width) : 120} height={90} cornerRadius={8} contentMode="fill" />
      : <VStack padding={clamp(num(m.trigger_icon_background_padding) ?? 8, 0, 32)} {...(bg ? { background: bg, backgroundOpacity: 1, cornerRadius: m.trigger_icon_background === "circle" ? 24 : 8 } : {})}>
          <Ic name={str(m.trigger_icon) ?? "mdi:open-in-new"} size={size} color={stateColor ?? fg(m.trigger_icon_color) ?? "accent"} />
        </VStack>;
  } else {
    const back = stateColor ?? fg(drawer ? m.trigger_background : m.trigger_button_background_color) ?? "accent";
    const text = fg(drawer ? m.trigger_color : m.trigger_button_text_color) ?? contrastOn(back) ?? "#ffffff";
    const icon = str(drawer ? m.trigger_icon : m.trigger_button_icon);
    trigger = (
      <HStack spacing={8} padding={12} cornerRadius={10} background={back} backgroundOpacity={1} {...(m.trigger_button_full_width === true ? { fillWidth: true } : {})}>
        {m.trigger_button_full_width === true ? <Spacer minLength={0} /> : null}
        {icon && m.trigger_button_icon_position !== "after" ? <Ic name={icon} size={18} color={text} /> : null}
        <T weight="medium" color={text} lines={1}>{str(drawer ? m.trigger_label : m.trigger_button_text) ?? title ?? "Open"}</T>
        {icon && m.trigger_button_icon_position === "after" ? <Ic name={icon} size={18} color={text} /> : null}
        {m.trigger_button_full_width === true ? <Spacer minLength={0} /> : null}
      </HStack>
    );
  }
  return (
    <HStack fillWidth={env.fill}>
      {a !== "left" ? <Spacer minLength={0} /> : null}
      <Pressable onPress={() => setOpen(true)} accessibilityLabel={title ?? "popup"} disabled={env.inert} {...(m.trigger_button_full_width === true ? { fillWidth: true } : {})}>{trigger}</Pressable>
      {a !== "right" ? <Spacer minLength={0} /> : null}
      <Modal presented={open} title={(title ?? "").slice(0, 100)} onDismiss={() => setOpen(false)}>
        {open ? <ModuleList modules={objs(m.modules)} path={path} spacing={8} /> : null}
      </Modal>
    </HStack>
  );
}
