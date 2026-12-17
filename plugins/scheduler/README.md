# Scheduler

A native port of [scheduler-card](https://github.com/nielsfaber/scheduler-card) for the
[Scheduler integration](https://github.com/nielsfaber/scheduler-component) (v3). It reads the same Lovelace config,
so an existing `custom:scheduler-card` works as is.

```yaml
type: custom:scheduler-card
title: Heating            # optional; "" or false hides the header
include:                  # entity ids (required: only these entities' schedules are shown)
  - climate.bedroom
  - number.living_room_comfort_temp
exclude: []               # optional: hide schedules touching these entities
tags: []                  # optional: only schedules with these tags ("none": untagged only)
sort_by: [state, title]   # relative-time, state, title (default: relative-time, state)
show_header_toggle: false # one switch for all shown schedules
display_options:
  secondary_info: [days]  # days, time, relative-time, additional-tasks (default: relative-time, additional-tasks)
```

What it shows:
- every schedule whose actions **and** conditions only target entities in `include`, with its days, the next
  change and a switch (`switch.turn_on` / `switch.turn_off` on the schedule's own switch),
- **Edit**: days (every day / weekdays / weekend / single days), each slot's value (number and temperature steps,
  preset, HVAC mode, select option, on/off) and the times between slots in 15-minute steps. Conditions, actions,
  dates and tags are kept as they are.

Not yet (the SDK has no text field or picker): creating or deleting schedules, adding or removing slots, editing
conditions, choosing other actions. `include` entries that are domains (`light`) or patterns grant nothing; list
the entity ids.

Permissions:
- the entities listed under `include` (read; they also bound which schedules the card sees and what an edit may
  target),
- `switch.turn_on` / `switch.turn_off`, only on the switches of schedules the card can see,
- the `scheduler` integration profile: list schedules, edit the visible ones (an edit may only name the same
  entities, with services of their own domain).
