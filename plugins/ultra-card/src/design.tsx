/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "./ui.ts";
// Ultra Card's design options (Design tab, legacy module fields, responsive overrides) → primitive props.
import type { ReactNode } from "react";
import { HStack, Image, VStack, ZStack } from "./ui.ts";
import { bg, fg, type Color } from "./color.ts";
import { EnvContext, useEnv, type Env, type TextStyle } from "./env.ts";
import { clamp, num, obj, px, str, weightOf, type Device, type Obj } from "./model.ts";

export type Sides = [number, number, number, number]; // top, right, bottom, left

export interface Look {
  margin: Sides;
  padding: Sides;
  background?: Color | "none";
  backgroundOpacity?: number;
  image?: { path?: string; entity?: string; fill: boolean };
  radius?: number;
  borderColor?: Color;
  borderWidth?: number;
  width?: number;
  height?: number;
  minHeight?: number;
  text: TextStyle;
  gap?: number;
  opacity?: number;
}

const DEVICES: Device[] = ["desktop", "laptop", "tablet", "mobile"];

/** The design in effect on this device: flat keys, then `base`, then the device's overrides. */
export function effectiveDesign(design: unknown, device: Device): Obj {
  const d = obj(design);
  if (!d) return {};
  const out: Obj = {};
  for (const [k, v] of Object.entries(d)) if (k !== "base" && !DEVICES.includes(k as Device)) out[k] = v;
  Object.assign(out, obj(d.base) ?? {}, obj(d[device]) ?? {});
  return out;
}

/** `/local/…` image paths the app can load. Uploads (`/api/image/serve/…`) and remote URLs can't be. */
export function localPath(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  const p = s.replace(/^https?:\/\/[^/]+/, "");
  return /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(p) ? p : undefined;
}

function sides(d: Obj, prefix: "margin" | "padding", legacy: unknown, legacyNum: unknown, base: number, env: Env): Sides | undefined {
  const keys = ["top", "right", "bottom", "left"] as const;
  if (keys.some((k) => d[`${prefix}_${k}`] !== undefined && d[`${prefix}_${k}`] !== "")) {
    return keys.map((k) => Math.max(0, px(d[`${prefix}_${k}`], base, env.view) ?? 0)) as Sides;
  }
  const l = obj(legacy);
  if (l && keys.some((k) => l[k] !== undefined)) return keys.map((k) => Math.max(0, num(l[k]) ?? 0)) as Sides;
  const n = num(legacyNum);
  if (n !== undefined) return [n, n, n, n];
  return undefined;
}

/**
 * The look of a module, row or column. `self` holds the legacy fields (`background_color`, `padding`, `margin`,
 * `border`, `border_radius`); `ownBackground` modules use `background_color` for their own control instead.
 */
export function lookOf(self: Obj, env: Env, opts: { ownBackground?: boolean; defaultMargin?: Sides } = {}): Look {
  const d = effectiveDesign(self.design, env.device);
  const w = env.width;
  const margin = sides(d, "margin", self.margin, typeof self.margin === "number" ? self.margin : undefined, w, env) ?? opts.defaultMargin ?? [0, 0, 0, 0];
  const padding = sides(d, "padding", self.padding, typeof self.padding === "number" ? self.padding : undefined, w, env) ?? [0, 0, 0, 0];
  const look: Look = { margin, padding, text: textOf(d, env) };

  const back = d.background_color ?? (opts.ownBackground ? undefined : self.background_color);
  Object.assign(look, bg(back));
  const imgType = str(d.background_image_type) ?? str(self.background_image_type);
  const fit = (str(d.background_size) ?? str(self.background_size) ?? "cover") !== "contain";
  if (imgType === "entity") {
    const e = str(d.background_image_entity) ?? str(self.background_image_entity);
    if (e) look.image = { entity: e, fill: fit };
  } else if (imgType !== "none") {
    const p = localPath(d.background_image ?? self.background_image);
    if (p) look.image = { path: p, fill: fit };
  }

  const border = obj(self.border);
  const radius = px(d.border_radius, w) ?? num(self.border_radius) ?? num(border?.radius);
  if (radius !== undefined) look.radius = clamp(radius, 0, 24);
  const style = str(d.border_style) ?? str(border?.style);
  const bw = px(d.border_width, w) ?? num(border?.width) ?? num(self.border_width);
  const bc = fg(d.border_color ?? border?.color ?? self.border_color);
  if (style !== "none" && (style || bc || bw) && (bw ?? 1) > 0) {
    if (style || self.border_width !== undefined || border) {
      look.borderWidth = clamp(bw ?? 1, 0, 8);
      look.borderColor = bc ?? "secondary";
    }
  }

  const width = px(d.width, w, env.view);
  const maxW = px(d.max_width, w, env.view);
  const minW = px(d.min_width, w, env.view);
  let ww = width;
  if (maxW !== undefined) ww = Math.min(ww ?? w, maxW);
  if (minW !== undefined && ww !== undefined) ww = Math.max(ww, minW);
  if (ww !== undefined && ww < w) look.width = clamp(Math.round(ww), 0, 1000);
  const h = px(d.height, 0, env.view);
  if (h !== undefined && h > 0) look.height = clamp(Math.round(Math.min(h, px(d.max_height, 0, env.view) ?? h)), 0, 1000);
  const minH = px(d.min_height, 0, env.view);
  if (minH !== undefined && minH > 0) look.minHeight = clamp(Math.round(minH), 0, 1000);
  const gap = px(d.gap, w);
  if (gap !== undefined) look.gap = clamp(gap, 0, 64);
  const op = num(d.opacity);
  if (op !== undefined) look.opacity = clamp(op > 1 ? op / 100 : op, 0, 1);
  return look;
}

