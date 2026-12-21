import type { JSONValue } from "@homatic/sdk";

export const config = { type: "custom:alarmo-card", entity: "alarm_control_panel.alarmo" };

const features = 1 | 2 | 4 | 16 | 32;
export const alarm = (state: string, attributes: Record<string, JSONValue> = {}) => ({
  state,
  attributes: { friendly_name: "Alarmo", code_format: "number", code_arm_required: true, supported_features: features, changed_by: null, ...attributes },
});
export const entities = (state = "disarmed", attributes: Record<string, JSONValue> = {}) => ({ "alarm_control_panel.alarmo": alarm(state, attributes) });

export interface Fake { arm: Record<string, JSONValue>[]; requests: Record<string, JSONValue>[]; ws: (m: Record<string, JSONValue>) => JSONValue }
export function alarmo(o: { codeArm?: boolean; codeDisarm?: boolean; format?: string | null; modes?: string[]; ready?: string[]; remaining?: number; delay?: number } = {}): Fake {
  const requests: Record<string, JSONValue>[] = [];
  const enabled = o.modes ?? ["away", "home", "night", "vacation", "custom"];
  return {
    arm: [], requests,
    ws: (m) => {
      requests.push(m);
      switch (m.type) {
        case "alarmo/config": return { code_arm_required: o.codeArm ?? true, code_disarm_required: o.codeDisarm ?? true, code_mode_change_required: false, code_format: o.format === undefined ? "number" : o.format };
        case "alarmo/areas": return [{ area_id: "a1", name: "House", entity_id: "alarm_control_panel.alarmo", modes: Object.fromEntries(enabled.map((k) => [k, { enabled: true, exit_time: 30, entry_time: 20 }])) }];
        case "alarmo/countdown": return { delay: o.delay ?? 30, remaining: o.remaining ?? 25 };
        case "alarmo/ready_to_arm_modes": return { modes: o.ready ?? ["away", "home", "night", "vacation", "custom"] };
        default: throw new Error("unknown");
      }
    },
  };
}
