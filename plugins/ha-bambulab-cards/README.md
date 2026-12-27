# Bambu Lab Cards

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> cards' documentation and configuration format. It contains no code or images from [ha-bambulab-cards](https://github.com/greghesp/ha-bambulab-cards) (ISC). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of the Bambu Lab dashboard cards that ship with the [ha-bambulab](https://github.com/greghesp/ha-bambulab)
integration. It reads the same Lovelace config, so dashboards made for the web keep working in the app.

| Card | Type |
| --- | --- |
| Print status | `custom:ha-bambulab-print_status-card` |
| AMS | `custom:ha-bambulab-ams-card` |
| Print control | `custom:ha-bambulab-print_control-card` (and the legacy `custom:ha-bambulab-skipobject-card`) |

Like the originals, the cards are configured with a **device id** and find the device's entities by the
integration's registry keys (`print_progress`, `tray`, …), so renamed entities still work.

## Print status

```yaml
type: custom:ha-bambulab-print_status-card
printer: <printer device id>
style: graphic            # graphic, simple or minimal
custom_temperature: sensor.my_chamber_temperature
custom_humidity: sensor.my_chamber_humidity
custom_light: light.my_printer_light     # a light or switch
custom_light_2: switch.my_room_light
custom_power: switch.my_printer_plug     # asks before switching off
custom_power_usage: sensor.my_printer_plug_power
show_end_time: false
show_percentage: true
cover_progress: false     # darken the unprinted part of the cover image
hide_controls: false      # simple style
show_printer_name: true   # minimal style
show_cover: true
cover_position: left      # left or right
```

- **graphic / simple:** the cover image, printer name, status and stage, a progress bar with the layer and the time
  left, and tappable chips for the nozzle, bed and chamber temperatures (current / target), humidity, door, power
  draw and fans. The light (and light 2 / power) buttons sit top right. **simple** adds the print controls below.
- **minimal:** one row with the cover, name, status, time left and a thin progress bar.

## AMS

```yaml
type: custom:ha-bambulab-ams-card
ams: <AMS device id>
subtitle: AMS 1
show_info_bar: true
show_humidity_percentage: true   # false: the 1–5 humidity index
show_type: true
filament_label: name             # name or type
custom_humidity: sensor.my_ams_humidity
custom_temperature: sensor.my_ams_temperature
custom_remaining_1: sensor.tray_1_remaining   # _1 … _9
```

Each spool is drawn in its filament colour with a ring for the remaining filament (when the printer knows it), the
filament type and name; the spool in use is outlined and marked with a nozzle. The AMS 3H (9 spools) and AMS 3P
(7 spools) wrap into two rows. The info bar shows humidity, temperature and the drying time left. Tap a spool or a
reading for its details.

## Print control

```yaml
type: custom:ha-bambulab-print_control-card
printer: <printer device id>
```

The printing speed (silent, standard, sport, ludicrous), and Pause, Resume and Stop; pause and stop ask first.
While a print with 2–64 objects runs, **Skip objects** opens a list of the plate's objects to pick from
(`bambu_lab.skip_objects`).

## Differences from the original

- The graphic style shows the cover image instead of a picture of your printer model (the printer images are
  Bambu Lab's and aren't redistributed). Camera feeds (`custom_camera`, `show_camera_feed`) aren't shown, so the
  card never needs camera access.
- Skip objects is a list with switches instead of tapping objects in the plate image.
- The AMS card's spool animations (`spool_anim_reflection`, `spool_anim_wiggle`), nozzle assignment and the
  external AMS heater chip aren't drawn; the AMS 3H dry box isn't outlined separately.
- The other Bambu Lab cards (AMS graphic/gauge, spool, error, skip objects button) aren't part of this plugin yet.

## Permissions

- `entities.devices`: the sensors, binary sensors, images (cover and plate preview, and on a P1P its camera image),
  buttons, selects, lights, fans and numbers of the printer / AMS device named at `printer` / `ams`.
- `entities` from the config: the `custom_*` entities.
- `services`: `button.press` (pause, resume, stop), `select.select_option` (speed), `light.turn_on/off` and
  `switch.turn_on/off` (lights, power), `bambu_lab.skip_objects` (with the card's own printer as `device_id`).
