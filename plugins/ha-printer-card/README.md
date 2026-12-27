# HA Printer Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [HA Printer Card](https://github.com/ADNPolymerase/ha-printer-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [HA Printer Card](https://github.com/ADNPolymerase/ha-printer-card) (ADNPolymerase) for paper
printers: the state in one word, ink or toner levels, wear parts, the paper tray, page counters and the printer's
message. It reads the same Lovelace config (`type: custom:ha-printer-card`).

```yaml
type: custom:ha-printer-card
entity: sensor.hp_color_laserjet_mfp_m277dw   # required: the printer's state sensor
cartridges:                                   # leave out to discover sensors starting with the entity's id
  - sensor.hp_color_laserjet_mfp_m277dw_black_cartridge_hp_cf400x
  - { entity: sensor.t3782, name: Cyan, color: "#00aeef" }
  - { entity: sensor.printer_waste_toner_box, kind: waste_fill }
counters: [sensor.printer_page_counter]       # leave out to discover them the same way
hide_counters: [fax]
extra_entities: [{ entity: sensor.printer_uptime, name: Uptime }]
plug_entity: switch.printer_socket
power_entity: sensor.printer_socket_power
printing_watts: 60
paper_entity: binary_sensor.printer_tray_1
print_entity: script.print_test_page
refresh_entity: button.printer_refresh
low_threshold: 20                             # or an input_number
full_threshold: 90
image: /local/printer.png                     # your photo instead of the drawing
image_size: 190                               # px or "80%"
printer_type: mfp                             # inkjet | laser | office
cartridge_order: color                        # or level
cartridge_rows: auto                          # 1 | 2 | 3
cartridge_style: cartridges                   # bars | inside
alerts: auto                                  # always | never
more_info: true
state_map: { "Toner Low": warning }           # printing | idle | sleep | warning | stopped | offline | unknown
name: Office printer
name_position: below                          # or top
compact: false                                # true | side
show_supplies: true                           # show_parts, show_counters, show_message, show_power
language: hu                                  # en / hu; others fall back to English
```

Not in this port: `web_url` and `shop_url` (plugins can't open web pages), photos from URLs (only `/local/` files),
`cartridge_position` / `overlay_*`, `counters_align`, and the last known level of an offline printer from the
recorder.

## Permissions

- **Entities from the card config** at the keys above.
- **Sensors starting with the printer's entity id** (`sensor.<printer>_…`), to find its cartridges and counters as
  the original does when they aren't listed. Brother names its state sensor `…_status`: list the cartridges there.
- **Services**: toggle the socket, press the test-print and refresh buttons (or run the scripts) you name.
