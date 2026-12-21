# Tabbed Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [tabbed-card](https://github.com/kinghat/tabbed-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [tabbed-card](https://github.com/kinghat/tabbed-card) (kinghat): one card at a time under a tab
bar. It reads the same Lovelace config, so an existing `custom:tabbed-card` works as is. The selected tab's card is
drawn by the app itself (`ChildCard`), with its own permissions.

```yaml
type: custom:tabbed-card
options:
  defaultTabIndex: 1
attributes:
  stacked: true
tabs:
  - card:
      type: button
      entity: light.bed_light
    attributes:
      label: Button
      icon: mdi:gesture-tap
  - card:
      type: entities
      entities:
        - sensor.co2
    attributes:
      label: Sensors
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:tabbed-card` |
| `tabs` | required | yes | List of `{ card, attributes?, styles? }`; at most 20 tabs |
| `tabs[].card` | | yes | Any card config with a `type`; a tab without one shows a message |
| `options.defaultTabIndex` | `0` | yes | Tab shown first (0-based); out of range counts as `0` |
| `attributes.label` (global and `tabs[].attributes.label`) | `""` | yes | A tab with neither label nor icon is numbered ("Tab 2") so it can still be tapped |
| `attributes.icon` | `""` | yes | `mdi:` (and other icon sets the app has) |
| `attributes.stacked` | `false` | yes | Icon above the label |
| `attributes.minWidth` | `false` | yes | Tabs only as wide as their content (otherwise they share the width) |
| `attributes.isMinWidthIndicator` | `false` | yes | The indicator is only as wide as the tab's content |
| `attributes.isFadingIndicator` | `false` | no | The indicator fading in and out is an animation; plugins can't animate (the indicator just moves) |
| `styles` / `tabs[].styles`: `--mdc-theme-primary` | `--primary-text-color` | yes | Colour of the active tab, its label and indicator. Hex (`#rgb`, `#rrggbb`, `#rrggbbaa`) and `rgb()`/`rgba()` only |
| `styles`: `--mdc-tab-text-label-color-default` | `rgba(225, 225, 225, 0.8)` | yes | Colour of inactive tabs (same colour formats). Without it the app's secondary colour is used |
| `styles`: `--mdc-typography-button-font-size` | `14px` | yes | `NNpx` or a number, 8 to 96 |
| `styles`: any other CSS custom property (the `<mwc-tab>` list) or CSS property | | no | The app has no CSS; primitives take typed props only. Named colours and `var()` values of the supported properties are ignored for the same reason |

Global `attributes` and `styles` apply to every tab; the tab's own win.

## Permissions

None. The card reads no entities and calls no services; the child cards are drawn by the app with the permissions
they would have anywhere else on the dashboard.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
