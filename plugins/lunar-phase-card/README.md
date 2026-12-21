# Lunar Phase Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lunar-phase-card](https://github.com/ngocjohn/lunar-phase-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [lunar-phase-card](https://github.com/ngocjohn/lunar-phase-card) (ngocjohn): the moon's current
phase with its age, illumination, position, rise and set, the next phases, a horizon graph and a month calendar. It
reads the same Lovelace config (`type: custom:lunar-phase-card`, and `custom:lunar-phase-badge`), so an existing card
works as is for the options marked "yes".

```yaml
type: custom:lunar-phase-card
location_source: custom
latitude: 48.1
longitude: 11.6
southern_hemisphere: false
number_decimals: 1
default_section: base
```

Everything is computed on the device: the moon's position and phase come from a truncated lunar series (phase times
agree with published tables within a few minutes, altitudes within about 0.3 degrees), so no image, no network and no
Home Assistant sensor is needed. The moon is drawn from two `Path` primitives (a dark disc and the lit part, whose
terminator is an ellipse arc). The card is drawn on a night sky with a starfield, like the original.

## Sections

| Section | Contents |
| --- | --- |
| `base` | The phase name, the moon and the data items, paged (`max_data_per_page`) |
| `calendar` | The next four principal phases (new, first quarter, full, last quarter) with dates |
| `horizon` | The moon's altitude over the day (curve, now, highest point), see `graph_chart_config` |
| `full_calendar` | A month grid with the moon of every day; tap a day to see its phase and data in the base view (a "Today" link returns) |

The buttons at the bottom switch between them.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:lunar-phase-card` (and `custom:lunar-phase-badge`, see below) |
| `location_source` | `default` | yes | `default`: the `zone.home` entity (Home Assistant's home location; the plugin may read exactly that one entity); `entity`: `latitude` / `longitude` attributes of `entity`; `custom`: the `latitude` / `longitude` options. Without a location the phase, age, illumination, distance and next phases still work; azimuth, altitude, position, rise, set and the horizon graph show a dash or a hint |
| `entity`, `latitude`, `longitude` | | yes | |
| `southern_hemisphere` | `false` | yes | Mirrors the lit side |
| `language` | the app's language | partly | Texts exist in English and Hungarian. Other codes of the original (21 languages) fall back to English texts, but still pick the date and number formats of that locale |
| `default_section` | `base` | yes | `base`, `calendar`, `horizon`, `full_calendar` |
| `compact_view`, `compact_mode` | `false`, `default` | yes | Compact: small moon with two data items; `minimal`: only the moon and the name, no buttons |
| `moon_position` | `right` | yes | `left` or `right` |
| `hide_background` | `false` | yes | No sky; text uses the app's own colours |
| `custom_background` | | partly | Only `/local/...` files (the host cannot load `http(s)` URLs). It covers the top of the card behind the content |
| `hide_starfield` | `false` | yes | |
| `hide_buttons`, `compact_menu_button` | `false` | yes | Compact: icons only |
| `hide_compact_label` | `false` | yes | |
| `calendar_modal` | `false` | yes | The phases section opens in a sheet instead of in the card |
| `custom_theme` | | no | A Home Assistant theme for one card: the app has no HA themes |
| `theme_mode` | `auto` | yes | `auto` follows the app's light/dark mode; `light` / `dark` force the sky's look |
| `hide_items` | `[]` | yes | Item keys of the original (`moonAge`, `moonFraction`, `azimuthDegress`, `altitudeDegrees`, `distance`, `position`, `moonRise`, `moonSet`, `moonHighest`, `nextFullMoon`, `nextNewMoon`, `nextPhase`); snake_case spellings also work. `phaseName` is the title and cannot be hidden. What the original means by `position` is not documented: here it reads "Above the horizon, rising/setting" or "Below the horizon" |
| `max_data_per_page` | `4` | yes | The original's default is not documented; 4 fits the card |
| `number_decimals` | `2` | yes | 0 to 5 |
| `mile_unit` | `false` | yes | |
| `12hr_format` | the app's clock setting | yes | |
| `font_config.header_font_size`, `.label_font_size` | `x-large`, `auto` | yes | `auto`, `small`, `medium`, `large`, `x-large`, `xx-large` as fixed point sizes |
| `font_config.header_font_style`, `.label_font_style` | `capitalize`, `none` | yes | `none`, `capitalize`, `uppercase`, `lowercase` |
| `font_config.header_font_color`, `.label_font_color` | | yes | Hex, `rgb()`, a theme token or a common CSS colour name; `var(--...)` is ignored |
| `font_config.hide_label` | `false` | yes | |
| `graph_chart_config.graph_type` | `default` | yes | `default`: the local day; `dynamic`: 12 hours before to 12 hours after now |
| `graph_chart_config.y_ticks`, `.y_ticks_position`, `.y_ticks_step_size` | `false`, `left`, `30` | yes | |
| `graph_chart_config.x_ticks`, `.show_time` | `false`, `true` | yes | `show_time` draws hour labels every 6 hours |
| `graph_chart_config.time_step_size` | `30` | partly | The original does not say what the unit is: here it is the minutes between the graph's samples and x ticks (5 to 120) |
| `graph_chart_config.show_current`, `.show_highest` | `true` | yes | |
| `graph_chart_config.show_legend`, `.legend_position`, `.legend_align` | | yes | `top` / `bottom`, `left` / `center` / `right` |
| Badge: `location_source`, `entity`, `latitude`, `longitude`, `southern_hemisphere`, `language`, `number_decimals`, `mile_unit`, `12hr_format` | | yes | As for the card |
| Badge: `icon_type` | `image` | yes | `image` (the drawn moon), `emoji`, `icon` (an `mdi:moon-*` icon) |
| Badge: `custom_name`, `name`, `show_name`, `show_icon`, `show_state`, `state_content` | | yes | `state_content` is one key or a list, joined with a dot; default the phase name |
| Badge: `tap_action`, `hold_action`, `double_tap_action` | | partly | `more-info` (of `entity`), `toggle`, `navigate`, `perform-action` and `none` work; `url` and `assist` do not (a plugin cannot open links or the assistant) |
| Badge as a Lovelace badge | | no | The app has no custom badge slot for plugins: `custom:lunar-phase-badge` is registered as a card type and draws the badge as a chip when used as a card |

## Permissions

- `zone.home` (read), only for `location_source: default`, to get the home coordinates.
- The `entity` of the config (and entities in tap actions).
- `homeassistant.toggle` for the badge's `toggle` action; other services of `perform-action` come from the config.
