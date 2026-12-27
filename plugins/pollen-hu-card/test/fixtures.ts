export const card = { type: "custom:pollen-hu-card" };

export const pollen = (values: Record<string, number | string> = { parlagfu: 4, pazsitfufelek: 3, urom: 2, csalanfelek: 1, nyir: 0 }, id = "sensor.pollen_hu") => ({
  [id]: {
    state: String(Math.max(0, ...Object.values(values).map(Number))),
    attributes: {
      friendly_name: "Pollen HU",
      pollens: Object.entries(values).map(([name, value]) => ({ name, value })),
      provider: "Data provided by antsz.hu",
      icon: "mdi:blur",
    },
  },
});

/** November–February: the integration reports -1 (no data) for every pollen. */
export const winter = () => pollen({ parlagfu: -1, urom: -1 });
