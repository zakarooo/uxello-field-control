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
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    setupFiles: ["./tests/integration/setup-env.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    reporters: ["default"],
    coverage: {
      provider: "v8",
      include: [
        "src/server/services/**/*.ts",
        "src/server/auth/**/*.ts",
        "src/server/audit.ts",
      ],
      reporter: ["text", "json-summary", "html"],
      reportsDirectory: "coverage/integration",
      // Pas de seuil bloquant : la couverture d'intégration est publiée comme
      // indicateur de progrès, les seuils bloquants portent sur les tests unitaires.
    },
  },
});
