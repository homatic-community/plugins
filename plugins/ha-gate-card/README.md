# HA Gate Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [HA Gate Card](https://github.com/ADNPolymerase/ha-gate-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [HA Gate Card](https://github.com/ADNPolymerase/ha-gate-card) (ADNPolymerase): a gate, a garage
door or a front door drawn from its real state, with its commands. It reads the same Lovelace config
(`type: custom:ha-gate-card`).

```yaml
type: custom:ha-gate-card
entity: cover.portail                # cover, lock, or a dry contact (switch, button, input_boolean, script)
state_entity: input_select.portail_etat   # reliable state, any domain; a contact alone = display only
contact_entity: binary_sensor.door_contact
battery_entity: sensor.gate_battery
state_map: { Ouvert: open, Fermé: closed }  # closed | open | opening | closing | moving | pedestrian | unlocked | vent | partial | jammed | unknown
gate_type: swing                     # sliding (default) | swing | door | garage
gate_style: bell                     # sliding: slats | bars | semi | solid; swing: bell | bars | slats | semi | solid; door: solid | semi | glazed | mouldings
gate_shape: bell                     # straight | bevel | bell | inverted | arched | peak
gate_fill: bars                      # slats_h | slats_v | bars | semi | grid | chevron | panel | solid
garage_fill: slats                   # grooved | cassette | windows
single_leaf: left                    # swing with one leaf
slide_direction: left                # or right
gate_color: state                    # wood | oak | sand | white | gray | anthracite | black | green | burgundy | blue | brown | #rrggbb
name: Portail
language: hu                         # en / hu; others fall back to English
compact: false
show_state: true
show_since: true
single_line: false
show_position: false                 # moving | true
draw_position: false
confirm: true                        # open | false
show_stop: false
card_tap: false                      # true | open | close
show_tap_button: true
show_key: true                       # show_runner, show_car, show_breeze
light_entity: light.gate_spot
light_position: right
show_spot: true
show_light_button: true
open_entity: button.gate_open        # instead of the cover services
close_entity: button.gate_close
stop_entity: button.gate_stop
lock_open_action: unlock             # or open
show_unlock_button: false
pedestrian_entity: button.gate_pedestrian
vent_entity: button.garage_vent
partial_entity: button.garage_partial
```

Not in this port: the animation while moving (the drawing shows the position), the cat pictogram and the door
styles `boards`, `inox`, `transom` and `sidelight` (drawn as `solid`).

## Permissions

- **Entities from the card config** at the keys above. Gates, garage doors and locks are **sensitive**: the card
  asks for `cover` and `lock` so it can show and open the ones you name; it reads no other cover or lock.
- **Services**: open / close / stop covers, lock / unlock / open locks, press buttons, run scripts and turn on
  impulse relays named in the config, and toggle the light.
