import { mock } from "@homatic/testing";

export const entities = () => mock.entities(mock.sensor("sensor.processor_use", 42.5, { unit: "%" }), mock.sensor("sensor.load_1m", 87, { unit: "%" }));
const flat = { borderShadowWidth: 0, borderOuterWidth: 0, borderMiddleWidth: 0, borderInnerWidth: 0, minValue: 0, maxValue: 100, valueBox: false, minorTicks: 2, strokeTicks: true, borders: false };
const major = ["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"];
const red = [{ from: 80, to: 100, color: "rgba(200, 50, 50, .75)" }];
/** The README's examples. */
export const half = { type: "custom:canvas-gauge-card", entity: "sensor.processor_use", card_height: 125, gauge: { ...flat, type: "radial-gauge", title: "Processor (%)", width: 220, height: 220, startAngle: 30, ticksAngle: 180, majorTicks: major, highlights: red } };
export const halfNamed = { type: "custom:canvas-gauge-card", entity: "sensor.processor_use", name: "Processor (%)", card_height: 145, shadow_height: "15%", font_size: "1em", gauge: { ...flat, type: "radial-gauge", width: 220, height: 220, startAngle: 90, ticksAngle: 180, majorTicks: major, highlights: red } };
export const full = { type: "custom:canvas-gauge-card", entity: "sensor.processor_use", name: "Processor (%)", card_height: 210, shadow_height: "12%", font_size: "1em", gauge: { ...flat, type: "radial-gauge", width: 220, height: 220, startAngle: 40, ticksAngle: 280, units: "%", majorTicks: major, highlights: red } };
export const small = { type: "custom:canvas-gauge-card", entity: "sensor.load_1m", card_height: 62, background_color: "#FFF", gauge: { ...flat, type: "radial-gauge", width: 110, height: 110, startAngle: 90, ticksAngle: 180, majorTicks: major, highlights: red, colorPlate: "#ddd", needleType: "arrow", needleWidth: 2, needleCircleSize: 7, needleCircleOuter: true, needleCircleInner: false, animationDuration: 1500, animationRule: "linear" } };
