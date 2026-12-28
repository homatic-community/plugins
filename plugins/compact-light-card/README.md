# Compact Light Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [compact-light-card](https://github.com/goggybox/compact-light-card) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [Compact Light Card](https://github.com/goggybox/compact-light-card) (goggybox): a slim light row
with a brightness bar you drag. It reads the same Lovelace config (`type: custom:compact-light-card`).

```yaml
type: custom:compact-light-card
entity: light.salt_lamp
name: Salt lamp
icon: mdi:lamp
primary_colour: "#ff890e"     # bar colour (default: the light's colour, else orange)
icon_border: true
icon_border_colour: "#e0e0e0"
card_border: true
card_border_colour: "#e0e0e0"
opacity: 0.8
smart_font_colour: true
off_colours:
  light:
    background: "#e0e0e0"
    text: "#555555"
  dark:
    background: "#3a3a3a"
    text: "#cccccc"
chevron_action:
  action: more-info
chevron_hold_action:
  action: toggle
```

## Options

Supported: `entity`, `name`, `icon`, `primary_colour`, `icon_border`, `icon_border_colour`, `card_border`,
`card_border_colour`, `opacity` (0.2 to 1), `smart_font_colour`, `off_colours` (flat, or `light` / `dark`),
`chevron_action`, `chevron_hold_action`, `chevron_double_tap_action` (`more-info`, `toggle`, `navigate`,
`perform-action` / `call-service`).

Not supported:

- `secondary_colour` (the unfilled part of the bar uses the theme track colour).
- `glow` and `blur` (no shadows or blurred backgrounds in the app).
- The `url` action (plugins cannot open web pages).

A tap on the icon toggles the light; dragging the bar sets the brightness (to 0 turns the light off); lights that
cannot dim show a switch-style bar. The licence of this plugin is GPL-3.0, like the original.

## Permissions

- **The `entity` from the card config** (read).
- **`light.turn_on`, `light.turn_off`, `light.toggle`** on that light.
- **Services in the chevron actions** of your config (`perform-action`), if you use them.
