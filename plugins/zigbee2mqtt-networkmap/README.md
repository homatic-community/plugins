# Zigbee2MQTT Networkmap

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [zigbee2mqtt-networkmap](https://github.com/azuwis/zigbee2mqtt-networkmap) (no licence file). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [zigbee2mqtt-networkmap](https://github.com/azuwis/zigbee2mqtt-networkmap) (azuwis): the Zigbee2MQTT
network map as a graph. Devices are dots (coordinator red, routers blue, end devices green, the original's colours),
links are lines labelled with their link quality (LQI). Tap a device to highlight its links and see its type, model
and neighbours; tap it again (or **Clear selection**) to deselect. **Refresh** asks Zigbee2MQTT for a new map.

It reads the same Lovelace config, so an existing `custom:zigbee2mqtt-networkmap` works as is:

```yaml
type: custom:zigbee2mqtt-networkmap
entity: sensor.zigbee2mqtt_networkmap
# optional
mqtt_base_topic: zigbee2mqtt
mqtt_payload: { type: raw, routes: true }
node_size: 16
font_size: 12
link_width: 2
height: 400
```

The map comes from the `entity` (the MQTT sensor from the original's backend setup, which stores the last networkmap
response in its attributes). **Refresh** goes through the app's `z2m_networkmap` integration profile, which publishes
the request and returns the response directly, so the card also works **without** the sensor (leave `entity` out).
When the sensor has no map yet, the card asks once on its own, like the original.

Networks with more than 30 devices are laid out in two steps: the mesh (coordinator and routers) by the force layout,
then each end device on a small ring around the router it reaches best. On networks over 40 devices end devices are
named only when they or a neighbour are selected, so the labels stay readable.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:zigbee2mqtt-networkmap` |
| `entity` | | yes | The networkmap MQTT sensor. Optional here: without it the map is requested through the profile |
| `mqtt_base_topic` | `zigbee2mqtt` | yes | Letters, digits, `_` and `-` (what the profile accepts) |
| `mqtt_topic` | `<base>/bridge/request/networkmap` | partly | Only the `<base>/bridge/request/networkmap` form; its `<base>` is used. Other topics: the profile can't publish them |
| `mqtt_payload` | `{ type: raw, routes: true }` | partly | `routes` is passed on. Only `type: raw`: graphviz and plantuml maps are text the card can't draw |
| `force` | `3000` | no | The SDK's `forceLayout` has no force/strength parameter; the layout always fills the card |
| `node_size` | `16` | yes | 6–40 pt; 70 % on maps over 60 devices |
| `font_size` | `12` | yes | 8–24 pt |
| `link_width` | `2` | yes | 0.5–8 pt |
| `height` | `400` | yes | 150–1000 pt (`px` suffix accepted) |
| `css` | | partly | Only the `--zigbee2mqtt-networkmap-*` colour variables (`node-color`, `node-fill-color`, `link-color`, `link-selected-color`, `label-color`, `node-coordinator-color`, `node-router-color`) with `#hex`, `rgb()` or `rgba()` values. Other CSS (fonts, `.link-label` rules) can't be applied: plugins draw native views |
| Highlight on hover/click | | yes | Tap to select (several at once); the others are dimmed |
| Drag and pin nodes, zoom and pan | | no | No drag-to-move or pinch-zoom primitive. SDK gap |
| Link arrows | | no | `Path` has no markers; each device pair is one line, both directions' LQI as `a/b` |

10 of 11 config options supported (7 fully, 3 partly).

## Permissions

- The `entity` named in the config (read only). No services.
- The `z2m_networkmap` integration profile: the app publishes the networkmap request on
  `<base>/bridge/request/networkmap` and returns the matching response (devices, links, LQI). No other MQTT topic can
  be published or read, and the card never sees MQTT itself. Needed for **Refresh** and for cards without a sensor.

## Original license

The original repository has no licence file; see [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
