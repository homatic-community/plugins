export const vehicles = () => [
  { type: "BUS", routeid: "9", headsign: "Széll Kálmán tér", in: 3, attime: "12:03", predicted_attime: "12:05", wheelchair: true },
  { type: "TRAM", routeid: "47", headsign: "Deák Ferenc tér", in: 7, attime: "12:07", bikesAllowed: true },
  { type: "BUS", routeid: "914A", headsign: "Kispest", in: 12, attime: "12:12" },
  { type: "SUBWAY", routeid: "M2", headsign: "Örs vezér tere", in: 15, attime: "12:15" },
];
export const env = (v = vehicles()) => ({ "sensor.bkk7u": { state: String(v.length), attributes: { stationName: "Móricz Zsigmond körtér", vehicles: v } } });
