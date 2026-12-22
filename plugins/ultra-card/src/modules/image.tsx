/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// image: a /local/ file, an entity's picture or a camera snapshot.
import { HStack, Image, Spacer, VStack, useEntity } from "../ui.ts";
import { localPath } from "../design.tsx";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, num, px, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

const RATIOS: Record<string, number> = { "1/1": 1, "4/3": 4 / 3, "3/2": 3 / 2, "16/9": 16 / 9, "21/9": 21 / 9, "2/3": 2 / 3, "9/16": 9 / 16 };

export function ImageModule({ m }: ModuleProps) {
  const env = useEnv();
  const type = str(m.image_type) ?? (str(m.image_entity) ? "entity" : "url");
  const entityId = type === "entity" || type === "attribute" ? str(m.image_entity) ?? str(m.entity) : undefined;
  const e = useEntity(entityId);
  if (type === "none") return null;
  let path: string | undefined;
  let entity: string | undefined;
  if (type === "entity") entity = entityId;
  else if (type === "attribute") {
    const v = str(e.attributes[str(m.image_attribute) ?? "entity_picture"]);
    path = localPath(v);
    if (!path && entityId && v) entity = entityId; // the entity's own picture
  } else path = localPath(m.image ?? m.image_url);

  const w = Math.min(env.width, px(m.width, env.width) ?? num(m.image_width) ?? env.width);
  const ratio = RATIOS[str(m.aspect_ratio) ?? ""];
  const h = px(m.height, 0) ?? num(m.image_height) ?? (ratio ? w / ratio : Math.round(w * 0.56));
  const fit = str(m.image_fit) ?? str(m.object_fit) ?? "cover";
  const radius = clamp(num(m.border_radius) ?? 8, 0, 24);
  const frame = { width: clamp(Math.round(w), 1, 1000), height: clamp(Math.round(h), 1, 1000) };
  const img = path || entity
    ? <Image {...(path ? { path } : { entity: entity! })} contentMode={fit === "contain" || fit === "scale-down" ? "fit" : "fill"} cornerRadius={radius}
        {...(m.border_width ? { borderWidth: clamp(num(m.border_width)!, 0, 8), borderColor: fg(m.border_color) ?? "secondary" } : {})} {...frame} accessibilityLabel={str(m.name) ?? "image"} />
    : (
      <VStack {...frame} cornerRadius={radius} background="secondary" align="center" spacing={4}>
        <Spacer minLength={0} />
        <Ic name="mdi:image-off-outline" size={28} color="secondary" />
        <T style="caption" color="secondary" align="center" lines={2}>{type === "default" ? "Ultra Card" : str(m.image) ?? str(m.image_url) ?? env.s.noContent}</T>
        <Spacer minLength={0} />
      </VStack>
    );
  const a = str(m.alignment) ?? "center";
  if (!env.fill || frame.width >= env.width) return img;
  return <HStack fillWidth>{a !== "left" ? <Spacer minLength={0} /> : null}{img}{a !== "right" ? <Spacer minLength={0} /> : null}</HStack>;
}
