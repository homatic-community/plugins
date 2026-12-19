import { mock } from "@homatic/testing";
export const at = (s: number) => new Date(mock.NOW + s * 1000).toISOString();