/** Inherited text style from a design (colour, size, weight, alignment, transform, nowrap). */
export function textOf(d: Obj, env: Env): TextStyle {
  const t: TextStyle = { ...env.text };
  const c = fg(d.color);
  if (c) t.color = c;
  const size = px(d.font_size, 16);
  if (size !== undefined && size > 0) t.size = clamp(size, 8, 96);
  const w = weightOf(d.font_weight);
  if (w) t.weight = w;
  const a = str(d.text_align);
  if (a === "left" || a === "justify") t.align = "leading";
  else if (a === "center") t.align = "center";
  else if (a === "right") t.align = "trailing";
  const tr = str(d.text_transform);
  if (tr) t.transform = tr;
  if (d.white_space === "nowrap" || d.white_space === "pre") t.lines = 1;
  return t;
}

const zero = (s: Sides) => s.every((x) => x === 0);
const uniform = (s: Sides) => s.every((x) => x === s[0]);

/** Insets (padding or margin) around `children`: one `padding` when uniform and ≤ 32, else spacer frames. */
function Inset({ s, children, fill }: { s: Sides; children: ReactNode; fill: boolean }) {
  if (zero(s)) return <>{children}</>;
  if (uniform(s) && s[0] <= 32) return <VStack padding={s[0]} spacing={0} fillWidth={fill}>{children}</VStack>;
  const [t, r, b, l] = s.map((x) => clamp(Math.round(x), 0, 1000)) as Sides;
  return (
    <VStack spacing={0} fillWidth={fill}>
      {t ? <VStack height={t} /> : null}
      <HStack spacing={0} fillWidth={fill}>
        {l ? <VStack width={l} /> : null}
        <VStack spacing={0} fillWidth={fill}>{children}</VStack>
        {r ? <VStack width={r} /> : null}
      </HStack>
      {b ? <VStack height={b} /> : null}
    </VStack>
  );
}

/**
 * Draws a look around `children` and tells them how much width is left. `align` is the stack alignment of the
 * container (from text alignment by default).
 */
export function Box({ look, children, align, spacing }: { look: Look; children: ReactNode; align?: "leading" | "center" | "trailing"; spacing?: number }) {
  const env = useEnv();
  const fill = env.fill && look.width === undefined;
  const pad = look.padding;
  const inner = Math.max(0, (look.width ?? env.width) - look.margin[1] - look.margin[3] - pad[1] - pad[3] - 2 * (look.borderWidth ?? 0));
  const childEnv: Env = { ...env, width: inner, text: look.text };
  const styled = look.background !== undefined || look.borderWidth !== undefined || look.radius !== undefined || look.width !== undefined
    || look.height !== undefined || look.minHeight !== undefined || look.opacity !== undefined;
  const padUniform = uniform(pad) && pad[0] <= 32;
  const body = (
    <EnvContext.Provider value={childEnv}>
      {padUniform ? children : <Inset s={pad} fill={fill}>{children}</Inset>}
    </EnvContext.Provider>
  );
  const container = !styled && !look.image && (zero(pad) || !padUniform) && spacing === undefined && align === undefined ? body : (
    <VStack
      spacing={spacing ?? look.gap ?? 0}
      align={align ?? look.text.align ?? "leading"}
      fillWidth={fill}
      {...(padUniform && pad[0] ? { padding: pad[0] } : {})}
      {...(look.background !== undefined ? { background: look.background, backgroundOpacity: look.backgroundOpacity ?? 1 } : {})}
      {...(look.radius !== undefined ? { cornerRadius: look.radius } : {})}
      {...(look.borderWidth ? { borderWidth: look.borderWidth, borderColor: look.borderColor ?? "secondary" } : {})}
      {...(look.width !== undefined ? { width: look.width } : {})}
      {...(look.height !== undefined ? { height: look.height } : {})}
      {...(look.opacity !== undefined ? { opacity: look.opacity } : {})}
    >
      {look.minHeight !== undefined && look.height === undefined
        ? <ZStack align="topLeading" fillWidth={fill}><VStack height={look.minHeight} width={1} opacity={0} />{body}</ZStack>
        : body}
    </VStack>
  );
  const framed = look.image ? (
    <ZStack fillWidth={fill} {...(look.radius !== undefined ? { cornerRadius: look.radius } : {})}>
      <Image {...(look.image.path ? { path: look.image.path } : { entity: look.image.entity })} contentMode={look.image.fill ? "fill" : "fit"} fillWidth fillHeight {...(look.radius !== undefined ? { cornerRadius: look.radius } : {})} />
      {container}
    </ZStack>
  ) : container;
  return <Inset s={look.margin} fill={fill}>{framed}</Inset>;
}

/** Does this design write a visible frame? (used to skip wrappers) */
export const plainLook = (l: Look) => zero(l.margin) && zero(l.padding) && l.background === undefined && !l.borderWidth && l.radius === undefined
  && l.width === undefined && l.height === undefined && l.minHeight === undefined && l.opacity === undefined && !l.image;

