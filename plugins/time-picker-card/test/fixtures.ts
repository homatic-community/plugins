export const entities = {
  "input_datetime.alarm": { state: "07:30:00", attributes: { friendly_name: "Alarm time", has_time: true, has_date: false } },
  "input_datetime.both": { state: "2026-01-02 22:45:10", attributes: { friendly_name: "Both", has_time: true, has_date: true } },
  "input_datetime.date_only": { state: "2026-01-02", attributes: { friendly_name: "Date", has_time: false, has_date: true } },
  "time.alarm": { state: "23:58:00", attributes: { friendly_name: "Time alarm" } },
  "time.gone": { state: "unavailable", attributes: { friendly_name: "Gone time" } },
  "sensor.temperature": { state: "21", attributes: { friendly_name: "Temperature" } },
  "scene.x": { state: "scening", attributes: { friendly_name: "X" } },
};
