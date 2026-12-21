# Floorplan

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [ha-floorplan](https://github.com/ExperienceLovelace/ha-floorplan) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A port of [ha-floorplan](https://github.com/ExperienceLovelace/ha-floorplan) (ExperienceLovelace) for the Homatic app:
a floor plan picture with a live marker for each rule's entity, which runs the rule's `tap_action`, `hold_action` and
`double_tap_action` (with the `defaults`) like the original.

**What can't be ported, and why.** The original loads an SVG file, finds its elements by id, restyles them with your CSS
and runs JavaScript (`${…}` templates, `floorplan.style_set`, `execute`, custom `functions`). A plugin can't fetch or
parse files, has no SVG/CSS engine and never evaluates code from a config, so the drawing itself can't come from the SVG.
Instead the card shows a **raster picture** of the plan (export your SVG as PNG once, e.g. from Inkscape) and puts a
marker for each rule at a **position you give**, in a Homatic-only block inside `config` that the original ignores:

```yaml
type: custom:floorplan-card
title: Home
config:
  image: /local/floorplan/home.svg          # the original keeps using this
  stylesheet: /local/floorplan/home.css
  defaults:
    tap_action: more-info
  rules:
    - entity: light.garage
      element: light.garage
      tap_action: toggle
    - entities: [sensor.living_temperature, binary_sensor.front_door]
      tap_action: false
  homatic:                                  # read only by the Homatic app
    image: /local/floorplan/home.png        # a PNG/JPEG/WebP export of the plan
    aspect_ratio: 1.6                       # width / height of that picture (or image_size: [1600, 1000])
    size: 32                                # marker size in points (20–64)
    positions:                              # SVG element id (or entity id) → [x, y] in percent of the picture
      light.garage: [18, 30]
      sensor.living_temperature: [60, 40]
      binary_sensor.front_door: [30, 92]
    icons:                                  # optional icon per element or entity
      light.garage: mdi:garage
```

Markers show the entity's icon, filled when it is on; sensors and other value entities also show their value, and a
literal `floorplan.text_set` in `state_action` becomes the marker's label. A rule's elements without a position aren't
drawn (the card says how many).

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:floorplan-card` |
| `title` | | yes | |
| `full_height` | `false` | no | Panel/height layout of the dashboard; the app sizes the card by its picture |
| `config` as a file path | | no | Plugins can't load files: paste the config into the card |
| `config.image` (path, `location`, `sizes` with `min_width`, `use_screen_width`) | | partly | Raster files under `/local/` are shown, `sizes` picked by the app window's width. SVG files can't be shown (no SVG parser): set `homatic.image` |
| `config.image_mobile` | | partly | Used when the window is narrower than 768 pt, same limits as `image` |
| `cache` | | yes | The app caches images itself |
| `config.image_resource_prefix` | | no | Only for images inside an SVG |
| `config.stylesheet` | | no | No CSS engine; markers use the app's look |
| `config.log_level`, `console_log_level` | | no | No log panel or console |
| `config.defaults` | | yes | Copied into every rule; `false` in a rule turns a default off |
| `rules[].entity`, `entities`, `groups`, `element`, `elements` | | partly | Each (entity, element) pair is a marker; entities without an element use their own id, like the original. `entity: '*'` is skipped. A group shows as one marker (its members aren't readable) |
| `rules[].tap_action`, `hold_action`, `double_tap_action` | | yes | Strings (`toggle`, `more-info`, `light.turn_on`…), objects (`call-service`/`perform-action` with `service_data`/`data`/`target`, `more-info` with `entity_id`, `toggle`, `navigate`), lists of actions. The rule's entity is the default target; `homeassistant.toggle` toggles |
| Actions with `floorplan.*` services, `${…}` JavaScript, `url`, `haptic` | | no | `class_set`, `style_set`, `image_set`, `card_set`, `dataset_set`, `execute` change the SVG/CSS or run JavaScript; a message names the step. `url` actions are never allowed; haptics are the app's |
| `rules[].state_action` | | partly | Only a literal `floorplan.text_set` (the marker label). Other state actions change SVG/CSS or call services on every state change without a tap: not ported |
| `rules[].hover_action`, `hover_info_filter` | | no | No hover on a touch screen |
| `config.startup_action` | | no | Runs actions without a tap when the card loads |
| `config.functions`, `variables`, `pages`, `pan_zoom` | | no | JavaScript, multi-page SVGs and zoom can't be ported |
| `config.homatic` (`image`, `aspect_ratio`/`image_size`, `positions`, `size`, `icons`) | | yes | Homatic-only addition, see above |

9 of 18 original rows supported (5 fully, 4 partly), plus the Homatic addition.

## Permissions

- **Entities** named in the rules (`entity`, `entities`, `groups`, `elements[].entity`) and in action targets
  (`entity_id` in `service_data`/`data`/`target`, `more-info`'s `entity_id`). No sensitive domains.
- **Services**: `homeassistant.toggle`, used only for the `toggle` action (the app never calls `homeassistant.*` as a
  service), and the services the rules and `defaults` name themselves (`servicesFromConfig`); dangerous domains are never
  granted.

## Original license

The original project is Apache-2.0 licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
