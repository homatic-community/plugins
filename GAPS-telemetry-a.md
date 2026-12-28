# Gaps found while porting the climate / weather / energy / sensors cards (telemetry list A)

Cards that were not ported, and SDK pieces whose absence limits a port. Nothing here needed a change to `homatic-sdk`
to ship what is in this branch; each entry says what a future SDK change would unlock.

## Not ported

### andy-sensor-card (maglerod/andy-sensor-card, MIT, 35 stars)
- **What it is:** a card builder: a library of animated SVG symbols (garage doors, blinds, tanks, batteries, gates, fans
  and heat pumps with turning blades, wash machines, wind compass, sun flow), pictures, and badges placed anywhere on the
  card with sliders and tap actions. About 16 000 lines.
- **What is missing in the SDK:** (1) a general native animation primitive (turning, moving or fading a shape on a
  timer; `Path.flowSpeed` only moves dashes); (2) bundled or user supplied artwork: `Image` can show a readable entity's
  picture or a `/local/` file, but there is no way to ship the symbol set or tint and mask images; (3) nothing like a
  free-form canvas with draggable layout (the card is configured through its own visual editor).
- **User impact:** users of `custom:andy-sensor-card` get a "no plugin for this card" tile. The sibling thermometer card
  (`andy-temperature-card`) is ported. A reasonable partial port (static battery, tank and gauge symbols) is possible
  but would not be recognisable as the same card, so it was left out.

### strip-card (cataseven/Strip-Card, MIT, 28 stars)
- **What it is:** a scrolling ticker (marquee) of entities, with HA templates for values, colours, icons, visibility and
  `repeat_on`, trend arrows and badge mode.
- **What is missing in the SDK:** (1) a native auto-scrolling container (marquee, continuous or one-shot, pausing on
  touch). `ScrollView` scrolls by finger only, and driving offsets from JS ticks is janky and wakes the plugin every
  frame; (2) templates: `useTemplate` allows at most 8 live subscriptions per card, while a ticker routinely has a template
  per item and per colour; a static (non-scrolling) card would not be this card.
- **User impact:** `custom:strip-card` stays unsupported.

## Partly ported: what an SDK addition would unlock

- **Home Assistant Energy dashboard preferences** (`solar-card`: the Energy Sankey and the "top consuming devices" row;
  `heatpump-hydraulic-card`: power sources "from the Energy dashboard"). A read-only host request returning the
  configured energy sources and individual devices (or a profile for `energy/get_prefs`) would let these parts work.
  Today the user maps the sensors by hand.
- **Integration presets by entity prefix** (`heatpump-hydraulic-card`: 25 presets such as Lambda, Vaillant, Viessmann).
  SDK 0.2.3 has `entities.prefixes` and 0.2.4 `entities.devices`, so presets could be rebuilt on them, but each preset is
  a table of entity names of one integration; that is a large follow-up and was out of scope here. Users map `entities:`
  themselves.
- **Home Assistant location and unit system** (`weather-card`, `hc-dial-card`, `simple-thermostat`, `sun-position-card`):
  plugins can't read the configured temperature unit, latitude (hemisphere auto-detection) or the area of an entity
  without `useAreas`. The ports fall back to the entity's own unit or `hemisphere: north`.
- **Animated vector content** (`weather-card` animated weather icons, `sun-position-card` weather overlay, bar animations
  in `bar-card`, liquid effects in `andy-temperature-card`): the same missing animation primitive as above.
- **Images from a URL** (`weather-card` `icons:`, `solar-card` `image_url`): plugins can't load remote images.
- **Websocket schedule helpers** (`frankys-stuff-climate-card` schedule editor): reading and writing HA `schedule`
  helpers needs `schedule/*` websocket commands; no profile for it exists (there is a `scheduler` profile for the
  scheduler integration only).
- **`script.turn_on` and `homeassistant.*` services from the card config** (`frankys-stuff-climate-card`
  `off_script`/`manual_script`; the `homeassistant.toggle` examples of `air-quality-card` and `simple-thermostat`): these
  services are never granted; the ports accept `script.<name>` and domain services instead.
