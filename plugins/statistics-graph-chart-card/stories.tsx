// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const T = { entity: "sensor.living_temp", name: "Living room", color: "#ff4757" };
const O = { entity: "sensor.outdoor_temp", name: "Outdoor", color: "#3498db" };
const base = { type: "custom:statistics-graph-chart-card", card_header: "Temperatures", card_icon: "mdi:thermometer", entities: [T, O] };
const tv = (h: unknown) => h;
void tv;
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, history: mock.history.auto, statistics: mock.statistics, locale: en, ...extra });

const energy = [{ entity: "sensor.power", name: "House", color: "#3498db" }, { entity: "sensor.solar", name: "Solar", color: "#f39c12" }, { entity: "sensor.energy_daily", name: "Water heater", color: "#2ecc71" }];

export default defineStories([
  s("Default timeline", base),
  s("Hungarian", base, { locale: { language: "hu", uses24h: true } }),
  s("Dark", base, { theme: { colorScheme: "dark" } }),
  s("Header: icon right, centered, battery", { ...base, card_icon_position: "right", align_header: "center", battery_entity: "sensor.battery_level", card_header_size: "20px" }),
  s("Graph types: line, step, bar", { ...base, entities: [{ ...T, graph_type: "step" }, { ...O, graph_type: "bar", fill_opacity: 0.5 }] }),
  s("Line without fill, points, width", { ...base, entities: [{ ...T, show_fill: false, line_width: 4, smooth: false }, { ...O, show_fill: false }] }),
  s("Stacked", { ...base, stacked: true, entities: energy.slice(0, 2).map((e) => ({ ...e, graph_type: "bar" })) }),
  s("Stack groups", { ...base, stacked: true, entities: [{ ...energy[0], stack_group: "a", graph_type: "bar" }, { ...energy[1], stack_group: "a", graph_type: "bar" }, { ...energy[2], stack_group: "b", graph_type: "bar" }] }),
  s("Y axis bounds: hard, soft, limit", { ...base, lower_bound: 0, upper_bound: "~30" }),
  s("Y axis bounds from an entity", { ...base, lower_bound: "!10", upper_bound: "sensor.setpoint" }),
  s("Independent axis", { ...base, entities: [T, { ...energy[0], y_axis: "independent" }] }),
  s("Axes hidden", { ...base, show_x_axis: false, show_y_axis: false }),
  s("Sparkline", { type: "custom:statistics-graph-chart-card", sparkline: true, height: 50, entities: [T] }),
  s("Hours to show and grouping", { ...base, hours_to_show: 72, group_by: "6h" }),
  s("Group by date from statistics", { ...base, hours_to_show: 24 * 14, group_by: "date", entities: [{ ...energy[2], aggregate_func: "change", graph_type: "bar" }] }),
  s("Aggregate: min and max", { ...base, entities: [{ ...T, aggregate_func: "max", name: "Max" }, { ...T, aggregate_func: "min", name: "Min", color: "#3498db" }], group_by: "3h" }),
  s("Raw points", { ...base, group_by: "raw" }),
  s("graph_start: today", { ...base, graph_start: "day" }),
  s("graph_start: week, span 3d", { ...base, graph_start: "week", graph_span: "3d" }),
  s("Value factor, transform and invert", { ...base, entities: [{ ...energy[0], value_factor: -3, unit: "kW", decimals: 2 }, { ...T, value_transform: "x - first", name: "Change", invert: true, color: "#9b59b6" }] }),
  s("Reference entity (indoor - outdoor)", { ...base, entities: [{ ...T, ref_entity: "sensor.outdoor_temp", ref_op: "subtract", name: "Difference", unit: "K" }] }),
  s("Price entity (cost)", { ...base, entities: [{ entity: "sensor.power", price_entity: "sensor.price", value_factor: -3, name: "Cost per hour", unit: "€" }] }),
  s("Fixed value line", { ...base, entities: [T, { entity: "sensor.setpoint", fixed_value: true, color: "#f39c12", name: "Setpoint" }] }),
  s("Attribute reading", { ...base, entities: [{ entity: "sensor.living_temp", attribute: "temperature", name: "Attribute", unit: "°C" }] }),
  s("Color thresholds on the line", { ...base, entities: [{ ...T, color: "threshold", color_thresholds: { values: [{ value: 15, color: "#3498db" }, { value: 22, color: "#2ecc71" }, { value: 30, color: "#e74c3c" }] } }] }),
  s("Rise/fall colours", { ...base, entities: [{ ...T, rise_fall_colors: { enabled: true, increase: "#2ecc71", decrease: "#e74c3c" } }] }),
  s("Annotations: threshold and band", { ...base, annotations: [{ type: "threshold", value: 22.5, label: "Target", color: "#1D9E75" }, { type: "band", value: 18, value_end: 20, label: "Cool", color: "#3498db" }, { type: "threshold", value: "sensor.setpoint", label: "Setpoint", color: "#f39c12" }] }),
  s("Show average line", { ...base, entities: [{ ...T, show_average: true }] }),
  s("Candlestick", { ...base, entities: [{ ...T, graph_type: "candlestick", rise_fall_colors: { increase: "#2ecc71", decrease: "#e74c3c" } }], hours_to_show: 72 }),
  s("State rows: trend, second state, range", { ...base, entities: [{ ...T, show_second_state_as: "max", show_range_values: true, icon: "mdi:sofa", state_adaptive_color: true }, { ...O, name_position: "above", trend_period_hours: 6, align_state: "right" }] }),
  s("State rows: horizontal, bottom", { ...base, state_layout: "horizontal", entities: [{ ...T, align_state: "bottom-left" }, { ...O, align_state: "bottom-left", primary_state_as: "max" }] }),
  s("State rows hidden, names hidden", { ...base, entities: [{ ...T, show_state: false }, { ...O, hide_name: true, show_color_dot: false }] }),
  s("Legend and legend stats", { ...base, show_legend: true, entities: [{ ...T, show_in_legend: true, legend_stats: ["min", "avg", "max", "last"] }, { ...O, show_in_legend: true, legend_stats: ["sum", "live"] }] }),
  s("Legend: click shows only one", { ...base, show_legend: true, legend_click_mode: 2 }, { play: async (r: any) => { await r.press(r.findAll("Pressable")[1]); } }),
  s("Tooltip: tap a point", base, { play: async (r: any) => { await r.select(r.find("Chart"), { series: 0, index: 10 }); } }),
  s("Tooltip: total and reverse order", { ...base, tooltip_order: "reverse", entities: energy.slice(0, 2) }, { play: async (r: any) => { await r.select(r.find("Chart"), { series: 0, index: 8 }); } }),
  s("Interval picker", { ...base, show_interval_picker: true, default_interval: "12H", interval_picker_position: "center" }),
  s("Interval picker: custom options", { ...base, show_interval_picker: true, interval_options: ["30m", "6H", "24H", "7D"] }, { play: async (r: any) => { await r.press(r.findAll("Pressable")[1]); } }),
  s("Date picker: day", { ...base, show_date_picker: true, date_picker_reset: true }),
  s("Date picker: previous month", { ...base, show_date_picker: true, date_picker_default_mode: "month", date_picker_modes: ["day", "month", "last_7d"] }, { play: async (r: any) => { await r.press(r.find("Pressable", (n: any) => n.props.accessibilityLabel === "previous")); } }),
  s("Date picker: rolling and bottom", { ...base, show_date_picker: true, date_picker_position: "bottom", date_picker_modes: ["last_24h", "last_7d", "last_30d"], date_picker_default_mode: "last_7d" }),
  s("Window over 31 days", { ...base, hours_to_show: 24 * 90 }),
  s("Gauge", { type: "custom:statistics-graph-chart-card", chart_mode: "gauge", gauge_span: 270, gauge_show_minmax: true, entities: [{ ...T, lower_bound: 0, upper_bound: 40, needle_color: "threshold", color_thresholds: { values: [{ value: 0, color: "#47fff3" }, { value: 15, color: "#eaff47" }, { value: 25, color: "#ff4757" }] } }, { ...O, lower_bound: 0, upper_bound: 40 }, { entity: "sensor.humidity", name: "Humidity", color: "#378ADD" }] }),
  s("Gauge: half, value above, two columns", { type: "custom:statistics-graph-chart-card", chart_mode: "gauge", gauge_span: 180, gauge_columns: 2, gauge_value_position: "above", entities: [T, O] }),
  s("Pie: donut", { type: "custom:statistics-graph-chart-card", chart_mode: "pie", pie_spacing: 3, entities: energy.map((e) => ({ ...e, aggregate_func: "avg" })) }),
  s("Pie: classic, percentages", { type: "custom:statistics-graph-chart-card", chart_mode: "pie", pie_style: "classic", pie_label_format: "both", entities: energy }),
  s("Pie: bar", { type: "custom:statistics-graph-chart-card", chart_mode: "pie", pie_style: "bar", pie_spacing: 2, entities: energy }),
  s("Ranking", { type: "custom:statistics-graph-chart-card", chart_mode: "ranking", ranking_min_value: 5, entities: energy }),
  s("Ranking: config order, aligned right", { type: "custom:statistics-graph-chart-card", chart_mode: "ranking", ranking_order: "config", chart_align: "right", entities: energy }),
  s("Radial bar", { type: "custom:statistics-graph-chart-card", chart_mode: "radialbar", entities: [{ ...T, upper_bound: 40 }, { ...O, upper_bound: 40 }, { entity: "sensor.humidity", upper_bound: 100 }] }),
  s("Polar area", { type: "custom:statistics-graph-chart-card", chart_mode: "polararea", entities: energy }),
  s("Radar", { type: "custom:statistics-graph-chart-card", chart_mode: "radar", entities: [...energy, T] }),
  s("Heatmap", { type: "custom:statistics-graph-chart-card", chart_mode: "heatmap", hours_to_show: 168, height: 220, entities: [T] }),
  s("Heatmap with thresholds", { type: "custom:statistics-graph-chart-card", chart_mode: "heatmap", hours_to_show: 168, entities: [{ ...T, color_thresholds: { values: [{ value: 18, color: "#3498db" }, { value: 22, color: "#2ecc71" }, { value: 26, color: "#e74c3c" }] } }] }),
  s("Calendar", { type: "custom:statistics-graph-chart-card", chart_mode: "calendar", hours_to_show: 24 * 30, entities: [{ ...energy[2], aggregate_func: "sum", color: "#1D9E75" }] }),
  s("State timeline", { type: "custom:statistics-graph-chart-card", chart_mode: "state_timeline", entities: [{ entity: "binary_sensor.door", name: "Door", state_map: [{ value: "off", label: "Closed", color: "#e74c3c" }, { value: "on", label: "Open", color: "#5dade2" }] }, { entity: "sensor.tv_activity", name: "TV" }] }, { history: (id: string, q: { start: number; end: number }) => (id === "sensor.tv_activity" ? [{ t: q.start, s: "Netflix" }, { t: q.start + (q.end - q.start) * 0.4, s: "YouTube" }, { t: q.start + (q.end - q.start) * 0.7, s: "off" }] : mock.history.flips(id, q as never, undefined as never)) as never }),
  s("State strip under a timeline", { ...base, entities: [T, { entity: "binary_sensor.door", name: "Door", graph_type: "state_strip" }] }),
  s("Scatter", { type: "custom:statistics-graph-chart-card", chart_mode: "scatter", entities: [T, { entity: "sensor.humidity", color: "#378ADD" }] }),
  s("Waterfall", { type: "custom:statistics-graph-chart-card", chart_mode: "waterfall", entities: [{ ...energy[1], aggregate_func: "avg" }, { ...energy[0], invert: true, aggregate_func: "avg" }] }),
  s("Histogram", { type: "custom:statistics-graph-chart-card", chart_mode: "histogram", histogram_bins: 12, entities: [T, O] }),
  s("Box plot", { type: "custom:statistics-graph-chart-card", chart_mode: "box", hours_to_show: 168, entities: [T] }),
  s("Unknown chart mode", { ...base, chart_mode: "sunburst" }),
  s("Unavailable entity", { ...base, entities: [{ entity: "sensor.broken" }] }),
  s("Entity not found", { ...base, entities: [{ entity: "sensor.missing" }] }),
  s("No data", base, { history: (() => []) as never }),
  s("No entities", { type: "custom:statistics-graph-chart-card" }),
  s("Failed action", { ...base, entities: [{ ...T, tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.living_temp" } } }] }, { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.findAll("Pressable")[0]); } }),
]);
