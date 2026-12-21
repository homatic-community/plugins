# Flex Horseshoe Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [flex-horseshoe-card](https://github.com/AmoebeLabs/flex-horseshoe-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Flexible Horseshoe Card](https://github.com/AmoebeLabs/flex-horseshoe-card) (AmoebeLabs): a card
whose items (horseshoe gauges, values, names, icons, texts and shapes) you place yourself on a 100 by 100 unit surface.
It reads the same Lovelace config (`entities:` and `layout:`), so a card that only uses the supported tools works as is.
It covers the horseshoe, entity, text and shape tools, sparklines (history charts), controls, groups, `same_as`, constants and card templates; what is left out is listed in the table.

```yaml
type: custom:flex-horseshoe-card
entities:
  - entity: sensor.living_room_temperature
    name: Living room
layout:
  icons:
    - entity_index: 0
      xpos: 50
      ypos: 45
      icon_size: 2
  states:
    - entity_index: 0
      xpos: 50
      ypos: 55
      styles:
        font-size: 3em
  horseshoes:
    - show:
        style: colorstopgradient
      horseshoe_scale: { min: 0, max: 40 }
      color_stops: { 0: "#2196f3", 20: "#4caf50", 30: "#ff9800", 40: "#f44336" }
```

The card is 100 units high and `100 * aspectratio` wide; `xpos` and `ypos` are percentages of the width and the height, sizes (`radius`, `width`, `height`, `length`) are in units of the card height. Shapes are `Path` primitives; texts, icons and controls are placed with offsets. `1em` is 4.5 % of the card width. The card is as wide as the dashboard column allows (120 to 420 pt), so everything scales.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entities[]`: `entity`, `attribute`, `name`, `unit`, `decimals` (and `format.decimals_max`), `slot`, `tap_action`, `hold_action`, `double_tap_action` | yes | `entity_index` takes a number or `slot[n]` |
| `entities[]`: `icon`, `area`, `format.separator`, `format.locale`, `precision`, localisation of states, local inputs (`input:`) | partly / no | Icons come from the entity; `format.decimals*` works, separators and locales do not; local inputs are not supported |
| `layout.aspectratio` | yes | `1.5/1` or a number |
| `layout.horseshoes[]`: `entity_index`, `xpos`, `ypos`, `yposc`, `radius`, `arc_degrees`, `start_angle`, `bar_mode`, `zero_ratio`, `horseshoe_scale` (`min`, `max`, `width`, `color`, `opacity`), `horseshoe_state` (`width`, `color`), `tickmarks_radius`, `horseshoe_tickmarks` (`ticks_major` / `ticks_minor`: `ticksize`, `width`, `thickness`, `offset`; `color`), `horseshoe_labels` (`offset`, `color`, `styles.font-size`), `show` (`scale`, `horseshoe`, `style`, `tickmarks`, `labels_at`), `color_stops` | yes | `show.style`: `fixedcolor`, `colorstop`, `colorstopinterpolated`, `colorstopgradient` (drawn in 40 steps). `bar_mode`: `normal`, `bidirectional`, `bidirectional_symmetrical`, `bidirectional_linear` (drawn like `bidirectional`), `absolute`. `start_angle` is taken as degrees from 12 o'clock, clockwise (the original's reference is not documented) |
| `horseshoe_scale.type: spline`, `horseshoe_marker`, `horseshoe_background`, `path` (other path shapes), mapped states | no | Not implemented |
| `layout.states[]`, `layout.names[]` | yes | `xpos`, `ypos`, `styles` (`font-size`, `font-weight`, `fill`, `opacity`), `color_stops`, `show.uom` (`end`, `bottom` shows the unit after; `none`), `format.decimals`, `ellipsis` (characters) |
| `layout.areas[]` | partly | Shows the `area` text from the entity definition: the area of an entity is not available to a plugin |
| `layout.icons[]` | yes | `icon`, `icon_size` (em), `styles.color`, `color_stops` |
| `layout.texts[]` | yes | A string or a list of parts (`value`, `type: state` / `name`) |
| `layout.rectangles[]`, `circles[]`, `lines[]`, `arcs[]`, `polygons[]` | yes | `styles` `fill`, `stroke`, `stroke-width`, `opacity`; rectangle `radius`; circle `radius_percent` / `radius`; line `orientation` `horizontal`, `vertical`, `fromto` (`x1`..`y2` or `start` / `end`); arc `radius`, `start_angle`, `end_angle`; polygon `points`. `fit` to another item, `stroke-dasharray`, gradients and CSS filters are not supported |
| `zpos`, `dzpos` | yes | Layers use the original's default order per tool |
| `layout.sparklines[]` | partly | History charts with `Chart` (needs the history permission): `chart_type` `line`, `area`, `bar`, `dots`, `barcode` (colour bands from `color_stops`); `graded` and `equalizer` are drawn as bars, `state_bands` as a colour strip; `radial` and `radial_barcode` are not drawn. `period` (`real_time`, `rolling_window`, `calendar` with `offset`, `duration.hour`, `bins.per_hour` / `density`), `aggregate_func` (`avg`, `median`, `max`, `min`, `first`, `last`, `sum`, `delta`, `diff`), `series[]` (`entity_index`, `color`, `name`), `show.legend` with `legend.position` top / bottom, `show.axis` / `show.grid` (x, y), `line.line_width`, `state_values.smoothing`, `item_style` `colorstop` (the line takes the colour of its latest value). Per-series periods, a second Y axis, `minmax` ranges, tooltips and the x / y labels' own styling are not supported |
| `layout.controls[]` | yes / partly | `toggle`, `button` (`content` text / icon / horizontal / vertical, `tap_action`, `hold_action`, `double_tap_action`, `show.item_style` filled or outlined), `slider` (single linear, vertical, with or without thumb via `linear.thumb.show: false`, circular via a drag on `Pressable`, `scale` min / max / step from numbers or entity attributes, `value.show` / `value.position`; the range variant is drawn as two sliders), `select` (a `Picker` over the entity's `options`; `option_map` labels), `number` (stepper). Services: `input_number` / `number` `set_value`, `input_select` / `select` `select_option`, `toggle`; `visibility: hidden / unavailable`. `interaction.update_interval`, `animation`, `label`, custom `set_value_action` and the many style blocks (`linear`, `track`, `background`, ...) are not supported |
| Local inputs `fhs_input_number`, `fhs_input_boolean`, `fhs_input_select` (`initial`, `min`, `max`, `step`, `unit`, `options`) | partly | Kept in the card while it is shown (`scope: card`); `scope: browser` / `global` do not persist |
| Groups (`layout.groups[]`: `id`, `parent`, `xpos`, `ypos`, `scale`; items with `group`) | yes | Nested groups and `x` / `y` scales; `color_filter` and `visibility` on a group are not supported |
| `same_as`, `same_as_d<field>`, `same_as_replace` | yes | Per layout section, by `id` or position |
| `constants`, `ref()`, `calc()` | yes | `+ - * / **`, parentheses, `sin cos tan abs round floor ceil min max sqrt`, `PI`, dotted constant names |
| Card templates (`template:`, `fhs_user_templates.templates`, `[[variable]]`, `defaults`, `variables`) | yes | Templates defined in the card's own config; the built-in system templates and `color_stops` / `state_map` templates are not included |
| `horseshoe_scale.type: spline`, `horseshoe_marker`, `horseshoe_background`, `path` (other path shapes), mapped states | no | Not implemented |
| JavaScript templating (`[[[ ]]]`), `visibility` templates, palettes, animations, CSS styling, `cards:` (child cards), `fhs-input-*` browser scope | no | The SDK cannot evaluate code from a config, has no CSS or animation properties, and a plugin cannot place other cards at a position |
| `tap_action`, `hold_action`, `double_tap_action` | partly | On the card, an entity or a tool: `more-info`, `toggle`, `navigate`, `perform-action`, `none`. `url` and `assist` are not available |

## Permissions

The entities in `entities` (also in a template's `variables`), history (sparklines), `homeassistant.toggle` and the `set_value` / `select_option` services of the input controls; services of `perform-action` and tap actions come from the config.
