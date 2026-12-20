// Module registry: renderers by Ultra Card `type`, and the reasons the rest can't be shown in the app.
import type { ComponentType } from "react";
import type { ModuleProps } from "./common.tsx";
import { TextModule } from "./text.tsx";
import { SeparatorModule } from "./separator.tsx";
import { ImageModule } from "./image.tsx";
import { MarkdownModule } from "./markdown.tsx";
import { ClockModule } from "./clock.tsx";
import { CameraGridModule, CameraModule } from "./camera.tsx";
import { CardModule } from "./card.tsx";
import { IconModule } from "./icon.tsx";
import { InfoModule } from "./info.tsx";
import { BarModule } from "./bar.tsx";
import { GaugeModule } from "./gauge.tsx";
import { GraphsModule } from "./graphs.tsx";
import { ButtonModule } from "./button.tsx";
import { SpinboxModule } from "./spinbox.tsx";
import { DropdownModule } from "./dropdown.tsx";
import { ToggleModule } from "./toggle.tsx";
import { SliderControlModule } from "./slider_control.tsx";
import { LightModule } from "./light.tsx";
import { ClimateModule } from "./climate.tsx";
import { CoverModule } from "./cover.tsx";
import { FanModule } from "./fan.tsx";
import { LockModule } from "./lock.tsx";
import { MediaPlayerModule } from "./media_player.tsx";
import { HumidifierModule } from "./humidifier.tsx";
import { TimerModule } from "./timer.tsx";
import { WeatherModule } from "./weather.tsx";
import { TodoListModule } from "./todo_list.tsx";
import { StatusSummaryModule } from "./status_summary.tsx";
import { BooleanInputModule, ButtonInputModule, ColorInputModule, CounterInputModule, DatetimeInputModule, NumberInputModule, SelectInputModule, SliderInputModule, TextInputModule } from "./inputs.tsx";
import { FlipCardModule, GridLayoutModule, HorizontalModule, ScrollRowModule, StackModule, StateSwitcherModule, VerticalModule } from "./layouts.tsx";
import { AccordionModule } from "./accordion.tsx";
import { TabsModule } from "./tabs.tsx";
import { PopupModule } from "./popup.tsx";
import { CarouselModule } from "./carousel.tsx";

export interface Spec {
  C: ComponentType<ModuleProps>;
  /** Handles its own gestures (on inner controls), so the frame doesn't wrap it in a Pressable. */
  own?: boolean;
  /** Uses `background_color` for its own control, not the module frame. */
  ownBackground?: boolean;
  /** A container of other modules. */
  layout?: boolean;
  /** Config key of the module's main entity (default `entity`). */
  entityKey?: string;
}

const own = (C: ComponentType<ModuleProps>, extra: Partial<Spec> = {}): Spec => ({ C, own: true, ...extra });
const box = (C: ComponentType<ModuleProps>): Spec => ({ C, own: true, layout: true });

