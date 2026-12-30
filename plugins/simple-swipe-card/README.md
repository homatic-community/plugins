# Simple Swipe Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [simple-swipe-card](https://github.com/nutteloost/simple-swipe-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [simple-swipe-card](https://github.com/nutteloost/simple-swipe-card) (nutteloost): swipe between
several cards. It reads the same Lovelace config, so an existing `custom:simple-swipe-card` works as is for the
options marked "yes". The cards are drawn by the app itself (`ChildCard`), with their own permissions, as pages of a native pager that follows the finger. Like the original, the swipe card draws no frame of its own and the pagination sits on the cards.

```yaml
type: custom:simple-swipe-card
cards:
  - type: weather-forecast
    entity: weather.home
  - type: entities
    entities:
      - sensor.temperature
    pagination_icon: mdi:fire
loop_mode: loopback
enable_auto_swipe: true
auto_swipe_interval: 5000
state_entity: input_select.dashboard_cards
```

## `custom:swipe-card` (bramkragten)

The plugin also answers the older [swipe-card](https://github.com/bramkragten/swipe-card) (bramkragten, no licence
stated in the repository; nothing of it is used here, only its documented config). Its options map like this:

```yaml
type: custom:swipe-card
cards: []
start_card: 1          # only together with reset_after: the card shown first and after the reset
reset_after: 60        # seconds
parameters:            # the options of the Swiper library
  direction: vertical  # horizontal (default) | vertical
  loop: true           # loopback
  autoplay:
    delay: 4000        # or autoplay: true (3000 ms)
  pagination: {}       # any value shows the dots (the original shows none by default)
  slidesPerView: 2     # carousel with 2 cards side by side
  spaceBetween: 10
```

Other Swiper parameters (effects, `speed`, `centeredSlides`, `freeMode`...) and `card_width` are ignored; `start_card`
without `reset_after` is not supported (the first card is shown).

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `cards` | required | yes | At most 50 |
| `view_mode` | `single` | yes | `carousel` shows as many cards side by side as fit the card's width (`useLayout`, at most 6); vertical swiping stays single. Swiping moves one card; the neighbours don't peek in partially |
| `card_min_width` | `200` | yes | 50 to 500 points; the legacy `cards_visible` also works |
| `carousel_alignment` | `start` | partly | `start` yes; `center` behaves like `start` (the native pager snaps to the first visible card). No partial peeking of neighbours (cards are whole) |
| `auto_height` | `false` | yes | The card always takes the height of the shown card |
| `show_pagination` | `true` | yes | Dots, or the card's `pagination_icon`, on the cards (bottom centre; right edge when vertical); none for a single card |
| `auto_hide_pagination` | `0` | partly | Hides the dots after the delay (up to 30 s) and a swipe brings them back; taps on the card itself aren't visible to plugins, so they don't |
| `card_spacing` | `15` | partly | The gap between cards in carousel mode (0 to 64); in single mode the pages slide edge to edge |
| `loop_mode` | `none` | yes | `loopback` and `infinite` both wrap continuously: dragging past the last card shows the first (single mode; a carousel stops at the ends) |
| `swipe_direction` | `horizontal` | yes | `vertical`: swipe up for the next card, dots at the side |
| `swipe_behavior` | `single` | partly | `single` yes; `free` (several cards per swipe) is not supported: the pager snaps one card at a time |
| `swipe_effect` | `slide` | partly | Always `slide`: the cards follow the finger and slide into place (native `Pager`); fade, flip, cube... aren't available |
| `scroll_strategy` | `js` | no | Chooses how the browser scrolls; no counterpart |
| `enable_auto_swipe` | `false` | yes | Pauses for five seconds after a manual swipe, ping-pong with `loop_mode: none` |
| `auto_swipe_interval` | `2000` | yes | Milliseconds, at least 500. A Jinja template is rendered by Home Assistant (`useTemplate`); a JavaScript template (`[[[ ... ]]]`) isn't available (the app can't run JavaScript from the config) and is ignored with a note |
| `enable_reset_after` | `false` | yes | Starts at the target card and returns to it after inactivity |
| `reset_after_timeout` | `30000` | yes | Milliseconds, at least 5000; templates as above |
| `reset_target_card` | `1` | yes | 1-based; templates as above |
| `state_entity` | none | yes | `input_select` (option position) and `input_number` (1-based), two-way. Uses `input_select.select_option` / `input_number.set_value` |
| `enable_backdrop_filter` | `false` | no | CSS `backdrop-filter` for card-mod; the app has no CSS |
| `cards[].pagination_icon` | none | yes | Icon in place of that slide's dot |
| `cards[].visibility` | none | yes | `state` (`state`, `state_not`), `numeric_state` (`above`, `below`), `screen` (`media_query`: width, height, orientation, `and`, `,`, `not`, in points), `user` (`users`: ids; at most 8 user conditions per card, the rest count as met), `and`, `or` |
| Theme variables, card-mod pagination styling (all `--simple-swipe-card-*`) | | no | The app has no CSS variables; the dots use the theme's accent and secondary colours |

## Permissions

- The entities named in `state_entity` and in the cards' `visibility` conditions (read).
- `input_select.select_option` and `input_number.set_value`, for `state_entity`.
- Templates written in the config (the timing options).
- Which of the users listed in `user` visibility conditions is the signed-in one (the card never learns the name).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
