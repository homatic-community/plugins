/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "./ui.ts";
import { useMemo } from "react";
import { Icon, Text, VStack, useConfig, useLayout, useLocale } from "./ui.ts";
import { Gate, templatePaths } from "./conditions.tsx";
import { Box, localPath, lookOf, type Look } from "./design.tsx";
import { EnvContext, type Env } from "./env.ts";
import { bg, fg } from "./color.ts";
import { RowView } from "./layout.tsx";
import { clamp, deviceOf, idx, isObj, num, obj, objs, str, type Obj } from "./model.ts";
import { strings } from "./strings.ts";

/** The app allows 8 live subscriptions per card; templates take them in config order. */
export const TEMPLATE_BUDGET = 8;

/** Where the rows are: `layout.rows` (the card's format) or a top-level `rows` (as in some docs). */
export function rowsOf(config: Obj): { rows: Obj[]; path: string } | null {
  const layout = obj(config.layout);
  if (layout && Array.isArray(layout.rows)) return { rows: objs(layout.rows), path: "layout.rows" };
  if (Array.isArray(config.rows)) return { rows: objs(config.rows), path: "rows" };
  return null;
}

/** Card-level look: background, border, radius, background image (the app draws the card frame itself). */
function cardLook(c: Obj, env: Env): Look {
  const look = lookOf({}, env);
  if (c.card_transparent === true) return look;
  Object.assign(look, bg(c.card_background));
  if (num(c.card_border_radius) !== undefined && (look.background || num(c.card_border_width))) look.radius = clamp(num(c.card_border_radius)!, 0, 24);
  if (num(c.card_border_width)) { look.borderWidth = clamp(num(c.card_border_width)!, 0, 8); look.borderColor = fg(c.card_border_color) ?? "secondary"; }
  const t = str(c.card_background_image_type);
  if (t === "entity" && str(c.card_background_image_entity)) look.image = { entity: str(c.card_background_image_entity)!, fill: c.card_background_size !== "contain" };
  else if (t && t !== "none" && localPath(c.card_background_image)) look.image = { path: localPath(c.card_background_image)!, fill: c.card_background_size !== "contain" };
  if (look.background || look.image) look.padding = [8, 8, 8, 8];
  return look;
}

export default function UltraCard() {
  const config = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const layout = useLayout();
  const s = strings(language);
  const found = rowsOf(config);
  const budget = useMemo(() => new Set(found ? templatePaths(config, found.path).slice(0, TEMPLATE_BUDGET) : []), [config]);
  if (!found || !found.rows.length) {
    return (
      <VStack spacing={4} align="leading">
        <Icon name="mdi:view-dashboard-outline" color="secondary" />
        <Text weight="semibold">{s.noLayout}</Text>
        <Text style="caption" color="secondary">{s.noLayoutHint}</Text>
      </VStack>
    );
  }
  const version = num(config._config_version);
  const env: Env = {
    // The app's card frame pads the content by 8 pt on each side.
    width: Math.max(100, layout.width - 16), fill: true, view: { w: layout.viewportWidth, h: layout.viewportHeight }, device: deviceOf(layout.viewportWidth), s, text: {},
    budget, inert: false, legacyMargins: version === undefined || version < 2, root: config, language, uses24h,
  };
  const look = cardLook(config, env);
  const gap = clamp(num(obj(config.layout)?.gap) ?? 0, 0, 64);
  return (
    <EnvContext.Provider value={env}>
      <Gate el={config} path="">
        <Box look={look}>
          <VStack spacing={gap} fillWidth>
            {found.rows.map((r, i) => <RowView key={str(r.id) ?? i} row={r} path={idx(found.path.split(".").slice(0, -1).join("."), found.path.split(".").at(-1)!, i)} />)}
          </VStack>
        </Box>
      </Gate>
    </EnvContext.Provider>
  );
}

export { isObj };
