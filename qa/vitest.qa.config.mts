import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["qa/regression-tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../src", import.meta.url)),
      "qa": fileURLToPath(new URL(".", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("../node_modules/server-only/empty.js", import.meta.url)
      ),
    },
  },
});
