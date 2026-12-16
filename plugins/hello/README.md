# Homatic Hello

The smallest complete Homatic plugin. It exists to prove the whole path (write → test → CI → sign → publish →
consent → install → render) and to serve as a template.

```yaml
type: custom:homatic-hello-card
name: Homatic          # optional, default "World"
sensor: sensor.living_room_temperature
light: light.desk_lamp
```

What it shows:
- a greeting with the configured name,
- the sensor's name, state and unit,
- the light with a switch (`light.toggle`),
- a greeting from the `homatic_hello` test integration with a **Wave** button (REST), refreshed live (event),
- a tap counter kept in plugin storage.

Permissions: the two entities from the config, `light.toggle`, 4 KB of storage, and the `homatic_hello`
integration profile (DEBUG builds only, so this plugin is published to the staging channel only).
