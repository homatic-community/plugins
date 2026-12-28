const info = {
  "Ubuntu 24.04 desktop.iso": { id: 1, percent_done: 42, status: "downloading", added_date: "2026-12-20T10:00:00", eta: 4500, ratio: 0.1 },
  "Debian netinst.iso": { id: 2, percent_done: 100, status: "seeding", added_date: "2026-12-10T10:00:00", eta: -1, ratio: 2.5 },
  "Archive backup.tar": { id: 3, percent_done: 7, status: "stopped", added_date: "2026-12-25T10:00:00", eta: -1, ratio: 0 },
};
export const env = (p = "transmission", torrents: Record<string, unknown> = info) => ({
  [`sensor.${p}_total_torrents`]: { state: "3", attributes: { torrent_info: torrents } },
  [`sensor.${p}_active_torrents`]: { state: "2", attributes: { torrent_info: { "Ubuntu 24.04 desktop.iso": info["Ubuntu 24.04 desktop.iso"], "Debian netinst.iso": info["Debian netinst.iso"] } } },
  [`sensor.${p}_download_speed`]: { state: "1.5", attributes: { unit_of_measurement: "MB/s" } },
  [`sensor.${p}_upload_speed`]: { state: "0.25", attributes: { unit_of_measurement: "MB/s" } },
  [`sensor.${p}_status`]: { state: "Downloading" , attributes: {} },
  [`switch.${p}_turtle_mode`]: { state: "off", attributes: {} },
  [`switch.${p}_switch`]: { state: "on", attributes: {} },
});
