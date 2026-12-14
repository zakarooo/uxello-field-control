import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": `${root}src`,
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    reporters: ["default"],
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts"],
      // Le PDF est exercé par les tests E2E et l'intégration, pas par les tests unitaires.
      exclude: ["src/lib/report-pdf.ts"],
      reporter: ["text", "json-summary", "html", "lcov"],
      reportsDirectory: "coverage/unit",
      thresholds: {
        statements: 88,
        branches: 75,
        functions: 80,
        lines: 89,
      },
    },
  },
});
