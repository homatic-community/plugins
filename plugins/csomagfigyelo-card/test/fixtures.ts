const p = (o: Record<string, unknown>) => ({ felado: "", nap: "", tol: "", ig: "", idoablak: "", kesik: false, hely: "", cim: "", hatarido: "", utanvet: 0, kovetes: "", frissitve: "2026-12-27T08:00:00+00:00", postafiokok: ["en@pelda.hu"], ...o });
export const parcels = () => [
  p({ id: "GLS123456", futar: "GLS", futar_kod: "gls", felado: "eMAG", allapot: "ma_erkezik", allapot_szoveg: "Ma érkezik", tol: "13:22", ig: "15:22", idoablak: "13:22–15:22" }),
  p({ id: "FOX998877", futar: "FoxPost", futar_kod: "foxpost", felado: "Alza", allapot: "atveheto", allapot_szoveg: "Átvehető", hely: "FOXPOST A-BOX Minta utca", hatarido: "2026.12.30 12:13", postafiokok: ["par@pelda.hu"] }),
  p({ id: "MPL555", futar: "MPL", futar_kod: "mpl", allapot: "uton", allapot_szoveg: "Úton", utanvet: 12990 }),
  p({ id: "DPD1", futar: "DPD", futar_kod: "dpd", allapot: "ma_erkezik", allapot_szoveg: "Ma érkezik", kesik: true, ig: "16:56", idoablak: "kb. 16:56" }),
  p({ id: "OLD1", futar: "GLS", futar_kod: "gls", allapot: "kezbesitve", allapot_szoveg: "Kézbesítve" }),
];
export const sent = () => [
  { id: "PK1", futar: "Packeta", futar_kod: "packeta", targy: "Kesztyű", cimzett: "Minta Mária", allapot: "uton", allapot_szoveg: "Úton", hely: "", varhato: "12.29", hatarido: "", utanvet: 0, kovetes: "", frissitve: "", postafiokok: ["en@pelda.hu"] },
];
export const env = (list = parcels(), s = sent()) => ({
  "sensor.csomagfigyelo_csomagok": { state: "4", attributes: { csomagok: list, postafiokok: ["en@pelda.hu", "par@pelda.hu"] } },
  "sensor.csomagfigyelo_feladott_csomagok": { state: "1", attributes: { csomagok: s } },
});
