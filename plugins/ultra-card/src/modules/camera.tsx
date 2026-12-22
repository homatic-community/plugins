/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// camera: a camera's snapshot (refreshed), with its name over it.
import { HStack, Image, Spacer, VStack, ZStack, useEntity, useNow } from "../ui.ts";
import { localPath } from "../design.tsx";
import { useEnv } from "../env.ts";
import { chunk, clamp, nameOf, num, objs, px, str, type Obj } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

const ALIGN: Record<string, "topLeading" | "top" | "topTrailing" | "leading" | "center" | "trailing" | "bottomLeading" | "bottom" | "bottomTrailing"> = {
  "top-left": "topLeading", "top-middle": "top", "top-right": "topTrailing", "middle-left": "leading", center: "center",
  "middle-right": "trailing", "bottom-left": "bottomLeading", "bottom-middle": "bottom", "bottom-right": "bottomTrailing",
};

export function CameraModule({ m, tpl }: ModuleProps) {
  const env = useEnv();
  const id = str(tpl?.entity) ?? str(m.entity);
  const e = useEntity(id);
  const w = Math.min(env.width, num(m.width) ?? env.width);
  const ratio = num(m.aspect_ratio_value) ?? 16 / 9;
  const h = clamp(Math.round(num(m.height) && m.aspect_ratio_linked === false ? num(m.height)! : w / ratio), 60, 1000);
  const radius = clamp(px(m.border_radius, w) ?? 8, 0, 24);
  const name = str(m.camera_name) ?? (id ? nameOf(e, id) : "");
  const down = !id || e.state === "unavailable";
  const fallback = localPath(m.fallback_image);
  const refresh = m.view_mode === "snapshot" || m.auto_refresh !== false ? clamp(num(m.refresh_interval) ?? 10, 5, 300) : 0;
  const content = down
    ? fallback
      ? <Image path={fallback} contentMode="fill" width={Math.round(w)} height={h} cornerRadius={radius} />
      : (
        <VStack width={Math.round(w)} height={h} cornerRadius={radius} background="secondary" align="center" spacing={6}>
          <Spacer minLength={0} />
          <Ic name="mdi:cctv-off" size={32} color="secondary" />
          <T style="caption" color="secondary">{id ? env.s.state.unavailable! : env.s.noEntity}</T>
          <Spacer minLength={0} />
        </VStack>
      )
    : <Image entity={id} contentMode={m.image_fit === "contain" ? "fit" : "fill"} refreshSeconds={refresh} width={Math.round(w)} height={h} cornerRadius={radius} accessibilityLabel={name} />;
  const showName = m.show_name !== false && !!name;
  return (
    <HStack fillWidth={env.fill}>
      <ZStack align={ALIGN[str(m.name_position) ?? "top-left"] ?? "topLeading"}>
        {content}
        {showName ? <VStack padding={8}><T style="caption" weight="semibold" color="#ffffff" lines={1} transform={undefined}>{name}</T></VStack> : null}
      </ZStack>
      {w < env.width && env.fill ? <Spacer minLength={0} /> : null}
    </HStack>
  );
}

/** camera_grid: tiles of camera snapshots, images, texts and clocks in columns. */
export function CameraGridModule({ m }: ModuleProps) {
  const env = useEnv();
  const tiles = objs(m.tiles).filter((t) => t.type !== "empty").slice(0, 12);
  const gap = clamp(num(m.gap) ?? 8, 0, 64);
  const cols = clamp(num(m.columns) ?? (env.width < 400 ? 2 : 3), 1, 6);
  const cell = Math.max(40, Math.floor((env.width - gap * (cols - 1)) / cols));
  const ratio = num(m.tile_aspect_ratio) ?? 16 / 9;
  const radius = clamp(num(m.tile_border_radius) ?? 8, 0, 24);
  if (!tiles.length) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  return (
    <VStack spacing={gap} fillWidth={env.fill}>
      {chunk(tiles, cols).map((row, i) => (
        <HStack key={i} spacing={gap}>
          {row.map((t, j) => <Tile key={str(t.id) ?? j} t={t} m={m} w={cell * clamp(num(t.col_span) ?? 1, 1, cols) + gap * (clamp(num(t.col_span) ?? 1, 1, cols) - 1)} h={Math.round(cell / (num(t.aspect_ratio) ?? ratio))} radius={radius} />)}
        </HStack>
      ))}
    </VStack>
  );
}

function Tile({ t, m, w, h, radius }: { t: Obj; m: Obj; w: number; h: number; radius: number }) {
  const env = useEnv();
  const id = str(t.entity);
  const e = useEntity(id);
  const now = useNow(t.type === "clock" ? 60_000 : 3_600_000);
  const size = { width: clamp(Math.round(w), 1, 1000), height: clamp(h, 30, 1000) };
  let body;
  if (t.type === "camera" && id && e.state !== "unavailable") body = <Image entity={id} contentMode={m.image_fit === "contain" ? "fit" : "fill"} refreshSeconds={clamp(num(m.refresh_interval) ?? 10, 5, 300)} cornerRadius={radius} {...size} />;
  else if (t.type === "image" && (localPath(t.image_url) || str(t.image_entity))) body = <Image {...(localPath(t.image_url) ? { path: localPath(t.image_url)! } : { entity: str(t.image_entity)! })} contentMode="fill" cornerRadius={radius} {...size} />;
  else body = (
    <VStack {...size} cornerRadius={radius} background="secondary" align="center" spacing={4}>
      <Spacer minLength={0} />
      {t.type === "text" ? <T align="center" lines={3}>{str(t.text) ?? ""}</T>
        : t.type === "clock" ? <T size={22} weight="semibold" mono>{new Date(now).toLocaleTimeString(env.language, { hour: "2-digit", minute: "2-digit", hour12: t.clock_format === "12h" })}</T>
        : <Ic name="mdi:cctv-off" size={24} color="secondary" />}
      <Spacer minLength={0} />
    </VStack>
  );
  const name = str(t.name) ?? (id ? nameOf(e, id) : "");
  return (
    <ZStack align="bottomLeading" {...size}>
      {body}
      {m.show_names !== false && name && t.type === "camera" ? <VStack padding={6}><T style="caption" color="#ffffff" weight="semibold" lines={1}>{name}</T></VStack> : null}
    </ZStack>
  );
}
