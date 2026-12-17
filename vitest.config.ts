import { defineConfig } from "vitest/config";
export default defineConfig({
  // The SDK packages are linked; one React for the plugin and the SDK.
  resolve: { dedupe: ["react", "react-reconciler", "scheduler"] },
  test: { include: ["plugins/*/test/**/*.test.{ts,tsx}", "registry/test/**/*.test.tsx"], environment: "node" },
});