export const REGISTRY: Record<string, Spec> = {
  text: { C: TextModule },
  separator: { C: SeparatorModule },
  image: { C: ImageModule, entityKey: "image_entity" },
  markdown: { C: MarkdownModule },
  clock: { C: ClockModule },
  animated_clock: { C: ClockModule },
  camera: { C: CameraModule },
  camera_grid: { C: CameraGridModule },
  native_card: own(CardModule),
  external_card: { C: CardModule },
  icon: own(IconModule),
  info: { C: InfoModule },
  bar: { C: BarModule },
  gauge: { C: GaugeModule },
  graphs: { C: GraphsModule, ownBackground: true },
  button: own(ButtonModule, { ownBackground: true }),
  spinbox: own(SpinboxModule),
  dropdown: own(DropdownModule),
  toggle: own(ToggleModule),
  slider_control: own(SliderControlModule),
  light: own(LightModule),
  climate: own(ClimateModule),
  cover: own(CoverModule),
  fan: own(FanModule),
  lock: own(LockModule),
  media_player: own(MediaPlayerModule, { ownBackground: true }),
  humidifier: own(HumidifierModule),
  timer: own(TimerModule),
  weather: { C: WeatherModule, entityKey: "weather_entity" },
  animated_weather: { C: WeatherModule, entityKey: "weather_entity" },
  animated_forecast: { C: (p) => WeatherModule({ ...p, m: { ...p.m, show_current: false, show_forecast: true, forecast_count: p.m.forecast_days ?? 5 } }), entityKey: "weather_entity" },
  todo_list: own(TodoListModule),
  status_summary: { C: StatusSummaryModule },
  boolean_input: own(BooleanInputModule),
  button_input: own(ButtonInputModule),
  counter_input: own(CounterInputModule),
  number_input: own(NumberInputModule),
  slider_input: own(SliderInputModule),
  select_input: own(SelectInputModule),
  text_input: own(TextInputModule),
  datetime_input: own(DatetimeInputModule),
  color_input: own(ColorInputModule),
  horizontal: box(HorizontalModule),
  vertical: box(VerticalModule),
  linked_row: box(VerticalModule),
  stack: box(StackModule),
  grid_layout: box(GridLayoutModule),
  scroll_row: box(ScrollRowModule),
  state_switcher: box(StateSwitcherModule),
  flip_card: box(FlipCardModule),
  accordion: box(AccordionModule),
  tabs: box(TabsModule),
  popup: box(PopupModule),
  drawer: box(PopupModule),
  slider: box(CarouselModule),
};

/** Known module types the app can't show, with the reason shown on the card. */
export const UNSUPPORTED: Record<string, string> = {
  navigation: "a navigation bar outside the card",
  background: "changes the whole dashboard view", video_bg: "changes the whole dashboard view", dynamic_weather: "changes the whole dashboard view",
  living_canvas: "changes the whole dashboard view", screensaver: "changes the whole dashboard view",
  map: "no map view in the app", rain_radar: "map tiles from the internet",
  rss_feed: "loads feeds from the internet", sports_score: "loads scores from the internet", daily_briefing: "AI summary via Ultra Card Connect",
  assist_chat: "no Assist conversation access for plugins", anomaly_watch: "needs Ultra Card Connect",
  "dynamic-list": "modules generated by a template aren't in the card config",
  activity_feed: "reads the whole home's activity", alert_center: "scans all of the home's entities", area_summary: "scans all entities of an area",
  auto_entity_list: "scans all of the home's entities", battery_monitor: "scans all battery sensors", battery_fleet: "scans all battery sensors",
  update_monitor: "scans all update entities", vampire_power: "scans all power sensors", right_now: "scans all of the home's entities",
  unifi: "UniFi network data", bambu: "not ported yet", printer_3d: "not ported yet", energy_price: "not ported yet", energy_display: "not ported yet",
  solar_analytics: "not ported yet", calendar: "not ported yet", people: "not ported yet", grid: "not ported yet", qr_code: "not ported yet",
  lunar_phase: "not ported yet", vacuum: "not ported yet", alarm_panel: "not ported yet", washer: "not ported yet", dryer: "not ported yet",
  dishwasher: "not ported yet", fridge: "not ported yet", range: "not ported yet", boiler: "not ported yet", train: "not ported yet",
  vehicle: "not ported yet", vehicle_maintenance: "not ported yet", tv_remote: "not ported yet", lawn_mower: "not ported yet",
  irrigation: "not ported yet", scheduler: "not ported yet", detection_events: "not ported yet", bin_collection: "not ported yet",
  family_board: "not ported yet", plant_care: "not ported yet", laundry_tracker: "not ported yet", time_machine: "not ported yet",
  badge_of_honor: "Ultra Card Pro membership badge", virtual_pet: "not ported yet", cleaning_zones: "not ported yet", dog_duty: "not ported yet",
  floorplan: "not ported yet",
};
