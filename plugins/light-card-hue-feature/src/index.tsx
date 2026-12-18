import { useState } from "react";
import { Slider, Text, VStack, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";
import { hueOf, rgbOfHue, supportsHue } from "./model.ts";
import { strings } from "./strings.ts";

/** The `custom:light-color-hue` feature: a hue slider under a light tile. */
export default function LightColorHue() {
  const config = useConfig<{ entity?: string }>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const call = useService();
  const [dragging, setDragging] = useState<number | null>(null);
  if (!id) return <Text color="warning">{s.noEntity}</Text>;
  // Like the original: nothing for entities without a colour mode.
  if (!supportsHue(e)) return <VStack />;
  const set = (hue: number) => { setDragging(null); call("light", "turn_on", { rgb_color: rgbOfHue(hue) }, { entity_id: id }).catch(() => {}); };
  return (
    <Slider
      fillWidth value={dragging ?? hueOf(e.attributes.rgb_color)} min={0} max={360} step={1} trackStyle="hue" thickness={40}
      color={e.state === "on" ? "accent" : "off"} accessibilityLabel={s.hue}
      onChange={({ value }) => setDragging(value)}
      onEnd={({ value }) => set(value)}
    />
  );
}
