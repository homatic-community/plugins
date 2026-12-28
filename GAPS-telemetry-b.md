# Gaps found while porting telemetry cards B (control / media / transport / devices)

## Not ported: needs an SDK change

| Card | What is missing |
| --- | --- |
| aliexpress-package-card (yohaybn) | The card finds its sensors by scanning every `sensor.*` for the attribution "Cainiao API"; the ids are `sensor.aliexpress_package_no_<number>`. A narrow grant needs a fixed entity-id prefix in the manifest (today `entities.prefixes` only reads a prefix from the card config, and `domains: sensor` would expose every sensor). |
| ha-washdata-card (Schwippser) | Configured with one state sensor; program, phase, progress, power and the rest are found automatically as the other entities of the same device. Needs `entities.related` (same-device entities, still marked PLANNED in the manifest schema) or a device lookup from an entity id. |

## Ported with a limitation that an SDK change would remove

| Card | What is missing |
| --- | --- |
| transmission-card | Per-torrent start / stop / remove and add-torrent call `transmission.*` services that need the integration's config-entry id (`entry_id`). Plugins cannot read it (`useDevice` returns no config entry). |
| google-tv-remote-card | The original guesses the `remote.` entity from the media player. A plugin may only call entities named in its config, so `remote_entity` must be set (`entities.related` would fix it). |
| calendar-card-plus | The original reads every calendar; calendar is a sensitive domain with no domain-wide grant, so the port needs an `entities:` list. Adding / editing events needs calendar write access. |
| dot-matrix-departure-card | No animation (marquee scrolling, blinking) and no dot-matrix font drawing at text size (a `Path`-based font is possible but large). |
| room-card-minimalist | `background_type: person` needs the person domain (sensitive); the glow does not pulse (no animation primitive). |
| shutter-card | Garage / gate / door covers are sensitive and not readable; the original wraps shutters side by side (a wrapping layout primitive does not exist). |

## Skipped for other reasons

| Card | Reason |
| --- | --- |
| alarm-and-security-card (cataseven) | Repository not found by search (HACS name unknown); could not identify the source. |
| mushroom-vacuum-card | Repository not found; the only hits are unrelated. |
| lawn-mower-card | Two unrelated cards share the type `custom:lawn-mower-card` (cociweb, 22 stars, and EvotecIT, 24 stars); no way to tell which one users mean. |
| maxi-media-player (punxaphil, Apache-2.0) | A generalisation of the Sonos card with queue, media browser, search and sleep timer; far larger than one pass, config differs from the `sonos-card` plugin. Candidate for its own task. |
| unifi-device-card (bluenazgul) | About 500 KB of source, mostly a per-model registry of switch / gateway / AP / UPS front panels and 12 translations; not reproducible faithfully in this pass. Needs `useDevice` with translation keys and a panel drawing for each model. |
| dreame-vacuum-card (fabioscarparo) | Map decoded from `camera.<name>_map_data`, zones, station and maintenance sheets of the Tasshack integration; needs camera data and many auto-discovered device entities. |
| ecovacs-vacuum-card | Only a 1-star repository matched; source unclear. |
| nova-assistant-card | Only unrelated repositories matched (Nova Poshta, OpenEVSE); source unclear. |
