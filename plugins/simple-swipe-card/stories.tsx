// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories, type Rendered } from "@homatic/testing";

const cards = [
  { type: "weather-forecast", entity: "weather.home" },
  { type: "entities", entities: ["sensor.temperature", "sensor.humidity"], pagination_icon: "mdi:fire" },
  { type: "media-control", entity: "media_player.living_room" },
];
const config = { type: "custom:simple-swipe-card", cards };
const childCards = { "cards[0]": "Weather forecast", "cards[1]": "Temperature 21 °C, Humidity 40 %", "cards[2]": "Living room media player" };
const locale = { language: "en", uses24h: true };
/** Drags the pager onto page `k`, like a finger swipe settling there. */
const page = (k: number) => async (r: Rendered) => { await r.page(r.find("Pager"), k); };
const select = (state: string) => ({ "input_select.dashboard_cards": { state, attributes: { friendly_name: "Cards", options: ["Weather", "Climate", "Media"] } } });

export default defineStories([
  { name: "First card", config, childCards, locale },
  { name: "custom:swipe-card (parameters)", config: { type: "custom:swipe-card", cards, parameters: { pagination: { clickable: true }, loop: true, autoplay: { delay: 4000 } } }, childCards, locale },
  { name: "Swiped to the second card", config, childCards, locale, play: page(1) },
  { name: "show_pagination: false", config: { ...config, show_pagination: false }, childCards, locale },
  { name: "auto_hide_pagination", config: { ...config, auto_hide_pagination: 3000 }, childCards, locale },
  { name: "pagination_icon", config: { ...config, cards: cards.map((c, i) => ({ ...c, pagination_icon: ["mdi:weather-sunny", "mdi:fire", "mdi:television"][i] })) }, childCards, locale },
  { name: "loop_mode: loopback", config: { ...config, loop_mode: "loopback" }, childCards, locale, play: page(2) },
  { name: "loop_mode: infinite", config: { ...config, loop_mode: "infinite" }, childCards, locale, play: page(2) },
  { name: "swipe_direction: vertical", config: { ...config, swipe_direction: "vertical" }, childCards, locale },
  { name: "enable_auto_swipe", config: { ...config, enable_auto_swipe: true, auto_swipe_interval: 3000 }, childCards, locale },
  { name: "enable_reset_after", config: { ...config, enable_reset_after: true, reset_after_timeout: 45000, reset_target_card: 2 }, childCards, locale },
  { name: "state_entity: input_select", config: { ...config, state_entity: "input_select.dashboard_cards" }, entities: select("Climate"), childCards, locale },
  { name: "state_entity: input_number", config: { ...config, state_entity: "input_number.card" }, entities: { "input_number.card": { state: "3", attributes: { friendly_name: "Card" } } }, childCards, locale },
  { name: "state_entity unavailable", config: { ...config, state_entity: "input_select.dashboard_cards" }, entities: select("unavailable"), childCards, locale },
  { name: "state_entity: service error", config: { ...config, state_entity: "input_select.dashboard_cards" }, entities: select("Weather"), childCards, locale, serviceError: "EFAILED", play: page(1) },
  {
    name: "Visibility conditions",
    config: { ...config, cards: [cards[0], { ...cards[1], visibility: [{ condition: "state", entity: "input_boolean.show_climate", state: "off" }] }, cards[2]] },
    entities: { "input_boolean.show_climate": "off" }, childCards, locale,
  },
  { name: "All cards hidden", config: { ...config, cards: [{ ...cards[0], visibility: [{ condition: "state", entity: "input_boolean.show", state: "on" }] }] }, entities: { "input_boolean.show": "unavailable" }, childCards, locale },
  { name: "view_mode: carousel", config: { ...config, view_mode: "carousel", card_min_width: 150, card_spacing: 12 }, childCards, locale },
  { name: "view_mode: carousel, swiped", config: { ...config, view_mode: "carousel", card_min_width: 150, card_spacing: 12 }, childCards, locale, play: page(1) },
  { name: "swipe_direction: vertical, swiped", config: { ...config, swipe_direction: "vertical" }, childCards, locale, play: page(1) },
  { name: "carousel_alignment: center", config: { ...config, view_mode: "carousel", card_min_width: 100, carousel_alignment: "center" }, childCards, locale, layout: { width: 320 } },
  { name: "swipe_effect, scroll_strategy (no effect)", config: { ...config, swipe_effect: "fade", scroll_strategy: "css", swipe_behavior: "free" }, childCards, locale },
  { name: "Visibility: screen", config: { ...config, cards: [cards[0], { ...cards[1], visibility: [{ condition: "screen", media_query: "(min-width: 600px)" }] }, cards[2]] }, childCards, locale },
  { name: "Visibility: user", config: { ...config, cards: [cards[0], { ...cards[1], visibility: [{ condition: "user", users: ["u1"] }] }, cards[2]] }, childCards, locale, user: { id: "u1", name: "Anna" } },
  { name: "Visibility: user (not listed)", config: { ...config, cards: [cards[0], { ...cards[1], visibility: [{ condition: "user", users: ["u1"] }] }, cards[2]] }, childCards, locale, user: { id: "u2", name: "Bob" } },
  { name: "Jinja templates in timing options", config: { ...config, enable_reset_after: true, reset_target_card: "{{ states('input_number.card') | int }}", reset_after_timeout: "{{ 45000 }}" }, entities: { "input_number.card": "2" }, childCards, locale },
  { name: "JavaScript template (unsupported)", config: { ...config, enable_reset_after: true, reset_target_card: "[[[ return 2 ]]]" }, childCards, locale },
  { name: "Card without type", config: { ...config, cards: [cards[0], { entities: [] }] }, childCards, locale },
  { name: "No cards", config: { type: "custom:simple-swipe-card" }, locale },
]);
