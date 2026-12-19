// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { entities, full, half, halfNamed, small } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: entities() as never, locale: en, ...extra });
const g = (gauge: Record<string, unknown>, card: Record<string, unknown> = {}) => ({ type: "custom:canvas-gauge-card", entity: "sensor.processor_use", ...card, gauge: { type: "radial-gauge", ...gauge } });

export default defineStories([
  s("Example 1: half gauge", half),
  s("Example 2: half gauge with a shadow text", halfNamed),
  s("Example 3: full gauge with a shadow text", full),
  s("Example 4: small gauge, light card", small),
  s("Hungarian", half, { locale: { language: "hu", uses24h: true } }),
  s("Library defaults", { type: "custom:canvas-gauge-card", entity: "sensor.processor_use" }),
  s("Needle: arrow and line", g({ needleType: "arrow", needleWidth: 4, colorNeedle: "#e53935", needleCircleSize: 12, borders: false })),
  s("Needle: line", g({ needleType: "line", needleWidth: 3, colorNeedle: "#43a047", borders: false })),
  s("No needle, bar progress", g({ needle: false, barWidth: 14, colorBar: "#37474f", colorBarProgress: "#26c6da", borders: false, valueBox: true })),
  s("Ticks and numbers", g({ majorTicks: ["0", "25", "50", "75", "100"], minorTicks: 5, ticksWidth: 3, ticksWidthMinor: 1, colorNumbers: "#d32f2f", colorMajorTicks: "#1565c0", colorMinorTicks: "#00897b", borders: false })),
  s("No ring along the ticks", g({ strokeTicks: false, borders: false })),
  s("Highlights", g({ highlights: [{ from: 0, to: 30, color: "rgba(0, 200, 83, .8)" }, { from: 30, to: 70, color: "#ffd600" }, { from: 70, to: 100, color: "rgba(213, 0, 0, .8)" }], highlightsWidth: 20, borders: false })),
  s("Borders", g({ borderOuterWidth: 6, borderMiddleWidth: 4, borderInnerWidth: 4, borderShadowWidth: 6, colorBorderOuter: "#90a4ae", colorBorderMiddle: "#cfd8dc", colorBorderInner: "#eceff1" })),
  s("Plate colour and title, units", g({ colorPlate: "#263238", colorNumbers: "#eceff1", colorMajorTicks: "#eceff1", colorMinorTicks: "#90a4ae", title: "CPU", units: "%", colorTitle: "#80cbc4", colorUnits: "#80cbc4", borders: false })),
  s("Value box styling", g({ valueBox: true, valueInt: 2, valueDec: 1, colorValueBoxBackground: "#000000", colorValueText: "#00e676", borders: false })),
  s("Value box off", g({ valueBox: false, borders: false })),
  s("Custom range and angles", g({ minValue: -20, maxValue: 60, startAngle: 60, ticksAngle: 240, majorTicks: ["-20", "0", "20", "40", "60"], borders: false })),
  s("Linear gauge, vertical", g({ type: "linear-gauge", highlights: [{ from: 80, to: 100, color: "rgba(200, 50, 50, .75)" }], colorBarProgress: "#26c6da" }, { name: "Load" })),
  s("Linear gauge, horizontal", g({ type: "linear-gauge", width: 330, height: 110, majorTicks: ["0", "50", "100"], title: "Load", units: "%" }, { card_height: 110 })),
  s("Card options: background, name, font size, shadow", { ...halfNamed, background_color: "#263238", font_size: "1.2em", shadow_bottom: "10", shadow_height: "20%" }),
  s("Narrow card", full, { layout: { width: 180 } }),
  s("Unavailable", half, { entities: { ...entities(), "sensor.processor_use": "unavailable" } }),
  s("Non-numeric state", half, { entities: { ...entities(), "sensor.processor_use": "busy" } }),
  s("Entity not found", half, { entities: {} }),
  { name: "Missing entity option", config: { type: "custom:canvas-gauge-card", gauge: { type: "radial-gauge" } }, entities: {}, locale: en },
  s("Invalid gauge option", { type: "custom:canvas-gauge-card", entity: "sensor.processor_use", gauge: "radial-gauge" }),
]);
